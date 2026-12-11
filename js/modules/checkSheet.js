/**
 * CheckSheetModule — 对账单管理（供应商对账+客户对账，星云ERP结算模块复刻）
 */
const CheckSheetModule = {
  activeTab: 'supplier',
  render(tab) {
    if (tab) this.activeTab = tab;
    const container = document.getElementById('mainContent');
    container.innerHTML = `<div class="card"><div class="card-header">
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn ${this.activeTab==='supplier'?'btn-primary':''}" onclick="CheckSheetModule.switchTab('supplier')">供应商对账单</button>
        <button class="btn ${this.activeTab==='customer'?'btn-primary':''}" onclick="CheckSheetModule.switchTab('customer')">客户对账单</button>
      </div></div><div class="card-body" id="checkSheetContent"></div></div>`;
    this.renderTab();
  },
  switchTab(tab) { this.activeTab=tab; document.querySelectorAll('.card-header .btn').forEach(b=>b.classList.remove('btn-primary')); document.querySelector(`.card-header .btn[onclick*="${tab}"]`)?.classList.add('btn-primary'); this.renderTab(); },
  renderTab() { this.activeTab==='supplier' ? this._render('supplierCheckSheets','供应商','supplierId','应付') : this._render('customerCheckSheets','客户','customerId','应收'); },

  _render(collection, partyLabel, partyField, type) {
    const list = DataStore.list(collection);
    const el = document.getElementById('checkSheetContent');
    const totalAmt = list.reduce((s,i)=>s+(i.finalAmount||0),0);
    el.innerHTML = `<div class="toolbar"><button class="btn btn-primary" onclick="CheckSheetModule.showForm('${collection}','${partyLabel}','${partyField}','${type}')"><i class="fas fa-plus"></i> 新建${partyLabel}对账单</button>
      <span style="color:var(--text-muted);font-size:13px">共 ${list.length} 单</span></div>
      <div class="table-container"><table><thead><tr><th>单号</th><th>${partyLabel}</th><th>总额</th><th>扣款</th><th>加费</th><th>结算金额</th><th>已付</th><th>状态</th><th>操作</th></tr></thead>
        <tbody>${list.length ? list.map(r => {
          const party = DataStore.find(partyField==='supplierId'?'suppliers':'customers', r[partyField]);
          const totalPaid = (r.payments||[]).reduce((s,p)=>s+(p.amount||0),0);
          const sMap = {pending:'<span class="tag tag-orange">待审核</span>',approved:'<span class="tag tag-blue">已审核</span>',partial:'<span class="tag tag-blue">部分收付</span>',paid:'<span class="tag tag-green">已完成</span>'};
          let actions = `<button class="btn btn-link" onclick="CheckSheetModule.view('${collection}','${partyField}','${partyLabel}','${type}',${r.id})">查看</button>`;
          if(r.status==='pending') actions += `<button class="btn btn-link" style="color:var(--success)" onclick="CheckSheetModule.approve('${collection}',${r.id})">审核</button><button class="btn btn-link danger" onclick="CheckSheetModule.deleteItem('${collection}',${r.id})">删除</button>`;
          return `<tr><td>${r.code}</td><td>${party?.name||'-'}</td><td>${Utils.money(r.totalAmount)}</td>
            <td style="color:var(--danger)">${Utils.money(r.deductions)}</td><td style="color:var(--success)">${Utils.money(r.additionalFees)}</td>
            <td><strong>${Utils.money(r.finalAmount)}</strong></td><td>${Utils.money(totalPaid)}</td>
            <td>${sMap[r.status]||'-'}</td><td>${actions}</td></tr>`;
        }).join('') : '<tr><td colspan="9"><div class="empty-state"><p>暂无对账单</p></div></td></tr>'}</tbody></table></div>`;
  },

  showForm(collection, partyLabel, partyField, type) {
    const parties = partyField==='supplierId'?DataStore.list('suppliers'):DataStore.list('customers');
    const date = new Date().toISOString().slice(0,10);
    const isCust = partyField==='customerId';
    const docs = (isCust ? DataStore.list('salesOrders').filter(o => o.status==='approved'||o.status==='partial') : DataStore.list('purchaseRequisitions').filter(r => r.status==='completed')).map(d => {
      const p = isCust ? DataStore.find('customers', d.customerId) : DataStore.find('suppliers', d.supplierId);
      return { ...d, partyName: p?.name };
    });
    if (!docs.length) { App.toast('没有可对账的单据','warning'); return; }
    App.showModal(`新建${partyLabel}对账单`, `<form id="checkSheetForm">
      <div class="form-row"><div class="form-group"><label>单号</label><input class="form-control" name="code" value="${App.genCode(isCust?'CCS-':'SCS-')}" readonly></div>
        <div class="form-group"><label>${partyLabel} <span style="color:var(--danger)">*</span></label>
          <select class="form-control" name="${partyField}" id="csParty" required onchange="CheckSheetModule.filterDocs('${partyField}','${type}')"><option value="">请选择</option>${parties.map(p=>`<option value="${p.id}">${p.name}</option>`).join('')}</select></div></div>
      <div class="form-row"><div class="form-group"><label>对账日期</label><input class="form-control" name="date" type="date" value="${date}"></div>
        <div class="form-group"><label>备注</label><input class="form-control" name="remark"></div></div>
      <h4 style="margin:12px 0 8px">选择单据</h4><div id="csDocList" style="max-height:250px;overflow-y:auto;border:1px solid var(--border-color);border-radius:6px;padding:8px">
        <p style="color:var(--text-muted);text-align:center">请先选择${partyLabel}</p></div>
      <div style="margin-top:12px;display:flex;justify-content:space-between">
        <span>已选 <strong id="csCount">0</strong> 单</span><span>合计：<strong id="csTotal">¥0.00</strong></span></div>
      <div class="form-row" style="margin-top:12px">
        <div class="form-group"><label>扣款 (¥)</label><input class="form-control" name="deductions" type="number" step="0.01" value="0" oninput="CheckSheetModule.calcFinal()"></div>
        <div class="form-group"><label>增加费用 (¥)</label><input class="form-control" name="additionalFees" type="number" step="0.01" value="0" oninput="CheckSheetModule.calcFinal()"></div></div>
      <div style="text-align:right;font-size:16px;margin-top:8px">结算金额：<strong id="csFinal" style="font-size:20px;color:var(--primary)">¥0.00</strong></div></form>`,
    { size:'lg', footer: `<button class="btn" onclick="App.closeModal(this)">取消</button><button class="btn btn-primary" onclick="CheckSheetModule.save('${collection}','${partyField}','${type}')">创建对账单</button>` });
  },

  filterDocs(partyField, type) {
    const el = document.getElementById('csDocList'); if (!el) return;
    const partyId = parseInt(document.getElementById('csParty')?.value);
    if (!partyId) { el.innerHTML = '<p style="color:var(--text-muted);text-align:center">请先选择客户/供应商</p>'; return; }
    const isCust = partyField === 'customerId';
    const docs = (isCust ? DataStore.list('salesOrders') : DataStore.list('purchaseRequisitions')).filter(d => {
      const key = isCust ? d.customerId : d.supplierId;
      if (key !== partyId) return false;
      if (isCust) return d.status === 'approved' || d.status === 'partial';
      return d.status === 'completed';
    });
    el.innerHTML = docs.length ? docs.map(d => {
      const p = isCust ? DataStore.find('customers', d.customerId) : DataStore.find('suppliers', d.supplierId);
      const amt = isCust ? (d.totalAmount||0) : (d.totalAmount||0);
      return `<label style="display:flex;align-items:center;padding:8px;gap:8px;border-bottom:1px solid var(--border-color);cursor:pointer">
        <input type="checkbox" name="docIds" value="${d.id}" data-amount="${amt}" data-code="${d.code}" data-type="${isCust?'salesOrder':'purchaseReq'}" onchange="CheckSheetModule.updateSelected()">
        ${d.code} - ${p?.name||''} ${Utils.money(amt)}</label>`;
    }).join('') : '<p style="color:var(--text-muted);text-align:center">该客户/供应商无可对账单据</p>';
    this.updateSelected();
  },

  updateSelected() {
    const checks = document.querySelectorAll('[name="docIds"]:checked');
    document.getElementById('csCount').textContent = checks.length;
    const total = Array.from(checks).reduce((s,c) => s + parseFloat(c.dataset.amount||0), 0);
    document.getElementById('csTotal').textContent = Utils.money(total);
    this.calcFinal();
  },

  calcFinal() {
    const total = parseFloat(document.getElementById('csTotal')?.textContent?.replace('¥','')||0);
    const ded = parseFloat(document.querySelector('[name="deductions"]')?.value)||0;
    const add = parseFloat(document.querySelector('[name="additionalFees"]')?.value)||0;
    const el = document.getElementById('csFinal');
    if (el) el.textContent = Utils.money(total - ded + add);
  },

  save(collection, partyField, type) {
    const form=document.getElementById('checkSheetForm'); if(!form) return;
    const data=App.serializeForm(form);
    const checkedDocs = Array.from(document.querySelectorAll('[name="docIds"]:checked'));
    if (!checkedDocs.length) { App.toast('请至少勾选一个单据','error'); return; }
    const partyId = parseInt(document.getElementById('csParty')?.value);
    const items = checkedDocs.map(c => ({ docType: c.dataset.type, docId: parseInt(c.value), docCode: c.dataset.code, amount: parseFloat(c.dataset.amount) }));
    const totalAmount = items.reduce((s,i)=>s+i.amount,0);
    const deductions = parseFloat(data.deductions)||0;
    const additionalFees = parseFloat(data.additionalFees)||0;
    const finalAmount = totalAmount - deductions + additionalFees;
    const code = data.code;
    DataStore.add(collection, { code, [partyField]: partyId, date: data.date, type, items, totalAmount, deductions, additionalFees, finalAmount, status: 'pending', remark: data.remark, payments: [] });
    App.closeModal(document.querySelector('.modal-overlay.show')); App.toast('对账单已创建'); this.renderTab();
  },

  approve(collection, id) { App.confirm('审核后可进行结算付款',()=>{DataStore.update(collection,id,{status:'approved'}); App.toast('已审核'); this.renderTab(); }); },
  deleteItem(collection, id) { App.confirm('确定删除？',()=>{DataStore.remove(collection,id); App.toast('已删除'); this.renderTab(); }); },

  view(collection, partyField, partyLabel, type, id) {
    const r=DataStore.find(collection,id); if(!r) return;
    const party=DataStore.find(partyField==='supplierId'?'suppliers':'customers', r[partyField]);
    const sMap={pending:'待审核',approved:'已审核',partial:'部分收付',paid:'已完成'};
    const totalPaid=(r.payments||[]).reduce((s,p)=>s+(p.amount||0),0);
    App.showModal(`对账单详情 - ${r.code}`, `<div class="info-row">${[{l:'类型',v:type},{l:partyLabel,v:party?.name},{l:'状态',v:sMap[r.status]||r.status},{l:'日期',v:Utils.date(r.date)}].map(d=>`<div class="info-item"><span class="info-label">${d.l}</span><span class="info-value">${d.v||'-'}</span></div>`).join('')}</div>
      ${r.remark?`<div style="margin-bottom:8px"><strong>备注：</strong>${r.remark}</div>`:''}
      <table><thead><tr><th>单据</th><th>类型</th><th>金额</th></tr></thead><tbody>${r.items.map(i=>`<tr><td>${i.docCode}</td><td>${i.docType}</td><td>${Utils.money(i.amount)}</td></tr>`).join('')}</tbody></table>
      <div style="margin-top:8px;text-align:right">总额：${Utils.money(r.totalAmount)} | 扣款：-${Utils.money(r.deductions)} | 加费：+${Utils.money(r.additionalFees)} | <strong>结算：${Utils.money(r.finalAmount)}</strong> | 已付：${Utils.money(totalPaid)}</div>`,{size:'lg'});
  }
};

/**
 * SupplierCheckSheetModule — 供应商对账单（独立页面，原 checkSheet.js 拆出）
 */
const SupplierCheckSheetModule = {
  render() {
    const container = document.getElementById('mainContent');
    const list = DataStore.list('supplierCheckSheets');
    const totalAmt = list.reduce((s,i)=>s+(i.finalAmount||0),0);
    container.innerHTML = `<div class="card"><div class="card-header"><h2>供应商对账单</h2></div><div class="card-body">
      <div class="toolbar"><button class="btn btn-primary" onclick="SupplierCheckSheetModule.showForm()"><i class="fas fa-plus"></i> 新建对账单</button>
        <span style="color:var(--text-muted);font-size:13px">共 ${list.length} 单</span></div>
      <div class="table-container"><table><thead><tr><th>单号</th><th>供应商</th><th>总额</th><th>扣款</th><th>加费</th><th>结算金额</th><th>已付</th><th>状态</th><th>操作</th></tr></thead>
        <tbody>${list.length ? list.map(r => {
          const party = DataStore.find('suppliers', r.supplierId);
          const totalPaid = (r.payments||[]).reduce((s,p)=>s+(p.amount||0),0);
          const sMap = {pending:'<span class="tag tag-orange">待审核</span>',approved:'<span class="tag tag-blue">已审核</span>',partial:'<span class="tag tag-blue">部分收付</span>',paid:'<span class="tag tag-green">已完成</span>'};
          let actions = `<button class="btn btn-link" onclick="SupplierCheckSheetModule.view(${r.id})">查看</button>`;
          if(r.status==='pending') actions += `<button class="btn btn-link" style="color:var(--success)" onclick="SupplierCheckSheetModule.approve(${r.id})">审核</button><button class="btn btn-link danger" onclick="SupplierCheckSheetModule.deleteItem(${r.id})">删除</button>`;
          return `<tr><td>${r.code}</td><td>${party?.name||'-'}</td><td>${Utils.money(r.totalAmount)}</td>
            <td style="color:var(--danger)">${Utils.money(r.deductions)}</td><td style="color:var(--success)">${Utils.money(r.additionalFees)}</td>
            <td><strong>${Utils.money(r.finalAmount)}</strong></td><td>${Utils.money(totalPaid)}</td>
            <td>${sMap[r.status]||'-'}</td><td>${actions}</td></tr>`;
        }).join('') : '<tr><td colspan="9"><div class="empty-state"><p>暂无对账单</p></div></td></tr>'}</tbody></table></div></div></div>`;
  },
  showForm() {
    const parties = DataStore.list('suppliers');
    const date = new Date().toISOString().slice(0,10);
    const docs = DataStore.list('purchaseRequisitions').filter(r => r.status === 'completed');
    if (!docs.length) { App.toast('没有可对账的单据','warning'); return; }
    App.showModal('新建供应商对账单', `<form id="scsForm">
      <div class="form-row"><div class="form-group"><label>单号</label><input class="form-control" name="code" value="${App.genCode('SCS-')}" readonly></div>
        <div class="form-group"><label>供应商 <span style="color:var(--danger)">*</span></label>
          <select class="form-control" name="supplierId" id="scsParty" required onchange="SupplierCheckSheetModule.filterDocs()"><option value="">请选择</option>${parties.map(p=>`<option value="${p.id}">${p.name}</option>`).join('')}</select></div></div>
      <div class="form-row"><div class="form-group"><label>对账日期</label><input class="form-control" name="date" type="date" value="${date}"></div>
        <div class="form-group"><label>备注</label><input class="form-control" name="remark"></div></div>
      <h4 style="margin:12px 0 8px">选择单据</h4><div id="scsDocList" style="max-height:250px;overflow-y:auto;border:1px solid var(--border-color);border-radius:6px;padding:8px"><p style="color:var(--text-muted);text-align:center">请先选择供应商</p></div>
      <div style="margin-top:12px;display:flex;justify-content:space-between"><span>已选 <strong id="scsCount">0</strong> 单</span><span>合计：<strong id="scsTotal">¥0.00</strong></span></div>
      <div class="form-row" style="margin-top:12px"><div class="form-group"><label>扣款 (¥)</label><input class="form-control" name="deductions" type="number" step="0.01" value="0" oninput="SupplierCheckSheetModule.calcFinal()"></div>
        <div class="form-group"><label>增加费用 (¥)</label><input class="form-control" name="additionalFees" type="number" step="0.01" value="0" oninput="SupplierCheckSheetModule.calcFinal()"></div></div>
      <div style="text-align:right;font-size:16px;margin-top:8px">结算金额：<strong id="scsFinal" style="font-size:20px;color:var(--primary)">¥0.00</strong></div></form>`,
    { size:'lg', footer: `<button class="btn" onclick="App.closeModal(this)">取消</button><button class="btn btn-primary" onclick="SupplierCheckSheetModule.save()">创建对账单</button>` });
  },
  filterDocs() {
    const el = document.getElementById('scsDocList'); if(!el) return;
    const pid = parseInt(document.getElementById('scsParty')?.value);
    if(!pid){el.innerHTML='<p style="color:var(--text-muted);text-align:center">请先选择供应商</p>';return;}
    const docs = DataStore.list('purchaseRequisitions').filter(d => d.supplierId === pid && d.status === 'completed');
    el.innerHTML = docs.length ? docs.map(d => `<label style="display:flex;align-items:center;padding:8px;gap:8px;border-bottom:1px solid var(--border-color);cursor:pointer"><input type="checkbox" name="docIds" value="${d.id}" data-amount="${d.totalAmount}" data-code="${d.code}" data-type="purchaseReq" onchange="SupplierCheckSheetModule.updateSelected()">${d.code} - ${Utils.money(d.totalAmount)}</label>`).join('') : '<p style="color:var(--text-muted);text-align:center">该供应商无可对账单据</p>';
    this.updateSelected();
  },
  updateSelected() { const c=document.querySelectorAll('[name="docIds"]:checked'); document.getElementById('scsCount').textContent=c.length; const t=Array.from(c).reduce((s,ck)=>s+parseFloat(ck.dataset.amount||0),0); document.getElementById('scsTotal').textContent=Utils.money(t); this.calcFinal(); },
  calcFinal() { const t=parseFloat(document.getElementById('scsTotal')?.textContent?.replace('¥','')||0); const d=parseFloat(document.querySelector('[name="deductions"]')?.value)||0; const a=parseFloat(document.querySelector('[name="additionalFees"]')?.value)||0; const el=document.getElementById('scsFinal'); if(el) el.textContent=Utils.money(t-d+a); },
  save() {
    const form=document.getElementById('scsForm'); if(!form) return;
    const data=App.serializeForm(form);
    const checked=Array.from(document.querySelectorAll('[name="docIds"]:checked')); if(!checked.length){App.toast('请勾选单据','error');return;}
    const pid=parseInt(document.getElementById('scsParty')?.value);
    const items=checked.map(c=>({docType:c.dataset.type,docId:parseInt(c.value),docCode:c.dataset.code,amount:parseFloat(c.dataset.amount)}));
    const totalAmount=items.reduce((s,i)=>s+i.amount,0); const deductions=parseFloat(data.deductions)||0; const additionalFees=parseFloat(data.additionalFees)||0; const finalAmount=totalAmount-deductions+additionalFees;
    DataStore.add('supplierCheckSheets',{code:data.code,supplierId:pid,date:data.date,type:'应付',items,totalAmount,deductions,additionalFees,finalAmount,status:'pending',remark:data.remark,payments:[]});
    App.closeModal(document.querySelector('.modal-overlay.show')); App.toast('对账单已创建'); this.render();
  },
  approve(id) { App.confirm('审核后可结算',()=>{DataStore.update('supplierCheckSheets',id,{status:'approved'}); App.toast('已审核'); this.render(); }); },
  deleteItem(id) { App.confirm('确定删除？',()=>{DataStore.remove('supplierCheckSheets',id); App.toast('已删除'); this.render(); }); },
  view(id) {
    const r=DataStore.find('supplierCheckSheets',id); if(!r) return;
    const party=DataStore.find('suppliers',r.supplierId); const totalPaid=(r.payments||[]).reduce((s,p)=>s+(p.amount||0),0);
    const sMap={pending:'待审核',approved:'已审核',partial:'部分收付',paid:'已完成'};
    App.showModal(`对账单详情 - ${r.code}`, `<div class="info-row">${[{l:'类型',v:'应付'},{l:'供应商',v:party?.name},{l:'状态',v:sMap[r.status]},{l:'日期',v:Utils.date(r.date)}].map(d=>`<div class="info-item"><span class="info-label">${d.l}</span><span class="info-value">${d.v||'-'}</span></div>`).join('')}</div><table><thead><tr><th>单据</th><th>金额</th></tr></thead><tbody>${r.items.map(i=>`<tr><td>${i.docCode}</td><td>${Utils.money(i.amount)}</td></tr>`).join('')}</tbody></table><div style="margin-top:8px;text-align:right">总额：${Utils.money(r.totalAmount)} | 扣款：-${Utils.money(r.deductions)} | 加费：+${Utils.money(r.additionalFees)} | <strong>结算：${Utils.money(r.finalAmount)}</strong> | 已付：${Utils.money(totalPaid)}</div>`,{size:'lg'});
  }
};

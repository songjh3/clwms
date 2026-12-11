/**
 * PreSheetModule — 预付款单/预收款单（星云ERP结算模块复刻，取代旧的prepay.js）
 */
const PreSheetModule = {
  activeTab: 'supplierPre',
  render(tab) {
    if (tab) this.activeTab = tab;
    const container = document.getElementById('mainContent');
    container.innerHTML = `<div class="card"><div class="card-header">
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn ${this.activeTab==='supplierPre'?'btn-primary':''}" onclick="PreSheetModule.switchTab('supplierPre')">供应商预付款</button>
        <button class="btn ${this.activeTab==='customerPre'?'btn-primary':''}" onclick="PreSheetModule.switchTab('customerPre')">客户预收款</button>
      </div></div><div class="card-body" id="preSheetContent"></div></div>`;
    this.renderTab();
  },
  switchTab(tab) { this.activeTab=tab; document.querySelectorAll('.card-header .btn').forEach(b=>b.classList.remove('btn-primary')); document.querySelector(`.card-header .btn[onclick*="${tab}"]`)?.classList.add('btn-primary'); this.renderTab(); },
  renderTab() { this.activeTab === 'supplierPre' ? this._render('supplierPrepayments','供应商','supplierId') : this._render('customerPrepayments','客户','customerId'); },

  _render(collection, partyLabel, partyField) {
    const list = DataStore.list(collection);
    const el = document.getElementById('preSheetContent');
    const totalBal = list.reduce((s,i)=>s+(i.balance||0),0);
    el.innerHTML = `<div class="toolbar"><button class="btn btn-primary" onclick="PreSheetModule.showForm('${collection}','${partyLabel}','${partyField}')"><i class="fas fa-plus"></i> 新增${partyLabel}预付款/预收款</button>
      <span style="color:var(--text-muted);font-size:13px">共 ${list.length} 条，可核销余额 ${Utils.money(totalBal)}</span></div>
      <div class="table-container"><table><thead><tr><th>单号</th><th>${partyLabel}</th><th>金额</th><th>可核销余额</th><th>方式</th><th>日期</th><th>备注</th></tr></thead>
        <tbody>${list.length ? list.map(i => {
          const party = DataStore.find(partyField==='supplierId'?'suppliers':'customers', i[partyField]);
          return `<tr><td>${i.code}</td><td>${party?.name||'-'}</td><td>${Utils.money(i.amount)}</td>
            <td style="color:${(i.balance||0)>0?'var(--success)':'var(--text-muted)'};font-weight:600">${Utils.money(i.balance)}</td>
            <td>${i.method||'-'}</td><td>${Utils.date(i.date)}</td><td>${i.remark||'-'}</td></tr>`;
        }).join('') : '<tr><td colspan="7"><div class="empty-state"><p>暂无数据</p></div></td></tr>'}</tbody></table></div>`;
  },

  showForm(collection, partyLabel, partyField) {
    const parties = partyField==='supplierId'?DataStore.list('suppliers'):DataStore.list('customers');
    const prefix = partyField==='supplierId'?'PRE-S-':'PRE-C-';
    const date = new Date().toISOString().slice(0,10);
    App.showModal(`新增${partyLabel}预付款/预收款`, `<form id="preSheetForm">
      <div class="form-row"><div class="form-group"><label>单号</label><input class="form-control" name="code" value="${App.genCode(prefix)}" readonly></div>
        <div class="form-group"><label>${partyLabel} <span style="color:var(--danger)">*</span></label>
          <select class="form-control" name="${partyField}" required><option value="">请选择</option>${parties.map(p=>`<option value="${p.id}">${p.name}</option>`).join('')}</select></div></div>
      <div class="form-row"><div class="form-group"><label>金额 (¥) <span style="color:var(--danger)">*</span></label><input class="form-control" name="amount" type="number" step="0.01" min="0.01" required></div>
        <div class="form-group"><label>方式</label><select class="form-control" name="method"><option>银行转账</option><option>现金</option><option>微信支付</option><option>支付宝</option></select></div></div>
      <div class="form-row"><div class="form-group"><label>日期</label><input class="form-control" name="date" type="date" value="${date}"></div>
        <div class="form-group"><label>备注</label><input class="form-control" name="remark"></div></div></form>`,
    { size:'sm', footer: `<button class="btn" onclick="App.closeModal(this)">取消</button><button class="btn btn-primary" onclick="PreSheetModule.save('${collection}','${partyField}')">保存</button>` });
  },

  save(collection, partyField) {
    const form=document.getElementById('preSheetForm'); if(!form) return;
    const data=App.serializeForm(form); const amount=parseFloat(data.amount);
    if(!amount||amount<=0){App.toast('请输入有效金额','error');return;}
    data.amount=amount; data.balance=amount;
    data[partyField]=parseInt(data[partyField]);
    DataStore.add(collection, data);
    App.closeModal(document.querySelector('.modal-overlay.show')); App.toast('已保存'); this.renderTab();
  }
};

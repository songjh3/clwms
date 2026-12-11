/**
 * PrepayModule — 预收预付管理（客户预收/供应商预付/承运商预付）
 */
const PrepayModule = {
  activeTab: 'customer',

  render(tab) {
    if (tab) this.activeTab = tab;
    const container = document.getElementById('mainContent');
    container.innerHTML = `<div class="card"><div class="card-header">
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn ${this.activeTab==='customer'?'btn-primary':''}" onclick="PrepayModule.switchTab('customer')">客户预收</button>
        <button class="btn ${this.activeTab==='supplier'?'btn-primary':''}" onclick="PrepayModule.switchTab('supplier')">供应商预付</button>
        <button class="btn ${this.activeTab==='carrier'?'btn-primary':''}" onclick="PrepayModule.switchTab('carrier')">承运商预付</button>
      </div></div>
      <div class="card-body" id="prepayContent"></div></div>`;
    this.renderTabContent();
  },

  switchTab(tab) { this.activeTab = tab; document.querySelectorAll('.card-header .btn').forEach(b=>b.classList.remove('btn-primary')); document.querySelector(`.card-header .btn[onclick*="${tab}"]`)?.classList.add('btn-primary'); this.renderTabContent(); },

  renderTabContent() { if (this.activeTab === 'customer') this._render('customerPrepayments', '客户', 'customerId'); else if (this.activeTab === 'supplier') this._render('supplierPrepayments', '供应商', 'supplierId'); else this._render('carrierPrepayments', '承运商', 'carrierId'); },

  _render(collection, partyLabel, partyField) {
    const list = DataStore.list(collection);
    const el = document.getElementById('prepayContent');
    const totalAmt = list.reduce((s,i) => s+(i.amount||0), 0);
    const totalBal = list.reduce((s,i) => s+(i.balance||0), 0);
    el.innerHTML = `<div class="toolbar"><button class="btn btn-primary" onclick="PrepayModule.showForm('${collection}','${partyLabel}','${partyField}')"><i class="fas fa-plus"></i> 新增${partyLabel}预收/预付</button>
      <span style="color:var(--text-muted);font-size:13px">共 ${list.length} 条，总额 ${Utils.money(totalAmt)}，可核销 ${Utils.money(totalBal)}</span></div>
      <div class="table-container"><table><thead><tr><th>单号</th><th>${partyLabel}</th><th>金额</th><th>可核销余额</th><th>方式</th><th>日期</th><th>备注</th></tr></thead>
        <tbody>${list.length ? list.map(i => {
          const party = partyField === 'customerId' ? DataStore.find('customers', i.customerId)
            : partyField === 'supplierId' ? DataStore.find('suppliers', i.supplierId)
            : DataStore.find('carriers', i.carrierId);
          const balColor = (i.balance||0) > 0 ? 'var(--success)' : 'var(--text-muted)';
          return `<tr><td>${i.code}</td><td>${party?.name||'-'}</td><td>${Utils.money(i.amount)}</td>
            <td style="color:${balColor};font-weight:600">${Utils.money(i.balance)}</td>
            <td>${i.method||'-'}</td><td>${Utils.date(i.date)}</td><td>${i.remark||'-'}</td></tr>`;
        }).join('') : `<tr><td colspan="7"><div class="empty-state"><i class="fas fa-hand-holding-usd"></i><p>暂无数据</p></div></td></tr>`}</tbody></table></div>`;
  },

  showForm(collection, partyLabel, partyField) {
    const parties = partyField === 'customerId' ? DataStore.list('customers') : partyField === 'supplierId' ? DataStore.list('suppliers') : DataStore.list('carriers');
    const prefix = partyField === 'customerId' ? 'PRE-C-' : partyField === 'supplierId' ? 'PRE-S-' : 'PRE-CV-';
    const date = new Date().toISOString().slice(0,10);
    App.showModal(`新增${partyLabel}预收/预付`, `<form id="prepayForm">
      <div class="form-row"><div class="form-group"><label>单号</label><input class="form-control" name="code" value="${App.genCode(prefix)}" readonly></div>
        <div class="form-group"><label>${partyLabel} <span style="color:var(--danger)">*</span></label>
          <select class="form-control" name="${partyField}" required><option value="">请选择</option>${parties.map(p => `<option value="${p.id}">${p.name}</option>`).join('')}</select></div></div>
      <div class="form-row"><div class="form-group"><label>金额 (¥) <span style="color:var(--danger)">*</span></label><input class="form-control" name="amount" type="number" step="0.01" min="0.01" required></div>
        <div class="form-group"><label>方式</label><select class="form-control" name="method"><option>银行转账</option><option>现金</option><option>微信支付</option><option>支付宝</option></select></div></div>
      <div class="form-row"><div class="form-group"><label>日期</label><input class="form-control" name="date" type="date" value="${date}"></div>
        <div class="form-group"><label>备注</label><input class="form-control" name="remark"></div></div>
      <input type="hidden" name="balance" value="0"></form>`,
    { size:'sm', footer: `<button class="btn" onclick="App.closeModal(this)">取消</button><button class="btn btn-primary" onclick="PrepayModule.save('${collection}','${partyField}')">保存</button>` });
  },

  save(collection, partyField) {
    const form = document.getElementById('prepayForm'); if (!form) return;
    const data = App.serializeForm(form); const amount = parseFloat(data.amount);
    if (!amount||amount<=0) { App.toast('请输入有效金额', 'error'); return; }
    data.amount = amount; data.balance = amount;
    if (partyField === 'customerId') data.customerId = parseInt(data.customerId);
    else if (partyField === 'supplierId') data.supplierId = parseInt(data.supplierId);
    else data.carrierId = parseInt(data.carrierId);
    DataStore.add(collection, data);
    App.closeModal(document.querySelector('.modal-overlay.show')); App.toast('已保存'); this.renderTabContent();
  }
};

/**
 * CustomerPreSheetModule — 客户预收款（独立页面，原 preSheet.js 拆出）
 */
const CustomerPreSheetModule = {
  render() {
    const container = document.getElementById('mainContent');
    const list = DataStore.list('customerPrepayments');
    const totalBal = list.reduce((s,i)=>s+(i.balance||0),0);
    container.innerHTML = `
      <div class="search-card">
        <div class="search-form">
          <input class="search-input" placeholder="搜索单号或客户..." id="cpsSearch" oninput="CustomerPreSheetModule.filter()">
        </div>
        <div class="action-bar">
          <button class="btn btn-primary" onclick="CustomerPreSheetModule.showForm()"><i class="fas fa-plus"></i> 新增预收款</button>
          <span style="color:var(--text-muted);font-size:13px">可核销余额 ${Utils.money(totalBal)}</span>
        </div>
      </div>
      <div class="card"><div class="card-header"><h2>客户预收款</h2></div><div class="card-body">
      <div class="table-container"><table><thead><tr><th>单号</th><th>客户</th><th>金额</th><th>可核销余额</th><th>方式</th><th>日期</th><th>备注</th></tr></thead>
        <tbody id="cpsTableBody">${this._buildRows(list)}</tbody></table></div></div></div>`;
    this._allData = list;
  },

  _buildRows(list) {
    if (!list.length) return '<tr><td colspan="7"><div class="empty-state"><p>暂无数据</p></div></td></tr>';
    return list.map(i => {const p=DataStore.find('customers',i.customerId);return `<tr><td>${i.code}</td><td>${p?.name||'-'}</td><td>${Utils.money(i.amount)}</td><td style="color:${(i.balance||0)>0?'var(--success)':'var(--text-muted)'};font-weight:600">${Utils.money(i.balance)}</td><td>${i.method||'-'}</td><td>${Utils.date(i.date)}</td><td>${i.remark||'-'}</td></tr>`;}).join('');
  },

  filter() {
    const kw = (document.getElementById('cpsSearch')?.value||'').toLowerCase();
    let list = this._allData||[];
    if (kw) list = list.filter(i => i.code.toLowerCase().includes(kw) || (DataStore.find('customers',i.customerId)?.name||'').toLowerCase().includes(kw));
    const tb = document.getElementById('cpsTableBody');
    if (tb) tb.innerHTML = this._buildRows(list);
  },
  showForm() {
    const parties=DataStore.list('customers'); const date=new Date().toISOString().slice(0,10);
    App.showModal('新增客户预收款', `<form id="cpsForm"><div class="form-row"><div class="form-group"><label>单号</label><input class="form-control" name="code" value="${App.genCode('PRE-C-')}" readonly></div>
      <div class="form-group"><label>客户 <span style="color:var(--danger)">*</span></label><select class="form-control" name="customerId" required><option value="">请选择</option>${parties.map(p=>`<option value="${p.id}">${p.name}</option>`).join('')}</select></div></div>
      <div class="form-row"><div class="form-group"><label>金额 (¥) <span style="color:var(--danger)">*</span></label><input class="form-control" name="amount" type="number" step="0.01" min="0.01" required></div>
      <div class="form-group"><label>方式</label><select class="form-control" name="method"><option>银行转账</option><option>现金</option><option>微信支付</option><option>支付宝</option></select></div></div>
      <div class="form-row"><div class="form-group"><label>日期</label><input class="form-control" name="date" type="date" value="${date}"></div>
      <div class="form-group"><label>备注</label><input class="form-control" name="remark"></div></div></form>`,
    {size:'sm',footer:`<button class="btn" onclick="App.closeModal(this)">取消</button><button class="btn btn-primary" onclick="CustomerPreSheetModule.save()">保存</button>`});
  },
  save() {
    const form=document.getElementById('cpsForm'); if(!form)return;
    const data=App.serializeForm(form); const amt=parseFloat(data.amount);
    if(!amt||amt<=0){App.toast('请输入有效金额','error');return;}
    data.amount=amt; data.balance=amt; data.customerId=parseInt(data.customerId);
    DataStore.add('customerPrepayments',data); App.closeModal(document.querySelector('.modal-overlay.show')); App.toast('已保存'); this.render();
  }
};

/**
 * CustomerFeeSheetModule — 客户费用单（独立页面，原 feeSheet.js 拆出）
 */
const CustomerFeeSheetModule = {
  render() {
    const container = document.getElementById('mainContent');
    const list = DataStore.list('customerFeeSheets');
    container.innerHTML = `
      <div class="search-card">
        <div class="search-form">
          <input class="search-input" placeholder="搜索单号或客户..." id="cfsSearch" oninput="CustomerFeeSheetModule.filter()">
        </div>
        <div class="action-bar">
          <button class="btn btn-primary" onclick="CustomerFeeSheetModule.showForm()"><i class="fas fa-plus"></i> 新增费用单</button>
        </div>
      </div>
      <div class="card"><div class="card-header"><h2>客户费用单</h2></div><div class="card-body">
      <div class="table-container"><table><thead><tr><th>单号</th><th>客户</th><th>费用项目</th><th>金额</th><th>日期</th><th>备注</th><th>操作</th></tr></thead>
        <tbody id="cfsTableBody">${this._buildRows(list)}</tbody></table></div></div></div>`;
    this._allData = list;
  },

  _buildRows(list) {
    if (!list.length) return '<tr><td colspan="7"><div class="empty-state"><p>暂无费用单</p></div></td></tr>';
    return list.map(s => {const cus=DataStore.find('customers',s.customerId);const item=DataStore.find('feeInItems',s.feeItemId);return `<tr><td>${s.code}</td><td>${cus?.name||'-'}</td><td>${item?.name||'-'}</td><td style="color:var(--success)">${Utils.money(s.amount)}</td><td>${Utils.date(s.date)}</td><td>${s.remark||'-'}</td><td><button class="btn btn-link danger" onclick="CustomerFeeSheetModule.deleteItem(${s.id})">删除</button></td></tr>`;}).join('');
  },

  filter() {
    const kw = (document.getElementById('cfsSearch')?.value||'').toLowerCase();
    let list = this._allData||[];
    if (kw) list = list.filter(s => s.code.toLowerCase().includes(kw) || (DataStore.find('customers',s.customerId)?.name||'').toLowerCase().includes(kw));
    const tb = document.getElementById('cfsTableBody');
    if (tb) tb.innerHTML = this._buildRows(list);
  },
  showForm() {
    const parties = DataStore.list('customers');
    const items = DataStore.list('feeInItems');
    const date = new Date().toISOString().slice(0,10);
    App.showModal('新增客户费用单', `<form id="cfsForm">
      <div class="form-row"><div class="form-group"><label>单号</label><input class="form-control" name="code" value="${App.genCode('CFS-')}" readonly></div>
        <div class="form-group"><label>客户 <span style="color:var(--danger)">*</span></label>
          <select class="form-control" name="customerId" required><option value="">请选择</option>${parties.map(p=>`<option value="${p.id}">${p.name}</option>`).join('')}</select></div></div>
      <div class="form-row"><div class="form-group"><label>费用项目</label><select class="form-control" name="feeItemId">${items.map(i=>`<option value="${i.id}">${i.name}</option>`).join('')}</select></div>
        <div class="form-group"><label>金额 (¥) <span style="color:var(--danger)">*</span></label><input class="form-control" name="amount" type="number" step="0.01" min="0.01" required></div></div>
      <div class="form-row"><div class="form-group"><label>日期</label><input class="form-control" name="date" type="date" value="${date}"></div>
        <div class="form-group"><label>备注</label><input class="form-control" name="remark"></div></div></form>`,
    { size:'sm', footer: `<button class="btn" onclick="App.closeModal(this)">取消</button><button class="btn btn-primary" onclick="CustomerFeeSheetModule.save()">保存</button>` });
  },
  save() {
    const form=document.getElementById('cfsForm'); if(!form) return;
    const data=App.serializeForm(form); const amount=parseFloat(data.amount);
    if(!amount||amount<=0){App.toast('请输入有效金额','error');return;}
    data.amount=amount; data.feeItemId=parseInt(data.feeItemId); data.customerId=parseInt(data.customerId);
    DataStore.add('customerFeeSheets', data);
    App.closeModal(document.querySelector('.modal-overlay.show')); App.toast('费用单已保存'); this.render();
  },
  deleteItem(id) { App.confirm('确定删除？',()=>{DataStore.remove('customerFeeSheets',id); App.toast('已删除'); this.render(); }); }
};

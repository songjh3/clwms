/**
 * FeeSheetModule — 费用单管理（供应商费用单+客户费用单，星云ERP结算模块复刻）
 */
const FeeSheetModule = {
  activeTab: 'supplier',
  render(tab) {
    if (tab) this.activeTab = tab;
    const container = document.getElementById('mainContent');
    container.innerHTML = `<div class="card"><div class="card-header">
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn ${this.activeTab==='supplier'?'btn-primary':''}" onclick="FeeSheetModule.switchTab('supplier')">供应商费用单</button>
        <button class="btn ${this.activeTab==='customer'?'btn-primary':''}" onclick="FeeSheetModule.switchTab('customer')">客户费用单</button>
      </div></div><div class="card-body" id="feeSheetContent"></div></div>`;
    this.renderTab();
  },
  switchTab(tab) { this.activeTab=tab; document.querySelectorAll('.card-header .btn').forEach(b=>b.classList.remove('btn-primary')); document.querySelector(`.card-header .btn[onclick*="${tab}"]`)?.classList.add('btn-primary'); this.renderTab(); },

  renderTab() {
    const el = document.getElementById('feeSheetContent');
    if (this.activeTab === 'supplier') this._render('supplierFeeSheets', '供应商', 'supplierId', '支出');
    else this._render('customerFeeSheets', '客户', 'customerId', '收入');
  },

  _render(collection, partyLabel, partyField, type) {
    const list = DataStore.list(collection);
    el = document.getElementById('feeSheetContent');
    el.innerHTML = `<div class="toolbar"><button class="btn btn-primary" onclick="FeeSheetModule.showForm('${collection}','${partyLabel}','${partyField}','${type}')"><i class="fas fa-plus"></i> 新增${partyLabel}费用单</button>
      <span style="color:var(--text-muted);font-size:13px">共 ${list.length} 单</span></div>
      <div class="table-container"><table><thead><tr><th>单号</th><th>${partyLabel}</th><th>费用项目</th><th>金额</th><th>日期</th><th>备注</th><th>操作</th></tr></thead>
        <tbody>${list.length ? list.map(s => {
          const party = DataStore.find(partyField === 'supplierId' ? 'suppliers' : 'customers', s[partyField]);
          const item = DataStore.find(type === '支出' ? 'feeOutItems' : 'feeInItems', s.feeItemId);
          return `<tr><td>${s.code}</td><td>${party?.name||'-'}</td><td>${item?.name||'-'}</td>
            <td style="color:${type==='支出'?'var(--danger)':'var(--success)'}">${Utils.money(s.amount)}</td>
            <td>${Utils.date(s.date)}</td><td>${s.remark||'-'}</td>
            <td><button class="btn btn-link danger" onclick="FeeSheetModule.deleteItem('${collection}',${s.id})">删除</button></td></tr>`;
        }).join('') : '<tr><td colspan="7"><div class="empty-state"><p>暂无费用单</p></div></td></tr>'}</tbody></table></div>`;
  },

  showForm(collection, partyLabel, partyField, type) {
    const parties = partyField === 'supplierId' ? DataStore.list('suppliers') : DataStore.list('customers');
    const items = type === '支出' ? DataStore.list('feeOutItems') : DataStore.list('feeInItems');
    const date = new Date().toISOString().slice(0,10);
    App.showModal(`新增${partyLabel}费用单`, `<form id="feeSheetForm">
      <div class="form-row"><div class="form-group"><label>单号</label><input class="form-control" name="code" value="${App.genCode(type==='支出'?'SFS-':'CFS-')}" readonly></div>
        <div class="form-group"><label>${partyLabel} <span style="color:var(--danger)">*</span></label>
          <select class="form-control" name="${partyField}" required><option value="">请选择</option>${parties.map(p=>`<option value="${p.id}">${p.name}</option>`).join('')}</select></div></div>
      <div class="form-row"><div class="form-group"><label>费用项目</label><select class="form-control" name="feeItemId">${items.map(i=>`<option value="${i.id}">${i.name}</option>`).join('')}</select></div>
        <div class="form-group"><label>金额 (¥) <span style="color:var(--danger)">*</span></label><input class="form-control" name="amount" type="number" step="0.01" min="0.01" required></div></div>
      <div class="form-row"><div class="form-group"><label>日期</label><input class="form-control" name="date" type="date" value="${date}"></div>
        <div class="form-group"><label>备注</label><input class="form-control" name="remark"></div></div></form>`,
    { size:'sm', footer: `<button class="btn" onclick="App.closeModal(this)">取消</button><button class="btn btn-primary" onclick="FeeSheetModule.save('${collection}','${partyField}')">保存</button>` });
  },

  save(collection, partyField) {
    const form=document.getElementById('feeSheetForm'); if(!form) return;
    const data=App.serializeForm(form);
    const amount=parseFloat(data.amount); if(!amount||amount<=0){App.toast('请输入有效金额','error');return;}
    data.amount = amount; data.feeItemId = parseInt(data.feeItemId);
    data[partyField] = parseInt(data[partyField]);
    DataStore.add(collection, data);
    App.closeModal(document.querySelector('.modal-overlay.show')); App.toast('费用单已保存'); this.renderTab();
  },

  deleteItem(collection, id) { App.confirm('确定删除？',()=>{DataStore.remove(collection,id); App.toast('已删除'); this.renderTab(); }); }
};

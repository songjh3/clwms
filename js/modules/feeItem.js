/**
 * FeeItemModule — 费用项目管理（收入项目+支出项目，星云ERP复刻）
 */
const FeeItemModule = {
  activeTab: 'in',
  render(tab) {
    if (tab) this.activeTab = tab;
    const container = document.getElementById('mainContent');
    container.innerHTML = `<div class="card"><div class="card-header">
      <div style="display:flex;gap:8px"><button class="btn ${this.activeTab==='in'?'btn-primary':''}" onclick="FeeItemModule.switchTab('in')">收入项目</button>
        <button class="btn ${this.activeTab==='out'?'btn-primary':''}" onclick="FeeItemModule.switchTab('out')">支出项目</button></div></div>
      <div class="card-body" id="feeContent"></div></div>`;
    this.renderTab();
  },
  switchTab(tab) { this.activeTab=tab; document.querySelectorAll('.card-header .btn').forEach(b=>b.classList.remove('btn-primary')); document.querySelector(`.card-header .btn[onclick*="${tab}"]`)?.classList.add('btn-primary'); this.renderTab(); },
  renderTab() { this.activeTab === 'in' ? this._render('收入', 'feeInItems') : this._render('支出', 'feeOutItems'); },

  _render(label, collection) {
    const list = DataStore.list(collection);
    const el = document.getElementById('feeContent');
    el.innerHTML = `<div class="toolbar"><button class="btn btn-primary" onclick="FeeItemModule.showForm('${collection}','${label}')"><i class="fas fa-plus"></i> 新增${label}项目</button>
      <span style="color:var(--text-muted);font-size:13px">共 ${list.length} 项</span></div>
      <div class="table-container"><table><thead><tr><th>编号</th><th>名称</th><th>描述</th><th>操作</th></tr></thead>
        <tbody>${list.length ? list.map(i => `<tr><td>${i.code}</td><td>${i.name}</td><td>${i.description||'-'}</td>
          <td><button class="btn btn-link" onclick="FeeItemModule.showForm('${collection}','${label}',${i.id})">编辑</button>
          <button class="btn btn-link danger" onclick="FeeItemModule.deleteItem('${collection}',${i.id})">删除</button></td></tr>`).join('') : '<tr><td colspan="4"><div class="empty-state"><p>暂无项目</p></div></td></tr>'}</tbody></table></div>`;
  },

  showForm(collection, label, id) {
    const item = id ? DataStore.find(collection, id) : null;
    App.showModal(item?'编辑项目':'新增项目', `<form id="feeForm">
      <div class="form-row"><div class="form-group"><label>编号</label><input class="form-control" name="code" value="${item?.code||App.genCode(label==='收入'?'FI':'FO')}" ${item?'readonly':''}></div>
        <div class="form-group"><label>名称 <span style="color:var(--danger)">*</span></label><input class="form-control" name="name" value="${item?.name||''}" required></div></div>
      <div class="form-group"><label>描述</label><textarea class="form-control" name="description">${item?.description||''}</textarea></div></form>`,
    { footer: `<button class="btn" onclick="App.closeModal(this)">取消</button><button class="btn btn-primary" onclick="FeeItemModule.save('${collection}',${id||''})">保存</button>` });
  },

  save(collection, id) {
    const form=document.getElementById('feeForm'); if(!form) return;
    const data=App.serializeForm(form); if(!data.name){App.toast('请输入名称','error');return;}
    if(id) { DataStore.update(collection, id, data); App.toast('已更新'); }
    else { DataStore.add(collection, data); App.toast('已新增'); }
    App.closeModal(document.querySelector('.modal-overlay.show')); this.renderTab();
  },

  deleteItem(collection, id) { App.confirm('确定删除？',()=>{DataStore.remove(collection,id); App.toast('已删除'); this.renderTab(); }); }
};

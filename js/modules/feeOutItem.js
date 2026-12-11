/**
 * FeeOutItemModule — 支出项目（独立页面，原 feeItem.js 拆出）
 */
const FeeOutItemModule = {
  render() {
    const container = document.getElementById('mainContent');
    const list = DataStore.list('feeOutItems');
    container.innerHTML = `
      <div class="search-card">
        <div class="search-form">
          <input class="search-input" placeholder="搜索支出项目名称..." id="foutSearch" oninput="FeeOutItemModule.filter()">
        </div>
        <div class="action-bar">
          <button class="btn btn-primary" onclick="FeeOutItemModule.showForm()"><i class="fas fa-plus"></i> 新增支出项目</button>
        </div>
      </div>
      <div class="card"><div class="card-header"><h2>支出项目</h2></div><div class="card-body">
      <div class="table-container"><table><thead><tr><th>编号</th><th>名称</th><th>描述</th><th>操作</th></tr></thead>
        <tbody id="foutTableBody">${this._buildRows(list)}</tbody></table></div></div></div>`;
    this._allData = list;
  },

  _buildRows(list) {
    if (!list.length) return '<tr><td colspan="4"><div class="empty-state"><p>暂无项目</p></div></td></tr>';
    return list.map(i => `<tr><td>${i.code}</td><td>${i.name}</td><td>${i.description||'-'}</td>
      <td><button class="btn btn-link" onclick="FeeOutItemModule.showForm(${i.id})">编辑</button>
      <button class="btn btn-link danger" onclick="FeeOutItemModule.deleteItem(${i.id})">删除</button></td></tr>`).join('');
  },

  filter() {
    const kw = (document.getElementById('foutSearch')?.value||'').toLowerCase();
    let list = this._allData||[];
    if (kw) list = list.filter(i => i.name.toLowerCase().includes(kw) || i.code.toLowerCase().includes(kw));
    const tb = document.getElementById('foutTableBody');
    if (tb) tb.innerHTML = this._buildRows(list);
  },
  showForm(id) {
    const item = id ? DataStore.find('feeOutItems', id) : null;
    App.showModal(item?'编辑支出项目':'新增支出项目', `<form id="foutForm">
      <div class="form-row"><div class="form-group"><label>编号</label><input class="form-control" name="code" value="${item?.code||App.genCode('FO')}" ${item?'readonly':''}></div>
        <div class="form-group"><label>名称 <span style="color:var(--danger)">*</span></label><input class="form-control" name="name" value="${item?.name||''}" required></div></div>
      <div class="form-group"><label>描述</label><textarea class="form-control" name="description">${item?.description||''}</textarea></div></form>`,
    { footer: `<button class="btn" onclick="App.closeModal(this)">取消</button><button class="btn btn-primary" onclick="FeeOutItemModule.save(${id||''})">保存</button>` });
  },
  save(id) {
    const form=document.getElementById('foutForm'); if(!form) return;
    const data=App.serializeForm(form); if(!data.name){App.toast('请输入名称','error');return;}
    if(id) { DataStore.update('feeOutItems', id, data); App.toast('已更新'); }
    else { DataStore.add('feeOutItems', data); App.toast('已新增'); }
    App.closeModal(document.querySelector('.modal-overlay.show')); this.render();
  },
  deleteItem(id) { App.confirm('确定删除？',()=>{DataStore.remove('feeOutItems',id); App.toast('已删除'); this.render(); }); }
};

/**
 * AddressModule — 地址管理（省市区基础数据，星云ERP复刻）
 */
const AddressModule = {
  render() {
    const container = document.getElementById('mainContent');
    const list = DataStore.list('addresses');
    container.innerHTML = `
      <div class="search-card">
        <div class="search-form">
          <input class="search-input" placeholder="搜索地址名称..." id="adrSearch" oninput="AddressModule.filter()">
        </div>
        <div class="action-bar">
          <button class="btn btn-primary" onclick="AddressModule.showForm()"><i class="fas fa-plus"></i> 新增地址</button>
        </div>
      </div>
      <div class="card"><div class="card-header"><h2>地址管理</h2></div><div class="card-body">
      <div class="table-container"><table><thead><tr><th>编号</th><th>名称</th><th>层级</th><th>上级</th><th>操作</th></tr></thead>
        <tbody id="adrTableBody">${this._buildRows(list)}</tbody></table></div></div></div>`;
    this._allData = list;
  },

  _buildRows(list) {
    if (!list.length) return '<tr><td colspan="5"><div class="empty-state"><p>暂无地址数据</p></div></td></tr>';
    return list.map(a => {const parent = a.parentId ? DataStore.find('addresses', a.parentId) : null; const levelMap = {1:'省/直辖市',2:'地级市',3:'区/县'}; return `<tr><td>${a.code}</td><td>${a.name}</td><td>${levelMap[a.level]||'--'}</td><td>${parent?.name||'-'}</td>
      <td><button class="btn btn-link" onclick="AddressModule.showForm(${a.id})">编辑</button>
      <button class="btn btn-link danger" onclick="AddressModule.deleteItem(${a.id})">删除</button></td></tr>`;}).join('');
  },

  filter() {
    const kw = (document.getElementById('adrSearch')?.value||'').toLowerCase();
    let list = this._allData||[];
    if (kw) list = list.filter(a => a.name.toLowerCase().includes(kw) || a.code.toLowerCase().includes(kw));
    const tb = document.getElementById('adrTableBody');
    if (tb) tb.innerHTML = this._buildRows(list);
  },

  showForm(id) {
    const item = id ? DataStore.find('addresses', id) : null;
    const parents = DataStore.list('addresses').filter(a => a.level < 3);
    App.showModal(item?'编辑地址':'新增地址', `<form id="addressForm">
      <div class="form-row"><div class="form-group"><label>编号</label><input class="form-control" name="code" value="${item?.code||App.genCode('ADR')}" ${item?'readonly':''}></div>
        <div class="form-group"><label>名称 <span style="color:var(--danger)">*</span></label><input class="form-control" name="name" value="${item?.name||''}" required></div></div>
      <div class="form-row"><div class="form-group"><label>层级</label><select class="form-control" name="level"><option value="1" ${item?.level===1?'selected':''}>省/直辖市</option>
        <option value="2" ${item?.level===2?'selected':''}>地级市</option><option value="3" ${item?.level===3?'selected':''}>区/县</option></select></div>
        <div class="form-group"><label>上级</label><select class="form-control" name="parentId"><option value="">无</option>
          ${parents.map(p => `<option value="${p.id}" ${item?.parentId===p.id?'selected':''}>${p.name}</option>`).join('')}</select></div></div></form>`,
    { footer: `<button class="btn" onclick="App.closeModal(this)">取消</button><button class="btn btn-primary" onclick="AddressModule.save(${id||''})">保存</button>` });
  },

  save(id) {
    const form = document.getElementById('addressForm'); if(!form) return;
    const data = App.serializeForm(form); if(!data.name) { App.toast('请输入名称','error'); return; }
    data.level = parseInt(data.level); data.parentId = data.parentId ? parseInt(data.parentId) : null;
    if(id) { DataStore.update('addresses', id, data); App.toast('已更新'); }
    else { DataStore.add('addresses', data); App.toast('已新增'); }
    App.closeModal(document.querySelector('.modal-overlay.show')); this.render();
  },

  deleteItem(id) { App.confirm('确定删除？',()=>{DataStore.remove('addresses',id); App.toast('已删除'); this.render(); }); }
};

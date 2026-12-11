/**
 * DeptModule — 部门管理（星云ERP 组织架构）
 */
const DeptModule = {
  render() {
    const container = document.getElementById('mainContent');
    const list = DataStore.list('departments');
    container.innerHTML = `
      <div class="search-card">
        <div class="search-form">
          <input class="search-input" placeholder="搜索部门名称..." id="deptSearch" oninput="DeptModule.filter()">
        </div>
        <div class="action-bar">
          <button class="btn btn-primary" onclick="DeptModule.showForm()"><i class="fas fa-plus"></i> 新增部门</button>
        </div>
      </div>
      <div class="card"><div class="card-header"><h2>部门管理</h2></div><div class="card-body">
      <div class="table-container"><table><thead><tr><th>编号</th><th>名称</th><th>负责人</th><th>电话</th><th>描述</th><th>操作</th></tr></thead>
        <tbody id="deptTableBody">${this._buildRows(list)}</tbody></table></div></div></div>`;
    this._allData = list;
  },

  _buildRows(list) {
    if (!list.length) return '<tr><td colspan="6"><div class="empty-state"><p>暂无部门</p></div></td></tr>';
    return list.map(d => `<tr><td>${d.code}</td><td><strong>${d.name}</strong></td>
      <td>${d.manager||'-'}</td><td>${d.phone||'-'}</td><td>${d.description||'-'}</td>
      <td><button class="btn btn-link" onclick="DeptModule.showForm(${d.id})">编辑</button>
      <button class="btn btn-link danger" onclick="DeptModule.deleteItem(${d.id})">删除</button></td></tr>`).join('');
  },

  filter() {
    const kw = (document.getElementById('deptSearch')?.value||'').toLowerCase();
    let list = this._allData||[];
    if (kw) list = list.filter(d => d.name.toLowerCase().includes(kw) || d.code.toLowerCase().includes(kw));
    const tb = document.getElementById('deptTableBody');
    if (tb) tb.innerHTML = this._buildRows(list);
  },

  showForm(id) {
    const item = id ? DataStore.find('departments', id) : null;
    App.showModal(item?'编辑部门':'新增部门', `<form id="deptForm">
      <div class="form-row"><div class="form-group"><label>部门编号</label><input class="form-control" name="code" value="${item?.code||App.genCode('DEPT')}" ${item?'readonly':''}></div>
        <div class="form-group"><label>名称 <span style="color:var(--danger)">*</span></label><input class="form-control" name="name" value="${item?.name||''}" required></div></div>
      <div class="form-row"><div class="form-group"><label>负责人</label><input class="form-control" name="manager" value="${item?.manager||''}"></div>
        <div class="form-group"><label>电话</label><input class="form-control" name="phone" value="${item?.phone||''}"></div></div>
      <div class="form-group"><label>描述</label><textarea class="form-control" name="description">${item?.description||''}</textarea></div></form>`,
    { footer: `<button class="btn" onclick="App.closeModal(this)">取消</button><button class="btn btn-primary" onclick="DeptModule.save(${id||''})">保存</button>` });
  },

  save(id) {
    const form = document.getElementById('deptForm'); if(!form) return;
    const data = App.serializeForm(form); if(!data.name) { App.toast('请输入名称','error'); return; }
    if(id) { DataStore.update('departments', id, data); App.toast('已更新'); }
    else { DataStore.add('departments', data); App.toast('已新增'); }
    App.closeModal(document.querySelector('.modal-overlay.show')); this.render();
  },

  deleteItem(id) { App.confirm('确定删除？', () => { DataStore.remove('departments', id); App.toast('已删除'); this.render(); }); }
};

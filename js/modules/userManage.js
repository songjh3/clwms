/**
 * UserManageModule — 用户管理（独立页面，原 system.js 拆出）
 */
const UserManageModule = {
  render() {
    const container = document.getElementById('mainContent');
    const users = DataStore.list('users');
    container.innerHTML = `
      <div class="search-card">
        <div class="search-form">
          <input class="search-input" placeholder="搜索用户名或姓名..." id="usrSearch" oninput="UserManageModule.filter()">
        </div>
        <div class="action-bar">
          <button class="btn btn-primary" onclick="UserManageModule.showForm()"><i class="fas fa-plus"></i> 新增用户</button>
        </div>
      </div>
      <div class="card"><div class="card-header"><h2>用户管理</h2></div><div class="card-body">
      <div class="table-container"><table><thead><tr><th>用户名</th><th>姓名</th><th>角色</th><th>创建时间</th><th>操作</th></tr></thead>
        <tbody id="usrTableBody">${this._buildRows(users)}</tbody></table></div></div></div>`;
    this._allData = users;
  },

  _buildRows(list) {
    if (!list.length) return '<tr><td colspan="5"><div class="empty-state"><p>暂无用户</p></div></td></tr>';
    return list.map(u => {
      const actions = u.username !== 'admin'
        ? `<button class="btn btn-link" onclick="UserManageModule.showForm(${u.id})">编辑</button><button class="btn btn-link danger" onclick="UserManageModule.deleteItem(${u.id})">删除</button>`
        : '<span style="color:var(--text-muted)">当前用户</span>';
      return `<tr><td><strong>${u.username}</strong></td><td>${u.name||'-'}</td>
        <td><span class="tag tag-blue">${u.role==='admin'?'管理员':'操作员'}</span></td>
        <td>${u.createdAt?u.createdAt.slice(0,10):'-'}</td><td>${actions}</td></tr>`;
    }).join('');
  },

  filter() {
    const kw = (document.getElementById('usrSearch')?.value||'').toLowerCase();
    let list = this._allData||[];
    if (kw) list = list.filter(u => u.username.toLowerCase().includes(kw) || (u.name||'').toLowerCase().includes(kw));
    const tb = document.getElementById('usrTableBody');
    if (tb) tb.innerHTML = this._buildRows(list);
  },

  showForm(id) {
    const item = id ? DataStore.find('users', id) : null;
    App.showModal(item?'编辑用户':'新增用户', `<form id="userForm">
      <div class="form-row"><div class="form-group"><label>用户名 <span style="color:var(--danger)">*</span></label><input class="form-control" name="username" value="${item?.username||''}" ${item?'readonly':''} required></div>
        <div class="form-group"><label>姓名</label><input class="form-control" name="name" value="${item?.name||''}"></div></div>
      <div class="form-row"><div class="form-group"><label>密码${item?' (留空不修改)':''} <span style="color:var(--danger)">*</span></label><input class="form-control" name="password" type="password" ${item?'':'required'}></div>
        <div class="form-group"><label>角色</label><select class="form-control" name="role"><option value="operator" ${item?.role==='operator'?'selected':''}>操作员</option><option value="admin" ${item?.role==='admin'?'selected':''}>管理员</option></select></div></div></form>`,
    { size:'sm', footer: `<button class="btn" onclick="App.closeModal(this)">取消</button><button class="btn btn-primary" onclick="UserManageModule.save(${id||''})">保存</button>` });
  },

  save(id) {
    const form=document.getElementById('userForm'); if(!form) return;
    const data=App.serializeForm(form); if(!data.username) { App.toast('请输入用户名','error'); return; }
    if(id) { const upd = { name: data.name, role: data.role }; if(data.password) upd.password=data.password; DataStore.update('users',id,upd); App.toast('已更新'); }
    else { if(!data.password) { App.toast('请设置密码','error');return; } if(DataStore.list('users').find(u=>u.username===data.username)) { App.toast('用户名已存在','error');return; } DataStore.add('users',data); App.toast('已新增'); }
    App.closeModal(document.querySelector('.modal-overlay.show')); this.render();
  },

  deleteItem(id) { App.confirm('确定删除？',()=>{DataStore.remove('users',id); App.toast('已删除'); this.render(); }); }
};

/**
 * MemberModule — 会员管理（星云ERP 基础信息扩展）
 */
const MemberModule = {
  render() {
    const container = document.getElementById('mainContent');
    const list = DataStore.list('members');
    container.innerHTML = `
      <div class="search-card">
        <div class="search-form">
          <input class="search-input" placeholder="搜索会员名称或编号..." id="memSearch" oninput="MemberModule.filter()">
        </div>
        <div class="action-bar">
          <button class="btn btn-primary" onclick="MemberModule.showForm()"><i class="fas fa-plus"></i> 新增会员</button>
        </div>
      </div>
      <div class="card"><div class="card-header"><h2>会员管理</h2></div><div class="card-body">
      <div class="table-container"><table><thead><tr><th>编号</th><th>名称</th><th>联系人</th><th>电话</th><th>等级</th><th>积分</th><th>地址</th><th>操作</th></tr></thead>
        <tbody id="memTableBody">${this._buildRows(list)}</tbody></table></div></div></div>`;
    this._allData = list;
  },

  _buildRows(list) {
    if (!list.length) return '<tr><td colspan="8"><div class="empty-state"><p>暂无会员</p></div></td></tr>';
    return list.map(m => `<tr><td>${m.code}</td><td>${m.name}</td><td>${m.contact||'-'}</td>
      <td>${m.phone||'-'}</td><td><span class="tag tag-blue">${m.level||'普通'}</span></td><td>${m.points||0}</td>
      <td>${m.address||'-'}</td>
      <td><button class="btn btn-link" onclick="MemberModule.showForm(${m.id})">编辑</button>
      <button class="btn btn-link danger" onclick="MemberModule.deleteItem(${m.id})">删除</button></td></tr>`).join('');
  },

  filter() {
    const kw = (document.getElementById('memSearch')?.value||'').toLowerCase();
    let list = this._allData||[];
    if (kw) list = list.filter(m => m.name.toLowerCase().includes(kw) || m.code.toLowerCase().includes(kw) || m.phone.includes(kw));
    const tb = document.getElementById('memTableBody');
    if (tb) tb.innerHTML = this._buildRows(list);
  },

  showForm(id) {
    const item = id ? DataStore.find('members', id) : null;
    const levels = ['普通','银卡','金卡','钻石'];
    App.showModal(item?'编辑会员':'新增会员', `<form id="memberForm">
      <div class="form-row"><div class="form-group"><label>会员编号</label><input class="form-control" name="code" value="${item?.code||App.genCode('M')}" ${item?'readonly':''}></div>
        <div class="form-group"><label>名称 <span style="color:var(--danger)">*</span></label><input class="form-control" name="name" value="${item?.name||''}" required></div></div>
      <div class="form-row"><div class="form-group"><label>联系人</label><input class="form-control" name="contact" value="${item?.contact||''}"></div>
        <div class="form-group"><label>电话</label><input class="form-control" name="phone" value="${item?.phone||''}"></div></div>
      <div class="form-row"><div class="form-group"><label>等级</label><select class="form-control" name="level">${levels.map(l=>`<option value="${l}" ${item?.level===l?'selected':''}>${l}</option>`).join('')}</select></div>
        <div class="form-group"><label>积分</label><input class="form-control" name="points" type="number" value="${item?.points||0}"></div></div>
      <div class="form-group"><label>地址</label><input class="form-control" name="address" value="${item?.address||''}"></div></form>`,
    { footer: `<button class="btn" onclick="App.closeModal(this)">取消</button><button class="btn btn-primary" onclick="MemberModule.save(${id||''})">保存</button>` });
  },

  save(id) {
    const form=document.getElementById('memberForm'); if(!form) return;
    const data=App.serializeForm(form); if(!data.name) { App.toast('请输入名称','error'); return; }
    data.points=parseInt(data.points)||0;
    if(id) { DataStore.update('members', id, data); App.toast('已更新'); }
    else { DataStore.add('members', data); App.toast('已新增'); }
    App.closeModal(document.querySelector('.modal-overlay.show')); this.render();
  },

  deleteItem(id) { App.confirm('确定删除？',()=>{DataStore.remove('members',id); App.toast('已删除'); this.render(); }); }
};

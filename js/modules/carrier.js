/**
 * CarrierModule — 承运商管理（独立页面）
 */
const CarrierModule = {
  render() {
    const container = document.getElementById('mainContent');
    const list = DataStore.list('carriers');
    container.innerHTML = `
      <div class="search-card">
        <div class="search-form">
          <input class="search-input" placeholder="搜索承运商名称..." id="cvSearch" oninput="CarrierModule.filter()">
        </div>
        <div class="action-bar">
          <button class="btn btn-primary" onclick="CarrierModule.showForm()"><i class="fas fa-plus"></i> 新增承运商</button>
        </div>
      </div>
      <div class="card"><div class="card-header"><h2>承运商管理</h2></div><div class="card-body">
      <div class="table-container"><table><thead><tr><th>编号</th><th>名称</th><th>联系人</th><th>电话</th><th>地址</th><th>操作</th></tr></thead>
        <tbody id="cvTableBody">${this._buildRows(list)}</tbody></table></div></div></div>`;
    this._allData = list;
  },

  _buildRows(list) {
    if (!list.length) return '<tr><td colspan="6"><div class="empty-state"><p>暂无承运商</p></div></td></tr>';
    return list.map(c => `<tr><td>${c.code}</td><td>${c.name}</td><td>${c.contact||'-'}</td>
      <td>${c.phone||'-'}</td><td>${c.address||'-'}</td>
      <td><button class="btn btn-link" onclick="CarrierModule.showForm(${c.id})">编辑</button>
      <button class="btn btn-link danger" onclick="CarrierModule.deleteItem(${c.id})">删除</button></td></tr>`).join('');
  },

  filter() {
    const kw = (document.getElementById('cvSearch')?.value||'').toLowerCase();
    let list = this._allData||[];
    if (kw) list = list.filter(c => c.name.toLowerCase().includes(kw) || c.code.toLowerCase().includes(kw));
    const tb = document.getElementById('cvTableBody');
    if (tb) tb.innerHTML = this._buildRows(list);
  },

  showForm(id) {
    const item = id ? DataStore.find('carriers', id) : null;
    App.showModal(item?'编辑承运商':'新增承运商', `<form id="carrierForm">
      <div class="form-row"><div class="form-group"><label>承运商编号</label><input class="form-control" name="code" value="${item?.code||App.genCode('CV')}" ${item?'readonly':''}></div>
        <div class="form-group"><label>名称 <span style="color:var(--danger)">*</span></label><input class="form-control" name="name" value="${item?.name||''}" required></div></div>
      <div class="form-row"><div class="form-group"><label>联系人</label><input class="form-control" name="contact" value="${item?.contact||''}"></div>
        <div class="form-group"><label>电话</label><input class="form-control" name="phone" value="${item?.phone||''}"></div></div>
      <div class="form-group"><label>地址</label><input class="form-control" name="address" value="${item?.address||''}"></div></form>`,
    { footer: `<button class="btn" onclick="App.closeModal(this)">取消</button><button class="btn btn-primary" onclick="CarrierModule.save(${id||''})">保存</button>` });
  },

  save(id) {
    const form = document.getElementById('carrierForm'); if (!form) return;
    const data = App.serializeForm(form); if (!data.name) { App.toast('请输入名称', 'error'); return; }
    if (id) { DataStore.update('carriers', id, data); App.toast('已更新'); }
    else { DataStore.add('carriers', data); App.toast('已新增'); }
    App.closeModal(document.querySelector('.modal-overlay.show')); this.render();
  },

  deleteItem(id) { App.confirm('确定删除？', () => { DataStore.remove('carriers', id); App.toast('已删除'); this.render(); }); }
};

/**
 * StockCellModule — 库位管理（仓库货架库位，星云ERP复刻）
 */
const StockCellModule = {
  render() {
    const container = document.getElementById('mainContent');
    const list = DataStore.list('stockCells');
    container.innerHTML = `
      <div class="search-card">
        <div class="search-form">
          <input class="search-input" placeholder="搜索库位名称或编号..." id="scSearch" oninput="StockCellModule.filter()">
        </div>
        <div class="action-bar">
          <button class="btn btn-primary" onclick="StockCellModule.showForm()"><i class="fas fa-plus"></i> 新增库位</button>
        </div>
      </div>
      <div class="card"><div class="card-header"><h2>库位管理</h2></div><div class="card-body">
      <div class="table-container"><table><thead><tr><th>编号</th><th>名称</th><th>所属仓库</th><th>区域</th><th>容量</th><th>操作</th></tr></thead>
        <tbody id="scTableBody">${this._buildRows(list)}</tbody></table></div></div></div>`;
    this._allData = list;
  },

  _buildRows(list) {
    if (!list.length) return '<tr><td colspan="6"><div class="empty-state"><p>暂无库位</p></div></td></tr>';
    return list.map(s => {const w = s.warehouseId ? DataStore.find('warehouses', s.warehouseId) : null; return `<tr><td>${s.code}</td><td>${s.name}</td><td>${w?.name||'-'}</td><td>${s.zone||'-'}</td><td>${s.capacity||'-'}</td><td><button class="btn btn-link" onclick="StockCellModule.showForm(${s.id})">编辑</button><button class="btn btn-link danger" onclick="StockCellModule.deleteItem(${s.id})">删除</button></td></tr>`;}).join('');
  },

  filter() {
    const kw = (document.getElementById('scSearch')?.value||'').toLowerCase();
    let list = this._allData||[];
    if (kw) list = list.filter(s => s.name.toLowerCase().includes(kw) || s.code.toLowerCase().includes(kw));
    const tb = document.getElementById('scTableBody');
    if (tb) tb.innerHTML = this._buildRows(list);
  },

  showForm(id) {
    const item = id ? DataStore.find('stockCells', id) : null;
    const warehouses = DataStore.list('warehouses');
    App.showModal(item?'编辑库位':'新增库位', `<form id="scForm">
      <div class="form-row"><div class="form-group"><label>库位编号</label><input class="form-control" name="code" value="${item?.code||App.genCode('LOC')}" ${item?'readonly':''}></div>
        <div class="form-group"><label>名称 <span style="color:var(--danger)">*</span></label><input class="form-control" name="name" value="${item?.name||''}" required></div></div>
      <div class="form-row"><div class="form-group"><label>所属仓库</label><select class="form-control" name="warehouseId"><option value="">请选择</option>
        ${warehouses.map(w=>`<option value="${w.id}" ${item?.warehouseId===w.id?'selected':''}>${w.name}</option>`).join('')}</select></div>
        <div class="form-group"><label>区域</label><input class="form-control" name="zone" value="${item?.zone||''}" placeholder="如：A区/B区"></div></div>
      <div class="form-row"><div class="form-group"><label>容量</label><input class="form-control" name="capacity" value="${item?.capacity||''}" placeholder="如：100件"></div></div></form>`,
    { footer: `<button class="btn" onclick="App.closeModal(this)">取消</button><button class="btn btn-primary" onclick="StockCellModule.save(${id||''})">保存</button>` });
  },

  save(id) {
    const form=document.getElementById('scForm'); if(!form) return;
    const data=App.serializeForm(form); if(!data.name) { App.toast('请输入名称','error'); return; }
    data.warehouseId = data.warehouseId ? parseInt(data.warehouseId) : null;
    if(id) { DataStore.update('stockCells', id, data); App.toast('已更新'); }
    else { DataStore.add('stockCells', data); App.toast('已新增'); }
    App.closeModal(document.querySelector('.modal-overlay.show')); this.render();
  },

  deleteItem(id) { App.confirm('确定删除？',()=>{DataStore.remove('stockCells',id); App.toast('已删除'); this.render(); }); }
};

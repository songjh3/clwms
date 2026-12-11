/**
 * ProductCenterModule — 商品中心扩展（分类 + 品牌 + 属性管理）
 */
const ProductCenterModule = {
  activeTab: 'category',

  render(tab) {
    if (tab) this.activeTab = tab;
    const container = document.getElementById('mainContent');
    container.innerHTML = `<div class="card"><div class="card-header">
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn ${this.activeTab==='category'?'btn-primary':''}" onclick="ProductCenterModule.switchTab('category')">商品分类</button>
        <button class="btn ${this.activeTab==='brand'?'btn-primary':''}" onclick="ProductCenterModule.switchTab('brand')">商品品牌</button>
      </div></div>
      <div class="card-body" id="pcContent"></div></div>`;
    this.renderTabContent();
  },

  switchTab(tab) { this.activeTab = tab; document.querySelectorAll('.card-header .btn').forEach(b=>b.classList.remove('btn-primary')); document.querySelector(`.card-header .btn[onclick*="${tab}"]`)?.classList.add('btn-primary'); this.renderTabContent(); },

  renderTabContent() { if (this.activeTab === 'category') this._renderCategory(); else this._renderBrand(); },

  /* ---- 商品分类 ---- */
  _renderCategory() {
    const list = DataStore.list('productCategories');
    const el = document.getElementById('pcContent');
    el.innerHTML = `<div class="search-card" style="margin-bottom:12px">
      <div class="search-form">
        <input class="search-input" placeholder="搜索分类名称..." id="catSearch" oninput="ProductCenterModule.filterCat()">
      </div>
      <div class="action-bar"><button class="btn btn-primary" onclick="ProductCenterModule.showCatForm()"><i class="fas fa-plus"></i> 新增分类</button></div>
    </div>
      <div class="table-container"><table><thead><tr><th>编号</th><th>名称</th><th>排序</th><th>操作</th></tr></thead>
        <tbody id="catTableBody">${this._buildCatRows(list)}</tbody></table></div>`;
    this._catData = list;
  },

  _buildCatRows(list) {
    if (!list.length) return '<tr><td colspan="4"><div class="empty-state"><p>暂无分类</p></div></td></tr>';
    return list.map(c => `<tr><td>${c.code}</td><td>${c.name}</td><td>${c.sortOrder||0}</td>
      <td><button class="btn btn-link" onclick="ProductCenterModule.showCatForm(${c.id})">编辑</button>
      <button class="btn btn-link danger" onclick="ProductCenterModule.deleteCat(${c.id})">删除</button></td></tr>`).join('');
  },

  filterCat() {
    const kw = (document.getElementById('catSearch')?.value||'').toLowerCase();
    let list = this._catData||[];
    if (kw) list = list.filter(c => c.name.toLowerCase().includes(kw));
    const tb = document.getElementById('catTableBody');
    if (tb) tb.innerHTML = this._buildCatRows(list);
  },

  showCatForm(id) {
    const item = id ? DataStore.find('productCategories', id) : null;
    App.showModal(item?'编辑分类':'新增分类', `<form id="catForm">
      <div class="form-row"><div class="form-group"><label>分类编号</label><input class="form-control" name="code" value="${item?.code||App.genCode('CAT')}" ${item?'readonly':''}></div>
        <div class="form-group"><label>名称 <span style="color:var(--danger)">*</span></label><input class="form-control" name="name" value="${item?.name||''}" required></div></div>
      <div class="form-group"><label>排序</label><input class="form-control" name="sortOrder" type="number" value="${item?.sortOrder||0}"></div></form>`,
    { footer: `<button class="btn" onclick="App.closeModal(this)">取消</button><button class="btn btn-primary" onclick="ProductCenterModule.saveCat(${id||''})">保存</button>` });
  },

  saveCat(id) {
    const form = document.getElementById('catForm'); if(!form) return;
    const data = App.serializeForm(form); if(!data.name) { App.toast('请输入名称','error'); return; }
    data.sortOrder = parseInt(data.sortOrder)||0;
    if(id) { DataStore.update('productCategories', id, data); App.toast('已更新'); }
    else { DataStore.add('productCategories', data); App.toast('已新增'); }
    App.closeModal(document.querySelector('.modal-overlay.show')); this.renderTabContent();
  },

  deleteCat(id) { App.confirm('确定删除？', () => { DataStore.remove('productCategories', id); App.toast('已删除'); this.renderTabContent(); }); },

  /* ---- 商品品牌 ---- */
  _renderBrand() {
    const list = DataStore.list('productBrands');
    const el = document.getElementById('pcContent');
    el.innerHTML = `<div class="search-card" style="margin-bottom:12px">
      <div class="search-form">
        <input class="search-input" placeholder="搜索品牌名称..." id="brSearch" oninput="ProductCenterModule.filterBrand()">
      </div>
      <div class="action-bar"><button class="btn btn-primary" onclick="ProductCenterModule.showBrandForm()"><i class="fas fa-plus"></i> 新增品牌</button></div>
    </div>
      <div class="table-container"><table><thead><tr><th>编号</th><th>名称</th><th>描述</th><th>操作</th></tr></thead>
        <tbody id="brTableBody">${this._buildBrandRows(list)}</tbody></table></div>`;
    this._brData = list;
  },

  _buildBrandRows(list) {
    if (!list.length) return '<tr><td colspan="4"><div class="empty-state"><p>暂无品牌</p></div></td></tr>';
    return list.map(b => `<tr><td>${b.code}</td><td>${b.name}</td><td>${b.description||'-'}</td>
      <td><button class="btn btn-link" onclick="ProductCenterModule.showBrandForm(${b.id})">编辑</button>
      <button class="btn btn-link danger" onclick="ProductCenterModule.deleteBrand(${b.id})">删除</button></td></tr>`).join('');
  },

  filterBrand() {
    const kw = (document.getElementById('brSearch')?.value||'').toLowerCase();
    let list = this._brData||[];
    if (kw) list = list.filter(b => b.name.toLowerCase().includes(kw));
    const tb = document.getElementById('brTableBody');
    if (tb) tb.innerHTML = this._buildBrandRows(list);
  },

  showBrandForm(id) {
    const item = id ? DataStore.find('productBrands', id) : null;
    App.showModal(item?'编辑品牌':'新增品牌', `<form id="brandForm">
      <div class="form-row"><div class="form-group"><label>品牌编号</label><input class="form-control" name="code" value="${item?.code||App.genCode('BR')}" ${item?'readonly':''}></div>
        <div class="form-group"><label>名称 <span style="color:var(--danger)">*</span></label><input class="form-control" name="name" value="${item?.name||''}" required></div></div>
      <div class="form-group"><label>描述</label><textarea class="form-control" name="description">${item?.description||''}</textarea></div></form>`,
    { footer: `<button class="btn" onclick="App.closeModal(this)">取消</button><button class="btn btn-primary" onclick="ProductCenterModule.saveBrand(${id||''})">保存</button>` });
  },

  saveBrand(id) {
    const form = document.getElementById('brandForm'); if(!form) return;
    const data = App.serializeForm(form); if(!data.name) { App.toast('请输入名称','error'); return; }
    if(id) { DataStore.update('productBrands', id, data); App.toast('已更新'); }
    else { DataStore.add('productBrands', data); App.toast('已新增'); }
    App.closeModal(document.querySelector('.modal-overlay.show')); this.renderTabContent();
  },

  deleteBrand(id) { App.confirm('确定删除？', () => { DataStore.remove('productBrands', id); App.toast('已删除'); this.renderTabContent(); }); }
};

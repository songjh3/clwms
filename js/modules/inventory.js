/**
 * InventoryModule — 库存总览（独立页面，原 inventory.js 拆出）
 */
const InventoryModule = {
  render() {
    const container = document.getElementById('mainContent');
    const products = DataStore.list('products');
    const totalValue = products.reduce((s, p) => s + (p.purchasePrice || 0) * (p.stock || 0), 0);
    const lowStockCount = products.filter(p => (p.stock || 0) <= (p.minStock || 0)).length;
    container.innerHTML = `
      <div class="card">
        <div class="card-header"><h2>库存总览</h2></div>
        <div class="card-body">
          <div style="display:flex;gap:16px;margin-bottom:16px">
            <div class="stat-card" style="flex:1">
              <div class="stat-icon" style="background:linear-gradient(135deg,#1890ff,#69c0ff)"><i class="fas fa-boxes"></i></div>
              <div class="stat-info"><h3>${products.reduce((s, p) => s + (p.stock || 0), 0)}</h3><p>库存总数量</p></div>
            </div>
            <div class="stat-card" style="flex:1">
              <div class="stat-icon" style="background:linear-gradient(135deg,#52c41a,#95de64)"><i class="fas fa-yen-sign"></i></div>
              <div class="stat-info"><h3>${Utils.money(totalValue)}</h3><p>库存总成本</p></div>
            </div>
            <div class="stat-card" style="flex:1">
              <div class="stat-icon" style="background:linear-gradient(135deg,#faad14,#ffd666)"><i class="fas fa-exclamation-triangle"></i></div>
              <div class="stat-info"><h3>${lowStockCount}</h3><p>低库存商品</p></div>
            </div>
          </div>
          <div class="toolbar">
            <input class="search-input" placeholder="搜索商品名称..." id="invSearch" oninput="InventoryModule.search()">
            <select class="form-select" id="invCategoryFilter" onchange="InventoryModule.search()">
              <option value="">全部分类</option>
              ${[...new Set(products.map(p => p.category).filter(Boolean))].map(c => `<option value="${c}">${c}</option>`).join('')}
            </select>
            <span style="color:var(--text-muted);font-size:13px">共 ${products.length} 种商品</span>
          </div>
          <div class="table-container">
            <table>
              <thead><tr><th>编号</th><th>名称</th><th>分类</th><th>单位</th><th>进价</th><th>售价</th><th>库存</th><th>最低库存</th><th>库存价值</th><th>状态</th></tr></thead>
              <tbody id="invTableBody">${this._rows(products)}</tbody>
            </table>
          </div>
        </div>
      </div>`;
  },

  _rows(list) {
    if (!list.length) return '<tr><td colspan="10"><div class="empty-state"><p>暂无商品数据</p></div></td></tr>';
    return list.map(p => {
      const low = (p.stock||0) <= (p.minStock||0);
      const over = (p.stock||0) >= (p.minStock||0)*5 && (p.minStock||0) > 0;
      let status = '<span class="tag tag-green">正常</span>';
      if (low) status = '<span class="tag tag-red">库存偏低</span>';
      if (over) status = '<span class="tag tag-orange">库存偏高</span>';
      return `<tr><td>${p.code}</td><td><strong>${p.name}</strong></td><td>${p.category||'-'}</td><td>${p.unit||'-'}</td>
        <td>${Utils.money(p.purchasePrice)}</td><td>${Utils.money(p.salePrice)}</td>
        <td>${p.stock}</td><td>${p.minStock}</td><td>${Utils.money((p.purchasePrice||0)*(p.stock||0))}</td><td>${status}</td></tr>`;
    }).join('');
  },

  search() {
    const kw = document.getElementById('invSearch')?.value?.toLowerCase() || '';
    const cat = document.getElementById('invCategoryFilter')?.value || '';
    let list = DataStore.list('products');
    if (kw) list = list.filter(p => p.name.toLowerCase().includes(kw) || p.code.toLowerCase().includes(kw));
    if (cat) list = list.filter(p => p.category === cat);
    const tbody = document.getElementById('invTableBody');
    if (tbody) tbody.innerHTML = this._rows(list);
  }
};

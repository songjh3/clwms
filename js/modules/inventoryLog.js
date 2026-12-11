/**
 * InventoryLogModule — 库存变动记录（独立页面，原 inventory.js 拆出）
 */
const InventoryLogModule = {
  render() {
    const container = document.getElementById('mainContent');
    const records = this._getRecords();
    container.innerHTML = `
      <div class="card">
        <div class="card-header"><h2>库存变动记录</h2></div>
        <div class="card-body">
          <div class="toolbar">
            <input class="search-input" placeholder="搜索单据号或商品..." id="logSearch" oninput="InventoryLogModule.search()">
            <select class="form-select" id="logTypeFilter" onchange="InventoryLogModule.search()">
              <option value="">全部类型</option>
              <option value="采购入库">采购入库</option>
              <option value="销售出库">销售出库</option>
            </select>
            <span style="color:var(--text-muted);font-size:13px">共 ${records.length} 条记录</span>
          </div>
          <div class="table-container">
            <table>
              <thead><tr><th>日期</th><th>单据号</th><th>类型</th><th>商品</th><th>数量</th><th>单价</th><th>对方</th></tr></thead>
              <tbody id="logTableBody">${this._rows(records)}</tbody>
            </table>
          </div>
        </div>
      </div>`;
    this._allRecords = records;
  },

  _getRecords() {
    const records = [];
    // 采购入库单
    DataStore.list('purchaseInbounds').forEach(inb => {
      const req = DataStore.find('purchaseRequisitions', inb.requisitionId);
      inb.items.forEach(item => {
        records.push({ date: inb.date||inb.createdAt?.slice(0,10), code: inb.code, type: '采购入库', productId: item.productId, qty: item.qty, price: item.price, party: req ? (DataStore.find('suppliers', req.supplierId)?.name||'-') : '-' });
      });
    });
    // 出库单
    DataStore.list('salesOutbounds').forEach(ob => {
      const order = DataStore.find('salesOrders', ob.orderId);
      ob.items.forEach(item => {
        records.push({ date: ob.date||ob.createdAt?.slice(0,10), code: ob.code, type: '销售出库', productId: item.productId, qty: -item.qty, price: item.price, party: order ? (DataStore.find('customers', order.customerId)?.name||'-') : '-' });
      });
    });
    // 兼容旧数据
    DataStore.list('purchases').forEach(p => { p.items.forEach(item => { records.push({ date: p.date||p.createdAt?.slice(0,10), code: p.code, type: '采购入库', productId: item.productId, qty: item.qty, price: item.price, party: DataStore.find('suppliers', p.supplierId)?.name||'-' }); }); });
    DataStore.list('sales').forEach(s => { s.items.forEach(item => { records.push({ date: s.date||s.createdAt?.slice(0,10), code: s.code, type: '销售出库', productId: item.productId, qty: -item.qty, price: item.price, party: DataStore.find('customers', s.customerId)?.name||'-' }); }); });
    records.sort((a, b) => (b.date||'').localeCompare(a.date||''));
    return records;
  },

  _rows(records) {
    if (!records.length) return '<tr><td colspan="7"><div class="empty-state"><i class="fas fa-history"></i><p>暂无变动记录</p></div></td></tr>';
    return records.map(r => {
      const p = DataStore.find('products', r.productId);
      const sign = r.qty > 0 ? `+${r.qty}` : r.qty;
      const color = r.qty > 0 ? 'var(--success)' : 'var(--danger)';
      const tag = r.type === '采购入库' ? 'tag-green' : 'tag-blue';
      return `<tr><td>${r.date}</td><td>${r.code}</td><td><span class="tag ${tag}">${r.type}</span></td>
        <td>${p?.name||'-'}</td><td style="color:${color};font-weight:600">${sign}</td>
        <td>${Utils.money(r.price)}</td><td>${r.party}</td></tr>`;
    }).join('');
  },

  search() {
    const kw = document.getElementById('logSearch')?.value?.toLowerCase()||'';
    const type = document.getElementById('logTypeFilter')?.value||'';
    let list = this._allRecords||[];
    if (kw) list = list.filter(r => r.code.toLowerCase().includes(kw) || (DataStore.find('products', r.productId)?.name||'').toLowerCase().includes(kw));
    if (type) list = list.filter(r => r.type === type);
    const tbody = document.getElementById('logTableBody');
    if (tbody) tbody.innerHTML = this._rows(list);
  }
};

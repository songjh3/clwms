/**
 * OrderModule — 销售订单（独立页面，原 sales.js 拆出）
 */
const OrderModule = {
  render() {
    const container = document.getElementById('mainContent');
    const list = DataStore.list('salesOrders');
    container.innerHTML = `
      <div class="search-card">
        <div class="search-form">
          <input class="search-input" placeholder="搜索单号或客户..." id="ordSearch" oninput="OrderModule.filter()">
          <select class="form-select" id="ordStatusFilter" onchange="OrderModule.filter()">
            <option value="">全部状态</option>
            <option value="pending">待审核</option>
            <option value="approved">已审核</option>
            <option value="partial">部分出库</option>
            <option value="completed">已完成</option>
          </select>
        </div>
        <div class="action-bar">
          <button class="btn btn-primary" onclick="OrderModule.showForm()"><i class="fas fa-plus"></i> 新建销售订单</button>
        </div>
      </div>
      <div class="card">
        <div class="card-header"><h2>销售订单</h2></div>
        <div class="card-body">
          <div class="table-container">
            <table>
              <thead><tr><th>单号</th><th>客户</th><th>商品数</th><th>总金额</th><th>日期</th><th>状态</th><th>操作</th></tr></thead>
              <tbody id="ordTableBody">${this._buildRows(list)}</tbody>
            </table>
          </div>
        </div>
      </div>
    `;
    this._allData = list;
  },

  _buildRows(list) {
    if (!list.length) return '<tr><td colspan="7"><div class="empty-state"><i class="fas fa-file-alt"></i><p>暂无销售订单</p></div></td></tr>';
    return list.map(o => this._row(o)).join('');
  },

  filter() {
    const kw = (document.getElementById('ordSearch')?.value||'').toLowerCase();
    const st = document.getElementById('ordStatusFilter')?.value||'';
    let list = this._allData||[];
    if (kw) list = list.filter(o => o.code.toLowerCase().includes(kw) || (DataStore.find('customers',o.customerId)?.name||'').toLowerCase().includes(kw));
    if (st) list = list.filter(o => o.status === st);
    const tb = document.getElementById('ordTableBody');
    if (tb) tb.innerHTML = this._buildRows(list);
  },

  _row(o) {
    const cus = DataStore.find('customers', o.customerId);
    const totalQty = o.items.reduce((s, i) => s + i.qty, 0);
    const sMap = { pending: '<span class="tag tag-orange">待审核</span>', approved: '<span class="tag tag-blue">已审核</span>', partial: '<span class="tag tag-blue">部分出库</span>', completed: '<span class="tag tag-green">已完成</span>' };
    let actions = `<button class="btn btn-link" onclick="OrderModule.view(${o.id})">查看</button>`;
    if (o.status === 'pending') {
      actions += `<button class="btn btn-link" style="color:var(--success)" onclick="OrderModule.approve(${o.id})">审核</button>`;
      actions += `<button class="btn btn-link danger" onclick="OrderModule.deleteItem(${o.id})">删除</button>`;
    }
    if (o.status === 'approved' || o.status === 'partial') {
      actions += `<button class="btn btn-link" style="color:var(--primary)" onclick="App.navigate('outbound');setTimeout(()=>OutboundModule.showForm(${o.id}),100)">出库</button>`;
    }
    return `<tr><td>${o.code}</td><td>${cus?.name || '-'}</td><td>${totalQty}</td>
      <td>${Utils.money(o.totalAmount)}</td><td>${Utils.date(o.date)}</td>
      <td>${sMap[o.status] || '-'}</td><td>${actions}</td></tr>`;
  },

  showForm() {
    const customers = DataStore.list('customers');
    const products = DataStore.list('products');
    const date = new Date().toISOString().slice(0, 10);
    const html = `
      <form id="orderForm">
        <div class="form-row">
          <div class="form-group"><label>订单号</label><input class="form-control" name="code" value="${App.genCode('SO-')}" readonly></div>
          <div class="form-group"><label>客户 <span style="color:var(--danger)">*</span></label>
            <select class="form-control" name="customerId" required><option value="">请选择</option>${customers.map(c => `<option value="${c.id}">${c.name}</option>`).join('')}</select></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>订单日期</label><input class="form-control" name="date" type="date" value="${date}"></div>
          <div class="form-group"><label>备注</label><input class="form-control" name="remark" placeholder="可选"></div>
        </div>
        <h4 style="margin:16px 0 8px;font-size:15px">订单明细</h4>
        <div class="table-container">
          <table class="line-items-table">
            <thead><tr><th style="width:35%">商品</th><th>单位</th><th>售价</th><th>数量</th><th>库存</th><th>小计</th><th>操作</th></tr></thead>
            <tbody id="orderItemsBody">${this._itemRow(products)}</tbody>
            <tfoot><tr><td colspan="2"><button type="button" class="btn btn-sm" onclick="OrderModule.addRow()"><i class="fas fa-plus"></i> 添加行</button></td>
              <td colspan="3" style="text-align:right"><strong>合计：</strong></td>
              <td><strong id="orderTotal">¥0.00</strong></td><td></td></tr></tfoot>
          </table>
        </div>
      </form>`;
    App.showModal('新建销售订单', html, { size: 'lg', footer: `
      <button class="btn" onclick="App.closeModal(this)">取消</button>
      <button class="btn btn-primary" onclick="OrderModule.save()">提交订单</button>` });
  },

  _itemRow(products) {
    return `<tr><td><select class="form-control" onchange="OrderModule.onItemChange(this)">
      <option value="">请选择</option>
      ${products.map(p => `<option value="${p.id}" data-price="${p.salePrice}" data-unit="${p.unit}" data-stock="${p.stock}">${p.name}</option>`).join('')}
    </select></td><td><span class="odr-unit">-</span></td>
    <td><input type="number" class="form-control odr-price" step="0.01" oninput="OrderModule.calcTotal()"></td>
    <td><input type="number" class="form-control odr-qty" min="1" value="1" oninput="OrderModule.calcTotal()"></td>
    <td><span class="odr-stock">-</span></td>
    <td><span class="odr-subtotal">¥0.00</span></td>
    <td><button type="button" class="btn btn-link danger" onclick="OrderModule.removeRow(this)"><i class="fas fa-trash"></i></button></td></tr>`;
  },

  addRow() { const t = document.createElement('tr'); t.innerHTML = this._itemRow(DataStore.list('products')); document.getElementById('orderItemsBody').appendChild(t); },
  removeRow(btn) { const tb = document.getElementById('orderItemsBody'); if (tb.children.length <= 1) { App.toast('至少保留一行', 'warning'); return; } btn.closest('tr').remove(); this.calcTotal(); },

  onItemChange(el) {
    const tr = el.closest('tr'); const opt = el.selectedOptions[0];
    tr.querySelector('.odr-unit').textContent = opt?.dataset?.unit || '-';
    tr.querySelector('.odr-stock').textContent = opt?.dataset?.stock || '0';
    const pi = tr.querySelector('.odr-price');
    if (opt?.value && (!pi.value || parseFloat(pi.value) === 0)) pi.value = opt.dataset.price || 0;
    this.calcTotal();
  },

  calcTotal() { let t = 0; document.querySelectorAll('#orderItemsBody tr').forEach(tr => { const p = parseFloat(tr.querySelector('.odr-price')?.value)||0; const q = parseInt(tr.querySelector('.odr-qty')?.value)||0; tr.querySelector('.odr-subtotal').textContent = Utils.money(p*q); t += p*q; }); document.getElementById('orderTotal').textContent = Utils.money(t); },

  save() {
    const form = document.getElementById('orderForm'); if (!form) return;
    const data = App.serializeForm(form); if (!data.customerId) { App.toast('请选择客户', 'error'); return; }
    const items = []; let valid = true;
    document.querySelectorAll('#orderItemsBody tr').forEach(tr => {
      const sel = tr.querySelector('select'); const price = parseFloat(tr.querySelector('.odr-price')?.value); const qty = parseInt(tr.querySelector('.odr-qty')?.value);
      if (sel?.value) { if (!price||price<=0||!qty||qty<=0) { valid = false; return; } items.push({ productId: parseInt(sel.value), price, qty, shippedQty: 0 }); }
    });
    if (!valid||!items.length) { App.toast('请检查明细', 'error'); return; }
    DataStore.add('salesOrders', { code: data.code, customerId: parseInt(data.customerId), date: data.date, remark: data.remark, items, totalAmount: items.reduce((s,i)=>s+i.price*i.qty,0), status: 'pending' });
    App.closeModal(document.querySelector('.modal-overlay.show')); App.toast(`订单 ${data.code} 已提交`); this.render();
  },

  approve(id) {
    App.confirm('审核通过后将创建待发货出库单（不扣库存），确定审核？', () => {
      const order = DataStore.find('salesOrders', id); if (!order) return;
      DataStore.update('salesOrders', id, { status: 'approved' });
      // 创建待发货出库单（status:'pending'，不扣库存）
      DataStore.add('salesOutbounds', { code: App.genCode('SOB-'), orderId: id, date: new Date().toISOString().slice(0,10), items: order.items.map(i => ({ productId: i.productId, price: i.price, qty: i.qty })), totalAmount: order.totalAmount, status: 'pending', carrierId: null, shippingFee: 0, remark: '审核自动创建，待发货' });
      App.toast(`订单 ${order.code} 已审核，已创建待发货出库单`); this.render();
    });
  },

  deleteItem(id) { App.confirm('确定删除该订单？', () => { DataStore.remove('salesOrders', id); App.toast('已删除'); this.render(); }); },

  view(id) {
    const o = DataStore.find('salesOrders', id); if (!o) return;
    const cus = DataStore.find('customers', o.customerId);
    const sMap = { pending: '待审核', approved: '已审核', partial: '部分出库', completed: '已完成' };
    const itemsHtml = o.items.map(i => { const p = DataStore.find('products', i.productId); const r = i.qty - (i.shippedQty||0); return `<tr><td>${p?.name||'-'}</td><td>${p?.unit||'-'}</td><td>${Utils.money(i.price)}</td><td>${i.qty}</td><td>${i.shippedQty||0}</td><td style="color:${r>0?'var(--danger)':'var(--success)'}">${r}</td><td>${Utils.money(i.price*i.qty)}</td></tr>`; }).join('');
    App.showModal(`订单详情 - ${o.code}`, `<div class="info-row">${[{l:'客户',v:cus?.name},{l:'状态',v:sMap[o.status]||o.status},{l:'日期',v:Utils.date(o.date)}].map(d=>`<div class="info-item"><span class="info-label">${d.l}</span><span class="info-value">${d.v}</span></div>`).join('')}</div>${o.remark?`<div style="margin-bottom:12px"><strong>备注：</strong>${o.remark}</div>`:''}<table><thead><tr><th>商品</th><th>单位</th><th>单价</th><th>数量</th><th>已出</th><th>未出</th><th>小计</th></tr></thead><tbody>${itemsHtml}</tbody><tfoot><tr><td colspan="6" style="text-align:right"><strong>合计：</strong></td><td><strong>${Utils.money(o.totalAmount)}</strong></td></tr></tfoot></table>`, { size: 'lg' });
  }
};

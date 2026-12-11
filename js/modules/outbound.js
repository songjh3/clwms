/**
 * OutboundModule — 出库单（待发货→发货，支持承运商和运费）
 */
const OutboundModule = {
  render() {
    const container = document.getElementById('mainContent');
    const list = DataStore.list('salesOutbounds');
    container.innerHTML = `
      <div class="search-card">
        <div class="search-form">
          <input class="search-input" placeholder="搜索单号或客户..." id="obSearch" oninput="OutboundModule.filter()">
          <select class="form-select" id="obStatusFilter" onchange="OutboundModule.filter()">
            <option value="">全部状态</option>
            <option value="pending">待发货</option>
            <option value="shipped">已发货</option>
          </select>
        </div>
        <div class="action-bar">
          <button class="btn btn-primary" onclick="OutboundModule.showForm()"><i class="fas fa-plus"></i> 新建出库单</button>
        </div>
      </div>
      <div class="card"><div class="card-header"><h2>出库单</h2></div><div class="card-body">
      <div class="table-container"><table><thead><tr><th>单号</th><th>来源订单</th><th>客户</th><th>金额</th><th>承运商</th><th>运费</th><th>状态</th><th>操作</th></tr></thead>
        <tbody id="obTableBody">${this._buildRows(list)}</tbody></table></div></div></div>`;
    this._allData = list;
  },

  _buildRows(list) {
    if (!list.length) return '<tr><td colspan="8"><div class="empty-state"><i class="fas fa-sign-out-alt"></i><p>暂无出库单</p></div></td></tr>';
    return list.map(ob => this._row(ob)).join('');
  },

  filter() {
    const kw = (document.getElementById('obSearch')?.value||'').toLowerCase();
    const st = document.getElementById('obStatusFilter')?.value||'';
    let list = this._allData||[];
    if (kw) list = list.filter(ob => {
      const order = DataStore.find('salesOrders', ob.orderId);
      const cus = order ? DataStore.find('customers', order.customerId) : null;
      return ob.code.toLowerCase().includes(kw) || (cus?.name||'').toLowerCase().includes(kw);
    });
    if (st) list = list.filter(ob => ob.status === st);
    const tb = document.getElementById('obTableBody');
    if (tb) tb.innerHTML = this._buildRows(list);
  },

  _row(ob) {
    const order = DataStore.find('salesOrders', ob.orderId);
    const cus = order ? DataStore.find('customers', order.customerId) : null;
    const carrier = ob.carrierId ? DataStore.find('carriers', ob.carrierId) : null;
    const statusHtml = ob.status === 'shipped' ? '<span class="tag tag-green">已发货</span>' : '<span class="tag tag-orange">待发货</span>';
    let actions = `<button class="btn btn-link" onclick="OutboundModule.view(${ob.id})">查看</button>`;
    if (ob.status === 'pending') {
      actions += `<button class="btn btn-link" style="color:var(--success)" onclick="OutboundModule.showShipForm(${ob.id})">发货</button>`;
    }
    return `<tr><td>${ob.code}</td><td>${order?.code||'-'}</td><td>${cus?.name||'-'}</td>
      <td>${Utils.money(ob.totalAmount)}</td><td>${carrier?.name||'-'}</td>
      <td>${Utils.money(ob.shippingFee)}</td><td>${statusHtml}</td><td>${actions}</td></tr>`;
  },

  showForm(orderId) {
    if (orderId) { this._showFormForOrder(orderId); return; }
    const orders = DataStore.list('salesOrders').filter(o => {
      if (o.status === 'pending' || o.status === 'completed') return false;
      return o.items.some(i => (i.qty - (i.shippedQty||0)) > 0);
    });
    if (!orders.length) { App.toast('没有可出库的订单', 'warning'); return; }
    App.showModal('选择出库订单', `<div style="padding:8px 0"><p style="margin-bottom:16px;color:var(--text-secondary)">选择要出库的销售订单：</p>
      ${orders.map(o => { const c = DataStore.find('customers', o.customerId); const r = o.items.reduce((s,i)=>s+(i.qty-(i.shippedQty||0)),0); return `<div style="padding:12px 16px;border:1px solid var(--border-color);border-radius:6px;margin-bottom:8px;cursor:pointer;transition:all .2s" onmouseover="this.style.borderColor='var(--primary)'" onmouseout="this.style.borderColor='var(--border-color)'" onclick="OutboundModule._showFormForOrder(${o.id})"><strong>${o.code}</strong> — ${c?.name||''}<span style="float:right;color:var(--text-muted)">剩余 ${r} 件 · ${Utils.money(o.totalAmount)}</span></div>`; }).join('')}</div>`, { size:'sm' });
  },

  _showFormForOrder(orderId) {
    App.closeModal(document.querySelector('.modal-overlay.show'));
    const order = DataStore.find('salesOrders', orderId); if (!order) return;
    const date = new Date().toISOString().slice(0,10);
    const carriers = DataStore.list('carriers');
    App.showModal('新建出库单', `<form id="outboundForm"><input type="hidden" name="orderId" value="${order.id}">
      <div class="form-row"><div class="form-group"><label>出库单号</label><input class="form-control" name="code" value="${App.genCode('SOB-')}" readonly></div>
        <div class="form-group"><label>来源订单</label><input class="form-control" value="${order.code}" readonly></div></div>
      <div class="form-row"><div class="form-group"><label>出库日期</label><input class="form-control" name="date" type="date" value="${date}"></div>
        <div class="form-group"><label>备注</label><input class="form-control" name="remark" placeholder="可选"></div></div>
      <h4 style="margin:16px 0 8px;font-size:15px">出库明细</h4>
      <div class="table-container"><table class="line-items-table"><thead><tr><th>商品</th><th>单位</th><th>售价</th><th>订单数</th><th>已出</th><th style="width:100px">本次出库</th><th>小计</th></tr></thead>
        <tbody id="outboundItemsBody">${order.items.map((item,idx)=>{const p=DataStore.find('products',item.productId);const r=item.qty-(item.shippedQty||0);if(r<=0)return '';return `<tr><td>${p?.name||'-'}<input type="hidden" name="items[${idx}][productId]" value="${item.productId}"></td><td>${p?.unit||'-'}</td><td><input type="number" class="form-control ob-price" name="items[${idx}][price]" value="${item.price}" step="0.01" oninput="OutboundModule.calcTotal()"></td><td>${item.qty}</td><td>${item.shippedQty||0}</td><td><input type="number" class="form-control ob-qty" name="items[${idx}][qty]" min="1" max="${r}" value="${Math.min(r,1)}" oninput="OutboundModule.calcTotal()"></td><td><span class="ob-subtotal">¥0.00</span></td></tr>`;}).join('')}</tbody>
        <tfoot><tr><td colspan="5" style="text-align:right"><strong>合计：</strong></td><td><strong id="outboundTotal">¥0.00</strong></td><td></td></tr></tfoot></table></div></form>`,
    { size:'lg', footer: `<button class="btn" onclick="App.closeModal(this)">取消</button><button class="btn btn-primary" onclick="OutboundModule.saveNew(${order.id})">确认创建</button>` });
  },

  calcTotal() { let t = 0; document.querySelectorAll('#outboundItemsBody tr').forEach(tr => { const p = parseFloat(tr.querySelector('.ob-price')?.value)||0; const q = parseInt(tr.querySelector('.ob-qty')?.value)||0; tr.querySelector('.ob-subtotal').textContent = Utils.money(p*q); t += p*q; }); if (document.getElementById('outboundTotal')) document.getElementById('outboundTotal').textContent = Utils.money(t); },

  saveNew(orderId) {
    const items = []; document.querySelectorAll('#outboundItemsBody tr').forEach(tr => { const pid = parseInt(tr.querySelector('[name$="[productId]"]')?.value); const price = parseFloat(tr.querySelector('.ob-price')?.value); const qty = parseInt(tr.querySelector('.ob-qty')?.value); if (pid && qty > 0) items.push({ productId: pid, price, qty }); });
    if (!items.length) { App.toast('请至少出库一种商品', 'error'); return; }
    const totalAmount = items.reduce((s,i) => s + i.price * i.qty, 0);
    DataStore.add('salesOutbounds', { code: document.querySelector('[name="code"]')?.value, orderId, date: document.querySelector('[name="date"]')?.value, remark: document.querySelector('[name="remark"]')?.value||'', items, totalAmount, status: 'pending', carrierId: null, shippingFee: 0 });
    const order = DataStore.find('salesOrders', orderId);
    if (order) {
      const newItems = order.items.map(oi => { const obItem = items.find(i => i.productId === oi.productId); if (obItem) oi.shippedQty = (oi.shippedQty||0)+obItem.qty; return oi; });
      DataStore.update('salesOrders', orderId, { items: newItems });
    }
    App.closeModal(document.querySelector('.modal-overlay.show')); App.toast('出库单已创建'); this.render();
  },

  /** 发货表单：选择承运商 + 填写运费 → 确认发货扣库存 */
  showShipForm(obId) {
    const ob = DataStore.find('salesOutbounds', obId); if (!ob) return;
    const carriers = DataStore.list('carriers');
    const html = `<form id="shipForm">
      <div class="form-group"><label>承运商 <span style="color:var(--danger)">*</span></label>
        <select class="form-control" name="carrierId" required><option value="">请选择</option>${carriers.map(c => `<option value="${c.id}">${c.name}</option>`).join('')}</select></div>
      <div class="form-group"><label>运费 (¥)</label><input class="form-control" name="shippingFee" type="number" step="0.01" value="0"></div>
      <div class="form-group"><label>发货备注</label><input class="form-control" name="remark" placeholder="可选"></div>
      <h4 style="margin:16px 0 8px;font-size:15px">发货商品确认</h4>
      <table class="line-items-table"><thead><tr><th>商品</th><th>单价</th><th>数量</th><th>小计</th></tr></thead>
        <tbody>${ob.items.map(i => { const p = DataStore.find('products', i.productId); return `<tr><td>${p?.name||'-'}</td><td>${Utils.money(i.price)}</td><td>${i.qty}</td><td>${Utils.money(i.price*i.qty)}</td></tr>`; }).join('')}</tbody></table></form>`;
    App.showModal('确认发货 - ' + ob.code, html, { size:'sm', footer: `<button class="btn" onclick="App.closeModal(this)">取消</button><button class="btn btn-success" onclick="OutboundModule.confirmShip(${obId})">确认发货</button>` });
  },

  confirmShip(obId) {
    const form = document.getElementById('shipForm'); if (!form) return;
    const data = App.serializeForm(form);
    const carrierId = parseInt(data.carrierId);
    if (!carrierId) { App.toast('请选择承运商', 'error'); return; }
    const shippingFee = parseFloat(data.shippingFee) || 0;
    const ob = DataStore.find('salesOutbounds', obId);
    if (!ob) return;

    // 更新出库单：状态、承运商、运费
    DataStore.update('salesOutbounds', obId, { status: 'shipped', carrierId, shippingFee, remark: data.remark || ob.remark });

    // 扣减库存
    ob.items.forEach(item => {
      const prod = DataStore.find('products', item.productId);
      if (prod) DataStore.update('products', item.productId, { stock: Math.max(0, (prod.stock||0) - item.qty) });
    });

    // 更新销售订单的 shippedQty 和状态
    const order = DataStore.find('salesOrders', ob.orderId);
    if (order) {
      const newItems = order.items.map(oi => {
        const obItem = ob.items.find(i => i.productId === oi.productId);
        if (obItem) oi.shippedQty = (oi.shippedQty||0) + obItem.qty;
        return oi;
      });
      const allDone = newItems.every(i => (i.shippedQty||0) >= i.qty);
      DataStore.update('salesOrders', ob.orderId, { items: newItems, status: allDone ? 'completed' : 'partial' });
    }

    App.closeModal(document.querySelector('.modal-overlay.show'));
    App.toast('发货成功，库存已扣减');
    this.render();
  },

  view(id) {
    const ob = DataStore.find('salesOutbounds', id); if (!ob) return;
    const order = DataStore.find('salesOrders', ob.orderId); const cus = order ? DataStore.find('customers', order.customerId) : null;
    const carrier = ob.carrierId ? DataStore.find('carriers', ob.carrierId) : null;
    const statusText = ob.status === 'shipped' ? '已发货' : '待发货';
    const itemsHtml = ob.items.map(i => { const p = DataStore.find('products', i.productId); return `<tr><td>${p?.name||'-'}</td><td>${p?.unit||'-'}</td><td>${Utils.money(i.price)}</td><td>${i.qty}</td><td>${Utils.money(i.price*i.qty)}</td></tr>`; }).join('');
    App.showModal(`出库单详情 - ${ob.code}`, `<div class="info-row">${[{l:'来源订单',v:order?.code},{l:'客户',v:cus?.name},{l:'日期',v:Utils.date(ob.date)},{l:'状态',v:statusText},{l:'承运商',v:carrier?.name||'-'},{l:'运费',v:Utils.money(ob.shippingFee)}].map(d=>`<div class="info-item"><span class="info-label">${d.l}</span><span class="info-value">${d.v||'-'}</span></div>`).join('')}</div>${ob.remark?`<div style="margin-bottom:12px"><strong>备注：</strong>${ob.remark}</div>`:''}<table><thead><tr><th>商品</th><th>单位</th><th>售价</th><th>数量</th><th>小计</th></tr></thead><tbody>${itemsHtml}</tbody><tfoot><tr><td colspan="4" style="text-align:right"><strong>合计：</strong></td><td><strong>${Utils.money(ob.totalAmount)}</strong></td></tr></tfoot></table>`, { size:'lg', footer: `<button class="btn" onclick="App.closeModal(this)">关闭</button><button class="btn btn-primary" onclick="OutboundModule.printDoc(${id})"><i class="fas fa-print"></i> 打印</button>` });
  },

  printDoc(id) {
    const ob = DataStore.find('salesOutbounds', id); if (!ob) return;
    const order = DataStore.find('salesOrders', ob.orderId); const cus = order ? DataStore.find('customers', order.customerId) : null;
    const carrier = ob.carrierId ? DataStore.find('carriers', ob.carrierId) : null;
    const itemsHtml = ob.items.map(i => { const p = DataStore.find('products', i.productId); return `<tr><td>${p?.name||'-'}</td><td>${p?.unit||'-'}</td><td>${Utils.money(i.price)}</td><td>${i.qty}</td><td>${Utils.money(i.price*i.qty)}</td></tr>`; }).join('');
    Utils.printDoc('销售出库单', `
      <div class="print-info">
        <span>单号：${ob.code}</span>
        <span>日期：${Utils.date(ob.date)}</span>
        <span>承运商：${carrier?.name||'-'}</span>
        <span>运费：${Utils.money(ob.shippingFee)}</span>
      </div>
      <h4 style="margin:8px 0 4px;font-size:13px;color:#666">收货方信息</h4>
      <div style="padding:10px 14px;border:1px solid #d9d9d9;border-radius:4px;margin-bottom:12px;font-size:13px;">
        <div><strong>${cus?.name||'-'}</strong></div>
        <div style="margin-top:4px;color:#666">
          <span>联系人：${cus?.contact||'-'}</span> &nbsp;|&nbsp;
          <span>电话：${cus?.phone||'-'}</span>
        </div>
        <div style="color:#666">地址：${cus?.address||'-'}</div>
      </div>
      ${ob.remark?`<p style="margin-bottom:8px;font-size:13px;color:#666">备注：${ob.remark}</p>`:''}
      <table><thead><tr><th>商品</th><th>单位</th><th>售价</th><th>数量</th><th>小计</th></tr></thead><tbody>${itemsHtml}</tbody></table>
      <div class="print-summary"><span>合计金额：<strong>${Utils.money(ob.totalAmount)}</strong></span></div>
    `);
  }
};

/**
 * InboundModule — 入库单（独立页面，原 purchase.js 拆出）
 */
const InboundModule = {
  render() {
    const container = document.getElementById('mainContent');
    const list = DataStore.list('purchaseInbounds');
    container.innerHTML = `
      <div class="search-card">
        <div class="search-form">
          <input class="search-input" placeholder="搜索单号或供应商..." id="inbSearch" oninput="InboundModule.filter()">
          <input class="search-input" placeholder="搜索申请单号..." id="inbReqSearch" oninput="InboundModule.filter()" style="min-width:150px">
        </div>
        <div class="action-bar">
          <button class="btn btn-primary" onclick="InboundModule.showForm()"><i class="fas fa-plus"></i> 新建收货单</button>
        </div>
      </div>
      <div class="card">
        <div class="card-header"><h2>收货单</h2></div>
        <div class="card-body">
          <div class="table-container">
            <table>
              <thead><tr><th>单号</th><th>来源订单</th><th>供应商</th><th>金额</th><th>日期</th><th>备注</th><th>操作</th></tr></thead>
              <tbody id="inbTableBody">${this._buildRows(list)}</tbody>
            </table>
          </div>
        </div>
      </div>
    `;
    this._allData = list;
  },

  _buildRows(list) {
    if (!list.length) return '<tr><td colspan="7"><div class="empty-state"><i class="fas fa-warehouse"></i><p>暂无收货单</p></div></td></tr>';
    return list.map(inb => {
      const req = DataStore.find('purchaseRequisitions', inb.requisitionId);
      const sup = req ? DataStore.find('suppliers', req.supplierId) : null;
      return `<tr><td>${inb.code}</td><td>${req?.code || '-'}</td>
        <td>${sup?.name || '-'}</td><td>${Utils.money(inb.totalAmount)}</td>
        <td>${Utils.date(inb.date)}</td><td>${inb.remark || '-'}</td>
        <td><button class="btn btn-link" onclick="InboundModule.view(${inb.id})">查看</button></td></tr>`;
    }).join('');
  },

  filter() {
    const kw = (document.getElementById('inbSearch')?.value||'').toLowerCase();
    const rq = (document.getElementById('inbReqSearch')?.value||'').toLowerCase();
    let list = this._allData||[];
    if (kw) list = list.filter(inb => {
      const req = DataStore.find('purchaseRequisitions', inb.requisitionId);
      const sup = req ? DataStore.find('suppliers', req.supplierId) : null;
      return inb.code.toLowerCase().includes(kw) || (sup?.name||'').toLowerCase().includes(kw);
    });
    if (rq) list = list.filter(inb => {
      const req = DataStore.find('purchaseRequisitions', inb.requisitionId);
      return (req?.code||'').toLowerCase().includes(rq);
    });
    const tb = document.getElementById('inbTableBody');
    if (tb) tb.innerHTML = this._buildRows(list);
  },

  showForm() {
    const reqs = DataStore.list('purchaseRequisitions').filter(r => {
      if (r.status === 'pending' || r.status === 'completed') return false;
      return r.items.some(i => (i.qty - (i.receivedQty || 0)) > 0);
    });
    if (!reqs.length) { App.toast('没有可入库的申请单，请先审核申请单', 'warning'); return; }
    const date = new Date().toISOString().slice(0, 10);
    const html = `
      <form id="inboundForm">
        <div class="form-row">
          <div class="form-group"><label>入库单号</label><input class="form-control" name="code" value="${App.genCode('PI-')}" readonly></div>
          <div class="form-group"><label>来源申请单 <span style="color:var(--danger)">*</span></label>
            <select class="form-control" name="requisitionId" id="inboundReqSelect" required onchange="InboundModule.onReqChange()">
              <option value="">请选择</option>
              ${reqs.map(r => { const s = DataStore.find('suppliers', r.supplierId); return `<option value="${r.id}">${r.code} - ${s?.name || ''}</option>`; }).join('')}
            </select></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>入库日期</label><input class="form-control" name="date" type="date" value="${date}"></div>
          <div class="form-group"><label>备注</label><input class="form-control" name="remark" placeholder="可选"></div>
        </div>
        <h4 style="margin:16px 0 8px;font-size:15px">入库明细</h4>
        <div class="table-container">
          <table class="line-items-table">
            <thead><tr><th>商品</th><th>单位</th><th>单价</th><th>申请数</th><th>已收</th><th style="width:100px">本次入库</th><th>小计</th></tr></thead>
            <tbody id="inboundItemsBody"><tr><td colspan="7" style="text-align:center;color:var(--text-muted)">请先选择来源申请单</td></tr></tbody>
            <tfoot><tr><td colspan="5" style="text-align:right"><strong>合计：</strong></td>
              <td><strong id="inboundTotal">¥0.00</strong></td><td></td></tr></tfoot>
          </table>
        </div>
      </form>`;
    App.showModal('新建入库单', html, { size: 'lg', footer: `
      <button class="btn" onclick="App.closeModal(this)">取消</button>
      <button class="btn btn-primary" onclick="InboundModule.save()">确认入库</button>` });
  },

  onReqChange() {
    const reqId = parseInt(document.getElementById('inboundReqSelect')?.value);
    const tbody = document.getElementById('inboundItemsBody');
    if (!reqId) { tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--text-muted)">请先选择来源申请单</td></tr>'; return; }
    const req = DataStore.find('purchaseRequisitions', reqId);
    if (!req) return;
    tbody.innerHTML = req.items.map((item, idx) => {
      const p = DataStore.find('products', item.productId);
      const remain = item.qty - (item.receivedQty || 0);
      if (remain <= 0) return '';
      return `<tr>
        <td>${p?.name || '-'}<input type="hidden" name="items[${idx}][productId]" value="${item.productId}"></td>
        <td>${p?.unit || '-'}</td>
        <td><input type="number" class="form-control inbound-price" name="items[${idx}][price]" value="${item.price}" step="0.01" oninput="InboundModule.calcTotal()"></td>
        <td>${item.qty}</td><td>${item.receivedQty || 0}</td>
        <td><input type="number" class="form-control inbound-qty" name="items[${idx}][qty]" min="1" max="${remain}" value="${Math.min(remain, 1)}" oninput="InboundModule.calcTotal()"></td>
        <td><span class="inbound-subtotal">¥0.00</span></td></tr>`;
    }).join('');
    this.calcTotal();
  },

  calcTotal() {
    let total = 0;
    document.querySelectorAll('#inboundItemsBody tr').forEach(tr => {
      const price = parseFloat(tr.querySelector('.inbound-price')?.value) || 0;
      const qty = parseInt(tr.querySelector('.inbound-qty')?.value) || 0;
      tr.querySelector('.inbound-subtotal').textContent = Utils.money(price * qty);
      total += price * qty;
    });
    document.getElementById('inboundTotal').textContent = Utils.money(total);
  },

  save() {
    const form = document.getElementById('inboundForm');
    if (!form) return;
    const data = App.serializeForm(form);
    const reqId = parseInt(data.requisitionId);
    if (!reqId) { App.toast('请选择来源申请单', 'error'); return; }
    const items = [];
    document.querySelectorAll('#inboundItemsBody tr').forEach(tr => {
      const pid = parseInt(tr.querySelector('[name$="[productId]"]')?.value);
      const price = parseFloat(tr.querySelector('.inbound-price')?.value);
      const qty = parseInt(tr.querySelector('.inbound-qty')?.value);
      if (pid && qty > 0) items.push({ productId: pid, price, qty });
    });
    if (!items.length) { App.toast('请至少入库一种商品', 'error'); return; }
    const totalAmount = items.reduce((s, i) => s + i.price * i.qty, 0);
    DataStore.add('purchaseInbounds', { code: data.code, requisitionId: reqId, date: data.date, remark: data.remark, items, totalAmount });
    const req = DataStore.find('purchaseRequisitions', reqId);
    if (req) {
      const newItems = req.items.map(ri => {
        const inboundItem = items.find(i => i.productId === ri.productId);
        if (inboundItem) ri.receivedQty = (ri.receivedQty || 0) + inboundItem.qty;
        return ri;
      });
      const allDone = newItems.every(i => i.receivedQty >= i.qty);
      DataStore.update('purchaseRequisitions', reqId, { items: newItems, status: allDone ? 'completed' : 'partial' });
    }
    items.forEach(item => {
      const prod = DataStore.find('products', item.productId);
      if (prod) DataStore.update('products', item.productId, { stock: (prod.stock || 0) + item.qty });
    });
    App.closeModal(document.querySelector('.modal-overlay.show'));
    App.toast(`入库单 ${data.code} 已创建`);
    this.render();
  },

  view(id) {
    const inb = DataStore.find('purchaseInbounds', id);
    if (!inb) return;
    const req = DataStore.find('purchaseRequisitions', inb.requisitionId);
    const sup = req ? DataStore.find('suppliers', req.supplierId) : null;
    const itemsHtml = inb.items.map(i => {
      const p = DataStore.find('products', i.productId);
      return `<tr><td>${p?.name || '-'}</td><td>${p?.unit || '-'}</td>
        <td>${Utils.money(i.price)}</td><td>${i.qty}</td><td>${Utils.money(i.price * i.qty)}</td></tr>`;
    }).join('');
    App.showModal(`入库单详情 - ${inb.code}`, `
      <div class="info-row">
        <div class="info-item"><span class="info-label">来源申请单</span><span class="info-value">${req?.code || '-'}</span></div>
        <div class="info-item"><span class="info-label">供应商</span><span class="info-value">${sup?.name || '-'}</span></div>
        <div class="info-item"><span class="info-label">日期</span><span class="info-value">${Utils.date(inb.date)}</span></div>
      </div>
      ${inb.remark ? `<div style="margin-bottom:12px"><strong>备注：</strong>${inb.remark}</div>` : ''}
      <table><thead><tr><th>商品</th><th>单位</th><th>单价</th><th>数量</th><th>小计</th></tr></thead>
        <tbody>${itemsHtml}</tbody>
        <tfoot><tr><td colspan="4" style="text-align:right"><strong>合计：</strong></td><td><strong>${Utils.money(inb.totalAmount)}</strong></td></tr></tfoot>
      </table>
    `, { size: 'lg', footer: `
      <button class="btn" onclick="App.closeModal(this)">关闭</button>
      <button class="btn btn-primary" onclick="InboundModule.printDoc(${id})"><i class="fas fa-print"></i> 打印</button>
    `});
  },

  printDoc(id) {
    const inb = DataStore.find('purchaseInbounds', id); if (!inb) return;
    const req = DataStore.find('purchaseRequisitions', inb.requisitionId);
    const sup = req ? DataStore.find('suppliers', req.supplierId) : null;
    const itemsHtml = inb.items.map(i => {
      const p = DataStore.find('products', i.productId);
      return `<tr><td>${p?.name||'-'}</td><td>${p?.unit||'-'}</td><td>${Utils.money(i.price)}</td><td>${i.qty}</td><td>${Utils.money(i.price*i.qty)}</td></tr>`;
    }).join('');
    Utils.printDoc('采购入库单', `
      <div class="print-info">
        <span>单号：${inb.code}</span>
        <span>供应商：${sup?.name||'-'}</span>
        <span>日期：${Utils.date(inb.date)}</span>
      </div>
      ${inb.remark?`<p style="margin-bottom:8px;font-size:13px;color:#666">备注：${inb.remark}</p>`:''}
      <table><thead><tr><th>商品</th><th>单位</th><th>单价</th><th>数量</th><th>小计</th></tr></thead><tbody>${itemsHtml}</tbody></table>
      <div class="print-summary"><span>合计金额：<strong>${Utils.money(inb.totalAmount)}</strong></span></div>
    `);
  }
};

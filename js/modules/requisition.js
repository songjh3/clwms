/**
 * RequisitionModule — 采购申请单（独立页面，原 purchase.js 拆出）
 */
const RequisitionModule = {
  render() {
    const container = document.getElementById('mainContent');
    const list = DataStore.list('purchaseRequisitions');
    container.innerHTML = `
      <div class="search-card">
        <div class="search-form">
          <input class="search-input" placeholder="搜索单号或供应商..." id="reqSearch" oninput="RequisitionModule.filter()">
          <select class="form-select" id="reqStatusFilter" onchange="RequisitionModule.filter()">
            <option value="">全部状态</option>
            <option value="pending">待审核</option>
            <option value="approved">已审核</option>
            <option value="partial">部分入库</option>
            <option value="completed">已完成</option>
          </select>
        </div>
        <div class="action-bar">
          <button class="btn btn-primary" onclick="RequisitionModule.showForm()"><i class="fas fa-plus"></i> 新建采购订单</button>
        </div>
      </div>
      <div class="card">
        <div class="card-header"><h2>采购订单</h2></div>
        <div class="card-body">
          <div class="table-container">
            <table>
              <thead><tr>
                <th>单号</th><th>供应商</th><th>商品数</th><th>总金额</th><th>日期</th><th>状态</th><th>操作</th>
              </tr></thead>
              <tbody id="reqTableBody">${this._buildRows(list)}</tbody>
            </table>
          </div>
        </div>
      </div>
    `;
    this._allData = list;
  },

  filter() {
    const kw = (document.getElementById('reqSearch')?.value||'').toLowerCase();
    const st = document.getElementById('reqStatusFilter')?.value||'';
    let list = this._allData||[];
    if (kw) list = list.filter(r => r.code.toLowerCase().includes(kw) || (DataStore.find('suppliers',r.supplierId)?.name||'').toLowerCase().includes(kw));
    if (st) list = list.filter(r => r.status === st);
    const tb = document.getElementById('reqTableBody');
    if (tb) tb.innerHTML = this._buildRows(list);
  },

  _buildRows(list) {
    if (!list.length) return '<tr><td colspan="7"><div class="empty-state"><i class="fas fa-file-invoice"></i><p>暂无数据</p></div></td></tr>';
    return list.map(r => this._row(r)).join('');
  },

  _row(r) {
    const sup = DataStore.find('suppliers', r.supplierId);
    const totalQty = r.items.reduce((s, i) => s + i.qty, 0);
    const statusMap = {
      pending: '<span class="tag tag-orange">待审核</span>',
      approved: '<span class="tag tag-blue">已审核</span>',
      partial: '<span class="tag tag-blue">部分入库</span>',
      completed: '<span class="tag tag-green">已完成</span>',
    };
    let actions = `<button class="btn btn-link" onclick="RequisitionModule.view(${r.id})">查看</button>`;
    if (r.status === 'pending') {
      actions += `<button class="btn btn-link" style="color:var(--success)" onclick="RequisitionModule.approve(${r.id})">审核</button>`;
      actions += `<button class="btn btn-link danger" onclick="RequisitionModule.deleteItem(${r.id})">删除</button>`;
    }
    return `<tr><td>${r.code}</td><td>${sup?.name || '-'}</td><td>${totalQty}</td>
      <td>${Utils.money(r.totalAmount)}</td><td>${Utils.date(r.date)}</td>
      <td>${statusMap[r.status] || '-'}</td><td>${actions}</td></tr>`;
  },

  showForm() {
    const suppliers = DataStore.list('suppliers');
    const products = DataStore.list('products');
    const date = new Date().toISOString().slice(0, 10);
    const html = `
      <form id="reqForm">
        <div class="form-row">
          <div class="form-group"><label>申请单号</label><input class="form-control" name="code" value="${App.genCode('PR-')}" readonly></div>
          <div class="form-group"><label>供应商 <span style="color:var(--danger)">*</span></label>
            <select class="form-control" name="supplierId" required>
              <option value="">请选择</option>${suppliers.map(s => `<option value="${s.id}">${s.name}</option>`).join('')}
            </select></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>申请日期</label><input class="form-control" name="date" type="date" value="${date}"></div>
          <div class="form-group"><label>备注</label><input class="form-control" name="remark" placeholder="可选"></div>
        </div>
        <h4 style="margin:16px 0 8px;font-size:15px">采购明细</h4>
        <div class="table-container">
          <table class="line-items-table">
            <thead><tr><th style="width:35%">商品</th><th>单位</th><th>单价</th><th style="width:12%">数量</th><th>小计</th><th style="width:8%">操作</th></tr></thead>
            <tbody id="reqItemsBody">${this._itemRow(products)}</tbody>
            <tfoot><tr><td colspan="2"><button type="button" class="btn btn-sm" onclick="RequisitionModule.addRow()"><i class="fas fa-plus"></i> 添加行</button></td>
              <td colspan="2" style="text-align:right"><strong>合计：</strong></td>
              <td><strong id="reqTotal">¥0.00</strong></td><td></td></tr></tfoot>
          </table>
        </div>
      </form>`;
    App.showModal('新建采购申请单', html, { size: 'lg', footer: `
      <button class="btn" onclick="App.closeModal(this)">取消</button>
      <button class="btn btn-primary" onclick="RequisitionModule.save()">提交申请</button>` });
  },

  _itemRow(products) {
    return `<tr><td><select class="form-control" onchange="RequisitionModule.onItemChange(this)">
      <option value="">请选择</option>
      ${products.map(p => `<option value="${p.id}" data-price="${p.purchasePrice}" data-unit="${p.unit}">${p.name}</option>`).join('')}
    </select></td><td><span class="req-unit">-</span></td>
    <td><input type="number" class="form-control req-price" step="0.01" oninput="RequisitionModule.calcTotal()"></td>
    <td><input type="number" class="form-control req-qty" min="1" value="1" oninput="RequisitionModule.calcTotal()"></td>
    <td><span class="req-subtotal">¥0.00</span></td>
    <td><button type="button" class="btn btn-link danger" onclick="RequisitionModule.removeRow(this)"><i class="fas fa-trash"></i></button></td></tr>`;
  },

  addRow() {
    const products = DataStore.list('products');
    const tr = document.createElement('tr');
    tr.innerHTML = this._itemRow(products);
    document.getElementById('reqItemsBody').appendChild(tr);
  },

  removeRow(btn) {
    const tbody = document.getElementById('reqItemsBody');
    if (tbody.children.length <= 1) { App.toast('至少保留一行', 'warning'); return; }
    btn.closest('tr').remove();
    this.calcTotal();
  },

  onItemChange(el) {
    const tr = el.closest('tr');
    const opt = el.selectedOptions[0];
    tr.querySelector('.req-unit').textContent = opt?.dataset?.unit || '-';
    const pi = tr.querySelector('.req-price');
    if (opt?.value && (!pi.value || parseFloat(pi.value) === 0)) pi.value = opt.dataset.price || 0;
    this.calcTotal();
  },

  calcTotal() {
    let total = 0;
    document.querySelectorAll('#reqItemsBody tr').forEach(tr => {
      const price = parseFloat(tr.querySelector('.req-price')?.value) || 0;
      const qty = parseInt(tr.querySelector('.req-qty')?.value) || 0;
      tr.querySelector('.req-subtotal').textContent = Utils.money(price * qty);
      total += price * qty;
    });
    document.getElementById('reqTotal').textContent = Utils.money(total);
  },

  save() {
    const form = document.getElementById('reqForm');
    if (!form) return;
    const data = App.serializeForm(form);
    if (!data.supplierId) { App.toast('请选择供应商', 'error'); return; }
    const items = [];
    let valid = true;
    document.querySelectorAll('#reqItemsBody tr').forEach(tr => {
      const sel = tr.querySelector('select');
      const price = parseFloat(tr.querySelector('.req-price')?.value);
      const qty = parseInt(tr.querySelector('.req-qty')?.value);
      if (sel?.value) {
        if (!price || price <= 0 || !qty || qty <= 0) { valid = false; return; }
        items.push({ productId: parseInt(sel.value), price, qty, receivedQty: 0 });
      }
    });
    if (!valid) { App.toast('请检查明细', 'error'); return; }
    if (!items.length) { App.toast('请至少选择一种商品', 'error'); return; }
    DataStore.add('purchaseRequisitions', {
      code: data.code, supplierId: parseInt(data.supplierId),
      date: data.date, remark: data.remark, items,
      totalAmount: items.reduce((s, i) => s + i.price * i.qty, 0), status: 'pending'
    });
    App.closeModal(document.querySelector('.modal-overlay.show'));
    App.toast(`申请单 ${data.code} 已提交`);
    this.render();
  },

  approve(id) {
    App.confirm('审核通过后将允许创建入库单，确定审核？', () => {
      DataStore.update('purchaseRequisitions', id, { status: 'approved' });
      App.toast('已审核通过');
      this.render();
    });
  },

  deleteItem(id) {
    App.confirm('确定删除该申请单？', () => {
      DataStore.remove('purchaseRequisitions', id);
      App.toast('已删除');
      this.render();
    });
  },

  view(id) {
    const r = DataStore.find('purchaseRequisitions', id);
    if (!r) return;
    const sup = DataStore.find('suppliers', r.supplierId);
    const sMap = { pending: '待审核', approved: '已审核', partial: '部分入库', completed: '已完成' };
    const itemsHtml = r.items.map(i => {
      const p = DataStore.find('products', i.productId);
      const remain = i.qty - (i.receivedQty || 0);
      return `<tr><td>${p?.name || '-'}</td><td>${p?.unit || '-'}</td>
        <td>${Utils.money(i.price)}</td><td>${i.qty}</td>
        <td>${i.receivedQty || 0}</td>
        <td style="color:${remain > 0 ? 'var(--danger)' : 'var(--success)'}">${remain}</td>
        <td>${Utils.money(i.price * i.qty)}</td></tr>`;
    }).join('');
    App.showModal(`申请单详情 - ${r.code}`, `
      <div class="info-row">
        <div class="info-item"><span class="info-label">供应商</span><span class="info-value">${sup?.name || '-'}</span></div>
        <div class="info-item"><span class="info-label">状态</span><span class="info-value">${sMap[r.status] || r.status}</span></div>
        <div class="info-item"><span class="info-label">日期</span><span class="info-value">${Utils.date(r.date)}</span></div>
      </div>
      ${r.remark ? `<div style="margin-bottom:12px"><strong>备注：</strong>${r.remark}</div>` : ''}
      <table><thead><tr><th>商品</th><th>单位</th><th>单价</th><th>数量</th><th>已收</th><th>未收</th><th>小计</th></tr></thead>
        <tbody>${itemsHtml}</tbody>
        <tfoot><tr><td colspan="6" style="text-align:right"><strong>合计：</strong></td><td><strong>${Utils.money(r.totalAmount)}</strong></td></tr></tfoot>
      </table>
    `, { size: 'lg' });
  }
};

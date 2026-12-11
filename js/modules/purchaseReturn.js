/**
 * PurchaseReturnModule — 采购退货单（选择采购收货单作为来源）
 */
const PurchaseReturnModule = {
  render() {
    const container = document.getElementById('mainContent');
    const list = DataStore.list('purchaseReturns');
    container.innerHTML = `
      <div class="search-card">
        <div class="search-form">
          <input class="search-input" placeholder="搜索单号或供应商..." id="prSearch" oninput="PurchaseReturnModule.filter()">
          <select class="form-select" id="prStatusFilter" onchange="PurchaseReturnModule.filter()">
            <option value="">全部状态</option>
            <option value="pending">待审核</option>
            <option value="approved">已退货</option>
          </select>
        </div>
        <div class="action-bar">
          <button class="btn btn-primary" onclick="PurchaseReturnModule.showForm()"><i class="fas fa-plus"></i> 新增退货单</button>
        </div>
      </div>
      <div class="card"><div class="card-header"><h2>退货单</h2></div><div class="card-body">
      <div class="table-container"><table><thead><tr><th>单号</th><th>来源收货单</th><th>供应商</th><th>商品数</th><th>退货金额</th><th>日期</th><th>状态</th><th>操作</th></tr></thead>
        <tbody id="prTableBody">${this._buildRows(list)}</tbody></table></div></div></div>`;
    this._allData = list;
  },

  _buildRows(list) {
    if (!list.length) return '<tr><td colspan="8"><div class="empty-state"><i class="fas fa-undo-alt"></i><p>暂无退货单</p></div></td></tr>';
    return list.map(r => this._row(r)).join('');
  },

  filter() {
    const kw = (document.getElementById('prSearch')?.value||'').toLowerCase();
    const st = document.getElementById('prStatusFilter')?.value||'';
    let list = this._allData||[];
    if (kw) list = list.filter(r => r.code.toLowerCase().includes(kw) || (DataStore.find('suppliers',r.supplierId)?.name||'').toLowerCase().includes(kw));
    if (st) list = list.filter(r => r.status === st);
    const tb = document.getElementById('prTableBody');
    if (tb) tb.innerHTML = this._buildRows(list);
  },

  _row(r) {
    const sup = DataStore.find('suppliers', r.supplierId);
    const inb = r.inboundId ? DataStore.find('purchaseInbounds', r.inboundId) : null;
    const sMap = { pending:'<span class="tag tag-orange">待审核</span>', approved:'<span class="tag tag-green">已退货</span>' };
    let actions = `<button class="btn btn-link" onclick="PurchaseReturnModule.view(${r.id})">查看</button>`;
    if (r.status === 'pending') {
      actions += `<button class="btn btn-link" style="color:var(--success)" onclick="PurchaseReturnModule.approve(${r.id})">审核</button>`;
      actions += `<button class="btn btn-link danger" onclick="PurchaseReturnModule.deleteItem(${r.id})">删除</button>`;
    }
    return `<tr><td>${r.code}</td><td>${inb?.code||'-'}</td><td>${sup?.name||'-'}</td><td>${r.items.reduce((s,i)=>s+i.qty,0)}</td>
      <td>${Utils.money(r.totalAmount)}</td><td>${Utils.date(r.date)}</td>
      <td>${sMap[r.status]||'-'}</td><td>${actions}</td></tr>`;
  },

  showForm() {
    // 显示已入库的收货单作为来源
    const inbounds = DataStore.list('purchaseInbounds').filter(inb => {
      const req = inb.requisitionId ? DataStore.find('purchaseRequisitions', inb.requisitionId) : null;
      return inb.items && inb.items.length > 0;
    });
    if (!inbounds.length) { App.toast('没有可退货的收货单，请先创建收货单', 'warning'); return; }
    const date = new Date().toISOString().slice(0,10);
    const html = `<form id="prForm">
      <div class="form-row"><div class="form-group"><label>退货单号</label><input class="form-control" name="code" value="${App.genCode('PRT-')}" readonly></div>
        <div class="form-group"><label>来源收货单 <span style="color:var(--danger)">*</span></label>
          <select class="form-control" name="inboundId" id="prInbound" required onchange="PurchaseReturnModule.onInboundChange()">
            <option value="">请选择收货单</option>
            ${inbounds.map(inb => {
              const req = inb.requisitionId ? DataStore.find('purchaseRequisitions', inb.requisitionId) : null;
              const sup = req ? DataStore.find('suppliers', req.supplierId) : null;
              return `<option value="${inb.id}" data-supplier="${sup?.id||''}" data-supplier-name="${sup?.name||''}">${inb.code} - ${sup?.name||''} (${Utils.money(inb.totalAmount)})</option>`;
            }).join('')}
          </select></div></div>
      <div class="form-row"><div class="form-group"><label>供应商</label><input class="form-control" id="prSupplier" readonly></div>
        <div class="form-group"><label>退货日期</label><input class="form-control" name="date" type="date" value="${date}"></div></div>
      <div class="form-group"><label>备注</label><input class="form-control" name="remark"></div>
      <h4 style="margin:16px 0 8px;font-size:15px">退货明细 <span style="font-weight:400;font-size:13px;color:var(--text-muted)">（选择收货单后自动加载商品，可修改数量）</span></h4>
      <div class="table-container"><table class="line-items-table"><thead><tr><th>商品</th><th>单位</th><th>进价</th><th>可退数量</th><th style="width:100px">退货数量</th><th>小计</th></tr></thead>
        <tbody id="prItemsBody"><tr><td colspan="6" style="text-align:center;color:var(--text-muted)">请先选择来源收货单</td></tr></tbody>
        <tfoot><tr><td colspan="4" style="text-align:right"><strong>合计：</strong></td><td><strong id="prTotal">¥0.00</strong></td><td></td></tr></tfoot></table></div>
      <input type="hidden" name="supplierId" id="prSupplierId"></form>`;
    App.showModal('新增采购退货单', html, { size:'lg', footer: `<button class="btn" onclick="App.closeModal(this)">取消</button><button class="btn btn-primary" onclick="PurchaseReturnModule.save()">提交退货</button>` });
  },

  onInboundChange() {
    const sel = document.getElementById('prInbound');
    const opt = sel.selectedOptions[0];
    const tbody = document.getElementById('prItemsBody');
    document.getElementById('prSupplier').value = opt?.dataset?.supplierName||'';
    document.getElementById('prSupplierId').value = opt?.dataset?.supplier||'';
    if (!opt || !opt.value) { tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text-muted)">请先选择来源收货单</td></tr>'; return; }
    const inb = DataStore.find('purchaseInbounds', parseInt(opt.value));
    if (!inb) return;
    tbody.innerHTML = inb.items.map((item, idx) => {
      const p = DataStore.find('products', item.productId);
      return `<tr>
        <td>${p?.name||'-'}<input type="hidden" name="items[${idx}][productId]" value="${item.productId}"></td>
        <td>${p?.unit||'-'}</td>
        <td><input type="number" class="form-control pr-price" name="items[${idx}][price]" value="${item.price}" step="0.01" oninput="PurchaseReturnModule.calcTotal()"></td>
        <td style="text-align:center">${item.qty}</td>
        <td><input type="number" class="form-control pr-qty" name="items[${idx}][qty]" min="1" max="${item.qty}" value="${Math.min(item.qty, 1)}" oninput="PurchaseReturnModule.calcTotal()"></td>
        <td><span class="pr-subtotal">¥0.00</span></td>
      </tr>`;
    }).join('');
    this.calcTotal();
  },

  calcTotal() {
    let total = 0;
    document.querySelectorAll('#prItemsBody tr').forEach(tr => {
      const price = parseFloat(tr.querySelector('.pr-price')?.value)||0;
      const qty = parseInt(tr.querySelector('.pr-qty')?.value)||0;
      tr.querySelector('.pr-subtotal').textContent = Utils.money(price * qty);
      total += price * qty;
    });
    document.getElementById('prTotal').textContent = Utils.money(total);
  },

  save() {
    const form=document.getElementById('prForm'); if(!form) return;
    const inboundId = parseInt(document.getElementById('prInbound')?.value);
    const supplierId = parseInt(document.getElementById('prSupplierId')?.value);
    if (!inboundId || !supplierId) { App.toast('请选择来源收货单', 'error'); return; }
    const code = document.querySelector('[name="code"]')?.value;
    const date = document.querySelector('[name="date"]')?.value;
    const remark = document.querySelector('[name="remark"]')?.value;
    const items = [];
    document.querySelectorAll('#prItemsBody tr').forEach(tr => {
      const pid = parseInt(tr.querySelector('[name$="[productId]"]')?.value);
      const price = parseFloat(tr.querySelector('.pr-price')?.value);
      const qty = parseInt(tr.querySelector('.pr-qty')?.value);
      if (pid && qty > 0) items.push({ productId: pid, price, qty });
    });
    if (!items.length) { App.toast('请至少退货一种商品', 'error'); return; }
    const totalAmount = items.reduce((s,i) => s + i.price * i.qty, 0);
    DataStore.add('purchaseReturns', { code, inboundId, supplierId, date, remark, items, totalAmount, status: 'pending' });
    App.closeModal(document.querySelector('.modal-overlay.show')); App.toast(`退货单 ${code} 已提交`); this.render();
  },

  approve(id) { App.confirm('审核确认退货？',()=>{
    const r = DataStore.find('purchaseReturns', id);
    if (r) {
      r.items.forEach(item => { const p = DataStore.find('products', item.productId); if(p) DataStore.update('products', item.productId, { stock: Math.max(0, (p.stock||0) - item.qty) }); });
      DataStore.update('purchaseReturns', id, { status: 'approved' });
    }
    App.toast('已审核'); this.render();
  }); },
  deleteItem(id) { App.confirm('确定删除？',()=>{DataStore.remove('purchaseReturns',id); App.toast('已删除'); this.render(); }); },

  view(id) {
    const r=DataStore.find('purchaseReturns',id); if(!r) return;
    const sup=DataStore.find('suppliers',r.supplierId);
    const inb = r.inboundId ? DataStore.find('purchaseInbounds', r.inboundId) : null;
    const itemsHtml=r.items.map(i=>{const p=DataStore.find('products',i.productId); return `<tr><td>${p?.name||'-'}</td><td>${p?.unit||'-'}</td><td>${Utils.money(i.price)}</td><td>${i.qty}</td><td>${Utils.money(i.price*i.qty)}</td></tr>`;}).join('');
    App.showModal(`退货单详情 - ${r.code}`, `<div class="info-row">${[{l:'来源收货单',v:inb?.code},{l:'供应商',v:sup?.name},{l:'状态',v:r.status==='approved'?'已退货':'待审核'},{l:'日期',v:Utils.date(r.date)}].map(d=>`<div class="info-item"><span class="info-label">${d.l}</span><span class="info-value">${d.v||'-'}</span></div>`).join('')}</div>${r.remark?`<div>备注：${r.remark}</div>`:''}<table><thead><tr><th>商品</th><th>单位</th><th>进价</th><th>数量</th><th>小计</th></tr></thead><tbody>${itemsHtml}</tbody><tfoot><tr><td colspan="4" style="text-align:right"><strong>合计：</strong></td><td><strong>${Utils.money(r.totalAmount)}</strong></td></tr></tfoot></table>`,{size:'lg'});
  }
};

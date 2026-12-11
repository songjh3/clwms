/**
 * SalesReturnModule — 销售退货单（选择出库单作为来源）
 */
const SalesReturnModule = {
  render() {
    const container = document.getElementById('mainContent');
    const list = DataStore.list('salesReturns');
    container.innerHTML = `
      <div class="search-card">
        <div class="search-form">
          <input class="search-input" placeholder="搜索单号或客户..." id="srSearch" oninput="SalesReturnModule.filter()">
          <select class="form-select" id="srStatusFilter" onchange="SalesReturnModule.filter()">
            <option value="">全部状态</option>
            <option value="pending">待审核</option>
            <option value="approved">已退货</option>
          </select>
        </div>
        <div class="action-bar">
          <button class="btn btn-primary" onclick="SalesReturnModule.showForm()"><i class="fas fa-plus"></i> 新增退货单</button>
        </div>
      </div>
      <div class="card"><div class="card-header"><h2>退货单</h2></div><div class="card-body">
      <div class="table-container"><table><thead><tr><th>单号</th><th>来源出库单</th><th>客户</th><th>商品数</th><th>退货金额</th><th>日期</th><th>状态</th><th>操作</th></tr></thead>
        <tbody id="srTableBody">${this._buildRows(list)}</tbody></table></div></div></div>`;
    this._allData = list;
  },

  _buildRows(list) {
    if (!list.length) return '<tr><td colspan="8"><div class="empty-state"><i class="fas fa-undo"></i><p>暂无退货单</p></div></td></tr>';
    return list.map(r => this._row(r)).join('');
  },

  filter() {
    const kw = (document.getElementById('srSearch')?.value||'').toLowerCase();
    const st = document.getElementById('srStatusFilter')?.value||'';
    let list = this._allData||[];
    if (kw) list = list.filter(r => r.code.toLowerCase().includes(kw) || (DataStore.find('customers',r.customerId)?.name||'').toLowerCase().includes(kw));
    if (st) list = list.filter(r => r.status === st);
    const tb = document.getElementById('srTableBody');
    if (tb) tb.innerHTML = this._buildRows(list);
  },

  _row(r) {
    const cus = DataStore.find('customers', r.customerId);
    const ob = r.outboundId ? DataStore.find('salesOutbounds', r.outboundId) : null;
    const sMap = { pending:'<span class="tag tag-orange">待审核</span>', approved:'<span class="tag tag-green">已退货</span>' };
    let actions = `<button class="btn btn-link" onclick="SalesReturnModule.view(${r.id})">查看</button>`;
    if (r.status === 'pending') {
      actions += `<button class="btn btn-link" style="color:var(--success)" onclick="SalesReturnModule.approve(${r.id})">审核</button>`;
      actions += `<button class="btn btn-link danger" onclick="SalesReturnModule.deleteItem(${r.id})">删除</button>`;
    }
    return `<tr><td>${r.code}</td><td>${ob?.code||'-'}</td><td>${cus?.name||'-'}</td><td>${r.items.reduce((s,i)=>s+i.qty,0)}</td>
      <td>${Utils.money(r.totalAmount)}</td><td>${Utils.date(r.date)}</td>
      <td>${sMap[r.status]||'-'}</td><td>${actions}</td></tr>`;
  },

  showForm() {
    const outbounds = DataStore.list('salesOutbounds').filter(ob => ob.status === 'shipped' && ob.items && ob.items.length > 0);
    if (!outbounds.length) { App.toast('没有可退货的出库单，请先创建已发货的出库单', 'warning'); return; }
    const date = new Date().toISOString().slice(0,10);
    const html = `<form id="srForm">
      <div class="form-row"><div class="form-group"><label>退货单号</label><input class="form-control" name="code" value="${App.genCode('SRT-')}" readonly></div>
        <div class="form-group"><label>来源出库单 <span style="color:var(--danger)">*</span></label>
          <select class="form-control" name="outboundId" id="srOutbound" required onchange="SalesReturnModule.onOutboundChange()">
            <option value="">请选择出库单</option>
            ${outbounds.map(ob => {
              const order = DataStore.find('salesOrders', ob.orderId);
              const cus = order ? DataStore.find('customers', order.customerId) : null;
              return `<option value="${ob.id}" data-customer="${cus?.id||''}" data-customer-name="${cus?.name||''}">${ob.code} - ${cus?.name||''} (${Utils.money(ob.totalAmount)})</option>`;
            }).join('')}
          </select></div></div>
      <div class="form-row"><div class="form-group"><label>客户</label><input class="form-control" id="srCustomer" readonly></div>
        <div class="form-group"><label>退货日期</label><input class="form-control" name="date" type="date" value="${date}"></div></div>
      <div class="form-group"><label>备注</label><input class="form-control" name="remark"></div>
      <h4 style="margin:16px 0 8px;font-size:15px">退货明细 <span style="font-weight:400;font-size:13px;color:var(--text-muted)">（选择出库单后自动加载商品）</span></h4>
      <div class="table-container"><table class="line-items-table"><thead><tr><th>商品</th><th>单位</th><th>售价</th><th>可退数量</th><th style="width:100px">退货数量</th><th>小计</th></tr></thead>
        <tbody id="srItemsBody"><tr><td colspan="6" style="text-align:center;color:var(--text-muted)">请先选择来源出库单</td></tr></tbody>
        <tfoot><tr><td colspan="4" style="text-align:right"><strong>合计：</strong></td><td><strong id="srTotal">¥0.00</strong></td><td></td></tr></tfoot></table></div>
      <input type="hidden" name="customerId" id="srCustomerId"></form>`;
    App.showModal('新增销售退货单', html, { size:'lg', footer: `<button class="btn" onclick="App.closeModal(this)">取消</button><button class="btn btn-primary" onclick="SalesReturnModule.save()">提交退货</button>` });
  },

  onOutboundChange() {
    const sel = document.getElementById('srOutbound');
    const opt = sel.selectedOptions[0];
    document.getElementById('srCustomer').value = opt?.dataset?.customerName||'';
    document.getElementById('srCustomerId').value = opt?.dataset?.customer||'';
    const tbody = document.getElementById('srItemsBody');
    if (!opt || !opt.value) { tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text-muted)">请先选择来源出库单</td></tr>'; return; }
    const ob = DataStore.find('salesOutbounds', parseInt(opt.value));
    if (!ob) return;
    tbody.innerHTML = ob.items.map((item, idx) => {
      const p = DataStore.find('products', item.productId);
      return `<tr>
        <td>${p?.name||'-'}<input type="hidden" name="items[${idx}][productId]" value="${item.productId}"></td>
        <td>${p?.unit||'-'}</td>
        <td><input type="number" class="form-control sr-price" name="items[${idx}][price]" value="${item.price}" step="0.01" oninput="SalesReturnModule.calcTotal()"></td>
        <td style="text-align:center">${item.qty}</td>
        <td><input type="number" class="form-control sr-qty" name="items[${idx}][qty]" min="1" max="${item.qty}" value="${Math.min(item.qty, 1)}" oninput="SalesReturnModule.calcTotal()"></td>
        <td><span class="sr-subtotal">¥0.00</span></td>
      </tr>`;
    }).join('');
    this.calcTotal();
  },

  calcTotal() {
    let total = 0;
    document.querySelectorAll('#srItemsBody tr').forEach(tr => {
      const price = parseFloat(tr.querySelector('.sr-price')?.value)||0;
      const qty = parseInt(tr.querySelector('.sr-qty')?.value)||0;
      tr.querySelector('.sr-subtotal').textContent = Utils.money(price * qty);
      total += price * qty;
    });
    document.getElementById('srTotal').textContent = Utils.money(total);
  },

  save() {
    const form=document.getElementById('srForm'); if(!form) return;
    const outboundId = parseInt(document.getElementById('srOutbound')?.value);
    const customerId = parseInt(document.getElementById('srCustomerId')?.value);
    if (!outboundId || !customerId) { App.toast('请选择来源出库单', 'error'); return; }
    const code = document.querySelector('[name="code"]')?.value;
    const date = document.querySelector('[name="date"]')?.value;
    const remark = document.querySelector('[name="remark"]')?.value;
    const items = [];
    document.querySelectorAll('#srItemsBody tr').forEach(tr => {
      const pid = parseInt(tr.querySelector('[name$="[productId]"]')?.value);
      const price = parseFloat(tr.querySelector('.sr-price')?.value);
      const qty = parseInt(tr.querySelector('.sr-qty')?.value);
      if (pid && qty > 0) items.push({ productId: pid, price, qty });
    });
    if (!items.length) { App.toast('请至少退货一种商品', 'error'); return; }
    const totalAmount = items.reduce((s,i) => s + i.price * i.qty, 0);
    DataStore.add('salesReturns', { code, outboundId, customerId, date, remark, items, totalAmount, status: 'pending' });
    App.closeModal(document.querySelector('.modal-overlay.show')); App.toast(`退货单 ${code} 已提交`); this.render();
  },

  approve(id) { App.confirm('审核确认退货？',()=>{
    const r = DataStore.find('salesReturns', id);
    if (r) {
      r.items.forEach(item => { const p = DataStore.find('products', item.productId); if(p) DataStore.update('products', item.productId, { stock: (p.stock||0) + item.qty }); });
      DataStore.update('salesReturns', id, { status: 'approved' });
    }
    App.toast('已审核'); this.render();
  }); },
  deleteItem(id) { App.confirm('确定删除？',()=>{DataStore.remove('salesReturns',id); App.toast('已删除'); this.render(); }); },

  view(id) {
    const r=DataStore.find('salesReturns',id); if(!r) return;
    const cus=DataStore.find('customers',r.customerId);
    const ob = r.outboundId ? DataStore.find('salesOutbounds', r.outboundId) : null;
    const itemsHtml=r.items.map(i=>{const p=DataStore.find('products',i.productId); return `<tr><td>${p?.name||'-'}</td><td>${p?.unit||'-'}</td><td>${Utils.money(i.price)}</td><td>${i.qty}</td><td>${Utils.money(i.price*i.qty)}</td></tr>`;}).join('');
    App.showModal(`退货单详情 - ${r.code}`, `<div class="info-row">${[{l:'来源出库单',v:ob?.code},{l:'客户',v:cus?.name},{l:'状态',v:r.status==='approved'?'已退货':'待审核'},{l:'日期',v:Utils.date(r.date)}].map(d=>`<div class="info-item"><span class="info-label">${d.l}</span><span class="info-value">${d.v||'-'}</span></div>`).join('')}</div>${r.remark?`<div>备注：${r.remark}</div>`:''}<table><thead><tr><th>商品</th><th>单位</th><th>售价</th><th>数量</th><th>小计</th></tr></thead><tbody>${itemsHtml}</tbody><tfoot><tr><td colspan="4" style="text-align:right"><strong>合计：</strong></td><td><strong>${Utils.money(r.totalAmount)}</strong></td></tr></tfoot></table>`,{size:'lg'});
  }
};

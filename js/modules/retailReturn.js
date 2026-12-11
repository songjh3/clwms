/**
 * RetailReturnModule — 零售退货单（选择零售出库单作为来源）
 */
const RetailReturnModule = {
  render() {
    const container = document.getElementById('mainContent');
    const list = DataStore.list('retailReturns');
    container.innerHTML = `
      <div class="search-card">
        <div class="search-form">
          <input class="search-input" placeholder="搜索单号..." id="rrSearch" oninput="RetailReturnModule.filter()">
        </div>
        <div class="action-bar">
          <button class="btn btn-primary" onclick="RetailReturnModule.showForm()"><i class="fas fa-plus"></i> 新增零售退货</button>
        </div>
      </div>
      <div class="card"><div class="card-header"><h2>零售退货单</h2></div><div class="card-body">
      <div class="table-container"><table><thead><tr><th>单号</th><th>来源零售单</th><th>客户</th><th>金额</th><th>日期</th><th>状态</th><th>操作</th></tr></thead>
        <tbody id="rrTableBody">${this._buildRows(list)}</tbody></table></div></div></div>`;
    this._allData = list;
  },

  _buildRows(list) {
    if (!list.length) return '<tr><td colspan="7"><div class="empty-state"><i class="fas fa-undo-alt"></i><p>暂无零售退货单</p></div></td></tr>';
    return list.map(r => { const ob = r.outboundId ? DataStore.find('retailOuts', r.outboundId) : null; return `<tr><td>${r.code}</td><td>${ob?.code||'-'}</td><td>${r.party||'-'}</td><td>${Utils.money(r.totalAmount)}</td><td>${Utils.date(r.date)}</td><td><span class="tag tag-green">已退货</span></td><td><button class="btn btn-link" onclick="RetailReturnModule.view(${r.id})">查看</button><button class="btn btn-link danger" onclick="RetailReturnModule.deleteItem(${r.id})">删除</button></td></tr>`; }).join('');
  },

  filter() {
    const kw = (document.getElementById('rrSearch')?.value||'').toLowerCase();
    let list = this._allData||[];
    if (kw) list = list.filter(r => r.code.toLowerCase().includes(kw));
    const tb = document.getElementById('rrTableBody');
    if (tb) tb.innerHTML = this._buildRows(list);
  },

  showForm() {
    const outbounds = DataStore.list('retailOuts');
    if (!outbounds.length) { App.toast('没有可退货的零售出库单', 'warning'); return; }
    const date = new Date().toISOString().slice(0,10);
    App.showModal('新增零售退货单', `<form id="retailRetForm">
      <div class="form-row"><div class="form-group"><label>单号</label><input class="form-control" name="code" value="${App.genCode('RTR-')}" readonly></div>
        <div class="form-group"><label>来源零售出库单 <span style="color:var(--danger)">*</span></label>
          <select class="form-control" name="outboundId" id="rrOutbound" required onchange="RetailReturnModule.onOutboundChange()">
            <option value="">请选择</option>
            ${outbounds.map(ob => `<option value="${ob.id}" data-party="${ob.memberId?'会员':'散客'}">${ob.code}</option>`).join('')}
          </select></div></div>
      <div class="form-row"><div class="form-group"><label>客户</label><input class="form-control" name="party" id="rrParty" readonly></div>
        <div class="form-group"><label>日期</label><input class="form-control" name="date" type="date" value="${date}"></div></div>
      <div class="form-group"><label>备注</label><input class="form-control" name="remark"></div>
      <h4 style="margin:12px 0 8px">退货商品</h4>
      <div class="table-container"><table class="line-items-table"><thead><tr><th>商品</th><th>单位</th><th>售价</th><th>可退数量</th><th style="width:100px">退货数量</th><th>小计</th></tr></thead>
        <tbody id="rrItemsBody"><tr><td colspan="6" style="text-align:center;color:var(--text-muted)">请先选择来源零售出库单</td></tr></tbody>
        <tfoot><tr><td colspan="4" style="text-align:right"><strong>合计：</strong></td><td><strong id="rrTotal">¥0.00</strong></td><td></td></tr></tfoot></table></div></form>`,
    { size:'lg', footer: `<button class="btn" onclick="App.closeModal(this)">取消</button><button class="btn btn-primary" onclick="RetailReturnModule.save()">确认退货</button>` });
  },

  onOutboundChange() {
    const sel = document.getElementById('rrOutbound');
    const opt = sel.selectedOptions[0];
    document.getElementById('rrParty').value = opt?.dataset?.party||'';
    const tbody = document.getElementById('rrItemsBody');
    if (!opt||!opt.value) { tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text-muted)">请先选择来源零售出库单</td></tr>'; return; }
    const ob = DataStore.find('retailOuts', parseInt(opt.value));
    if (!ob) return;
    tbody.innerHTML = ob.items.map((item, idx) => {
      const p = DataStore.find('products', item.productId);
      return `<tr><td>${p?.name||'-'}<input type="hidden" name="items[${idx}][productId]" value="${item.productId}"></td><td>${p?.unit||'-'}</td>
        <td><input type="number" class="form-control rr-price" name="items[${idx}][price]" value="${item.price}" step="0.01" oninput="RetailReturnModule.calcTotal()"></td>
        <td style="text-align:center">${item.qty}</td>
        <td><input type="number" class="form-control rr-qty" name="items[${idx}][qty]" min="1" max="${item.qty}" value="${Math.min(item.qty,1)}" oninput="RetailReturnModule.calcTotal()"></td>
        <td><span class="rr-subtotal">¥0.00</span></td></tr>`;
    }).join('');
    this.calcTotal();
  },

  calcTotal() { let t=0; document.querySelectorAll('#rrItemsBody tr').forEach(tr=>{const p=parseFloat(tr.querySelector('.rr-price')?.value)||0; const q=parseInt(tr.querySelector('.rr-qty')?.value)||0; tr.querySelector('.rr-subtotal').textContent=Utils.money(p*q); t+=p*q;}); document.getElementById('rrTotal').textContent=Utils.money(t); },

  save() {
    const form=document.getElementById('retailRetForm'); if(!form) return;
    const outboundId = parseInt(document.getElementById('rrOutbound')?.value);
    if (!outboundId) { App.toast('请选择来源零售出库单', 'error'); return; }
    const party = document.getElementById('rrParty')?.value||'散客';
    const code = document.querySelector('[name="code"]')?.value;
    const date = document.querySelector('[name="date"]')?.value;
    const remark = document.querySelector('[name="remark"]')?.value;
    const items = [];
    document.querySelectorAll('#rrItemsBody tr').forEach(tr => {
      const pid = parseInt(tr.querySelector('[name$="[productId]"]')?.value);
      const price = parseFloat(tr.querySelector('.rr-price')?.value);
      const qty = parseInt(tr.querySelector('.rr-qty')?.value);
      if (pid && qty > 0) items.push({ productId: pid, price, qty });
    });
    if (!items.length) { App.toast('请至少退货一种商品', 'error'); return; }
    const totalAmount = items.reduce((s,i) => s + i.price * i.qty, 0);
    DataStore.add('retailReturns', { code, outboundId, party, date, remark, items, totalAmount });
    items.forEach(item => { const p = DataStore.find('products', item.productId); if(p) DataStore.update('products', item.productId, { stock: (p.stock||0) + item.qty }); });
    App.closeModal(document.querySelector('.modal-overlay.show')); App.toast('零售退货成功'); this.render();
  },

  view(id) {
    const r=DataStore.find('retailReturns',id); if(!r) return;
    const ob = r.outboundId ? DataStore.find('retailOuts', r.outboundId) : null;
    App.showModal(`零售退货详情 - ${r.code}`, `<div class="info-row">${[{l:'来源零售单',v:ob?.code},{l:'客户',v:r.party||'-'},{l:'日期',v:Utils.date(r.date)}].map(d=>`<div class="info-item"><span class="info-label">${d.l}</span><span class="info-value">${d.v||'-'}</span></div>`).join('')}</div>${r.remark?`<div>备注：${r.remark}</div>`:''}<table><thead><tr><th>商品</th><th>单位</th><th>售价</th><th>数量</th><th>小计</th></tr></thead><tbody>${r.items.map(i=>{const p=DataStore.find('products',i.productId);return `<tr><td>${p?.name||'-'}</td><td>${p?.unit||'-'}</td><td>${Utils.money(i.price)}</td><td>${i.qty}</td><td>${Utils.money(i.price*i.qty)}</td></tr>`;}).join('')}</tbody></table>`,{size:'lg'});
  },
  deleteItem(id){App.confirm('确定删除？',()=>{DataStore.remove('retailReturns',id); App.toast('已删除'); this.render();});}
};

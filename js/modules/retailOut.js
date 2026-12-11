/**
 * RetailOutModule — 零售出库单（独立页面，原 retail.js 拆出）
 */
const RetailOutModule = {
  render() {
    const container = document.getElementById('mainContent');
    const list = DataStore.list('retailOuts');
    container.innerHTML = `
      <div class="search-card">
        <div class="search-form">
          <input class="search-input" placeholder="搜索单号..." id="roSearch" oninput="RetailOutModule.filter()">
        </div>
        <div class="action-bar">
          <button class="btn btn-primary" onclick="RetailOutModule.showForm()"><i class="fas fa-plus"></i> 新增零售出库</button>
        </div>
      </div>
      <div class="card"><div class="card-header"><h2>零售出库单</h2></div><div class="card-body">
      <div class="table-container"><table><thead><tr><th>单号</th><th>客户/会员</th><th>商品数</th><th>金额</th><th>日期</th><th>状态</th><th>操作</th></tr></thead>
        <tbody id="roTableBody">${this._buildRows(list)}</tbody></table></div></div></div>`;
    this._allData = list;
  },

  _buildRows(list) {
    if (!list.length) return '<tr><td colspan="7"><div class="empty-state"><i class="fas fa-shopping-bag"></i><p>暂无零售出库单</p></div></td></tr>';
    return list.map(r => {
      const cus = r.customerId ? DataStore.find('customers', r.customerId) : null;
      const mb = r.memberId ? DataStore.find('members', r.memberId) : null;
      const party = mb ? mb.name : (cus?.name||'散客');
      return `<tr><td>${r.code}</td><td>${party}</td><td>${r.items.reduce((s,i)=>s+i.qty,0)}</td>
        <td>${Utils.money(r.totalAmount)}</td><td>${Utils.date(r.date)}</td>
        <td><span class="tag tag-green">已出库</span></td>
        <td><button class="btn btn-link" onclick="RetailOutModule.view(${r.id})">查看</button>
        <button class="btn btn-link danger" onclick="RetailOutModule.deleteItem(${r.id})">删除</button></td></tr>`;
    }).join('');
  },

  filter() {
    const kw = (document.getElementById('roSearch')?.value||'').toLowerCase();
    let list = this._allData||[];
    if (kw) list = list.filter(r => r.code.toLowerCase().includes(kw));
    const tb = document.getElementById('roTableBody');
    if (tb) tb.innerHTML = this._buildRows(list);
  },

  showForm() {
    const products = DataStore.list('products'); const members = DataStore.list('members'); const customers = DataStore.list('customers');
    const date = new Date().toISOString().slice(0,10);
    App.showModal('新增零售出库单', `<form id="retailOutForm">
      <div class="form-row"><div class="form-group"><label>单号</label><input class="form-control" name="code" value="${App.genCode('RTO-')}" readonly></div>
        <div class="form-group"><label>会员</label><select class="form-control" name="memberId"><option value="">散客</option>${members.map(m=>`<option value="${m.id}">${m.name}</option>`).join('')}</select></div></div>
      <div class="form-row"><div class="form-group"><label>客户</label><select class="form-control" name="customerId"><option value="">无</option>${customers.map(c=>`<option value="${c.id}">${c.name}</option>`).join('')}</select></div>
        <div class="form-group"><label>日期</label><input class="form-control" name="date" type="date" value="${date}"></div></div>
      <div class="form-group"><label>备注</label><input class="form-control" name="remark"></div>
      <h4 style="margin:12px 0 8px">出库商品</h4>
      <div class="table-container"><table class="line-items-table"><thead><tr><th>商品</th><th>单位</th><th>售价</th><th>数量</th><th>库存</th><th>小计</th><th>操作</th></tr></thead>
        <tbody id="roItemsBody">${this._itemRow(products)}</tbody>
        <tfoot><tr><td colspan="2"><button type="button" class="btn btn-sm" onclick="RetailOutModule.addRow()"><i class="fas fa-plus"></i> 添加行</button></td>
          <td colspan="3" style="text-align:right"><strong>合计：</strong></td><td><strong id="roTotal">¥0.00</strong></td><td></td></tr></tfoot></table></div></form>`,
    { size:'lg', footer: `<button class="btn" onclick="App.closeModal(this)">取消</button><button class="btn btn-primary" onclick="RetailOutModule.save()">确认出库</button>` });
  },

  _itemRow(products) {
    return `<tr><td><select class="form-control" onchange="RetailOutModule.onItemChange(this)"><option value="">请选择</option>
      ${products.map(p=>`<option value="${p.id}" data-price="${p.salePrice}" data-unit="${p.unit}" data-stock="${p.stock}">${p.name}</option>`).join('')}
    </select></td><td><span class="ro-unit">-</span></td>
    <td><input type="number" class="form-control ro-price" step="0.01" oninput="RetailOutModule.calcTotal()"></td>
    <td><input type="number" class="form-control ro-qty" min="1" value="1" oninput="RetailOutModule.calcTotal()"></td>
    <td><span class="ro-stock">-</span></td>
    <td><span class="ro-subtotal">¥0.00</span></td>
    <td><button type="button" class="btn btn-link danger" onclick="RetailOutModule.removeRow(this)"><i class="fas fa-trash"></i></button></td></tr>`;
  },

  addRow() { const t=document.createElement('tr'); t.innerHTML=this._itemRow(DataStore.list('products')); document.getElementById('roItemsBody').appendChild(t); },
  removeRow(btn) { const tb=document.getElementById('roItemsBody'); if(tb.children.length<=1){App.toast('至少保留一行','warning');return;} btn.closest('tr').remove(); this.calcTotal(); },
  onItemChange(el) {
    const tr=el.closest('tr'); const opt=el.selectedOptions[0];
    tr.querySelector('.ro-unit').textContent=opt?.dataset?.unit||'-';
    tr.querySelector('.ro-stock').textContent=opt?.dataset?.stock||'0';
    const pi=tr.querySelector('.ro-price');
    if(opt?.value&&(!pi.value||parseFloat(pi.value)===0)) pi.value=opt.dataset.price||0;
    this.calcTotal();
  },
  calcTotal() { let t=0; document.querySelectorAll('#roItemsBody tr').forEach(tr=>{const p=parseFloat(tr.querySelector('.ro-price')?.value)||0; const q=parseInt(tr.querySelector('.ro-qty')?.value)||0; tr.querySelector('.ro-subtotal').textContent=Utils.money(p*q); t+=p*q;}); document.getElementById('roTotal').textContent=Utils.money(t); },

  save() {
    const form=document.getElementById('retailOutForm'); if(!form) return;
    const data=App.serializeForm(form);
    const items=[]; let valid=true;
    document.querySelectorAll('#roItemsBody tr').forEach(tr=>{
      const sel=tr.querySelector('select'); const price=parseFloat(tr.querySelector('.ro-price')?.value); const qty=parseInt(tr.querySelector('.ro-qty')?.value);
      if(sel?.value){if(!price||price<=0||!qty||qty<=0){valid=false;return;} items.push({productId:parseInt(sel.value),price,qty});}
    });
    if(!valid||!items.length){App.toast('请检查明细','error');return;}
    const totalAmount=items.reduce((s,i)=>s+i.price*i.qty,0);
    DataStore.add('retailOuts',{code:data.code,memberId:data.memberId?parseInt(data.memberId):null,customerId:data.customerId?parseInt(data.customerId):null,date:data.date,remark:data.remark,items,totalAmount});
    items.forEach(item=>{const p=DataStore.find('products',item.productId); if(p) DataStore.update('products',item.productId,{stock:Math.max(0,(p.stock||0)-item.qty)});});
    App.closeModal(document.querySelector('.modal-overlay.show')); App.toast('零售出库成功'); this.render();
  },

  view(id) {
    const r=DataStore.find('retailOuts',id); if(!r) return;
    const cus=r.customerId?DataStore.find('customers',r.customerId):null; const mb=r.memberId?DataStore.find('members',r.memberId):null;
    App.showModal(`零售出库详情 - ${r.code}`, `<div class="info-row">${[{l:'客户',v:cus?.name||'散客'},{l:'会员',v:mb?.name||'-'},{l:'日期',v:Utils.date(r.date)}].map(d=>`<div class="info-item"><span class="info-label">${d.l}</span><span class="info-value">${d.v}</span></div>`).join('')}</div>${r.remark?`<div>备注：${r.remark}</div>`:''}<table><thead><tr><th>商品</th><th>单位</th><th>售价</th><th>数量</th><th>小计</th></tr></thead><tbody>${r.items.map(i=>{const p=DataStore.find('products',i.productId);return `<tr><td>${p?.name||'-'}</td><td>${p?.unit||'-'}</td><td>${Utils.money(i.price)}</td><td>${i.qty}</td><td>${Utils.money(i.price*i.qty)}</td></tr>`;}).join('')}</tbody></table>`,{size:'lg'});
  },
  deleteItem(id){App.confirm('确定删除？',()=>{DataStore.remove('retailOuts',id); App.toast('已删除'); this.render();});}
};

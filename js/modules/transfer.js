/**
 * TransferModule — 库存调拨（仓库间商品调拨，星云ERP复刻）
 */
const TransferModule = {
  render() {
    const container = document.getElementById('mainContent');
    const list = DataStore.list('transfers');
    container.innerHTML = `
      <div class="search-card">
        <div class="search-form">
          <input class="search-input" placeholder="搜索调拨单号..." id="tfSearch" oninput="TransferModule.filter()">
          <select class="form-select" id="tfStatusFilter" onchange="TransferModule.filter()">
            <option value="">全部状态</option>
            <option value="pending">待审核</option>
            <option value="completed">已完成</option>
          </select>
        </div>
        <div class="action-bar">
          <button class="btn btn-primary" onclick="TransferModule.showForm()"><i class="fas fa-plus"></i> 新建调拨单</button>
        </div>
      </div>
      <div class="card"><div class="card-header"><h2>库存调拨</h2></div><div class="card-body">
      <div class="table-container"><table><thead><tr><th>单号</th><th>调出仓库</th><th>调入仓库</th><th>商品数</th><th>日期</th><th>状态</th><th>操作</th></tr></thead>
        <tbody id="tfTableBody">${this._buildRows(list)}</tbody></table></div></div></div>`;
    this._allData = list;
  },

  _buildRows(list) {
    if (!list.length) return '<tr><td colspan="7"><div class="empty-state"><i class="fas fa-exchange-alt"></i><p>暂无调拨单</p></div></td></tr>';
    return list.map(t => this._row(t)).join('');
  },

  filter() {
    const kw = (document.getElementById('tfSearch')?.value||'').toLowerCase();
    const st = document.getElementById('tfStatusFilter')?.value||'';
    let list = this._allData||[];
    if (kw) list = list.filter(t => t.code.toLowerCase().includes(kw));
    if (st) list = list.filter(t => t.status === st);
    const tb = document.getElementById('tfTableBody');
    if (tb) tb.innerHTML = this._buildRows(list);
  },

  _row(t) {
    const from = t.fromWhId ? DataStore.find('warehouses', t.fromWhId) : null;
    const to = t.toWhId ? DataStore.find('warehouses', t.toWhId) : null;
    const statusHtml = t.status === 'completed' ? '<span class="tag tag-green">已完成</span>' : '<span class="tag tag-orange">待审核</span>';
    let actions = `<button class="btn btn-link" onclick="TransferModule.view(${t.id})">查看</button>`;
    if (t.status === 'pending') {
      actions += `<button class="btn btn-link" style="color:var(--success)" onclick="TransferModule.approve(${t.id})">审核</button>`;
      actions += `<button class="btn btn-link danger" onclick="TransferModule.deleteItem(${t.id})">删除</button>`;
    }
    return `<tr><td>${t.code}</td><td>${from?.name||'-'}</td><td>${to?.name||'-'}</td>
      <td>${t.items.reduce((s,i)=>s+i.qty,0)}</td><td>${Utils.date(t.date)}</td>
      <td>${statusHtml}</td><td>${actions}</td></tr>`;
  },

  showForm() {
    const warehouses = DataStore.list('warehouses');
    const products = DataStore.list('products');
    const date = new Date().toISOString().slice(0,10);
    App.showModal('新建调拨单', `<form id="transferForm">
      <div class="form-row"><div class="form-group"><label>单号</label><input class="form-control" name="code" value="${App.genCode('TF-')}" readonly></div>
        <div class="form-group"><label>日期</label><input class="form-control" name="date" type="date" value="${date}"></div></div>
      <div class="form-row"><div class="form-group"><label>调出仓库 <span style="color:var(--danger)">*</span></label>
          <select class="form-control" name="fromWhId" required><option value="">请选择</option>${warehouses.map(w=>`<option value="${w.id}">${w.name}</option>`).join('')}</select></div>
        <div class="form-group"><label>调入仓库 <span style="color:var(--danger)">*</span></label>
          <select class="form-control" name="toWhId" required><option value="">请选择</option>${warehouses.map(w=>`<option value="${w.id}">${w.name}</option>`).join('')}</select></div></div>
      <div class="form-group"><label>备注</label><input class="form-control" name="remark"></div>
      <h4 style="margin:12px 0 8px">调拨商品</h4>
      <div class="table-container"><table class="line-items-table"><thead><tr><th>商品</th><th>单位</th><th>数量</th><th>操作</th></tr></thead>
        <tbody id="tfBody">${this._itemRow(products)}</tbody>
        <tfoot><tr><td colspan="2"><button type="button" class="btn btn-sm" onclick="TransferModule.addRow()"><i class="fas fa-plus"></i> 添加行</button></td><td></td><td></td></tr></tfoot></table></div></form>`,
    { size:'lg', footer: `<button class="btn" onclick="App.closeModal(this)">取消</button><button class="btn btn-primary" onclick="TransferModule.save()">提交调拨</button>` });
  },

  _itemRow(products) {
    return `<tr><td><select class="form-control" onchange="TransferModule.onItemChange(this)"><option value="">请选择</option>
      ${products.map(p=>`<option value="${p.id}" data-unit="${p.unit}">${p.name}</option>`).join('')}
    </select></td><td><span class="tf-unit">-</span></td>
    <td><input type="number" class="form-control tf-qty" min="1" value="1"></td>
    <td><button type="button" class="btn btn-link danger" onclick="TransferModule.removeRow(this)"><i class="fas fa-trash"></i></button></td></tr>`;
  },

  addRow() { const t=document.createElement('tr'); t.innerHTML=this._itemRow(DataStore.list('products')); document.getElementById('tfBody').appendChild(t); },
  removeRow(btn) { const tb=document.getElementById('tfBody'); if(tb.children.length<=1){App.toast('至少保留一行','warning');return;} btn.closest('tr').remove(); },
  onItemChange(el) { const tr=el.closest('tr'); const opt=el.selectedOptions[0]; tr.querySelector('.tf-unit').textContent=opt?.dataset?.unit||'-'; },

  save() {
    const form=document.getElementById('transferForm'); if(!form) return;
    const data=App.serializeForm(form);
    if(!data.fromWhId||!data.toWhId){App.toast('请选择调出和调入仓库','error');return;}
    if(data.fromWhId===data.toWhId){App.toast('调出和调入仓库不能相同','error');return;}
    const fromId=parseInt(data.fromWhId), toId=parseInt(data.toWhId);
    const items=[]; let valid=true;
    document.querySelectorAll('#tfBody tr').forEach(tr=>{
      const sel=tr.querySelector('select'); const qty=parseInt(tr.querySelector('.tf-qty')?.value);
      if(sel?.value){if(!qty||qty<=0){valid=false;return;} items.push({productId:parseInt(sel.value),qty});}
    });
    if(!valid||!items.length){App.toast('请检查明细','error');return;}
    DataStore.add('transfers',{code:data.code,fromWhId:fromId,toWhId:toId,date:data.date,remark:data.remark,items,status:'pending'});
    App.closeModal(document.querySelector('.modal-overlay.show')); App.toast('调拨单已提交'); this.render();
  },

  approve(id) {
    App.confirm('审核确认调拨？',()=>{
      DataStore.update('transfers',id,{status:'completed'});
      App.toast('调拨已完成'); this.render();
    });
  },

  deleteItem(id){App.confirm('确定删除？',()=>{DataStore.remove('transfers',id); App.toast('已删除'); this.render();});},

  view(id) {
    const t=DataStore.find('transfers',id); if(!t) return;
    const from=t.fromWhId?DataStore.find('warehouses',t.fromWhId):null;
    const to=t.toWhId?DataStore.find('warehouses',t.toWhId):null;
    App.showModal(`调拨单详情 - ${t.code}`, `<div class="info-row">${[{l:'调出仓库',v:from?.name},{l:'调入仓库',v:to?.name},{l:'状态',v:t.status==='completed'?'已完成':'待审核'},{l:'日期',v:Utils.date(t.date)}].map(d=>`<div class="info-item"><span class="info-label">${d.l}</span><span class="info-value">${d.v||'-'}</span></div>`).join('')}</div>${t.remark?`<div>备注：${t.remark}</div>`:''}<table><thead><tr><th>商品</th><th>单位</th><th>数量</th></tr></thead><tbody>${t.items.map(i=>{const p=DataStore.find('products',i.productId);return `<tr><td>${p?.name||'-'}</td><td>${p?.unit||'-'}</td><td>${i.qty}</td></tr>`;}).join('')}</tbody></table>`,{size:'lg'});
  }
};

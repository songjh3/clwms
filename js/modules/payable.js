/**
 * PayableModule — 应付账款（独立页面，原 finance.js 拆出）
 */
const PayableModule = {
  render() {
    const container = document.getElementById('mainContent');
    const purchases = DataStore.list('purchases');
    const payments = DataStore.list('payments');
    const supplierMap = {};
    purchases.forEach(p => { if (!supplierMap[p.supplierId]) { const s = DataStore.find('suppliers', p.supplierId); supplierMap[p.supplierId] = { name: s?.name||'-', totalBuy:0, totalPaid:0 }; } supplierMap[p.supplierId].totalBuy += p.totalAmount||0; });
    payments.forEach(p => { if (supplierMap[p.supplierId]) supplierMap[p.supplierId].totalPaid += p.amount||0; });
    const rows = Object.entries(supplierMap).map(([sid, d]) => { const b = d.totalBuy - d.totalPaid; return `<tr><td>${d.name}</td><td>${Utils.money(d.totalBuy)}</td><td>${Utils.money(d.totalPaid)}</td><td style="color:${b>0?'var(--danger)':'var(--success)'};font-weight:600">${Utils.money(b)}</td><td><button class="btn btn-sm btn-primary" onclick="PayableModule.showPayForm(${sid})"><i class="fas fa-plus"></i> 付款</button></td></tr>`; }).join('');
    const totalBuy = Object.values(supplierMap).reduce((s,d) => s+d.totalBuy, 0);
    const totalPaid = Object.values(supplierMap).reduce((s,d) => s+d.totalPaid, 0);
    container.innerHTML = `<div class="card"><div class="card-header"><h2>应付账款</h2></div><div class="card-body">
      <div style="display:flex;gap:16px;margin-bottom:16px">${[
        {v:Utils.money(totalBuy),l:'应付总额'},
        {v:Utils.money(totalPaid),l:'已付金额'},
        {v:Utils.money(totalBuy-totalPaid),l:'未付金额',c:'var(--danger)'}
      ].map(d => `<div class="stat-card" style="flex:1"><div class="stat-info"><h3${d.c?` style="color:${d.c}"`:''}>${d.v}</h3><p>${d.l}</p></div></div>`).join('')}</div>
      <div class="table-container"><table><thead><tr><th>供应商</th><th>应付总额</th><th>已付金额</th><th>未付金额</th><th>操作</th></tr></thead><tbody>${rows||'<tr><td colspan="5"><div class="empty-state"><p>暂无应付账款</p></div></td></tr>'}</tbody></table></div></div></div>`;
  },

  showPayForm(supplierId) {
    const sup = DataStore.find('suppliers', parseInt(supplierId));
    const date = new Date().toISOString().slice(0,10);
    App.showModal('新增付款', `<form id="paymentForm"><input type="hidden" name="supplierId" value="${supplierId}">
      <div class="form-group"><label>供应商</label><input class="form-control" value="${sup?.name||'-'}" readonly></div>
      <div class="form-row"><div class="form-group"><label>付款单号</label><input class="form-control" name="code" value="${App.genCode('PAY-')}" readonly></div>
        <div class="form-group"><label>金额 (¥) <span style="color:var(--danger)">*</span></label><input class="form-control" name="amount" type="number" step="0.01" min="0.01" required></div></div>
      <div class="form-row"><div class="form-group"><label>付款方式</label><select class="form-control" name="method"><option>银行转账</option><option>现金</option><option>微信支付</option><option>支付宝</option><option>支票</option></select></div>
        <div class="form-group"><label>付款日期</label><input class="form-control" name="date" type="date" value="${date}"></div></div>
      <div class="form-group"><label>备注</label><input class="form-control" name="remark"></div></form>`,
    { size:'sm', footer: `<button class="btn" onclick="App.closeModal(this)">取消</button><button class="btn btn-primary" onclick="PayableModule.savePay()">确认付款</button>` });
  },

  savePay() {
    const form = document.getElementById('paymentForm'); if (!form) return;
    const data = App.serializeForm(form); const amount = parseFloat(data.amount);
    if (!amount||amount<=0) { App.toast('请输入有效金额', 'error'); return; }
    data.amount = amount; data.supplierId = parseInt(data.supplierId);
    DataStore.add('payments', data);
    App.closeModal(document.querySelector('.modal-overlay.show')); App.toast('付款记录已保存'); this.render();
  }
};

/**
 * ReceivableModule — 应收账款（独立页面，原 finance.js 拆出）
 */
const ReceivableModule = {
  render() {
    const container = document.getElementById('mainContent');
    const sales = DataStore.list('sales');
    const receipts = DataStore.list('receipts');
    const customerMap = {};
    sales.forEach(s => { if (!customerMap[s.customerId]) { const c = DataStore.find('customers', s.customerId); customerMap[s.customerId] = { name: c?.name||'-', totalSale:0, totalReceived:0 }; } customerMap[s.customerId].totalSale += s.totalAmount||0; });
    receipts.forEach(r => { if (customerMap[r.customerId]) customerMap[r.customerId].totalReceived += r.amount||0; });
    const rows = Object.entries(customerMap).map(([cid, d]) => { const b = d.totalSale - d.totalReceived; return `<tr><td>${d.name}</td><td>${Utils.money(d.totalSale)}</td><td>${Utils.money(d.totalReceived)}</td><td style="color:${b>0?'var(--danger)':'var(--success)'};font-weight:600">${Utils.money(b)}</td><td><button class="btn btn-sm btn-success" onclick="ReceivableModule.showReceiptForm(${cid})"><i class="fas fa-plus"></i> 收款</button></td></tr>`; }).join('');
    const totalSale = Object.values(customerMap).reduce((s,d) => s+d.totalSale, 0);
    const totalReceived = Object.values(customerMap).reduce((s,d) => s+d.totalReceived, 0);
    container.innerHTML = `<div class="card"><div class="card-header"><h2>应收账款</h2></div><div class="card-body">
      <div style="display:flex;gap:16px;margin-bottom:16px">${[
        {v:Utils.money(totalSale),l:'应收总额'},
        {v:Utils.money(totalReceived),l:'已收金额'},
        {v:Utils.money(totalSale-totalReceived),l:'未收金额',c:'var(--danger)'}
      ].map(d => `<div class="stat-card" style="flex:1"><div class="stat-info"><h3${d.c?` style="color:${d.c}"`:''}>${d.v}</h3><p>${d.l}</p></div></div>`).join('')}</div>
      <div class="table-container"><table><thead><tr><th>客户</th><th>应收总额</th><th>已收金额</th><th>未收金额</th><th>操作</th></tr></thead><tbody>${rows||'<tr><td colspan="5"><div class="empty-state"><p>暂无应收账款</p></div></td></tr>'}</tbody></table></div></div></div>`;
  },

  showReceiptForm(customerId) {
    const cus = DataStore.find('customers', parseInt(customerId));
    const date = new Date().toISOString().slice(0,10);
    App.showModal('新增收款', `<form id="receiptForm"><input type="hidden" name="customerId" value="${customerId}">
      <div class="form-group"><label>客户</label><input class="form-control" value="${cus?.name||'-'}" readonly></div>
      <div class="form-row"><div class="form-group"><label>收款单号</label><input class="form-control" name="code" value="${App.genCode('REC-')}" readonly></div>
        <div class="form-group"><label>金额 (¥) <span style="color:var(--danger)">*</span></label><input class="form-control" name="amount" type="number" step="0.01" min="0.01" required></div></div>
      <div class="form-row"><div class="form-group"><label>收款方式</label><select class="form-control" name="method"><option>银行转账</option><option>现金</option><option>微信支付</option><option>支付宝</option><option>支票</option></select></div>
        <div class="form-group"><label>收款日期</label><input class="form-control" name="date" type="date" value="${date}"></div></div>
      <div class="form-group"><label>备注</label><input class="form-control" name="remark"></div></form>`,
    { size:'sm', footer: `<button class="btn" onclick="App.closeModal(this)">取消</button><button class="btn btn-success" onclick="ReceivableModule.saveReceipt()">确认收款</button>` });
  },

  saveReceipt() {
    const form = document.getElementById('receiptForm'); if (!form) return;
    const data = App.serializeForm(form); const amount = parseFloat(data.amount);
    if (!amount||amount<=0) { App.toast('请输入有效金额', 'error'); return; }
    data.amount = amount; data.customerId = parseInt(data.customerId);
    DataStore.add('receipts', data);
    App.closeModal(document.querySelector('.modal-overlay.show')); App.toast('收款记录已保存'); this.render();
  }
};

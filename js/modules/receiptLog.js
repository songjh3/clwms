/**
 * ReceiptLogModule — 收款记录（独立页面，原 finance.js 拆出）
 */
const ReceiptLogModule = {
  render() {
    const container = document.getElementById('mainContent');
    const list = DataStore.list('receipts');
    container.innerHTML = `<div class="card"><div class="card-header"><h2>收款记录</h2></div><div class="card-body">
      <div class="toolbar"><span style="color:var(--text-muted);font-size:13px">共 ${list.length} 条记录</span></div>
      <div class="table-container"><table><thead><tr><th>单号</th><th>客户</th><th>金额</th><th>方式</th><th>日期</th><th>备注</th><th>操作</th></tr></thead>
        <tbody>${list.length ? list.map(r => `<tr><td>${r.code}</td><td>${DataStore.find('customers',r.customerId)?.name||'-'}</td>
          <td style="color:var(--success);font-weight:600">${Utils.money(r.amount||0)}</td><td>${r.method||'-'}</td>
          <td>${Utils.date(r.date||r.createdAt)}</td><td>${r.remark||'-'}</td>
          <td><button class="btn btn-link danger" onclick="ReceiptLogModule.deleteItem(${r.id})">删除</button></td></tr>`).join('') : `<tr><td colspan="7"><div class="empty-state"><i class="fas fa-hand-holding-usd"></i><p>暂无收款记录</p></div></td></tr>`}</tbody></table></div></div></div>`;
  },

  deleteItem(id) {
    App.confirm('确定删除该收款记录？', () => { DataStore.remove('receipts', id); App.toast('已删除'); this.render(); });
  }
};

/**
 * PaymentLogModule — 付款记录（独立页面，原 finance.js 拆出）
 */
const PaymentLogModule = {
  render() {
    const container = document.getElementById('mainContent');
    const list = DataStore.list('payments');
    container.innerHTML = `<div class="card"><div class="card-header"><h2>付款记录</h2></div><div class="card-body">
      <div class="toolbar"><span style="color:var(--text-muted);font-size:13px">共 ${list.length} 条记录</span></div>
      <div class="table-container"><table><thead><tr><th>单号</th><th>供应商</th><th>金额</th><th>方式</th><th>日期</th><th>备注</th><th>操作</th></tr></thead>
        <tbody>${list.length ? list.map(p => `<tr><td>${p.code}</td><td>${DataStore.find('suppliers',p.supplierId)?.name||'-'}</td>
          <td style="color:var(--danger);font-weight:600">${Utils.money(-(p.amount||0))}</td><td>${p.method||'-'}</td>
          <td>${Utils.date(p.date||p.createdAt)}</td><td>${p.remark||'-'}</td>
          <td><button class="btn btn-link danger" onclick="PaymentLogModule.deleteItem(${p.id})">删除</button></td></tr>`).join('') : `<tr><td colspan="7"><div class="empty-state"><i class="fas fa-credit-card"></i><p>暂无付款记录</p></div></td></tr>`}</tbody></table></div></div></div>`;
  },

  deleteItem(id) {
    App.confirm('确定删除该付款记录？', () => { DataStore.remove('payments', id); App.toast('已删除'); this.render(); });
  }
};

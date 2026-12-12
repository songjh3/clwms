/**
 * 材料仓 · 操作日志：关键操作留痕（入库/出库/调拨/盘点/数据重置等）
 * addLog(action, doc, detail) 由各模块在关键操作成功后调用
 */
/* ================= 日志列表 ================= */
function renderLog() {
  const action = $('#q-log-action').value, kw = $('#q-log-kw').value.trim();
  const rows = DB.get('log').filter(l =>
    (!action || l.action === action) && (!kw || (l.doc + l.detail + l.person).includes(kw)));
  renderTbody('tb-log', rows, [
    { key: 'time' },
    { render: r => badge(r.action, 'b-info') },
    { key: 'doc' },
    { key: 'detail' },
    { key: 'person' }
  ], '暂无操作日志', 'log');
  $('#cnt-log').textContent = `共 ${rows.length} 条日志`;
}
function resetLog() { $('#q-log-action').value = ''; $('#q-log-kw').value = ''; renderLog(); }

/* 记录一条操作日志（各模块成功后调用；最多保留 500 条） */
function addLog(action, doc, detail) {
  const log = DB.get('log');
  log.unshift({ id: uid('LG'), time: nowTime(), action, doc: doc || '—', detail: detail || '', person: 'admin' });
  if (log.length > 500) log.length = 500;
  DB.set('log', log);
}

/* 清空日志 */
function clearLog() {
  if (!confirm('确定清空全部操作日志？此操作不可恢复。')) return;
  DB.set('log', []);
  renderLog(); toast('操作日志已清空');
}

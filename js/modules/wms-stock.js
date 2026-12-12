/**
 * 材料仓 · 库存管理：批次库存 / 汇总库存（按料号聚合）
 */
/* ================= 3.1 批次库存 ================= */
function renderStockBatch() {
  const matNo = $('#q-bt-mat').value.trim(), batchNo = $('#q-bt-batch').value.trim(), whId = $('#q-bt-wh').value;
  const rows = DB.get('batch').filter(b =>
    (!matNo || b.matNo.includes(matNo)) && (!batchNo || b.batchNo.includes(batchNo)) && (!whId || b.whId === whId));
  renderTbody('tb-stock-batch', rows, [
    { key: 'matNo' }, { key: 'matName' }, { key: 'batchNo' },
    { key: 'qty', cls: 'num', render: r => `<b>${fmt(r.qty)}</b>` },
    { key: 'whName' }, { key: 'loc' }, { key: 'trayNo', render: r => esc(r.trayNo || '—') }, { key: 'inTime' }
  ], '暂无批次库存', 'stock-batch');
  $('#cnt-stock-batch').textContent = `共 ${rows.length} 条批次记录`;
}
function resetStockBatch() { ['#q-bt-mat', '#q-bt-batch'].forEach(s => $(s).value = ''); $('#q-bt-wh').value = ''; renderStockBatch(); }

/* ================= 3.2 汇总库存（按料号） ================= */
function renderStockSummary() {
  const matNo = $('#q-sm-mat').value.trim();
  const batch = DB.get('batch');
  const dict = matDict();
  const dictOf = {};
  dict.forEach(m => dictOf[m.no] = m);
  const map = {};
  batch.forEach(b => {
    if (matNo && !b.matNo.includes(matNo)) return;
    if (!map[b.matNo]) {
      const d = dictOf[b.matNo] || {};
      map[b.matNo] = { matNo: b.matNo, matName: b.matName, spec: b.spec !== '—' ? b.spec : (d.spec || '—'), unit: b.unit !== '—' ? b.unit : (d.unit || '—'), total: 0, batches: 0, whs: new Set() };
    }
    map[b.matNo].total += b.qty;
    map[b.matNo].batches++;
    map[b.matNo].whs.add(b.whName);
  });
  const rows = Object.values(map).sort((a, b) => a.matNo.localeCompare(b.matNo));
  renderTbody('tb-stock-summary', rows, [
    { key: 'matNo' }, { key: 'matName' }, { key: 'spec' }, { key: 'unit' },
    { key: 'total', cls: 'num', render: r => `<b style="color:var(--primary)">${fmt(r.total)}</b>` },
    { key: 'batches', cls: 'num' }, { key: 'whs', render: r => esc([...r.whs].join('、')) }
  ], '暂无库存数据', 'stock-summary');
  $('#cnt-stock-summary').textContent = `共 ${rows.length} 个物料`;
}
function resetStockSummary() { $('#q-sm-mat').value = ''; renderStockSummary(); }


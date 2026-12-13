/**
 * 材料仓 · 库存管理：批次库存 / 汇总库存（按料号聚合）
 */
/* ================= 3.1 批次库存 ================= */
/* 效期状态：已过期 / 临期(≤30天) / 正常 */
function expiryStatus(expiryDate) {
  if (!expiryDate || expiryDate === '—') return { t: '—', cls: 'b-gray' };
  const days = Math.ceil((new Date(expiryDate) - new Date(today())) / 86400000);
  if (days < 0) return { t: '已过期', cls: 'b-danger' };
  if (days <= 30) return { t: `临期${days}天`, cls: 'b-warn' };
  return { t: '正常', cls: 'b-ok' };
}
function renderStockBatch() {
  const matNo = $('#q-bt-mat').value.trim(), batchNo = $('#q-bt-batch').value.trim(), whId = $('#q-bt-wh').value;
  const rows = DB.get('batch').filter(b =>
    (!matNo || b.matNo.includes(matNo)) && (!batchNo || b.batchNo.includes(batchNo)) && (!whId || b.whId === whId));
  renderTbody('tb-stock-batch', rows, [
    { key: 'matNo' }, { key: 'matName' }, { key: 'batchNo' },
    { key: 'qty', cls: 'num', render: r => `<b>${fmt(r.qty)}</b>` },
    /* 存储地点=U9 子库(X开头，拼中文名)；仓库库位=GL 开头，两者严格区分不混淆 */
    { key: 'storage', render: r => `<span title="${esc(r.storage || '')}">${esc(whLabel(r.storage))}</span>` },
    { key: 'loc', cls: 'muted', render: r => esc(r.loc || '—') },
    { key: 'trayNo', render: r => esc(r.trayNo || '—') }, { key: 'inTime' },
    { key: 'expiryDate', render: r => esc(r.expiryDate || '—') },
    { key: 'expiryDate', render: r => { const s = expiryStatus(r.expiryDate); return badge(s.t, s.cls); } }
  ], '暂无批次库存', 'stock-batch');
  safeCnt('cnt-stock-batch', `共 ${rows.length} 条批次记录`);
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
      map[b.matNo] = { matNo: b.matNo, matName: b.matName, spec: b.spec !== '—' ? b.spec : (d.spec || '—'), unit: b.unit !== '—' ? b.unit : (d.unit || '—'), total: 0, batches: 0, whs: new Set(), safetyStock: d.safetyStock || 0 };
    }
    map[b.matNo].total += b.qty;
    map[b.matNo].batches++;
    map[b.matNo].whs.add(b.whName);
  });
  const rows = Object.values(map).sort((a, b) => a.matNo.localeCompare(b.matNo));
  renderTbody('tb-stock-summary', rows, [
    { key: 'matNo' }, { key: 'matName' }, { key: 'spec' }, { key: 'unit' },
    { key: 'total', cls: 'num', render: r => `<b style="color:var(--primary)">${fmt(r.total)}</b>` },
    { key: 'batches', cls: 'num' }, { key: 'whs', render: r => esc([...r.whs].join('、')) },
    { key: 'safetyStock', cls: 'num', render: r => fmt(r.safetyStock) },
    { key: 'total', render: r => {
        const gap = r.total - r.safetyStock;
        return badge(gap < 0 ? `低于安全线 ${fmt(Math.abs(gap))}` : '正常', gap < 0 ? 'b-danger' : 'b-ok');
      } }
  ], '暂无库存数据', 'stock-summary');
  safeCnt('cnt-stock-summary', `共 ${rows.length} 个物料`);
}
function resetStockSummary() { $('#q-sm-mat').value = ''; renderStockSummary(); }


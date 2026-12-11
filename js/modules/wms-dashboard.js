/**
 * 材料仓 · 工作台（总经理视角）：经营概览 / 缺料预警 / 工单进度 / 产线分布 / 最近动态
 */
function renderDashboard() {
  const wo = DB.get('wo'), bom = DB.get('bom'), pick = DB.get('pick');
  const issue = DB.get('issue'), ret = DB.get('ret'), batch = DB.get('batch');
  const sin = DB.get('sin'), sout = DB.get('sout'), mat = DB.get('mat');

  /* ---- 指标计算 ---- */
  const activeWo = wo.filter(w => w.status !== '已完成').length;
  const totalOpenQty = pick.reduce((s, p) => s + (p.openQty || 0), 0);
  const totalStock = batch.reduce((s, b) => s + (b.qty || 0), 0);
  const month = today().slice(0, 7);
  const monthIssue = issue.filter(i => (i.date || '').startsWith(month)).reduce((s, i) => s + i.qty, 0);
  const monthRet = ret.filter(r => (r.date || '').startsWith(month)).reduce((s, r) => s + r.qty, 0);
  /* 缺料预警：BOM 需求合计 vs 批次库存，缺口>0 的物料 */
  const need = {}, stockQty = {};
  bom.forEach(b => { need[b.matNo] = (need[b.matNo] || 0) + b.qty; });
  batch.forEach(b => { stockQty[b.matNo] = (stockQty[b.matNo] || 0) + b.qty; });
  const shortList = Object.keys(need).map(no => ({ no, need: need[no], stock: stockQty[no] || 0, gap: Math.max(0, need[no] - (stockQty[no] || 0)) }))
    .filter(x => x.gap > 0).sort((a, b) => b.gap - a.gap);
  const warnCount = shortList.length;

  /* 工单发料进度 */
  const woProgress = wo.map(w => {
    const rows = pick.filter(p => p.woId === w.id);
    const plan = rows.reduce((s, p) => s + (p.planQty || 0), 0);
    const shipped = rows.reduce((s, p) => s + (p.shipped || 0), 0);
    return { wo: w, plan, shipped, pct: plan > 0 ? Math.min(100, Math.round(shipped / plan * 100)) : 0 };
  });

  /* 产线待发料分布 */
  const lineMap = {};
  pick.forEach(p => { if ((p.openQty || 0) > 0 && p.lineName) lineMap[p.lineName] = (lineMap[p.lineName] || 0) + p.openQty; });
  const lineList = Object.entries(lineMap).sort((a, b) => b[1] - a[1]);

  /* 最近动态 */
  const recent = [
    ...issue.slice(-5).reverse().map(i => ({ t: '发料', no: i.no, desc: `${i.matNo} ×${i.qty} → ${i.woNo}`, d: i.date })),
    ...ret.slice(-5).reverse().map(r => ({ t: '退料', no: r.no, desc: `${r.matNo} ×${r.qty} ← ${r.woNo}`, d: r.date })),
  ].sort((a, b) => (b.d || '').localeCompare(a.d || '')).slice(0, 8);

  const nameOf = {};
  mat.forEach(m => nameOf[m.no] = m.name);

  $('#page-dashboard').innerHTML = `
    <div style="margin-bottom:16px">
      <h2 style="font-size:20px;font-weight:700">经营工作台</h2>
      <p style="color:var(--text-3);font-size:12.5px;margin-top:4px">总经理视角 · 数据截至 ${today()} · 材料仓（WMWHSE1）</p>
    </div>

    <div class="stat-grid">
      <div class="stat-card"><h4><i class="fa-solid fa-file-lines"></i>在制工单</h4><div class="num">${activeWo}<small>/ ${wo.length} 单</small></div><div class="sub">未完工工单 · ${wo.filter(w => w.status === '发料中').length} 单发料中</div></div>
      <div class="stat-card warn"><h4><i class="fa-solid fa-hourglass-half"></i>待发料量</h4><div class="num">${fmt(totalOpenQty)}</div><div class="sub">全部工单实际待发合计</div></div>
      <div class="stat-card ok"><h4><i class="fa-solid fa-warehouse"></i>库存总量</h4><div class="num">${fmt(totalStock)}<small>${batch.length} 批次</small></div><div class="sub">${mat.length} 种物料 · ${new Set(batch.map(b => b.matNo)).size} 个料号</div></div>
      <div class="stat-card warn"><h4><i class="fa-solid fa-triangle-exclamation"></i>缺料预警</h4><div class="num">${warnCount}<small>种物料</small></div><div class="sub">BOM 需求 &gt; 批次库存</div></div>
    </div>
    <div class="stat-grid">
      <div class="stat-card info"><h4><i class="fa-solid fa-truck-ramp-box"></i>本月发料</h4><div class="num">${fmt(monthIssue)}</div><div class="sub">${issue.filter(i => (i.date || '').startsWith(month)).length} 笔</div></div>
      <div class="stat-card info"><h4><i class="fa-solid fa-rotate-left"></i>本月退料</h4><div class="num">${fmt(monthRet)}</div><div class="sub">${ret.filter(r => (r.date || '').startsWith(month)).length} 笔</div></div>
      <div class="stat-card"><h4><i class="fa-solid fa-inbox"></i>入库单</h4><div class="num">${sin.length}<small>张</small></div><div class="sub">采购 ${sin.filter(s => s.type === '采购入库').length} · 退料 ${sin.filter(s => s.type === '退料入库').length}</div></div>
      <div class="stat-card"><h4><i class="fa-solid fa-truck-fast"></i>出库单</h4><div class="num">${sout.length}<small>张</small></div><div class="sub">生产发料 ${sout.filter(s => s.type === '生产发料').length} · 销售出库 ${sout.filter(s => s.type === '销售出库').length}</div></div>
    </div>

    <div class="dash-grid">
      <div class="card">
        <div class="card-head"><h3><i class="fa-solid fa-triangle-exclamation"></i>缺料风险预警</h3><span class="sub">BOM 需求 vs 库存缺口 Top 10</span></div>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>物料编码</th><th>物料名称</th><th class="num">BOM需求</th><th class="num">库存</th><th class="num">缺口</th></tr></thead>
          <tbody>${shortList.slice(0, 10).map(s => `<tr><td>${esc(s.no)}</td><td>${esc(nameOf[s.no] || s.no)}</td><td class="num">${fmt(s.need)}</td><td class="num">${fmt(s.stock)}</td><td class="num"><b style="color:var(--danger)">${fmt(s.gap)}</b></td></tr>`).join('') || '<tr><td colspan="5"><div class="empty"><i class="fa-solid fa-circle-check"></i>暂无缺料风险</div></td></tr>'}</tbody>
        </table></div>
      </div>
      <div class="card">
        <div class="card-head"><h3><i class="fa-solid fa-chart-simple"></i>工单发料进度</h3><span class="sub">已发 / 计划</span></div>
        <div style="padding:14px 16px;display:flex;flex-direction:column;gap:14px">
          ${woProgress.map(w => `
            <div>
              <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px"><b>${esc(w.wo.no)}</b><span class="muted">${esc(w.wo.prod)} · ${fmt(w.shipped)}/${fmt(w.plan)}</span></div>
              <div class="progress ${w.pct < 100 ? 'warn' : ''}"><i style="width:${w.pct}%"></i></div>
            </div>`).join('') || '<div class="empty"><i class="fa-solid fa-inbox"></i>暂无工单</div>'}
        </div>
      </div>
    </div>

    <div class="dash-grid" style="margin-top:16px">
      <div class="card">
        <div class="card-head"><h3><i class="fa-solid fa-industry"></i>产线待发料分布</h3><span class="sub">按实际待发量</span></div>
        <div style="padding:14px 16px;display:flex;flex-direction:column;gap:12px">
          ${lineList.map(([name, qty]) => {
            const max = lineList[0][1] || 1;
            return `<div><div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:5px"><span>${esc(name)}</span><span class="muted">${fmt(qty)}</span></div>
            <div class="progress warn"><i style="width:${Math.round(qty / max * 100)}%"></i></div></div>`;
          }).join('') || '<div class="empty"><i class="fa-solid fa-circle-check"></i>全部产线已发足</div>'}
        </div>
      </div>
      <div class="card">
        <div class="card-head"><h3><i class="fa-solid fa-clock-rotate-left"></i>最近动态</h3><span class="sub">发料 / 退料</span></div>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>类型</th><th>单号</th><th>摘要</th><th>日期</th></tr></thead>
          <tbody>${recent.map(r => `<tr><td>${badge(r.t, r.t === '发料' ? 'b-info' : 'b-warn')}</td><td>${esc(r.no)}</td><td class="muted">${esc(r.desc)}</td><td class="muted">${esc(r.d || '—')}</td></tr>`).join('') || '<tr><td colspan="4"><div class="empty"><i class="fa-solid fa-inbox"></i>暂无动态</div></td></tr>'}</tbody>
        </table></div>
      </div>
    </div>`;
}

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

  /* 效期预警：临期(≤30天) / 已过期 批次 */
  const expiryWarn = batch.filter(b => {
    if (!b.expiryDate || b.expiryDate === '—') return false;
    const days = Math.ceil((new Date(b.expiryDate) - new Date(today())) / 86400000);
    return days <= 30;
  }).map(b => ({ ...b, days: Math.ceil((new Date(b.expiryDate) - new Date(today())) / 86400000) }))
    .sort((a, b) => a.days - b.days);
  const expiredCount = expiryWarn.filter(b => b.days < 0).length;
  const nearExpiryCount = expiryWarn.filter(b => b.days >= 0).length;

  /* 安全库存预警：库存 < 安全线 的物料 */
  const stockByMat = {};
  batch.forEach(b => { stockByMat[b.matNo] = (stockByMat[b.matNo] || 0) + b.qty; });
  const lowStock = mat.filter(m => (m.safetyStock || 0) > 0 && (stockByMat[m.no] || 0) < m.safetyStock)
    .map(m => ({ ...m, stock: stockByMat[m.no] || 0, gap: m.safetyStock - (stockByMat[m.no] || 0) }))
    .sort((a, b) => b.gap - a.gap);

  /* 供应商来料统计（采购入库按供应商汇总） */
  const supMap = {};
  sin.filter(s => s.type === '采购入库').forEach(s => {
    const k = s.supplierName || '未知供应商';
    supMap[k] = (supMap[k] || 0) + s.items.reduce((a, i) => a + i.qty, 0);
  });
  const supList = Object.entries(supMap).sort((a, b) => b[1] - a[1]);
  const monthPurchase = sin.filter(s => s.type === '采购入库' && (s.date || '').startsWith(month))
    .reduce((sum, s) => sum + s.items.reduce((a, i) => a + i.qty, 0), 0);
  const supCount = Object.keys(supMap).length;

  $('#page-dashboard').innerHTML = `
    <div style="margin-bottom:16px">
      <h2 style="font-size:20px;font-weight:700">经营工作台</h2>
      <p style="color:var(--text-3);font-size:12.5px;margin-top:4px">总经理视角 · 数据截至 ${today()} · 材料仓（WMWHSE1）</p>
    </div>

    <div style="display:flex;justify-content:flex-end;margin-bottom:16px">
      <a href="mobile.html" target="_blank" style="display:inline-flex;align-items:center;gap:8px;background:linear-gradient(135deg,#1677ff,#69b1ff);color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;font-size:13.5px;font-weight:500;box-shadow:0 2px 8px rgba(22,119,255,.3);transition:all .2s" onmouseover="this.style.transform='translateY(-1px)';this.style.boxShadow='0 4px 12px rgba(22,119,255,.4)'" onmouseout="this.style.transform='';this.style.boxShadow='0 2px 8px rgba(22,119,255,.3)'">
        <i class="fa-solid fa-mobile-screen-button" style="font-size:15px"></i>移动端入口<span style="font-size:11px;opacity:.85">收货 · 发料 · 退料</span>
      </a>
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
      <div class="stat-card info"><h4><i class="fa-solid fa-truck"></i>本月来料</h4><div class="num">${fmt(monthPurchase)}</div><div class="sub">采购入库 ${sin.filter(s => s.type === '采购入库' && (s.date || '').startsWith(month)).length} 笔 · ${supCount} 家供应商</div></div>
      <div class="stat-card warn"><h4><i class="fa-solid fa-hourglass-end"></i>临期批次</h4><div class="num">${nearExpiryCount}<small>批</small></div><div class="sub">效期 ≤30 天 · 已过期 ${expiredCount} 批</div></div>
      <div class="stat-card warn"><h4><i class="fa-solid fa-shield-halved"></i>低于安全线</h4><div class="num">${lowStock.length}<small>种</small></div><div class="sub">库存 &lt; 安全库存，需补货</div></div>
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
        <div class="card-head"><h3><i class="fa-solid fa-hourglass-end"></i>效期预警</h3><span class="sub">临期/已过期批次 Top 10</span></div>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>物料编码</th><th>批次号</th><th class="num">库存</th><th class="num">剩余天数</th><th>效期</th></tr></thead>
          <tbody>${expiryWarn.slice(0, 10).map(b => `<tr><td>${esc(b.matNo)}</td><td>${esc(b.batchNo)}</td><td class="num">${fmt(b.qty)}</td><td class="num"><b style="color:${b.days < 0 ? 'var(--danger)' : 'var(--warn)'}">${b.days < 0 ? '已过期' : b.days + ' 天'}</b></td><td class="muted">${esc(b.expiryDate || '—')}</td></tr>`).join('') || '<tr><td colspan="5"><div class="empty"><i class="fa-solid fa-circle-check"></i>暂无临期批次</div></td></tr>'}</tbody>
        </table></div>
      </div>
      <div class="card">
        <div class="card-head"><h3><i class="fa-solid fa-shield-halved"></i>安全库存预警</h3><span class="sub">低于安全线物料 Top 10</span></div>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>物料编码</th><th>物料名称</th><th class="num">库存</th><th class="num">安全线</th><th class="num">缺口</th></tr></thead>
          <tbody>${lowStock.slice(0, 10).map(m => `<tr><td>${esc(m.no)}</td><td>${esc(m.name)}</td><td class="num">${fmt(m.stock)}</td><td class="num">${fmt(m.safetyStock)}</td><td class="num"><b style="color:var(--danger)">${fmt(m.gap)}</b></td></tr>`).join('') || '<tr><td colspan="5"><div class="empty"><i class="fa-solid fa-circle-check"></i>全部物料库存达标</div></td></tr>'}</tbody>
        </table></div>
      </div>
    </div>

    <div class="dash-grid" style="margin-top:16px">
      <div class="card">
        <div class="card-head"><h3><i class="fa-solid fa-truck"></i>供应商来料 TOP</h3><span class="sub">采购入库供货量排序</span></div>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>供应商</th><th class="num">供货量</th><th class="num">入库单数</th><th class="num">占比</th></tr></thead>
          <tbody>${supList.slice(0, 10).map(([name, qty]) => { const docs = sin.filter(s => s.type === '采购入库' && s.supplierName === name).length; const pct = monthPurchase > 0 ? Math.round(qty / monthPurchase * 100) : 0; return `<tr><td>${esc(name)}</td><td class="num"><b>${fmt(qty)}</b></td><td class="num">${docs} 张</td><td class="num">${pct}%</td></tr>`; }).join('') || '<tr><td colspan="4"><div class="empty"><i class="fa-solid fa-inbox"></i>暂无采购入库数据</div></td></tr>'}</tbody>
        </table></div>
      </div>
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

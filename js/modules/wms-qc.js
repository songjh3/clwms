/**
 * 材料仓 · 入库管理：待检任务 / 上架任务 / 出厂单
 * 数据：qcTask（待检，合格→上架任务，不合格→出厂单放行）
 *      locateTask（上架，批量勾选 / 单行指定目标库位上架）
 *      factory（出厂单，待放行可打印放行）
 * 依赖：js/wms-data.js、js/wms-app.js（renderTbody/badge/openModal/toast 等工具）
 */

/* ================= 4.2 待检任务 ================= */
function renderQcTask() {
  const no = $('#q-qc-no').value.trim(), mat = $('#q-qc-mat').value.trim(), status = $('#q-qc-status').value;
  let rows = DB.get('qcTask');
  if (no || mat) rows = rows.filter(r =>
    (!no || r.sinNo.includes(no)) &&
    (!mat || r.items[0] && r.items[0][0].includes(mat)));
  if (status) rows = rows.filter(r => r.status === status);
  renderTbody('tb-qc-task', rows, [
    { key: 'sinNo' },
    { key: 'sinId' },
    { key: 'type' },
    { key: 'items', render: r => r.items && r.items.length ? r.items.map(i => `<i class="fa-solid fa-box" style="font-size:10px;margin-right:4px"></i>${esc(i[0])}`).join('、') : '—' },
    { key: 'qty', cls: 'num', render: r => fmt(r.items.reduce((s, i) => s + Number(i[3] || 0), 0)) },
    { render: r => badge(r.status, r.status === '待检' ? 'b-warn' : r.status === '不合格' ? 'b-danger' : 'b-ok') },
    { key: 'targetLoc' },
    { key: 'qcNote' },
    { key: 'createTime' },
    { render: r => {
      const actions = r.status === '不合格'
        ? `<button class="btn-link" onclick="openFactoryFromQc('${r.id}')"><i class="fa-solid fa-print" style="margin-right:4px"></i>出厂放行</button>`
        : `<button class="btn-link" onclick="openQcSack('${r.id}')"><i class="fa-solid fa-box" style="margin-right:4px"></i>上架</button>`;
      const detail = r.status === '待检' || r.status === '合格' || r.status === '不合格' ? `<button class="btn-link" onclick="showQcDetail('${r.id}')">详情</button>` : '';
      return actions + detail;
    } }
  ], '暂无待检任务', 'qc-task');
  safeCnt('cnt-qc-task', `共 ${rows.length} 条待检任务`);
}
function resetQcTask() { ['#q-qc-no', '#q-qc-mat'].forEach(s => $(s).value = ''); $('#q-qc-status').value = ''; renderQcTask(); }

function openQcTaskModal() {
  const whOpts = DB.get('wh').map(w => `<option value="${w.id}">${esc(w.name)}</option>`).join('');
  const locOpts = DB.get('locations').map(l => `<option value="${esc(l.code)}" ${l.code === 'LK1001' ? 'selected' : ''}>${esc(l.code)} ${esc(l.region)}</option>`).join('');
  openModal(`
    <div class="modal-head"><h4><i class="fa-solid fa-plus-circle"></i>新增待检任务</h4><button class="modal-close" onclick="closeModal()">&times;</button></div>` +
    `<div class="modal-body"><div class="form-grid">
      <div class="form-item full"><label><span class="muted">质检单号（留空自动取最近入库单号）</span></label><input class="inp" id="m-qc-sinNo" placeholder="自动"></div>
      <div class="form-item full"><label><span class="muted">入库单号（留空自动取最近入库单号）</span></label><input class="inp" id="m-qc-sinId" placeholder="自动"></div>
      <div class="form-item"><label><span class="muted">单据类型</span></label><select class="sel" id="m-qc-type"><option>自制品</option><option>采购入库</option><option>退料入库</option></select></div>
      <div class="form-item"><label><span class="muted">仓库</span></label><select class="sel" id="m-qc-wh">${whOpts}</select></div>
      <div class="form-item"><label><span class="muted">物料编码</span></label><input class="inp" id="m-qc-matNo" placeholder="物料编码"></div>
      <div class="form-item"><label><span class="muted">物料名称</span></label><input class="inp" id="m-qc-matName" placeholder="物料名称"></div>
      <div class="form-item"><label><span class="muted">批次号</span></label><input class="inp" id="m-qc-batch" placeholder="批次号"></div>
      <div class="form-item"><label><span class="muted">数量</span></label><input class="inp" id="m-qc-qty" type="number" min="0"></div>
      <div class="form-item"><label><span class="muted">状态</span></label><select class="sel" id="m-qc-status"><option>待检</option></select></div>
      <div class="form-item"><label><span class="muted">上架目标库位</span></label><select class="sel" id="m-qc-target">${locOpts}</select></div>
      <div class="form-item"><label><span class="muted">质检备注</span></label><input class="inp" id="m-qc-note" placeholder="备注"></div>
      <div class="form-item full"><label><span class="muted">质检日期</span></label><input class="inp" id="m-qc-date" type="date" value="${today()}"></div>
    </div></div>
    <p class="hint" style="margin-top:12px">非免检物料收货完成默认暂存 STAGE 库位（LK1001）；检验合格生成上架任务，检验不合格生成出厂单可打印放行。</p>
    </div>` +
    `<div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveQcTask()">创建待检任务</button></div>`);
}
function saveQcTask() {
  const sinNo = $('#m-qc-sinNo').value.trim(), sinId = $('#m-qc-sinId').value.trim(), type = $('#m-qc-type').value;
  const wh = DB.get('wh')[0];
  const matNo = $('#m-qc-matNo').value.trim(), matName = $('#m-qc-matName').value.trim(), batchNo = $('#m-qc-batch').value.trim();
  const qty = Number($('#m-qc-qty').value) || 0, targetLoc = $('#m-qc-target').value, qcNote = $('#m-qc-note').value.trim(), date = $('#m-qc-date').value || today();
  const sin = DB.get('sin')[DB.get('sin').length - 1];
  const qc = {
    id: uid('QT'),
    sinNo: sinNo || sin ? sin.no : 'RK20261213-01',
    sinId: sinId || sin ? sin.id : '',
    type: type || '自制品',
    whId: wh ? wh.id : '',
    whName: wh ? wh.name : '',
    items: [[matNo, matName, batchNo, qty, '']],
    status: '待检',
    targetLoc: targetLoc || (DB.get('locations').find(l => l.code === 'LK1001') ? 'LK1001' : ''),
    qcNote, createTime: date
  };
  DB.set('qcTask', DB.get('qcTask').concat([qc]));
  addLog('待检', qc.sinNo, `${qc.type} · 物料 ${matNo || '—'} ×${qty} → 暂存 ${qc.targetLoc || '—'}`);
  closeModal(); renderQcTask(); toast('待检任务已创建（默认暂存 STAGE 库位）');
}
function showQcDetail(id) {
  const qc = DB.get('qcTask').find(x => x.id === id);
  if (!qc) return;
  const rowsHtml = qc.items.map((i, k) => `<tr><td>${esc(i[0])}</td><td>${esc(i[1])}</td><td>${esc(i[2])}</td><td class="num">${fmt(i[3])}</td></tr>`).join('');
  openModal(`
    <div class="modal-head"><h4><i class="fa-solid fa-clipboard-check"></i>待检任务详情 · ${esc(qc.sinNo)}</h4><button class="modal-close" onclick="closeModal()">&times;</button></div>
    <div class="modal-body"><div class="form-grid" style="margin-bottom:16px">
      <div class="form-item"><label>入库单号</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(qc.sinId || '—')}</div></div>
      <div class="form-item"><label>单据类型</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(qc.type)}</div></div>
      <div class="form-item"><label>状态</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(qc.status)}</div></div>
      <div class="form-item"><label>上架目标库位</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(qc.targetLoc || '—')}</div></div>
      <div class="form-item"><label>创建时间</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(qc.createTime)}</div></div>
    </div>
    <p style="margin-bottom:8px">质检项：</p>
    <table class="tbl"><thead><tr><th>物料编码</th><th>物料名称</th><th>批次号</th><th class="num">数量</th></tr></thead><tbody>${rowsHtml}</tbody></table>
    <p class="hint" style="margin-top:10px">备注：${esc(qc.qcNote || '—')}</p>
    </div>
    <div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">关闭</button></div>`, 'wide');
}

/* 上架动作：合格/待检 → 校验合格并生成上架任务 */
function openQcSack(id) {
  const qc = DB.get('qcTask').find(x => x.id === id);
  if (!qc) return;
  if (qc.status !== '不合格') {
    const it = qc.items[0] || [];
    let lt = DB.get('locateTask');
    lt.push({ id: uid('LT'), sinNo: qc.sinNo, qcTaskId: qc.id, matNo: it[0] || '—', matName: it[1] || '—', batchNo: it[2] || '—', sourceLoc: qc.targetLoc || 'LK1001', targetLoc: qc.targetLoc || 'LK1006', qty: Number(it[3] || 0), status: '待上架', createTime: today() });
    qc.status = '合格';
    qc.qcNote = qc.qcNote ? `${qc.qcNote} · 已生成上架任务` : '已生成上架任务';
    DB.set('qcTask', DB.get('qcTask'));
    DB.set('locateTask', lt);
    addLog('待检', qc.sinNo, `检验合格 · ${qc.items.length} 项 → 生成上架任务`);
    toast('检验合格，已生成上架任务');
    go('locate-task');
  } else {
    openFactoryFromQc(id);
  }
}

/* 不合格 → 生成出厂单（待放行，可打印放行） */
function openFactoryFromQc(id) {
  const qc = DB.get('qcTask').find(x => x.id === id);
  if (!qc) return;
  const it = qc.items[0] || [];
  const wh = DB.get('wh')[0];
  const f = { id: uid('FT'), no: 'FC' + today() + '-' + String(DB.get('factory').length + 1).padStart(2, '0'), woNo: qc.sinNo, matNo: it[0] || '—', matName: it[1] || '—', batchNo: it[2] || '—', whName: wh ? wh.name : '', whId: wh ? wh.id : '', qty: Number(it[3] || 0), reason: '检验不合格，出厂放行', status: '待放行', person: '仓库管理员', date: today(), printFlag: false, printTime: '' };
  DB.set('factory', DB.get('factory').concat([f]));
  qc.status = '不合格';
  qc.qcNote = qc.qcNote ? `${qc.qcNote} · 检验不合格，已生成出厂单` : '检验不合格，已生成出厂单';
  DB.set('qcTask', DB.get('qcTask'));
  addLog('待检', qc.sinNo, `检验不合格 → 生成出厂单（可打印放行）`);
  go('factory');
}

/* ================= 4.3 上架任务 ================= */
function renderLocateTask() {
  const matNo = $('#q-lt-mat').value.trim(), matName = $('#q-lt-matname').value.trim(), batchNo = $('#q-lt-batch').value.trim(), status = $('#q-lt-status').value;
  let rows = DB.get('locateTask');
  if (matNo || matName || batchNo) rows = rows.filter(r =>
    (!matNo || r.matNo.includes(matNo)) && (!matName || r.matName.includes(matName)) && (!batchNo || r.batchNo.includes(batchNo)));
  if (status) rows = rows.filter(r => r.status === status);
  const selected = {};   /* 当前勾选（随每页重渲染重置） */
  renderTbody('tb-locate-task', rows, [
    { render: r => `<input type="checkbox" class="lt-sel" data-id="${r.id}" ${selected[r.id] ? 'checked' : ''} onchange="markLocateSel('${r.id}')">` },
    { key: 'matNo' }, { key: 'matName' }, { key: 'batchNo' }, { key: 'sourceLoc' }, { key: 'targetLoc' },
    { key: 'qty', cls: 'num', render: r => fmt(r.qty) },
    { render: r => badge(r.status, r.status === '已上架' ? 'b-ok' : 'b-warn') },
    { render: r => {
      let actions = '';
      if (r.status === '已上架') {
        actions = `<button class="btn-link" onclick="showLocateDetail('${r.id}')">详情</button>`;
      } else {
        actions = `<button class="btn-link" onclick="openLocateLoc('${r.id}')"><i class="fa-solid fa-pen" style="margin-right:4px"></i>${esc(r.targetLoc) ? `→ ${esc(r.targetLoc)}` : '指定目标库位'}</button>` +
          `<button class="btn-link" onclick="locateSackSelected()"><i class="fa-solid fa-box" style="margin-right:4px"></i>上架</button>` +
          `<button class="btn-link" onclick="showLocateDetail('${r.id}')">详情</button>`;
      }
      return actions;
    } }
  ], '暂无上架任务', 'locate-task');
  safeCnt('cnt-locate-task', `共 ${rows.length} 条上架任务`);
}
function resetLocateTask() { ['#q-lt-mat', '#q-lt-matname', '#q-lt-batch'].forEach(s => $(s).value = ''); $('#q-lt-status').value = ''; renderLocateTask(); }
function toggleLocateAll() { const sel = $$('.lt-sel'); if (sel.length) sel.forEach(c => c.checked = !c.checked); }
function markLocateSel(id) { /* 勾选状态随重渲染同步，保留标记避免误操作 */ }
/* 批量勾选 / 单行 上架 */
function locateSackSelected() {
  const ids = [...$$('.lt-sel')].filter(c => c.checked).map(c => c.dataset.id);
  if (!ids.length) { toast('请先勾选要上架的上架任务', false); return; }
  const tasks = DB.get('locateTask');
  const set = new Set(ids);
  tasks = tasks.map(t => set.has(t.id) ? { ...t, status: '已上架' } : t);
  DB.set('locateTask', tasks);
  addLog('上架', ids.length ? `上架 ${ids.length} 项` : '', '上架任务完成');
  toast(`已上架 ${ids.length} 项`);
  renderLocateTask();
}
function openLocateLoc(id) {
  const r = DB.get('locateTask').find(x => x.id === id);
  if (!r) return;
  const locOpts = DB.get('locations').map(l => `<option value="${esc(l.code)}" ${l.code === r.targetLoc ? 'selected' : ''}>${esc(l.code)} ${esc(l.region)}</option>`).join('');
  openModal(`
    <div class="modal-head"><h4><i class="fa-solid fa-pen"></i>指定目标库位上架 · ${esc(r.matNo)} · ${esc(r.matName)}</h4><button class="modal-close" onclick="closeModal()">&times;</button></div>` +
    `<div class="modal-body"><div class="form-grid">
      <div class="form-item full"><label><span class="muted">目标库位（来源库位：${esc(r.sourceLoc || '—')}）</span></label><select class="sel" id="m-lt-target">${locOpts}</select></div>
      <div class="form-item"><label><span class="muted">数量</span></label><div style="font-size:13.5px;padding-top:6px"><b>${esc(r.qty)}</b></div></div>
    </div></div>` +
    `<div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveLocateLoc('${id}')">上架</button></div>`);
  if (r.targetLoc) $('#m-lt-target').value = r.targetLoc;
}
function saveLocateLoc(id) {
  const r = DB.get('locateTask').find(x => x.id === id);
  if (!r) return;
  const targetLoc = $('#m-lt-target').value;
  const tasks = DB.get('locateTask');
  tasks = tasks.map(t => t.id === id ? { ...t, targetLoc, status: '已上架' } : t);
  DB.set('locateTask', tasks);
  addLog('上架', r.matNo, `上架 → ${targetLoc}（${r.matName} ×${r.qty}）`);
  closeModal(); renderLocateTask(); toast('已上架');
}
function showLocateDetail(id) {
  const r = DB.get('locateTask').find(x => x.id === id);
  if (!r) return;
  openModal(`
    <div class="modal-head"><h4><i class="fa-solid fa-layer-group"></i>上架任务详情 · ${esc(r.matNo)}</h4><button class="modal-close" onclick="closeModal()">&times;</button></div>
    <div class="modal-body"><div class="form-grid" style="margin-bottom:16px">
      <div class="form-item"><label>入库单号</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(r.sinNo || '—')}</div></div>
      <div class="form-item"><label>来源库位</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(r.sourceLoc || '—')}</div></div>
      <div class="form-item"><label>目标库位</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(r.targetLoc || '—')}</div></div>
      <div class="form-item"><label>数量</label><div style="font-size:13.5px;font-weight:600;padding-top:6px"><b>${esc(r.qty)}</b></div></div>
      <div class="form-item"><label>状态</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(r.status)}</div></div>
      <div class="form-item"><label>创建时间</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(r.createTime || '—')}</div></div>
    </div>
    <p style="margin-bottom:8px">物料：${esc(r.matNo)} · ${esc(r.matName)} · 批次 ${esc(r.batchNo)}</p>
    </div>
    <div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">关闭</button></div>`, 'wide');
}

/* ================= 4.4 出厂单 ================= */
function renderFactory() {
  const no = $('#q-fc-no').value.trim(), mat = $('#q-fc-mat').value.trim(), status = $('#q-fc-status').value;
  let rows = DB.get('factory');
  if (no) rows = rows.filter(r => r.no.includes(no));
  if (mat) rows = rows.filter(r => r.matNo.includes(mat));
  if (status) rows = rows.filter(r => r.status === status);
  renderTbody('tb-factory', rows, [
    { key: 'no' }, { key: 'woNo' },
    { key: 'matNo' }, { key: 'matName' }, { key: 'batchNo' },
    { key: 'whName' },
    { key: 'qty', cls: 'num', render: r => fmt(r.qty) },
    { key: 'reason' },
    { render: r => badge(r.status, r.status === '已放行' ? 'b-ok' : 'b-warn') },
    { key: 'person' }, { key: 'date' },
    { render: r => (r.status === '待放行'
      ? `<button class="btn-link" onclick="openFactoryPrint('${r.id}')"><i class="fa-solid fa-print" style="margin-right:4px"></i>打印放行</button><button class="btn-link" onclick="showFactoryDetail('${r.id}')">详情</button>`
      : `<button class="btn-link" onclick="showFactoryDetail('${r.id}')">详情</button>`) }
  ], '暂无出厂单', 'factory');
  safeCnt('cnt-factory', `共 ${rows.length} 条出厂单`);
}
function resetFactory() { ['#q-fc-no', '#q-fc-mat'].forEach(s => $(s).value = ''); $('#q-fc-status').value = ''; renderFactory(); }
function openFactoryPrint(id) {
  const f = DB.get('factory').find(x => x.id === id);
  if (!f) return;
  f.printFlag = true; f.printTime = nowTime(); f.status = '已放行';
  DB.set('factory', DB.get('factory'));
  addLog('出厂', f.no, `打印放行 · ${f.matName} ×${f.qty} · 原因 ${f.reason}`);
  toast(`出厂单 ${f.no} 已打印放行`);
  renderFactory();
}
function showFactoryDetail(id) {
  const f = DB.get('factory').find(x => x.id === id);
  if (!f) return;
  openModal(`
    <div class="modal-head"><h4><i class="fa-solid fa-print"></i>出厂单详情 · ${esc(f.no)}</h4><button class="modal-close" onclick="closeModal()">&times;</button></div>
    <div class="modal-body"><div class="form-grid" style="margin-bottom:16px">
      <div class="form-item"><label>关联工单号</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(f.woNo || '—')}</div></div>
      <div class="form-item"><label>物料编码</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(f.matNo)}</div></div>
      <div class="form-item"><label>物料名称</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(f.matName)}</div></div>
      <div class="form-item"><label>批次号</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(f.batchNo)}</div></div>
      <div class="form-item"><label>仓库</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(f.whName || '—')}</div></div>
      <div class="form-item"><label>数量</label><div style="font-size:13.5px;font-weight:600;padding-top:6px"><b>${esc(f.qty)}</b></div></div>
      <div class="form-item"><label>状态</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(f.status)}</div></div>
      <div class="form-item"><label>经办人</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(f.person || '—')}</div></div>
      <div class="form-item"><label>日期</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(f.date || '—')}</div></div>
      <div class="form-item"><label>出厂原因</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(f.reason || '—')}</div></div>
      <div class="form-item"><label>打印放行</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${f.printFlag ? `${esc(f.printTime)} · 已打印` : '未打印'}</div></div>
    </div>
    <p class="hint" style="margin-top:10px">不合格物料出厂放行，打印放行后单据转为已放行状态。</p>
    </div>
    <div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">关闭</button></div>`, 'wide');
}

/**
 * 材料仓 · 单据管理：入库单 / 出库单
 */
/* ================= 4.1 入库单 ================= */
function renderStockIn() {
  const no = $('#q-in-no').value.trim(), type = $('#q-in-type').value, matNo = $('#q-in-mat').value.trim(), date = $('#q-in-date').value;
  const rows = DB.get('sin').filter(d =>
    (!no || d.no.includes(no)) &&
    (!type || d.type === type) &&
    (!matNo || d.items.some(i => i.matNo.includes(matNo))) &&
    (!date || d.date === date));
  renderTbody('tb-stock-in', rows, [
    { key: 'no' },
    { render: r => badge(r.type, r.type === '采购入库' ? 'b-info' : 'b-warn') },
    { key: 'supplierName', render: r => r.type === '采购入库' ? esc(r.supplierName || '—') : '<span class="muted">—</span>' },
    { key: 'date' }, { key: 'whName' },
    { key: 'items', cls: 'num', render: r => r.items.length + ' 行' },
    { key: 'total', cls: 'num', render: r => fmt(r.items.reduce((s, i) => s + i.qty, 0)) },
    { render: r => badge(r.status, r.status === '待检' ? 'b-warn' : r.status === '已退货' ? 'b-danger' : 'b-ok') }, { key: 'person' },
    { render: r => `<button class="btn-link" onclick="showDetail('sin','${r.id}')">详情</button>${r.status === '待检' ? ` <button class="btn-link" onclick="openQcModal('${r.id}')"><i class="fa-solid fa-magnifying-glass-chart"></i> 质检</button>` : ''}` }
  ], '暂无入库单', 'stock-in');
  $('#cnt-stock-in').textContent = `共 ${rows.length} 条入库单`;
}
function resetStockIn() { ['#q-in-no', '#q-in-mat', '#q-in-date'].forEach(s => $(s).value = ''); $('#q-in-type').value = ''; renderStockIn(); }

/* 入库单详情弹窗：明细行（入库数量 / 托盘号 / 入库时间 / 入库人） */
function showDetail(type, id) {
  const d = DB.get(type === 'sin' ? 'sin' : 'sout').find(x => x.id === id);
  if (!d) return;
  const isIn = type === 'sin';
  const headRows = [
    { k: isIn ? '入库单号' : '出库单号', v: d.no },
    { k: '单据类型', v: d.type || '—' },
    { k: '仓库', v: d.whName },
    { k: isIn ? '入库日期' : '出库日期', v: d.date },
    { k: '单据状态', v: d.status },
    { k: isIn ? '入库人' : '出库人', v: d.person }
  ];
  if (d.woNo) headRows.push({ k: isIn ? '关联工单' : '关联工单', v: d.woNo });
  if (isIn && d.type === '采购入库') headRows.push({ k: '供应商', v: d.supplierName || '—' });
  const headHtml = `<div class="form-grid" style="margin-bottom:16px">${headRows.map(h => `
    <div class="form-item"><label>${h.k}</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(h.v)}</div></div>`).join('')}</div>`;
  const cols = isIn
    ? ['物料编码', '物料名称', '规格', '入库数量', '入库托盘号', '入库时间', '入库人']
    : ['物料编码', '物料名称', '规格', '出库数量', '出库托盘号', '出库时间', '出库人'];
  const bodyHtml = `<table class="tbl"><thead><tr>${cols.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${
    d.items.map(i => `<tr>
      <td>${esc(i.matNo)}</td><td>${esc(i.matName)}</td><td>${esc(i.spec)}</td>
      <td class="num"><b>${fmt(i.qty)}</b></td>
      <td>${esc(isIn ? i.trayNo : i.trayNo)}</td>
      <td>${esc(isIn ? i.inTime : i.outTime)}</td>
      <td>${esc(isIn ? i.inPerson : i.outPerson)}</td>
    </tr>`).join('')}</tbody></table>`;
  openModal(`
    <div class="modal-head"><h4><i class="fa-solid ${isIn ? 'fa-box-open' : 'fa-truck-fast'}"></i>${isIn ? '入库单详情' : '出库单详情'}</h4><button class="modal-close" onclick="closeModal()">&times;</button></div>
    <div class="modal-body">${headHtml}${bodyHtml}</div>
    <div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">关闭</button></div>`, 'wide');
}

/* 新增入库单 */
function openStockInModal() {
  const whList = DB.get('wh');
  openModal(`
    <div class="modal-head"><h4><i class="fa-solid fa-plus-circle"></i>新增入库单</h4><button class="modal-close" onclick="closeModal()">&times;</button></div>
    <div class="modal-body">
      <div class="form-grid">
        <div class="form-item"><label>入库单号</label><input class="inp" id="m-sin-no" placeholder="留空自动生成"></div>
        <div class="form-item"><label>单据类型<em>*</em></label><select class="sel" id="m-sin-type" onchange="toggleSinSupplier()"><option>采购入库</option><option>退料入库</option></select></div>
        <div class="form-item" id="m-sin-sup-item"><label>供应商<em>*</em></label><select class="sel" id="m-sin-sup"><option value="">请选择供应商</option>${supplierOptions('m-sin-sup')}</select></div>
        <div class="form-item"><label>入库方式<em>*</em></label><select class="sel" id="m-sin-qc"><option value="direct">直接入库（免检）</option><option value="qc">待检入库（质检后放行）</option></select></div>
        <div class="form-item"><label>仓库<em>*</em></label><select class="sel" id="m-sin-wh">${whList.map(w => `<option value="${w.id}" data-name="${esc(w.name)}">${esc(w.name)}</option>`).join('')}</select></div>
        <div class="form-item"><label>入库日期</label><input class="inp" id="m-sin-date" type="date" value="${today()}"></div>
        <div class="form-item"><label>入库人</label><input class="inp" id="m-sin-person" value="admin" placeholder="经办人"></div>
      </div>
      <div style="margin-top:18px">
        <label style="font-size:12.5px;color:var(--text-2);display:block;margin-bottom:6px">入库明细</label>
        <div class="bom-editor">
          <div class="row" style="background:#f5f7fa;font-size:12px;color:var(--text-2)">
            <span>物料编码</span><span class="col-name">物料名称</span><span>入库数量</span><span>托盘号（可不填，自动生成）</span><span>效期（可不填）</span>
          </div>
          <div id="m-sin-rows"></div>
          <div class="add-row"><button class="btn-link" onclick="addInRow()"><i class="fa-solid fa-plus"></i> 添加明细行</button></div>
        </div>
        <p class="hint" style="margin-top:8px">批次号自动生成（L+YYMMDD+4位流水号）；托盘号可不填，留空自动生成（P+YYMMDD+4位流水号）；效期可不填，留空按入库日+365天默认；提交后自动写入批次库存。</p>
      </div>
    </div>
    <div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveStockIn()">提交入库单</button></div>`, 'wide');
  addInRow();
  toggleSinSupplier();
}
/* 采购入库显示供应商（必填）；退料入库隐藏供应商 */
function toggleSinSupplier() {
  const isBuy = $('#m-sin-type').value === '采购入库';
  $('#m-sin-sup-item').style.display = isBuy ? '' : 'none';
}
function addInRow() {
  const dict = matDict();
  const row = document.createElement('div');
  row.className = 'row';
  row.style.gridTemplateColumns = '1.2fr .9fr .8fr .9fr 1fr 30px';
  row.innerHTML = `
    <select class="sel" style="width:100%;height:30px"><option value="">选择物料</option>${dict.map(m => `<option value="${m.no}">${esc(m.no)}</option>`).join('')}</select>
    <input class="inp" placeholder="名称" style="width:100%;height:30px">
    <input class="inp" type="number" min="1" placeholder="数量" style="width:100%;height:30px">
    <input class="inp" placeholder="托盘号（可不填）" style="width:100%;height:30px">
    <input class="inp" type="date" placeholder="效期（可不填）" style="width:100%;height:30px">
    <button class="del" onclick="this.parentElement.remove()"><i class="fa-solid fa-trash-can"></i></button>`;
  row.querySelector('select').addEventListener('change', e => {
    const m = dict.find(d => d.no === e.target.value);
    if (m) row.children[1].value = m.name;
  });
  $('#m-sin-rows').appendChild(row);
}
function saveStockIn() {
  const whId = $('#m-sin-wh').value, type = $('#m-sin-type').value;
  const qcMode = $('#m-sin-qc').value;   /* direct 直接入库 / qc 待检入库 */
  const person = $('#m-sin-person').value.trim() || 'admin';
  /* 采购入库必须关联供应商（来料追溯） */
  let supplierId = '', supplierName = '';
  if (type === '采购入库') {
    supplierId = $('#m-sin-sup').value;
    const opt = $('#m-sin-sup').selectedOptions[0];
    supplierName = opt ? opt.textContent.replace(/^SUP\d+\s·\s/, '') : '';
    if (!supplierId) { toast('采购入库必须选择供应商', false); return; }
  }
  const d = ($('#m-sin-date').value || today()).replaceAll('-', '');
  const ymd = d.slice(2);   // YYMMDD
  const batchPrefix = 'L' + ymd, trayPrefix = 'P' + ymd;
  const usedBatch = new Set(DB.get('batch').map(b => b.batchNo || ''));
  const usedTray = new Set(DB.get('batch').map(b => b.trayNo || ''));
  const rows = $$('#m-sin-rows .row');
  const items = [];
  rows.forEach(row => {
    const matNo = row.querySelector('select').value;
    const qty = Number(row.children[2].value);
    const trayNo = row.children[3].value.trim();
    let expiry = row.children[4].value;
    if (!matNo || !qty || qty <= 0) return;
    /* 效期校验：已过期拒绝入库；留空默认入库日+365天 */
    if (expiry && expiry < today()) { toast(`物料 ${matNo} 效期 ${expiry} 已过期，禁止入库`, false); return; }
    if (!expiry) expiry = (() => { const dt = new Date(today()); dt.setDate(dt.getDate() + 365); return dt.toISOString().slice(0, 10); })();
    const m = matDict().find(x => x.no === matNo);
    /* 批次号自动：L+YYMMDD+4位流水号（避开已有批次） */
    let n = 1;
    while (usedBatch.has(batchPrefix + String(n).padStart(4, '0'))) n++;
    const batchNo = batchPrefix + String(n).padStart(4, '0');
    usedBatch.add(batchNo);
    /* 托盘号：手填优先，留空自动 P+YYMMDD+4位流水号 */
    let tray = trayNo;
    if (!tray) {
      let t = 1;
      while (usedTray.has(trayPrefix + String(t).padStart(4, '0'))) t++;
      tray = trayPrefix + String(t).padStart(4, '0');
      usedTray.add(tray);
    }
    items.push({ matNo, matName: row.children[1].value || m.name, spec: m.spec, unit: m.unit, batchNo, qty, trayNo: tray, inTime: nowTime(), inPerson: person, expiryDate: expiry });
  });
  if (!items.length) { toast('请至少填写一行完整明细（物料/数量）', false); return; }
  const wh = DB.get('wh').find(w => w.id === whId);
  const sin = DB.get('sin');
  const no = $('#m-sin-no').value.trim() || ('RK' + d + '-' + String(sin.length + 1).padStart(2, '0'));
  const pendingQc = qcMode === 'qc';
  sin.push({ id: uid('SI'), no, type, whId, whName: wh.name, status: pendingQc ? '待检' : '已入库', person, date: $('#m-sin-date').value || today(), supplierId, supplierName, items });
  DB.set('sin', sin);
  /* 待检入库：批次暂挂，质检通过后写入批次库存 */
  if (!pendingQc) {
    const batch = DB.get('batch');
    items.forEach(it => {
      const exist = batch.find(b => b.matNo === it.matNo && b.batchNo === it.batchNo && b.whId === whId);
      if (exist) { exist.qty += it.qty; }
      else batch.push({ id: uid('BT'), matNo: it.matNo, matName: it.matName, spec: it.spec, unit: it.unit, batchNo: it.batchNo, qty: it.qty, whId, whName: wh.name, loc: 'GL999999', trayNo: it.trayNo, inTime: it.inTime, inPerson: it.inPerson, expiryDate: it.expiryDate });
    });
    DB.set('batch', batch);
  }
  addLog('入库', no, `${type} · ${supplierName ? '供应商 ' + supplierName + ' · ' : ''}${pendingQc ? '待检入库' : '直接入库'} · ${items.length} 行 · 总量 ${fmt(items.reduce((s, i) => s + i.qty, 0))} · 经办人 ${person}`);
  closeModal(); renderStockIn(); toast(pendingQc ? `入库单 ${no} 已创建（待检），质检通过后自动入账` : '入库单提交成功，批次库存已更新');
}

/* 质检：待检单据 → 通过（写批次库存）/ 不通过（退货） */
function openQcModal(id) {
  const doc = DB.get('sin').find(d => d.id === id);
  if (!doc) return;
  const rowsHtml = doc.items.map((it, i) => `<tr>
    <td>${esc(it.matNo)}<div class="muted" style="font-size:11px">${esc(it.matName)}</div></td>
    <td class="num"><b>${fmt(it.qty)}</b></td>
    <td><input class="inp qc-note" data-i="${i}" placeholder="质检备注（可不填）" style="width:100%;height:30px"></td>
  </tr>`).join('');
  openModal(`
    <div class="modal-head"><h4><i class="fa-solid fa-magnifying-glass-chart"></i>质检 · ${esc(doc.no)}</h4><button class="modal-close" onclick="closeModal()">&times;</button></div>
    <div class="modal-body">
      <p class="muted" style="margin-bottom:10px">单据类型：${doc.type} · 仓库：${esc(doc.whName)} · 待检总量 ${fmt(doc.items.reduce((s, i) => s + i.qty, 0))}</p>
      <table class="tbl"><thead><tr><th>物料编码</th><th class="num">待检数量</th><th>质检备注</th></tr></thead>
        <tbody>${rowsHtml}</tbody></table>
      <p class="hint" style="margin-top:10px">质检通过：批次写入库存并自动入账；不通过：单据置为「已退货」，不写入库存。</p>
    </div>
    <div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">取消</button><button class="btn btn-danger" onclick="failQc('${id}')"><i class="fa-solid fa-xmark"></i> 不通过·退货</button><button class="btn btn-primary" onclick="passQc('${id}')"><i class="fa-solid fa-check"></i> 质检通过·入账</button></div>`, 'wide');
}
function passQc(id) {
  const sin = DB.get('sin');
  const idx = sin.findIndex(d => d.id === id);
  if (idx === -1) return;
  const doc = sin[idx];
  const batch = DB.get('batch');
  const whId = doc.whId;
  doc.items.forEach(it => {
    const exist = batch.find(b => b.matNo === it.matNo && b.batchNo === it.batchNo && b.whId === whId);
    if (exist) { exist.qty += it.qty; }
    else batch.push({ id: uid('BT'), matNo: it.matNo, matName: it.matName, spec: it.spec, unit: it.unit, batchNo: it.batchNo, qty: it.qty, whId, whName: doc.whName, loc: 'GL999999', trayNo: it.trayNo, inTime: it.inTime, inPerson: it.inPerson, expiryDate: it.expiryDate });
  });
  doc.status = '已入库';
  DB.set('batch', batch);
  DB.set('sin', sin);
  addLog('入库', doc.no, `质检通过 · ${doc.type} · ${doc.items.length} 行 · 入账 ${fmt(doc.items.reduce((s, i) => s + i.qty, 0))}`);
  closeModal(); renderStockIn(); toast(`入库单 ${doc.no} 质检通过，批次库存已入账`);
}
function failQc(id) {
  const sin = DB.get('sin');
  const idx = sin.findIndex(d => d.id === id);
  if (idx === -1) return;
  sin[idx].status = '已退货';
  DB.set('sin', sin);
  addLog('入库', sin[idx].no, `质检不通过 · ${sin[idx].type} · 整单退货`);
  closeModal(); renderStockIn(); toast(`入库单 ${sin[idx].no} 质检不通过，已置为退货`);
}

/* ================= 5.1 出库单 ================= */
function renderStockOut() {
  const no = $('#q-out-no').value.trim(), type = $('#q-out-type').value, matNo = $('#q-out-mat').value.trim(), date = $('#q-out-date').value;
  const rows = DB.get('sout').filter(d =>
    (!no || d.no.includes(no)) &&
    (!type || d.type === type) &&
    (!matNo || d.items.some(i => i.matNo.includes(matNo))) &&
    (!date || d.date === date));
  renderTbody('tb-stock-out', rows, [
    { key: 'no' },
    { render: r => badge(r.type, r.type === '生产发料' ? 'b-info' : 'b-ok') },
    { key: 'date' }, { key: 'whName' },
    { key: 'items', cls: 'num', render: r => r.items.length + ' 行' },
    { key: 'total', cls: 'num', render: r => fmt(r.items.reduce((s, i) => s + i.qty, 0)) },
    { render: r => badge(r.status, r.status === '待发货' ? 'b-warn' : 'b-info') }, { key: 'person' },
    { render: r => `<button class="btn-link" onclick="showDetail('sout','${r.id}')">详情</button>${r.status === '待发货' ? ` <button class="btn-link" onclick="shipOutbound('${r.id}')"><i class="fa-solid fa-paper-plane"></i> 发货</button>` : ''}` }
  ], '暂无出库单', 'stock-out');
  $('#cnt-stock-out').textContent = `共 ${rows.length} 条出库单`;
}
function resetStockOut() { ['#q-out-no', '#q-out-mat', '#q-out-date'].forEach(s => $(s).value = ''); $('#q-out-type').value = ''; renderStockOut(); }

/* 新增出库单：生产发料须选批次扣库存；销售出库可先建单（不考虑库存），发货时再选批次 */
function openStockOutModal() {
  const whList = DB.get('wh');
  openModal(`
    <div class="modal-head"><h4><i class="fa-solid fa-plus-circle"></i>新增出库单</h4><button class="modal-close" onclick="closeModal()">&times;</button></div>
    <div class="modal-body">
      <div class="form-grid">
        <div class="form-item"><label>出库单号</label><input class="inp" id="m-sout-no" placeholder="留空自动生成"></div>
        <div class="form-item"><label>单据类型<em>*</em></label><select class="sel" id="m-sout-type" onchange="refreshOutRows()"><option>生产发料</option><option>销售出库</option></select></div>
        <div class="form-item"><label>仓库<em>*</em></label><select class="sel" id="m-sout-wh">${whList.map(w => `<option value="${w.id}">${esc(w.name)}</option>`).join('')}</select></div>
        <div class="form-item"><label>出库日期</label><input class="inp" id="m-sout-date" type="date" value="${today()}"></div>
        <div class="form-item"><label>出库人</label><input class="inp" id="m-sout-person" value="admin" placeholder="经办人"></div>
      </div>
      <div style="margin-top:18px">
        <label style="font-size:12.5px;color:var(--text-2);display:block;margin-bottom:6px">出库明细</label>
        <div class="bom-editor">
          <div class="row" style="background:#f5f7fa;font-size:12px;color:var(--text-2)">
            <span>物料编码</span><span>批次号</span><span>可用量</span><span>出库数量</span><span>托盘号</span>
          </div>
          <div id="m-sout-rows"></div>
          <div class="add-row"><button class="btn-link" onclick="addOutRow()"><i class="fa-solid fa-plus"></i> 添加明细行</button></div>
        </div>
        <p class="hint" id="m-sout-hint" style="margin-top:8px">生产发料：出库数量不能超过该批次可用量，提交即扣减库存。</p>
      </div>
    </div>
    <div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveStockOut()">提交出库单</button></div>`, 'wide');
  addOutRow();
}
function refreshOutRows() {
  const type = $('#m-sout-type').value;
  $('#m-sout-hint').textContent = type === '销售出库'
    ? '销售出库：可先创建单据（暂不扣库存），单据保存后点「发货」选择批次库存及数量完成出库。'
    : '生产发料：出库数量不能超过该批次可用量，提交即扣减库存。';
  $$('#m-sout-rows .row').forEach(r => {
    const matNo = r.querySelector('.out-mat').value;
    fillOutBatch(r, matNo);   // 按当前类型刷新批次下拉（销售出库禁用）
  });
}
function addOutRow() {
  const dict = matDict();
  const row = document.createElement('div');
  row.className = 'row';
  row.style.gridTemplateColumns = '1.2fr 1fr .7fr .7fr .9fr 30px';
  row.innerHTML = `
    <select class="sel out-mat" style="width:100%;height:30px"><option value="">选择物料</option>${dict.map(m => `<option value="${m.no}">${esc(m.no)} ${esc(m.name)}</option>`).join('')}</select>
    <select class="sel out-batch" style="width:100%;height:30px" disabled><option value="">批次号</option></select>
    <input class="inp out-avail" readonly style="width:100%;height:30px" placeholder="可用量">
    <input class="inp" type="number" min="0" placeholder="出库数量" style="width:100%;height:30px">
    <input class="inp" placeholder="托盘号" style="width:100%;height:30px">
    <button class="del" onclick="this.parentElement.remove()"><i class="fa-solid fa-trash-can"></i></button>`;
  row.querySelector('.out-mat').addEventListener('change', e => fillOutBatch(row, e.target.value));
  row.querySelector('.out-batch').addEventListener('change', e => {
    row.querySelector('.out-avail').value = e.target.selectedOptions[0]?.dataset.qty || '';
  });
  $('#m-sout-rows').appendChild(row);
  refreshOutRows();
}
function fillOutBatch(row, matNo) {
  const whId = $('#m-sout-wh').value, type = $('#m-sout-type').value;
  const opts = DB.get('batch').filter(b => b.whId === whId && b.matNo === matNo);
  const bs = row.querySelector('.out-batch');
  if (type === '生产发料' && opts.length) {
    bs.disabled = false;
    bs.innerHTML = '<option value="">选择批次</option>' + opts.map(b => `<option value="${b.id}" data-qty="${b.qty}">${esc(b.batchNo)}（可用 ${fmt(b.qty)}）</option>`).join('');
  } else {
    bs.disabled = true;
    bs.innerHTML = '<option value="">—</option>';
  }
  row.querySelector('.out-avail').value = '';
}
function saveStockOut() {
  const whId = $('#m-sout-wh').value, type = $('#m-sout-type').value;
  const person = $('#m-sout-person').value.trim() || 'admin';
  const rows = $$('#m-sout-rows .row');
  const items = [], batch = DB.get('batch');
  /* 销售出库：建单不考虑库存，批次号留空待发货时再选 */
  for (const row of rows) {
    const matNo = row.querySelector('.out-mat').value;
    const qty = Number(row.children[3].value);
    if (!matNo || !qty || qty <= 0) continue;
    const m = matDict().find(d => d.no === matNo) || { name: matNo, spec: '—', unit: '—' };
    const batchId = type === '生产发料' ? row.querySelector('.out-batch').value : '';
    const b = batch.find(x => x.id === batchId);
    if (type === '生产发料') {
      if (!b) { toast('生产发料须选择批次库存', false); return; }
      if (qty > b.qty) { toast(`批次 ${b.batchNo} 可用量不足（${fmt(b.qty)}）`, false); return; }
      items.push({ matNo, matName: m.name, spec: m.spec, unit: m.unit, batchNo: b.batchNo, qty, trayNo: row.children[4].value.trim() || b.batchNo, outTime: nowTime(), outPerson: person });
    } else {
      items.push({ matNo, matName: m.name, spec: m.spec, unit: m.unit, batchNo: '', qty, trayNo: row.children[4].value.trim(), outTime: '', outPerson: person });
    }
  }
  if (!items.length) { toast('请至少填写一行完整明细（物料/数量）', false); return; }
  const wh = DB.get('wh').find(w => w.id === whId);
  const sout = DB.get('sout');
  const no = $('#m-sout-no').value.trim() || ('CK' + today().replaceAll('-', '') + '-' + String(sout.length + 1).padStart(2, '0'));
  const shipped = type === '生产发料';
  sout.push({ id: uid('SO'), no, type, whId, whName: wh.name, status: shipped ? '已出库' : '待发货', person, date: $('#m-sout-date').value || today(), items });
  DB.set('sout', sout);
  /* 生产发料立即扣减批次库存；销售出库待发货 */
  if (shipped) {
    items.forEach(it => {
      const b = batch.find(x => x.matNo === it.matNo && x.batchNo === it.batchNo && x.whId === whId);
      if (b) b.qty -= it.qty;
    });
    DB.set('batch', batch);
    addLog('出库', no, `${type} · ${items.length} 行 · 总量 ${fmt(items.reduce((s, i) => s + i.qty, 0))} · 经办人 ${person}`);
    closeModal(); renderStockOut(); toast('出库单提交成功，批次库存已扣减');
  } else {
    closeModal(); renderStockOut(); toast(`销售出库单 ${no} 已创建，请到列表点「发货」完成出库`);
  }
}

/* 发货：待发货单据选择批次库存及数量完成出库 */
function shipOutbound(id) {
  const doc = DB.get('sout').find(d => d.id === id);
  if (!doc) return;
  const rowsHtml = doc.items.map((it, i) => {
    const opts = DB.get('batch').filter(b => b.whId === doc.whId && b.matNo === it.matNo && b.qty > 0);
    return `<tr>
      <td>${esc(it.matNo)}<div class="muted" style="font-size:11px">${esc(it.matName)}</div></td>
      <td><select class="sel ship-batch" data-i="${i}" ${opts.length ? '' : 'disabled'}>
        <option value="">${opts.length ? '选择批次' : '无可用批次'}</option>
        ${opts.map(b => `<option value="${b.id}" data-qty="${b.qty}">${esc(b.batchNo)}（可用 ${fmt(b.qty)}）</option>`).join('')}</select></td>
      <td><input class="inp ship-qty" data-i="${i}" type="number" min="0" value="${it.qty}" style="width:100%;height:30px"></td>
    </tr>`;
  }).join('');
  openModal(`
    <div class="modal-head"><h4><i class="fa-solid fa-paper-plane"></i>发货 · ${esc(doc.no)}</h4><button class="modal-close" onclick="closeModal()">&times;</button></div>
    <div class="modal-body">
      <p class="muted" style="margin-bottom:10px">单据类型：${doc.type} · 仓库：${esc(doc.whName)} · 出库人：${esc(doc.person)}</p>
      <table class="tbl"><thead><tr><th>物料编码</th><th>批次号</th><th>出库数量</th></tr></thead>
        <tbody>${rowsHtml}</tbody></table>
      <p class="hint" style="margin-top:10px">出库数量不能大于该批次可用量；发货完成后单据状态变为「已出库」并扣减批次库存。</p>
    </div>
    <div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="confirmShip('${id}')">确认发货</button></div>`, 'wide');
}
function confirmShip(id) {
  const sout = DB.get('sout');
  const idx = sout.findIndex(d => d.id === id);
  if (idx === -1) return;
  const doc = sout[idx];
  const batch = DB.get('batch');
  const batchRows = $$('.ship-batch');
  const qtyInputs = $$('.ship-qty');
  if (!batchRows.length || batchRows.length !== doc.items.length) { toast('发货表单异常，请重新打开', false); return; }
  const items = [];
  for (let i = 0; i < batchRows.length; i++) {
    const row = batchRows[i];
    const qtyInput = qtyInputs[i];
    if (!qtyInput) { toast(`第 ${i + 1} 行数量输入框缺失`, false); return; }
    const qty = Number(qtyInput.value);
    const it = doc.items[i];
    const b = batch.find(x => x.id === row.value);
    if (!b || !qty || qty <= 0) { toast(`第 ${i + 1} 行请选择批次并填写有效数量`, false); return; }
    if (qty > b.qty) { toast(`批次 ${b.batchNo} 可用量不足（${fmt(b.qty)}）`, false); return; }
    items.push({ ...it, batchNo: b.batchNo, qty, outTime: nowTime() });
  }
  items.forEach(it => {
    const b = batch.find(x => x.matNo === it.matNo && x.batchNo === it.batchNo && x.whId === doc.whId);
    if (b) b.qty -= it.qty;
  });
  doc.items = items;
  doc.status = '已出库';
  DB.set('batch', batch);
  DB.set('sout', sout);
  addLog('出库', doc.no, `发货 · ${doc.type} · ${items.length} 行 · 总量 ${fmt(items.reduce((s, i) => s + i.qty, 0))} · 经办人 ${doc.person}`);
  closeModal(); renderStockOut(); toast(`出库单 ${doc.no} 发货完成，批次库存已扣减`);
}


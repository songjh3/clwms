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
    { key: 'date' }, { key: 'whName' },
    { key: 'items', cls: 'num', render: r => r.items.length + ' 行' },
    { key: 'total', cls: 'num', render: r => fmt(r.items.reduce((s, i) => s + i.qty, 0)) },
    { render: r => badge(r.status, 'b-ok') }, { key: 'person' },
    { render: r => `<button class="btn-link" onclick="showDetail('sin','${r.id}')">详情</button>` }
  ], '暂无入库单');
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
        <div class="form-item"><label>单据类型<em>*</em></label><select class="sel" id="m-sin-type"><option>采购入库</option><option>退料入库</option></select></div>
        <div class="form-item"><label>仓库<em>*</em></label><select class="sel" id="m-sin-wh">${whList.map(w => `<option value="${w.id}" data-name="${esc(w.name)}">${esc(w.name)}</option>`).join('')}</select></div>
        <div class="form-item"><label>入库日期</label><input class="inp" id="m-sin-date" type="date" value="${today()}"></div>
        <div class="form-item"><label>入库人</label><input class="inp" id="m-sin-person" value="admin" placeholder="经办人"></div>
      </div>
      <div style="margin-top:18px">
        <label style="font-size:12.5px;color:var(--text-2);display:block;margin-bottom:6px">入库明细</label>
        <div class="bom-editor">
          <div class="row" style="background:#f8fafc;font-size:12px;color:var(--text-2)">
            <span>物料编码</span><span class="col-name">物料名称</span><span>入库数量</span><span>托盘号（可不填，自动生成）</span>
          </div>
          <div id="m-sin-rows"></div>
          <div class="add-row"><button class="btn-link" onclick="addInRow()"><i class="fa-solid fa-plus"></i> 添加明细行</button></div>
        </div>
        <p class="hint" style="margin-top:8px">批次号自动生成（L+YYMMDD+4位流水号）；托盘号可不填，留空自动生成（P+YYMMDD+4位流水号）；提交后自动写入批次库存。</p>
      </div>
    </div>
    <div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveStockIn()">提交入库单</button></div>`, 'wide');
  addInRow();
}
function addInRow() {
  const dict = matDict();
  const row = document.createElement('div');
  row.className = 'row';
  row.style.gridTemplateColumns = '1.2fr .9fr .8fr .9fr 30px';
  row.innerHTML = `
    <select class="sel" style="width:100%;height:30px"><option value="">选择物料</option>${dict.map(m => `<option value="${m.no}">${esc(m.no)}</option>`).join('')}</select>
    <input class="inp" placeholder="名称" style="width:100%;height:30px">
    <input class="inp" type="number" min="1" placeholder="数量" style="width:100%;height:30px">
    <input class="inp" placeholder="托盘号（可不填）" style="width:100%;height:30px">
    <button class="del" onclick="this.parentElement.remove()"><i class="fa-solid fa-trash-can"></i></button>`;
  row.querySelector('select').addEventListener('change', e => {
    const m = dict.find(d => d.no === e.target.value);
    if (m) row.children[1].value = m.name;
  });
  $('#m-sin-rows').appendChild(row);
}
function saveStockIn() {
  const whId = $('#m-sin-wh').value, type = $('#m-sin-type').value;
  const person = $('#m-sin-person').value.trim() || 'admin';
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
    if (!matNo || !qty || qty <= 0) return;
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
    items.push({ matNo, matName: row.children[1].value || m.name, spec: m.spec, unit: m.unit, batchNo, qty, trayNo: tray, inTime: nowTime(), inPerson: person });
  });
  if (!items.length) { toast('请至少填写一行完整明细（物料/数量）', false); return; }
  const wh = DB.get('wh').find(w => w.id === whId);
  const sin = DB.get('sin');
  const no = $('#m-sin-no').value.trim() || ('RK' + d + '-' + String(sin.length + 1).padStart(2, '0'));
  sin.push({ id: uid('SI'), no, type, whId, whName: wh.name, status: '已入库', person, date: $('#m-sin-date').value || today(), items });
  DB.set('sin', sin);
  /* 联动写入批次库存 */
  const batch = DB.get('batch');
  items.forEach(it => {
    const exist = batch.find(b => b.matNo === it.matNo && b.batchNo === it.batchNo && b.whId === whId);
    if (exist) { exist.qty += it.qty; }
    else batch.push({ id: uid('BT'), matNo: it.matNo, matName: it.matName, spec: it.spec, unit: it.unit, batchNo: it.batchNo, qty: it.qty, whId, whName: wh.name, loc: 'GL999999', trayNo: it.trayNo, inTime: it.inTime });
  });
  DB.set('batch', batch);
  closeModal(); renderStockIn(); toast('入库单提交成功，批次库存已更新');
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
    { render: r => badge(r.status, 'b-info') }, { key: 'person' },
    { render: r => `<button class="btn-link" onclick="showDetail('sout','${r.id}')">详情</button>` }
  ], '暂无出库单');
  $('#cnt-stock-out').textContent = `共 ${rows.length} 条出库单`;
}
function resetStockOut() { ['#q-out-no', '#q-out-mat', '#q-out-date'].forEach(s => $(s).value = ''); $('#q-out-type').value = ''; renderStockOut(); }

/* 新增出库单：从批次库存选批次，数量≤可用量 */
function openStockOutModal() {
  const whList = DB.get('wh');
  openModal(`
    <div class="modal-head"><h4><i class="fa-solid fa-plus-circle"></i>新增出库单</h4><button class="modal-close" onclick="closeModal()">&times;</button></div>
    <div class="modal-body">
      <div class="form-grid">
        <div class="form-item"><label>出库单号</label><input class="inp" id="m-sout-no" placeholder="留空自动生成"></div>
        <div class="form-item"><label>单据类型<em>*</em></label><select class="sel" id="m-sout-type"><option>生产发料</option><option>销售出库</option></select></div>
        <div class="form-item"><label>仓库<em>*</em></label><select class="sel" id="m-sout-wh" onchange="loadOutBatches()">${whList.map(w => `<option value="${w.id}">${esc(w.name)}</option>`).join('')}</select></div>
        <div class="form-item"><label>出库日期</label><input class="inp" id="m-sout-date" type="date" value="${today()}"></div>
        <div class="form-item"><label>出库人</label><input class="inp" id="m-sout-person" placeholder="经办人"></div>
      </div>
      <div style="margin-top:18px">
        <label style="font-size:12.5px;color:var(--text-2);display:block;margin-bottom:6px">出库明细（从批次库存选择）</label>
        <div class="bom-editor">
          <div class="row" style="background:#f8fafc;font-size:12px;color:var(--text-2)">
            <span>物料编码</span><span class="col-name">批次号</span><span>可用量</span><span>出库数量</span><span>托盘号</span>
          </div>
          <div id="m-sout-rows"></div>
          <div class="add-row"><button class="btn-link" onclick="addOutRow()"><i class="fa-solid fa-plus"></i> 添加明细行</button></div>
        </div>
        <p class="hint" style="margin-top:8px">出库数量不能超过该批次可用量；提交后自动扣减批次库存。</p>
      </div>
    </div>
    <div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveStockOut()">提交出库单</button></div>`, 'wide');
  addOutRow();
}
function addOutRow() {
  const row = document.createElement('div');
  row.className = 'row';
  row.style.gridTemplateColumns = '1fr 1fr .7fr .7fr .9fr 30px';
  row.innerHTML = `
    <select class="sel out-mat" style="width:100%;height:30px"><option value="">选择物料</option></select>
    <select class="sel out-batch" style="width:100%;height:30px" disabled><option value="">先选物料</option></select>
    <input class="inp out-avail" readonly style="width:100%;height:30px" placeholder="可用量">
    <input class="inp" type="number" min="1" placeholder="出库数量" style="width:100%;height:30px">
    <input class="inp" placeholder="托盘号" style="width:100%;height:30px">
    <button class="del" onclick="this.parentElement.remove()"><i class="fa-solid fa-trash-can"></i></button>`;
  row.querySelector('.out-mat').addEventListener('change', e => {
    const whId = $('#m-sout-wh').value;
    const matNo = e.target.value;
    const opts = DB.get('batch').filter(b => b.whId === whId && b.matNo === matNo);
    const bs = row.querySelector('.out-batch');
    bs.disabled = !opts.length;
    bs.innerHTML = opts.length ? opts.map(b => `<option value="${b.id}" data-qty="${b.qty}">${esc(b.batchNo)}（可用 ${fmt(b.qty)}）</option>`).join('') : '<option value="">无批次</option>';
    row.querySelector('.out-avail').value = '';
  });
  row.querySelector('.out-batch').addEventListener('change', e => {
    row.querySelector('.out-avail').value = e.target.selectedOptions[0]?.dataset.qty || '';
  });
  $('#m-sout-rows').appendChild(row);
  loadOutBatches();
}
function loadOutBatches() {
  $$('#m-sout-rows .out-mat').forEach(sel => {
    const whId = $('#m-sout-wh').value;
    const matNo = sel.value;
    sel.innerHTML = '<option value="">选择物料</option>' + DB.get('batch').filter(b => b.whId === whId && b.matNo === matNo).map(b => `<option value="${b.matNo}">${esc(b.matNo)} ${esc(b.matName)}</option>`).join('');
    if (matNo) {
      const opts = DB.get('batch').filter(b => b.whId === whId && b.matNo === matNo);
      const bs = sel.parentElement.querySelector('.out-batch');
      bs.disabled = !opts.length;
      bs.innerHTML = opts.length ? opts.map(b => `<option value="${b.id}" data-qty="${b.qty}">${esc(b.batchNo)}（可用 ${fmt(b.qty)}）</option>`).join('') : '<option value="">无批次</option>';
      bs.value = '';
      sel.parentElement.querySelector('.out-avail').value = '';
    }
  });
}
function saveStockOut() {
  const whId = $('#m-sout-wh').value, person = $('#m-sout-person').value.trim() || '—', type = $('#m-sout-type').value;
  const rows = $$('#m-sout-rows .row');
  const items = [], batch = DB.get('batch');
  for (const row of rows) {
    const batchId = row.querySelector('.out-batch').value;
    const qty = Number(row.children[3].value);
    const trayNo = row.children[4].value.trim();
    const b = batch.find(x => x.id === batchId);
    if (!b || !qty || !trayNo) continue;
    if (qty > b.qty) { toast(`批次 ${b.batchNo} 可用量不足（${fmt(b.qty)}）`, false); return; }
    items.push({ matNo: b.matNo, matName: b.matName, spec: b.spec, unit: b.unit, batchNo: b.batchNo, qty, trayNo, outTime: nowTime(), outPerson: person });
  }
  if (!items.length) { toast('请至少填写一行完整明细（物料批次/数量/托盘号）', false); return; }
  const wh = DB.get('wh').find(w => w.id === whId);
  const sout = DB.get('sout');
  const no = $('#m-sout-no').value.trim() || ('CK' + today().replaceAll('-', '') + '-' + String(sout.length + 1).padStart(2, '0'));
  sout.push({ id: uid('SO'), no, type, whId, whName: wh.name, status: '已出库', person, date: $('#m-sout-date').value || today(), items });
  DB.set('sout', sout);
  items.forEach(it => {
    const b = batch.find(x => x.matNo === it.matNo && x.batchNo === it.batchNo && x.whId === whId);
    if (b) b.qty -= it.qty;
  });
  DB.set('batch', batch);
  closeModal(); renderStockOut(); toast('出库单提交成功，批次库存已扣减');
}


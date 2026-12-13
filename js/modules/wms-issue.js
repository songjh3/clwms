/**
 * 材料仓 · 发料管理：发料明细 / 工单退料（自动生成退料入库单）
 */
/* ================= 2.1 发料明细 ================= */
function renderIssueDetail() {
  const mono = $('#q-is-mono').value.trim(), matNo = $('#q-is-mat').value.trim(), date = $('#q-is-date').value;
  const rows = DB.get('issue').filter(i =>
    (!mono || i.woNo.includes(mono)) && (!matNo || i.matNo.includes(matNo)) && (!date || i.date === date));
  renderTbody('tb-issue-detail', rows, [
    { key: 'no' },
    { render: r => `<b>${esc(r.woNo)}</b>` },
    { render: r => `<span class="muted">${esc(r.woNo)}</span>` },
    { key: 'matNo' }, { key: 'matName' },
    { key: 'qty', cls: 'num', render: r => fmt(r.qty) },
    { key: 'outNo', render: r => esc(r.outNo || '—') },
    { key: 'loc', render: r => esc(r.loc) },
    { key: 'date' }, { key: 'person' }
  ], '暂无发料记录', 'issue-detail');
  safeCnt('cnt-issue-detail', `共 ${rows.length} 条记录`);
}
function resetIssueDetail() { ['#q-is-mono', '#q-is-mat', '#q-is-date'].forEach(s => $(s).value = ''); renderIssueDetail(); }

/* 新增发料：选工单→选料号→选库存批次；可发数量=计划-已发；库位自动带出；发料人=当前操作人 */
function openIssueModal() {
  const woList = DB.get('wo');
  if (!woList.length) { toast('请先新增工单', false); return; }
  openModal(`
    <div class="modal-head"><h4><i class="fa-solid fa-plus-circle"></i>新增发料</h4><button class="modal-close" onclick="closeModal()">&times;</button></div>
    <div class="modal-body">
      <div class="form-grid">
        <div class="form-item full"><label>工单号<em>*</em></label><select class="sel" id="m-is-wo" onchange="loadIssueMaterials()">${woList.map(w => `<option value="${w.id}">${esc(w.no)} · ${esc(w.prod)}</option>`).join('')}</select></div>
        <div class="form-item full"><label>料号<em>*</em>（该工单 BOM 物料）</label><select class="sel" id="m-is-mat" onchange="loadIssueStock()"></select></div>
        <div class="form-item"><label>可发数量</label><input class="inp" id="m-is-avail" readonly placeholder="自动计算" style="font-weight:600;color:var(--primary)"></div>
        <div class="form-item"><label>本次发料数量<em>*</em></label><input class="inp" id="m-is-qty" type="number" min="1" placeholder="本次发料数量"></div>
        <div class="form-item full"><label>库存批次<em>*</em>（从库存表选择）</label><select class="sel" id="m-is-stock" onchange="syncStockInfo()"></select></div>
        <div class="form-item"><label>发料库位</label><input class="inp" id="m-is-loc" readonly placeholder="从库存带出"></div>
        <div class="form-item"><label>发料日期</label><input class="inp" id="m-is-date" type="date" value="${today()}"></div>
      </div>
      <p class="hint" style="margin-top:12px">校验：本次发料数量不能超过「可发数量」；发料库位由所选库存批次自动带出；发料人默认为当前操作人（仓库管理员）；提交后自动创建出库单（生产发料）并扣减批次库存。</p>
    </div>
    <div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveIssue()">提交发料</button></div>`);
  loadIssueMaterials();
}
function loadIssueMaterials() {
  const woId = $('#m-is-wo').value;
  const issue = DB.get('issue');
  $('#m-is-mat').innerHTML = DB.get('bom').filter(b => b.woId === woId).map(b => {
    const issued = issue.filter(i => i.woId === woId && i.matNo === b.matNo).reduce((s, i) => s + i.qty, 0);
    return `<option value="${b.matNo}" data-plan="${b.qty}" data-issued="${issued}">${esc(b.matNo)} ${esc(b.matName)}（可发 ${fmt(b.qty - issued)}）</option>`;
  }).join('') || '<option value="">该工单暂无 BOM</option>';
  loadIssueStock();
}
function loadIssueStock() {
  const matNo = $('#m-is-mat').value;
  const stock = DB.get('batch').filter(b => b.matNo === matNo);
  $('#m-is-stock').innerHTML = stock.length ? stock.map(b => `<option value="${b.id}" data-loc="${esc(b.loc)}">${esc(b.batchNo)}（库存 ${fmt(b.qty)}）</option>`).join('') : '<option value="">该物料暂无库存批次</option>';
  /* 切换物料时先清空旧库位，再按默认选中的首个批次自动带出 */
  const locEl = $('#m-is-loc');
  if (locEl) locEl.value = '';
  syncIssueAvail();
  syncStockInfo();
}
function syncIssueAvail() {
  const opt = $('#m-is-mat').selectedOptions[0];
  if (!opt || !opt.value) return;
  const plan = Number(opt.dataset.plan), issued = Number(opt.dataset.issued);
  $('#m-is-avail').value = plan - issued;
}
function syncStockInfo() {
  const opt = $('#m-is-stock').selectedOptions[0];
  if (opt && opt.value) $('#m-is-loc').value = opt.dataset.loc || '—';
}
function saveIssue() {
  const woId = $('#m-is-wo').value, matNo = $('#m-is-mat').value, stockId = $('#m-is-stock').value;
  const qty = Number($('#m-is-qty').value);
  if (!matNo) { toast('请选择料号', false); return; }
  if (!stockId) { toast('请从库存表选择库存批次', false); return; }
  if (!qty || qty <= 0) { toast('请填写有效的发料数量', false); return; }
  const matOpt = $('#m-is-mat').selectedOptions[0];
  const avail = Number(matOpt.dataset.plan) - Number(matOpt.dataset.issued);
  if (qty > avail) { toast(`发料数量不能超过可发数量（${fmt(avail)}）`, false); return; }
  const stockOpt = $('#m-is-stock').selectedOptions[0];
  const stock = DB.get('batch').find(b => b.id === stockId);
  const wo = DB.get('wo').find(w => w.id === woId);
  const md = matDict().find(d => d.no === matNo);
  const date = $('#m-is-date').value || today();
  /* 自动创建出库单（生产发料）：单号 CK+日期+序号，回填到发料记录 */
  const sout = DB.get('sout');
  const outNo = 'CK' + date.replaceAll('-', '') + '-' + String(sout.filter(s => s.type === '生产发料').length + 1).padStart(2, '0');
  const wh = DB.get('wh')[0];
  sout.push({ id: uid('SO'), no: outNo, type: '生产发料', woNo: wo.no, whId: wh.id, whName: wh.name, status: '已出库', person: '仓库管理员', date, items: [{
    matNo, matName: md?.name || matNo, spec: md?.spec || '—', unit: md?.unit || '—', batchNo: stock.batchNo, qty, trayNo: stock.batchNo, outTime: nowTime(), outPerson: '仓库管理员'
  }] });
  DB.set('sout', sout);
  /* 发料出库：扣减所选批次库存 */
  const batch = DB.get('batch');
  const bt = batch.find(b => b.id === stockId);
  if (bt) { bt.qty = Math.max(0, Number(bt.qty) - qty); DB.set('batch', batch); }
  const issue = DB.get('issue');
  issue.push({ id: uid('IS'), no: 'FL' + date.replaceAll('-', '') + '-' + String(issue.length + 1).padStart(2, '0'), woId, woNo: wo.no, matNo, matName: md?.name || matNo, qty, loc: stockOpt.dataset.loc || stock.loc || '—', date, person: '仓库管理员', outNo });
  DB.set('issue', issue);
  /* 联动：发料清单已发数量+本次、实际待发-本次 */
  const pick = DB.get('pick');
  const p = pick.find(x => x.woId === woId && x.matNo === matNo);
  if (p) { p.shipped += qty; p.openQty = Math.max(0, p.planQty - p.shipped - p.returned); DB.set('pick', pick); }
  closeModal(); renderIssueDetail(); toast(`发料提交成功，已自动创建出库单 ${outNo}，库存已扣减`);
}

/* ================= 2.2 工单退料（核心流程） ================= */
function renderWoReturn() {
  const woNo = $('#q-ret-no').value.trim(), matNo = $('#q-ret-mat').value.trim();
  const rows = DB.get('ret').filter(r =>
    (!woNo || r.woNo.includes(woNo)) && (!matNo || r.matNo.includes(matNo)));
  renderTbody('tb-wo-return', rows, [
    { key: 'no' },
    { key: 'inNo', render: r => esc(r.inNo || '—') },
    { key: 'woNo' }, { key: 'matNo' }, { key: 'matName' },
    { key: 'issued', cls: 'num', render: r => fmt(r.issued) },
    { key: 'qty', cls: 'num', render: r => `<b style="color:var(--warn)">${fmt(r.qty)}</b>` },
    { key: 'left', cls: 'num', render: r => fmt(r.left) },
    { key: 'date' }, { key: 'person' }, { key: 'remark', render: r => esc(r.remark) || '<span class="muted">—</span>' }
  ], '暂无退料记录', 'wo-return');
  safeCnt('cnt-wo-return', `共 ${rows.length} 条记录`);
}
function resetWoReturn() { ['#q-ret-no', '#q-ret-mat'].forEach(s => $(s).value = ''); renderWoReturn(); }

/* 新增退料：选工单→选该工单下有发料数据的物料→填写退料数（≤ 已发−已退）→提交写列表 */
function openReturnModal() {
  const woList = DB.get('wo');
  if (!woList.length) { toast('请先新增工单并完成发料', false); return; }
  openModal(`
    <div class="modal-head"><h4><i class="fa-solid fa-plus-circle"></i>新增退料</h4><button class="modal-close" onclick="closeModal()">&times;</button></div>
    <div class="modal-body">
      <div class="form-grid">
        <div class="form-item full"><label>工单号<em>*</em></label><select class="sel" id="m-ret-wo" onchange="loadReturnMaterials()">${woList.map(w => `<option value="${w.id}">${esc(w.no)} · ${esc(w.prod)}</option>`).join('')}</select></div>
        <div class="form-item full"><label>发料物料<em>*</em>（仅显示该工单已发料的物料）</label><select class="sel" id="m-ret-mat" onchange="syncReturnInfo()"></select></div>
        <div class="form-item"><label>该物料已发数量</label><input class="inp" id="m-ret-issued" readonly placeholder="自动带出"></div>
        <div class="form-item"><label>已退数量</label><input class="inp" id="m-ret-returned" readonly placeholder="自动带出"></div>
        <div class="form-item"><label>剩余可退</label><input class="inp" id="m-ret-left" readonly placeholder="自动带出"></div>
        <div class="form-item full"><label>本次退料数量<em>*</em></label><input class="inp" id="m-ret-qty" type="number" min="0" placeholder="退料数量（不能大于剩余可退）"></div>
        <div class="form-item"><label>退料日期</label><input class="inp" id="m-ret-date" type="date" value="${today()}"></div>
        <div class="form-item full"><label>备注</label><input class="inp" id="m-ret-remark" placeholder="退料原因 / 备注"></div>
      </div>
      <p class="hint" style="margin-top:12px">校验：本次退料数量不能大于「已发数量 − 已退数量」；退料人默认为当前操作人（仓库管理员），无需填写；提交后自动生成退料入库单号并写入入库单，批次库存相应增加。</p>
    </div>
    <div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveReturn()">提交退料</button></div>`);
  loadReturnMaterials();
}
/* 该工单下"存在发料数据"的物料（按料号聚合已发/已退/可退） */
function loadReturnMaterials() {
  const woId = $('#m-ret-wo').value;
  const issues = DB.get('issue').filter(i => i.woId === woId);
  const agg = {};
  issues.forEach(i => {
    if (!agg[i.matNo]) agg[i.matNo] = { matNo: i.matNo, matName: i.matName, issued: 0 };
    agg[i.matNo].issued += Number(i.qty) || 0;
  });
  DB.get('ret').filter(r => r.woId === woId).forEach(r => {
    if (agg[r.matNo]) agg[r.matNo].returned = (agg[r.matNo].returned || 0) + Number(r.qty) || 0;
  });
  const mats = Object.values(agg).map(m => ({
    ...m,
    left: Math.max(0, m.issued - (m.returned || 0)),
    returned: m.returned || 0,
  })).filter(m => m.left > 0);   // 只显示还能退的物料
  $('#m-ret-mat').innerHTML = mats.length ? mats.map((m, i) =>
    `<option value="${m.matNo}" data-issued="${m.issued}" data-returned="${m.returned}" data-left="${m.left}">${esc(m.matNo)} ${esc(m.matName)}（已发 ${fmt(m.issued)} · 已退 ${fmt(m.returned)} · 可退 ${fmt(m.left)}）</option>`).join('')
    : '<option value="">该工单暂无已发料（可退）的物料</option>';
  syncReturnInfo();
}
function syncReturnInfo() {
  const opt = $('#m-ret-mat').selectedOptions[0];
  if (!opt || !opt.value) { $('#m-ret-issued').value = $('#m-ret-returned').value = $('#m-ret-left').value = ''; return; }
  $('#m-ret-issued').value = opt.dataset.issued;
  $('#m-ret-returned').value = opt.dataset.returned;
  $('#m-ret-left').value = opt.dataset.left;
}
function saveReturn() {
  const woId = $('#m-ret-wo').value, matNo = $('#m-ret-mat').value;
  const qty = Number($('#m-ret-qty').value);
  if (!matNo) { toast('请选择发料物料', false); return; }
  if (!qty || qty <= 0) { toast('请填写有效的退料数量', false); return; }
  const opt = $('#m-ret-mat').selectedOptions[0];
  const issued = Number(opt.dataset.issued), returned = Number(opt.dataset.returned), left = Number(opt.dataset.left);
  if (qty > left) { toast(`退料数量不能大于剩余可退（${issued} − ${returned} = ${left}）`, false); return; }
  const issues = DB.get('issue').filter(i => i.woId === woId && i.matNo === matNo);
  const issue = issues[0] || { woNo: DB.get('wo').find(w => w.id === woId)?.no, matName: opt.textContent.split('（')[0] };
  const date = $('#m-ret-date').value || today();
  const person = '仓库管理员';   // 退料人默认当前操作人，表单无需填写
  /* 自动生成退料入库单号并写入入库单（退料入库） */
  const sin = DB.get('sin');
  const inNo = 'RL' + date.replaceAll('-', '') + '-' + String(sin.filter(s => s.type === '退料入库').length + 1).padStart(2, '0');
  const wh = DB.get('wh')[0];
  sin.push({ id: uid('SI'), no: inNo, type: '退料入库', woNo: issue.woNo, whId: wh.id, whName: wh.name, status: '已入库', person, date, items: [{
    matNo, matName: issue.matName, spec: '—', unit: '—', batchNo: '—', qty, trayNo: '—', inTime: nowTime(), inPerson: person
  }] });
  DB.set('sin', sin);
  /* 退料入库：批次库存相应增加 */
  const batch = DB.get('batch');
  let bt = batch.find(b => b.matNo === matNo && b.whId === wh.id);
  if (!bt) bt = { id: uid('BT'), matNo, matName: issue.matName, spec: '—', unit: '—', batchNo: 'PC' + today().replaceAll('-', ''), qty: 0, whId: wh.id, whName: wh.name, loc: '—', inTime: nowTime() };
  bt.qty += qty;
  if (!batch.includes(bt)) batch.push(bt);
  DB.set('batch', batch);
  /* 写退料记录（入库单号回填自动生成的单号） */
  const ret = DB.get('ret');
  ret.push({ id: uid('RT'), no: 'TL' + date.replaceAll('-', '') + '-' + String(ret.length + 1).padStart(2, '0'), woId, woNo: issue.woNo, issueId: issue.id || null, matNo, matName: issue.matName, issued, qty, left: Math.max(0, issued - returned - qty), inNo, date, person, remark: $('#m-ret-remark').value.trim() });
  /* 联动：发料清单 returned+本次 */
  const pick = DB.get('pick');
  const p = pick.find(x => x.woId === woId && x.matNo === matNo);
  if (p) { p.returned = (p.returned || 0) + qty; p.openQty = Math.max(0, p.planQty - p.shipped - p.returned); DB.set('pick', pick); }
  DB.set('ret', ret);
  closeModal(); renderWoReturn(); toast(`退料提交成功，已自动生成退料入库单 ${inNo}，库存已增加`);
}


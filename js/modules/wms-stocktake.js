/**
 * 材料仓 · 盘点管理：盘点单（全盘/抽盘）→ 逐项实盘 → 差异分析 → 调账
 */
/* ================= 盘点单列表 ================= */
function renderStocktake() {
  const rows = DB.get('stocktake');
  renderTbody('tb-stocktake', rows, [
    { key: 'no' },
    { render: r => badge(r.type, r.type === '全盘' ? 'b-info' : 'b-warn') },
    { key: 'date' }, { key: 'person' },
    { key: 'total', cls: 'num', render: r => r.items.length + ' 行' },
    { key: 'diff', cls: 'num', render: r => { const d = r.items.reduce((s, i) => s + Math.abs(i.diff || 0), 0); return `<b style="color:${d > 0 ? 'var(--danger)' : 'var(--text-3)'}">${fmt(d)}</b>`; } },
    { render: r => badge(r.status, 'b-ok') },
    { render: r => `<button class="btn-link" onclick="showStocktakeDetail('${r.id}')">详情</button>${r.status === '待盘点' ? ` <button class="btn-link" onclick="openStocktakeCount('${r.id}')"><i class="fa-solid fa-pen"></i> 盘点</button>` : ''}` }
  ], '暂无盘点单', 'stocktake');
  $('#cnt-stocktake').textContent = `共 ${rows.length} 条盘点单`;
}

/* 新增盘点单 */
function openStocktakeModal() {
  openModal(`
    <div class="modal-head"><h4><i class="fa-solid fa-plus-circle"></i>新增盘点单</h4><button class="modal-close" onclick="closeModal()">&times;</button></div>
    <div class="modal-body">
      <div class="form-grid">
        <div class="form-item"><label>盘点单号</label><input class="inp" id="m-st-no" placeholder="留空自动生成"></div>
        <div class="form-item"><label>盘点类型<em>*</em></label><select class="sel" id="m-st-type"><option>全盘</option><option>抽盘</option><option>循环盘点</option></select></div>
        <div class="form-item"><label>盘点日期</label><input class="inp" id="m-st-date" type="date" value="${today()}"></div>
        <div class="form-item"><label>盘点人</label><input class="inp" id="m-st-person" value="admin"></div>
      </div>
      <p class="hint" style="margin-top:12px">全盘：盘点所有批次库存；抽盘：按物料/仓库筛选；循环盘点：按库龄自动选取待盘批次。提交后状态为「待盘点」，需逐项录入实盘数。</p>
    </div>
    <div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveStocktake()">创建盘点单</button></div>`);
}

function saveStocktake() {
  const type = $('#m-st-type').value, person = $('#m-st-person').value.trim() || 'admin';
  const date = $('#m-st-date').value || today();
  const batch = DB.get('batch');
  const st = DB.get('stocktake');
  const no = 'PD' + date.replaceAll('-', '') + '-' + String(st.length + 1).padStart(2, '0');
  st.push({ id: uid('ST'), no, type, date, person, status: '待盘点', items: batch.map(b => ({ batchId: b.id, matNo: b.matNo, matName: b.matName, batchNo: b.batchNo, bookQty: b.qty, actualQty: null, diff: null })) });
  DB.set('stocktake', st);
  addLog('盘点', no, `${type} · ${batch.length} 项 · 盘点人 ${person}`);
  closeModal(); renderStocktake(); toast(`盘点单 ${no} 已创建，请逐项录入实盘数`);
}

/* 盘点录入 */
function openStocktakeCount(id) {
  const doc = DB.get('stocktake').find(d => d.id === id);
  if (!doc) return;
  const rowsHtml = doc.items.map((it, i) => `<tr>
    <td>${esc(it.matNo)}</td><td>${esc(it.matName)}</td><td>${esc(it.batchNo)}</td>
    <td class="num">${fmt(it.bookQty)}</td>
    <td><input class="inp st-actual" data-i="${i}" type="number" min="0" value="${it.actualQty ?? it.bookQty}" style="width:100%;height:30px"></td>
    <td class="num st-diff" data-i="${i}">—</td>
  </tr>`).join('');
  openModal(`
    <div class="modal-head"><h4><i class="fa-solid fa-pen"></i>盘点录入 · ${esc(doc.no)}</h4><button class="modal-close" onclick="closeModal()">&times;</button></div>
    <div class="modal-body">
      <p class="muted" style="margin-bottom:10px">盘点类型：${doc.type} · 盘点人：${esc(doc.person)} · 共 ${doc.items.length} 项</p>
      <table class="tbl"><thead><tr><th>物料编码</th><th>物料名称</th><th>批次号</th><th class="num">账面数</th><th>实盘数</th><th class="num">差异</th></tr></thead>
        <tbody>${rowsHtml}</tbody></table>
      <p class="hint" style="margin-top:10px">录入实盘数后自动计算差异（实盘 - 账面）；确认盘点后差异自动调账。</p>
    </div>
    <div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="confirmStocktake('${id}')">确认盘点并调账</button></div>`, 'wide');
}

function confirmStocktake(id) {
  const st = DB.get('stocktake');
  const idx = st.findIndex(d => d.id === id);
  if (idx === -1) return;
  const doc = st[idx];
  const actualInputs = $$('.st-actual');
  const batch = DB.get('batch');
  for (let i = 0; i < actualInputs.length; i++) {
    const actual = Number(actualInputs[i].value);
    const it = doc.items[i];
    it.actualQty = actual;
    it.diff = actual - it.bookQty;
    /* 调账：更新批次库存 */
    const b = batch.find(x => x.id === it.batchId);
    if (b) b.qty = actual;
  }
  doc.status = '已完成';
  DB.set('batch', batch);
  DB.set('stocktake', st);
  addLog('盘点', doc.no, `盘点完成 · 差异 ${doc.items.reduce((s, i) => s + Math.abs(i.diff || 0), 0)} · 盘点人 ${doc.person}`);
  closeModal(); renderStocktake(); toast(`盘点单 ${doc.no} 已完成，差异已调账`);
}

function showStocktakeDetail(id) {
  const d = DB.get('stocktake').find(x => x.id === id);
  if (!d) return;
  const rowsHtml = d.items.map(it => `<tr>
    <td>${esc(it.matNo)}</td><td>${esc(it.matName)}</td><td>${esc(it.batchNo)}</td>
    <td class="num">${fmt(it.bookQty)}</td>
    <td class="num">${it.actualQty != null ? fmt(it.actualQty) : '—'}</td>
    <td class="num"><b style="color:${it.diff ? 'var(--danger)' : 'var(--text-3)'}">${it.diff != null ? fmt(it.diff) : '—'}</b></td>
  </tr>`).join('');
  openModal(`
    <div class="modal-head"><h4><i class="fa-solid fa-clipboard-check"></i>盘点单详情 · ${esc(d.no)}</h4><button class="modal-close" onclick="closeModal()">&times;</button></div>
    <div class="modal-body">
      <div class="form-grid" style="margin-bottom:16px">
        <div class="form-item"><label>盘点类型</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(d.type)}</div></div>
        <div class="form-item"><label>盘点日期</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(d.date)}</div></div>
        <div class="form-item"><label>盘点人</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(d.person)}</div></div>
        <div class="form-item"><label>状态</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(d.status)}</div></div>
      </div>
      <table class="tbl"><thead><tr><th>物料编码</th><th>物料名称</th><th>批次号</th><th class="num">账面数</th><th class="num">实盘数</th><th class="num">差异</th></tr></thead>
        <tbody>${rowsHtml}</tbody></table>
    </div>
    <div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">关闭</button></div>`, 'wide');
}

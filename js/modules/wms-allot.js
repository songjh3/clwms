/**
 * 材料仓 · 调拨管理：调拨单（复刻 ERP AllotLjcList 接口表单页面）
 * 数据：allot（按 AllotLjcList 接口字段结构 seed 30 天示例数据）
 * 复刻点：
 *  - 表单：调拨单号/外部单号/外部行号/料号/读取状态/品号/型号/单位/数量/
 *            调出仓库+调出仓说明/调入仓库+调入仓说明/失败原因/调拨日期/
 *            创建时间/创建人/修改时间/修改人
 *  - 30 天调拨单列表：同接口字段列 + 筛选（日期区间/调出仓库/调入仓库/读取状态/料号）
 *  - 新增 / 编辑 / 删除 / 查看明细
 * 依赖：js/wms-data.js、js/wms-app.js（renderTbody/badge/openModal/toast/addLog/renderPagination/safeCnt/whLabel 等工具）
 */

/* 接口读取状态：0 未推送 / 1 成功 / 2 失败 */
const ALLOT_STATUS = { 0: '未推送', 1: '成功', 2: '失败' };
function allotStatusBadge(s) {
  const t = ALLOT_STATUS[Number(s)] || String(s);
  const cls = Number(s) === 0 ? 'b-warn' : Number(s) === 1 ? 'b-ok' : 'b-danger';
  return badge(t, cls);
}
/* 存储地点展示：优先中文名，回退 whLabel 编码 */
function allotLocLabel(name, code) { return name ? esc(name) : (code ? whLabel(code) : '—'); }
/* 批次存储地点选项（X 开头，按编码去重）——调出/调入仓库下拉数据源 */
function allotStorageOptions() {
  const seen = {}, arr = [];
  DB.get('batch').forEach(b => {
    const s = b.storage;
    if (!s || !String(s).startsWith('X') || seen[s]) return;
    seen[s] = 1; arr.push(s);
  });
  return arr;
}
/* 填充调出/调入仓库下拉（编码 + 中文名），供列表与表单共用 */
function allotFillFilterSelects() {
  const opts = allotStorageOptions();
  const fill = (sel) => {
    const el = $(sel);
    if (el.options.length > 1) return;
    el.innerHTML = '<option value="">全部</option>' + opts.map(s => `<option value="${esc(s)}">${esc(whLabel(s)) || s}</option>`).join('');
  };
  fill('#q-af-from'); fill('#q-af-to');
}

/* ================= 调拨单列表 ================= */
function allotFilter() {
  const no = $('#q-af-no').value.trim(), mat = $('#q-af-mat').value;
  const dStart = $('#q-af-date-s').value, dEnd = $('#q-af-date-e').value;
  const fromLoc = $('#q-af-from').value, toLoc = $('#q-af-to').value;
  const status = $('#q-af-status').value;
  let rows = DB.get('allot');
  if (no) rows = rows.filter(r => [r.allotKey, r.externReceiptKey, r.externLineNo, r.fromSku].some(v => String(v ?? '').toLowerCase().includes(no.toLowerCase())));
  if (mat) rows = rows.filter(r => String(r.fromSku ?? '').toLowerCase().includes(mat.toLowerCase()));
  if (status) rows = rows.filter(r => String(r.status) === status);
  if (fromLoc) rows = rows.filter(r => String(r.fromLoc) === fromLoc);
  if (toLoc) rows = rows.filter(r => String(r.toLoc) === toLoc);
  if (dStart || dEnd) rows = rows.filter(r => r.allotdate >= dStart && r.allotdate <= dEnd);
  return rows;
}

function renderAllotForm() {
  allotFillFilterSelects();
  const rows = allotFilter();
  renderTbody('tb-allot', rows, [
    { key: 'allotKey' },
    { key: 'externReceiptKey' },
    { key: 'externLineNo' },
    { key: 'fromSku' },
    { render: r => allotStatusBadge(r.status) },
    { key: 'susr7' },
    { key: 'susr4' },
    { key: 'susr3' },
    { key: 'qty', cls: 'num', render: r => fmt(r.qty) },
    { render: r => `${allotLocLabel(r.fromLocName, r.fromLoc)}` },
    { render: r => `${allotLocLabel(r.toLocName, r.toLoc)}` },
    { key: 'allotdate' },
    { key: 'addDate' },
    { key: 'addwho' },
    { render: r => {
      let actions = `<button class="btn-link" onclick="showAllotDetail('${r.id}')">明细</button>` +
        `<button class="btn-link danger" onclick="deleteAllot('${r.id}')">删除</button>`;
      return actions;
    } }
  ], '暂无调拨单', 'allot');
  safeCnt('cnt-allot', `共 ${rows.length} 条调拨单（30 天窗口）`);
}
function resetAllotForm() { ['#q-af-no', '#q-af-mat'].forEach(s => $(s).value = ''); ['#q-af-date-s', '#q-af-date-e'].forEach(s => $(s).value = ''); ['#q-af-from', '#q-af-to', '#q-af-status'].forEach(s => $(s).value = ''); renderAllotForm(); }

/* 批量删除勾选行（演示交互，跳过已勾选项） */
let allotSel = {};
function toggleAllotSel(id) { allotSel[id] = !allotSel[id]; }
function batchDeleteAllot() {
  const ids = Object.keys(allotSel);
  if (!ids.length) { toast('请先勾选要删除的调拨单', false); return; }
  const all = DB.get('allot');
  DB.set('allot', all.filter(a => !ids.includes(a.id)));
  allotSel = {};
  addLog('调拨', ids.join(','), `批量删除调拨单 ${ids.length} 条`);
  toast(`已删除 ${ids.length} 条调拨单`);
  renderAllotForm();
}

/* ================= 新增 / 编辑表单 ================= */
function openAllotModal(id) {
  const sts = allotStorageOptions();
  const opts = sts.map(s => `<option value="${esc(s)}">${esc(whLabel(s)) || s}</option>`).join('');
  /* 读取状态下拉：0未推送 / 1成功 / 2失败 */
  const statusOpts = ['<option value="">请选择读取状态</option>']
    .concat([0, 1, 2].map(s => `<option value="${s}">${ALLOT_STATUS[s]}</option>`)).join('');
  /* 料号下拉：取物料主数据 + 调拨单内现有料号去重 */
  const matSel = ['<option value="">请选择料号</option>']
    .concat([...DB.get('mat').map(m => `<option value="${esc(m.no)}">${esc(m.no)} · ${esc(m.name || '')}</option>`), ...new Set(DB.get('allot').map(a => a.fromSku))].filter(Boolean).join('')).join('');
  const isEdit = !!id;
  const m = isEdit ? DB.get('allot').find(a => a.id === id) : null;
  openModal(`
    <div class="modal-head"><h4><i class="fa-solid fa-plus-circle"></i>${isEdit ? '编辑调拨单' : '新增调拨单'}</h4><button class="modal-close" onclick="closeModal()">&times;</button></div>
    <div class="modal-body">
      <div class="form-grid">
        <div class="form-item"><label>调拨单号</label><input class="inp" id="m-af-no" placeholder="留空自动生成" value="${m ? esc(m.allotKey) : ''}"></div>
        <div class="form-item"><label>外部单号</label><input class="inp" id="m-af-ext" placeholder="外部单号" value="${m ? esc(m.externReceiptKey) : ''}"></div>
        <div class="form-item"><label>外部行号</label><input class="inp" id="m-af-line" value="${m ? esc(m.externLineNo) : ''}"></div>
        <div class="form-item"><label>料号<em>*</em></label><select class="sel" id="m-af-mat">${matSel}</select></div>
        <div class="form-item"><label>读取状态<em>*</em></label><select class="sel" id="m-af-status">${statusOpts}</select></div>
        <div class="form-item"><label>品号</label><input class="inp" id="m-af-susr7" value="${m ? esc(m.susr7) : ''}"></div>
        <div class="form-item"><label>型号</label><input class="inp" id="m-af-susr4" value="${m ? esc(m.susr4) : ''}"></div>
        <div class="form-item"><label>单位</label><input class="inp" id="m-af-susr3" value="${m ? esc(m.susr3) : ''}"></div>
        <div class="form-item"><label>数量<em>*</em></label><input class="inp" id="m-af-qty" type="number" min="0" value="${m ? esc(m.qty) : ''}"></div>
        <div class="form-item"><label>调出仓库<em>*</em></label><select class="sel" id="m-af-from"><option value="">请选择</option>${opts}</select></div>
        <div class="form-item"><label>调入仓库<em>*</em></label><select class="sel" id="m-af-to"><option value="">请选择</option>${opts}</select></div>
        <div class="form-item"><label>调出仓说明</label><input class="inp" id="m-af-from-desc" value="${m ? esc(m.descr) : ''}"></div>
        <div class="form-item"><label>调入仓说明</label><input class="inp" id="m-af-to-desc"></div>
        <div class="form-item"><label>失败原因</label><input class="inp" id="m-af-reason" value="${m ? esc(m.descr) : ''}"></div>
        <div class="form-item"><label>调拨日期<em>*</em></label><input class="inp" id="m-af-date" type="date" value="${m ? esc(m.allotdate) : today()}"></div>
        <div class="form-item"><label>创建时间</label><input class="inp" id="m-af-create" type="date" value="${m ? esc(m.addDate) : ''}"></div>
        <div class="form-item"><label>创建人</label><input class="inp" id="m-af-createwho" value="${m ? esc(m.addwho) : 'admin'}"></div>
        <div class="form-item"><label>修改时间</label><input class="inp" id="m-af-editdate" type="date" value="${m ? esc(m.editDate) : ''}"></div>
        <div class="form-item"><label>修改人</label><input class="inp" id="m-af-editwho" value="${m ? esc(m.editWho) : ''}"></div>
      </div>
      <p class="hint" style="margin-top:8px">调拨日期为必填；调出仓库与调入仓库取自批次 U9 存储地点（X 开头）。</p>
    </div>
    <div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="${isEdit ? 'saveAllot(\'' + id + '\')' : 'saveAllot()'}">${isEdit ? '保存修改' : '提交调拨单'}</button></div>`, 'wide');
}

function saveAllot(id) {
  const fromLoc = $('#m-af-from').value, toLoc = $('#m-af-to').value, status = Number($('#m-af-status').value);
  if (!fromLoc || !toLoc) { toast('请选择调出仓库与调入仓库', false); return; }
  if (!status) { toast('请选择读取状态', false); return; }
  const qty = Number($('#m-af-qty').value);
  if (!qty || qty <= 0) { toast('请填写有效数量', false); return; }
  const no = $('#m-af-no').value.trim();
  const mat = $('#m-af-mat').value, addwho = $('#m-af-createwho').value.trim() || 'admin';
  const addDate = $('#m-af-create').value || today();
  const editDate = $('#m-af-editdate').value || today();
  const editWho = $('#m-af-editwho').value.trim() || '—';
  const all = DB.get('allot');
  let rec;
  if (id) {
    rec = all.find(a => a.id === id);
    if (!rec) { toast('调拨单不存在', false); return; }
    Object.assign(rec, {
      externReceiptKey: $('#m-af-ext').value.trim() || rec.externReceiptKey,
      externLineNo: $('#m-af-line').value.trim() || rec.externLineNo,
      fromSku: mat,
      status,
      susr7: $('#m-af-susr7').value, susr4: $('#m-af-susr4').value, susr3: $('#m-af-susr3').value,
      qty, descr: $('#m-af-from-desc').value || $('#m-af-reason').value,
      toLoc, toLocName: toLoc, fromLoc, fromLocName: fromLoc,
      statusdesc: ALLOT_STATUS[status],
      allotdate: $('#m-af-date').value || today(),
      addDate, addwho, editDate, editWho
    });
  } else {
    rec = {
      id: uid('AL'),
      allotKey: no || ('DB' + addDate.replaceAll('-', '') + '-' + String(all.length + 1).padStart(2, '0')),
      externReceiptKey: $('#m-af-ext').value.trim(), externLineNo: $('#m-af-line').value.trim(),
      fromSku: mat, status,
      susr7: $('#m-af-susr7').value, susr4: $('#m-af-susr4').value, susr3: $('#m-af-susr3').value,
      qty, descr: $('#m-af-from-desc').value || $('#m-af-reason').value,
      toLoc, toLocName: toLoc, fromLoc, fromLocName: fromLoc,
      statusdesc: ALLOT_STATUS[status],
      allotdate: $('#m-af-date').value || today(),
      addDate, addwho, editDate: today(), editWho: '—'
    };
  }
  DB.set('allot', all.concat(rec));
  addLog('调拨', rec.allotKey, `${fromLoc} → ${toLoc} · 读取状态 ${ALLOT_STATUS[status]} · 数量 ${fmt(rec.qty)} · ${isEdit ? '修改' : '新增'}`);
  renderAllotForm(); toast(isEdit ? '调拨单已保存' : `调拨单 ${rec.allotKey} 已创建`);
  closeModal();
}

/* 查看明细 */
function showAllotDetail(id) {
  const a = DB.get('allot').find(x => x.id === id);
  if (!a) return;
  const st = ALLOT_STATUS[Number(a.status)] || a.status;
  openModal(`
    <div class="modal-head"><h4><i class="fa-solid fa-file-lines"></i>调拨单明细 · ${esc(a.allotKey)}</h4><button class="modal-close" onclick="closeModal()">&times;</button></div>
    <div class="modal-body">
      <div class="form-grid" style="margin-bottom:16px">
        <div class="form-item"><label>调拨单号</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(a.allotKey)}</div></div>
        <div class="form-item"><label>外部单号</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(a.externReceiptKey) || '—'}</div></div>
        <div class="form-item"><label>外部行号</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(a.externLineNo) || '—'}</div></div>
        <div class="form-item"><label>料号</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(a.fromSku) || '—'}</div></div>
        <div class="form-item"><label>读取状态</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${badge(st, Number(a.status) === 0 ? 'b-warn' : Number(a.status) === 1 ? 'b-ok' : 'b-danger')}</div></div>
        <div class="form-item"><label>品号 / 型号 / 单位</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(a.susr7) || '—'} / ${esc(a.susr4) || '—'} / ${esc(a.susr3) || '—'}</div></div>
        <div class="form-item"><label>数量</label><div style="font-size:13.5px;font-weight:600;padding-top:6px"><b>${esc(a.qty)}</b></div></div>
        <div class="form-item"><label>调出仓库 → 调入仓库</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${allotLocLabel(a.fromLocName, a.fromLoc)} <i class="fa-solid fa-arrow-right" style="font-size:10px;color:var(--text-3)"></i> ${allotLocLabel(a.toLocName, a.toLoc)}</div></div>
        <div class="form-item"><label>调拨日期</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(a.allotdate)}</div></div>
        <div class="form-item"><label>创建时间 / 创建人</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(a.addDate)} · ${esc(a.addwho)}</div></div>
        <div class="form-item"><label>修改时间 / 修改人</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(a.editDate)} · ${esc(a.editWho)}</div></div>
      </div>
      <table class="tbl"><thead><tr><th>字段</th><th>值</th></tr></thead>
        <tbody>
          <tr><td>备注</td><td>${esc(a.descr) || '—'}</td></tr>
        </tbody></table>
      <p class="hint" style="margin-top:10px">复刻自 ERP AllotLjcList 接口返回的调拨单字段结构。</p>
    </div>
    <div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">关闭</button></div>`, 'wide');
}

/* 删除调拨单 */
function deleteAllot(id) {
  const all = DB.get('allot');
  DB.set('allot', all.filter(a => a.id !== id));
  addLog('调拨', DB.get('allot').length + ' 条', `删除调拨单 ${id}`);
  renderAllotForm(); toast('调拨单已删除');
}

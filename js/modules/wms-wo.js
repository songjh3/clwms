/**
 * 材料仓 · 工单管理：工单查询 / 工单BOM / 工单发料清单
 */
/* ================= 1.1 工单查询 ================= */
function renderWoQuery() {
  const no = $('#q-wo-no').value.trim(), prod = $('#q-wo-prod').value.trim();
  const sku = $('#q-wo-sku').value.trim();
  const lineId = $('#q-wo-line').value, status = $('#q-wo-status').value;
  const all = DB.get('wo');
  const rows = all.filter(w =>
    (!no || w.no.includes(no)) && (!prod || w.prod.includes(prod)) && (!sku || w.sku.includes(sku)) &&
    (!lineId || w.lineId === lineId) && (!status || w.status === status));
  renderTbody('tb-wo-query', rows, [
    { key: 'no' }, { key: 'sku' }, { key: 'prod' }, { key: 'lineName' },
    { key: 'process', render: r => r.process ? `<span class="muted">${esc(r.process)}</span>` : '—' },
    { key: 'storage', render: r => `<span title="${esc(r.storage || '')}">${esc(whLabel(r.storage))}</span>` },
    { key: 'qty', cls: 'num', render: r => fmt(r.qty) },
    { key: 'date' }, { key: 'bomCount', render: r => { const n = DB.get('bom').filter(b => b.woId === r.id).length; return `<span class="muted">${n} 行</span>`; } },
    { render: r => badge(r.status, r.status === '已完成' ? 'b-ok' : r.status === '发料中' ? 'b-warn' : 'b-gray') },
    { render: r => `<button class="btn-link" onclick="go('wo-bom');$('#q-bom-mono').value='${esc(r.no)}';renderBom()">BOM</button>` }
  ], '暂无工单数据', 'wo-query');
  safeCnt('cnt-wo-query', `共 ${rows.length} 条记录`);
}
function resetWoQuery() { ['#q-wo-no', '#q-wo-prod', '#q-wo-sku'].forEach(s => $(s).value = ''); $('#q-wo-line').value = ''; $('#q-wo-status').value = ''; renderWoQuery(); }
/* 新增工单弹窗（含BOM行编辑） */
function openWoModal() {
  const lines = DB.get('line');
  openModal(`
    <div class="modal-head"><h4><i class="fa-solid fa-plus-circle"></i>新增工单</h4><button class="modal-close" onclick="closeModal()">&times;</button></div>
    <div class="modal-body">
      <div class="form-grid">
        <div class="form-item"><label>工单号<em>*</em></label><input class="inp" id="m-wo-no" placeholder="如 WO20261104（留空自动生成）"></div>
        <div class="form-item"><label>整机料号</label><input class="inp" id="m-wo-sku" placeholder="如 301100100000114（可选）"></div>
        <div class="form-item"><label>产品名称<em>*</em></label><select class="sel" id="m-wo-prod">${RAW_PRODUCTS.map(([n, t]) => `<option value="${esc(n)}">${esc(n)}（${t}）</option>`).join('')}</select></div>
        <div class="form-item"><label>产线<em>*</em></label><select class="sel" id="m-wo-line">${lines.map(l => `<option value="${l.id}">${esc(l.name)}</option>`).join('')}</select></div>
        <div class="form-item"><label>计划数量<em>*</em></label><input class="inp" id="m-wo-qty" type="number" min="1" placeholder="计划生产数量"></div>
        <div class="form-item"><label>计划日期</label><input class="inp" id="m-wo-date" type="date" value="${today()}"></div>
        <div class="form-item"><label>状态</label><select class="sel" id="m-wo-status"><option>未发料</option><option>发料中</option><option>已完成</option></select></div>
      </div>
      <div style="margin-top:18px">
        <label style="font-size:12.5px;color:var(--text-2);display:block;margin-bottom:6px">BOM 明细（物料行）</label>
        <div class="bom-editor">
          <div class="row" style="background:#fafafa;font-size:12px;color:var(--text-2)">
            <span>物料编码</span><span>物料名称</span><span>规格</span><span>单台用量</span><span>需求数(自动)</span><span></span>
          </div>
          <div id="m-bom-rows"></div>
          <div class="add-row"><button class="btn-link" onclick="addBomRow()"><i class="fa-solid fa-plus"></i> 添加物料行</button></div>
        </div>
      </div>
    </div>
    <div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveWo()">保存工单</button></div>`, 'wide');
  addBomRow();
  // 顶部"计划数量"变化时，联动重算所有 BOM 行的需求数
  $('#m-wo-qty').addEventListener('change', () => $$('#m-bom-rows .row').forEach(r => {
    const woQty = Number($('#m-wo-qty').value) || 0;
    const pu = r.querySelector('.bom-perunit'), need = r.querySelector('.bom-need');
    if (pu && need) { const p = Number(pu.value) || 0; need.value = woQty > 0 && p > 0 ? (woQty * p).toFixed(4).replace(/\.?0+$/, '') : ''; }
  }));
}
function addBomRow(data = {}) {
  const dict = matDict();
  const dl = dict.map(m => `<option value="${m.no}">${esc(m.no)} ${esc(m.name)}</option>`).join('');
  const row = document.createElement('div');
  row.className = 'row';
  row.innerHTML = `
    <select class="sel" style="width:100%;height:30px">${'<option value="">选择物料</option>' + dl}</select>
    <input class="inp" placeholder="名称（自动带出）" value="${esc(data.matName || '')}" readonly>
    <input class="inp" placeholder="规格（自动带出）" value="${esc(data.spec || '')}" readonly>
    <input class="inp bom-perunit" type="number" min="0" step="any" placeholder="单台用量" value="${data.perUnit ?? ''}">
    <input class="inp bom-need" type="number" min="0" step="any" placeholder="需求数(自动)" readonly>
    <button class="del" onclick="this.parentElement.remove()"><i class="fa-solid fa-trash-can"></i></button>`;
  const sel = row.querySelector('select'), perUnit = row.querySelector('.bom-perunit'), need = row.querySelector('.bom-need');
  sel.addEventListener('change', e => {
    const m = dict.find(d => d.no === e.target.value);
    if (m) { row.children[1].value = m.name; row.children[2].value = m.spec; }
  });
  const recompute = () => {
    const woQty = Number($('#m-wo-qty').value) || 0, pu = Number(perUnit.value) || 0;
    need.value = woQty > 0 && pu > 0 ? (woQty * pu).toFixed(4).replace(/\.?0+$/, '') : '';
  };
  perUnit.addEventListener('input', recompute);
  recompute();
  $('#m-bom-rows').appendChild(row);
}
function saveWo() {
  const no = $('#m-wo-no').value.trim(), prod = $('#m-wo-prod').value.trim();
  const sku = $('#m-wo-sku').value.trim();
  const lineId = $('#m-wo-line').value, qty = Number($('#m-wo-qty').value);
  if (!prod || !qty) { toast('请填写产品名称与计划数量', false); return; }
  const line = DB.get('line').find(l => l.id === lineId);
  const wo = DB.get('wo');
  const dup = no ? wo.find(w => w.no === no) : null;
  if (dup) { toast('工单号已存在', false); return; }
  const id = uid('WO');
  wo.push({ id, no: no || uid('WO').replace('WO', 'WO'), sku, prod, lineId, lineName: line.name, qty, date: $('#m-wo-date').value || today(), status: $('#m-wo-status').value });
  DB.set('wo', wo);
  const bom = DB.get('bom');
  const pick = DB.get('pick');
  $$('#m-bom-rows .row').forEach((row, idx) => {
    const matNo = row.querySelector('select').value;
    if (!matNo) return;
    const m = matDict().find(d => d.no === matNo);
    const perUnit = Number(row.children[3].value) || 0;
    const planQty = Number(row.children[4].value) || 0;   // 需求数自动 = 工单数量 × 单台用量
    bom.push({ woId: id, matNo, matName: row.children[1].value || m.name, spec: row.children[2].value || m.spec, qty: planQty, perUnit, unit: m.unit, way: '推式', storage: '—' });
    pick.push({ id: uid('PK'), woId: id, woNo: wo[wo.length - 1].no, matNo, storage: '—', planQty, shipped: 0, returned: 0, openQty: planQty, lineName: line.name });
  });
  DB.set('bom', bom);
  DB.set('pick', pick);
  closeModal(); renderWoQuery(); toast('工单保存成功');
}

/* ================= 1.2 工单BOM（输入 MO号/工单号 或 整机料号 查询） ================= */
function renderBom() {
  const mono = $('#q-bom-mono').value.trim(), skuQ = $('#q-bom-sku').value.trim();
  const wo = DB.get('wo').find(w => w.no.includes(mono) || (skuQ && w.sku.includes(skuQ)));
  const rows = wo ? DB.get('bom').filter(b => b.woId === wo.id) : [];
  renderTbody('tb-wo-bom', rows, [
    { render: () => wo ? `<b>${esc(wo.no)}</b>` : '' },
    { render: () => wo ? `<span class="muted">${esc(wo.no)}</span>` : '' },
    { render: () => wo ? `<span class="muted">${esc(wo.sku || '—')}</span>` : '' },
    { key: 'matNo' }, { key: 'matName' },
    { key: 'storage', render: r => `<span title="${esc(r.storage || '')}">${esc(whLabel(r.storage))}</span>` },
    /* 灰底三列：工单台数 × 单台用量 = 标准用量（系统派生，只读） */
    { key: 'woQty', cls: 'ro-num', render: r => fmt(r.woQty) },
    { key: 'perUnit', cls: 'ro-num', render: r => fmt(r.perUnit) },
    { key: 'qty', cls: 'ro-num', render: r => fmt(r.qty) },
    { key: 'planQty', cls: 'num', render: r => fmt(r.planQty) },
    { key: 'shipped', cls: 'num', render: r => fmt(r.shipped) },
    { key: 'returned', cls: 'num', render: r => fmt(r.returned) },
    { key: 'openQty', cls: 'num', render: r => `<b style="color:${r.openQty > 0 ? 'var(--warn)' : 'var(--text-3)'}">${fmt(r.openQty)}</b>` },
    { key: 'way' }, { key: 'lineNo', cls: 'muted' }
  ], wo ? '该工单暂无 BOM 物料行' : (mono || skuQ ? '未找到该工单，请检查 MO号/工单号/整机料号' : '请输入 MO号/工单号 或 整机料号查询'), 'wo-bom');
}

/* ================= 1.3 工单发料清单（源自种子 Excel：MO号/工单号/料号 查询 + 明细弹窗） ================= */
function renderWoIssueList() {
  const mono = $('#q-il-mono').value.trim(), matNo = $('#q-il-mat').value.trim();
  const nameOf = {}, skuOf = {};
  DB.get('mat').forEach(m => nameOf[m.no] = m.name);
  DB.get('bom').forEach(b => { if (!nameOf[b.matNo]) nameOf[b.matNo] = b.matName; });
  DB.get('wo').forEach(w => skuOf[w.id] = w.sku);
  const rows = DB.get('pick').filter(p =>
    (!mono || p.woNo.includes(mono)) && (!matNo || p.matNo.includes(matNo)));
  renderTbody('tb-wo-issue-list', rows, [
    { render: r => `<b>${esc(r.woNo)}</b>` },
    { render: r => `<span class="muted">${esc(r.woNo)}</span>` },
    { render: r => `<span class="muted">${esc(skuOf[r.woId] || '—')}</span>` },
    { key: 'matNo' },
    { render: r => esc(nameOf[r.matNo] || r.matNo) },
    { key: 'storage', render: r => `<span title="${esc(r.storage || '')}">${esc(whLabel(r.storage))}</span>` },
    /* 灰底三列：工单台数 × 单台用量 = 标准用量（系统派生，只读） */
    { key: 'woQty', cls: 'ro-num', render: r => fmt(r.woQty) },
    { key: 'perUnit', cls: 'ro-num', render: r => fmt(r.perUnit) },
    { key: 'qty', cls: 'ro-num', render: r => fmt(r.qty) },
    { key: 'planQty', cls: 'num', render: r => fmt(r.planQty) },
    { key: 'shipped', cls: 'num', render: r => fmt(r.shipped) },
    { key: 'returned', cls: 'num', render: r => fmt(r.returned) },
    { key: 'openQty', cls: 'num', render: r => `<b style="color:${r.openQty > 0 ? 'var(--warn)' : 'var(--text-3)'}">${fmt(r.openQty)}</b>` },
    { render: r => badge(r.shipped >= r.planQty ? '已发足' : r.shipped > 0 ? '部分发料' : '未发料', r.shipped >= r.planQty ? 'b-ok' : r.shipped > 0 ? 'b-warn' : 'b-gray') },
    { render: r => `<button class="btn-link" onclick="showIssueDetail('${r.woId}','${r.matNo}')">明细</button>` }
  ], '暂无符合条件的发料清单', 'wo-issue-list');
}
function resetWoIssueList() { ['#q-il-mono', '#q-il-mat'].forEach(s => $(s).value = ''); renderWoIssueList(); }

/* 发料明细弹窗：该物料在本工单的所有发料记录 */
function showIssueDetail(woId, matNo) {
  const wo = DB.get('wo').find(w => w.id === woId);
  const b = DB.get('bom').find(x => x.woId === woId && x.matNo === matNo);
  const issues = DB.get('issue').filter(i => i.woId === woId && i.matNo === matNo);
  const headHtml = `<div class="form-grid" style="margin-bottom:16px">
    <div class="form-item"><label>MO号</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(wo.no)}</div></div>
    <div class="form-item"><label>物料编码</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(matNo)} ${esc(b?.matName || '')}</div></div>
    <div class="form-item"><label>BOM计划量</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${fmt(b?.qty || 0)}</div></div>
    <div class="form-item"><label>已发数量</label><div style="font-size:13.5px;font-weight:600;padding-top:6px;color:var(--primary)">${fmt(issues.reduce((s, i) => s + i.qty, 0))}</div></div>
  </div>`;
  const bodyHtml = `<table class="tbl"><thead><tr>
    <th>发料单号</th><th>关联出库单号</th><th class="num">发料数量</th><th>库存堆板码</th><th>发料日期</th><th>发料人</th>
  </tr></thead><tbody>${issues.map(i => `<tr>
    <td>${esc(i.no)}</td><td>${esc(i.outNo)}</td>
    <td class="num"><b>${fmt(i.qty)}</b></td><td>${esc(i.loc)}</td><td>${esc(i.date)}</td><td>${esc(i.person)}</td>
  </tr>`).join('') || `<tr><td colspan="6"><div class="empty"><i class="fa-solid fa-inbox"></i>该物料暂无发料记录</div></td></tr>`}</tbody></table>`;
  openModal(`
    <div class="modal-head"><h4><i class="fa-solid fa-clipboard-list"></i>发料明细 · ${esc(wo.no)}</h4><button class="modal-close" onclick="closeModal()">&times;</button></div>
    <div class="modal-body">${headHtml}${bodyHtml}</div>
    <div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">关闭</button></div>`, 'wide');
}


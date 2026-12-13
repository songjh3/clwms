/**
 * 材料仓 · 调拨管理：调拨单（源仓批次 → 目标仓批次）
 */
/* ================= 调拨单列表 ================= */
function renderTransfer() {
  const rows = DB.get('transfer');
  renderTbody('tb-transfer', rows, [
    { key: 'no' },
    { render: r => badge(r.status, r.status === '待调拨' ? 'b-warn' : 'b-info') },
    { key: 'date' },
    { render: r => `${esc(r.fromWhName)} <i class="fa-solid fa-arrow-right" style="font-size:10px;color:var(--text-3)"></i> ${esc(r.toWhName)}` },
    { render: r => {
      const b = DB.get('batch').find(x => x.id === (r.items[0] || {}).batchId);
      return `<span title="${esc(b?.storage || '')}">${esc(whLabel(b?.storage))}</span>`;
    } },
    { key: 'items', cls: 'num', render: r => r.items.length + ' 行' },
    { key: 'total', cls: 'num', render: r => fmt(r.items.reduce((s, i) => s + i.qty, 0)) },
    { key: 'person' },
    { render: r => `<button class="btn-link" onclick="showTransferDetail('${r.id}')">详情</button>${r.status === '待调拨' ? ` <button class="btn-link" onclick="confirmTransfer('${r.id}')"><i class="fa-solid fa-check"></i> 确认调拨</button>` : ''}` }
  ], '暂无调拨单', 'transfer');
  safeCnt('cnt-transfer', `共 ${rows.length} 条调拨单`);
}

/* 新增调拨单 */
function openTransferModal() {
  const whList = DB.get('wh');
  openModal(`
    <div class="modal-head"><h4><i class="fa-solid fa-plus-circle"></i>新增调拨单</h4><button class="modal-close" onclick="closeModal()">&times;</button></div>
    <div class="modal-body">
      <div class="form-grid">
        <div class="form-item"><label>调拨单号</label><input class="inp" id="m-tf-no" placeholder="留空自动生成"></div>
        <div class="form-item"><label>调拨日期</label><input class="inp" id="m-tf-date" type="date" value="${today()}"></div>
        <div class="form-item"><label>源仓库<em>*</em></label><select class="sel" id="m-tf-from">${whList.map(w => `<option value="${w.id}" data-name="${esc(w.name)}">${esc(w.name)}</option>`).join('')}</select></div>
        <div class="form-item"><label>目标仓库<em>*</em></label><select class="sel" id="m-tf-to">${whList.map(w => `<option value="${w.id}" data-name="${esc(w.name)}">${esc(w.name)}</option>`).join('')}</select></div>
        <div class="form-item"><label>经办人</label><input class="inp" id="m-tf-person" value="admin"></div>
      </div>
      <div style="margin-top:18px">
        <label style="font-size:12.5px;color:var(--text-2);display:block;margin-bottom:6px">调拨明细（源仓批次 → 目标仓）</label>
        <div class="bom-editor">
          <div class="row" style="background:#fafafa;font-size:12px;color:var(--text-2)"><span>物料编码</span><span>批次号</span><span>调拨数量</span><span></span><span></span><span></span></div>
          <div id="m-tf-rows"></div>
          <div class="add-row"><button class="btn-link" onclick="addTransferRow()"><i class="fa-solid fa-plus"></i> 添加明细行</button></div>
        </div>
        <p class="hint" style="margin-top:8px">选择源仓批次后填写调拨数量（≤ 可用量）；确认调拨后源仓扣减、目标仓增加。</p>
      </div>
    </div>
    <div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveTransfer()">提交调拨单</button></div>`, 'wide');
  addTransferRow();
}

function addTransferRow() {
  const fromWhId = $('#m-tf-from').value;
  const fromBatches = DB.get('batch').filter(b => b.whId === fromWhId);
  const dl = fromBatches.map(b => `<option value="${b.id}" data-mat="${b.matNo}" data-name="${b.matName}" data-batch="${b.batchNo}" data-qty="${b.qty}">${esc(b.matNo)} ${esc(b.matName)} ${esc(b.batchNo)}（可用 ${fmt(b.qty)}）</option>`).join('');
  const row = document.createElement('div'); row.className = 'row';
  row.innerHTML = `<select class="sel tf-batch" style="width:100%;height:30px"><option value="">选择源仓批次</option>${dl}</select>
    <span class="tf-mat" style="font-size:12px;color:var(--text-2)"></span>
    <input class="inp tf-qty" type="number" min="0" placeholder="调拨数量" style="width:100%;height:30px">
    <span></span><span></span><button class="del" onclick="this.parentElement.remove()"><i class="fa-solid fa-trash-can"></i></button>`;
  row.querySelector('.tf-batch').addEventListener('change', e => {
    const opt = e.target.selectedOptions[0];
    if (opt && opt.value) row.querySelector('.tf-mat').textContent = `${opt.dataset.mat} · ${opt.dataset.batch}`;
  });
  $('#m-tf-rows').appendChild(row);
}

function saveTransfer() {
  const fromWhId = $('#m-tf-from').value, toWhId = $('#m-tf-to').value;
  if (fromWhId === toWhId) { toast('源仓库与目标仓库不能相同', false); return; }
  const person = $('#m-tf-person').value.trim() || 'admin';
  const date = $('#m-tf-date').value || today();
  const rows = $$('#m-tf-rows .row');
  const items = [];
  for (const row of rows) {
    const batchId = row.querySelector('.tf-batch').value;
    const qty = Number(row.querySelector('.tf-qty').value);
    if (!batchId || !qty || qty <= 0) continue;
    const b = DB.get('batch').find(x => x.id === batchId);
    if (!b) continue;
    if (qty > b.qty) { toast(`批次 ${b.batchNo} 可用量不足（${fmt(b.qty)}）`, false); return; }
    items.push({ batchId, matNo: b.matNo, matName: b.matName, batchNo: b.batchNo, qty });
  }
  if (!items.length) { toast('请至少填写一行完整明细（批次/数量）', false); return; }
  const fromWh = DB.get('wh').find(w => w.id === fromWhId);
  const toWh = DB.get('wh').find(w => w.id === toWhId);
  const tf = DB.get('transfer');
  const no = 'DB' + date.replaceAll('-', '') + '-' + String(tf.length + 1).padStart(2, '0');
  tf.push({ id: uid('TF'), no, fromWhId, fromWhName: fromWh.name, toWhId, toWhName: toWh.name, status: '待调拨', person, date, items });
  DB.set('transfer', tf);
  addLog('调拨', no, `${fromWh.name} → ${toWh.name} · ${items.length} 行 · 总量 ${fmt(items.reduce((s, i) => s + i.qty, 0))} · 经办人 ${person}`);
  closeModal(); renderTransfer(); toast(`调拨单 ${no} 已创建，请确认调拨`);
}

function confirmTransfer(id) {
  const tf = DB.get('transfer');
  const idx = tf.findIndex(d => d.id === id);
  if (idx === -1) return;
  const doc = tf[idx];
  const batch = DB.get('batch');
  for (const it of doc.items) {
    const src = batch.find(x => x.id === it.batchId);
    if (src) {
      src.qty -= it.qty;
      /* 目标仓新增批次（或累加） */
      let dst = batch.find(x => x.matNo === it.matNo && x.batchNo === it.batchNo && x.whId === doc.toWhId);
      if (!dst) {
        dst = { id: uid('BT'), matNo: it.matNo, matName: it.matName, spec: src.spec || '—', unit: src.unit || '—', batchNo: it.batchNo, qty: 0, whId: doc.toWhId, whName: doc.toWhName, loc: 'GL999999', trayNo: src.trayNo || '—', inTime: nowTime(), inPerson: doc.person, expiryDate: src.expiryDate || '' };
        batch.push(dst);
      }
      dst.qty += it.qty;
    }
  }
  doc.status = '已调拨';
  DB.set('batch', batch);
  DB.set('transfer', tf);
  addLog('调拨', doc.no, `调拨完成 · ${doc.fromWhName} → ${doc.toWhName} · 总量 ${fmt(doc.items.reduce((s, i) => s + i.qty, 0))} · 经办人 ${doc.person}`);
  renderTransfer(); toast(`调拨单 ${doc.no} 已完成，源仓扣减、目标仓增加`);
}

function showTransferDetail(id) {
  const d = DB.get('transfer').find(x => x.id === id);
  if (!d) return;
  const batchOf = {}; DB.get('batch').forEach(b => batchOf[b.id] = b);
  const rowsHtml = d.items.map(it => `<tr>
    <td>${esc(it.matNo)}</td><td>${esc(it.matName)}</td><td>${esc(it.batchNo)}</td>
    <td><span title="${esc(batchOf[it.batchId]?.storage || '')}">${esc(whLabel(batchOf[it.batchId]?.storage))}</span></td>
    <td class="num"><b>${fmt(it.qty)}</b></td>
  </tr>`).join('');
  openModal(`
    <div class="modal-head"><h4><i class="fa-solid fa-arrow-right-arrow-left"></i>调拨单详情 · ${esc(d.no)}</h4><button class="modal-close" onclick="closeModal()">&times;</button></div>
    <div class="modal-body">
      <div class="form-grid" style="margin-bottom:16px">
        <div class="form-item"><label>源仓库</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(d.fromWhName)}</div></div>
        <div class="form-item"><label>目标仓库</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(d.toWhName)}</div></div>
        <div class="form-item"><label>调拨日期</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(d.date)}</div></div>
        <div class="form-item"><label>经办人</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(d.person)}</div></div>
      </div>
      <table class="tbl"><thead><tr><th>物料编码</th><th>物料名称</th><th>批次号</th><th>源存储地点</th><th class="num">调拨数量</th></tr></thead>
        <tbody>${rowsHtml}</tbody></table>
    </div>
    <div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">关闭</button></div>`, 'wide');
}

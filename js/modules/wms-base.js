/**
 * 材料仓 · 基础设置：仓库 / 产线 / 物料 / 部门 / 抽样规则
 */
/* ================= 6.1 仓库信息 ================= */
function renderBaseWh() {
  const kw = $('#q-wh-name').value.trim();
  const rows = DB.get('wh').filter(w => !kw || w.name.includes(kw) || w.code.includes(kw));
  renderTbody('tb-base-wh', rows, [
    { key: 'code' }, { key: 'name' }, { key: 'type' }, { key: 'addr' }, { key: 'manager' }, { key: 'tel' },
    { render: r => `<button class="btn-link" onclick="openWhModal('${r.id}')">编辑</button> <button class="btn-link danger" onclick="delWh('${r.id}')">删除</button>` }
  ], '暂无仓库数据', 'base-wh');
}
function openWhModal(id) {
  const w = id ? DB.get('wh').find(x => x.id === id) : null;
  openModal(`
    <div class="modal-head"><h4><i class="fa-solid ${w ? 'fa-pen-to-square' : 'fa-plus-circle'}"></i>${w ? '编辑仓库' : '新增仓库'}</h4><button class="modal-close" onclick="closeModal()">&times;</button></div>
    <div class="modal-body">
      <div class="form-grid">
        <div class="form-item"><label>仓库编码<em>*</em></label><input class="inp" id="m-wh-code" value="${w ? esc(w.code) : ''}" placeholder="如 CK04"></div>
        <div class="form-item"><label>仓库名称<em>*</em></label><input class="inp" id="m-wh-name" value="${w ? esc(w.name) : ''}" placeholder="仓库名称"></div>
        <div class="form-item"><label>仓库类型</label><select class="sel" id="m-wh-type"><option>原材料仓</option><option>包装材料仓</option><option>线边仓</option><option>成品仓</option></select></div>
        <div class="form-item"><label>负责人</label><input class="inp" id="m-wh-manager" value="${w ? esc(w.manager) : ''}"></div>
        <div class="form-item full"><label>地址</label><input class="inp" id="m-wh-addr" value="${w ? esc(w.addr) : ''}"></div>
        <div class="form-item"><label>联系电话</label><input class="inp" id="m-wh-tel" value="${w ? esc(w.tel) : ''}"></div>
      </div>
    </div>
    <div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveWh('${id || ''}')">保存</button></div>`);
  if (w) $('#m-wh-type').value = w.type;
}
function saveWh(id) {
  const code = $('#m-wh-code').value.trim(), name = $('#m-wh-name').value.trim();
  if (!code || !name) { toast('请填写仓库编码与名称', false); return; }
  let wh = DB.get('wh');
  if (wh.some(w => w.code === code && w.id !== id)) { toast('仓库编码已存在', false); return; }
  if (id) {
    wh = wh.map(w => w.id === id ? { ...w, code, name, type: $('#m-wh-type').value, addr: $('#m-wh-addr').value.trim(), manager: $('#m-wh-manager').value.trim(), tel: $('#m-wh-tel').value.trim() } : w);
  } else {
    wh.push({ id: uid('WH'), code, name, type: $('#m-wh-type').value, addr: $('#m-wh-addr').value.trim(), manager: $('#m-wh-manager').value.trim(), tel: $('#m-wh-tel').value.trim() });
  }
  DB.set('wh', wh);
  closeModal(); renderBaseWh(); toast(id ? '仓库已更新' : '仓库已新增');
}
function delWh(id) {
  if (!confirm('确定删除该仓库？')) return;
  DB.set('wh', DB.get('wh').filter(w => w.id !== id));
  renderBaseWh(); toast('仓库已删除');
}

/* ================= 6.2 产线信息 ================= */
function renderBaseLine() {
  const kw = $('#q-line-name').value.trim();
  const rows = DB.get('line').filter(l => !kw || l.name.includes(kw) || l.code.includes(kw));
  renderTbody('tb-base-line', rows, [
    { key: 'code' }, { key: 'name' }, { key: 'workshop' }, { key: 'type' },
    { render: r => badge(r.status, r.status === '生产中' ? 'b-ok' : 'b-gray') },
    { render: r => `<button class="btn-link" onclick="openLineModal('${r.id}')">编辑</button> <button class="btn-link danger" onclick="delLine('${r.id}')">删除</button>` }
  ], '暂无产线数据', 'base-line');
}
function openLineModal(id) {
  const l = id ? DB.get('line').find(x => x.id === id) : null;
  openModal(`
    <div class="modal-head"><h4><i class="fa-solid ${l ? 'fa-pen-to-square' : 'fa-plus-circle'}"></i>${l ? '编辑产线' : '新增产线'}</h4><button class="modal-close" onclick="closeModal()">&times;</button></div>
    <div class="modal-body">
      <div class="form-grid">
        <div class="form-item"><label>产线编码<em>*</em></label><input class="inp" id="m-line-code" value="${l ? esc(l.code) : ''}" placeholder="如 PX04"></div>
        <div class="form-item"><label>产线名称<em>*</em></label><input class="inp" id="m-line-name" value="${l ? esc(l.name) : ''}" placeholder="产线名称"></div>
        <div class="form-item"><label>所属车间</label><input class="inp" id="m-line-workshop" value="${l ? esc(l.workshop) : ''}"></div>
        <div class="form-item"><label>产线类型</label><select class="sel" id="m-line-type"><option>总装线</option><option>注塑线</option><option>焊接线</option><option>喷涂线</option></select></div>
        <div class="form-item"><label>状态</label><select class="sel" id="m-line-status"><option>生产中</option><option>停线</option><option>调试中</option></select></div>
      </div>
    </div>
    <div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveLine('${id || ''}')">保存</button></div>`);
  if (l) { $('#m-line-type').value = l.type; $('#m-line-status').value = l.status; }
}
function saveLine(id) {
  const code = $('#m-line-code').value.trim(), name = $('#m-line-name').value.trim();
  if (!code || !name) { toast('请填写产线编码与名称', false); return; }
  let line = DB.get('line');
  if (line.some(l => l.code === code && l.id !== id)) { toast('产线编码已存在', false); return; }
  if (id) {
    line = line.map(l => l.id === id ? { ...l, code, name, workshop: $('#m-line-workshop').value.trim(), type: $('#m-line-type').value, status: $('#m-line-status').value } : l);
  } else {
    line.push({ id: uid('LN'), code, name, workshop: $('#m-line-workshop').value.trim(), type: $('#m-line-type').value, status: $('#m-line-status').value });
  }
  DB.set('line', line);
  closeModal(); renderBaseLine(); toast(id ? '产线已更新' : '产线已新增');
}
function delLine(id) {
  if (!confirm('确定删除该产线？已有工单引用的产线删除后工单中显示为空。')) return;
  DB.set('line', DB.get('line').filter(l => l.id !== id));
  renderBaseLine(); toast('产线已删除');
}

/* ================= 6.3 物料信息 ================= */
function renderBaseMat() {
  const no = $('#q-mat-no').value.trim(), name = $('#q-mat-name').value.trim(), type = $('#q-mat-type').value;
  const rows = DB.get('mat').filter(m =>
    (!no || m.no.includes(no)) && (!name || m.name.includes(name)) && (!type || m.type === type));
  renderTbody('tb-base-mat', rows, [
    { key: 'no' }, { key: 'name' }, { key: 'spec' }, { key: 'unit' }, { key: 'type' },
    { key: 'safetyStock', cls: 'num', render: r => fmt(r.safetyStock || 0) },
    { render: r => `<button class="btn-link" onclick="openMatModal('${r.id}')">编辑</button> <button class="btn-link danger" onclick="delMat('${r.id}')">删除</button>` }
  ], '暂无物料数据', 'base-mat');
  safeCnt('cnt-base-mat', `共 ${rows.length} 个物料`);
}
function resetBaseMat() { ['#q-mat-no', '#q-mat-name'].forEach(s => $(s).value = ''); $('#q-mat-type').value = ''; renderBaseMat(); }
function openMatModal(id) {
  const m = id ? DB.get('mat').find(x => x.id === id) : null;
  openModal(`
    <div class="modal-head"><h4><i class="fa-solid ${m ? 'fa-pen-to-square' : 'fa-plus-circle'}"></i>${m ? '编辑物料' : '新增物料'}</h4><button class="modal-close" onclick="closeModal()">&times;</button></div>
    <div class="modal-body">
      <div class="form-grid">
        <div class="form-item"><label>物料编码<em>*</em></label><input class="inp" id="m-mat-no" value="${m ? esc(m.no) : ''}" placeholder="如 2071010146"></div>
        <div class="form-item"><label>物料名称<em>*</em></label><input class="inp" id="m-mat-name" value="${m ? esc(m.name) : ''}" placeholder="物料名称"></div>
        <div class="form-item"><label>规格</label><input class="inp" id="m-mat-spec" value="${m ? esc(m.spec) : ''}" placeholder="规格型号"></div>
        <div class="form-item"><label>单位</label><input class="inp" id="m-mat-unit" value="${m ? esc(m.unit) : ''}" placeholder="如 个/根/块"></div>
        <div class="form-item"><label>物料类型</label><select class="sel" id="m-mat-type"><option>成品</option><option>原材料</option><option>半成品</option></select></div>
        <div class="form-item"><label>安全库存</label><input class="inp" id="m-mat-safety" type="number" min="0" placeholder="低于此值触发补货预警"></div>
      </div>
    </div>
    <div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveMat('${id || ''}')">保存</button></div>`);
  if (m) { $('#m-mat-type').value = m.type; $('#m-mat-safety').value = m.safetyStock || ''; }
}
function saveMat(id) {
  const no = $('#m-mat-no').value.trim(), name = $('#m-mat-name').value.trim();
  if (!no || !name) { toast('请填写物料编码与名称', false); return; }
  const safetyStock = Math.max(0, Number($('#m-mat-safety').value) || 0);
  let mat = DB.get('mat');
  if (mat.some(m => m.no === no && m.id !== id)) { toast('物料编码已存在', false); return; }
  if (id) {
    mat = mat.map(m => m.id === id ? { ...m, no, name, spec: $('#m-mat-spec').value.trim(), unit: $('#m-mat-unit').value.trim(), type: $('#m-mat-type').value, safetyStock } : m);
  } else {
    mat.push({ id: uid('MA'), no, name, spec: $('#m-mat-spec').value.trim(), unit: $('#m-mat-unit').value.trim(), type: $('#m-mat-type').value, safetyStock, remark: '' });
  }
  DB.set('mat', mat);
  closeModal(); renderBaseMat(); toast(id ? '物料已更新' : '物料已新增');
}
function delMat(id) {
  if (!confirm('确定删除该物料？')) return;
  DB.set('mat', DB.get('mat').filter(m => m.id !== id));
  renderBaseMat(); toast('物料已删除');
}

/* ================= 6.3 供应商信息（采购入库追溯） ================= */
function renderBaseSupplier() {
  const code = $('#q-sp-code').value.trim(), name = $('#q-sp-name').value.trim();
  const rows = DB.get('supplier').filter(s => (!code || s.code.includes(code)) && (!name || s.name.includes(name)));
  renderTbody('tb-base-supplier', rows, [
    { key: 'code' }, { key: 'name' }, { key: 'contact' }, { key: 'tel' },
    { key: 'type' },
    { render: r => badge(r.status, r.status === '合作中' ? 'b-ok' : 'b-gray') },
    { render: r => `<button class="btn-link" onclick="openSupplierModal('${r.id}')">编辑</button> <button class="btn-link danger" onclick="delSupplier('${r.id}')">删除</button>` }
  ], '暂无供应商数据', 'base-supplier');
  safeCnt('cnt-base-supplier', `共 ${rows.length} 个供应商`);
}
function resetBaseSupplier() { ['#q-sp-code', '#q-sp-name'].forEach(s => $(s).value = ''); renderBaseSupplier(); }

/* 供应商下拉选项（入库单表单用） */
function supplierOptions(sel) {
  return DB.get('supplier').filter(s => s.status === '合作中').map(s => `<option value="${s.id}" data-code="${esc(s.code)}">${esc(s.code)} · ${esc(s.name)}</option>`).join('');
}

function openSupplierModal(id) {
  const s = id ? DB.get('supplier').find(x => x.id === id) : null;
  openModal(`
    <div class="modal-head"><h4><i class="fa-solid ${s ? 'fa-pen-to-square' : 'fa-plus-circle'}"></i>${s ? '编辑供应商' : '新增供应商'}</h4><button class="modal-close" onclick="closeModal()">&times;</button></div>
    <div class="modal-body">
      <div class="form-grid">
        <div class="form-item"><label>供应商编码<em>*</em></label><input class="inp" id="m-sp-code" value="${s ? esc(s.code) : ''}" placeholder="如 SUP001"></div>
        <div class="form-item"><label>供应商名称<em>*</em></label><input class="inp" id="m-sp-name" value="${s ? esc(s.name) : ''}" placeholder="供应商全称"></div>
        <div class="form-item"><label>联系人</label><input class="inp" id="m-sp-contact" value="${s ? esc(s.contact || '') : ''}"></div>
        <div class="form-item"><label>联系电话</label><input class="inp" id="m-sp-tel" value="${s ? esc(s.tel || '') : ''}"></div>
        <div class="form-item"><label>供应类型</label><select class="sel" id="m-sp-type"><option>原材料</option><option>包装材料</option><option>辅料</option></select></div>
        <div class="form-item"><label>状态</label><select class="sel" id="m-sp-status"><option>合作中</option><option>停用</option></select></div>
        <div class="form-item full"><label>地址</label><input class="inp" id="m-sp-addr" value="${s ? esc(s.addr || '') : ''}"></div>
      </div>
    </div>
    <div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveSupplier('${id || ''}')">保存</button></div>`);
  if (s) { $('#m-sp-type').value = s.type; $('#m-sp-status').value = s.status; }
}
function saveSupplier(id) {
  const code = $('#m-sp-code').value.trim(), name = $('#m-sp-name').value.trim();
  if (!code || !name) { toast('请填写供应商编码与名称', false); return; }
  let sp = DB.get('supplier');
  if (sp.some(s => s.code === code && s.id !== id)) { toast('供应商编码已存在', false); return; }
  if (id) {
    sp = sp.map(s => s.id === id ? { ...s, code, name, contact: $('#m-sp-contact').value.trim(), tel: $('#m-sp-tel').value.trim(), type: $('#m-sp-type').value, status: $('#m-sp-status').value, addr: $('#m-sp-addr').value.trim() } : s);
  } else {
    sp.push({ id: uid('SP'), code, name, contact: $('#m-sp-contact').value.trim(), tel: $('#m-sp-tel').value.trim(), type: $('#m-sp-type').value, status: $('#m-sp-status').value, addr: $('#m-sp-addr').value.trim() });
  }
  DB.set('supplier', sp);
  closeModal(); renderBaseSupplier(); toast(id ? '供应商已更新' : '供应商已新增');
}
function delSupplier(id) {
  const inUse = DB.get('sin').some(d => d.supplierId === id);
  if (inUse) { toast('该供应商已被入库单引用，不能删除', false); return; }
  if (!confirm('确定删除该供应商？')) return;
  DB.set('supplier', DB.get('supplier').filter(s => s.id !== id));
  renderBaseSupplier(); toast('供应商已删除');
}

/* ================= 6.4 部门信息 ================= */
function renderBaseDept() {
  const code = $('#q-dept-code').value.trim(), name = $('#q-dept-name').value.trim();
  const rows = DB.get('dept').filter(d => (!code || d.code.includes(code)) && (!name || d.name.includes(name)));
  renderTbody('tb-base-dept', rows, [
    { key: 'code' }, { key: 'name' }, { key: 'manager' }, { key: 'tel' },
    { render: r => `<button class="btn-link" onclick="openDeptModal('${r.id}')">编辑</button> <button class="btn-link danger" onclick="delDept('${r.id}')">删除</button>` }
  ], '暂无部门数据', 'base-dept');
}
function resetBaseDept() { ['#q-dept-code', '#q-dept-name'].forEach(s => $(s).value = ''); renderBaseDept(); }
function openDeptModal(id) {
  const d = id ? DB.get('dept').find(x => x.id === id) : null;
  openModal(`
    <div class="modal-head"><h4><i class="fa-solid ${d ? 'fa-pen-to-square' : 'fa-plus-circle'}"></i>${d ? '编辑部门' : '新增部门'}</h4><button class="modal-close" onclick="closeModal()">&times;</button></div>
    <div class="modal-body">
      <div class="form-grid">
        <div class="form-item"><label>部门编码<em>*</em></label><input class="inp" id="m-dept-code" value="${d ? esc(d.code) : ''}" placeholder="如 51020101"></div>
        <div class="form-item"><label>部门名称<em>*</em></label><input class="inp" id="m-dept-name" value="${d ? esc(d.name) : ''}" placeholder="部门名称"></div>
        <div class="form-item"><label>负责人</label><input class="inp" id="m-dept-manager" value="${d ? esc(d.manager) : ''}"></div>
        <div class="form-item"><label>联系电话</label><input class="inp" id="m-dept-tel" value="${d ? esc(d.tel) : ''}"></div>
      </div>
    </div>
    <div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveDept('${id || ''}')">保存</button></div>`);
}
function saveDept(id) {
  const code = $('#m-dept-code').value.trim(), name = $('#m-dept-name').value.trim();
  if (!code || !name) { toast('请填写部门编码与名称', false); return; }
  let dept = DB.get('dept');
  if (dept.some(d => d.code === code && d.id !== id)) { toast('部门编码已存在', false); return; }
  if (id) {
    dept = dept.map(d => d.id === id ? { ...d, code, name, manager: $('#m-dept-manager').value.trim(), tel: $('#m-dept-tel').value.trim() } : d);
  } else {
    dept.push({ id: uid('DP'), code, name, manager: $('#m-dept-manager').value.trim(), tel: $('#m-dept-tel').value.trim() });
  }
  DB.set('dept', dept);
  closeModal(); renderBaseDept(); toast(id ? '部门已更新' : '部门已新增');
}
function delDept(id) {
  if (!confirm('确定删除该部门？')) return;
  DB.set('dept', DB.get('dept').filter(d => d.id !== id));
  renderBaseDept(); toast('部门已删除');
}

/* ================= 6.5 抽样规则（源自 WMS 抽样方案接口） ================= */
function renderBaseSample() {
  const type = $('#q-sp-type').value, status = $('#q-sp-status').value, kw = $('#q-sp-kw').value.trim();
  const rows = DB.get('samplePlan').filter(r =>
    (!type || r.sampleType === type) &&
    (!status || r.openStatus === status) &&
    (!kw || String(r.startQty).includes(kw) || String(r.endQty).includes(kw))
  );
  renderTbody('tb-base-sample', rows, [
    { key: 'no' },
    { key: 'startQty', cls: 'num', render: r => fmt(r.startQty) },
    { key: 'endQty', cls: 'num', render: r => fmt(r.endQty) },
    { key: 'sampleQty', cls: 'num', render: r => `<b>${fmt(r.sampleQty)}</b>` },
    { render: r => `<span class="muted">${esc(r.sampleType)}</span>` },
    { key: 're', cls: 'num' },
    { key: 'ac', cls: 'num' },
    { render: r => r.openStatus === 'Y' ? badge('有效', 'b-ok') : badge('停用', 'b-danger') },
    { key: 'addWho' }, { key: 'addDate' },
    { render: r => esc(r.notes) === '—' ? '<span class="muted">—</span>' : esc(r.notes) }
  ], '暂无抽样规则', 'base-sample');
}
function resetBaseSample() {
  $('#q-sp-type').value = ''; $('#q-sp-status').value = ''; $('#q-sp-kw').value = '';
  renderBaseSample();
}

/* ================= 6.6 库位信息（基础数据：库存编码/库位类型/库位区域） ================= */
function renderBaseLocation() {
  const code = $('#q-loc-code').value.trim(), type = $('#q-loc-type').value, kw = $('#q-loc-kw').value.trim();
  const rows = DB.get('locations').filter(l =>
    (!code || l.code.includes(code)) && (!type || l.type === type) && (!kw || (l.code + l.type + l.region).includes(kw)));
  renderTbody('tb-base-location', rows, [
    { key: 'code' },
    { render: r => badge(r.type, r.type === '库区' ? 'b-info' : 'b-warn') },
    { key: 'region' },
    { render: r => `<button class="btn-link" onclick="openLocationModal('${r.id}')">编辑</button> <button class="btn-link danger" onclick="delLocation('${r.id}')">删除</button>` }
  ], '暂无库位数据', 'base-location');
  safeCnt('cnt-base-location', `共 ${rows.length} 个库位`);
}
function resetBaseLocation() {
  ['#q-loc-code', '#q-loc-type', '#q-loc-kw'].forEach(s => $(s).value = '');
  renderBaseLocation();
}
function openLocationModal(id) {
  const l = id ? DB.get('locations').find(x => x.id === id) : null;
  const typeOpts = l ? `<option value="${esc(l.type)}" selected>${esc(l.type)}</option>`
    : `<option value="收货暂存库位">收货暂存库位</option><option value="存储库位" selected="selected">存储库位</option><option value="拣货暂存库位">拣货暂存库位</option><option value="库区">库区</option>`;
  openModal(`
    <div class="modal-head"><h4><i class="fa-solid ${l ? 'fa-pen-to-square' : 'fa-plus-circle'}"></i>${l ? '编辑库位' : '新增库位'}</h4><button class="modal-close" onclick="closeModal()">&times;</button></div>` +
    `<div class="modal-body"><div class="form-grid">
      <div class="form-item full"><label><span class="muted">库存编码 <em>*</em></span></label><input class="inp" id="m-loc-code" value="${l ? esc(l.code) : ''}" placeholder="如 LK1001"></div>
      <div class="form-item"><label><span class="muted">库位类型</span></label><select class="sel" id="m-loc-type">${typeOpts}</select></div>
      <div class="form-item"><label><span class="muted">库位区域说明</span></label><input class="inp" id="m-loc-region" value="${l ? esc(l.region) : ''}" placeholder="如 收货暂存区 STAGE"></div>
    </div></div>` +
    `<div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveLocation('${id || ''}')">保存</button></div>`);
  if (l) $('#m-loc-type').value = l.type;
}
function saveLocation(id) {
  const code = $('#m-loc-code').value.trim(), type = $('#m-loc-type').value, region = $('#m-loc-region').value.trim();
  if (!code) { toast('请填写库存编码', false); return; }
  let loc = DB.get('locations');
  if (loc.some(l => l.code === code && l.id !== id)) { toast('库位编码已存在', false); return; }
  if (id) loc = loc.map(l => l.id === id ? { ...l, type, region } : l);
  else loc.push({ id: uid('LK'), code, type, region });
  DB.set('locations', loc);
  closeModal(); renderBaseLocation(); toast(id ? '库位已更新' : '库位已新增');
}
function delLocation(id) {
  if (!confirm('确定删除该库位？已有单据引用的库位删除后需同步调整。')) return;
  DB.set('locations', DB.get('locations').filter(l => l.id !== id));
  renderBaseLocation(); toast('库位已删除');
}


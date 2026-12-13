/**
 * 材料仓 · 基础设置：IQC 检测模板（复刻 ERP 接口 IQCDetectionList + IQCDetectionDetailList 结构）
 * 数据：iqcTemplate（检测模板列表）、iqcTemplateDetail（按 sku 的检测明细）
 * 复刻点：
 *  - 检测模板列表：表单（说明/规格/图号/货品/货品分类）+ 列表（料号/货品分类/说明/规格/图号/创建人/创建时间/修改人/修改时间）
 *    + 筛选（说明/规格/图号/货品/货品分类）+ 新增 + 明细（点击弹明细弹窗）/ 编辑 / 删除
 *  - 明细弹窗：主表信息（货品/图号/说明/货品分类/规格型号禁用，检测模板选择 + 选择模板/删除模板）+ 检测明细表（检测类型/检验行号/项目及要求/标准要求/判定结果/记录数/抽样类型/公差+/公差-）
 *    + 保存质检结果表单（抽检数量/抽检类型/接收量/AC/Re/检验结果 + 选择模板/提交审核）
 * 依赖：js/wms-data.js、js/wms-app.js
 */

/* 检测类型（接口 detectiontype：1外观 2标志结构 3尺寸检查 4功能安全性 5试验 6组装） */
const DETECTION_TYPES = { 1: '外观', 2: '标志结构', 3: '尺寸检查', 4: '功能安全性', 5: '试验', 6: '组装' };
/* 货品分类（接口 skutype：1=A 2=B） */
const SKU_TYPE = { 1: 'A', 2: 'B' };

/* ================= 检测模板列表 ================= */
function renderDetection() {
  const descr = $('#q-dt-descr').value.trim(), proc = $('#q-dt-proc').value.trim(), drawing = $('#q-dt-drawing').value.trim();
  const sku = $('#q-dt-sku').value.trim(), skutype = $('#q-dt-skutype').value;
  const rows = DB.get('iqcTemplate').filter(t =>
    (!descr || t.descr.includes(descr)) && (!proc || t.process_code.includes(proc)) && (!drawing || t.drawing_no.includes(drawing))
    && (!sku || t.sku.includes(sku)) && (!skutype || String(t.skutype) === skutype));
  renderTbody('tb-detection', rows, [
    { key: 'sku' },
    { key: 'skutype', render: r => `${esc(SKU_TYPE[Number(r.skutype)] || r.skutype)}` },
    { key: 'descr' },
    { key: 'process_code' },
    { key: 'drawing_no' },
    { key: 'addwho' },
    { key: 'adddate' },
    { key: 'editwho', render: r => r.editwho || '—' },
    { key: 'editdate', render: r => r.editdate || '—' },
    { render: r => `<button class="btn-link" onclick="openDetectionDetail('${r.id}')">明细</button>
      <button class="btn-link" onclick="openDetectionModal('${r.id}')">编辑</button>
      <button class="btn-link danger" onclick="delDetection('${r.id}')">删除</button>` }
  ], '暂无检测模板数据', 'detection');
  safeCnt('cnt-detection', `共 ${rows.length} 个检测模板`);
}
function resetDetection() { ['#q-dt-descr', '#q-dt-proc', '#q-dt-drawing', '#q-dt-sku', '#q-dt-skutype'].forEach(s => $(s).value = ''); renderDetection(); }

/* ================= 检测模板表单（新增/编辑） ================= */
function openDetectionModal(id) {
  const t = id ? DB.get('iqcTemplate').find(x => x.id === id) : null;
  openModal(`
    <div class="modal-head"><h4><i class="fa-solid ${t ? 'fa-pen-to-square' : 'fa-plus-circle'}"></i>${t ? '编辑检测模板' : '新增检测模板'}</h4><button class="modal-close" onclick="closeModal()">&times;</button></div>
    <div class="modal-body">
      <div class="form-grid">
        <div class="form-item"><label>料号<em>*</em></label><input class="inp" id="m-dt-sku" value="${t ? esc(t.sku) : ''}" placeholder="如 301100100000114"></div>
        <div class="form-item"><label>货品分类<em>*</em></label><select class="sel" id="m-dt-skutype"><option value="">请选择</option>${Object.entries(SKU_TYPE).map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select></div>
        <div class="form-item"><label>说明<em>*</em></label><input class="inp" id="m-dt-descr" value="${t ? esc(t.descr) : ''}" placeholder="检测标准说明"></div>
        <div class="form-item"><label>规格</label><input class="inp" id="m-dt-proc" value="${t ? esc(t.process_code) : ''}" placeholder="规格型号"></div>
        <div class="form-item"><label>图号</label><input class="inp" id="m-dt-drawing" value="${t ? esc(t.drawing_no) : ''}" placeholder="图号"></div>
        <div class="form-item"><label>创建人</label><input class="inp" id="m-dt-who" value="${t ? esc(t.addwho) : 'admin'}"></div>
        <div class="form-item"><label>创建时间</label><input class="inp" id="m-dt-date" type="date" value="${t ? esc(t.adddate) : today()}"></div>
      </div>
    </div>
    <div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">取消</button><button class="btn btn-primary" onclick="saveDetection('${id || ''}')">保存</button></div>`);
}
function saveDetection(id) {
  const sku = $('#m-dt-sku').value.trim(), skutype = $('#m-dt-skutype').value, descr = $('#m-dt-descr').value.trim(), proc = $('#m-dt-proc').value.trim(), drawing = $('#m-dt-drawing').value.trim(), who = $('#m-dt-who').value.trim() || 'admin', date = $('#m-dt-date').value || today();
  if (!sku || !descr) { toast('请填写料号与说明', false); return; }
  let ts = DB.get('iqcTemplate');
  if (ts.some(x => x.sku === sku && x.id !== id)) { toast('料号已存在检测模板', false); return; }
  if (id) {
    ts = ts.map(x => x.id === id ? { ...x, skutype, descr, process_code: proc, drawing_no: drawing, addwho: who, adddate: date, editwho: who, editdate: date } : x);
  } else {
    ts.push({ id: uid('TP'), sku, skutype, descr, process_code: proc, drawing_no: drawing, addwho: who, adddate: date, editwho: '—', editdate: '' });
  }
  DB.set('iqcTemplate', ts);
  closeModal(); renderDetection(); toast(id ? '检测模板已更新' : `检测模板（${sku}）已新增`);
}
function delDetection(id) {
  if (!confirm('确定删除该检测模板？')) return;
  DB.set('iqcTemplate', DB.get('iqcTemplate').filter(x => x.id !== id));
  renderDetection(); toast('检测模板已删除');
}

/* ================= 检测明细弹窗（按 sku，复刻 IQCDetectionDetailList?sku=） ================= */
function detectionDetailOf(sku) { return DB.get('iqcTemplateDetail').filter(d => String(d.sku) === sku); }

/* 匹配 sku 对应的检测模板，取主表展示字段（接口禁用字段） */
function detectMasterOf(sku) {
  const tpl = DB.get('iqcTemplate').find(x => String(x.sku) === sku);
  return tpl || null;
}
function openDetectionDetail(sku) {
  const rows = detectionDetailOf(sku);
  const tpl = detectMasterOf(sku);
  const skName = tpl ? SKU_TYPE[Number(tpl.skutype)] || tpl.skutype : '';
  const detCls = r => r.result === '合格' ? 'b-ok' : r.result === '不合格' ? 'b-danger' : 'b-warn';
  openModal(`
    <div class="modal-head"><h4><i class="fa-solid fa-file-lines"></i>检测模板明细 · ${esc(sku)}</h4><button class="modal-close" onclick="closeModal()">&times;</button></div>
    <div class="modal-body">
      <!-- 主表信息（接口禁用字段） -->
      <div style="margin-bottom:12px"><span style="font-size:12.5px;font-weight:600;color:var(--text-2);margin-bottom:6px">主表信息</span></div>
      <div class="form-grid" style="margin-bottom:12px">
        <div class="form-item"><label>货品</label><div style="font-size:13.5px;font-weight:600;padding-top:6px"><input type="text" name="sku" id="dt-sku" value="${esc(sku)}" disabled style="width:100%;height:30px"></div></div>
        <div class="form-item"><label>图号</label><div style="font-size:13.5px;font-weight:600;padding-top:6px"><input type="text" name="drawing_no" id="dt-drawing" value="${tpl ? esc(tpl.drawing_no) : esc(sku)}" disabled style="width:100%;height:30px"></div></div>
        <div class="form-item"><label>说明</label><div style="font-size:13.5px;font-weight:600;padding-top:6px"><input type="text" name="descr" id="dt-descr" value="${tpl ? esc(tpl.descr) : esc(sku)}" disabled style="width:100%;height:30px"></div></div>
        <div class="form-item"><label>货品分类</label><div style="font-size:13.5px;font-weight:600;padding-top:6px"><input type="text" name="skutype" id="dt-skutype" value="${skName}" disabled style="width:100%;height:30px"></div></div>
        <div class="form-item"><label>规格型号</label><div style="font-size:13.5px;font-weight:600;padding-top:6px"><input type="text" name="process_code" id="dt-process" value="${tpl ? esc(tpl.process_code) : esc(sku)}" disabled style="width:100%;height:30px"></div></div>
        <div class="form-item"><label>检测模板</label><select class="sel" id="dt-module"><option value="">请选择</option>${DB.get('iqcTemplate').map(t => `<option value="${esc(t.id)}" ${String(t.sku) === sku ? 'selected' : ''}>${esc(t.descr)}</option>`).join('')}</select></div>
        <div class="form-item"><label></label><div style="display:flex;gap:8px">
          <button class="btn btn-sm" id="dt-update" onclick="onDetectionSelect()">选择模板</button>
          <button class="btn btn-sm danger" id="dt-reelect" onclick="onDetectionDeleteTemplate()">删除模板</button>
        </div></div>
      </div>

      <!-- 检测明细 -->
      <div style="margin-bottom:12px"><span style="font-size:12.5px;font-weight:600;color:var(--text-2);margin-bottom:6px">检测明细</span></div>
      <div class="toolbar" style="margin-bottom:10px">
        <div class="field"><label>检测类型</label><select class="sel" id="dt-dttype"><option value="">所有类型</option>${Object.entries(DETECTION_TYPES).map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select></div>
        <button class="btn btn-ghost" onclick="resetDetectionDetail(${esc(sku)})">重置</button>
        <div class="spacer"></div>
        <span class="hint" style="font-size:11px">保存后更新判定结果（复刻接口保存质检结果流程）</span>
      </div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr>
        <th style="width:130px">检验行号</th>
        <th style="width:140px">项目及要求</th>
        <th style="width:170px">标准要求</th>
        <th style="width:100px">判定结果</th>
        <th style="width:90px">记录数</th>
        <th style="width:120px">抽样类型</th>
        <th style="width:80px">公差+</th>
        <th style="width:80px">公差-</th>
        <th style="width:150px">操作</th>
      </tr></thead><tbody id="dt-detail-tbody"></tbody></table></div>

      <!-- 保存质检结果表单 -->
      <div style="margin-top:14px">
        <div class="form-grid" style="margin-bottom:10px">
          <div class="form-item"><label>抽检数量</label><input class="inp" id="dt-sampleqty" placeholder="抽检数量"></div>
          <div class="form-item"><label>抽检类型</label><select class="sel" id="dt-sampletype"><option value="">请选择</option>${Object.entries(DETECTION_TYPES).map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select></div>
          <div class="form-item"><label>接收量</label><input class="inp" id="dt-receiveqty" placeholder="接收量"></div>
          <div class="form-item"><label>AC</label><input class="inp" id="dt-ac" placeholder="AC"></div>
          <div class="form-item"><label>Re</label><input class="inp" id="dt-re" placeholder="Re"></div>
          <div class="form-item"><label>检验结果</label><select class="sel" id="dt-checkresult"><option value="">请选择</option><option>合格</option><option>不合格</option></select></div>
        </div>
        <div style="display:flex;gap:8px">
          <button class="btn btn-primary" onclick="saveDetectionResult(${esc(sku)})">保存质检结果</button>
          <button class="btn btn-success" onclick="commitDetectionResult(${esc(sku)})">提交审核</button>
        </div>
      </div>
    </div>
    <div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">关闭</button></div>`, 'wide');

  if (!rows.length) {
    const tb = $('#dt-detail-tbody');
    tb.innerHTML = `<tr><td colspan="9"><div class="empty"><i class="fa-solid fa-inbox"></i>该 sku 暂未配置检测明细</div></td></tr>`;
  } else {
    tb.innerHTML = rows.map(r => `<tr>
      <td>${esc(r.detectionline)}</td>
      <td>${esc(r.demand)}</td>
      <td>${esc(r.detectiondesc)}</td>
      <td>${r.result ? badge(r.result, detCls(r)) : '—'}</td>
      <td class="num">${esc(r.recordnumber)}</td>
      <td>${esc(DETECTION_TYPES[Number(r.detectiontype)] || r.detectiontype)}</td>
      <td>${esc(r.tolerance01)}</td>
      <td>${esc(r.tolerance02)}</td>
      <td><button class="btn-link" onclick="openDetectionDetail(${esc(sku)})">明细</button> <button class="btn-link danger" onclick="delDetectionDetail(${esc(sku)}, '${r.id}')">删除</button></td>
    </tr>`).join('');
  }
}
function resetDetectionDetail(sku) { $('#dt-dttype').value = ''; openDetectionDetail(sku); }

/* 保存质检结果：更新首条明细判定结果（演示流程，接口端点本环境不可用） */
function saveDetectionResult(sku) {
  const sampleqty = $('#dt-sampleqty').value, sampletype = $('#dt-sampletype').value, ac = $('#dt-ac').value, re = $('#dt-re').value, checkresult = $('#dt-checkresult').value;
  if (!sampleqty || !sampletype || !ac || !re || !checkresult) { toast('抽检数量/抽检类型/AC/Re/检验结果均不能为空', false); return; }
  const d = detectionDetailOf(sku)[0];
  if (!d) { toast('该 sku 无检测明细', false); return; }
  d.result = checkresult; d.recordnumber = Number(sampleqty) || 0;
  DB.set('iqcTemplateDetail', DB.get('iqcTemplateDetail'));
  openDetectionDetail(sku);
  toast(`检测结果已保存：${checkresult} · 抽检 ${sampleqty}`);
}
function commitDetectionResult(sku) {
  toast('提交审核（接口端点本环境不可用，演示提交流程）');
}
function delDetectionDetail(sku, id) {
  if (!confirm('确定删除该检测明细？')) return;
  DB.set('iqcTemplateDetail', DB.get('iqcTemplateDetail').filter(d => String(d.sku) !== sku || d.id !== id));
  openDetectionDetail(sku);
  toast('检测明细已删除');
}

/* 主表「选择模板」：绑定当前 sku 明细的模板（演示） */
function onDetectionSelect() {
  const module = $('#dt-module').value;
  if (!module) { toast('请先选择检测模板', false); return; }
  const tpl = DB.get('iqcTemplate').find(x => x.id === module);
  toast(`已选择模板：${tpl ? tpl.descr : module}（${tpl ? tpl.sku : module}）`);
}
/* 主表「删除模板」：删除对应的检测模板 */
function onDetectionDeleteTemplate() {
  const module = $('#dt-module').value;
  if (!module) return;
  const tpl = DB.get('iqcTemplate').find(x => x.id === module);
  if (!tpl) return;
  if (!confirm(`确定删除检测模板 ${tpl.sku}？`)) return;
  DB.set('iqcTemplate', DB.get('iqcTemplate').filter(x => x.id !== module));
  renderDetection();
  toast('检测模板已删除');
}

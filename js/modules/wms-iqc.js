/**
 * 材料仓 · 质量检验：来料检验 IQC（复刻 QMS 质量系统「质量检验 → 来料检验 IQC」单文件演示）
 * 数据：iqcTask（由 IQC 质检记录 RAW_IQC 生成，100 条）
 * 复刻点：
 *  - 任务清单：搜索 / 状态 / 日期区间筛选 + 分页 + 批量合格 / 批量不合格
 *  - 检验报告：提交后仅可查看、不允许变更（与线上一致）
 * 依赖：js/wms-data.js、js/wms-app.js（renderTbody/badge/openModal/toast/addLog/renderPagination 等工具）
 */

/* 当前页勾选的 IQC 任务 id（页面级选择，随页面重渲染保留） */
let iqcSel = {};
function toggleIqcSel(id) { iqcSel[id] = !iqcSel[id]; }
function iqcTaskSubmit(id) { return DB.get('iqcTask').find(t => t.id === id)?.reportStatus === 'submitted'; }

/* ================= 4.5 来料检验 IQC ================= */
function renderIqcTask() {
  const no = $('#q-iqc-search').value.trim(), status = $('#q-iqc-status').value;
  const dStart = $('#q-iqc-date-s').value, dEnd = $('#q-iqc-date-e').value;
  let rows = DB.get('iqcTask');
  if (no) rows = rows.filter(r => [r.taskNo, r.materialCode, r.materialName, r.batchNo].some(v => String(v ?? '').toLowerCase().includes(no.toLowerCase())));
  if (status) rows = rows.filter(r => r.status === status);
  if (dStart || dEnd) rows = rows.filter(r => r.inspectDate >= dStart && r.inspectDate <= dEnd);
  renderTbody('tb-iqc-task', rows, [
    { key: 'taskNo' },
    { render: r => {
      const report = r.reportStatus === 'draft'
        ? `<button class="btn-link" onclick="openIqcReport('${r.id}')"><i class="fa-solid fa-pen" style="margin-right:4px"></i>填写报告</button>` + `<span class="tag-draft" style="margin-left:4px"><i class="fa-solid fa-circle"></i>草稿</span>`
        : `<button class="btn-link" onclick="openIqcReport('${r.id}')"><i class="fa-solid fa-eye" style="margin-right:4px"></i>查看报告</button>`;
      return report;
    } },
    { key: 'materialCode' },
    { key: 'materialName' },
    { key: 'supplierName' },
    { key: 'deliveryNoteNo' },
    { key: 'lineNumber' },
    { key: 'batchNo' },
    { key: 'lotSize', cls: 'num', render: r => fmt(r.lotSize) },
    { key: 'sampleSize', cls: 'num', render: r => fmt(r.sampleSize) },
    { render: r => badge(r.status, r.status === '已完成' ? 'b-ok' : 'b-warn') },
    { render: r => r.result ? badge(r.result, r.result === '合格' ? 'b-ok' : 'b-danger') : '—' },
    { key: 'disposition', render: r => esc(r.disposition) || '—' },
    { key: 'inspector' },
    { key: 'inspectDate' },
    { render: r => `<button class="btn-link" onclick="openIqcReport('${r.id}')">详情</button>` }
  ], '暂无来料检验任务', 'iqc-task');
  safeCnt('cnt-iqc-task', `共 ${rows.length} 条来料检验任务`);
}
function resetIqcTask() { ['#q-iqc-search', '#q-iqc-status'].forEach(s => $(s).value = ''); ['#q-iqc-date-s', '#q-iqc-date-e'].forEach(s => $(s).value = ''); renderIqcTask(); }

/* 批量合格 / 批量不合格：已提交报告（reportStatus=submitted）的任务不允许变更 */
function batchPass() {
  const ids = Object.keys(iqcSel);
  if (!ids.length) { toast('请先勾选要处理的任务', false); return; }
  const submitted = ids.filter(id => iqcTaskSubmit(id));
  const editable = ids.length - submitted.length;
  if (!editable) { toast('所选任务均已提交检验报告，不允许变更', false); return; }
  const tasks = DB.get('iqcTask');
  tasks = tasks.map(t => {
    if (ids.includes(t.id) && !iqcTaskSubmit(t.id)) {
      t.status = '已完成';
      t.result = t.result === '合格' ? '合格' : '不合格';
      t.disposition = t.result === '合格' ? '合格' : '不合格处理';
      t.reportStatus = 'submitted';
    }
    return t;
  });
  DB.set('iqcTask', tasks);
  const tag = editable > 0 ? `（已更新 ${editable} 项，跳过 ${submitted.length} 条已提交报告）` : '';
  addLog('IQC', ids.join(','), `批量${editable ? '合格' : ''} · ${ids.length} 项${tag}`);
  toast(`批量操作成功${tag}`);
  renderIqcTask(); iqcSel = {};
}
function batchFail() {
  const ids = Object.keys(iqcSel);
  if (!ids.length) { toast('请先勾选要处理的任务', false); return; }
  const submitted = ids.filter(id => iqcTaskSubmit(id));
  const editable = ids.length - submitted.length;
  if (!editable) { toast('所选任务均已提交检验报告，不允许变更', false); return; }
  const tasks = DB.get('iqcTask');
  tasks = tasks.map(t => {
    if (ids.includes(t.id) && !iqcTaskSubmit(t.id)) {
      t.status = '已完成';
      t.result = '不合格';
      t.disposition = '不合格处理';
      t.reportStatus = 'submitted';
    }
    return t;
  });
  DB.set('iqcTask', tasks);
  const tag = editable > 0 ? `（已更新 ${editable} 项，跳过 ${submitted.length} 条已提交报告）` : '';
  addLog('IQC', ids.join(','), `批量不合格 · ${ids.length} 项${tag}`);
  toast(`批量不合格成功${tag}`);
  renderIqcTask(); iqcSel = {};
}

/* 检验报告查看（提交后只读，与线上一致） */
function openIqcReport(id) {
  const t = DB.get('iqcTask').find(x => x.id === id);
  if (!t) return;
  const badgeCls = t.result === '合格' ? 'b-ok' : t.result === '不合格' ? 'b-danger' : 'b-warn';
  openModal(`
    <div class="modal-head"><h4><i class="fa-solid fa-clipboard-check"></i>检验报告 · ${esc(t.taskNo)}</h4><button class="modal-close" onclick="closeModal()">&times;</button></div>
    <div class="modal-body">
      <div class="form-grid" style="margin-bottom:16px">
        <div class="form-item"><label>任务编号</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(t.taskNo)}</div></div>
        <div class="form-item"><label>物料编码</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(t.materialCode)}</div></div>
        <div class="form-item"><label>物料名称</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(t.materialName)}</div></div>
        <div class="form-item"><label>供应商</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(t.supplierName || '—')}</div></div>
        <div class="form-item"><label>批次号</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(t.batchNo)}</div></div>
        <div class="form-item"><label>批量</label><div style="font-size:13.5px;font-weight:600;padding-top:6px"><b>${esc(t.lotSize)}</b></div></div>
        <div class="form-item"><label>抽样数</label><div style="font-size:13.5px;font-weight:600;padding-top:6px"><b>${esc(t.sampleSize)}</b></div></div>
        <div class="form-item"><label>检验员</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(t.inspector || '—')}</div></div>
        <div class="form-item"><label>检验日期</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(t.inspectDate)}</div></div>
        <div class="form-item"><label>状态</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${badge(t.status, t.status === '已完成' ? 'b-ok' : 'b-warn')}</div></div>
        <div class="form-item"><label>检验结果</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${badge(t.result, badgeCls)}</div></div>
        <div class="form-item"><label>处置方式</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${esc(t.disposition) || '—'}</div></div>
        <div class="form-item"><label>检验报告</label><div style="font-size:13.5px;font-weight:600;padding-top:6px">${t.reportStatus === 'submitted' ? '已提交' : '草稿'}</div></div>
      </div>
      <p class="hint" style="margin-top:10px">检验结果提交后仅可查看、不允许变更；复刻自 QMS 来料检验报告查看页。</p>
    </div>
    <div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">关闭</button></div>`, 'wide');
}

/* WMS 冒烟测试：DOM stub 环境跑 seed + 各页渲染函数 */
const fs = require('fs'), path = require('path'), vm = require('vm');

/* ---- 通用 DOM stub ---- */
function stubEl() {
  const el = {
    innerHTML: '', textContent: '', value: '', className: '', style: {}, dataset: {},
    children: [], options: [], selectedOptions: [],
    classList: { add() {}, remove() {}, toggle() {} },
    addEventListener() {}, appendChild(c) { this.children.push(c); },
    querySelector() { return stubEl(); },
    querySelectorAll() { return []; },
    remove() {},
  };
  return el;
}
const els = {};
const document = {
  querySelector(s) { if (!els[s]) els[s] = stubEl(); return els[s]; },
  querySelectorAll(sel) {
    /* 模拟 buildNav 生成的节点，避免 go() 中索引 undefined */
    if (sel === '.nav-group') return [stubEl(), stubEl(), stubEl(), stubEl(), stubEl(), stubEl(), stubEl(), stubEl()];
    if (sel === '.nav-item') return [stubEl(), stubEl(), stubEl(), stubEl(), stubEl(), stubEl(), stubEl(), stubEl(), stubEl(), stubEl(), stubEl(), stubEl(), stubEl(), stubEl(), stubEl(), stubEl()];
    if (sel === '.page') return [stubEl(), stubEl(), stubEl(), stubEl(), stubEl(), stubEl(), stubEl(), stubEl(), stubEl(), stubEl(), stubEl(), stubEl(), stubEl(), stubEl(), stubEl(), stubEl(), stubEl(), stubEl()];
    return [];
  },
  addEventListener() {},
  createElement() { return stubEl(); },
};
const sandbox = {
  document, window: { scrollTo() {} },
  localStorage: { _m: {}, getItem(k) { return this._m[k] ?? null; }, setItem(k, v) { this._m[k] = String(v); }, removeItem(k) { delete this._m[k]; } },
  console, Date, Math, JSON, Set, Map, Object, Array, String, Number, Boolean, RegExp, Error,
  setTimeout: () => {}, clearTimeout: () => {},
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

/* ---- 按页面加载顺序执行脚本 ---- */
const files = [
  'js/wms-data.js',
  'js/modules/wms-dashboard.js',
  'js/modules/wms-wo.js',
  'js/modules/wms-issue.js',
  'js/modules/wms-stock.js',
  'js/modules/wms-inout.js',
  'js/modules/wms-base.js',
  'js/modules/wms-detection.js',
  'js/modules/wms-stocktake.js',
  'js/modules/wms-qc.js',
  'js/modules/wms-transfer.js',
  'js/modules/wms-iqc.js',
  'js/modules/wms-allot.js',
  'js/modules/wms-log.js',
  'js/wms-app.js',
];
for (const f of files) {
  const code = fs.readFileSync(path.join(__dirname, f), 'utf8');
  try { vm.runInContext(code, sandbox, { filename: f }); console.log('loaded:', f); }
  catch (e) { console.error('LOAD FAIL:', f, e.message, '\n', e.stack); process.exit(1); }
}

/* ---- 断言 ---- */
const assert = (cond, msg) => { if (!cond) { console.error('ASSERT FAIL:', msg); process.exit(1); } console.log('PASS:', msg); };

/* const 声明（DB）不在 globalThis 上，需在上下文内导出 */
vm.runInContext('globalThis.__DB = DB;', sandbox);
const DB = sandbox.__DB;
sandbox.seed();
assert(DB.get('batch').length > 0, `seed 批次库存 ${DB.get('batch').length} 条`);
assert(DB.get('batch').every(b => b.expiryDate), '所有批次含效期 expiryDate');
assert(DB.get('mat').every(m => typeof m.safetyStock === 'number'), '所有物料含安全库存 safetyStock');
assert(DB.get('log').length > 0, `seed 操作日志 ${DB.get('log').length} 条`);
assert(DB.get('stocktake').length === 0 && DB.get('transfer').length === 0, '盘点/调拨初始为空');
/* 供应商：8 个主数据 + IQC 接口 4 家（去重后）+ 采购入库挂供应商 + 退料入库不挂 */
assert(DB.get('supplier').length === 12, `seed 供应商 ${DB.get('supplier').length} 个（含 IQC 接口补充）`);
assert(DB.get('supplier').some(s => s.code === '02.0017' && s.name === '广东万和热能科技有限公司'), 'IQC 接口供应商已补充（02.0017）');
assert(DB.get('mat').some(m => m.no === '301238014' && m.name === '进气连接管组件'), 'IQC 接口物料已补充（301238014）');
/* 新业务数据种子：库位 + 待检/上架任务 + 出厂单（演示） */
assert(DB.get('locations').length >= 6, `seed 库位 ${DB.get('locations').length} 个`);
assert(DB.get('qcTask').length >= 2 && DB.get('locateTask').length >= 1, 'seed 待检任务/上架任务演示数据存在');
assert(DB.get('factory').length >= 1 && DB.get('factory')[0].status === '待放行', 'seed 出厂单演示数据（待放行）存在');
assert(DB.get('iqcTask').length >= 100 && DB.get('iqcTask').every(t => t.status === '已完成' && t.reportStatus === 'submitted'), 'seed 来料检验 IQC 任务 100 条（已完成/已提交报告）存在');
assert(DB.get('allot').length >= 30, `seed 调拨单（AllotLjcList schema）${DB.get('allot').length} 条`);
assert(DB.get('allot').every(a => ['0', '1', '2'].includes(String(a.status)) && a.statusdesc === (a.status === 0 ? '未推送' : a.status === 1 ? '成功' : '失败')), 'seed 调拨单 status/statusdesc 匹配接口 schema');
assert(DB.get('allot').every(a => a.fromLoc && a.toLoc && typeof a.qty === 'number' && a.allotdate), 'seed 调拨单含 fromLoc/toLoc/qty/allotdate 字段');
assert(DB.get('iqcTemplate').length >= 20, `seed 检测模板 ${DB.get('iqcTemplate').length} 个（接口 IQCDetectionList schema）`);
assert(DB.get('iqcTemplate').every(t => ['1', '2', '3', '4'].includes(String(t.skutype)) && t.descr && t.drawing_no), 'seed 检测模板含 skutype/descr/drawing_no 字段');
assert(DB.get('iqcTemplateDetail').length >= 5 && DB.get('iqcTemplateDetail').every(d => typeof d.detectiontype === 'number' && d.demand && d.detectiondesc), 'seed 检测明细（按 sku）字段齐全');
const buyIn = DB.get('sin').filter(s => s.type === '采购入库');
assert(buyIn.length === 2 && buyIn.every(s => s.supplierName), '采购入库单全部挂供应商');
assert(DB.get('sin').filter(s => s.type === '退料入库').every(s => !s.supplierName), '退料入库不挂供应商');

/* 渲染函数冒烟 */
sandbox.renderStockBatch();
sandbox.renderStockSummary();
sandbox.renderDashboard();
sandbox.renderStockIn();
sandbox.renderStockOut();
sandbox.renderStocktake();
sandbox.renderTransfer();
sandbox.renderLog();
sandbox.renderBaseMat();
sandbox.renderBaseSupplier();
sandbox.renderBaseLocation();
sandbox.renderDetection();
sandbox.renderQcTask();
sandbox.renderLocateTask();
sandbox.renderFactory();
sandbox.renderIqcTask();
sandbox.renderAllotForm();
console.log('PASS: 全部渲染函数执行无异常');

/* 效期状态计算 */
const st = sandbox.expiryStatus('2020-01-01');
assert(st.t === '已过期' && st.cls === 'b-danger', '效期状态：已过期');
const st2 = sandbox.expiryStatus('2099-01-01');
assert(st2.t === '正常', '效期状态：正常');

/* 调拨流程：创建（存储地点调拨）→ 确认 → 回传失败 → 重传 */
const batch0 = DB.get('batch');
const before = batch0.find(b => b.qty > 0);
sandbox.openTransferModal = null; // 弹窗函数依赖 DOM，跳过；直接构造数据验证 confirmTransfer/重传逻辑
const fromLoc = before.storage, toLoc = 'X9999';
const fname = sandbox.strongholdMap()[fromLoc] || fromLoc;
const tf = [{ id: 'TF1', no: 'DB-TEST', fromLoc, fromLocName: fromLoc + ' ' + fname, toLoc, toLocName: 'X9999 测试存储地点', status: '待回传', person: 'test', date: '2026-12-12', items: [{ batchId: before.id, matNo: before.matNo, matName: before.matName, batchNo: before.batchNo, qty: 5 }] }];
DB.set('transfer', tf);
sandbox.confirmTransfer('TF1');
const after = DB.get('batch');
const src = after.find(b => b.id === before.id);
const dst = after.find(b => b.matNo === before.matNo && b.batchNo === before.batchNo && b.storage === toLoc);
assert(src && src.qty === before.qty - 5, `调拨后源仓扣减：${before.qty} → ${src.qty}`);
assert(dst && dst.qty === 5, `调拨后目标存储地点新增批次 qty=5`);
assert(DB.get('transfer').find(t => t.id === 'TF1').status === '已调拨', '调拨单状态 → 已调拨');
assert(DB.get('transfer').find(t => t.id === 'TF1').fromLoc === fromLoc, '调拨单原存储地点 = 源批次存储地点');
assert(DB.get('log').some(l => l.action === '调拨'), '调拨操作已写入日志');
/* 回传失败 → 重传：状态恢复待回传 */
const tf2 = { id: 'TF2', no: 'DB-TEST', fromLoc, fromLocName: fromLoc + ' ' + fname, toLoc, toLocName: 'X9999 测试存储地点', status: '回传失败', person: 'test', date: '2026-12-12', items: [{ batchId: before.id, matNo: before.matNo, matName: before.matName, batchNo: before.batchNo, qty: 5 }] };
DB.set('transfer', [...DB.get('transfer'), tf2]);
sandbox.retryTransfer('TF2');
assert(DB.get('transfer').find(t => t.id === 'TF2').status === '待回传', '回传失败 → 重传状态恢复为待回传');
assert(DB.get('log').some(l => l.action === '调拨回传'), '重传操作已写入日志');

/* 盘点流程：stub $$('.st-actual') 返回实盘输入框（值 = 账面 + 3） */
const _qsaAll = document.querySelectorAll.bind(document);
const bt = DB.get('batch')[0];
document.querySelectorAll = (sel) => sel === '.st-actual' ? [{ value: String(bt.qty + 3) }] : _qsaAll(sel);
const stDoc = { id: 'ST1', no: 'PD-TEST', type: '抽盘', date: '2026-12-12', person: 'test', status: '待盘点', items: [{ batchId: bt.id, matNo: bt.matNo, matName: bt.matName, batchNo: bt.batchNo, bookQty: bt.qty, actualQty: null, diff: null }] };
DB.set('stocktake', [stDoc]);
sandbox.confirmStocktake('ST1');
const bta = DB.get('batch').find(b => b.id === bt.id);
assert(bta.qty === bt.qty + 3, `盘点调账：批次 ${bt.qty} → ${bta.qty}`);
assert(DB.get('stocktake').find(s => s.id === 'ST1').status === '已完成', '盘点单状态 → 已完成');
assert(DB.get('stocktake').find(s => s.id === 'ST1').items[0].diff === 3, '盘点差异 = 实盘 - 账面 = 3');
assert(DB.get('log').some(l => l.action === '盘点'), '盘点操作已写入日志');

console.log('\n=== 全部冒烟测试通过 ===');

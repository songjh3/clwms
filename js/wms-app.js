/**
 * WmsApp — 材料仓应用核心：工具函数、侧边栏导航、页面路由、弹窗组件、初始化
 * 依赖：js/wms-data.js（WmsData/seed）、js/modules/wms-*.js（各页渲染函数）
 * 必须在所有模块文件之后加载
 */
/* ================= 工具 ================= */
const $  = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = n => Number(n || 0).toLocaleString('zh-CN');
const today = () => new Date().toISOString().slice(0, 10);
const nowTime = () => { const d = new Date(); const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };
const uid = p => p + Date.now().toString().slice(-6) + Math.floor(Math.random() * 90 + 10);

function toast(msg, ok = true) {
  $('#toastMsg').textContent = msg;
  $('#toast i').className = 'fa-solid ' + (ok ? 'fa-circle-check ok' : 'fa-circle-xmark err');
  $('#toast').classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => $('#toast').classList.remove('show'), 2200);
}

/* ================= 菜单与路由 ================= */
const MENUS = [
  { group: '工作台', icon: 'fa-chart-pie', pages: [
    { id: 'dashboard', name: '经营工作台', icon: 'fa-gauge-high' }
  ]},
  { group: '工单管理', icon: 'fa-file-lines', pages: [
    { id: 'wo-query',   name: '工单查询',   icon: 'fa-magnifying-glass' },
    { id: 'wo-bom',     name: '工单BOM',    icon: 'fa-list-tree' },
    { id: 'wo-issue-list', name: '工单发料清单', icon: 'fa-clipboard-list' }
  ]},
  { group: '发料管理', icon: 'fa-truck-ramp-box', pages: [
    { id: 'issue-detail', name: '发料明细', icon: 'fa-receipt' },
    { id: 'wo-return',    name: '工单退料', icon: 'fa-rotate-left' }
  ]},
  { group: '库存管理', icon: 'fa-warehouse', pages: [
    { id: 'stock-batch',  name: '批次库存', icon: 'fa-layer-group' },
    { id: 'stock-summary', name: '汇总库存', icon: 'fa-chart-simple' }
  ]},
  { group: '入库管理', icon: 'fa-inbox', pages: [
    { id: 'stock-in', name: '入库单', icon: 'fa-box-open' }
  ]},
  { group: '出库管理', icon: 'fa-truck-fast', pages: [
    { id: 'stock-out', name: '出库单', icon: 'fa-truck-fast' }
  ]},
  { group: '基础设置', icon: 'fa-gear', pages: [
    { id: 'base-wh',  name: '仓库信息', icon: 'fa-warehouse' },
    { id: 'base-line', name: '产线信息', icon: 'fa-industry' },
    { id: 'base-mat', name: '物料信息', icon: 'fa-box' },
    { id: 'base-dept', name: '部门信息', icon: 'fa-sitemap' }
  ]}
];
const PAGE_NAMES = {};
MENUS.forEach(g => g.pages.forEach(p => PAGE_NAMES[p.id] = { group: g.group, name: p.name }));

function buildNav() {
  $('#nav').innerHTML = MENUS.map((g, gi) => `
    <div class="nav-group ${gi === 0 ? 'open' : ''}" data-group="${gi}">
      <div class="nav-title" onclick="toggleGroup(${gi})"><span><i class="fa-solid ${g.icon}"></i> ${g.group}</span><i class="fa-solid fa-chevron-right caret"></i></div>
      <div class="nav-items">${g.pages.map(p => `
        <div class="nav-item" data-page="${p.id}" onclick="go('${p.id}')"><i class="fa-solid ${p.icon}"></i>${p.name}</div>`).join('')}
      </div>
    </div>`).join('');
}
function toggleGroup(gi) { $$('.nav-group')[gi].classList.toggle('open'); }

const RENDER = {
  'dashboard': () => renderDashboard(),
  'wo-query': () => renderWoQuery(),
  'wo-bom': () => renderBom(),
  'wo-issue-list': () => renderWoIssueList(),
  'issue-detail': () => renderIssueDetail(),
  'wo-return': () => renderWoReturn(),
  'stock-batch': () => { fillWhSelect('#q-bt-wh'); renderStockBatch(); },
  'stock-summary': () => renderStockSummary(),
  'stock-in': () => renderStockIn(),
  'stock-out': () => renderStockOut(),
  'base-wh': () => renderBaseWh(),
  'base-line': () => renderBaseLine(),
  'base-mat': () => renderBaseMat(),
  'base-dept': () => renderBaseDept()
};

function go(pageId) {
  $$('.page').forEach(p => p.classList.remove('active'));
  $('#page-' + pageId).classList.add('active');
  $$('.nav-item').forEach(n => n.classList.toggle('active', n.dataset.page === pageId));
  const g = PAGE_NAMES[pageId];
  $('#crumbGroup').textContent = g.group;
  $('#crumbPage').textContent = g.name;
  MENUS.forEach((mg, gi) => { if (mg.pages.some(p => p.id === pageId)) $$('.nav-group')[gi].classList.add('open'); });
  $('#sidebar').classList.remove('open');
  (RENDER[pageId] || (() => {}))();
  window.scrollTo(0, 0);
}

function fillWoSelect(sel) {
  const el = $(sel);
  const cur = el.value;
  el.innerHTML = '<option value="">请选择工单</option>' + DB.get('wo').map(w => `<option value="${w.id}">${esc(w.no)} · ${esc(w.prod)}</option>`).join('');
  if ([...el.options].some(o => o.value === cur)) el.value = cur;
}
function fillWhSelect(sel) {
  const el = $(sel);
  if (el.options.length > 1) return;
  el.innerHTML = '<option value="">全部</option>' + DB.get('wh').map(w => `<option value="${w.id}">${esc(w.name)}</option>`).join('');
}

/* ================= 通用表格渲染 ================= */
function renderTbody(tbId, rows, cols, emptyText) {
  const tb = $('#' + tbId);
  if (!rows.length) { tb.innerHTML = `<tr><td colspan="${cols.length}"><div class="empty"><i class="fa-solid fa-inbox"></i>${emptyText}</div></td></tr>`; return; }
  tb.innerHTML = rows.map(r => `<tr>${cols.map(c => `<td class="${c.cls || ''}">${c.render ? c.render(r) : esc(r[c.key] ?? '')}</td>`).join('')}</tr>`).join('');
}
const badge = (t, cls) => `<span class="badge ${cls}"><i class="fa-solid fa-circle"></i>${esc(t)}</span>`;

/* ================= 弹窗组件 ================= */
function openModal(html, wide) {
  $('#modal').className = 'modal' + (wide ? ' wide' : '');
  $('#modal').innerHTML = html;
  $('#mask').classList.add('show');
}
function closeModal() { $('#mask').classList.remove('show'); }
$('#mask').addEventListener('click', e => { if (e.target === $('#mask')) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

/* ================= 初始化 ================= */
$('#btnReset').addEventListener('click', () => {
  if (!confirm('将清空所有数据并恢复种子数据，确定？')) return;
  ['wo', 'bom', 'pick', 'issue', 'ret', 'batch', 'sin', 'sout', 'wh', 'line', 'mat', 'dept'].forEach(k => localStorage.removeItem('wms_' + k));
  seed(); localStorage.setItem('wms_seedVer', SEED_VER); go('wo-query'); toast('种子数据已重置');
});
$('#menuBtn').addEventListener('click', () => $('#sidebar').classList.toggle('open'));

buildNav();
/* 种子版本自愈：种子数据更新后版本号变化，浏览器自动清空旧数据重置，
   避免残留旧 localStorage 导致查询异常（无需手动点"重置种子数据"） */
const SEED_VER = 'wms-20261211-4';
if (localStorage.getItem('wms_seedVer') !== SEED_VER) {
  ['wo', 'bom', 'pick', 'issue', 'ret', 'batch', 'sin', 'sout', 'wh', 'line', 'mat', 'dept'].forEach(k => localStorage.removeItem('wms_' + k));
  seed();
  localStorage.setItem('wms_seedVer', SEED_VER);
}
go('wo-query');


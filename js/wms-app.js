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
    { id: 'wo-bom',     name: '工单BOM',    icon: 'fa-diagram-project' },
    { id: 'wo-issue-list', name: '工单发料清单', icon: 'fa-clipboard-list' }
  ]},
  { group: '发料管理', icon: 'fa-truck-ramp-box', pages: [
    { id: 'issue-detail', name: '发料明细', icon: 'fa-receipt' },
    { id: 'wo-return',    name: '工单退料', icon: 'fa-rotate-left' }
  ]},
  { group: '库存管理', icon: 'fa-warehouse', pages: [
    { id: 'stock-batch',  name: '批次库存', icon: 'fa-layer-group' },
    { id: 'stock-summary', name: '汇总库存', icon: 'fa-chart-simple' },
    { id: 'stocktake', name: '盘点管理', icon: 'fa-clipboard-check' }
  ]},
  { group: '调拨管理', icon: 'fa-right-left', pages: [
    { id: 'transfer', name: '调拨单', icon: 'fa-arrow-right-arrow-left' },
    { id: 'allot-form', name: '调拨单表单', icon: 'fa-folder-open' }
  ]},
  { group: '入库管理', icon: 'fa-inbox', pages: [
    { id: 'stock-in', name: '入库单', icon: 'fa-box-open' },
    { id: 'qc-task', name: '待检任务', icon: 'fa-clipboard-check' },
    { id: 'locate-task', name: '上架任务', icon: 'fa-layer-group' },
    { id: 'factory', name: '出厂单', icon: 'fa-print' }
  ]},
  { group: '质量检验', icon: 'fa-shield-alt', pages: [
    { id: 'iqc-task', name: '来料检验 IQC', icon: 'fa-clipboard-check' }
  ]},
  { group: '出库管理', icon: 'fa-truck-fast', pages: [
    { id: 'stock-out', name: '出库单', icon: 'fa-truck-fast' }
  ]},
  { group: '基础设置', icon: 'fa-gear', pages: [
    { id: 'base-wh',  name: '仓库信息', icon: 'fa-warehouse' },
    { id: 'base-line', name: '产线信息', icon: 'fa-industry' },
    { id: 'base-mat', name: '物料信息', icon: 'fa-box' },
    { id: 'base-supplier', name: '供应商信息', icon: 'fa-truck' },
    { id: 'base-dept', name: '部门信息', icon: 'fa-sitemap' },
    { id: 'base-sample', name: '抽样规则', icon: 'fa-clipboard-check' },
    { id: 'base-detection', name: '检测模板', icon: 'fa-clipboard-check' },
    { id: 'base-location', name: '库位信息', icon: 'fa-layer-group' },
    { id: 'log', name: '操作日志', icon: 'fa-clock-rotate-left' }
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
  'base-supplier': () => renderBaseSupplier(),
  'base-dept': () => renderBaseDept(),
  'base-sample': () => renderBaseSample(),
  'base-detection': () => renderDetection(),
  'base-location': () => renderBaseLocation(),
  'stocktake': () => renderStocktake(),
  'transfer': () => renderTransfer(),
  'allot-form': () => renderAllotForm(),
  'log': () => renderLog(),
  'qc-task': () => renderQcTask(),
  'locate-task': () => renderLocateTask(),
  'factory': () => renderFactory(),
  'iqc-task': () => renderIqcTask()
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
  openTab(pageId);
}

/* ================= 标签页导航（刷新恢复 + 右键关闭） ================= */
function getTabs() { try { return JSON.parse(localStorage.getItem('wms_tabs')) || []; } catch { return []; } }
function setTabs(arr) { localStorage.setItem('wms_tabs', JSON.stringify(arr)); }
function getActiveTab() { return localStorage.getItem('wms_activeTab') || 'dashboard'; }
function setActiveTab(id) { localStorage.setItem('wms_activeTab', id); }

function openTab(pageId) {
  const tabs = getTabs();
  if (!tabs.includes(pageId)) tabs.push(pageId);
  setTabs(tabs);
  setActiveTab(pageId);
  renderTabbar();
}

function renderTabbar() {
  const tabs = getTabs(), active = getActiveTab();
  $('#tabbar').innerHTML = tabs.map(id => {
    const g = PAGE_NAMES[id];
    return `<div class="tab ${id === active ? 'active' : ''}" data-page="${id}"
        onclick="go('${id}')" oncontextmenu="showTabMenu(event,'${id}')" title="左键切换 · 右键菜单">
        <i class="fa-solid ${id === 'dashboard' ? 'fa-gauge-high' : 'fa-file-lines'}"></i>${esc(g ? g.name : id)}
        <i class="fa-solid fa-xmark" onclick="event.stopPropagation();closeTab('${id}')"></i>
      </div>`;
  }).join('');
}

function closeTab(pageId) {
  const tabs = getTabs();
  const idx = tabs.indexOf(pageId);
  if (idx === -1) return;
  const next = tabs.filter(t => t !== pageId);
  if (!next.length) { setTabs(['dashboard']); setActiveTab('dashboard'); renderTabbar(); go('dashboard'); toast('标签已关闭'); return; }
  setTabs(next);
  if (getActiveTab() === pageId) {
    const newActive = next[Math.max(0, idx - 1)] || next[0];   // 切到相邻标签
    setActiveTab(newActive);
    go(newActive);
  } else {
    renderTabbar();
    toast('标签已关闭');
  }
}

/* 右键菜单：关闭当前 / 关闭其他 / 关闭全部 */
function showTabMenu(e, pageId) {
  e.preventDefault();
  const menu = $('#tabMenu');
  menu.innerHTML = `
    <div class="ctx-item" onclick="closeTab('${pageId}')"><i class="fa-solid fa-xmark"></i>关闭当前标签</div>
    <div class="ctx-item" onclick="closeOtherTabs('${pageId}')"><i class="fa-solid fa-circle-minus"></i>关闭其他标签</div>
    <div class="ctx-item" onclick="closeAllTabs()"><i class="fa-solid fa-layer-group"></i>关闭全部标签</div>`;
  menu.style.left = Math.min(e.clientX, window.innerWidth - 170) + 'px';
  menu.style.top = Math.min(e.clientY, window.innerHeight - 130) + 'px';
  menu.classList.add('show');
}
function closeOtherTabs(pageId) {
  hideTabMenu();
  setTabs([pageId]);
  setActiveTab(pageId);
  renderTabbar();
  go(pageId);
  toast('已关闭其他标签');
}
function closeAllTabs() {
  hideTabMenu();
  setTabs(['dashboard']);
  setActiveTab('dashboard');
  renderTabbar();
  go('dashboard');
  toast('已关闭全部标签');
}
function hideTabMenu() { $('#tabMenu').classList.remove('show'); }
document.addEventListener('click', hideTabMenu);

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
const PAGINATION = {};   // { pageId: { page, size } }

function renderTbody(tbId, rows, cols, emptyText, pageId) {
  const tb = $('#' + tbId);
  if (!rows.length) {
    tb.innerHTML = `<tr><td colspan="${cols.length}"><div class="empty"><i class="fa-solid fa-inbox"></i>${emptyText}</div></td></tr>`;
    if (pageId) renderPagination(pageId, 0);
    return;
  }
  /* 分页：默认 15 行/页 */
  if (pageId) {
    const st = PAGINATION[pageId] || (PAGINATION[pageId] = { page: 1, size: 15 });
    const total = rows.length;
    const totalPages = Math.max(1, Math.ceil(total / st.size));
    if (st.page > totalPages) st.page = totalPages;
    const start = (st.page - 1) * st.size;
    const pageRows = rows.slice(start, start + st.size);
    tb.innerHTML = pageRows.map(r => `<tr>${cols.map(c => `<td class="${c.cls || ''}">${c.render ? c.render(r) : esc(r[c.key] ?? '')}</td>`).join('')}</tr>`).join('');
    renderPagination(pageId, total, st);
  } else {
    tb.innerHTML = rows.map(r => `<tr>${cols.map(c => `<td class="${c.cls || ''}">${c.render ? c.render(r) : esc(r[c.key] ?? '')}</td>`).join('')}</tr>`).join('');
  }
}

function renderPagination(pageId, total, st) {
  const el = $('#pg-' + pageId);
  if (!el) return;
  if (!st) { st = PAGINATION[pageId] || { page: 1, size: 15 }; }
  if (total === 0) { el.innerHTML = ''; el.style.display = 'none'; return; }
  el.style.display = '';
  const totalPages = Math.max(1, Math.ceil(total / st.size));
  const start = total === 0 ? 0 : (st.page - 1) * st.size + 1;
  const end = Math.min(st.page * st.size, total);
  /* 智能页码：始终显示首页/末页/当前±2 */
  const pages = [];
  pages.push(1);
  for (let i = st.page - 2; i <= st.page + 2; i++) { if (i > 1 && i < totalPages) pages.push(i); }
  if (totalPages > 1) pages.push(totalPages);
  const uniquePages = [...new Set(pages)].sort((a, b) => a - b);
  const btns = uniquePages.map(p => {
    const sep = p - (uniquePages[uniquePages.indexOf(p) - 1] || 0) > 1 ? '<span class="pg-ellipsis">…</span>' : '';
    return sep + `<button class="pg-btn ${p === st.page ? 'active' : ''}" onclick="goPage('${pageId}',${p})">${p}</button>`;
  }).join('');
  el.innerHTML = `
    <div class="pg-left">
      <span class="pg-total">共 ${total} 条${total > st.size ? `，第 ${start}-${end} 条` : ''}</span>
    </div>
    <div class="pg-right">
      <div class="pg-sizes">
        <select onchange="changePageSize('${pageId}',Number(this.value))" title="每页条数">
          ${[15, 20, 50, 100].map(n => `<option value="${n}" ${n === st.size ? 'selected' : ''}>${n} 条/页</option>`).join('')}
        </select>
      </div>
      ${totalPages > 1 ? `<div class="pg-nav">
        <button class="pg-btn pg-text" onclick="goPage('${pageId}',1)" ${st.page <= 1 ? 'disabled' : ''} title="首页"><i class="fa-solid fa-angle-double-left"></i>首页</button>
        <button class="pg-btn pg-text" onclick="goPage('${pageId}',${st.page - 1})" ${st.page <= 1 ? 'disabled' : ''} title="上一页"><i class="fa-solid fa-angle-left"></i>上一页</button>
        ${btns}
        <button class="pg-btn pg-text" onclick="goPage('${pageId}',${st.page + 1})" ${st.page >= totalPages ? 'disabled' : ''} title="下一页">下一页<i class="fa-solid fa-angle-right"></i></button>
        <button class="pg-btn pg-text" onclick="goPage('${pageId}',${totalPages})" ${st.page >= totalPages ? 'disabled' : ''} title="末页">末页<i class="fa-solid fa-angle-double-right"></i></button>
      </div>` : ''}
    </div>
  `;
}

function goPage(pageId, page) {
  if (!PAGINATION[pageId]) PAGINATION[pageId] = { page: 1, size: 15 };
  PAGINATION[pageId].page = page;
  (RENDER[pageId] || (() => {}))();
}
function changePageSize(pageId, size) {
  if (!PAGINATION[pageId]) PAGINATION[pageId] = { page: 1, size: 15 };
  PAGINATION[pageId].size = size;
  PAGINATION[pageId].page = 1;
  (RENDER[pageId] || (() => {}))();
}
const badge = (t, cls) => `<span class="badge ${cls}"><i class="fa-solid fa-circle" aria-hidden="true"></i>${esc(t)}</span>`;

/* ================= 无障碍增强 ================= */
/* 计数写入安全包装：table-foot 移除后元素可能不存在，避免空引用报错 */
function safeCnt(id, txt) {
  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
  const el = document.getElementById(id);
  if (el) el.textContent = txt;
}
/* 图标静音：FA 图标对读屏器隐藏，避免朗读字体名噪音 */
function markIcons(root) { (root || document).querySelectorAll('i.fa-solid').forEach(i => { if (!i.getAttribute('aria-hidden')) i.setAttribute('aria-hidden', 'true'); }); }
/* label 关联：工具栏 label 自动绑定相邻输入框 id（WCAG 1.3.1） */
function linkLabels(root) {
  (root || document).querySelectorAll('.field').forEach(f => {
    const l = f.querySelector('label'), inp = f.querySelector('input,select');
    if (l && inp && !l.getAttribute('for') && inp.id) l.setAttribute('for', inp.id);
  });
}
markIcons(); linkLabels();
/* 动态渲染的内容（表格/弹窗/菜单）同样应用以上增强 */
if (typeof MutationObserver !== 'undefined') {
  new MutationObserver(msgs => {
    msgs.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) { markIcons(n); linkLabels(n); } }));
  }).observe(document.body, { childList: true, subtree: true });
}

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
  ['wo', 'bom', 'pick', 'issue', 'ret', 'batch', 'sin', 'sout', 'wh', 'line', 'mat', 'dept', 'supplier', 'stocktake', 'transfer', 'log'].forEach(k => localStorage.removeItem('wms_' + k));
  seed(); localStorage.setItem('wms_seedVer', SEED_VER); go('dashboard'); toast('种子数据已重置');
  addLog('重置', '—', '清空全部数据并恢复种子数据');
});
$('#menuBtn').addEventListener('click', () => $('#sidebar').classList.toggle('open'));

buildNav();
/* 种子版本自愈：种子数据更新后版本号变化，浏览器自动清空旧数据重置，
   避免残留旧 localStorage 导致查询异常（无需手动点"重置种子数据"） */
const SEED_VER = 'wms-20261213-18';
if (localStorage.getItem('wms_seedVer') !== SEED_VER) {
  ['wo', 'bom', 'pick', 'issue', 'ret', 'batch', 'sin', 'sout', 'wh', 'line', 'mat', 'dept', 'supplier', 'stocktake', 'transfer', 'log'].forEach(k => localStorage.removeItem('wms_' + k));
  seed();
  localStorage.setItem('wms_seedVer', SEED_VER);
}
renderTabbar();
/* 刷新后恢复上次浏览的标签页（无记录默认回经营工作台） */
(function restoreTabs() {
  let tabs = getTabs();
  if (!tabs.length) tabs = ['dashboard'];
  setTabs(tabs);
  let active = getActiveTab();
  if (!tabs.includes(active)) active = 'dashboard';
  setActiveTab(active);
  go(active);
})();


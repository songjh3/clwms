/**
 * App — 应用核心：路由导航、侧边栏子菜单、头部面包屑/时钟/用户菜单
 */
const App = {
  currentModule: 'dashboard',
  currentTab: null,
  _timer: null,

  /** ===== 初始化 ===== */
  init() {
    DataStore.seed();
    this.bindMenu();
    this.startClock();
    this.navigate('dashboard');
    // 点击外部关闭用户菜单
    document.addEventListener('click', (e) => {
      const dd = document.getElementById('userDropdown');
      if (dd && !dd.contains(e.target)) dd.classList.remove('open');
    });
  },

  /** ===== 菜单绑定 ===== */
  bindMenu() {
    const items = document.querySelectorAll('.menu-item:not(.sub)');
    items.forEach(el => {
      el.addEventListener('click', () => {
        const mod = el.dataset.module;
        if (mod) this.navigate(mod);
      });
    });
    // 子菜单项
    const subItems = document.querySelectorAll('.menu-item.sub');
    subItems.forEach(el => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const mod = el.dataset.module;
        const tab = el.dataset.tab;
        if (mod) this.navigate(mod, tab);
      });
    });
  },

  /** ===== 页面导航 ===== */
  navigate(module, tab) {
    this.currentModule = module;
    this.currentTab = tab || null;

    // 1. 更新菜单选中状态
    document.querySelectorAll('.menu-item').forEach(el => {
      el.classList.remove('active');
    });
    if (tab) {
      // 子菜单项：高亮子项 + 高亮父级标题 + 展开父菜单
      const subItem = document.querySelector(`.menu-item.sub[data-module="${module}"][data-tab="${tab}"]`);
      subItem?.classList.add('active');
      const parentSub = subItem?.closest('.sub-menu');
      parentSub?.classList.add('open');
      // 高亮父级标题
      parentSub?.querySelector('.sub-menu-title')?.classList.add('active');
      // 非子菜单的顶级项也可能匹配，去掉
      document.querySelector(`.menu-item:not(.sub)[data-module="${module}"]`)?.classList.remove('active');
    } else {
      // 非子菜单项
      const item = document.querySelector(`.menu-item:not(.sub)[data-module="${module}"]`);
      item?.classList.add('active');
      // 如果是子菜单项，确保父级展开
      const subItem = document.querySelector(`.menu-item.sub[data-module="${module}"]`);
      if (subItem) {
        const parentSub = subItem.closest('.sub-menu');
        parentSub?.classList.add('open');
      }
    }

    // 2. 更新面包屑
    this.updateBreadcrumb(module, tab);

    // 3. 渲染模块
    const container = document.getElementById('mainContent');
    container.innerHTML = '';

    const renderers = {
      dashboard: () => this.renderDashboard(),
      supplier: () => SupplierModule.render(),
      customer: () => CustomerModule.render(),
      product: () => ProductModule.render(),
      requisition: () => RequisitionModule.render(),
      inbound: () => InboundModule.render(),
      order: () => OrderModule.render(),
      outbound: () => OutboundModule.render(),
      inventory: () => InventoryModule.render(),
      inventoryLog: () => InventoryLogModule.render(),
      stocktake: () => StocktakeModule.render(),
      userManage: () => UserManageModule.render(),
      settings: () => SettingsModule.render(),
      dataManage: () => DataManageModule.render(),
      carrier: () => CarrierModule.render(),
      productCenter: () => ProductCenterModule.render(),
      warehouse: () => WarehouseModule.render(),
      member: () => MemberModule.render(),
      purchaseReturn: () => PurchaseReturnModule.render(),
      salesReturn: () => SalesReturnModule.render(),
      dept: () => DeptModule.render(),
      opLog: () => OpLogModule.render(),
      address: () => AddressModule.render(),
      stockCell: () => StockCellModule.render(),
      retailOut: () => RetailOutModule.render(),
      retailReturn: () => RetailReturnModule.render(),
      transfer: () => TransferModule.render(),
      supplierFeeSheet: () => SupplierFeeSheetModule.render(),
      customerFeeSheet: () => CustomerFeeSheetModule.render(),
      supplierPreSheet: () => SupplierPreSheetModule.render(),
      customerPreSheet: () => CustomerPreSheetModule.render(),
      supplierCheckSheet: () => SupplierCheckSheetModule.render(),
      customerCheckSheet: () => CustomerCheckSheetModule.render(),
      settleSheet: () => SettleSheetModule.render(),
      feeInItem: () => FeeInItemModule.render(),
      feeOutItem: () => FeeOutItemModule.render(),
    };

    if (renderers[module]) {
      renderers[module]();
    }
  },

  /** ===== 面包屑更新 ===== */
  updateBreadcrumb(module, tab) {
    const names = {
      dashboard: '工作台',
      supplier: '供应商管理', customer: '客户管理', product: '商品管理',
      requisition: '采购订单', inbound: '收货单',
      order: '销售订单', outbound: '出库单',
      inventory: '库存总览', inventoryLog: '变动记录', stocktake: '库存盘点',
      userManage: '用户管理', settings: '系统设置', dataManage: '数据维护',
      carrier: '承运商管理',
      productCenter: '商品中心', warehouse: '仓库管理', member: '会员管理', address: '地址管理', stockCell: '库位管理',
      purchaseReturn: '采购退货单', salesReturn: '销售退货单', retailOut: '零售出库单', retailReturn: '零售退货单', transfer: '库存调拨',
      dept: '部门管理', opLog: '操作日志',
      supplierFeeSheet: '供应商费用单', customerFeeSheet: '客户费用单',
      supplierPreSheet: '供应商预付款', customerPreSheet: '客户预收款',
      supplierCheckSheet: '供应商对账单', customerCheckSheet: '客户对账单',
      settleSheet: '结算单', feeInItem: '收入项目', feeOutItem: '支出项目',
    };

    const root = document.getElementById('bcRoot');
    const title = document.getElementById('pageTitle');
    root.textContent = 'ERP 进销存';
    title.textContent = names[module] || module;
  },

  /** ===== 子菜单折叠/展开 ===== */
  toggleSubMenu(titleEl) {
    const sub = titleEl.closest('.sub-menu');
    if (!sub) return;
    const wasOpen = sub.classList.contains('open');
    // 收起所有同级的
    const parent = sub.parentElement;
    parent.querySelectorAll('.sub-menu.open').forEach(s => {
      if (s !== sub) s.classList.remove('open');
    });
    sub.classList.toggle('open', !wasOpen);
  },

  /** ===== 实时时钟 ===== */
  startClock() {
    const update = () => {
      const el = document.getElementById('currentTime');
      if (el) el.textContent = new Date().toLocaleString('zh-CN', {
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit',
        hour12: false,
      });
    };
    update();
    this._timer = setInterval(update, 1000);
  },

  /** ===== 用户下拉菜单 ===== */
  toggleUserMenu() {
    document.getElementById('userDropdown')?.classList.toggle('open');
  },

  closeUserMenu() {
    document.getElementById('userDropdown')?.classList.remove('open');
  },

  /** ===== 退出 ===== */
  logout() {
    App.toast('已退出登录');
  },

  /** ===== 通用弹窗 ===== */
  showModal(title, bodyHtml, opts = {}) {
    const size = opts.size === 'sm' ? 'modal-sm' : opts.size === 'lg' ? 'modal-lg' : '';
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay show';
    overlay.innerHTML = `
      <div class="modal ${size}">
        <div class="modal-header">
          <h3>${title}</h3>
          <button class="modal-close" onclick="App.closeModal(this)">&times;</button>
        </div>
        <div class="modal-body">${bodyHtml}</div>
        <div class="modal-footer">${opts.footer || ''}</div>
      </div>
    `;
    overlay.addEventListener('click', e => { if (e.target === overlay) App.closeModal(overlay); });
    document.body.appendChild(overlay);
    return overlay;
  },

  closeModal(el) {
    const overlay = el.closest ? el.closest('.modal-overlay') : el;
    overlay?.remove();
  },

  /** ===== 表单工具 ===== */
  serializeForm(formEl) {
    const data = {};
    formEl.querySelectorAll('[name]').forEach(inp => {
      data[inp.name] = inp.value;
    });
    return data;
  },

  /** ===== 消息提示 ===== */
  toast(msg, type = 'success') {
    const colors = { success: '#52c41a', error: '#ff4d4f', warning: '#faad14', info: '#1890ff' };
    const el = document.createElement('div');
    el.style.cssText = `
      position:fixed; top:24px; left:50%; transform:translateX(-50%);
      background:${colors[type] || colors.info}; color:#fff;
      padding:10px 24px; border-radius:6px; font-size:14px;
      z-index:2000; box-shadow:0 4px 12px rgba(0,0,0,.15);
      animation:modalIn .25s ease; max-width:400px;
    `;
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2500);
  },

  /** ===== 确认对话框 ===== */
  confirm(msg, cb) {
    const overlay = this.showModal('确认操作',
      `<p style="font-size:15px;text-align:center;padding:16px 0">${msg}</p>`, {
      footer: `
        <button class="btn" onclick="App.closeModal(this)">取消</button>
        <button class="btn btn-primary" onclick="App._confirmOk(this)">确定</button>
      `
    });
    overlay._cb = cb;
    return overlay;
  },

  _confirmOk(el) {
    const overlay = el.closest('.modal-overlay');
    overlay._cb?.();
    overlay.remove();
  },

  /** ===== 生成单据号 ===== */
  genCode(prefix) {
    const now = new Date();
    const d = now.toISOString().slice(2, 10).replace(/-/g, '');
    const n = String(Math.floor(Math.random() * 9999)).padStart(4, '0');
    return `${prefix}${d}${n}`;
  },

  /* ===== 工作台 ===== */
  renderDashboard() {
    const products = DataStore.list('products');
    const totalStock = products.reduce((s, p) => s + (p.stock || 0), 0);
    const lowStock = products.filter(p => p.stock <= p.minStock).length;
    const stockValue = products.reduce((s, p) => s + (p.purchasePrice || 0) * (p.stock || 0), 0);

    const purchases = DataStore.list('purchases');
    const sales = DataStore.list('sales');
    const purchaseReturns = DataStore.list('purchaseReturns');
    const salesReturns = DataStore.list('salesReturns');
    const orders = DataStore.list('salesOrders');
    const reqs = DataStore.list('purchaseRequisitions');
    const inbounds = DataStore.list('purchaseInbounds');
    const outbounds = DataStore.list('salesOutbounds');
    const suppliers = DataStore.list('suppliers');
    const customers = DataStore.list('customers');
    const members = DataStore.list('members');
    const carriers = DataStore.list('carriers');

    const totalPurchase = purchases.reduce((s, p) => s + (p.totalAmount || 0), 0) + reqs.reduce((s, r) => s + (r.totalAmount || 0), 0);
    const totalSalesAmt = sales.reduce((s, s2) => s + (s2.totalAmount || 0), 0) + orders.reduce((s, o) => s + (o.totalAmount || 0), 0);
    const totalPReturn = purchaseReturns.filter(r=>r.status==='approved').reduce((s,r)=>s+(r.totalAmount||0),0);
    const totalSReturn = salesReturns.filter(r=>r.status==='approved').reduce((s,r)=>s+(r.totalAmount||0),0);

    const today = new Date().toISOString().slice(0,10);
    const monthStart = today.slice(0,7)+'-01';
    const todayOrders = orders.filter(o => o.date === today && o.status !== 'pending').length;
    const monthOrders = orders.filter(o => (o.date||'') >= monthStart && o.status !== 'pending').length;
    const monthPurchaseAmt = purchases.filter(p => (p.date||'') >= monthStart).reduce((s,p)=>s+(p.totalAmount||0),0) + inbounds.filter(i => (i.date||'') >= monthStart).reduce((s,i)=>s+(i.totalAmount||0),0);
    const monthSalesAmt = sales.filter(s2 => (s2.date||'') >= monthStart).reduce((s,s2)=>s+(s2.totalAmount||0),0) + outbounds.filter(o => (o.date||'') >= monthStart).reduce((s,o)=>s+(o.totalAmount||0),0);

    const container = document.getElementById('mainContent');
    container.innerHTML = `
      <div style="margin-bottom:16px">
        <h2 style="font-size:20px;font-weight:600;color:#262626">仪表板</h2>
        <p style="color:var(--text-muted);font-size:13px;margin-top:4px">${new Date().toLocaleDateString('zh-CN',{year:'numeric',month:'long',day:'numeric',weekday:'long'})} · 欢迎回来</p>
      </div>
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-icon" style="background:linear-gradient(135deg,#1890ff,#69c0ff)"><i class="fas fa-box"></i></div>
          <div class="stat-info"><h3>${products.length}</h3><p>商品总数 · ${totalStock}件</p></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon" style="background:linear-gradient(135deg,#52c41a,#95de64)"><i class="fas fa-yen-sign"></i></div>
          <div class="stat-info"><h3>${Utils.money(stockValue)}</h3><p>库存成本</p></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon" style="background:linear-gradient(135deg,#faad14,#ffd666)"><i class="fas fa-exclamation-triangle"></i></div>
          <div class="stat-info"><h3>${lowStock}</h3><p>低库存商品</p></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon" style="background:linear-gradient(135deg,#722ed1,#b37feb)"><i class="fas fa-building"></i></div>
          <div class="stat-info"><h3>${suppliers.length}</h3><p>供应商 · ${customers.length}客户</p></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon" style="background:linear-gradient(135deg,#13c2c2,#5cdbd3)"><i class="fas fa-id-card"></i></div>
          <div class="stat-info"><h3>${members.length}</h3><p>会员 · ${carriers.length}承运商</p></div>
        </div>
        <div class="stat-card">
          <div class="stat-icon" style="background:linear-gradient(135deg,#ff4d4f,#ff9c9e)"><i class="fas fa-chart-line"></i></div>
          <div class="stat-info"><h3>${Utils.money(totalSalesAmt - totalPurchase)}</h3><p>毛利</p></div>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:16px;margin-bottom:16px">
        <div class="card" style="margin:0"><div class="card-body" style="text-align:center;padding:24px">
          <div style="font-size:32px;color:var(--primary);margin-bottom:8px"><i class="fas fa-file-alt"></i></div>
          <p style="color:var(--text-muted);font-size:13px">今日订单</p>
          <h2 style="color:#262626;font-size:32px;font-weight:700">${todayOrders}</h2>
          <p style="color:var(--text-muted);font-size:12px;margin-top:4px">本月累计 ${monthOrders} 单</p>
        </div></div>
        <div class="card" style="margin:0"><div class="card-body" style="text-align:center;padding:24px">
          <div style="font-size:32px;color:var(--warning);margin-bottom:8px"><i class="fas fa-shopping-cart"></i></div>
          <p style="color:var(--text-muted);font-size:13px">本月采购额</p>
          <h2 style="color:#262626;font-size:32px;font-weight:700">${Utils.money(monthPurchaseAmt)}</h2>
          <p style="color:var(--text-muted);font-size:12px;margin-top:4px">本月销售额 ${Utils.money(monthSalesAmt)}</p>
        </div></div>
        <div class="card" style="margin:0"><div class="card-body" style="text-align:center;padding:24px">
          <div style="font-size:32px;color:var(--danger);margin-bottom:8px"><i class="fas fa-undo"></i></div>
          <p style="color:var(--text-muted);font-size:13px">退货统计</p>
          <h2 style="color:#262626;font-size:28px;font-weight:700">${Utils.money(totalPReturn)}</h2>
          <p style="color:var(--text-muted);font-size:12px;margin-top:4px">销售退货 ${Utils.money(totalSReturn)}</p>
        </div></div>
      </div>
      <div class="card"><div class="card-header"><h2>本月趋势</h2><span style="font-size:12px;color:var(--text-muted)">订单量走势</span></div><div class="card-body">
        ${this._buildMonthlyChart(orders, purchases, monthStart, today)}
      </div></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">
        <div class="card"><div class="card-header"><h2>最近采购</h2><span style="font-size:12px;color:var(--text-muted)">${purchases.length}单</span></div>
          <div class="card-body">${this._buildRecentTable(purchases.slice(-5).reverse(), 'purchase')}</div></div>
        <div class="card"><div class="card-header"><h2>最近销售</h2><span style="font-size:12px;color:var(--text-muted)">${sales.length}单</span></div>
          <div class="card-body">${this._buildRecentTable(sales.slice(-5).reverse(), 'sales')}</div></div>
      </div>
    `;
  },

  _buildMonthlyChart(orders, purchases, monthStart, today) {
    // 生成本月每日的简单柱状图
    const days = [];
    const start = new Date(monthStart);
    const end = new Date(today);
    for (let d = new Date(start); d <= end; d.setDate(d.getDate()+1)) {
      const ds = d.toISOString().slice(0,10);
      const day = String(d.getDate()).padStart(2,'0');
      const ordCnt = orders.filter(o => o.date === ds && o.status !== 'pending').length;
      const purAmt = purchases.filter(p => p.date === ds).reduce((s,p2)=>s+(p2.totalAmount||0),0);
      days.push({ day, ordCnt, purAmt });
    }
    const max = Math.max(...days.map(d => Math.max(d.ordCnt, Math.ceil(d.purAmt/10000))), 1);
    const bars = days.map(d => {
      const h1 = (d.ordCnt / max * 120);
      const h2 = (Math.ceil(d.purAmt/10000) / max * 120);
      return `<div style="display:flex;flex-direction:column;align-items:center;flex:1;min-width:0">
        <div style="display:flex;gap:2px;align-items:flex-end;height:130px">
          <div style="width:8px;background:var(--primary);border-radius:3px 3px 0 0;height:${h1}px;transition:height .3s" title="订单${d.ordCnt}单"></div>
          <div style="width:8px;background:var(--warning);border-radius:3px 3px 0 0;height:${h2}px;transition:height .3s" title="采购${Utils.money(d.purAmt)}"></div>
        </div>
        <span style="font-size:10px;color:var(--text-muted);margin-top:4px">${d.day}</span>
      </div>`;
    }).join('');
    return `<div style="display:flex;gap:2px;overflow-x:auto;padding:8px 0">${bars}</div>
      <div style="display:flex;gap:16px;margin-top:8px;font-size:12px;color:var(--text-muted)">
        <span><span style="display:inline-block;width:10px;height:10px;background:var(--primary);border-radius:2px;margin-right:4px"></span>订单数</span>
        <span><span style="display:inline-block;width:10px;height:10px;background:var(--warning);border-radius:2px;margin-right:4px"></span>采购额(万元)</span>
      </div>`;
  },

  _buildRecentTable(list, type) {
    if (!list.length) {
      return '<div class="empty-state"><i class="fas fa-inbox"></i><p>暂无记录</p></div>';
    }
    const cols = type === 'purchase'
      ? '<th>单号</th><th>供应商</th><th>金额</th><th>日期</th>'
      : '<th>单号</th><th>客户</th><th>金额</th><th>日期</th>';
    const rows = list.map(item => {
      const party = type === 'purchase'
        ? (DataStore.find('suppliers', item.supplierId)?.name || '-')
        : (DataStore.find('customers', item.customerId)?.name || '-');
      return `<tr><td>${item.code}</td><td>${party}</td><td>${Utils.money(item.totalAmount)}</td><td>${Utils.date(item.date || item.createdAt)}</td></tr>`;
    }).join('');
    return `<table><thead><tr>${cols}</tr></thead><tbody>${rows}</tbody></table>`;
  },
};

/** ===== 侧边栏折叠（全局函数，给 HTML onclick 使用） ===== */
function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  sidebar.classList.toggle('collapsed');
}

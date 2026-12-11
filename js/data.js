/**
 * DataStore — localStorage 数据管理层
 * 提供统一的 CRUD + 自动 ID 生成
 */

const DataStore = {
  _ns: 'erp_',

  /** 生成自增 ID：读取当前集合最大 ID + 1 */
  _nextId(collection) {
    const list = this.list(collection);
    if (list.length === 0) return 1;
    return Math.max(...list.map(i => i.id)) + 1;
  },

  /** 获取完整集合数据 */
  list(collection) {
    try {
      return JSON.parse(localStorage.getItem(this._ns + collection)) || [];
    } catch { return []; }
  },

  /** 按 ID 查找 */
  find(collection, id) {
    return this.list(collection).find(i => i.id === id) || null;
  },

  /** 新增（自动生成 id） */
  add(collection, record) {
    const list = this.list(collection);
    record.id = this._nextId(collection);
    record.createdAt = new Date().toISOString();
    record.updatedAt = record.createdAt;
    list.push(record);
    localStorage.setItem(this._ns + collection, JSON.stringify(list));
    return record;
  },

  /** 更新 */
  update(collection, id, changes) {
    const list = this.list(collection);
    const idx = list.findIndex(i => i.id === id);
    if (idx === -1) return null;
    changes.updatedAt = new Date().toISOString();
    list[idx] = { ...list[idx], ...changes };
    localStorage.setItem(this._ns + collection, JSON.stringify(list));
    return list[idx];
  },

  /** 删除 */
  remove(collection, id) {
    let list = this.list(collection);
    list = list.filter(i => i.id !== id);
    localStorage.setItem(this._ns + collection, JSON.stringify(list));
    return true;
  },

  /** 清空集合 */
  clear(collection) {
    localStorage.removeItem(this._ns + collection);
  },

  /** 搜索（简单模糊匹配） */
  search(collection, field, keyword) {
    if (!keyword) return this.list(collection);
    const kw = keyword.toLowerCase();
    return this.list(collection).filter(i =>
      String(i[field]).toLowerCase().includes(kw)
    );
  },

  /** 初始化种子数据：首次使用或重置时填充 */
  initData() {
    // ERP 种子数据已于 2026-12-11 按需求移除（仅保留材料仓 WMS），数据层核心不变。
    // 如需恢复 ERP 演示数据，可从 Git 历史找回本文件原版。
    const collections = ['users', 'suppliers', 'customers', 'products', 'purchases', 'sales', 'payments', 'receipts', 'purchaseRequisitions', 'purchaseInbounds', 'salesOrders', 'salesOutbounds', 'carriers', 'customerPrepayments', 'supplierPrepayments', 'carrierPrepayments', 'reconciliationStatements', 'warehouses', 'productCategories', 'productBrands', 'departments', 'members', 'purchaseReturns', 'salesReturns', 'opLogs', 'addresses', 'stockCells', 'retailOuts', 'retailReturns', 'transfers', 'feeInItems', 'feeOutItems'];
    collections.forEach(c => this.clear(c));
    localStorage.removeItem(this._ns + 'seeded');
    localStorage.setItem(this._ns + 'seeded', '2');
  },

  /** 向下兼容：旧的 seed 方法调用 initData */
  seed() {
    if (localStorage.getItem(this._ns + 'seeded')) return;
    this.initData();
  },
};

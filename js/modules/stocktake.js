/**
 * StocktakeModule — 库存盘点
 * 创建盘点单 → 填写实盘数 → 自动计算差异 → 确认调整
 */
const StocktakeModule = {
  render() {
    const container = document.getElementById('mainContent');
    const list = DataStore.list('stocktakes');
    container.innerHTML = `
      <div class="search-card">
        <div class="search-form">
          <input class="search-input" placeholder="搜索盘点单号..." id="stSearch" oninput="StocktakeModule.filter()">
          <select class="form-select" id="stStatusFilter" onchange="StocktakeModule.filter()">
            <option value="">全部状态</option>
            <option value="pending">盘点中</option>
            <option value="completed">已完成</option>
          </select>
        </div>
        <div class="action-bar">
          <button class="btn btn-primary" onclick="StocktakeModule.create()"><i class="fas fa-plus"></i> 新建盘点单</button>
        </div>
      </div>
      <div class="card"><div class="card-header"><h2>库存盘点</h2></div><div class="card-body">
      <div class="table-container"><table><thead><tr><th>单号</th><th>日期</th><th>盘盈</th><th>盘亏</th><th>状态</th><th>操作</th></tr></thead>
        <tbody id="stTableBody">${this._buildRows(list)}</tbody></table></div></div></div>`;
    this._allData = list;
  },

  _buildRows(list) {
    if (!list.length) return '<tr><td colspan="6"><div class="empty-state"><i class="fas fa-clipboard-list"></i><p>暂无盘点记录</p></div></td></tr>';
    return list.map(s => this._row(s)).join('');
  },

  filter() {
    const kw = (document.getElementById('stSearch')?.value||'').toLowerCase();
    const st = document.getElementById('stStatusFilter')?.value||'';
    let list = this._allData||[];
    if (kw) list = list.filter(s => s.code.toLowerCase().includes(kw));
    if (st) list = list.filter(s => s.status === st);
    const tb = document.getElementById('stTableBody');
    if (tb) tb.innerHTML = this._buildRows(list);
  },

  _row(s) {
    const profit = s.items.reduce((sum, i) => sum + Math.max(0, (i.actualQty||0) - (i.sysQty||0)), 0);
    const loss = s.items.reduce((sum, i) => sum + Math.max(0, (i.sysQty||0) - (i.actualQty||0)), 0);
    const statusHtml = s.status === 'completed' ? '<span class="tag tag-green">已完成</span>' : '<span class="tag tag-orange">盘点中</span>';
    let actions = `<button class="btn btn-link" onclick="StocktakeModule.view(${s.id})">查看</button>`;
    if (s.status === 'pending') actions += `<button class="btn btn-link" style="color:var(--success)" onclick="StocktakeModule.adjust(${s.id})">调整库存</button>`;
    actions += `<button class="btn btn-link danger" onclick="StocktakeModule.deleteItem(${s.id})">删除</button>`;
    return `<tr><td>${s.code}</td><td>${Utils.date(s.date)}</td>
      <td style="color:var(--success)">${profit > 0 ? '+' + profit : '0'}</td>
      <td style="color:var(--danger)">${loss > 0 ? '-' + loss : '0'}</td>
      <td>${statusHtml}</td><td>${actions}</td></tr>`;
  },

  /** 新建盘点单：获取当前所有商品库存快照 */
  create() {
    const products = DataStore.list('products');
    if (!products.length) { App.toast('没有商品可盘点', 'warning'); return; }
    const date = new Date().toISOString().slice(0,10);
    const html = `<form id="stocktakeForm"><input type="hidden" name="code" value="${App.genCode('ST-')}">
      <input type="hidden" name="date" value="${date}">
      <h4 style="margin-bottom:12px">盘点商品明细 <span style="font-weight:400;font-size:13px;color:var(--text-muted)">填写实盘数量</span></h4>
      <div style="max-height:400px;overflow-y:auto;border:1px solid var(--border-color);border-radius:6px">
        <table class="line-items-table"><thead><tr><th>商品编号</th><th>名称</th><th>单位</th><th>系统库存</th><th style="width:120px">实盘数量</th><th style="width:120px">差异</th></tr></thead>
          <tbody>${products.map((p, idx) => `<tr>
            <td>${p.code}<input type="hidden" name="items[${idx}][productId]" value="${p.id}">
              <input type="hidden" name="items[${idx}][sysQty]" value="${p.stock||0}"></td>
            <td>${p.name}</td><td>${p.unit||'-'}</td>
            <td style="text-align:center">${p.stock}</td>
            <td><input type="number" class="form-control st-actual" name="items[${idx}][actualQty]" value="${p.stock}" min="0" oninput="StocktakeModule.calcDiff(this)"></td>
            <td><span class="st-diff" style="font-weight:600">0</span></td>
          </tr>`).join('')}</tbody></table></div>
      <div class="form-group" style="margin-top:12px"><label>备注</label><input class="form-control" name="remark"></div></form>`;
    App.showModal('新建盘点单', html, { size:'lg', footer: `<button class="btn" onclick="App.closeModal(this)">取消</button><button class="btn btn-primary" onclick="StocktakeModule.save()">保存盘点单</button>` });
  },

  calcDiff(el) {
    const tr = el.closest('tr');
    const sysQty = parseInt(tr.querySelector('[name$="[sysQty]"]')?.value) || 0;
    const actualQty = parseInt(el.value) || 0;
    const diff = actualQty - sysQty;
    const diffEl = tr.querySelector('.st-diff');
    diffEl.textContent = diff > 0 ? '+' + diff : diff;
    diffEl.style.color = diff > 0 ? 'var(--success)' : diff < 0 ? 'var(--danger)' : 'var(--text-muted)';
  },

  save() {
    const form = document.getElementById('stocktakeForm'); if (!form) return;
    const code = form.querySelector('[name="code"]')?.value;
    const date = form.querySelector('[name="date"]')?.value;
    const remark = form.querySelector('[name="remark"]')?.value;
    // 手动提取 items（避开 serializeForm 的数组限制）
    const items = [];
    form.querySelectorAll('[name$="[productId]"]').forEach(hidden => {
      const idx = hidden.name.match(/\[(\d+)\]/)[1];
      const productId = parseInt(hidden.value);
      const sysQty = parseInt(form.querySelector(`[name="items[${idx}][sysQty]"]`)?.value) || 0;
      const actualQty = parseInt(form.querySelector(`[name="items[${idx}][actualQty]"]`)?.value) || 0;
      items.push({ productId, sysQty, actualQty, diff: actualQty - sysQty });
    });
    DataStore.add('stocktakes', { code, date, status: 'pending', items, remark });
    App.closeModal(document.querySelector('.modal-overlay.show'));
    App.toast('盘点单已创建');
    this.render();
  },

  /** 按盘点结果调整库存 */
  adjust(id) {
    const s = DataStore.find('stocktakes', id); if (!s) return;
    const hasDiff = s.items.some(i => i.diff !== 0);
    if (!hasDiff) { App.toast('所有商品盘点无误，无需调整', 'info'); return; }
    App.confirm('将按盘点差异调整系统库存，确定继续？', () => {
      s.items.forEach(item => {
        if (item.diff !== 0) {
          const prod = DataStore.find('products', item.productId);
          if (prod) DataStore.update('products', item.productId, { stock: item.actualQty });
        }
      });
      DataStore.update('stocktakes', id, { status: 'completed' });
      App.toast('库存已按盘点结果调整');
      this.render();
    });
  },

  deleteItem(id) { App.confirm('确定删除盘点单？', () => { DataStore.remove('stocktakes', id); App.toast('已删除'); this.render(); }); },

  view(id) {
    const s = DataStore.find('stocktakes', id); if (!s) return;
    const profit = s.items.reduce((sum, i) => sum + Math.max(0, i.diff), 0);
    const loss = s.items.reduce((sum, i) => sum + Math.max(0, -i.diff), 0);
    const statusText = s.status === 'completed' ? '已完成' : '盘点中';
    const itemsHtml = s.items.map(i => {
      const p = DataStore.find('products', i.productId);
      const diff = (i.actualQty||0) - (i.sysQty||0);
      const diffColor = diff > 0 ? 'var(--success)' : diff < 0 ? 'var(--danger)' : 'var(--text-muted)';
      const diffSign = diff > 0 ? '+' + diff : diff;
      return `<tr><td>${p?.name||'-'}</td><td>${p?.unit||'-'}</td>
        <td style="text-align:center">${i.sysQty}</td>
        <td style="text-align:center;font-weight:600">${i.actualQty}</td>
        <td style="text-align:center;color:${diffColor};font-weight:600">${diffSign}</td></tr>`;
    }).join('');
    App.showModal(`盘点单详情 - ${s.code}`, `<div class="info-row">${[
      {l:'状态',v:statusText},{l:'日期',v:Utils.date(s.date)},
      {l:'盘盈',v:`<span style="color:var(--success)">+${profit}</span>`},
      {l:'盘亏',v:`<span style="color:var(--danger)">-${loss}</span>`}
    ].map(d=>`<div class="info-item"><span class="info-label">${d.l}</span><span class="info-value">${d.v}</span></div>`).join('')}</div>
    ${s.remark?`<div style="margin-bottom:12px"><strong>备注：</strong>${s.remark}</div>`:''}
    <table><thead><tr><th>商品</th><th>单位</th><th>系统数量</th><th>实盘数量</th><th>差异</th></tr></thead><tbody>${itemsHtml}</tbody></table>`, { size:'lg' });
  }
};

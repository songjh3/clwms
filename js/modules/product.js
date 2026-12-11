/**
 * ProductModule — 独立商品管理（原 basic.js 拆出）
 */
const ProductModule = {
  render() {
    const container = document.getElementById('mainContent');
    const list = DataStore.list('products');
    container.innerHTML = `
      <div class="search-card">
        <div class="search-form">
          <input class="search-input" placeholder="搜索商品名称或编号..." id="prodSearch" oninput="ProductModule.filter()">
          <select class="form-select" id="prodCatFilter" onchange="ProductModule.filter()">
            <option value="">全部分类</option>
            ${[...new Set(list.map(p=>p.category).filter(Boolean))].map(c => `<option value="${c}">${c}</option>`).join('')}
          </select>
        </div>
        <div class="action-bar">
          <button class="btn btn-primary" onclick="ProductModule.showForm()"><i class="fas fa-plus"></i> 新增商品</button>
        </div>
      </div>
      <div class="card">
        <div class="card-header"><h2>商品管理</h2></div>
        <div class="card-body">
          <div class="table-container">
            <table>
              <thead><tr><th>编号</th><th>名称</th><th>分类</th><th>单位</th><th>进价</th><th>售价</th><th>库存</th><th>最低库存</th><th>状态</th><th>操作</th></tr></thead>
              <tbody id="prodTableBody">${this._buildRows(list)}</tbody>
            </table>
          </div>
        </div>
      </div>
    `;
    this._allData = list;
  },

  _buildRows(list) {
    if (!list.length) return '<tr><td colspan="10"><div class="empty-state"><p>暂无商品数据</p></div></td></tr>';
    return list.map(p => {
      const low = p.stock <= p.minStock;
      return `<tr>
        <td>${p.code}</td><td>${p.name}</td>
        <td>${p.category || '-'}</td><td>${p.unit || '-'}</td>
        <td>${Utils.money(p.purchasePrice)}</td><td>${Utils.money(p.salePrice)}</td>
        <td>${p.stock}</td><td>${p.minStock}</td>
        <td>${low ? '<span class="tag tag-red">库存偏低</span>' : '<span class="tag tag-green">正常</span>'}</td>
        <td><button class="btn btn-link" onclick="ProductModule.showForm(${p.id})">编辑</button>
        <button class="btn btn-link danger" onclick="ProductModule.deleteItem(${p.id})">删除</button></td>
      </tr>`;
    }).join('');
  },

  filter() {
    const kw = (document.getElementById('prodSearch')?.value||'').toLowerCase();
    const cat = document.getElementById('prodCatFilter')?.value||'';
    let list = this._allData||[];
    if (kw) list = list.filter(p => p.code.toLowerCase().includes(kw) || p.name.toLowerCase().includes(kw));
    if (cat) list = list.filter(p => p.category === cat);
    const tb = document.getElementById('prodTableBody');
    if (tb) tb.innerHTML = this._buildRows(list);
  },

  showForm(id) {
    const item = id ? DataStore.find('products', id) : null;
    const title = item ? '编辑商品' : '新增商品';
    const html = `
      <form id="productForm">
        <div class="form-row">
          <div class="form-group">
            <label>商品编号</label>
            <input class="form-control" name="code" value="${item?.code || App.genCode('SP')}" ${item ? 'readonly' : ''}>
          </div>
          <div class="form-group">
            <label>商品名称 <span style="color:var(--danger)">*</span></label>
            <input class="form-control" name="name" value="${item?.name || ''}" required>
          </div>
        </div>
        <div class="form-row-3">
          <div class="form-group">
            <label>分类</label>
            <input class="form-control" name="category" value="${item?.category || ''}" placeholder="如：电脑、外设">
          </div>
          <div class="form-group">
            <label>单位</label>
            <input class="form-control" name="unit" value="${item?.unit || '台'}" placeholder="台/个/件">
          </div>
          <div class="form-group">
            <label>最低库存预警</label>
            <input class="form-control" name="minStock" type="number" value="${item?.minStock || 5}">
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>进货价 (¥)</label>
            <input class="form-control" name="purchasePrice" type="number" step="0.01" value="${item?.purchasePrice || ''}">
          </div>
          <div class="form-group">
            <label>销售价 (¥)</label>
            <input class="form-control" name="salePrice" type="number" step="0.01" value="${item?.salePrice || ''}">
          </div>
        </div>
        ${!id ? `<div class="form-group">
          <label>初始库存</label>
          <input class="form-control" name="stock" type="number" value="0">
        </div>` : ''}
      </form>`;
    App.showModal(title, html, {
      footer: `
        <button class="btn" onclick="App.closeModal(this)">取消</button>
        <button class="btn btn-primary" onclick="ProductModule.save(${id || ''})">保存</button>
      `
    });
  },

  save(id) {
    const form = document.getElementById('productForm');
    if (!form) return;
    const data = App.serializeForm(form);
    if (!data.name) { App.toast('请输入商品名称', 'error'); return; }
    data.purchasePrice = parseFloat(data.purchasePrice) || 0;
    data.salePrice = parseFloat(data.salePrice) || 0;
    data.stock = parseInt(data.stock) || 0;
    data.minStock = parseInt(data.minStock) || 0;
    if (id) {
      DataStore.update('products', id, data);
      App.toast('商品已更新');
    } else {
      DataStore.add('products', data);
      App.toast('商品已新增');
    }
    App.closeModal(document.querySelector('.modal-overlay.show'));
    this.render();
  },

  deleteItem(id) {
    App.confirm('确定要删除该商品吗？', () => {
      DataStore.remove('products', id);
      App.toast('已删除');
      this.render();
    });
  }
};

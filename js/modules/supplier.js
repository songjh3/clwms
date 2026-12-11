/**
 * SupplierModule — 独立供应商管理（原 basic.js 拆出）
 */
const SupplierModule = {
  render() {
    const container = document.getElementById('mainContent');
    const list = DataStore.list('suppliers');
    container.innerHTML = `
      <div class="search-card">
        <div class="search-form">
          <input class="search-input" placeholder="搜索供应商名称或编号..." id="supSearch" oninput="SupplierModule.filter()">
        </div>
        <div class="action-bar">
          <button class="btn btn-primary" onclick="SupplierModule.showForm()"><i class="fas fa-plus"></i> 新增供应商</button>
        </div>
      </div>
      <div class="card">
        <div class="card-header"><h2>供应商管理</h2></div>
        <div class="card-body">
          <div class="table-container">
            <table>
              <thead><tr><th>编号</th><th>名称</th><th>联系人</th><th>电话</th><th>地址</th><th>操作</th></tr></thead>
              <tbody id="supTableBody">${this._buildRows(list)}</tbody>
            </table>
          </div>
        </div>
      </div>
    `;
    this._allData = list;
  },

  _buildRows(list) {
    if (!list.length) return '<tr><td colspan="6"><div class="empty-state"><p>暂无供应商数据</p></div></td></tr>';
    return list.map(s => `<tr>
      <td>${s.code}</td><td>${s.name}</td><td>${s.contact||'-'}</td><td>${s.phone||'-'}</td><td>${s.address||'-'}</td>
      <td>
        <button class="btn btn-link" onclick="SupplierModule.showForm(${s.id})">编辑</button>
        <button class="btn btn-link danger" onclick="SupplierModule.deleteItem(${s.id})">删除</button>
      </td>
    </tr>`).join('');
  },

  filter() {
    const kw = (document.getElementById('supSearch')?.value||'').toLowerCase();
    let list = this._allData||[];
    if (kw) list = list.filter(s => s.code.toLowerCase().includes(kw) || s.name.toLowerCase().includes(kw) || (s.contact||'').toLowerCase().includes(kw));
    const tb = document.getElementById('supTableBody');
    if (tb) tb.innerHTML = this._buildRows(list);
  },

  showForm(id) {
    const item = id ? DataStore.find('suppliers', id) : null;
    const title = item ? '编辑供应商' : '新增供应商';
    const html = `
      <form id="supplierForm">
        <div class="form-row">
          <div class="form-group">
            <label>供应商编号</label>
            <input class="form-control" name="code" value="${item?.code || App.genCode('GYS')}" ${item ? 'readonly' : ''}>
          </div>
          <div class="form-group">
            <label>供应商名称 <span style="color:var(--danger)">*</span></label>
            <input class="form-control" name="name" value="${item?.name || ''}" required>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>联系人</label>
            <input class="form-control" name="contact" value="${item?.contact || ''}">
          </div>
          <div class="form-group">
            <label>联系电话</label>
            <input class="form-control" name="phone" value="${item?.phone || ''}">
          </div>
        </div>
        <div class="form-group">
          <label>地址</label>
          <input class="form-control" name="address" value="${item?.address || ''}">
        </div>
      </form>`;
    App.showModal(title, html, {
      footer: `
        <button class="btn" onclick="App.closeModal(this)">取消</button>
        <button class="btn btn-primary" onclick="SupplierModule.save(${id || ''})">保存</button>
      `
    });
  },

  save(id) {
    const form = document.getElementById('supplierForm');
    if (!form) return;
    const data = App.serializeForm(form);
    if (!data.name) { App.toast('请输入供应商名称', 'error'); return; }
    if (id) {
      DataStore.update('suppliers', id, data);
      App.toast('供应商已更新');
    } else {
      DataStore.add('suppliers', data);
      App.toast('供应商已新增');
    }
    App.closeModal(document.querySelector('.modal-overlay.show'));
    this.render();
  },

  deleteItem(id) {
    App.confirm('确定要删除该供应商吗？', () => {
      DataStore.remove('suppliers', id);
      App.toast('已删除');
      this.render();
    });
  }
};

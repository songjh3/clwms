/**
 * CustomerModule — 独立客户管理（原 basic.js 拆出）
 */
const CustomerModule = {
  render() {
    const container = document.getElementById('mainContent');
    const list = DataStore.list('customers');
    container.innerHTML = `
      <div class="search-card">
        <div class="search-form">
          <input class="search-input" placeholder="搜索客户名称或编号..." id="cusSearch" oninput="CustomerModule.filter()">
        </div>
        <div class="action-bar">
          <button class="btn btn-primary" onclick="CustomerModule.showForm()"><i class="fas fa-plus"></i> 新增客户</button>
        </div>
      </div>
      <div class="card">
        <div class="card-header"><h2>客户管理</h2></div>
        <div class="card-body">
          <div class="table-container">
            <table>
              <thead><tr><th>编号</th><th>名称</th><th>联系人</th><th>电话</th><th>地址</th><th>操作</th></tr></thead>
              <tbody id="cusTableBody">${this._buildRows(list)}</tbody>
            </table>
          </div>
        </div>
      </div>
    `;
    this._allData = list;
  },

  _buildRows(list) {
    if (!list.length) return '<tr><td colspan="6"><div class="empty-state"><p>暂无客户数据</p></div></td></tr>';
    return list.map(c => `<tr><td>${c.code}</td><td>${c.name}</td><td>${c.contact||'-'}</td><td>${c.phone||'-'}</td><td>${c.address||'-'}</td>
      <td><button class="btn btn-link" onclick="CustomerModule.showForm(${c.id})">编辑</button>
      <button class="btn btn-link danger" onclick="CustomerModule.deleteItem(${c.id})">删除</button></td></tr>`).join('');
  },

  filter() {
    const kw = (document.getElementById('cusSearch')?.value||'').toLowerCase();
    let list = this._allData||[];
    if (kw) list = list.filter(c => c.code.toLowerCase().includes(kw) || c.name.toLowerCase().includes(kw) || (c.contact||'').toLowerCase().includes(kw));
    const tb = document.getElementById('cusTableBody');
    if (tb) tb.innerHTML = this._buildRows(list);
  },

  showForm(id) {
    const item = id ? DataStore.find('customers', id) : null;
    const title = item ? '编辑客户' : '新增客户';
    const html = `
      <form id="customerForm">
        <div class="form-row">
          <div class="form-group">
            <label>客户编号</label>
            <input class="form-control" name="code" value="${item?.code || App.genCode('KH')}" ${item ? 'readonly' : ''}>
          </div>
          <div class="form-group">
            <label>客户名称 <span style="color:var(--danger)">*</span></label>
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
        <button class="btn btn-primary" onclick="CustomerModule.save(${id || ''})">保存</button>
      `
    });
  },

  save(id) {
    const form = document.getElementById('customerForm');
    if (!form) return;
    const data = App.serializeForm(form);
    if (!data.name) { App.toast('请输入客户名称', 'error'); return; }
    if (id) {
      DataStore.update('customers', id, data);
      App.toast('客户已更新');
    } else {
      DataStore.add('customers', data);
      App.toast('客户已新增');
    }
    App.closeModal(document.querySelector('.modal-overlay.show'));
    this.render();
  },

  deleteItem(id) {
    App.confirm('确定要删除该客户吗？', () => {
      DataStore.remove('customers', id);
      App.toast('已删除');
      this.render();
    });
  }
};

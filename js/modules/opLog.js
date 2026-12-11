/**
 * OpLogModule — 操作日志（系统审计，星云ERP 复刻）
 * 自动记录 DataStore 的 add/update/remove 操作
 */
const OpLogModule = {
  render() {
    const container = document.getElementById('mainContent');
    const list = DataStore.list('opLogs').reverse();
    container.innerHTML = `<div class="card"><div class="card-header"><h2>操作日志</h2></div><div class="card-body">
      <div class="toolbar">
        <input class="search-input" placeholder="搜索操作人或模块..." id="logSearch" oninput="OpLogModule.search()">
        <select class="form-select" id="logActionFilter" onchange="OpLogModule.search()">
          <option value="">全部操作</option><option value="新增">新增</option><option value="更新">更新</option><option value="删除">删除</option>
        </select>
        <button class="btn btn-sm" onclick="OpLogModule.clear()"><i class="fas fa-trash"></i> 清空日志</button>
        <span style="color:var(--text-muted);font-size:13px">共 ${list.length} 条</span></div>
      <div class="table-container"><table><thead><tr><th>时间</th><th>操作人</th><th>模块</th><th>操作</th><th>描述</th></tr></thead>
        <tbody id="logTableBody">${this._rows(list)}</tbody></table></div></div></div>`;
    this._allLogs = list;
  },

  _rows(list) {
    if (!list.length) return '<tr><td colspan="5"><div class="empty-state"><i class="fas fa-history"></i><p>暂无操作日志</p></div></td></tr>';
    return list.map(l => `<tr><td>${new Date(l.time).toLocaleString('zh-CN')}</td><td>${l.user||'系统'}</td>
      <td><span class="tag tag-blue">${l.module}</span></td>
      <td>${l.action === '新增' ? '<span class="tag tag-green">新增</span>' : l.action === '删除' ? '<span class="tag tag-red">删除</span>' : '<span class="tag tag-orange">更新</span>'}</td>
      <td>${l.desc||''}</td></tr>`).join('');
  },

  search() {
    const kw = document.getElementById('logSearch')?.value?.toLowerCase()||'';
    const act = document.getElementById('logActionFilter')?.value||'';
    let list = this._allLogs||[];
    if (kw) list = list.filter(l => (l.user||'').toLowerCase().includes(kw) || (l.module||'').toLowerCase().includes(kw) || (l.desc||'').toLowerCase().includes(kw));
    if (act) list = list.filter(l => l.action === act);
    const tb = document.getElementById('logTableBody');
    if (tb) tb.innerHTML = this._rows(list);
  },

  clear() {
    App.confirm('确定清空所有操作日志？', () => { DataStore.clear('opLogs'); App.toast('已清空'); this.render(); });
  }
};

// 自动日志拦截器：包装 DataStore 的关键方法
(function() {
  const origAdd = DataStore.add;
  const origUpdate = DataStore.update;
  const origRemove = DataStore.remove;
  const skip = ['opLogs', 'seeded'];

  DataStore.add = function(collection, record) {
    const result = origAdd.call(this, collection, record);
    if (!skip.includes(collection)) {
      const log = { time: Date.now(), user: '管理员', module: collection, action: '新增', desc: `新增 ${collection} #${record.id}` };
      const list = JSON.parse(localStorage.getItem('erp_opLogs')) || [];
      list.push(log);
      localStorage.setItem('erp_opLogs', JSON.stringify(list));
    }
    return result;
  };

  DataStore.update = function(collection, id, changes) {
    const result = origUpdate.call(this, collection, id, changes);
    if (!skip.includes(collection)) {
      const log = { time: Date.now(), user: '管理员', module: collection, action: '更新', desc: `更新 ${collection} #${id}` };
      const list = JSON.parse(localStorage.getItem('erp_opLogs')) || [];
      list.push(log);
      localStorage.setItem('erp_opLogs', JSON.stringify(list));
    }
    return result;
  };

  DataStore.remove = function(collection, id) {
    const result = origRemove.call(this, collection, id);
    if (!skip.includes(collection)) {
      const log = { time: Date.now(), user: '管理员', module: collection, action: '删除', desc: `删除 ${collection} #${id}` };
      const list = JSON.parse(localStorage.getItem('erp_opLogs')) || [];
      list.push(log);
      localStorage.setItem('erp_opLogs', JSON.stringify(list));
    }
    return result;
  };
})();

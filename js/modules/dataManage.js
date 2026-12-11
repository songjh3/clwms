/**
 * DataManageModule — 数据维护（独立页面，原 system.js 拆出）
 */
const DataManageModule = {
  render() {
    const container = document.getElementById('mainContent');
    const cols = [
      {key:'suppliers',name:'供应商数据',icon:'fa-truck'},
      {key:'customers',name:'客户数据',icon:'fa-user-friends'},
      {key:'products',name:'商品数据',icon:'fa-box'},
      {key:'purchases',name:'采购单据',icon:'fa-truck-loading'},
      {key:'sales',name:'销售单据',icon:'fa-shopping-cart'},
      {key:'payments',name:'付款记录',icon:'fa-credit-card'},
      {key:'receipts',name:'收款记录',icon:'fa-hand-holding-usd'},
      {key:'users',name:'用户数据',icon:'fa-users'}
    ];
    container.innerHTML = `<div class="card"><div class="card-header"><h2>数据维护</h2></div><div class="card-body">
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px;margin-bottom:24px">
        ${cols.map(c => `<div class="card" style="margin:0"><div class="card-body" style="display:flex;align-items:center;justify-content:space-between">
          <div><i class="fas ${c.icon}" style="color:var(--primary);margin-right:8px"></i><strong>${c.name}</strong><span style="color:var(--text-muted);margin-left:8px">${DataStore.list(c.key).length} 条</span></div>
          <button class="btn btn-sm btn-danger" onclick="DataManageModule.clear('${c.key}')"><i class="fas fa-trash"></i> 清空</button>
        </div></div>`).join('')}
      </div>
      <div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:16px">
        <button class="btn btn-danger" onclick="DataManageModule.reset()"><i class="fas fa-exclamation-triangle"></i> 重置所有数据</button>
        <button class="btn" onclick="DataManageModule.exportData()"><i class="fas fa-download"></i> 导出JSON</button>
        <button class="btn" onclick="DataManageModule.importData()"><i class="fas fa-upload"></i> 导入JSON</button>
      </div>
      <div style="padding:16px;background:#fffbe6;border-radius:6px;border:1px solid #ffe58f">
        <p style="color:#ad6800;font-size:13px"><i class="fas fa-info-circle"></i> 操作不可恢复，建议先导出备份。</p>
      </div></div></div>`;
  },

  clear(key) {
    const names = {suppliers:'供应商',customers:'客户',products:'商品',purchases:'采购单据',sales:'销售单据',payments:'付款记录',receipts:'收款记录',users:'用户'};
    App.confirm(`确定清空${names[key]||key}？`, () => { DataStore.clear(key); App.toast('已清空'); this.render(); });
  },

  reset() {
    App.confirm('重置所有数据并重新初始化？', () => {
      ['suppliers','customers','products','purchases','sales','payments','receipts','users','purchaseRequisitions','purchaseInbounds','salesOrders','salesOutbounds','settings','seeded'].forEach(k => localStorage.removeItem('erp_'+k));
      DataStore.seed(); App.toast('已重置'); this.render();
      document.querySelector('.menu-item[data-module="dashboard"]')?.click();
    });
  },

  exportData() {
    const collections = ['suppliers','customers','products','purchases','sales','payments','receipts','users','purchaseRequisitions','purchaseInbounds','salesOrders','salesOutbounds'];
    const exp = {}; collections.forEach(k => { exp[k] = DataStore.list(k); });
    exp.settings = (()=>{try{return JSON.parse(localStorage.getItem('erp_settings'))||{}}catch{return {}}})();
    exp.exportedAt = new Date().toISOString();
    const blob = new Blob([JSON.stringify(exp,null,2)], {type:'application/json'});
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `erp_backup_${new Date().toISOString().slice(0,10)}.json`; a.click();
    App.toast('导出成功');
  },

  importData() {
    App.showModal('导入数据', `<form id="importForm"><div class="form-group"><label>选择JSON备份文件</label><input class="form-control" type="file" id="importFileInput" accept=".json"></div><div style="padding:12px;background:#fffbe6;border-radius:6px;border:1px solid #ffe58f"><p style="color:#ad6800;font-size:13px"><i class="fas fa-info-circle"></i> 导入将覆盖当前数据。</p></div></form>`,
    { size:'sm', footer: `<button class="btn" onclick="App.closeModal(this)">取消</button><button class="btn btn-primary" onclick="DataManageModule.doImport()">导入</button>` });
  },

  doImport() {
    const fileInput = document.getElementById('importFileInput');
    if (!fileInput||!fileInput.files[0]) { App.toast('请选择文件', 'error'); return; }
    const reader = new FileReader();
    reader.onload = function(e) {
      try {
        const data = JSON.parse(e.target.result);
        const cols = ['suppliers','customers','products','purchases','sales','payments','receipts','users','purchaseRequisitions','purchaseInbounds','salesOrders','salesOutbounds'];
        let count = 0;
        cols.forEach(k => { if (data[k]&&Array.isArray(data[k])) { localStorage.setItem('erp_'+k, JSON.stringify(data[k])); count += data[k].length; } });
        if (data.settings) localStorage.setItem('erp_settings', JSON.stringify(data.settings));
        App.closeModal(document.querySelector('.modal-overlay.show'));
        App.toast(`导入成功，共 ${count} 条`);
        DataManageModule.render();
        document.querySelector('.menu-item[data-module="dashboard"]')?.click();
      } catch(err) { App.toast('文件格式错误', 'error'); }
    };
    reader.readAsText(fileInput.files[0]);
  }
};

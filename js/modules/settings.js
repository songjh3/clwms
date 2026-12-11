/**
 * SettingsModule — 系统设置（独立页面，原 system.js 拆出）
 */
const SettingsModule = {
  render() {
    const container = document.getElementById('mainContent');
    const settings = this._get();
    container.innerHTML = `<div class="card"><div class="card-header"><h2>系统设置</h2></div><div class="card-body">
      <form id="settingsForm">
        <div class="form-row"><div class="form-group"><label>公司名称</label><input class="form-control" name="companyName" value="${settings.companyName||''}"></div>
          <div class="form-group"><label>联系人</label><input class="form-control" name="contact" value="${settings.contact||''}"></div></div>
        <div class="form-row"><div class="form-group"><label>联系电话</label><input class="form-control" name="phone" value="${settings.phone||''}"></div>
          <div class="form-group"><label>地址</label><input class="form-control" name="address" value="${settings.address||''}"></div></div>
        <div class="form-group"><label>系统说明</label><textarea class="form-control" name="description" rows="3">${settings.description||''}</textarea></div>
        <div style="margin-top:16px"><button type="button" class="btn btn-primary" onclick="SettingsModule.save()"><i class="fas fa-save"></i> 保存设置</button></div>
      </form></div></div>`;
  },

  _get() { try { return JSON.parse(localStorage.getItem('erp_settings'))||{}; } catch { return {}; } },

  save() {
    const form = document.getElementById('settingsForm'); if (!form) return;
    localStorage.setItem('erp_settings', JSON.stringify(App.serializeForm(form)));
    App.toast('系统设置已保存');
  }
};

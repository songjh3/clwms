/**
 * SettleSheetModule — 结算单（核销结算，星云ERP结算模块复刻）
 * 对账单审核后 → 创建结算单进行核销 → 支持预付款抵扣
 */
const SettleSheetModule = {
  render() {
    const container = document.getElementById('mainContent');
    const list = DataStore.list('settleSheets');
    container.innerHTML = `
      <div class="search-card">
        <div class="search-form">
          <input class="search-input" placeholder="搜索单号或对方名称..." id="stlSearch" oninput="SettleSheetModule.filter()">
          <select class="form-select" id="stlTypeFilter" onchange="SettleSheetModule.filter()">
            <option value="">全部类型</option>
            <option value="supplier">应付</option>
            <option value="customer">应收</option>
          </select>
        </div>
        <div class="action-bar">
          <button class="btn btn-primary" onclick="SettleSheetModule.showForm()"><i class="fas fa-plus"></i> 新建结算单</button>
        </div>
      </div>
      <div class="card"><div class="card-header"><h2>结算单</h2></div><div class="card-body">
      <div class="table-container"><table><thead><tr><th>单号</th><th>对方</th><th>类型</th><th>对账单号</th><th>结算金额</th><th>核销预付款</th><th>实付金额</th><th>状态</th><th>操作</th></tr></thead>
        <tbody id="stlTableBody">${this._buildRows(list)}</tbody></table></div></div></div>`;
    this._allData = list;
  },

  _buildRows(list) {
    if (!list.length) return '<tr><td colspan="9"><div class="empty-state"><i class="fas fa-file-invoice-dollar"></i><p>暂无结算单</p></div></td></tr>';
    return list.map(s => this._row(s)).join('');
  },

  filter() {
    const kw = (document.getElementById('stlSearch')?.value||'').toLowerCase();
    const tp = document.getElementById('stlTypeFilter')?.value||'';
    let list = this._allData||[];
    if (kw) list = list.filter(s => s.code.toLowerCase().includes(kw) || (DataStore.find(s.partyType==='supplier'?'suppliers':'customers',s.partyId)?.name||'').toLowerCase().includes(kw));
    if (tp) list = list.filter(s => s.partyType === tp);
    const tb = document.getElementById('stlTableBody');
    if (tb) tb.innerHTML = this._buildRows(list);
  },

  _row(s) {
    const party = s.partyType === 'supplier' ? DataStore.find('suppliers', s.partyId) : DataStore.find('customers', s.partyId);
    const cs = DataStore.find(s.partyType === 'supplier' ? 'supplierCheckSheets' : 'customerCheckSheets', s.checkSheetId);
    const writeoff = s.writeoffAmount||0;
    const paid = s.paidAmount||0;
    const statusHtml = s.status === 'paid' ? '<span class="tag tag-green">已结清</span>' : '<span class="tag tag-blue">已结算</span>';
    return `<tr><td>${s.code}</td><td>${party?.name||'-'}</td>
      <td><span class="tag ${s.partyType==='supplier'?'tag-orange':'tag-blue'}">${s.partyType==='supplier'?'应付':'应收'}</span></td>
      <td>${cs?.code||'-'}</td><td>${Utils.money(s.totalAmount)}</td>
      <td style="color:var(--warning)">${Utils.money(writeoff)}</td><td style="font-weight:600">${Utils.money(paid)}</td>
      <td>${statusHtml}</td>
      <td><button class="btn btn-link" onclick="SettleSheetModule.view(${s.id})">查看</button></td></tr>`;
  },

  showForm() {
    // 显示已审核的对账单
    const supplierCS = DataStore.list('supplierCheckSheets').filter(c => c.status === 'approved' || c.status === 'partial');
    const customerCS = DataStore.list('customerCheckSheets').filter(c => c.status === 'approved' || c.status === 'partial');
    const allCS = [...supplierCS.map(c => ({...c, partyType: 'supplier', csCollection: 'supplierCheckSheets'})),
      ...customerCS.map(c => ({...c, partyType: 'customer', csCollection: 'customerCheckSheets'}))];
    if (!allCS.length) { App.toast('没有已审核的对账单需要结算','warning'); return; }
    const date = new Date().toISOString().slice(0,10);
    const html = `<form id="settleForm">
      <div class="form-row"><div class="form-group"><label>结算单号</label><input class="form-control" name="code" value="${App.genCode('STL-')}" readonly></div>
        <div class="form-group"><label>结算日期</label><input class="form-control" name="date" type="date" value="${date}"></div></div>
      <div class="form-group"><label>选择对账单 <span style="color:var(--danger)">*</span></label>
        <select class="form-control" id="settleCS" required onchange="SettleSheetModule.onCSChange()">
          <option value="">请选择</option>${allCS.map(c => {
            const party = c.partyType === 'supplier' ? DataStore.find('suppliers', c.partyId) : DataStore.find('customers', c.partyId);
            const totalPaid = (c.payments||[]).reduce((s,p)=>s+(p.amount||0),0);
            const remain = c.finalAmount - totalPaid;
            if (remain <= 0) return '';
            return `<option value="${c.id}" data-party-type="${c.partyType}" data-party-id="${c.partyId}" data-collection="${c.csCollection}" data-remain="${remain}" data-code="${c.code}" data-amount="${c.finalAmount}">${c.code} - ${party?.name||''} 剩余${Utils.money(remain)}</option>`;
          }).join('')}</select></div>
      <div class="form-row" id="settleDetail" style="display:none">
        <div class="form-group"><label>结算金额</label><input class="form-control" id="settleAmount" readonly></div>
        <div class="form-group"><label>已付/已收</label><input class="form-control" id="settlePaid" readonly></div></div>
      <div id="settlePrepaySection" style="display:none">
        <h4 style="margin:12px 0 8px">核销预付款/预收款</h4>
        <div id="settlePrepayList"></div></div>
      <div class="form-row" id="settlePayRow" style="display:none">
        <div class="form-group"><label>实付/实收金额 (¥)</label><input class="form-control" name="paidAmount" type="number" step="0.01" min="0"></div>
        <div class="form-group"><label>方式</label><select class="form-control" name="method"><option>银行转账</option><option>现金</option><option>微信支付</option><option>支付宝</option></select></div></div>
      <div class="form-group" style="margin-top:8px"><label>备注</label><input class="form-control" name="remark"></div></form>`;
    App.showModal('新建结算单', html, { size:'lg', footer: `<button class="btn" onclick="App.closeModal(this)">取消</button><button class="btn btn-primary" onclick="SettleSheetModule.save()">确认结算</button>` });
  },

  onCSChange() {
    const sel = document.getElementById('settleCS'); if (!sel) return;
    const opt = sel.selectedOptions[0]; if (!opt) { document.getElementById('settleDetail').style.display='none'; document.getElementById('settlePrepaySection').style.display='none'; return; }
    const remain = parseFloat(opt.dataset.remain);
    const totalAmt = parseFloat(opt.dataset.amount);
    const paid = totalAmt - remain;
    document.getElementById('settleDetail').style.display = 'flex';
    document.getElementById('settleAmount').value = Utils.money(totalAmt);
    document.getElementById('settlePaid').value = Utils.money(paid);

    // 显示可核销预付款/预收款
    const partyType = opt.dataset.partyType;
    const partyId = parseInt(opt.dataset.partyId);
    const prepayCollection = partyType === 'supplier' ? 'supplierPrepayments' : 'customerPrepayments';
    const prepays = DataStore.list(prepayCollection).filter(p => p[partyType === 'supplier' ? 'supplierId' : 'customerId'] === partyId && (p.balance||0) > 0);
    const prepaySection = document.getElementById('settlePrepaySection');
    if (prepays.length) {
      prepaySection.style.display = 'block';
      document.getElementById('settlePrepayList').innerHTML = prepays.map(p =>
        `<label style="display:flex;align-items:center;padding:8px;gap:8px;border-bottom:1px solid var(--border-color)">
          <input type="checkbox" name="prepayIds" value="${p.id}" data-balance="${p.balance}" data-collection="${prepayCollection}" onchange="SettleSheetModule.calcPayAmount()">
          ${p.code} 余额 ${Utils.money(p.balance)}
          <input type="number" class="form-control" style="width:120px;margin-left:auto" name="prepayAmounts" min="0" max="${p.balance}" disabled value="0">
        </label>`
      ).join('');
      document.querySelectorAll('[name="prepayIds"]').forEach(cb => cb.addEventListener('change', function() {
        const inp = this.closest('label').querySelector('[name="prepayAmounts"]');
        inp.disabled = !this.checked; if (this.checked) inp.value = Math.min(parseFloat(inp.max), remain); else inp.value = 0;
        SettleSheetModule.calcPayAmount();
      }));
    } else {
      prepaySection.style.display = 'none';
    }
    document.getElementById('settlePayRow').style.display = 'flex';
    document.querySelector('[name="paidAmount"]').value = remain;
    this.calcPayAmount();
  },

  calcPayAmount() {
    let writeoffTotal = 0;
    document.querySelectorAll('[name="prepayIds"]:checked').forEach(cb => {
      const inp = cb.closest('label').querySelector('[name="prepayAmounts"]');
      writeoffTotal += parseFloat(inp?.value)||0;
    });
    const remain = parseFloat(document.getElementById('settleCS')?.selectedOptions[0]?.dataset?.remain)||0;
    document.querySelector('[name="paidAmount"]').value = Math.max(0, remain - writeoffTotal);
  },

  save() {
    const form = document.getElementById('settleForm'); if (!form) return;
    const sel = document.getElementById('settleCS'); if (!sel.value) { App.toast('请选择对账单','error'); return; }
    const opt = sel.selectedOptions[0];
    const csId = parseInt(opt.value);
    const partyType = opt.dataset.partyType;
    const partyId = parseInt(opt.dataset.partyId);
    const csCollection = opt.dataset.collection;
    const remain = parseFloat(opt.dataset.remain);
    const cs = DataStore.find(csCollection, csId);
    if (!cs) return;

    let writeoffAmount = 0;
    document.querySelectorAll('[name="prepayIds"]:checked').forEach(cb => {
      const inp = cb.closest('label').querySelector('[name="prepayAmounts"]');
      const amt = parseFloat(inp?.value)||0;
      if (amt > 0) {
        const prepayColl = cb.dataset.collection;
        const prepay = DataStore.find(prepayColl, parseInt(cb.value));
        if (prepay) DataStore.update(prepayColl, parseInt(cb.value), { balance: Math.max(0, (prepay.balance||0)-amt) });
        writeoffAmount += amt;
      }
    });

    const paidAmount = Math.max(0, remain - writeoffAmount);
    const code = document.querySelector('[name="code"]')?.value;
    const date = document.querySelector('[name="date"]')?.value;
    const remark = document.querySelector('[name="remark"]')?.value||'';

    // 创建结算单
    DataStore.add('settleSheets', { code, partyType, partyId, checkSheetId: csId, totalAmount: cs.finalAmount, writeoffAmount, paidAmount, status: paidAmount > 0 ? 'partial' : 'paid', date, remark });

    // 更新对账单状态
    const newPayments = [...(cs.payments||[])];
    if (paidAmount > 0) newPayments.push({ type: partyType === 'supplier' ? 'payment' : 'receipt', prepaymentType: null, prepaymentId: null, amount: paidAmount });
    if (writeoffAmount > 0) newPayments.push({ type: 'writeoff', prepaymentType: null, prepaymentId: null, amount: writeoffAmount });
    const newTotal = newPayments.reduce((s,p)=>s+(p.amount||0),0);
    DataStore.update(csCollection, csId, { payments: newPayments, status: newTotal >= cs.finalAmount ? 'paid' : 'partial' });

    App.closeModal(document.querySelector('.modal-overlay.show'));
    App.toast('结算成功');
    this.render();
  },

  view(id) {
    const s = DataStore.find('settleSheets', id); if (!s) return;
    const party = s.partyType === 'supplier' ? DataStore.find('suppliers', s.partyId) : DataStore.find('customers', s.partyId);
    const cs = DataStore.find(s.partyType === 'supplier' ? 'supplierCheckSheets' : 'customerCheckSheets', s.checkSheetId);
    const statusText = s.status === 'paid' ? '已结清' : '已结算';
    App.showModal(`结算单详情 - ${s.code}`, `<div class="info-row">${[{l:'类型',v:s.partyType==='supplier'?'应付':'应收'},{l:'对方',v:party?.name},{l:'状态',v:statusText},{l:'日期',v:Utils.date(s.date)},{l:'对账单',v:cs?.code}].map(d=>`<div class="info-item"><span class="info-label">${d.l}</span><span class="info-value">${d.v||'-'}</span></div>`).join('')}</div>
      <table><tr><td>结算金额</td><td>${Utils.money(s.totalAmount)}</td></tr>
      <tr><td>核销预付款</td><td style="color:var(--warning)">${Utils.money(s.writeoffAmount)}</td></tr>
      <tr><td><strong>实付金额</strong></td><td><strong>${Utils.money(s.paidAmount)}</strong></td></tr></table>`,{size:'sm'});
  }
};

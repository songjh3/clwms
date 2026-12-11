/**
 * ReconModule — 对账结算管理
 * 勾选单据 → 生成对账单 → 扣款/加费 → 审核 → 收付款核销（支持预收预付）
 */
const ReconModule = {
  render() {
    const container = document.getElementById('mainContent');
    const list = DataStore.list('reconciliationStatements');
    container.innerHTML = `<div class="card"><div class="card-header"><h2>对账结算</h2></div><div class="card-body">
      <div class="toolbar"><button class="btn btn-primary" onclick="ReconModule.showCreateForm()"><i class="fas fa-plus"></i> 新建对账单</button>
        <span style="color:var(--text-muted);font-size:13px">共 ${list.length} 单</span></div>
      <div class="table-container"><table><thead><tr><th>单号</th><th>类型</th><th>对方</th><th>总额</th><th>扣款</th><th>加费</th><th>结算金额</th><th>已付</th><th>状态</th><th>操作</th></tr></thead>
        <tbody>${list.length ? list.map(r => this._row(r)).join('') : `<tr><td colspan="10"><div class="empty-state"><i class="fas fa-file-invoice"></i><p>暂无对账单</p></div></td></tr>`}</tbody></table></div></div></div>`;
  },

  _row(r) {
    const party = r.partyType === 'customer' ? DataStore.find('customers', r.partyId)
      : r.partyType === 'supplier' ? DataStore.find('suppliers', r.partyId)
      : DataStore.find('carriers', r.partyId);
    const typeColor = r.type === '应收' ? 'tag-blue' : 'tag-orange';
    const statusMap = { pending: '<span class="tag tag-orange">待审核</span>', approved: '<span class="tag tag-blue">已审核</span>', partial: '<span class="tag tag-blue">部分收付</span>', paid: '<span class="tag tag-green">已完成</span>' };
    const totalPaid = (r.payments||[]).reduce((s,p) => s+(p.amount||0), 0);
    let actions = `<button class="btn btn-link" onclick="ReconModule.view(${r.id})">查看</button>`;
    if (r.status === 'pending') {
      actions += `<button class="btn btn-link" style="color:var(--success)" onclick="ReconModule.approve(${r.id})">审核</button>`;
      actions += `<button class="btn btn-link danger" onclick="ReconModule.deleteItem(${r.id})">删除</button>`;
    }
    if (r.status === 'approved' || r.status === 'partial') {
      const payLabel = r.type === '应收' ? '收款' : '付款';
      actions += `<button class="btn btn-link" style="color:var(--primary)" onclick="ReconModule.showPayForm(${r.id})">${payLabel}</button>`;
    }
    return `<tr><td>${r.code}</td><td><span class="tag ${typeColor}">${r.type}</span></td><td>${party?.name||'-'}</td>
      <td>${Utils.money(r.totalAmount)}</td><td style="color:var(--danger)">${Utils.money(r.deductions)}</td>
      <td style="color:var(--success)">${Utils.money(r.additionalFees)}</td>
      <td><strong>${Utils.money(r.finalAmount)}</strong></td>
      <td>${Utils.money(totalPaid)}</td><td>${statusMap[r.status]||'-'}</td><td>${actions}</td></tr>`;
  },

  /** 新建对账单：选择单据 */
  showCreateForm() {
    const availDocs = [];
    // 已审核/部分收付的销售订单（应收）
    DataStore.list('salesOrders').filter(o => o.status==='approved'||o.status==='partial').forEach(o => {
      const cus = DataStore.find('customers', o.customerId);
      availDocs.push({ docType:'salesOrder', docId:o.id, docCode:o.code, partyType:'customer', partyId:o.customerId, partyName:cus?.name, amount:o.totalAmount, label:`销售订单 ${o.code} - ${cus?.name||''} ${Utils.money(o.totalAmount)}` });
    });
    // 已完成的采购申请单（应付）
    DataStore.list('purchaseRequisitions').filter(r => r.status==='completed').forEach(r => {
      const sup = DataStore.find('suppliers', r.supplierId);
      availDocs.push({ docType:'purchaseRequisition', docId:r.id, docCode:r.code, partyType:'supplier', partyId:r.supplierId, partyName:sup?.name, amount:r.totalAmount, label:`采购单 ${r.code} - ${sup?.name||''} ${Utils.money(r.totalAmount)}` });
    });

    if (!availDocs.length) { App.toast('没有可对账的单据，请先完成采购入库或销售发货', 'warning'); return; }

    const html = `<form id="reconForm">
      <div class="form-row"><div class="form-group"><label>对账单号</label><input class="form-control" name="code" value="${App.genCode('RECON-')}" readonly></div>
        <div class="form-group"><label>类型</label><select class="form-control" name="type" id="reconType" onchange="ReconModule.filterDocs()"><option value="应收">应收（客户）</option><option value="应付">应付（供应商）</option></select></div></div>
      <div class="form-group"><label>对账日期</label><input class="form-control" name="date" type="date" value="${new Date().toISOString().slice(0,10)}"></div>
      <div class="form-group"><label>备注</label><input class="form-control" name="remark"></div>
      <h4 style="margin:16px 0 8px;font-size:15px">选择对账单据 <span style="font-weight:400;font-size:13px;color:var(--text-muted)">（勾选需要结算的单据）</span></h4>
      <div id="reconDocList" style="max-height:300px;overflow-y:auto;border:1px solid var(--border-color);border-radius:6px;padding:8px">${availDocs.map(d => `<label style="display:flex;align-items:center;padding:8px 12px;cursor:pointer;border-bottom:1px solid var(--border-color);gap:8px"><input type="checkbox" name="docIds" value="${d.docId}" data-type="${d.docType}" data-party="${d.partyType}" data-partyid="${d.partyId}" data-party-name="${d.partyName}" data-amount="${d.amount}" data-code="${d.docCode}" onchange="ReconModule.updateSelected()"> ${d.label}</label>`).join('')}</div>
      <div style="margin-top:12px;display:flex;justify-content:space-between">
        <span>已选 <strong id="reconSelectedCount">0</strong> 单</span>
        <span>合计：<strong id="reconSelectedTotal">¥0.00</strong></span></div>
      <div class="form-row" style="margin-top:16px">
        <div class="form-group"><label>扣款 (¥)</label><input class="form-control" name="deductions" type="number" step="0.01" value="0" oninput="ReconModule.calcFinal()"></div>
        <div class="form-group"><label>增加费用 (¥)</label><input class="form-control" name="additionalFees" type="number" step="0.01" value="0" oninput="ReconModule.calcFinal()"></div></div>
      <div style="text-align:right;font-size:16px;margin-top:8px">结算金额：<strong id="reconFinalAmount" style="font-size:20px;color:var(--primary)">¥0.00</strong></div></form>`;
    App.showModal('新建对账单', html, { size:'lg', footer: `<button class="btn" onclick="App.closeModal(this)">取消</button><button class="btn btn-primary" onclick="ReconModule.saveCreate()">创建对账单</button>` });
    this._availDocs = availDocs;
  },

  filterDocs() {
    const type = document.getElementById('reconType')?.value;
    const container = document.getElementById('reconDocList');
    const docs = this._availDocs||[];
    const filtered = type === '应收' ? docs.filter(d => d.partyType === 'customer') : docs.filter(d => d.partyType === 'supplier');
    container.innerHTML = filtered.map(d => `<label style="display:flex;align-items:center;padding:8px 12px;cursor:pointer;border-bottom:1px solid var(--border-color);gap:8px"><input type="checkbox" name="docIds" value="${d.docId}" data-type="${d.docType}" data-party="${d.partyType}" data-partyid="${d.partyId}" data-party-name="${d.partyName}" data-amount="${d.amount}" data-code="${d.docCode}" onchange="ReconModule.updateSelected()"> ${d.label}</label>`).join('');
    this.updateSelected();
  },

  updateSelected() {
    const checks = document.querySelectorAll('[name="docIds"]:checked');
    document.getElementById('reconSelectedCount').textContent = checks.length;
    const total = Array.from(checks).reduce((s, c) => s + parseFloat(c.dataset.amount||0), 0);
    document.getElementById('reconSelectedTotal').textContent = Utils.money(total);
    this.calcFinal();
  },

  calcFinal() {
    const total = parseFloat(document.getElementById('reconSelectedTotal')?.textContent?.replace('¥','')||0);
    const ded = parseFloat(document.querySelector('[name="deductions"]')?.value)||0;
    const add = parseFloat(document.querySelector('[name="additionalFees"]')?.value)||0;
    const final = total - ded + add;
    const el = document.getElementById('reconFinalAmount');
    if (el) el.textContent = Utils.money(final);
  },

  saveCreate() {
    const form = document.getElementById('reconForm'); if (!form) return;
    const data = App.serializeForm(form);
    const type = data.type;
    const checkedDocs = Array.from(document.querySelectorAll('[name="docIds"]:checked'));
    if (!checkedDocs.length) { App.toast('请至少勾选一个单据', 'error'); return; }

    const partyType = checkedDocs[0].dataset.party;
    const partyId = parseInt(checkedDocs[0].dataset.partyid);
    const partyName = checkedDocs[0].dataset.partyName;
    const items = checkedDocs.map(c => ({ docType: c.dataset.type, docId: parseInt(c.value), docCode: c.dataset.code, amount: parseFloat(c.dataset.amount) }));
    const totalAmount = items.reduce((s,i) => s+i.amount, 0);
    const deductions = parseFloat(data.deductions)||0;
    const additionalFees = parseFloat(data.additionalFees)||0;
    const finalAmount = totalAmount - deductions + additionalFees;

    // 检查同一个对方是否一致
    const allSame = checkedDocs.every(c => c.dataset.partyid === String(partyId) && c.dataset.party === partyType);
    if (!allSame) { App.toast('请选择同一类型（客户/供应商）的单据', 'error'); return; }

    DataStore.add('reconciliationStatements', {
      code: data.code, type, partyType, partyId, date: data.date,
      items, totalAmount, deductions, additionalFees, finalAmount,
      status: 'pending', remark: data.remark, payments: []
    });
    App.closeModal(document.querySelector('.modal-overlay.show'));
    App.toast('对账单已创建');
    this.render();
  },

  approve(id) {
    App.confirm('审核后将可以进行收付款操作，确定审核？', () => {
      DataStore.update('reconciliationStatements', id, { status: 'approved' });
      App.toast('已审核'); this.render();
    });
  },

  deleteItem(id) { App.confirm('确定删除？', () => { DataStore.remove('reconciliationStatements', id); App.toast('已删除'); this.render(); }); },

  /** 收付款表单（支持核销预收预付） */
  showPayForm(reconId) {
    const r = DataStore.find('reconciliationStatements', reconId); if (!r) return;
    const totalPaid = (r.payments||[]).reduce((s,p) => s+(p.amount||0), 0);
    const remain = r.finalAmount - totalPaid;
    if (remain <= 0) { App.toast('该对账单已结清', 'info'); return; }

    const partyLabel = r.type === '应收' ? '客户' : '供应商';
    // 获取可用的预收/预付
    let prepays = [];
    if (r.type === '应收') prepays = DataStore.list('customerPrepayments').filter(p => p.customerId === r.partyId && (p.balance||0) > 0);
    else prepays = DataStore.list('supplierPrepayments').filter(p => p.supplierId === r.partyId && (p.balance||0) > 0);

    const date = new Date().toISOString().slice(0,10);
    const html = `<form id="reconPayForm"><input type="hidden" name="reconId" value="${reconId}">
      <div style="margin-bottom:16px;padding:12px;background:#fafafa;border-radius:6px">
        <div>对账单：${r.code}　结算金额：${Utils.money(r.finalAmount)}　已${r.type==='应收'?'收':'付'}：${Utils.money(totalPaid)}</div>
        <div style="font-size:16px;color:var(--danger);margin-top:4px">剩余需${r.type==='应收'?'收':'付'}款：<strong>${Utils.money(remain)}</strong></div></div>
      <div class="form-row">
        <div class="form-group"><label>${r.type==='应收'?'收款':'付款'}金额 (¥) <span style="color:var(--danger)">*</span></label>
          <input class="form-control" name="amount" type="number" step="0.01" min="0.01" max="${remain}" value="${remain}" required></div>
        <div class="form-group"><label>方式</label><select class="form-control" name="method"><option>银行转账</option><option>现金</option><option>微信支付</option><option>支付宝</option></select></div></div>
      <div class="form-row">
        <div class="form-group"><label>日期</label><input class="form-control" name="date" type="date" value="${date}"></div>
        <div class="form-group"><label>备注</label><input class="form-control" name="remark"></div></div>
      ${prepays.length ? `<h4 style="margin:16px 0 8px;font-size:14px">核销预收/预付（可选）</h4>
        <div style="max-height:200px;overflow-y:auto;border:1px solid var(--border-color);border-radius:6px;padding:8px">
        ${prepays.map(p => `<label style="display:flex;align-items:center;padding:6px 8px;gap:8px;border-bottom:1px solid var(--border-color)">
          <input type="checkbox" name="prepayIds" value="${p.id}" data-balance="${p.balance}" data-collection="${r.type==='应收'?'customerPrepayments':'supplierPrepayments'}" onchange="ReconModule.updatePrepayTotal()">
          ${p.code} - 余额 ${Utils.money(p.balance)}
          <input type="number" class="form-control prepay-amount" style="width:120px;margin-left:auto" min="0" max="${p.balance}" value="${Math.min(p.balance, remain)}" disabled oninput="ReconModule.updatePrepayTotal()">
        </label>`).join('')}</div>` : ''}
      <div style="text-align:right;margin-top:12px">本次${r.type==='应收'?'收':'付'}款合计：<strong id="reconPayTotal">${Utils.money(remain)}</strong></div></form>`;
    App.showModal(`${r.type==='应收'?'收款':'付款'} - ${r.code}`, html, { size:(prepays.length?'lg':'sm'), footer: `<button class="btn" onclick="App.closeModal(this)">取消</button><button class="btn btn-primary" onclick="ReconModule.submitPay(${reconId})">确认${r.type==='应收'?'收款':'付款'}</button>` });
    // 初始化预收预付监听
    setTimeout(() => {
      document.querySelectorAll('[name="prepayIds"]').forEach(cb => cb.addEventListener('change', function() {
        const inp = this.closest('label').querySelector('.prepay-amount');
        inp.disabled = !this.checked;
        if (this.checked) inp.value = Math.min(parseFloat(inp.max)||0, parseFloat(document.querySelector('[name="amount"]')?.value)||0);
        else inp.value = 0;
        ReconModule.updatePrepayTotal();
      }));
    }, 100);
  },

  updatePrepayTotal() {
    const amount = parseFloat(document.querySelector('[name="amount"]')?.value)||0;
    let prepayTotal = 0;
    document.querySelectorAll('[name="prepayIds"]:checked').forEach(cb => {
      const inp = cb.closest('label').querySelector('.prepay-amount');
      prepayTotal += parseFloat(inp?.value)||0;
    });
    const total = amount + prepayTotal;
    const el = document.getElementById('reconPayTotal');
    if (el) el.textContent = Utils.money(total);
  },

  submitPay(reconId) {
    const r = DataStore.find('reconciliationStatements', reconId); if (!r) return;
    const form = document.getElementById('reconPayForm'); if (!form) return;
    const data = App.serializeForm(form);
    let cashAmount = parseFloat(data.amount)||0;
    // 核销预收预付
    const prepayItems = [];
    document.querySelectorAll('[name="prepayIds"]:checked').forEach(cb => {
      const collection = cb.dataset.collection;
      const prepayId = parseInt(cb.value);
      const prepayAmt = parseFloat(cb.closest('label').querySelector('.prepay-amount')?.value)||0;
      if (prepayAmt > 0) {
        prepayItems.push({ collection, prepayId, amount: prepayAmt });
        // 更新预收预付余额
        const prepay = DataStore.find(collection, prepayId);
        if (prepay) DataStore.update(collection, prepayId, { balance: Math.max(0, (prepay.balance||0) - prepayAmt) });
        cashAmount -= prepayAmt;
      }
    });

    if (cashAmount < 0) cashAmount = 0;
    const totalReceived = (r.payments||[]).reduce((s,p) => s+(p.amount||0), 0);
    const newPayments = [...(r.payments||[])];

    if (cashAmount > 0) {
      // 创建实际的收/付款记录
      if (r.type === '应收') {
        DataStore.add('receipts', { code: App.genCode('REC-'), customerId: r.partyId, amount: cashAmount, method: data.method||'银行转账', date: data.date||new Date().toISOString().slice(0,10), remark: data.remark||`对账单${r.code}收款` });
      } else {
        DataStore.add('payments', { code: App.genCode('PAY-'), supplierId: r.partyId, amount: cashAmount, method: data.method||'银行转账', date: data.date||new Date().toISOString().slice(0,10), remark: data.remark||`对账单${r.code}付款` });
      }
      newPayments.push({ type: r.type === '应收' ? 'receipt' : 'payment', prepaymentType: null, prepaymentId: null, amount: cashAmount });
    }

    prepayItems.forEach(pi => {
      newPayments.push({ type: 'writeoff', prepaymentType: pi.collection, prepaymentId: pi.prepayId, amount: pi.amount });
    });

    const newTotalPaid = newPayments.reduce((s,p) => s+(p.amount||0), 0);
    const newStatus = newTotalPaid >= r.finalAmount ? 'paid' : 'partial';
    DataStore.update('reconciliationStatements', reconId, { payments: newPayments, status: newStatus });

    App.closeModal(document.querySelector('.modal-overlay.show'));
    App.toast(`${r.type==='应收'?'收款':'付款'}成功，${newStatus === 'paid' ? '对账已结清' : '部分收付'}`);
    this.render();
  },

  view(id) {
    const r = DataStore.find('reconciliationStatements', id); if (!r) return;
    const party = r.partyType === 'customer' ? DataStore.find('customers', r.partyId)
      : r.partyType === 'supplier' ? DataStore.find('suppliers', r.partyId)
      : DataStore.find('carriers', r.partyId);
    const statusMap = { pending:'待审核', approved:'已审核', partial:'部分收付', paid:'已完成' };
    const itemsHtml = r.items.map(i => `<tr><td>${i.docCode}</td><td>${i.docType==='salesOrder'?'销售订单':'采购单'}</td><td>${Utils.money(i.amount)}</td></tr>`).join('');
    const payHtml = (r.payments||[]).map(p => {
      let desc = p.type === 'receipt' ? '收款' : p.type === 'payment' ? '付款' : '核销预付款';
      return `<tr><td>${desc}</td><td>${Utils.money(p.amount)}</td></tr>`;
    }).join('');
    App.showModal(`对账单详情 - ${r.code}`, `<div class="info-row">${[
      {l:'类型',v:r.type},{l:'对方',v:party?.name||'-'},{l:'状态',v:statusMap[r.status]||r.status},{l:'日期',v:Utils.date(r.date)}
    ].map(d=>`<div class="info-item"><span class="info-label">${d.l}</span><span class="info-value">${d.v}</span></div>`).join('')}</div>
    ${r.remark?`<div style="margin-bottom:12px"><strong>备注：</strong>${r.remark}</div>`:''}
    <h4 style="margin:8px 0">对账单明细</h4><table><thead><tr><th>单据号</th><th>类型</th><th>金额</th></tr></thead><tbody>${itemsHtml}</tbody></table>
    <div style="margin-top:12px;display:flex;gap:16px;justify-content:flex-end">
      <span>总额：${Utils.money(r.totalAmount)}</span>
      <span style="color:var(--danger)">扣款：-${Utils.money(r.deductions)}</span>
      <span style="color:var(--success)">加费：+${Utils.money(r.additionalFees)}</span>
      <span style="font-size:16px"><strong>结算：${Utils.money(r.finalAmount)}</strong></span></div>
    ${payHtml ? `<h4 style="margin:12px 0 4px">收付款记录</h4><table><thead><tr><th>类型</th><th>金额</th></tr></thead><tbody>${payHtml}</tbody></table>` : ''}`, { size:'lg' });
  }
};

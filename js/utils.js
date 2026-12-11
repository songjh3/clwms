/**
 * utils — 可复用工具（仿 Vue Composables 模式）
 * 提供表单弹窗、分页、表格数据、状态标签等模式
 */

const Utils = {

  /* =================================================================
   * useFormModal — 表单弹窗生命周期管理
   * 用法：const modal = Utils.useFormModal({ onSubmit, onSuccess })
   *      modal.open(data?)  /  modal.close()  /  modal.submitting
   * ================================================================= */
  useFormModal(options = {}) {
    const state = {
      visible: false,
      submitting: false,
      formData: {},
      editId: null,
    };

    function open(data) {
      if (data) {
        Object.assign(state.formData, data);
        state.editId = data.id;
      } else {
        Object.keys(state.formData).forEach(k => delete state.formData[k]);
        state.editId = null;
      }
      state.visible = true;
    }

    function close() {
      state.visible = false;
      Object.keys(state.formData).forEach(k => delete state.formData[k]);
      state.editId = null;
    }

    async function handleSubmit() {
      state.submitting = true;
      try {
        await options.onSubmit(state.formData);
        App.toast(state.editId ? '更新成功' : '创建成功');
        close();
        options.onSuccess?.();
      } catch (err) {
        // 错误已在调用侧处理
      } finally {
        state.submitting = false;
      }
    }

    return { state, open, close, handleSubmit };
  },

  /* =================================================================
   * usePagination — 分页状态管理
   * 用法：const pag = Utils.usePagination(20)
   *      pag.onChange({ current:2, pageSize:20 })
   *      pag.reset()
   * ================================================================= */
  usePagination(defaultPageSize = 20) {
    const state = {
      current: 1,
      pageSize: defaultPageSize,
      total: 0,
    };

    function onChange(pag) {
      state.current = pag.current ?? state.current;
      state.pageSize = pag.pageSize ?? state.pageSize;
    }

    function reset() {
      state.current = 1;
    }

    function info() {
      return `共 ${state.total} 条`;
    }

    return { state, onChange, reset, info };
  },

  /* =================================================================
   * useTableData — 表格数据加载（localStorage 版）
   * 用法：const table = Utils.useTableData('products', { searchField:'name' })
   *      table.load()  /  table.search('keyword')  /  table.refresh()
   * ================================================================= */
  useTableData(collection, opts = {}) {
    const pag = Utils.usePagination(opts.pageSize || 20);
    const state = {
      data: [],
      loading: false,
      keyword: '',
      filter: {},
    };

    function load() {
      state.loading = true;
      try {
        let list = DataStore.list(collection);
        // 搜索过滤
        if (state.keyword && opts.searchField) {
          const kw = state.keyword.toLowerCase();
          list = list.filter(item =>
            String(item[opts.searchField]).toLowerCase().includes(kw)
          );
        }
        // 附加过滤
        if (opts.filterFn) {
          list = list.filter(item => opts.filterFn(item, state.filter));
        }
        state.total = list.length;
        // 分页
        const start = (pag.state.current - 1) * pag.state.pageSize;
        state.data = list.slice(start, start + pag.state.pageSize);
      } finally {
        state.loading = false;
      }
    }

    function search(keyword) {
      state.keyword = keyword || '';
      pag.reset();
      load();
    }

    function setFilter(filter) {
      Object.assign(state.filter, filter);
      pag.reset();
      load();
    }

    function refresh() {
      load();
    }

    function onPageChange(p) {
      pag.onChange(p);
      load();
    }

    return {
      state, pag,
      load, search, setFilter, refresh, onPageChange,
    };
  },

  /* =================================================================
   * StatusTag — 状态标签 HTML 生成
   * 用法：Utils.statusTag('已入库', 'success')
   * ================================================================= */
  statusTag(text, type = 'default') {
    const colors = {
      success: 'tag-green',
      error: 'tag-red',
      warning: 'tag-orange',
      info: 'tag-blue',
      default: '',
    };
    const cls = colors[type] || colors.default;
    return `<span class="tag ${cls}">${text}</span>`;
  },

  /* =================================================================
   * 金额格式化
   * ================================================================= */
  money(val) {
    return `¥${(val || 0).toFixed(2)}`;
  },

  /* =================================================================
   * 日期格式化
   * ================================================================= */
  date(val) {
    if (!val) return '-';
    return val.slice(0, 10);
  },

  /* =================================================================
   * 表格排序函数（按 key 或日期）
   * ================================================================= */
  sortBy(list, key, desc = true) {
    const sorted = [...list].sort((a, b) => {
      const va = a[key] || '';
      const vb = b[key] || '';
      return va > vb ? 1 : va < vb ? -1 : 0;
    });
    return desc ? sorted.reverse() : sorted;
  },

  /* =================================================================
   * printDoc — 原生 HTML 打印预览
   * 用法：Utils.printDoc('采购入库单', htmlContent)
   * ================================================================= */
  printDoc(title, htmlBody) {
    const settings = (()=>{try{return JSON.parse(localStorage.getItem('erp_settings'))||{}}catch{return {}}})();
    const win = window.open('', '_blank', 'width=900,height=700');
    if (!win) { App.toast('请允许弹窗以预览打印', 'error'); return; }
    win.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8">
      <title>${title} - 打印预览</title>
      <style>
        *{margin:0;padding:0;box-sizing:border-box;}
        body{font-family:'Microsoft YaHei','SimSun',sans-serif;font-size:14px;color:#333;background:#f0f2f5;}
        .toolbar{position:fixed;top:0;left:0;right:0;height:56px;background:#fff;display:flex;align-items:center;
          justify-content:space-between;padding:0 24px;box-shadow:0 1px 4px rgba(0,0,0,.1);z-index:100;}
        .toolbar h2{font-size:16px;color:#262626;}
        .toolbar .btn{display:inline-flex;align-items:center;gap:6px;padding:7px 20px;border:none;border-radius:6px;
          font-size:14px;cursor:pointer;transition:all .2s;}
        .btn-print{background:#1890ff;color:#fff;}
        .btn-print:hover{background:#40a9ff;}
        .btn-close{background:#f5f5f5;color:#595959;}
        .btn-close:hover{background:#e8e8e8;}
        .print-area{margin-top:72px;padding:40px 60px;max-width:900px;margin-left:auto;margin-right:auto;}
        .print-header{text-align:center;margin-bottom:30px;border-bottom:2px solid #1890ff;padding-bottom:16px;}
        .print-header h1{font-size:22px;color:#1890ff;margin-bottom:4px;}
        .print-header p{font-size:12px;color:#999;}
        .print-info{display:flex;justify-content:space-between;margin-bottom:16px;font-size:13px;color:#666;flex-wrap:wrap;gap:8px;}
        table{width:100%;border-collapse:collapse;margin:12px 0;background:#fff;}
        th,td{padding:10px 14px;border:1px solid #d9d9d9;text-align:left;font-size:13px;}
        th{background:#fafafa;font-weight:600;}
        .print-footer{text-align:right;margin-top:24px;font-size:13px;color:#999;border-top:1px solid #eee;padding-top:12px;}
        .print-summary{display:flex;justify-content:flex-end;gap:24px;margin-top:8px;font-size:14px;}
        .print-summary strong{font-size:16px;color:#1890ff;}
        @media print{body{background:#fff;}.toolbar{display:none!important;}.print-area{margin-top:0;padding:20px;}@page{margin:15mm}}
      </style></head><body>
      <div class="toolbar">
        <h2><i class="fas fa-file-invoice" style="color:#1890ff;margin-right:8px"></i>${title} - 打印预览</h2>
        <div>
          <button class="btn btn-print" onclick="window.print()"><i class="fas fa-print"></i> 打印</button>
          <button class="btn btn-close" onclick="window.close()" style="margin-left:8px">关闭</button>
        </div>
      </div>
      <div class="print-area">
        <div class="print-header"><h1>${title}</h1>
          <p>${settings.companyName||'企业进销存管理系统'} | ${new Date().toLocaleString('zh-CN')}</p></div>
        ${htmlBody}
        <div class="print-footer">打印时间：${new Date().toLocaleString('zh-CN')} | 由 ERP 进销存系统生成</div>
      </div>
      <script>document.title='${title} - 打印预览';<\/script>
    `);
    win.document.close();
    win.focus();
  },
};

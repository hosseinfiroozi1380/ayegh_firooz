(() => {
  'use strict';
  const STORAGE_KEY = 'ayeg-financial-transactions';
  const PROJECTS_KEY = 'firouz-projects';
  const $ = id => document.getElementById(id);
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const digits = value => Number(value || 0).toLocaleString('fa-IR');
  const amount = value => `${digits(value)} تومان`;
  const parseNumber = value => Number(String(value ?? 0).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٬,،]/g, '')) || 0;
  const today = () => { const now = new Date(); now.setMinutes(now.getMinutes() - now.getTimezoneOffset()); return now.toISOString().slice(0, 10); };
  const safeRead = (key, fallback) => { try { const value = JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback)); return value; } catch { return fallback; } };
  let rows = safeRead(STORAGE_KEY, []); if (!Array.isArray(rows)) rows = [];
  let projects = safeRead(PROJECTS_KEY, []); if (!Array.isArray(projects)) projects = [];
  let editingId = null;
  let activeFilter = 'all';
  let activeQuery = '';
  const modal = $('recordModal');
  const form = $('recordForm');

  function projectOptions(selected = '') {
    return `<option value="">بدون اتصال به پروژه</option>${projects.map(project => `<option value="${escapeHtml(project.id)}" ${String(project.id) === String(selected) ? 'selected' : ''}>${escapeHtml(project.projectCode || '')} - ${escapeHtml(project.projectName || 'پروژه بدون عنوان')}</option>`).join('')}`;
  }

  function openForm(row = null) {
    editingId = row?.id ?? null;
    $('modalTitle').textContent = editingId ? 'ویرایش تراکنش' : 'ثبت تراکنش جدید';
    $('formFields').innerHTML = `
      <div class="panel-form-field"><label for="txTitle">شرح تراکنش</label><input class="panel-field" id="txTitle" name="title" required value="${escapeHtml(row?.title || '')}" placeholder="مثلاً دریافت پیش‌پرداخت"></div>
      <div class="panel-form-field"><label for="txType">نوع تراکنش</label><select class="panel-field" id="txType" name="type"><option value="دریافت" ${row?.type === 'دریافت' ? 'selected' : ''}>دریافت از مشتری</option><option value="پرداخت" ${row?.type === 'پرداخت' ? 'selected' : ''}>پرداخت / هزینه</option></select></div>
      <div class="panel-form-field"><label for="txAmount">مبلغ (تومان)</label><input class="panel-field" id="txAmount" name="amount" type="number" min="1" step="1" required value="${escapeHtml(row?.amount || '')}"></div>
      <div class="panel-form-field"><label for="txStatus">وضعیت</label><select class="panel-field" id="txStatus" name="status"><option value="تسویه‌شده" ${['تسویه‌شده', 'وصول‌شده', 'پرداخت‌شده'].includes(row?.status) ? 'selected' : ''}>تسویه / پرداخت شده</option><option value="در انتظار" ${row?.status === 'در انتظار' ? 'selected' : ''}>در انتظار تسویه</option></select></div>
      <div class="panel-form-field"><label for="txDate">تاریخ</label><input class="panel-field" id="txDate" name="date" type="date" required value="${escapeHtml(row?.date || today())}"></div>
      <div class="panel-form-field"><label for="txCustomer">نام مشتری</label><input class="panel-field" id="txCustomer" name="customer" value="${escapeHtml(row?.customer || '')}" placeholder="نام مشتری"></div>
      <div class="panel-form-field"><label for="txProject">پروژه مرتبط</label><select class="panel-field" id="txProject" name="projectId">${projectOptions(row?.projectId || '')}</select></div>
      <div class="panel-form-field"><label for="txMethod">روش پرداخت</label><select class="panel-field" id="txMethod" name="method"><option>نقدی</option><option>کارت به کارت</option><option>انتقال بانکی</option><option>چک</option><option>سایر</option></select></div>
      <div class="panel-form-field wide"><label for="txDescription">توضیحات</label><textarea class="panel-field" id="txDescription" name="description" rows="2">${escapeHtml(row?.description || '')}</textarea></div>`;
    if (row?.method) $('txMethod').value = row.method;
    if (row?.projectId && row.customer) form.elements.customer.value = row.customer;
    $('txProject').addEventListener('change', () => {
      const project = projects.find(item => String(item.id) === String($('txProject').value));
      if (project && !$('txCustomer').value.trim()) $('txCustomer').value = project.customerName || project.projectName || '';
    });
    modal.classList.add('open'); modal.setAttribute('aria-hidden', 'false');
  }
  function closeForm() { modal.classList.remove('open'); modal.setAttribute('aria-hidden', 'true'); form.reset(); editingId = null; }

  function render() {
    const received = rows.filter(row => row.type === 'دریافت' && ['تسویه‌شده', 'وصول‌شده'].includes(row.status)).reduce((sum, row) => sum + parseNumber(row.amount), 0);
    const paid = rows.filter(row => row.type === 'پرداخت' && ['تسویه‌شده', 'وصول‌شده', 'پرداخت‌شده'].includes(row.status)).reduce((sum, row) => sum + parseNumber(row.amount), 0);
    const receivable = rows.filter(row => row.type === 'دریافت' && row.status === 'در انتظار').reduce((sum, row) => sum + parseNumber(row.amount), 0);
    $('kpiReceived').textContent = amount(received); $('kpiPaid').textContent = amount(paid);
    $('kpiReceivable').textContent = amount(receivable); $('kpiBalance').textContent = amount(received - paid);
    const filtered = rows.filter(row => {
      const text = Object.values(row).join(' ').toLocaleLowerCase('fa');
      const matchesSearch = !activeQuery || text.includes(activeQuery);
      const matchesFilter = activeFilter === 'all' || (activeFilter === 'received' && row.type === 'دریافت' && ['تسویه‌شده', 'وصول‌شده'].includes(row.status)) || (activeFilter === 'pending' && row.status === 'در انتظار') || (activeFilter === 'expense' && row.type === 'پرداخت');
      return matchesSearch && matchesFilter;
    });
    $('recordCount').textContent = `${digits(rows.length)} تراکنش`;
    $('tableBody').innerHTML = filtered.length ? filtered.map(row => {
      const project = projects.find(item => String(item.id) === String(row.projectId));
      const customer = row.customer || project?.customerName || project?.projectName || '—';
      const typeClass = row.type === 'دریافت' ? 'success' : 'warning';
      const settled = ['تسویه‌شده', 'وصول‌شده', 'پرداخت‌شده'].includes(row.status);
      const statusClass = settled ? 'success' : 'warning';
      const statusLabel = settled ? (row.type === 'دریافت' ? 'وصول‌شده' : 'پرداخت‌شده') : 'در انتظار';
      return `<tr><td>${escapeHtml(row.title)}</td><td><span class="panel-status ${typeClass}">${escapeHtml(row.type)}</span></td><td>${amount(parseNumber(row.amount))}</td><td><span class="panel-status ${statusClass}">${escapeHtml(statusLabel)}</span></td><td>${escapeHtml(row.date || '—')}</td><td>${escapeHtml(customer)}${project ? `<small class="cell-subline">${escapeHtml(project.projectCode || '')} ${escapeHtml(project.projectName || '')}</small>` : ''}</td><td>${escapeHtml(row.method || '—')}</td><td><div class="panel-actions-cell"><button class="panel-mini" data-edit="${escapeHtml(row.id)}" type="button">ویرایش</button><button class="panel-mini danger" data-delete="${escapeHtml(row.id)}" type="button">حذف</button></div></td></tr>`;
    }).join('') : `<tr><td class="panel-empty" colspan="8">${rows.length ? 'تراکنشی مطابق جست‌وجو یا فیلتر پیدا نشد.' : 'هنوز تراکنشی ثبت نشده است.'}</td></tr>`;
  }
  function save() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(rows)); render(); } catch { alert('ذخیره تراکنش انجام نشد. فضای مرورگر را بررسی کنید.'); } }
  function search() { activeQuery = $('search').value.trim().toLocaleLowerCase('fa'); render(); }

  $('addBtn').addEventListener('click', () => openForm());
  $('closeModal').addEventListener('click', closeForm);
  modal.addEventListener('click', event => { if (event.target === modal) closeForm(); });
  $('searchBtn').addEventListener('click', search); $('search').addEventListener('input', search);
  $('search').addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); search(); } });
  document.querySelectorAll('[data-filter]').forEach(button => button.addEventListener('click', () => {
    activeFilter = button.dataset.filter; document.querySelectorAll('[data-filter]').forEach(item => item.classList.toggle('is-active', item === button)); render();
  }));
  form.addEventListener('submit', event => {
    event.preventDefault(); if (!form.reportValidity()) return;
    const data = Object.fromEntries(new FormData(form).entries());
    const project = projects.find(item => String(item.id) === String(data.projectId));
    const record = { ...data, amount: parseNumber(data.amount), customer: data.customer || project?.customerName || project?.projectName || '', id: editingId || Date.now(), updatedAt: new Date().toISOString() };
    if (editingId) rows = rows.map(row => String(row.id) === String(editingId) ? record : row); else rows.unshift(record);
    save(); closeForm();
  });
  $('tableBody').addEventListener('click', event => {
    const edit = event.target.closest('[data-edit]'); const remove = event.target.closest('[data-delete]');
    if (edit) { const row = rows.find(item => String(item.id) === String(edit.dataset.edit)); if (row) openForm(row); }
    if (remove && confirm('این تراکنش حذف شود؟')) { rows = rows.filter(item => String(item.id) !== String(remove.dataset.delete)); save(); }
  });
  render();
})();

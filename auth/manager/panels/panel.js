(() => {
  'use strict';

  const configElement = document.getElementById('panel-config');
  if (!configElement) return;

  const config = JSON.parse(configElement.textContent);
  const storageKey = `ayeg-panel-${config.key}`;
  const $ = selector => document.querySelector(selector);
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
  const number = value => Number(String(value ?? 0).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٬,،]/g, '')) || 0;
  const format = value => Number(value || 0).toLocaleString('fa-IR');
  const readRows = () => {
    try {
      const parsed = JSON.parse(localStorage.getItem(storageKey) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      console.error('خواندن اطلاعات پنل ناموفق بود:', error);
      return [];
    }
  };

  let rows = readRows();
  let editingId = null;
  let activeQuery = '';
  const form = $('#recordForm');
  const modal = $('#recordModal');
  const search = $('#search');
  const tableBody = $('#tableBody');
  const count = $('#recordCount');

  function buildField(field) {
    const [key, label, sourceType] = field;
    const [type, optionText = ''] = String(sourceType || 'text').split(':');
    const required = field[3] ? 'required' : '';
    let control = '';

    if (type === 'select') {
      const options = optionText.split(',').filter(Boolean);
      control = `<select class="panel-field" name="${escapeHtml(key)}" ${required}><option value="">انتخاب کنید</option>${options.map(option => `<option value="${escapeHtml(option)}">${escapeHtml(option)}</option>`).join('')}</select>`;
    } else if (type === 'textarea') {
      control = `<textarea class="panel-field" name="${escapeHtml(key)}" rows="3" ${required}></textarea>`;
    } else {
      control = `<input class="panel-field" name="${escapeHtml(key)}" type="${escapeHtml(type)}" ${type === 'number' ? 'min="0" step="0.01"' : ''} ${required}>`;
    }
    return `<div class="panel-form-field"><label>${escapeHtml(label)}</label>${control}</div>`;
  }

  function openModal(row = null) {
    editingId = row ? row.id : null;
    $('#modalTitle').textContent = editingId ? 'ویرایش اطلاعات' : 'ثبت مورد جدید';
    $('#formFields').innerHTML = config.fields.map(buildField).join('');
    if (row) {
      Object.entries(row).forEach(([key, value]) => {
        const control = form.elements.namedItem(key);
        if (control) control.value = value ?? '';
      });
    }
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
  }

  function closeModal() {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    form.reset();
    editingId = null;
  }

  function cellValue(row, fieldKey) {
    const value = row[fieldKey];
    if (fieldKey === 'price' || fieldKey === 'stock') return value === '' || value == null ? '—' : format(number(value));
    return value || '—';
  }

  function updateKpis() {
    const k0 = $('#kpi0');
    const k1 = $('#kpi1');
    const k2 = $('#kpi2');
    if (k0) k0.textContent = format(config.key === 'glass-hardware' ? rows.filter(row => row.category === 'شیشه').length : rows.length);

    if (config.key === 'glass-hardware') {
      if (k1) k1.textContent = format(rows.filter(row => row.category !== 'شیشه').length);
      if (k2) k2.textContent = `${format(rows.reduce((sum, row) => sum + number(row.price) * number(row.stock), 0))} تومان`;
      return;
    }

    if (config.key === 'profile-prices') {
      const dates = rows.map(row => row.date).filter(Boolean).sort();
      if (k1) k1.textContent = dates.length ? escapeHtml(dates[dates.length - 1]) : '—';
      if (k2) k2.textContent = `${format(rows.reduce((sum, row) => sum + number(row.price), 0))} تومان`;
      return;
    }

    if (k1) k1.textContent = format(rows.filter(row => String(row.status || '').includes('در انتظار')).length);
    if (k2) k2.textContent = `${format(rows.reduce((sum, row) => sum + number(row.price), 0))} تومان`;
  }

  function render() {
    const filtered = rows.filter(row => Object.values(row).join(' ').toLocaleLowerCase('fa').includes(activeQuery));
    if (!filtered.length) {
      tableBody.innerHTML = `<tr><td class="panel-empty" colspan="${config.columns.length + 1}">${rows.length ? 'موردی با عبارت جست‌وجوشده پیدا نشد.' : 'هنوز اطلاعاتی ثبت نشده است.'}</td></tr>`;
    } else {
      tableBody.innerHTML = filtered.map(row => `<tr>
        ${config.fields.map((field, index) => `<td>${escapeHtml(cellValue(row, field[0]))}${field[0] === 'price' ? ' تومان' : ''}</td>`).join('')}
        <td><div class="panel-actions-cell"><button class="panel-mini" data-edit="${escapeHtml(row.id)}" type="button">ویرایش</button><button class="panel-mini danger" data-delete="${escapeHtml(row.id)}" type="button">حذف</button></div></td>
      </tr>`).join('');
    }
    if (count) count.textContent = `${format(rows.length)} مورد`;
    updateKpis();
  }

  function runSearch() {
    activeQuery = String(search.value || '').trim().toLocaleLowerCase('fa');
    render();
  }

  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(rows));
      render();
    } catch (error) {
      window.alert('ذخیره اطلاعات انجام نشد؛ فضای ذخیره‌سازی مرورگر را بررسی کنید.');
    }
  }

  $('#addBtn')?.addEventListener('click', () => openModal());
  $('#closeModal')?.addEventListener('click', closeModal);
  modal?.addEventListener('click', event => { if (event.target === modal) closeModal(); });
  search?.addEventListener('input', runSearch);
  $('#searchBtn')?.addEventListener('click', runSearch);
  search?.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); runSearch(); } });

  form?.addEventListener('submit', event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const values = Object.fromEntries(new FormData(form).entries());
    const record = { ...values, id: editingId || Date.now(), updatedAt: new Date().toISOString() };
    if (editingId) rows = rows.map(row => String(row.id) === String(editingId) ? record : row);
    else rows.unshift(record);
    save();
    closeModal();
  });

  tableBody?.addEventListener('click', event => {
    const edit = event.target.closest('[data-edit]');
    const remove = event.target.closest('[data-delete]');
    if (edit) {
      const row = rows.find(item => String(item.id) === String(edit.dataset.edit));
      if (row) openModal(row);
    }
    if (remove && window.confirm('این مورد از فهرست حذف شود؟')) {
      rows = rows.filter(item => String(item.id) !== String(remove.dataset.delete));
      save();
    }
  });

  render();
})();

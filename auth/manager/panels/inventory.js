(() => {
  'use strict';
  const ITEMS_KEY = 'ayeg-inventory-items';
  const MOVES_KEY = 'ayeg-inventory-movements';
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const number = value => Number(String(value ?? 0).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٬,،]/g, '')) || 0;
  const digits = value => Number(value || 0).toLocaleString('fa-IR', { maximumFractionDigits: 2 });
  const money = value => `${digits(value)} تومان`;
  const today = () => { const now = new Date(); now.setMinutes(now.getMinutes() - now.getTimezoneOffset()); return now.toISOString().slice(0, 10); };
  const read = key => { try { const value = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(value) ? value : []; } catch { return []; } };
  let items = read(ITEMS_KEY); let movements = read(MOVES_KEY); let editingId = null;
  let activeQuery = ''; let stockFilter = 'all';

  const itemModal = $('itemModal'); const movementModal = $('movementModal');
  function openModal(modal) { modal.classList.add('open'); modal.setAttribute('aria-hidden', 'false'); }
  function closeModal(modal) { modal.classList.remove('open'); modal.setAttribute('aria-hidden', 'true'); }
  function persist() {
    try { localStorage.setItem(ITEMS_KEY, JSON.stringify(items)); localStorage.setItem(MOVES_KEY, JSON.stringify(movements)); }
    catch { alert('ذخیره اطلاعات انبار انجام نشد. فضای ذخیره‌سازی مرورگر را بررسی کنید.'); }
  }

  function render() {
    const lowItems = items.filter(item => number(item.stock) <= number(item.minimum));
    const stockValue = items.reduce((sum, item) => sum + number(item.stock) * number(item.price), 0);
    $('invKpiCount').textContent = digits(items.length); $('invKpiLow').textContent = digits(lowItems.length);
    $('invKpiValue').textContent = money(stockValue); $('invKpiMoves').textContent = digits(movements.length);
    $('inventoryCount').textContent = `${digits(items.length)} قلم`;
    const filtered = items.filter(item => {
      const matchesText = `${item.title} ${item.code} ${item.category} ${item.location}`.toLocaleLowerCase('fa').includes(activeQuery);
      const isLow = number(item.stock) <= number(item.minimum);
      return matchesText && (stockFilter === 'all' || isLow);
    });
    $('inventoryBody').innerHTML = filtered.length ? filtered.map(item => {
      const low = number(item.stock) <= number(item.minimum);
      return `<tr><td>${esc(item.title)}</td><td>${esc(item.category)}</td><td>${esc(item.code || '—')}</td><td>${digits(item.stock)} ${esc(item.unit)}</td><td>${digits(item.minimum)} ${esc(item.unit)}</td><td>${esc(item.unit)}</td><td>${money(item.price)}</td><td>${money(number(item.stock) * number(item.price))}</td><td><span class="panel-status ${low ? 'danger' : 'success'}">${low ? 'کم‌موجود' : 'موجود'}</span></td><td><div class="panel-actions-cell"><button class="panel-mini" data-move="${item.id}" type="button">ورود / خروج</button><button class="panel-mini" data-edit="${item.id}" type="button">ویرایش</button><button class="panel-mini danger" data-delete="${item.id}" type="button">حذف</button></div></td></tr>`;
    }).join('') : `<tr><td colspan="10" class="panel-empty">${items.length ? 'کالایی مطابق فیلتر پیدا نشد.' : 'هنوز کالایی در انبار ثبت نشده است.'}</td></tr>`;
    renderMovements();
  }

  function renderMovements() {
    $('movementCount').textContent = `${digits(movements.length)} گردش`;
    $('movementBody').innerHTML = movements.length ? movements.slice(0, 100).map(move => {
      const item = items.find(row => String(row.id) === String(move.itemId));
      const label = move.type === 'in' ? 'ورود' : move.type === 'out' ? 'خروج' : 'اصلاح موجودی';
      const valueText = move.type === 'adjust' ? `موجودی جدید: ${digits(move.quantity)}` : `${move.type === 'in' ? '+' : '−'}${digits(move.quantity)}`;
      return `<tr><td>${esc(move.date || '—')}</td><td>${esc(move.itemTitle || item?.title || 'کالای حذف‌شده')}</td><td><span class="panel-status ${move.type === 'in' ? 'success' : move.type === 'out' ? 'warning' : ''}">${label}</span></td><td>${valueText}</td><td>${digits(move.stockAfter)} ${esc(move.unit || '')}</td><td>${esc(move.note || '—')}</td></tr>`;
    }).join('') : '<tr><td colspan="6" class="panel-empty">هنوز گردش انباری ثبت نشده است.</td></tr>';
  }

  function openItemForm(item = null) {
    editingId = item?.id ?? null;
    $('itemModalTitle').textContent = editingId ? 'ویرایش کالا' : 'ثبت کالای جدید';
    $('itemTitle').value = item?.title || ''; $('itemCategory').value = item?.category || 'پروفیل'; $('itemCode').value = item?.code || '';
    $('itemUnit').value = item?.unit || 'شاخه'; $('itemStock').value = item?.stock ?? 0; $('itemMinimum').value = item?.minimum ?? 0;
    $('itemPrice').value = item?.price ?? 0; $('itemLocation').value = item?.location || ''; $('itemNote').value = item?.note || '';
    openModal(itemModal);
  }

  function fillMovementItems(selected = '') {
    $('movementItem').innerHTML = items.map(item => `<option value="${esc(item.id)}" ${String(item.id) === String(selected) ? 'selected' : ''}>${esc(item.title)} · ${esc(item.code || 'بدون کد')} · موجودی ${digits(item.stock)} ${esc(item.unit)}</option>`).join('');
  }
  function openMovementForm(itemId = '') {
    if (!items.length) { alert('ابتدا یک کالا در انبار ثبت کنید.'); return; }
    fillMovementItems(itemId); $('movementType').value = 'in'; $('movementQuantity').value = ''; $('movementDate').value = today(); $('movementNote').value = '';
    openModal(movementModal);
  }

  $('addItemBtn').addEventListener('click', () => openItemForm());
  $('addMovementBtn').addEventListener('click', () => openMovementForm());
  document.querySelectorAll('[data-close-modal]').forEach(button => button.addEventListener('click', () => {
    const modal = $(button.dataset.closeModal); if (modal) closeModal(modal);
  }));
  [itemModal, movementModal].forEach(modal => modal.addEventListener('click', event => { if (event.target === modal) closeModal(modal); }));

  $('itemForm').addEventListener('submit', event => {
    event.preventDefault();
    const record = {
      id: editingId || Date.now(), title: $('itemTitle').value.trim(), category: $('itemCategory').value,
      code: $('itemCode').value.trim(), unit: $('itemUnit').value, stock: number($('itemStock').value),
      minimum: number($('itemMinimum').value), price: number($('itemPrice').value),
      location: $('itemLocation').value.trim(), note: $('itemNote').value.trim(), updatedAt: new Date().toISOString()
    };
    if (!record.title) return;
    if (editingId) {
      const previous = items.find(item => String(item.id) === String(editingId));
      if (previous && record.stock !== number(previous.stock)) {
        movements.unshift({ id: Date.now(), itemId: record.id, itemTitle: record.title, type: 'adjust', quantity: record.stock, stockAfter: record.stock, unit: record.unit, date: today(), note: 'اصلاح موجودی هنگام ویرایش کالا' });
      }
      items = items.map(item => String(item.id) === String(editingId) ? record : item);
    } else {
      items.unshift(record);
      movements.unshift({ id: Date.now(), itemId: record.id, itemTitle: record.title, type: 'adjust', quantity: record.stock, stockAfter: record.stock, unit: record.unit, date: today(), note: 'ثبت موجودی اولیه' });
    }
    persist(); render(); closeModal(itemModal); editingId = null;
  });

  $('movementForm').addEventListener('submit', event => {
    event.preventDefault();
    const item = items.find(row => String(row.id) === String($('movementItem').value));
    const type = $('movementType').value; const quantity = number($('movementQuantity').value);
    if (!item || (type === 'adjust' ? quantity < 0 : !(quantity > 0))) { alert('کالا و مقدار معتبر را انتخاب کنید.'); return; }
    const previousStock = number(item.stock); let nextStock = previousStock;
    if (type === 'in') nextStock += quantity;
    else if (type === 'out') {
      if (quantity > previousStock) { alert('مقدار خروج از موجودی فعلی بیشتر است.'); return; }
      nextStock -= quantity;
    } else nextStock = quantity;
    item.stock = nextStock; item.updatedAt = new Date().toISOString();
    movements.unshift({ id: Date.now(), itemId: item.id, itemTitle: item.title, type, quantity, stockAfter: nextStock, unit: item.unit, date: $('movementDate').value || today(), note: $('movementNote').value.trim() });
    persist(); render(); closeModal(movementModal);
  });

  $('inventoryBody').addEventListener('click', event => {
    const edit = event.target.closest('[data-edit]'); const move = event.target.closest('[data-move]'); const remove = event.target.closest('[data-delete]');
    if (edit) openItemForm(items.find(item => String(item.id) === String(edit.dataset.edit)));
    if (move) openMovementForm(move.dataset.move);
    if (remove && confirm('این کالا حذف شود؟ سوابق گردش آن باقی می‌مانند.')) {
      items = items.filter(item => String(item.id) !== String(remove.dataset.delete)); persist(); render();
    }
  });

  function searchItems() { activeQuery = $('inventorySearch').value.trim().toLocaleLowerCase('fa'); render(); }
  $('inventorySearchBtn').addEventListener('click', searchItems); $('inventorySearch').addEventListener('input', searchItems);
  $('inventorySearch').addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); searchItems(); } });
  document.querySelectorAll('[data-stock-filter]').forEach(button => button.addEventListener('click', () => {
    stockFilter = button.dataset.stockFilter; document.querySelectorAll('[data-stock-filter]').forEach(item => item.classList.toggle('is-active', item === button)); render();
  }));
  render();
})();

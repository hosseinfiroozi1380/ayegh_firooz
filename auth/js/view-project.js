(async () => {
  'use strict';

  const auth = window.AyegAuth;
  const pageRole = window.location.pathname.includes('/manager/') ? 'admin' : 'customer';
  if (!auth || !auth.requireAuth('../login.html', [pageRole])) return;
  const currentUser = auth?.getCurrentUser() || {};
  const isAdmin = currentUser.role === 'admin';

  const params = new URLSearchParams(window.location.search);
  const projectId = params.get('projectId') || params.get('id');
  const $ = id => document.getElementById(id);
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
  const faNumber = value => Number(value || 0).toLocaleString('fa-IR', { maximumFractionDigits: 2 });
  const readAmount = value => {
    if (value === null || value === undefined || String(value).trim() === '') return null;
    const normalized = Number(String(value)
      .replace(/[۰-۹]/g, digit => '۰۱۲۳۴۵۶۷۸۹'.indexOf(digit))
      .replace(/[٠-٩]/g, digit => '٠١٢٣٤٥٦٧٨٩'.indexOf(digit))
      .replace(/[٬,،]/g, ''));
    return Number.isFinite(normalized) ? normalized : null;
  };
  const money = value => `${Number(value || 0).toLocaleString('fa-IR')} تومان`;
  const dateText = value => {
    const date = value ? new Date(value) : new Date();
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('fa-IR');
  };
  const shapeNames = {
    rectangle: 'مستطیل', triangle: 'مثلث', 'triangle-inverted': 'مثلث وارونه',
    circle: 'دایره', semicircle: 'نیم‌دایره', ellipse: 'بیضی', trapezoid: 'ذوزنقه',
    'trapezoid-inverted': 'ذوزنقه وارونه', parallelogram: 'متوازی‌الاضلاع',
    'parallelogram-inverted': 'متوازی‌الاضلاع وارونه', rhombus: 'لوزی',
    pentagon: 'پنج‌ضلعی', hexagon: 'شش‌ضلعی', heptagon: 'هفت‌ضلعی', octagon: 'هشت‌ضلعی'
  };


  let project = null;
  if (auth?.listProjects) {
    try {
      // همیشه از فهرست مجاز حساب فعلی بخوان؛ به داده محلی حساب‌های دیگر اعتماد نکن.
      project = (await auth.listProjects()).find(item => String(item.id) === String(projectId)) || null;
    } catch (error) {
      console.error('دریافت پروژه ناموفق بود:', error);
      // در صورت خطای سرور، داده محلی جایگزین نمی‌شود تا مالکیت دور زده نشود.
    }
  }
  if (!project) {
    window.location.replace(isAdmin ? './panels/projects.html' : './projects.html');
    return;
  }
  let invoice = null;
  try { invoice = await auth.getInvoice(project.id); } catch (error) { console.warn('اطلاعات فاکتور دریافت نشد:', error); }
  const designs = Array.isArray(project.designs) ? project.designs : [];
  const projectNumber = project.projectCode || project.id || '—';
  let invoiceDate = dateText(invoice?.finalizedAt || invoice?.updatedAt || project.createdAt);
  const systemSettings = (() => {
    try { return JSON.parse(localStorage.getItem('ayeg-system-settings') || '{}'); }
    catch (error) { return {}; }
  })();
  const registeredProfile = auth?.getProfile() || {};
  const customerName = project.customerName || project.customer || project.clientName || registeredProfile.fullName || systemSettings.defaultCustomerName || 'ثبت نشده';
  const customerPhone = project.phone || project.projectPhone || registeredProfile.phone || '—';
  const customerProvince = project.province || project.customerProvince || registeredProfile.province || '—';
  const customerCity = project.city || project.customerCity || registeredProfile.city || '—';
  const customerAddress = project.address || project.projectAddress || registeredProfile.address || '—';
  const customerDescription = project.description || project.projectDescription || registeredProfile.description || '';
  const invoiceTitle = systemSettings.invoiceTitle || 'فاکتور اصلی و نهایی پروژه';
  const companyName = systemSettings.companyName || 'عایق فیروز';
  const companyTitle = systemSettings.companyTitle || 'طراحی درب و پنجره';
  const companyPhone = systemSettings.companyPhone || '';
  const companyProvince = systemSettings.companyProvince || '';
  const companyCity = systemSettings.companyCity || '';
  const companyAddress = systemSettings.companyAddress || '';
  const companyDescription = systemSettings.companyDescription || '';

  function getRows() {
    return designs.map((item, index) => {
      const data = item.data || item.unitData || {};
      const itemInfo = data.itemDetails || item.unitData || {};
      const width = Number(item.width ?? data.width ?? item.unitData?.width ?? 0) || 0;
      const height = Number(item.height ?? data.height ?? item.unitData?.height ?? 0) || 0;
      const quantity = Math.max(1, Number(item.count ?? data.quantity ?? data.count ?? item.quantity ?? 1) || 1);
      const area = width > 0 && height > 0 ? (width * height / 1000000) * quantity : 0;
      const name = itemInfo.itemName || item.name || `آیتم ${index + 1}`;
      const system = itemInfo.system || data.system || item.system || 'UPVC';
      const rawShape = data.shape || item.shape || '—';
      const shape = shapeNames[rawShape] || rawShape;
      const profile = itemInfo.profileName || data.profile_name || data.profile || item.profile || itemInfo.profileId || '—';
      const profileColor = itemInfo.profileColorName || data.profile_color_name || data.profileColorName || data.profile_color || itemInfo.profileColor || '—';
      const glass = itemInfo.glassName || data.glass_name || data.glass || itemInfo.glassId || '—';
      const accessory = itemInfo.accessoryName || data.accessory_name || data.accessory || itemInfo.accessoryId || '—';
      const unitPriceValue = readAmount(item.unitPrice ?? item.price ?? item.unitData?.price ?? data.unitPrice ?? data.price);
      const rowTotal = unitPriceValue === null ? null : unitPriceValue * quantity;
      const image = item.modalPreview || item.viewImage || item.previewImage || item.image || item.preview || data.preview || '';

      return {
        index, item, data, itemInfo, width, height, quantity, area,
        name, system, shape, profile, profileColor, glass, accessory,
        unitPriceValue, rowTotal, image
      };
    });
  }

  const rows = getRows();
  const savedLines = Array.isArray(invoice?.lines) ? invoice.lines : [];
  const savedLineFor = index => savedLines.find(line => String(line.designId ?? line.id ?? '') === String(rows[index]?.item?.id ?? index)) || savedLines[index];
  rows.forEach((row, index) => {
    const saved = savedLineFor(index);
    if (saved) {
      row.unitPriceValue = readAmount(saved.unitPrice) ?? 0;
      row.finalUnitPriceValue = readAmount(saved.finalUnitPrice) ?? row.unitPriceValue;
      row.rowTotal = readAmount(saved.finalTotal) ?? (row.finalUnitPriceValue * row.quantity);
    }
  });
  const totalUnits = rows.reduce((sum, row) => sum + row.quantity, 0);
  const totalArea = rows.reduce((sum, row) => sum + row.area, 0);
  const legacyInstallation = readAmount(project.installationCost) ?? 0;
  const legacyMaterial = readAmount(project.materialCost) ?? 0;
  function calculatePricing(lines, values = {}) {
    const normalizedLines = lines.map((line, index) => {
      const quantity = Math.max(1, Number(line.quantity || rows[index]?.quantity || 1));
      const unitPrice = Math.max(0, Number(line.unitPrice || 0));
      const baseTotal = unitPrice * quantity;
      return { ...line, designId: line.designId ?? String(rows[index]?.item?.id ?? index), quantity, unitPrice, total: baseTotal };
    });
    const baseItemsTotal = normalizedLines.reduce((sum, line) => sum + line.total, 0);
    const markupPercent = Math.min(1000, Math.max(0, Number(values.markupPercent || 0)));
    const markupAmount = baseItemsTotal * markupPercent / 100;
    normalizedLines.forEach(line => {
      line.finalUnitPrice = line.unitPrice * (1 + markupPercent / 100);
      line.finalTotal = line.total * (1 + markupPercent / 100);
    });
    const itemsTotal = baseItemsTotal + markupAmount;
    const installationFee = Math.max(0, Number(values.installationFee || 0));
    const shippingFee = Math.max(0, Number(values.shippingFee || 0));
    const otherFees = Math.max(0, Number(values.otherFees || 0));
    const subtotal = itemsTotal + installationFee + shippingFee + otherFees;
    const discountType = values.discountType === 'fixed' ? 'fixed' : 'percent';
    const discountValue = discountType === 'fixed'
      ? Math.max(0, Number(values.discountValue || 0))
      : Math.min(100, Math.max(0, Number(values.discountValue || 0)));
    const discountAmount = discountType === 'fixed' ? Math.min(subtotal, discountValue) : subtotal * discountValue / 100;
    const taxPercent = Math.min(100, Math.max(0, Number(values.taxPercent || 0)));
    const taxAmount = (subtotal - discountAmount) * taxPercent / 100;
    const total = Math.max(0, subtotal - discountAmount + taxAmount);
    const advancePayment = Math.min(total, Math.max(0, Number(values.advancePayment || 0)));
    return { lines: normalizedLines, baseItemsTotal, markupPercent, markupAmount, itemsTotal, installationFee, shippingFee, otherFees, subtotal, discountType, discountValue, discountAmount, taxPercent, taxAmount, total, advancePayment, remaining: Math.max(0, total - advancePayment) };
  }
  const initialLines = rows.map((row, index) => ({
    designId: String(row.item.id ?? index), name: row.name, system: row.system, profile: row.profile,
    glass: row.glass, accessory: row.accessory, quantity: row.quantity,
    unitPrice: readAmount(savedLineFor(index)?.unitPrice ?? row.unitPriceValue) ?? 0
  }));
  let pricing = calculatePricing(initialLines, {
    installationFee: invoice?.installationFee ?? legacyInstallation,
    markupPercent: invoice?.markupPercent ?? 0,
    shippingFee: invoice?.shippingFee ?? 0,
    otherFees: invoice?.otherFees ?? 0,
    discountType: invoice?.discountType || 'percent',
    discountValue: invoice?.discountValue ?? 0,
    taxPercent: invoice?.taxPercent ?? 0,
    advancePayment: invoice?.advancePayment ?? 0
  });
  const hasAmounts = Boolean(invoice) || legacyInstallation > 0 || legacyMaterial > 0;
  const installationValue = invoice ? pricing.installationFee : (legacyInstallation || null);
  const materialValue = invoice ? pricing.itemsTotal : (legacyMaterial || null);
  const installation = pricing.installationFee;
  const material = pricing.itemsTotal || legacyMaterial;
  const total = invoice ? pricing.total : (legacyInstallation + legacyMaterial);

  function renderProjectSummary() {
    $('projectCustomerName').textContent = `نام مشتری: ${customerName}`;
    const invoiceHeading = document.querySelector('.view-title-wrap h1');
    if (invoiceHeading) invoiceHeading.textContent = invoiceTitle;
    $('projectHeading').textContent = project.projectName || 'مشاهده مشخصات و طرح‌های پروژه';
    const brandName = document.querySelector('.view-brand .brand-name');
    const brandCaption = document.querySelector('.view-brand .brand-caption');
    if (brandName) brandName.textContent = companyName;
    if (brandCaption) brandCaption.textContent = companyTitle;
    document.title = `${invoiceTitle} | ${project.projectName || 'پروژه'} | ${companyName}`;
    const summary = [
      ['نام مشتری', customerName],
      ['شماره تماس', customerPhone],
      ['استان', customerProvince],
      ['شهر', customerCity],
      ['آدرس', customerAddress],
      ['عنوان پروژه', project.projectName || '—'],
      ['شماره پروژه', projectNumber],
      ['وضعیت پروژه', project.status || 'ثبت اولیه'],
      ['تاریخ ثبت', dateText(project.createdAt)],
      ...(customerDescription ? [['توضیحات', customerDescription]] : [])
    ];
    const backLink = document.querySelector('.view-actions .panel-back');
    if (backLink) backLink.href = './dashboard.html';
    $('projectSummary').innerHTML = summary.map(([label, value]) => `
      <div class="summary-item"><small>${escapeHtml(label)}</small><strong>${escapeHtml(value)}</strong></div>
    `).join('');
    $('itemsCount').textContent = `${faNumber(rows.length)} آیتم`;
  }

  const eyeIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.2-6 9.5-6 9.5 6 9.5 6-3.2 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.7"/></svg>';

  function renderItems() {
    const container = $('projectItemsList');
    if (!rows.length) {
      container.innerHTML = '<div class="empty-list">برای این پروژه هنوز آیتم طراحی ذخیره نشده است.</div>';
      return;
    }

    container.innerHTML = rows.map(row => {
      const details = [
        ['شماره آیتم', row.itemInfo.itemNumber || '—'],
        ['کد نصب', row.itemInfo.installationCode || '—'],
        ['شکل', row.shape],
        ['ابعاد', `${faNumber(row.width)} × ${faNumber(row.height)} میلی‌متر`],
        ['تعداد', faNumber(row.quantity)],
        ['پروفیل', row.profile],
        ['رنگ پروفیل', row.profileColor],
        ['شیشه', row.glass],
        ['یراق', row.accessory],
        ['مساحت', `${faNumber(row.area.toFixed(2))} مترمربع`]
      ];
      return `
        <article class="item-card">
          <div class="item-card-head">
            ${row.image ? `<img class="item-design-thumb" src="${escapeHtml(row.image)}" alt="پیش‌نمایش بوم طراحی ${escapeHtml(row.name)}">` : '<div class="item-design-thumb item-design-thumb-empty" aria-hidden="true">بدون تصویر</div>'}
            <span class="item-index">${faNumber(row.index + 1)}</span>
            <div class="item-title">${escapeHtml(row.name)} <span class="item-system">· ${escapeHtml(row.system)}</span></div>
            <button type="button" class="view-design-button" data-open-design="${row.index}"
              aria-label="مشاهده تصویر طراحی ${escapeHtml(row.name)}" title="مشاهده تصویر طراحی" ${row.image ? '' : 'disabled'}>
              ${eyeIcon}<span>مشاهده طرح</span>
            </button>
          </div>
          <div class="item-details">
            ${details.map(([label, value]) => `
              <div class="item-detail"><small>${escapeHtml(label)}</small><strong>${escapeHtml(value)}</strong></div>
            `).join('')}
          </div>
        </article>`;
    }).join('');
  }

  function renderTotals() {
    if (!invoice && !isAdmin) {
      $('invoiceTotals').innerHTML = '<div class="invoice-waiting-note">پروژه ثبت شده است. پس از بررسی مدیر و ثبت قیمت‌ها، فاکتور نهایی در همین بخش نمایش داده می‌شود.</div>';
      return;
    }
    const cards = [
      ['جمع قیمت پایه آیتم‌ها', money(pricing.baseItemsTotal)],
      [`درصد سود / افزایش قیمت (${faNumber(pricing.markupPercent)}٪)`, money(pricing.markupAmount)],
      ['جمع قیمت آیتم‌ها پس از افزایش', money(pricing.itemsTotal)],
      ['هزینه نصب', money(pricing.installationFee)],
      ['حمل و نقل', money(pricing.shippingFee)],
      ['سایر هزینه‌ها', money(pricing.otherFees)],
      ['قیمت اصلی قبل از تخفیف', money(pricing.subtotal)],
      [`تخفیف (${faNumber(pricing.discountValue)}${pricing.discountType === 'percent' ? '٪' : ' تومان'})`, money(pricing.discountAmount)],
      [`مالیات (${faNumber(pricing.taxPercent)}٪)`, money(pricing.taxAmount)],
      ['قیمت نهایی', money(pricing.total)],
      ['پیش‌پرداخت', money(pricing.advancePayment)],
      ['مانده قابل پرداخت', money(pricing.remaining)]
    ];
    $('invoiceTotals').innerHTML = cards.map(([label, value], index) => `
      <div class="total-card ${index === 9 || index === 11 ? 'final' : ''}"><small>${escapeHtml(label)}</small><strong>${escapeHtml(value)}</strong></div>
    `).join('');
  }

  function readEditorPayload() {
    const lines = rows.map((row, index) => ({
      designId: String(row.item.id ?? index), name: row.name, system: row.system,
      profile: row.profile, profileColor: row.profileColor, glass: row.glass,
      accessory: row.accessory, width: row.width, height: row.height, area: row.area,
      quantity: row.quantity,
      unitPrice: Number(document.querySelector(`[data-invoice-line-price="${index}"]`)?.value || 0)
    }));
    return {
      invoiceNumber: $('invoiceNumber')?.value.trim() || `AF-${project.id}`,
      lines,
      installationFee: Number($('invoiceInstallation')?.value || 0),
      markupPercent: Number($('invoiceMarkupPercent')?.value || 0),
      shippingFee: Number($('invoiceShipping')?.value || 0),
      otherFees: Number($('invoiceOtherFees')?.value || 0),
      discountType: $('invoiceDiscountType')?.value || 'percent',
      discountValue: $('invoiceDiscountType')?.value === 'percent'
        ? Math.min(100, Math.max(0, Number($('invoiceDiscountValue')?.value || 0)))
        : Math.max(0, Number($('invoiceDiscountValue')?.value || 0)),
      taxPercent: Number($('invoiceTaxPercent')?.value || 0),
      advancePayment: Number($('invoiceAdvance')?.value || 0),
      notes: $('invoiceNotes')?.value || ''
    };
  }

  function renderInvoiceEditor() {
    const host = $('adminInvoiceEditor');
    if (!host) return;
    if (!isAdmin) {
      host.hidden = true;
      return;
    }
    host.hidden = false;
    const savedLinePrice = index => Number(savedLineFor(index)?.unitPrice ?? rows[index]?.unitPriceValue ?? 0);
    host.innerHTML = `
      <div class="invoice-admin-head"><div><h2>قیمت‌گذاری و صدور فاکتور</h2><p>قیمت هر آیتم، هزینه‌های جانبی، تخفیف و مالیات را بررسی کنید. فاکتور فقط پس از صدور نهایی برای مشتری نمایش داده می‌شود.</p></div><span class="invoice-admin-status">${invoice?.status === 'final' ? 'فاکتور نهایی صادر شده' : 'پیش‌نویس قیمت‌گذاری'}</span></div>
      <form id="invoiceAdminForm">
        <div class="invoice-line-table-wrap"><table class="invoice-line-table"><thead><tr><th>آیتم</th><th>سیستم و پروفیل</th><th>ابعاد</th><th>تعداد</th><th>مساحت</th><th>قیمت پایه واحد (تومان)</th><th>قیمت کل با سود/افزایش</th></tr></thead><tbody>
          ${rows.map((row,index)=>`<tr><td>${escapeHtml(row.name)}</td><td>${escapeHtml(row.system)} · ${escapeHtml(row.profile)}</td><td>${faNumber(row.width)} × ${faNumber(row.height)}</td><td>${faNumber(row.quantity)}</td><td>${faNumber(row.area.toFixed(2))} م²</td><td><input class="invoice-input" data-invoice-line-price="${index}" type="number" min="0" step="1" value="${savedLinePrice(index)}" aria-label="قیمت واحد آیتم ${index+1}"></td><td data-invoice-line-total="${index}">${money(savedLinePrice(index)*row.quantity)}</td></tr>`).join('') || '<tr><td colspan="7">هیچ آیتم طراحی برای قیمت‌گذاری وجود ندارد.</td></tr>'}
        </tbody></table></div>
        <div class="invoice-fields-grid">
          <div><label for="invoiceNumber">شماره فاکتور</label><input class="invoice-input" id="invoiceNumber" value="${escapeHtml(invoice?.invoiceNumber || `AF-${project.id}`)}"></div>
          <div><label for="invoiceInstallation">هزینه نصب (تومان)</label><input class="invoice-input" id="invoiceInstallation" type="number" min="0" value="${invoice?.installationFee ?? legacyInstallation}"></div>
          <div><label for="invoiceMarkupPercent">درصد سود / افزایش قیمت</label><input class="invoice-input" id="invoiceMarkupPercent" type="number" min="0" max="1000" step="0.01" value="${invoice?.markupPercent ?? 0}"></div>
          <div><label for="invoiceShipping">حمل و نقل (تومان)</label><input class="invoice-input" id="invoiceShipping" type="number" min="0" value="${invoice?.shippingFee ?? 0}"></div>
          <div><label for="invoiceOtherFees">سایر هزینه‌ها (تومان)</label><input class="invoice-input" id="invoiceOtherFees" type="number" min="0" value="${invoice?.otherFees ?? 0}"></div>
          <div><label for="invoiceDiscountType">نوع تخفیف</label><select class="invoice-input" id="invoiceDiscountType"><option value="percent" ${invoice?.discountType !== 'fixed' ? 'selected' : ''}>درصدی</option><option value="fixed" ${invoice?.discountType === 'fixed' ? 'selected' : ''}>مبلغ ثابت</option></select></div>
          <div><label for="invoiceDiscountValue">مقدار تخفیف (% یا تومان)</label><input class="invoice-input" id="invoiceDiscountValue" type="number" min="0" value="${invoice?.discountValue ?? 0}"></div>
          <div><label for="invoiceTaxPercent">مالیات (%)</label><input class="invoice-input" id="invoiceTaxPercent" type="number" min="0" max="100" step="0.01" value="${invoice?.taxPercent ?? 0}"></div>
          <div><label for="invoiceAdvance">پیش‌پرداخت (تومان)</label><input class="invoice-input" id="invoiceAdvance" type="number" min="0" value="${invoice?.advancePayment ?? 0}"></div>
          <div class="invoice-field-wide"><label for="invoiceNotes">توضیحات فاکتور</label><textarea class="invoice-input" id="invoiceNotes" rows="2">${escapeHtml(invoice?.notes || '')}</textarea></div>
        </div>
        <div class="invoice-live-total" id="invoiceLiveTotal"></div>
        <div class="invoice-admin-actions"><button class="view-button" id="saveInvoiceDraft" type="button" ${invoice?.status === 'final' ? 'disabled title="فاکتور نهایی قابل برگشت به پیش‌نویس نیست"' : ''}>ذخیره پیش‌نویس</button><button class="view-button primary" id="finalizeInvoice" type="button">صدور فاکتور نهایی برای مشتری</button></div>
      </form>`;
    const form = $('invoiceAdminForm');
    function syncDiscountLimit() {
      const type = $('invoiceDiscountType');
      const value = $('invoiceDiscountValue');
      if (!type || !value) return;
      if (type.value === 'percent') {
        value.max = '100';
        if (Number(value.value) > 100) value.value = '100';
      } else value.removeAttribute('max');
    }
    syncDiscountLimit();
    $('invoiceDiscountType').addEventListener('change', syncDiscountLimit);
    function updateLivePreview() {
      const payload = readEditorPayload();
      const calculated = calculatePricing(payload.lines, payload);
      rows.forEach((row,index) => {
        const cell = document.querySelector(`[data-invoice-line-total="${index}"]`);
        if (cell) cell.textContent = money(calculated.lines[index]?.finalTotal || 0);
      });
      $('invoiceLiveTotal').innerHTML = `<span>قیمت پایه آیتم‌ها: <strong>${money(calculated.baseItemsTotal)}</strong></span><span>افزایش (${faNumber(calculated.markupPercent)}٪): <strong>${money(calculated.markupAmount)}</strong></span><span>قیمت اصلی: <strong>${money(calculated.subtotal)}</strong></span><span>تخفیف: <strong>${money(calculated.discountAmount)}</strong></span><span>مالیات: <strong>${money(calculated.taxAmount)}</strong></span><span>قیمت نهایی: <strong>${money(calculated.total)}</strong></span><span>مانده: <strong>${money(calculated.remaining)}</strong></span>`;
    }
    form.addEventListener('input', updateLivePreview);
    form.addEventListener('change', updateLivePreview);
    async function saveInvoice(finalize) {
      const payload = readEditorPayload();
      if (!finalize && invoice?.status === 'final') { alert('فاکتور نهایی شده است؛ برای اصلاح، نسخه اصلاح‌شده را دوباره به‌صورت نهایی صادر کنید.'); return; }
      if (finalize && !rows.length) { alert('برای صدور فاکتور نهایی، پروژه باید حداقل یک آیتم طراحی داشته باشد.'); return; }
      if (finalize && payload.lines.some(line => !(line.unitPrice > 0))) { alert('برای تمام آیتم‌ها باید قیمت واحد بیشتر از صفر ثبت کنید.'); return; }
      if (!finalize && rows.length && !payload.lines.some(line=>line.unitPrice>0)) { alert('برای ذخیره پیش‌نویس، حداقل قیمت یک آیتم را وارد کنید.'); return; }
      if (finalize && !confirm('فاکتور نهایی برای مشتری صادر شود؟ پس از صدور، مشتری می‌تواند قیمت‌ها را مشاهده و PDF دریافت کند.')) return;
      const button = finalize ? $('finalizeInvoice') : $('saveInvoiceDraft');
      button.disabled = true;
      try {
        invoice = await auth.saveInvoice(project.id, payload, finalize);
        invoiceDate = dateText(invoice?.finalizedAt || invoice?.updatedAt || project.createdAt);
        pricing = calculatePricing(invoice.lines || payload.lines, invoice);
        rows.forEach((row,index)=>{
          const line = invoice.lines?.[index] || {};
          row.unitPriceValue = Number(line.unitPrice || 0);
          row.finalUnitPriceValue = Number(line.finalUnitPrice ?? line.unitPrice ?? 0);
          row.rowTotal = Number(line.finalTotal ?? (row.finalUnitPriceValue * row.quantity));
        });
        if ($('invoiceAdvance')) $('invoiceAdvance').value = invoice.advancePayment ?? payload.advancePayment;
        if (finalize) project.status = 'فاکتور نهایی صادر شد';
        renderItems(); renderTotals(); makePdf();
        const status = host.querySelector('.invoice-admin-status');
        if (status) status.textContent = finalize ? 'فاکتور نهایی صادر شده' : 'پیش‌نویس ذخیره شد';
        if (finalize) $('projectHeading').textContent = `${project.projectName} · فاکتور نهایی صادر شد`;
        alert(finalize ? 'فاکتور نهایی صادر شد و برای مشتری قابل مشاهده است.' : 'پیش‌نویس قیمت‌گذاری ذخیره شد.');
      } catch (error) { alert(error.message || 'ذخیره فاکتور انجام نشد.'); }
      finally { button.disabled = false; }
    }
    $('saveInvoiceDraft').addEventListener('click',()=>saveInvoice(false));
    $('finalizeInvoice').addEventListener('click',()=>saveInvoice(true));
    updateLivePreview();
  }

  function openDesignModal(row) {
    if (!row?.image) return;
    $('designModalTitle').textContent = `طرح ${row.name}`;
    $('designModalImage').src = row.image;
    $('designModalImage').alt = `تصویر بوم طراحی ${row.name} همراه با خطوط اندازه‌گذاری`;
    const modal = $('designPreviewModal');
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    $('closeDesignModal').focus();
  }

  function closeDesignModal() {
    const modal = $('designPreviewModal');
    if (!modal.classList.contains('is-open')) return;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
    $('designModalImage').removeAttribute('src');
  }

  $('projectItemsList').addEventListener('click', event => {
    const button = event.target.closest('[data-open-design]');
    if (!button || button.disabled) return;
    const row = rows[Number(button.dataset.openDesign)];
    openDesignModal(row);
  });
  $('closeDesignModal').addEventListener('click', closeDesignModal);
  $('designPreviewModal').addEventListener('click', event => {
    if (event.target.hasAttribute('data-close-design-modal')) closeDesignModal();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeDesignModal();
  });

  function makePdf() {
    const pdfRows = rows.length ? rows.map(row => `
      <tr class="pdf-item-row">
        <td>${faNumber(row.index + 1)}</td>
        <td>${row.image ? `<img class="pdf-design-image" src="${row.image}" alt="طرح ${escapeHtml(row.name)} همراه با اندازه‌گذاری">` : '—'}</td>
        <td><div class="pdf-item-info">
          <div class="pdf-item-title">${escapeHtml(row.name)} · ${escapeHtml(row.system)}</div>
          <div class="pdf-item-lines">
            <span>ابعاد: ${faNumber(row.width)} × ${faNumber(row.height)} میلی‌متر</span>
            <span>تعداد: ${faNumber(row.quantity)}</span>
            <span>شماره آیتم: ${escapeHtml(row.itemInfo.itemNumber || '—')}</span>
            <span>کد نصب: ${escapeHtml(row.itemInfo.installationCode || '—')}</span>
            <span>شکل: ${escapeHtml(row.shape)}</span>
            <span>پروفیل: ${escapeHtml(row.profile)}</span>
            <span>رنگ پروفیل: ${escapeHtml(row.profileColor)}</span>
            <span>شیشه: ${escapeHtml(row.glass)}</span>
            <span>یراق: ${escapeHtml(row.accessory)}</span>
          </div>
        </div></td>
        <td>${faNumber(row.quantity)}</td>
        <td>عدد</td>
        <td>${row.unitPriceValue === null ? '—' : faNumber(row.finalUnitPriceValue ?? row.unitPriceValue)}</td>
        <td>${row.rowTotal === null ? '—' : faNumber(row.rowTotal)}</td>
      </tr>`).join('') : '<tr><td colspan="7">برای این پروژه هنوز آیتم طراحی ثبت نشده است.</td></tr>';

    const discountLabel = pricing.discountType === 'percent' ? `${faNumber(pricing.discountValue)}٪` : money(pricing.discountValue);

    $('projectInvoicePrint').innerHTML = `
      <div class="pdf-header">
        <div class="pdf-company">
          <div class="pdf-logo"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none" aria-hidden="true"><rect x="2" y="2" width="60" height="60" rx="14" fill="#3b82f6"/><rect x="16" y="16" width="32" height="32" stroke="#ffffff" stroke-width="4"/><path d="M32 16V48M16 32H48" stroke="#ffffff" stroke-width="4"/></svg></div>
          <div><div class="pdf-company-name">${escapeHtml(companyName)}</div><div class="pdf-company-sub">${escapeHtml(companyTitle)}</div></div>
        </div>
        <div class="pdf-title-wrap"><div class="pdf-title">${escapeHtml(invoiceTitle)}</div><div class="pdf-customer-name">نام مشتری: ${escapeHtml(customerName)}</div></div>
        <div class="pdf-project-number">
          <div>عنوان پروژه: ${escapeHtml(project.projectName || '—')}</div>
          <div>شماره پروژه: ${escapeHtml(projectNumber)}</div>
          <div>شماره فاکتور: ${escapeHtml(invoice?.invoiceNumber || (isAdmin ? `AF-${project.id}` : '—'))}</div>
          <div>تاریخ: ${escapeHtml(invoiceDate)}</div>
        </div>
      </div>
      <div class="pdf-company-meta">
        ${companyPhone ? `<span>تلفن مجموعه: ${escapeHtml(companyPhone)}</span>` : ''}
        ${companyProvince ? `<span>استان: ${escapeHtml(companyProvince)}</span>` : ''}
        ${companyCity ? `<span>شهر: ${escapeHtml(companyCity)}</span>` : ''}
        ${companyAddress ? `<span>آدرس: ${escapeHtml(companyAddress)}</span>` : ''}
        ${companyDescription ? `<span>توضیحات مجموعه: ${escapeHtml(companyDescription)}</span>` : ''}
      </div>
      <div class="pdf-customer-meta">
        <span>تلفن مشتری: ${escapeHtml(customerPhone)}</span>
        <span>استان: ${escapeHtml(customerProvince)}</span>
        <span>شهر: ${escapeHtml(customerCity)}</span>
        <span>آدرس: ${escapeHtml(customerAddress)}</span>
      </div>
      <div class="pdf-section-title">شرح اقلام و مشخصات طراحی پروژه</div>
      <table class="pdf-table">
        <thead><tr>
          <th class="pdf-rowno">ردیف</th><th class="pdf-design">طراحی و بوم اندازه‌گذاری</th>
          <th class="pdf-details">شرح مشخصات آیتم</th><th class="pdf-area">تعداد</th>
          <th class="pdf-unit">واحد</th><th class="pdf-unitprice">مبلغ واحد</th><th class="pdf-total">مبلغ کل</th>
        </tr></thead>
        <tbody>${pdfRows}</tbody>
      </table>
      <div class="pdf-summary">
        <div class="pdf-summary-box"><small>تعداد آیتم‌ها</small><strong>${faNumber(rows.length)}</strong></div>
        <div class="pdf-summary-box"><small>تعداد کل واحدها</small><strong>${faNumber(totalUnits)}</strong></div>
        <div class="pdf-summary-box"><small>مساحت کل</small><strong>${faNumber(totalArea.toFixed(2))} مترمربع</strong></div>
      </div>
      <div class="pdf-bottom">
        <div class="pdf-note">${escapeHtml(invoice?.notes || systemSettings.invoiceNote || customerDescription || 'مبالغ و مشخصات بر اساس اطلاعات ثبت‌شده در پروژه درج شده‌اند.')}</div>
        <table class="pdf-costs"><tbody>
          <tr><td>شرح مبلغ</td><td>مبلغ</td><td>درصد / مقدار</td></tr>
          <tr><td>جمع قیمت پایه آیتم‌ها</td><td>${money(pricing.baseItemsTotal)}</td><td>—</td></tr>
          <tr><td>سود / افزایش قیمت</td><td>${money(pricing.markupAmount)}</td><td>${faNumber(pricing.markupPercent)}٪</td></tr>
          <tr><td>جمع قیمت آیتم‌ها پس از افزایش</td><td>${money(pricing.itemsTotal)}</td><td>—</td></tr>
          <tr><td>هزینه نصب</td><td>${money(pricing.installationFee)}</td><td>—</td></tr>
          <tr><td>حمل و نقل و سایر هزینه‌ها</td><td>${money(pricing.shippingFee + pricing.otherFees)}</td><td>—</td></tr>
          <tr><td>قیمت اصلی</td><td>${money(pricing.subtotal)}</td><td>۱۰۰٪</td></tr>
          <tr><td>تخفیف</td><td>− ${money(pricing.discountAmount)}</td><td>${discountLabel}</td></tr>
          <tr><td>مالیات</td><td>${money(pricing.taxAmount)}</td><td>${faNumber(pricing.taxPercent)}٪</td></tr>
          <tr><td>قیمت نهایی فاکتور</td><td colspan="2">${money(pricing.total)}</td></tr>
          <tr><td>پیش‌پرداخت</td><td>${money(pricing.advancePayment)}</td><td>—</td></tr>
          <tr><td>مانده قابل پرداخت</td><td colspan="2">${money(pricing.remaining)}</td></tr>
        </tbody></table>
      </div>
      <footer class="pdf-footer"><span>${escapeHtml(companyName)}</span><span>${escapeHtml(invoiceTitle)}</span></footer>`;
  }

  async function loadPrintFont() {
    const sample = 'عایق فیروز پیش‌فاکتور شماره پروژه ۱۲۳۴۵۶۷۸۹۰';
    const url = new URL('../fonts/IRANSansWeb-Medium.ttf', window.location.href).href;
    if (typeof FontFace === 'function' && document.fonts?.add) {
      const face = new FontFace('IRANSansWebPDF', `url("${url}")`, { style: 'normal', weight: '500' });
      await face.load();
      document.fonts.add(face);
      await document.fonts.load('500 12px "IRANSansWebPDF"', sample);
      await document.fonts.ready;
      if (face.status !== 'loaded' || !document.fonts.check('500 12px "IRANSansWebPDF"', sample)) {
        throw new Error('فونت IRANSansWeb بارگذاری نشد. پوشه fonts را بررسی کنید.');
      }
      return;
    }
    await document.fonts.load('500 12px "IRANSansWeb"', sample);
    await document.fonts.ready;
  }

  async function printInvoice() {
    const host = $('projectInvoicePrint');
    const button = $('printProjectInvoice');
    const originalTitle = document.title;
    const originalStyle = host.getAttribute('style');
    button.disabled = true;
    button.textContent = 'آماده‌سازی PDF...';

    try {
      host.style.setProperty('display', 'block', 'important');
      host.style.setProperty('position', 'fixed', 'important');
      host.style.setProperty('left', '-100000px', 'important');
      host.style.setProperty('top', '0', 'important');
      host.style.setProperty('width', '188mm', 'important');
      host.style.setProperty('visibility', 'hidden', 'important');
      await loadPrintFont();
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const images = Array.from(host.querySelectorAll('img'));
      await Promise.all(images.map(image => image.decode ? image.decode().catch(() => {}) : Promise.resolve()));
      await new Promise(resolve => requestAnimationFrame(resolve));
      if (originalStyle === null) host.removeAttribute('style');
      else host.setAttribute('style', originalStyle);
      document.title = ' ';
      window.print();
    } catch (error) {
      console.error('آماده‌سازی فاکتور برای چاپ ناموفق بود:', error);
      if (originalStyle === null) host.removeAttribute('style');
      else host.setAttribute('style', originalStyle);
      window.alert('آماده‌سازی PDF انجام نشد. لطفاً پوشه fonts و فایل فونت را بررسی کنید.');
    } finally {
      document.title = originalTitle;
      button.disabled = false;
      button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 8V3h10v5M7 17H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M7 14h10v7H7z"/></svg> دریافت PDF / چاپ';
    }
  }

  const printButton = $('printProjectInvoice');
  if (!isAdmin && invoice?.status !== 'final') printButton.hidden = true;
  printButton.addEventListener('click', printInvoice);
  renderProjectSummary();
  renderItems();
  renderTotals();
  renderInvoiceEditor();
  makePdf();
  if (isAdmin && new URLSearchParams(location.search).get('editInvoice') === '1') {
    document.getElementById('adminInvoiceEditor')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
})();

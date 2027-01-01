(() => {
  'use strict';
  const STORAGE_KEY = 'ayeg-profile-cutting-runs';
  const $ = id => document.getElementById(id);
  const digits = value => Number(value || 0).toLocaleString('fa-IR', { maximumFractionDigits: 2 });
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const normalize = value => String(value ?? '').replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٬،]/g, ',').replace(/٫/g, '.').replace(/[＊]/g, '*').replace(/[×]/g, 'x');
  const safeRead = () => { try { const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); return Array.isArray(value) ? value : []; } catch { return []; } };
  const todayText = () => new Date().toLocaleDateString('fa-IR');
  let history = safeRead();
  let currentRun = null;
  let activeQuery = '';

  function parseCuts(raw) {
    const tokens = normalize(raw).split(/[\n,;]+/).map(token => token.trim()).filter(Boolean);
    if (!tokens.length) throw new Error('حداقل یک طول برش وارد کنید.');
    const parts = [];
    for (const token of tokens) {
      const match = token.match(/^(\d+(?:\.\d+)?)\s*(?:x\s*(\d+))?$/i);
      if (!match) throw new Error(`قالب «${token}» درست نیست. نمونه صحیح: ۱۲۰۰×۲`);
      const length = Number(match[1]);
      const quantity = Number(match[2] || 1);
      if (!(length > 0) || !(quantity > 0) || quantity > 500) throw new Error('طول و تعداد قطعات باید مثبت باشد و تعداد هر ردیف بیشتر از ۵۰۰ نباشد.');
      for (let i = 0; i < quantity; i++) parts.push({ length, original: token });
    }
    return parts;
  }

  function optimize(parts, stockLength, kerf) {
    if (parts.some(part => part.length > stockLength)) throw new Error('طول یک یا چند قطعه از طول شاخه بیشتر است.');
    const sorted = [...parts].sort((a, b) => b.length - a.length);
    const bars = [];
    for (const part of sorted) {
      let bestIndex = -1;
      let bestRemainder = Infinity;
      bars.forEach((bar, index) => {
        const required = part.length + (bar.parts.length ? kerf : 0);
        const remainder = bar.remaining - required;
        if (remainder >= -0.000001 && remainder < bestRemainder) {
          bestIndex = index;
          bestRemainder = remainder;
        }
      });
      if (bestIndex === -1) {
        bars.push({ parts: [{ ...part }], remaining: stockLength - part.length });
      } else {
        const bar = bars[bestIndex];
        bar.remaining -= part.length + kerf;
        bar.parts.push({ ...part });
      }
    }
    bars.forEach((bar, index) => { bar.index = index + 1; bar.used = stockLength - bar.remaining; });
    return bars;
  }

  function showError(message) {
    $('cutResult').hidden = false;
    $('cutResultCaption').textContent = message;
    $('cutResultSummary').innerHTML = `<div class="tool-message-error">${escapeHtml(message)}</div>`;
    $('cutBars').innerHTML = '';
    currentRun = null;
    $('saveCutResult').disabled = true;
  }

  function calculate(event) {
    event?.preventDefault();
    try {
      const orderName = $('orderName').value.trim();
      const profile = $('profileName').value.trim();
      const stockLength = Number(normalize($('barLength').value));
      const kerf = Number(normalize($('kerf').value));
      if (!orderName || !profile) throw new Error('نام سفارش و نوع پروفیل را وارد کنید.');
      if (!(stockLength > 0) || !(kerf >= 0)) throw new Error('طول شاخه و عرض تیغه را بررسی کنید.');
      const parts = parseCuts($('cutLengths').value);
      const bars = optimize(parts, stockLength, kerf);
      const totalStock = bars.length * stockLength;
      const totalCut = parts.reduce((sum, part) => sum + part.length, 0);
      const sawLoss = bars.reduce((sum, bar) => sum + Math.max(0, bar.parts.length - 1) * kerf, 0);
      const waste = Math.max(0, totalStock - totalCut);
      const efficiency = totalStock ? totalCut / totalStock * 100 : 0;
      currentRun = {
        id: Date.now(), orderName, profile, stockLength, kerf, source: $('cutLengths').value.trim(),
        note: $('cutNote').value.trim(), parts, bars, totalStock, totalCut, sawLoss, waste, efficiency,
        createdAt: new Date().toISOString(), dateText: todayText()
      };
      $('cutResult').hidden = false;
      $('saveCutResult').textContent = 'ذخیره محاسبه';
      $('saveCutResult').disabled = false;
      $('cutResultCaption').textContent = `${orderName} · ${profile}`;
      $('cutResultSummary').innerHTML = [
        ['طول کل شاخه مصرفی', `${digits(totalStock)} میلی‌متر`],
        ['مجموع طول قطعات', `${digits(totalCut)} میلی‌متر`],
        ['پرت کل با احتساب تیغه', `${digits(waste)} میلی‌متر`],
        ['اتلاف تیغه', `${digits(sawLoss)} میلی‌متر`]
      ].map(([label, value]) => `<div class="result-summary-item"><small>${label}</small><strong>${value}</strong></div>`).join('');
      $('cutBars').innerHTML = bars.map(bar => {
        const blocks = bar.parts.map(part => `<span class="cut-segment" style="flex-basis:${Math.max(0.5, part.length / stockLength * 100)}%" title="${digits(part.length)} میلی‌متر">${digits(part.length)}</span>`).join('');
        return `<article class="cut-bar-card"><div class="cut-bar-head"><strong>شاخه ${digits(bar.index)}</strong><span>باقی‌مانده: ${digits(bar.remaining)} میلی‌متر</span></div><div class="cut-bar-track">${blocks}<span class="cut-remnant" style="flex-basis:${Math.max(0.5, bar.remaining / stockLength * 100)}%">${bar.remaining > 0 ? `پرت ${digits(bar.remaining)}` : '۰'}</span></div><small>قطعات: ${bar.parts.map(part => digits(part.length)).join(' + ')} میلی‌متر</small></article>`;
      }).join('');
      $('kpiPieces').textContent = digits(parts.length);
      $('kpiBars').textContent = digits(bars.length);
      $('kpiWaste').textContent = `${digits(waste)} میلی‌متر`;
      $('kpiEfficiency').textContent = `${digits(efficiency)}٪`;
    } catch (error) {
      showError(error.message || 'محاسبه برش انجام نشد.');
    }
  }

  function renderHistory() {
    const filtered = history.filter(run => `${run.orderName} ${run.profile}`.toLocaleLowerCase('fa').includes(activeQuery));
    $('historyCount').textContent = `${digits(history.length)} محاسبه`;
    $('historyBody').innerHTML = filtered.length ? filtered.map(run => `<tr>
      <td>${escapeHtml(run.orderName)}</td><td>${escapeHtml(run.profile)}</td><td>${digits(run.parts?.length || 0)}</td><td>${digits(run.bars?.length || 0)}</td><td>${digits(run.waste || 0)}</td><td>${escapeHtml(run.dateText || '—')}</td>
      <td><div class="panel-actions-cell"><button class="panel-mini" data-load="${run.id}" type="button">نمایش</button><button class="panel-mini danger" data-delete="${run.id}" type="button">حذف</button></div></td></tr>`).join('') : `<tr><td colspan="7" class="panel-empty">${history.length ? 'موردی پیدا نشد.' : 'هنوز محاسبه‌ای ذخیره نشده است.'}</td></tr>`;
  }

  function loadRun(run) {
    if (!run) return;
    currentRun = run;
    $('orderName').value = run.orderName || '';
    $('profileName').value = run.profile || '';
    $('barLength').value = run.stockLength || 6000;
    $('kerf').value = run.kerf ?? 3;
    $('cutLengths').value = run.source || '';
    $('cutNote').value = run.note || '';
    $('cutResult').hidden = false;
    $('saveCutResult').disabled = true;
    $('cutResultCaption').textContent = `${run.orderName} · ${run.profile} · محاسبه ذخیره‌شده`;
    $('cutResultSummary').innerHTML = [
      ['طول کل شاخه مصرفی', `${digits(run.totalStock)} میلی‌متر`],
      ['مجموع طول قطعات', `${digits(run.totalCut)} میلی‌متر`],
      ['پرت کل با احتساب تیغه', `${digits(run.waste)} میلی‌متر`],
      ['اتلاف تیغه', `${digits(run.sawLoss)} میلی‌متر`]
    ].map(([label, value]) => `<div class="result-summary-item"><small>${label}</small><strong>${value}</strong></div>`).join('');
    $('cutBars').innerHTML = (run.bars || []).map(bar => `<article class="cut-bar-card"><div class="cut-bar-head"><strong>شاخه ${digits(bar.index)}</strong><span>باقی‌مانده: ${digits(bar.remaining)} میلی‌متر</span></div><div class="cut-bar-track">${bar.parts.map(part => `<span class="cut-segment" style="flex-basis:${Math.max(0.5, part.length / run.stockLength * 100)}%">${digits(part.length)}</span>`).join('')}<span class="cut-remnant" style="flex-basis:${Math.max(0.5, bar.remaining / run.stockLength * 100)}%">${digits(bar.remaining)}</span></div></article>`).join('');
    $('kpiPieces').textContent = digits(run.parts?.length || 0); $('kpiBars').textContent = digits(run.bars?.length || 0); $('kpiWaste').textContent = `${digits(run.waste)} میلی‌متر`; $('kpiEfficiency').textContent = `${digits(run.efficiency)}٪`;
  }

  $('cutForm').addEventListener('submit', calculate);
  $('clearCutForm').addEventListener('click', () => { $('cutForm').reset(); $('barLength').value = 6000; $('kerf').value = 3; $('cutResult').hidden = true; currentRun = null; $('saveCutResult').disabled = false; });
  $('saveCutResult').addEventListener('click', () => {
    if (!currentRun) return;
    const exists = history.some(item => String(item.id) === String(currentRun.id));
    if (!exists) history.unshift(currentRun);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(history)); renderHistory(); $('saveCutResult').textContent = 'ذخیره شد'; $('saveCutResult').disabled = true; }
    catch { alert('ذخیره محاسبه انجام نشد. فضای مرورگر را بررسی کنید.'); }
  });
  function searchHistory() { activeQuery = $('historySearch').value.trim().toLocaleLowerCase('fa'); renderHistory(); }
  $('historySearchBtn').addEventListener('click', searchHistory); $('historySearch').addEventListener('input', searchHistory);
  $('historyBody').addEventListener('click', event => {
    const load = event.target.closest('[data-load]'); const remove = event.target.closest('[data-delete]');
    if (load) loadRun(history.find(run => String(run.id) === String(load.dataset.load)));
    if (remove && confirm('این سابقه محاسبه حذف شود؟')) { history = history.filter(run => String(run.id) !== String(remove.dataset.delete)); localStorage.setItem(STORAGE_KEY, JSON.stringify(history)); renderHistory(); }
  });
  renderHistory();
})();

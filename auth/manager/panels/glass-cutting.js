(() => {
  'use strict';
  const STORAGE_KEY = 'ayeg-glass-cutting-runs';
  const $ = id => document.getElementById(id);
  const digits = value => Number(value || 0).toLocaleString('fa-IR', { maximumFractionDigits: 2 });
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const normalize = value => String(value ?? '').replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٬،]/g, ',').replace(/٫/g, '.').replace(/[＊]/g, '*').replace(/[×]/g, 'x');
  const safeRead = () => { try { const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); return Array.isArray(value) ? value : []; } catch { return []; } };
  const todayText = () => new Date().toLocaleDateString('fa-IR');
  let history = safeRead();
  let currentRun = null;
  let activeQuery = '';

  function parsePieces(raw) {
    const tokens = normalize(raw).split(/[\n,;]+/).map(token => token.trim()).filter(Boolean);
    if (!tokens.length) throw new Error('ابعاد حداقل یک قطعه شیشه را وارد کنید.');
    const pieces = [];
    for (const token of tokens) {
      const match = token.match(/^(\d+(?:\.\d+)?)\s*x\s*(\d+(?:\.\d+)?)(?:\s*x\s*(\d+))?$/i);
      if (!match) throw new Error(`قالب «${token}» درست نیست. نمونه: ۱۲۰۰×۸۰۰×۲`);
      const width = Number(match[1]); const height = Number(match[2]); const quantity = Number(match[3] || 1);
      if (!(width > 0 && height > 0 && quantity > 0) || quantity > 500) throw new Error('ابعاد و تعداد قطعات باید مثبت باشد و تعداد هر ردیف از ۵۰۰ بیشتر نباشد.');
      for (let index = 0; index < quantity; index++) pieces.push({ width, height, source: token, pieceNo: pieces.length + 1 });
    }
    return pieces;
  }

  function pruneFreeRects(rects) {
    const valid = rects.filter(rect => rect.w > 0.001 && rect.h > 0.001);
    return valid.filter((rect, index) => !valid.some((other, otherIndex) => otherIndex !== index && rect.x >= other.x - 0.001 && rect.y >= other.y - 0.001 && rect.x + rect.w <= other.x + other.w + 0.001 && rect.y + rect.h <= other.y + other.h + 0.001));
  }

  function findPlacement(sheets, piece, kerf) {
    let best = null;
    for (let sheetIndex = 0; sheetIndex < sheets.length; sheetIndex++) {
      const sheet = sheets[sheetIndex];
      sheet.freeRects.forEach((rect, rectIndex) => {
        [[piece.width, piece.height, false], [piece.height, piece.width, true]].forEach(([w, h, rotated]) => {
          const occupiedW = w + kerf; const occupiedH = h + kerf;
          if (occupiedW <= rect.w + 0.001 && occupiedH <= rect.h + 0.001) {
            const leftoverW = rect.w - occupiedW; const leftoverH = rect.h - occupiedH;
            const score = [Math.min(leftoverW, leftoverH), Math.max(leftoverW, leftoverH), sheetIndex];
            if (!best || score[0] < best.score[0] || (score[0] === best.score[0] && score[1] < best.score[1])) {
              best = { sheetIndex, rectIndex, rect, w, h, occupiedW, occupiedH, rotated, score };
            }
          }
        });
      });
    }
    return best;
  }

  function placePiece(sheet, placement, piece) {
    const { rect, occupiedW, occupiedH, w, h, rotated } = placement;
    sheet.freeRects.splice(placement.rectIndex, 1);
    const leftoverW = rect.w - occupiedW; const leftoverH = rect.h - occupiedH;
    if (leftoverW > leftoverH) {
      sheet.freeRects.push({ x: rect.x + occupiedW, y: rect.y, w: leftoverW, h: occupiedH });
      sheet.freeRects.push({ x: rect.x, y: rect.y + occupiedH, w: rect.w, h: leftoverH });
    } else {
      sheet.freeRects.push({ x: rect.x + occupiedW, y: rect.y, w: leftoverW, h: rect.h });
      sheet.freeRects.push({ x: rect.x, y: rect.y + occupiedH, w: occupiedW, h: leftoverH });
    }
    sheet.freeRects = pruneFreeRects(sheet.freeRects);
    sheet.placements.push({ pieceNo: piece.pieceNo, x: rect.x, y: rect.y, width: w, height: h, originalWidth: piece.width, originalHeight: piece.height, rotated });
  }

  function pack(pieces, sheetWidth, sheetHeight, margin, kerf) {
    const usableWidth = sheetWidth - margin * 2; const usableHeight = sheetHeight - margin * 2;
    if (!(usableWidth > 0 && usableHeight > 0)) throw new Error('حاشیه ایمنی از ابعاد جام بزرگ‌تر است.');
    const sorted = [...pieces].sort((a, b) => (b.width * b.height) - (a.width * a.height));
    const sheets = [];
    for (const piece of sorted) {
      const fits = (piece.width + kerf <= usableWidth && piece.height + kerf <= usableHeight) || (piece.height + kerf <= usableWidth && piece.width + kerf <= usableHeight);
      if (!fits) throw new Error(`قطعه ${digits(piece.width)}×${digits(piece.height)} میلی‌متر در جام انتخاب‌شده جا نمی‌شود؛ ابعاد جام یا حاشیه را اصلاح کنید.`);
      let placement = findPlacement(sheets, piece, kerf);
      if (!placement) {
        const newSheet = { index: sheets.length + 1, freeRects: [{ x: margin, y: margin, w: usableWidth, h: usableHeight }], placements: [] };
        sheets.push(newSheet);
        placement = findPlacement(sheets, piece, kerf);
      }
      if (!placement) throw new Error('چیدمان قطعات ناموفق بود؛ فاصله برش یا ابعاد جام را بررسی کنید.');
      placePiece(sheets[placement.sheetIndex], placement, piece);
    }
    return sheets;
  }

  function renderSheet(sheet, sheetWidth, sheetHeight) {
    const drawings = sheet.placements.map((piece, index) => {
      const label = `${digits(piece.width)}×${digits(piece.height)}`;
      const fontSize = Math.max(18, Math.min(42, Math.min(piece.width, piece.height) / 9));
      return `<g><rect x="${piece.x}" y="${piece.y}" width="${piece.width}" height="${piece.height}" rx="4" class="glass-piece-rect"/><text x="${piece.x + piece.width / 2}" y="${piece.y + piece.height / 2}" text-anchor="middle" dominant-baseline="middle" font-size="${fontSize}" class="glass-piece-label">${escapeHtml(label)}</text></g>`;
    }).join('');
    return `<article class="glass-sheet-card"><div class="cut-bar-head"><strong>جام شماره ${digits(sheet.index)}</strong><span>${digits(sheet.placements.length)} قطعه</span></div><div class="glass-sheet-visual"><svg viewBox="0 0 ${sheetWidth} ${sheetHeight}" role="img" aria-label="نقشه چیدمان جام شماره ${digits(sheet.index)}"><rect x="0" y="0" width="${sheetWidth}" height="${sheetHeight}" class="glass-sheet-bg"/>${drawings}</svg></div><div class="glass-sheet-parts">${sheet.placements.map(piece => `<span>قطعه ${digits(piece.pieceNo)}: ${digits(piece.width)}×${digits(piece.height)}${piece.rotated ? ' (چرخیده)' : ''}</span>`).join('')}</div></article>`;
  }

  function showError(message) {
    $('glassResult').hidden = false; $('glassResultCaption').textContent = message;
    $('glassResultSummary').innerHTML = `<div class="tool-message-error">${escapeHtml(message)}</div>`; $('glassSheets').innerHTML = '';
    currentRun = null; $('saveGlassResult').disabled = true;
  }

  function calculate(event) {
    event?.preventDefault();
    try {
      const orderName = $('glassOrderName').value.trim(); const glassType = $('glassType').value.trim();
      const sheetWidth = Number(normalize($('sheetWidth').value)); const sheetHeight = Number(normalize($('sheetHeight').value));
      const kerf = Number(normalize($('glassKerf').value)); const margin = Number(normalize($('glassMargin').value));
      if (!orderName || !glassType) throw new Error('نام سفارش و نوع شیشه را وارد کنید.');
      if (!(sheetWidth > 0 && sheetHeight > 0 && kerf >= 0 && margin >= 0)) throw new Error('ابعاد جام، فاصله برش و حاشیه ایمنی را بررسی کنید.');
      const pieces = parsePieces($('glassPieces').value);
      const sheets = pack(pieces, sheetWidth, sheetHeight, margin, kerf);
      const pieceArea = pieces.reduce((sum, piece) => sum + piece.width * piece.height, 0);
      const stockArea = sheets.length * sheetWidth * sheetHeight;
      const efficiency = stockArea ? pieceArea / stockArea * 100 : 0;
      currentRun = {
        id: Date.now(), orderName, glassType, sheetWidth, sheetHeight, kerf, margin, source: $('glassPieces').value.trim(),
        note: $('glassNote').value.trim(), pieces, sheets, pieceArea, stockArea, efficiency,
        createdAt: new Date().toISOString(), dateText: todayText()
      };
      $('glassResult').hidden = false; $('saveGlassResult').textContent = 'ذخیره محاسبه'; $('saveGlassResult').disabled = false;
      $('glassResultCaption').textContent = `${orderName} · ${glassType} · ${digits(sheetWidth)}×${digits(sheetHeight)} میلی‌متر`;
      $('glassResultSummary').innerHTML = [
        ['مساحت کل قطعات', `${digits(pieceArea / 1000000)} مترمربع`],
        ['مساحت کل جام مصرفی', `${digits(stockArea / 1000000)} مترمربع`],
        ['مساحت باقیمانده تقریبی', `${digits(Math.max(0, stockArea - pieceArea) / 1000000)} مترمربع`],
        ['قطعه قابل چرخش', 'بله؛ در صورت نیاز محاسبه شده']
      ].map(([label, value]) => `<div class="result-summary-item"><small>${label}</small><strong>${value}</strong></div>`).join('');
      $('glassSheets').innerHTML = sheets.map(sheet => renderSheet(sheet, sheetWidth, sheetHeight)).join('');
      $('glassKpiPieces').textContent = digits(pieces.length); $('glassKpiSheets').textContent = digits(sheets.length);
      $('glassKpiArea').textContent = `${digits(pieceArea / 1000000)} مترمربع`; $('glassKpiEfficiency').textContent = `${digits(efficiency)}٪`;
    } catch (error) { showError(error.message || 'محاسبه برش شیشه انجام نشد.'); }
  }

  function renderHistory() {
    const filtered = history.filter(run => `${run.orderName} ${run.glassType}`.toLocaleLowerCase('fa').includes(activeQuery));
    $('glassHistoryCount').textContent = `${digits(history.length)} محاسبه`;
    $('glassHistoryBody').innerHTML = filtered.length ? filtered.map(run => `<tr><td>${escapeHtml(run.orderName)}</td><td>${escapeHtml(run.glassType)}</td><td>${digits(run.sheetWidth)}×${digits(run.sheetHeight)}</td><td>${digits(run.pieces?.length || 0)}</td><td>${digits(run.sheets?.length || 0)}</td><td>${digits(run.efficiency || 0)}٪</td><td>${escapeHtml(run.dateText || '—')}</td><td><div class="panel-actions-cell"><button class="panel-mini" data-load="${run.id}" type="button">نمایش</button><button class="panel-mini danger" data-delete="${run.id}" type="button">حذف</button></div></td></tr>`).join('') : `<tr><td colspan="8" class="panel-empty">${history.length ? 'موردی پیدا نشد.' : 'هنوز محاسبه‌ای ذخیره نشده است.'}</td></tr>`;
  }

  function loadRun(run) {
    if (!run) return;
    currentRun = run;
    $('glassOrderName').value = run.orderName || ''; $('glassType').value = run.glassType || '';
    $('sheetWidth').value = run.sheetWidth; $('sheetHeight').value = run.sheetHeight; $('glassKerf').value = run.kerf; $('glassMargin').value = run.margin;
    $('glassPieces').value = run.source || ''; $('glassNote').value = run.note || '';
    $('glassResult').hidden = false; $('saveGlassResult').disabled = true;
    $('glassResultCaption').textContent = `${run.orderName} · ${run.glassType} · محاسبه ذخیره‌شده`;
    $('glassResultSummary').innerHTML = [['مساحت کل قطعات', `${digits(run.pieceArea / 1000000)} مترمربع`], ['مساحت کل جام مصرفی', `${digits(run.stockArea / 1000000)} مترمربع`], ['مساحت باقیمانده تقریبی', `${digits(Math.max(0, run.stockArea - run.pieceArea) / 1000000)} مترمربع`], ['بهره‌وری سطح', `${digits(run.efficiency)}٪`]].map(([label, value]) => `<div class="result-summary-item"><small>${label}</small><strong>${value}</strong></div>`).join('');
    $('glassSheets').innerHTML = (run.sheets || []).map(sheet => renderSheet(sheet, run.sheetWidth, run.sheetHeight)).join('');
    $('glassKpiPieces').textContent = digits(run.pieces?.length || 0); $('glassKpiSheets').textContent = digits(run.sheets?.length || 0); $('glassKpiArea').textContent = `${digits(run.pieceArea / 1000000)} مترمربع`; $('glassKpiEfficiency').textContent = `${digits(run.efficiency)}٪`;
  }

  $('glassCutForm').addEventListener('submit', calculate);
  $('clearGlassForm').addEventListener('click', () => { $('glassCutForm').reset(); $('sheetWidth').value = 3210; $('sheetHeight').value = 2250; $('glassKerf').value = 4; $('glassMargin').value = 5; $('glassResult').hidden = true; currentRun = null; });
  $('saveGlassResult').addEventListener('click', () => {
    if (!currentRun) return;
    if (!history.some(item => String(item.id) === String(currentRun.id))) history.unshift(currentRun);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(history)); renderHistory(); $('saveGlassResult').textContent = 'ذخیره شد'; $('saveGlassResult').disabled = true; }
    catch { alert('ذخیره محاسبه انجام نشد. فضای مرورگر را بررسی کنید.'); }
  });
  function searchHistory() { activeQuery = $('glassHistorySearch').value.trim().toLocaleLowerCase('fa'); renderHistory(); }
  $('glassHistorySearchBtn').addEventListener('click', searchHistory); $('glassHistorySearch').addEventListener('input', searchHistory);
  $('glassHistoryBody').addEventListener('click', event => {
    const load = event.target.closest('[data-load]'); const remove = event.target.closest('[data-delete]');
    if (load) loadRun(history.find(run => String(run.id) === String(load.dataset.load)));
    if (remove && confirm('این سابقه محاسبه حذف شود؟')) { history = history.filter(run => String(run.id) !== String(remove.dataset.delete)); localStorage.setItem(STORAGE_KEY, JSON.stringify(history)); renderHistory(); }
  });
  renderHistory();
})();

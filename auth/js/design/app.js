(() => {
  const canvas = document.getElementById('designCanvas');
  const ctx = canvas.getContext('2d');
  const $ = id => document.getElementById(id);
  let savedProjectRecords = [];
  try { savedProjectRecords = JSON.parse(localStorage.getItem('firouz-projects') || '[]'); } catch (error) {}
  if (!Array.isArray(savedProjectRecords)) savedProjectRecords = [];
  let sessionProject = null;
  try { sessionProject = JSON.parse(sessionStorage.getItem('activeProject') || 'null'); } catch (error) {}
  const activeProjectId = sessionStorage.getItem('activeProjectId') || sessionProject?.id;
  const activeProject = savedProjectRecords.find(project => String(project.id) === String(activeProjectId));
  if (!activeProject) {
    window.location.replace('./new-project.html');
    return;
  }
  
  if (!document.getElementById('iranSansWebFontStyle')) {
    const fontStyle = document.createElement('style');
    fontStyle.id = 'iranSansWebFontStyle';
    fontStyle.textContent = `
      @font-face {
        font-family: "IRANSansWeb";
        src: url("../fonts/IRANSansWeb-Medium.ttf") format("truetype");
        font-weight: 400;
        font-style: normal;
        font-display: swap;
      }
      @font-face {
        font-family: "IRANSansWeb";
        src: url("../fonts/IRANSansWeb-Medium.ttf") format("truetype");
        font-weight: 500;
        font-style: normal;
        font-display: swap;
      }
      body {
        font-family: "IRANSansWeb", Tahoma, Arial, sans-serif;
        background: var(--bg);
        color: var(--ink);
        font-size: 13px;
      }
    `;
    document.head.appendChild(fontStyle);
  }
  canvas.style.touchAction = 'none';
  const state = {
    designReady: false,
    itemDetails: null,
    width: 1000, height: 1000, count: 1, shape: 'rectangle', zoom: 1, sideFrames: [],
    mullions: [], horizontalMullions: [], openings: [],
    openDirection: 'left', openingType: 'single',
    selected: null, tool: 'select', nextId: 1,
    history: [], future: [], drag: null,
    frame: 60, sashFrame: 70, mullionWidth: 50, glassBorder: 20,
    frameType: 'فریم معمولی',
    frameRekoub: 'خیر',
    frameRekoubPositions: { right: false, left: false, top: false, bottom: false },
    mullionType: 'مولین اصلی',
    panelType: 'پنل معمولی',
    glassType: '۴ + ۱۲ + ۴ ساده',
    glassColor: '#8bd9f7',
    meshType: 'بدون توری',
    beadType: 'زهوار تک‌حالته',
    selectedPart: null,
    panelHighlight: false,
    dimensionColor: '#000',
    previewMullion: null,
    dimensionFontSize: 60,
    dimensionFontWeight: 'bold',
    dimensionFontFamily: 'IRANSansWeb, Tahoma, Arial, sans-serif',
    dimensionFontWeight: '500',
    panX: 0, panY: 0,
    openingLineColor: '#1672f9',
    panels: [],
  };
  const frameOptions = [
    { name: 'فریم معمولی پنجره', size: 60 },
    { name: 'فریم درب چاق', size: 80 },
    { name: 'سوپر فریم', size: 70 },
    { name: 'فریم بازسازی', size: 90 },
    { name: 'فریم پهن', size: 100 }
  ];
  const glassOptions = Array.isArray(window.AyegDesignerGlassOptions)
    ? window.AyegDesignerGlassOptions
    : [];
  const hardwareOptions = ['یراق معمولی', 'یراق دوحالته', 'یراق کشویی', 'یراق فولکس واگنی', 'یراق فرانسوی'];
  state.glassType = glassOptions[0]?.name || '';
  state.glassColor = glassOptions[0]?.color || '#8bd9f7';
  const meshOptions = ['بدون توری', 'توری پلیسه', 'توری ثابت', 'توری رولینگ', 'توری مگنتی', 'توری لولایی', 'توری کشویی', 'توری فایبرگلاس', 'توری آلومینیومی'];
  const beadOptions = ['زهوار تک‌حالته', 'زهوار دوحالته', 'زهوار سه‌حالته'];
  const rekoubOptions = ['خیر', 'رکوب 40', 'رکوب 60'];
  const sashOptions = ['سش پنجره', 'سش در'];
  const hardwareTypeOptions = ['استاندارد', 'سنگین', 'مخفی'];
  const lockOptions = ['نرمال', 'سرویسی', 'سرویسی یا توپی', 'قفل پنجره‌ای دوطرفه', 'قفل پنجره روی درب بیرون بازشو', 'قفل پنجره روی درب داخل بازشو'];
  const mullionOptions = ['مولین اصلی', 'مولین متحرک'];
  const panelTypeOptions = ['پنل معمولی', 'پنل دکوراتیو', 'پنل ساندویچی'];
  const shapeNames = {
    triangle: 'مثلث', 'triangle-inverted': 'مثلث وارونه',
    circle: 'دایره', semicircle: 'نیم‌دایره', ellipse: 'بیضی', trapezoid: 'ذوزنقه',
    'trapezoid-inverted': 'ذوزنقه وارونه', parallelogram: 'متوازی‌الاضلاع',
    'parallelogram-inverted': 'متوازی‌الاضلاع وارونه', rhombus: 'لوزی',
    pentagon: 'پنج‌ضلعی', hexagon: 'شش‌ضلعی', heptagon: 'هفت‌ضلعی',
    octagon: 'هشت‌ضلعی'
  };
  const dimensionLabels = [];
  
  let suppressDimensionOpeningClick = false;
  let suppressDimensionOpeningClickTimer = null;
  function openDimensionEditor(type, index = null, value = 0, details = {}) {
    let dialog = $('dimensionDialog');
    if (!dialog) {
      document.body.insertAdjacentHTML('beforeend', `
      <dialog id="dimensionDialog" class="tool-dialog dimension-dialog">
          <form id="dimensionForm">
            <div class="dialog-header">
              <h2 id="dimensionTitle">ویرایش اندازه</h2>
              <button type="button" class="close-dialog" id="cancelDimension">×</button>
            </div>
            <div class="wd-form-grid">
              <div class="wd-form-line">
                <label class="wd-form-label" for="dimensionValue">مقدار جدید (سانتی‌متر)</label>
                <input id="dimensionValue" class="wd-input-box" type="text"
                  inputmode="none" autocomplete="off" readonly required>
                <div class="numeric-keyboard" id="numericKeyboard">
                  <button type="button" data-num="1">۱</button>
                  <button type="button" data-num="2">۲</button>
                  <button type="button" data-num="3">۳</button>
                  <button type="button" data-num="4">۴</button>
                  <button type="button" data-num="5">۵</button>
                  <button type="button" data-num="6">۶</button>
                  <button type="button" data-num="7">۷</button>
                  <button type="button" data-num="8">۸</button>
                  <button type="button" data-num="9">۹</button>
                  <button type="button" data-action="clear" style='font-size: 12px;'>پاک کردن کامل</button>
                  <button type="button" data-num="0">۰</button>
                  <button type="button" data-action="backspace"><i class="fa-regular fa-circle-xmark"></i></button>
                </div>
              </div>
            </div>
            <div class="dialog-actions">
              <button type="button" id="cancelDimensionBtn">انصراف</button>
              <button type="submit" class="primary">تغییر</button>
            </div>
          </form>
        </dialog>
      `);
      dialog = $('dimensionDialog');
      $('cancelDimension').addEventListener('click', () => {
        $('dimensionDialog').close();
      });
      $('cancelDimensionBtn').addEventListener('click', () => {
        $('dimensionDialog').close();
      });
      $('numericKeyboard').addEventListener('click', e => {
        const btn = e.target.closest('button');
        if (!btn) return;
        const input = $('dimensionValue');
        if (btn.dataset.num !== undefined) {
          input.value += btn.dataset.num;
        } else if (btn.dataset.action === 'clear') {
          input.value = '';
        } else if (btn.dataset.action === 'backspace') {
          input.value = input.value.slice(0, -1);
        }
        input.dispatchEvent(new Event('input', { bubbles: true }));
      });
      $('dimensionForm').addEventListener('submit', e => {
        e.preventDefault();
        const newValue = Number($('dimensionValue').value);
        const edit = state.editingDimension;
        const minimumInput = edit && ['openingColumn', 'openingRow'].includes(edit.type) ? 300 : 200;
        if (!edit || !Number.isFinite(newValue) || newValue < minimumInput || newValue > 6000) {
          showMessage(`عرض، ارتفاع یا اندازه باید بین ${fa(minimumInput)} تا ۶۰۰۰ سانتی‌متر باشد.`, 'error');
          return;
        }
        saveHistory();
        if (edit.type === 'width' || edit.type === 'height') {
          const nextWidth = edit.type === 'width' ? newValue : state.width;
          const nextHeight = edit.type === 'height' ? newValue : state.height;
          if (!canResizeMainFrameKeepingOpenings(nextWidth, nextHeight)) {
            state.history.pop();
            showMessage('با این اندازه، عرض یا ارتفاع بازشو و مولین‌های داخل پنجره/در کمتر از ۳۰۰ سانتی‌متر می‌شود.', 'error');
            return;
          }
          if (edit.type === 'width') state.width = newValue;
          else state.height = newValue;
        } else if (edit.type === 'sideWidth' || edit.type === 'sideHeight') {
          const side = state.sideFrames[0];
          if (side) {
            const geometry = getSideFrameGeometry();
            const nextWidth = edit.type === 'sideWidth' ? newValue : side.width;
            const nextHeight = edit.type === 'sideHeight' ? newValue : side.height;
            const valid = geometry && withSideFrameState(side, geometry.g, geometry.inner, () =>
              canResizeMainFrameKeepingOpenings(nextWidth, nextHeight)
            );
            if (!valid) {
              state.history.pop();
              showMessage('با این اندازه، عرض یا ارتفاع بازشو و مولین‌های داخل پنجره/در کمتر از ۳۰۰ سانتی‌متر می‌شود.', 'error');
              return;
            }
            side[edit.type === 'sideWidth' ? 'width' : 'height'] = newValue;
          }
        } else if (['openingColumn', 'openingRow'].includes(edit.type)) {
          const opening = state.openings[Number(edit.openingIndex)];
          if (!opening) {
            state.history.pop();
            showMessage('فریم پنجره یا در برای این اندازه پیدا نشد.', 'error');
            return;
          }
          ensureOpeningChildren(opening);
          const vertical = edit.type === 'openingColumn';
          const rawChildItems = (vertical ? opening.mullions : opening.horizontalMullions)
            .slice().sort((a, b) => Number(a.pos) - Number(b.pos));
          const childItems = [];
          rawChildItems.forEach(item => {
            const previous = childItems[childItems.length - 1];
            if (previous && Math.abs(Number(item.pos) - previous.pos) <= 0.002) {
              previous.items.push(item);
              previous.pos = previous.items.reduce((sum, part) => sum + Number(part.pos), 0) / previous.items.length;
            } else {
              childItems.push({ pos: Number(item.pos), items: [item] });
            }
          });
          const grid = getOpeningChildGridBounds(opening, geom(), getInner());
          const dimension = Number(vertical ? grid.widthUnits : grid.heightUnits);
          const gapIndex = Number(edit.gapIndex);
          if (!Number.isInteger(gapIndex) || gapIndex < 0 || gapIndex > childItems.length ||
              !(dimension > 0) || !childItems.length) {
            state.history.pop();
            showMessage('خطا در تشخیص مولین داخل فریم پنجره یا در.', 'error');
            return;
          }
          const bounds = [0, ...childItems.map(group => group.pos * dimension), dimension];
          let targetGroup;
          let target;
          let min;
          let max;
          if (gapIndex < childItems.length) {
            targetGroup = childItems[gapIndex];
            min = bounds[gapIndex] + 300;
            max = bounds[gapIndex + 2] - 300;
            target = Math.ceil((bounds[gapIndex] + newValue) * 1e6) / 1e6;
          } else {
            targetGroup = childItems[gapIndex - 1];
            min = bounds[gapIndex - 1] + 300;
            max = dimension - 300;
            target = Math.floor((dimension - newValue) * 1e6) / 1e6;
          }
          const epsilon = 1e-7;
          if (min > max + epsilon || target < min - epsilon || target > max + epsilon) {
            state.history.pop();
            showMessage(vertical
              ? 'فضای کافی برای تغییر این ستون وجود ندارد. حداقل فاصله مجاز مولین داخل پنجره/در ۳۰۰ سانتی‌متر است.'
              : 'فضای کافی برای تغییر این ردیف وجود ندارد. حداقل فاصله مجاز مولین داخل پنجره/در ۳۰۰ سانتی‌متر است.', 'error');
            return;
          }
          targetGroup.items.forEach(item => { item.pos = target / dimension; });
        } else if (['column', 'row', 'sideColumn', 'sideRow'].includes(edit.type)) {
          const sideEdit = edit.type === 'sideColumn' || edit.type === 'sideRow';
          const side = sideEdit ? state.sideFrames[0] : null;
          if (sideEdit && !side) {
            state.history.pop();
            showMessage('فریم کناری برای این اندازه پیدا نشد.', 'error');
            return;
          }
          const vertical = edit.type === 'column' || edit.type === 'sideColumn';
          const verticalItems = sideEdit ? side.mullions : state.mullions;
          const horizontalItems = sideEdit ? side.horizontalMullions : state.horizontalMullions;
          const allItems = [...(vertical ? verticalItems : horizontalItems)]
            .sort((a, b) => a.pos - b.pos);
          const items = sideEdit
            ? allItems.filter((item, index, list) => index === 0 || Math.abs(item.pos - list[index - 1].pos) > 0.002)
            : allItems;
          const dimension = Number(vertical
            ? (sideEdit ? side.width : state.width)
            : (sideEdit ? side.height : state.height));
          const bounds = [0, ...items.map(m => Number(m.pos) * dimension), dimension];
          const i = Number(edit.index);
          const minGap = 200;

          if (!Number.isInteger(i) || i < 0 || i > items.length ||
              (i === items.length && items.length === 0) || !(dimension > 0)) {
            state.history.pop();
            showMessage('خطا در تشخیص ستون یا ردیف انتخاب‌شده.', 'error');
            return;
          }

          let targetItem;
          let target;
          let min;
          let max;
          if (i < items.length) {
            targetItem = items[i];
            min = bounds[i] + minGap;
            max = bounds[i + 2] - minGap;
            target = Math.ceil((bounds[i] + newValue) * 1e6) / 1e6;
          } else {
            targetItem = items[i - 1];
            min = bounds[i - 1] + minGap;
            max = dimension - minGap;
            target = Math.floor((dimension - newValue) * 1e6) / 1e6;
          }

          const epsilon = 1e-7;
          if (min > max + epsilon || target < min - epsilon || target > max + epsilon) {
            state.history.pop();
            showMessage(vertical
              ? 'فضای کافی برای تغییر این ستون وجود ندارد. حداقل فاصله مجاز ۲۰۰ سانتی‌متر است.'
              : 'فضای کافی برای تغییر این ردیف وجود ندارد. حداقل فاصله مجاز ۲۰۰ سانتی‌متر است.', 'error');
            return;
          }
          const nextPosition = target / dimension;
          if (!sideEdit && !canMoveMullionWithoutShrinkingOpenings(
            targetItem, nextPosition, vertical ? 'vertical' : 'horizontal'
          )) {
            state.history.pop();
            showMessage('این جابه‌جایی باعث می‌شود اندازهٔ بازشو یا مولین داخل پنجره/در کمتر از ۳۰۰ سانتی‌متر شود.', 'error');
            return;
          }
          if (sideEdit) {
            const oldPosition = Number(targetItem.pos);
            allItems.filter(item => Math.abs(Number(item.pos) - oldPosition) <= 0.002)
              .forEach(item => { item.pos = nextPosition; });
          } else {
            targetItem.pos = nextPosition;
          }
        }
        state.editingDimension = null;
        $('dimensionDialog').close();
        syncInputs();
        draw();
      });
    }
    state.editingDimension = { type, index, ...details };
    $('dimensionTitle').textContent = {
      width: 'ویرایش عرض کل',
      height: 'ویرایش ارتفاع کل',
      sideWidth: 'ویرایش عرض فریم کناری',
      sideHeight: 'ویرایش ارتفاع فریم کناری',
      column: 'ویرایش عرض ستون',
      row: 'ویرایش ارتفاع ردیف',
      sideColumn: 'ویرایش عرض ستون فریم کناری',
      sideRow: 'ویرایش ارتفاع ردیف فریم کناری',
      openingColumn: 'ویرایش عرض مولین داخل پنجره/در',
      openingRow: 'ویرایش ارتفاع مولین داخل پنجره/در'
    }[type] || 'ویرایش اندازه';
    $('dimensionValue').value = Math.round(value);
    activePointers.clear();
    panStart = null;
    pinchStart = null;
    state.drag = null;
    if (!dialog.open) {
      suppressDimensionOpeningClick = true;
      if (suppressDimensionOpeningClickTimer) clearTimeout(suppressDimensionOpeningClickTimer);
      suppressDimensionOpeningClickTimer = setTimeout(() => {
        suppressDimensionOpeningClick = false;
        suppressDimensionOpeningClickTimer = null;
      }, 800);
      dialog.showModal();
    }
    $('dimensionValue').focus();
  }
  document.addEventListener('click', function (e) {
    if (!suppressDimensionOpeningClick || e.detail === 0) return;
    suppressDimensionOpeningClick = false;
    if (suppressDimensionOpeningClickTimer) clearTimeout(suppressDimensionOpeningClickTimer);
    suppressDimensionOpeningClickTimer = null;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
  }, true);
  document.addEventListener('click', function (e) {
    const dialog = $('dimensionDialog');
    if (dialog?.open && e.target === dialog) {
      dialog.close();
    }
  });
  function dimensionText(value, x, y, size, type, index = null) {
    text(en(value), x, y, size);
    dimensionLabels.push({
      x, y, type, index,
      value: Number(en(value)),
      radius: Math.max(16, size)
    });
  }
  function en(value) {
    return String(value)
      .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
      .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  }
  const fa = n => String(Math.round(n)).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
  const roundDimensionToFive = value => Math.max(0, Math.round((Number(value || 0) + 1e-7) / 5) * 5);
  const floorDimensionToFive = value => Math.max(0, Math.floor((Number(value || 0) + 1e-7) / 5) * 5);
  // نزدیک مرکز، مولین سراسری را دقیقاً روی نیمهٔ ابعاد قرار بده.
  const snapGlobalMullionPosition = (pos, dimension) => {
    const value = Number(pos);
    const size = Math.max(1, Number(dimension) || 1);
    return Math.abs(value - 0.5) <= 10 / size ? 0.5 : value;
  };
  const getMobileDimensionScale = isMobile => {
    if (!isMobile) return 1;
    const width = Math.max(200, Number(state.width) || 1000);
    const height = Math.max(200, Number(state.height) || 1000);
    return Math.max(0.55, Math.min(1.8, Math.sqrt(1000000 / (width * height))));
  };
  const getDimensionZoomScale = () =>
    Math.max(0.55, Math.min(1.7, Number(state.zoom) || 1));
  const clone = value => JSON.parse(JSON.stringify(value));
  function snapshot() {
    return {
      width: state.width,
      height: state.height,
      itemDetails: clone(state.itemDetails || null),
      count: state.count,
      shape: state.shape || 'rectangle',
      mullions: clone(state.mullions),
      horizontalMullions: clone(state.horizontalMullions),
      openings: clone(state.openings),
      panels: clone(state.panels),
      selected: clone(state.selected),
      nextId: state.nextId,
      frame: state.frame,
      mullionWidth: state.mullionWidth,
      frameType: state.frameType,
      frameRekoub: state.frameRekoub,
       frameRekoubPositions: clone(state.frameRekoubPositions),
      mullionType: state.mullionType,
      panelType: state.panelType,
      glassType: state.glassType,
      glassColor: state.glassColor,
      meshType: state.meshType,
      beadType: state.beadType,
      selectedPart: state.selectedPart,
      sideFrames: clone(state.sideFrames),
      zoom: state.zoom,
      panX: state.panX,
      panY: state.panY,
      sashFrame: state.sashFrame,
      glassBorder: state.glassBorder,
      openingType: state.openingType,
      openDirection: state.openDirection,
      toolCount: state.toolCount,
      panels: clone(state.panels),
    };
  }
  function saveHistory() {
    state.history.push(snapshot());
    if (state.history.length > 80) state.history.shift();
    state.future = [];
  }
  function restore(s) {
    Object.assign(state, clone(s));
    state.drag = null;
    renderSettings();
    syncInputs();
    draw();
  }
  function updateHistoryButtons() {
    const undoBtn = $('undoBtn');
    const redoBtn = $('redoBtn');
    if (undoBtn) {
      undoBtn.disabled = state.history.length === 0;
    }
    if (redoBtn) {
      redoBtn.disabled = state.future.length === 0;
    }
  }
  function saveHistory() {
    state.history.push(snapshot());
    if (state.history.length > 80) {
      state.history.shift();
    }
    state.future = [];
    updateHistoryButtons();
  }
  function restore(s) {
    Object.assign(state, clone(s));
    state.drag = null;
    renderSettings();
    syncInputs();
    draw();
    renderItemSelectionMenu();
    queueActiveTempDesignSync();
    updateHistoryButtons();
  }
  function updateHistoryButtons() {
    const undoBtn = $('undoBtn');
    const redoBtn = $('redoBtn');
    if (undoBtn) {
      undoBtn.disabled = false;
      undoBtn.classList.toggle(
        'history-disabled',
        state.history.length === 0
      );
    }
    if (redoBtn) {
      redoBtn.disabled = false;
      redoBtn.classList.toggle(
        'history-disabled',
        state.future.length === 0
      );
    }
  }
  function undo() {
    if (state.history.length === 0) {
      showMessage(
        'امکانی برای بازگشت به مرحله قبل وجود ندارد.',
        'warning'
      );
      return;
    }
    state.future.push(snapshot());
    restore(state.history.pop());
    updateHistoryButtons();
  }
  function redo() {
    if (state.future.length === 0) {
      showMessage(
        'مرحله‌ای برای انجام مجدد وجود ندارد.',
        'warning'
      );
      return;
    }
    state.history.push(snapshot());
    restore(state.future.pop());
    updateHistoryButtons();
  }
  $('undoBtn').addEventListener('click', undo);
  $('redoBtn').addEventListener('click', redo);
  updateHistoryButtons();
  function resizeCanvas() {
    const r = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.round(r.width * dpr));
    canvas.height = Math.max(1, Math.round(r.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }
  function geom() {
    if (state._geomOverride?.g) return state._geomOverride.g;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const isMobile = window.matchMedia('(max-width: 600px)').matches;
    const isLandscapeMobile = isMobile && w > h;

    const desktopSettings = {
      padX: Math.min(125, Math.max(72, w * .14)),
      padY: Math.min(105, Math.max(64, h * .15)),
      scaleFactor: 0.90
    };

    const mobileSettings = {
      portraitPadX: 62,
      landscapePadX: 48,
      portraitScaleFactor: 1.05,
      landscapeScaleFactor: 0.97,
      portraitPadY: Math.min(250, Math.max(210, h * .28)),
      landscapePadY: Math.min(82, Math.max(58, h * .18))
    };

    const padX = isMobile
      ? (isLandscapeMobile ? mobileSettings.landscapePadX : mobileSettings.portraitPadX)
      : desktopSettings.padX;
    const padY = isMobile
      ? (isLandscapeMobile ? mobileSettings.landscapePadY : mobileSettings.portraitPadY)
      : desktopSettings.padY;
    const scaleFactor = isMobile
      ? (isLandscapeMobile ? mobileSettings.landscapeScaleFactor : mobileSettings.portraitScaleFactor)
      : desktopSettings.scaleFactor;

    const side = state.sideFrames[0] || null;
    const gap = side ? (Number(side.connectorWidth) || 78) : 0;
    const totalWidth = side
      ? side.direction === 'right'
        ? state.width + gap + side.width
        : Math.max(state.width, side.width)
      : state.width;
    const totalHeight = side
      ? side.direction === 'bottom'
        ? state.height + gap + side.height
        : Math.max(state.height, side.height)
      : state.height;

    const mobileUnit = isMobile
      ? 1000 / Math.max(1, Number(state.width) || 1000)
      : 1;
    const displayTotalWidth = totalWidth * mobileUnit;
    const displayTotalHeight = totalHeight * mobileUnit;

    const fitScale = Math.min(
      (w - padX * 2) / (displayTotalWidth + (isMobile ? 0 : 30)),
      (h - padY * 2) / (displayTotalHeight + (isMobile ? 0 : 30))
    );
    const mobileFrameScale = isMobile
      ? 1 + (Math.min(2000, Math.max(1000, Number(state.width) || 1000)) - 1000) / 1000 * 0.15
      : 1;
    const oldScale = isMobile
      ? Math.max(.01, fitScale * state.zoom * 0.88 * mobileFrameScale)
      : 0;
    const leftAnchorX = isMobile
      ? (w - displayTotalWidth * oldScale) / 2
      : 0;

    const scale = Math.max(.01, fitScale * scaleFactor * state.zoom * mobileFrameScale);
    const fw = state.width * mobileUnit * scale;
    const fh = state.height * mobileUnit * scale;
    const currentWidth = Number(state.width) || 1000;

const mobileWidthShiftX = isMobile
  ? Math.min(15, Math.abs(currentWidth - 1000) * 0.02)
  : 0;

const groupX =
  (isMobile ? leftAnchorX : (w - totalWidth * scale) / 2)
  + (state.panX || 0)
  - mobileWidthShiftX;
    const groupY = (h - displayTotalHeight * scale) / 2 + (state.panY || 0);
    const x = groupX + (side && side.direction === 'bottom'
      ? (displayTotalWidth - state.width * mobileUnit) * scale / 2 : 0);
    const y = groupY + (side && side.direction === 'right'
      ? (displayTotalHeight - state.height * mobileUnit) * scale / 2 : 0);

    const profileScale = getMobileDimensionScale(isMobile);
    const sideProfileScale = side && isMobile
      ? Math.max(0.55, Math.min(1.8, Math.sqrt(1000000 / (
          Math.max(200, Number(side.width) || 1000) * Math.max(200, Number(side.height) || 1000)
        ))))
      : profileScale;
    return {
      w, h, scale, x, y, fw, fh, profileScale,
      t: Math.max(1, state.frame * scale * profileScale),
      side: side ? {
        direction: side.direction,
        x: side.direction === 'right'
          ? x + fw + gap * mobileUnit * scale
          : groupX + (displayTotalWidth - side.width * mobileUnit) * scale / 2,
        y: side.direction === 'bottom'
          ? y + fh + gap * mobileUnit * scale
          : groupY + (displayTotalHeight - side.height * mobileUnit) * scale / 2,
        fw: side.width * mobileUnit * scale,
        fh: side.height * mobileUnit * scale,
        t: Math.max(1, state.frame * scale * sideProfileScale),
        profileScale: sideProfileScale,
        scale,
        connector: {
          x: side.direction === 'right'
            ? x + fw
            : groupX + (displayTotalWidth - side.width * mobileUnit) * scale / 2,
          y: side.direction === 'bottom'
            ? y + fh
            : groupY + (displayTotalHeight - side.height * mobileUnit) * scale / 2,
          w: side.direction === 'right'
            ? gap * mobileUnit * scale
            : side.width * mobileUnit * scale,
          h: side.direction === 'bottom'
            ? gap * mobileUnit * scale
            : side.height * mobileUnit * scale
        }
      } : null
    };
  }
  function line(x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  function text(s, x, y, size, align = 'center') {
    ctx.font = `${state.dimensionFontWeight} ${size}px ${state.dimensionFontFamily}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(s, x, y);
  }
  function drawRightDimensionNumber(value, x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(90 * Math.PI / 180);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(value), 0, 0);
    ctx.restore();
  }
  function wrapCanvasText(value, maxWidth) {
    const words = String(value).trim().split(/\s+/);
    const lines = [];
    let line = '';
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(candidate).width > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    if (line) lines.push(line);
    return lines;
  }
  function drawOpeningGlassLabels(x, y, w, h, opening, clipPath = null) {
    if (!(w > 0 && h > 0)) return;
    const labels = [];
    if (opening?.meshType && opening.meshType !== 'بدون توری') labels.push(opening.meshType);
    if (opening?.lockType && opening.lockType !== 'نرمال') labels.push(opening.lockType);
    if (!labels.length) return;

    ctx.save();
    if (clipPath) {
      if (!clipPath()) {
        ctx.restore();
        return;
      }
      ctx.clip();
    }

    const maxWidth = Math.max(1, w - 12);
    const fontSize = Math.max(10, Math.min(13, h / 7));
    const lineHeight = fontSize + 4;
    const gap = 1;
    ctx.font = `500 ${fontSize}px IRANSansWeb, Tahoma, Arial, sans-serif`;
    ctx.fillStyle = '#183247';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = 'rtl';

    const blocks = labels.map(label => {
      const lines = wrapCanvasText(label, maxWidth);
      return { lines, height: lines.length * lineHeight };
    });
    const totalHeight = blocks.reduce((sum, block) => sum + block.height, 0) +
      Math.max(0, blocks.length - 1) * gap;
    let top = y + h / 2 - totalHeight / 2;

    for (const block of blocks) {
      block.lines.forEach((line, index) => {
        ctx.fillText(line, x + w / 2, top + lineHeight / 2 + index * lineHeight, maxWidth);
      });
      top += block.height + gap;
    }
    ctx.restore();
  }

  function getInner() {
    if (state._geomOverride?.inner) return state._geomOverride.inner;
    const g = geom();
    return {
      x: g.x + g.t,
      y: g.y + g.t,
      w: Math.max(0, g.fw - 2 * g.t),
      h: Math.max(0, g.fh - 2 * g.t)
    };
  }
  function getOpeningBounds(o, inner) {
    const leftM = o.leftId == null ? null :
      state.mullions.find(m => m.id === o.leftId);
    const rightM = o.rightId == null ? null :
      state.mullions.find(m => m.id === o.rightId);
    const topM = o.topId == null ? null :
      state.horizontalMullions.find(m => m.id === o.topId);
    const bottomM = o.bottomId == null ? null :
      state.horizontalMullions.find(m => m.id === o.bottomId);
    const g = geom();
    const { x, y, fw, fh, t } = g;
    const leftPos = leftM ? leftM.pos : 0;
    const rightPos = rightM ? rightM.pos : 1;
    const topPos = topM ? topM.pos : 0;
    const bottomPos = bottomM ? bottomM.pos : 1;
    const mw = Math.max(3, state.mullionWidth * geom().scale * getMobileDimensionScale(window.matchMedia('(max-width: 600px)').matches));
    const startX = leftM ? x + leftPos * fw + mw * 0.3 : x + t * 0.98;
    const endX = rightM ? x + rightPos * fw - mw * 0.3 : x + fw - t * 0.98;
    const startY = topM ? y + topPos * fh + mw * 0.3 : y + t * 0.98;
    const endY = bottomM ? y + bottomPos * fh - mw * 0.3 : y + fh - t * 0.98;
    return {
      leftM, rightM, topM, bottomM,
      x: startX,
      y: startY,
      w: Math.max(0, endX - startX),
      h: Math.max(0, endY - startY)
    };
  }
  function getOpeningChildGridBounds(opening, mainG, mainInner) {
    const b = getOpeningBounds(opening, mainInner);
    const left = b.leftM ? Number(b.leftM.pos) : 0;
    const right = b.rightM ? Number(b.rightM.pos) : 1;
    const top = b.topM ? Number(b.topM.pos) : 0;
    const bottom = b.bottomM ? Number(b.bottomM.pos) : 1;
    const widthRatio = Math.max(0, right - left);
    const heightRatio = Math.max(0, bottom - top);
    return {
      x: mainG.x + left * mainG.fw,
      y: mainG.y + top * mainG.fh,
      w: Math.max(1, widthRatio * mainG.fw),
      h: Math.max(1, heightRatio * mainG.fh),
      left, right, top, bottom,
      widthUnits: Math.max(0, Number(state.width || 0) * widthRatio),
      heightUnits: Math.max(0, Number(state.height || 0) * heightRatio)
    };
  }

  function normalizeOpeningChildMullionList(items, totalUnits, minimumGap = 300) {
    if (!Array.isArray(items) || !items.length || !(Number(totalUnits) > 0)) return false;
    const groups = [];
    [...items].filter(item => Number.isFinite(Number(item.pos)))
      .sort((a, b) => Number(a.pos) - Number(b.pos))
      .forEach(item => {
        const last = groups[groups.length - 1];
        if (last && Math.abs(Number(item.pos) - last.pos) <= 0.002) {
          last.items.push(item);
          last.pos = last.items.reduce((sum, entry) => sum + Number(entry.pos), 0) / last.items.length;
        } else {
          groups.push({ pos: Number(item.pos), items: [item] });
        }
      });
    if (!groups.length || (groups.length + 1) * minimumGap > Number(totalUnits) + 1e-7) return false;
    const gap = minimumGap / Number(totalUnits);
    const adjusted = groups.map(group => group.pos);
    let previous = 0;
    for (let i = 0; i < adjusted.length; i++) {
      adjusted[i] = Math.max(adjusted[i], previous + gap);
      previous = adjusted[i];
    }
    let next = 1;
    for (let i = adjusted.length - 1; i >= 0; i--) {
      adjusted[i] = Math.min(adjusted[i], next - gap);
      next = adjusted[i];
    }
    if (adjusted.some((pos, i) =>
      !Number.isFinite(pos) || pos < gap - 1e-7 || pos > 1 - gap + 1e-7 ||
      (i > 0 && pos - adjusted[i - 1] < gap - 1e-7)
    )) return false;
    let changed = false;
    groups.forEach((group, index) => {
      group.items.forEach(item => {
        if (Math.abs(Number(item.pos) - adjusted[index]) > 1e-7) changed = true;
        item.pos = adjusted[index];
      });
    });
    return changed;
  }

  function normalizeOpeningChildrenForFrame(mainG, mainInner) {
    state.openings.forEach(opening => {
      ensureOpeningChildren(opening);
      const grid = getOpeningChildGridBounds(opening, mainG, mainInner);
      normalizeOpeningChildMullionList(opening.mullions, grid.widthUnits, 300);
      normalizeOpeningChildMullionList(opening.horizontalMullions, grid.heightUnits, 300);
    });
  }

  function isPointInsideOpening(p) {
    const inner = getInner();
    const scale = geom().scale || 1;
    for (let i = state.openings.length - 1; i >= 0; i--) {
      const o = state.openings[i];
      const b = getOpeningBounds(o, inner);
      const ft = Math.max(1, state.sashFrame * (o.isDoor ? 1.45 : 1) * scale * getMobileDimensionScale(window.matchMedia('(max-width: 600px)').matches));
      const overlap = Math.min(3, ft * 0.15);
      const x = b.x - (!b.leftM ? overlap : 0);
      const y = b.y - (!b.topM ? overlap : 0);
      const w = b.w + (!b.leftM ? overlap : 0) + (!b.rightM ? overlap : 0);
      const h = b.h + (!b.topM ? overlap : 0) + (!b.bottomM ? overlap : 0);
      if (p.x >= x && p.x <= x + w && p.y >= y && p.y <= y + h) return true;
    }
    return false;
  }
  function pointInShape(p, x, y, w, h, inset = 0) {
    const type = state.shape || 'rectangle';
    if (type === 'rectangle') {
      return p.x >= x + inset && p.x <= x + w - inset &&
        p.y >= y + inset && p.y <= y + h - inset;
    }
    if (type === 'semicircle') {
      const points = getShapeOutlinePoints(type, x, y, w, h, inset);
      let inside = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const a = points[i], b = points[j];
        if (((a.y > p.y) !== (b.y > p.y)) &&
          p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
      }
      return inside;
    }
    if (type === 'circle' || type === 'ellipse') {
      const rx = Math.max(1, w / 2 - inset);
      const ry = Math.max(1, h / 2 - inset);
      return ((p.x - (x + w / 2)) / rx) ** 2 +
        ((p.y - (y + h / 2)) / ry) ** 2 <= 1;
    }
    const pts = shapePoints(type, x, y, w, h, inset);
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const a = pts[i], b = pts[j];
      if (((a.y > p.y) !== (b.y > p.y)) &&
        p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
    }
    return inside;
  }
  function glassAt(p) {
    const g = geom();
    const inner = getInner();
    if (!inner.w || !inner.h ||
      !pointInShape(p, g.x, g.y, g.fw, g.fh, g.t)) return null;
    return {
      x: (p.x - inner.x) / inner.w,
      y: (p.y - inner.y) / inner.h
    };
  }
  function getCellAt(gp) {
    const g = geom();
    const inner = getInner();
    gp = {
      x: (inner.x - g.x + gp.x * inner.w) / Math.max(1, g.fw),
      y: (inner.y - g.y + gp.y * inner.h) / Math.max(1, g.fh)
    };
    const vertical = state.mullions.filter(m =>
      mullionRangeTouchesPosition(m, 'vertical', gp.y)
    ).sort((a, b) => a.pos - b.pos);
    const horizontal = state.horizontalMullions.filter(m =>
      mullionRangeTouchesPosition(m, 'horizontal', gp.x)
    ).sort((a, b) => a.pos - b.pos);
    let col = vertical.findIndex(m => gp.x < m.pos);
    if (col === -1) col = vertical.length;
    let row = horizontal.findIndex(m => gp.y < m.pos);
    if (row === -1) row = horizontal.length;
    return {
      leftId: col === 0 ? null : vertical[col - 1].id,
      rightId: col === vertical.length ? null : vertical[col].id,
      topId: row === 0 ? null : horizontal[row - 1].id,
      bottomId: row === horizontal.length ? null : horizontal[row].id
    };
  }
  function splitFullSpanMullions() {
    const splitHorizontal = [];
    for (const m of state.horizontalMullions) {
      if (!m.fullSpan) { splitHorizontal.push(m); continue; }
      const crossings = state.mullions
        .filter(v => {
          return v.topId === m.id || v.bottomId === m.id ||
            mullionRangeTouchesPosition(v, 'vertical', m.pos);
        })
        .sort((a, b) => a.pos - b.pos)
        .filter((item, index, list) => index === 0 || Math.abs(Number(item.pos) - Number(list[index - 1].pos)) > 0.002);
      const pieces = [null, ...crossings, null];
      for (let i = 0; i < pieces.length - 1; i++) {
        const piece = { ...m, id: i === 0 ? m.id : state.nextId++ };
        delete piece.fullSpan;
        delete piece.x1;
        delete piece.x2;
        piece.leftId = pieces[i]?.id ?? null;
        piece.rightId = pieces[i + 1]?.id ?? null;
        splitHorizontal.push(piece);
      }
    }
    state.horizontalMullions = splitHorizontal;

    const splitVertical = [];
    for (const m of state.mullions) {
      if (!m.fullSpan) { splitVertical.push(m); continue; }
      const crossings = state.horizontalMullions
        .filter(h => {
          return h.leftId === m.id || h.rightId === m.id ||
            mullionRangeTouchesPosition(h, 'horizontal', m.pos);
        })
        .sort((a, b) => a.pos - b.pos)
        .filter((item, index, list) => index === 0 || Math.abs(Number(item.pos) - Number(list[index - 1].pos)) > 0.002);
      const pieces = [null, ...crossings, null];
      for (let i = 0; i < pieces.length - 1; i++) {
        const piece = { ...m, id: i === 0 ? m.id : state.nextId++ };
        delete piece.fullSpan;
        delete piece.y1;
        delete piece.y2;
        piece.topId = pieces[i]?.id ?? null;
        piece.bottomId = pieces[i + 1]?.id ?? null;
        splitVertical.push(piece);
      }
    }
    state.mullions = splitVertical;
    state.mullions.sort((a, b) => a.pos - b.pos || a.id - b.id);
    state.horizontalMullions.sort((a, b) => a.pos - b.pos || a.id - b.id);
  }
  function mullionRangeTouchesPosition(m, axis, position) {
    const range = getMullionRange(m, axis);
    const vertical = axis === 'vertical';
    const inner = getInner();
    const g = geom();
    const halfRatio = Math.max(3, state.mullionWidth * g.scale * (g.profileScale || 1)) / 2 /
      Math.max(1, vertical ? inner.h : inner.w);
    return position >= range.first - halfRatio - 0.0001 &&
      position <= range.last + halfRatio + 0.0001;
  }
  function getMullionRange(m, axis) {
    if (m?.fullSpan) return { first: 0, last: 1 };
    const vertical = axis === 'vertical';
    const firstKey = vertical ? 'topId' : 'leftId';
    const lastKey = vertical ? 'bottomId' : 'rightId';
    const list = vertical ? state.horizontalMullions : state.mullions;
    const oldFirst = vertical ? 'y1' : 'x1';
    const oldLast = vertical ? 'y2' : 'x2';
    const firstItem = m[firstKey] == null ? null : list.find(v => v.id === m[firstKey]);
    const lastItem = m[lastKey] == null ? null : list.find(v => v.id === m[lastKey]);
    const first = firstItem ? Number(firstItem.pos) :
      (Number.isFinite(m[oldFirst]) ? Number(m[oldFirst]) : 0);
    const last = lastItem ? Number(lastItem.pos) :
      (Number.isFinite(m[oldLast]) ? Number(m[oldLast]) : 1);
    const inner = getInner();
    const g = geom();
    const halfRatio = Math.max(3, state.mullionWidth * g.scale * (g.profileScale || 1)) / 2 /
      Math.max(1, vertical ? inner.h : inner.w);
    let low, high;
    if (first <= last) {
      low = first + (firstItem ? halfRatio : 0);
      high = last - (lastItem ? halfRatio : 0);
    } else {
      low = last + (lastItem ? halfRatio : 0);
      high = first - (firstItem ? halfRatio : 0);
    }
    return { first: Math.max(0, Math.min(1, low)), last: Math.max(0, Math.min(1, high)) };
  }
  function verticalMullionCoversRow(m, top, bottom) {
    if (!m) return false;
    const range = getMullionRange(m, 'vertical');
    const middle = (top + bottom) / 2;
    return middle >= range.first - 0.0001 && middle <= range.last + 0.0001;
  }
  function horizontalMullionCoversColumn(m, left, right) {
    if (!m) return false;
    const range = getMullionRange(m, 'horizontal');
    const middle = (left + right) / 2;
    return middle >= range.first - 0.0001 && middle <= range.last + 0.0001;
  }
  function sameCell(a, b) {
    return a.leftId === b.leftId &&
      a.rightId === b.rightId &&
      a.topId === b.topId &&
      a.bottomId === b.bottomId;
  }
  function hasPanelInCell(cell) {
    return state.panels.some(panel => sameCell(panel, cell));
  }
  function blockOccupiedCell(message = 'این قسمت قبلاً پنل دارد و امکان افزودن آیتم جدید وجود ندارد.') {
    showMessage(message, 'error');
    state.tool = 'select';
    state.selected = null;
    state.selectedPart = null;
    canvas.style.cursor = 'default';
    draw();
  }
  function getOpeningCellClearance(cell, mullions = state.mullions, horizontalMullions = state.horizontalMullions, width = state.width, height = state.height) {
    const left = cell.leftId == null ? null : mullions.find(m => m.id === cell.leftId);
    const right = cell.rightId == null ? null : mullions.find(m => m.id === cell.rightId);
    const top = cell.topId == null ? null : horizontalMullions.find(m => m.id === cell.topId);
    const bottom = cell.bottomId == null ? null : horizontalMullions.find(m => m.id === cell.bottomId);
    const x1 = left ? Number(left.pos) : 0;
    const x2 = right ? Number(right.pos) : 1;
    const y1 = top ? Number(top.pos) : 0;
    const y2 = bottom ? Number(bottom.pos) : 1;
    return {
      width: Math.max(0, (x2 - x1) * Number(width || 0)),
      height: Math.max(0, (y2 - y1) * Number(height || 0))
    };
  }
  function canPlaceOpeningInCell(cell, isDoor = false, mullions = state.mullions, horizontalMullions = state.horizontalMullions, width = state.width, height = state.height) {
    const minimum = 300;
    const clearance = getOpeningCellClearance(cell, mullions, horizontalMullions, width, height);
    if (clearance.width >= minimum && clearance.height >= minimum) return true;
    showMessage(
      isDoor
        ? 'محدودیت نصب درب: فاصلهٔ خالص دهانه تا فریم اصلی یا مولین مجاور باید در هر دو بُعد حداقل ۳۰۰ سانتی‌متر باشد.'
        : 'محدودیت نصب پنجره: فاصلهٔ خالص دهانه تا فریم اصلی یا مولین مجاور باید در هر دو بُعد حداقل ۳۰۰ سانتی‌متر باشد.',
      'error'
    );
    return false;
  }
  function shapePoints(type, x, y, w, h, inset = 0) {
    const X = x + inset, Y = y + inset, W = Math.max(1, w - inset * 2), H = Math.max(1, h - inset * 2);
    const points = {
      triangle: [[.5, 0], [1, 1], [0, 1]],
      'triangle-inverted': [[0, 0], [1, 0], [.5, 1]],
      trapezoid: [[.25, 0], [.75, 0], [1, 1], [0, 1]],
      'trapezoid-inverted': [[0, 0], [1, 0], [.75, 1], [.25, 1]],
      parallelogram: [[.25, 0], [1, 0], [.75, 1], [0, 1]],
      'parallelogram-inverted': [[0, 0], [.75, 0], [1, 1], [.25, 1]],
      rhombus: [[.5, 0], [1, .5], [.5, 1], [0, .5]]
    };
    if (points[type]) return points[type].map(([a, b]) => ({ x: X + a * W, y: Y + b * H }));
    const n = ({ pentagon: 5, hexagon: 6, heptagon: 7, octagon: 8 })[type] || 6;
    return Array.from({ length: n }, (_, i) => {
      const a = -Math.PI / 2 + i * Math.PI * 2 / n;
      return { x: X + W / 2 + Math.cos(a) * W * .48, y: Y + H / 2 + Math.sin(a) * H * .48 };
    });
  }
  function getSemicircleInsetOutline(x, y, w, h, inset = 0) {
    const rx = Math.max(1, w / 2);
    const ry = Math.max(1, h);
    const cx = x + rx;
    const cy = y + h;
    const amount = Math.max(0, Number(inset) || 0);
    const pointAt = angle => {
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      if (!amount) return { x: cx + rx * cos, y: cy + ry * sin };
      const nx = cos / rx;
      const ny = sin / ry;
      const normalLength = Math.hypot(nx, ny) || 1;
      return {
        x: cx + rx * cos - amount * nx / normalLength,
        y: cy + ry * sin - amount * ny / normalLength
      };
    };

    let startAngle = Math.PI;
    let endAngle = Math.PI * 2;
    if (amount > 0) {
      if (amount >= Math.min(rx, ry) * 0.49) return [];
      const targetY = cy - amount;
      let low = 0;
      let high = Math.PI / 2;
      for (let i = 0; i < 60; i++) {
        const middle = (low + high) / 2;
        if (pointAt(Math.PI + middle).y > targetY) low = middle;
        else high = middle;
      }
      const trimAngle = (low + high) / 2;
      startAngle = Math.PI + trimAngle;
      endAngle = Math.PI * 2 - trimAngle;
    }

    return Array.from({ length: 91 }, (_, i) =>
      pointAt(startAngle + (endAngle - startAngle) * i / 90)
    );
  }

  function getShapeOutlinePoints(type, x, y, w, h, inset = 0) {
    if (type === 'semicircle') {
      return getSemicircleInsetOutline(x, y, w, h, inset);
    }
    if (type === 'circle' || type === 'ellipse') {
      const points = [];
      for (let i = 0; i < 180; i++) {
        const angle = i * Math.PI * 2 / 180;
        const rx = type === 'circle' ? Math.min(w, h) / 2 : w / 2;
        const ry = type === 'circle' ? Math.min(w, h) / 2 : h / 2;
        points.push({
          x: x + w / 2 + Math.cos(angle) * rx,
          y: y + h / 2 + Math.sin(angle) * ry
        });
      }
      return inset ? getInsetPoints(points, inset) : points;
    }
    const points = shapePoints(type, x, y, w, h, 0);
    return inset ? getInsetPoints(points, inset) : points;
  }
  function clipPolygonToRect(points, left, top, right, bottom) {
    const edges = [
      { inside: p => p.x >= left, intersect: (a, b) => ({ x: left, y: a.y + (b.y - a.y) * (left - a.x) / (b.x - a.x) }) },
      { inside: p => p.x <= right, intersect: (a, b) => ({ x: right, y: a.y + (b.y - a.y) * (right - a.x) / (b.x - a.x) }) },
      { inside: p => p.y >= top, intersect: (a, b) => ({ x: a.x + (b.x - a.x) * (top - a.y) / (b.y - a.y), y: top }) },
      { inside: p => p.y <= bottom, intersect: (a, b) => ({ x: a.x + (b.x - a.x) * (bottom - a.y) / (b.y - a.y), y: bottom }) }
    ];
    let result = points;
    for (const edge of edges) {
      const input = result;
      result = [];
      if (!input.length) break;
      let previous = input[input.length - 1];
      for (const current of input) {
        if (edge.inside(current)) {
          if (!edge.inside(previous)) result.push(edge.intersect(previous, current));
          result.push(current);
        } else if (edge.inside(previous)) result.push(edge.intersect(previous, current));
        previous = current;
      }
    }
    return result;
  }
  function canvasPolygonPath(points) {
    if (!points || points.length < 3) return false;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
    ctx.closePath();
    return true;
  }

  function getOpeningShapeClipBounds(opening, ox, oy, ow, oh, g) {
    const margin = Math.max(1, Number(g?.fw) || 0, Number(g?.fh) || 0) * 2;
    const gx = Number(g?.x) || 0;
    const gy = Number(g?.y) || 0;
    const gw = Number(g?.fw) || ow;
    const gh = Number(g?.fh) || oh;
    return {
      left: opening?.leftId != null ? ox : gx - margin,
      top: opening?.topId != null ? oy : gy - margin,
      right: opening?.rightId != null ? ox + ow : gx + gw + margin,
      bottom: opening?.bottomId != null ? oy + oh : gy + gh + margin
    };
  }

  function getInsetOpeningShapeClipBounds(opening, bounds, inset) {
    const amount = Math.max(0, Number(inset) || 0);
    return {
      left: opening?.leftId != null ? bounds.left + amount : bounds.left,
      top: opening?.topId != null ? bounds.top + amount : bounds.top,
      right: opening?.rightId != null ? bounds.right - amount : bounds.right,
      bottom: opening?.bottomId != null ? bounds.bottom - amount : bounds.bottom
    };
  }

  function cleanClippedPolygon(points) {
    if (!points || points.length < 3) return [];
    const result = [];
    const epsilon = 0.0001;
    for (const point of points) {
      if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) continue;
      const previous = result[result.length - 1];
      if (!previous || Math.hypot(point.x - previous.x, point.y - previous.y) > epsilon) {
        result.push({ x: point.x, y: point.y });
      }
    }
    if (result.length > 2 &&
      Math.hypot(result[0].x - result[result.length - 1].x,
        result[0].y - result[result.length - 1].y) <= epsilon) {
      result.pop();
    }
    let changed = true;
    while (changed && result.length >= 3) {
      changed = false;
      for (let i = 0; i < result.length; i++) {
        const a = result[(i + result.length - 1) % result.length];
        const b = result[i];
        const c = result[(i + 1) % result.length];
        const abx = b.x - a.x, aby = b.y - a.y;
        const bcx = c.x - b.x, bcy = c.y - b.y;
        const cross = abx * bcy - aby * bcx;
        const scale = Math.max(1, Math.hypot(abx, aby) + Math.hypot(bcx, bcy));
        if (Math.abs(cross) <= epsilon * scale &&
          abx * bcx + aby * bcy >= -epsilon) {
          result.splice(i, 1);
          changed = true;
          break;
        }
      }
    }
    return result.length >= 3 ? result : [];
  }

  function drawMiterCornerJoins(ringOuter, ringInner) {
    if (!ringOuter || !ringInner || ringOuter.length !== ringInner.length || ringOuter.length < 3) return;
    const threshold = Math.sin(8 * Math.PI / 180);
    ctx.beginPath();
    let hasCorner = false;
    for (let i = 0; i < ringOuter.length; i++) {
      const previous = ringOuter[(i + ringOuter.length - 1) % ringOuter.length];
      const current = ringOuter[i];
      const next = ringOuter[(i + 1) % ringOuter.length];
      const ax = current.x - previous.x;
      const ay = current.y - previous.y;
      const bx = next.x - current.x;
      const by = next.y - current.y;
      const aLength = Math.hypot(ax, ay);
      const bLength = Math.hypot(bx, by);
      if (aLength < 0.001 || bLength < 0.001) continue;
      const turn = Math.abs(ax * by - ay * bx) / (aLength * bLength);
      if (turn < threshold) continue;
      ctx.moveTo(current.x, current.y);
      ctx.lineTo(ringInner[i].x, ringInner[i].y);
      hasCorner = true;
    }
    if (hasCorner) ctx.stroke();
  }

  function drawSemicircleMiterCornerJoins(ringOuter, ringInner, outerBounds, innerBounds) {
    if (!ringOuter || !ringInner || ringOuter.length < 3 || ringInner.length < 3) return;
    const joins = [];
    const used = new Set();
    const tolerance = 0.25;

    const addJoin = (a, b) => {
      if (!a || !b || !Number.isFinite(a.x) || !Number.isFinite(a.y) ||
          !Number.isFinite(b.x) || !Number.isFinite(b.y) ||
          Math.hypot(b.x - a.x, b.y - a.y) < 0.25) return;
      const p1 = `${Math.round(a.x * 10)},${Math.round(a.y * 10)}`;
      const p2 = `${Math.round(b.x * 10)},${Math.round(b.y * 10)}`;
      const key = p1 < p2 ? `${p1}|${p2}` : `${p2}|${p1}`;
      if (used.has(key)) return;
      used.add(key);
      joins.push([a, b]);
    };

    const collect = (points, axis, value, sortAxis) => {
      const found = [];
      for (const point of points) {
        if (Math.abs(point[axis] - value) > tolerance) continue;
        if (!found.some(item => Math.hypot(item.x - point.x, item.y - point.y) <= tolerance)) {
          found.push(point);
        }
      }
      found.sort((a, b) => a[sortAxis] - b[sortAxis]);
      return found;
    };

    const boundaries = [
      { axis: 'x', sortAxis: 'y', outer: outerBounds?.left, inner: innerBounds?.left },
      { axis: 'x', sortAxis: 'y', outer: outerBounds?.right, inner: innerBounds?.right },
      { axis: 'y', sortAxis: 'x', outer: outerBounds?.top, inner: innerBounds?.top },
      { axis: 'y', sortAxis: 'x', outer: outerBounds?.bottom, inner: innerBounds?.bottom }
    ];

    for (const edge of boundaries) {
      if (!Number.isFinite(edge.outer) || !Number.isFinite(edge.inner)) continue;
      const outerPoints = collect(ringOuter, edge.axis, edge.outer, edge.sortAxis);
      const innerPoints = collect(ringInner, edge.axis, edge.inner, edge.sortAxis);
      const count = Math.min(outerPoints.length, innerPoints.length);
      for (let i = 0; i < count; i++) addJoin(outerPoints[i], innerPoints[i]);
    }

    if (!joins.length && ringOuter.length === ringInner.length) {
      addJoin(ringOuter[0], ringInner[0]);
      addJoin(ringOuter[ringOuter.length - 1], ringInner[ringInner.length - 1]);
    }

    if (!joins.length) return;
    ctx.beginPath();
    joins.forEach(([a, b]) => {
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    });
    ctx.stroke();
  }

  function drawShapeMiterCornerJoins(type, ringOuter, ringInner, clipBounds, sourceOutline, innerClipBounds = clipBounds) {
    if (!ringOuter || !ringInner || ringOuter.length < 3 || ringInner.length < 3) return;

    if (type === 'semicircle') {
      drawSemicircleMiterCornerJoins(ringOuter, ringInner, clipBounds, innerClipBounds);
      return;
    }

    if (type !== 'circle' && type !== 'ellipse') {
      if (ringOuter.length === ringInner.length) drawMiterCornerJoins(ringOuter, ringInner);
      return;
    }
    if (ringOuter.length !== ringInner.length) return;

    const threshold = Math.sin(8 * Math.PI / 180);
    const tolerance = 0.12;
    const onClipEdge = point => {
      if (!clipBounds) return false;
      return Math.abs(point.x - clipBounds.left) <= tolerance ||
        Math.abs(point.x - clipBounds.right) <= tolerance;
    };

    ctx.beginPath();
    let hasCorner = false;
    for (let i = 0; i < ringOuter.length; i++) {
      const previous = ringOuter[(i + ringOuter.length - 1) % ringOuter.length];
      const current = ringOuter[i];
      const next = ringOuter[(i + 1) % ringOuter.length];
      const ax = current.x - previous.x;
      const ay = current.y - previous.y;
      const bx = next.x - current.x;
      const by = next.y - current.y;
      const aLength = Math.hypot(ax, ay);
      const bLength = Math.hypot(bx, by);
      if (aLength < 0.001 || bLength < 0.001) continue;
      const turn = Math.abs(ax * by - ay * bx) / (aLength * bLength);
      if (turn < threshold || !onClipEdge(current)) continue;

      ctx.moveTo(current.x, current.y);
      ctx.lineTo(ringInner[i].x, ringInner[i].y);
      hasCorner = true;
    }
    if (hasCorner) ctx.stroke();
  }
  function drawShapeFrameBandJoins(type, ringOuter, ringInner) {
    if (type === 'ellipse' || type === 'circle') return;
    if (!ringOuter || !ringInner || ringOuter.length !== ringInner.length || ringOuter.length < 3) return;
    if (type !== 'semicircle') {
      drawMiterCornerJoins(ringOuter, ringInner);
      return;
    }
    ctx.beginPath();
    ctx.moveTo(ringOuter[0].x, ringOuter[0].y);
    ctx.lineTo(ringInner[0].x, ringInner[0].y);
    const last = ringOuter.length - 1;
    ctx.moveTo(ringOuter[last].x, ringOuter[last].y);
    ctx.lineTo(ringInner[last].x, ringInner[last].y);
    ctx.stroke();
  }

  function getInsetPoints(points, inset) {
    if (!inset) return points.map(p => ({ ...p }));
    const n = points.length;
    if (n < 3) return points.map(p => ({ ...p }));
    let area = 0;
    for (let i = 0; i < n; i++) {
      const a = points[i];
      const b = points[(i + 1) % n];
      area += a.x * b.y - b.x * a.y;
    }
    const orientation = area >= 0 ? 1 : -1;
    const edges = [];
    for (let i = 0; i < n; i++) {
      const a = points[i];
      const b = points[(i + 1) % n];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const length = Math.hypot(dx, dy) || 1;
      const nx = orientation * -dy / length;
      const ny = orientation * dx / length;
      edges.push({
        x: a.x + nx * inset,
        y: a.y + ny * inset,
        dx,
        dy
      });
    }
    const result = [];
    for (let i = 0; i < n; i++) {
      const prev = edges[(i + n - 1) % n];
      const curr = edges[i];
      const cross = prev.dx * curr.dy - prev.dy * curr.dx;
      if (Math.abs(cross) < 0.000001) {
        result.push({
          x: curr.x,
          y: curr.y
        });
        continue;
      }
      const qx = curr.x - prev.x;
      const qy = curr.y - prev.y;
      const factor = (qx * curr.dy - qy * curr.dx) / cross;
      result.push({
        x: prev.x + factor * prev.dx,
        y: prev.y + factor * prev.dy
      });
    }
    return result;
  }
  function getInsetPointsSelective(points, inset, rect, edges) {
    if (!points || points.length < 3) return [];
    const n = points.length;
    let area = 0;
    for (let i = 0; i < n; i++) {
      const a = points[i], b = points[(i + 1) % n];
      area += a.x * b.y - b.x * a.y;
    }
    const orientation = area >= 0 ? 1 : -1;
    const lines = [];
    const tolerance = 0.75;
    for (let i = 0; i < n; i++) {
      const a = points[i], b = points[(i + 1) % n];
      const dx = b.x - a.x, dy = b.y - a.y;
      const length = Math.hypot(dx, dy) || 1;
      let amount = inset;
      const onLeft = Math.abs(a.x - rect.left) < tolerance && Math.abs(b.x - rect.left) < tolerance;
      const onRight = Math.abs(a.x - rect.right) < tolerance && Math.abs(b.x - rect.right) < tolerance;
      const onTop = Math.abs(a.y - rect.top) < tolerance && Math.abs(b.y - rect.top) < tolerance;
      const onBottom = Math.abs(a.y - rect.bottom) < tolerance && Math.abs(b.y - rect.bottom) < tolerance;
      if ((onLeft && !edges.left) || (onRight && !edges.right) ||
        (onTop && !edges.top) || (onBottom && !edges.bottom)) amount = 0;
      const nx = orientation * -dy / length;
      const ny = orientation * dx / length;
      lines.push({ x: a.x + nx * amount, y: a.y + ny * amount, dx, dy });
    }
    const result = [];
    for (let i = 0; i < n; i++) {
      const prev = lines[(i + n - 1) % n], curr = lines[i];
      const cross = prev.dx * curr.dy - prev.dy * curr.dx;
      if (Math.abs(cross) < 0.000001) {
        result.push({ x: curr.x, y: curr.y });
        continue;
      }
      const qx = curr.x - prev.x, qy = curr.y - prev.y;
      const factor = (qx * curr.dy - qy * curr.dx) / cross;
      result.push({ x: prev.x + factor * prev.dx, y: prev.y + factor * prev.dy });
    }
    return result;
  }
  function strokePaneEdges(points, rect, edges) {
    if (!points || points.length < 2) return;
    const tolerance = 0.75;
    ctx.beginPath();
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      const onLeft = Math.abs(a.x - rect.left) < tolerance && Math.abs(b.x - rect.left) < tolerance;
      const onRight = Math.abs(a.x - rect.right) < tolerance && Math.abs(b.x - rect.right) < tolerance;
      const onTop = Math.abs(a.y - rect.top) < tolerance && Math.abs(b.y - rect.top) < tolerance;
      const onBottom = Math.abs(a.y - rect.bottom) < tolerance && Math.abs(b.y - rect.bottom) < tolerance;
      if ((onLeft && !edges.left) || (onRight && !edges.right) ||
        (onTop && !edges.top) || (onBottom && !edges.bottom)) continue;
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
  }
  function traceShape(type, x, y, w, h, inset = 0) {
    ctx.beginPath();
    if (type === 'circle') {
      ctx.arc(
        x + w / 2,
        y + h / 2,
        Math.max(1, Math.min(w, h) / 2 - inset),
        0,
        Math.PI * 2
      );
      return;
    }
    if (type === 'ellipse') {
      if (!inset) {
        ctx.ellipse(
          x + w / 2,
          y + h / 2,
          w / 2,
          h / 2,
          0,
          0,
          Math.PI * 2
        );
        return;
      }
      const points = [];
      const count = 180;
      for (let i = 0; i < count; i++) {
        const angle = i * Math.PI * 2 / count;
        points.push({
          x: x + w / 2 + w / 2 * Math.cos(angle),
          y: y + h / 2 + h / 2 * Math.sin(angle)
        });
      }
      const inner = getInsetPoints(points, inset);
      ctx.moveTo(inner[0].x, inner[0].y);
      inner.slice(1).forEach(p => ctx.lineTo(p.x, p.y));
      ctx.closePath();
      return;
    }
    if (type === 'semicircle') {
      const points = getShapeOutlinePoints(type, x, y, w, h, 0);
      const inner = inset ? getShapeOutlinePoints(type, x, y, w, h, inset) : points;
      if (!inner.length) return;
      ctx.moveTo(inner[0].x, inner[0].y);
      inner.slice(1).forEach(p => ctx.lineTo(p.x, p.y));
      ctx.closePath();
      return;
    }
    const points = shapePoints(type, x, y, w, h, 0);
    const inner = getInsetPoints(points, inset);
    if (!inner.length) return;
    ctx.moveTo(inner[0].x, inner[0].y);
    inner.slice(1).forEach(p => ctx.lineTo(p.x, p.y));
    ctx.closePath();
  }
  function withMainShapeClip(g, drawPart) {
    ctx.save();
    if ((state.shape || 'rectangle') !== 'rectangle') {
      traceShape(state.shape, g.x, g.y, g.fw, g.fh, Number(g.t) || 0);
      ctx.clip();
    }
    try {
      drawPart();
    } finally {
      ctx.restore();
    }
  }

  function validateItemIdentity(prefix) {
    const fields = [
      ['ItemNumber', 'شماره آیتم الزامی است'],
      ['ItemName', 'نام آیتم الزامی است'],
      ['InstallationCode', 'کد نصب الزامی است']
    ];
    let valid = true;
    fields.forEach(([suffix, message]) => {
      const input = $(prefix + suffix);
      if (!input) return;
      let error = input.parentElement.querySelector('.field-validation-error');
      if (!error) {
        error = document.createElement('div');
        error.className = 'field-validation-error';
        input.insertAdjacentElement('afterend', error);
      }
      const missing = !String(input.value || '').trim();
      error.textContent = missing ? message : '';
      error.hidden = !missing;
      input.classList.toggle('input-validation-error', missing);
      if (missing) valid = false;
      input.oninput = () => {
        if (String(input.value || '').trim()) {
          error.textContent = '';
          error.hidden = true;
          input.classList.remove('input-validation-error');
        }
      };
    });
    return valid;
  }

  function normalizeSystemCode(value) {
    const key = String(value || '').trim().toLowerCase();
    if (key === 'al' || key === 'aluminum' || key === 'آلومینیوم') return 'al';
    if (key === 'upvc' || key === 'u-pvc') return 'upvc';
    return key;
  }

  function filterSystemOptions(prefix) {
    const system = $(prefix + 'System');
    if (!system) return;
    const profile = $(prefix + 'ProfileId');
    const selectedProfile = profile?.value || '';
    ['ProfileId', 'ProfileColor', 'AccessoryId', 'GlassId'].forEach(suffix => {
      const select = $(prefix + suffix);
      if (!select) return;
      const previous = select.value;
      const options = [...select.options].filter(option => !option.dataset.placeholder);
      options.forEach(option => {
        const matchesSystem = !option.dataset.system ||
          normalizeSystemCode(option.dataset.system) === normalizeSystemCode(system.value);
        const matchesProfile = suffix !== 'ProfileColor' ||
          !option.dataset.profileId || option.dataset.profileId === selectedProfile;
        option.hidden = !(matchesSystem && matchesProfile);
      });
      const available = options.filter(option => !option.hidden);
      const selected = available.find(option => option.value === previous);
      select.value = selected?.value || available[0]?.value || '';
      select.disabled = available.length === 0;
      const emptyOption = select.querySelector('[data-placeholder]');
      if (emptyOption) emptyOption.textContent = available.length
        ? 'انتخاب کنید'
        : 'برای این سیستم موردی ثبت نشده است';
    });
  }

  function getItemCatalogDetails(prefix) {
    const read = suffix => {
      const select = $(prefix + suffix);
      const option = select?.selectedOptions?.[0];
      return {
        id: select?.value || '',
        name: option?.dataset?.placeholder ? '' : (option?.textContent?.trim() || ''),
        price: Number(option?.dataset?.price || 0),
        system: option?.dataset?.system || '',
        color: option?.dataset?.color || option?.dataset?.hex || '',
        width: Number(option?.dataset?.width || 0)
      };
    };
    const profile = read('ProfileId');
    const color = read('ProfileColor');
    const accessory = read('AccessoryId');
    const glass = read('GlassId');
    return {
      profileName: profile.name,
      profilePrice: profile.price,
      profileWidth: profile.width,
      profileSystem: profile.system,
      profileColorName: color.name,
      profileColorHex: color.color,
      accessoryName: accessory.name,
      accessoryPrice: accessory.price,
      glassName: glass.name,
      glassPrice: glass.price,
      glassColorHex: glass.color
    };
  }

  function resetItemForm(prefix) {
    ['ItemNumber', 'ItemName', 'InstallationCode'].forEach(suffix => {
      const input = $(prefix + suffix);
      if (input) input.value = '';
    });
    const system = $(prefix + 'System');
    if (system && system.options.length) system.selectedIndex = 0;
    filterSystemOptions(prefix);
    ['ProfileId', 'ProfileColor', 'AccessoryId', 'GlassId'].forEach(suffix => {
      const select = $(prefix + suffix);
      if (!select) return;
      const available = [...select.options].filter(option => !option.hidden && !option.dataset.placeholder);
      select.value = available[0]?.value || '';
      select.disabled = available.length === 0;
    });
    const count = $(prefix === 'new' ? 'newCount' : 'polygonShapeCount');
    if (count) count.value = 1;
    ['ItemNumber', 'ItemName', 'InstallationCode'].forEach(suffix => {
      const input = $(prefix + suffix);
      if (!input) return;
      input.classList.remove('input-validation-error');
      const error = input.parentElement.querySelector('.field-validation-error');
      if (error) {
        error.textContent = '';
        error.hidden = true;
      }
    });
  }

  function renderItemSelectionMenu() {
    const card = $('itemSelectionCard');
    const host = $('itemSelectionMenu');
    const details = state.itemDetails;
    if (!card || !host) return;
    if (!details) {
      card.hidden = true;
      host.innerHTML = '';
      return;
    }
    card.hidden = false;
    const definitions = [
      { key: 'profileId', displayKey: 'profileName', label: 'پروفیل', sources: ['newProfileId', 'polygonProfileId'] },
      { key: 'accessoryId', displayKey: 'accessoryName', label: 'یراق', sources: ['newAccessoryId', 'polygonAccessoryId'] },
      { key: 'glassId', displayKey: 'glassName', label: 'شیشه', sources: ['newGlassId', 'polygonGlassId'] }
    ];
    host.innerHTML = definitions.map(def => {
      let selectedText = String(details[def.displayKey] || '').trim();
      if (!selectedText) {
        selectedText = 'انتخاب نشده';
        for (const sourceId of def.sources) {
          const source = $(sourceId);
          if (!source) continue;
          const option = [...source.options].find(item => !item.dataset.placeholder && String(item.value) === String(details[def.key]));
          if (option) {
            selectedText = option.textContent.trim();
            break;
          }
        }
      }
      return `<div class="item-selection-row">
        <span class="item-selection-label">${def.label}</span>
        <span class="item-selection-value">${escapeLayerText(selectedText)}</span>
      </div>`;
    }).join('');
  }

  function ensureShapeDialog() {
    if (!$('polygonDialog')) document.body.insertAdjacentHTML('beforeend', `
      <dialog id="polygonDialog" class="tool-dialog">
        <form id="polygonForm">
          <div class="dialog-header">
            <h2>ساخت شکل هندسی</h2>
            <button type="button" class="close-dialog" data-close>×</button>
          </div>
          <div class="wd-form-grid">
            <div class="wd-form-line">
              <label class="wd-form-label" for="polygonItemNumber">شماره آیتم</label>
              <input id="polygonItemNumber" class="wd-input-box" placeholder="مثال: 101">
            </div>
            <div class="wd-form-line">
              <label class="wd-form-label" for="polygonItemName">نام آیتم</label>
              <input id="polygonItemName" class="wd-input-box" placeholder="مثال: پنجره دو لنگه">
            </div>
            <div class="wd-form-line">
              <label class="wd-form-label" for="polygonInstallationCode">کد نصب</label>
              <input id="polygonInstallationCode" class="wd-input-box" placeholder="مثال: INS-101">
            </div>
            <div class="wd-form-line">
              <label class="wd-form-label" for="polygonSystem">سیستم</label>
              <select id="polygonSystem" class="wd-select-box"><option value="" data-placeholder="true">بارگذاری از مدیریت اطلاعات پایه...</option></select>
            </div>
            <div class="wd-form-line">
              <label class="wd-form-label" for="polygonProfileId">پروفیل</label>
              <select id="polygonProfileId" class="wd-select-box"><option value="" data-placeholder="true">بارگذاری از مدیریت اطلاعات پایه...</option></select>
            </div>
            <div class="wd-form-line">
              <label class="wd-form-label" for="polygonProfileColor">رنگ</label>
              <select id="polygonProfileColor" class="wd-select-box"><option value="" data-placeholder="true">بارگذاری از مدیریت اطلاعات پایه...</option></select>
            </div>
            <div class="wd-form-line">
              <label class="wd-form-label" for="polygonAccessoryId">یراق</label>
              <select id="polygonAccessoryId" class="wd-select-box"><option value="" data-placeholder="true">بارگذاری از مدیریت اطلاعات پایه...</option></select>
            </div>
            <div class="wd-form-line">
              <label class="wd-form-label" for="polygonGlassId">شیشه</label>
              <select id="polygonGlassId" class="wd-select-box"><option value="" data-placeholder="true">بارگذاری از مدیریت اطلاعات پایه...</option></select>
            </div>
            <div class="wd-form-line">
              <label class="wd-form-label" for="polygonShapeCount">تعداد</label>
              <input id="polygonShapeCount" class="wd-input-box" type="number" min="1" max="20" value="1" required>
            </div>
          </div>
          <div class="wd-nonrect-layout polygon-editor-layout">
            <div class="polygon-shape-catalog">
              <section class="polygon-shape-group"><h3>مثلث</h3><div class="polygon-shape-options"><button type="button" class="polygon-shape-option is-selected" data-shape="triangle">مثلث</button><button type="button" class="polygon-shape-option" data-shape="triangle-inverted">نیم‌مثلث / مثلث برعکس</button></div></section>
              <section class="polygon-shape-group"><h3>دایره</h3><div class="polygon-shape-options"><button type="button" class="polygon-shape-option" data-shape="circle">دایره</button><button type="button" class="polygon-shape-option" data-shape="semicircle">نیم‌دایره</button><button type="button" class="polygon-shape-option" data-shape="ellipse">بیضی</button></div></section>
              <section class="polygon-shape-group"><h3>چهارضلعی</h3><div class="polygon-shape-options"><button type="button" class="polygon-shape-option" data-shape="trapezoid">ذوزنقه</button><button type="button" class="polygon-shape-option" data-shape="trapezoid-inverted">ذوزنقه برعکس</button><button type="button" class="polygon-shape-option" data-shape="parallelogram">متوازی‌الاضلاع</button><button type="button" class="polygon-shape-option" data-shape="parallelogram-inverted">متوازی‌الاضلاع برعکس</button><button type="button" class="polygon-shape-option" data-shape="rhombus">لوزی</button></div></section>
              <section class="polygon-shape-group"><h3>چندضلعی</h3><div class="polygon-shape-options"><button type="button" class="polygon-shape-option" data-shape="pentagon">پنج‌ضلعی</button><button type="button" class="polygon-shape-option" data-shape="hexagon">شش‌ضلعی</button><button type="button" class="polygon-shape-option" data-shape="heptagon">هفت‌ضلعی</button><button type="button" class="polygon-shape-option" data-shape="octagon">هشت‌ضلعی</button></div></section>
            </div>
            <div class="shape-preview-box polygon-preview-box"><img id="polygonShapePreview" class="shape-preview-image" alt="پیش‌نمایش شکل انتخاب‌شده"><label class="polygon-dimension-label polygon-width-label" for="polygonShapeWidth">عرض (سانتی‌متر)</label><input id="polygonShapeWidth" class="shape-dimension-input shape-width-input" type="number" min="200" max="6000" value="1000" required><label class="polygon-dimension-label polygon-height-label" for="polygonShapeHeight">ارتفاع (سانتی‌متر)</label><input id="polygonShapeHeight" class="shape-dimension-input shape-height-input" type="number" min="200" max="6000" value="1000" required></div>
          </div>
          <div class="dialog-actions">
            <button type="button" id="cancelPolygon">انصراف</button>
            <button type="submit" class="primary">ساخت شکل</button>
          </div>
        </form>
      </dialog>`);
    let btn = $('polygonBtn');
    if (!btn && $('newBtn')) {
      $('newBtn').insertAdjacentHTML('afterend', ' <button type="button" id="polygonBtn" class="primary">＋ غیرمستطیل</button>');
      btn = $('polygonBtn');
    }
    const dialog = $('polygonDialog');
    const form = $('polygonForm');
    const $p = id => document.getElementById('polygon' + id);
    function updatePolygonPreview() {
      const type = dialog.dataset.selectedShape || 'triangle';
      dialog.querySelectorAll('.polygon-shape-option').forEach(button => button.classList.toggle('is-selected', button.dataset.shape === type));
      const image = $('polygonShapePreview');
      if (!image) return;
      const paths = { triangle:'M50 5 L95 95 L5 95 Z', 'triangle-inverted':'M5 5 L95 5 L50 95 Z', circle:'', semicircle:'M5 50 A45 45 0 0 1 95 50 L5 50 Z', ellipse:'', trapezoid:'M28 5 L72 5 L95 95 L5 95 Z', 'trapezoid-inverted':'M5 5 L95 5 L72 95 L28 95 Z', parallelogram:'M28 5 L95 5 L72 95 L5 95 Z', 'parallelogram-inverted':'M5 5 L72 5 L95 95 L28 95 Z', rhombus:'M50 5 L95 50 L50 95 L5 50 Z', pentagon:'M50 5 L95 40 L77 95 L23 95 L5 40 Z', hexagon:'M25 5 L75 5 L98 50 L75 95 L25 95 L2 50 Z', heptagon:'M50 3 L89 21 L99 62 L72 96 L28 96 L1 62 L11 21 Z', octagon:'M30 3 L70 3 L97 30 L97 70 L70 97 L30 97 L3 70 L3 30 Z' };
      const body = type === 'circle' ? '<circle cx="50" cy="50" r="44"/>' : type === 'ellipse' ? '<ellipse cx="50" cy="50" rx="46" ry="34"/>' : `<path d="${paths[type] || paths.triangle}"/>`;
      image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="#bfe8f7" stroke="#172b46" stroke-width="2.5" stroke-linejoin="round">${body}</g></svg>`);
    }
    dialog.querySelectorAll('.polygon-shape-option').forEach(button => button.addEventListener('click', () => { dialog.dataset.selectedShape = button.dataset.shape; updatePolygonPreview(); }));
    if (!btn || btn.dataset.shapeReady) return;
    btn.dataset.shapeReady = '1';
    btn.addEventListener('click', () => {
      resetItemForm('polygon');
      $p('ShapeWidth').value = 1000;
      $p('ShapeHeight').value = 1000;
      $p('ShapeCount').value = 1;
      dialog.dataset.selectedShape = state.shape === 'rectangle' ? 'triangle' : state.shape;
      updatePolygonPreview();
      updatePolygonOptions();
      dialog.showModal();
    });
    function updatePolygonOptions() { filterSystemOptions('polygon'); }
    $p('System').addEventListener('change', updatePolygonOptions);
    $p('ProfileId').addEventListener('change', updatePolygonOptions);
    dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
    updatePolygonPreview();
    $('cancelPolygon').addEventListener('click', () => dialog.close());
    form.addEventListener('submit', e => {
      e.preventDefault();
      if (!validateItemIdentity('polygon')) return;
      const w = Number($p('ShapeWidth').value);
      const h = Number($p('ShapeHeight').value);
      const c = Number($p('ShapeCount').value);
      if (![w, h, c].every(Number.isFinite) || w < 200 || h < 200 || w > 6000 || h > 6000 || c < 1 || c > 20) {
        showMessage('عرض و ارتفاع باید بین ۲۰۰ تا ۶۰۰۰ و تعداد بین ۱ تا ۲۰ باشد.', 'error');
        return;
      }
      const nextItemDetails = {
        itemNumber: $p('ItemNumber').value.trim(),
        itemName: $p('ItemName').value.trim(),
        installationCode: $p('InstallationCode').value.trim(),
        system: $p('System').value,
        profileId: $p('ProfileId').value,
        profileColor: $p('ProfileColor').value,
        accessoryId: $p('AccessoryId').value,
        glassId: $p('GlassId').value,
        ...getItemCatalogDetails('polygon')
      };
      saveCurrentTempDesign();
      saveHistory();
      state.itemDetails = nextItemDetails;
      const selectedGlass = glassOptions.find(option => option.name === nextItemDetails.glassName);
      if (selectedGlass) {
        state.glassType = selectedGlass.name;
        state.glassColor = selectedGlass.color || '#8bd9f7';
      }
      state.width = w;
      state.height = h;
      state.count = Math.floor(c);
      state.shape = dialog.dataset.selectedShape || 'triangle';
      state.mullions = [];
      state.horizontalMullions = [];
      state.openings = [];
      state.panels = [];
      state.sideFrames = [];
      state.nextId = 1;
      state.selected = null;
      state.selectedPart = null;
      state.zoom = 1;
      state.panX = 0;
      state.panY = 0;
      state.tool = 'select';
      state.drag = null;
      state.previewMullion = null;
      setDesignReady(true);
      syncInputs();
      renderSettings();
      draw();
      createTempLayerCard(true);
      renderItemSelectionMenu();
      dialog.close();
    });
  }
  function drawSideFrame() {
    const frame = state.sideFrames[0];
    const geometry = getSideFrameGeometry();
    if (!frame || !geometry) return;
    ensureSideFrameChildren(frame);
    const g = geometry.g;
    const inner = geometry.inner;

    withSideFrameState(frame, g, inner, () => {
      drawWindow(g, inner);
    });
    drawSideFrameMullionGuides(g, inner, frame);
  }

  function drawSideFrameOpeningHardware(frame, g, inner) {
    if (!frame?.openings?.length) return;
    withSideFrameState(frame, g, inner, () => {
      const hardwareScale = (g.scale || 1) * (g.profileScale || 1);
      state.openings.forEach(o => {
        const b = getOpeningBounds(o, inner);
        let ox = b.x, oy = b.y, ow = b.w, oh = b.h;
        const ft = Math.max(1, state.sashFrame * (o.isDoor ? 1.45 : 1) * hardwareScale);
        const overlap = Math.min(3, ft * 0.15);
        if (!b.leftM) { ox -= overlap; ow += overlap; }
        if (!b.rightM) ow += overlap;
        if (!b.topM) { oy -= overlap; oh += overlap; }
        if (!b.bottomM) oh += overlap;
        const glassBorder = Math.max(1, state.glassBorder * hardwareScale);
        const gy = oy + ft + glassBorder;
        const gh = Math.max(0, oh - 2 * (ft + glassBorder));
        drawOpeningHardware(
          ox, oy, ow, oh, ft, hardwareScale,
          o.direction, gy, gh, o.fixed,
          o.openingType || 'single', !!o.isDoor, !!o.french, o
        );
        if (o.french && o.fixed && (o.direction === 'left' || o.direction === 'right')) {
          const hingeX = o.direction === 'left' ? ox : ox + ow;
          const hingeYs = openingHingeFractions(o).map(f => oy + oh * f);
          ctx.save();
          hingeYs.forEach(hingeY => {
            const hingeW = 21 * hardwareScale;
            const hingeH = 72 * hardwareScale;
            const hx = hingeX - hingeW / 2;
            const hy = hingeY - hingeH / 2;
            ctx.fillStyle = '#fff';
            ctx.strokeStyle = '#111';
            ctx.lineWidth = Math.max(0.7, 0.9 * hardwareScale);
            ctx.beginPath();
            ctx.roundRect(hx, hy, hingeW, hingeH, Math.min(hingeW, hingeH) / 2);
            ctx.fill();
            ctx.stroke();
            ctx.beginPath();
            [0.28, 0.73].forEach(f => {
              const dividerY = hy + hingeH * f;
              ctx.moveTo(hx, dividerY);
              ctx.lineTo(hx + hingeW, dividerY);
            });
            ctx.stroke();
          });
          ctx.restore();
        }
      });
    });
  }

  function drawSideFrameMullionGuides(g, inner, frame) {
    if (!frame || !g || !inner) return;
    const verticalTool = state.tool === 'mullion' || state.tool === 'fullVerticalMullion';
    const horizontalTool = state.tool === 'horizontalMullion' || state.tool === 'fullHorizontalMullion';
    const drag = state.drag;
    const isVerticalDrag = drag?.type === 'sideMullion';
    const isHorizontalDrag = drag?.type === 'sideHorizontalMullion';
    const pointer = state.previewMullion || drag?.current;
    const gp = pointer ? sideFrameGlassAt(pointer) : null;
    if (!(isVerticalDrag || isHorizontalDrag || ((verticalTool || horizontalTool) && gp))) return;

    const vertical = isVerticalDrag || (verticalTool && !horizontalTool);
    const fullTool = state.tool === 'fullVerticalMullion' || state.tool === 'fullHorizontalMullion';
    const scale = g.scale || 1;
    const isMobile = window.matchMedia('(max-width: 600px)').matches;
    const sideW = Math.max(200, Number(frame.width) || 1000);
    const sideH = Math.max(200, Number(frame.height) || 1000);
    const mobileScale = isMobile
      ? Math.max(0.55, Math.min(1.8, Math.sqrt(1000000 / (sideW * sideH))))
      : 1;
    const mw = Math.max(3, state.mullionWidth * scale * mobileScale);
    let pos;
    if (isVerticalDrag || isHorizontalDrag) {
      pos = Number(drag.previewPos);
      if (!Number.isFinite(pos)) pos = Number(drag.original?.pos);
    } else {
      pos = vertical
        ? (pointer.x - g.x) / Math.max(1, g.fw)
        : (pointer.y - g.y) / Math.max(1, g.fh);
    }
    if (!Number.isFinite(pos)) return;
    pos = Math.max(0.001, Math.min(0.999, pos));

    const fontSize = Math.max((isMobile ? 9 : 16) * getDimensionZoomScale(), state.dimensionFontSize * scale * mobileScale);
    const measureValue = n => Math.max(0, roundDimensionToFive(n));
    ctx.save();
    ctx.strokeStyle = '#1672f9';
    ctx.fillStyle = 'rgba(22,114,249,.18)';
    ctx.lineWidth = 2;
    ctx.setLineDash([]);
    ctx.font = `${state.dimensionFontWeight} ${fontSize}px ${state.dimensionFontFamily}`;
    ctx.textBaseline = 'middle';

    withSideFrameState(frame, g, inner, () => {
      const cell = (!isVerticalDrag && !isHorizontalDrag && gp) ? getCellAt(gp) : null;
      if (!isVerticalDrag && !isHorizontalDrag && !cell) return;
      const movingList = vertical ? state.mullions : state.horizontalMullions;
      const moving = (isVerticalDrag || isHorizontalDrag) ? movingList[drag.index] : null;
      const fullSpan = !!(moving?.fullSpan || (fullTool && !isVerticalDrag && !isHorizontalDrag));

      let x1 = inner.x, x2 = inner.x + inner.w;
      let y1 = inner.y, y2 = inner.y + inner.h;
      let measureLeft = inner.x, measureRight = inner.x + inner.w;
      let measureTop = inner.y, measureBottom = inner.y + inner.h;

      if (!fullSpan && moving) {
        if (vertical) {
          const topJoin = moving.topId == null ? null : state.horizontalMullions.find(m => m.id === moving.topId);
          const bottomJoin = moving.bottomId == null ? null : state.horizontalMullions.find(m => m.id === moving.bottomId);
          const range = getMullionRange(moving, 'vertical');
          y1 = topJoin ? g.y + topJoin.pos * g.fh + mw / 2 : inner.y + range.first * inner.h;
          y2 = bottomJoin ? g.y + bottomJoin.pos * g.fh - mw / 2 : inner.y + range.last * inner.h;
          const ownRange = getMullionRange(moving, 'vertical');
          const others = state.mullions.map((item, index) => ({ item, index, range: getMullionRange(item, 'vertical') }))
            .filter(entry => entry.index !== drag.index && Math.min(ownRange.last, entry.range.last) - Math.max(ownRange.first, entry.range.first) > 0.0001)
            .sort((a, b) => a.item.pos - b.item.pos);
          const previous = [...others].reverse().find(entry => entry.item.pos < pos);
          const next = others.find(entry => entry.item.pos > pos);
          measureLeft = previous ? g.x + previous.item.pos * g.fw + mw / 2 : inner.x;
          measureRight = next ? g.x + next.item.pos * g.fw - mw / 2 : inner.x + inner.w;
        } else {
          const leftJoin = moving.leftId == null ? null : state.mullions.find(m => m.id === moving.leftId);
          const rightJoin = moving.rightId == null ? null : state.mullions.find(m => m.id === moving.rightId);
          const range = getMullionRange(moving, 'horizontal');
          x1 = leftJoin ? g.x + leftJoin.pos * g.fw + mw / 2 : inner.x + range.first * inner.w;
          x2 = rightJoin ? g.x + rightJoin.pos * g.fw - mw / 2 : inner.x + range.last * inner.w;
          const ownRange = getMullionRange(moving, 'horizontal');
          const others = state.horizontalMullions.map((item, index) => ({ item, index, range: getMullionRange(item, 'horizontal') }))
            .filter(entry => entry.index !== drag.index && Math.min(ownRange.last, entry.range.last) - Math.max(ownRange.first, entry.range.first) > 0.0001)
            .sort((a, b) => a.item.pos - b.item.pos);
          const previous = [...others].reverse().find(entry => entry.item.pos < pos);
          const next = others.find(entry => entry.item.pos > pos);
          measureTop = previous ? g.y + previous.item.pos * g.fh + mw / 2 : inner.y;
          measureBottom = next ? g.y + next.item.pos * g.fh - mw / 2 : inner.y + inner.h;
        }
      } else if (!fullSpan && cell) {
        const leftM = cell.leftId == null ? null : state.mullions.find(m => m.id === cell.leftId);
        const rightM = cell.rightId == null ? null : state.mullions.find(m => m.id === cell.rightId);
        const topM = cell.topId == null ? null : state.horizontalMullions.find(m => m.id === cell.topId);
        const bottomM = cell.bottomId == null ? null : state.horizontalMullions.find(m => m.id === cell.bottomId);
        x1 = leftM ? g.x + leftM.pos * g.fw + mw / 2 : inner.x;
        x2 = rightM ? g.x + rightM.pos * g.fw - mw / 2 : inner.x + inner.w;
        y1 = topM ? g.y + topM.pos * g.fh + mw / 2 : inner.y;
        y2 = bottomM ? g.y + bottomM.pos * g.fh - mw / 2 : inner.y + inner.h;
        measureLeft = leftM ? g.x + leftM.pos * g.fw + mw / 2 : inner.x;
        measureRight = rightM ? g.x + rightM.pos * g.fw - mw / 2 : inner.x + inner.w;
        measureTop = topM ? g.y + topM.pos * g.fh + mw / 2 : inner.y;
        measureBottom = bottomM ? g.y + bottomM.pos * g.fh - mw / 2 : inner.y + inner.h;
      }

      if (vertical) {
        const count = (!isVerticalDrag && !isHorizontalDrag && !fullSpan)
          ? Math.max(1, Math.min(3, Number(state.toolCount || 1))) : 1;
        const positions = count > 1
          ? Array.from({ length: count }, (_, i) => {
              const leftPos = cell?.leftId == null ? 0 : (state.mullions.find(m => m.id === cell.leftId)?.pos ?? 0);
              const rightPos = cell?.rightId == null ? 1 : (state.mullions.find(m => m.id === cell.rightId)?.pos ?? 1);
              return leftPos + (rightPos - leftPos) * (i + 1) / (count + 1);
            })
          : [pos];
        positions.forEach(previewPos => {
          const mx = g.x + previewPos * g.fw;
          ctx.fillRect(mx - mw / 2, y1, mw, Math.max(0, y2 - y1));
          ctx.strokeRect(mx - mw / 2 + 1, y1 + 1, Math.max(0, mw - 2), Math.max(0, y2 - y1 - 2));
        });
        if (count === 1) {
          const mx = g.x + pos * g.fw;
          const guideY = g.y + g.t / 2;
          ctx.beginPath();
          ctx.moveTo(g.x, guideY);
          ctx.lineTo(g.x + g.fw, guideY);
          ctx.stroke();
          ctx.fillStyle = '#0066ff';
          ctx.textAlign = 'center';
          const leftValue = fullSpan
            ? measureValue(pos * sideW)
            : measureValue((mx - measureLeft) / Math.max(1, inner.w) * sideW);
          const rightValue = fullSpan
            ? measureValue((1 - pos) * sideW)
            : measureValue((measureRight - mx) / Math.max(1, inner.w) * sideW);
          ctx.fillText(String(leftValue), (measureLeft + mx) / 2, g.y - Math.max(12, fontSize * 0.75));
          ctx.fillText(String(rightValue), (mx + measureRight) / 2, g.y - Math.max(12, fontSize * 0.75));
        }
      } else {
        const count = (!isVerticalDrag && !isHorizontalDrag && !fullSpan)
          ? Math.max(1, Math.min(3, Number(state.toolCount || 1))) : 1;
        const positions = count > 1
          ? Array.from({ length: count }, (_, i) => {
              const topPos = cell?.topId == null ? 0 : (state.horizontalMullions.find(m => m.id === cell.topId)?.pos ?? 0);
              const bottomPos = cell?.bottomId == null ? 1 : (state.horizontalMullions.find(m => m.id === cell.bottomId)?.pos ?? 1);
              return topPos + (bottomPos - topPos) * (i + 1) / (count + 1);
            })
          : [pos];
        positions.forEach(previewPos => {
          const my = g.y + previewPos * g.fh;
          ctx.fillRect(x1, my - mw / 2, Math.max(0, x2 - x1), mw);
          ctx.strokeRect(x1 + 1, my - mw / 2 + 1, Math.max(0, x2 - x1 - 2), Math.max(0, mw - 2));
        });
        if (count === 1) {
          const my = g.y + pos * g.fh;
          const guideX = g.x + g.fw - g.t / 2;
          ctx.beginPath();
          ctx.moveTo(guideX, g.y);
          ctx.lineTo(guideX, g.y + g.fh);
          ctx.stroke();
          ctx.fillStyle = '#0066ff';
          ctx.textAlign = 'left';
          const topValue = fullSpan
            ? measureValue(pos * sideH)
            : measureValue((my - measureTop) / Math.max(1, inner.h) * sideH);
          const bottomValue = fullSpan
            ? measureValue((1 - pos) * sideH)
            : measureValue((measureBottom - my) / Math.max(1, inner.h) * sideH);
          drawRightDimensionNumber(topValue, guideX + 12, (measureTop + my) / 2);
          drawRightDimensionNumber(bottomValue, guideX + 12, (my + measureBottom) / 2);
        }
      }
    });
    ctx.restore();
  }
  document.addEventListener('designer-theme-change', () => draw());

  function draw() {
    if (!canvas.clientWidth) return;
    dimensionLabels.length = 0;
    if (!state.designReady) {
      ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
      return;
    }
    const g = geom();
    const { w, h, x, y, fw, fh, t } = g;
    dimensionLabels.length = 0;
    const inner = {
      x: x + t,
      y: y + t,
      w: Math.max(0, fw - 2 * t),
      h: Math.max(0, fh - 2 * t)
    };
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.lineJoin = 'miter';
    drawWindow(g, inner);
    if (g.side?.connector) {
      const c = g.side.connector;
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = state.selectedPart === 'connection' ? '#1672f9' : '#111';
      ctx.lineWidth = state.selectedPart === 'connection' ? 2.5 : 1;
      ctx.fillRect(c.x, c.y, c.w, c.h);
      ctx.strokeRect(c.x, c.y, c.w, c.h);
    }
    drawSideFrame();
    if (state.previewMullion && !state.drag) {
      const p = state.previewMullion;
      const gp = glassAt(p);
      if (gp && !isPointInsideOpening(p) &&
        (state.tool === 'mullion' || state.tool === 'horizontalMullion') &&
        Number(state.toolCount || 1) === 1) {
        const cell = getCellAt(gp);
        const vertical = state.tool === 'mullion';
        const pos = vertical
          ? (p.x - g.x) / Math.max(1, g.fw)
          : (p.y - g.y) / Math.max(1, g.fh);
        const mw = Math.max(3, state.mullionWidth * g.scale * (g.profileScale || 1));
        const leftM = cell.leftId == null ? null : state.mullions.find(m => m.id === cell.leftId);
        const rightM = cell.rightId == null ? null : state.mullions.find(m => m.id === cell.rightId);
        const topM = cell.topId == null ? null : state.horizontalMullions.find(m => m.id === cell.topId);
        const bottomM = cell.bottomId == null ? null : state.horizontalMullions.find(m => m.id === cell.bottomId);
        const leftEdge = leftM ? g.x + leftM.pos * g.fw + mw / 2 : inner.x;
        const rightEdge = rightM ? g.x + rightM.pos * g.fw - mw / 2 : inner.x + inner.w;
        const topEdge = topM ? g.y + topM.pos * g.fh + mw / 2 : inner.y;
        const bottomEdge = bottomM ? g.y + bottomM.pos * g.fh - mw / 2 : inner.y + inner.h;
        ctx.save();
        ctx.strokeStyle = '#1672f9';
        ctx.fillStyle = 'rgba(22,114,249,.18)';
        ctx.lineWidth = 2;
        ctx.setLineDash([]);
        if (vertical) {
          const mx = g.x + pos * g.fw;
          const y1 = topEdge;
          const y2 = bottomEdge;
          withMainShapeClip(g, () => {
            ctx.fillRect(mx - mw / 2, y1, mw, y2 - y1);
            ctx.strokeRect(mx - mw / 2 + 1, y1 + 1, Math.max(0, mw - 2), Math.max(0, y2 - y1 - 2));
          });
          const guideY = y + t / 2;
          ctx.beginPath();
          ctx.moveTo(x, guideY);
          ctx.lineTo(x + fw, guideY);
          ctx.stroke();
          ctx.fillStyle = '#1672f9';
          ctx.font = `${state.dimensionFontWeight} ${Math.max((g.w <= 600 ? 9 : 16) * getDimensionZoomScale(), state.dimensionFontSize * g.scale * getMobileDimensionScale(g.w <= 600))}px ${state.dimensionFontFamily}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const leftWidth = Math.max(0, roundDimensionToFive((mx - leftEdge) / Math.max(1, inner.w) * Number(state.width || 0)));
          const rightWidth = Math.max(0, roundDimensionToFive((rightEdge - mx) / Math.max(1, inner.w) * Number(state.width || 0)));
          ctx.fillText(String(leftWidth), (leftEdge + mx) / 2, y - Math.max(12 * getDimensionZoomScale(), state.dimensionFontSize * g.scale * getMobileDimensionScale(g.w <= 600) * 0.75));
          ctx.fillText(String(rightWidth), (mx + rightEdge) / 2, y - Math.max(12 * getDimensionZoomScale(), state.dimensionFontSize * g.scale * getMobileDimensionScale(g.w <= 600) * 0.75));
        } else {
          const my = g.y + pos * g.fh;
          const x1 = leftEdge;
          const x2 = rightEdge;
          withMainShapeClip(g, () => {
            ctx.fillRect(x1, my - mw / 2, x2 - x1, mw);
            ctx.strokeRect(x1 + 1, my - mw / 2 + 1, Math.max(0, x2 - x1 - 2), Math.max(0, mw - 2));
          });
          const guideX = x + fw - t / 2;
          ctx.beginPath();
          ctx.moveTo(guideX, y);
          ctx.lineTo(guideX, y + fh);
          ctx.stroke();
          ctx.fillStyle = '#1672f9';
          ctx.font = `${state.dimensionFontWeight} ${Math.max((g.w <= 600 ? 9 : 16) * getDimensionZoomScale(), state.dimensionFontSize * g.scale * getMobileDimensionScale(g.w <= 600))}px ${state.dimensionFontFamily}`;
          ctx.textBaseline = 'middle';
          ctx.textAlign = 'left';
          const topHeight = Math.max(0, roundDimensionToFive((my - topEdge) / Math.max(1, inner.h) * Number(state.height || 0)));
          const bottomHeight = Math.max(0, roundDimensionToFive((bottomEdge - my) / Math.max(1, inner.h) * Number(state.height || 0)));
          drawRightDimensionNumber(topHeight, guideX + 20, (topEdge + my) / 2);
          drawRightDimensionNumber(bottomHeight, guideX + 20, (my + bottomEdge) / 2);
        }
        ctx.restore();
      } else if (gp && !isPointInsideOpening(p) &&
        (state.tool === 'mullion' || state.tool === 'horizontalMullion') &&
        Number(state.toolCount || 1) > 1) {
        const cell = getCellAt(gp);
        const vertical = state.tool === 'mullion';
        const mw = Math.max(3, state.mullionWidth * g.scale * (g.profileScale || 1));
        const leftM = cell.leftId == null ? null : state.mullions.find(m => m.id === cell.leftId);
        const rightM = cell.rightId == null ? null : state.mullions.find(m => m.id === cell.rightId);
        const topM = cell.topId == null ? null : state.horizontalMullions.find(m => m.id === cell.topId);
        const bottomM = cell.bottomId == null ? null : state.horizontalMullions.find(m => m.id === cell.bottomId);
        const leftPos = leftM ? Number(leftM.pos) : 0;
        const rightPos = rightM ? Number(rightM.pos) : 1;
        const topPos = topM ? Number(topM.pos) : 0;
        const bottomPos = bottomM ? Number(bottomM.pos) : 1;
        const leftEdge = leftM ? g.x + leftPos * g.fw + mw / 2 : inner.x;
        const rightEdge = rightM ? g.x + rightPos * g.fw - mw / 2 : inner.x + inner.w;
        const topEdge = topM ? g.y + topPos * g.fh + mw / 2 : inner.y;
        const bottomEdge = bottomM ? g.y + bottomPos * g.fh - mw / 2 : inner.y + inner.h;
        const count = Math.min(3, Math.max(2, Number(state.toolCount || 2)));
        ctx.save();
        ctx.strokeStyle = '#1672f9';
        ctx.fillStyle = 'rgba(22,114,249,.18)';
        ctx.lineWidth = 2;
        ctx.setLineDash([]);
        withMainShapeClip(g, () => {
          for (let i = 1; i <= count; i++) {
            const fraction = i / (count + 1);
            if (vertical) {
              const mx = g.x + (leftPos + (rightPos - leftPos) * fraction) * g.fw;
              ctx.fillRect(mx - mw / 2, topEdge, mw, bottomEdge - topEdge);
              ctx.strokeRect(mx - mw / 2 + 1, topEdge + 1, Math.max(0, mw - 2), Math.max(0, bottomEdge - topEdge - 2));
            } else {
              const my = g.y + (topPos + (bottomPos - topPos) * fraction) * g.fh;
              ctx.fillRect(leftEdge, my - mw / 2, rightEdge - leftEdge, mw);
              ctx.strokeRect(leftEdge + 1, my - mw / 2 + 1, Math.max(0, rightEdge - leftEdge - 2), Math.max(0, mw - 2));
            }
          }
        });
        ctx.restore();
      } else if (gp && (state.tool === 'fullVerticalMullion' || state.tool === 'fullHorizontalMullion')) {
        drawGlobalMullionPreviewAt(p, state.tool);
      }
    }
    if (state.drag) {
      const d = state.drag;
      ctx.save();
      ctx.strokeStyle = '#1672f9';
      ctx.fillStyle = 'rgba(22,114,249,.18)';
      ctx.lineWidth = 2;
      ctx.setLineDash([]);
      const fontSize = Math.max((g.w <= 600 ? 9 : 16) * getDimensionZoomScale(), state.dimensionFontSize * g.scale * getMobileDimensionScale(g.w <= 600));
      ctx.font = `${state.dimensionFontWeight} ${fontSize}px ${state.dimensionFontFamily}`;
      ctx.fillStyle = '#1672f9';
      ctx.textBaseline = 'middle';
      if (d.type === 'mullion' && Number.isFinite(d.previewPos)) {
        const movingMullion = state.mullions[d.index];
        const topJoin = movingMullion?.topId == null ? null : state.horizontalMullions.find(m => m.id === movingMullion.topId);
        const bottomJoin = movingMullion?.bottomId == null ? null : state.horizontalMullions.find(m => m.id === movingMullion.bottomId);
        const mx = x + d.previewPos * fw;
        const y1 = topJoin ? y + topJoin.pos * fh + Math.max(3, state.mullionWidth * g.scale * (g.profileScale || 1)) / 2 : inner.y;
        const y2 = bottomJoin ? y + bottomJoin.pos * fh - Math.max(3, state.mullionWidth * g.scale * (g.profileScale || 1)) / 2 : inner.y + inner.h;
        const mw = Math.max(3, state.mullionWidth * g.scale * (g.profileScale || 1));
        ctx.fillStyle = 'rgba(22,114,249,.18)';
        withMainShapeClip(g, () => {
          ctx.fillRect(mx - mw / 2, y1, mw, y2 - y1);
          ctx.strokeRect(mx - mw / 2 + 1, y1 + 1, Math.max(0, mw - 2), Math.max(0, y2 - y1 - 2));
        });
        const otherVertical = state.mullions
          .filter((m, i) => i !== d.index)
          .sort((a, b) => a.pos - b.pos);
        const previousVertical = [...otherVertical].reverse().find(m => m.pos < d.previewPos);
        const nextVertical = otherVertical.find(m => m.pos > d.previewPos);
        const leftMeasureEdge = previousVertical
          ? x + previousVertical.pos * fw + mw / 2 : x;
        const rightMeasureEdge = nextVertical
          ? x + nextVertical.pos * fw - mw / 2 : x + fw;
        const guideY = y + t / 2;
        ctx.beginPath();
        ctx.moveTo(x, guideY);
        ctx.lineTo(x + fw, guideY);
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#0066ff';
        ctx.fillText(
          String(roundDimensionToFive(d.previewPos * state.width)),
          (leftMeasureEdge + mx) / 2,
          y - Math.max(12, fontSize * 0.75)
        );
        ctx.fillText(
          String(roundDimensionToFive((1 - d.previewPos) * state.width)),
          (mx + rightMeasureEdge) / 2,
          y - Math.max(12, fontSize * 0.75)
        );
      } else if (d.type === 'openingChildMullion' && Number.isFinite(d.previewPos)) {
        const opening = state.openings[d.openingIndex];
        if (opening) {
          const ob = getOpeningBounds(opening, inner);
          const scale = g.scale || 1;
          const ft = Math.max(1, state.sashFrame * (opening.isDoor ? 1.45 : 1) * scale * getMobileDimensionScale(window.matchMedia('(max-width: 600px)').matches));
          const overlap = Math.min(3, ft * 0.15);
          const ox = ob.x - (!ob.leftM ? overlap : 0);
          const oy = ob.y - (!ob.topM ? overlap : 0);
          const ow = ob.w + (!ob.leftM ? overlap : 0) + (!ob.rightM ? overlap : 0);
          const oh = ob.h + (!ob.topM ? overlap : 0) + (!ob.bottomM ? overlap : 0);
          const childGrid = getOpeningChildGridBounds(opening, g, inner);
          const childG = {
            x: childGrid.x, y: childGrid.y,
            fw: childGrid.w, fh: childGrid.h
          };
          const childInner = {
            x: ox + ft, y: oy + ft,
            w: Math.max(1, ow - 2 * ft), h: Math.max(1, oh - 2 * ft)
          };
          const mw = Math.max(3, state.mullionWidth * scale * getMobileDimensionScale(window.matchMedia('(max-width: 600px)').matches));
          const vertical = d.axis === 'vertical';
          const list = vertical ? opening.mullions : opening.horizontalMullions;
          const other = vertical ? opening.horizontalMullions : opening.mullions;
          const moving = list?.[d.index];
          if (moving) {
            ctx.save();
            ctx.fillStyle = 'rgba(22,114,249,.18)';
            ctx.strokeStyle = '#1672f9';
            ctx.lineWidth = 1.5;
            if (vertical) {
              const mx = childG.x + d.previewPos * childG.fw;
              const topJoin = moving.topId == null ? null : other.find(m => m.id === moving.topId);
              const bottomJoin = moving.bottomId == null ? null : other.find(m => m.id === moving.bottomId);
              const y1 = topJoin ? childG.y + topJoin.pos * childG.fh + mw / 2 : childInner.y;
              const y2 = bottomJoin ? childG.y + bottomJoin.pos * childG.fh - mw / 2 : childInner.y + childInner.h;
              withMainShapeClip(g, () => {
                ctx.fillRect(mx - mw / 2, y1, mw, Math.max(0, y2 - y1));
                ctx.strokeRect(mx - mw / 2 + 1, y1 + 1, Math.max(0, mw - 2), Math.max(0, y2 - y1 - 2));
              });
              const guideY = y + t / 2;
              ctx.beginPath(); ctx.moveTo(x, guideY); ctx.lineTo(x + fw, guideY); ctx.stroke();
              ctx.fillStyle = '#0066ff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
              const openingDimensions = getOpeningCellClearance(opening);
              const leftWidth = roundDimensionToFive(d.previewPos * openingDimensions.width);
              const rightWidth = roundDimensionToFive(openingDimensions.width - leftWidth);
              const labelY = y - Math.max(12, fontSize * 0.75);
              ctx.fillText(String(leftWidth), (ox + mx) / 2, labelY);
              ctx.fillText(String(rightWidth), (mx + ox + ow) / 2, labelY);
            } else {
              const my = childG.y + d.previewPos * childG.fh;
              const leftJoin = moving.leftId == null ? null : other.find(m => m.id === moving.leftId);
              const rightJoin = moving.rightId == null ? null : other.find(m => m.id === moving.rightId);
              const x1 = leftJoin ? childG.x + leftJoin.pos * childG.fw + mw / 2 : childInner.x;
              const x2 = rightJoin ? childG.x + rightJoin.pos * childG.fw - mw / 2 : childInner.x + childInner.w;
              withMainShapeClip(g, () => {
                ctx.fillRect(x1, my - mw / 2, Math.max(0, x2 - x1), mw);
                ctx.strokeRect(x1 + 1, my - mw / 2 + 1, Math.max(0, x2 - x1 - 2), Math.max(0, mw - 2));
              });
              const guideX = x + fw - t / 2;
              ctx.beginPath(); ctx.moveTo(guideX, y); ctx.lineTo(guideX, y + fh); ctx.stroke();
              ctx.fillStyle = '#0066ff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
              const openingDimensions = getOpeningCellClearance(opening);
              const topHeight = roundDimensionToFive(d.previewPos * openingDimensions.height);
              const bottomHeight = roundDimensionToFive(openingDimensions.height - topHeight);
              drawRightDimensionNumber(topHeight, guideX + 12, (oy + my) / 2);
              drawRightDimensionNumber(bottomHeight, guideX + 12, (my + oy + oh) / 2);
            }
            ctx.restore();
          }
        }
      } else if (d.type === 'horizontalMullion' && Number.isFinite(d.previewPos)) {
        const movingMullion = state.horizontalMullions[d.index];
        const leftJoin = movingMullion?.leftId == null ? null : state.mullions.find(m => m.id === movingMullion.leftId);
        const rightJoin = movingMullion?.rightId == null ? null : state.mullions.find(m => m.id === movingMullion.rightId);
        const my = y + d.previewPos * fh;
        const x1 = leftJoin ? x + leftJoin.pos * fw + Math.max(3, state.mullionWidth * g.scale * (g.profileScale || 1)) / 2 : inner.x;
        const x2 = rightJoin ? x + rightJoin.pos * fw - Math.max(3, state.mullionWidth * g.scale * (g.profileScale || 1)) / 2 : inner.x + inner.w;
        const mh = Math.max(3, state.mullionWidth * g.scale * (g.profileScale || 1));
        ctx.fillStyle = 'rgba(22,114,249,.18)';
        withMainShapeClip(g, () => {
          ctx.fillRect(x1, my - mh / 2, x2 - x1, mh);
          ctx.strokeRect(x1 + 1, my - mh / 2 + 1, Math.max(0, x2 - x1 - 2), Math.max(0, mh - 2));
        });
        const otherHorizontal = state.horizontalMullions
          .filter((m, i) => i !== d.index)
          .sort((a, b) => a.pos - b.pos);
        const previousHorizontal = [...otherHorizontal].reverse().find(m => m.pos < d.previewPos);
        const nextHorizontal = otherHorizontal.find(m => m.pos > d.previewPos);
        const topMeasureEdge = previousHorizontal
          ? y + previousHorizontal.pos * fh + mh / 2 : y;
        const bottomMeasureEdge = nextHorizontal
          ? y + nextHorizontal.pos * fh - mh / 2 : y + fh;
        const guideX = x + fw - t / 2;
        ctx.beginPath();
        ctx.moveTo(guideX, y);
        ctx.lineTo(guideX, y + fh);
        ctx.stroke();
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#0066ff';
        ctx.font = `${state.dimensionFontWeight} ${fontSize}px ${state.dimensionFontFamily}`;
        ctx.globalAlpha = 1;
        drawRightDimensionNumber(
          roundDimensionToFive(d.previewPos * state.height),
          guideX + 12,
          (topMeasureEdge + my) / 2
        );
        drawRightDimensionNumber(
          roundDimensionToFive((1 - d.previewPos) * state.height),
          guideX + 12,
          (my + bottomMeasureEdge) / 2
        );
      }
      ctx.setLineDash([]);
      ctx.restore();
    }
    ctx.restore();
    drawDimensions(g);

    if (g.side && state.sideFrames[0]) {
      const sideFrame = state.sideFrames[0];
      const sideGeometry = getSideFrameGeometry();
      if (sideGeometry) {
        withSideFrameState(sideFrame, sideGeometry.g, sideGeometry.inner, () => {
          drawFrontOpeningGuides(sideGeometry.g, sideGeometry.inner);
        });
        drawSideFrameOpeningHardware(sideFrame, sideGeometry.g, sideGeometry.inner);
      }
    }
    ctx.save();
    if ((state.shape || 'rectangle') !== 'rectangle') {
      traceShape(state.shape, x, y, fw, fh, 0);
      ctx.clip();
    }
    drawFrontOpeningGuides(g, inner);
    ctx.restore();
    const hardwareScale = (g.scale || 1) * (g.profileScale || 1);
    state.openings.forEach((o, i) => {
      const b = getOpeningBounds(o, inner);
      let ox = b.x;
      let oy = b.y;
      let ow = b.w;
      let oh = b.h;
      const ft = Math.max(
        1,
        state.sashFrame * (o.isDoor ? 1.45 : 1) * hardwareScale
      );
      const overlap = Math.min(3, ft * 0.15);
      if (!b.leftM) {
        ox -= overlap;
        ow += overlap;
      }
      if (!b.rightM) ow += overlap;
      if (!b.topM) {
        oy -= overlap;
        oh += overlap;
      }
      if (!b.bottomM) oh += overlap;
      const glassBorder = Math.max(
        1,
        state.glassBorder * hardwareScale
      );
      const glassY = oy + ft;
      const glassH = Math.max(0, oh - ft * 2);
      const gy = glassY + glassBorder;
      const gh = Math.max(0, glassH - glassBorder * 2);
      if ((state.shape || 'rectangle') !== 'rectangle') {
        drawShapedOpeningHardware(
          o, ox, oy, ow, oh, ft, hardwareScale,
          x, y, fw, fh, t
        );
      } else {
        drawOpeningHardware(
          ox, oy, ow, oh, ft, hardwareScale,
          o.direction, gy, gh, o.fixed,
          o.openingType || 'single',
          !!o.isDoor,
          !!o.french, o
        );
        if (o.french && o.fixed && (o.direction === 'left' || o.direction === 'right')) {
          const hingeX = o.direction === 'left' ? ox : ox + ow;
          const hingeYs = openingHingeFractions(o).map(f => oy + oh * f);
          ctx.save();
          hingeYs.forEach(hingeY => {
            const hingeW = 21 * hardwareScale;
            const hingeH = 72 * hardwareScale;
            const hx = hingeX - hingeW / 2;
            const hy = hingeY - hingeH / 2;
            ctx.fillStyle = '#fff';
            ctx.strokeStyle = '#111';
            ctx.lineWidth = Math.max(0.7, 0.9 * hardwareScale);
            ctx.beginPath();
            ctx.roundRect(hx, hy, hingeW, hingeH, Math.min(hingeW, hingeH) / 2);
            ctx.fill();
            ctx.stroke();
            ctx.beginPath();
            [0.28, 0.73].forEach(f => {
              const dividerY = hy + hingeH * f;
              ctx.moveTo(hx, dividerY);
              ctx.lineTo(hx + hingeW, dividerY);
            });
            ctx.stroke();
          });
          ctx.restore();
        }
      }
    });
    if (!state._renderingLayerPreview) queueActiveTempDesignSync();
  }
  function drawMullionStrip(x, y, w, h, selected, scale = 1) {
  if (!(w > 0 && h > 0)) return;
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.fillStyle = '#fff';
  ctx.fill();
  if (selected) {
    ctx.fillStyle = 'rgba(22,114,249,.18)';
    ctx.fill();
  }
  ctx.strokeStyle = selected ? '#1672f9' : '#111';
  ctx.lineWidth = selected ? 1.5 : Math.max(1, scale);
  ctx.setLineDash([]);
  ctx.stroke();
}

  function drawMullions(g, inner, mullions = state.mullions, horizontalMullions = state.horizontalMullions) {
    const scale = g.scale || 1;
    const mw = Math.max(3, state.mullionWidth * scale * getMobileDimensionScale(window.matchMedia('(max-width: 600px)').matches));
    const mullionCenterX = m => g.x + m.pos * g.fw;
    const mullionCenterY = m => g.y + m.pos * g.fh;
    mullions.forEach((m, i) => {
      const mx = mullionCenterX(m);
      const range = getMullionRange(m, 'vertical');
      const first = range.first;
      const last = range.last;
      const topJoin = horizontalMullions.find(v => v.id === m.topId);
      const bottomJoin = horizontalMullions.find(v => v.id === m.bottomId);
      const y1 = topJoin
        ? g.y + topJoin.pos * g.fh + mw / 2
        : inner.y + first * inner.h;
      const y2 = bottomJoin
        ? g.y + bottomJoin.pos * g.fh - mw / 2
        : inner.y + last * inner.h;
      if (y2 <= y1) return;
      const bx = mx - mw / 2;
      const selected = state.selected?.type === 'mullion' && state.selected.index === i;
      drawMullionStrip(bx, y1, mw, y2 - y1, selected, scale);
    });
    horizontalMullions.forEach((m, i) => {
      const my = mullionCenterY(m);
      const range = getMullionRange(m, 'horizontal');
      const first = range.first;
      const last = range.last;
      const leftJoin = mullions.find(v => v.id === m.leftId);
      const rightJoin = mullions.find(v => v.id === m.rightId);
      const x1 = leftJoin
        ? g.x + leftJoin.pos * g.fw + mw / 2
        : inner.x + first * inner.w;
      const x2 = rightJoin
        ? g.x + rightJoin.pos * g.fw - mw / 2
        : inner.x + last * inner.w;
      if (x2 <= x1) return;
      const by = my - mw / 2;
      const selected = state.selected?.type === 'horizontalMullion' && state.selected.index === i;
      drawMullionStrip(x1, by, x2 - x1, mw, selected, scale);
    });
    ctx.setLineDash([]);
  }
  const panelSizeOptions = [100, 120, 150];
  function getPanelSegments(length, scale = 1, panelSize = 166.666) {
    if (!(length > 0)) return { segments: [], offset: 0, fullCount: 0, remainder: 0 };
    const unit = Math.max(1, Number(panelSize) || 166.666) * Math.max(0.0001, scale);
    const fullCount = Math.floor((length + 1e-7) / unit);
    const remainder = Math.max(0, length - fullCount * unit);
    const segments = Array.from({ length: fullCount }, () => unit);
    if (remainder > Math.max(0.5, unit * 0.005)) segments.push(remainder);
    return { segments, offset: 0, fullCount, remainder };
  }

  function drawPanels(g, inner) {
    const scale = g.scale || 1;
    const glassBorder = Math.max(1, state.glassBorder * scale * getMobileDimensionScale(window.matchMedia('(max-width: 600px)').matches));
    const mullionWidth = Math.max(3, state.mullionWidth * scale * getMobileDimensionScale(window.matchMedia('(max-width: 600px)').matches));
    const type = state.shape || 'rectangle';
    const isRectangle = type === 'rectangle';
    state.panels.forEach((panel, index) => {
      const leftMullion = state.mullions.find(m => m.id === panel.leftId);
      const rightMullion = state.mullions.find(m => m.id === panel.rightId);
      const topMullion = state.horizontalMullions.find(m => m.id === panel.topId);
      const bottomMullion = state.horizontalMullions.find(m => m.id === panel.bottomId);
      const left = (leftMullion ? g.x + leftMullion.pos * g.fw : inner.x)
        + (leftMullion ? mullionWidth / 2 : 0);
      const right = (rightMullion ? g.x + rightMullion.pos * g.fw : inner.x + inner.w)
        - (rightMullion ? mullionWidth / 2 : 0);
      const top = (topMullion ? g.y + topMullion.pos * g.fh : inner.y)
        + (topMullion ? mullionWidth / 2 : 0);
      const bottom = (bottomMullion ? g.y + bottomMullion.pos * g.fh : inner.y + inner.h)
        - (bottomMullion ? mullionWidth / 2 : 0);
      if (right <= left || bottom <= top) return;
      const selected = state.selected?.type === 'panel' &&
        state.selected.index === index && state.panelHighlight;
      ctx.save();
      if (isRectangle) {
        const x = left + glassBorder;
        const y = top + glassBorder;
        const w = right - left - glassBorder * 2;
        const h = bottom - top - glassBorder * 2;
        if (w <= 0 || h <= 0) { ctx.restore(); return; }
        ctx.beginPath();
        ctx.rect(x, y, w, h);
        ctx.clip();
        ctx.fillStyle = '#fff';
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = selected ? '#1672f9' : '#222';
        ctx.lineWidth = selected ? Math.max(2, 2 * scale) : Math.max(1, scale);
        const vertical = panel.orientation === 'vertical';
        const axisLength = vertical ? w : h;
        const layout = getPanelSegments(axisLength, scale, panel.panelSize);
        let cursor = layout.offset;
        layout.segments.forEach(segmentLength => {
          ctx.strokeRect(
            vertical ? x + cursor : x,
            vertical ? y : y + cursor,
            vertical ? segmentLength : w,
            vertical ? h : segmentLength
          );
          cursor += segmentLength;
        });
        ctx.restore();
        if (selected) {
          ctx.save();
          ctx.fillStyle = 'rgba(22,114,249,.18)';
          ctx.strokeStyle = '#1672f9';
          ctx.lineWidth = Math.max(2, 2 * scale);
          ctx.fillRect(x, y, w, h);
          ctx.strokeRect(x, y, w, h);
          ctx.restore();
        }
        return;
      }

      const shapeInside = getShapeOutlinePoints(type, g.x, g.y, g.fw, g.fh, g.t);
      const cellPolygon = clipPolygonToRect(shapeInside, left, top, right, bottom);
      if (cellPolygon.length < 3) { ctx.restore(); return; }
      const panelPolygon = getInsetPoints(cellPolygon, glassBorder);
      if (panelPolygon.length < 3) { ctx.restore(); return; }

      ctx.beginPath();
      panelPolygon.forEach((p, i) => {
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath();
      ctx.fillStyle = '#fff';
      ctx.fill();
      ctx.save();
      ctx.clip();

      const bounds = {
        x: Math.min(...panelPolygon.map(p => p.x)),
        y: Math.min(...panelPolygon.map(p => p.y)),
        w: Math.max(...panelPolygon.map(p => p.x)) - Math.min(...panelPolygon.map(p => p.x)),
        h: Math.max(...panelPolygon.map(p => p.y)) - Math.min(...panelPolygon.map(p => p.y))
      };
      ctx.strokeStyle = selected ? '#1672f9' : '#222';
      ctx.lineWidth = selected ? Math.max(2, 2 * scale) : Math.max(1, scale);
      const vertical = panel.orientation === 'vertical';
      const axisLength = vertical ? bounds.w : bounds.h;
      const layout = getPanelSegments(axisLength, scale, panel.panelSize);
      let cursor = layout.offset;
      layout.segments.forEach(segmentLength => {
        if (vertical) {
          ctx.strokeRect(bounds.x + cursor, bounds.y, segmentLength, bounds.h);
        } else {
          ctx.strokeRect(bounds.x, bounds.y + cursor, bounds.w, segmentLength);
        }
        cursor += segmentLength;
      });
      ctx.restore();

      ctx.beginPath();
      panelPolygon.forEach((p, i) => {
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath();
      ctx.strokeStyle = selected ? '#1672f9' : '#222';
      ctx.lineWidth = selected ? Math.max(2, 2 * scale) : Math.max(1, scale);
      ctx.stroke();
      if (selected) {
        ctx.beginPath();
        panelPolygon.forEach((p, i) => {
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.closePath();
        ctx.fillStyle = 'rgba(22,114,249,.18)';
        ctx.fill();
        ctx.strokeStyle = '#1672f9';
        ctx.lineWidth = Math.max(2, 2 * scale);
        ctx.stroke();
      }
      ctx.restore();
    });
  }
  function drawPanelBluePreviewAt(p, g, inner, orientation, panelSize = 120) {
    if (!p) return;
    const gp = glassAt(p);
    if (!gp) return;
    const cell = getCellAt(gp);
    if (!cell) return;
    const scale = g.scale || 1;
    const glassBorder = Math.max(1, state.glassBorder * scale * getMobileDimensionScale(window.matchMedia('(max-width: 600px)').matches));
    const mullionWidth = Math.max(3, state.mullionWidth * scale * getMobileDimensionScale(window.matchMedia('(max-width: 600px)').matches));
    const leftM = cell.leftId == null ? null : state.mullions.find(m => m.id === cell.leftId);
    const rightM = cell.rightId == null ? null : state.mullions.find(m => m.id === cell.rightId);
    const topM = cell.topId == null ? null : state.horizontalMullions.find(m => m.id === cell.topId);
    const bottomM = cell.bottomId == null ? null : state.horizontalMullions.find(m => m.id === cell.bottomId);
    const left = (leftM ? g.x + leftM.pos * g.fw : inner.x) + (leftM ? mullionWidth / 2 : 0);
    const right = (rightM ? g.x + rightM.pos * g.fw : inner.x + inner.w) - (rightM ? mullionWidth / 2 : 0);
    const top = (topM ? g.y + topM.pos * g.fh : inner.y) + (topM ? mullionWidth / 2 : 0);
    const bottom = (bottomM ? g.y + bottomM.pos * g.fh : inner.y + inner.h) - (bottomM ? mullionWidth / 2 : 0);
    const x = left + glassBorder;
    const y = top + glassBorder;
    const w = right - left - glassBorder * 2;
    const h = bottom - top - glassBorder * 2;
    if (w <= 0 || h <= 0) return;
    ctx.save();
    if ((state.shape || 'rectangle') !== 'rectangle') {
      traceShape(state.shape, g.x, g.y, g.fw, g.fh, g.t);
      ctx.clip();
    }
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.fillStyle = '#fff';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#1672f9';
    ctx.lineWidth = Math.max(2, 2 * scale);
    ctx.setLineDash([]);
    const vertical = orientation === 'vertical';
    const layout = getPanelSegments(vertical ? w : h, scale, panelSize);
    let cursor = layout.offset;
    layout.segments.forEach(segmentLength => {
      ctx.strokeRect(
        vertical ? x + cursor : x,
        vertical ? y : y + cursor,
        vertical ? segmentLength : w,
        vertical ? h : segmentLength
      );
      cursor += segmentLength;
    });
    ctx.fillStyle = 'rgba(22,114,249,.18)';
    ctx.strokeStyle = '#1672f9';
    ctx.lineWidth = Math.max(2, 2 * scale);
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);
    ctx.restore();
  }

  function ensureOpeningChildren(opening) {
    if (!Array.isArray(opening.mullions)) opening.mullions = [];
    if (!Array.isArray(opening.horizontalMullions)) opening.horizontalMullions = [];
    if (!Array.isArray(opening.panels)) opening.panels = [];
  }
  function withOpeningChildState(opening, g, inner, callback) {
    ensureOpeningChildren(opening);
    const previous = {
      mullions: state.mullions,
      horizontalMullions: state.horizontalMullions,
      panels: state.panels,
      shape: state.shape,
      selected: state.selected,
      panelHighlight: state.panelHighlight,
      frameRekoub: state.frameRekoub,
      frameRekoubPositions: state.frameRekoubPositions,
      geometry: state._geomOverride
    };
    state.mullions = opening.mullions;
    state.horizontalMullions = opening.horizontalMullions;
    state.panels = opening.panels;
    state.shape = 'rectangle';
    const childSelection = state.drag?.type === 'openingChildMullion'
      ? null
      : state.selected?.type === 'openingChildMullion'
        ? { type: state.selected.axis === 'horizontal' ? 'horizontalMullion' : 'mullion', index: state.selected.index }
        : state.selected?.type === 'openingChildPanel'
        ? { type: 'panel', index: state.selected.index }
        : null;
    state.selected = childSelection;
    state.panelHighlight = !!childSelection && childSelection.type === 'panel';
    state._geomOverride = { g, inner };
    try { callback(); }
    finally {
      state.frameRekoub = previous.frameRekoub;
      state.frameRekoubPositions = previous.frameRekoubPositions;
      state.mullions = previous.mullions;
      state.horizontalMullions = previous.horizontalMullions;
      state.panels = previous.panels;
      state.shape = previous.shape;
      state.selected = previous.selected;
      state.panelHighlight = previous.panelHighlight;
      state._geomOverride = previous.geometry;
    }
  }
  function ensureSideFrameChildren(frame) {
    if (!frame) return;
    if (!Array.isArray(frame.mullions)) frame.mullions = [];
    if (!Array.isArray(frame.horizontalMullions)) frame.horizontalMullions = [];
    if (!Array.isArray(frame.panels)) frame.panels = [];
    if (!Array.isArray(frame.openings)) frame.openings = [];
    frame.openings.forEach(ensureOpeningChildren);
  }
  function withSideFrameState(frame, g, inner, callback) {
    if (!frame) return;
    ensureSideFrameChildren(frame);
    const previous = {
      mullions: state.mullions,
      horizontalMullions: state.horizontalMullions,
      panels: state.panels,
      openings: state.openings,
      width: state.width,
      height: state.height,
      shape: state.shape,
      selected: state.selected,
      selectedPart: state.selectedPart,
      drag: state.drag,
      panelHighlight: state.panelHighlight,
      geometry: state._geomOverride
    };
    state.frameRekoub = frame.frameRekoub || 'خیر';
    state.frameRekoubPositions = frame.frameRekoubPositions || {};
    state.mullions = frame.mullions;
    state.horizontalMullions = frame.horizontalMullions;
    state.panels = frame.panels;
    state.openings = frame.openings;
    state.width = Number(frame.width) || 1000;
    state.height = Number(frame.height) || 1000;
    state.shape = 'rectangle';
    const selected = state.selected;
    const sideSelectionMap = {
      sideMullion: 'mullion',
      sideHorizontalMullion: 'horizontalMullion',
      sidePanel: 'panel',
      sideOpening: 'opening'
    };
    state.selected = selected && sideSelectionMap[selected.type]
      ? { ...selected, type: sideSelectionMap[selected.type] }
      : null;
    const sidePartMap = {
      sideFrame: 'frame',
      sideGlass: 'glass',
      sideOpeningFrame: 'openingFrame',
      sideOpeningGlass: 'openingGlass'
    };
    state.selectedPart = previous.selectedPart === 'sideGlass'
      ? null
      : (sidePartMap[previous.selectedPart] || previous.selectedPart);
    if (previous.drag && ['sideMullion', 'sideHorizontalMullion', 'sidePanel', 'sideOpening'].includes(previous.drag.type)) {
      const dragTypeMap = {
        sideMullion: 'mullion',
        sideHorizontalMullion: 'horizontalMullion',
        sidePanel: 'panel',
        sideOpening: 'opening'
      };
      state.drag = { ...previous.drag, type: dragTypeMap[previous.drag.type] };
    }
    state.panelHighlight = state.selected?.type === 'panel' && !!state.panelHighlight;
    state._geomOverride = { g, inner };
    try {
      return callback();
    } finally {
      frame.mullions = state.mullions;
      frame.horizontalMullions = state.horizontalMullions;
      frame.panels = state.panels;
      frame.openings = state.openings;
      state.mullions = previous.mullions;
      state.horizontalMullions = previous.horizontalMullions;
      state.panels = previous.panels;
      state.openings = previous.openings;
      state.width = previous.width;
      state.height = previous.height;
      state.shape = previous.shape;
      state.selected = previous.selected;
      state.selectedPart = previous.selectedPart;
      state.drag = previous.drag;
      state.panelHighlight = previous.panelHighlight;
      state._geomOverride = previous.geometry;
    }
  }
  function getSideFrameGeometry() {
    const side = geom().side;
    if (!side) return null;
    const g = { ...side, profileScale: side.profileScale || 1 };
    const inner = {
      x: g.x + g.t,
      y: g.y + g.t,
      w: Math.max(0, g.fw - 2 * g.t),
      h: Math.max(0, g.fh - 2 * g.t)
    };
    return { g, inner };
  }
  function sideFrameGlassAt(p) {
    const frame = state.sideFrames[0];
    const geometry = getSideFrameGeometry();
    if (!frame || !geometry) return null;
    return withSideFrameState(frame, geometry.g, geometry.inner, () => glassAt(p));
  }

  function getOpeningGlassBounds(opening, inner) {
    const b = getOpeningBounds(opening, inner);
    const scale = geom().scale || 1;
    const ft = Math.max(1, state.sashFrame * (opening.isDoor ? 1.45 : 1) * scale * getMobileDimensionScale(window.matchMedia('(max-width: 600px)').matches));
    const overlap = Math.min(3, ft * 0.15);
    const ox = b.x - (!b.leftM ? overlap : 0);
    const oy = b.y - (!b.topM ? overlap : 0);
    const ow = b.w + (!b.leftM ? overlap : 0) + (!b.rightM ? overlap : 0);
    const oh = b.h + (!b.topM ? overlap : 0) + (!b.bottomM ? overlap : 0);
    const gb = Math.max(1, state.glassBorder * scale * getMobileDimensionScale(window.matchMedia('(max-width: 600px)').matches));
    const gx = ox + ft + gb;
    const gy = oy + ft + gb;
    const gw = Math.max(0, ow - 2 * (ft + gb));
    const gh = Math.max(0, oh - 2 * (ft + gb));
    return { x: gx, y: gy, w: gw, h: gh, ox, oy, ow, oh, ft, gb };
  }
  function getOpeningChildCell(opening, p, gridBounds) {
    const x = (p.x - gridBounds.x) / Math.max(1, gridBounds.w);
    const y = (p.y - gridBounds.y) / Math.max(1, gridBounds.h);
    const scale = geom().scale || 1;
    const mullionWidth = Math.max(3, state.mullionWidth * scale * getMobileDimensionScale(window.matchMedia('(max-width: 600px)').matches));
    const getRange = (m, axis) => {
      const verticalAxis = axis === 'vertical';
      const list = verticalAxis ? opening.horizontalMullions : opening.mullions;
      const firstKey = verticalAxis ? 'topId' : 'leftId';
      const lastKey = verticalAxis ? 'bottomId' : 'rightId';
      const oldFirst = verticalAxis ? 'y1' : 'x1';
      const oldLast = verticalAxis ? 'y2' : 'x2';
      const firstItem = m[firstKey] == null ? null : list.find(v => v.id === m[firstKey]);
      const lastItem = m[lastKey] == null ? null : list.find(v => v.id === m[lastKey]);
      const first = firstItem ? Number(firstItem.pos) :
        (Number.isFinite(m[oldFirst]) ? Number(m[oldFirst]) : 0);
      const last = lastItem ? Number(lastItem.pos) :
        (Number.isFinite(m[oldLast]) ? Number(m[oldLast]) : 1);
      const halfRatio = mullionWidth / 2 / Math.max(1, verticalAxis ? gridBounds.h : gridBounds.w);
      const low = first <= last
        ? first + (firstItem ? halfRatio : 0)
        : last + (lastItem ? halfRatio : 0);
      const high = first <= last
        ? last - (lastItem ? halfRatio : 0)
        : first - (firstItem ? halfRatio : 0);
      return { first: Math.max(0, Math.min(1, low)), last: Math.max(0, Math.min(1, high)) };
    };
    const vertical = opening.mullions.filter(m => {
      const range = getRange(m, 'vertical');
      return y >= range.first - 0.0001 && y <= range.last + 0.0001;
    }).sort((a, b) => a.pos - b.pos);
    const horizontal = opening.horizontalMullions.filter(m => {
      const range = getRange(m, 'horizontal');
      return x >= range.first - 0.0001 && x <= range.last + 0.0001;
    }).sort((a, b) => a.pos - b.pos);
    let col = vertical.findIndex(m => x < m.pos);
    if (col < 0) col = vertical.length;
    let row = horizontal.findIndex(m => y < m.pos);
    if (row < 0) row = horizontal.length;
    return {
      leftId: col === 0 ? null : vertical[col - 1].id,
      rightId: col === vertical.length ? null : vertical[col].id,
      topId: row === 0 ? null : horizontal[row - 1].id,
      bottomId: row === horizontal.length ? null : horizontal[row].id,
      x, y
    };
  }
  function getGlobalMullionCellsAtPosition(axis, pos, g, inner) {
    const horizontalLine = axis === 'horizontal';
    const crossingList = horizontalLine ? state.mullions : state.horizontalMullions;
    const crossingAxis = horizontalLine ? 'vertical' : 'horizontal';
    const active = crossingList
      .filter(item => mullionRangeTouchesPosition(item, crossingAxis, pos))
      .sort((a, b) => Number(a.pos) - Number(b.pos));

    const separators = [];
    active.forEach(item => {
      const previous = separators[separators.length - 1];
      if (!previous || Math.abs(Number(item.pos) - Number(previous.pos)) > 0.002) {
        separators.push(item);
      }
    });

    const bounds = [0, ...separators.map(item => Number(item.pos)), 1];
    const cells = [];
    for (let i = 0; i < bounds.length - 1; i++) {
      const low = bounds[i];
      const high = bounds[i + 1];
      if (!(high - low > 0.0001)) continue;
      const middle = (low + high) / 2;
      const sample = horizontalLine
        ? { x: g.x + middle * g.fw, y: g.y + pos * g.fh }
        : { x: g.x + pos * g.fw, y: g.y + middle * g.fh };
      const gp = {
        x: (sample.x - inner.x) / Math.max(1, inner.w),
        y: (sample.y - inner.y) / Math.max(1, inner.h)
      };
      const cell = getCellAt(gp);
      if (cell && !cells.some(existing => sameCell(existing, cell))) cells.push(cell);
    }
    return cells;
  }

  function globalMullionCrossesOpeningPanel(opening, axis, pos) {
    const list = axis === 'vertical'
      ? opening.mullions || []
      : opening.horizontalMullions || [];
    return (opening.panels || []).some(panel => {
      const firstId = axis === 'vertical' ? panel.leftId : panel.topId;
      const lastId = axis === 'vertical' ? panel.rightId : panel.bottomId;
      const first = firstId == null ? 0 : (list.find(item => item.id === firstId)?.pos ?? 0);
      const last = lastId == null ? 1 : (list.find(item => item.id === lastId)?.pos ?? 1);
      const low = Math.min(Number(first), Number(last));
      const high = Math.max(Number(first), Number(last));
      return pos > low + 0.0001 && pos < high - 0.0001;
    });
  }

  function placeGlobalMullionAcrossFrameAt(p, tool) {
    const axis = tool === 'fullVerticalMullion' ? 'vertical' :
      tool === 'fullHorizontalMullion' ? 'horizontal' : null;
    if (!axis) return false;

    const g = geom();
    const inner = getInner();
    const pointInMainGlass = !!glassAt(p);
    const pointInOpeningGlass = state.openings.some(opening => {
      const bounds = getOpeningGlassBounds(opening, inner);
      return bounds.w > 0 && bounds.h > 0 &&
        p.x >= bounds.x && p.x <= bounds.x + bounds.w &&
        p.y >= bounds.y && p.y <= bounds.y + bounds.h;
    });
    if (!pointInMainGlass && !pointInOpeningGlass) return false;

    const rawPos = axis === 'vertical'
      ? (p.x - g.x) / Math.max(1, g.fw)
      : (p.y - g.y) / Math.max(1, g.fh);
    const pos = snapGlobalMullionPosition(rawPos, axis === 'vertical' ? state.width : state.height);
    if (!Number.isFinite(pos) || pos <= 0.001 || pos >= 0.999) return true;

    const cells = getGlobalMullionCellsAtPosition(axis, pos, g, inner);
    if (!cells.length) return true;

    const mainList = axis === 'vertical' ? state.mullions : state.horizontalMullions;
    const mainOther = axis === 'vertical' ? state.horizontalMullions : state.mullions;
    const mainDimension = axis === 'vertical' ? state.width : state.height;
    const mainPlans = [];
    const childPlans = [];
    const mainWorking = mainList.slice();

    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i];
      const opening = [...state.openings].reverse().find(item => sameCell(item, cell));

      if (!opening) {
        if (hasPanelInCell(cell)) {
          showMessage('این مولین سراسری با پنل موجود در یکی از گریدها برخورد می‌کند؛ ابتدا پنل را حذف کنید.', 'error');
          return true;
        }
        const candidate = axis === 'vertical'
          ? { pos, topId: cell.topId, bottomId: cell.bottomId, globalMullion: true }
          : { pos, leftId: cell.leftId, rightId: cell.rightId, globalMullion: true };
        const duplicate = mainWorking.some(item =>
          Math.abs(Number(item.pos) - pos) <= 0.002 &&
          (axis === 'vertical'
            ? item.topId === candidate.topId && item.bottomId === candidate.bottomId
            : item.leftId === candidate.leftId && item.rightId === candidate.rightId)
        );
        if (duplicate) continue;
        const probe = { ...candidate, id: `global-main-probe-${i}` };
        if (!canInsertMullion(
          mainWorking, probe, axis, mainOther, mainDimension, 200
        )) {
          showMessage('محدودیت فاصله: فاصلهٔ مولین سراسری تا فریم یا مولین مجاور باید حداقل ۲۰۰ سانتی‌متر باشد.', 'error');
          return true;
        }
        mainWorking.push(probe);
        mainPlans.push(candidate);
        continue;
      }

      ensureOpeningChildren(opening);
      const childGrid = getOpeningChildGridBounds(opening, g, inner);
      const childBounds = getOpeningGlassBounds(opening, inner);
      const childPos = axis === 'vertical'
        ? (g.x + pos * g.fw - childGrid.x) / Math.max(1, childGrid.w)
        : (g.y + pos * g.fh - childGrid.y) / Math.max(1, childGrid.h);
      const childDimension = axis === 'vertical'
        ? childGrid.widthUnits
        : childGrid.heightUnits;
      if (!Number.isFinite(childPos) || childPos <= 0 || childPos >= 1 ||
          childPos * childDimension < 300 - 1e-7 ||
          (1 - childPos) * childDimension < 300 - 1e-7) {
        showMessage('فاصله مولین داخل فریم پنجره یا در باید از بالا و پایین/چپ و راست حداقل ۳۰۰ سانتی‌متر باشد.', 'error');
        return true;
      }
      if (globalMullionCrossesOpeningPanel(opening, axis, childPos)) {
        showMessage('این مولین سراسری با پنل داخل فریم پنجره یا در برخورد می‌کند؛ ابتدا پنل را جابه‌جا یا حذف کنید.', 'error');
        return true;
      }

      const childList = axis === 'vertical'
        ? opening.mullions
        : opening.horizontalMullions;
      if (childList.some(item => Math.abs(Number(item.pos) - childPos) <= 0.002)) continue;

      const childG = {
        x: childGrid.x, y: childGrid.y,
        fw: childGrid.w, fh: childGrid.h,
        t: 0, scale: g.scale || 1
      };
      const childInner = {
        x: childBounds.ox + childBounds.ft,
        y: childBounds.oy + childBounds.ft,
        w: Math.max(1, childBounds.ow - childBounds.ft * 2),
        h: Math.max(1, childBounds.oh - childBounds.ft * 2)
      };
      let childCanInsert = false;
      withOpeningChildState(opening, childG, childInner, () => {
        const list = axis === 'vertical' ? state.mullions : state.horizontalMullions;
        const other = axis === 'vertical' ? state.horizontalMullions : state.mullions;
        const probe = { id: `global-child-probe-${i}`, pos: childPos, fullSpan: true };
        childCanInsert = canInsertMullion(
          list, probe, axis, other, childDimension, 300
        );
      });
      if (!childCanInsert) {
        showMessage('داخل فریم پنجره یا در فضای کافی برای مولین سراسری وجود ندارد؛ حداقل فاصله مجاز ۳۰۰ سانتی‌متر است.', 'error');
        return true;
      }
      childPlans.push({ opening, childGrid, childG, childInner, childPos });
    }

    if (!mainPlans.length && !childPlans.length) {
      showMessage('در این موقعیت مولین سراسری از قبل وجود دارد.', 'warning');
      state.tool = 'select';
      state.previewMullion = null;
      canvas.style.cursor = 'default';
      draw();
      return true;
    }

    saveHistory();
    mainPlans.forEach(candidate => {
      mainList.push({ id: state.nextId++, ...candidate });
    });
    mainList.sort((a, b) => Number(a.pos) - Number(b.pos) || Number(a.id) - Number(b.id));
    // مولین سراسری در فریم‌های هندسی نیز باید در محل برخورد قطعه‌قطعه شود.
    if (mainPlans.length) splitFullSpanMullions();

    childPlans.forEach(plan => {
      withOpeningChildState(plan.opening, plan.childG, plan.childInner, () => {
        const list = axis === 'vertical' ? state.mullions : state.horizontalMullions;
        list.push({ id: state.nextId++, pos: plan.childPos, fullSpan: true, globalMullion: true });
        splitFullSpanMullions();
      });
    });

    state.selected = null;
    state.selectedPart = null;
    state.tool = 'select';
    state.previewMullion = null;
    canvas.style.cursor = 'default';
    draw();
    return true;
  }


  function drawGlobalMullionPreviewAt(p, tool) {
    const axis = tool === 'fullVerticalMullion' ? 'vertical' :
      tool === 'fullHorizontalMullion' ? 'horizontal' : null;
    if (!axis || !p) return;

    const mainG = geom();
    const mainInner = getInner();
    const rawPos = axis === 'vertical'
      ? (p.x - mainG.x) / Math.max(1, mainG.fw)
      : (p.y - mainG.y) / Math.max(1, mainG.fh);
    const pos = snapGlobalMullionPosition(rawPos, axis === 'vertical' ? state.width : state.height);
    if (!Number.isFinite(pos) || pos <= 0.001 || pos >= 0.999) return;

    const cells = getGlobalMullionCellsAtPosition(axis, pos, mainG, mainInner);
    if (!cells.length) return;

    ctx.save();
    ctx.strokeStyle = '#1672f9';
    ctx.fillStyle = 'rgba(22,114,249,.18)';
    ctx.lineWidth = 2;
    ctx.setLineDash([]);

    const drawSegment = (cell, targetG, targetInner, segmentPos, child = false) => {
      const scale = targetG.scale || 1;
      const mobileScale = getMobileDimensionScale(window.matchMedia('(max-width: 600px)').matches);
      const mw = Math.max(3, state.mullionWidth * scale *
        (child ? mobileScale : (targetG.profileScale || 1)));
      let x1, x2, y1, y2;
      if (axis === 'vertical') {
        const top = cell.topId == null ? null : state.horizontalMullions.find(item => item.id === cell.topId);
        const bottom = cell.bottomId == null ? null : state.horizontalMullions.find(item => item.id === cell.bottomId);
        const mx = targetG.x + segmentPos * targetG.fw;
        y1 = top ? targetG.y + Number(top.pos) * targetG.fh + mw / 2 : targetInner.y;
        y2 = bottom ? targetG.y + Number(bottom.pos) * targetG.fh - mw / 2 : targetInner.y + targetInner.h;
        const paint = () => {
          ctx.fillRect(mx - mw / 2, y1, mw, Math.max(0, y2 - y1));
          ctx.strokeRect(mx - mw / 2 + 1, y1 + 1, Math.max(0, mw - 2), Math.max(0, y2 - y1 - 2));
        };
        if (child) paint(); else withMainShapeClip(targetG, paint);
      } else {
        const left = cell.leftId == null ? null : state.mullions.find(item => item.id === cell.leftId);
        const right = cell.rightId == null ? null : state.mullions.find(item => item.id === cell.rightId);
        const my = targetG.y + segmentPos * targetG.fh;
        x1 = left ? targetG.x + Number(left.pos) * targetG.fw + mw / 2 : targetInner.x;
        x2 = right ? targetG.x + Number(right.pos) * targetG.fw - mw / 2 : targetInner.x + targetInner.w;
        const paint = () => {
          ctx.fillRect(x1, my - mw / 2, Math.max(0, x2 - x1), mw);
          ctx.strokeRect(x1 + 1, my - mw / 2 + 1, Math.max(0, x2 - x1 - 2), Math.max(0, mw - 2));
        };
        if (child) paint(); else withMainShapeClip(targetG, paint);
      }
    };

    cells.forEach(cell => {
      const opening = [...state.openings].reverse().find(item => sameCell(item, cell));
      if (!opening) {
        drawSegment(cell, mainG, mainInner, pos, false);
        return;
      }

      const childGrid = getOpeningChildGridBounds(opening, mainG, mainInner);
      const bounds = getOpeningGlassBounds(opening, mainInner);
      const childG = {
        x: childGrid.x, y: childGrid.y,
        fw: childGrid.w, fh: childGrid.h,
        t: 0, scale: mainG.scale || 1
      };
      const childInner = {
        x: bounds.ox + bounds.ft,
        y: bounds.oy + bounds.ft,
        w: Math.max(1, bounds.ow - bounds.ft * 2),
        h: Math.max(1, bounds.oh - bounds.ft * 2)
      };
      const childPos = axis === 'vertical'
        ? (mainG.x + pos * mainG.fw - childGrid.x) / Math.max(1, childGrid.w)
        : (mainG.y + pos * mainG.fh - childGrid.y) / Math.max(1, childGrid.h);
      if (!Number.isFinite(childPos) || childPos <= 0 || childPos >= 1) return;

      withOpeningChildState(opening, childG, childInner, () => {
        const childCells = getGlobalMullionCellsAtPosition(axis, childPos, childG, childInner);
        childCells.forEach(childCell => {
          drawSegment(childCell, childG, childInner, childPos, true);
        });
      });
    });

    const fontSize = Math.max(
      (mainG.w <= 600 ? 9 : 16) * getDimensionZoomScale(),
      state.dimensionFontSize * mainG.scale * getMobileDimensionScale(mainG.w <= 600)
    );
    ctx.strokeStyle = '#1672f9';
    ctx.fillStyle = '#1672f9';
    ctx.font = `${state.dimensionFontWeight} ${fontSize}px ${state.dimensionFontFamily}`;
    ctx.textBaseline = 'middle';
    if (axis === 'vertical') {
      const guideY = mainG.y + mainG.t / 2;
      const mx = mainG.x + pos * mainG.fw;
      ctx.beginPath();
      ctx.moveTo(mainG.x, guideY);
      ctx.lineTo(mainG.x + mainG.fw, guideY);
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillText(String(floorDimensionToFive(pos * Number(state.width || 0))),
        (mainInner.x + mx) / 2, mainG.y - 18);
      ctx.fillText(String(floorDimensionToFive((1 - pos) * Number(state.width || 0))),
        (mx + mainInner.x + mainInner.w) / 2, mainG.y - 18);
    } else {
      const guideX = mainG.x + mainG.fw - mainG.t / 2;
      const my = mainG.y + pos * mainG.fh;
      ctx.beginPath();
      ctx.moveTo(guideX, mainG.y);
      ctx.lineTo(guideX, mainG.y + mainG.fh);
      ctx.stroke();
      ctx.textAlign = 'left';
      drawRightDimensionNumber(floorDimensionToFive(pos * Number(state.height || 0)),
        guideX + 12, (mainInner.y + my) / 2);
      drawRightDimensionNumber(floorDimensionToFive((1 - pos) * Number(state.height || 0)),
        guideX + 12, (my + mainInner.y + mainInner.h) / 2);
    }
    ctx.restore();
  }

  function placeOpeningChildAt(p, tool) {
    const mainInner = getInner();
    for (let i = state.openings.length - 1; i >= 0; i--) {
      const opening = state.openings[i];
      const bounds = getOpeningGlassBounds(opening, mainInner);
      if (p.x < bounds.x || p.x > bounds.x + bounds.w ||
          p.y < bounds.y || p.y > bounds.y + bounds.h ||
          bounds.w <= 0 || bounds.h <= 0) continue;
      ensureOpeningChildren(opening);
      const mainG = geom();
      const childGrid = getOpeningChildGridBounds(opening, mainG, mainInner);
      const cell = getOpeningChildCell(opening, p, childGrid);
      const verticalTool = tool === 'mullion' || tool === 'fullVerticalMullion';
      const horizontalTool = tool === 'horizontalMullion' || tool === 'fullHorizontalMullion';
      const panelTool = tool === 'verticalPanel' || tool === 'horizontalPanel';
      if (!verticalTool && !horizontalTool && !panelTool) return false;
      let createdItemId = null;
      if (panelTool) {
        if (opening.panels.some(panel =>
          panel.leftId === cell.leftId && panel.rightId === cell.rightId &&
          panel.topId === cell.topId && panel.bottomId === cell.bottomId)) {
          showMessage('این قسمت قبلاً پنل دارد؛ امکان قرار دادن پنل دوم وجود ندارد.', 'error');
          return true;
        }
        saveHistory();
        createdItemId = state.nextId++;
        opening.panels.push({
          id: createdItemId, leftId: cell.leftId, rightId: cell.rightId,
          topId: cell.topId, bottomId: cell.bottomId,
          orientation: tool === 'verticalPanel' ? 'vertical' : 'horizontal',
          panelSize: 120, panelType: state.panelType, beadType: state.beadType
        });
      } else {
        const list = verticalTool ? opening.mullions : opening.horizontalMullions;
        const occupiedByPanel = opening.panels.some(panel =>
          panel.leftId === cell.leftId && panel.rightId === cell.rightId &&
          panel.topId === cell.topId && panel.bottomId === cell.bottomId);
        if (occupiedByPanel) {
          showMessage('این قسمت پنل دارد؛ امکان قرار دادن مولین وجود ندارد.', 'error');
          return true;
        }
        const low = verticalTool
          ? (cell.leftId == null ? 0 : list.find(m => m.id === cell.leftId)?.pos ?? 0)
          : (cell.topId == null ? 0 : list.find(m => m.id === cell.topId)?.pos ?? 0);
        const high = verticalTool
          ? (cell.rightId == null ? 1 : list.find(m => m.id === cell.rightId)?.pos ?? 1)
          : (cell.bottomId == null ? 1 : list.find(m => m.id === cell.bottomId)?.pos ?? 1);
        const count = Math.min(3, Math.max(1, Number(state.toolCount || 1)));
        const availableCm = verticalTool ? childGrid.widthUnits : childGrid.heightUnits;
        const minimumGap = 300 / Math.max(1, availableCm);
        const fullSpan = tool === 'fullVerticalMullion' || tool === 'fullHorizontalMullion';
        const requestedPos = verticalTool ? cell.x : cell.y;
        const hasRoom = fullSpan
          ? requestedPos - low >= minimumGap - 1e-7 && high - requestedPos >= minimumGap - 1e-7
          : (high - low) / (count + 1) >= minimumGap - 1e-7;
        if (!hasRoom) {
          showMessage('فاصله مولین داخل فریم پنجره یا در باید حداقل ۳۰۰ سانتی‌متر باشد.', 'error');
          return true;
        }
        saveHistory();
        for (let n = 1; n <= count; n++) {
          const item = {
            id: state.nextId++,
            pos: tool === 'fullVerticalMullion' || tool === 'fullHorizontalMullion'
              ? (verticalTool ? cell.x : cell.y)
              : low + (high - low) * n / (count + 1),
            ...(verticalTool
              ? { topId: tool === 'fullVerticalMullion' ? null : cell.topId,
                  bottomId: tool === 'fullVerticalMullion' ? null : cell.bottomId }
              : { leftId: tool === 'fullHorizontalMullion' ? null : cell.leftId,
                  rightId: tool === 'fullHorizontalMullion' ? null : cell.rightId }),
            ...((tool === 'fullVerticalMullion' || tool === 'fullHorizontalMullion')
              ? { fullSpan: true, globalMullion: true } : {})
          };
          list.push(item);
          createdItemId = item.id;
        }
        list.sort((a,b) => a.pos-b.pos);
      }
      if (panelTool) {
        const childIndex = opening.panels.findIndex(item => item.id === createdItemId);
        state.selected = { type: 'openingChildPanel', openingIndex: i, index: childIndex };
        state.selectedPart = null;
        state.panelHighlight = true;
      } else {
        const list = verticalTool ? opening.mullions : opening.horizontalMullions;
        const childIndex = list.findIndex(item => item.id === createdItemId);
        state.selected = {
          type: 'openingChildMullion',
          openingIndex: i,
          index: childIndex,
          axis: verticalTool ? 'vertical' : 'horizontal'
        };
        state.selectedPart = verticalTool ? 'mullion' : 'horizontalMullion';
        state.panelHighlight = false;
      }
      state.panelNeedsClick = false;
      state.tool = 'select';
      state.previewMullion = null;
      renderSettings();
      draw();
      return true;
    }
    return false;
  }

  function drawMullionBevelStrips(g, inner, options = {}) {
    const strokeOnly = options.strokeOnly === true;
    const ignoreOpeningOwnership = options.ignoreOpeningOwnership === true;
    const scale = g.scale || 1;
    const glassBorder = Math.max(1, state.glassBorder * scale * getMobileDimensionScale(window.matchMedia('(max-width: 600px)').matches));
    const mullionWidth = Math.max(3, state.mullionWidth * scale * getMobileDimensionScale(window.matchMedia('(max-width: 600px)').matches));
    const bevel = glassBorder;
    const shapeType = state.shape || 'rectangle';
    const isCurvedShape = shapeType === 'circle' || shapeType === 'ellipse' || shapeType === 'semicircle';
    const frameOutline = shapeType === 'rectangle'
      ? null
      : getShapeOutlinePoints(shapeType, g.x, g.y, g.fw, g.fh, Number(g.t) || 0);
    const glassOutline = shapeType === 'rectangle'
      ? null
      : getShapeOutlinePoints(shapeType, g.x, g.y, g.fw, g.fh,
          (Number(g.t) || 0) + glassBorder);
    function getShapeLineSpan(outline, axis, coordinate) {
      if (!outline || outline.length < 3) return null;
      const values = [];
      const vertical = axis === 'vertical';
      const epsilon = 1e-6;
      for (let i = 0; i < outline.length; i++) {
        const a = outline[i];
        const b = outline[(i + 1) % outline.length];
        const av = vertical ? a.x : a.y;
        const bv = vertical ? b.x : b.y;
        const ac = vertical ? a.y : a.x;
        const bc = vertical ? b.y : b.x;
        if (Math.abs(bv - av) <= epsilon) {
          if (Math.abs(coordinate - av) <= epsilon) values.push(ac, bc);
          continue;
        }
        const ratio = (coordinate - av) / (bv - av);
        if (ratio >= -epsilon && ratio <= 1 + epsilon) {
          values.push(ac + (bc - ac) * Math.max(0, Math.min(1, ratio)));
        }
      }
      values.sort((a, b) => a - b);
      const unique = values.filter((value, index) =>
        index === 0 || Math.abs(value - values[index - 1]) > 0.01
      );
      return unique.length >= 2 ? { first: unique[0], last: unique[unique.length - 1] } : null;
    }
    const drawBeveledStrip = (points, skipStrokeEdges = []) => {
      if (!points || points.length !== 4) return;
      ctx.save();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
      ctx.closePath();
      if (!strokeOnly) {
        ctx.fillStyle = '#fff';
        ctx.fill();
      }
      ctx.strokeStyle = '#111';
      ctx.lineWidth = Math.max(0.7, 0.7 * scale);
      if (!skipStrokeEdges.length) {
        ctx.stroke();
        ctx.restore();
        return;
      }
      ctx.beginPath();
      for (let i = 0; i < points.length; i++) {
        if (skipStrokeEdges.includes(i)) continue;
        const a = points[i];
        const b = points[(i + 1) % points.length];
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      }
      ctx.stroke();
      ctx.restore();
    };
    const openingOwnsVerticalEnd = (m, end) => !ignoreOpeningOwnership && state.openings.some(o =>
      (o.leftId === m.id || o.rightId === m.id) &&
      (end === 'top' ? o.topId == null : o.bottomId == null)
    );
    const openingOwnsVerticalSide = (m, end, side) => !ignoreOpeningOwnership && state.openings.some(o =>
      (side === 'left' ? o.rightId === m.id : o.leftId === m.id) &&
      (end === 'top' ? o.topId == null : o.bottomId == null)
    );
    const openingOwnsHorizontalEnd = (m, end) => !ignoreOpeningOwnership && state.openings.some(o =>
      (o.topId === m.id || o.bottomId === m.id) &&
      (end === 'left' ? o.leftId == null : o.rightId == null)
    );
      state.mullions.forEach(m => {
        const range = getMullionRange(m, 'vertical');
        const mx = g.x + m.pos * g.fw;
        const topJoin = state.horizontalMullions.find(v => v.id === m.topId);
        const bottomJoin = state.horizontalMullions.find(v => v.id === m.bottomId);
        const shapeSpan = getShapeLineSpan(frameOutline, 'vertical', mx);
        const y1 = topJoin
          ? g.y + topJoin.pos * g.fh + mullionWidth / 2
          : Math.max(inner.y + range.first * inner.h, shapeSpan?.first ?? -Infinity);
        const y2 = bottomJoin
          ? g.y + bottomJoin.pos * g.fh - mullionWidth / 2
          : Math.min(inner.y + range.last * inner.h, shapeSpan?.last ?? Infinity);
        if (y2 <= y1) return;
        const leftEdge = mx - mullionWidth / 2;
        const rightEdge = mx + mullionWidth / 2;
        const cuts = [y1, y2];
        state.horizontalMullions.forEach(hm => {
          const hr = getMullionRange(hm, 'horizontal');
          if (m.pos < hr.first - 1e-6 || m.pos > hr.last + 1e-6) return;
          const cy = g.y + hm.pos * g.fh;
          const half = mullionWidth / 2;
          const a = Math.max(y1, cy - half), b = Math.min(y2, cy + half);
          if (b > a) cuts.push(a, b);
        });
        cuts.sort((a, b) => a - b);
        const intervals = [];
        for (let i = 0; i < cuts.length - 1; i++) {
          const a = cuts[i], b = cuts[i + 1];
          if (b - a < 0.5) continue;
          const mid = (a + b) / 2;
          const covered = state.horizontalMullions.some(hm => {
            const hr = getMullionRange(hm, 'horizontal');
            const cy = g.y + hm.pos * g.fh;
            return m.pos >= hr.first - 1e-6 && m.pos <= hr.last + 1e-6 && Math.abs(mid - cy) < mullionWidth / 2;
          });
          if (!covered) intervals.push([a, b]);
        }
        intervals.forEach(([a, b]) => {
          const bevelEnd = Math.min(bevel, (b - a) / 2);
          if (bevelEnd <= 0) return;
          const bevelDepth = bevelEnd;
          const topAtFrame = !!frameOutline && !topJoin &&
            Math.abs(y1 - (shapeSpan?.first ?? Infinity)) < 0.75 && Math.abs(a - y1) < 0.5;
          const bottomAtFrame = !!frameOutline && !bottomJoin &&
            Math.abs(y2 - (shapeSpan?.last ?? -Infinity)) < 0.75 && Math.abs(b - y2) < 0.5;
          const bottomUsesProfile = bottomAtFrame;

          const leftTopInnerSpan = topAtFrame ? getShapeLineSpan(frameOutline, 'vertical', leftEdge) : null;
          const leftTopOuterSpan = topAtFrame ? getShapeLineSpan(glassOutline, 'vertical', leftEdge - bevelDepth) : null;
          const rightTopInnerSpan = topAtFrame ? getShapeLineSpan(frameOutline, 'vertical', rightEdge) : null;
          const rightTopOuterSpan = topAtFrame ? getShapeLineSpan(glassOutline, 'vertical', rightEdge + bevelDepth) : null;
          const leftBottomInnerSpan = bottomUsesProfile ? getShapeLineSpan(frameOutline, 'vertical', leftEdge) : null;
          const leftBottomOuterSpan = bottomUsesProfile ? getShapeLineSpan(glassOutline, 'vertical', leftEdge - bevelDepth) : null;
          const rightBottomInnerSpan = bottomUsesProfile ? getShapeLineSpan(frameOutline, 'vertical', rightEdge) : null;
          const rightBottomOuterSpan = bottomUsesProfile ? getShapeLineSpan(glassOutline, 'vertical', rightEdge + bevelDepth) : null;

          const leftTopInner = leftTopInnerSpan?.first ?? a;
          const leftTopOuter = leftTopOuterSpan?.first ?? (a + bevelEnd);
          const rightTopInner = rightTopInnerSpan?.first ?? a;
          const rightTopOuter = rightTopOuterSpan?.first ?? (a + bevelEnd);
          const leftBottomInner = leftBottomInnerSpan?.last ?? b;
          const leftBottomOuter = leftBottomOuterSpan?.last ?? (b - bevelEnd);
          const rightBottomInner = rightBottomInnerSpan?.last ?? b;
          const rightBottomOuter = rightBottomOuterSpan?.last ?? (b - bevelEnd);

          const ownsVerticalSide = (end, side) => isCurvedShape
            ? openingOwnsVerticalSide(m, end, side)
            : openingOwnsVerticalEnd(m, end);
          const skipLeftTopMiter = topAtFrame && ownsVerticalSide('top', 'left');
          const skipRightTopMiter = topAtFrame && ownsVerticalSide('top', 'right');
          const skipLeftBottomMiter = bottomAtFrame && ownsVerticalSide('bottom', 'left');
          const skipRightBottomMiter = bottomAtFrame && ownsVerticalSide('bottom', 'right');
          const skippedLeftVerticalEdges = isCurvedShape
            ? [0, 2]
            : [
                ...(skipLeftTopMiter ? [0] : []),
                ...(skipLeftBottomMiter ? [2] : [])
              ];
          const skippedRightVerticalEdges = isCurvedShape
            ? [0, 2]
            : [
                ...(skipRightTopMiter ? [0] : []),
                ...(skipRightBottomMiter ? [2] : [])
              ];
          drawBeveledStrip([
            { x: leftEdge - bevelDepth, y: leftTopOuter },
            { x: leftEdge, y: leftTopInner },
            { x: leftEdge, y: leftBottomInner },
            { x: leftEdge - bevelDepth, y: leftBottomOuter }
          ], skippedLeftVerticalEdges);
          drawBeveledStrip([
            { x: rightEdge, y: rightTopInner },
            { x: rightEdge + bevelDepth, y: rightTopOuter },
            { x: rightEdge + bevelDepth, y: rightBottomOuter },
            { x: rightEdge, y: rightBottomInner }
          ], skippedRightVerticalEdges);
        });
      });
      state.horizontalMullions.forEach(m => {
        const range = getMullionRange(m, 'horizontal');
        const my = g.y + m.pos * g.fh;
        const leftJoin = state.mullions.find(v => v.id === m.leftId);
        const rightJoin = state.mullions.find(v => v.id === m.rightId);
        const shapeSpan = getShapeLineSpan(frameOutline, 'horizontal', my);
        const x1 = leftJoin
          ? g.x + leftJoin.pos * g.fw + mullionWidth / 2
          : Math.max(inner.x + range.first * inner.w, shapeSpan?.first ?? -Infinity);
        const x2 = rightJoin
          ? g.x + rightJoin.pos * g.fw - mullionWidth / 2
          : Math.min(inner.x + range.last * inner.w, shapeSpan?.last ?? Infinity);
        if (x2 <= x1) return;
        const topEdge = my - mullionWidth / 2;
        const bottomEdge = my + mullionWidth / 2;
        const cuts = [x1, x2];
        state.mullions.forEach(vm => {
          const vr = getMullionRange(vm, 'vertical');
          if (m.pos < vr.first - 1e-6 || m.pos > vr.last + 1e-6) return;
          const cx = g.x + vm.pos * g.fw;
          const half = mullionWidth / 2;
          const a = Math.max(x1, cx - half), b = Math.min(x2, cx + half);
          if (b > a) cuts.push(a, b);
        });
        cuts.sort((a, b) => a - b);
        for (let i = 0; i < cuts.length - 1; i++) {
          const a = cuts[i], b = cuts[i + 1];
          if (b - a < 0.5) continue;
          const mid = (a + b) / 2;
          const covered = state.mullions.some(vm => {
            const vr = getMullionRange(vm, 'vertical');
            const cx = g.x + vm.pos * g.fw;
            return m.pos >= vr.first - 1e-6 && m.pos <= vr.last + 1e-6 && Math.abs(mid - cx) < mullionWidth / 2;
          });
          if (covered) continue;
          const bevelEnd = Math.min(bevel, (b - a) / 2);
          if (bevelEnd <= 0) continue;
          const bevelDepth = bevelEnd;
          const leftAtFrame = !!frameOutline && !leftJoin &&
            Math.abs(x1 - (shapeSpan?.first ?? Infinity)) < 0.75 && Math.abs(a - x1) < 0.5;
          const rightAtFrame = !!frameOutline && !rightJoin &&
            Math.abs(x2 - (shapeSpan?.last ?? -Infinity)) < 0.75 && Math.abs(b - x2) < 0.5;

          const topLeftInnerSpan = leftAtFrame ? getShapeLineSpan(frameOutline, 'horizontal', topEdge) : null;
          const topLeftOuterSpan = leftAtFrame ? getShapeLineSpan(glassOutline, 'horizontal', topEdge - bevelDepth) : null;
          const topRightInnerSpan = rightAtFrame ? getShapeLineSpan(frameOutline, 'horizontal', topEdge) : null;
          const topRightOuterSpan = rightAtFrame ? getShapeLineSpan(glassOutline, 'horizontal', topEdge - bevelDepth) : null;
          const bottomLeftInnerSpan = leftAtFrame ? getShapeLineSpan(frameOutline, 'horizontal', bottomEdge) : null;
          const bottomLeftOuterSpan = leftAtFrame ? getShapeLineSpan(glassOutline, 'horizontal', bottomEdge + bevelDepth) : null;
          const bottomRightInnerSpan = rightAtFrame ? getShapeLineSpan(frameOutline, 'horizontal', bottomEdge) : null;
          const bottomRightOuterSpan = rightAtFrame ? getShapeLineSpan(glassOutline, 'horizontal', bottomEdge + bevelDepth) : null;

          const topLeftInner = topLeftInnerSpan?.first ?? a;
          const topLeftOuter = topLeftOuterSpan?.first ?? (a + bevelEnd);
          const topRightInner = topRightInnerSpan?.last ?? b;
          const topRightOuter = topRightOuterSpan?.last ?? (b - bevelEnd);
          const bottomLeftInner = bottomLeftInnerSpan?.first ?? a;
          const bottomLeftOuter = bottomLeftOuterSpan?.first ?? (a + bevelEnd);
          const bottomRightInner = bottomRightInnerSpan?.last ?? b;
          const bottomRightOuter = bottomRightOuterSpan?.last ?? (b - bevelEnd);

          const skipLeftMiter = leftAtFrame && openingOwnsHorizontalEnd(m, 'left');
          const skipRightMiter = rightAtFrame && openingOwnsHorizontalEnd(m, 'right');
          const skippedHorizontalEdges = isCurvedShape
            ? [0, 2]
            : [
                ...(skipLeftMiter ? [0] : []),
                ...(skipRightMiter ? [2] : [])
              ];
          drawBeveledStrip([
            { x: topLeftOuter, y: topEdge - bevelDepth },
            { x: topLeftInner, y: topEdge },
            { x: topRightInner, y: topEdge },
            { x: topRightOuter, y: topEdge - bevelDepth }
          ], skippedHorizontalEdges);
          drawBeveledStrip([
            { x: bottomLeftInner, y: bottomEdge },
            { x: bottomLeftOuter, y: bottomEdge + bevelDepth },
            { x: bottomRightOuter, y: bottomEdge + bevelDepth },
            { x: bottomRightInner, y: bottomEdge }
          ], skippedHorizontalEdges);
        }
      });
  }

  function redrawMainMullionBevelEdgesAtOpeningBorders(g, inner) {
    const type = state.shape || 'rectangle';
    if (type === 'rectangle' || !state.openings?.length) return;

    const frameInner = cleanClippedPolygon(getShapeOutlinePoints(
      type, g.x, g.y, g.fw, g.fh, Number(g.t) || 0
    ));
    if (frameInner.length < 3) return;

    const cutouts = [];
    for (const opening of state.openings) {
      const bounds = getOpeningBounds(opening, inner);
      let ox = bounds.x;
      let oy = bounds.y;
      let ow = bounds.w;
      let oh = bounds.h;
      const ft = Math.max(1, state.sashFrame * (opening.isDoor ? 1.45 : 1) *
        (g.scale || 1) * getMobileDimensionScale(window.matchMedia('(max-width: 600px)').matches));
      const overlap = Math.min(3, ft * 0.15);
      if (!bounds.leftM) { ox -= overlap; ow += overlap; }
      if (!bounds.rightM) ow += overlap;
      if (!bounds.topM) { oy -= overlap; oh += overlap; }
      if (!bounds.bottomM) oh += overlap;

      const clipBounds = getOpeningShapeClipBounds(opening, ox, oy, ow, oh, {
        x: g.x, y: g.y, fw: g.fw, fh: g.fh
      });
      const cutout = cleanClippedPolygon(clipPolygonToRect(
        frameInner,
        clipBounds.left, clipBounds.top,
        clipBounds.right, clipBounds.bottom
      ));
      if (cutout.length >= 3) cutouts.push(cutout);
    }
    if (!cutouts.length) return;

    ctx.save();
    ctx.beginPath();
    const appendPolygon = points => {
      if (!points || points.length < 3) return;
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
      ctx.closePath();
    };
    appendPolygon(frameInner);
    cutouts.forEach(appendPolygon);
    ctx.clip('evenodd');

    drawMullionBevelStrips(g, inner, {
      strokeOnly: true,
      ignoreOpeningOwnership: true
    });
    ctx.restore();
  }

  function drawCurvedMullionMiterJoins(g, inner) {
    const type = state.shape || 'rectangle';
    if (type !== 'circle' && type !== 'ellipse' && type !== 'semicircle') return;

    const scale = g.scale || 1;
    const glassBorder = Math.max(1, state.glassBorder * scale * getMobileDimensionScale(window.matchMedia('(max-width: 600px)').matches));
    const mullionWidth = Math.max(3, state.mullionWidth * scale * getMobileDimensionScale(window.matchMedia('(max-width: 600px)').matches));
    const frameOutline = getShapeOutlinePoints(type, g.x, g.y, g.fw, g.fh, Number(g.t) || 0);
    const glassOutline = getShapeOutlinePoints(type, g.x, g.y, g.fw, g.fh,
      (Number(g.t) || 0) + glassBorder);
    if (!frameOutline || frameOutline.length < 3 || !glassOutline || glassOutline.length < 3) return;

    function getSpan(outline, axis, coordinate) {
      const values = [];
      const vertical = axis === 'vertical';
      const epsilon = 1e-6;
      for (let i = 0; i < outline.length; i++) {
        const a = outline[i];
        const b = outline[(i + 1) % outline.length];
        const av = vertical ? a.x : a.y;
        const bv = vertical ? b.x : b.y;
        const ac = vertical ? a.y : a.x;
        const bc = vertical ? b.y : b.x;
        if (Math.abs(bv - av) <= epsilon) {
          if (Math.abs(coordinate - av) <= epsilon) values.push(ac, bc);
          continue;
        }
        const ratio = (coordinate - av) / (bv - av);
        if (ratio >= -epsilon && ratio <= 1 + epsilon) {
          values.push(ac + (bc - ac) * Math.max(0, Math.min(1, ratio)));
        }
      }
      values.sort((a, b) => a - b);
      const unique = values.filter((value, index) =>
        index === 0 || Math.abs(value - values[index - 1]) > 0.01
      );
      return unique.length >= 2 ? { first: unique[0], last: unique[unique.length - 1] } : null;
    }

    const joins = [];
    const joinKeys = new Set();
    const addJoin = (a, b) => {
      if (!a || !b || !Number.isFinite(a.x) || !Number.isFinite(a.y) ||
          !Number.isFinite(b.x) || !Number.isFinite(b.y) ||
          Math.hypot(b.x - a.x, b.y - a.y) < 0.25) return;
      const p1 = `${Math.round(a.x * 4)},${Math.round(a.y * 4)}`;
      const p2 = `${Math.round(b.x * 4)},${Math.round(b.y * 4)}`;
      const key = p1 < p2 ? `${p1}|${p2}` : `${p2}|${p1}`;
      if (joinKeys.has(key)) return;
      joinKeys.add(key);
      joins.push([a, b]);
    };
    const openingOwnsVerticalEnd = (m, end) => state.openings.some(o =>
      (o.leftId === m.id || o.rightId === m.id) &&
      (end === 'top' ? o.topId == null : o.bottomId == null)
    );
    const openingOwnsVerticalSide = (m, end, side) => state.openings.some(o =>
      (side === 'left' ? o.rightId === m.id : o.leftId === m.id) &&
      (end === 'top' ? o.topId == null : o.bottomId == null)
    );
    const openingOwnsHorizontalEnd = (m, end) => state.openings.some(o =>
      (o.topId === m.id || o.bottomId === m.id) &&
      (end === 'left' ? o.leftId == null : o.rightId == null)
    );

    state.mullions.forEach(m => {
      const range = getMullionRange(m, 'vertical');
      const mx = g.x + m.pos * g.fw;
      const topJoin = state.horizontalMullions.find(h => h.id === m.topId);
      const bottomJoin = state.horizontalMullions.find(h => h.id === m.bottomId);
      const centerSpan = getSpan(frameOutline, 'vertical', mx);
      if (!centerSpan) return;
      const y1 = topJoin
        ? g.y + topJoin.pos * g.fh + mullionWidth / 2
        : Math.max(inner.y + range.first * inner.h, centerSpan.first);
      const y2 = bottomJoin
        ? g.y + bottomJoin.pos * g.fh - mullionWidth / 2
        : Math.min(inner.y + range.last * inner.h, centerSpan.last);
      if (y2 <= y1) return;

      const leftEdge = mx - mullionWidth / 2;
      const rightEdge = mx + mullionWidth / 2;
      const depth = Math.min(glassBorder, (y2 - y1) / 2);
      if (depth <= 0) return;

      const topAtFrame = !topJoin && Math.abs(y1 - centerSpan.first) < 0.75;
      if (topAtFrame) {
        const leftInner = getSpan(frameOutline, 'vertical', leftEdge);
        const leftOuter = getSpan(glassOutline, 'vertical', leftEdge - depth);
        const rightInner = getSpan(frameOutline, 'vertical', rightEdge);
        const rightOuter = getSpan(glassOutline, 'vertical', rightEdge + depth);
        if (!openingOwnsVerticalSide(m, 'top', 'left') && leftInner && leftOuter) addJoin(
          { x: leftEdge - depth, y: leftOuter.first },
          { x: leftEdge, y: leftInner.first }
        );
        if (!openingOwnsVerticalSide(m, 'top', 'right') && rightInner && rightOuter) addJoin(
          { x: rightEdge, y: rightInner.first },
          { x: rightEdge + depth, y: rightOuter.first }
        );
      }

      const bottomAtFrame = !bottomJoin && Math.abs(y2 - centerSpan.last) < 0.75;
      if (bottomAtFrame) {
        const leftInner = getSpan(frameOutline, 'vertical', leftEdge);
        const leftOuter = getSpan(glassOutline, 'vertical', leftEdge - depth);
        const rightInner = getSpan(frameOutline, 'vertical', rightEdge);
        const rightOuter = getSpan(glassOutline, 'vertical', rightEdge + depth);
        if (!openingOwnsVerticalSide(m, 'bottom', 'left') && leftInner && leftOuter) addJoin(
          { x: leftEdge, y: leftInner.last },
          { x: leftEdge - depth, y: leftOuter.last }
        );
        if (!openingOwnsVerticalSide(m, 'bottom', 'right') && rightInner && rightOuter) addJoin(
          { x: rightEdge + depth, y: rightOuter.last },
          { x: rightEdge, y: rightInner.last }
        );
      }
    });

    state.horizontalMullions.forEach(m => {
      const range = getMullionRange(m, 'horizontal');
      const my = g.y + m.pos * g.fh;
      const leftJoin = state.mullions.find(v => v.id === m.leftId);
      const rightJoin = state.mullions.find(v => v.id === m.rightId);
      const centerSpan = getSpan(frameOutline, 'horizontal', my);
      if (!centerSpan) return;
      const x1 = leftJoin
        ? g.x + leftJoin.pos * g.fw + mullionWidth / 2
        : Math.max(inner.x + range.first * inner.w, centerSpan.first);
      const x2 = rightJoin
        ? g.x + rightJoin.pos * g.fw - mullionWidth / 2
        : Math.min(inner.x + range.last * inner.w, centerSpan.last);
      if (x2 <= x1) return;

      const topEdge = my - mullionWidth / 2;
      const bottomEdge = my + mullionWidth / 2;
      const depth = Math.min(glassBorder, (x2 - x1) / 2);
      if (depth <= 0) return;

      const leftAtFrame = !leftJoin && Math.abs(x1 - centerSpan.first) < 0.75;
      if (leftAtFrame && !openingOwnsHorizontalEnd(m, 'left')) {
        const topInner = getSpan(frameOutline, 'horizontal', topEdge);
        const topOuter = getSpan(glassOutline, 'horizontal', topEdge - depth);
        const bottomInner = getSpan(frameOutline, 'horizontal', bottomEdge);
        const bottomOuter = getSpan(glassOutline, 'horizontal', bottomEdge + depth);
        if (topInner && topOuter) addJoin(
          { x: topOuter.first, y: topEdge - depth },
          { x: topInner.first, y: topEdge }
        );
        if (bottomInner && bottomOuter) addJoin(
          { x: bottomInner.first, y: bottomEdge },
          { x: bottomOuter.first, y: bottomEdge + depth }
        );
      }

      const rightAtFrame = !rightJoin && Math.abs(x2 - centerSpan.last) < 0.75;
      if (rightAtFrame && !openingOwnsHorizontalEnd(m, 'right')) {
        const topInner = getSpan(frameOutline, 'horizontal', topEdge);
        const topOuter = getSpan(glassOutline, 'horizontal', topEdge - depth);
        const bottomInner = getSpan(frameOutline, 'horizontal', bottomEdge);
        const bottomOuter = getSpan(glassOutline, 'horizontal', bottomEdge + depth);
        if (topInner && topOuter) addJoin(
          { x: topInner.last, y: topEdge },
          { x: topOuter.last, y: topEdge - depth }
        );
        if (bottomInner && bottomOuter) addJoin(
          { x: bottomOuter.last, y: bottomEdge + depth },
          { x: bottomInner.last, y: bottomEdge }
        );
      }
    });

    if (!joins.length) return;
    ctx.save();
    ctx.strokeStyle = '#111';
    ctx.lineWidth = Math.max(0.7, 0.7 * scale);
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';
    ctx.setLineDash([]);
    ctx.beginPath();
    joins.forEach(([a, b]) => {
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    });
    ctx.stroke();
    ctx.restore();
  }

  function rekoubEdges(g) {
    const p = state.frameRekoubPositions || {};
    const size = state.frameRekoub === 'رکوب 40' ? 40 : state.frameRekoub === 'رکوب 60' ? 60 : 0;
    const t = size ? Math.max(1, size * (g.scale || 1) * (g.profileScale || 1)) : 0;
    return { right: p.right ? t : 0, left: p.left ? t : 0,
      top: p.top ? t : 0, bottom: p.bottom ? t : 0 };
  }
  function drawRekoub(g) {
    const r = rekoubEdges(g);
    if (!Object.values(r).some(Boolean)) return;
    const { x, y, fw, fh } = g;
    ctx.save();
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 1;
    const corners = [
      [x-r.left,y-r.top], [x+fw+r.right,y-r.top],
      [x+fw+r.right,y+fh+r.bottom], [x-r.left,y+fh+r.bottom]
    ];
    const inner = [[x,y],[x+fw,y],[x+fw,y+fh],[x,y+fh]];
    const enabled = [r.top,r.right,r.bottom,r.left];
    enabled.forEach((v,i) => {
      if (!v) return;
      const j=(i+1)%4;
      ctx.beginPath(); ctx.moveTo(...corners[i]); ctx.lineTo(...corners[j]);
      ctx.lineTo(...inner[j]); ctx.lineTo(...inner[i]); ctx.closePath();
      ctx.fill(); ctx.stroke();
    });
    ctx.restore();
  }
  function drawWindow(g, inner, options = {}) {
    normalizeOpeningChildrenForFrame(g, inner);
    const { x, y, fw, fh, t } = g;
    const type = state.shape || 'rectangle';
    const scale = g.scale || 1;
    const glassBorder = Math.max(1, state.glassBorder * scale * getMobileDimensionScale(window.matchMedia('(max-width: 600px)').matches));
    const mullionWidth = Math.max(3, state.mullionWidth * scale * getMobileDimensionScale(window.matchMedia('(max-width: 600px)').matches));
    const isRectangle = type === 'rectangle';
    if (isRectangle && !options.skipFrameBase) drawRekoub(g);
    ctx.save();
    ctx.lineJoin = 'miter';
    ctx.lineCap = 'butt';
    if (!options.skipFrameBase && isRectangle) {
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 1;
      ctx.fillRect(x, y, fw, fh);
      ctx.strokeRect(x, y, fw, fh);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + t, y + t);
      ctx.moveTo(x + fw, y);
      ctx.lineTo(x + fw - t, y + t);
      ctx.moveTo(x, y + fh);
      ctx.lineTo(x + t, y + fh - t);
      ctx.moveTo(x + fw, y + fh);
      ctx.lineTo(x + fw - t, y + fh - t);
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = '#111';
      ctx.fillRect(inner.x, inner.y, inner.w, inner.h);
      ctx.strokeRect(inner.x, inner.y, inner.w, inner.h);
      ctx.beginPath();
      ctx.moveTo(inner.x, inner.y);
      ctx.lineTo(inner.x + glassBorder, inner.y + glassBorder);
      ctx.moveTo(inner.x + inner.w, inner.y);
      ctx.lineTo(inner.x + inner.w - glassBorder, inner.y + glassBorder);
      ctx.moveTo(inner.x, inner.y + inner.h);
      ctx.lineTo(inner.x + glassBorder, inner.y + inner.h - glassBorder);
      ctx.moveTo(inner.x + inner.w, inner.y + inner.h);
      ctx.lineTo(inner.x + inner.w - glassBorder, inner.y + inner.h - glassBorder);
      ctx.stroke();
      const glassX = inner.x + glassBorder;
      const glassY = inner.y + glassBorder;
      const glassW = Math.max(0, inner.w - glassBorder * 2);
      const glassH = Math.max(0, inner.h - glassBorder * 2);

      ctx.fillStyle = state.glassColor || '#8bd9f7';
      ctx.fillRect(glassX, glassY, glassW, glassH);
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 0.7;
      ctx.strokeRect(glassX, glassY, glassW, glassH);
      if (state.selectedPart === 'glass' && state.selected?.type !== 'opening') {
        ctx.save();
        ctx.fillStyle = 'rgba(22,114,249,.18)';
        ctx.strokeStyle = '#1672f9';
        ctx.lineWidth = 2;
        ctx.fillRect(glassX, glassY, glassW, glassH);
        ctx.strokeRect(glassX, glassY, glassW, glassH);
        ctx.restore();
      }
      if (state.selectedPart === 'frame') {
        ctx.save();
        ctx.fillStyle = 'rgba(22,114,249,.18)';
        ctx.strokeStyle = '#1672f9';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.rect(x, y, fw, fh);
        ctx.rect(inner.x, inner.y, inner.w, inner.h);
        ctx.fill('evenodd');
        ctx.strokeRect(x, y, fw, fh);
        ctx.strokeRect(inner.x, inner.y, inner.w, inner.h);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + t, y + t);
        ctx.moveTo(x + fw, y);
        ctx.lineTo(x + fw - t, y + t);
        ctx.moveTo(x, y + fh);
        ctx.lineTo(x + t, y + fh - t);
        ctx.moveTo(x + fw, y + fh);
        ctx.lineTo(x + fw - t, y + fh - t);
        ctx.stroke();
        ctx.restore();
      }
    } else if (!options.skipFrameBase) {
      traceShape(type, x, y, fw, fh);
      ctx.fillStyle = '#fff';
      ctx.fill();
      ctx.strokeStyle = state.selectedPart === 'frame' ? '#1672f9' : '#111';
      ctx.lineWidth = state.selectedPart === 'frame' ? 2 : 1;
      ctx.stroke();
      traceShape(type, x, y, fw, fh, t);
      ctx.fillStyle = '#fff';
      ctx.fill();
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      drawCustomGlass(g, inner, glassBorder, mullionWidth);
      if (type !== 'circle' && type !== 'ellipse') {
        const outer = getShapeOutlinePoints(type, x, y, fw, fh, 0);
        const frameInner = getShapeOutlinePoints(type, x, y, fw, fh, t);
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 1;
        drawShapeFrameBandJoins(type, outer, frameInner);
        const glassOuter = frameInner;
        const glassInner = getShapeOutlinePoints(type, x, y, fw, fh, t + glassBorder);
        drawShapeFrameBandJoins(type, glassOuter, glassInner);
      }
    }
    drawMullionBevelStrips(g, inner);

    if (!isRectangle) {
      ctx.save();
      traceShape(type, x, y, fw, fh, t);
      ctx.clip();
    }
    drawMullions(g, inner);
    drawPanels(g, inner);
    if (state.drag?.type === 'panel') {
      drawPanelBluePreviewAt(state.drag.current, g, inner,
        state.panels[state.drag.index]?.orientation,
        state.panels[state.drag.index]?.panelSize || 120);
    } else if (state.previewMullion && !isPointInsideOpening(state.previewMullion) &&
      (state.tool === 'verticalPanel' || state.tool === 'horizontalPanel')) {
      drawPanelBluePreviewAt(state.previewMullion, g, inner,
        state.tool === 'verticalPanel' ? 'vertical' : 'horizontal', 120);
    }
    if (!isRectangle) ctx.restore();
    drawCurvedMullionMiterJoins(g, inner);
    function drawShapedOpening(o, i, ox, oy, ow, oh, ft, isDragging) {
      const sashOverlap = Math.max(2.5, ft * 0.22);
      const outerShape = getShapeOutlinePoints(type, x, y, fw, fh, t - sashOverlap);
      const openingClipBounds = getOpeningShapeClipBounds(o, ox, oy, ow, oh, { x, y, fw, fh });
      const outer = cleanClippedPolygon(
        clipPolygonToRect(outerShape,
          openingClipBounds.left, openingClipBounds.top,
          openingClipBounds.right, openingClipBounds.bottom)
      );
      if (outer.length < 3) return;
      let sashInner;
      let glassPoly;
      let glassClipBounds = openingClipBounds;
      if (type === 'semicircle') {
        const sashInset = Math.max(0, Number(t) - sashOverlap + ft);
        const glassInset = sashInset + glassBorder;
        const sashClipBounds = getInsetOpeningShapeClipBounds(o, openingClipBounds, ft);
        glassClipBounds = getInsetOpeningShapeClipBounds(o, openingClipBounds, ft + glassBorder);
        const sashShape = getShapeOutlinePoints(type, x, y, fw, fh, sashInset);
        const glassShape = getShapeOutlinePoints(type, x, y, fw, fh, glassInset);
        sashInner = cleanClippedPolygon(
          clipPolygonToRect(sashShape,
            sashClipBounds.left, sashClipBounds.top,
            sashClipBounds.right, sashClipBounds.bottom)
        );
        glassPoly = cleanClippedPolygon(
          clipPolygonToRect(glassShape,
            glassClipBounds.left, glassClipBounds.top,
            glassClipBounds.right, glassClipBounds.bottom)
        );
      } else {
        sashInner = getInsetPoints(outer, ft);
        glassPoly = getInsetPoints(outer, ft + glassBorder);
      }
      if (sashInner.length < 3 || glassPoly.length < 3) return;
      const bounds = points => ({
        x: Math.min(...points.map(p => p.x)), y: Math.min(...points.map(p => p.y)),
        w: Math.max(...points.map(p => p.x)) - Math.min(...points.map(p => p.x)),
        h: Math.max(...points.map(p => p.y)) - Math.min(...points.map(p => p.y))
      });
      const glassBounds = bounds(glassPoly);
      ctx.save();
      if (canvasPolygonPath(outer)) {
        ctx.fillStyle = '#fff';
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 1;
        ctx.fill();
        ctx.stroke();
      }
      if (canvasPolygonPath(sashInner)) {
        ctx.fillStyle = '#fff';
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 1;
        ctx.fill();
        ctx.stroke();
      }
      if (canvasPolygonPath(glassPoly)) {
        ctx.fillStyle = state.glassColor || '#8bd9f7';
        ctx.fill();
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      if ((state.selectedPart === 'glass' || state.selectedPart === 'openingGlass') && state.selected?.index === i && state.selected.type === 'opening') {
        if (canvasPolygonPath(glassPoly)) {
          ctx.fillStyle = 'rgba(22,114,249,.22)'; ctx.fill();
          ctx.strokeStyle = '#1672f9'; ctx.lineWidth = 2; ctx.stroke();
        }
      }
      drawOpeningGlassLabels(
        glassBounds.x, glassBounds.y, glassBounds.w, glassBounds.h, o,
        () => canvasPolygonPath(glassPoly)
      );
      if (state.selectedPart === 'openingFrame' && state.selected?.index === i && state.selected.type === 'opening') {
        ctx.save();
        if (canvasPolygonPath(outer)) { ctx.fillStyle = 'rgba(22,114,249,.18)'; ctx.fill(); }
        if (canvasPolygonPath(outer)) { ctx.strokeStyle = '#1672f9'; ctx.lineWidth = 1.5; ctx.stroke(); }
        if (canvasPolygonPath(sashInner)) { ctx.strokeStyle = '#1672f9'; ctx.lineWidth = 1.5; ctx.stroke(); }
        ctx.restore();
      }
      if (!o.fixed || o.openingType === 'french-simple') {
        ctx.save();
        if (canvasPolygonPath(glassPoly)) ctx.clip();
        drawOpeningLines(
          glassBounds.x, glassBounds.y, glassBounds.w, glassBounds.h,
          o.type || 'normal', o.direction,
          ox, oy, ow, oh, ft,
          o.openingType === 'french-simple' ? 'single' : (o.openingType || 'single'),
          !!o.isDoor
        );
        ctx.restore();
      }
      ctx.save();
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 1;
      ctx.lineCap = 'butt';
      ctx.lineJoin = 'miter';
      ctx.setLineDash([]);
      drawShapeMiterCornerJoins(type, outer, glassPoly, openingClipBounds, outerShape, glassClipBounds);
      ctx.restore();
      ctx.restore();
    }

    state.openings.forEach((o, i) => {
      const isDragging = state.drag?.type === 'opening' &&
        state.drag.index === i;
      const b = getOpeningBounds(o, inner);
      let ox = b.x;
      let oy = b.y;
      let ow = b.w;
      let oh = b.h;
      const ft = Math.max(1, state.sashFrame * (o.isDoor ? 1.45 : 1) * scale * getMobileDimensionScale(window.matchMedia('(max-width: 600px)').matches));
      const overlap = Math.min(3, ft * 0.15);
      if (!b.leftM) {
        ox -= overlap;
        ow += overlap;
      }
      if (!b.rightM) ow += overlap;
      if (!b.topM) {
        oy -= overlap;
        oh += overlap;
      }
      if (!b.bottomM) oh += overlap;
      if (!isRectangle) {
        drawShapedOpening(o, i, ox, oy, ow, oh, ft, isDragging);
        return;
      }
      ctx.save();
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 1;
      ctx.fillRect(ox, oy, ow, oh);
      ctx.strokeRect(ox, oy, ow, oh);
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox + ft, oy + ft);
      ctx.moveTo(ox + ow, oy);
      ctx.lineTo(ox + ow - ft, oy + ft);
      ctx.moveTo(ox, oy + oh);
      ctx.lineTo(ox + ft, oy + oh - ft);
      ctx.moveTo(ox + ow, oy + oh);
      ctx.lineTo(ox + ow - ft, oy + oh - ft);
      ctx.stroke();
      const glassX = ox + ft;
      const glassY = oy + ft;
      const glassW = Math.max(0, ow - ft * 2);
      const glassH = Math.max(0, oh - ft * 2);
      ctx.fillStyle = '#fff';
      ctx.fillRect(glassX, glassY, glassW, glassH);
      ctx.strokeStyle = '#111';
      ctx.strokeRect(glassX, glassY, glassW, glassH);
      ctx.beginPath();
      ctx.moveTo(glassX, glassY);
      ctx.lineTo(glassX + glassBorder, glassY + glassBorder);
      ctx.moveTo(glassX + glassW, glassY);
      ctx.lineTo(glassX + glassW - glassBorder, glassY + glassBorder);
      ctx.moveTo(glassX, glassY + glassH);
      ctx.lineTo(glassX + glassBorder, glassY + glassH - glassBorder);
      ctx.moveTo(glassX + glassW, glassY + glassH);
      ctx.lineTo(glassX + glassW - glassBorder, glassY + glassH - glassBorder);
      ctx.stroke();
      const gx = glassX + glassBorder;
      const gy = glassY + glassBorder;
      const gw = Math.max(0, glassW - glassBorder * 2);
      const gh = Math.max(0, glassH - glassBorder * 2);
      ctx.fillStyle = state.glassColor || '#8bd9f7';
      ctx.fillRect(gx, gy, gw, gh);
      ctx.strokeStyle = '#111';
      ctx.strokeRect(gx, gy, gw, gh);
      if ((state.selectedPart === 'glass' || state.selectedPart === 'openingGlass') &&
        state.selected?.index === i && state.selected.type === 'opening') {
        ctx.fillStyle = 'rgba(22,114,249,.22)';
        ctx.fillRect(gx, gy, gw, gh);
        ctx.strokeStyle = '#1672f9';
        ctx.lineWidth = 2;
        ctx.strokeRect(gx, gy, gw, gh);
        ctx.lineWidth = 1;
      }
      drawOpeningGlassLabels(gx, gy, gw, gh, o);
      if (state.selectedPart === 'openingFrame' &&
        state.selected?.index === i &&
        state.selected.type === 'opening') {
        ctx.save();
        ctx.fillStyle = 'rgba(22,114,249,.18)';
        ctx.strokeStyle = '#1672f9';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.rect(ox, oy, ow, oh);
        ctx.rect(glassX, glassY, glassW, glassH);
        ctx.fill('evenodd');
        ctx.strokeRect(ox, oy, ow, oh);
        ctx.strokeRect(glassX, glassY, glassW, glassH);
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(ox + ft, oy + ft);
        ctx.moveTo(ox + ow, oy);
        ctx.lineTo(ox + ow - ft, oy + ft);
        ctx.moveTo(ox, oy + oh);
        ctx.lineTo(ox + ft, oy + oh - ft);
        ctx.moveTo(ox + ow, oy + oh);
        ctx.lineTo(ox + ow - ft, oy + oh - ft);
        ctx.stroke();
        ctx.restore();
      }
      if (o.mullions?.length || o.horizontalMullions?.length || o.panels?.length) {
        const childFrameX = ox + ft;
        const childFrameY = oy + ft;
        const childFrameW = Math.max(0, ow - ft * 2);
        const childFrameH = Math.max(0, oh - ft * 2);
        const childGrid = getOpeningChildGridBounds(o, g, inner);
        const childG = {
          x: childGrid.x, y: childGrid.y,
          fw: childGrid.w, fh: childGrid.h,
          t: 0, scale
        };
        const childInner = {
          x: childFrameX, y: childFrameY,
          w: childFrameW, h: childFrameH
        };
        withOpeningChildState(o, childG, childInner, () => {
          drawMullionBevelStrips(childG, childInner);
          drawMullions(childG, childInner);
          drawPanels(childG, childInner);
          drawCurvedMullionMiterJoins(childG, childInner);
        });
      }
      if (!o.fixed || o.openingType === 'french-simple') {
        drawOpeningLines(
          gx, gy, gw, gh,
          o.type || 'normal',
          o.direction,
          ox, oy, ow, oh, ft,
          o.openingType === 'french-simple'
            ? 'single'
            : (o.openingType || 'single'),
          !!o.isDoor
        );
      }
      ctx.restore();
    });
    redrawMainMullionBevelEdgesAtOpeningBorders(g, inner);
    if (state.drag?.type === 'opening' && state.drag.current) {
      const movingOpening = state.openings[state.drag.index];
      drawOpeningBluePreviewAt(state.drag.current, g, inner, {
        isDoor: !!movingOpening?.isDoor,
        excludeIndex: state.drag.index
      });
    } else if (!state.drag && state.previewMullion &&
      (state.tool === 'frenchWindow' || state.tool === 'frenchDoor')) {
      const gp = glassAt(state.previewMullion);
      if (gp) {
        const cell = getCellAt(gp);
        if (cell && !hasPanelInCell(cell) && !state.openings.some(o => sameCell(o, cell)) &&
            canPlaceOpeningInCell(cell, state.tool === 'frenchDoor')) {
          const left = state.mullions.find(m => m.id === cell.leftId);
          const right = state.mullions.find(m => m.id === cell.rightId);
          const id = -1;
          const middle = { id, pos: ((left ? left.pos : 0) + (right ? right.pos : 1)) / 2,
            topId: cell.topId, bottomId: cell.bottomId };
          state.mullions.push(middle);
          try {
            const opts = { isDoor: state.tool === 'frenchDoor' };
            drawOpeningBluePreviewAt(state.previewMullion, g, inner, { ...opts, cell: { ...cell, rightId: id } });
            drawOpeningBluePreviewAt(state.previewMullion, g, inner, { ...opts, cell: { ...cell, leftId: id } });
          } finally { state.mullions.pop(); }
        }
      }
    } else if (!state.drag && state.previewMullion &&
      (state.tool === 'opening' || state.tool === 'doorOpening')) {
      drawOpeningBluePreviewAt(state.previewMullion, g, inner);
    }
    if (!state.drag && state.previewMullion &&
      ['mullion', 'horizontalMullion', 'fullVerticalMullion', 'fullHorizontalMullion',
       'verticalPanel', 'horizontalPanel'].includes(state.tool)) {
      drawOpeningChildToolPreview(state.previewMullion);
    }
    ctx.restore();
  }
  function drawFrontOpeningGuides(g, inner) {
    const scale = g.scale || 1;
    function drawGuide(ox, oy, ow, oh, direction, ft, localScale, openingType, isDoor = false) {
      drawOpeningLines(
        ox + ft,
        oy + ft,
        Math.max(0, ow - ft * 2),
        Math.max(0, oh - ft * 2),
        'normal',
        direction,
        ox, oy, ow, oh, ft,
        openingType || 'single',
        isDoor
      );
    }
    for (let i = 0; i < state.openings.length; i++) {
      const o = state.openings[i];
      const b = getOpeningBounds(o, inner);
      const ft = Math.max(1, state.sashFrame * (o.isDoor ? 1.45 : 1) * scale * getMobileDimensionScale(window.matchMedia('(max-width: 600px)').matches));
      const overlap = Math.min(3, ft * 0.15);
      let ox = b.x, oy = b.y, ow = b.w, oh = b.h;
      if (!b.leftM) { ox -= overlap; ow += overlap; }
      if (!b.rightM) ow += overlap;
      if (!b.topM) { oy -= overlap; oh += overlap; }
      if (!b.bottomM) oh += overlap;
      if (!o.fixed) drawGuide(ox, oy, ow, oh, o.direction, ft, scale, o.openingType || 'single', !!o.isDoor);
      const gx = ox + ft + Math.max(1, state.glassBorder * scale * getMobileDimensionScale(window.matchMedia('(max-width: 600px)').matches));
      const gy = oy + ft + Math.max(1, state.glassBorder * scale * getMobileDimensionScale(window.matchMedia('(max-width: 600px)').matches));
      const gw = Math.max(0, ow - 2 * (ft + Math.max(1, state.glassBorder * scale * getMobileDimensionScale(window.matchMedia('(max-width: 600px)').matches))));
      const gh = Math.max(0, oh - 2 * (ft + Math.max(1, state.glassBorder * scale * getMobileDimensionScale(window.matchMedia('(max-width: 600px)').matches))));
    }
  }
  function drawOpeningBluePreviewAt(p, g, inner, options = {}) {
    if (!p) return;
    const gp = glassAt(p);
    if (!gp) return;
    const cell = options.cell || getCellAt(gp);
    if (!cell) return;
    const excludeIndex = Number.isInteger(options.excludeIndex) ? options.excludeIndex : -1;
    const occupied = state.openings.some((o, index) => index !== excludeIndex && sameCell(o, cell));
    const isDoor = typeof options.isDoor === 'boolean'
      ? options.isDoor
      : state.tool === 'doorOpening';
    const clearance = getOpeningCellClearance(cell);
    const minimum = 300;
    if (occupied || clearance.width < minimum || clearance.height < minimum) return;

    const o = { ...cell };
    const b = getOpeningBounds(o, inner);
    const scale = g.scale || 1;
    const ft = Math.max(1, state.sashFrame * (isDoor ? 1.45 : 1) * scale * getMobileDimensionScale(window.matchMedia('(max-width: 600px)').matches));
    const overlap = Math.min(3, ft * 0.15);
    let ox = b.x, oy = b.y, ow = b.w, oh = b.h;
    if (!b.leftM) { ox -= overlap; ow += overlap; }
    if (!b.rightM) ow += overlap;
    if (!b.topM) { oy -= overlap; oh += overlap; }
    if (!b.bottomM) oh += overlap;
    if (ow <= 0 || oh <= 0) return;

    ctx.save();
    ctx.strokeStyle = '#1672f9';
    ctx.fillStyle = 'rgba(22,114,249,.18)';
    ctx.lineWidth = Math.max(2, 2 * scale);
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';
    ctx.setLineDash([]);

    if ((state.shape || 'rectangle') !== 'rectangle') {
      const sashOverlap = Math.max(2.5, ft * 0.22);
      const outerShape = getShapeOutlinePoints(state.shape, g.x, g.y, g.fw, g.fh, g.t - sashOverlap);
      const openingClipBounds = getOpeningShapeClipBounds(o, ox, oy, ow, oh, g);
      const outer = cleanClippedPolygon(
        clipPolygonToRect(outerShape,
          openingClipBounds.left, openingClipBounds.top,
          openingClipBounds.right, openingClipBounds.bottom)
      );
      const glassBorder = Math.max(1, state.glassBorder * scale * getMobileDimensionScale(window.matchMedia('(max-width: 600px)').matches));
      let sashInner;
      let glassPoly;
      let glassClipBounds = openingClipBounds;
      if (state.shape === 'semicircle') {
        const sashInset = Math.max(0, Number(g.t) - sashOverlap + ft);
        const glassInset = sashInset + glassBorder;
        const sashClipBounds = getInsetOpeningShapeClipBounds(o, openingClipBounds, ft);
        glassClipBounds = getInsetOpeningShapeClipBounds(o, openingClipBounds, ft + glassBorder);
        const sashShape = getShapeOutlinePoints(state.shape, g.x, g.y, g.fw, g.fh, sashInset);
        const glassShape = getShapeOutlinePoints(state.shape, g.x, g.y, g.fw, g.fh, glassInset);
        sashInner = cleanClippedPolygon(
          clipPolygonToRect(sashShape,
            sashClipBounds.left, sashClipBounds.top,
            sashClipBounds.right, sashClipBounds.bottom)
        );
        glassPoly = cleanClippedPolygon(
          clipPolygonToRect(glassShape,
            glassClipBounds.left, glassClipBounds.top,
            glassClipBounds.right, glassClipBounds.bottom)
        );
      } else {
        sashInner = getInsetPoints(outer, ft);
        glassPoly = getInsetPoints(outer, ft + glassBorder);
      }
      if (outer.length < 3 || sashInner.length < 3 || glassPoly.length < 3) {
        ctx.restore();
        return;
      }
      const trace = points => {
        ctx.beginPath();
        points.forEach((point, i) => i ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y));
        ctx.closePath();
      };
      trace(glassPoly);
      ctx.fill();
      [outer, sashInner, glassPoly].forEach(points => {
        trace(points);
        ctx.stroke();
      });
      drawShapeMiterCornerJoins(state.shape, outer, glassPoly, openingClipBounds, outerShape, glassClipBounds);
    } else {
      const glassBorder = Math.max(1, state.glassBorder * scale * getMobileDimensionScale(window.matchMedia('(max-width: 600px)').matches));
      const glassX = ox + ft;
      const glassY = oy + ft;
      const glassW = Math.max(0, ow - ft * 2);
      const glassH = Math.max(0, oh - ft * 2);
      const gx = glassX + glassBorder;
      const gy = glassY + glassBorder;
      const gw = Math.max(0, glassW - glassBorder * 2);
      const gh = Math.max(0, glassH - glassBorder * 2);
      ctx.strokeRect(ox, oy, ow, oh);
      ctx.strokeRect(glassX, glassY, glassW, glassH);
      ctx.fillRect(gx, gy, gw, gh);
      ctx.strokeRect(gx, gy, gw, gh);
      ctx.beginPath();
      ctx.moveTo(ox, oy); ctx.lineTo(ox + ft, oy + ft);
      ctx.moveTo(ox + ow, oy); ctx.lineTo(ox + ow - ft, oy + ft);
      ctx.moveTo(ox, oy + oh); ctx.lineTo(ox + ft, oy + oh - ft);
      ctx.moveTo(ox + ow, oy + oh); ctx.lineTo(ox + ow - ft, oy + oh - ft);
      ctx.moveTo(glassX, glassY); ctx.lineTo(gx, gy);
      ctx.moveTo(glassX + glassW, glassY); ctx.lineTo(gx + gw, gy);
      ctx.moveTo(glassX, glassY + glassH); ctx.lineTo(gx, gy + gh);
      ctx.moveTo(glassX + glassW, glassY + glassH); ctx.lineTo(gx + gw, gy + gh);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawOpeningChildToolPreview(p) {
    if (!p || state.tool === 'fullVerticalMullion' || state.tool === 'fullHorizontalMullion') return;
    const mainG = geom();
    const mainInner = getInner();
    for (let i = state.openings.length - 1; i >= 0; i--) {
      const opening = state.openings[i];
      const bounds = getOpeningGlassBounds(opening, mainInner);
      if (p.x < bounds.x || p.x > bounds.x + bounds.w ||
          p.y < bounds.y || p.y > bounds.y + bounds.h ||
          bounds.w <= 0 || bounds.h <= 0) continue;

      ensureOpeningChildren(opening);
      const childGrid = getOpeningChildGridBounds(opening, mainG, mainInner);
      const childFrameX = bounds.ox + bounds.ft;
      const childFrameY = bounds.oy + bounds.ft;
      const childFrameW = Math.max(1, bounds.ow - 2 * bounds.ft);
      const childFrameH = Math.max(1, bounds.oh - 2 * bounds.ft);
      const childG = {
        x: childGrid.x,
        y: childGrid.y,
        fw: childGrid.w,
        fh: childGrid.h,
        t: 0,
        scale: mainG.scale || 1
      };
      const childInner = {
        x: childFrameX, y: childFrameY, w: childFrameW, h: childFrameH
      };

      withOpeningChildState(opening, childG, childInner, () => {
        if (state.tool === 'verticalPanel' || state.tool === 'horizontalPanel') {
          drawPanelBluePreviewAt(
            p, childG, childInner,
            state.tool === 'verticalPanel' ? 'vertical' : 'horizontal',
            120
          );
          return;
        }

        const gp = glassAt(p);
        if (!gp) return;
        const cell = getCellAt(gp);
        const vertical = state.tool === 'mullion' || state.tool === 'fullVerticalMullion';
        const scale = childG.scale || 1;
        const mw = Math.max(3, state.mullionWidth * scale * getMobileDimensionScale(window.matchMedia('(max-width: 600px)').matches));
        const leftM = cell.leftId == null ? null : state.mullions.find(m => m.id === cell.leftId);
        const rightM = cell.rightId == null ? null : state.mullions.find(m => m.id === cell.rightId);
        const topM = cell.topId == null ? null : state.horizontalMullions.find(m => m.id === cell.topId);
        const bottomM = cell.bottomId == null ? null : state.horizontalMullions.find(m => m.id === cell.bottomId);
        const leftEdge = leftM ? childG.x + leftM.pos * childG.fw + mw / 2 : childInner.x;
        const rightEdge = rightM ? childG.x + rightM.pos * childG.fw - mw / 2 : childInner.x + childInner.w;
        const topEdge = topM ? childG.y + topM.pos * childG.fh + mw / 2 : childInner.y;
        const bottomEdge = bottomM ? childG.y + bottomM.pos * childG.fh - mw / 2 : childInner.y + childInner.h;
        const count = Math.min(3, Math.max(1, Number(state.toolCount || 1)));
        const start = vertical ? (leftM ? leftM.pos : 0) : (topM ? topM.pos : 0);
        const end = vertical ? (rightM ? rightM.pos : 1) : (bottomM ? bottomM.pos : 1);
        const pointerPos = vertical
          ? (p.x - childG.x) / Math.max(1, childG.fw)
          : (p.y - childG.y) / Math.max(1, childG.fh);
        const positions = count === 1
          ? [Math.max(start, Math.min(end, pointerPos))]
          : Array.from({ length: count }, (_, n) => start + (end - start) * (n + 1) / (count + 1));

        ctx.save();
        ctx.strokeStyle = '#1672f9';
        ctx.fillStyle = 'rgba(22,114,249,.18)';
        ctx.lineWidth = 2;
        ctx.setLineDash([]);
        positions.forEach(pos => {
          if (vertical) {
            const mx = childG.x + pos * childG.fw;
            ctx.fillRect(mx - mw / 2, topEdge, mw, Math.max(0, bottomEdge - topEdge));
            ctx.strokeRect(mx - mw / 2 + 1, topEdge + 1, Math.max(0, mw - 2), Math.max(0, bottomEdge - topEdge - 2));
          } else {
            const my = childG.y + pos * childG.fh;
            ctx.fillRect(leftEdge, my - mw / 2, Math.max(0, rightEdge - leftEdge), mw);
            ctx.strokeRect(leftEdge + 1, my - mw / 2 + 1, Math.max(0, rightEdge - leftEdge - 2), Math.max(0, mw - 2));
          }
        });

        if (count === 1) {
          const mainMeasureScale = getMobileDimensionScale(mainG.w <= 600);
          const fontSize = Math.max(
            (mainG.w <= 600 ? 9 : 16) * getDimensionZoomScale(),
            state.dimensionFontSize * mainG.scale * mainMeasureScale
          );
          ctx.fillStyle = '#1672f9';
          ctx.font = `${state.dimensionFontWeight} ${fontSize}px ${state.dimensionFontFamily}`;
          ctx.textBaseline = 'middle';

          if (vertical) {
            const mx = childG.x + positions[0] * childG.fw;
            const guideY = mainG.y + mainG.t / 2;
            const frameLeft = mainInner.x;
            const frameRight = mainInner.x + mainInner.w;
            const measuredX = Math.max(frameLeft, Math.min(frameRight, mx));
            ctx.beginPath();
            ctx.moveTo(mainG.x, guideY);
            ctx.lineTo(mainG.x + mainG.fw, guideY);
            ctx.stroke();
            const leftCm = Math.max(0, roundDimensionToFive(
              (measuredX - frameLeft) / Math.max(1, mainInner.w) * Number(state.width || 0)
            ));
            const rightCm = Math.max(0, roundDimensionToFive(
              (frameRight - measuredX) / Math.max(1, mainInner.w) * Number(state.width || 0)
            ));
            ctx.textAlign = 'center';
            const labelY = mainG.y - Math.max(12, fontSize * 0.75);
            ctx.fillText(String(leftCm), (frameLeft + measuredX) / 2, labelY);
            ctx.fillText(String(rightCm), (measuredX + frameRight) / 2, labelY);
          } else {
            const my = childG.y + positions[0] * childG.fh;
            const guideX = mainG.x + mainG.fw - mainG.t / 2;
            const frameTop = mainInner.y;
            const frameBottom = mainInner.y + mainInner.h;
            const measuredY = Math.max(frameTop, Math.min(frameBottom, my));
            ctx.beginPath();
            ctx.moveTo(guideX, mainG.y);
            ctx.lineTo(guideX, mainG.y + mainG.fh);
            ctx.stroke();
            const topCm = Math.max(0, roundDimensionToFive(
              (measuredY - frameTop) / Math.max(1, mainInner.h) * Number(state.height || 0)
            ));
            const bottomCm = Math.max(0, roundDimensionToFive(
              (frameBottom - measuredY) / Math.max(1, mainInner.h) * Number(state.height || 0)
            ));
            const labelX = guideX + Math.max(10, 12 * mainMeasureScale);
            drawRightDimensionNumber(topCm, labelX, (frameTop + measuredY) / 2);
            drawRightDimensionNumber(bottomCm, labelX, (measuredY + frameBottom) / 2);
          }
        }
        ctx.restore();
      });
      return;
    }
  }

  function pickSashBoundaryEdge(points, side, boundary, getCenterEdge) {
    if (!Array.isArray(points) || points.length < 3) return -1;
    const verticalSide = side === 'left' || side === 'right';
    const tolerance = 1;
    let exactIndex = -1;
    let exactLength = 0;

    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      const aAxis = verticalSide ? a.x : a.y;
      const bAxis = verticalSide ? b.x : b.y;
      const along = verticalSide ? Math.abs(b.y - a.y) : Math.abs(b.x - a.x);
      const across = Math.abs(bAxis - aAxis);
      const isClippedSide =
        Math.abs(aAxis - boundary) <= tolerance &&
        Math.abs(bAxis - boundary) <= tolerance &&
        across <= tolerance &&
        along > tolerance;
      if (isClippedSide && along > exactLength) {
        exactIndex = i;
        exactLength = along;
      }
    }
    if (exactIndex >= 0) return exactIndex;

    let best = -1;
    let bestScore = Infinity;
    for (let i = 0; i < points.length; i++) {
      const edge = getCenterEdge(i);
      const midX = (edge.a.x + edge.b.x) / 2;
      const midY = (edge.a.y + edge.b.y) / 2;
      const score = side === 'left' ? midX
        : side === 'right' ? -midX
        : side === 'top' ? midY
        : -midY;
      if (score < bestScore) {
        bestScore = score;
        best = i;
      }
    }
    return best;
  }

  function drawOpeningLines(
    gx, gy, gw, gh, olType, direction,
    ox, oy, ow, oh, ft, openingType = 'single', isDoor = false
  ) {
    const scale = geom().scale || 1;
    const cx = ox + ow / 2;
    const cy = oy + oh / 2;
    const pad = isDoor ? Math.max(1, ft * 0.70) : ft;
    ctx.save();
    ctx.strokeStyle = state.openingLineColor || '#1672f9';
    ctx.lineWidth = Math.max(2, 5 * scale);
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';
    ctx.setLineDash([]);
    function drawV(dir) {
      ctx.beginPath();
      switch (dir) {
        case 'left': {
          if (isDoor) {
            const hingeX = ox;
            const handleSideX = ox + ow - ft / 2;
            const sideOffset = oh * 0.22;
            ctx.moveTo(hingeX, oy + oh * 0.15);
            ctx.lineTo(handleSideX, cy - sideOffset);
            ctx.lineTo(handleSideX, cy + sideOffset);
            ctx.lineTo(hingeX, oy + oh * 0.85);
          } else {
            const hingeX = ox;
            const handleX = ox + ow - ft / 2;
            ctx.moveTo(hingeX, oy + oh * 0.15);
            ctx.lineTo(handleX, cy);
            ctx.lineTo(hingeX, oy + oh * 0.85);
          }
          break;
        }
        case 'right': {
          if (isDoor) {
            const hingeX = ox + ow;
            const handleSideX = ox + ft / 2;
            const sideOffset = oh * 0.22;
            ctx.moveTo(hingeX, oy + oh * 0.15);
            ctx.lineTo(handleSideX, cy - sideOffset);
            ctx.lineTo(handleSideX, cy + sideOffset);
            ctx.lineTo(hingeX, oy + oh * 0.85);
          } else {
            const hingeX = ox + ow;
            const handleX = ox + ft / 2;
            ctx.moveTo(hingeX, oy + oh * 0.15);
            ctx.lineTo(handleX, cy);
            ctx.lineTo(hingeX, oy + oh * 0.85);
          }
          break;
        }
        case 'top':
          ctx.moveTo(ox + pad, oy + oh - scale);
          ctx.lineTo(cx, oy + pad / 2);
          ctx.lineTo(ox + ow - pad, oy + oh - scale);
          break;
        case 'bottom':
          ctx.moveTo(ox + pad, oy + scale);
          ctx.lineTo(cx, oy + oh - pad / 2);
          ctx.lineTo(ox + ow - pad, oy + scale);
          break;
      }
      ctx.stroke();
    }
    function drawDashedArrow(x1, y1, x2, y2) {
      ctx.save();
      ctx.lineWidth = Math.max(1.5, 3 * scale);
      ctx.setLineDash([6 * scale, 5 * scale]);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.setLineDash([]);
      const a = Math.atan2(y2 - y1, x2 - x1);
      const size = 8 * scale;
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(
        x2 - size * Math.cos(a - Math.PI / 6),
        y2 - size * Math.sin(a - Math.PI / 6)
      );
      ctx.moveTo(x2, y2);
      ctx.lineTo(
        x2 - size * Math.cos(a + Math.PI / 6),
        y2 - size * Math.sin(a + Math.PI / 6)
      );
      ctx.stroke();
      ctx.restore();
    }
    if (openingType === 'radial') {
      const diamondPad = Math.max(2 * scale, pad * 0.50);
      ctx.beginPath();
      ctx.moveTo(cx, oy + diamondPad);
      ctx.lineTo(ox + ow - diamondPad, cy);
      ctx.lineTo(cx, oy + oh - diamondPad);
      ctx.lineTo(ox + diamondPad, cy);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
      return;
    }
    if (openingType === 'volkswagen') {
      const dir = direction === 'left' ? 1 : -1;
      const midX = ox + ow / 2;
      const midY = oy + oh / 2;
      const arrowX = direction === 'left'
        ? ox + pad / 2
        : ox + ow - pad / 2;
      const arrowY = cy;
      const arrowSize = 75 * scale;
      const glassLeft = ox + pad;
      const glassRight = ox + ow - pad;
      const glassBottom = oy + oh - pad;
      ctx.beginPath();
      ctx.moveTo(arrowX, arrowY);
      ctx.lineTo(arrowX + dir * arrowSize, arrowY - arrowSize);
      ctx.lineTo(arrowX + dir * arrowSize, arrowY + arrowSize);
      ctx.closePath();
      const angle = 20 * Math.PI / 180;
      const length = (midY - (oy + pad)) / Math.cos(angle);
      const sideX = midX +
        (direction === 'left' ? -1 : 1) *
        length * Math.sin(angle);
      ctx.moveTo(midX, oy + pad);
      ctx.lineTo(sideX, midY);
      ctx.moveTo(sideX, midY);
      ctx.lineTo(arrowX, arrowY);
      ctx.moveTo(midX, oy + pad);
      ctx.lineTo(
        direction === 'left' ? glassRight : glassLeft,
        glassBottom
      );
      ctx.stroke();
      ctx.restore();
      return;
    }
    if (openingType === 'french') {
      const half = ow / 2;
      ctx.beginPath();
      ctx.moveTo(ox + half, oy + pad);
      ctx.lineTo(ox + pad, cy);
      ctx.lineTo(ox + half, oy + oh - pad);
      ctx.moveTo(ox + half, oy + pad);
      ctx.lineTo(ox + ow - pad, cy);
      ctx.lineTo(ox + half, oy + oh - pad);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if ((state.shape || 'rectangle') !== 'rectangle' && openingType === 'single') {
      const g = geom();
      const sashOverlap = Math.max(2.5, ft * 0.22);
      const hingeShape = getShapeOutlinePoints(
        state.shape, g.x, g.y, g.fw, g.fh, (Number(g.t) || 0) - sashOverlap
      );
      const edgeOverlap = Math.min(3, ft * 0.15);
      const hingePolygon = cleanClippedPolygon(clipPolygonToRect(
        hingeShape,
        ox - edgeOverlap, oy - edgeOverlap,
        ox + ow + edgeOverlap, oy + oh + edgeOverlap
      ));
      const innerRing = getInsetPoints(hingePolygon, ft);

      if (hingePolygon.length >= 3 && innerRing.length === hingePolygon.length) {
        const edgeCenter = index => ({
          a: {
            x: (hingePolygon[index].x + innerRing[index].x) / 2,
            y: (hingePolygon[index].y + innerRing[index].y) / 2
          },
          b: {
            x: (hingePolygon[(index + 1) % hingePolygon.length].x + innerRing[(index + 1) % innerRing.length].x) / 2,
            y: (hingePolygon[(index + 1) % hingePolygon.length].y + innerRing[(index + 1) % innerRing.length].y) / 2
          }
        });
        const clipSide = {
          left: ox - edgeOverlap,
          right: ox + ow + edgeOverlap,
          top: oy - edgeOverlap,
          bottom: oy + oh + edgeOverlap
        };
        const pickEdge = side =>
          pickSashBoundaryEdge(hingePolygon, side, clipSide[side], edgeCenter);
        const directionSide = ['left', 'right', 'top', 'bottom'].includes(direction)
          ? direction : 'left';
        const oppositeSide = ({
          left: 'right', right: 'left', top: 'bottom', bottom: 'top'
        })[directionSide];
        const hingeIndex = pickEdge(directionSide);
        const handleIndex = pickEdge(oppositeSide);
        const edgePoint = (index, fraction, onBoundary = false) => {
          const edge = onBoundary
            ? {
                a: hingePolygon[index],
                b: hingePolygon[(index + 1) % hingePolygon.length]
              }
            : edgeCenter(index);
          return {
            x: edge.a.x + (edge.b.x - edge.a.x) * fraction,
            y: edge.a.y + (edge.b.y - edge.a.y) * fraction
          };
        };

        if (hingeIndex >= 0 && handleIndex >= 0) {
          const hingeTop = edgePoint(hingeIndex, 0.15);
          const hingeBottom = edgePoint(hingeIndex, 0.85);
          const handleCenter = edgePoint(handleIndex, 0.5);
          ctx.beginPath();
          ctx.moveTo(hingeTop.x, hingeTop.y);
          ctx.lineTo(handleCenter.x, handleCenter.y);
          ctx.moveTo(hingeBottom.x, hingeBottom.y);
          ctx.lineTo(handleCenter.x, handleCenter.y);
          ctx.stroke();
          ctx.restore();
          return;
        }
      }
    }

    drawV(direction);
    if (openingType === 'dual') {
      ctx.save();
      ctx.setLineDash([100 * scale, 20 * scale]);
      ctx.beginPath();
      ctx.moveTo(ox + pad, oy + oh - pad);
      ctx.lineTo(cx, oy + pad / 2);
      ctx.lineTo(ox + ow - pad, oy + oh - pad);
      ctx.stroke();
      ctx.restore();
    } else {
      drawV(direction);
    }
    ctx.restore();
  }
  function openingHingeFractions(opening) {
    const top = opening?.topId == null ? null : state.horizontalMullions.find(m => m.id === opening.topId);
    const bottom = opening?.bottomId == null ? null : state.horizontalMullions.find(m => m.id === opening.bottomId);
    const height = Number(state.height) * ((bottom ? Number(bottom.pos) : 1) - (top ? Number(top.pos) : 0));
    return height > 1070 ? [0.15, 0.42, 0.85] : [0.15, 0.85];
  }

  function drawOpeningHardware(
    ox, oy, ow, oh, ft, scale,
    direction, gy, gh, fixed = false,
    openingType = 'single', isDoor = false, isFrench = false, opening = null
  ) {
    const vertical = direction === 'top' || direction === 'bottom';
    const cx = ox + ow / 2;
    const cy = oy + oh / 2;
    const handleW = 25 * 1.5 * scale;
    const handleH = 50 * 1.2 * 1.8 * scale;
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#111';
    ctx.lineWidth = Math.max(0.7, 0.7 * scale);
    function hardwareRect(x, y, w, h) {
      ctx.beginPath();
      ctx.roundRect(
        x - w / 2,
        y - h / 2,
        w,
        h,
        6 * scale
      );
      ctx.fill();
      ctx.stroke();
    }
    function drawHandle(x, y, isVertical = false) {
      if (isVertical) {
        hardwareRect(x, y, handleH, isDoor ? handleW : handleW * 0.72);
        hardwareRect(
          x + 55 * scale,
          y,
          handleH,
          16 * 1.3 * scale
        );
      } else {
        hardwareRect(x, y, handleW, isDoor ? handleH : handleH * 0.72);
        hardwareRect(
          x,
          y + handleH - 55 * scale,
          16 * 1.3 * scale,
          handleH
        );
      }
    }
    if (isDoor) {
      if (!fixed) {
        if (vertical) {
          const hingeY = direction === 'top' ? oy + oh : oy;
          openingHingeFractions(opening).map(f => ox + ow * f).forEach(x => {
            drawHinge(x, hingeY, true);
          });
        } else {
          const hingeX = direction === 'left' ? ox : ox + ow;
          openingHingeFractions(opening).map(f => oy + oh * f).forEach(y => {
            drawHinge(hingeX, y);
          });
        }
        const handleX = vertical
          ? cx
          : (direction === 'left' ? ox + ow - ft / 2 : ox + ft / 2);
        const handleY = vertical
          ? (direction === 'top' ? oy + ft / 2 : oy + oh - ft / 2)
          : cy;
        hardwareRect(
          handleX,
          handleY,
          handleW * 1.3,
          handleH * 1.7
        );
        ctx.save();
        ctx.fillStyle = '#000000';
        const keyY = handleY + 22 * scale;
        ctx.beginPath();
        ctx.arc(handleX, keyY - 4 * scale, 4.5 * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(handleX - 2.8 * scale, keyY - 1 * scale);
        ctx.lineTo(handleX - 4.8 * scale, keyY + 10 * scale);
        ctx.quadraticCurveTo(
          handleX, keyY + 13 * scale,
          handleX + 4.8 * scale, keyY + 10 * scale
        );
        ctx.lineTo(handleX + 2.8 * scale, keyY - 1 * scale);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        ctx.save();
        ctx.translate(
          handleX + (direction === 'left' ? 8 * scale : -8 * scale),
          handleY - 22 * scale
        );
        const angle = direction === 'left'
          ? Math.PI / 2
          : -Math.PI / 2;
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.roundRect(
          -8 * 1.3 * scale,
          0,
          16 * 1.3 * scale,
          handleH,
          6 * scale
        );
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      return;
    }
    function drawHinge(x, y, isVertical = false) {
      const hingeWidth = (isVertical ? 72 : 21) * scale;
      const hingeHeight = (isVertical ? 21 : 72) * scale;
      const left = x - hingeWidth / 2;
      const top = y - hingeHeight / 2;
      const radius = Math.min(hingeWidth, hingeHeight) / 2;
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#111';
      ctx.lineWidth = Math.max(0.7, 0.7 * scale);
      ctx.beginPath();
      ctx.roundRect(left, top, hingeWidth, hingeHeight, radius);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      if (isVertical) {
        [0.28, 0.73].forEach(fraction => {
          const dividerX = left + hingeWidth * fraction;
          ctx.moveTo(dividerX, top);
          ctx.lineTo(dividerX, top + hingeHeight);
        });
      } else {
        [0.28, 0.73].forEach(fraction => {
          const dividerY = top + hingeHeight * fraction;
          ctx.moveTo(left, dividerY);
          ctx.lineTo(left + hingeWidth, dividerY);
        });
      }
      ctx.stroke();
      ctx.restore();
    }
    if (fixed && isFrench) {
      if (vertical) {
        const hingeY = direction === 'top' ? oy + oh : oy;
        openingHingeFractions(opening).map(f => ox + ow * f).forEach(x => drawHinge(x, hingeY, true));
      } else {
        const hingeX = direction === 'left' ? ox : ox + ow;
        openingHingeFractions(opening).map(f => oy + oh * f).forEach(y => drawHinge(hingeX, y));
      }
      ctx.restore();
      return;
    }
    if (fixed && openingType !== 'french-simple' && openingType !== 'dual') {
      ctx.restore();
      return;
    }
    if (openingType === 'radial') {
      if (direction === 'left') {
        drawHandle(ox + ow - ft / 2, cy);
      } else if (direction === 'right') {
        drawHandle(ox + ft / 2, cy);
      } else if (direction === 'top') {
        drawHandle(cx, oy + ft / 2, true);
      } else if (direction === 'bottom') {
        drawHandle(cx, oy + oh - ft / 2, true);
      }
      ctx.restore();
      return;
    }
    if (openingType === 'french-simple') {
      const hingeX = direction === 'left' ? ox : ox + ow;
      openingHingeFractions(opening).map(f => oy + oh * f).forEach(y => {
        drawHinge(hingeX, y);
      });
      ctx.restore();
      return;
    }
    if (openingType === 'volkswagen') {
      const hx = direction === 'left'
        ? ox + ow - ft / 2
        : ox + ft / 2;
      drawHandle(hx, cy);
      const baseY = cy;
      ctx.restore();
      return;
    }
    if (openingType === 'french') {
      const half = ow / 2;
      drawHandle(ox + half - ft, cy);
      drawHandle(ox + half + ft, cy);
      const leftHingeX = ox;
      openingHingeFractions(opening).map(f => oy + oh * f).forEach(y => {
        drawHinge(leftHingeX, y);
      });
      const rightHingeX = ox + ow;
      openingHingeFractions(opening).map(f => oy + oh * f).forEach(y => {
        drawHinge(rightHingeX, y);
      });
      ctx.restore();
      return;
    }
    if (vertical) {
      const hingeY = direction === 'top' ? oy + oh : oy;
      openingHingeFractions(opening).map(f => ox + ow * f).forEach(x => {
        drawHinge(x, hingeY, true);
      });
      drawHandle(cx, direction === 'top'
        ? oy + ft / 2
        : oy + oh - ft / 2, true);
    } else {
      const hingeX = direction === 'left' ? ox : ox + ow;
      openingHingeFractions(opening).map(f => oy + oh * f).forEach(y => {
        drawHinge(hingeX, y);
      });
      const handleX = direction === 'left'
        ? ox + ow - ft / 2
        : ox + ft / 2;
      drawHandle(handleX, cy);
    }
    ctx.restore();
  }
  function drawShapedOpeningHardware(
    opening, ox, oy, ow, oh, ft, scale,
    frameX, frameY, frameW, frameH, frameThickness
  ) {
    const openingType = opening.openingType || 'single';
    if (opening.fixed && !opening.french &&
      openingType !== 'french-simple' && openingType !== 'dual') return;

    const type = state.shape || 'rectangle';
    const overlap = Math.min(3, ft * 0.15);
    const sashOverlap = Math.max(2.5, ft * 0.22);
    const outerShape = getShapeOutlinePoints(
      type, frameX, frameY, frameW, frameH,
      frameThickness - sashOverlap
    );
    const outer = cleanClippedPolygon(clipPolygonToRect(
      outerShape, ox - overlap, oy - overlap,
      ox + ow + overlap, oy + oh + overlap
    ));
    if (outer.length < 3) return;
    const innerRing = getInsetPoints(outer, ft);
    if (innerRing.length !== outer.length || innerRing.length < 3) return;

    const edgeCenter = index => ({
      a: {
        x: (outer[index].x + innerRing[index].x) / 2,
        y: (outer[index].y + innerRing[index].y) / 2
      },
      b: {
        x: (outer[(index + 1) % outer.length].x + innerRing[(index + 1) % innerRing.length].x) / 2,
        y: (outer[(index + 1) % outer.length].y + innerRing[(index + 1) % innerRing.length].y) / 2
      }
    });
    const edgeBoundary = index => ({
      a: { x: outer[index].x, y: outer[index].y },
      b: {
        x: outer[(index + 1) % outer.length].x,
        y: outer[(index + 1) % outer.length].y
      }
    });
    const clipSide = {
      left: ox - overlap,
      right: ox + ow + overlap,
      top: oy - overlap,
      bottom: oy + oh + overlap
    };
    const pickEdge = side =>
      pickSashBoundaryEdge(outer, side, clipSide[side], edgeCenter);

    const direction = opening.direction || 'left';
    const vertical = direction === 'top' || direction === 'bottom';
    const hingeSide = direction;
    const handleSide = ({
      left: 'right', right: 'left', top: 'bottom', bottom: 'top'
    })[hingeSide] || 'right';
    const hingeIndex = pickEdge(hingeSide);
    const handleIndex = pickEdge(handleSide);
    if (hingeIndex < 0 || handleIndex < 0) return;

    const pointOnEdge = (index, fraction, onBoundary = false) => {
      const edge = onBoundary ? edgeBoundary(index) : edgeCenter(index);
      const dx = edge.b.x - edge.a.x;
      const dy = edge.b.y - edge.a.y;
      let angle = Math.atan2(dy, dx);
      if (vertical && dx < 0) angle += Math.PI;
      if (!vertical && dy < 0) angle += Math.PI;
      return {
        x: edge.a.x + dx * fraction,
        y: edge.a.y + dy * fraction,
        angle
      };
    };

    const withEdgeTransform = (index, fraction, isVertical, drawPart, onBoundary = false) => {
      const point = pointOnEdge(index, fraction, onBoundary);
      ctx.save();
      ctx.translate(point.x, point.y);
      ctx.rotate(point.angle - (isVertical ? 0 : Math.PI / 2));
      drawPart();
      ctx.restore();
    };

    ctx.save();
    const hardwareClip = getShapeOutlinePoints(type, frameX, frameY, frameW, frameH, 0);
    if (canvasPolygonPath(hardwareClip)) ctx.clip();

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#111';
    ctx.lineWidth = Math.max(0.7, 0.7 * scale);
    const handleW = 25 * 1.5 * scale;
    const handleH = 50 * 1.2 * 1.8 * scale;
    function hardwareRect(x, y, w, h) {
      ctx.beginPath();
      ctx.roundRect(x - w / 2, y - h / 2, w, h, 6 * scale);
      ctx.fill();
      ctx.stroke();
    }

    function drawHandleAt(index, fraction) {
      withEdgeTransform(index, fraction, vertical, () => {
        if (vertical) {
          hardwareRect(0, 0, handleH, handleW * 0.72);
          hardwareRect(55 * scale, 0, handleH, 16 * 1.3 * scale);
        } else {
          hardwareRect(0, 0, handleW, handleH * 0.72);
          hardwareRect(0, handleH - 55 * scale, 16 * 1.3 * scale, handleH);
        }
      });
    }

    function drawDoorHandleAt(index, fraction) {
      withEdgeTransform(index, fraction, vertical, () => {
        hardwareRect(0, 0, handleW * 1.3, handleH * 1.7);
        ctx.save();
        ctx.fillStyle = '#000000';
        const keyY = 22 * scale;
        ctx.beginPath();
        ctx.arc(0, keyY - 4 * scale, 4.5 * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-2.8 * scale, keyY - 1 * scale);
        ctx.lineTo(-4.8 * scale, keyY + 10 * scale);
        ctx.quadraticCurveTo(
          0, keyY + 13 * scale,
          4.8 * scale, keyY + 10 * scale
        );
        ctx.lineTo(2.8 * scale, keyY - 1 * scale);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.translate((direction === 'left' ? 8 : -8) * scale, -22 * scale);
        ctx.rotate(direction === 'left' ? Math.PI / 2 : -Math.PI / 2);
        ctx.beginPath();
        ctx.roundRect(
          -8 * 1.3 * scale,
          0,
          16 * 1.3 * scale,
          handleH,
          6 * scale
        );
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });
    }

    function drawHingeAt(index, fraction) {
      withEdgeTransform(index, fraction, vertical, () => {
        const hingeWidth = (vertical ? 72 : 21) * scale;
        const hingeHeight = (vertical ? 21 : 72) * scale;
        const left = -hingeWidth / 2;
        const top = -hingeHeight / 2;
        const radius = Math.min(hingeWidth, hingeHeight) / 2;
        ctx.save();
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#111';
        ctx.lineWidth = Math.max(0.7, 0.7 * scale);
        ctx.beginPath();
        ctx.roundRect(left, top, hingeWidth, hingeHeight, radius);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        if (vertical) {
          [0.28, 0.73].forEach(fraction => {
            const dividerX = left + hingeWidth * fraction;
            ctx.moveTo(dividerX, top);
            ctx.lineTo(dividerX, top + hingeHeight);
          });
        } else {
          [0.28, 0.73].forEach(fraction => {
            const dividerY = top + hingeHeight * fraction;
            ctx.moveTo(left, dividerY);
            ctx.lineTo(left + hingeWidth, dividerY);
          });
        }
        ctx.stroke();
        ctx.restore();
      });
    }

    if (opening.isDoor) {
      if (!opening.fixed) {
        const doorHinges = openingHingeFractions(opening);
        doorHinges.forEach(fraction => drawHingeAt(hingeIndex, fraction));
        drawDoorHandleAt(handleIndex, 0.5);
      }
      ctx.restore();
      return;
    }

    if (opening.fixed && opening.french) {
      openingHingeFractions(opening).forEach(fraction => drawHingeAt(hingeIndex, fraction));
      ctx.restore();
      return;
    }

    if (openingType === 'radial' || openingType === 'volkswagen') {
      if (!opening.fixed) drawHandleAt(handleIndex, 0.5);
      ctx.restore();
      return;
    }

    if (openingType === 'french-simple') {
      openingHingeFractions(opening).forEach(fraction => drawHingeAt(hingeIndex, fraction));
      ctx.restore();
      return;
    }

    if (openingType === 'french') {
      openingHingeFractions(opening).forEach(fraction => {
        drawHingeAt(hingeIndex, fraction);
        if (!opening.fixed) drawHingeAt(handleIndex, fraction);
      });
      if (!opening.fixed) {
        drawHandleAt(handleIndex, 0.42);
        drawHandleAt(handleIndex, 0.58);
      }
      ctx.restore();
      return;
    }

    openingHingeFractions(opening).forEach(fraction => drawHingeAt(hingeIndex, fraction));
    if (!opening.fixed || openingType === 'dual') drawHandleAt(handleIndex, 0.5);
    ctx.restore();
  }

  function drawCustomGlass(g, inner, glassBorder, mullionWidth) {
    const { x, y, fw, fh } = g;
    const type = state.shape || 'rectangle';
    const isTrapezoid = type === 'trapezoid' || type === 'trapezoid-inverted';
    function groupByMullionPosition(items) {
      const groups = [];
      [...items].sort((a, b) => Number(a.pos) - Number(b.pos)).forEach(item => {
        const pos = Number(item.pos);
        if (!Number.isFinite(pos)) return;
        let group = groups[groups.length - 1];
        if (!group || Math.abs(group.pos - pos) > 0.0001) {
          group = { pos, items: [] };
          groups.push(group);
        }
        group.items.push(item);
      });
      return groups;
    }
    const vertical = groupByMullionPosition(state.mullions);
    const horizontal = groupByMullionPosition(state.horizontalMullions);
    const boundsX = [0, ...vertical.map(group => group.pos), 1];
    const boundsY = [0, ...horizontal.map(group => group.pos), 1];
    const paneBoundsX = [inner.x, ...vertical.map(group => x + group.pos * fw), inner.x + inner.w];
    const paneBoundsY = [inner.y, ...horizontal.map(group => y + group.pos * fh), inner.y + inner.h];
    const verticalCoversRow = (group, top, bottom) =>
      !!group?.items.some(item => verticalMullionCoversRow(item, top, bottom));
    const horizontalCoversColumn = (group, left, right) =>
      !!group?.items.some(item => horizontalMullionCoversColumn(item, left, right));

    function cleanPolygon(points) {
      if (!points || points.length < 3) return [];
      const result = [];
      const epsilon = 0.0001;
      for (const point of points) {
        if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) continue;
        const previous = result[result.length - 1];
        if (!previous || Math.hypot(point.x - previous.x, point.y - previous.y) > epsilon) {
          result.push({ x: point.x, y: point.y });
        }
      }
      if (result.length > 2 &&
        Math.hypot(result[0].x - result[result.length - 1].x,
          result[0].y - result[result.length - 1].y) <= epsilon) {
        result.pop();
      }
      let changed = true;
      while (changed && result.length >= 3) {
        changed = false;
        for (let i = 0; i < result.length; i++) {
          const a = result[(i + result.length - 1) % result.length];
          const b = result[i];
          const c = result[(i + 1) % result.length];
          const abx = b.x - a.x, aby = b.y - a.y;
          const bcx = c.x - b.x, bcy = c.y - b.y;
          const cross = abx * bcy - aby * bcx;
          const scale = Math.max(1, Math.hypot(abx, aby) + Math.hypot(bcx, bcy));
          if (Math.abs(cross) <= epsilon * scale &&
            abx * bcx + aby * bcy >= -epsilon) {
            result.splice(i, 1);
            changed = true;
            break;
          }
        }
      }
      return result.length >= 3 ? result : [];
    }

    function clipPolygon(points, left, top, right, bottom) {
      const edges = [
        {
          inside: p => p.x >= left - 0.000001,
          intersect: (a, b) => {
            const dx = b.x - a.x;
            const t = Math.abs(dx) < 1e-12 ? 0 : (left - a.x) / dx;
            return { x: left, y: a.y + (b.y - a.y) * t };
          }
        },
        {
          inside: p => p.x <= right + 0.000001,
          intersect: (a, b) => {
            const dx = b.x - a.x;
            const t = Math.abs(dx) < 1e-12 ? 0 : (right - a.x) / dx;
            return { x: right, y: a.y + (b.y - a.y) * t };
          }
        },
        {
          inside: p => p.y >= top - 0.000001,
          intersect: (a, b) => {
            const dy = b.y - a.y;
            const t = Math.abs(dy) < 1e-12 ? 0 : (top - a.y) / dy;
            return { x: a.x + (b.x - a.x) * t, y: top };
          }
        },
        {
          inside: p => p.y <= bottom + 0.000001,
          intersect: (a, b) => {
            const dy = b.y - a.y;
            const t = Math.abs(dy) < 1e-12 ? 0 : (bottom - a.y) / dy;
            return { x: a.x + (b.x - a.x) * t, y: bottom };
          }
        }
      ];
      let result = cleanPolygon(points);
      for (const edge of edges) {
        const input = result;
        result = [];
        if (!input.length) break;
        let previous = input[input.length - 1];
        for (const current of input) {
          const currentInside = edge.inside(current);
          const previousInside = edge.inside(previous);
          if (currentInside) {
            if (!previousInside) result.push(edge.intersect(previous, current));
            result.push(current);
          } else if (previousInside) {
            result.push(edge.intersect(previous, current));
          }
          previous = current;
        }
        result = cleanPolygon(result);
      }
      return result;
    }

    function polygonPath(points) {
      const polygon = cleanPolygon(points);
      if (polygon.length < 3) return false;
      ctx.beginPath();
      ctx.moveTo(polygon[0].x, polygon[0].y);
      for (let i = 1; i < polygon.length; i++) {
        ctx.lineTo(polygon[i].x, polygon[i].y);
      }
      ctx.closePath();
      return true;
    }

    let outline = getShapeOutlinePoints(type, x, y, fw, fh, 0);
    outline = cleanPolygon(outline);
    const frameInner = cleanPolygon(getShapeOutlinePoints(type, x, y, fw, fh, g.t));
    if (frameInner.length < 3) return;
    const semicircleGlassOutline = type === 'semicircle'
      ? cleanPolygon(getShapeOutlinePoints(type, x, y, fw, fh, g.t + glassBorder))
      : null;
    const trapezoidGlassOutline = isTrapezoid
      ? cleanPolygon(getShapeOutlinePoints(type, x, y, fw, fh, g.t + glassBorder))
      : null;

    ctx.save();
    traceShape(type, x, y, fw, fh, g.t);
    ctx.clip();

    for (let r = 0; r < boundsY.length - 1; r++) {
      for (let c = 0; c < boundsX.length - 1; c++) {
        const rowTop = boundsY[r], rowBottom = boundsY[r + 1];
        const colLeft = boundsX[c], colRight = boundsX[c + 1];
        const edges = {
          left: c === 0 || verticalCoversRow(vertical[c - 1], rowTop, rowBottom),
          right: c === vertical.length || verticalCoversRow(vertical[c], rowTop, rowBottom),
          top: r === 0 || horizontalCoversColumn(horizontal[r - 1], colLeft, colRight),
          bottom: r === horizontal.length || horizontalCoversColumn(horizontal[r], colLeft, colRight)
        };
        const left = paneBoundsX[c] + (c > 0 && edges.left ? mullionWidth / 2 : 0);
        const right = paneBoundsX[c + 1] - (c < vertical.length && edges.right ? mullionWidth / 2 : 0);
        const top = paneBoundsY[r] + (r > 0 && edges.top ? mullionWidth / 2 : 0);
        const bottom = paneBoundsY[r + 1] - (r < horizontal.length && edges.bottom ? mullionWidth / 2 : 0);
        if (right - left <= 0 || bottom - top <= 0) continue;

        const rect = { left, right, top, bottom };
        const pane = clipPolygon(frameInner, left, top, right, bottom);
        if (pane.length < 3 || !polygonPath(pane)) continue;

        ctx.fillStyle = '#fff';
        ctx.fill();
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 0.7;
        strokePaneEdges(pane, rect, edges);

        const glassRect = isTrapezoid ? {
          left: left + (c > 0 && edges.left ? glassBorder : 0),
          right: right - (c < vertical.length && edges.right ? glassBorder : 0),
          top: top + (r > 0 && edges.top ? glassBorder : 0),
          bottom: bottom - (r < horizontal.length && edges.bottom ? glassBorder : 0)
        } : rect;
        const glass = isTrapezoid
          ? clipPolygon(
              trapezoidGlassOutline,
              glassRect.left, glassRect.top,
              glassRect.right, glassRect.bottom
            )
          : type === 'semicircle'
            ? clipPolygon(
                semicircleGlassOutline,
                left + (edges.left ? glassBorder : 0),
                top + (edges.top ? glassBorder : 0),
                right - (edges.right ? glassBorder : 0),
                bottom - (edges.bottom ? glassBorder : 0)
              )
            : getInsetPointsSelective(pane, glassBorder, rect, edges);
        if (glass.length < 3 || !polygonPath(glass)) continue;

        ctx.fillStyle = state.glassColor || '#8bd9f7';
        ctx.fill();
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 0.7;
        strokePaneEdges(glass, glassRect, edges);

        if (isTrapezoid) {
          const maxJoinDistance = Math.max(1.5, glassBorder * 2);
          const joins = [];
          const joinKeys = new Set();
          for (const point of pane) {
            let nearest = null;
            let nearestDistanceSquared = Infinity;
            for (let i = 0; i < glass.length; i++) {
              const a = glass[i];
              const b = glass[(i + 1) % glass.length];
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const lengthSquared = dx * dx + dy * dy;
              const ratio = lengthSquared > 1e-12
                ? Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared))
                : 0;
              const candidate = { x: a.x + dx * ratio, y: a.y + dy * ratio };
              const distanceSquared = (point.x - candidate.x) ** 2 + (point.y - candidate.y) ** 2;
              if (distanceSquared < nearestDistanceSquared) {
                nearestDistanceSquared = distanceSquared;
                nearest = candidate;
              }
            }
            if (!nearest || nearestDistanceSquared < 0.25 ||
                nearestDistanceSquared > maxJoinDistance * maxJoinDistance) continue;
            const key = `${Math.round(point.x * 4)},${Math.round(point.y * 4)}|${Math.round(nearest.x * 4)},${Math.round(nearest.y * 4)}`;
            if (joinKeys.has(key)) continue;
            joinKeys.add(key);
            joins.push([point, nearest]);
          }
          if (joins.length) {
            ctx.beginPath();
            joins.forEach(([a, b]) => {
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
            });
            ctx.stroke();
          }
        } else if (type !== 'circle' && type !== 'ellipse' && type !== 'semicircle') {
          ctx.beginPath();
          for (let i = 0; i < pane.length; i++) {
            const a = pane[i], b = pane[(i + 1) % pane.length];
            const q = glass[i];
            if (!q) continue;
            const onLeft = Math.abs(a.x - rect.left) < 0.75 && Math.abs(b.x - rect.left) < 0.75;
            const onRight = Math.abs(a.x - rect.right) < 0.75 && Math.abs(b.x - rect.right) < 0.75;
            const onTop = Math.abs(a.y - rect.top) < 0.75 && Math.abs(b.y - rect.top) < 0.75;
            const onBottom = Math.abs(a.y - rect.bottom) < 0.75 && Math.abs(b.y - rect.bottom) < 0.75;
            if ((onLeft && !edges.left) || (onRight && !edges.right) ||
              (onTop && !edges.top) || (onBottom && !edges.bottom)) continue;
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(q.x, q.y);
          }
          ctx.stroke();
        }
      }
    }


    if (state.selectedPart === 'glass' && state.selected?.type !== 'opening') {
      ctx.setLineDash([]);
      ctx.strokeStyle = '#1672f9';
      ctx.lineWidth = 3;
      traceShape(type, x, y, fw, fh, g.t + glassBorder);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }
  function distributeRoundedDimensions(bounds, total, minimums = 200) {
    const raw = bounds.slice(0, -1).map((start, i) =>
      Math.max(0, Number(total) * (bounds[i + 1] - start))
    );
    const mins = raw.map((_, index) => Array.isArray(minimums)
      ? Math.max(0, Number(minimums[index] ?? 200))
      : Math.max(0, Number(minimums) || 0));
    const effectiveMins = mins.reduce((sum, value) => sum + value, 0) <= Math.round(Number(total))
      ? mins
      : mins.map(() => 200);
    const values = raw.map((value, index) => Math.max(effectiveMins[index], Math.floor(value + 1e-7)));
    let remainder = Math.round(Number(total)) - values.reduce((sum, value) => sum + value, 0);

    const fractions = raw.map((value, index) => ({
      index,
      fraction: value - Math.floor(value + 1e-7)
    }));

    if (remainder > 0) {
      fractions.sort((a, b) => b.fraction - a.fraction || a.index - b.index);
      for (let i = 0; i < remainder; i++) {
        values[fractions[i % fractions.length].index]++;
      }
    } else if (remainder < 0) {
      const reducible = values.map((value, index) => ({
        index,
        slack: value - effectiveMins[index],
        fraction: fractions[index].fraction
      })).filter(item => item.slack > 0)
        .sort((a, b) => a.fraction - b.fraction || b.slack - a.slack);
      let remaining = -remainder;
      while (remaining > 0 && reducible.length) {
        let changed = false;
        for (const item of reducible) {
          if (remaining <= 0) break;
          if (values[item.index] > effectiveMins[item.index]) {
            values[item.index]--;
            remaining--;
            changed = true;
          }
        }
        if (!changed) break;
      }
    }
    return values;
  }

  function drawDimensions(g) {
    const { x, y, fw, fh, t } = g;
    const mainRekoub = rekoubEdges(g);
    const side = g.side;
    const inner = {
      x: x + t,
      y: y + t,
      w: Math.max(0, fw - 2 * t),
      h: Math.max(0, fh - 2 * t)
    };
    const color = document.body.classList.contains('dark-theme') ? '#FFFFFF' : '#000000';
    const size = Math.max(10, Math.min(14, inner.w * 0.035));
    const isMobile = g.w <= 600;
    const measureScale = getMobileDimensionScale(isMobile);
    const dimensionZoomScale = getDimensionZoomScale();
    const widthOffset = (isMobile ? 48 : 60) * measureScale;
    const heightOffset = (isMobile ? 48 : 60) * measureScale;
    const widthGap = 22.5 * measureScale;
    const heightGap = 22.5 * measureScale;
    const labelSize = 18 * measureScale * dimensionZoomScale;
    const segmentLabelSize = 16 * measureScale * dimensionZoomScale;
    const tickSize = 10 * measureScale;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = measureScale;
    ctx.setLineDash([]);
    function drawWidth(x1, x2, yy, value, type = 'width', index = null, customLabelSize = labelSize, customGap = widthGap) {
      const mid = (x1 + x2) / 2;
      const gap = Math.min((x2 - x1) / 2, customGap);
      line(x1, yy, mid - gap, yy);
      line(mid + gap, yy, x2, yy);
      line(x1, yy - tickSize, x1, yy + tickSize);
      line(x2, yy - tickSize, x2, yy + tickSize);
      dimensionText(String(value), mid, yy, customLabelSize, type, index);
    }
    function drawHeight(yy1, yy2, xx, value, type = 'height', index = null, customLabelSize = labelSize, customGap = heightGap) {
      const mid = (yy1 + yy2) / 2;
      const gap = Math.min((yy2 - yy1) / 2, customGap);
      line(xx, yy1, xx, mid - gap);
      line(xx, mid + gap, xx, yy2);
      line(xx - tickSize, yy1, xx + tickSize, yy1);
      line(xx - tickSize, yy2, xx + tickSize, yy2);
      ctx.save();
      ctx.translate(xx - 15 * measureScale, mid);
      ctx.rotate(-Math.PI / 2);
      text(String(value), 0, 16 * measureScale, customLabelSize);
      ctx.restore();
      dimensionLabels.push({
        x: xx - 15 * measureScale, y: mid, type, index,
        value: Number(value), radius: Math.max(16 * measureScale, customLabelSize)
      });
    }
    if (side && side.direction === 'bottom') {
      drawWidth(x, x + fw, y - widthOffset, state.width);
    } else {
      drawWidth(x, x + fw, y + fh + widthOffset + mainRekoub.bottom, state.width);
    }
    drawHeight(y, y + fh, x - heightOffset - mainRekoub.left, state.height);
    if (side) {
      const s = side;
      const sideFrame = state.sideFrames[0];
      const sideRekoub = (() => {
        const r = sideFrame.frameRekoubPositions || {};
        const n = sideFrame.frameRekoub === 'رکوب 40' ? 40 : sideFrame.frameRekoub === 'رکوب 60' ? 60 : 0;
        const t = n ? Math.max(1, n * (s.scale || 1) * (s.profileScale || 1)) : 0;
        return { bottom: r.bottom ? t : 0, left: r.left ? t : 0 };
      })();
      const sideWidth = state.sideFrames[0].width;
      const sideHeight = state.sideFrames[0].height;
      drawWidth(s.x, s.x + s.fw, s.y + s.fh + widthOffset + sideRekoub.bottom, sideWidth, 'sideWidth');
      drawHeight(s.y, s.y + s.fh, s.x + s.fw + heightOffset, sideHeight, 'sideHeight');
      const sideOpeningVerticalPositions = [];
      const sideOpeningHorizontalPositions = [];
      const sideGeometry = getSideFrameGeometry();
      withSideFrameState(sideFrame, sideGeometry.g, sideGeometry.inner, () => {
        state.openings.forEach(opening => {
          ensureOpeningChildren(opening);
          const openingBounds = getOpeningBounds(opening, sideGeometry.inner);
          const left = openingBounds.leftM ? Number(openingBounds.leftM.pos) : 0;
          const right = openingBounds.rightM ? Number(openingBounds.rightM.pos) : 1;
          const top = openingBounds.topM ? Number(openingBounds.topM.pos) : 0;
          const bottom = openingBounds.bottomM ? Number(openingBounds.bottomM.pos) : 1;
          opening.mullions.forEach(m => sideOpeningVerticalPositions.push(left + Number(m.pos) * (right - left)));
          opening.horizontalMullions.forEach(m => sideOpeningHorizontalPositions.push(top + Number(m.pos) * (bottom - top)));
        });
      });
      const sideVerticalBounds = [0, ...(sideFrame.mullions || []).map(m => Number(m.pos)), ...sideOpeningVerticalPositions, 1]
        .filter(Number.isFinite).map(v => Math.max(0, Math.min(1, v)))
        .sort((a, b) => a - b)
        .filter((v, i, arr) => i === 0 || Math.abs(v - arr[i - 1]) > 0.002);
      if (sideVerticalBounds.length > 2) {
        const sideColumnY = s.y + s.fh + (isMobile ? 22 * measureScale : 30) + sideRekoub.bottom;
        const sideMainBounds = [0, ...(sideFrame.mullions || []).map(m => Number(m.pos)), 1]
          .filter(Number.isFinite).map(v => Math.max(0, Math.min(1, v)))
          .sort((a, b) => a - b)
          .filter((v, i, arr) => i === 0 || Math.abs(v - arr[i - 1]) > 0.002);
        const sideColumnMinimums = sideVerticalBounds.slice(0, -1).map((b, i) => {
          const next = sideVerticalBounds[i + 1];
          return sideMainBounds.some((value, index) =>
            index < sideMainBounds.length - 1 && Math.abs(value - b) <= 0.002 && Math.abs(sideMainBounds[index + 1] - next) <= 0.002
          ) ? 200 : 300;
        });
        const sideColumnValues = distributeRoundedDimensions(sideVerticalBounds, sideWidth, sideColumnMinimums);
        sideVerticalBounds.slice(0, -1).forEach((b, i) => {
          const next = sideVerticalBounds[i + 1];
          const mainIndex = sideMainBounds.findIndex((value, index) =>
            index < sideMainBounds.length - 1 && Math.abs(value - b) <= 0.002 && Math.abs(sideMainBounds[index + 1] - next) <= 0.002
          );
          drawWidth(s.x + b * s.fw, s.x + next * s.fw, sideColumnY,
            sideColumnValues[i], mainIndex >= 0 ? 'sideColumn' : 'sideOpeningColumn', mainIndex >= 0 ? mainIndex : null, segmentLabelSize, 15 * measureScale);
        });
      }
      const sideHorizontalBounds = [0, ...(sideFrame.horizontalMullions || []).map(m => Number(m.pos)), ...sideOpeningHorizontalPositions, 1]
        .filter(Number.isFinite).map(v => Math.max(0, Math.min(1, v)))
        .sort((a, b) => a - b)
        .filter((v, i, arr) => i === 0 || Math.abs(v - arr[i - 1]) > 0.002);
      if (sideHorizontalBounds.length > 2) {
        const sideRowX = s.x + s.fw + (isMobile ? 22 * measureScale : 30);
        const sideMainBounds = [0, ...(sideFrame.horizontalMullions || []).map(m => Number(m.pos)), 1]
          .filter(Number.isFinite).map(v => Math.max(0, Math.min(1, v)))
          .sort((a, b) => a - b)
          .filter((v, i, arr) => i === 0 || Math.abs(v - arr[i - 1]) > 0.002);
        const sideRowMinimums = sideHorizontalBounds.slice(0, -1).map((b, i) => {
          const next = sideHorizontalBounds[i + 1];
          return sideMainBounds.some((value, index) =>
            index < sideMainBounds.length - 1 && Math.abs(value - b) <= 0.002 && Math.abs(sideMainBounds[index + 1] - next) <= 0.002
          ) ? 200 : 300;
        });
        const sideRowValues = distributeRoundedDimensions(sideHorizontalBounds, sideHeight, sideRowMinimums);
        sideHorizontalBounds.slice(0, -1).forEach((b, i) => {
          const next = sideHorizontalBounds[i + 1];
          const mainIndex = sideMainBounds.findIndex((value, index) =>
            index < sideMainBounds.length - 1 && Math.abs(value - b) <= 0.002 && Math.abs(sideMainBounds[index + 1] - next) <= 0.002
          );
          drawHeight(s.y + b * s.fh, s.y + next * s.fh, sideRowX,
            sideRowValues[i], mainIndex >= 0 ? 'sideRow' : 'sideOpeningRow', mainIndex >= 0 ? mainIndex : null, segmentLabelSize, 15 * measureScale);
        });
      }
      const connectorWidth = Number(state.sideFrames[0].connectorWidth) || 78;
      const connectorLabelSize = 12 * measureScale * dimensionZoomScale;
      if (s.direction === 'right') {
        const c = s.connector;
        drawWidth(c.x, c.x + c.w, c.y - (isMobile ? 18 * measureScale : 24), connectorWidth,
          'connectorWidth', null, connectorLabelSize, 10 * measureScale);
      } else if (s.direction === 'bottom') {
        const c = s.connector;
        drawHeight(c.y, c.y + c.h, c.x + c.w + (isMobile ? 18 * measureScale : 24), connectorWidth,
          'connectorWidth', null, connectorLabelSize, 10 * measureScale);
      }
    }
    const openingVerticalPositions = [];
    const openingHorizontalPositions = [];
    const groupMullionsByPosition = items => {
      const groups = [];
      [...items].sort((a, b) => Number(a.pos) - Number(b.pos)).forEach(item => {
        const previous = groups[groups.length - 1];
        if (previous && Math.abs(Number(item.pos) - previous.pos) <= 0.002) {
          previous.items.push(item);
          previous.pos = previous.items.reduce((sum, part) => sum + Number(part.pos), 0) / previous.items.length;
        } else {
          groups.push({ pos: Number(item.pos), items: [item] });
        }
      });
      return groups;
    };
    const mainInner = getInner();
    state.openings.forEach((opening, openingIndex) => {
      ensureOpeningChildren(opening);
      const childGrid = getOpeningChildGridBounds(opening, geom(), mainInner);
      groupMullionsByPosition(opening.mullions).forEach((group, childIndex) => {
        const localPos = Math.max(0, Math.min(1, group.pos));
        openingVerticalPositions.push({
          pos: childGrid.left + localPos * (childGrid.right - childGrid.left),
          openingIndex, childIndex,
          globalMullion: group.items.some(item => item.globalMullion) || group.items.length > 1
        });
      });
      groupMullionsByPosition(opening.horizontalMullions).forEach((group, childIndex) => {
        const localPos = Math.max(0, Math.min(1, group.pos));
        openingHorizontalPositions.push({
          pos: childGrid.top + localPos * (childGrid.bottom - childGrid.top),
          openingIndex, childIndex,
          globalMullion: group.items.some(item => item.globalMullion) || group.items.length > 1
        });
      });
    });
    const findOpeningBoundary = (items, position) =>
      items.find(item => Math.abs(item.pos - position) <= 0.002) || null;
    const mainVerticalGroups = groupMullionsByPosition(state.mullions);
    const mainHorizontalGroups = groupMullionsByPosition(state.horizontalMullions);
    const mainGlobalVerticalPositions = mainVerticalGroups
      .filter(group => group.items.some(item => item.globalMullion) || group.items.length > 1 ||
        openingVerticalPositions.some(item => Math.abs(item.pos - group.pos) <= 0.002))
      .map(group => group.pos);
    const mainGlobalHorizontalPositions = mainHorizontalGroups
      .filter(group => group.items.some(item => item.globalMullion) || group.items.length > 1 ||
        openingHorizontalPositions.some(item => Math.abs(item.pos - group.pos) <= 0.002))
      .map(group => group.pos);
    const globalVerticalPositions = [
      ...mainGlobalVerticalPositions,
      ...openingVerticalPositions
        .filter(item => item.globalMullion || mainGlobalVerticalPositions.some(pos => Math.abs(pos - item.pos) <= 0.002))
        .map(item => item.pos)
    ];
    const globalHorizontalPositions = [
      ...mainGlobalHorizontalPositions,
      ...openingHorizontalPositions
        .filter(item => item.globalMullion || mainGlobalHorizontalPositions.some(pos => Math.abs(pos - item.pos) <= 0.002))
        .map(item => item.pos)
    ];
    const mainVerticalBounds = [0, ...state.mullions.map(m => m.pos), 1]
      .filter(Number.isFinite).map(v => Math.max(0, Math.min(1, v)))
      .sort((a, b) => a - b)
      .filter((v, i, arr) => i === 0 || Math.abs(v - arr[i - 1]) > 0.002);
    const verticalBounds = [
      ...mainVerticalBounds,
      ...openingVerticalPositions.map(item => item.pos)
    ].filter(Number.isFinite).map(v => Math.max(0, Math.min(1, v)))
      .sort((a, b) => a - b)
      .filter((v, i, arr) => i === 0 || Math.abs(v - arr[i - 1]) > 0.002);
    if (verticalBounds.length > 2) {
      const columnY = side?.direction === 'bottom' ? y - (isMobile ? 22 * measureScale : 30) : y + fh + (isMobile ? 22 * measureScale : 30) + mainRekoub.bottom;
      const columnMinimums = verticalBounds.slice(0, -1).map((b, i) => {
        const next = verticalBounds[i + 1];
        return mainVerticalBounds.some((value, index) =>
          index < mainVerticalBounds.length - 1 && Math.abs(value - b) <= 0.002 && Math.abs(mainVerticalBounds[index + 1] - next) <= 0.002
        ) ? 200 : 300;
      });
      const columnValues = distributeRoundedDimensions(verticalBounds, state.width, columnMinimums);
      verticalBounds.slice(0, -1).forEach((b, i) => {
        const r = verticalBounds[i + 1];
        const sx = x + b * fw;
        const ex = x + r * fw;
        const mainIndex = mainVerticalBounds.findIndex((value, index) =>
          index < mainVerticalBounds.length - 1 &&
          Math.abs(value - b) <= 0.002 && Math.abs(mainVerticalBounds[index + 1] - r) <= 0.002
        );
        const touchesGlobalMullion = globalVerticalPositions.some(pos =>
          Math.abs(pos - b) <= 0.002 || Math.abs(pos - r) <= 0.002
        );
        // توزیع باقیمانده را بین قطعات انجام می‌دهد تا جمع دقیقاً برابر عرض کل شود.
        const measuredColumnValue = columnValues[i];
        if (mainIndex >= 0) {
          drawWidth(sx, ex, columnY, measuredColumnValue, 'column', mainIndex, segmentLabelSize, 15 * measureScale);
        } else {
          const endChild = findOpeningBoundary(openingVerticalPositions, r);
          const startChild = findOpeningBoundary(openingVerticalPositions, b);
          const childBoundary = endChild || startChild;
          const gapIndex = endChild ? endChild.childIndex : startChild ? startChild.childIndex + 1 : null;
          drawWidth(sx, ex, columnY, measuredColumnValue, 'openingColumn', gapIndex, segmentLabelSize, 15 * measureScale);
          const label = dimensionLabels[dimensionLabels.length - 1];
          if (label && childBoundary && Number.isInteger(gapIndex)) {
            label.openingIndex = childBoundary.openingIndex;
            label.gapIndex = gapIndex;
          }
        }
      });
    }
    const mainHorizontalBounds = [0, ...state.horizontalMullions.map(m => m.pos), 1]
      .filter(Number.isFinite).map(v => Math.max(0, Math.min(1, v)))
      .sort((a, b) => a - b)
      .filter((v, i, arr) => i === 0 || Math.abs(v - arr[i - 1]) > 0.002);
    const horizontalBounds = [
      ...mainHorizontalBounds,
      ...openingHorizontalPositions.map(item => item.pos)
    ].filter(Number.isFinite).map(v => Math.max(0, Math.min(1, v)))
      .sort((a, b) => a - b)
      .filter((v, i, arr) => i === 0 || Math.abs(v - arr[i - 1]) > 0.002);
    if (horizontalBounds.length > 2) {
      const rowX = x - (isMobile ? 22 * measureScale : 30) - mainRekoub.left;
      const rowMinimums = horizontalBounds.slice(0, -1).map((b, i) => {
        const next = horizontalBounds[i + 1];
        return mainHorizontalBounds.some((value, index) =>
          index < mainHorizontalBounds.length - 1 && Math.abs(value - b) <= 0.002 && Math.abs(mainHorizontalBounds[index + 1] - next) <= 0.002
        ) ? 200 : 300;
      });
      const rowValues = distributeRoundedDimensions(horizontalBounds, state.height, rowMinimums);
      horizontalBounds.slice(0, -1).forEach((b, i) => {
        const next = horizontalBounds[i + 1];
        const sy = y + b * fh;
        const ey = y + next * fh;
        const mainIndex = mainHorizontalBounds.findIndex((value, index) =>
          index < mainHorizontalBounds.length - 1 &&
          Math.abs(value - b) <= 0.002 && Math.abs(mainHorizontalBounds[index + 1] - next) <= 0.002
        );
        const touchesGlobalMullion = globalHorizontalPositions.some(pos =>
          Math.abs(pos - b) <= 0.002 || Math.abs(pos - next) <= 0.002
        );
        // توزیع باقیمانده را بین قطعات انجام می‌دهد تا جمع دقیقاً برابر ارتفاع کل شود.
        const measuredRowValue = rowValues[i];
        if (mainIndex >= 0) {
          drawHeight(sy, ey, rowX, measuredRowValue, 'row', mainIndex, segmentLabelSize, 15 * measureScale);
        } else {
          const endChild = findOpeningBoundary(openingHorizontalPositions, next);
          const startChild = findOpeningBoundary(openingHorizontalPositions, b);
          const childBoundary = endChild || startChild;
          const gapIndex = endChild ? endChild.childIndex : startChild ? startChild.childIndex + 1 : null;
          drawHeight(sy, ey, rowX, measuredRowValue, 'openingRow', gapIndex, segmentLabelSize, 15 * measureScale);
          const label = dimensionLabels[dimensionLabels.length - 1];
          if (label && childBoundary && Number.isInteger(gapIndex)) {
            label.openingIndex = childBoundary.openingIndex;
            label.gapIndex = gapIndex;
          }
        }
      });
    }
    ctx.restore();
  }
  function renderSettings() {
    const box = $('partSettings');
    if (!box) return;
    const selectHTML = (title, options, selected, attr, getName = o => typeof o === 'object' ? o.name : o) => {
      if (!Array.isArray(options) || !options.length) {
        return `<div class="setting-field"><div class="option-title">${title}</div><p class="hint">برای این بخش، موردی در مدیریت اطلاعات پایه طراحی ثبت نشده است.</p></div>`;
      }
      const current = options.find(o => getName(o) === selected) || options[0];
      return `
        <div class="setting-field">
          <div class="option-title">${title}</div>
          <div class="custom-select">
            <button type="button" class="option-btn" data-toggle="${attr}"><span>${getName(current)}</span><i class="ti ti-chevron-down"></i></button>
            <div class="custom-select-menu">${options.map(o => { const value = getName(o); return `<button type="button" class="custom-option ${value === selected ? 'active' : ''}" data-value="${value}" data-type="${attr}">${value}</button>`; }).join('')}</div>
          </div>
        </div>`;
    };
    const opening = state.selected?.type === 'opening'
      ? state.openings[state.selected.index]
      : state.selected?.type === 'sideOpening'
        ? state.sideFrames[0]?.openings?.[state.selected.index]
        : null;
    const selectedPanel = state.selected?.type === 'openingChildPanel'
      ? state.openings[state.selected.openingIndex]?.panels?.[state.selected.index]
      : state.selected?.type === 'sidePanel'
        ? state.sideFrames[0]?.panels?.[state.selected.index]
        : state.selected?.type === 'panel' ? state.panels[state.selected.index] : null;
    if (state.selectedPart === 'connection') {
      const side = state.sideFrames[0];
      const connectionOptions = [
        { name: 'لوله و آپاتور - عرض ۷۸', width: 78 },
        { name: 'اتصال ۱۳۵ - عرض ۶۳', width: 63 },
        { name: 'اتصال ۹۰ - عرض ۱۳۰', width: 130 },
        { name: 'اتصال قاب - عرض ۳', width: 3 },
        { name: 'ارتفاع دهنده ۳۵ - عرض ۳۵', width: 35 }
      ];
      const current = connectionOptions.find(o => o.width === (Number(side?.connectorWidth) || 78)) || connectionOptions[0];
      box.innerHTML = `<div class="part-heading">تنظیمات اتصال</div>
        ${selectHTML('نوع اتصال و عرض', connectionOptions, current.name, 'connectionType')}`;
    } else if (state.selectedPart === 'frame' || state.selectedPart === 'sideFrame') {
      box.innerHTML = `<div class="part-heading">تنظیمات فریم</div>
        ${selectHTML('مدل فریم', frameOptions, state.frameType, 'frame')}
        ${selectHTML('رکوب', rekoubOptions, state.selectedPart === 'sideFrame' ? (state.sideFrames[0]?.frameRekoub || 'خیر') : state.frameRekoub, 'rekoub')}
        <div class="setting-field rekoub-position"><div class="option-title">موقعیت رکوب</div>
          <div class="rekoub-positions">${[['right','راست'],['left','چپ'],['top','بالا'],['bottom','پایین']].map(([key,label]) =>
            `<label class="rekoub-switch"><span class="rekoub-switch-label">${label}</span><input type="checkbox" data-rekoub-position="${key}" ${(state.selectedPart === 'sideFrame' ? state.sideFrames[0]?.frameRekoubPositions : state.frameRekoubPositions)?.[key] ? 'checked' : ''}><span class="rekoub-switch-track" aria-hidden="true"><span class="rekoub-switch-knob"></span></span></label>`).join('')}</div>
        </div>`;
    } else if (['openingFrame', 'sideOpeningFrame'].includes(state.selectedPart) || opening && ['openingFrame', 'sideOpeningFrame'].includes(state.selectedPart)) {
      box.innerHTML = `<div class="part-heading">${opening?.isDoor ? 'تنظیمات فریم در' : 'تنظیمات فریم پنجره'}</div>
        ${selectHTML('نوع سش', sashOptions, opening?.sashType || (opening?.isDoor ? 'سش در' : 'سش پنجره'), 'sash')}
        ${selectHTML('یراق', hardwareOptions, opening?.hardware || hardwareOptions[0], 'hardware')}
        ${selectHTML('نوع یراق', hardwareTypeOptions, opening?.hardwareType || hardwareTypeOptions[0], 'hardwareType')}
        ${selectHTML('قفل', lockOptions, opening?.lockType || lockOptions[0], 'lock')}`;
    } else if (selectedPanel) {
      const panel = selectedPanel;
      const panelOptions = panelSizeOptions.map(size => ({ name: `پنل ${size}`, size }));
      const currentSize = Number(panel.panelSize) || 120;
      const currentPanelName = (panelOptions.find(o => Math.abs(o.size - currentSize) < 0.01) || panelOptions[1]).name;
      box.innerHTML = `<div class="part-heading">تنظیمات پنل</div>
        ${selectHTML('پنل', panelTypeOptions, panel.panelType || state.panelType, 'panelType')}
        ${selectHTML('اندازه پنل', panelOptions, currentPanelName, 'panelSize')}
        ${selectHTML('زهوار', beadOptions, panel.beadType || state.beadType, 'panelBead')}`;
    } else if (state.selectedPart === 'openingGlass' || state.selectedPart === 'sideOpeningGlass') {
      box.innerHTML = `<div class="part-heading">تنظیمات شیشه ${opening?.isDoor ? 'در' : 'پنجره'}</div>
        ${selectHTML('ترکیب و رنگ شیشه', glassOptions, state.glassType, 'glass')}
        ${selectHTML('توری', meshOptions, opening?.meshType || 'بدون توری', 'openingMesh')}
        ${selectHTML('زهوار', beadOptions, state.beadType, 'bead')}`;
    } else if (state.selectedPart === 'glass' || state.selectedPart === 'sideGlass') {
      box.innerHTML = `<div class="part-heading">تنظیمات شیشه</div>
        ${selectHTML('ترکیب و رنگ شیشه', glassOptions, state.glassType, 'glass')}
        ${selectHTML('توری', meshOptions, state.meshType, 'mesh')}
        ${selectHTML('زهوار', beadOptions, state.beadType, 'bead')}`;
    } else if (state.selectedPart === 'mullion' || state.selectedPart === 'horizontalMullion') {
      box.innerHTML = `<div class="part-heading">تنظیمات مولین</div>${selectHTML('مولین', mullionOptions, state.mullionType, 'mullionType')}`;
    } else {
      box.innerHTML = state.selected || state.selectedPart
        ? '<p class="hint">برای تنظیم فریم، پنجره یا در، شیشه، مولین یا پنل روی همان قسمت در نقشه کلیک کنید.</p>'
        : '<p class="hint">برای تنظیم فریم، پنجره یا در، شیشه، مولین یا پنل روی همان قسمت در نقشه کلیک کنید.</p>';
      return;
    }
    if (settingsBody?.contains(box)) {
      box.insertAdjacentHTML('beforeend', `
        <div class="dialog-actions part-settings-actions">
          <button type="button" data-settings-cancel>لغو</button>
          <button type="button" class="primary" data-settings-apply>تغییر</button>
        </div>`);
      box.querySelector('[data-settings-cancel]')?.addEventListener('click', closeCanvasSettings);
      box.querySelector('[data-settings-apply]')?.addEventListener('click', commitCanvasSettings);
    }
    box.querySelectorAll('[data-rekoub-position]').forEach(input => input.addEventListener('change', () => {
      const isDialogEdit = settingsBody?.contains(box);
      const target = state.selectedPart === 'sideFrame' ? state.sideFrames[0] : state;
      if (!target) return;
      if (!isDialogEdit) saveHistory();
      target.frameRekoubPositions = { ...(target.frameRekoubPositions || {}), [input.dataset.rekoubPosition]: input.checked };
      if (!isDialogEdit) draw();
    }));
    box.querySelectorAll('[data-toggle]').forEach(btn => btn.addEventListener('click', () => {
      const menu = btn.nextElementSibling, open = menu.classList.contains('open');
      box.querySelectorAll('.custom-select-menu').forEach(m => m.classList.remove('open'));
      box.querySelectorAll('.option-btn').forEach(b => b.classList.remove('open'));
      if (!open) { menu.classList.add('open'); btn.classList.add('open'); }
    }));
    box.querySelectorAll('.custom-option').forEach(btn => btn.addEventListener('click', () => {
      const isDialogEdit = settingsBody?.contains(box);
      const value = btn.dataset.value, type = btn.dataset.type;
      let itemDetailsChanged = false;
      if (!isDialogEdit) saveHistory();
      if (type === 'connectionType') {
        const option = [
          { name: 'لوله و آپاتور - عرض ۷۸', width: 78 },
          { name: 'اتصال ۱۳۵ - عرض ۶۳', width: 63 },
          { name: 'اتصال ۹۰ - عرض ۱۳۰', width: 130 },
          { name: 'اتصال قاب - عرض ۳', width: 3 },
          { name: 'ارتفاع دهنده ۳۵ - عرض ۳۵', width: 35 }
        ].find(o => o.name === value);
        if (option && state.sideFrames[0]) {
          state.sideFrames[0].connectorType = option.name;
          state.sideFrames[0].connectorWidth = option.width;
        }
      }
      else if (type === 'frame') {
        const option = frameOptions.find(o => o.name === value);
        if (option) {
          state.frameType = option.name;
          state.frame = option.size;
          if (state.itemDetails) {
            state.itemDetails.profileName = option.name;
            itemDetailsChanged = true;
          }
        }
      }
      else if (type === 'rekoub') {
        const target = state.selectedPart === 'sideFrame' ? state.sideFrames[0] : state;
        if (target) target.frameRekoub = value;
      }
      else if (type === 'mullionType') { state.mullionType = value; state.mullionWidth = value === 'مولین متحرک' ? 20 : 40; }
      else if (type === 'panelType') { state.panelType = value; const panel = state.selected?.type === 'openingChildPanel' ? state.openings[state.selected.openingIndex]?.panels?.[state.selected.index] : state.selected?.type === 'sidePanel' ? state.sideFrames[0]?.panels?.[state.selected.index] : state.panels[state.selected?.index]; if (panel) panel.panelType = value; }
      else if (type === 'panelBead') { const panel = state.selected?.type === 'openingChildPanel' ? state.openings[state.selected.openingIndex]?.panels?.[state.selected.index] : state.selected?.type === 'sidePanel' ? state.sideFrames[0]?.panels?.[state.selected.index] : state.panels[state.selected?.index]; if (panel) panel.beadType = value; }
      else if (type === 'panelSize') { const match = value.match(/[0-9۰-۹]+(?:[.٫][0-9۰-۹]+)?/); if (match && ['panel', 'openingChildPanel', 'sidePanel'].includes(state.selected?.type)) { const normalized = match[0].replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace('٫', '.'); const panel = state.selected.type === 'openingChildPanel' ? state.openings[state.selected.openingIndex]?.panels?.[state.selected.index] : state.selected.type === 'sidePanel' ? state.sideFrames[0]?.panels?.[state.selected.index] : state.panels[state.selected.index]; if (panel) panel.panelSize = Number(normalized); } }
      else if (type === 'glass') {
        const option = glassOptions.find(o => o.name === value);
        if (option) {
          state.glassType = option.name;
          state.glassColor = option.color;
          if (state.itemDetails) {
            state.itemDetails.glassName = option.name;
            itemDetailsChanged = true;
          }
        }
      }
      else if (type === 'mesh') state.meshType = value;
      else if (type === 'bead') state.beadType = value;
      else if (opening) {
        if (type === 'sash') opening.sashType = value;
        else if (type === 'hardware') {
          opening.hardware = value;
          if (state.itemDetails) {
            state.itemDetails.accessoryName = value;
            itemDetailsChanged = true;
          }
        }
        else if (type === 'hardwareType') opening.hardwareType = value;
        else if (type === 'openingMesh') opening.meshType = value;
        else if (type === 'lock') opening.lockType = value;
      }
      renderSettings();
      if (itemDetailsChanged) {
        renderItemSelectionMenu();
        queueActiveTempDesignSync();
      }
      if (!isDialogEdit) draw();
    }));
  }
  function point(e) {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  function hitOpeningChild(p, opening, g, inner, openingIndex) {
    ensureOpeningChildren(opening);
    let found = null;
    withOpeningChildState(opening, g, inner, () => {
      const scale = g.scale || 1;
      const mw = Math.max(3, state.mullionWidth * scale * getMobileDimensionScale(window.matchMedia('(max-width: 600px)').matches));
      for (let i = state.mullions.length - 1; i >= 0; i--) {
        const m = state.mullions[i];
        const x = g.x + m.pos * g.fw;
        const range = getMullionRange(m, 'vertical');
        if (Math.abs(p.x - x) <= Math.max(12, mw) &&
            p.y >= inner.y + range.first * inner.h - 5 &&
            p.y <= inner.y + range.last * inner.h + 5) {
          found = { type: 'openingChildMullion', axis: 'vertical', index: i, openingIndex };
          return;
        }
      }
      for (let i = state.horizontalMullions.length - 1; i >= 0; i--) {
        const m = state.horizontalMullions[i];
        const y = g.y + m.pos * g.fh;
        const range = getMullionRange(m, 'horizontal');
        if (Math.abs(p.y - y) <= Math.max(12, mw) &&
            p.x >= inner.x + range.first * inner.w - 5 &&
            p.x <= inner.x + range.last * inner.w + 5) {
          found = { type: 'openingChildMullion', axis: 'horizontal', index: i, openingIndex };
          return;
        }
      }
      const gb = Math.max(1, state.glassBorder * scale * getMobileDimensionScale(window.matchMedia('(max-width: 600px)').matches));
      for (let i = state.panels.length - 1; i >= 0; i--) {
        const panel = state.panels[i];
        const lm = state.mullions.find(m => m.id === panel.leftId);
        const rm = state.mullions.find(m => m.id === panel.rightId);
        const tm = state.horizontalMullions.find(m => m.id === panel.topId);
        const bm = state.horizontalMullions.find(m => m.id === panel.bottomId);
        const left = (lm ? g.x + lm.pos * g.fw + mw / 2 : inner.x) + gb;
        const right = (rm ? g.x + rm.pos * g.fw - mw / 2 : inner.x + inner.w) - gb;
        const top = (tm ? g.y + tm.pos * g.fh + mw / 2 : inner.y) + gb;
        const bottom = (bm ? g.y + bm.pos * g.fh - mw / 2 : inner.y + inner.h) - gb;
        if (p.x >= left && p.x <= right && p.y >= top && p.y <= bottom) {
          found = { type: 'openingChildPanel', index: i, openingIndex };
          return;
        }
      }
    });
    return found;
  }

  function hit(p) {
    const g = geom();
    const inner = getInner();
    for (let i = state.openings.length - 1; i >= 0; i--) {
      const b = getOpeningBounds(state.openings[i], inner);
      const scale = g.scale || 1;
      const ft = Math.max(1, state.sashFrame * (state.openings[i].isDoor ? 1.45 : 1) * scale * getMobileDimensionScale(window.matchMedia('(max-width: 600px)').matches));
      const gb = Math.max(1, state.glassBorder * scale * getMobileDimensionScale(window.matchMedia('(max-width: 600px)').matches));
      const overlap = Math.min(3, ft * 0.15);
      const ox = b.x - (!b.leftM ? overlap : 0);
      const oy = b.y - (!b.topM ? overlap : 0);
      const ow = b.w + (!b.leftM ? overlap : 0) + (!b.rightM ? overlap : 0);
      const oh = b.h + (!b.topM ? overlap : 0) + (!b.bottomM ? overlap : 0);
      if (p.x < ox || p.x > ox + ow || p.y < oy || p.y > oy + oh) continue;
      if ((state.shape || 'rectangle') !== 'rectangle' && !pointInShape(p, g.x, g.y, g.fw, g.fh, g.t)) continue;
      if (
        p.x <= ox + 5 || p.x >= ox + ow - 5 ||
        p.y <= oy + 5 || p.y >= oy + oh - 5
      ) return { type: 'opening', index: i };
      const gx = ox + ft + gb;
      const gy = oy + ft + gb;
      const gw = Math.max(0, ow - 2 * (ft + gb));
      const gh = Math.max(0, oh - 2 * (ft + gb));
      const childGrid = getOpeningChildGridBounds(state.openings[i], g, inner);
      const childG = { x: childGrid.x, y: childGrid.y, fw: childGrid.w, fh: childGrid.h, t: 0, scale };
      const childInner = { x: ox + ft, y: oy + ft, w: Math.max(0, ow - ft * 2), h: Math.max(0, oh - ft * 2) };
      const childHit = hitOpeningChild(p, state.openings[i], childG, childInner, i);
      if (childHit) return childHit;
      if (p.x >= gx && p.x <= gx + gw &&
        p.y >= gy && p.y <= gy + gh) {
        return { type: 'openingGlass', index: i };
      }
      return { type: 'openingFrame', index: i };
    }
    const insideMainShapeContent = pointInShape(p, g.x, g.y, g.fw, g.fh, g.t);
    if (insideMainShapeContent) {
      for (let i = state.mullions.length - 1; i >= 0; i--) {
        const m = state.mullions[i];
        const mx = g.x + m.pos * g.fw;
        const range = getMullionRange(m, 'vertical');
        if (
          Math.abs(p.x - mx) < Math.max(12, state.mullionWidth * g.scale * (g.profileScale || 1)) &&
          p.y >= inner.y + range.first * inner.h - 4 &&
          p.y <= inner.y + range.last * inner.h + 4
        ) return { type: 'mullion', index: i };
      }
      for (let i = state.horizontalMullions.length - 1; i >= 0; i--) {
        const m = state.horizontalMullions[i];
        const my = g.y + m.pos * g.fh;
        const range = getMullionRange(m, 'horizontal');
        if (
          Math.abs(p.y - my) < 12 &&
          p.x >= inner.x + range.first * inner.w - 4 &&
          p.x <= inner.x + range.last * inner.w + 4
        ) return { type: 'horizontalMullion', index: i };
      }
      for (let i = state.panels.length - 1; i >= 0; i--) {
        const panel = state.panels[i];
        const lm = state.mullions.find(m => m.id === panel.leftId);
        const rm = state.mullions.find(m => m.id === panel.rightId);
        const tm = state.horizontalMullions.find(m => m.id === panel.topId);
        const bm = state.horizontalMullions.find(m => m.id === panel.bottomId);
        const mw = Math.max(3, state.mullionWidth * (g.scale || 1) * (g.profileScale || 1));
        const gb = Math.max(1, state.glassBorder * (g.scale || 1) * (g.profileScale || 1));
        const left = (lm ? g.x + lm.pos * g.fw + mw / 2 : inner.x) + gb;
        const right = (rm ? g.x + rm.pos * g.fw - mw / 2 : inner.x + inner.w) - gb;
        const top = (tm ? g.y + tm.pos * g.fh + mw / 2 : inner.y) + gb;
        const bottom = (bm ? g.y + bm.pos * g.fh - mw / 2 : inner.y + inner.h) - gb;
        if (p.x >= left && p.x <= right && p.y >= top && p.y <= bottom) {
          return { type: 'panel', index: i };
        }
      }
    }
    if (g.side && state.sideFrames[0]) {
      const sideFrame = state.sideFrames[0];
      ensureSideFrameChildren(sideFrame);
      const sg = { ...g.side, profileScale: g.side.profileScale || 1 };
      const sideInner = {
        x: sg.x + sg.t, y: sg.y + sg.t,
        w: Math.max(0, sg.fw - 2 * sg.t),
        h: Math.max(0, sg.fh - 2 * sg.t)
      };
      const sideContentHit = withSideFrameState(sideFrame, sg, sideInner, () => {
        const scale = sg.scale || 1;
        const mobileScale = getMobileDimensionScale(window.matchMedia('(max-width: 600px)').matches);
        for (let i = state.openings.length - 1; i >= 0; i--) {
          const opening = state.openings[i];
          const b = getOpeningBounds(opening, sideInner);
          const ft = Math.max(1, state.sashFrame * (opening.isDoor ? 1.45 : 1) * scale * mobileScale);
          const gb = Math.max(1, state.glassBorder * scale * mobileScale);
          const overlap = Math.min(3, ft * 0.15);
          const ox = b.x - (!b.leftM ? overlap : 0);
          const oy = b.y - (!b.topM ? overlap : 0);
          const ow = b.w + (!b.leftM ? overlap : 0) + (!b.rightM ? overlap : 0);
          const oh = b.h + (!b.topM ? overlap : 0) + (!b.bottomM ? overlap : 0);
          if (p.x < ox || p.x > ox + ow || p.y < oy || p.y > oy + oh) continue;
          if (p.x <= ox + 5 || p.x >= ox + ow - 5 || p.y <= oy + 5 || p.y >= oy + oh - 5) {
            return { type: 'sideOpening', index: i };
          }
          const gx = ox + ft + gb;
          const gy = oy + ft + gb;
          const gw = Math.max(0, ow - 2 * (ft + gb));
          const gh = Math.max(0, oh - 2 * (ft + gb));
          if (p.x >= gx && p.x <= gx + gw && p.y >= gy && p.y <= gy + gh) {
            return { type: 'sideOpeningGlass', index: i };
          }
          return { type: 'sideOpeningFrame', index: i };
        }
        for (let i = state.mullions.length - 1; i >= 0; i--) {
          const m = state.mullions[i];
          const mx = sg.x + m.pos * sg.fw;
          const range = getMullionRange(m, 'vertical');
          if (Math.abs(p.x - mx) < Math.max(12, state.mullionWidth * scale * mobileScale) &&
              p.y >= sideInner.y + range.first * sideInner.h - 4 &&
              p.y <= sideInner.y + range.last * sideInner.h + 4) {
            return { type: 'sideMullion', index: i };
          }
        }
        for (let i = state.horizontalMullions.length - 1; i >= 0; i--) {
          const m = state.horizontalMullions[i];
          const my = sg.y + m.pos * sg.fh;
          const range = getMullionRange(m, 'horizontal');
          if (Math.abs(p.y - my) < Math.max(12, state.mullionWidth * scale * mobileScale) &&
              p.x >= sideInner.x + range.first * sideInner.w - 4 &&
              p.x <= sideInner.x + range.last * sideInner.w + 4) {
            return { type: 'sideHorizontalMullion', index: i };
          }
        }
        for (let i = state.panels.length - 1; i >= 0; i--) {
          const panel = state.panels[i];
          const lm = state.mullions.find(m => m.id === panel.leftId);
          const rm = state.mullions.find(m => m.id === panel.rightId);
          const tm = state.horizontalMullions.find(m => m.id === panel.topId);
          const bm = state.horizontalMullions.find(m => m.id === panel.bottomId);
          const mw = Math.max(3, state.mullionWidth * scale * mobileScale);
          const gb = Math.max(1, state.glassBorder * scale * mobileScale);
          const left = (lm ? sg.x + lm.pos * sg.fw + mw / 2 : sideInner.x) + gb;
          const right = (rm ? sg.x + rm.pos * sg.fw - mw / 2 : sideInner.x + sideInner.w) - gb;
          const top = (tm ? sg.y + tm.pos * sg.fh + mw / 2 : sideInner.y) + gb;
          const bottom = (bm ? sg.y + bm.pos * sg.fh - mw / 2 : sideInner.y + sideInner.h) - gb;
          if (p.x >= left && p.x <= right && p.y >= top && p.y <= bottom) {
            return { type: 'sidePanel', index: i };
          }
        }
        return null;
      });
      if (sideContentHit) return sideContentHit;
      if (p.x >= sideInner.x && p.x <= sideInner.x + sideInner.w &&
          p.y >= sideInner.y && p.y <= sideInner.y + sideInner.h) return null;
      if (p.x >= sg.x && p.x <= sg.x + sg.fw && p.y >= sg.y && p.y <= sg.y + sg.fh) return { type: 'sideFrame' };
    }
    if (g.side?.connector) {
      const c = g.side.connector;
      if (p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h) {
        return { type: 'connection' };
      }
    }
    if (g.side) {
      const st = g.side.t;
      if (p.x >= g.side.x + st && p.x <= g.side.x + g.side.fw - st && p.y >= g.side.y + st && p.y <= g.side.y + g.side.fh - st) return null;
      if (p.x >= g.side.x && p.x <= g.side.x + g.side.fw && p.y >= g.side.y && p.y <= g.side.y + g.side.fh) return { type: 'frame' };
    }
    if (pointInShape(p, g.x, g.y, g.fw, g.fh, g.t)) return null;
    if (pointInShape(p, g.x, g.y, g.fw, g.fh)) return { type: 'frame' };
    return null;
  }
  let messageTimer = null;
  let removeTimer = null;
  function showMessage(textMsg, type = "success", timer = 3000) {
    const previousMessage = document.getElementById("project-global-message");
    previousMessage?.remove();
    clearTimeout(messageTimer);
    clearTimeout(removeTimer);

    const message = document.createElement("div");
    message.id = "project-global-message";
    const messageType = ["success", "error", "warning", "info"].includes(String(type).toLowerCase())
      ? String(type).toLowerCase()
      : "info";
    const messageIcons = {
      success: "ti ti-check",
      error: "ti ti-alert-circle",
      warning: "ti ti-alert-triangle",
      info: "ti ti-info-circle"
    };

    message.className = `project-message is-toast ${messageType}`;
    message.setAttribute("role", messageType === "error" ? "alert" : "status");
    message.setAttribute("aria-live", messageType === "error" ? "assertive" : "polite");

    const iconWrap = document.createElement("span");
    iconWrap.className = "project-message-icon";
    iconWrap.setAttribute("aria-hidden", "true");
    const icon = document.createElement("i");
    icon.className = messageIcons[messageType];
    iconWrap.appendChild(icon);

    const textWrap = document.createElement("span");
    textWrap.className = "project-message-text";
    const messageText = String(textMsg ?? "");
    textWrap.textContent = typeof convertNumbersToPersian === "function"
      ? convertNumbersToPersian(messageText)
      : messageText;

    message.append(iconWrap, textWrap);
    document.body.appendChild(message);
    requestAnimationFrame(() => message.classList.add("show"));

    messageTimer = window.setTimeout(() => {
      message.classList.remove("show");
      removeTimer = window.setTimeout(() => message.remove(), 240);
    }, timer);
  }

  let internetConnectionState = navigator.onLine;
  if (!internetConnectionState) {
    showMessage('اتصال اینترنت قطع است.', 'error', 5000);
  }
  window.addEventListener('offline', () => {
    if (!internetConnectionState) return;
    internetConnectionState = false;
    showMessage('اتصال اینترنت قطع شد.', 'error', 5000);
  });
  window.addEventListener('online', () => {
    if (internetConnectionState) return;
    internetConnectionState = true;
    showMessage('اتصال اینترنت دوباره برقرار شد.', 'success', 4000);
  });
  function clearGesture(e) {
    activePointers.delete(e.pointerId);
    if (activePointers.size < 2) pinchStart = null;
    if (!activePointers.size) panStart = null;
  }
  function canMoveMullionWithoutCrossing(
    list,
    id,
    nextPos,
    axis = 'vertical',
    clearGap = 40,
    boundaryList = [],
    dimensionOverride = null
  ) {
    if (!Array.isArray(list)) return false;
    const current = list.find(item => item.id === id);
    if (!current) return false;

    const isVertical = axis !== 'horizontal';
    const firstKey = isVertical ? 'topId' : 'leftId';
    const lastKey = isVertical ? 'bottomId' : 'rightId';
    const spanOf = item => {
      const firstBoundary = boundaryList.find(v => v.id === item[firstKey]);
      const lastBoundary = boundaryList.find(v => v.id === item[lastKey]);
      const a = firstBoundary ? Number(firstBoundary.pos) : 0;
      const b = lastBoundary ? Number(lastBoundary.pos) : 1;
      return { low: Math.min(a, b), high: Math.max(a, b) };
    };
    const currentSpan = spanOf(current);
    const sameGrid = list.filter(item => {
      if (item.id === id) return false;
      const span = spanOf(item);
      return Math.min(currentSpan.high, span.high) -
        Math.max(currentSpan.low, span.low) > 0.0001;
    }).sort((a, b) => a.pos - b.pos);

    const dimension = Number(dimensionOverride) > 0
      ? Number(dimensionOverride)
      : (isVertical ? state.width : state.height);
    if (!(dimension > 0)) return false;
    const gapUnits = Number(clearGap || 0);
    const previous = sameGrid.filter(item => item.pos < current.pos).pop();
    const next = sameGrid.find(item => item.pos > current.pos);
    const lowerUnits = previous ? previous.pos * dimension + gapUnits : gapUnits;
    const upperUnits = next ? next.pos * dimension - gapUnits : dimension - gapUnits;
    const nextUnits = nextPos * dimension;
    const epsilon = 1e-7;
    return nextUnits >= lowerUnits - epsilon && nextUnits <= upperUnits + epsilon;
  }
  function getMullionMoveBounds(
    list,
    current,
    axis = 'vertical',
    clearGap = 200,
    boundaryList = [],
    dimensionOverride = null
  ) {
    if (!Array.isArray(list) || !current) return { lower: 0, upper: 1 };
    const isVertical = axis !== 'horizontal';
    const firstKey = isVertical ? 'topId' : 'leftId';
    const lastKey = isVertical ? 'bottomId' : 'rightId';
    const spanOf = item => {
      const firstBoundary = boundaryList.find(v => v.id === item[firstKey]);
      const lastBoundary = boundaryList.find(v => v.id === item[lastKey]);
      const a = firstBoundary ? Number(firstBoundary.pos) : 0;
      const b = lastBoundary ? Number(lastBoundary.pos) : 1;
      return { low: Math.min(a, b), high: Math.max(a, b) };
    };
    const currentSpan = spanOf(current);
    const sameGrid = list.filter(item => {
      if (item.id === current.id) return false;
      const span = spanOf(item);
      return Math.min(currentSpan.high, span.high) -
        Math.max(currentSpan.low, span.low) > 0.0001;
    }).sort((a, b) => a.pos - b.pos);
    const dimension = Number(dimensionOverride) > 0
      ? Number(dimensionOverride)
      : (isVertical ? state.width : state.height);
    if (!(dimension > 0)) return { lower: 0, upper: 1 };
    const gapUnits = Number(clearGap || 0);
    const previous = sameGrid.filter(item => item.pos < current.pos).pop();
    const next = sameGrid.find(item => item.pos > current.pos);
    const lowerUnits = previous ? previous.pos * dimension + gapUnits : gapUnits;
    const upperUnits = next ? next.pos * dimension - gapUnits : dimension - gapUnits;
    const lowerSnapped = Math.ceil((lowerUnits - 1e-7) / 5) * 5;
    const upperSnapped = Math.floor((upperUnits + 1e-7) / 5) * 5;
    return {
      lower: lowerSnapped / dimension,
      upper: upperSnapped / dimension
    };
  }
  function canInsertMullion(list, item, axis, boundaryList, dimension, minimumGap = 200) {
    const probe = { ...item, id: `__probe_${item.id}` };
    const testList = [...list, probe];
    return canMoveMullionWithoutCrossing(
      testList, probe.id, probe.pos, axis, minimumGap, boundaryList, dimension
    );
  }
  function openingChildGapsMeetMinimum(opening, widthUnits, heightUnits, minimumGap = 300) {
    ensureOpeningChildren(opening);
    const validAxis = (items, total) => {
      const positions = [0, ...items.map(m => Number(m.pos)), 1]
        .filter(Number.isFinite)
        .map(pos => Math.max(0, Math.min(1, pos)))
        .sort((a, b) => a - b)
        .filter((pos, index, list) => index === 0 || Math.abs(pos - list[index - 1]) > 0.002);
      if (!(Number(total) > 0)) return false;
      return positions.slice(1).every((pos, index) =>
        (pos - positions[index]) * Number(total) >= minimumGap - 1e-7
      );
    };
    return validAxis(opening.mullions, widthUnits) &&
      validAxis(opening.horizontalMullions, heightUnits);
  }

  function canResizeMainFrameKeepingOpenings(width, height) {
    return state.openings.every(opening => {
      const clearance = getOpeningCellClearance(
        opening, state.mullions, state.horizontalMullions, width, height
      );
      return clearance.width >= 300 && clearance.height >= 300 &&
        openingChildGapsMeetMinimum(opening, clearance.width, clearance.height, 300);
    });
  }

  function canMoveMullionWithoutShrinkingOpenings(item, nextPos, axis) {
    if (!item || !Number.isFinite(nextPos)) return false;
    const oldPos = item.pos;
    const boundaryKey = axis === 'vertical' ? ['leftId', 'rightId'] : ['topId', 'bottomId'];
    const affectedOpenings = state.openings.filter(opening =>
      boundaryKey.some(key => opening[key] === item.id)
    );
    if (!affectedOpenings.length) return true;

    item.pos = nextPos;
    const valid = affectedOpenings.every(opening => {
      const clearance = getOpeningCellClearance(opening);
      return clearance.width >= 300 && clearance.height >= 300 &&
        openingChildGapsMeetMinimum(opening, clearance.width, clearance.height, 300);
    });
    item.pos = oldPos;
    return valid;
  }
  function endDrag(e) {
    pendingOpeningDrag = null;
    if (!state.drag) return;
    const drag = state.drag;
    if (drag.type === 'openingChildMullion' && Number.isFinite(drag.previewPos)) {
      const opening = state.openings[drag.openingIndex];
      if (opening) {
        const childBounds = getOpeningGlassBounds(opening, getInner());
        const mainG = geom();
        const childGrid = getOpeningChildGridBounds(opening, mainG, getInner());
        const childFrameX = childBounds.ox + childBounds.ft;
        const childFrameY = childBounds.oy + childBounds.ft;
        const childFrameW = Math.max(1, childBounds.ow - childBounds.ft * 2);
        const childFrameH = Math.max(1, childBounds.oh - childBounds.ft * 2);
        const childG = { x: childGrid.x, y: childGrid.y,
          fw: childGrid.w, fh: childGrid.h, t: 0, scale: mainG.scale || 1 };
        const childInner = { x: childFrameX, y: childFrameY, w: childFrameW, h: childFrameH };
        withOpeningChildState(opening, childG, childInner, () => {
          const vertical = drag.axis === 'vertical';
          const list = vertical ? state.mullions : state.horizontalMullions;
          const other = vertical ? state.horizontalMullions : state.mullions;
          const item = list[drag.index];
          if (!item) return;
          const scale = geom().scale || 1;
          const dimension = vertical
            ? childGrid.widthUnits
            : childGrid.heightUnits;
          item.pos = drag.original?.pos ?? item.pos;
          const bounds = getMullionMoveBounds(
            list,
            item,
            vertical ? 'vertical' : 'horizontal',
            300,
            other,
            dimension
          );
          const snapped = roundDimensionToFive(drag.previewPos * dimension) / dimension;
          item.pos = Math.max(bounds.lower, Math.min(bounds.upper, snapped));
        });
      }
    } else if (drag.type === 'openingChildPanel' && e) {
      const opening = state.openings[drag.openingIndex];
      const glassBounds = opening && getOpeningGlassBounds(opening, getInner());
      const bounds = glassBounds ? {
        x: glassBounds.ox + glassBounds.ft,
        y: glassBounds.oy + glassBounds.ft,
        w: Math.max(1, glassBounds.ow - 2 * glassBounds.ft),
        h: Math.max(1, glassBounds.oh - 2 * glassBounds.ft)
      } : null;
      const p = point(e);
      if (opening && bounds && p.x >= bounds.x && p.x <= bounds.x + bounds.w && p.y >= bounds.y && p.y <= bounds.y + bounds.h) {
        const panel = opening.panels[drag.index];
        if (panel) {
          if (drag.original) Object.assign(panel, drag.original);
          const childFrameBounds = {
            x: bounds.x,
            y: bounds.y,
            w: bounds.w,
            h: bounds.h
          };
          const childGrid = getOpeningChildGridBounds(opening, geom(), getInner());
          const cell = getOpeningChildCell(opening, { x: p.x, y: p.y }, childGrid);
          const occupied = cell && opening.panels.some((other, i) =>
            i !== drag.index && sameCell(other, cell)
          );
          if (cell && !occupied) {
            Object.assign(panel, cell);
          } else if (occupied) {
            showMessage('این قسمت از فریم پنجره یا در پنل دارد؛ امکان انتقال پنل به این قسمت وجود ندارد.', 'error');
          }
        }
      } else if (opening?.panels?.[drag.index] && drag.original) {
        Object.assign(opening.panels[drag.index], drag.original);
      }
    } else if ((drag.type === 'sideMullion' || drag.type === 'sideHorizontalMullion') && Number.isFinite(drag.previewPos)) {
      const side = state.sideFrames[0];
      const geometry = getSideFrameGeometry();
      if (side && geometry) {
        withSideFrameState(side, geometry.g, geometry.inner, () => {
          const vertical = drag.type === 'sideMullion';
          const list = vertical ? state.mullions : state.horizontalMullions;
          const other = vertical ? state.horizontalMullions : state.mullions;
          const item = list[drag.index];
          const axis = vertical ? 'vertical' : 'horizontal';
          if (item && canMoveMullionWithoutCrossing(list, item.id, drag.previewPos, axis, 200, other)) {
            item.pos = drag.previewPos;
          } else {
            showMessage('محدودیت فاصله رعایت نشده است؛ فاصلهٔ مولین تا فریم کناری و مولین مجاور باید حداقل ۲۰۰ سانتی‌متر باشد.', 'error');
            state.history.pop();
          }
        });
      }
    } else if (drag.type === 'sidePanel' && e) {
      const side = state.sideFrames[0];
      const geometry = getSideFrameGeometry();
      if (side && geometry) {
        withSideFrameState(side, geometry.g, geometry.inner, () => {
          const gp = glassAt(point(e));
          const panel = state.panels[drag.index];
          if (gp && panel) {
            const cell = getCellAt(gp);
            const occupied = state.panels.some((other, i) => i !== drag.index && sameCell(other, cell));
            if (cell && !occupied) Object.assign(panel, cell);
            else if (occupied) {
              showMessage('این گرید قبلاً پنل دارد؛ امکان انتقال پنل به این قسمت وجود ندارد.', 'error');
              state.history.pop();
            }
          }
        });
      }
    } else if (drag.type === 'mullion' && Number.isFinite(drag.previewPos)) {
      const item = state.mullions[drag.index];
      if (
        item &&
        canMoveMullionWithoutCrossing(
          state.mullions,
          item.id,
          drag.previewPos,
          'vertical', 200, state.horizontalMullions
        ) &&
        canMoveMullionWithoutShrinkingOpenings(item, drag.previewPos, 'vertical')
      ) {
        item.pos = drag.previewPos;
      } else {
        const openingBlocked = item && !canMoveMullionWithoutShrinkingOpenings(item, drag.previewPos, 'vertical');
        showMessage(
          openingBlocked
            ? 'امکان جابه‌جایی مولین وجود ندارد؛ عرض و ارتفاع دهانه پنجره یا در و تقسیمات داخلی آن باید حداقل ۳۰۰ سانتی‌متر باقی بماند.'
            : 'محدودیت فاصله رعایت نشده است؛ فاصلهٔ مولین تا مولین مجاور و فریم اصلی باید حداقل ۲۰۰ سانتی‌متر باشد.',
          'error'
        );
        state.history.pop();
      }
    } else if (
      drag.type === 'horizontalMullion' &&
      Number.isFinite(drag.previewPos)
    ) {
      const item = state.horizontalMullions[drag.index];
      if (
        item &&
        canMoveMullionWithoutCrossing(
          state.horizontalMullions,
          item.id,
          drag.previewPos,
          'horizontal', 200, state.mullions
        ) &&
        canMoveMullionWithoutShrinkingOpenings(item, drag.previewPos, 'horizontal')
      ) {
        item.pos = drag.previewPos;
      } else {
        const openingBlocked = item && !canMoveMullionWithoutShrinkingOpenings(item, drag.previewPos, 'horizontal');
        showMessage(
          openingBlocked
            ? 'امکان جابه‌جایی مولین وجود ندارد؛ عرض و ارتفاع دهانه پنجره یا در و تقسیمات داخلی آن باید حداقل ۳۰۰ سانتی‌متر باقی بماند.'
            : 'محدودیت فاصله رعایت نشده است؛ فاصلهٔ مولین تا مولین مجاور و فریم اصلی باید حداقل ۲۰۰ سانتی‌متر باشد.',
          'error'
        );
        state.history.pop();
      }
    } else if (drag.type === 'opening' && e) {
      const gp = glassAt(point(e));
      if (gp) {
        const cell = getCellAt(gp);
        const movingOpening = state.openings[drag.index];
        const occupiedByOpening = state.openings.some((opening, i) =>
          i !== drag.index && sameCell(opening, cell)
        );
        const occupiedByPanel = state.panels.some(panel => sameCell(panel, cell));
        if (cell && !occupiedByOpening && !occupiedByPanel && movingOpening &&
          canPlaceOpeningInCell(cell, !!movingOpening.isDoor)) {
          Object.assign(movingOpening, cell);
        } else if (cell && (occupiedByOpening || occupiedByPanel)) {
          showMessage('این گرید پر است؛ امکان جابه‌جایی فریم پنجره یا در به این قسمت وجود ندارد.', 'error');
          state.history.pop();
        } else if (movingOpening) {
          state.history.pop();
        }
      }
    } else if (drag.type === 'sideOpening' && e) {
      const side = state.sideFrames[0];
      const geometry = getSideFrameGeometry();
      if (side && geometry) {
        withSideFrameState(side, geometry.g, geometry.inner, () => {
          const gp = glassAt(point(e));
          if (!gp) { state.history.pop(); return; }
          const cell = getCellAt(gp);
          const movingOpening = state.openings[drag.index];
          const occupiedByOpening = state.openings.some((opening, i) => i !== drag.index && sameCell(opening, cell));
          const occupiedByPanel = state.panels.some(panel => sameCell(panel, cell));
          if (cell && !occupiedByOpening && !occupiedByPanel && movingOpening && canPlaceOpeningInCell(cell, !!movingOpening.isDoor)) {
            Object.assign(movingOpening, cell);
          } else if (cell && (occupiedByOpening || occupiedByPanel)) {
            showMessage('این قسمت فریم کناری پر است؛ امکان انتقال پنجره یا در به این قسمت وجود ندارد.', 'error');
            state.history.pop();
          } else if (movingOpening) {
            state.history.pop();
          }
        });
      }
    } else if (drag.type === 'panel' && e) {
      const gp = glassAt(point(e));
      if (gp) {
        const cell = getCellAt(gp);
        const occupiedByPanel = state.panels.some((panel, i) =>
          i !== drag.index && sameCell(panel, cell)
        );
        const occupiedByOpening = state.openings.some(opening => sameCell(opening, cell));
        if (cell && !occupiedByPanel && !occupiedByOpening) {
          Object.assign(state.panels[drag.index], cell);
        } else if (cell && (occupiedByPanel || occupiedByOpening)) {
          showMessage('این گرید پر است؛ امکان جابه‌جایی پنل به این قسمت وجود ندارد.', 'error');
          state.history.pop();
        }
      }
    }
    state.drag = null;
    canvas.style.cursor = 'default';
    state.previewMullion = null;
    draw();
  }
  function syncInputs() {
    if ($('widthInput')) $('widthInput').value = state.width;
    if ($('heightInput')) $('heightInput').value = state.height;
    if ($('countInput')) $('countInput').value = state.count;
  }
  function applyDims(w, h, c) {
    w = Number(w);
    h = Number(h);
    c = Number(c);
    if (!Number.isFinite(w) || !Number.isFinite(h) ||
      !Number.isFinite(c) || w < 200 || h < 200 || w > 6000 || h > 6000 || c < 1) {
      showMessage('عرض و ارتفاع باید بین ۲۰۰ تا ۶۰۰۰ و تعداد باید معتبر باشد.', 'error');
      return false;
    }
    saveHistory();
    state.width = w;
    state.height = h;
    state.shape = 'rectangle';
    state.count = Math.min(20, Math.floor(c));
    state.mullions = [];
    state.horizontalMullions = [];
    state.openings = [];
    state.panels = [];
    state.sideFrames = [];
    state.nextId = 1;
    state.selected = null;
    state.selectedPart = null;
    state.zoom = 1;
    state.panX = 0;
    state.panY = 0;
    state.tool = 'select';
    state.drag = null;
    state.previewMullion = null;
    setDesignReady(true);
    canvas.style.cursor = 'default';
    renderSettings();
    syncInputs();
    draw();
    return true;
  }
  function zoom(f) {
    state.zoom = Math.max(.35, Math.min(3, state.zoom * f));
    draw();
  }
  function reset() {
    state.zoom = 1;
    state.panX = 0;
    state.panY = 0;
    state.selected = null;
    state.selectedPart = null;
    state.tool = 'select';
    state.drag = null;
    canvas.style.cursor = 'default';
    renderSettings();
    draw();
  }
  let panStart = null;
  let pendingOpeningDrag = null;
  let pendingTouchDrag = null;
  let activePointers = new Map();
  let pinchStart = null;
  const settingsBox = $('partSettings');
  const settingsHome = settingsBox.parentElement;
  const settingsDialog = document.createElement('dialog');
  settingsDialog.className = 'tool-dialog part-settings-dialog';
  settingsDialog.setAttribute('dir', 'rtl');
  settingsDialog.innerHTML = '<div class="dialog-header part-settings-dialog-header"><button type="button" class="close-dialog" aria-label="بستن">×</button></div><div class="part-settings-body"></div>';
  document.body.appendChild(settingsDialog);
  const settingsBody = settingsDialog.querySelector('.part-settings-body');
  let settingsBaseline = null;
  let settingsCommitted = false;
  function closeCanvasSettings() { if (settingsDialog.open) settingsDialog.close(); }
  function commitCanvasSettings() {
    if (!settingsDialog.open || !settingsBaseline) return;
    state.history.push(clone(settingsBaseline));
    if (state.history.length > 80) state.history.shift();
    state.future = [];
    updateHistoryButtons();
    state.selected = null;
    state.selectedPart = null;
    state.panelHighlight = false;
    state.panelNeedsClick = false;
    state.drag = null;
    state.previewMullion = null;
    canvas.style.cursor = 'default';
    settingsCommitted = true;
    settingsBaseline = null;
    closeCanvasSettings();
    renderSettings();
    syncInputs();
    draw();
    renderItemSelectionMenu();
    saveCurrentTempDesign();
  }
  settingsDialog.querySelector('.close-dialog').addEventListener('click', closeCanvasSettings);
  settingsDialog.addEventListener('close', () => {
    if (!settingsCommitted && settingsBaseline) {
      Object.assign(state, clone(settingsBaseline));
      state.selected = null;
      state.selectedPart = null;
      state.panelHighlight = false;
      state.panelNeedsClick = false;
      state.drag = null;
      state.previewMullion = null;
      canvas.style.cursor = 'default';
      syncInputs();
      draw();
      renderItemSelectionMenu();
    }
    settingsBaseline = null;
    settingsCommitted = false;
    settingsHome.appendChild(settingsBox);
    renderSettings();
  });
  settingsDialog.addEventListener('click', e => {
    if (e.target !== settingsDialog) return;
    const r = settingsDialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeCanvasSettings();
  });
  function openCanvasSettings(found) {
    if (!found) return;
    const t = found.type;
    state.selected = null;
    state.selectedPart = null;
    state.panelHighlight = false;
    state.panelNeedsClick = false;
    if (['frame','glass','sideFrame','sideGlass','connection'].includes(t)) state.selectedPart = t;
    else if (['opening','openingFrame','openingGlass','sideOpening','sideOpeningFrame','sideOpeningGlass'].includes(t)) {
      const side = t.startsWith('side');
      state.selected = { type: side ? 'sideOpening' : 'opening', index: found.index };
      state.selectedPart = side ? (t === 'sideOpeningGlass' ? 'sideOpeningGlass' : 'sideOpeningFrame') : (t === 'openingGlass' ? 'openingGlass' : 'openingFrame');
    } else if (['mullion','horizontalMullion','sideMullion','sideHorizontalMullion','openingChildMullion'].includes(t)) {
      state.selected = { ...found };
      state.selectedPart = t === 'openingChildMullion' ? (found.axis === 'horizontal' ? 'horizontalMullion' : 'mullion') : (t === 'sideMullion' ? 'mullion' : t === 'sideHorizontalMullion' ? 'horizontalMullion' : t);
    } else if (['panel','sidePanel','openingChildPanel'].includes(t)) {
      state.selected = { ...found }; state.panelHighlight = true;
    } else return;
    state.tool = 'select';
    settingsBaseline = snapshot();
    settingsCommitted = false;
    settingsBody.appendChild(settingsBox);
    renderSettings();
    if (!settingsDialog.open) settingsDialog.showModal();
    draw();
  }
  let lastTap = null;
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button === 2) {
      e.preventDefault(); e.stopImmediatePropagation();
      lastTap = null;
      return;
    }
    if (e.button !== 0) return;
    if (settingsDialog.open) return;
    if (e.pointerType !== 'touch') { lastTap = null; return; }
    const p = point(e), found = hit(p), now = Date.now();
    const key = found ? [found.type, found.index, found.openingIndex].join(':') : '';
    if (key && lastTap && lastTap.key === key && now - lastTap.time < 350 && Math.hypot(p.x-lastTap.x,p.y-lastTap.y) < 30) {
      lastTap = null; e.preventDefault(); e.stopImmediatePropagation();
      pendingTouchDrag = null;
      openCanvasSettings(found);
    } else lastTap = key ? { key, time: now, x: p.x, y: p.y } : null;
  }, true);
  canvas.addEventListener('pointermove', e => {
    if (lastTap && e.pointerType === 'touch') {
      const p = point(e);
      if (Math.hypot(p.x-lastTap.x,p.y-lastTap.y) > 12) lastTap = null;
    }
  }, true);
  canvas.addEventListener('pointercancel', () => { lastTap = null; }, true);

  canvas.addEventListener('contextmenu', e => {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!settingsDialog.open) openCanvasSettings(hit(point(e)));
  }, true);
  settingsDialog.addEventListener('contextmenu', e => {
    e.preventDefault();
    e.stopPropagation();
  }, true);
  canvas.addEventListener('pointerdown', e => {
    activePointers.set(e.pointerId, point(e));
    if (activePointers.size === 2) {
      const pts = [...activePointers.values()];
      pinchStart = {
        distance: Math.hypot(
          pts[1].x - pts[0].x,
          pts[1].y - pts[0].y
        ),
        zoom: state.zoom
      };
      panStart = null;
    } else if (activePointers.size === 1 && e.button === 0) {
      const found = hit(point(e));
      panStart = found?.type === 'frame'
        ? {
          x: e.clientX,
          y: e.clientY,
          panX: state.panX,
          panY: state.panY
        }
        : null;
    }
  }, true);
  canvas.addEventListener('pointermove', e => {
    if (!activePointers.has(e.pointerId)) return;
    if (e.pointerType === 'mouse' && !(e.buttons & 1)) {
      clearGesture(e);
      return;
    }
    activePointers.set(e.pointerId, point(e));
    if (activePointers.size === 2 && pinchStart) {
      const pts = [...activePointers.values()];
      const distance = Math.hypot(
        pts[1].x - pts[0].x,
        pts[1].y - pts[0].y
      );
      state.zoom = Math.max(
        0.35,
        Math.min(3, pinchStart.zoom * distance / pinchStart.distance)
      );
      draw();
    } else if (activePointers.size === 1 && panStart && !state.drag &&
      (Math.abs(e.clientX - panStart.x) > 3 ||
        Math.abs(e.clientY - panStart.y) > 3)) {
      state.panX = panStart.panX + e.clientX - panStart.x;
      state.panY = panStart.panY + e.clientY - panStart.y;
      draw();
    }
  }, true);
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointerup', () => { pendingTouchDrag = null; });
  canvas.addEventListener('pointercancel', () => { pendingTouchDrag = null; });
  canvas.addEventListener('pointercancel', endDrag);
  ensureShapeDialog();
  if (typeof window.AyegApplyDesignerCatalog === 'function') window.AyegApplyDesignerCatalog();
  ['dimensionDialog', 'polygonDialog'].forEach(id => {
    const dialog = $(id);
    if (!dialog) return;
    dialog.addEventListener('close', () => {
      activePointers.clear();
      panStart = null;
      pinchStart = null;
      state.drag = null;
      pendingTouchDrag = null;
      state.previewMullion = null;
      draw();
    });
  });
  canvas.addEventListener('pointerup', clearGesture, true);
  canvas.addEventListener('pointercancel', clearGesture, true);
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    zoom(e.deltaY < 0 ? 1.1 : 1 / 1.1);
  }, { passive: false });
  function handleSideFrameToolClick(p) {
    const frame = state.sideFrames[0];
    const geometry = getSideFrameGeometry();
    if (!frame || !geometry) return false;
    const supportedTools = ['mullion', 'horizontalMullion', 'fullVerticalMullion', 'fullHorizontalMullion', 'verticalPanel', 'horizontalPanel', 'opening', 'doorOpening', 'frenchWindow', 'frenchDoor'];
    if (!supportedTools.includes(state.tool)) return false;
    const gp = sideFrameGlassAt(p);
    if (!gp) return false;
    ensureSideFrameChildren(frame);
    const before = snapshot();
    const result = { handled: true, blocked: false, mutated: false, newOpeningIndex: null };
    withSideFrameState(frame, geometry.g, geometry.inner, () => {
      if (isPointInsideOpening(p)) {
        showMessage('این قسمت قبلاً فریم پنجره یا در دارد؛ امکان نصب آیتم جدید روی آن وجود ندارد.', 'error');
        result.blocked = true;
        return;
      }
      const cell = getCellAt(gp);
      if (!cell) { result.blocked = true; return; }
      if (['opening', 'doorOpening', 'frenchWindow', 'frenchDoor'].includes(state.tool)) {
        const isFrench = state.tool === 'frenchWindow' || state.tool === 'frenchDoor';
        const isDoor = state.tool === 'doorOpening' || state.tool === 'frenchDoor';
        if (hasPanelInCell(cell)) {
          showMessage('این قسمت پنل دارد؛ امکان نصب فریم پنجره یا در وجود ندارد.', 'error');
          result.blocked = true;
          return;
        }
        if (state.openings.some(opening => sameCell(opening, cell))) {
          showMessage('این قسمت قبلاً پنجره یا در دارد.', 'error');
          result.blocked = true;
          return;
        }
        if (!canPlaceOpeningInCell(cell, isDoor)) {
          result.blocked = true;
          return;
        }
        if (isFrench) {
          const leftPos = cell.leftId == null ? 0 :
            (state.mullions.find(m => m.id === cell.leftId)?.pos ?? 0);
          const rightPos = cell.rightId == null ? 1 :
            (state.mullions.find(m => m.id === cell.rightId)?.pos ?? 1);
          const frenchMullion = {
            id: state.nextId,
            pos: (leftPos + rightPos) / 2,
            topId: cell.topId,
            bottomId: cell.bottomId
          };
          if (!canInsertMullion(state.mullions, frenchMullion, 'vertical', state.horizontalMullions, state.width, 300)) {
            showMessage('محدودیت فاصله: هر لنگهٔ درب فرانسوی باید حداقل ۳۰۰ سانتی‌متر عرض داشته باشد.', 'error');
            result.blocked = true;
            return;
          }
          state.nextId++;
          state.mullions.push(frenchMullion);
          const isLeftOpen = state.openDirection === 'left';
          const leftWindow = {
            ...cell,
            id: state.nextId++,
            rightId: frenchMullion.id,
            direction: 'left',
            openingType: state.openingType === 'simple'
              ? (isLeftOpen ? 'single' : 'french-simple')
              : 'dual',
            french: true,
            isDoor,
            fixed: !isLeftOpen,
            mullions: [], horizontalMullions: [], panels: []
          };
          const rightWindow = {
            ...cell,
            id: state.nextId++,
            leftId: frenchMullion.id,
            direction: 'right',
            openingType: state.openingType === 'simple'
              ? (isLeftOpen ? 'french-simple' : 'single')
              : 'dual',
            french: true,
            isDoor,
            fixed: isLeftOpen,
            mullions: [], horizontalMullions: [], panels: []
          };
          state.openings.push(leftWindow, rightWindow);
          result.newOpeningIndex = state.openings.length - (isLeftOpen ? 2 : 1);
        } else {
          state.openings.push({
            ...cell,
            id: state.nextId++,
            direction: state.openDirection || 'left',
            openingType: state.openingType || 'single',
            fixed: !isDoor && state.openDirection === 'fixed',
            isDoor
          });
          result.newOpeningIndex = state.openings.length - 1;
        }
        result.mutated = true;
        return;
      }
      if (state.tool === 'verticalPanel' || state.tool === 'horizontalPanel') {
        if (hasPanelInCell(cell)) {
          showMessage('این قسمت قبلاً پنل دارد؛ امکان قرار دادن پنل دوم وجود ندارد.', 'error');
          result.blocked = true;
          return;
        }
        state.panels.push({
          ...cell,
          id: state.nextId++,
          orientation: state.tool === 'verticalPanel' ? 'vertical' : 'horizontal',
          panelSize: 120,
          panelType: state.panelType,
          beadType: state.beadType
        });
        result.mutated = true;
        state.selected = null;
        state.panelHighlight = false;
        state.selectedPart = null;
        return;
      }
      if (hasPanelInCell(cell)) {
        showMessage('این قسمت پنل دارد؛ امکان قرار دادن مولین وجود ندارد.', 'error');
        result.blocked = true;
        return;
      }
      const vertical = state.tool === 'mullion' || state.tool === 'fullVerticalMullion';
      const list = vertical ? state.mullions : state.horizontalMullions;
      const other = vertical ? state.horizontalMullions : state.mullions;
      const left = cell.leftId == null ? 0 : (state.mullions.find(m => m.id === cell.leftId)?.pos ?? 0);
      const right = cell.rightId == null ? 1 : (state.mullions.find(m => m.id === cell.rightId)?.pos ?? 1);
      const top = cell.topId == null ? 0 : (state.horizontalMullions.find(m => m.id === cell.topId)?.pos ?? 0);
      const bottom = cell.bottomId == null ? 1 : (state.horizontalMullions.find(m => m.id === cell.bottomId)?.pos ?? 1);
      const count = Math.max(1, Math.min(3, Number(state.toolCount || 1)));
      const full = state.tool === 'fullVerticalMullion' || state.tool === 'fullHorizontalMullion';
      const firstNewId = state.nextId;
      const candidates = [];
      const working = [...list];
      for (let i = 1; i <= count; i++) {
        const candidate = {
          id: firstNewId + i - 1,
          pos: vertical
            ? (full
              ? (geometry.inner.x - geometry.g.x + gp.x * geometry.inner.w) / Math.max(1, geometry.g.fw)
              : left + (right - left) * i / (count + 1))
            : (full
              ? (geometry.inner.y - geometry.g.y + gp.y * geometry.inner.h) / Math.max(1, geometry.g.fh)
              : top + (bottom - top) * i / (count + 1)),
          ...(vertical
            ? { topId: full ? null : cell.topId, bottomId: full ? null : cell.bottomId }
            : { leftId: full ? null : cell.leftId, rightId: full ? null : cell.rightId }),
          ...(full ? { fullSpan: true, globalMullion: true } : {})
        };
        if (!canInsertMullion(working, candidate, vertical ? 'vertical' : 'horizontal', other, vertical ? state.width : state.height)) {
          showMessage('محدودیت فاصله: فاصلهٔ مولین تا فریم کناری یا مولین مجاور باید حداقل ۲۰۰ سانتی‌متر باشد.', 'error');
          result.blocked = true;
          return;
        }
        candidates.push(candidate);
        working.push(candidate);
      }
      list.push(...candidates);
      state.nextId += count;
      if (full) splitFullSpanMullions();
      else list.sort((a, b) => a.pos - b.pos);
      result.mutated = true;
      state.selected = null;
      state.selectedPart = null;
    });
    if (result.mutated) {
      state.history.push(before);
      if (state.history.length > 80) state.history.shift();
      state.future = [];
      updateHistoryButtons();
    }
    if (result.blocked || result.handled) {
      if (result.mutated && Number.isInteger(result.newOpeningIndex)) {
        state.selected = { type: 'sideOpening', index: result.newOpeningIndex };
        state.selectedPart = 'sideOpeningFrame';
      } else {
        state.selected = null;
        state.selectedPart = null;
      }
      state.panelHighlight = false;
      state.tool = 'select';
      state.previewMullion = null;
      canvas.style.cursor = 'default';
      renderSettings();
      draw();
      return true;
    }
    return false;
  }

  canvas.addEventListener('pointerdown', e => {
    const p = point(e);
    if (['opening', 'doorOpening', 'frenchWindow', 'frenchDoor'].includes(state.tool) &&
      isPointInsideOpening(p)) {
      showMessage('امکان نصب پنجره یا در روی فریم پنجره یا فریم در وجود ندارد؛ فقط مولین و پنل روی فریم پنجره یا در قابل نصب هستند.', 'error');
      return;
    }
    const label = [...dimensionLabels].reverse().find(d =>
      Math.abs(p.x - d.x) <= d.radius &&
      Math.abs(p.y - d.y) <= d.radius
    );
    if (label) {
      if (['connectorWidth', 'sideOpeningColumn', 'sideOpeningRow'].includes(label.type)) return;
      if (['openingColumn', 'openingRow'].includes(label.type) &&
          (!Number.isInteger(label.openingIndex) || !Number.isInteger(label.gapIndex))) return;
      let value = Number(label.value) || 0;
      if (label.type === 'width') {
        value = state.width;
      } else if (label.type === 'height') {
        value = state.height;
      } else if (label.type === 'sideWidth') {
        value = Number(state.sideFrames[0]?.width) || value;
      } else if (label.type === 'sideHeight') {
        value = Number(state.sideFrames[0]?.height) || value;
      }
      openDimensionEditor(label.type, label.index, value, {
        openingIndex: label.openingIndex,
        gapIndex: label.gapIndex,
        itemId: label.itemId
      });
      return;
    }
    if (handleSideFrameToolClick(p)) return;
    const found = hit(p);
    pendingOpeningDrag = (found?.type === 'openingFrame' || found?.type === 'openingGlass')
      ? { index: found.index, start: p, original: clone(state.openings[found.index]), moved: false }
      : found?.type === 'sideOpeningFrame' || found?.type === 'sideOpeningGlass'
        ? { index: found.index, start: p, original: clone(state.sideFrames[0]?.openings?.[found.index]), moved: false, side: true }
        : null;
    if (e.button === 0 && copiedItem && glassAt(p)) {
      const gp = glassAt(p);
      const cell = getCellAt(gp);
      if (copiedItem.type === 'opening' &&
        state.openings.some(o => sameCell(o, cell))) {
        $('status').textContent = 'این قسمت قبلاً بازشو دارد.';
        return;
      }
      if (copiedItem.type === 'panel' && hasPanelInCell(cell)) {
        blockOccupiedCell('این قسمت قبلاً پنل دارد؛ امکان قرار دادن پنل دوم وجود ندارد.');
        return;
      }
      if (copiedItem.type === 'panel' && state.openings.some(opening => sameCell(opening, cell))) {
        blockOccupiedCell('این قسمت قبلاً فریم پنجره یا در دارد و امکان قرار دادن پنل وجود ندارد.');
        return;
      }
      if (copiedItem.type !== 'panel' && hasPanelInCell(cell)) {
        blockOccupiedCell('این قسمت پنل دارد؛ امکان قرار دادن فریم یا مولین وجود ندارد.');
        return;
      }
      saveHistory();
      if (copiedItem.type === 'panel') {
        const item = { ...cell, id: state.nextId++, orientation: copiedItem.item.orientation };
        state.panels.push(item);
        state.selected = { type: 'panel', index: state.panels.length - 1 };
        state.panelHighlight = false;
        state.selectedPart = null;
      } else if (copiedItem.type === 'opening') {
        const item = clone(copiedItem.item);
        Object.assign(item, cell);
        item.leftId = cell.leftId;
        item.rightId = cell.rightId;
        item.topId = cell.topId;
        item.bottomId = cell.bottomId;
        item.id = state.nextId++;
        if (!canPlaceOpeningInCell(cell, !!item.isDoor)) {
          state.nextId--;
          state.history.pop();
          return;
        }
        state.openings.push(item);
        state.selected = {
          type: 'opening',
          index: state.openings.length - 1
        };
      } else if (copiedItem.type === 'mullion') {
        const item = clone(copiedItem.item);
        item.id = state.nextId++;
        item.pos = Math.max(.04, Math.min(.96,
          (p.x - getInner().x) / getInner().w
        ));
        item.topId = cell.topId;
        item.bottomId = cell.bottomId;
        delete item.y1;
        delete item.y2;
        if (!canInsertMullion(state.mullions, item, 'vertical', state.horizontalMullions, state.width)) {
          state.nextId--;
          state.history.pop();
          showMessage('محدودیت فاصله: هر لنگهٔ پنجره فرانسوی باید حداقل ۳۰۰ سانتی‌متر عرض داشته باشد.', 'error');
          return;
        }
        state.mullions.push(item);
        state.mullions.sort((a, b) => a.pos - b.pos);
        state.selected = {
          type: 'mullion',
          index: state.mullions.findIndex(m => m.id === item.id)
        };
      } else {
        const item = clone(copiedItem.item);
        item.id = state.nextId++;
        item.pos = Math.max(.04, Math.min(.96,
          (p.y - getInner().y) / getInner().h
        ));
        item.leftId = cell.leftId;
        item.rightId = cell.rightId;
        delete item.x1;
        delete item.x2;
        if (!canInsertMullion(state.horizontalMullions, item, 'horizontal', state.mullions, state.height)) {
          state.nextId--;
          state.history.pop();
          showMessage('محدودیت فاصله: فاصلهٔ خالص مولین تا فریم اصلی باید حداقل ۲۰۰ سانتی‌متر باشد؛ فاصله تا مولین مجاور نیز نباید کمتر از ۲۰۰ سانتی‌متر شود.', 'error');
          return;
        }
        state.horizontalMullions.push(item);
        state.horizontalMullions.sort((a, b) => a.pos - b.pos);
        state.selected = {
          type: 'horizontalMullion',
          index: state.horizontalMullions.findIndex(m => m.id === item.id)
        };
      }
      copiedItem = null;
      canvas.style.cursor = 'default';
      draw();
      $('status').textContent = 'کپی با موفقیت انجام شد.';
      return;
    }
    if (state.tool === 'verticalPanel' || state.tool === 'horizontalPanel') {
      if (isPointInsideOpening(p)) return;
      const gp = glassAt(p);
      if (!gp) return;
      const cell = getCellAt(gp);
      if (!cell) return;
      if (hasPanelInCell(cell)) {
        blockOccupiedCell('این قسمت قبلاً پنل دارد؛ امکان قرار دادن پنل دوم وجود ندارد.');
        return;
      }
      if (state.openings.some(opening => sameCell(opening, cell))) {
        blockOccupiedCell('این قسمت قبلاً فریم پنجره یا در دارد و امکان قرار دادن پنل وجود ندارد.');
        return;
      }
      saveHistory();
      const panel = {
        ...cell,
        id: state.nextId++,
        orientation: state.tool === 'verticalPanel' ? 'vertical' : 'horizontal',
        panelSize: 120, panelType: state.panelType, beadType: state.beadType
      };
      state.panels.push(panel);
      state.selected = null;
      state.panelNeedsClick = false;
      state.panelHighlight = false;
      state.selectedPart = null;
      renderSettings();
      state.tool = 'select';
      draw();
      return;
    }
    if (state.tool === 'mullion' || state.tool === 'fullVerticalMullion') {
      if (isPointInsideOpening(p)) return;
      const gp = glassAt(p);
      if (!gp) return;
      const cell = getCellAt(gp);
      if (hasPanelInCell(cell)) {
        blockOccupiedCell('این قسمت پنل دارد؛ امکان قرار دادن مولین وجود ندارد.');
        return;
      }
      const inner = getInner();
      const left = cell.leftId == null ? 0 : state.mullions.find(m => m.id === cell.leftId).pos;
      const right = cell.rightId == null ? 1 : state.mullions.find(m => m.id === cell.rightId).pos;
      const top = cell.topId == null ? 0 : state.horizontalMullions.find(m => m.id === cell.topId).pos;
      const bottom = cell.bottomId == null ? 1 : state.horizontalMullions.find(m => m.id === cell.bottomId).pos;
      saveHistory();
      const n = Number(state.toolCount || 1);
      const firstNewId = state.nextId;
      let lastId;
      for (let i = 1; i <= n; i++) {
        lastId = state.nextId++;
        const candidate = {
          id: lastId,
          pos: state.tool === 'fullVerticalMullion'
            ? snapGlobalMullionPosition((getInner().x - geom().x + gp.x * getInner().w) / Math.max(1, geom().fw), state.width)
            : left + (right - left) * i / (n + 1),
          topId: state.tool === 'fullVerticalMullion' ? null : cell.topId,
          bottomId: state.tool === 'fullVerticalMullion' ? null : cell.bottomId,
          ...(state.tool === 'fullVerticalMullion' ? { fullSpan: true, globalMullion: true } : {})
        };
        if (!canInsertMullion(state.mullions, candidate, 'vertical', state.horizontalMullions, state.width)) {
          state.mullions = state.mullions.filter(m => m.id < firstNewId);
          state.nextId = firstNewId;
          state.history.pop();
          showMessage('محدودیت فاصله: فاصلهٔ خالص مولین تا فریم اصلی باید حداقل ۲۰۰ سانتی‌متر باشد؛ فاصله تا مولین مجاور نیز نباید کمتر از ۲۰۰ سانتی‌متر شود.', 'error');
          state.tool = 'select';
          draw();
          return;
        }
        state.mullions.push(candidate);
      }
      if (state.tool === 'fullVerticalMullion') splitFullSpanMullions();
      state.mullions.sort((a, b) => a.pos - b.pos);
      state.selected = null;
      state.selectedPart = null;
      state.tool = 'select';
      canvas.style.cursor = 'default';
      draw();
      return;
    }
    if (state.tool === 'horizontalMullion' || state.tool === 'fullHorizontalMullion') {
      if (isPointInsideOpening(p)) return;
      const gp = glassAt(p);
      if (!gp) return;
      const cell = getCellAt(gp);
      if (hasPanelInCell(cell)) {
        blockOccupiedCell('این قسمت پنل دارد؛ امکان قرار دادن مولین وجود ندارد.');
        return;
      }
      const left = cell.leftId == null ? 0 : state.mullions.find(m => m.id === cell.leftId).pos;
      const right = cell.rightId == null ? 1 : state.mullions.find(m => m.id === cell.rightId).pos;
      const top = cell.topId == null ? 0 : state.horizontalMullions.find(m => m.id === cell.topId).pos;
      const bottom = cell.bottomId == null ? 1 : state.horizontalMullions.find(m => m.id === cell.bottomId).pos;
      saveHistory();
      const n = Number(state.toolCount || 1);
      const firstNewId = state.nextId;
      let lastId;
      for (let i = 1; i <= n; i++) {
        lastId = state.nextId++;
        const candidate = {
          id: lastId,
          pos: state.tool === 'fullHorizontalMullion'
            ? snapGlobalMullionPosition((getInner().y - geom().y + gp.y * getInner().h) / Math.max(1, geom().fh), state.height)
            : top + (bottom - top) * i / (n + 1),
          leftId: state.tool === 'fullHorizontalMullion' ? null : cell.leftId,
          rightId: state.tool === 'fullHorizontalMullion' ? null : cell.rightId,
          ...(state.tool === 'fullHorizontalMullion' ? { fullSpan: true, globalMullion: true } : {})
        };
        if (!canInsertMullion(state.horizontalMullions, candidate, 'horizontal', state.mullions, state.height)) {
          state.horizontalMullions = state.horizontalMullions.filter(m => m.id < firstNewId);
          state.nextId = firstNewId;
          state.history.pop();
          showMessage('محدودیت فاصله: فاصلهٔ خالص مولین تا فریم اصلی باید حداقل ۲۰۰ سانتی‌متر باشد؛ فاصله تا مولین مجاور نیز نباید کمتر از ۲۰۰ سانتی‌متر شود.', 'error');
          state.tool = 'select';
          draw();
          return;
        }
        state.horizontalMullions.push(candidate);
      }
      if (state.tool === 'fullHorizontalMullion') splitFullSpanMullions();
      state.horizontalMullions.sort((a, b) => a.pos - b.pos);
      state.selected = null;
      state.selectedPart = null;
      state.tool = 'select';
      canvas.style.cursor = 'default';
      draw();
      return;
    }
    if (state.tool === 'frenchWindow' || state.tool === 'frenchDoor') {
      const gp = glassAt(p);
      if (!gp) return;
      const cell = getCellAt(gp);
      if (hasPanelInCell(cell)) {
        blockOccupiedCell('این قسمت پنل دارد؛ امکان نصب فریم پنجره یا در وجود ندارد.');
        return;
      }
      if (state.openings.some(o => sameCell(o, cell))) {
        $('status').textContent = 'این قسمت قبلاً بازشو دارد.';
        return;
      }
      if (!canPlaceOpeningInCell(cell, state.tool === 'frenchDoor')) return;
      saveHistory();
      const leftPos = cell.leftId == null
        ? 0
        : state.mullions.find(m => m.id === cell.leftId).pos;
      const rightPos = cell.rightId == null
        ? 1
        : state.mullions.find(m => m.id === cell.rightId).pos;
      const id = state.nextId++;
      const frenchMullion = {
        id,
        pos: (leftPos + rightPos) / 2,
        topId: cell.topId,
        bottomId: cell.bottomId
      };
      if (!canInsertMullion(state.mullions, frenchMullion, 'vertical', state.horizontalMullions, state.width, 300)) {
        state.nextId--;
        state.history.pop();
        showMessage('محدودیت فاصله: فاصلهٔ خالص مولین تا فریم اصلی باید حداقل ۲۰۰ سانتی‌متر باشد؛ فاصله تا مولین مجاور نیز نباید کمتر از ۲۰۰ سانتی‌متر شود.', 'error');
        return;
      }
      state.mullions.push(frenchMullion);
      const emptyChildren = () => ({
        mullions: [],
        horizontalMullions: [],
        openings: [],
        panels: []
      });
      const isLeftOpen = state.openDirection === 'left';
      if (state.openingType === 'simple') {
        const leftWindow = {
          ...cell,
          id: state.nextId++,
          rightId: id,
          direction: 'left',
          openingType: isLeftOpen ? 'single' : 'french-simple',
          french: true,
          isDoor: state.tool === 'frenchDoor',
          fixed: !isLeftOpen,
          children: emptyChildren()
        };
        const rightWindow = {
          ...cell,
          id: state.nextId++,
          leftId: id,
          direction: 'right',
          openingType: isLeftOpen ? 'french-simple' : 'single',
          french: true,
          isDoor: state.tool === 'frenchDoor',
          fixed: isLeftOpen,
          children: emptyChildren()
        };
        const frenchWindow = isLeftOpen ? rightWindow : leftWindow;
        frenchWindow.mullions = [...(cell.mullions || [])];
        frenchWindow.horizontalMullions = [...(cell.horizontalMullions || [])];
        state.openings.push(leftWindow, rightWindow);
      } else {
        const leftWindow = {
          ...cell,
          id: state.nextId++,
          rightId: id,
          direction: 'left',
          openingType: 'dual',
          french: true,
          isDoor: state.tool === 'frenchDoor',
          fixed: !isLeftOpen,
          children: emptyChildren()
        };
        const rightWindow = {
          ...cell,
          id: state.nextId++,
          leftId: id,
          direction: 'right',
          openingType: 'dual',
          french: true,
          isDoor: state.tool === 'frenchDoor',
          fixed: isLeftOpen,
          children: emptyChildren()
        };
        const frenchWindow = isLeftOpen ? rightWindow : leftWindow;
        frenchWindow.mullions = [...(cell.mullions || [])];
        frenchWindow.horizontalMullions = [
          ...(cell.horizontalMullions || [])
        ];
        state.openings.push(leftWindow, rightWindow);
      }
      state.tool = 'select';
      canvas.style.cursor = 'default';
      draw();
      return;
    }
    if (state.tool === 'doorOpening') {
      if (isPointInsideOpening(p)) return;
      const gp = glassAt(p);
      if (!gp) return;
      const cell = getCellAt(gp);
      if (hasPanelInCell(cell)) {
        blockOccupiedCell('این قسمت پنل دارد؛ امکان نصب فریم پنجره یا در وجود ندارد.');
        return;
      }
      if (state.openings.some(o => sameCell(o, cell))) {
        $('status').textContent = 'این قسمت قبلاً بازشو دارد.';
        return;
      }
      if (!canPlaceOpeningInCell(cell, true)) return;
      saveHistory();
      state.openings.push({
        ...cell,
        id: state.nextId++,
        direction: state.openDirection || 'left',
        openingType: state.openingType || 'single',
        fixed: false,
        isDoor: true
      });
      state.selected = { type: 'opening', index: state.openings.length - 1 };
      state.tool = 'select';
      canvas.style.cursor = 'default';
      draw();
      return;
    }
    if (state.tool === 'opening') {
      if (isPointInsideOpening(p)) return;
      const gp = glassAt(p);
      if (!gp) return;
      const cell = getCellAt(gp);
      if (hasPanelInCell(cell)) {
        blockOccupiedCell('این قسمت پنل دارد؛ امکان نصب فریم پنجره یا در وجود ندارد.');
        return;
      }
      if (state.openings.some(o => sameCell(o, cell))) {
        $('status').textContent = 'این قسمت قبلاً بازشو دارد.';
        return;
      }
      if (!canPlaceOpeningInCell(cell, false)) return;
      saveHistory();
      state.openings.push({
        ...cell,
        id: state.nextId++,
        direction: state.openDirection || 'left',
        openingType: state.openingType || 'single',
        fixed: state.openDirection === 'fixed'
      });
      state.selected = { type: 'opening', index: state.openings.length - 1 };
      state.tool = 'select';
      canvas.style.cursor = 'default';
      draw();
      return;
    }
    if (e.pointerType === 'touch' && found && [
      'panel', 'opening', 'openingFrame', 'openingGlass',
      'mullion', 'horizontalMullion', 'sideMullion', 'sideHorizontalMullion', 'sidePanel', 'openingChildMullion', 'openingChildPanel', 'sideOpening', 'sideOpeningFrame', 'sideOpeningGlass'
    ].includes(found.type)) {
      pendingOpeningDrag = null;
      const isOpening = ['opening', 'openingFrame', 'openingGlass', 'sideOpening', 'sideOpeningFrame', 'sideOpeningGlass'].includes(found.type);
      const isSideOpening = ['sideOpening', 'sideOpeningFrame', 'sideOpeningGlass'].includes(found.type);
      const selectedType = ['openingFrame', 'openingGlass'].includes(found.type) ? 'opening' :
        ['sideOpeningFrame', 'sideOpeningGlass'].includes(found.type) ? 'sideOpening' : found.type;
      state.selected = ['opening', 'sideOpening'].includes(selectedType)
        ? { type: selectedType, index: found.index }
        : { ...found };
      state.panelHighlight = selectedType === 'panel' || selectedType === 'sidePanel';
      state.panelNeedsClick = false;
      state.selectedPart = found.type === 'openingGlass'
        ? 'openingGlass'
        : found.type === 'openingFrame'
          ? 'openingFrame'
          : found.type === 'sideOpeningGlass'
            ? 'sideOpeningGlass'
            : found.type === 'sideOpeningFrame' || found.type === 'sideOpening'
              ? 'sideOpeningFrame'
          : selectedType === 'mullion' || selectedType === 'horizontalMullion'
          ? selectedType
          : selectedType === 'sideMullion' ? 'mullion'
            : selectedType === 'sideHorizontalMullion' ? 'horizontalMullion'
              : null;
      state.tool = 'select';
      renderSettings();
      pendingTouchDrag = {
        found: { ...found, type: selectedType },
        start: p,
        original: clone(
          found.type === 'openingChildPanel' ? state.openings[found.openingIndex]?.panels?.[found.index] :
          found.type === 'openingChildMullion' ? (found.axis === 'horizontal' ? state.openings[found.openingIndex]?.horizontalMullions?.[found.index] : state.openings[found.openingIndex]?.mullions?.[found.index]) :
          selectedType === 'panel' ? state.panels[found.index] :
          selectedType === 'opening' ? state.openings[found.index] :
          selectedType === 'sideOpening' ? state.sideFrames[0]?.openings?.[found.index] :
          selectedType === 'sidePanel' ? state.sideFrames[0]?.panels?.[found.index] :
          selectedType === 'sideMullion' ? state.sideFrames[0]?.mullions?.[found.index] :
          selectedType === 'sideHorizontalMullion' ? state.sideFrames[0]?.horizontalMullions?.[found.index] :
          selectedType === 'mullion' ? state.mullions[found.index] :
          state.horizontalMullions[found.index]
        )
      };
      draw();
      return;
    }

    if (found?.type === 'sideOpeningFrame' || found?.type === 'sideOpeningGlass') {
      state.selected = { type: 'sideOpening', index: found.index };
      state.selectedPart = found.type === 'sideOpeningGlass' ? 'sideOpeningGlass' : 'sideOpeningFrame';
      state.panelNeedsClick = false;
      state.tool = 'select';
      renderSettings();
      canvas.style.cursor = 'default';
      draw();
      return;
    }
    if (
      found?.type === 'frame' || found?.type === 'glass' ||
      found?.type === 'openingFrame' || found?.type === 'openingGlass' ||
      found?.type === 'sideFrame' || found?.type === 'sideGlass' ||
      found?.type === 'connection'
    ) {
      state.selectedPart = found.type === 'openingGlass' ? 'openingGlass' :
        found.type === 'sideFrame' ? 'sideFrame' : found.type === 'sideGlass' ? 'sideGlass' : found.type;
      state.panelNeedsClick = false;
      state.selected = found.type.startsWith('opening')
        ? { type: 'opening', index: found.index }
        : null;
      state.tool = 'select';
      renderSettings();
      canvas.style.cursor = 'default';
      draw();
      return;
    }
    if (found?.type === 'openingChildPanel' || found?.type === 'openingChildMullion') {
      state.selected = { ...found };
      state.panelHighlight = found.type === 'openingChildPanel';
      state.selectedPart = found.type === 'openingChildPanel' ? null : (found.axis === 'horizontal' ? 'horizontalMullion' : 'mullion');
      state.tool = 'select';
      renderSettings();
      saveHistory();
      state.drag = { ...found, start: p, current: p, original: clone(found.type === 'openingChildPanel' ? state.openings[found.openingIndex].panels[found.index] : (found.axis === 'horizontal' ? state.openings[found.openingIndex].horizontalMullions[found.index] : state.openings[found.openingIndex].mullions[found.index])) };
      if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
      draw();
      return;
    }
    if (found?.type === 'sidePanel') {
      state.selected = found;
      state.panelNeedsClick = false;
      state.panelHighlight = true;
      state.selectedPart = null;
      state.tool = 'select';
      renderSettings();
      saveHistory();
      state.drag = {
        type: 'sidePanel', index: found.index,
        start: p, current: p,
        original: clone(state.sideFrames[0]?.panels?.[found.index])
      };
      if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
      draw();
      return;
    }
    if (found?.type === 'panel') {
      state.selected = found;
      state.panelNeedsClick = false;
      state.panelHighlight = true;
      state.selectedPart = null;
      state.tool = 'select';
      renderSettings();
      saveHistory();
      state.drag = {
        type: 'panel', index: found.index,
        start: p, current: p,
        original: clone(state.panels[found.index])
      };
      if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
      draw();
      return;
    }
    state.panelHighlight = false;
    state.selected = found;
    if (found?.type === 'mullion' || found?.type === 'horizontalMullion') {
      state.selectedPart = found.type;
      renderSettings();
      draw();
    }
    if (!found) {
      state.selectedPart = null;
      state.selected = null;
      renderSettings();
      draw();
      return;
    }
    if (found?.type === 'opening') {
      saveHistory();
      state.drag = {
        ...found, start: p, current: p,
        original: clone(state.openings[found.index])
      };
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
      draw();
      return;
    }
    if (found?.type === 'sideOpening') {
      saveHistory();
      state.selected = { type: 'sideOpening', index: found.index };
      state.selectedPart = 'sideOpeningFrame';
      state.drag = {
        type: 'sideOpening', index: found.index, start: p, current: p,
        original: clone(state.sideFrames[0]?.openings?.[found.index])
      };
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
      renderSettings();
      draw();
      return;
    }
    if (found?.type === 'sideMullion' || found?.type === 'sideHorizontalMullion') {
      saveHistory();
      const side = state.sideFrames[0];
      const item = found.type === 'sideMullion'
        ? side?.mullions?.[found.index]
        : side?.horizontalMullions?.[found.index];
      state.selectedPart = found.type === 'sideMullion' ? 'mullion' : 'horizontalMullion';
      renderSettings();
      state.drag = {
        ...found,
        start: p,
        original: clone(item)
      };
      state.previewMullion = p;
      if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
      draw();
      return;
    }
    if (found?.type === 'mullion') {
      saveHistory();
      state.drag = {
        ...found, start: p,
        original: clone(state.mullions[found.index])
      };
      state.previewMullion = p;
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
      draw();
      return;
    }
    if (found?.type === 'horizontalMullion') {
      saveHistory();
      state.drag = {
        ...found, start: p,
        original: clone(state.horizontalMullions[found.index])
      };
      state.previewMullion = p;
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
      draw();
      return;
    }
    draw();
  });
  canvas.addEventListener('pointermove', e => {
    const p = point(e);
    if (pendingTouchDrag && e.pointerType === 'touch' && !state.drag &&
      (Math.abs(p.x - pendingTouchDrag.start.x) > 7 ||
       Math.abs(p.y - pendingTouchDrag.start.y) > 7)) {
      const pending = pendingTouchDrag;
      pendingTouchDrag = null;
      saveHistory();
      state.drag = {
        ...pending.found,
        start: pending.start,
        current: p,
        original: pending.original
      };
      if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
    }
    if (pendingOpeningDrag && !state.drag &&
      (Math.abs(p.x - pendingOpeningDrag.start.x) > 3 || Math.abs(p.y - pendingOpeningDrag.start.y) > 3)) {
      saveHistory();
      state.drag = {
        type: pendingOpeningDrag.side ? 'sideOpening' : 'opening', index: pendingOpeningDrag.index,
        start: pendingOpeningDrag.start, current: p,
        original: pendingOpeningDrag.original
      };
      pendingOpeningDrag = null;
      if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
    }
    if (!state.drag) {
      state.previewMullion =
        (state.tool === 'mullion' || state.tool === 'horizontalMullion' ||
          state.tool === 'fullVerticalMullion' || state.tool === 'fullHorizontalMullion' ||
          state.tool === 'verticalPanel' || state.tool === 'horizontalPanel' ||
          state.tool === 'opening' || state.tool === 'doorOpening' ||
          state.tool === 'frenchWindow' || state.tool === 'frenchDoor')
          ? p
          : null;
      draw();
      return;
    }
    const g = geom();
    if (state.drag.type === 'opening' || state.drag.type === 'sideOpening' || state.drag.type === 'panel' || state.drag.type === 'sidePanel') {
      state.drag.current = p;
    } else if (state.drag.type === 'openingChildPanel') {
      const opening = state.openings[state.drag.openingIndex];
      const panel = opening?.panels?.[state.drag.index];
      const childBounds = opening && getOpeningGlassBounds(opening, getInner());
      if (panel && childBounds) {
        Object.assign(panel, state.drag.original);
        const bounds = {
          x: childBounds.ox + childBounds.ft,
          y: childBounds.oy + childBounds.ft,
          w: Math.max(1, childBounds.ow - 2 * childBounds.ft),
          h: Math.max(1, childBounds.oh - 2 * childBounds.ft)
        };
        if (p.x >= bounds.x && p.x <= bounds.x + bounds.w &&
            p.y >= bounds.y && p.y <= bounds.y + bounds.h) {
          const childGrid = getOpeningChildGridBounds(opening, g, getInner());
          const cell = getOpeningChildCell(opening, p, childGrid);
          const occupied = opening.panels.some((other, i) =>
            i !== state.drag.index && sameCell(other, cell)
          );
          if (cell && !occupied) Object.assign(panel, cell);
        }
      }
      state.drag.current = p;
    } else if (state.drag.type === 'openingChildMullion') {
      const opening = state.openings[state.drag.openingIndex];
      if (opening) {
        const childGrid = getOpeningChildGridBounds(opening, g, getInner());
        const vertical = state.drag.axis !== 'horizontal';
        const dimension = vertical ? childGrid.widthUnits : childGrid.heightUnits;
        const raw = vertical
          ? (p.x - childGrid.x) / Math.max(1, childGrid.w)
          : (p.y - childGrid.y) / Math.max(1, childGrid.h);
        const measuredPosition = roundDimensionToFive(raw * dimension);
        const childOpening = state.openings[state.drag.openingIndex];
        const childList = state.drag.axis === 'horizontal'
          ? childOpening.horizontalMullions
          : childOpening.mullions;
        const childOther = state.drag.axis === 'horizontal'
          ? childOpening.mullions
          : childOpening.horizontalMullions;
        const childItem = childList[state.drag.index];
        if (childItem) {
          childItem.pos = state.drag.original.pos;
          const moveBounds = getMullionMoveBounds(
            childList,
            childItem,
            state.drag.axis === 'horizontal' ? 'horizontal' : 'vertical',
            300,
            childOther,
            dimension
          );
          const candidate = measuredPosition / dimension;
          state.drag.previewPos = Math.max(
            moveBounds.lower,
            Math.min(moveBounds.upper, candidate)
          );
        }
        state.drag.current = p;
        state.previewMullion = null;
      }
    } else if (state.drag.type === 'sideMullion' || state.drag.type === 'sideHorizontalMullion') {
      const side = state.sideFrames[0];
      const geometry = getSideFrameGeometry();
      const sideDrag = state.drag;
      if (side && geometry) {
        let nextPreviewPos = null;
        const vertical = sideDrag.type === 'sideMullion';
        withSideFrameState(side, geometry.g, geometry.inner, () => {
          const list = vertical ? state.mullions : state.horizontalMullions;
          const other = vertical ? state.horizontalMullions : state.mullions;
          const item = list[sideDrag.index];
          if (!item) return;
          const axis = vertical ? 'vertical' : 'horizontal';
          const dimension = vertical ? state.width : state.height;
          const bounds = getMullionMoveBounds(list, item, axis, 200, other, dimension);
          const rawPos = vertical
            ? (p.x - geometry.g.x) / Math.max(1, geometry.g.fw)
            : (p.y - geometry.g.y) / Math.max(1, geometry.g.fh);
          const snappedPos = roundDimensionToFive(rawPos * dimension) / Math.max(1, dimension);
          nextPreviewPos = Math.max(bounds.lower, Math.min(bounds.upper, snappedPos));
        });
        if (Number.isFinite(nextPreviewPos)) sideDrag.previewPos = nextPreviewPos;
      }
      state.previewMullion = p;
    } else if (state.drag.type === 'mullion') {
      const item = state.mullions[state.drag.index];
      const bounds = getMullionMoveBounds(
        state.mullions, item, 'vertical', 200, state.horizontalMullions
      );
      const rawPos = (p.x - g.x) / Math.max(1, g.fw);
      const snappedPos = roundDimensionToFive(rawPos * state.width) / Math.max(1, state.width);
      state.drag.previewPos = Math.max(bounds.lower, Math.min(bounds.upper, snappedPos));
      state.previewMullion = p;
    } else if (state.drag.type === 'horizontalMullion') {
      const item = state.horizontalMullions[state.drag.index];
      const bounds = getMullionMoveBounds(
        state.horizontalMullions, item, 'horizontal', 200, state.mullions
      );
      const rawPos = (p.y - g.y) / Math.max(1, g.fh);
      const snappedPos = roundDimensionToFive(rawPos * state.height) / Math.max(1, state.height);
      state.drag.previewPos = Math.max(bounds.lower, Math.min(bounds.upper, snappedPos));
      state.previewMullion = p;
    }
    draw();
  });
  state.tempDesigns = Array.isArray(activeProject.designs) ? clone(activeProject.designs) : [];
  state.currentDesignID = activeProject.currentDesignID || null;
  let nextTempDesignId = Date.now();
  let tempDesignSyncTimer = null;

  function setDesignReady(ready) {
    state.designReady = Boolean(ready);
    document.body.classList.toggle('designer-start-empty', !state.designReady);

    const list = document.getElementById('layerlist');
    const listSection = list?.closest('.wd-section-block');
    if (listSection) listSection.style.display = state.designReady ? '' : 'none';

    const lockableControls = document.querySelectorAll(
      '.category-button[data-modal], .mobile-category-button, ' +
      '.canvas-tools button:not(#openRightMenuBtn):not(#openLeftMenuBtn), ' +
      '.tool-dialog .modal-tool:not(:disabled), #verticalPanelBtn, #horizontalPanelBtn'
    );
    lockableControls.forEach(control => {
      if (!control.dataset.designReadyTitle) {
        control.dataset.designReadyTitle = control.getAttribute('title') || '';
      }
      control.classList.toggle('design-tool-locked', !state.designReady);
      control.setAttribute('aria-disabled', String(!state.designReady));
      if (!state.designReady) {
        const baseTitle = control.dataset.designReadyTitle;
        control.title = baseTitle
          ? `${baseTitle} — ابتدا فریم بسازید`
          : 'ابتدا فریم مستطیلی یا غیرمستطیلی بسازید';
      } else {
        if (control.dataset.designReadyTitle) control.title = control.dataset.designReadyTitle;
        else control.removeAttribute('title');
      }
    });

    if (!state.designReady) canvas.style.cursor = 'default';
  }

  function ensureLayerList() {
    let list = document.getElementById('layerlist');
    if (list) return list;
    const section = document.createElement('section');
    section.className = 'wd-section-block';
    section.innerHTML = '<div class="wd-items-stack" id="layerlist"></div>';
    document.body.appendChild(section);
    list = section.querySelector('#layerlist');
    return list;
  }

  function escapeLayerText(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
  }

  function getLayerPreviewData() {
    if (!state.designReady) return '';

    const transientState = {
      selected: state.selected,
      selectedPart: state.selectedPart,
      panelHighlight: state.panelHighlight,
      drag: state.drag,
      previewMullion: state.previewMullion,
      tool: state.tool,
      renderingLayerPreview: state._renderingLayerPreview
    };

    let preview = '';
    state._renderingLayerPreview = true;
    try {
      state.selected = null;
      state.selectedPart = null;
      state.panelHighlight = false;
      state.drag = null;
      state.previewMullion = null;
      state.tool = 'select';

      draw();

      const g = geom();
      const dpr = window.devicePixelRatio || 1;
      let left = g.x;
      let top = g.y;
      let right = g.x + g.fw;
      let bottom = g.y + g.fh;

      if (g.side) {
        left = Math.min(left, g.side.x);
        top = Math.min(top, g.side.y);
        right = Math.max(right, g.side.x + g.side.fw);
        bottom = Math.max(bottom, g.side.y + g.side.fh);
        if (g.side.connector) {
          const c = g.side.connector;
          left = Math.min(left, c.x);
          top = Math.min(top, c.y);
          right = Math.max(right, c.x + c.w);
          bottom = Math.max(bottom, c.y + c.h);
        }
      }

      const sourceX = Math.max(0, Math.floor(left * dpr));
      const sourceY = Math.max(0, Math.floor(top * dpr));
      const sourceRight = Math.min(canvas.width, Math.ceil(right * dpr));
      const sourceBottom = Math.min(canvas.height, Math.ceil(bottom * dpr));
      const sourceW = Math.max(1, sourceRight - sourceX);
      const sourceH = Math.max(1, sourceBottom - sourceY);

      const previewCanvas = document.createElement('canvas');
      previewCanvas.width = 240;
      previewCanvas.height = 160;
      const previewCtx = previewCanvas.getContext('2d');
      const padding = 8;
      const scale = Math.min(
        (previewCanvas.width - padding * 2) / sourceW,
        (previewCanvas.height - padding * 2) / sourceH
      );
      const drawW = sourceW * scale;
      const drawH = sourceH * scale;
      const drawX = (previewCanvas.width - drawW) / 2;
      const drawY = (previewCanvas.height - drawH) / 2;
      previewCtx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
      previewCtx.drawImage(
        canvas, sourceX, sourceY, sourceW, sourceH,
        drawX, drawY, drawW, drawH
      );
      preview = previewCanvas.toDataURL('image/png');
    } finally {
      state.selected = transientState.selected;
      state.selectedPart = transientState.selectedPart;
      state.panelHighlight = transientState.panelHighlight;
      state.drag = transientState.drag;
      state.previewMullion = transientState.previewMullion;
      state.tool = transientState.tool;
      state._renderingLayerPreview = true;
      draw();
      state._renderingLayerPreview = transientState.renderingLayerPreview;
    }
    return preview;
  }
  // تصویر باکیفیت مخصوص صفحه «مشاهده پروژه»؛ این تابع به پیش‌نمایش لیست آیتم‌های طراح دست نمی‌زند.
  function getLayerModalPreviewData() {
    if (!state.designReady) return '';

    const transientState = {
      selected: state.selected,
      selectedPart: state.selectedPart,
      panelHighlight: state.panelHighlight,
      drag: state.drag,
      previewMullion: state.previewMullion,
      tool: state.tool,
      renderingLayerPreview: state._renderingLayerPreview
    };

    let preview = '';
    state._renderingLayerPreview = true;
    try {
      state.selected = null;
      state.selectedPart = null;
      state.panelHighlight = false;
      state.drag = null;
      state.previewMullion = null;
      state.tool = 'select';
      draw();

      const g = geom();
      const dpr = window.devicePixelRatio || 1;
      const related = [
        { x: g.x, y: g.y, w: g.fw, h: g.fh },
        g.side ? { x: g.side.x, y: g.side.y, w: g.side.fw, h: g.side.fh } : null,
        g.side?.connector ? {
          x: g.side.connector.x,
          y: g.side.connector.y,
          w: g.side.connector.w,
          h: g.side.connector.h
        } : null
      ].filter(Boolean);
      if (!related.length) return '';

      const longestSide = Math.max(g.fw || 0, g.fh || 0, 1);
      const margin = Math.max(110, Math.min(220, longestSide * 0.12));
      const left = Math.max(0, Math.min(...related.map(part => part.x)) - margin);
      const top = Math.max(0, Math.min(...related.map(part => part.y)) - margin);
      const right = Math.min(canvas.width / dpr, Math.max(...related.map(part => part.x + part.w)) + margin);
      const bottom = Math.min(canvas.height / dpr, Math.max(...related.map(part => part.y + part.h)) + margin);

      const sourceX = Math.max(0, Math.floor(left * dpr));
      const sourceY = Math.max(0, Math.floor(top * dpr));
      const sourceRight = Math.min(canvas.width, Math.ceil(right * dpr));
      const sourceBottom = Math.min(canvas.height, Math.ceil(bottom * dpr));
      const sourceW = Math.max(1, sourceRight - sourceX);
      const sourceH = Math.max(1, sourceBottom - sourceY);

      const previewCanvas = document.createElement('canvas');
      previewCanvas.width = 960;
      previewCanvas.height = 720;
      const previewCtx = previewCanvas.getContext('2d');
      if (!previewCtx) return '';
      const padding = 28;
      const scale = Math.min(
        (previewCanvas.width - padding * 2) / sourceW,
        (previewCanvas.height - padding * 2) / sourceH
      );
      const drawW = sourceW * scale;
      const drawH = sourceH * scale;
      const drawX = (previewCanvas.width - drawW) / 2;
      const drawY = (previewCanvas.height - drawH) / 2;
      previewCtx.fillStyle = '#ffffff';
      previewCtx.fillRect(0, 0, previewCanvas.width, previewCanvas.height);
      previewCtx.imageSmoothingEnabled = true;
      previewCtx.imageSmoothingQuality = 'high';
      previewCtx.drawImage(
        canvas, sourceX, sourceY, sourceW, sourceH,
        drawX, drawY, drawW, drawH
      );
      preview = previewCanvas.toDataURL('image/png');
    } catch (error) {
      console.warn('ساخت تصویر بزرگ برای صفحه مشاهده انجام نشد:', error);
    } finally {
      state.selected = transientState.selected;
      state.selectedPart = transientState.selectedPart;
      state.panelHighlight = transientState.panelHighlight;
      state.drag = transientState.drag;
      state.previewMullion = transientState.previewMullion;
      state.tool = transientState.tool;
      state._renderingLayerPreview = true;
      draw();
      state._renderingLayerPreview = transientState.renderingLayerPreview;
    }
    return preview;
  }

  function updateLayerPreview() {
    if (!state.designReady || !state.currentDesignID) return;
    const preview = getLayerPreviewData();
    document.querySelectorAll('.wd-item-card').forEach(card => {
      const thumb = card.querySelector('.svgThumb');
      if (thumb && card.id === `layer_${state.currentDesignID}`) {
        thumb.innerHTML = `<img src="${preview}" alt="پیش‌نمایش طرح" />`;
      }
    });
  }

  function syncActiveTempDesignCard() {
    if (!state.designReady || !state.currentDesignID) return;
    const current = state.tempDesigns.find(item => String(item.id) === String(state.currentDesignID));
    if (!current) return;

    current.data = snapshot();
    current.history = clone(state.history);
    current.future = clone(state.future);
    current.width = state.width;
    current.height = state.height;
    current.count = state.count;
    current.preview = getLayerPreviewData();

    const card = document.getElementById(`layer_${current.id}`);
    if (!card) return;
    const thumb = card.querySelector('.svgThumb');
    if (thumb) thumb.innerHTML = `<img src="${current.preview}" alt="پیش‌نمایش ${escapeLayerText(current.name || 'طرح')}" />`;
    const dimensions = card.querySelector('.itemDimetions');
    if (dimensions) {
      dimensions.innerHTML = `${escapeLayerText(current.width)} × ${escapeLayerText(current.height)}
        <span class="wd-item-quantity"> | تعداد: ${escapeLayerText(current.count || 1)}</span>`;
    }
  }

  function queueActiveTempDesignSync() {
    if (!state.designReady || !state.currentDesignID) return;
    if (tempDesignSyncTimer) clearTimeout(tempDesignSyncTimer);
    tempDesignSyncTimer = setTimeout(() => {
      tempDesignSyncTimer = null;
      syncActiveTempDesignCard();
    }, 180);
  }

  function saveCurrentTempDesign() {
    if (tempDesignSyncTimer) {
      clearTimeout(tempDesignSyncTimer);
      tempDesignSyncTimer = null;
    }
    if (!state.currentDesignID || !state.designReady) return;
    const current = state.tempDesigns.find(item => String(item.id) === String(state.currentDesignID));
    if (!current) return;
    current.data = snapshot();
    current.history = clone(state.history);
    current.future = clone(state.future);
    current.width = state.width;
    current.height = state.height;
    current.count = state.count;
    current.preview = getLayerPreviewData();
    renderTempLayerCards();
  }

  function renderTempLayerCards() {
    const list = ensureLayerList();
    list.innerHTML = state.tempDesigns.map(item => {
      const active = String(item.id) === String(state.currentDesignID);
      const title = item.name || `طراحی ${item.id}`;
      const preview = item.preview
        ? `<img src="${item.preview}" alt="پیش‌نمایش ${escapeLayerText(title)}">`
        : '';
      return `
        <div class="wd-item-card${active ? ' is-active' : ''}" id="layer_${escapeLayerText(item.id)}" data-id="${escapeLayerText(item.id)}">
          <div class="wd-item-symbol svgThumb">${preview}</div>
          <div class="wd-item-details">
            <span class="wd-item-title">${escapeLayerText(title)}</span>
            <span class="wd-item-size itemDimetions">${escapeLayerText(item.width)} × ${escapeLayerText(item.height)}
              <span class="wd-item-quantity"> | تعداد: ${escapeLayerText(item.count || 1)}</span>
            </span>
            <div class="wd-item-bottom">
              <button type="button" class="wd-item-select-btn" data-action="select" data-id="${escapeLayerText(item.id)}">${escapeLayerText(item.system || 'UPVC')}</button>
              <button type="button" class="wd-item-edit" data-action="rename" data-id="${escapeLayerText(item.id)}" title="ویرایش آیتم" aria-label="ویرایش آیتم">✎</button>
              <button type="button" class="wd-item-delete layerDelete" data-action="delete" data-id="${escapeLayerText(item.id)}" title="حذف" aria-label="حذف">×</button>
            </div>
          </div>
        </div>`;
    }).join('');
    updateLayerPreview();
  }

  function createTempLayerCard(createNew = false) {
    if (!createNew && state.currentDesignID) {
      saveCurrentTempDesign();
      return;
    }
    setDesignReady(true);
    if (tempDesignSyncTimer) {
      clearTimeout(tempDesignSyncTimer);
      tempDesignSyncTimer = null;
    }
    const id = ++nextTempDesignId;
    const item = {
      id,
      name: `طراحی ${state.tempDesigns.length + 1}`,
      width: state.width,
      height: state.height,
      count: state.count || 1,
      system: state.itemDetails?.system || 'UPVC',
      data: snapshot(),
      history: [],
      future: [],
      preview: getLayerPreviewData()
    };
    state.tempDesigns.unshift(item);
    state.currentDesignID = id;
    state.history = [];
    state.future = [];
    updateHistoryButtons();
    renderTempLayerCards();
  }

  function changeTempLayerById(id) {
    const item = state.tempDesigns.find(entry => String(entry.id) === String(id));
    if (!item) return;
    saveCurrentTempDesign();
    const target = state.tempDesigns.find(entry => String(entry.id) === String(id));
    if (!target || !target.data) return;
    state.currentDesignID = target.id;
    Object.assign(state, clone(target.data));
    state.history = clone(target.history || []);
    state.future = clone(target.future || []);
    setDesignReady(true);
    state.drag = null;
    state.previewMullion = null;
    state.selected = null;
    state.selectedPart = null;
    renderSettings();
    syncInputs();
    draw();
    renderTempLayerCards();
    renderItemSelectionMenu();
    updateHistoryButtons();
  }

  ensureLayerList();
  const layerStyle = document.createElement('style');
  layerStyle.textContent = `
    #layerlist{display:flex;flex-direction:column;gap:8px}
    #layerlist .wd-item-card{display:flex;align-items:center;gap:10px;padding:10px;border:1px solid var(--border,#ddd);border-radius:10px;background:var(--card,#fff)}
    #layerlist .wd-item-card.is-active{border-color:var(--primary,#2878d0);box-shadow:0 0 0 1px var(--primary,#2878d0)}
    #layerlist .wd-item-symbol{width:64px;height:54px;flex:0 0 64px;display:grid;place-items:center;overflow:hidden;background:transparent;border:0;border-radius:6px}
    #layerlist .wd-item-symbol img{width:100%;height:100%;object-fit:contain;background:transparent;display:block}
    #layerlist .wd-item-symbol img{width:100%;height:100%;object-fit:contain}
    #layerlist .wd-item-details{min-width:0;flex:1;display:flex;flex-direction:column;gap:6px}
    #layerlist .wd-item-title{font-weight:700;overflow-wrap:anywhere}
    #layerlist .wd-item-size{font-size:12px;color:var(--muted,#666)}
    #layerlist .wd-item-bottom{display:flex;align-items:center;gap:6px}
    #layerlist button{cursor:pointer}
    #layerlist .wd-item-select-btn{margin-inline-end:auto}
  `;
  document.head.appendChild(layerStyle);

  function ensureLayerActionDialog() {
    let dialog = document.getElementById('layerActionDialog');
    if (dialog) return dialog;
    document.body.insertAdjacentHTML('beforeend', `
      <dialog id="layerActionDialog" class="tool-dialog layer-action-dialog">
        <form id="layerActionForm">
          <div class="dialog-header">
            <h2 id="layerActionTitle">ویرایش آیتم</h2>
            <button type="button" class="close-dialog" id="closeLayerAction">×</button>
          </div>
          <div id="layerActionContent" class="wd-form-grid">
            <div class="wd-form-line">
              <label class="wd-form-label" for="layerActionName">نام آیتم</label>
              <input id="layerActionName" class="wd-input-box" type="text" maxlength="80" autocomplete="off">
            </div>
          </div>
          <div class="dialog-actions">
            <button type="button" id="cancelLayerAction">انصراف</button>
            <button type="submit" class="primary" id="submitLayerAction">ذخیره</button>
          </div>
        </form>
      </dialog>`);
    dialog = document.getElementById('layerActionDialog');
    const close = () => dialog.close();
    document.getElementById('closeLayerAction').addEventListener('click', close);
    document.getElementById('cancelLayerAction').addEventListener('click', close);
    document.getElementById('layerActionForm').addEventListener('submit', event => {
      event.preventDefault();
      const action = state.pendingLayerAction;
      if (!action) return;
      const item = state.tempDesigns.find(entry => String(entry.id) === String(action.id));
      if (!item) { close(); return; }
      if (action.type === 'rename') {
        const name = document.getElementById('layerActionName').value.trim();
        const count = Number(document.getElementById('layerActionCount')?.value);
        if (!name) {
          showMessage('نام آیتم را وارد کنید.', 'warning');
          document.getElementById('layerActionName').focus();
          return;
        }
        if (!Number.isInteger(count) || count < 1 || count > 20) {
          showMessage('تعداد باید بین ۱ تا ۲۰ باشد.', 'warning');
          document.getElementById('layerActionCount')?.focus();
          return;
        }
        item.name = name;
        item.count = count;
        if (item.data) item.data.count = count;
        if (String(item.id) === String(state.currentDesignID)) {
          state.count = count;
          syncInputs();
          saveCurrentTempDesign();
        } else {
          renderTempLayerCards();
        }
        showMessage('اطلاعات آیتم با موفقیت ویرایش شد.', 'success');
      } else if (action.type === 'delete') {
        const id = action.id;
        const wasActive = String(id) === String(state.currentDesignID);
        if (wasActive) saveCurrentTempDesign();
        state.tempDesigns = state.tempDesigns.filter(entry => String(entry.id) !== String(id));
        if (wasActive) {
          state.currentDesignID = null;
          if (state.tempDesigns.length) {
            const next = state.tempDesigns[0];
            state.currentDesignID = next.id;
            Object.assign(state, clone(next.data));
            setDesignReady(true);
            state.drag = null;
            state.selected = null;
            state.selectedPart = null;
            state.history = [];
            state.future = [];
          } else {
            state.width = 1000; state.height = 1000; state.count = 1;
            state.shape = 'rectangle';
            state.itemDetails = null;
            state.mullions = []; state.horizontalMullions = [];
            state.openings = []; state.panels = []; state.sideFrames = [];
            state.nextId = 1;
            state.selected = null; state.selectedPart = null;
            state.history = []; state.future = [];
            state.panX = 0; state.panY = 0; state.zoom = 1;
            setDesignReady(false);
          }
          renderSettings(); syncInputs(); draw(); updateHistoryButtons();
        }
        renderTempLayerCards();
        renderItemSelectionMenu();
        showMessage('آیتم با موفقیت حذف شد.', 'success');
      }
      state.pendingLayerAction = null;
      close();
    });
    dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => { state.pendingLayerAction = null; });
    return dialog;
  }

  function openLayerActionDialog(type, item) {
    const dialog = ensureLayerActionDialog();
    state.pendingLayerAction = { type, id: item.id };
    const title = document.getElementById('layerActionTitle');
    const content = document.getElementById('layerActionContent');
    const submit = document.getElementById('submitLayerAction');
    if (type === 'rename') {
      title.textContent = 'ویرایش آیتم';
      content.innerHTML = `
        <div class="wd-form-line">
          <label class="wd-form-label" for="layerActionName">نام آیتم</label>
          <input id="layerActionName" class="wd-input-box" type="text" maxlength="80" autocomplete="off">
        </div>
        <div class="wd-form-line">
          <label class="wd-form-label" for="layerActionCount">تعداد</label>
          <input id="layerActionCount" class="wd-input-box" type="number" min="1" max="20" step="1" required>
        </div>`;
      document.getElementById('layerActionName').value = item.name || '';
      document.getElementById('layerActionCount').value = item.count || item.data?.count || 1;
      submit.textContent = 'ذخیره تغییرات';
    } else {
      title.textContent = 'حذف آیتم';
      content.innerHTML = `<p class="layer-action-confirm">آیا از حذف «${escapeLayerText(item.name || 'بدون نام')}» اطمینان دارید؟</p>`;
      submit.textContent = 'حذف آیتم';
    }
    submit.classList.toggle('danger', type === 'delete');
    dialog.showModal();
    if (type === 'rename') document.getElementById('layerActionName').focus();
  }

  ensureLayerList().addEventListener('click', event => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    const id = button.dataset.id;
    const action = button.dataset.action;
    if (action === 'select') {
      if (String(id) !== String(state.currentDesignID)) changeTempLayerById(id);
      return;
    }
    if (action === 'rename' || action === 'delete') {
      const item = state.tempDesigns.find(entry => String(entry.id) === String(id));
      if (!item) return;
      openLayerActionDialog(action, item);
    }
  });

  if (!state.tempDesigns.length) {
    state.currentDesignID = null;
    setDesignReady(false);
    renderTempLayerCards();
  } else {
    if (!state.currentDesignID || !state.tempDesigns.some(item => String(item.id) === String(state.currentDesignID))) {
      state.currentDesignID = state.tempDesigns[0].id;
    }
    const activeDesign = state.tempDesigns.find(item => String(item.id) === String(state.currentDesignID));
    if (activeDesign?.data) Object.assign(state, clone(activeDesign.data));
    setDesignReady(true);
    renderTempLayerCards();
    renderItemSelectionMenu();
  }

  document.addEventListener('click', event => {
    if (state.designReady) return;
    const target = event.target?.closest?.(
      '.category-button[data-modal], .mobile-category-button, #view3DButton, ' +
      '.canvas-tools button:not(#openRightMenuBtn):not(#openLeftMenuBtn), ' +
      '.tool-dialog .modal-tool:not(:disabled), #verticalPanelBtn, #horizontalPanelBtn'
    );
    if (!target) return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    showMessage(
      'برای استفاده از ابزارهای مولین، پنجره، در، پنل، سایر و نمایش سه‌بعدی، ابتدا یک فریم مستطیلی یا غیرمستطیلی بسازید.',
      'warning',
      4000
    );
  }, true);

  $('cancelNew').addEventListener('click', () => $('newDialog').close());
  $('newDialog').querySelector('.close-dialog')?.addEventListener('click', () => $('newDialog').close());
  $('newDialog').querySelector('form')?.addEventListener('submit', e => { e.preventDefault(); $('createBtn').click(); });
  $('newSystem').addEventListener('change', () => filterSystemOptions('new'));
  $('newProfileId').addEventListener('change', () => filterSystemOptions('new'));
  filterSystemOptions('new');
  $('newBtn').addEventListener('click', () => {
    resetItemForm('new');
    $('newWidth').value = 1000;
    $('newHeight').value = 1000;
    $('newCount').value = 1;
    $('newWidthClearance').value = 0;
    $('newHeightClearance').value = 0;
    $('newDialog').showModal();
  });
  $('createBtn').addEventListener('click', e => {
    e.preventDefault();
    if (!validateItemIdentity('new')) return;
    filterSystemOptions('new');
    const nextItemDetails = {
      itemNumber: $('newItemNumber').value.trim(),
      itemName: $('newItemName').value.trim(),
      installationCode: $('newInstallationCode').value.trim(),
      system: $('newSystem').value,
      profileId: $('newProfileId').value,
      profileColor: $('newProfileColor').value,
      accessoryId: $('newAccessoryId').value,
      glassId: $('newGlassId').value,
      ...getItemCatalogDetails('new')
    };
    const w = Number($('newWidth').value) - Number($('newWidthClearance').value || 0);
    const h = Number($('newHeight').value) - Number($('newHeightClearance').value || 0);
    saveCurrentTempDesign();
    if (applyDims(w, h, $('newCount').value)) {
      state.itemDetails = nextItemDetails;
      const selectedGlass = glassOptions.find(option => option.name === nextItemDetails.glassName);
      if (selectedGlass) {
        state.glassType = selectedGlass.name;
        state.glassColor = selectedGlass.color || '#8bd9f7';
      }
      createTempLayerCard(true);
      renderItemSelectionMenu();
      $('newDialog').close();
    }
  });
  [1, 2, 3].forEach(n => {
    $('mullion' + n).addEventListener('click', () => {
      state.tool = 'mullion';
      state.toolCount = n;
      state.selected = null;
      state.selectedPart = null;
      canvas.style.cursor = 'crosshair';
      $('status').textContent = `مولین عمودی ${fa(n)}: روی شیشه کلیک کنید`;
      draw();
    });
    $('horizontalMullion' + n).addEventListener('click', () => {
      state.tool = 'horizontalMullion';
      state.toolCount = n;
      state.selected = null;
      state.selectedPart = null;
      canvas.style.cursor = 'crosshair';
      $('status').textContent = `مولین افقی ${fa(n)}: روی شیشه کلیک کنید`;
      draw();
    });
  });
  $('fullVerticalMullion').addEventListener('click', () => {
    state.tool = 'fullVerticalMullion';
    state.toolCount = 1;
    state.selected = null;
    state.selectedPart = null;
    canvas.style.cursor = 'crosshair';
    $('status').textContent = 'مولین عمودی سراسر فریم: محل افقی مولین را روی شیشه انتخاب کنید';
    draw();
  });
  $('fullHorizontalMullion').addEventListener('click', () => {
    state.tool = 'fullHorizontalMullion';
    state.toolCount = 1;
    state.selected = null;
    state.selectedPart = null;
    canvas.style.cursor = 'crosshair';
    $('status').textContent = 'مولین افقی سراسر فریم: محل عمودی مولین را روی شیشه انتخاب کنید';
    draw();
  });
  $('leftOpenBtn').addEventListener('click', () => {
    state.tool = 'opening';
    state.openingType = 'single';
    state.openDirection = 'left';
    canvas.style.cursor = 'crosshair';
    $('status').textContent = 'پنجره چپ‌بازشو: روی خانه شیشه کلیک کنید';
  });
  $('rightOpenBtn').addEventListener('click', () => {
    state.tool = 'opening';
    state.openingType = 'single';
    state.openDirection = 'right';
    canvas.style.cursor = 'crosshair';
    $('status').textContent = 'پنجره راست‌بازشو: روی خانه شیشه کلیک کنید';
  });
  $('topOpenBtn').addEventListener('click', () => {
    state.tool = 'opening';
    state.openingType = 'single';
    state.openDirection = 'top';
    canvas.style.cursor = 'crosshair';
    $('status').textContent = 'پنجره بالا‌بازشو: روی خانه شیشه کلیک کنید';
  });
  $('bottomOpenBtn').addEventListener('click', () => {
    state.tool = 'opening';
    state.openingType = 'single';
    state.openDirection = 'bottom';
    canvas.style.cursor = 'crosshair';
    $('status').textContent = 'پنجره پایین‌بازشو: روی خانه شیشه کلیک کنید';
  });
  $('dualRightBtn').addEventListener('click', () => {
    state.tool = 'opening';
    state.openDirection = 'left';
    state.openingType = 'dual';
    canvas.style.cursor = 'crosshair';
    $('status').textContent = 'پنجره دوحالته چپ‌بازشو: روی خانه شیشه کلیک کنید';
  });
  $('dualLeftBtn').addEventListener('click', () => {
    state.tool = 'opening';
    state.openDirection = 'right';
    state.openingType = 'dual';
    canvas.style.cursor = 'crosshair';
    $('status').textContent = 'پنجره دوحالته راست‌بازشو: روی خانه شیشه کلیک کنید';
  });
  $('dualSimpleBtn').addEventListener('click', () => {
    state.tool = 'opening';
    state.openDirection = 'fixed';
    state.openingType = 'simple';
    canvas.style.cursor = 'crosshair';
    $('status').textContent = 'پنجره ساده: روی خانه شیشه کلیک کنید';
  });
  $('radialLeftBtn').addEventListener('click', () => {
    state.tool = 'opening';
    state.openDirection = 'left';
    state.openingType = 'radial';
    canvas.style.cursor = 'crosshair';
    $('status').textContent = 'پنجره محوری چپ‌بازشو: روی خانه شیشه کلیک کنید';
  });
  $('radialRightBtn').addEventListener('click', () => {
    state.tool = 'opening';
    state.openDirection = 'right';
    state.openingType = 'radial';
    canvas.style.cursor = 'crosshair';
    $('status').textContent = 'پنجره محوری راست‌بازشو: روی خانه شیشه کلیک کنید';
  });
  $('radialTopBtn').addEventListener('click', () => {
    state.tool = 'opening';
    state.openDirection = 'top';
    state.openingType = 'radial';
    canvas.style.cursor = 'crosshair';
    $('status').textContent = 'پنجره محوری بالا‌بازشو: روی خانه شیشه کلیک کنید';
  });
  $('radialBottomBtn').addEventListener('click', () => {
    state.tool = 'opening';
    state.openDirection = 'bottom';
    state.openingType = 'radial';
    canvas.style.cursor = 'crosshair';
    $('status').textContent = 'پنجره محوری پایین‌بازشو: روی خانه شیشه کلیک کنید';
  });
  $('volkswagenRightBtn').addEventListener('click', () => {
    state.tool = 'opening';
    state.openDirection = 'left';
    state.openingType = 'volkswagen';
    canvas.style.cursor = 'crosshair';
    $('status').textContent = 'پنجره فولکس واگنی چپ‌بازشو: روی خانه شیشه کلیک کنید';
  });
  $('volkswagenLeftBtn').addEventListener('click', () => {
    state.tool = 'opening';
    state.openDirection = 'right';
    state.openingType = 'volkswagen';
    canvas.style.cursor = 'crosshair';
    $('status').textContent = 'پنجره فولکس واگنی راست‌بازشو: روی خانه شیشه کلیک کنید';
  });
  $('frenchSimpleLeftBtn').addEventListener('click', () => {
    state.tool = 'frenchWindow';
    state.openDirection = 'left';
    state.openingType = 'simple';
    canvas.style.cursor = 'crosshair';
    $('status').textContent = 'درب فرانسوی تک‌حالته چپ‌بازشو: روی خانه شیشه کلیک کنید';
  });
  $('frenchSimpleRightBtn').addEventListener('click', () => {
    state.tool = 'frenchWindow';
    state.openDirection = 'right';
    state.openingType = 'simple';
    canvas.style.cursor = 'crosshair';
    $('status').textContent = 'درب فرانسوی تک‌حالته راست‌بازشو: روی خانه شیشه کلیک کنید';
  });
  $('frenchDualLeftBtn').addEventListener('click', () => {
    state.tool = 'frenchWindow';
    state.openDirection = 'left';
    state.openingType = 'dual';
    canvas.style.cursor = 'crosshair';
    $('status').textContent = 'درب فرانسوی دوحالته چپ‌بازشو: روی خانه شیشه کلیک کنید';
  });
  $('frenchDualRightBtn').addEventListener('click', () => {
    state.tool = 'frenchWindow';
    state.openDirection = 'right';
    state.openingType = 'dual';
    canvas.style.cursor = 'crosshair';
    $('status').textContent = 'درب فرانسوی دوحالته راست‌بازشو: روی خانه شیشه کلیک کنید';
  });
  function selectDoorTool(direction, openingType, label) {
    state.tool = 'doorOpening';
    state.openDirection = direction;
    state.openingType = openingType;
    state.selected = null;
    state.selectedPart = null;
    canvas.style.cursor = 'crosshair';
    $('status').textContent = `${label}: روی خانه شیشه کلیک کنید`;
  }
  $('doorSingleLeftBtn').addEventListener('click', () =>
    selectDoorTool('left', 'single', 'درب تک‌حالته چپ‌بازشو'));
  $('doorSingleRightBtn').addEventListener('click', () =>
    selectDoorTool('right', 'single', 'درب تک‌حالته راست‌بازشو'));
  $('doorDualLeftBtn').addEventListener('click', () =>
    selectDoorTool('left', 'dual', 'درب دوحالته چپ‌بازشو'));
  $('doorDualRightBtn').addEventListener('click', () =>
    selectDoorTool('right', 'dual', 'درب دوحالته راست‌بازشو'));
  function selectFrenchDoorTool(direction, openingType, label) {
    state.tool = 'frenchDoor';
    state.openDirection = direction;
    state.openingType = openingType;
    state.selected = null;
    state.selectedPart = null;
    canvas.style.cursor = 'crosshair';
    $('status').textContent = `${label}: روی خانه شیشه کلیک کنید`;
  }
  $('frenchDoorSingleLeftBtn').addEventListener('click', () =>
    selectFrenchDoorTool('left', 'simple', 'درب فرانسوی تک‌حالته چپ‌بازشو'));
  $('frenchDoorSingleRightBtn').addEventListener('click', () =>
    selectFrenchDoorTool('right', 'simple', 'درب فرانسوی تک‌حالته راست‌بازشو'));
  $('frenchDoorDualLeftBtn').addEventListener('click', () =>
    selectFrenchDoorTool('left', 'dual', 'درب فرانسوی دوحالته چپ‌بازشو'));
  $('frenchDoorDualRightBtn').addEventListener('click', () =>
    selectFrenchDoorTool('right', 'dual', 'درب فرانسوی دوحالته راست‌بازشو'));
  function removeMullionWithDependents(container, axis, id) {
    const removed = new Set([id]);
    const keys = ['mullions', 'horizontalMullions', 'openings', 'panels'];
    const bounds = ['leftId', 'rightId', 'topId', 'bottomId'];
    let changed = true;
    while (changed) {
      changed = false;
      for (const key of keys) {
        const list = container[key] || [];
        const kept = [];
        for (const item of list) {
          const dependsOnRemoved = bounds.some(
            bound => removed.has(item[bound])
          );
          const isTarget =
            key === (axis === 'vertical' ? 'mullions' : 'horizontalMullions') &&
            item.id === id;
          if (isTarget || dependsOnRemoved) {
            if (!removed.has(item.id)) {
              removed.add(item.id);
              changed = true;
            }
            if (isTarget) changed = true;
          } else {
            kept.push(item);
          }
        }
        container[key] = kept;
      }
    }
  }
  $('deleteBtn').addEventListener('click', () => {
    if (!state.selected) return;
    const s = state.selected;
    const clearSelection = () => {
      state.selected = null;
      state.selectedPart = null;
      state.panelHighlight = false;
      state.panelNeedsClick = false;
      state.drag = null;
      state.previewMullion = null;
      state.tool = 'select';
      canvas.style.cursor = 'default';
      renderSettings();
      draw();
    };
    if (s.type === 'openingChildPanel') {
      const opening = state.openings[s.openingIndex];
      if (!opening?.panels?.[s.index]) return;
      saveHistory();
      opening.panels.splice(s.index, 1);
      clearSelection();
      return;
    }
    if (s.type === 'openingChildMullion') {
      const opening = state.openings[s.openingIndex];
      if (!opening) return;
      const axis = s.axis === 'horizontal' ? 'horizontal' : 'vertical';
      const list = axis === 'vertical' ? opening.mullions : opening.horizontalMullions;
      const gone = list?.[s.index];
      if (!gone) return;
      saveHistory();
      const nestedContainer = {
        mullions: opening.mullions || [],
        horizontalMullions: opening.horizontalMullions || [],
        panels: opening.panels || [],
        openings: []
      };
      removeMullionWithDependents(nestedContainer, axis, gone.id);
      opening.mullions = nestedContainer.mullions;
      opening.horizontalMullions = nestedContainer.horizontalMullions;
      opening.panels = nestedContainer.panels;
      clearSelection();
      return;
    }
    if (s.type === 'panel' || s.type === 'sidePanel') {
      saveHistory();
      if (s.type === 'sidePanel') state.sideFrames[0]?.panels?.splice(s.index, 1);
      else state.panels.splice(s.index, 1);
      clearSelection();
      return;
    }
    if (
      !['mullion', 'horizontalMullion', 'sideMullion', 'sideHorizontalMullion', 'opening', 'sideOpening'].includes(s.type)
    ) return;
    saveHistory();
    if (s.type === 'mullion' || s.type === 'sideMullion') {
      const container = s.type === 'sideMullion' ? state.sideFrames[0] : state;
      const gone = (s.type === 'sideMullion' ? container?.mullions : state.mullions)?.[s.index];
      if (gone && container) removeMullionWithDependents(container, 'vertical', gone.id);
    } else if (s.type === 'horizontalMullion' || s.type === 'sideHorizontalMullion') {
      const container = s.type === 'sideHorizontalMullion' ? state.sideFrames[0] : state;
      const gone = (s.type === 'sideHorizontalMullion' ? container?.horizontalMullions : state.horizontalMullions)?.[s.index];
      if (gone && container) removeMullionWithDependents(container, 'horizontal', gone.id);
    } else if (s.type === 'opening') {
      state.openings.splice(s.index, 1);
    } else if (s.type === 'sideOpening') {
      state.sideFrames[0]?.openings?.splice(s.index, 1);
    }
    clearSelection();
  });
  $('reverseOpeningBtn').addEventListener('click', () => {
    const s = state.selected;
    if (!s || !['opening', 'sideOpening'].includes(s.type)) {
      $('status').textContent = 'ابتدا پنجره را انتخاب کنید.';
      return;
    }
    const opening = s.type === 'sideOpening'
      ? state.sideFrames[0]?.openings?.[s.index]
      : state.openings[s.index];
    if (!opening || opening.french) {
      $('status').textContent = 'فقط پنجره‌های معمولی قابل برعکس شدن هستند.';
      return;
    }
    saveHistory();
    const reverseDirections = {
      right: 'left',
      left: 'right',
      top: 'bottom',
      bottom: 'top'
    };
    opening.direction = reverseDirections[opening.direction] || 'right';
    draw();
    $('status').textContent = 'جهت بازشوی پنجره برعکس شد.';
  });
  let copiedItem = null;
  $('copyBtn').addEventListener('click', () => {
    const s = state.selected;
    if (!s || !['mullion', 'horizontalMullion', 'opening', 'panel'].includes(s.type)) {
      $('status').textContent = 'ابتدا مولین، فریم پنجره یا در، یا پنل را انتخاب کنید.';
      return;
    }
    copiedItem = {
      type: s.type,
      item: clone(
        s.type === 'mullion' ? state.mullions[s.index] :
          s.type === 'horizontalMullion' ? state.horizontalMullions[s.index] :
            s.type === 'panel' ? state.panels[s.index] :
              state.openings[s.index]
      )
    };
    $('status').textContent = 'کپی شد؛ فقط روی محل خالی شیشه کلیک چپ کنید تا قرار بگیرد.';
  });

  document.addEventListener('keydown', event => {
    const key = String(event.key || '').toLowerCase();
    const code = String(event.code || '');
    const commandKey = event.ctrlKey || event.metaKey;
    const target = event.target;
    const isTyping = !!target?.closest?.(
      'input, textarea, select, [contenteditable="true"], [role="textbox"]'
    );
    const openDialog = document.querySelector('dialog[open]');
    const modal3D = document.getElementById('myModal');
    const is3DOpen = modal3D?.getAttribute('aria-hidden') === 'false';
    if (isTyping || openDialog || is3DOpen || event.altKey) return;

    const shortcut = ({
      KeyC: 'c', KeyZ: 'z', KeyY: 'y'
    })[code] || key;

    if (commandKey && shortcut === 'c') {
      const selectedType = state.selected?.type;
      if (['mullion', 'horizontalMullion', 'opening', 'panel'].includes(selectedType)) {
        event.preventDefault();
        event.stopPropagation();
        $('copyBtn').click();
      }
      return;
    }

    if (commandKey && shortcut === 'z') {
      if (event.shiftKey) {
        event.preventDefault();
        event.stopPropagation();
        redo();
      } else {
        event.preventDefault();
        event.stopPropagation();
        undo();
      }
      return;
    }

    if (commandKey && shortcut === 'y') {
      event.preventDefault();
      event.stopPropagation();
      redo();
      return;
    }

    if (!commandKey && key === 'delete') {
      const selectedType = state.selected?.type;
      if ([
        'mullion', 'horizontalMullion', 'opening', 'panel',
        'sideMullion', 'sideHorizontalMullion', 'sideOpening', 'sidePanel',
        'openingChildMullion', 'openingChildPanel'
      ].includes(selectedType)) {
        event.preventDefault();
        event.stopPropagation();
        $('deleteBtn').click();
      }
    }
  }, true);
  $('sortVerticalMullionsBtn').addEventListener('click', () => {
    if (!state.mullions.length) return;
    saveHistory();
    const count = state.mullions.length;
    state.mullions.sort((a, b) => a.pos - b.pos);
    state.mullions.forEach((m, i) => {
      m.pos = (i + 1) / (count + 1);
    });
    state.selected = null;
    draw();
  });
  $('sortHorizontalMullionsBtn').addEventListener('click', () => {
    if (!state.horizontalMullions.length) return;
    saveHistory();
    const count = state.horizontalMullions.length;
    state.horizontalMullions.sort((a, b) => a.pos - b.pos);
    state.horizontalMullions.forEach((m, i) => {
      m.pos = (i + 1) / (count + 1);
    });
    state.selected = null;
    draw();
  });
  ['zoomInBtn'].forEach(id =>
    $(id).addEventListener('click', () => zoom(1.15))
  );
  ['zoomOutBtn'].forEach(id =>
    $(id).addEventListener('click', () => zoom(1 / 1.15))
  );
  $('resetBtn').addEventListener('click', reset);
  $('addSideFrameBtn').addEventListener('click', () => {
    if ((state.shape || 'rectangle') !== 'rectangle') {
      if ($('otherDialog').open) $('otherDialog').close();
      showMessage('افزودن فریم کناری فقط برای مستطیل امکان‌پذیر است، نه شکل‌های غیرمستطیلی.', 'error');
      return;
    }
    if (state.sideFrames.length) {
      $('status').textContent = 'فقط یک فریم کناری می‌توانید داشته باشید.';
      return;
    }
    $('sideFrameWidth').value = state.width;
    $('sideFrameHeight').value = state.height;
    $('sideFrameDialog').showModal();
  });
  $('cancelSideFrameBtn').addEventListener('click', () => {
    $('sideFrameDialog').close();
  });
  $('sideFrameForm').addEventListener('submit', e => {
    e.preventDefault();
    if (state.sideFrames.length) {
      $('status').textContent = 'فقط یک فریم کناری می‌توانید داشته باشید.';
      $('sideFrameDialog').close();
      return;
    }
    const width = Number($('sideFrameWidth').value);
    const height = Number($('sideFrameHeight').value);
    const direction = $('sideFrameDirection').value;
    if (![width, height].every(Number.isFinite) ||
      width < 30 || width > 6000 ||
      height < 30 || height > 6000) {
      showMessage('عرض و ارتفاع باید بین ۲۰۰ تا ۶۰۰۰ سانتی‌متر باشند.', 'error');
      return;
    }
    saveHistory();
    state.sideFrames = [{
      width,
      height,
      direction,
      frameRekoub: 'خیر',
      frameRekoubPositions: { right: false, left: false, top: false, bottom: false },
      connectorType: 'لوله و آپاتور',
      connectorWidth: 78,
      mullions: [],
      horizontalMullions: [],
      panels: [],
      openings: []
    }];
    $('sideFrameDialog').close();
    draw();
  });
  window.addEventListener('resize', resizeCanvas);
  renderSettings();
  resizeCanvas();
  document.querySelectorAll('.tool-dialog .modal-tool:not(:disabled)').forEach(button => {
    button.addEventListener('click', () => {
      button.closest('dialog').close();
    });
  });
  const rightMenu = document.querySelector('.right-panel');
  const leftMenu = document.querySelector('.left-panel');
  const menuBackdrop = document.getElementById('mobileMenuBackdrop');
  function closeMobileMenus() {
    rightMenu.classList.remove('mobile-open');
    leftMenu.classList.remove('mobile-open');
    menuBackdrop.classList.remove('mobile-visible');
  }
  document.getElementById('openRightMenuBtn').addEventListener('click', () => {
    closeMobileMenus();
    rightMenu.classList.add('mobile-open');
    menuBackdrop.classList.add('mobile-visible');
  });
  document.getElementById('openLeftMenuBtn').addEventListener('click', () => {
    closeMobileMenus();
    leftMenu.classList.add('mobile-open');
    menuBackdrop.classList.add('mobile-visible');
  });
  menuBackdrop.addEventListener('click', closeMobileMenus);
  document.querySelectorAll('[data-modal]').forEach(button => {
    button.addEventListener('click', () => {
      const modal = document.getElementById(button.dataset.modal);
      if (modal) {
        modal.showModal();
      } else {
        showMessage('پنجره موردنظر پیدا نشد.', 'error');
      }
    });
  });
  document.querySelectorAll('[data-close]').forEach(button => {
    button.addEventListener('click', () => {
      button.closest('dialog')?.close();
    });
  });
  document.querySelectorAll('dialog').forEach(dialog => {
    dialog.addEventListener('click', event => {
      if (event.target === dialog) {
        dialog.close();
      }
    });
  });
  const messages = {
    calculationsBtn: ['بخش محاسبات به‌زودی فعال می‌شود.', 'info'],
  };
  Object.entries(messages).forEach(([id, [message, type]]) => {
    document.getElementById(id)?.addEventListener('click', () => showMessage(message, type));
  });

  function refreshAllTempDesignPreviews() {
    if (!Array.isArray(state.tempDesigns) || !state.tempDesigns.length) return;

    const original = {
      data: snapshot(),
      designReady: state.designReady,
      currentDesignID: state.currentDesignID,
      history: clone(state.history || []),
      future: clone(state.future || []),
      tool: state.tool,
      drag: clone(state.drag),
      previewMullion: clone(state.previewMullion),
      panelHighlight: state.panelHighlight,
      renderingLayerPreview: state._renderingLayerPreview
    };

    try {
      state.tempDesigns.forEach(item => {
        if (!item?.data) return;
        Object.assign(state, clone(item.data));
        state.designReady = true;
        state.currentDesignID = item.id;
        state.tool = 'select';
        state.selected = null;
        state.selectedPart = null;
        state.panelHighlight = false;
        state.drag = null;
        state.previewMullion = null;
        state.zoom = 1;
        state.panX = 0;
        state.panY = 0;
        state._renderingLayerPreview = false;
        // این تصویر فقط برای thumbnail کوچک منوی طراح است؛ بدون پس‌زمینه سفید و بدون حاشیه اندازه‌گذاری.
        item.preview = getLayerPreviewData();
        // تصویر بزرگ و جداگانه فقط در صفحه مشاهده پروژه و پنجره نمایش طرح استفاده می‌شود.
        item.modalPreview = getLayerModalPreviewData();
      });
    } catch (error) {
      console.warn('به‌روزرسانی تصویر بعضی طرح‌ها انجام نشد:', error);
    } finally {
      Object.assign(state, original.data);
      state.designReady = original.designReady;
      state.currentDesignID = original.currentDesignID;
      state.history = original.history;
      state.future = original.future;
      state.tool = original.tool;
      state.drag = original.drag;
      state.previewMullion = original.previewMullion;
      state.panelHighlight = original.panelHighlight;
      state._renderingLayerPreview = original.renderingLayerPreview;
      resizeCanvas();
    }
  }

  // بعد از آماده‌شدن اندازه واقعی canvas، عکس‌های ذخیره‌شده را جداگانه بازسازی می‌کنیم:
  // preview برای منوی راست همان تصویر کوچک قدیمی است؛ modalPreview فقط برای صفحه مشاهده است.
  if (state.tempDesigns.length) {
    refreshAllTempDesignPreviews();
    renderTempLayerCards();
    try {
      const projects = JSON.parse(localStorage.getItem('firouz-projects') || '[]');
      const projectIndex = Array.isArray(projects)
        ? projects.findIndex(project => String(project.id) === String(activeProject.id))
        : -1;
      if (projectIndex >= 0) {
        projects[projectIndex] = { ...projects[projectIndex], designs: clone(state.tempDesigns) };
        localStorage.setItem('firouz-projects', JSON.stringify(projects));
      }
    } catch (error) {
      console.warn('ذخیره تصویرهای پیش‌نمایش پروژه انجام نشد:', error);
    }
  }

  document.getElementById('saveBtn')?.addEventListener('click', async () => {
    try {
      if (state.designReady && state.currentDesignID) saveCurrentTempDesign();
      refreshAllTempDesignPreviews();
      const projects = JSON.parse(localStorage.getItem('firouz-projects') || '[]');
      const index = Array.isArray(projects)
        ? projects.findIndex(project => String(project.id) === String(activeProject.id))
        : -1;
      if (index < 0) {
        showMessage('پروژه در فهرست پیدا نشد؛ دوباره از فرم پروژه وارد شوید.', 'error', 3500);
        return;
      }
      projects[index] = {
        ...projects[index],
        designs: clone(state.tempDesigns || []),
        currentDesignID: state.currentDesignID || null,
        status: state.tempDesigns?.length ? 'در حال طراحی' : 'ثبت اولیه',
        updatedAt: new Date().toISOString()
      };
      localStorage.setItem('firouz-projects', JSON.stringify(projects));
      sessionStorage.setItem('activeProject', JSON.stringify(projects[index]));
      sessionStorage.setItem('activeProjectId', String(projects[index].id));
      if (window.AyegAuth?.updateProject) await window.AyegAuth.updateProject(projects[index]);
      showMessage('پروژه و تمام آیتم‌های طراحی با موفقیت ذخیره شدند.', 'success', 2600);
    } catch (error) {
      console.error('Project save failed:', error);
      showMessage('ذخیره پروژه انجام نشد؛ فضای ذخیره‌سازی مرورگر را بررسی کنید.', 'error', 3500);
    }
  });
  $('verticalPanelBtn').addEventListener('click', () => {
    state.tool = 'verticalPanel';
  });
  $('horizontalPanelBtn').addEventListener('click', () => {
    state.tool = 'horizontalPanel';
  });
  const initialize3DModalControls = () => {
    const openButton = document.getElementById('view3DButton');
    const modal = document.getElementById('myModal');
    const closeButton = modal?.querySelector('.wd-3d-close-btn');
    const themeButton = document.getElementById('wd3DThemeToggle');
    const floorButton = document.getElementById('wd3DFloorToggle');
    const fullscreenButton = document.getElementById('wd3DFullscreenToggle');
    if (!openButton || !modal || !closeButton) {
      console.error('دکمه یا مدال سه‌بعدی پیدا نشد.');
      return;
    }
    function build3DSvgFromCanvasState() {
      const width = Math.max(1, Number(state.width) || 1000);
      const height = Math.max(1, Number(state.height) || 1000);
      const frame = Math.max(8, Math.min(Number(state.frame) || 60, Math.min(width, height) / 3));
      const sashFrame = Math.max(8, Math.min(Number(state.sashFrame) || 70, Math.min(width, height) / 4));
      const glassBorder = Math.max(2, Number(state.glassBorder) || 15);
      const mullionWidth = Math.max(4, Number(state.mullionWidth) || 40);
      const glassColor = state.glassColor || '#8bd9f7';
      const NS = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('xmlns', NS);
      svg.setAttribute('width', String(width));
      svg.setAttribute('height', String(height));
      svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
      svg.setAttribute('version', '1.1');
      svg.setAttribute('data-design-shape', state.shape || 'rectangle');
      const addRect = (parent, id, x, y, w, h, fill) => {
        x = Number(x); y = Number(y); w = Number(w); h = Number(h);
        if (![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0) return;
        const path = document.createElementNS(NS, 'path');
        path.setAttribute('id', id);
        path.setAttribute('d', `M ${x} ${y} h ${w} v ${h} h ${-w} Z`);
        path.setAttribute('fill', fill || '#ffffff');
        path.setAttribute('stroke', 'none');
        parent.appendChild(path);
      };
      const addRoundedRect = (parent, id, x, y, w, h, radius, fill) => {
        x = Number(x); y = Number(y); w = Number(w); h = Number(h);
        radius = Math.max(0, Math.min(Number(radius) || 0, w / 2, h / 2));
        if (![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0) return;
        const path = document.createElementNS(NS, 'rect');
        path.setAttribute('id', id);
        path.setAttribute('x', String(x));
        path.setAttribute('y', String(y));
        path.setAttribute('width', String(w));
        path.setAttribute('height', String(h));
        path.setAttribute('rx', String(radius));
        path.setAttribute('ry', String(radius));
        path.setAttribute('fill', fill || '#ffffff');
        path.setAttribute('stroke', 'none');
        parent.appendChild(path);
      };
      const addFrameRing = (parent, id, x, y, w, h, t) => {
        t = Math.max(1, Math.min(t, w / 2, h / 2));
        const addMiterPiece = (points) => {
          const path = document.createElementNS(NS, 'path');
          path.setAttribute('id', id);
          path.setAttribute(
            'd',
            points.map((p, i) =>
              `${i === 0 ? 'M' : 'L'} ${p[0]} ${p[1]}`
            ).join(' ') + ' Z'
          );
          path.setAttribute('fill', '#ffffff');
          path.setAttribute('stroke', 'none');
          parent.appendChild(path);
        };
        addMiterPiece([
          [x, y],
          [x + w, y],
          [x + w - t, y + t],
          [x + t, y + t]
        ]);
        addMiterPiece([
          [x + w, y],
          [x + w, y + h],
          [x + w - t, y + h - t],
          [x + w - t, y + t]
        ]);
        addMiterPiece([
          [x + w, y + h],
          [x, y + h],
          [x + t, y + h - t],
          [x + w - t, y + h - t]
        ]);
        addMiterPiece([
          [x, y + h],
          [x, y],
          [x + t, y + t],
          [x + t, y + h - t]
        ]);
      };
      const addMiterLines = (parent, x, y, w, h, inset, id = 'frameMiterLine', color = '#9ca3af') => {
        const thick = 1.7;
        const addLine = (x1, y1, x2, y2) => {
          const dx = x2 - x1, dy = y2 - y1;
          const len = Math.hypot(dx, dy) || 1;
          const ox = -dy / len * thick / 2, oy = dx / len * thick / 2;
          const path = document.createElementNS(NS, 'path');
          path.setAttribute('id', id);
          path.setAttribute('d', `M ${x1 + ox} ${y1 + oy} L ${x2 + ox} ${y2 + oy} L ${x2 - ox} ${y2 - oy} L ${x1 - ox} ${y1 - oy} Z`);
          path.setAttribute('fill', color);
          path.setAttribute('stroke', 'none');
          parent.appendChild(path);
        };
        addLine(x, y, x + inset, y + inset);
        addLine(x + w, y, x + w - inset, y + inset);
        addLine(x, y + h, x + inset, y + h - inset);
        addLine(x + w, y + h, x + w - inset, y + h - inset);
      };
      const designShape = state.shape || 'rectangle';
      const shapePoints = {
        triangle: [[50,5],[95,95],[5,95]],
        'triangle-inverted': [[5,5],[95,5],[50,95]],
        semicircle: Array.from({length: 33}, (_, i) => {
          const angle = Math.PI + Math.PI * i / 32;
          return [50 + 45 * Math.cos(angle), 50 + 45 * Math.sin(angle)];
        }).concat([[5,50]]),
        trapezoid: [[28,5],[72,5],[95,95],[5,95]],
        'trapezoid-inverted': [[5,5],[95,5],[72,95],[28,95]],
        parallelogram: [[28,5],[95,5],[72,95],[5,95]],
        'parallelogram-inverted': [[5,5],[72,5],[95,95],[28,95]],
        rhombus: [[50,5],[95,50],[50,95],[5,50]],
        pentagon: [[50,5],[95,40],[77,95],[23,95],[5,40]],
        hexagon: [[25,5],[75,5],[98,50],[75,95],[25,95],[2,50]],
        heptagon: [[50,3],[89,21],[99,62],[72,96],[28,96],[1,62],[11,21]],
        octagon: [[30,3],[70,3],[97,30],[97,70],[70,97],[30,97],[3,70],[3,30]]
      };
      const getShapePoints = (inset = 0) => {
        if (designShape === 'circle' || designShape === 'ellipse') {
          const rx = Math.max(1, width / 2 - inset);
          const ry = Math.max(1, height / 2 - inset);
          return Array.from({ length: 96 }, (_, i) => {
            const angle = Math.PI * 2 * i / 96;
            return [width / 2 + rx * Math.cos(angle), height / 2 + ry * Math.sin(angle)];
          });
        }
        const points = shapePoints[designShape];
        if (!points) return null;
        const cx = width / 2, cy = height / 2;
        const scaleX = Math.max(0.01, (width - inset * 2) / width);
        const scaleY = Math.max(0.01, (height - inset * 2) / height);
        return points.map(([x, y]) => [
          cx + (x / 100 * width - cx) * scaleX,
          cy + (y / 100 * height - cy) * scaleY
        ]);
      };
      const shapePathData = points => points.map((point, index) =>
        `${index ? 'L' : 'M'} ${point[0]} ${point[1]}`
      ).join(' ') + ' Z';
      const addShapePath = (parent, id, d, fill) => {
        const path = document.createElementNS(NS, 'path');
        path.setAttribute('id', id);
        path.setAttribute('d', d);
        path.setAttribute('fill', fill || '#ffffff');
        path.setAttribute('fill-rule', 'evenodd');
        path.setAttribute('stroke', 'none');
        parent.appendChild(path);
      };
      const inner = { x: frame, y: frame, w: Math.max(1, width - 2 * frame), h: Math.max(1, height - 2 * frame) };
      if (designShape === 'rectangle') {
        addFrameRing(svg, 'mainFrame', 0, 0, width, height, frame);
        addMiterLines(svg, 0, 0, width, height, frame, 'frameMiterLine', '#c3c9d1');
      } else {
        const outerPoints = getShapePoints(0);
        const innerPoints = getShapePoints(frame);
        if (outerPoints && innerPoints) {
          const innerReverse = innerPoints.slice().reverse();
          addShapePath(svg, 'mainFrame', `${shapePathData(outerPoints)} ${shapePathData(innerReverse)}`, '#ffffff');
          addShapePath(svg, 'flat', shapePathData(innerPoints), glassColor);
        }
      }
      const vertical = [...(state.mullions || [])].sort((a, b) => a.pos - b.pos);
      const horizontal = [...(state.horizontalMullions || [])].sort((a, b) => a.pos - b.pos);
      const clamp01 = value => Math.max(0, Math.min(1, Number.isFinite(Number(value)) ? Number(value) : 0));
      const segmentRange = (m, axis) => {
        const isVertical = axis === 'vertical';
        const firstId = isVertical ? m.topId : m.leftId;
        const lastId = isVertical ? m.bottomId : m.rightId;
        const boundaryList = isVertical ? horizontal : vertical;
        const firstItem = firstId == null ? null : boundaryList.find(item => item.id === firstId);
        const lastItem = lastId == null ? null : boundaryList.find(item => item.id === lastId);
        const first = firstItem ? clamp01(firstItem.pos) : clamp01(m[isVertical ? 'y1' : 'x1'] ?? 0);
        const last = lastItem ? clamp01(lastItem.pos) : clamp01(m[isVertical ? 'y2' : 'x2'] ?? 1);
        const halfRatio = mullionWidth / 2 / Math.max(1, isVertical ? inner.h : inner.w);
        if (first <= last) return {
          start: first + (firstItem ? halfRatio : 0),
          end: last - (lastItem ? halfRatio : 0)
        };
        return {
          start: last + (lastItem ? halfRatio : 0),
          end: first - (firstItem ? halfRatio : 0)
        };
      };
      const openings = state.openings || [];
      const mullionAreas = [];
      const openingAreas = [];
      const xCuts = [inner.x, inner.x + inner.w];
      const yCuts = [inner.y, inner.y + inner.h];

      vertical.forEach(m => {
        const centerX = inner.x + clamp01(m.pos) * inner.w;
        const range = segmentRange(m, 'vertical');
        const area = {
          left: centerX - mullionWidth / 2,
          right: centerX + mullionWidth / 2,
          top: inner.y + range.start * inner.h,
          bottom: inner.y + range.end * inner.h
        };
        if (area.right > area.left && area.bottom > area.top) {
          mullionAreas.push(area);
          xCuts.push(area.left, area.right);
          yCuts.push(area.top, area.bottom);
        }
      });
      horizontal.forEach(m => {
        const centerY = inner.y + clamp01(m.pos) * inner.h;
        const range = segmentRange(m, 'horizontal');
        const area = {
          left: inner.x + range.start * inner.w,
          right: inner.x + range.end * inner.w,
          top: centerY - mullionWidth / 2,
          bottom: centerY + mullionWidth / 2
        };
        if (area.right > area.left && area.bottom > area.top) {
          mullionAreas.push(area);
          xCuts.push(area.left, area.right);
          yCuts.push(area.top, area.bottom);
        }
      });
      openings.forEach(o => {
        const lm = vertical.find(m => m.id === o.leftId);
        const rm = vertical.find(m => m.id === o.rightId);
        const tm = horizontal.find(m => m.id === o.topId);
        const bm = horizontal.find(m => m.id === o.bottomId);
        const area = {
          left: lm ? inner.x + clamp01(lm.pos) * inner.w : inner.x,
          right: rm ? inner.x + clamp01(rm.pos) * inner.w : inner.x + inner.w,
          top: tm ? inner.y + clamp01(tm.pos) * inner.h : inner.y,
          bottom: bm ? inner.y + clamp01(bm.pos) * inner.h : inner.y + inner.h
        };
        if (area.right > area.left && area.bottom > area.top) {
          openingAreas.push(area);
          xCuts.push(area.left, area.right);
          yCuts.push(area.top, area.bottom);
        }
      });

      const uniqueCuts = (values, min, max) => [...new Set(values
        .filter(Number.isFinite)
        .map(value => Math.max(min, Math.min(max, value)))
        .map(value => Math.round(value * 1000) / 1000))].sort((a, b) => a - b);
      const gridX = uniqueCuts(xCuts, inner.x, inner.x + inner.w);
      const gridY = uniqueCuts(yCuts, inner.y, inner.y + inner.h);
      const blockedAreas = [...mullionAreas, ...openingAreas];
      const activeRects = new Map();
      const finishedRects = [];

      for (let row = 0; row < gridY.length - 1; row++) {
        const top = gridY[row];
        const bottom = gridY[row + 1];
        const runs = [];
        let runStart = null;
        for (let col = 0; col < gridX.length - 1; col++) {
          const left = gridX[col];
          const right = gridX[col + 1];
          const centerX = (left + right) / 2;
          const centerY = (top + bottom) / 2;
          const blocked = blockedAreas.some(area =>
            centerX > area.left - 0.001 && centerX < area.right + 0.001 &&
            centerY > area.top - 0.001 && centerY < area.bottom + 0.001
          );
          if (!blocked && right - left > 0.01) {
            if (runStart === null) runStart = left;
          } else if (runStart !== null) {
            runs.push([runStart, left]);
            runStart = null;
          }
        }
        if (runStart !== null) runs.push([runStart, gridX[gridX.length - 1]]);

        const currentKeys = new Set();
        runs.forEach(([left, right]) => {
          const key = `${left.toFixed(3)}:${right.toFixed(3)}`;
          currentKeys.add(key);
          const existing = activeRects.get(key);
          if (existing && Math.abs(existing.bottom - top) < 0.01) {
            existing.bottom = bottom;
          } else {
            if (existing) finishedRects.push(existing);
            activeRects.set(key, { left, right, top, bottom });
          }
        });
        for (const [key, rect] of activeRects) {
          if (!currentKeys.has(key)) {
            finishedRects.push(rect);
            activeRects.delete(key);
          }
        }
      }
      finishedRects.push(...activeRects.values());
      if (designShape === 'rectangle') {
        finishedRects.forEach(rect => {
          addRect(svg, 'flat', rect.left, rect.top, rect.right - rect.left, rect.bottom - rect.top, glassColor);
        });
      }
      if (designShape === 'rectangle') vertical.forEach(m => {
        const x = inner.x + clamp01(m.pos) * inner.w - mullionWidth / 2;
        const range = segmentRange(m, 'vertical');
        const top = inner.y + range.start * inner.h - (m.topId != null ? 0.75 : 0);
        const bottom = inner.y + range.end * inner.h + (m.bottomId != null ? 0.75 : 0);
        addRect(svg, 'vmullian', x, top, mullionWidth, Math.max(0, bottom - top), '#ffffff');
      });
      if (designShape === 'rectangle') horizontal.forEach(m => {
        const y = inner.y + clamp01(m.pos) * inner.h - mullionWidth / 2;
        const range = segmentRange(m, 'horizontal');
        const left = inner.x + range.start * inner.w - (m.leftId != null ? 0.75 : 0);
        const right = inner.x + range.end * inner.w + (m.rightId != null ? 0.75 : 0);
        addRect(svg, 'vmullian', left, y, Math.max(0, right - left), mullionWidth, '#ffffff');
      });
      if (designShape === 'rectangle') (state.panels || []).forEach(panel => {
        const lm = vertical.find(m => m.id === panel.leftId);
        const rm = vertical.find(m => m.id === panel.rightId);
        const tm = horizontal.find(m => m.id === panel.topId);
        const bm = horizontal.find(m => m.id === panel.bottomId);
        const x = inner.x + (lm?.pos || 0) * inner.w + (lm ? mullionWidth / 2 : 0) + glassBorder;
        const y = inner.y + (tm?.pos || 0) * inner.h + (tm ? mullionWidth / 2 : 0) + glassBorder;
        const w = inner.x + (rm?.pos ?? 1) * inner.w - (rm ? mullionWidth / 2 : 0) - glassBorder - x;
        const h = inner.y + (bm?.pos ?? 1) * inner.h - (bm ? mullionWidth / 2 : 0) - glassBorder - y;
        addRect(svg, 'panelitem', x, y, w, h, '#ffffff');
        if (w > 0 && h > 0) {
          const verticalPanel = panel.orientation === 'vertical';
          const layout = getPanelSegments(verticalPanel ? w : h, 1, panel.panelSize);
          let cursor = layout.offset;
          layout.segments.forEach(segmentLength => {
            addRect(
              svg,
              'panelmullionline',
              verticalPanel ? x + cursor : x,
              verticalPanel ? y : y + cursor,
              verticalPanel ? segmentLength : w,
              verticalPanel ? h : segmentLength,
              '#ffffff'
            );
            cursor += segmentLength;
          });
        }
      });
      if (designShape === 'rectangle') (state.openings || []).forEach((o, index) => {
        const lm = vertical.find(m => m.id === o.leftId);
        const rm = vertical.find(m => m.id === o.rightId);
        const tm = horizontal.find(m => m.id === o.topId);
        const bm = horizontal.find(m => m.id === o.bottomId);
        const x = lm ? inner.x + lm.pos * inner.w + mullionWidth * 0.3 : frame * 0.98;
        const y = tm ? inner.y + tm.pos * inner.h + mullionWidth * 0.3 : frame * 0.98;
        const right = rm ? inner.x + rm.pos * inner.w - mullionWidth * 0.3 : width - frame * 0.98;
        const bottom = bm ? inner.y + bm.pos * inner.h - mullionWidth * 0.3 : height - frame * 0.98;
        const ow = Math.max(1, right - x), oh = Math.max(1, bottom - y);
        const direction = o.direction || 'left';
        const isDoor = !!o.isDoor;
        const groupId = isDoor
          ? (direction === 'right' ? 'doorSingleRightBtn' : 'doorSingleLeftBtn')
          : (direction === 'right' ? 'rightOpenBtn' : direction === 'top' ? 'topOpenBtn' : direction === 'bottom' ? 'bottomOpenBtn' : 'leftOpenBtn');
        const group = document.createElementNS(NS, 'g');
        group.setAttribute('id', groupId);
        group.setAttribute('data-opening-index', String(index));
        svg.appendChild(group);
        const inset = Math.min(sashFrame, ow * 0.22, oh * 0.22);
        const frameId = isDoor ? 'doorFrame' : 'windowFrame';
        addFrameRing(group, frameId, x, y, ow, oh, inset);
        addMiterLines(group, x, y, ow, oh, inset, 'frameMiterLine', '#c3c9d1');
        addRect(
          group,
          'flat',
          x + inset,
          y + inset,
          ow - 2 * inset,
          oh - 2 * inset,
          glassColor
        );
        const handleW = Math.max(12, Math.min(24, ow * 0.035));
        const handleH = Math.max(36, Math.min(70, oh * 0.18));
        const hx = direction === 'left' ? x + ow - inset / 2 : direction === 'right' ? x + inset / 2 : x + ow / 2;
        const hy = direction === 'top' ? y + oh - inset / 2 : direction === 'bottom' ? y + inset / 2 : y + oh / 2;
        // این مستطیل فقط محل و مرکز دستگیره را برای مدل‌ساز سه‌بعدی مشخص می‌کند.
        addRect(group, 'handle', hx - handleW / 2, hy - handleH / 2, handleW, handleH, '#ffffff');
        const hingeWidth = 21;
        const hingeHeight = 72;
        const drawHingeFamily = (centerX, centerY, horizontal = false) => {
          const w = horizontal ? hingeHeight : hingeWidth;
          const h = horizontal ? hingeWidth : hingeHeight;
          const hx = centerX - w / 2;
          const hy = centerY - h / 2;
          addRoundedRect(group, 'hinge', hx, hy, w, h, Math.min(w, h) / 2, '#ffffff');
          const hingeOutline = group.lastChild;
          hingeOutline.setAttribute('stroke', '#ffffff');
          hingeOutline.setAttribute('stroke-width', '0.7');
          const bevel = Math.min(5, (horizontal ? h : w) * 0.12);
          const dividerPath = (d) => {
            const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            path.setAttribute('d', d);
            path.setAttribute('fill', 'none');
            path.setAttribute('stroke', '#ffffff');
            path.setAttribute('stroke-width', '0.7');
            path.setAttribute('stroke-linecap', 'round');
            path.setAttribute('stroke-linejoin', 'round');
            path.setAttribute('data-type', 'hinge');
            group.appendChild(path);
          };
          if (horizontal) {
            [0.28, 0.73].forEach(fraction => {
              const dividerX = hx + w * fraction;
              dividerPath(`M ${dividerX} ${hy} L ${dividerX} ${hy + h}`);
            });
          } else {
            [0.28, 0.73].forEach(fraction => {
              const dividerY = hy + h * fraction;
              dividerPath(`M ${hx} ${dividerY} L ${hx + w} ${dividerY}`);
            });
          }
        };
        if (direction === 'left' || direction === 'right') {
          const hingeX = direction === 'left' ? x - hingeWidth : x + ow;
          drawHingeFamily(hingeX, y + oh * 0.18);
          drawHingeFamily(hingeX, y + oh * 0.82);
        } else {
          const hingeY = direction === 'top' ? y - hingeWidth : y + oh;
          const hingeX1 = x + ow * 0.18;
          const hingeX2 = x + ow * 0.82;
          drawHingeFamily(hingeX1, hingeY, true);
          drawHingeFamily(hingeX2, hingeY, true);
        }
      });
      return new XMLSerializer().serializeToString(svg);
    }
    async function set3D() {
      try {
        const svgString = build3DSvgFromCanvasState();
        if (!svgString) throw new Error('ساخت SVG از طرح Canvas ناموفق بود');
        if (typeof window.init3D !== 'function' || typeof window.update3DModel !== 'function') {
          throw new Error('توابع Three.js در دسترس نیستند؛ بارگذاری lib/3d.js را بررسی کنید.');
        }
        const initialized = window.init3D('3d');
        if (!initialized) throw new Error('راه‌اندازی صحنه سه‌بعدی ناموفق بود');
        const modelId = `${state.width}x${state.height}-${state.nextId}-${(state.openings || []).length}-${(state.mullions || []).length}-${(state.horizontalMullions || []).length}`;
        const result = await window.update3DModel(svgString, modelId);
        requestAnimationFrame(() => window.resize3D?.());
        if (!result) console.error('مدل‌ساز سه‌بعدی نتوانست SVG طرح را بسازد.');
        return !!result;
      } catch (error) {
        console.error('خطا در set3D:', error);
        return false;
      }
    }
    let is3DDark = false;
    try {
      is3DDark = localStorage.getItem('3d-view-theme') === 'dark';
    } catch (error) {}

    function apply3DTheme(dark) {
      is3DDark = !!dark;
      if (themeButton) {
        const icon = themeButton.querySelector('i');
        if (icon) icon.className = is3DDark ? 'ti ti-sun' : 'ti ti-moon';
        themeButton.title = is3DDark ? 'حالت روشن' : 'حالت تاریک';
        themeButton.setAttribute('aria-label', themeButton.title);
        themeButton.setAttribute('aria-pressed', String(is3DDark));
      }
      window.set3DTheme?.(is3DDark);
    }

    apply3DTheme(is3DDark);

    themeButton?.addEventListener('click', () => {
      apply3DTheme(!is3DDark);
      try {
        localStorage.setItem('3d-view-theme', is3DDark ? 'dark' : 'light');
      } catch (error) {}
    });

    let current3DFloor = 0;
    const floorButtonLabels = [
      'کف شطرنجی اصلی',
      'کف شطرنجی دوم با سایه',
      'کف شطرنجی سوم با سایه'
    ];
    floorButton?.addEventListener('click', () => {
      current3DFloor = (current3DFloor + 1) % floorButtonLabels.length;
      window.set3DFloorStyle?.(current3DFloor);
      const label = `${floorButtonLabels[current3DFloor]} (${current3DFloor + 1} از ۳)`;
      floorButton.title = label;
      floorButton.setAttribute('aria-label', label);
    });

    function set3DFullscreen(enabled) {
      const isFullscreen = !!enabled;
      const canvas3D = document.getElementById('3d');
      const actions = modal.querySelector('.wd-3d-modal-actions');
      canvas3D?.classList.toggle('wd-3d-canvas-fullscreen', isFullscreen);
      actions?.classList.toggle('wd-3d-actions-fullscreen', isFullscreen);
      if (fullscreenButton) {
        const icon = fullscreenButton.querySelector('i');
        if (icon) icon.className = isFullscreen ? 'ti ti-minimize' : 'ti ti-maximize';
        fullscreenButton.title = isFullscreen ? 'بازگشت کانواس به مدال' : 'تمام‌صفحه کردن کانواس';
        fullscreenButton.setAttribute('aria-label', fullscreenButton.title);
        fullscreenButton.setAttribute('aria-pressed', String(isFullscreen));
      }
      requestAnimationFrame(() => {
        requestAnimationFrame(() => window.resize3D?.());
      });
    }

    fullscreenButton?.addEventListener('click', () => {
      const canvas3D = document.getElementById('3d');
      set3DFullscreen(!canvas3D?.classList.contains('wd-3d-canvas-fullscreen'));
    });

    function open3DModal() {
      set3DFullscreen(false);
      modal.style.display = 'flex';
      modal.style.position = 'fixed';
      modal.style.inset = '0';
      modal.style.zIndex = '99999';
      modal.style.alignItems = 'center';
      modal.style.justifyContent = 'center';
      modal.setAttribute('aria-hidden', 'false');
      requestAnimationFrame(async () => {
        await set3D();
        apply3DTheme(is3DDark);
        if (window.resize3D) window.resize3D();
      });
    }
    function close3DModal() {
      set3DFullscreen(false);
      modal.style.display = 'none';
      modal.setAttribute('aria-hidden', 'true');
    }
    openButton.addEventListener('click', open3DModal);
    closeButton.addEventListener('click', close3DModal);
    modal.addEventListener('click', event => {
      if (event.target === modal) {
        close3DModal();
      }
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && modal.style.display !== 'none') {
        if (document.getElementById('3d')?.classList.contains('wd-3d-canvas-fullscreen')) {
          set3DFullscreen(false);
        } else {
          close3DModal();
        }
      }
    });
  };

  // اگر بارگذاری کاتالوگ باعث عبور از DOMContentLoaded شده باشد،
  // کنترل‌های مدال باید همان لحظه راه‌اندازی شوند.
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialize3DModalControls, { once: true });
  } else {
    initialize3DModalControls();
  }

  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const p = point(e);
    if (state.tool === 'fullVerticalMullion' || state.tool === 'fullHorizontalMullion') {
      if (!placeGlobalMullionAcrossFrameAt(p, state.tool)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    const nestedTools = new Set([
      'mullion', 'horizontalMullion', 'verticalPanel', 'horizontalPanel'
    ]);
    if (!nestedTools.has(state.tool)) return;
    if (!placeOpeningChildAt(p, state.tool)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);


})();
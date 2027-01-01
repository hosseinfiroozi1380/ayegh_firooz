// بارگذاری یک فهرست مشترک برای فرم مستطیل و غیرمستطیل طراح
export async function loadDesignerCatalog() {
  const auth = window.AyegAuth;
  let items = [];
  try {
    const result = await auth?.listCatalog?.();
    items = Array.isArray(result) ? result : [];
  } catch (error) {
    console.warn('فهرست اطلاعات پایه بارگذاری نشد.', error);
  }

  const active = items.filter(item => item && item.active !== false);
  const normalizeSystem = value => {
    const key = String(value || '').trim().toLowerCase();
    if (key === 'al' || key === 'aluminum' || key === 'آلومینیوم') return 'al';
    if (key === 'upvc' || key === 'u-pvc') return 'upvc';
    return key;
  };
  const canonicalSystem = value => normalizeSystem(value) === 'al'
    ? 'Al'
    : normalizeSystem(value) === 'upvc' ? 'UPVC' : String(value || '').trim();
  const byType = type => active.filter(item => item.type === type);
  const catalog = {
    systems: byType('system'),
    profiles: byType('profile'),
    colors: byType('profileColor'),
    glass: byType('glass'),
    hardware: byType('hardware')
  };

  window.AyegDesignerCatalog = catalog;
  window.AyegDesignerGlassOptions = catalog.glass.map(item => ({
    name: item.name || item.title || '',
    color: item.colorHex || item.hex || '#8bd9f7'
  })).filter(item => item.name);

  function applyCatalogOptions() {
    const placeholder = 'ابتدا مورد را در مدیریت اطلاعات پایه طراحی ثبت کنید';
    const makeOption = (item, kind) => {
      const value = item.id ?? item.code ?? item.name;
      const system = canonicalSystem(item.system || '');
      const color = item.colorHex || item.hex || (kind === 'color' ? '#ffffff' : '');
      const parent = item.parentId || '';
      const width = item.width || '';
      return `<option value="${escapeAttribute(value)}" data-system="${escapeAttribute(system)}" data-color="${escapeAttribute(color)}" data-hex="${escapeAttribute(color)}" data-profile-id="${escapeAttribute(parent)}" data-width="${escapeAttribute(width)}" data-price="${escapeAttribute(item.price ?? '')}">${escapeText(item.name || item.title || '')}</option>`;
    };

    const pairs = [
      ['newProfileId', catalog.profiles, 'profile'],
      ['newProfileColor', catalog.colors, 'color'],
      ['newAccessoryId', catalog.hardware, 'hardware'],
      ['newGlassId', catalog.glass, 'glass'],
      ['polygonProfileId', catalog.profiles, 'profile'],
      ['polygonProfileColor', catalog.colors, 'color'],
      ['polygonAccessoryId', catalog.hardware, 'hardware'],
      ['polygonGlassId', catalog.glass, 'glass']
    ];

    for (const [id, rows, kind] of pairs) {
      const select = document.getElementById(id);
      if (!select) continue;
      const previous = select.value;
      if (!rows.length) {
        select.innerHTML = `<option value="" data-placeholder="true">${placeholder}</option>`;
        select.value = '';
        select.disabled = true;
        continue;
      }
      select.innerHTML = `<option value="" data-placeholder="true">انتخاب کنید</option>${rows.map(item => makeOption(item, kind)).join('')}`;
      const options = [...select.options].filter(option => !option.dataset.placeholder);
      select.value = options.some(option => option.value === previous)
        ? previous
        : (options[0]?.value || '');
      select.disabled = options.length === 0;
    }

    const systemSelects = [
      document.getElementById('newSystem'),
      document.getElementById('polygonSystem')
    ].filter(Boolean);
    if (!catalog.systems.length) {
      for (const select of systemSelects) {
        select.innerHTML = `<option value="" data-placeholder="true">${placeholder}</option>`;
        select.value = '';
        select.disabled = true;
      }
    } else {
      const options = catalog.systems.map(item => ({
        value: canonicalSystem(item.code || item.systemCode || item.system || item.name),
        label: item.name || item.code || item.systemCode || item.system
      })).filter(item => item.value && item.label);
      for (const select of systemSelects) {
        const current = canonicalSystem(select.value);
        select.innerHTML = options.map(item =>
          `<option value="${escapeAttribute(item.value)}">${escapeText(item.label)}</option>`
        ).join('');
        select.value = options.some(item => item.value === current)
          ? current
          : (options[0]?.value || '');
        select.disabled = options.length === 0;
      }
    }

    ['new', 'polygon'].forEach(prefix => {
      const system = document.getElementById(prefix + 'System');
      if (!system) return;
      const filter = () => {
        const selectedSystem = normalizeSystem(system.value);
        const profile = document.getElementById(prefix + 'ProfileId');
        const selectedProfile = profile?.value || '';
        ['ProfileId', 'ProfileColor', 'AccessoryId', 'GlassId'].forEach(suffix => {
          const select = document.getElementById(prefix + suffix);
          if (!select) return;
          const oldValue = select.value;
          const options = [...select.options].filter(option => !option.dataset.placeholder);
          options.forEach(option => {
            const matchesSystem = !option.dataset.system ||
              normalizeSystem(option.dataset.system) === selectedSystem;
            const matchesProfile = suffix !== 'ProfileColor' ||
              !option.dataset.profileId || option.dataset.profileId === selectedProfile;
            option.hidden = !(matchesSystem && matchesProfile);
          });
          const available = options.filter(option => !option.hidden);
          const selected = available.find(option => option.value === oldValue);
          select.value = selected?.value || available[0]?.value || '';
          select.disabled = available.length === 0;
          const emptyOption = select.querySelector('[data-placeholder]');
          if (emptyOption) emptyOption.textContent = available.length
            ? 'انتخاب کنید'
            : 'برای این سیستم موردی ثبت نشده است';
        });
      };

      if (system.dataset.catalogFilterBound !== 'true') {
        system.addEventListener('change', filter);
        document.getElementById(prefix + 'ProfileId')?.addEventListener('change', filter);
        system.dataset.catalogFilterBound = 'true';
      }
      filter();
    });
  }

  window.AyegApplyDesignerCatalog = applyCatalogOptions;
  applyCatalogOptions();
}

function escapeText(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[character]));
}
function escapeAttribute(value) { return escapeText(value); }

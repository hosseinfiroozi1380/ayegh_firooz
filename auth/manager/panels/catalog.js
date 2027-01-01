(() => {
  'use strict';
  const auth = window.AyegAuth;
  if (!auth?.requireAuth('../../login.html', ['admin'])) return;
  const $ = id => document.getElementById(id);
  const labels = { system:'سیستم', profile:'پروفیل', profileColor:'رنگ پروفیل', glass:'شیشه', hardware:'یراق‌آلات' };
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money = value => `${Number(value || 0).toLocaleString('fa-IR')} تومان`;
  let items = [];
  const requestedFilter = new URLSearchParams(location.search).get('type') || 'all';
  let filter = ['all','system','profile','profileColor','glass','hardware','glass-hardware'].includes(requestedFilter) ? requestedFilter : 'all';
  let editingId = null;
  const modal = $('catalogModal');
  const form = $('catalogForm');
  function visibleItems() {
    const query = $('catalogSearch').value.trim().toLocaleLowerCase('fa');
    return items.filter(item => ['system','profile','profileColor','glass','hardware'].includes(item.type) && (filter === 'all' || item.type === filter || (filter === 'glass-hardware' && ['glass','hardware'].includes(item.type))) && (!query || [item.name,item.brand,item.code,item.description,item.system].join(' ').toLocaleLowerCase('fa').includes(query)));
  }
  function renderKpis() {
    $('catalogKpiSystems').textContent = items.filter(i=>i.type==='system'&&i.active!==false).length.toLocaleString('fa-IR');
    $('catalogKpiProfiles').textContent = items.filter(i=>i.type==='profile'&&i.active!==false).length.toLocaleString('fa-IR');
    $('catalogKpiOther').textContent = items.filter(i=>['glass','hardware'].includes(i.type)&&i.active!==false).length.toLocaleString('fa-IR');
  }
  function render() {
    renderKpis();
    const rows = visibleItems();
    $('catalogGrid').innerHTML = rows.length ? rows.map(item => {
      const parent = items.find(row=>String(row.id)===String(item.parentId));
      return `<article class="catalog-card">
        <div class="catalog-card-head"><div><div class="catalog-name">${item.colorHex ? `<span class="catalog-swatch" style="background:${esc(item.colorHex)}"></span>` : ''}${esc(item.name)}</div><div class="catalog-meta"><span class="catalog-chip">${labels[item.type] || 'کالا'}</span>${item.system?`<span class="catalog-chip">${esc(item.system)}</span>`:''}${parent?`<span class="catalog-chip">${esc(parent.name)}</span>`:''}${item.code?`<span class="catalog-chip">کد: ${esc(item.code)}</span>`:''}${item.brand?`<span class="catalog-chip">${esc(item.brand)}</span>`:''}</div></div><span class="panel-status ${item.active===false?'danger':'success'}">${item.active===false?'غیرفعال':'فعال'}</span></div>
        <div class="catalog-meta">${item.width?`<span>عرض: ${esc(item.width)} میلی‌متر</span>`:''}${item.price!=null?`<span>قیمت: ${money(item.price)} / ${esc(item.unit||'واحد')}</span>`:''}${item.description?`<span>${esc(item.description)}</span>`:''}</div>
        <div class="catalog-actions"><button class="panel-mini" data-edit="${esc(item.id)}" type="button">ویرایش</button><button class="panel-mini danger" data-delete="${esc(item.id)}" type="button">حذف</button></div>
      </article>`;
    }).join('') : '<div class="catalog-empty" style="grid-column:1/-1">موردی مطابق فیلتر یا جست‌وجو پیدا نشد.</div>';
  }
  function updateParents(selected='') {
    const profiles = items.filter(i=>i.type==='profile'&&i.active!==false);
    $('catalogParent').innerHTML = `<option value="">بدون اتصال به پروفیل خاص</option>${profiles.map(p=>`<option value="${esc(p.id)}" ${String(p.id)===String(selected)?'selected':''}>${esc(p.name)}</option>`).join('')}`;
  }
  function updateSystemOptions(selected='') {
    const systems = items.filter(item => item.type === 'system' && item.active !== false);
    const select = $('catalogSystem');
    const normalize = value => {
      const key = String(value || '').trim().toLowerCase();
      if (key === 'al' || key === 'aluminum' || key === 'آلومینیوم') return 'AL';
      if (key === 'upvc' || key === 'u-pvc') return 'UPVC';
      return String(value || '').trim();
    };
    const options = systems.map(item => ({
      value: normalize(item.code || item.systemCode || item.system || item.name),
      label: String(item.name || item.code || item.systemCode || item.system || '').trim()
    })).filter(item => item.value && item.label);
    select.innerHTML = `<option value="">همه / بدون محدودیت</option>${options.map(item =>
      `<option value="${esc(item.value)}">${esc(item.label)}</option>`
    ).join('')}`;
    const normalizedSelected = normalize(selected);
    select.value = options.some(item => item.value === normalizedSelected) ? normalizedSelected : '';
  }
  function openModal(item=null) {
    editingId = item?.id ?? null;
    form.reset();
    $('catalogModalTitle').textContent = editingId ? 'ویرایش اطلاعات پایه' : 'ثبت اطلاعات پایه جدید';
    $('catalogType').value = item?.type || 'profile';
    $('catalogName').value = item?.name || '';
    updateSystemOptions(item?.system || '');
    $('catalogBrand').value = item?.brand || '';
    $('catalogCode').value = item?.code || '';
    $('catalogWidth').value = item?.width ?? '';
    $('catalogColor').value = /^#[0-9a-f]{6}$/i.test(item?.colorHex || '') ? item.colorHex : '#ffffff';
    $('catalogUnit').value = item?.unit || 'عدد';
    $('catalogPrice').value = item?.price ?? 0;
    $('catalogDescription').value = item?.description || '';
    $('catalogActive').checked = item?.active !== false;
    updateParents(item?.parentId || '');
    $('catalogType').dispatchEvent(new Event('change'));
    modal.classList.add('open'); modal.setAttribute('aria-hidden','false'); $('catalogName').focus();
  }
  function closeModal() { modal.classList.remove('open'); modal.setAttribute('aria-hidden','true'); editingId=null; }
  $('catalogType').addEventListener('change', () => {
    const type=$('catalogType').value;
    $('catalogParent').closest('.panel-form-field').style.display=type==='profileColor'?'':'none';
    $('catalogColor').closest('.panel-form-field').style.display=type==='profileColor'||type==='glass'?'':'none';
    $('catalogWidth').closest('.panel-form-field').style.display=type==='profile'?'':'none';
    $('catalogCode').required=type==='system';
    $('catalogCode').setAttribute('aria-required',String(type==='system'));
  });
  $('catalogType').dispatchEvent(new Event('change'));
  $('addCatalogItem').addEventListener('click',()=>openModal());
  $('catalogClose').addEventListener('click',closeModal); $('catalogCancel').addEventListener('click',closeModal);
  modal.addEventListener('click',event=>{if(event.target===modal)closeModal();});
  $('catalogSearch').addEventListener('input',render);
  $('catalogFilters').addEventListener('click',event=>{const button=event.target.closest('[data-filter]');if(!button)return;filter=button.dataset.filter;document.querySelectorAll('.catalog-filter').forEach(b=>b.classList.toggle('is-active',b===button));render();});
  document.querySelectorAll('.catalog-filter').forEach(button=>button.classList.toggle('is-active',button.dataset.filter===filter));
  $('catalogGrid').addEventListener('click',async event=>{
    const edit=event.target.closest('[data-edit]'); const remove=event.target.closest('[data-delete]');
    if(edit){const item=items.find(row=>String(row.id)===String(edit.dataset.edit));if(item)openModal(item);}
    if(remove){const item=items.find(row=>String(row.id)===String(remove.dataset.delete));if(!item)return;if(!confirm(`«${item.name}» به‌طور کامل از فهرست انتخاب‌های جدید حذف شود؟ طرح‌های ذخیره‌شده قبلی بدون تغییر می‌مانند.`))return;try{await auth.deleteCatalogItem(item.id);items=items.filter(row=>String(row.id)!==String(item.id));render();}catch(error){alert(error.message||'حذف انجام نشد.');}}
  });
  form.addEventListener('submit',async event=>{
    event.preventDefault(); if(!form.reportValidity())return;
    const data=Object.fromEntries(new FormData(form).entries());
    const item={id:editingId,type:data.type,name:data.name.trim(),system:data.system||'',parentId:data.parentId||null,brand:data.brand.trim(),code:data.code.trim(),width:data.width===''?null:Number(data.width),colorHex:data.colorHex,unit:data.unit,price:Number(data.price||0),description:data.description.trim(),active:$('catalogActive').checked};
    try{const saved=await auth.saveCatalogItem(item);const index=items.findIndex(row=>String(row.id)===String(saved.id));if(index>=0)items[index]=saved;else items.unshift(saved);closeModal();render();}catch(error){alert(error.message||'ذخیره اطلاعات انجام نشد.');}
  });
  async function init(){try{items=await auth.listCatalog();render();updateParents();updateSystemOptions();}catch(error){$('catalogGrid').innerHTML=`<div class="catalog-empty" style="grid-column:1/-1">${esc(error.message)}</div>`;}}
  init();
})();

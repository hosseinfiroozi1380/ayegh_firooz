// ساخت پروژه و اتصال آن به حساب مالک
(() => {
  'use strict';
  const auth = window.AyegAuth;
  if (!auth || !auth.requireAuth('../login.html', ['customer'])) return;
  const user = auth.getCurrentUser();
  const backLink = document.querySelector('.panel-back');
  if (backLink) backLink.href = './dashboard.html';
  const profile = auth.getProfile();
  const settings = auth.getSettings();
  const fullName = profile.fullName || '';
  const defaults = {
    projectName: settings.defaultProjectTitle || '',
    customerName: fullName,
    phone: profile.phone || sessionStorage.getItem('userPhone') || '',
    province: profile.province || settings.defaultProvince || '',
    city: profile.city || settings.defaultCity || '',
    address: profile.address || settings.defaultAddress || '',
    description: profile.description || settings.defaultDescription || ''
  };
  Object.entries(defaults).forEach(([id, value]) => {
    const input = document.getElementById(id);
    if (input && value && !input.value) input.value = value;
  });
  const form = document.getElementById('projectForm');
  const message = document.getElementById('projectMessage');
  const submit = form?.querySelector('[type="submit"]');
  function setProjectMessage(text, type = 'error') {
    message.className = `project-message ${type} show`;
    message.setAttribute('role', type === 'error' ? 'alert' : 'status');
    message.setAttribute('aria-live', type === 'error' ? 'assertive' : 'polite');
    message.textContent = text;
  }
  form?.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit?.disabled) return;
    const project = {
      projectName: document.getElementById('projectName').value.trim(),
      customerName: document.getElementById('customerName').value.trim() || fullName,
      customerUsername: user.username || '',
      customerEmail: user.email || '',
      customerTitle: profile.title || '',
      projectCode: document.getElementById('projectCode').value.trim(),
      phone: document.getElementById('phone').value.trim().replace(/[۰-۹]/g, digit => '۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)),
      customerGroup: document.getElementById('customerGroup').value,
      installationCost: document.getElementById('installationCost').value,
      materialCost: document.getElementById('materialCost').value,
      province: document.getElementById('province').value.trim(),
      city: document.getElementById('city').value.trim(),
      address: document.getElementById('address').value.trim(),
      description: document.getElementById('description').value.trim(),
      status: 'ثبت اولیه', designs: [], currentDesignID: null,
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
    };
    if (!project.projectName || !project.projectCode || !/^09\d{9}$/.test(project.phone)) {
      setProjectMessage('نام پروژه، کد پروژه و شماره تلفن معتبر الزامی هستند.'); return;
    }
    submit.disabled = true; submit.textContent = 'در حال ذخیره پروژه...';
    try {
      const saved = await auth.createProject(project);
      sessionStorage.setItem('activeProjectId', String(saved.id));
      sessionStorage.setItem('activeProject', JSON.stringify(saved));
      setProjectMessage('پروژه با موفقیت ثبت شد؛ ورود به طراحی درب و پنجره...', 'success');
      window.setTimeout(() => { window.location.href = './design.html'; }, 450);
    } catch (error) {
      setProjectMessage(error.message || 'ذخیره پروژه انجام نشد.');
      submit.disabled = false; submit.textContent = 'ثبت و شروع طراحی';
    }
  });
})();

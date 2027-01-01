(() => {
  'use strict';
  const auth = window.AyegAuth;
  const customerPage = location.pathname.includes('/customer/projects.html');
  const allowedRole = customerPage ? 'customer' : 'admin';
  const loginUrl = customerPage ? '../login.html' : '../../login.html';
  if (!auth || !auth.requireAuth(loginUrl, [allowedRole])) return;
  const $ = id => document.getElementById(id);
  const digits = value => Number(value || 0).toLocaleString('fa-IR');
  const money = value => Number(value || 0).toLocaleString('fa-IR') + ' تومان';
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const dateText = value => { const date = value ? new Date(value) : null; return date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString('fa-IR') : '—'; };
  let projects = [];
  function invoiceAmount(project) {
    if (customerPage && project.status !== 'فاکتور نهایی صادر شد') return 0;
    return Number(project.invoice?.total || project.finalAmount || 0);
  }
  function render() {
    const body = $('projectsTableBody');
    const completed = projects.filter(p => p.status === 'فاکتور نهایی صادر شد').length;
    $('kpi0').textContent = digits(projects.length);
    $('kpi1').textContent = digits(projects.filter(p => ['در حال طراحی','در انتظار قیمت‌گذاری'].includes(p.status)).length);
    $('kpi2').textContent = digits(completed);
    if (!projects.length) {
      body.innerHTML = `<tr><td colspan="8" class="projects-empty">${customerPage ? 'هنوز پروژه‌ای ایجاد نکرده‌اید.' : 'هنوز هیچ پروژه‌ای از مشتریان ثبت نشده است.'}</td></tr>`;
      return;
    }
    body.innerHTML = projects.map(project => {
      const itemCount = Array.isArray(project.designs) ? project.designs.length : 0;
      const amount = invoiceAmount(project) || (!customerPage ? (Number(project.installationCost || 0) + Number(project.materialCost || 0)) : 0);
      const status = project.status || (itemCount ? 'در حال طراحی' : 'ثبت اولیه');
      const date = dateText(project.createdAt || project.id);
      const actions = customerPage
        ? `<button class="panel-btn view" type="button" data-action="view" data-id="${escapeHtml(project.id)}">مشاهده</button>
           ${['در حال طراحی','ثبت اولیه'].includes(status) ? `<button class="panel-btn continue" type="button" data-action="continue" data-id="${escapeHtml(project.id)}">ادامه طراحی</button>` : ''}
           ${itemCount > 0 && ['در حال طراحی','ثبت اولیه'].includes(status) ? `<button class="panel-btn primary" type="button" data-action="submit" data-id="${escapeHtml(project.id)}">ارسال برای فاکتور</button>` : ''}
           ${['در حال طراحی','ثبت اولیه'].includes(status) ? `<button class="panel-btn danger" type="button" data-action="delete" data-id="${escapeHtml(project.id)}">حذف</button>` : ''}`
        : `<button class="panel-btn view" type="button" data-action="view" data-id="${escapeHtml(project.id)}">مشاهده</button>
           <button class="panel-btn primary" type="button" data-action="invoice" data-id="${escapeHtml(project.id)}">قیمت‌گذاری / فاکتور</button>
           <button class="panel-btn danger" type="button" data-action="delete" data-id="${escapeHtml(project.id)}">حذف</button>`;
      return `<tr>
        <td>${escapeHtml(project.projectName || 'بدون عنوان')}${customerPage ? '' : `<small class="cell-subline">${escapeHtml(project.customerName || project.customerUsername || 'مشتری')}</small>`}</td>
        <td>${escapeHtml(project.projectCode || '—')}</td>
        <td>${escapeHtml(project.phone || '—')}</td>
        <td>${escapeHtml(date)}</td>
        <td>${digits(itemCount)}</td>
        <td>${amount ? money(amount) : '—'}</td>
        <td><span class="project-status">${escapeHtml(status)}</span></td>
        <td><div class="project-operations">${actions}</div></td>
      </tr>`;
    }).join('');
  }
  async function load() {
    $('projectsTableBody').innerHTML = '<tr><td colspan="8" class="projects-empty">در حال دریافت پروژه‌ها...</td></tr>';
    try { projects = await auth.listProjects(); render(); }
    catch (error) { $('projectsTableBody').innerHTML = `<tr><td colspan="8" class="projects-empty">${escapeHtml(error.message || 'دریافت پروژه‌ها ناموفق بود.')}</td></tr>`; }
  }
  $('newProjectBtn')?.addEventListener('click', () => { if (customerPage) window.location.href = './new-project.html'; });
  $('projectsTableBody').addEventListener('click', async event => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const id = button.dataset.id;
    const action = button.dataset.action;
    const project = projects.find(item => String(item.id) === String(id));
    if (!project) return;
    try {
      if (action === 'view') window.location.href = customerPage ? `./view-project.html?projectId=${encodeURIComponent(id)}` : `../view-project.html?projectId=${encodeURIComponent(id)}`;
      else if (action === 'invoice' && !customerPage) window.location.href = `../view-project.html?projectId=${encodeURIComponent(id)}&editInvoice=1`;
      else if (action === 'continue' && customerPage) {
        auth.setActiveProject(project);
        window.location.href = './design.html';
      } else if (action === 'submit') {
        if (!window.confirm(`پروژه «${project.projectName || project.projectCode}» برای قیمت‌گذاری و صدور فاکتور نهایی ارسال شود؟`)) return;
        button.disabled = true;
        await auth.submitProject(id);
        await load();
      } else if (action === 'delete') {
        if (!window.confirm(`پروژه «${project.projectName || project.projectCode}» حذف شود؟ تمام طرح‌های آن نیز حذف خواهند شد.`)) return;
        button.disabled = true;
        await auth.deleteProject(id);
        await load();
      }
    } catch (error) {
      window.alert(error.message || 'عملیات انجام نشد.');
      button.disabled = false;
    }
  });
  if (customerPage) {
    document.querySelector('.panel-title h2').textContent = 'پروژه‌های من';
    document.querySelector('.panel-title p').textContent = 'مشاهده طرح‌ها، ادامه طراحی و ارسال پروژه برای صدور فاکتور';
    document.querySelector('.panel-section-head h3').textContent = 'فهرست پروژه‌های شما';
    if ($('newProjectBtn')) $('newProjectBtn').textContent = '＋ پروژه جدید';
  }
  load();
})();

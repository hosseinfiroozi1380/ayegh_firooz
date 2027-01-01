// ثبت‌نام محلی مشتری یا مدیر بر اساس نقش انتخاب‌شده در فرم.
(() => {
  'use strict';
  const auth = window.AyegAuth;
  const form = document.getElementById('registerForm');
  const message = document.getElementById('registerMessage');
  const submit = document.getElementById('registerSubmit');
  if (!form || !auth) return;
  const fields = {
    firstName: document.getElementById('firstName'),
    lastName: document.getElementById('lastName'),
    username: document.getElementById('registerUsername'),
    email: document.getElementById('email'),
    phone: document.getElementById('phone'),
    password: document.getElementById('registerPassword'),
    confirmPassword: document.getElementById('confirmPassword'),
    role: document.getElementById('registerRole')
  };
  function setMessage(text, type = 'error') {
    message.className = `message ${type} show`;
    message.setAttribute('role', type === 'error' ? 'alert' : 'status');
    message.setAttribute('aria-live', type === 'error' ? 'assertive' : 'polite');
    message.textContent = text;
  }
  function clearMessage() {
    message.className = 'message'; message.textContent = '';
    Object.values(fields).forEach(field => field.classList.remove('input-error'));
  }
  Object.values(fields).forEach(field => { field.addEventListener('input', clearMessage); field.addEventListener('change', clearMessage); });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled) return;
    clearMessage();
    const data = Object.fromEntries(new FormData(form).entries());
    Object.entries(fields).forEach(([key, field]) => { if (!String(data[key] || '').trim()) field.classList.add('input-error'); });
    if (Object.values(fields).some(field => !String(field.value || '').trim())) { setMessage('لطفاً همه فیلدها را کامل کنید.'); return; }
    const username = String(data.username).trim();
    const email = String(data.email).trim().toLowerCase();
    const phone = String(data.phone).trim().replace(/[۰-۹]/g, digit => '۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)).replace(/[٠-٩]/g, digit => '٠١٢٣٤٥٦٧٨٩'.indexOf(digit));
    if (username.length < 3 || /\s/.test(username)) { fields.username.classList.add('input-error'); setMessage('نام کاربری باید حداقل ۳ نویسه و بدون فاصله باشد.'); return; }
    if (!/^\S+@\S+\.\S+$/.test(email)) { fields.email.classList.add('input-error'); setMessage('نشانی ایمیل معتبر وارد کنید.'); return; }
    if (!/^09\d{9}$/.test(phone)) { fields.phone.classList.add('input-error'); setMessage('شماره تلفن باید ۱۱ رقم و با 09 شروع شود.'); return; }
    if (String(data.password).length < 8) { fields.password.classList.add('input-error'); setMessage('رمز عبور باید حداقل ۸ نویسه داشته باشد.'); return; }
    if (!['admin', 'customer'].includes(data.role)) { fields.role.classList.add('input-error'); setMessage('لطفاً نقش مدیر یا مشتری را انتخاب کنید.'); return; }
    if (data.password !== data.confirmPassword) { fields.confirmPassword.classList.add('input-error'); setMessage('رمز عبور و تکرار آن یکسان نیستند.'); return; }
    submit.disabled = true; submit.textContent = 'در حال ثبت‌نام...';
    try {
      const account = await auth.register({ ...data, username, email, phone });
      await auth.logout();
      const roleTitle = account.role === 'admin' ? 'مدیر' : 'مشتری';
      setMessage(`حساب ${roleTitle} با موفقیت ایجاد شد. برای ورود، نام کاربری و رمز عبور را وارد کنید.`, 'success');
      window.setTimeout(() => { window.location.href = './login.html?registered=1'; }, 900);
    } catch (error) {
      submit.disabled = false; submit.textContent = 'ثبت‌نام';
      setMessage(error.message || 'ثبت‌نام انجام نشد.');
    }
  });
})();

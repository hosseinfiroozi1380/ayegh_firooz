// ورود کاربر و انتقال بر اساس نقش
(() => {
  'use strict';
  const auth = window.AyegAuth;
  const intro = document.getElementById('intro');
  const brand = document.getElementById('brand');
  const loader = document.getElementById('loader');
  const page = document.getElementById('page');
  const loginForm = document.getElementById('loginForm');
  const username = document.getElementById('username');
  const password = document.getElementById('password');
  const message = document.getElementById('message');
  const submitButton = loginForm?.querySelector('.submit');
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  if (intro && brand && loader && page) {
    if (reduceMotion) { intro.classList.add('is-hidden'); page.classList.add('show'); }
    else {
      window.setTimeout(() => brand.classList.add('show'), 700);
      window.setTimeout(() => loader.classList.add('show'), 1700);
      window.setTimeout(() => { intro.classList.add('is-hidden'); page.classList.add('show'); }, 4750);
    }
  } else page?.classList.add('show');

  function setMessage(text, type = 'error') {
    if (!message) return;
    message.className = `message ${type} show`;
    message.setAttribute('role', type === 'error' ? 'alert' : 'status');
    message.setAttribute('aria-live', type === 'error' ? 'assertive' : 'polite');
    message.textContent = text;
  }
  function destination(user) { return user?.role === 'admin' ? './manager/dashboard.html' : './customer/dashboard.html'; }
  if (new URLSearchParams(window.location.search).get('registered') === '1') {
    setMessage('ثبت‌نام با موفقیت انجام شد. اکنون با نام کاربری و رمز عبور وارد شوید.', 'success');
  }
  if (auth?.isAuthenticated()) { window.location.replace(destination(auth.getCurrentUser())); return; }
  [username, password].forEach(input => input?.addEventListener('input', () => {
    input.classList.remove('input-error');
    if (message?.classList.contains('error')) { message.className = 'message'; message.textContent = ''; }
  }));

  loginForm?.addEventListener('submit', async event => {
    event.preventDefault();
    if (submitButton?.disabled) return;
    const enteredUsername = username.value.trim();
    const enteredPassword = password.value;
    if (!enteredUsername || !enteredPassword) {
      if (!enteredUsername) username.classList.add('input-error');
      if (!enteredPassword) password.classList.add('input-error');
      setMessage('نام کاربری و رمز عبور را وارد کنید.');
      return;
    }
    submitButton.disabled = true;
    submitButton.textContent = 'در حال ورود...';
    try {
      const user = await auth.login({ username: enteredUsername, password: enteredPassword });
      username.classList.remove('input-error'); password.classList.remove('input-error');
      setMessage('ورود با موفقیت انجام شد. در حال انتقال...', 'success');
      window.setTimeout(() => { window.location.href = destination(user); }, 500);
    } catch (error) {
      username.classList.add('input-error'); password.classList.add('input-error');
      setMessage(error.message || 'ورود انجام نشد. دوباره تلاش کنید.');
      submitButton.disabled = false;
      submitButton.textContent = 'ادامه';
    }
  });
})();

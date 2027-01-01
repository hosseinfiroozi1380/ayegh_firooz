(() => {
  'use strict';

  const auth = window.AyegAuth;
  if (auth && !auth.requireAuth('../../login.html')) return;

  const STORAGE_KEY = 'ayeg-system-settings';
  const form = document.getElementById('settingsForm');
  const message = document.getElementById('settingsMessage');
  const fields = Array.from(form.querySelectorAll('[name]'));
  const profileFieldMap = {
    profileFirstName: 'firstName',
    profileLastName: 'lastName',
    profileUsername: 'username',
    profileEmail: 'email',
    profilePhone: 'phone',
    profileProvince: 'province',
    profileCity: 'city',
    profileAddress: 'address',
    profileTitle: 'title',
    profileDescription: 'description'
  };
  const defaults = {
    companyName: 'عایق فیروز', companyTitle: 'طراحی درب و پنجره', companyPhone: '', companyProvince: '', companyCity: '', companyAddress: '', companyDescription: '',
    defaultProjectTitle: '', defaultCustomerName: '', defaultCustomerPhone: '', defaultProvince: '', defaultCity: '', defaultAddress: '', defaultDescription: '',
    invoiceTitle: 'فاکتور اصلی و نهایی پروژه', invoiceNote: ''
  };

  const readSettings = () => {
    try { return { ...defaults, ...(JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')) }; }
    catch (error) { return { ...defaults }; }
  };

  function fill(data, profile) {
    fields.forEach(field => {
      if (profileFieldMap[field.name]) {
        field.value = profile[profileFieldMap[field.name]] ?? '';
      } else {
        field.value = data[field.name] ?? '';
      }
    });
  }

  function showMessage(text, error = false) {
    message.textContent = text;
    message.classList.toggle('is-error', error);
    message.classList.toggle('is-success', !error);
  }

  const initialProfile = auth?.getProfile() || {};
  fill(readSettings(), initialProfile);

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const formData = Object.fromEntries(new FormData(form).entries());
    const nextProfile = {};
    Object.entries(profileFieldMap).forEach(([fieldName, profileName]) => {
      nextProfile[profileName] = String(formData[fieldName] || '').trim();
      delete formData[fieldName];
    });

    const fullName = [nextProfile.firstName, nextProfile.lastName].filter(Boolean).join(' ').trim();
    const nextSettings = {
      ...formData,
      defaultCustomerName: fullName,
      defaultCustomerPhone: nextProfile.phone,
      defaultProvince: nextProfile.province,
      defaultCity: nextProfile.city,
      defaultAddress: nextProfile.address,
      defaultDescription: nextProfile.description
    };

    try {
      auth?.saveProfile(nextProfile);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextSettings));
      showMessage('اطلاعات حساب کاربری و تنظیمات سیستم با موفقیت ذخیره شد.');
    } catch (error) {
      showMessage('ذخیره اطلاعات انجام نشد؛ فضای ذخیره‌سازی مرورگر را بررسی کنید.', true);
    }
  });

  document.getElementById('resetSettings').addEventListener('click', () => {
    if (!confirm('تنظیمات مجموعه، پروژه و فاکتور به مقادیر پیش‌فرض بازگردانده شود؟ اطلاعات ثبت‌نام شما تغییر نمی‌کند.')) return;
    fill(defaults, auth?.getProfile() || {});
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(defaults));
      showMessage('تنظیمات پیش‌فرض بازگردانی شد. اطلاعات حساب کاربری حفظ شد.');
    } catch (error) {
      showMessage('بازگردانی تنظیمات انجام نشد.', true);
    }
  });
})();

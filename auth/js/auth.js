// مدیریت حساب‌ها، پروژه‌ها، اطلاعات پایه و فاکتورها در حالت موقت محلی
(() => {
  'use strict';

  const USERS_KEY = 'firouz-users';
  const SESSION_KEY = 'ayeg-auth-session';
  const SETTINGS_KEY = 'ayeg-system-settings';
  const PROJECTS_KEY = 'firouz-projects';
  const CATALOG_KEY = 'firouz-catalog';
  const CATALOG_MIGRATION_KEY = 'firouz-catalog-form-options-v1';
  const ADMIN_USERNAME = 'firouz-manager';
  const ADMIN_PASSWORD = 'FiroozAdmin1405!';
  const ADMIN_ID = 'local-demo-admin';
  const authScriptUrl = document.currentScript?.src || new URL('./js/auth.js', window.location.href).href;
  const validRoles = ['admin', 'customer'];

  function readJson(key, fallback) {
    try {
      const value = JSON.parse(localStorage.getItem(key) || 'null');
      return value == null ? fallback : value;
    } catch (error) {
      return fallback;
    }
  }

  function writeJson(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function makeLocalId(prefix = 'local') {
    const random = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
    return `${prefix}-${Date.now().toString(36)}-${random}`;
  }

  function seedCatalog() {
    const current = readJson(CATALOG_KEY, []);
    const list = Array.isArray(current) ? current.slice() : [];
    let migrationDone = false;
    try { migrationDone = localStorage.getItem(CATALOG_MIGRATION_KEY) === '1'; } catch (error) {}

    if (!migrationDone) {
      const now = new Date().toISOString();
      const defaults = [
    {
        "id": "system-upvc",
        "type": "system",
        "name": "UPVC",
        "code": "UPVC",
        "system": "UPVC",
        "active": true,
        "unit": "عدد",
        "price": 0
    },
    {
        "id": "system-al",
        "type": "system",
        "name": "آلومینیوم (AL)",
        "code": "AL",
        "system": "Al",
        "active": true,
        "unit": "عدد",
        "price": 0
    },
    {
        "id": "default-profile-4",
        "type": "profile",
        "name": "وینتک سری 640 / لولایی",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "system": "UPVC",
        "width": 60.0
    },
    {
        "id": "default-profile-112",
        "type": "profile",
        "name": "بوتیا لولایی 2500",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "system": "UPVC",
        "width": 60.0
    },
    {
        "id": "default-profile-color-1",
        "type": "profileColor",
        "name": "سفید",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "system": "UPVC",
        "colorHex": "#ffffff"
    },
    {
        "id": "default-profile-color-2",
        "type": "profileColor",
        "name": "داخل رنگ",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "system": "UPVC",
        "colorHex": "#fffcd6"
    },
    {
        "id": "default-profile-color-4",
        "type": "profileColor",
        "name": "بیرون رنگ",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "system": "UPVC",
        "colorHex": "#b3ff00"
    },
    {
        "id": "default-profile-color-5",
        "type": "profileColor",
        "name": "داخل لمینت",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "system": "UPVC",
        "colorHex": "#9c590d"
    },
    {
        "id": "default-profile-color-6",
        "type": "profileColor",
        "name": "بیرون لمینت",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "system": "UPVC",
        "colorHex": "#ffbb00"
    },
    {
        "id": "default-profile-color-7",
        "type": "profileColor",
        "name": "تمام رنگ",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "system": "UPVC",
        "colorHex": "#fbdbff"
    },
    {
        "id": "default-profile-color-8",
        "type": "profileColor",
        "name": "پودری",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "system": "Al",
        "colorHex": "#ffffff"
    },
    {
        "id": "default-profile-color-9",
        "type": "profileColor",
        "name": "دو طرف لمینت",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "system": "UPVC",
        "colorHex": "#b0a100"
    },
    {
        "id": "default-hardware-11",
        "type": "hardware",
        "name": "آکادو Accado",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "system": "UPVC"
    },
    {
        "id": "default-hardware-112",
        "type": "hardware",
        "name": "GU",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "system": "UPVC"
    },
    {
        "id": "default-hardware-114",
        "type": "hardware",
        "name": "یراق آلومینیوم",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "system": "Al"
    },
    {
        "id": "default-hardware-120",
        "type": "hardware",
        "name": "اندو Endow",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "system": "UPVC"
    },
    {
        "id": "default-hardware-121",
        "type": "hardware",
        "name": "ویناک Winac",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "system": "UPVC"
    },
    {
        "id": "default-glass-1",
        "type": "glass",
        "name": "شیشه 4+12+4 ساده ساده",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "colorHex": "#8acde8"
    },
    {
        "id": "default-glass-9",
        "type": "glass",
        "name": "شیشه 4+12+4 ساده سیلور",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "colorHex": "#c9c9c9"
    },
    {
        "id": "default-glass-10",
        "type": "glass",
        "name": "شیشه 4+12+4 آیینه مشجر",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "colorHex": "#f1f1f1"
    },
    {
        "id": "default-glass-11",
        "type": "glass",
        "name": "شیشه 4+12+4 مشجر مشجر",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "colorHex": "#fdffeb"
    },
    {
        "id": "default-glass-13",
        "type": "glass",
        "name": "شیشه 4+12+4 ساده طلایی",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "colorHex": "#fffdcc"
    },
    {
        "id": "default-glass-14",
        "type": "glass",
        "name": "شیشه 4+12+4 رفلکس دودی",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "colorHex": "#777777"
    },
    {
        "id": "default-glass-15",
        "type": "glass",
        "name": "شیشه 4+12+4 ساده برنز لایت",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "colorHex": "#c98f72"
    },
    {
        "id": "default-glass-16",
        "type": "glass",
        "name": "شیشه 6+8+6 ساده ساده",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "colorHex": "#e5ffff"
    },
    {
        "id": "default-glass-17",
        "type": "glass",
        "name": "شیشه 4+10+6 ساده ساده",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "colorHex": "#c2f7ff"
    },
    {
        "id": "default-glass-18",
        "type": "glass",
        "name": "شیشه 6+10+4 ساده طلایی",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "colorHex": "#feffad"
    },
    {
        "id": "default-glass-19",
        "type": "glass",
        "name": "شیشه 6+10+4 ساده سیلور",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "colorHex": "#ededed"
    },
    {
        "id": "default-glass-20",
        "type": "glass",
        "name": "شیشه 6+10+4 ساده رفلکس برنز",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "colorHex": "#ffefc2"
    },
    {
        "id": "default-glass-21",
        "type": "glass",
        "name": "شیشه 6+10+4 ساده دودی لایت",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "colorHex": "#f2f2f2"
    },
    {
        "id": "default-glass-22",
        "type": "glass",
        "name": "شیشه 6+10+4 ساده رفلکس دودی",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "colorHex": "#e0e0e0"
    },
    {
        "id": "default-glass-23",
        "type": "glass",
        "name": "شیشه 6+10+4 ساده برنز لایت",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "colorHex": "#fff4d6"
    },
    {
        "id": "default-glass-24",
        "type": "glass",
        "name": "شیشه 6+10+4 سکوریت ساده",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "colorHex": "#f4ebf1"
    },
    {
        "id": "default-glass-25",
        "type": "glass",
        "name": "شیشه 6+8+6 سکوریت سکوریت",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "colorHex": "#f9dbff"
    },
    {
        "id": "default-glass-26",
        "type": "glass",
        "name": "شیشه 4+12+4 آیینه آیینه",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "colorHex": "#fafafa"
    },
    {
        "id": "default-glass-27",
        "type": "glass",
        "name": "شیشه 4+12+4 سندبلاست ساده",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "colorHex": "#dbfffb"
    },
    {
        "id": "default-glass-28",
        "type": "glass",
        "name": "شیشه 4+10+4 ساده ساده",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "colorHex": "#fcfff0"
    },
    {
        "id": "default-glass-29",
        "type": "glass",
        "name": "شیشه 4-8-4 ساده ساده",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "colorHex": "#fef5ff"
    },
    {
        "id": "default-glass-30",
        "type": "glass",
        "name": "شیشه 4+12+4 ساده دودی",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "colorHex": "#f5f5f5"
    },
    {
        "id": "default-glass-31",
        "type": "glass",
        "name": "شیشه 4+12+4 آینه ساتینا",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "colorHex": "#f4e0ff"
    },
    {
        "id": "default-glass-32",
        "type": "glass",
        "name": "شیشه 4+12+4 ساتینا ساتینا",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "colorHex": "#e3eef2"
    },
    {
        "id": "default-glass-33",
        "type": "glass",
        "name": "شیشه 4+12+4 ساده ساتینا",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "colorHex": "#e5e8ff"
    },
    {
        "id": "default-glass-34",
        "type": "glass",
        "name": "شیشه 4+10+6 ساده ساده سوپرکلیر",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "colorHex": "#cbfbe2"
    },
    {
        "id": "default-glass-35",
        "type": "glass",
        "name": "شیشه 4+12+4 ساده مشجر",
        "active": true,
        "unit": "عدد",
        "price": 0,
        "colorHex": "#e0ffee"
    }
];
      defaults.forEach(item => {
        const exists = list.some(row => row.type === item.type && (
          String(row.name || '').trim() === item.name ||
          (item.code && String(row.code || '').trim() === item.code)
        ));
        if (!exists) list.push({ ...item, createdAt: now });
      });
      writeJson(CATALOG_KEY, list);
      try { localStorage.setItem(CATALOG_MIGRATION_KEY, '1'); } catch (error) {}
    }
    return list;
  }

  function localUsers() {
    let users = readJson(USERS_KEY, null);
    if (!Array.isArray(users)) users = [];

    // انتقال حساب قدیمی تک‌کاربره به فهرست محلی چندکاربره؛ حساب قدیمی مشتری است.
    const legacy = readJson('ayeg-auth-account', null);
    if (legacy?.username && !users.some(item => String(item.username).toLowerCase() === String(legacy.username).toLowerCase())) {
      users.push({ ...legacy, id: legacy.id || `local-${legacy.username}`, role: 'customer' });
    }

    // حساب مدیر فقط برای نسخه آزمایشی و روی همین مرورگر ساخته می‌شود.
    const existingAdmin = users.find(item => item.role === 'admin' && String(item.username).toLowerCase() === ADMIN_USERNAME);
    if (existingAdmin) {
      if (!existingAdmin.password) existingAdmin.password = ADMIN_PASSWORD;
    } else {
      users.push({
        id: ADMIN_ID,
        firstName: 'مدیر',
        lastName: 'سایت',
        username: ADMIN_USERNAME,
        email: 'admin@local.test',
        phone: '',
        password: ADMIN_PASSWORD,
        role: 'admin',
        createdAt: new Date().toISOString()
      });
    }

    writeJson(USERS_KEY, users);
    seedCatalog();
    return users;
  }

  function getSession() {
    try {
      const current = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
      if (current && current.user && validRoles.includes(current.user.role)) return current;
    } catch (error) {}

    // نشست قدیمی localStorage به‌عنوان نشست معتبر پذیرفته نمی‌شود.
    try { localStorage.removeItem(SESSION_KEY); } catch (error) {}
    return null;
  }

  function getCurrentUser() {
    const user = getSession()?.user;
    return user && validRoles.includes(user.role) ? user : null;
  }

  function isAdmin() { return getCurrentUser()?.role === 'admin'; }
  function isCustomer() { return getCurrentUser()?.role === 'customer'; }
  function isAuthenticated() { return Boolean(getCurrentUser()); }

  function requireAuth(loginUrl = './login.html', roles = []) {
    const user = getCurrentUser();
    if (!user) {
      window.location.replace(loginUrl);
      return false;
    }
    if (roles.length && !roles.includes(user.role)) {
      const authRoot = new URL('../', authScriptUrl);
      const destination = new URL(user.role === 'admin' ? 'manager/dashboard.html' : 'customer/dashboard.html', authRoot);
      window.location.replace(destination.href);
      return false;
    }
    return true;
  }

  function startSession(user) {
    if (!user || !validRoles.includes(user.role)) throw new Error('نوع حساب کاربری معتبر نیست.');
    const safeUser = {
      id: user.id,
      firstName: user.firstName || '',
      lastName: user.lastName || '',
      username: user.username || '',
      email: user.email || '',
      phone: user.phone || '',
      role: user.role
    };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ user: safeUser, loggedAt: new Date().toISOString() }));
    if (safeUser.phone) sessionStorage.setItem('userPhone', safeUser.phone);
    return safeUser;
  }

  function clearSession() {
    ['ayeg-auth-session', 'userPhone', 'activeProjectId', 'activeProject', 'projectInfo'].forEach(key => {
      try { sessionStorage.removeItem(key); } catch (error) {}
    });
  }

  function normalizePhone(value) {
    return String(value || '')
      .replace(/[۰-۹]/g, digit => '۰۱۲۳۴۵۶۷۸۹'.indexOf(digit))
      .replace(/[٠-٩]/g, digit => '٠١٢٣٤٥٦٧٨٩'.indexOf(digit))
      .replace(/\D/g, '');
  }

  async function login(credentials) {
    const username = String(credentials.username || '').trim().toLowerCase();
    const account = localUsers().find(item =>
      String(item.username || '').toLowerCase() === username || String(item.email || '').toLowerCase() === username
    );
    if (!account || String(account.password || '') !== String(credentials.password || '')) {
      throw new Error('نام کاربری یا رمز عبور اشتباه است.');
    }
    const role = validRoles.includes(account.role) ? account.role : 'customer';
    return startSession({ ...account, role });
  }

  async function register(data) {
    const payload = {
      firstName: String(data.firstName || '').trim(),
      lastName: String(data.lastName || '').trim(),
      username: String(data.username || '').trim(),
      email: String(data.email || '').trim().toLowerCase(),
      phone: normalizePhone(data.phone),
      password: String(data.password || ''),
      role: String(data.role || '')
    };
    if (!validRoles.includes(payload.role)) throw new Error('لطفاً نقش کاربری را انتخاب کنید.');
    const users = localUsers();
    if (users.some(item => String(item.username || '').toLowerCase() === payload.username.toLowerCase())) {
      throw new Error('این نام کاربری قبلاً ثبت شده است.');
    }
    if (payload.email && users.some(item => String(item.email || '').toLowerCase() === payload.email)) {
      throw new Error('این ایمیل قبلاً ثبت شده است.');
    }
    const account = {
      ...payload,
      id: makeLocalId('local-user'),
      role: payload.role,
      createdAt: new Date().toISOString()
    };
    users.push(account);
    writeJson(USERS_KEY, users);
    return { id: account.id, username: account.username, role: account.role };
  }

  async function logout() {
    clearSession();
  }

  function getProfile() {
    const user = getCurrentUser() || {};
    const saved = readJson(`ayeg-profile-${user.username || 'guest'}`, {});
    const profile = {
      firstName: user.firstName || '',
      lastName: user.lastName || '',
      username: user.username || '',
      email: user.email || '',
      phone: user.phone || '',
      province: '', city: '', address: '', title: '', description: '',
      ...saved
    };
    profile.fullName = [profile.firstName, profile.lastName].filter(Boolean).join(' ').trim();
    return profile;
  }

  function getSettings() { return readJson(SETTINGS_KEY, {}); }

  function saveProfile(profileData) {
    const user = getCurrentUser() || {};
    const next = { ...getProfile(), ...profileData };
    delete next.fullName;
    writeJson(`ayeg-profile-${user.username || 'guest'}`, next);
    return next;
  }

  function setActiveProject(project) {
    if (!project) return;
    const projects = readJson(PROJECTS_KEY, []);
    const list = Array.isArray(projects) ? projects : [];
    const index = list.findIndex(item => String(item.id) === String(project.id));
    if (index >= 0) list[index] = { ...list[index], ...project };
    else list.unshift(project);
    writeJson(PROJECTS_KEY, list);
    sessionStorage.setItem('activeProject', JSON.stringify(project));
    sessionStorage.setItem('activeProjectId', String(project.id));
  }

  function localProjectList() {
    const projects = readJson(PROJECTS_KEY, []);
    const user = getCurrentUser();
    if (!Array.isArray(projects)) return [];
    if (user?.role === 'admin') return projects;
    const userId = String(user?.id || '');
    const username = String(user?.username || '');
    return projects.filter(project => {
      const owners = [project.ownerId, project.ownerUsername, project.customerUsername]
        .filter(value => value !== undefined && value !== null && value !== '')
        .map(String);
      return owners.includes(userId) || owners.includes(username);
    });
  }

  function findOwnedLocalProject(id) {
    const project = localProjectList().find(item => String(item.id) === String(id));
    if (!project) throw new Error('پروژه پیدا نشد یا به حساب شما تعلق ندارد.');
    return project;
  }

  async function listProjects() {
    return localProjectList();
  }

  async function createProject(project) {
    const user = getCurrentUser();
    if (!user) throw new Error('ابتدا وارد حساب خود شوید.');
    const prepared = {
      ...project,
      ownerId: user.id,
      ownerUsername: user.username,
      customerUsername: user.username,
      customerEmail: user.email,
      customerName: project.customerName || `${user.firstName || ''} ${user.lastName || ''}`.trim(),
      createdAt: project.createdAt || new Date().toISOString()
    };
    const projects = readJson(PROJECTS_KEY, []);
    const list = Array.isArray(projects) ? projects : [];
    if (list.some(item => item.projectCode === prepared.projectCode && String(item.ownerId ?? item.ownerUsername ?? item.customerUsername ?? '') === String(user.id ?? user.username))) {
      throw new Error('این کد پروژه قبلاً در حساب شما ثبت شده است.');
    }
    const next = { ...prepared, id: makeLocalId('local-project'), status: 'ثبت اولیه' };
    list.unshift(next);
    writeJson(PROJECTS_KEY, list);
    setActiveProject(next);
    return next;
  }

  async function updateProject(project) {
    const projects = readJson(PROJECTS_KEY, []);
    const list = Array.isArray(projects) ? projects : [];
    const owned = findOwnedLocalProject(project.id);
    if (!isAdmin() && ['فاکتور نهایی صادر شد', 'در انتظار قیمت‌گذاری'].includes(owned.status)) {
      throw new Error(owned.status === 'فاکتور نهایی صادر شد'
        ? 'فاکتور نهایی صادر شده و ویرایش پروژه مجاز نیست.'
        : 'پروژه برای قیمت‌گذاری ارسال شده و دیگر قابل ویرایش نیست.');
    }
    const index = list.findIndex(item => String(item.id) === String(project.id));
    if (index < 0) throw new Error('پروژه در فهرست پیدا نشد.');
    const next = { ...list[index], ...project, updatedAt: new Date().toISOString() };
    if (!isAdmin()) {
      next.ownerId = list[index].ownerId;
      next.ownerUsername = list[index].ownerUsername;
      next.customerUsername = list[index].customerUsername;
      next.status = list[index].status === 'فاکتور نهایی صادر شد'
        ? list[index].status
        : (project.status === 'در حال طراحی' ? 'در حال طراحی' : list[index].status);
    }
    list[index] = next;
    writeJson(PROJECTS_KEY, list);
    setActiveProject(next);
    return next;
  }

  async function submitProject(id) {
    const projects = readJson(PROJECTS_KEY, []);
    const list = Array.isArray(projects) ? projects : [];
    const owned = findOwnedLocalProject(id);
    if (!isAdmin() && owned.status === 'فاکتور نهایی صادر شد') throw new Error('فاکتور نهایی صادر شده است.');
    const index = list.findIndex(item => String(item.id) === String(id));
    if (index < 0) throw new Error('پروژه پیدا نشد.');
    if (!Array.isArray(list[index].designs) || !list[index].designs.length) throw new Error('ابتدا حداقل یک آیتم طراحی را ذخیره کنید.');
    list[index].status = 'در انتظار قیمت‌گذاری';
    list[index].submittedAt = new Date().toISOString();
    writeJson(PROJECTS_KEY, list);
    return list[index];
  }

  async function deleteProject(id) {
    const projects = readJson(PROJECTS_KEY, []);
    const list = Array.isArray(projects) ? projects : [];
    const owned = findOwnedLocalProject(id);
    if (!isAdmin() && ['فاکتور نهایی صادر شد', 'در انتظار قیمت‌گذاری'].includes(owned.status)) {
      throw new Error(owned.status === 'فاکتور نهایی صادر شد'
        ? 'پروژه دارای فاکتور نهایی است و قابل حذف نیست.'
        : 'پروژه برای قیمت‌گذاری ارسال شده و دیگر قابل حذف نیست.');
    }
    writeJson(PROJECTS_KEY, list.filter(item => String(item.id) !== String(id)));
  }

  async function listCatalog() {
    const rows = readJson(CATALOG_KEY, []);
    return Array.isArray(rows) ? rows : [];
  }

  async function saveCatalogItem(item) {
    if (!isAdmin()) throw new Error('فقط مدیر سایت می‌تواند اطلاعات پایه را تغییر دهد.');
    const name = String(item?.name || '').trim();
    const type = String(item?.type || '').trim();
    if (!name) throw new Error('نام مورد را وارد کنید.');
    if (!['system', 'profile', 'profileColor', 'glass', 'hardware'].includes(type)) throw new Error('نوع اطلاعات معتبر نیست.');
    const items = readJson(CATALOG_KEY, []);
    const list = Array.isArray(items) ? items : [];
    const now = new Date().toISOString();
    const next = {
      ...item,
      id: item.id || makeLocalId('catalog'),
      type,
      name,
      price: Math.max(0, Number(item.price || 0)),
      active: item.active !== false,
      createdAt: item.createdAt || now,
      updatedAt: now
    };
    const index = list.findIndex(row => String(row.id) === String(next.id));
    if (index >= 0) list[index] = next;
    else list.unshift(next);
    writeJson(CATALOG_KEY, list);
    return next;
  }

  async function deleteCatalogItem(id) {
    if (!isAdmin()) throw new Error('فقط مدیر سایت می‌تواند اطلاعات پایه را تغییر دهد.');
    const items = readJson(CATALOG_KEY, []);
    const list = Array.isArray(items) ? items : [];
    const exists = list.some(item => String(item.id) === String(id));
    if (!exists) throw new Error('مورد موردنظر پیدا نشد.');
    writeJson(CATALOG_KEY, list.filter(item => String(item.id) !== String(id)));
  }

  async function getInvoice(projectId) {
    const project = (await listProjects()).find(item => String(item.id) === String(projectId));
    const invoice = project?.invoice || null;
    if (!isAdmin() && invoice?.status !== 'final') return null;
    return invoice;
  }

  async function saveInvoice(projectId, invoice, finalize = false) {
    if (!isAdmin()) throw new Error('صدور فاکتور فقط توسط مدیر سایت انجام می‌شود.');
    const projects = readJson(PROJECTS_KEY, []);
    const list = Array.isArray(projects) ? projects : [];
    const index = list.findIndex(item => String(item.id) === String(projectId));
    if (index < 0) throw new Error('پروژه پیدا نشد.');
    const existingInvoice = list[index].invoice || null;
    if (existingInvoice?.status === 'final' && !finalize) throw new Error('فاکتور نهایی شده است؛ برای اصلاح، نسخه اصلاح‌شده را دوباره به‌صورت نهایی صادر کنید.');

    const lines = (invoice.lines || []).map(line => ({
      ...line,
      quantity: Math.max(0, Number(line.quantity || 0)),
      unitPrice: Math.max(0, Number(line.unitPrice || 0)),
      total: Math.max(0, Number(line.unitPrice || 0)) * Math.max(0, Number(line.quantity || 0))
    }));
    const baseItemsTotal = lines.reduce((sum, line) => sum + line.total, 0);
    const markupPercent = Math.min(1000, Math.max(0, Number(invoice.markupPercent || 0)));
    const markupAmount = baseItemsTotal * markupPercent / 100;
    lines.forEach(line => {
      line.finalUnitPrice = Number(line.unitPrice || 0) * (1 + markupPercent / 100);
      line.finalTotal = line.total * (1 + markupPercent / 100);
    });
    const itemsTotal = baseItemsTotal + markupAmount;
    const installationFee = Math.max(0, Number(invoice.installationFee || 0));
    const shippingFee = Math.max(0, Number(invoice.shippingFee || 0));
    const otherFees = Math.max(0, Number(invoice.otherFees || 0));
    const subtotal = itemsTotal + installationFee + shippingFee + otherFees;
    const discountType = invoice.discountType === 'fixed' ? 'fixed' : 'percent';
    const discountValue = discountType === 'percent'
      ? Math.min(100, Math.max(0, Number(invoice.discountValue || 0)))
      : Math.max(0, Number(invoice.discountValue || 0));
    const discountAmount = discountType === 'fixed'
      ? Math.min(subtotal, discountValue)
      : Math.min(subtotal, subtotal * discountValue / 100);
    const taxPercent = Math.min(100, Math.max(0, Number(invoice.taxPercent || 0)));
    const taxAmount = (subtotal - discountAmount) * taxPercent / 100;
    const total = subtotal - discountAmount + taxAmount;
    const advancePayment = Math.min(total, Math.max(0, Number(invoice.advancePayment || 0)));
    const result = {
      ...invoice,
      projectId,
      lines,
      baseItemsTotal,
      markupPercent,
      markupAmount,
      itemsTotal,
      installationFee,
      shippingFee,
      otherFees,
      subtotal,
      discountType,
      discountValue,
      discountAmount,
      taxPercent,
      taxAmount,
      total,
      advancePayment,
      remaining: Math.max(0, total - advancePayment),
      status: finalize ? 'final' : 'draft',
      updatedAt: new Date().toISOString()
    };
    list[index].invoice = result;
    list[index].status = finalize ? 'فاکتور نهایی صادر شد' : 'در انتظار قیمت‌گذاری';
    writeJson(PROJECTS_KEY, list);
    return result;
  }

  // آماده‌سازی داده‌های محلی هنگام بازشدن اولین صفحه برنامه
  localUsers();

  window.AyegAuth = {
    USERS_KEY, SESSION_KEY, SETTINGS_KEY, PROJECTS_KEY, CATALOG_KEY,
    getCurrentUser, getProfile, getSettings, isAuthenticated, isAdmin, isCustomer,
    requireAuth, startSession, login, register, logout, saveProfile,
    listProjects, createProject, updateProject, submitProject, deleteProject,
    listCatalog, saveCatalogItem, deleteCatalogItem, getInvoice, saveInvoice, setActiveProject
  };
})();

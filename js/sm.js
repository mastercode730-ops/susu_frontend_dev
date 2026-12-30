// ═══════════════════════════════════════════════════════════
// sm.js — Super Manager portal shell, API client and alerts.
// Load after api.js and nav.js (reuses nav.js's Atlantis loaders).
// The SM session lives under its own storage keys so it never
// collides with an Admin/Staff session in the same browser.
// ═══════════════════════════════════════════════════════════

const SM_TOKEN_KEY = 'susu9_sm_token';
const SM_USER_KEY = 'susu9_sm_user';
const SM_SEEN_KEY = 'susu9_sm_last_seen_request';
const SM_POLL_MS = 20000;

const SMAPI = {
  async fetch(url, options = {}) {
    const token = localStorage.getItem(SM_TOKEN_KEY);
    let res;
    try {
      res = await fetch(getApiUrl(url), {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(options.headers || {}),
        },
      });
    } catch (e) {
      return { success: false, message: 'Network error. Check your connection.' };
    }
    const data = await res.json().catch(() => null);
    if (res.status === 401 || (res.status === 403 && url !== '/api/sm/login')) {
      smLogout(data && data.message);
      return { success: false, message: (data && data.message) || 'Session expired' };
    }
    return data || { success: false, message: `Server error (${res.status})` };
  },
  get: (url) => SMAPI.fetch(url),
  post: (url, body) => SMAPI.fetch(url, { method: 'POST', body: JSON.stringify(body || {}) }),
  put: (url, body) => SMAPI.fetch(url, { method: 'PUT', body: JSON.stringify(body || {}) }),
};

function smLogout(message) {
  localStorage.removeItem(SM_TOKEN_KEY);
  localStorage.removeItem(SM_USER_KEY);
  if (message) {
    try { localStorage.setItem('susu9_login_msg', JSON.stringify({ code: 'SM', message })); } catch (e) {}
  }
  window.location.href = '/login.html';
}

// ── Formatting helpers ──
const smEsc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// mssql returns DATE/DATETIME as UTC-based Date objects holding the server's wall-clock value.
const smDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '-');
const smDateTime = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }) : '-');
const smIso = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');
const smInr = (n) => (n == null ? '-' : '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 }));
const smDur = (d) => (d % 365 === 0 ? (d / 365 === 1 ? '1 year' : `${d / 365} years`) : d % 30 === 0 ? (d / 30 === 1 ? '1 month' : `${d / 30} months`) : `${d} days`);
const smReqId = (id) => '#yubi' + String(id == null ? '' : id).replace(/\D/g, '');

function smToast(msg, err = false) {
  if (typeof swal === 'function') swal(err ? 'Error' : 'Done', msg, { icon: err ? 'error' : 'success', timer: err ? 2600 : 1200, buttons: false });
  else alert(msg);
}

function smGenPassword(len = 8) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  const buf = new Uint32Array(len);
  crypto.getRandomValues(buf);
  return Array.from(buf, (v) => chars[v % chars.length]).join('');
}

function smOpenModal(id) { document.getElementById(id).classList.add('show'); }
function smCloseModal(id) { document.getElementById(id).classList.remove('show'); }

// Read an image file as a downscaled JPEG/PNG data URL.
function smReadImage(file, { max = 1200, type = 'image/png', quality = 0.9 } = {}) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type)) return reject(new Error('Image file select karein'));
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('File read nahi ho payi'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Image read nahi ho payi'));
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL(type, quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// ── Shell ──
function renderSmShell(active) {
  const item = (id, href, icon, label, extra = '') => `
        <li class="nav-item ${active === id ? 'active' : ''}">
          <a href="${href}"><i class="${icon}"></i><p>${label}</p>${extra}</a>
        </li>`;
  return `
  <div class="main-header sm-header">
    <div class="logo-header sm-logo-header">
      <a href="/pages/sm/dashboard.html" class="logo sm-brand-link">
        <span class="sm-logo-mark"><svg viewBox="0 0 64 64" width="20" height="20" aria-hidden="true"><circle cx="32" cy="32" r="19" fill="none" stroke="#fff" stroke-width="7"/><circle cx="32" cy="32" r="6" fill="#14b8a6"/></svg></span>
        <span class="sm-brand-text">SUSU<i>9</i></span>
        <span class="sm-brand-pill">SM</span>
      </a>
      <button class="navbar-toggler sidenav-toggler ml-auto" type="button" aria-expanded="false" aria-label="Toggle navigation">
        <span class="navbar-toggler-icon"><i class="icon-menu"></i></span>
      </button>
      <button class="more sm-bell-btn" onclick="location.href='/pages/sm/requests.html'" title="Pending payments">
        <i class="fa fa-bell"></i>
        <span id="smBellCount" class="sm-bell-count" style="display:none;"></span>
      </button>
      <div class="nav-toggle"><button class="btn btn-toggle toggle-sidebar"><i class="icon-menu"></i></button></div>
    </div>
  </div>
  <div class="sidebar sidebar-style-2 sm-sidebar">
    <div class="sidebar-wrapper">
      <div class="sidebar-content">
        <div class="sidebar-user-pill sm-user-pill">
          <div class="user-avatar sm-avatar"><i class="fa fa-user-shield fas fa-user-shield"></i></div>
          <div class="user-details">
            <span class="user-name" id="smName">Super Manager</span>
            <span class="user-role">Super Manager</span>
          </div>
          <a href="#" onclick="smLogout();return false;" class="btn-logout sm-logout-btn" title="Logout">
            <i class="fas fa-sign-out-alt fa fa-sign-out"></i> <span>Logout</span>
          </a>
        </div>
        <ul class="nav nav-primary sm-nav">
          <li class="nav-section"><h4 class="text-section">Super Manager</h4></li>
          ${item('dashboard', '/pages/sm/dashboard.html', 'fas fa-home fa fa-home', 'Dashboard')}
          ${item('requests', '/pages/sm/requests.html', 'fas fa-receipt fa fa-inbox', 'Payment Requests',
            '<span id="smNavCount" class="badge sm-nav-badge" style="display:none;"></span>')}
          ${item('admins', '/pages/sm/admins.html', 'fas fa-user-tie fa fa-users', 'Admins')}
          ${item('plans', '/pages/sm/plans.html', 'fas fa-tags fa fa-tags', 'Plans')}
          ${item('payment-settings', '/pages/sm/payment-settings.html', 'fas fa-qrcode fa fa-qrcode', 'QR &amp; Bank Details')}
          ${item('managers', '/pages/sm/managers.html', 'fas fa-user-shield fa fa-shield', 'Super Managers')}
        </ul>
      </div>
    </div>
  </div>`;
}

function injectSmTheme() {
  if (!document.getElementById('sm-fonts')) {
    const link = document.createElement('link');
    link.id = 'sm-fonts';
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Libre+Franklin:wght@600;700;800&family=Public+Sans:wght@400;500;600;700&display=swap';
    document.head.appendChild(link);
  }
  if (document.getElementById('sm-shell-css')) return;
  const st = document.createElement('style');
  st.id = 'sm-shell-css';
  st.textContent = `
    :root {
      --sm-navy: #10243e;
      --sm-navy2: #17345c;
      --sm-teal: #0e7c6b;
      --sm-teal-dark: #0a6355;
      --sm-teal-soft: #e6f4f1;
      --sm-bg: #f4f7fb;
      --sm-card: #ffffff;
      --sm-line: #dbe3ec;
      --sm-line2: #c3d0de;
      --sm-ink: #1c2b3a;
      --sm-muted: #5b6b7c;
      --sm-faint: #8494a7;
      --sm-amber: #b45309;
      --sm-amber-soft: #fdf3e3;
      --sm-red: #c0392b;
      --sm-red-soft: #fdecea;
      --primary: #0e7c6b;
      --text: #1c2b3a;
      --muted: #5b6b7c;
      --border: #dbe3ec;
    }

    body, .wrapper, .main-panel {
      background: var(--sm-bg) !important;
      font-family: "Public Sans", system-ui, -apple-system, sans-serif !important;
      color: var(--sm-ink) !important;
    }

    h1, h2, h3, h4, .card-title, .stat-value {
      font-family: "Libre Franklin", "Public Sans", sans-serif !important;
      letter-spacing: -0.01em;
    }

    /* ── Header (Deep Navy matching Login/Subscribe) ── */
    .main-header.sm-header {
      background: linear-gradient(135deg, var(--sm-navy) 0%, var(--sm-navy2) 100%) !important;
      box-shadow: 0 4px 18px rgba(16, 36, 62, 0.16) !important;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }
    .sm-logo-header {
      background: transparent !important;
      display: flex !important;
      align-items: center !important;
      padding-left: 18px !important;
      padding-right: 14px !important;
    }
    .sm-brand-link {
      display: inline-flex !important;
      align-items: center !important;
      gap: 10px !important;
      text-decoration: none !important;
      color: #fff !important;
    }
    .sm-logo-mark {
      width: 34px;
      height: 34px;
      border-radius: 9px;
      background: rgba(255, 255, 255, 0.12);
      border: 1px solid rgba(255, 255, 255, 0.18);
      display: inline-grid;
      place-items: center;
      flex: none;
    }
    .sm-brand-text {
      font-family: "Libre Franklin", sans-serif;
      font-weight: 800;
      font-size: 19px;
      letter-spacing: 0.08em;
      color: #fff;
      line-height: 1;
    }
    .sm-brand-text i { font-style: normal; color: #14b8a6; }
    .sm-brand-pill {
      background: rgba(20, 184, 166, 0.22);
      color: #7ee8d6;
      border: 1px solid rgba(20, 184, 166, 0.4);
      border-radius: 99px;
      padding: 2px 8px;
      font-size: 10.5px;
      font-weight: 800;
      letter-spacing: 0.08em;
    }
    .sm-logo-header .icon-menu,
    .sm-logo-header .btn-toggle,
    .sm-logo-header .navbar-toggler {
      color: #dbe6f2 !important;
    }
    .sm-bell-btn {
      position: relative;
      background: rgba(255, 255, 255, 0.1) !important;
      border: 1px solid rgba(255, 255, 255, 0.16) !important;
      border-radius: 9px !important;
      width: 36px;
      height: 36px;
      display: inline-grid;
      place-items: center;
      color: #fff !important;
      cursor: pointer;
    }
    .sm-bell-btn:hover { background: rgba(255, 255, 255, 0.18) !important; }
    .sm-bell-count {
      position: absolute;
      top: -5px;
      right: -5px;
      background: #e11d48;
      color: #fff;
      border-radius: 99px;
      font-size: 10px;
      font-weight: 800;
      padding: 1px 6px;
      border: 2px solid var(--sm-navy);
    }

    /* ── Sidebar ── */
    .sidebar.sm-sidebar {
      background: #ffffff !important;
      border-right: 1px solid var(--sm-line) !important;
      box-shadow: 2px 0 18px rgba(16, 36, 62, 0.04) !important;
    }
    .sm-user-pill {
      margin: 14px 12px 10px !important;
      padding: 12px !important;
      border-radius: 14px !important;
      background: var(--sm-bg) !important;
      border: 1px solid var(--sm-line) !important;
      display: flex !important;
      align-items: center !important;
      gap: 10px !important;
    }
    .sm-avatar {
      width: 38px !important;
      height: 38px !important;
      border-radius: 11px !important;
      background: var(--sm-navy) !important;
      color: #5fd3bd !important;
      display: grid !important;
      place-items: center !important;
      font-size: 16px !important;
      flex: none !important;
    }
    .sm-user-pill .user-details { flex: 1; min-width: 0; }
    .sm-user-pill .user-name {
      display: block;
      font-family: "Libre Franklin", sans-serif;
      font-weight: 800 !important;
      font-size: 13.5px !important;
      color: var(--sm-navy) !important;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .sm-user-pill .user-role {
      display: block;
      font-size: 11px !important;
      font-weight: 700 !important;
      color: var(--sm-teal-dark) !important;
    }
    .sm-logout-btn {
      background: #fff !important;
      border: 1px solid #f2c6c2 !important;
      color: var(--sm-red) !important;
      border-radius: 9px !important;
      padding: 5px 9px !important;
      font-size: 11.5px !important;
      font-weight: 700 !important;
      text-decoration: none !important;
      transition: all 0.15s !important;
    }
    .sm-logout-btn:hover {
      background: var(--sm-red-soft) !important;
      border-color: var(--sm-red) !important;
    }
    .sm-nav .nav-section .text-section {
      color: var(--sm-faint) !important;
      font-size: 10.5px !important;
      font-weight: 800 !important;
      letter-spacing: 0.12em !important;
      text-transform: uppercase !important;
      padding: 8px 16px 4px !important;
    }
    .sm-nav .nav-item {
      margin: 3px 10px !important;
    }
    .sm-nav .nav-item > a {
      border-radius: 11px !important;
      padding: 10px 14px !important;
      color: var(--sm-muted) !important;
      font-weight: 600 !important;
      font-size: 14px !important;
      display: flex !important;
      align-items: center !important;
      gap: 10px !important;
      transition: background 0.15s, color 0.15s !important;
    }
    .sm-nav .nav-item > a i {
      color: var(--sm-faint) !important;
      font-size: 15px !important;
      width: 20px !important;
      text-align: center !important;
      margin-right: 0 !important;
    }
    .sm-nav .nav-item > a p {
      margin: 0 !important;
      color: inherit !important;
      font-weight: 600 !important;
    }
    .sm-nav .nav-item > a:hover {
      background: #eef4fa !important;
      color: var(--sm-navy) !important;
    }
    .sm-nav .nav-item > a:hover i { color: var(--sm-teal) !important; }
    .sm-nav .nav-item.active > a,
    .sm-nav .nav-item.active > a:hover {
      background: var(--sm-navy) !important;
      color: #ffffff !important;
      box-shadow: 0 6px 16px rgba(16, 36, 62, 0.22) !important;
    }
    .sm-nav .nav-item.active > a i,
    .sm-nav .nav-item.active > a p {
      color: #ffffff !important;
      font-weight: 700 !important;
    }
    .sm-nav .nav-item.active > a:before { display: none !important; }
    .sm-nav-badge {
      margin-left: auto !important;
      background: #e11d48 !important;
      color: #fff !important;
      border-radius: 99px !important;
      font-size: 11px !important;
      font-weight: 800 !important;
      padding: 3px 8px !important;
    }

    /* ── Content & Cards ── */
    .main-panel > .content {
      margin-top: 60px !important;
      padding: 24px 22px 40px !important;
      max-width: 1360px;
    }
    .card {
      background: var(--sm-card) !important;
      border: 1px solid var(--sm-line) !important;
      border-radius: 16px !important;
      box-shadow: 0 4px 20px rgba(16, 36, 62, 0.05) !important;
      margin-bottom: 20px !important;
      overflow: hidden;
    }
    .card .card-header {
      background: #fff !important;
      border-bottom: 1px solid var(--sm-line) !important;
      padding: 16px 22px !important;
    }
    .card .card-title {
      font-size: 18px !important;
      font-weight: 800 !important;
      color: var(--sm-navy) !important;
      margin: 0 !important;
      display: flex !important;
      align-items: center !important;
      justify-content: space-between !important;
      gap: 12px !important;
      flex-wrap: wrap;
    }
    .card .card-body {
      padding: 20px 22px !important;
    }

    /* ── KPI Stat Cards & Equal-Height Dashboard Rows ── */
    .stats-grid {
      display: grid !important;
      grid-template-columns: repeat(6, 1fr) !important;
      gap: 14px !important;
      align-items: stretch !important;
    }
    .stats-grid > a {
      display: flex !important;
      text-decoration: none !important;
      color: inherit !important;
    }
    .stat-card {
      flex: 1 !important;
      display: flex !important;
      flex-direction: column !important;
      justify-content: space-between !important;
      min-height: 132px !important;
      background: #ffffff !important;
      border: 1px solid var(--sm-line) !important;
      border-top: 3px solid var(--sm-teal) !important;
      border-radius: 14px !important;
      padding: 18px 16px !important;
      text-align: left !important;
      box-shadow: 0 2px 10px rgba(16, 36, 62, 0.04) !important;
      transition: transform 0.16s ease, box-shadow 0.16s ease, border-color 0.16s ease !important;
      position: relative;
    }
    .row > .col-md-6 {
      display: flex !important;
      flex-direction: column !important;
    }
    .row > .col-md-6 > .card {
      flex: 1 !important;
      display: flex !important;
      flex-direction: column !important;
    }
    .row > .col-md-6 > .card > .card-body {
      flex: 1 !important;
    }
    @media (max-width: 1180px) {
      .stats-grid { grid-template-columns: repeat(3, 1fr) !important; }
    }
    @media (max-width: 640px) {
      .stats-grid { grid-template-columns: repeat(2, 1fr) !important; }
    }
    .stats-grid a:hover .stat-card {
      transform: translateY(-2px);
      box-shadow: 0 10px 24px rgba(16, 36, 62, 0.1) !important;
    }
    .stat-card.orange { border-top-color: #d97706 !important; }
    .stat-card.purple { border-top-color: #6366f1 !important; }
    .stat-card.red    { border-top-color: #c0392b !important; }
    .stat-card.blue   { border-top-color: #17345c !important; }
    .stat-card .stat-icon {
      width: 38px;
      height: 38px;
      border-radius: 10px;
      display: inline-grid !important;
      place-items: center;
      font-size: 16px !important;
      margin-bottom: 12px !important;
      background: var(--sm-teal-soft);
      color: var(--sm-teal-dark);
    }
    .stat-card.orange .stat-icon { background: var(--sm-amber-soft); color: #b45309; }
    .stat-card.purple .stat-icon { background: #eef2ff; color: #4f46e5; }
    .stat-card.red    .stat-icon { background: var(--sm-red-soft); color: var(--sm-red); }
    .stat-card.blue   .stat-icon { background: #eaf0f7; color: var(--sm-navy); }
    .stat-card .stat-value {
      font-size: 28px !important;
      font-weight: 800 !important;
      color: var(--sm-navy) !important;
      line-height: 1.1 !important;
      margin: 0 !important;
    }
    .stat-card .stat-label {
      font-size: 11.5px !important;
      font-weight: 700 !important;
      color: var(--sm-muted) !important;
      text-transform: uppercase !important;
      letter-spacing: 0.06em !important;
      margin-top: 6px !important;
    }

    /* ── Buttons ── */
    .btn {
      border-radius: 10px !important;
      font-weight: 700 !important;
      font-size: 13.5px !important;
      padding: 8px 16px !important;
      transition: background 0.15s, border-color 0.15s, color 0.15s !important;
    }
    .btn-sm { padding: 6px 13px !important; font-size: 13px !important; border-radius: 9px !important; }
    .btn-xs { padding: 5px 10px !important; font-size: 12px !important; border-radius: 8px !important; }
    .btn-success {
      background: var(--sm-teal) !important;
      border-color: var(--sm-teal) !important;
      color: #fff !important;
    }
    .btn-success:hover {
      background: var(--sm-teal-dark) !important;
      border-color: var(--sm-teal-dark) !important;
    }
    .btn-primary {
      background: var(--sm-navy) !important;
      border-color: var(--sm-navy) !important;
      color: #fff !important;
    }
    .btn-primary:hover {
      background: var(--sm-navy2) !important;
      border-color: var(--sm-navy2) !important;
    }
    .btn-secondary, .btn-light {
      background: #fff !important;
      border: 1px solid var(--sm-line2) !important;
      color: var(--sm-navy) !important;
    }
    .btn-secondary:hover, .btn-light:hover {
      border-color: var(--sm-navy) !important;
      background: #f8fafc !important;
    }
    .btn-warning {
      background: var(--sm-amber-soft) !important;
      border: 1px solid #f0dcb8 !important;
      color: var(--sm-amber) !important;
    }
    .btn-warning:hover { background: #fbe8c8 !important; }
    .btn-danger {
      background: var(--sm-red) !important;
      border-color: var(--sm-red) !important;
      color: #fff !important;
    }

    /* ── Filter Bar & Inputs ── */
    .filter-bar { gap: 8px !important; margin-bottom: 16px !important; }
    .filter-bar .ftab {
      border: 1px solid var(--sm-line2) !important;
      background: #fff !important;
      color: var(--sm-muted) !important;
      border-radius: 99px !important;
      padding: 7px 16px !important;
      font-weight: 700 !important;
      font-size: 13px !important;
      transition: all 0.15s;
    }
    .filter-bar .ftab:hover { border-color: var(--sm-navy) !important; color: var(--sm-navy) !important; }
    .filter-bar .ftab.on {
      background: var(--sm-navy) !important;
      border-color: var(--sm-navy) !important;
      color: #fff !important;
    }
    .form-control {
      border-radius: 10px !important;
      border: 1.5px solid var(--sm-line2) !important;
      padding: 9px 13px !important;
      font-size: 14px !important;
      color: var(--sm-ink) !important;
      background: #fff !important;
      min-height: 40px;
    }
    .form-control:focus {
      border-color: var(--sm-teal) !important;
      box-shadow: 0 0 0 3px rgba(14, 124, 107, 0.14) !important;
    }

    /* ── Tables ── */
    .tbl, .req-table, .hist {
      width: 100%;
      border-collapse: separate !important;
      border-spacing: 0 !important;
    }
    .tbl th, .req-table th, .hist th {
      background: var(--sm-bg) !important;
      color: var(--sm-muted) !important;
      font-size: 11.5px !important;
      font-weight: 800 !important;
      text-transform: uppercase !important;
      letter-spacing: 0.06em !important;
      padding: 11px 12px !important;
      border-top: 1px solid var(--sm-line) !important;
      border-bottom: 1px solid var(--sm-line) !important;
    }
    .tbl td, .req-table td, .hist td {
      padding: 12px 12px !important;
      border-bottom: 1px solid #eef2f7 !important;
      font-size: 14px !important;
      color: var(--sm-ink) !important;
    }
    .tbl tbody tr:hover td, .req-table tbody tr:hover td {
      background: #f6faf9 !important;
    }

    /* ── Badges ── */
    .badge {
      border-radius: 99px !important;
      padding: 4px 10px !important;
      font-size: 11.5px !important;
      font-weight: 800 !important;
      letter-spacing: 0.02em;
    }
    .badge-accepted { background: var(--sm-teal-soft) !important; color: var(--sm-teal-dark) !important; }
    .badge-pending  { background: var(--sm-amber-soft) !important; color: var(--sm-amber) !important; }
    .badge-rejected { background: var(--sm-red-soft) !important; color: var(--sm-red) !important; }
    .badge-info     { background: #e8f1fb !important; color: var(--sm-navy2) !important; }

    /* ── Modals & Dialogs ── */
    .modal-bg { z-index: 1050 !important; background: rgba(16, 36, 62, 0.55) !important; backdrop-filter: blur(3px); }
    .modal-box {
      border-radius: 18px !important;
      border: 1px solid var(--sm-line) !important;
      box-shadow: 0 20px 50px rgba(16, 36, 62, 0.25) !important;
      max-width: 100vw;
      min-width: 0 !important;
    }
    .modal-hd {
      border-bottom: 1px solid var(--sm-line) !important;
      padding: 16px 22px !important;
      background: var(--sm-bg) !important;
      border-radius: 18px 18px 0 0;
    }
    .modal-hd h3 {
      font-size: 18px !important;
      font-weight: 800 !important;
      color: var(--sm-navy) !important;
      margin: 0 !important;
    }
    .modal-hd .modal-close,
    .modal-close {
      background: #ffffff !important;
      border: 1.5px solid var(--sm-line2) !important;
      border-radius: 10px !important;
      color: var(--sm-navy) !important;
      width: 38px !important;
      height: 38px !important;
      min-width: 38px !important;
      min-height: 38px !important;
      font-size: 20px !important;
      font-weight: 700 !important;
      line-height: 1 !important;
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      cursor: pointer !important;
      transition: background 0.15s, border-color 0.15s, color 0.15s !important;
    }
    .modal-hd .modal-close:hover,
    .modal-close:hover {
      background: var(--sm-red-soft) !important;
      border-color: var(--sm-red) !important;
      color: var(--sm-red) !important;
    }
    .modal-body { padding: 20px 22px !important; max-width: 100vw; min-width: 0 !important; }
    .modal-body [class*="grid"] > *, .modal-body div[style*="display:flex"] > * { min-width: 0; }
    .modal-body .form-control { min-width: 0; max-width: 100%; }
    .modal-body .kv .v { min-width: 0; overflow-wrap: anywhere; }
    .creds { background: var(--sm-navy) !important; border-radius: 12px !important; }
    .empty-state {
      padding: 32px 16px !important;
      text-align: center !important;
      color: var(--sm-muted) !important;
      font-size: 14.5px !important;
    }

    @media (max-width: 768px) {
      .main-panel > .content { padding: 16px 12px 32px !important; }
      .card .card-header, .card .card-body { padding: 14px 16px !important; }
    }
  `;
  document.head.appendChild(st);
}

let _smUser = null;

async function initSmPage(active) {
  if (!localStorage.getItem(SM_TOKEN_KEY)) { window.location.href = '/login.html'; return null; }
  _wrapPageContent(renderSmShell(active));
  // .main-panel is transformed by the theme, which turns position:fixed
  // modals into panel-relative boxes clipped under the sidebar. Keep them on <body>.
  document.querySelectorAll('.modal-bg').forEach((m) => document.body.appendChild(m));
  injectSmTheme();
  try {
    const cached = JSON.parse(localStorage.getItem(SM_USER_KEY) || 'null');
    if (cached) document.getElementById('smName').textContent = cached.Name || cached.Mobile;
  } catch (e) {}
  loadThemeFonts();
  const vendor = loadVendorAssets();
  _initMobileSidebarBackdrop();

  const r = await SMAPI.get('/api/sm/me');
  if (!r || !r.success) return null;
  _smUser = r.user;
  localStorage.setItem(SM_USER_KEY, JSON.stringify(r.user));
  document.getElementById('smName').textContent = r.user.Name || r.user.Mobile;
  await vendor;
  smStartAlerts();
  return r.user;
}

// ── New-payment alerts: badge + sound + desktop notification ──
let _smBaseTitle = null;
let _smAudio = null;

function _smBeep() {
  try {
    _smAudio = _smAudio || new (window.AudioContext || window.webkitAudioContext)();
    const o = _smAudio.createOscillator();
    const g = _smAudio.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(880, _smAudio.currentTime);
    o.frequency.setValueAtTime(1175, _smAudio.currentTime + 0.12);
    g.gain.setValueAtTime(0.15, _smAudio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, _smAudio.currentTime + 0.4);
    o.connect(g); g.connect(_smAudio.destination);
    o.start(); o.stop(_smAudio.currentTime + 0.4);
  } catch (e) {}
}

function _smSetCount(n) {
  _smBaseTitle = _smBaseTitle || document.title;
  document.title = n ? `(${n}) ${_smBaseTitle}` : _smBaseTitle;
  ['smBellCount', 'smNavCount'].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = n > 99 ? '99+' : String(n);
    el.style.display = n ? '' : 'none';
  });
}

async function smPollAlerts() {
  const r = await SMAPI.get('/api/sm/notifications');
  if (!r || !r.success) return;
  _smSetCount(r.pending);
  const lastSeen = parseInt(localStorage.getItem(SM_SEEN_KEY) || '0', 10);
  if (r.latestId && r.latestId > lastSeen) {
    const fresh = r.items.filter((i) => i.RequestID > lastSeen);
    localStorage.setItem(SM_SEEN_KEY, String(r.latestId));
    if (lastSeen === 0) return; // first ever load: don't alert for the backlog
    _smBeep();
    const first = fresh[0];
    const text = fresh.length > 1
      ? `${fresh.length} new payments are waiting for verification`
      : `${first.FullName} (${first.Mobile}) paid ${smInr(first.Amount)} for ${first.PlanName}`;
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        const n = new Notification('New subscription payment', { body: text, tag: 'susu9-sm-payment' });
        n.onclick = () => { window.focus(); location.href = '/pages/sm/requests.html'; };
      } catch (e) {}
    }
    _smInlineAlert(text);
    if (typeof window.onSmNewRequests === 'function') window.onSmNewRequests(fresh);
  }
}

function _smInlineAlert(text) {
  const bar = document.createElement('div');
  bar.style.cssText = 'position:fixed;right:18px;bottom:18px;z-index:10002;max-width:350px;background:#10243e;color:#fff;border-left:4px solid #14b8a6;' +
    'box-shadow:0 12px 32px rgba(16,36,62,.32);border-radius:12px;padding:14px 16px;font-size:.88rem;cursor:pointer;';
  bar.innerHTML = `<b style="display:block;margin-bottom:3px;color:#5fd3bd;">New Payment Received</b>${smEsc(text)}<div style="color:#7ee8d6;font-weight:700;margin-top:8px;">Review request &rarr;</div>`;
  bar.onclick = () => { location.href = '/pages/sm/requests.html'; };
  document.body.appendChild(bar);
  setTimeout(() => bar.remove(), 12000);
}

function smStartAlerts() {
  smPollAlerts();
  setInterval(smPollAlerts, SM_POLL_MS);
  // Browsers only allow the permission prompt from a user gesture.
  if ('Notification' in window && Notification.permission === 'default') {
    document.addEventListener('click', function ask() {
      Notification.requestPermission().catch(() => {});
      document.removeEventListener('click', ask);
    });
  }
}

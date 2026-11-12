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
  <div class="main-header">
    <div class="logo-header" data-background-color="blue">
      <a href="/pages/sm/dashboard.html" class="logo">SUSU9 · SM</a>
      <button class="navbar-toggler sidenav-toggler ml-auto" type="button" aria-expanded="false" aria-label="Toggle navigation">
        <span class="navbar-toggler-icon"><i class="icon-menu"></i></span>
      </button>
      <button class="more" onclick="location.href='/pages/sm/requests.html'" title="Pending payments" style="position:relative;">
        <i class="fa fa-bell" style="color:white;font-size:18px;"></i>
        <span id="smBellCount" style="display:none;position:absolute;top:2px;right:0;background:#dc3545;color:#fff;border-radius:10px;font-size:10px;font-weight:700;padding:1px 5px;"></span>
      </button>
      <div class="nav-toggle"><button class="btn btn-toggle toggle-sidebar"><i class="icon-menu"></i></button></div>
    </div>
  </div>
  <div class="sidebar sidebar-style-2">
    <div class="sidebar-wrapper">
      <div class="sidebar-content">
        <div class="sidebar-user-pill">
          <div class="user-avatar"><i class="fa fa-user-circle"></i></div>
          <div class="user-details">
            <span class="user-name" id="smName">Super Manager</span>
            <span class="user-role">Super Manager</span>
          </div>
          <a href="#" onclick="smLogout();return false;" class="btn-logout" title="Logout">
            <i class="fas fa-sign-out-alt fa fa-sign-out"></i> <span>Logout</span>
          </a>
        </div>
        <ul class="nav nav-primary">
          <li class="nav-section"><h4 class="text-section">Super Manager</h4></li>
          ${item('dashboard', '/pages/sm/dashboard.html', 'fas fa-home fa fa-home', 'Dashboard')}
          ${item('requests', '/pages/sm/requests.html', 'fas fa-receipt fa fa-inbox', 'Payment Requests',
            '<span id="smNavCount" class="badge" style="display:none;background:#dc3545;color:#fff;margin-left:auto;"></span>')}
          ${item('admins', '/pages/sm/admins.html', 'fas fa-user-tie fa fa-users', 'Admins')}
          ${item('plans', '/pages/sm/plans.html', 'fas fa-tags fa fa-tags', 'Plans')}
          ${item('payment-settings', '/pages/sm/payment-settings.html', 'fas fa-qrcode fa fa-qrcode', 'QR &amp; Bank Details')}
          ${item('managers', '/pages/sm/managers.html', 'fas fa-user-shield fa fa-shield', 'Super Managers')}
        </ul>
      </div>
    </div>
  </div>`;
}

let _smUser = null;

async function initSmPage(active) {
  if (!localStorage.getItem(SM_TOKEN_KEY)) { window.location.href = '/login.html'; return null; }
  _wrapPageContent(renderSmShell(active));
  // .main-panel is transformed by the theme, which turns position:fixed
  // modals into panel-relative boxes clipped under the sidebar. Keep them on <body>.
  document.querySelectorAll('.modal-bg').forEach((m) => document.body.appendChild(m));
  if (!document.getElementById('sm-shell-css')) {
    const st = document.createElement('style');
    st.id = 'sm-shell-css';
    // Theme sidebar/header sit at z-index 1000; keep dialogs above them, and
    // let grid/flex children shrink so dialogs never overflow a phone screen.
    st.textContent = `
      .modal-bg { z-index: 1050 !important; }
      .modal-box, .modal-body { max-width: 100vw; min-width: 0 !important; }
      .modal-body [class*="grid"] > *, .modal-body div[style*="display:flex"] > * { min-width: 0; }
      .modal-body .form-control { min-width: 0; max-width: 100%; }
      .modal-body .kv .v { min-width: 0; overflow-wrap: anywhere; }`;
    document.head.appendChild(st);
  }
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
  bar.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:10002;max-width:340px;background:#fff;border-left:4px solid #128c7e;' +
    'box-shadow:0 8px 28px rgba(0,0,0,.18);border-radius:10px;padding:12px 14px;font-size:.88rem;cursor:pointer;';
  bar.innerHTML = `<b style="display:block;margin-bottom:2px;">&#128176; New payment</b>${smEsc(text)}<div style="color:#128c7e;font-weight:700;margin-top:6px;">Review &rarr;</div>`;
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

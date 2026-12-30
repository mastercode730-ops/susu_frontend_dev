// ══════════════════════════════════════════════════════════════
// api.js — Centralized API configuration and helpers
// ══════════════════════════════════════════════════════════════

// Backend API Base URL
// Deployed Hostinger VPS DEV API (susu_dev_backend): https://marketai.solutions/susu-dev-api
const DEFAULT_API_BASE = 'https://marketai.solutions/susu-dev-api';

// When running locally via local-dev-server.js on localhost:5500, use relative '' to let it proxy
const isLocalProxy = typeof window !== 'undefined' && 
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') &&
  (window.location.port === '5500');

const API_BASE = (typeof window !== 'undefined' && window.API_BASE_URL)
  ? window.API_BASE_URL
  : (isLocalProxy ? '' : DEFAULT_API_BASE);

// Helper to resolve absolute or relative API URL
function getApiUrl(endpoint) {
  if (!endpoint) return '';
  if (endpoint.startsWith('http://') || endpoint.startsWith('https://')) {
    return endpoint;
  }
  const base = API_BASE.replace(/\/+$/, '');
  const path = endpoint.startsWith('/') ? endpoint : '/' + endpoint;
  return base ? `${base}${path}` : path;
}

// Global API Object
const API = {
  // Base fetch with auth and error handling
  async fetch(url, options = {}) {
    const finalUrl = getApiUrl(url);
    const token = localStorage.getItem('susu9_token');

    const headers = {
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
      ...(options.headers || {})
    };

    const res = await fetch(finalUrl, {
      ...options,
      headers
    });

    const data = await res.json().catch(() => null);

    if (res.status === 401) {
      localStorage.removeItem('susu9_token');
      localStorage.removeItem('susu9_user');
      // Subscription expired / account blocked → explain on the login page.
      if (data && data.code) {
        try { localStorage.setItem('susu9_login_msg', JSON.stringify({ code: data.code, message: data.message })); } catch (e) {}
      }
      window.location.href = '/login.html';
      return null;
    }

    if (res.status === 403 && data && data.code === 'PLAN_LIMIT') {
      if (typeof showPlanLimitToast === 'function') {
        showPlanLimitToast(data.message);
        data._limitToastShown = true;
      }
    }

    return data;
  },

  get: (url) => API.fetch(url),

  post: (url, body) => API.fetch(url, {
    method: 'POST',
    body: JSON.stringify(body)
  }),

  put: (url, body) => API.fetch(url, {
    method: 'PUT',
    body: JSON.stringify(body)
  }),

  delete: (url) => API.fetch(url, {
    method: 'DELETE'
  })
};

// Expose on window for easy access from inline scripts
if (typeof window !== 'undefined') {
  window.API = API;
  window.API_BASE = API_BASE;
  window.getApiUrl = getApiUrl;
  window.showPlanLimitToast = showPlanLimitToast;
}

// Sleek UI/UX toast for subscription plan limits (with Upgrade CTA)
function showPlanLimitToast(message) {
  if (typeof document === 'undefined') return;
  const old = document.getElementById('susu9-plan-limit-toast');
  if (old) old.remove();
  if (!document.getElementById('susu9-plan-limit-toast-css')) {
    const st = document.createElement('style');
    st.id = 'susu9-plan-limit-toast-css';
    st.textContent = `
      @keyframes s9LimitSlide { from { opacity:0; transform:translateY(16px) scale(.97); } to { opacity:1; transform:translateY(0) scale(1); } }
      #susu9-plan-limit-toast {
        position: fixed; right: 20px; bottom: 22px; z-index: 99999; width: min(400px, calc(100vw - 28px));
        background: #10243e; color: #fff; border-radius: 14px; padding: 16px 18px;
        border: 1px solid rgba(255,255,255,.12); border-left: 4px solid #f59e0b;
        box-shadow: 0 18px 44px rgba(16,36,62,.32); font-family: "Public Sans", system-ui, -apple-system, sans-serif;
        animation: s9LimitSlide .24s ease-out;
      }
      #susu9-plan-limit-toast .plt-top { display:flex; align-items:flex-start; gap:12px; }
      #susu9-plan-limit-toast .plt-ic {
        width:36px; height:36px; border-radius:10px; background:rgba(245,158,11,.18); color:#fbbf24;
        display:grid; place-items:center; font-size:17px; flex:none;
      }
      #susu9-plan-limit-toast .plt-body { flex:1; min-width:0; }
      #susu9-plan-limit-toast .plt-title { font-weight:800; font-size:14.5px; color:#fff; margin-bottom:3px; }
      #susu9-plan-limit-toast .plt-msg { font-size:13.2px; color:#dbe6f2; line-height:1.45; }
      #susu9-plan-limit-toast .plt-x {
        background:rgba(255,255,255,.1); border:none; color:#dbe6f2; width:28px; height:28px;
        border-radius:8px; font-size:16px; cursor:pointer; display:grid; place-items:center; flex:none;
      }
      #susu9-plan-limit-toast .plt-x:hover { background:rgba(255,255,255,.2); color:#fff; }
      #susu9-plan-limit-toast .plt-actions { display:flex; justify-content:flex-end; gap:8px; margin-top:12px; }
      #susu9-plan-limit-toast .plt-btn {
        background:#0e7c6b; color:#fff; border:none; border-radius:9px; padding:7px 14px;
        font-size:13px; font-weight:700; text-decoration:none; display:inline-flex; align-items:center; gap:6px; cursor:pointer;
      }
      #susu9-plan-limit-toast .plt-btn:hover { background:#0a6355; color:#fff; text-decoration:none; }
    `;
    document.head.appendChild(st);
  }
  const el = document.createElement('div');
  el.id = 'susu9-plan-limit-toast';
  el.setAttribute('role', 'alert');
  const safe = String(message || 'Plan limit reached. Please upgrade your plan to add more.').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  el.innerHTML = `
    <div class="plt-top">
      <div class="plt-ic">&#9888;</div>
      <div class="plt-body">
        <div class="plt-title">Plan Limit Reached</div>
        <div class="plt-msg">${safe}</div>
      </div>
      <button type="button" class="plt-x" aria-label="Close">&times;</button>
    </div>
    <div class="plt-actions">
      <a class="plt-btn" href="/pages/my-subscription.html">Upgrade Plan &rarr;</a>
    </div>
  `;
  el.querySelector('.plt-x').onclick = () => el.remove();
  document.body.appendChild(el);
  clearTimeout(window.__s9PlanLimitTimer);
  window.__s9PlanLimitTimer = setTimeout(() => { if (el.parentNode) el.remove(); }, 8000);
}

// Current user helper
let currentUser = null;

async function getCurrentUser() {
  if (!currentUser) {
    const res = await API.get('/api/auth/me');
    if (res && res.success) {
      currentUser = res.user;
    } else {
      window.location.href = '/login.html';
    }
  }
  return currentUser;
}

// Logout
async function logout() {
  try {
    await API.post('/api/auth/logout', {});
  } catch (e) {
    // ignore
  }
  localStorage.removeItem('susu9_token');
  localStorage.removeItem('susu9_user');
  window.location.href = '/login.html';
}

// Format number
function formatNum(n) {
  return parseFloat(n || 0).toFixed(2);
}

// Toast notification
function showToast(msg, type = 'success') {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.style.cssText = `
    position: fixed; top: 20px; right: 20px; z-index: 10001;
    background: ${type === 'success' ? '#00c853' : '#ff5252'};
    color: ${type === 'success' ? '#0a0f0a' : '#fff'};
    padding: 12px 24px; border-radius: 8px;
    font-family: 'Noto Sans', sans-serif; font-size: 0.9rem; font-weight: 500;
    box-shadow: 0 4px 20px rgba(0,0,0,0.3);
    animation: slideIn 0.3s ease;
  `;
  toast.textContent = msg;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

// IST date helper
function getISTDate() {
  const now = new Date();
  return new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
}

function formatDate(d) {
  const date = d || getISTDate();
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

// Navigation helper
function goTo(page) {
  window.location.href = `/app/${page}`;
}

// ─── Global ESC Navigation ───────────────────────────────────────────────────
function setupEscBack(fallbackUrl) {
  document.addEventListener('keyup', function(e) {
    if (e.key !== 'Escape' && e.keyCode !== 27) return;
    const openModal = document.querySelector('.modal-bg.show, .modal.show, [class*="modal"][style*="display: flex"]');
    if (openModal) {
      openModal.classList.remove('show');
      openModal.style.display = '';
      return;
    }
    if (fallbackUrl) {
      window.location.href = fallbackUrl;
    } else {
      if (history.length > 1) history.back();
      else window.location.href = '/pages/home.html';
    }
  });
}
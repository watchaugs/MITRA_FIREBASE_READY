// Moved unchanged from public/index.html (D5 split). Loaded by index.html.
// ════════════════════════════════════════════════════════════════
// THEME SWITCHER (Step 9)
// ════════════════════════════════════════════════════════════════
/* ─────────────────────────────────────────────────────────────── */
function applyTheme(theme) {  // legacy alias
  const map = { 'milky-way': 'milkyway', aurora: 'aurora', 'deep-void': 'deepvoid' };
  applyDashTheme(map[theme] || 'milkyway');
}

// ════════════════════════════════════════════════════════════════
// SPACE THEME ENGINE — Part 1.1 (class-based on body)
// theme-milkyway | theme-aurora | theme-deepvoid
// ════════════════════════════════════════════════════════════════
function applyDashTheme(theme) {
  // Remove all space theme classes
  document.body.classList.remove('theme-milkyway', 'theme-aurora', 'theme-deepvoid');

  if (theme === 'aurora')   document.body.classList.add('theme-aurora');
  else if (theme === 'deepvoid') document.body.classList.add('theme-deepvoid');
  else                      document.body.classList.add('theme-milkyway');

  // Also keep data-theme in sync for legacy CSS
  const legacyMap = { milkyway: 'milky-way', aurora: 'aurora', deepvoid: 'deep-void' };
  document.documentElement.setAttribute('data-theme', legacyMap[theme] || 'milky-way');
  const starsEl = document.querySelector('.stars-bg');
  if (starsEl) starsEl.setAttribute('data-theme', legacyMap[theme] || 'milky-way');

  localStorage.setItem('mitra_theme', theme);

  // Update theme card active states in #page-settings
  ['milkyway','aurora','deepvoid'].forEach(t => {
    const card = document.getElementById('theme-' + t + '-card');
    if (!card) return;
    const lbl = card.querySelector('.theme-active-label');
    card.classList.toggle('active', t === theme);
    if (lbl) lbl.style.display = t === theme ? 'block' : 'none';
  });

  showToast && showToast('✨ Theme applied: ' + { milkyway:'Milky Way', aurora:'Aurora', deepvoid:'Deep Void' }[theme]);
}

// Apply on page load — FIX: body class applied immediately, element queries deferred to DOMContentLoaded
(function() {
  const saved = localStorage.getItem('mitra_theme') || 'milkyway';
  const normalise = { 'milky-way': 'milkyway', 'deep-void': 'deepvoid' };
  const theme = normalise[saved] || saved;
  // Safe to apply to body/documentElement immediately — no element queries
  if (theme === 'aurora')   document.body.classList.add('theme-aurora');
  else if (theme === 'deepvoid') document.body.classList.add('theme-deepvoid');
  else                      document.body.classList.add('theme-milkyway');
  const legacyMap = { milkyway: 'milky-way', aurora: 'aurora', deepvoid: 'deep-void' };
  document.documentElement.setAttribute('data-theme', legacyMap[theme] || 'milky-way');
})();
// Defer element queries until DOM is ready
document.addEventListener('DOMContentLoaded', function() {
  const saved = localStorage.getItem('mitra_theme') || 'milkyway';
  const normalise = { 'milky-way': 'milkyway', 'deep-void': 'deepvoid' };
  const theme = normalise[saved] || saved;
  const legacyMap = { milkyway: 'milky-way', aurora: 'aurora', deepvoid: 'deep-void' };
  const sel = document.getElementById('theme-select');
  if (sel) sel.value = legacyMap[theme] || 'milky-way';
  // Apply full theme (including card active states)
  typeof applyDashTheme === 'function' && applyDashTheme(theme);
}, { once: true });

// ═══════════════════════════════════════════════════════════════════════════
// AUTO-EXTRACT USERID FROM JWT TOKEN (if not already stored)
// ═══════════════════════════════════════════════════════════════════════════

(function() {
  const userId = localStorage.getItem('userId');
  const token = localStorage.getItem('mitra_token');
  
  if (!userId && token) {
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      if (payload.id) {
        localStorage.setItem('userId', payload.id);
        console.log('✅ userId extracted from token:', payload.id);
      }
    } catch (err) {
      console.warn('⚠️ Failed to extract userId from token');
    }
  }
})();

// ════════════════════════════════════════════════════════════════
// AUTH HEADERS HELPER (Step 11)
// ════════════════════════════════════════════════════════════════
function authHeaders() {
  const token = localStorage.getItem('mitra_token') || localStorage.getItem('mitra_token') || '';
  return token ? { 'Authorization': 'Bearer ' + token } : {};
}

// ════════════════════════════════════════════════════════════════
// ENHANCED showToast — Step 11 error variant
// ════════════════════════════════════════════════════════════════
function showToastError(msg) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.innerText = msg;
  t.className = 'toast toast-error';
  t.style.opacity = 1;
  setTimeout(() => { t.style.opacity = 0; t.className = 'toast'; }, 4000);
}

// ════════════════════════════════════════════════════════════════
// SAFE FETCH WRAPPER — Step 11
// Wraps all fetch calls with try/catch + res.ok check
// ════════════════════════════════════════════════════════════════
// Pass { silent: true } for background/startup loads that already have their own
// empty-state fallback — a transient miss shouldn't throw a scary red toast at
// the user. User-initiated actions (save/delete/publish) omit it, so they DO
// toast on failure.
async function safeFetch(url, opts = {}) {
  const { silent = false, ...fetchOpts } = opts;
  try {
    // D5: one request path for the dashboard. MitraAPI.api (api-client.js)
    // adds the sign-in token and, when it has expired, renews it with the
    // refresh token and retries once — so the 7-day sign-in holds instead of
    // ending when the 8-hour token runs out.
    const send = (window.MitraAPI && window.MitraAPI.api)
      || ((u, i) => fetch(u, { ...i, headers: { ...authHeaders(), ...(i.headers || {}) } }));
    const res = await send(url, { ...fetchOpts, headers: { 'Content-Type': 'application/json', ...authHeaders(), ...(fetchOpts.headers || {}) } });
    if (res.status === 401) {
      // FIX: session expiry handling
      showSessionExpired();
      return null;
    }
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      if (!silent) showToastError('Error: ' + (err.error || 'Backend synchronization failed.'));
      else console.warn('[safeFetch] silent miss', url, res.status);
      return null;
    }
    return await res.json();
  } catch (e) {
    if (!silent) showToastError('Error: Backend synchronization failed.');
    console.error('[safeFetch]', url, e);
    return null;
  }
}

function showSessionExpired() {
  // Once only, even when several requests fail together.
  if (window.__mitraSessionEnding) return;
  window.__mitraSessionEnding = true;
  setTimeout(() => { window.__mitraSessionEnding = false; }, 5000);
  const banner = document.getElementById('session-expired-banner');
  if (banner) { banner.style.display = 'block'; }
  setTimeout(() => {
    localStorage.removeItem('mitra_token');
    localStorage.removeItem('mitra_token');
    showLoginScreen();
  }, 2000);
}

function showLoginScreen() {
  // 1. Show the login overlay
  const overlay = document.getElementById('mitra-login-overlay');
  if (overlay) overlay.classList.remove('hidden');

  // 2. FORCE the dashboard to stay hidden
  const dashboard = document.getElementById('mitra-dashboard-main'); 
  if (dashboard) dashboard.style.display = 'none';
}

// Everything that happens once the server has issued a token (password-only or password + code)
function completeLogin(data) {
  localStorage.setItem('mitra_token', data.token || data.access_token || '');
  if (data.refresh_token) localStorage.setItem('mitra_refresh_token', data.refresh_token);
  const userRole = (data.user && data.user.role) ? data.user.role : 'viewer';
  // Exact permissions saved in Users → Edit win; otherwise the role preset.
  let myPerms = (data.user && Array.isArray(data.user.ui_permissions)) ? data.user.ui_permissions
              : ((typeof ROLE_PRESETS !== 'undefined' && ROLE_PRESETS[userRole]) ? ROLE_PRESETS[userRole] : []);
  localStorage.setItem('mitra_permissions', JSON.stringify(myPerms));
  localStorage.setItem('mitra_role', userRole);
  if (data.user && data.user.id) localStorage.setItem('userId', data.user.id);
  const overlay = document.getElementById('mitra-login-overlay');
  if (overlay) overlay.classList.add('hidden');
  const expireBanner = document.getElementById('session-expired-banner');
  if (expireBanner) expireBanner.style.display = 'none';
  const dashboard = document.getElementById('mitra-dashboard-main');
  if (dashboard) dashboard.style.display = 'flex';
  if (typeof enforceRolePermissions === 'function') enforceRolePermissions();
  updateUserUI();
  if (typeof loadHomeDashboard === 'function') loadHomeDashboard();
  if (typeof refreshArAssetList === 'function') refreshArAssetList();
}

async function verifyLoginCode() {
  const code = (document.getElementById('login-mfa-code').value || '').trim();
  const errEl = document.getElementById('login-error');
  const btn = document.getElementById('login-mfa-btn');
  errEl.classList.remove('visible');
  if (!/^\d{6}$/.test(code)) { errEl.textContent = 'Enter the 6-digit code from your email.'; errEl.classList.add('visible'); return; }
  btn.disabled = true; btn.textContent = 'Checking…';
  try {
    const res = await fetch('/api/auth/verify-mfa', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ challenge_id: window._mfaChallenge, code }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      errEl.textContent = data.error || 'Incorrect code.';
      errEl.classList.add('visible');
      if (res.status === 429 || /expired/i.test(data.error || '')) cancelLoginCode();
      return;
    }
    completeLogin(data);
    cancelLoginCode(true);
    // Ad-consent is an APP-side flow for student end-users, not the admin
    // dashboard (users here are management/developers). Do not run it.
  } catch (e) {
    errEl.textContent = 'Connection error. Check your network and try again.';
    errEl.classList.add('visible');
  } finally {
    btn.disabled = false; btn.textContent = 'Verify code →';
  }
}
function cancelLoginCode(keepError) {
  window._mfaChallenge = null;
  const step = document.getElementById('login-mfa-step'); if (step) step.style.display = 'none';
  const code = document.getElementById('login-mfa-code'); if (code) code.value = '';
  const btn = document.getElementById('login-btn'); if (btn) btn.style.display = '';
  if (!keepError) document.getElementById('login-pass')?.focus();
}

async function doLogin() {
  const email = document.getElementById('login-email').value.trim();
  const pass  = document.getElementById('login-pass').value;
  const errEl = document.getElementById('login-error');
  const btn   = document.getElementById('login-btn');
  
  errEl.classList.remove('visible');
  if (!email || !pass) {
    errEl.textContent = 'Please enter your email and password.';
    errEl.classList.add('visible');
    return false; // <-- Added false for wrapper logic
  }
  
  btn.disabled = true;
  btn.textContent = 'Signing in…';
  
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: pass })
    });
    const data = await res.json();
    
    if (!res.ok) {
      errEl.textContent = data.error || 'Invalid credentials. Please try again.';
      errEl.classList.add('visible');
      btn.disabled = false;
      btn.textContent = 'Sign In →';
      return false; // <-- Added false for wrapper logic
    }
    
    // Second step: the account needs the emailed code
    if (data.mfa_required) {
      window._mfaChallenge = data.challenge_id;
      document.getElementById('login-mfa-hint').textContent = `We emailed a 6-digit code to ${data.email_hint || 'your address'}. It expires in 10 minutes.`;
      document.getElementById('login-mfa-step').style.display = 'block';
      btn.style.display = 'none';
      document.getElementById('login-mfa-code').focus();
      btn.disabled = false;
      btn.textContent = 'Sign In →';
      return false;
    }

    completeLogin(data);
    btn.disabled = false;
    btn.textContent = 'Sign In →';

    // 4. Return true so the Ad Consent Wrapper knows you succeeded
    return true; 
    
  } catch(e) {
    errEl.textContent = 'Connection error. Check your network and try again.';
    errEl.classList.add('visible');
    btn.disabled = false;
    btn.textContent = 'Sign In →';
    return false;
  }
}

// ── On page load: check auth token (Strict Bouncer) ─────────────────────────
document.addEventListener('DOMContentLoaded', async function mitraAuthInit() {
  const token = localStorage.getItem('mitra_token');

  // No token at all — show login immediately
  if (!token) { showLoginScreen(); return; }

  // Token exists — verify it is still valid with the server
  try {
    const res = await fetch('/api/auth/me', {
      headers: { 'Authorization': 'Bearer ' + token }
    });
    
    if (res.ok) {
      // Valid — hide login AND un-hide the dashboard
      const overlay = document.getElementById('mitra-login-overlay');
      if (overlay) overlay.classList.add('hidden');
      
      const dashboard = document.getElementById('mitra-dashboard-main'); 
      if (dashboard) dashboard.style.display = 'flex';

      // 👇 RBAC: Hide restricted sidebar & topbar buttons on every page refresh 👇
      if (typeof enforceRolePermissions === 'function') enforceRolePermissions();
      updateUserUI();
      
    } else {
      // Expired or revoked — clear everything and show login
      localStorage.removeItem('mitra_token');
      localStorage.removeItem('mitra_refresh_token');
      localStorage.removeItem('mitra_user');
      showLoginScreen();
    }
  } catch (e) {
    // Network error — show login to be safe
    localStorage.removeItem('mitra_token');
    showLoginScreen();
  }
});

// ════════════════════════════════════════════════════════════════
// NOTIFICATIONS ENGINE (Step 3)
// ════════════════════════════════════════════════════════════════
let notifFiltersData = { states: [], classes: [], subjects: [], topics: [], quizzes: [] };
let notifHistoryCurrentPage = 1;

async function initNotificationsPage() {
  await refreshNotifFilters();
  dispatchDueNotifications(false);
  loadNotifKpis();
  loadNotifHistory();
  loadNotifRecent();
}

// Re-read topics / quizzes on every visit, so content added since shows up.
async function refreshNotifFilters() {
  const data = await safeFetch('/api/notifications/filters');
  if (data) {
    notifFiltersData = { states: [], classes: [], subjects: [], topics: [], quizzes: [], ...data };
    populateNotifDropdowns(notifFiltersData);
  }
}
function _notifFill(id, items, val, text, firstLabel) {
  const el = document.getElementById(id);
  if (!el) return;
  const keep = el.value;
  while (el.options.length > 1) el.remove(1);           // keep the "All …" option, avoid duplicates
  if (firstLabel && el.options[0]) el.options[0].textContent = firstLabel;
  (items || []).forEach(x => el.add(new Option(text(x), val(x))));
  if (keep && [...el.options].some(o => o.value === keep)) el.value = keep;
}
function populateNotifDropdowns(data) {
  const name = x => (typeof x === 'string' ? x : x.name);
  _notifFill('notif-state',     data.states,  name, name);
  _notifFill('nh-filter-state', data.states,  name, name);
  _notifFill('notif-class',     data.classes, name, name);
  filterNotifContent();
}
// AR Topic and Quiz lists follow the chosen State + Class (blank = all).
let notifShown = { topics: [], quizzes: [] };
function filterNotifContent() {
  const state = document.getElementById('notif-state')?.value || '';
  const ck = _clsKey(document.getElementById('notif-class')?.value || '');
  const ctx = { stateCode: '', stateName: state };
  const ok = x => (!state || _currStateAllows(x.states, ctx)) && (!ck || !x.class_name || _clsKey(x.class_name) === ck);
  notifShown = { topics: (notifFiltersData.topics || []).filter(ok), quizzes: (notifFiltersData.quizzes || []).filter(ok) };
  const where = [state, document.getElementById('notif-class')?.value].filter(Boolean).join(' · ');
  _notifFill('notif-topic', notifShown.topics, t => t.id, t => t.name,
    notifShown.topics.length ? `No Topic Filter (${notifShown.topics.length})` : `No topics${where ? ' for ' + where : ''} yet`);
  _notifFill('notif-quiz', notifShown.quizzes, q => q.id, q => q.name,
    notifShown.quizzes.length ? `No Quiz Filter (${notifShown.quizzes.length})` : `No live quizzes${where ? ' for ' + where : ''} yet`);
  if (document.getElementById('notif-dl-type')?.value) onDeepLinkTypeChange();
}

function updateFcmTopicPreview() {
  // Same naming as the server and the app: mitra_<state>[_<class>], lower-case, spaces → _
  const slug = v => String(v || '').trim().toLowerCase().replace(/\s+/g, '_');
  const state = document.getElementById('notif-state')?.value || '';
  const cls   = document.getElementById('notif-class')?.value || '';
  const el = document.getElementById('notif-fcm-topic-preview');
  if (!el) return;
  if (cls && !state) { el.innerHTML = '<span style="color:var(--yellow)">⚠️ Pick a state to target a class — the app listens per state + class.</span>'; return; }
  const topic = '/topics/mitra_' + (state ? slug(state) + (cls ? '_' + slug(cls) : '') : 'all');
  el.innerHTML = 'FCM Topic: <code style="color:var(--accent)">' + topic + '</code>';
}

function onNotifTopicChange() {
  updateFcmTopicPreview();
  const topicSel = document.getElementById('notif-topic');
  const dlType   = document.getElementById('notif-dl-type');
  if (topicSel?.value && dlType) { dlType.value = 'ar_topic'; onDeepLinkTypeChange(); }
}

function onDeepLinkTypeChange() {
  const type  = document.getElementById('notif-dl-type')?.value;
  const idSel = document.getElementById('notif-dl-id');
  if (!idSel) return;
  idSel.innerHTML = '<option value="">— select —</option>';
  if (type === 'ar_topic') {
    notifShown.topics.forEach(t => { const o = new Option(t.name, t.id); idSel.appendChild(o); });
  } else if (type === 'quiz') {
    notifShown.quizzes.forEach(q => { const o = new Option(q.name, q.id); idSel.appendChild(o); });
  }
  // Topic picked above → open that topic.
  const pick = type === 'ar_topic' ? document.getElementById('notif-topic')?.value
             : type === 'quiz' ? document.getElementById('notif-quiz')?.value : '';
  if (pick && [...idSel.options].some(o => o.value === pick)) idSel.value = pick;
  const dlPrev = document.getElementById('notif-preview-deeplink');
  if (dlPrev) dlPrev.style.display = type ? 'block' : 'none';
  updateNotifPreview(); // re-sync expanded + in-app previews with the deep-link state
}

function toggleSchedulePicker(show) {
  const el = document.getElementById('notif-schedule-picker');
  if (el) el.style.display = show ? 'block' : 'none';
  const lbl = document.getElementById('notif-send-label');
  if (lbl) lbl.textContent = show ? 'Schedule Notification' : 'Send Notification';
}

function updateNotifPreview() {
  const title = document.getElementById('notif-title')?.value || 'Notification Title';
  const body  = document.getElementById('notif-body')?.value  || 'Your notification body appears here...';
  const emoji = document.getElementById('notif-emoji')?.value || '';
  const color = document.getElementById('notif-color')?.value || '#6366f1';
  const banner = document.getElementById('notif-image')?.value?.trim() || '';

  const el1 = document.getElementById('notif-preview-title');
  const el2 = document.getElementById('notif-preview-body');
  // Emoji prefixes the title, as Android shows the badge inline.
  if (el1) el1.textContent = (emoji ? emoji + '  ' : '') + title;
  if (el2) el2.textContent = body;

  // Accent colour tints the notification icon + app-name (matches Android).
  const icon = document.getElementById('notif-preview-icon');
  if (icon) { icon.style.background = color; icon.textContent = emoji || '📚'; }
  const dot = document.getElementById('notif-preview-accentdot');
  if (dot) dot.style.background = color;
  const appname = document.getElementById('notif-preview-appname');
  if (appname) appname.style.color = color;

  const safeBanner = banner.replace(/"/g, '');

  // Is a deep link selected? (mirror the collapsed deep-link chip to the others)
  const dlOn = document.getElementById('notif-preview-deeplink')?.style.display !== 'none';

  // ── Expanded preview — ALWAYS visible; banner is optional on top ──
  const expWrap   = document.getElementById('notif-preview-expanded-wrap');
  const bannerEl  = document.getElementById('notif-preview-banner');
  const expIcon   = document.getElementById('notif-preview-exp-icon');
  const expDot    = document.getElementById('notif-preview-exp-dot');
  const expApp    = document.getElementById('notif-preview-exp-appname');
  const expTitle  = document.getElementById('notif-preview-exp-title');
  const expBody   = document.getElementById('notif-preview-exp-body');
  const expLink   = document.getElementById('notif-preview-exp-deeplink');
  if (expWrap) expWrap.style.display = 'block';
  if (expIcon)  { expIcon.style.background = color; expIcon.textContent = emoji || '📚'; }
  if (expDot)   expDot.style.background = color;
  if (expApp)   expApp.style.color = color;
  if (expTitle) expTitle.textContent = (emoji ? emoji + '  ' : '') + title;
  if (expBody)  expBody.textContent = body;
  if (expLink)  expLink.style.display = dlOn ? 'inline-block' : 'none';
  if (bannerEl) {
    if (banner) {
      bannerEl.style.display = 'block';
      bannerEl.style.backgroundImage = `url("${safeBanner}")`;
    } else {
      bannerEl.style.display = 'none';
    }
  }

  // ── In-app card — accent tints the sidebar, emoji badge AND the title ──
  const cardTitle   = document.getElementById('notif-preview-card-title');
  const cardBody    = document.getElementById('notif-preview-card-bodytext');
  const cardEmoji   = document.getElementById('notif-preview-card-emoji');
  const cardBodyBox = document.getElementById('notif-preview-card-body');
  const cardBanner  = document.getElementById('notif-preview-card-banner');
  if (cardTitle) { cardTitle.textContent = title; cardTitle.style.color = color; }
  if (cardBody)  cardBody.textContent = body;
  if (cardEmoji) cardEmoji.textContent = emoji || '📚';
  if (cardBodyBox) cardBodyBox.style.borderLeftColor = color;
  if (cardBanner) {
    if (banner) {
      cardBanner.style.display = 'block';
      cardBanner.style.backgroundImage = `url("${safeBanner}")`;
    } else {
      cardBanner.style.display = 'none';
    }
  }
}

// ── Translated notifications (English-first) ─────────────────────────────────
// Picking a Target State whose language isn't English offers the notification
// in that language. The operator checks it through the back-translation into
// English, can edit it, and chooses how it goes out (both / that language / English).
const _notifTr = { lang: null, state: '', src: null, res: null, mode: 'both', busy: false };
function _notifLangFor(state) {
  if (!state || typeof _AR_STATE_LANG === 'undefined') return null;
  const name = (typeof _arStateName === 'function' ? _arStateName(state) : state).toLowerCase();
  const l = _AR_STATE_LANG[name];
  return l && l !== 'en' ? l : null;
}
function _notifLangName(l) { return (typeof langLabel === 'function' && langLabel(l)) || String(l || '').toUpperCase(); }
function _notifSrc() {
  return { title: document.getElementById('notif-title')?.value?.trim() || '', body: document.getElementById('notif-body')?.value?.trim() || '' };
}
function _notifTrStale() {
  const s = _notifSrc();
  return !!(_notifTr.src && (s.title !== _notifTr.src.title || s.body !== _notifTr.src.body));
}
function _notifTrReset() {
  Object.assign(_notifTr, { lang: null, state: '', src: null, res: null, mode: 'both', busy: false });
  const p = document.getElementById('notif-tr-panel');
  if (p) { p.style.display = 'none'; p.innerHTML = ''; }
}
function notifStateChanged() {
  const state = document.getElementById('notif-state')?.value || '';
  const lang = _notifLangFor(state);
  if (lang !== _notifTr.lang) { _notifTr.src = null; _notifTr.res = null; _notifTr.mode = 'both'; }
  _notifTr.lang = lang; _notifTr.state = state;
  if (!window._notifTrWired) {            // mark the translation out of date when the English changes
    ['notif-title', 'notif-body'].forEach(id => document.getElementById(id)?.addEventListener('input', () => { if (_notifTr.res) _notifTrRender(); }));
    window._notifTrWired = true;
  }
  _notifTrRender();
  const s = _notifSrc();
  if (lang && s.title && s.body && !_notifTr.res) notifTranslate();
}
function _notifTrRender() {
  const p = document.getElementById('notif-tr-panel');
  if (!p) return;
  if (!_notifTr.lang) { p.style.display = 'none'; p.innerHTML = ''; return; }
  const L = escHtml(_notifLangName(_notifTr.lang)), r = _notifTr.res, stale = _notifTrStale();
  const c = (r && r.checks) || {};
  const ok = (b, t) => `<span style="color:${b ? '#10b981' : '#ef4444'};white-space:nowrap">${b ? '✓' : '✗'} ${t}</span>`;
  const radio = (v, t) => `<label style="display:flex;gap:6px;align-items:center;font-size:12px;cursor:pointer"><input type="radio" name="notif-tr-mode" value="${v}" ${_notifTr.mode === v ? 'checked' : ''} onchange="_notifTr.mode=this.value"> ${t}</label>`;
  p.style.display = 'block';
  p.innerHTML = `<div style="background:rgba(16,185,129,.06);border:1px solid rgba(16,185,129,.3);border-radius:10px;padding:12px;margin:10px 0">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
      <div style="font-size:12px;font-weight:700;color:#10b981">🌐 ${escHtml(_notifTr.state)} reads ${L}</div>
      <button class="btn btn-s btn-sm" onclick="notifTranslate()" ${_notifTr.busy ? 'disabled' : ''}>${_notifTr.busy ? '⏳ Translating…' : (r ? '↻ Translate again' : '🌐 Translate to ' + L)}</button>
    </div>
    ${!r ? `<div style="font-size:12px;color:var(--text3)">${_notifTr.busy ? 'About 10–20 seconds…' : 'Write the English title and body, then translate. You check it through the English back-translation.'}</div>` : `
    ${stale ? '<div style="font-size:12px;color:#f59e0b;margin-bottom:6px">⚠️ The English changed after this translation — translate again before sending.</div>' : ''}
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
      <div><div class="lbl">${L} — what students read (you can edit)</div>
        <input class="inp" id="notif-tr-title" value="${escHtml(r.title)}" style="margin-bottom:6px" oninput="_notifTr.res.title=this.value;_notifTr.res.edited=true">
        <textarea class="inp" id="notif-tr-body" rows="3" style="resize:vertical" oninput="_notifTr.res.body=this.value;_notifTr.res.edited=true">${escHtml(r.body)}</textarea></div>
      <div><div class="lbl">Back to English — check the meaning</div>
        <div style="font-size:12px;font-weight:600;margin-bottom:6px">${escHtml(r.back_title)}</div>
        <div style="font-size:12px;line-height:1.5">${escHtml(r.back_body)}</div>
        <div style="font-size:11px;margin-top:8px;display:flex;gap:10px;flex-wrap:wrap">${ok(c.script_ok, 'Right script')} ${ok(c.numbers_ok, 'Numbers kept')}
          <span style="color:${(c.match || 0) >= 0.6 ? '#10b981' : '#f59e0b'}">Meaning match ${Math.round((c.match || 0) * 100)}%</span></div>
        ${r.edited ? '<button class="btn btn-s btn-sm" style="margin-top:6px" onclick="notifTranslate(true)">↻ Check my edit</button>' : ''}</div>
    </div>
    <div style="display:flex;gap:16px;flex-wrap:wrap;margin-top:10px">
      ${radio('both', `Send both — ${L} first, English below`)}${radio('local', `${L} only`)}${radio('en', 'English only')}
    </div>`}
  </div>`;
}
async function notifTranslate(checkEdit) {
  const s = _notifSrc();
  if (!_notifTr.lang) return;
  if (!s.title || !s.body) return showToast('Write the English title and body first');
  _notifTr.busy = true; _notifTrRender();
  const req = { title: s.title, body: s.body, lang: _notifTr.lang };
  if (checkEdit && _notifTr.res) req.translated = { title: _notifTr.res.title, body: _notifTr.res.body };
  const d = await safeFetch('/api/notifications/translate', { method: 'POST', body: JSON.stringify(req) });
  _notifTr.busy = false;
  if (d && d.title) { _notifTr.res = d; _notifTr.src = s; }
  _notifTrRender();
}
// What actually goes out, from the English text and the panel's choice (null = stop).
function _notifOutgoing(title, body) {
  const t = _notifTr;
  if (!t.lang || t.mode === 'en') return { title, body, lang: 'en' };
  const L = _notifLangName(t.lang);
  if (!t.res) return confirm(`No ${L} translation yet. Send in English only?`) ? { title, body, lang: 'en' } : null;
  if (_notifTrStale()) { showToast('⚠️ The English changed — press ↻ Translate again first'); return null; }
  const c = t.res.checks || {};
  if ((c.script_ok === false || c.numbers_ok === false) && !confirm(`The ${L} text failed a check (script or numbers). Send it anyway?`)) return null;
  const trTitle = (t.res.title || '').trim(), trBody = (t.res.body || '').trim();
  if (!trTitle || !trBody) { showToast(`The ${L} title or body is empty`); return null; }
  return t.mode === 'local'
    ? { title: trTitle, body: trBody, lang: t.lang }
    : { title: trTitle, body: trBody + '\n\n' + body, lang: t.lang };
}

async function sendNotification() {
  const title = document.getElementById('notif-title')?.value?.trim();
  const body  = document.getElementById('notif-body')?.value?.trim();
  if (!title || !body) { showToast('Title and body are required'); return; }

  const isScheduled = document.querySelector('input[name="notif-delivery"]:checked')?.value === 'schedule';
  const scheduledAt = document.getElementById('notif-schedule-time')?.value;
  if (isScheduled && !scheduledAt) { showToast('Please select a scheduled date/time'); return; }

  const out = _notifOutgoing(title, body);
  if (!out) return;
  const payload = {
    title: out.title, body: out.body, lang: out.lang, title_en: title, body_en: body,
    target_state  : document.getElementById('notif-state')?.value || null,
    target_class  : document.getElementById('notif-class')?.value || null,
    target_ar_topic: document.getElementById('notif-topic')?.value || null,
    target_quiz   : document.getElementById('notif-quiz')?.value || null,
    deep_link_type: document.getElementById('notif-dl-type')?.value || null,
    deep_link_id  : document.getElementById('notif-dl-id')?.value || null,
    color         : document.getElementById('notif-color')?.value || null,
    image_url     : document.getElementById('notif-image')?.value?.trim() || null,
    emoji         : document.getElementById('notif-emoji')?.value?.trim() || null,
    // The picker gives India time with no zone; send an exact instant so the
    // server (which runs in UTC) doesn't read it 5 h 30 min late.
    scheduled_at  : isScheduled ? new Date(scheduledAt).toISOString() : undefined
  };

  const endpoint = isScheduled ? '/api/notifications/schedule' : '/api/notifications/send';
  const data = await safeFetch(endpoint, { method: 'POST', body: JSON.stringify(payload) });
  if (data?.success) {
    showToast(isScheduled ? '⏰ Scheduled — it goes out the first time the dashboard is opened after that time (or press 📤 Send due now)' : ('🚀 ' + (data.message || 'Notification sent')));
    clearNotifForm();
    loadNotifHistory();
    loadNotifKpis();
  }
}

function clearNotifForm() {
  ['notif-title','notif-body','notif-schedule-time','notif-image','notif-emoji'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  ['notif-state','notif-class','notif-topic','notif-quiz','notif-dl-type','notif-dl-id'].forEach(id => {
    const el = document.getElementById(id); if (el) el.selectedIndex = 0;
  });
  document.getElementById('notif-title-count').textContent = '0/65';
  document.getElementById('notif-body-count').textContent  = '0/240';
  toggleSchedulePicker(false);
  updateNotifPreview();
  updateFcmTopicPreview();
  _notifTrReset();
}

async function loadNotifKpis() {
  const data = await safeFetch('/api/notifications/analytics');
  if (!data?.kpi) return;
  const k = data.kpi;
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  set('nk-sent',      k.total_sent || 0);
  set('nk-delivered', k.total_delivered || 0);
  set('nk-pending',   k.pending || 0);
  set('nk-failed',    k.failed || 0);
}

async function loadNotifRecent() {
  const data = await safeFetch('/api/notifications/history?limit=5');
  const el = document.getElementById('notif-recent-list');
  if (!el) return;
  if (!data?.data?.length) { el.innerHTML = '<div style="color:var(--text3);padding:16px;text-align:center">No recent notifications</div>'; return; }
  el.innerHTML = data.data.map(n => {
    const statusColor = n.status === 'sent' ? '#6ee7b7' : n.status === 'scheduled' ? '#fbbf24' : '#94a3b8';
    return `<div style="display:flex;align-items:center;justify-content:space-between;padding:8px;border-radius:8px;background:var(--bg3);margin-bottom:6px;gap:8px">
      <div style="flex:1;min-width:0"><div style="font-size:11px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escHtml(n.title)}</div>
      <div style="font-size:10px;color:var(--text3)">${escHtml(n.target_state || 'All States')}</div></div>
      <div style="text-align:right;flex-shrink:0">
        <div style="font-size:10px;color:${statusColor}">${n.status}</div>
        <div style="font-size:10px;color:var(--text2)">${n.sent_at ? new Date(n.sent_at).toLocaleDateString('en-IN') : (n.scheduled_at ? '⏰ ' + new Date(n.scheduled_at).toLocaleDateString('en-IN') : '')}</div>
      </div>
    </div>`;
  }).join('');
}

async function loadNotifHistory() {
  const status  = document.getElementById('nh-filter-status')?.value || '';
  const state   = document.getElementById('nh-filter-state')?.value  || '';
  const from    = document.getElementById('nh-filter-from')?.value   || '';
  const params  = new URLSearchParams({ page: notifHistoryCurrentPage, limit: 20 });
  if (status) params.set('status', status);
  if (state)  params.set('state', state);
  if (from)   params.set('date_from', from);

  const data = await safeFetch('/api/notifications/history?' + params.toString());
  const tbody = document.getElementById('notif-history-tbody');
  if (!tbody) return;
  if (!data?.data?.length) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:20px;color:var(--text3)">No notifications found</td></tr>';
    document.getElementById('nh-page-info').textContent = '0 records';
    return;
  }
  tbody.innerHTML = data.data.map(n => {
    const statusBadge = {sent:'tag tag-g',scheduled:'tag tag-b',cancelled:'tag tag-r',failed:'tag tag-r'}[n.status] || 'tag';
    const dl = n.deep_link_type ? `<span class="tag tag-b" style="font-size:9px">${escHtml(n.deep_link_type)}</span>` : '—';
    const target = escHtml([n.target_state||'All', n.target_class||''].filter(Boolean).join(' · '));
    const ts = n.sent_at ? new Date(n.sent_at).toLocaleString('en-IN') : (n.scheduled_at ? '⏰ '+new Date(n.scheduled_at).toLocaleString('en-IN') : '—');
    const cancelBtn = n.status === 'scheduled' ? `<button class="btn btn-s" style="font-size:10px;padding:3px 8px" onclick="cancelNotif('${jsq(n.id)}')">Cancel</button>` : '';
    return `<tr>
      <td style="max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="Sent as: ${escHtml(n.sent_title || n.title)}">${escHtml(n.title)}${n.lang && n.lang !== 'en' ? ` <span class="tag tag-b" style="font-size:9px">${escHtml(String(n.lang).toUpperCase())}</span>` : ''}</td>
      <td>${target}</td>
      <td>${dl}</td>
      <td><span class="${statusBadge}" ${n.error ? `title="${escHtml(n.error)}"` : ''}>${escHtml(n.status)}</span></td>
      <td style="white-space:nowrap">${ts}</td>
      <td>${escHtml(n.sent_by_name || '—')}</td>
      <td>${cancelBtn}</td>
    </tr>`;
  }).join('');
  document.getElementById('nh-page-info').textContent =
    `Page ${data.page} · ${data.total} total records`;
}

function notifHistoryPage(dir) {
  notifHistoryCurrentPage = Math.max(1, notifHistoryCurrentPage + dir);
  loadNotifHistory();
}

async function cancelNotif(id) {
  if (!confirm('Cancel this scheduled notification?')) return;
  const data = await safeFetch('/api/notifications/' + encodeURIComponent(id) + '/cancel', { method: 'DELETE' });
  if (data?.success) { showToast('Notification cancelled'); loadNotifHistory(); loadNotifKpis(); }
}

// ════════════════════════════════════════════════════════════════
// LEGAL & COMPLIANCE (Step 10)
// ════════════════════════════════════════════════════════════════
let auditLogCurrentPage = 1;

async function initLegalPage() {
  const summary = await safeFetch('/api/compliance/reports/summary');
  if (summary) {
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v ?? '—'; };
    set('lk-events', summary.audit_events_recent);
    set('lk-purged', summary.purged);
    set('lk-mfa', summary.mfa_enabled_users);
  }
  loadMfaExemptions();
  const ap = await safeFetch('/api/compliance/auto-purge-status');
  if (ap) { const tog = document.getElementById('auto-purge-toggle'); if (tog) tog.checked = !!(ap.auto_purge_enabled ?? ap.enabled); }
}

// Accounts that are never asked for a sign-in code ("Require" puts one back).
async function loadMfaExemptions() {
  const box = document.getElementById('mfa-exempt-list');
  if (!box) return;
  const d = await safeFetch('/api/compliance/mfa-exemptions', { silent: true });
  const rows = (d && d.data) || [];
  const esc = (s) => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  box.innerHTML = rows.length
    ? rows.map(u => `<span style="display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border:1px solid var(--border);border-radius:999px">${esc(u.email || u.id)}<button class="btn btn-s btn-sm" style="padding:0 6px;font-size:10px" onclick="enforceMfa(true, '${esc(u.id)}')">Require</button></span>`).join('')
    : 'None';
}

async function hardDeleteUser() {
  const userId = document.getElementById('purge-user-id')?.value?.trim();
  const reason = document.getElementById('purge-reason')?.value?.trim();
  if (!userId) { showToast('Enter a user ID or email'); return; }
  if (!confirm('⚠️ IRREVERSIBLE: Permanently purge all data for this user?\nThis action is logged and cannot be undone.')) return;
  const data = await safeFetch('/api/compliance/purge-user', { method: 'POST', body: JSON.stringify({ student_id: userId, reason }) });
  if (data?.success) {
    showToast('✅ ' + (data.message || 'User data purged'));
    document.getElementById('purge-user-id').value = '';
    document.getElementById('purge-reason').value = '';
    loadAuditLogs();
  }
}

async function toggleAutoPurge(enabled) {
  const data = await safeFetch('/api/compliance/auto-purge-toggle', { method: 'POST', body: JSON.stringify({ enabled }) });
  if (data?.success) { showToast(enabled ? '✅ Auto-purge policy on' : '🔴 Auto-purge policy off'); if (typeof refreshComplianceStatus === 'function') refreshComplianceStatus(true); }
  else { const t = document.getElementById('auto-purge-toggle'); if (t) t.checked = !enabled; }
}

// Saves a single compliance setting to _global_settings via the existing
// PUT /api/compliance/settings endpoint. The live compliance engine reads
// these fields, so saving one can flip its DPDPA check green on the next audit.
async function updateComplianceSetting(field, value, el) {
  const data = await safeFetch('/api/compliance/settings', {
    method: 'PUT', body: JSON.stringify({ [field]: value })
  });
  if (data?.success) {
    showToast('✅ Saved');
    if (typeof refreshComplianceStatus === 'function') refreshComplianceStatus(true);
  } else if (el && el.type === 'checkbox') {
    el.checked = !value; // revert a toggle that failed (e.g. SMTP not set for MFA)
  }
}

// Appoints the Data Protection Officer. The compliance engine passes its
// "DPO appointed" check only when dpo_info holds BOTH a name and an email,
// so we send that exact object shape and refresh the score at once.
async function saveDPO() {
  const name  = document.getElementById('dpo-name')?.value?.trim();
  const email = document.getElementById('dpo-email')?.value?.trim();
  if (!name || !email) { showToast('Enter the DPO name and email'); return; }
  const data = await safeFetch('/api/compliance/officers', {
    method: 'POST', body: JSON.stringify({ dpo: { name, email } })
  });
  if (data?.success) {
    showToast('✅ DPO appointed');
    if (typeof refreshComplianceStatus === 'function') refreshComplianceStatus(true);
  }
}

// Appoints the Grievance Officer. The engine's check passes on a name or email,
// but IT Rules 2021 wants both publicly listed, so we require both here.
async function saveGrievanceOfficer() {
  const name  = document.getElementById('go-name')?.value?.trim();
  const email = document.getElementById('go-email')?.value?.trim();
  const phone = document.getElementById('go-phone')?.value?.trim() || null;
  if (!name || !email) { showToast('Enter the grievance officer name and email'); return; }
  const data = await safeFetch('/api/compliance/officers', {
    method: 'POST', body: JSON.stringify({ grievance_officer: { name, email, phone } })
  });
  if (data?.success) {
    showToast('✅ Grievance officer saved');
    if (typeof refreshComplianceStatus === 'function') refreshComplianceStatus(true);
  }
}

// Repopulates the officer fields from what was saved, on page open.
async function loadComplianceOfficers() {
  const d = await safeFetch('/api/compliance/officers', { silent: true });
  if (!d) return;
  const parse = (v) => { try { return typeof v === 'string' ? JSON.parse(v) : v; } catch (_) { return null; } };
  const dpo = parse(d.dpo), go = parse(d.grievance_officer);
  const set = (id, v) => { const e = document.getElementById(id); if (e && v != null) e.value = v; };
  if (dpo) { set('dpo-name', dpo.name); set('dpo-email', dpo.email); }
  if (go)  { set('go-name', go.name); set('go-email', go.email); set('go-phone', go.phone); }
}

// Loads saved _global_settings into the Legal page inputs on open.
async function loadComplianceSettings() {
  const s = await safeFetch('/api/compliance/settings', { silent: true });
  if (!s) return;
  const set = (id, v) => { const e = document.getElementById(id); if (e && v != null) e.value = v; };
  set('set-privacy-url', s.privacy_policy_url);
  set('set-retention-days', s.retention_days);
  set('set-breach-contact', s.breach_contact);
  const mfa = document.getElementById('toggle-global-mfa');
  if (mfa) mfa.checked = s.mfa_required === true;
}

async function runAutoPurgeNow() {
  // Dry run first: show exactly how many accounts would be anonymised
  const preview = await safeFetch('/api/compliance/run-auto-purge', { method: 'POST', body: JSON.stringify({ dry_run: true }) });
  if (!preview) return;
  if (!preview.would_purge) { showToast(`✅ Checked ${preview.checked} student(s) — none inactive for 12+ months`); return; }
  if (!confirm(`${preview.would_purge} of ${preview.checked} student(s) have been inactive for 12+ months.\nAnonymise them now? This cannot be undone.`)) return;
  const data = await safeFetch('/api/compliance/run-auto-purge', { method: 'POST', body: '{}' });
  if (data?.success) { showToast('♻️ Purge complete — ' + (data.purged_count || 0) + ' account(s) anonymised'); loadAuditLogs(); initLegalPage(); }
}

async function enforceMfa(enforce, who) {
  const userId = (who || document.getElementById('mfa-user-id')?.value || '').trim();
  if (!userId) { showToast('Enter the account email or user ID'); return; }
  const data = await safeFetch('/api/compliance/enforce-mfa', { method: 'POST', body: JSON.stringify({ user_id: userId, enforce }) });
  if (data?.success) { showToast((enforce ? '🔐 ' : '🔓 ') + data.message); initLegalPage(); }
}

async function logIncident() {
  const type = document.getElementById('incident-type')?.value;
  const severity = document.getElementById('incident-severity')?.value;
  const description = document.getElementById('incident-desc')?.value?.trim();
  if (!description) { showToast('Incident description is required'); return; }
  const data = await safeFetch('/api/compliance/incident-report', {
    method: 'POST',
    body: JSON.stringify({ type, severity, description, detected_at: new Date().toISOString() })
  });
  if (data?.success) {
    showToast('🚨 Incident logged — report to CERT-In (incident@cert-in.org.in) by ' + data.cert_in_deadline
      + '. If students\u2019 personal data is affected: tell them and the Data Protection Board now, and send the Board a detailed report by ' + data.dpdp_board_deadline + ' (DPDP Rules, Rule 7).');
    document.getElementById('incident-desc').value = '';
    loadAuditLogs();
  }
}

function toggleAuditTable() {
  const wrap = document.getElementById('audit-table-wrap');
  const btn = document.getElementById('audit-toggle-btn');
  if (!wrap) return;
  const show = wrap.style.display === 'none';
  wrap.style.display = show ? 'block' : 'none';
  if (btn) btn.textContent = show ? '🙈 Hide logs' : '👁️ View logs';
  if (show) { auditLogCurrentPage = 1; loadAuditLogs(); }
}

// Removes audit entries older than the retention period (server decides the
// period: AUDIT_RETENTION_DAYS, default 400, never below 180).
async function runAuditRetentionSweep() {
  const ok = await arConfirm({
    title: 'Clear old audit entries',
    message: 'Entries older than the retention period (400 days unless changed; never under 180) are deleted for good. Download a CSV first if you need a copy.',
    okLabel: 'Clear old entries',
  });
  if (!ok) return;
  const d = await safeFetch('/api/compliance/audit-retention-sweep', { method: 'POST', body: '{}' });
  if (d && d.success) {
    showToast(`🧹 ${d.purged} old entr${d.purged === 1 ? 'y' : 'ies'} removed (older than ${d.retention_days} days)` + (d.more ? ' — press again for more' : ''));
    if (typeof loadAuditLogs === 'function') loadAuditLogs();
  }
}

async function loadAuditLogs() {
  const userId = document.getElementById('audit-filter-user')?.value || '';
  const action = document.getElementById('audit-filter-action')?.value || '';
  const from   = document.getElementById('audit-filter-from')?.value || '';
  const to     = document.getElementById('audit-filter-to')?.value || '';
  const params = new URLSearchParams({ page: auditLogCurrentPage, limit: 50 });
  if (userId) params.set('user_id', userId);
  if (action) params.set('action', action);
  if (from)   params.set('date_from', from);
  if (to)     params.set('date_to', to);

  const data = await safeFetch('/api/compliance/audit-logs?' + params.toString());
  const tbody = document.getElementById('audit-log-tbody');
  if (!tbody) return;
  if (!data?.data?.length) {
    tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:20px;color:var(--text3)">No audit logs found for selected filters</td></tr>';
    document.getElementById('audit-page-info').textContent = '0 records';
    return;
  }
  let rowNum = (auditLogCurrentPage - 1) * 50;
  tbody.innerHTML = data.data.map(log => {
    rowNum++;
    const ts = log.created_at ? new Date(log.created_at).toLocaleString('en-IN') : '—';
    const details = log.details ? escHtml(JSON.stringify(log.details).substring(0, 60)) + '…' : '—';
    return `<tr>
      <td>${rowNum}</td>
      <td style="font-family:monospace;font-size:10px">${log.user_id?.substring(0,12) || '—'}…</td>
      <td>${escHtml(log.email || '—')}</td>
      <td><span class="tag" style="font-size:10px">${escHtml(log.action)}</span></td>
      <td>${escHtml(log.resource_type || '—')}</td>
      <td style="font-family:monospace;font-size:11px">${log.ip_address || '—'}</td>
      <td style="white-space:nowrap;font-size:11px">${ts}</td>
      <td style="font-size:10px;color:var(--text3);max-width:200px;overflow:hidden;text-overflow:ellipsis" title="${log.details ? JSON.stringify(log.details) : ''}">${details}</td>
    </tr>`;
  }).join('');
  document.getElementById('audit-page-info').textContent =
    `Page ${data.page} of ${Math.max(1, Math.ceil(data.total / 50))} · ${data.total} matching records (latest 500 searched)`;
}

function auditLogPage(dir) {
  // Helper #11 — the Prev / Next buttons under the Audit Log
  const info = document.getElementById('audit-page-info')?.textContent || '';
  const m = info.match(/of (\d+)/);
  const last = m ? parseInt(m[1], 10) : 1;
  const next = Math.min(last, Math.max(1, auditLogCurrentPage + dir));
  if (next === auditLogCurrentPage) return;
  auditLogCurrentPage = next;
  loadAuditLogs();
}

// ════════════════════════════════════════════════════════════════
// STATE CONFIG JSON PREVIEW (Step 6)
// ════════════════════════════════════════════════════════════════


// ════════════════════════════════════════════════════════════════
// GEOFENCE LEAFLET MAP (Step 7)
// ════════════════════════════════════════════════════════════════
let geoLeafletMap = null;
let geoMarker = null;

function initGeofenceLeaflet() {
  if (geoLeafletMap) return; // already initialized

  // Load Leaflet CSS + JS dynamically
  if (!document.getElementById('leaflet-css')) {
    const link = document.createElement('link');
    link.id = 'leaflet-css';
    link.rel = 'stylesheet';
    link.href = '/vendor/leaflet/leaflet.css'; // Leaflet 1.9.4, served from this site (SEC-020)
    document.head.appendChild(link);
  }

  const script = document.createElement('script');
  script.src = '/vendor/leaflet/leaflet.js';
  script.onload = () => {
    const mapDiv = document.getElementById('gf-leaflet-map');
    if (!mapDiv) return;
    mapDiv.innerHTML = ''; // clear placeholder
    geoLeafletMap = L.map('gf-leaflet-map').setView([20.5937, 78.9629], 5); // Center on India
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors'
    }).addTo(geoLeafletMap);

    geoLeafletMap.on('click', function(e) {
      const { lat, lng } = e.latlng;
      // Set coordinate inputs
      const latEl = document.getElementById('gf-lat');
      const lngEl = document.getElementById('gf-lng');
      if (latEl) latEl.value = lat.toFixed(6);
      if (lngEl) lngEl.value = lng.toFixed(6);
      // Drop / move marker
      if (geoMarker) geoMarker.setLatLng(e.latlng);
      else geoMarker = L.marker(e.latlng, { draggable: true }).addTo(geoLeafletMap);
      geoMarker.bindPopup('📍 Geofence Center<br>Lat: ' + lat.toFixed(4) + '<br>Lng: ' + lng.toFixed(4)).openPopup();
      // Draw radius circle
      const radius = parseFloat(document.getElementById('gf-radius')?.value || '50') * 1000;
      if (window._geoCircle) window._geoCircle.remove();
      window._geoCircle = L.circle(e.latlng, { radius, color: '#6366f1', fillOpacity: .1 }).addTo(geoLeafletMap);
    });
  };
  document.head.appendChild(script);
}

// ════════════════════════════════════════════════════════════════
// PAGE INIT HOOKS — wire new pages into showPage
// ════════════════════════════════════════════════════════════════
// ════════════════════════════════════════════════════════════════
// showPage — single canonical navigation function (all hooks merged)
// ════════════════════════════════════════════════════════════════
window.showPage = function showPage(pageId, topBtn, sbBtn) {
  // ── RBAC PAGE GUARD ──────────────────────────────────────────
  // Map each page ID to the permission required to view it
  const PAGE_PERMISSION_MAP = {
    'dashboard':      'perm_view_dashboard',
    'curriculum':     'perm_view_curriculum',
    'analytics':      'perm_view_analytics',
    'app-builder':    'perm_view_app_builder',
    'ar-assets':      'perm_view_ar_assets',
    'notifications':  'perm_view_notif',
    'users':          'perm_view_users',
    'compliance':     'perm_view_legal',
    'advertisements': 'perm_view_ads',
  };
  if (!document.getElementById('page-' + pageId)) { showToast('That page does not exist'); return; }
  // Leaving the curriculum map with unsaved edits?
  if (pageId !== 'curriculum' && typeof _currDirty !== 'undefined' && _currDirty && document.getElementById('page-curriculum')?.classList.contains('on')
      && !confirm('You have unsaved curriculum changes. Leave without saving?')) return;
  const requiredPerm = PAGE_PERMISSION_MAP[pageId];
  if (requiredPerm) {
    if (!hasPageAccess(requiredPerm)) return; // Block navigation entirely
  }
  // ── END RBAC PAGE GUARD ──────────────────────────────────────

  document.querySelectorAll('.page').forEach(p => p.classList.remove('on'));
  document.querySelectorAll('.tn').forEach(b => b.classList.remove('on'));
  document.querySelectorAll('.sb-btn').forEach(b => b.classList.remove('on'));

  const page = document.getElementById('page-' + pageId);
  if (page) page.classList.add('on');
  if (topBtn && typeof topBtn !== 'string') topBtn.classList.add('on');
  if (sbBtn  && typeof sbBtn  !== 'string') sbBtn.classList.add('on');

  // ── Page-specific hooks ──────────────────────────────────────
  if (pageId === 'analytics') {
    if (typeof chartsInitialized !== 'undefined' && !chartsInitialized) {
      initAllCharts && initAllCharts();
      chartsInitialized = true;
    }
  }
  if (pageId === 'advertisements') {
    setTimeout(function() {
      if (typeof initAdCharts === 'function') initAdCharts();
      if (typeof loadAdStats === 'function') loadAdStats();
      if (typeof renderAdTargetStates === 'function') renderAdTargetStates();
      if (typeof loadAdKeywords === 'function') loadAdKeywords();
      if (typeof loadAdCampaigns === 'function') loadAdCampaigns();
    }, 100);
  }
  if (pageId === 'notifications') {
    if (!window._notifInited) { window._notifInited = true; initNotificationsPage && initNotificationsPage(); }
    else if (typeof refreshNotifFilters === 'function') refreshNotifFilters();
  }
  if (pageId === 'compliance') {
    typeof initLegalPage === 'function' && initLegalPage();
    if (!window._auditInited) { window._auditInited = true; typeof loadAuditLogs === 'function' && loadAuditLogs(); }
    // Zero-cost retention: when Compliance opens, IF the auto-purge policy is
    // ON, run the >12-month-inactive purge once per session. No scheduler, no
    // Cloud cost. Does nothing when the toggle is off, so it's never a surprise.
    if (!window._autoPurgeRan) {
      window._autoPurgeRan = true;
      (async function () {
        try {
          const status = await safeFetch('/api/compliance/auto-purge-status');
          const on = !!(status && (status.auto_purge_enabled ?? status.enabled));
          if (!on) return;
          const res = await safeFetch('/api/compliance/run-auto-purge', { method: 'POST', body: '{}' });
          const n = res && (res.purged ?? res.anonymised ?? res.count);
          if (n) {
            (typeof showToast === 'function')
              ? showToast('Retention: ' + n + ' inactive record(s) anonymised', 'success')
              : console.log('Auto-purge anonymised', n, 'record(s)');
            typeof loadComplianceScore === 'function' && loadComplianceScore();
          }
        } catch (e) { console.warn('auto-purge on open skipped', e); }
      })();
    }
  }
  if (pageId === 'app-builder') {
    const firstTab = document.querySelector('.am-tab');
    if (firstTab && !document.querySelector('.am-tab.on')) firstTab.click();
  }
  if (pageId === 'settings') {
    const saved = localStorage.getItem('mitra_theme') || 'milkyway';
    const norm  = { 'milky-way': 'milkyway', 'deep-void': 'deepvoid' };
    typeof applyDashTheme === 'function' && applyDashTheme(norm[saved] || saved);
  }
  // D5: these came from two later wrappers of showPage, now merged here so
  // there is one showPage and each page loads its data once (the Ads page was
  // loaded twice: here and in the old "master" wrapper).
  if (pageId === 'users') {
    if (!window._umInited) { window._umInited = true; initUserManagementPage(); }
    else loadUserList();
  }
  if (pageId === 'compliance') {
    setTimeout(function() {
      if (typeof initCompliancePage === 'function') initCompliancePage();
      loadComplianceScore();
      if (typeof initLegalPolicies === 'function') initLegalPolicies();
    }, 100);
  }
  if (pageId === 'dashboard') setTimeout(loadHomeDashboard, 300);
  if (pageId === 'curriculum') setTimeout(() => loadCurriculumFromServer(), 200);
  if (pageId === 'settings') {
    setTimeout(function(){ if (typeof loadMyProfile === 'function') loadMyProfile(); }, 100);
  }
  if (pageId === 'app-builder') {
    setTimeout(function(){ if (typeof loadDeployedApps === 'function') loadDeployedApps(); }, 100);
  }
};

// ════════════════════════════════════════════════════════════════
// TENANT DATABASE LINKS — Part 2.3
// Fetches from /api/tenant/files and renders table
// ════════════════════════════════════════════════════════════════
async function loadTenantFiles() {
  const state  = document.getElementById('tf-filter-state')?.value  || '';
  const status = document.getElementById('tf-filter-status')?.value || '';
  const params = new URLSearchParams();
  if (state)  params.set('state', state);
  if (status) params.set('status', status);

  const tbody = document.getElementById('tenant-files-tbody');
  if (tbody) tbody.innerHTML = '<tr><td colspan="12" style="text-align:center;padding:24px;color:var(--text3)">Loading…</td></tr>';

  const data = await safeFetch('/api/tenant/files?' + params.toString());
  if (!tbody) return;

  if (!data?.data?.length) {
    tbody.innerHTML = '<tr><td colspan="12" style="text-align:center;padding:24px;color:var(--text3)">No tenant files found</td></tr>';
    return;
  }

  const statusBadge = {
    live:           '<span class="tag tag-g">✅ Live</span>',
    update_pending: '<span class="tag tag-y">⚠️ Update Pending</span>',
    building:       '<span class="tag tag-c">⚙️ Building</span>',
    deprecated:     '<span class="tag" style="background:rgba(71,85,105,.3);color:var(--text2)">Deprecated</span>',
    failed:         '<span class="tag tag-r">❌ Failed</span>'
  };

  tbody.innerHTML = data.data.map(f => {
    const ota = f.last_ota_push ? new Date(f.last_ota_push).toLocaleDateString('en-IN') : '—';
    const hash = f.sha256_hash ? `<code style="font-size:10px;color:var(--text3)">${escHtml(String(f.sha256_hash).slice(0,8))}…</code>` : '—';
    const size = f.file_size_mb ? `${escHtml(f.file_size_mb)} MB` : '—';
    const students = f.active_students ? escHtml(f.active_students.toLocaleString('en-IN')) : '0';
    const st = f.build_status || f.status || 'building';
    const badge = statusBadge[st] || escHtml(st);
    return `<tr>
      <td><span style="font-weight:600">${escHtml(f.app_name || 'MITRA')}</span></td>
      <td>${escHtml(f.target_state || f.state || '—')}</td>
      <td><span class="tag tag-b">${escHtml(f.platform || 'Android')}</span></td>
      <td>${escHtml(f.version_name || f.version || '—')}</td>
      <td>${size}</td>
      <td>${escHtml(f.skin_name || '—')}</td>
      <td>${escHtml(f.primary_language || '—')}</td>
      <td>${students}</td>
      <td style="font-size:11px">${ota}</td>
      <td>${badge}</td>
      <td>${hash}</td>
      <td><button class="btn btn-s" style="font-size:10px;padding:3px 8px" onclick="Promise.resolve(otaUpdateApp('${jsq(f.id)}')).then(() => loadTenantFiles())">OTA Push</button></td>
    </tr>`;
  }).join('');

  // Update KPI cards
  const total = data.total || data.data.length;
  const live    = data.data.filter(f => f.build_status === 'live').length;
  const pending = data.data.filter(f => f.build_status === 'update_pending').length;
  const students = data.data.reduce((s, f) => s + (f.active_students || 0), 0);
  const el = id => document.getElementById(id);
  if (el('tf-kpi-total'))   el('tf-kpi-total').textContent   = total;
  if (el('tf-kpi-live'))    el('tf-kpi-live').textContent    = live;
  if (el('tf-kpi-pending')) el('tf-kpi-pending').textContent = pending;
  if (el('tf-kpi-students'))el('tf-kpi-students').textContent= students.toLocaleString('en-IN');
  if (el('tf-page-info'))   el('tf-page-info').textContent   = `${total} bundle${total !== 1 ? 's' : ''} in database`;

  // Populate state filter from full INDIA_STATES list
  const sfEl = document.getElementById('tf-filter-state');
  if (sfEl && sfEl.options.length <= 1) {
    if (typeof INDIA_STATES !== 'undefined') {
      INDIA_STATES.forEach(s => { const o = new Option(s.name, s.name); sfEl.appendChild(o); });
    } else {
      const states = [...new Set(data.data.map(f => f.target_state))].sort();
      states.forEach(s => { const o = new Option(s, s); sfEl.appendChild(o); });
    }
  }
}

function exportTenantFilesCsv() {
  safeFetch('/api/tenant/files?limit=500').then(data => {
    if (!data?.data) return;
    const headers = ['App Name','State','Platform','Version','Size MB','Skin','Language','Students','Last OTA','Status'];
    const rows = data.data.map(f => [f.app_name,f.target_state,f.platform,f.version_name,f.file_size_mb||'',f.skin_name||'',f.primary_language||'',f.active_students||0,f.last_ota_push||'',f.build_status]);
    const csv = [headers, ...rows].map(r => r.map(csvCell).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
    a.download = 'MITRA_TenantFiles_' + new Date().toISOString().slice(0,10) + '.csv';
    a.click();
  });
}

// ════════════════════════════════════════════════════════════════
// NOTIFICATION ANALYTICS SUB-TAB inside #page-analytics (Step 4)
// ════════════════════════════════════════════════════════════════

async function loadNotifAnalyticsSubTab() {
  const data = await safeFetch('/api/notifications/analytics?days=30');
  const el = document.getElementById('notif-analytics-content');
  if (!el || !data) return;
  const k = data.kpi || {};
  const esc = v => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  el.innerHTML = `
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-bottom:20px">
      <div class="kpi-card"><div class="kpi-val">${k.total_sent||0}</div><div class="kpi-lbl">Sent (30d)</div></div>
      <div class="kpi-card"><div class="kpi-val">${k.total_delivered||0}</div><div class="kpi-lbl">Accepted by FCM</div></div>
      <div class="kpi-card"><div class="kpi-val">${k.pending||0}</div><div class="kpi-lbl">Scheduled, waiting</div></div>
      <div class="kpi-card"><div class="kpi-val">${k.failed||0}</div><div class="kpi-lbl">Failed</div></div>
    </div>
    <div style="font-size:11px;color:var(--text3);margin-bottom:10px">Opens and clicks are not reported by the app yet, so they are not shown.</div>
    <div style="display:flex;gap:10px;margin-bottom:10px">
      <button class="btn btn-s" style="font-size:11px" onclick="exportWithAuth('/api/notifications/analytics/export?days=30','MITRA_Notifications_30d.csv')">📥 Export CSV (30d)</button>
      <button class="btn btn-s" style="font-size:11px" onclick="exportWithAuth('/api/notifications/analytics/export?days=90','MITRA_Notifications_90d.csv')">📥 Export CSV (90d)</button>
    </div>
    <table class="data-table"><thead><tr><th>Title</th><th>Sent To</th><th>Sent At</th></tr></thead>
    <tbody>${(data.top||[]).length ? data.top.map(n => `<tr>
      <td>${esc(n.title)}</td><td>${esc([n.target_state || 'All students', n.target_class].filter(Boolean).join(' · '))}</td>
      <td>${n.sent_at ? new Date(n.sent_at).toLocaleString('en-IN') : '—'}</td>
    </tr>`).join('') : '<tr><td colspan="3" style="text-align:center;color:var(--text2);padding:14px">No notifications sent in the last 30 days</td></tr>'}</tbody></table>
  `;
}

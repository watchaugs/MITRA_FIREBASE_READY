// Moved unchanged from public/index.html (D5 split). Loaded by index.html.
  let chartsInitialized = false;

// --- NAVIGATION ---

// --- MODALS ---
function openModal(id) { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

// Reusable styled confirm. Returns a Promise<boolean>.
//   arConfirm({ title, message })                       → OK/Cancel
//   arConfirm({ title, message, typeToConfirm:'DELETE' })→ must type the word
let _arConfirmCb = null, _arConfirmWord = null;
function arConfirm({ title = 'Please confirm', message = '', typeToConfirm = null, okLabel = 'Confirm' } = {}) {
  document.getElementById('ar-confirm-title').textContent = title;
  document.getElementById('ar-confirm-msg').textContent = message;
  const wrap = document.getElementById('ar-confirm-type-wrap');
  const input = document.getElementById('ar-confirm-type-input');
  const ok = document.getElementById('ar-confirm-ok');
  ok.textContent = okLabel;
  _arConfirmWord = typeToConfirm;
  if (typeToConfirm) {
    wrap.style.display = 'block';
    input.value = '';
    input.placeholder = 'Type ' + typeToConfirm;
    ok.disabled = true;
  } else {
    wrap.style.display = 'none';
    ok.disabled = false;
  }
  openModal('modal-ar-confirm');
  if (typeToConfirm) setTimeout(() => input.focus(), 50);
  return new Promise(resolve => { _arConfirmCb = resolve; });
}
function _arConfirmSync() {
  const input = document.getElementById('ar-confirm-type-input');
  document.getElementById('ar-confirm-ok').disabled = (input.value.trim() !== _arConfirmWord);
}
function _arConfirmResolve(result) {
  closeModal('modal-ar-confirm');
  const cb = _arConfirmCb; _arConfirmCb = null;
  if (cb) cb(result);
}
// ════════════════════════════════════════════════════════════════
// REAL FEATURE WIRING (profile, password, ad edit, deployed apps)
// ════════════════════════════════════════════════════════════════
(function () {
  const A = (url, init) => (window.MitraAPI ? MitraAPI.api(url, init)
    : fetch(url, Object.assign({ headers: {} }, init, { headers: Object.assign(authHeaders(), (init && init.headers) || {}) })));
  const J = (extra) => Object.assign({ 'Content-Type': 'application/json' }, extra || {});
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  // ── 1. PROFILE ────────────────────────────────────────────────
  window.loadMyProfile = async function () {
    try {
      const r = await A('/api/auth/me');
      if (!r.ok) return;
      const u = await r.json();
      const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
      set('setting-fullname', u.full_name || u.name);
      set('setting-email', u.email);
      set('setting-role', u.role);
      const mfa = document.getElementById('my-mfa-toggle'); if (mfa) mfa.checked = u.mfa_required === true;
    } catch (e) {}
  };
  window.toggleMyMfa = async function (cb) {
    try {
      const r = await A('/api/auth/me/mfa', { method: 'PUT', headers: J(), body: JSON.stringify({ enabled: cb.checked }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { cb.checked = !cb.checked; return showToastError(d.error || 'Could not change the setting'); }
      showToast(cb.checked ? '🔐 From your next sign-in you will get an email code' : '🔓 Sign-in code turned off');
    } catch (e) { cb.checked = !cb.checked; showToastError('Network error'); }
  };
  window.saveMyProfile = async function () {
    const name = (document.getElementById('setting-fullname') || {}).value || '';
    try {
      const r = await A('/api/auth/me/profile', { method: 'PUT', headers: J(), body: JSON.stringify({ full_name: name }) });
      const d = await r.json();
      if (!r.ok) return showToastError(d.error || 'Could not save profile');
      showToast('✅ Profile saved');
    } catch (e) { showToastError('Network error'); }
  };
  window.changeMyPassword = async function () {
    const cur = (document.getElementById('setting-cur-pass') || {}).value || '';
    const nw  = (document.getElementById('setting-new-pass') || {}).value || '';
    const cf  = (document.getElementById('setting-confirm-pass') || {}).value || '';
    if (nw !== cf) return showToastError('New passwords do not match');
    if (nw.length < 12) return showToastError('New password must be at least 12 characters');
    try {
      const r = await A('/api/auth/me/change-password', { method: 'POST', headers: J(), body: JSON.stringify({ currentPassword: cur, newPassword: nw }) });
      const d = await r.json();
      if (!r.ok) return showToastError(d.error || 'Could not update password');
      ['setting-cur-pass', 'setting-new-pass', 'setting-confirm-pass'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
      showToast('✅ Password updated');
    } catch (e) { showToastError('Network error'); }
  };

  // ── 2. AD CAMPAIGNS — list/KPIs/chart live in /ads-compliance.js; edit stays here ──
  window.openAdEdit = async function (id) {
    try {
      const r = await A('/api/ads/' + encodeURIComponent(id));
      const c = await r.json();
      if (!r.ok) return showToastError(c.error || 'Could not load campaign');
      document.getElementById('adedit-id').value = c.id;
      document.getElementById('adedit-name').value = c.name || c.title || '';
      document.getElementById('adedit-advertiser').value = c.advertiser || c.sponsor || '';
      document.getElementById('adedit-desc').value = c.description || '';
      document.getElementById('adedit-status').value = (c.status || 'draft');
      openModal('modal-ad-edit');
    } catch (e) { showToastError('Network error'); }
  };
  window.saveAdEdit = async function () {
    const id = document.getElementById('adedit-id').value;
    const body = {
      name: document.getElementById('adedit-name').value,
      advertiser: document.getElementById('adedit-advertiser').value,
      description: document.getElementById('adedit-desc').value,
      status: document.getElementById('adedit-status').value,
    };
    try {
      const r = await A('/api/ads/' + encodeURIComponent(id), { method: 'PUT', headers: J(), body: JSON.stringify(body) });
      const d = await r.json();
      if (!r.ok) return showToastError(d.error || 'Could not save');
      closeModal('modal-ad-edit');
      showToast('✅ Campaign updated');
      loadAdCampaigns();
    } catch (e) { showToastError('Network error'); }
  };

  // Render the campaign list (the table body was never populated).
  window.loadAdCampaigns = async function () {
    const tb = document.getElementById('ad-campaigns-body');
    if (!tb) return;
    tb.innerHTML = '<tr><td colspan="9" style="text-align:center;color:var(--text2);padding:16px">Loading campaigns…</td></tr>';
    try {
      const r = await A('/api/ads'); const d = await r.json();
      const rows = d.data || [];
      if (!rows.length) { tb.innerHTML = '<tr><td colspan="9" style="text-align:center;color:var(--text2);padding:16px">No campaigns yet.</td></tr>'; return; }
      const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
      const fmt = (v) => { if (!v) return '—'; const t = v._seconds ? v._seconds * 1000 : Date.parse(v); return isNaN(t) ? '—' : new Date(t).toLocaleDateString('en-IN'); };
      tb.innerHTML = rows.map(a => {
        const imp = a.impressions || 0, clk = a.clicks || 0;
        const ctr = imp > 0 ? ((clk / imp) * 100).toFixed(1) + '%' : '—';
        const target = (Array.isArray(a.target_states) && a.target_states.length) ? a.target_states.map(_stateName).join(', ') : 'All India';
        const period = (a.publish_at || a.expires_at) ? (fmt(a.publish_at) + ' → ' + fmt(a.expires_at)) : 'Always';
        const fp = a.approved_first_party ? ' <span title="Approved first-party notice" style="font-size:10px;color:var(--green)">✔ 1P</span>' : '';
        const sColor = a.status === 'live' ? 'var(--green)' : (a.status === 'scheduled' ? 'var(--accent2)' : 'var(--text2)');
        const canPublish = a.status !== 'live';
        return '<tr>' +
          '<td>' + esc(a.name || a.title || 'Untitled') + fp + '</td>' +
          '<td>' + (a.media_url ? '<a href="' + esc(a.media_url) + '" target="_blank" style="color:var(--accent2)">view</a>' : '—') + '</td>' +
          '<td>' + esc(target) + '</td>' +
          '<td style="font-size:11px">' + period + '</td>' +
          '<td>' + imp + '</td><td>' + clk + '</td><td>' + ctr + '</td>' +
          '<td style="color:' + sColor + ';font-weight:600">' + esc(a.status || 'draft') + '</td>' +
          '<td style="white-space:nowrap">' +
            '<button class="btn btn-s btn-xs" onclick="openAdEdit(\'' + a.id + '\')">Edit</button> ' +
            (canPublish ? '<button class="btn btn-p btn-xs" onclick="publishExistingAd(\'' + a.id + '\')">Publish</button> ' : '') +
            '<button class="btn btn-s btn-xs" onclick="deleteAdCampaign(\'' + a.id + '\')" style="color:var(--red)">Delete</button>' +
          '</td></tr>';
      }).join('');
    } catch (e) { tb.innerHTML = '<tr><td colspan="9" style="text-align:center;color:var(--red);padding:16px">Could not load campaigns.</td></tr>'; }
  };

  // Publish an existing draft from the list (with first-party retry on 422).
  window.publishExistingAd = async function (id) {
    try {
      let r = await A('/api/ads/' + encodeURIComponent(id) + '/publish', { method: 'POST', headers: J(), body: JSON.stringify({}) });
      let d = await r.json();
      if (r.status === 422) {
        if (!confirm((d.error || 'Blocked by content policy.') + '\n\nApprove as an official first-party notice and publish anyway?')) return;
        r = await A('/api/ads/' + encodeURIComponent(id) + '/publish', { method: 'POST', headers: J(), body: JSON.stringify({ approved_first_party: true }) });
        d = await r.json();
      }
      if (!r.ok) return showToastError(d.error || 'Publish failed');
      showToast('🚀 Published'); loadAdCampaigns();
    } catch (e) { showToastError('Network error'); }
  };

  window.deleteAdCampaign = async function (id) {
    if (!confirm('Delete this campaign permanently?')) return;
    try {
      const r = await A('/api/ads/' + encodeURIComponent(id), { method: 'DELETE', headers: J() });
      if (!r.ok) { const d = await r.json().catch(() => ({})); return showToastError(d.error || 'Delete failed'); }
      showToast('🗑️ Deleted'); loadAdCampaigns();
    } catch (e) { showToastError('Network error'); }
  };

  // ══ AD CAMPAIGN CREATE FLOW (was unbuilt — the Save/Publish/Schedule
  //    buttons called functions that did not exist) ══════════════════════════

  // Holds the uploaded creative URL between upload and save.
  window._adMediaUrl = window._adMediaUrl || '';

  window.handleAdUpload = async function (input) {
    const file = input?.files?.[0];
    if (!file) return;
    const status = document.getElementById('ad-upload-status');
    const fname  = document.getElementById('ad-fname');
    const fsize  = document.getElementById('ad-fsize');
    const fill   = document.getElementById('ad-upfill');
    if (status) status.style.display = 'block';
    if (fname) fname.textContent = file.name;
    if (fsize) fsize.textContent = (file.size / 1048576).toFixed(1) + ' MB';
    if (fill) fill.style.width = '30%';
    try {
      const fd = new FormData();
      fd.append('file', file);
      const r = await A('/api/ads/upload', { method: 'POST', headers: authHeaders(), body: fd });
      const d = await r.json();
      if (!r.ok) { showToastError(d.error || 'Upload failed'); if (fill) fill.style.width = '0%'; return; }
      window._adMediaUrl = d.url || '';
      if (fill) fill.style.width = '100%';
      showToast('✅ Creative uploaded');
    } catch (e) { showToastError('Upload failed'); if (fill) fill.style.width = '0%'; }
  };

  // Collect every field on the create form into one campaign body.
  function _collectAdForm() {
    const dayIds = ['mon','tue','wed','thu','fri','sat','sun'];
    const publish_days = dayIds.filter(d => document.getElementById('adday-' + d)?.checked);
    const allIndia = document.getElementById('adst-all')?.checked;
    const target_states = allIndia ? []
      : [...document.querySelectorAll('.adstate-cb:checked')].map(c => c.value);
    const num = (id) => { const v = document.getElementById(id)?.value; return v === '' || v == null ? null : Number(v); };
    const dt  = (id) => { const v = document.getElementById(id)?.value; return v ? new Date(v).toISOString() : null; };
    return {
      name: document.getElementById('ad-campaign-name')?.value?.trim() || '',
      advertiser: document.getElementById('ad-advertiser')?.value?.trim() || '',
      description: document.getElementById('ad-description')?.value?.trim() || '',
      media_url: window._adMediaUrl || '',
      close_after_seconds: num('ad-close-after') ?? 10,
      auto_dismiss_seconds: num('ad-auto-dismiss') ?? 0,
      skippable: document.getElementById('ad-skippable')?.checked !== false,
      publish_at: dt('ad-publish-date'),
      expires_at: dt('ad-expiry-date'),
      publish_days,
      target_states,
      approved_first_party: document.getElementById('ad-approve-fp')?.checked === true,
    };
  }

  // Create the campaign (returns its id) or null on failure.
  async function _createAd(status) {
    const body = _collectAdForm();
    if (!body.name) { showToast('Campaign name is required'); return null; }
    body.status = status; // 'draft' or 'scheduled'
    try {
      const r = await A('/api/ads', { method: 'POST', headers: J(), body: JSON.stringify(body) });
      const d = await r.json();
      if (!r.ok) { showToastError(d.error || 'Could not save campaign'); return null; }
      return d.id;
    } catch (e) { showToastError('Network error'); return null; }
  }

  window.saveAdCampaign = async function () {
    const id = await _createAd('draft');
    if (id) { showToast('✅ Saved as draft'); loadAdCampaigns(); }
  };

  window.scheduleAdCampaign = async function () {
    const id = await _createAd('scheduled');
    if (id) { showToast('🗓️ Scheduled'); loadAdCampaigns(); }
  };

  window.publishAdCampaign = async function () {
    const id = await _createAd('draft');
    if (!id) return;
    const approve = document.getElementById('ad-approve-fp')?.checked === true;
    try {
      const r = await A('/api/ads/' + encodeURIComponent(id) + '/publish',
        { method: 'POST', headers: J(), body: JSON.stringify({ approved_first_party: approve }) });
      const d = await r.json();
      if (!r.ok) {
        // 422 = commercial-term gate. Offer the first-party approval inline.
        if (r.status === 422 && !approve) {
          showToastError(d.error || 'Blocked by content policy — tick “Approve as first-party notice”.');
        } else {
          showToastError(d.error || 'Publish failed');
        }
        loadAdCampaigns(); // the draft still exists
        return;
      }
      showToast('🚀 Published — live to students in range');
      loadAdCampaigns();
    } catch (e) { showToastError('Network error'); }
  };

  // Render the target-state checkboxes (the list was never populated).
  window.renderAdTargetStates = function () {
    const box = document.getElementById('ad-target-states');
    if (!box || typeof INDIA_STATES === 'undefined') return;
    box.innerHTML = INDIA_STATES.map(s =>
      '<div class="checklist-item"><input type="checkbox" class="adstate-cb" value="' + s.code +
      '" id="adst-' + s.code + '"><label for="adst-' + s.code +
      '" style="cursor:pointer;flex:1">' + s.name + '</label></div>').join('');
  };

  // ── Editable flagged-keyword list (works in tandem with the override) ──
  window.loadAdKeywords = async function () {
    const box = document.getElementById('ad-keyword-list');
    if (!box) return;
    try {
      const r = await A('/api/ads/keywords'); const d = await r.json();
      const terms = d.terms || [];
      box.innerHTML = terms.length
        ? terms.map(t =>
            '<span class="kw-chip" style="display:inline-flex;align-items:center;gap:6px;background:var(--bg3);border:1px solid var(--border);border-radius:16px;padding:4px 10px;margin:3px;font-size:12px">' +
            t + '<span onclick="removeAdKeyword(\'' + t.replace(/'/g, "\\'") + '\')" style="cursor:pointer;color:var(--red);font-weight:700">×</span></span>').join('')
        : '<span style="color:var(--text2);font-size:12px">No terms — the content gate is effectively off.</span>';
      window._adKeywords = terms;
    } catch (e) { showToastError('Could not load keywords'); }
  };

  window.addAdKeyword = function () {
    const inp = document.getElementById('ad-keyword-new');
    const t = (inp?.value || '').trim().toLowerCase();
    if (!t) return;
    const list = new Set(window._adKeywords || []);
    list.add(t);
    _saveAdKeywords([...list]);
    if (inp) inp.value = '';
  };

  window.removeAdKeyword = function (term) {
    const list = (window._adKeywords || []).filter(t => t !== term);
    _saveAdKeywords(list);
  };

  async function _saveAdKeywords(terms) {
    try {
      const r = await A('/api/ads/keywords', { method: 'PUT', headers: J(), body: JSON.stringify({ terms }) });
      const d = await r.json();
      if (!r.ok) return showToastError(d.error || 'Could not save keywords');
      window._adKeywords = d.terms || terms;
      loadAdKeywords();
      showToast('✅ Keyword list updated');
    } catch (e) { showToastError('Network error'); }
  }

  // ── 3. DEPLOYED STATE APPS (real table + OTA + rollback) ──────
  window.loadDeployedApps = async function () {
    const tb = document.getElementById('am-deployed-tbody');
    if (!tb) return;
    tb.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--text2);padding:16px">Loading…</td></tr>';
    try {
      const r = await A('/api/app-builder/builds');
      const d = await r.json();
      const rows = (d.data || d || []);
      if (!rows.length) { tb.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--text2);padding:16px">No deployed apps yet.</td></tr>'; return; }
      tb.innerHTML = rows.map(b => {
        const status = (b.build_status || b.status || 'building');
        const live = status === 'live';
        const dot = live ? 'green' : (status === 'building' ? 'yellow' : 'red');
        return `<tr>
          <td><span style="font-weight:600">${esc(b.app_name || b.name || 'MITRA')}</span></td>
          <td>${esc(b.state || '—')}</td>
          <td>${esc(b.version || 'v1.0.0')}</td>
          <td>${esc((b.active_students != null ? b.active_students : 0).toLocaleString())}</td>
          <td><div style="width:16px;height:16px;border-radius:4px;background:${esc(b.theme_color || '#6366f1')};display:inline-block"></div></td>
          <td><span class="sdot ${dot}"></span>${esc(status)}</td>
          <td><div style="display:flex;gap:4px">
            <button class="btn btn-s btn-sm" onclick="otaUpdateApp('${jsq(b.id)}')">OTA Update</button>
            <button class="btn btn-r btn-sm" onclick="rollbackApp('${jsq(b.id)}')">Rollback</button>
          </div></td>
        </tr>`;
      }).join('');
    } catch (e) { tb.innerHTML = '<tr><td colspan="7" style="text-align:center;color:#fca5a5;padding:16px">Failed to load.</td></tr>'; }
  };
  window.otaUpdateApp = async function (id) {
    if (!confirm('Push an OTA update (publish this build live to phones)?')) return;
    try {
      const r = await A('/api/app-builder/builds/' + encodeURIComponent(id) + '/publish', { method: 'POST', headers: J(), body: '{}' });
      const d = await r.json();
      if (!r.ok) return showToastError(d.error || 'OTA failed');
      showToast('✅ ' + (d.message || 'OTA pushed'));
      loadDeployedApps();
    } catch (e) { showToastError('Network error'); }
  };
  window.rollbackApp = async function (id) {
    if (!confirm('Roll back to the previous build?')) return;
    try {
      const r = await A('/api/app-builder/builds/' + encodeURIComponent(id) + '/rollback', { method: 'POST', headers: J(), body: '{}' });
      const d = await r.json();
      if (!r.ok) return showToastError(d.error || 'Rollback failed');
      showToast('✅ ' + (d.message || 'Rolled back'));
      loadDeployedApps();
    } catch (e) { showToastError('Network error'); }
  };
})();

// ── State App config form (per-state cosmetic + feature flags → /builds) ─────
function initStateAppForm() {
  const sel = document.getElementById('sa-state');
  if (sel && sel.options.length <= 1 && typeof INDIA_STATES !== 'undefined') {
    INDIA_STATES.forEach(s => sel.add(new Option(s.name, s.code)));
  }
  if (typeof loadDeployedApps === 'function') loadDeployedApps();
}

async function saveStateApp() {
  const name     = document.getElementById('sa-name').value.trim();
  const state    = document.getElementById('sa-state').value;
  const statusEl = document.getElementById('sa-status');
  if (!name || !state) {
    statusEl.innerHTML = '<span style="color:var(--red)">Enter an app name and pick a state.</span>';
    return;
  }
  const body = {
    app_name: name,
    state,
    version:     document.getElementById('sa-version').value.trim() || 'v1.0.0',
    theme_color: document.getElementById('sa-theme').value,
    logo_url:    document.getElementById('sa-logo').value.trim() || null,
    feature_flags: {
      ar:          document.getElementById('sa-f-ar').checked,
      quiz:        document.getElementById('sa-f-quiz').checked,
      leaderboard: document.getElementById('sa-f-leaderboard').checked,
      ads:         document.getElementById('sa-f-ads').checked,
    },
  };
  statusEl.innerHTML = '⏳ Saving…';
  try {
    const token = localStorage.getItem('mitra_token') || '';
    const res = await fetch('/api/app-builder/builds', {
      method: 'POST',
      headers: Object.assign({ 'Content-Type': 'application/json' }, token ? { 'Authorization': 'Bearer ' + token } : {}),
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || ('Save failed (' + res.status + ')'));
    statusEl.innerHTML = '<span style="color:var(--accent3)">✅ Saved as draft. Use “OTA Update” in the table below to push it live to that state.</span>';
    if (typeof loadDeployedApps === 'function') loadDeployedApps();
  } catch (e) {
    statusEl.innerHTML = '<span style="color:var(--red)">✗ ' + (e.message || e) + '</span>';
  }
}

// --- TOAST ---
function showToast(msg) {
  const t = document.getElementById('toast');
  t.innerText = msg;
  t.style.opacity = 1;
  setTimeout(() => { t.style.opacity = 0; }, 3000);
}

// ═══════════════════════════════════════════════════════════════════════════
// DYNAMIC USER AVATAR & DROPDOWN - Updates with logged-in user info
// ═══════════════════════════════════════════════════════════════════════════

function updateUserUI() {
  try {
    // Get stored user info
    const token = localStorage.getItem('mitra_token');
    const role  = localStorage.getItem('mitra_role') || '';

    if (!token) return;

    // Decode JWT to get user info
    const payload = JSON.parse(atob(token.split('.')[1]));
    const name    = payload.name  || payload.full_name  || payload.email?.split('@')[0] || 'User';
    const email   = payload.email || '—';

    // Generate initials (up to 2 chars from name)
    const initials = name
      .split(' ')
      .map(w => w[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || '??';

    // Role label (friendly display)
    const ROLE_DISPLAY = {
      master_admin:         '🔴 Master Admin',
      admin:                '🟠 Admin',
      district_officer:     '🟡 District Officer',
      education_secretary:  '🟢 Edu. Secretary',
      dept_education:       '🔵 Dept. Education',
      developer:            '🟣 Developer',
      data_manager:         '⚪ Data Manager',
      view_only:            '⬜ View Only',
      analytics_only:       '📊 Analytics Only',
      upload_authority:     '📤 Upload Authority'
    };
    const roleLabel = ROLE_DISPLAY[role] || role || '—';

    // Update avatar button
    const avatarEl = document.getElementById('topbar-avatar');
    if (avatarEl) {
      avatarEl.textContent = initials;
      avatarEl.title       = name;
    }

    // Update dropdown header
    const nameEl  = document.getElementById('ud-display-name');
    const emailEl = document.getElementById('ud-display-email');
    const roleEl  = document.getElementById('ud-display-role');

    if (nameEl)  nameEl.textContent  = name;
    if (emailEl) emailEl.textContent = email;
    if (roleEl)  roleEl.textContent  = roleLabel;

    console.log(`✅ User UI updated: ${name} (${roleLabel})`);

  } catch (err) {
    console.warn('⚠️ updateUserUI error:', err.message);
  }
}

function toggleUserMenu(event) {
  event.stopPropagation();
  document.getElementById('user-dropdown').classList.toggle('show');
}

function closeUserMenu() {
  const menu = document.getElementById('user-dropdown');
  if (menu) menu.classList.remove('show');
}

// Click anywhere else on the screen to close the menu
document.addEventListener('click', function(event) {
  const menu = document.getElementById('user-dropdown');
  if (menu && menu.classList.contains('show') && !menu.contains(event.target)) {
    closeUserMenu();
  }
});

function doLogout() {
  closeUserMenu();

  // SECURITY: read the refresh token BEFORE clearing storage, and revoke the
  // session server-side (with auth header) so the token can't be reused. The
  // old code removed the token first, so this call never fired.
  const rt = localStorage.getItem('mitra_refresh_token');
  const at = localStorage.getItem('mitra_token');
  if (rt) {
    fetch('/api/auth/logout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(at ? { 'Authorization': 'Bearer ' + at } : {})
      },
      body: JSON.stringify({ refresh_token: rt }),
      keepalive: true
    }).catch(() => {});
  }

  // Now clear local session (keep theme + other prefs — don't wipe everything).
  ['mitra_token', 'mitra_refresh_token', 'mitra_user',
   'mitra_permissions', 'mitra_role', 'userId']
    .forEach(k => localStorage.removeItem(k));

  // Hide the dashboard behind the login overlay so the previous user's data
  // isn't left in the DOM under the login screen.
  const dash = document.getElementById('mitra-dashboard-main');
  if (dash) dash.style.display = 'none';

  const loginOverlay = document.getElementById('mitra-login-overlay');
  if (loginOverlay) {
    loginOverlay.classList.remove('hidden');
    loginOverlay.style.display = 'flex';
  }

  const passInput = document.getElementById('login-pass');
  if (passInput) passInput.value = '';
  const emailInput = document.getElementById('login-email');
  if (emailInput) emailInput.value = '';

  if (typeof showToast === 'function') showToast('🚪 Logged out successfully');
}

// --- CURRICULUM TREE MANAGEMENT ---
function addHierarchyNode(btn, type) {
  const name = prompt(`Enter new ${type} name:`);
  if (!name) return;

  const parentNode = btn.closest('.tree-node') || document.getElementById('curriculum-tree');
  const nodeId = 'node-' + Math.random().toString(36).substr(2, 9);

  if (type === 'Language') {
    const langContainer = btn.closest('.tree-item').querySelector('.lang-container');
    if (langContainer) {
      const span = document.createElement('span');
      span.className = 'lang-tag';
      span.innerText = name;
      langContainer.appendChild(span);
      showToast(`Language '${name}' added to Topic`);
    }
    return;
  }

  let childType = 'Subject';
  let icon = '🏫';
  
  if (type === 'Subject') { childType = 'Topic'; icon = '📘'; }
  else if (type === 'Topic') { childType = 'Language'; icon = '🔬'; }

  const nodeDiv = document.createElement('div');
  nodeDiv.className = 'tree-node';
  nodeDiv.id = nodeId;

  let innerHTML = `
    <div class="tree-item">
      <div class="tree-item-title">
        ${icon} ${name}
        ${type === 'Topic' ? `<div class="lang-container" style="display:flex;gap:4px;margin-left:12px;"></div>` : ''}
      </div>
      <div class="tree-actions">
         <button class="btn btn-s btn-sm" onclick="addHierarchyNode(this, '${childType}')">+ Add ${childType}</button>
      </div>
    </div>
  `;
  
  nodeDiv.innerHTML = innerHTML;
  parentNode.appendChild(nodeDiv);
  showToast(`${type} '${name}' added successfully`);
}

// --- USER MANAGEMENT ---
// updateRolePerms — DEDUPLICATED: canonical version defined below
// createUser — real async implementation below in User Management section

function toggleUserStatus() {
  // Flips the pending status; it is saved by "Save Changes"
  const btn = document.getElementById('edit-status-btn');
  const willBeActive = btn.dataset.active !== 'true';
  btn.dataset.active = String(willBeActive);
  btn.innerText = willBeActive ? 'Disable Account' : 'Enable Account';
  btn.style.background = willBeActive ? '#10b981' : '#ef4444';
  showToast(willBeActive ? 'Account will be ENABLED when you press Save Changes' : 'Account will be DISABLED when you press Save Changes');
}
async function resetPassword() {
  const id = document.getElementById('eu-id')?.value;
  const user = typeof umAllUsers !== 'undefined' ? umAllUsers.find(u => u.id === id) : null;
  if (!user?.email) { showToast('⚠️ No user selected'); return; }
  const data = await safeFetch('/api/auth/request-reset', {
    method: 'POST',
    body: JSON.stringify({ email: user.email })
  });
  if (data) showToast('✅ Password reset link sent to ' + user.email);
}

// --- GEOFENCE ---

// ✨ Whole-state geofence helpers ────────────────────────────────────────────
let _wholeStateOptionsLoaded = false;
async function loadWholeStateOptions() {
  const sel = document.getElementById('gf-whole-state');
  if (!sel) return;
  const list = await safeFetch('/api/geofence/available-states', { silent: true });
  if (!Array.isArray(list) || !list.length) {
    sel.innerHTML = '<option value="">(states unavailable)</option>';
    return;
  }
  sel.innerHTML = '<option value="">Select a state…</option>' +
    list.map(s => `<option value="${escHtml(s.code || s.state)}">${escHtml(s.state)}</option>`).join('');
  _wholeStateOptionsLoaded = true;
}
async function geofenceWholeState() {
  const sel = document.getElementById('gf-whole-state');
  const code = sel && sel.value;
  if (!code) { showToast('⚠️ Pick a state first'); return; }
  const stateName = sel.options[sel.selectedIndex].text;
  const data = await safeFetch('/api/geofence/state/' + encodeURIComponent(code), { method: 'POST' });
  if (data && data.id) {
    closeModal('modal-geo-config');
    showToast(`✅ ${stateName} geofenced — entire state boundary applied`);
    if (typeof loadAllGeofenceStatuses === 'function') loadAllGeofenceStatuses();
  } else {
    showToast('⚠️ Could not geofence that state');
  }
}

function openGeoConfig(state) {
  // Helper #4 — opened by "📍 Add Geofence" on each state block
  loadWholeStateOptions();
  setTimeout(() => {
    const sel = document.getElementById('gf-whole-state');
    if (sel && state) {
      for (const o of sel.options) {
        if (o.text.toLowerCase() === String(state).toLowerCase()) { sel.value = o.value; break; }
      }
    }
  }, 300);
  document.getElementById('geo-config-state-name').innerText = `Configuring: ${state}`;
  document.getElementById('gf-state').value = state;
  document.getElementById('gf-name').value = `${state} Primary Cluster`;
  ['gf-lat', 'gf-lng', 'gf-district'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  // Add mode (editGeofence switches these for an existing circle).
  document.getElementById('gf-edit-id').value = '';
  document.getElementById('geo-config-title').innerText = 'Configure Geofence';
  document.getElementById('gf-save-btn').innerText = 'Save Geofence';
  ['gf-whole-state-box', 'gf-or-line'].forEach(id => { const el = document.getElementById(id); if (el) el.style.display = ''; });
  openModal('modal-geo-config');
}
async function saveGeoConfig() {
  const name     = document.getElementById('gf-name')?.value?.trim();
  const state    = document.getElementById('gf-state')?.value;
  const district = document.getElementById('gf-district')?.value?.trim() || null;
  const radius   = parseFloat(document.getElementById('gf-radius')?.value) || 50;
  const lat      = parseFloat(document.getElementById('gf-lat')?.value);
  const lng      = parseFloat(document.getElementById('gf-lng')?.value);
  if (!name || !state) { showToast('⚠️ Name and State are required'); return; }
  if (!(lat >= 6 && lat <= 38 && lng >= 68 && lng <= 98)) { showToast('⚠️ Set the centre: click the map, or type a latitude/longitude inside India'); return; }
  if (!(radius > 0 && radius <= 1000)) { showToast('⚠️ Radius must be between 1 and 1000 km'); return; }
  const editId = document.getElementById('gf-edit-id')?.value || '';
  const data = await safeFetch(editId ? '/api/geofence/' + encodeURIComponent(editId) : '/api/geofence', {
    method: editId ? 'PUT' : 'POST',
    body: JSON.stringify({ name, state, district, lat, lng, radius_km: radius }),
  });
  if (data?.id) {
    closeModal('modal-geo-config');
    showToast(`✅ Geofence ${editId ? 'updated' : 'saved'}: ${radius} km around ${lat.toFixed(3)}, ${lng.toFixed(3)}`);
    loadAllGeofenceStatuses();
  }
}

// --- APP GENERATOR LOGIC ---





// --- ANALYTICS SPECIFIC FUNCTIONS ---

// Sync: pull new app telemetry into the warehouse, then refresh the snapshot.
async function syncTelemetry() {
  const btn = document.getElementById('btn-sync-telemetry');
  if (btn) { btn.disabled = true; btn.textContent = '⏳ Syncing…'; }
  try {
    const res  = await fetch('/api/analytics/sync-telemetry', { method: 'POST', headers: authHeaders() });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.ok) {
      showToast('Synced ' + (data.rows || 0) + ' new events into the warehouse');
      await refreshAnalyticsSnapshot();
    } else {
      showToast('Sync failed: ' + (data.error || res.status));
    }
  } catch (e) {
    showToast('Sync failed: ' + (e.message || e));
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '⬇️ Sync telemetry'; }
  }
}

// Refresh: recompute the analytics snapshot from BigQuery (manual, ~monthly).
async function refreshAnalyticsSnapshot() {
  const btn = document.getElementById('btn-refresh-analytics');
  if (btn) { btn.disabled = true; btn.textContent = '⏳ Refreshing…'; }
  try {
    const res  = await fetch('/api/analytics/refresh', { method: 'POST', headers: authHeaders() });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.ok) {
      showToast('Analytics refreshed from the data warehouse');
      setRefreshedLabel(data.refreshed_at);
      _teleData = null;
      await initAllCharts(true);
      if (typeof filterTelemetry === 'function') filterTelemetry();
    } else {
      showToast('Refresh failed: ' + (data.error || res.status));
    }
  } catch (e) {
    showToast('Refresh failed: ' + (e.message || e));
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '🔄 Refresh data'; }
  }
}

function setRefreshedLabel(iso) {
  const el = document.getElementById('an-refreshed-label');
  if (!el) return;
  if (!iso) { el.textContent = 'Never refreshed'; return; }
  try {
    el.textContent = 'Updated: ' +
      new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
  } catch (_) { el.textContent = 'Updated: ' + iso; }
}

// ── Data freshness: show how current each telemetry tier actually is ──────────
// Engagement data rides a 10-day + month-end cadence by design, so without this
// a reviewer could read a legitimately 9-day-old number as a dead app.
function _freshAgoText(iso) {
  if (!iso) return { text: 'no data yet', cls: 'is-unknown' };
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return { text: 'unknown', cls: 'is-unknown' };
  const mins = Math.max(0, Math.round((Date.now() - then) / 60000));
  if (mins < 60) return { text: mins + ' min ago', raw: mins };
  const hrs = Math.round(mins / 60);
  if (hrs < 48) return { text: hrs + ' h ago', raw: mins };
  return { text: Math.round(hrs / 24) + ' days ago', raw: mins };
}

async function loadDataFreshness() {
  const bar = document.getElementById('freshnessBar');
  if (!bar) return;
  const r = await safeFetch('/api/analytics/data-freshness', { silent: true });
  if (!r || !r.ok || !r.tiers) return;
  bar.style.display = 'flex';

  // Critical tier: "fresh" while within ~24h (12h cadence + a day of slack).
  const c = r.tiers.critical || {};
  const ca = _freshAgoText(c.last_synced);
  const cAgo = document.getElementById('freshCriticalAgo');
  if (cAgo) cAgo.textContent = ca.text;
  const cChip = document.getElementById('freshCritical');
  if (cChip) cChip.className = 'fresh-chip ' +
    (ca.cls || (ca.raw != null && ca.raw <= 24 * 60 ? 'is-fresh' : 'is-stale'));

  // Engagement tier: up to 10 days behind BY DESIGN → "fresh" dot while within
  // ~11 days (10-day cadence + a day of slack); amber only if older than that.
  const e = r.tiers.engagement || {};
  const ea = _freshAgoText(e.last_synced);
  const eAgo = document.getElementById('freshEngagementAgo');
  if (eAgo) eAgo.textContent = ea.text;
  const eChip = document.getElementById('freshEngagement');
  if (eChip) eChip.className = 'fresh-chip ' +
    (ea.cls || (ea.raw != null && ea.raw <= 11 * 24 * 60 ? 'is-fresh' : 'is-stale'));
}

function switchAnTab(tabId, btn) {
  document.querySelectorAll('.an-tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.an-section').forEach(s => s.classList.remove('active'));
  if (btn) btn.classList.add('active');
  document.getElementById('an-' + tabId)?.classList.add('active');
  // Everything except quiz/notification analytics comes from the one snapshot.
  if (['student', 'classroom', 'replay', 'location', 'predictive'].includes(tabId)) initAllCharts();
  if (tabId === 'rawdata') filterTelemetry();
  if (tabId === 'quiz-analytics') { loadQuizAnalytics(); setTimeout(() => loadQuizAnalyticsDeep(), 100); }
  if (tabId === 'notification-analytics') loadNotifAnalyticsSubTab();
}

async function exportAnalyticsData(format) {
  const menu = document.getElementById('export-menu');
  if (menu) menu.style.display = 'none';
  const month = document.getElementById('exp-month')?.value || '01';
  const year  = document.getElementById('exp-year')?.value || new Date().getFullYear();
  const scope = document.getElementById('exp-scope')?.value || '';
  const ym = `${year}-${month}`;
  showToast(`⏳ Generating ${format.toUpperCase()} for ${ym}...`);
  try {
    const token = localStorage.getItem('mitra_token') || '';
    // PPT uses the reports endpoint; CSV/XLSX use the analytics export endpoint.
    const stateParam = scope ? `&state=${encodeURIComponent(scope)}` : '';
    const scopeLabel = scope || 'All India';
    const endpoint = (format === 'pptx')
      ? `/api/reports/monthly.pptx?month=${ym}&scope=${encodeURIComponent(scopeLabel)}`
      : `/api/analytics/export?format=${format}&type=telemetry&month=${ym}${stateParam}`;
    const res = await fetch(endpoint, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    if (!res.ok) { showToast('❌ Export failed'); return; }
    const blob = await res.blob();
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    const _MN = ['January','February','March','April','May','June','July','August','September','October','November','December'];
    const _monthName = _MN[parseInt(month, 10) - 1] || month;
    a.download = (format === 'pptx')
      ? `MITRA_Monthly_Report_${_monthName}_${year}.pptx`
      : `MITRA_Analytics_${new Date().toISOString().slice(0,10)}.${format}`;
    document.body.appendChild(a); a.click();
    setTimeout(() => { a.remove(); URL.revokeObjectURL(blobUrl); }, 1000);
    showToast('✅ Export downloaded');
  } catch(e) { showToast('❌ Export failed — check connection'); }
}

// Download the themed 16-sheet summary workbook for the selected scope.
async function downloadAnalyticalReport() {
  const scope = (document.getElementById('exp-scope')?.value || '').trim() || 'All India';
  showToast('⏳ Generating summary report for ' + scope + '…');
  try {
    const token = localStorage.getItem('mitra_token') || '';
    const res = await fetch('/api/analytics/report?scope=' + encodeURIComponent(scope), { headers: { 'Authorization': `Bearer ${token}` } });
    if (!res.ok) { showToast('❌ Report failed'); return; }
    const blob = await res.blob();
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = `MITRA_Summary_${scope.replace(/[^A-Za-z0-9]+/g,'_')}_${new Date().toISOString().slice(0,10)}.xlsx`;
    document.body.appendChild(a); a.click();
    setTimeout(() => { a.remove(); URL.revokeObjectURL(blobUrl); }, 1000);
    showToast('✅ Report downloaded');
  } catch (e) { showToast('❌ Report failed — check connection'); }
}

// Layer 3: export the FULL raw dataset from BigQuery to downloadable files.
async function exportRawDataset() {
  showToast('⏳ Starting full-dataset export (free BigQuery extract)…');
  const panel = document.getElementById('raw-export-panel');
  try {
    const res = await fetch('/api/analytics/raw-export', {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ format: 'csv' }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.ok) {
      const files = data.files || [];
      if (panel) {
        panel.style.display = 'block';
        if (!files.length) {
          panel.innerHTML = '<span style="font-size:12px;color:var(--text2)">No rows to export yet — run Sync telemetry first.</span>';
        } else if (files.some(f => f.url)) {
          panel.innerHTML = '<span style="font-size:12px;color:var(--text2)">Raw export ready (' + data.format + ') — links valid 24h:</span><br>' +
            files.filter(f => f.url).map((f, i) =>
              `<a href="${f.url}" class="btn btn-s btn-sm" style="margin:3px" download>⬇️ Part ${i + 1}${f.size ? ' (' + f.size + ')' : ''}</a>`).join('');
        } else {
          panel.innerHTML = '<span style="font-size:12px;color:var(--text2)">Files created in storage, but download-link signing is not enabled yet (see setup note). You can download them from the GCS bucket meanwhile.</span>';
        }
      }
      showToast('✅ Raw export ready');
    } else {
      showToast('❌ Export failed: ' + (data.error || res.status));
    }
  } catch (e) {
    showToast('❌ Export failed — check connection');
  }
}

// ⚡ GLOBAL CHART MAKER (Accessible everywhere instantly)
function createChart(id, type, labels, datasets, options = {}) {
    const canvasElement = document.getElementById(id);
    if (!canvasElement) {
      return null; 
    }

    let existingChart = Chart.getChart(id);
    if (existingChart !== undefined) {
      existingChart.destroy();
    }

    return new Chart(canvasElement, {
      type: type,
      data: { labels: labels, datasets: datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom' } },
        scales: type === 'pie' || type === 'doughnut' || type === 'polarArea' ? {} : {
          y: { grid: { color: '#1e2d4a' } },
          x: { grid: { display: false } }
        },
        ...options
      }
    });
}

// ── Analytics charts — drawn ONLY from the saved analytics snapshot ─────────
// One Firestore read (GET /api/analytics/snapshot). No BigQuery on page load.
// Charts without a real data source were removed. A chart with no rows shows
// an honest "No data yet" note instead of invented numbers.
let _anSnapshot = null;
function _chartEmpty(id, msg) {
  const c = document.getElementById(id);
  if (!c) return;
  const ex = (typeof Chart !== 'undefined') && Chart.getChart(id);
  if (ex) ex.destroy();
  const box = c.parentElement;
  if (!box) return;
  box.style.position = 'relative';
  let note = box.querySelector('.chart-empty');
  if (!note) {
    note = document.createElement('div');
    note.className = 'chart-empty';
    note.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:12px;color:var(--text3);text-align:center;padding:12px';
    box.appendChild(note);
  }
  note.textContent = msg;
}
function _chartFill(id) {
  const c = document.getElementById(id);
  const n = c && c.parentElement && c.parentElement.querySelector('.chart-empty');
  if (n) n.remove();
}
function _groupSum(rows, key, val) {
  const m = {};
  (rows || []).forEach(r => { const k = r[key] || 'Unknown'; m[k] = (m[k] || 0) + (Number(r[val]) || 0); });
  return Object.entries(m).map(([k, v]) => ({ k, v })).sort((x, y) => y.v - x.v);
}
async function initAllCharts(force) {
  if (typeof Chart === 'undefined') return;
  Chart.defaults.color = '#94a3b8';
  Chart.defaults.font.family = "'DM Sans', sans-serif";
  Chart.defaults.plugins.legend.labels.boxWidth = 12;
  if (!_anSnapshot || force) _anSnapshot = await safeFetch('/api/analytics/snapshot');
  const s  = _anSnapshot || {};
  const ov = s.overview || {};
  const rp = s.replay   || {};
  const n  = v => Number(v) || 0;
  const emptyMsg = s.refreshed_at ? 'No data for this chart yet.' : 'No data yet — press 🔄 Refresh data above.';
  const draw = (id, type, rows, labelOf, sets) => {
    if (!rows || !rows.length) return _chartEmpty(id, emptyMsg);
    _chartFill(id);
    createChart(id, type, rows.map(labelOf), sets.map(d => {
      const { value, ...rest } = d;
      return { ...rest, data: rows.map(value) };
    }));
  };
  const top = (arr, k = 10) => (Array.isArray(arr) ? arr : []).slice(0, k);

  // Student App Usage
  draw('chart-completion', 'bar', top(s.predictive), r => r.topic,
    [{ label: 'Ended before finishing', value: r => n(r.drop_offs), backgroundColor: '#ef4444', borderRadius: 4 }]);
  draw('chart-replay', 'bar', top(rp.by_module), r => r.topic,
    [{ label: 'Replay share (%)', value: r => Math.round(n(r.avg_replays) * 100), backgroundColor: '#6366f1', borderRadius: 4 }]);
  // Classroom & Subject
  draw('chart-difficulty', 'bar', _groupSum(s.classroom, 'class_grade', 'total_students'), r => r.k,
    [{ label: 'Active students', value: r => r.v, backgroundColor: '#10b981', borderRadius: 4 }]);
  draw('chart-subject', 'doughnut', _groupSum(s.classroom, 'subject', 'total_students').slice(0, 8), r => r.k,
    [{ label: 'Active students', value: r => r.v, backgroundColor: ['#6366f1','#10b981','#f59e0b','#06b6d4','#ec4899','#8b5cf6','#14b8a6','#f97316'] }]);
  // Replay & Repeat
  draw('chart-replay-detail', 'bar', top(rp.by_module), r => r.topic,
    [{ label: 'Replay share (%)', value: r => Math.round(n(r.avg_replays) * 100), backgroundColor: '#6366f1', borderRadius: 4 }]);
  draw('chart-repeat-subject', 'bar', top(rp.by_subject), r => r.subject,
    [{ label: 'Students who replayed', value: r => n(r.repeat_students), backgroundColor: '#ec4899', borderRadius: 4 }]);
  draw('chart-replay-state', 'bar', top(rp.by_state, 15), r => r.state,
    [{ label: 'Replay %', value: r => n(r.repeat_pct), backgroundColor: '#06b6d4', borderRadius: 4 }]);
  // Location & Infra
  const off = n(ov.offline_pct);
  draw('chart-offline', 'doughnut', s.refreshed_at ? [{ k: 'Online', v: Math.max(0, 100 - off) }, { k: 'Offline (synced later)', v: off }] : [], r => r.k,
    [{ label: '% of events', value: r => r.v, backgroundColor: ['#6366f1', '#f59e0b'] }]);
  draw('chart-rollout', 'bar', _groupSum(s.location, 'state', 'active_users').slice(0, 15), r => r.k,
    [{ label: 'Active students', value: r => r.v, backgroundColor: '#8b5cf6', borderRadius: 4 }]);

  // KPI cards + tables from the same snapshot
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  set('kpi-active-users', n(ov.active_users).toLocaleString('en-IN'));
  set('kpi-avg-session',  n(ov.avg_session_mins) + ' min');
  set('kpi-dropoff',      n(ov.dropoff_pct) + '%');
  set('kpi-offline',      n(ov.offline_pct) + '%');
  const k = rp.kpi || {};
  set('rp-kpi-total',  n(k.total_replays).toLocaleString('en-IN'));
  set('rp-kpi-avg',    n(k.avg_replays_per_student).toFixed(2));
  set('rp-kpi-repeat', top(rp.by_subject, 999).reduce((t, r) => t + n(r.repeat_students), 0).toLocaleString('en-IN'));
  const best = top(rp.by_module, 1)[0];
  set('rp-kpi-top', best ? best.topic : '—');
  set('rp-kpi-top-sub', best ? Math.round(n(best.avg_replays) * 100) + '% of its views were replays' : '');
  const esc = v => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const rtb = document.getElementById('replay-table-body');
  if (rtb) rtb.innerHTML = top(rp.by_module).length
    ? top(rp.by_module).map(r => `<tr><td>${esc(r.topic)}</td><td>${n(r.total_events).toLocaleString('en-IN')}</td><td>${Math.round(n(r.avg_replays) * 100)}%</td></tr>`).join('')
    : `<tr><td colspan="3" style="text-align:center;color:var(--text2);padding:16px">${emptyMsg}</td></tr>`;
  const dtb = document.getElementById('dropoff-tbody');
  if (dtb) dtb.innerHTML = top(s.predictive).length
    ? top(s.predictive).map(r => `<tr><td>${esc(r.topic)}</td><td><span style="color:var(--red)">${n(r.drop_offs).toLocaleString('en-IN')}</span></td><td>${r.time_spent != null ? n(r.time_spent) + ' min' : '—'}</td></tr>`).join('')
    : `<tr><td colspan="3" style="text-align:center;color:var(--text2);padding:16px">${emptyMsg}</td></tr>`;
  setRefreshedLabel(s.refreshed_at || null);
  loadDataFreshness();
}


// ─── STARS + NEBULA + SHOOTING STARS ───
(function(){
  const bg = document.getElementById('stars-bg');
  if (!bg) return;

  // Stars — 160 of them, varied sizes/colors
  const starColors = ['#ffffff','#fffde7','#e8eaf6','#b3e5fc','#f8bbd0','#dcedc8'];
  for(let i=0;i<160;i++){
    const s=document.createElement('div');
    s.className='star';
    const sz=Math.random()*2.5+0.4;
    const col=starColors[Math.floor(Math.random()*starColors.length)];
    s.style.cssText=`width:${sz}px;height:${sz}px;top:${Math.random()*100}%;left:${Math.random()*100}%;background:${col};--op:${Math.random()*.6+.15};--d:${Math.random()*5+2}s;--dl:${Math.random()*6}s`;
    // Larger stars drift
    if(sz>2) s.style.animation+=`,drift ${4+Math.random()*6}s ease-in-out infinite ${Math.random()*4}s`;
    bg.appendChild(s);
  }

  // Nebula orbs — theme-aware
  const nebulaColors = [
    {color:'rgba(99,102,241,0.22)',size:'45vw',top:'10%',left:'60%',delay:'0s',dur:'9s'},
    {color:'rgba(236,72,153,0.18)',size:'35vw',top:'55%',left:'5%', delay:'2s',dur:'12s'},
    {color:'rgba(16,185,129,0.15)',size:'30vw',top:'75%',left:'75%',delay:'5s',dur:'10s'},
    {color:'rgba(245,158,11,0.12)',size:'25vw',top:'30%',left:'30%',delay:'3s',dur:'14s'},
    {color:'rgba(6,182,212,0.14)', size:'38vw',top:'5%', left:'15%',delay:'7s',dur:'11s'},
  ];
  nebulaColors.forEach(n=>{
    const el=document.createElement('div');
    el.className='nebula-orb';
    el.style.cssText=`width:${n.size};height:${n.size};background:${n.color};top:${n.top};left:${n.left};--nd:${n.dur};--ndl:${n.delay}`;
    bg.appendChild(el);
  });

  // Shooting stars — 5 of them
  for(let i=0;i<5;i++){
    const sh=document.createElement('div');
    sh.className='shooting-star';
    const w=80+Math.random()*120;
    sh.style.cssText=`width:${w}px;top:${Math.random()*60}%;left:${Math.random()*80}%;--sd:${6+Math.random()*8}s;--sdl:${Math.random()*12}s`;
    bg.appendChild(sh);
  }

  // Theme-aware nebula colors
  function updateNebulasForTheme(){
    const isAurora = document.body.classList.contains('theme-aurora');
    const isVoid   = document.body.classList.contains('theme-deepvoid');
    document.querySelectorAll('.nebula-orb').forEach((el,i)=>{
      if(isAurora){
        const cols=['rgba(0,229,255,0.2)','rgba(124,77,255,0.18)','rgba(0,191,165,0.16)','rgba(105,240,174,0.14)','rgba(64,196,255,0.18)'];
        el.style.background=cols[i%cols.length];
      } else if(isVoid){
        const cols=['rgba(224,64,251,0.2)','rgba(124,77,255,0.22)','rgba(234,128,252,0.15)','rgba(179,136,255,0.18)','rgba(255,255,255,0.08)'];
        el.style.background=cols[i%cols.length];
      } else {
        const cols=['rgba(99,102,241,0.22)','rgba(236,72,153,0.18)','rgba(16,185,129,0.15)','rgba(245,158,11,0.12)','rgba(6,182,212,0.14)'];
        el.style.background=cols[i%cols.length];
      }
    });
  }
  window.updateNebulasForTheme = updateNebulasForTheme;
  // Observe class changes on body
  new MutationObserver(()=>updateNebulasForTheme()).observe(document.body,{attributes:true,attributeFilter:['class']});
})();

// ─── REPLAY ANALYTICS FILTER ───

function updateRolePerms() {
  const role = document.getElementById('cu-role')?.value || '';
  const setP = (id, val) => { const e = document.getElementById(id); if(e) e.checked = val; };

  // 1. Reset everything to OFF before applying a new role
  const allPerms = ['p-readonly', 'p-page-dash', 'p-page-ar', 'p-page-geo', 'p-page-analytics', 'p-page-users', 'p-page-notif'];
  allPerms.forEach(id => setP(id, false));

  // 2. Apply permissions based on the selected role
  if(role === 'admin') {
    // Admins get all pages, Read-Only is OFF
    ['p-page-dash', 'p-page-ar', 'p-page-geo', 'p-page-analytics', 'p-page-users', 'p-page-notif'].forEach(id => setP(id, true));
    
  } else if(role === 'district') {
    // District Officers get data pages, Read-Only is OFF
    ['p-page-dash', 'p-page-analytics', 'p-page-notif'].forEach(id => setP(id, true));
    
  } else if(role === 'content' || role === 'teacher') {
    // Teachers/Content get curriculum pages, Read-Only is OFF
    ['p-page-dash', 'p-page-ar'].forEach(id => setP(id, true));
    
  } else if(role === 'viewer') {
    // Viewers get data pages, but Read-Only is explicitly ON
    ['p-readonly', 'p-page-dash', 'p-page-ar', 'p-page-analytics'].forEach(id => setP(id, true));
  }
}

// ─── chart init hooks — handled inside canonical showPage below ───

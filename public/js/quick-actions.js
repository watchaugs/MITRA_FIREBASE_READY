// Moved unchanged from public/index.html (D5 split). Loaded by index.html.
// Quick action: open the quiz builder on the Curriculum page
function openQuizCreator() {
  showPage('curriculum', document.querySelector('[data-page="curriculum"]'));
  setTimeout(() => {
    const tab = document.querySelector('.curr-tab[onclick*="quiz-manager"]');
    if (tab && typeof switchCurrTab === 'function') switchCurrTab('quiz-manager', tab);
    openModal('modal-quiz-single');
    // Class + Subject may still be filled from before: list their topics now.
    if (typeof mqsTopicRefresh === 'function') mqsTopicRefresh();
  }, 150);
}

// Send scheduled notifications that are due (no Cloud Scheduler needed).
// Runs silently when someone with send-notification rights opens Home or Notifications.
async function dispatchDueNotifications(showResult) {
  const perms = JSON.parse(localStorage.getItem('mitra_permissions') || '[]');
  const role  = localStorage.getItem('mitra_role');
  if (!perms.includes('perm_send_notif') && role !== 'master_admin') return;
  try {
    const res = await fetch('/api/notifications/dispatch-due', { method: 'POST', headers: { ...authHeaders(), 'Content-Type': 'application/json' }, body: '{}' });
    const d = await res.json().catch(() => ({}));
    if (showResult) showToast(res.ok ? `📤 ${d.dispatched || 0} due notification(s) sent` : ('Could not send due notifications: ' + (d.error || res.status)));
    if (res.ok && d.dispatched && typeof loadNotifHistory === 'function') loadNotifHistory();
  } catch (_) { if (showResult) showToast('Could not reach the server'); }
}

// Firestore Timestamps reach the browser as {_seconds,_nanoseconds}, which
// new Date() turns into "Invalid Date". These read both that and ISO strings.
function fsMs(v) {
  if (!v) return 0;
  if (typeof v === 'object' && v._seconds != null) return v._seconds * 1000;
  const t = Date.parse(v);
  return isNaN(t) ? 0 : t;
}
function fsDate(v) {
  const t = fsMs(v);
  return t ? new Date(t).toLocaleDateString('en-IN') : '—';
}

// Load all home page data from live APIs
async function loadHomeDashboard() {
  // GUARD: If no auth token is saved yet, abort immediately.
  // This prevents premature 401 calls from running while the user is on the login screen.
  if (!localStorage.getItem('mitra_token')) {
    return;
  }

  // CLEAR STALE TOASTS: Securely hide the session expiry banner on a valid dashboard initialization
  const expireBanner = document.getElementById('session-expired-banner');
  if (expireBanner) {
    expireBanner.style.display = 'none';
  }

  dispatchDueNotifications(false);

  // KPI summary
  const summary = await safeFetch('/api/dashboard/summary', { silent: true });
  if (summary) {
    const set = (id, v) => { const el = document.getElementById(id); if(el) el.textContent = v; };
    set('hk-live-apps',   (summary.live_apps        || 0).toLocaleString('en-IN'));
    set('hk-students',    (summary.active_students   || 0).toLocaleString('en-IN'));
    set('hk-students-sub', summary.active_students_as_of
      ? 'Active in the 7 days before Refresh · ' + new Date(summary.active_students_as_of).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
      : 'Synced in last 7 days');
    set('hk-geofences',   (summary.active_geofences  || 0).toLocaleString('en-IN'));
    set('hk-pending',     (summary.pending_approvals || 0).toLocaleString('en-IN'));
    set('hk-users',       (summary.user_accounts     || 0).toLocaleString('en-IN'));
    set('hk-ads',         (summary.live_ad_campaigns || 0).toLocaleString('en-IN'));
    const appsEl = document.getElementById('hk-live-apps-sub');
    if (appsEl) appsEl.textContent = summary.live_apps > 0 ? 'Across active states' : 'None deployed yet';
  }

  // Recent AR assets
  const ar = await safeFetch('/api/ar/assets', { silent: true });
  const arTbody = document.getElementById('home-ar-tbody');
  // The API returns up to 100 assets unsorted; pick the 5 newest live ones here.
  const recentAr = (ar?.data || [])
    .filter(a => a.status !== 'archived')
    .sort((x, y) => fsMs(y.created_at) - fsMs(x.created_at))
    .slice(0, 5);
  if (arTbody && recentAr.length) {
    const statusDot = s => s==='published'?'green':s==='review'?'yellow':'grey';
    arTbody.innerHTML = recentAr.map(a => `
      <tr>
        <td style="font-size:12px">${escHtml(a.title||a.name||'Untitled')}</td>
        <td><span class="tag tag-b" style="font-size:10px">${escHtml(a.subject||'—')}</span></td>
        <td style="font-size:12px">${escHtml(a.class_name||'—')}</td>
        <td><span class="sdot ${statusDot(a.status)}"></span>${escHtml(a.status||'—')}</td>
      </tr>`).join('');
  } else if (arTbody) {
    arTbody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--text2);padding:12px">No AR assets yet</td></tr>';
  }

  // Active geofences
  const geo = await safeFetch('/api/geofence', { silent: true });
  const geoList = document.getElementById('home-geo-list');
  if (geoList) {
    const active = (Array.isArray(geo) ? geo : []).filter(g => g.is_active).slice(0, 6);
    if (active.length) {
      geoList.innerHTML = active.map(g => `
        <div style="display:flex;align-items:center;justify-content:space-between;padding:7px 0;border-bottom:1px solid rgba(30,45,74,.5)">
          <span style="font-size:13px"><span class="sdot green"></span>${escHtml(g.name)}</span>
          <span class="tag tag-g" style="font-size:10px">${escHtml(g.district||g.state||'All India')}</span>
        </div>`).join('');
    } else {
      geoList.innerHTML = '<div style="color:var(--text2);font-size:12px;padding:8px">No active geofences</div>';
    }
  }

  // Recent notifications
  const notif = await safeFetch('/api/notifications/history?limit=5&status=sent', { silent: true });
  const notifTbody = document.getElementById('home-notif-tbody');
  if (notifTbody && notif?.data?.length) {
    notifTbody.innerHTML = notif.data.map(n => `
      <tr>
        <td style="font-size:12px">${escHtml(n.title||'Untitled')}</td>
        <td style="font-size:11px">${escHtml(n.target_state||'All')}</td>
        <td style="font-size:11px;color:var(--text2)">${new Date(n.sent_at||n.created_at).toLocaleDateString('en-IN')}</td>
      </tr>`).join('');
  } else if (notifTbody) {
    notifTbody.innerHTML = '<tr><td colspan="3" style="text-align:center;color:var(--text2);padding:12px">No notifications sent yet</td></tr>';
  }
  loadHomeTelemetry();
}

async function loadHomeTelemetry() {
  const tbody = document.getElementById('home-tele-tbody');
  if (!tbody) return;

  // Populate state dropdown on first call (names — the summary rows carry names)
  const stateEl = document.getElementById('home-tele-state');
  if (stateEl && stateEl.options.length <= 1 && typeof INDIA_STATES !== 'undefined') {
    INDIA_STATES.forEach(s => stateEl.add(new Option(s.name, s.name)));
  }
  const state = stateEl?.value || '';

  tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--text2)">Loading…</td></tr>';
  const data = await safeFetch('/api/analytics/telemetry/summary', { silent: true });
  let rows = data?.data || [];
  if (state) rows = rows.filter(r => String(r.state || r.region || '').toLowerCase() === state.toLowerCase());

  if (!rows.length) {
    tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;color:var(--text2)">${state ? 'No data for this state yet' : 'No telemetry yet — Analytics → Sync telemetry, then Refresh data'}</td></tr>`;
    const c = document.getElementById('home-tele-count'); if (c) c.textContent = '';
    return;
  }
  const esc = v => String(v == null ? '' : v).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  tbody.innerHTML = rows.slice(0, 5).map(r => `
    <tr>
      <td style="font-size:12px">${esc(r.region || r.state)}</td>
      <td style="font-size:12px">${(r.users||0).toLocaleString('en-IN')}</td>
      <td style="font-size:12px;color:${r.drop>20?'var(--red)':'var(--accent3)'}">${r.drop||0}%</td>
      <td style="font-size:12px">${r.offline||0}%</td>
    </tr>`).join('');
  const countEl = document.getElementById('home-tele-count');
  if (countEl) countEl.textContent = `Top ${Math.min(5, rows.length)} of ${rows.length} state${rows.length !== 1 ? 's' : ''}`;
}


// Load home dashboard on initial page load
document.addEventListener('DOMContentLoaded', () => {
  setTimeout(loadHomeDashboard, 300);
});

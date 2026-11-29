/**
 * public/api-client.js
 *
 * Drop-in helper that the dashboard HTML can use for authenticated
 * fetches, downloads via signed URLs, and a safer logout.
 *
 * Loaded with: <script src="/api-client.js" defer></script>
 *
 * Exposes: window.MitraAPI
 */
(function () {
  const TOKEN_KEY = 'mitra_token';
  const REFRESH_KEY = 'mitra_refresh_token';
  const USER_KEY = 'mitra_user';

  function getToken() { return localStorage.getItem(TOKEN_KEY) || ''; }
  function getRefresh() { return localStorage.getItem(REFRESH_KEY) || ''; }

  function authHeaders(extra) {
    const h = Object.assign({}, extra || {});
    const t = getToken();
    if (t) h['Authorization'] = 'Bearer ' + t;
    return h;
  }

  // One renewal at a time: the server rotates the refresh token and treats a
  // re-used one as theft (it ends the whole session), so requests that hit
  // 401 together must share a single renewal.
  let renewing = null;
  function refresh() {
    if (!renewing) renewing = doRefresh().finally(() => { renewing = null; });
    return renewing;
  }
  async function doRefresh() {
    const rt = getRefresh();
    if (!rt) throw new Error('No refresh token');
    const res = await fetch('/api/auth/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: rt }),
    });
    if (!res.ok) throw new Error('Refresh failed');
    const d = await res.json();
    // The server replies { access_token, refresh_token } (older code read
    // only "token", so the renewed token was never saved).
    const at = d.access_token || d.token;
    if (!at) throw new Error('Refresh failed');
    localStorage.setItem(TOKEN_KEY, at);
    if (d.refresh_token) localStorage.setItem(REFRESH_KEY, d.refresh_token);
    return at;
  }

  /**
   * Fetch with auto-refresh-on-401. Identical signature to fetch().
   */
  async function api(url, init) {
    init = init || {};
    init.headers = authHeaders(init.headers);
    let res = await fetch(url, init);
    if (res.status === 401 && getRefresh()) {
      try {
        await refresh();
        init.headers = authHeaders(init.headers);
        res = await fetch(url, init);
      } catch (e) {
        // Renewal refused (expired / signed out elsewhere): one notice, then
        // the sign-in screen. The 401 is still returned to the caller.
        if (typeof window.showSessionExpired === 'function') window.showSessionExpired();
        else logoutLocal();
      }
    }
    return res;
  }

  /**
   * Download a stored file via signed URL flow.
   *   await MitraAPI.download('/api/unity/assets/' + id + '/download', 'myfile.unitypackage');
   */
  async function download(signedUrlEndpoint, suggestedName) {
    const r = await api(signedUrlEndpoint);
    if (!r.ok) throw new Error('Could not get download URL');
    const { url } = await r.json();
    // Trigger browser download
    const a = document.createElement('a');
    a.href = url;
    if (suggestedName) a.download = suggestedName;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => a.remove(), 0);
  }

  function logoutLocal() {
    // The dashboard's own sign-out (revokes the session on the server, clears
    // the MITRA keys, shows the sign-in overlay). There is no /login.html.
    if (typeof window.doLogout === 'function') return window.doLogout();
    // Fallback if the dashboard script isn't loaded: read the refresh token
    // BEFORE clearing, revoke it, clear MITRA keys, reload to the sign-in.
    const rt = getRefresh();
    if (rt) {
      fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: rt }),
        keepalive: true,
      }).catch(()=>{});
    }
    Object.keys(localStorage).forEach(k => {
      if (k.startsWith('mitra_') || k === 'token') localStorage.removeItem(k);
    });
    location.replace('/');
  }

  // ── Idle warning ─────────────────────────────────────────────────────────
  const IDLE_WARN_MS = 25 * 60 * 1000;   // 25 minutes
  const IDLE_KICK_MS = 30 * 60 * 1000;   // 30 minutes
  let lastActivity = Date.now();
  ['click', 'keydown', 'mousemove', 'touchstart'].forEach(evt => {
    window.addEventListener(evt, () => { lastActivity = Date.now(); }, { passive: true });
  });
  setInterval(() => {
    const idle = Date.now() - lastActivity;
    if (idle > IDLE_KICK_MS) {
      logoutLocal();
    } else if (idle > IDLE_WARN_MS && !window.__mitraIdleWarned) {
      window.__mitraIdleWarned = true;
      try { alert('You will be logged out in ~5 minutes due to inactivity.'); } catch {}
    }
  }, 60000);

  window.MitraAPI = {
    api, fetch: api, authHeaders, refresh, download, logout: logoutLocal,
    getToken, getRefresh,
  };
})();

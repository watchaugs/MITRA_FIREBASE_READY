// Moved unchanged from public/index.html (D5 split). Loaded by index.html.
// ── Master Telemetry Filter Logic ─────────────────────────────────────────────

// On load: populate state dropdown from INDIA_STATES
document.addEventListener('DOMContentLoaded', () => {
  const teleState = document.getElementById('tele-state');
  if (teleState && typeof INDIA_STATES !== 'undefined') {
    // Telemetry rows carry the state NAME, so the filter values are names too.
    INDIA_STATES.forEach(s => teleState.add(new Option(s.name, s.name)));
  }
});

// Telemetry data store (loaded from API or uses static rows as fallback)
let _teleData = null;

async function loadTelemetryData() {
  if (_teleData) return _teleData;
  const json = await safeFetch('/api/analytics/telemetry/summary');
  const fmt = sec => { const v = Number(sec) || 0; return v ? `${Math.floor(v / 60)}m ${String(v % 60).padStart(2, '0')}s` : '—'; };
  _teleData = ((json && json.data) || []).map(r => ({
    region: r.region || r.state || 'Unknown', state: r.state || r.region || '',
    users: Number(r.users) || 0, avg_seconds: Number(r.avg_module_seconds) || 0, avg_time: fmt(r.avg_module_seconds),
    drop: Number(r.drop) || 0, offline: Number(r.offline) || 0,
  }));
  return _teleData;
}

async function filterTelemetry() {
  const data   = await loadTelemetryData();
  const state   = document.getElementById('tele-state')?.value || '';
  const offline = document.getElementById('tele-offline')?.value || '';

  const filtered = data.filter(row => {
    if (state   && row.state    !== state)   return false;
    if (offline === 'high'   && row.offline <= 50) return false;
    if (offline === 'medium' && (row.offline < 20 || row.offline > 50)) return false;
    if (offline === 'low'    && row.offline >= 20) return false;
    return true;
  });

  // Update KPIs
  const totalUsers = filtered.reduce((s, r) => s + (r.users || 0), 0);
  const avgDrop    = filtered.length ? Math.round(filtered.reduce((s,r) => s + r.drop, 0) / filtered.length) : 0;
  const avgOffline = filtered.length ? Math.round(filtered.reduce((s,r) => s + r.offline, 0) / filtered.length) : 0;
  document.getElementById('tele-kpi-users').textContent   = totalUsers.toLocaleString('en-IN');
  const usersW = filtered.reduce((s, r) => s + r.users, 0);
  const avgSec = usersW ? Math.round(filtered.reduce((s, r) => s + r.avg_seconds * r.users, 0) / usersW) : 0;
  document.getElementById('tele-kpi-time').textContent    = avgSec ? `${Math.floor(avgSec / 60)}m ${String(avgSec % 60).padStart(2, '0')}s` : '—';
  document.getElementById('tele-kpi-drop').textContent    = avgDrop + '%';
  document.getElementById('tele-kpi-offline').textContent = avgOffline + '%';

  // Update label
  const parts = [];
  if (state)   parts.push(state);
  document.getElementById('tele-filter-label').textContent =
    parts.length ? 'Filtered: ' + parts.join(' · ') : 'Showing all states';

  // Render table
  const tbody = document.getElementById('tele-tbody');
  const noRes = document.getElementById('tele-no-results');
  if (!filtered.length) {
    tbody.innerHTML = '';
    if (noRes) { noRes.textContent = data.length ? 'No data matches the selected filters.' : 'No telemetry yet — press ⬇️ Sync telemetry, then 🔄 Refresh data.'; noRes.style.display = 'block'; }
    return;
  }
  if (noRes) noRes.style.display = 'none';
  tbody.innerHTML = filtered.map(r => `
    <tr>
      <td>${escHtml(r.region)}</td>
      <td>${r.users.toLocaleString('en-IN')}</td>
      <td>${r.avg_time}</td>
      <td>${r.drop}%</td>
      <td>${r.offline}%</td>
    </tr>`).join('');
}

function resetTelemetryFilters() {
  ['tele-state','tele-offline'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.selectedIndex = 0;
  });
  filterTelemetry();
}

function exportTelemetryXLSX() {
  if (typeof XLSX === 'undefined') { showToast('XLSX library not loaded'); return; }
  loadTelemetryData().then(data => {
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Telemetry');
    XLSX.writeFile(wb, 'MITRA_MasterTelemetry_' + new Date().toISOString().slice(0,10) + '.xlsx');
  });
}

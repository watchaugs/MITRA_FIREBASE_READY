// Moved unchanged from public/index.html (D5 split). Loaded by index.html.
// ════════════════════════════════════════════════════════════════════════════
// USER MANAGEMENT — Full JS Module
// ════════════════════════════════════════════════════════════════════════════

const UM_PAGE_PERMS = [
  { key:'perm_view_dashboard',   label:'🏠 Dashboard',     default_roles:['*'] },
  { key:'perm_view_curriculum',  label:'📚 Curriculum',    default_roles:['master_admin','admin','upload_authority','view_only','developer'] },
  { key:'perm_view_analytics',   label:'📊 Analytics',     default_roles:['master_admin','admin','analytics_only','data_manager','developer'] },
  { key:'perm_view_app_builder', label:'🛠️ App Manager',   default_roles:['master_admin','admin','developer','upload_authority'] },
  { key:'perm_view_ar_assets',   label:'🎮 AR Assets',     default_roles:['master_admin','admin','upload_authority','developer'] },
  { key:'perm_view_notif',       label:'🔔 Notifications', default_roles:['master_admin','admin','education_secretary','dept_education','district_officer'] },
  { key:'perm_view_users',       label:'👥 User Mgmt',     default_roles:['master_admin','admin'] },
  { key:'perm_view_legal',       label:'⚖️ Legal',         default_roles:['master_admin','admin','education_secretary'] },
  { key:'perm_view_settings',    label:'⚙️ Settings',      default_roles:['master_admin','admin','developer'] },
  { key:'perm_create_users',     label:'➕ Create Users',   default_roles:['master_admin','admin'] },
  { key:'perm_delete_users',     label:'🗑️ Delete Users',   default_roles:['master_admin'] },
  { key:'perm_publish_apps',     label:'🚀 Publish Apps',  default_roles:['master_admin','admin','developer'] },
  { key:'perm_export_data',      label:'📥 Export Data',   default_roles:['master_admin','admin','analytics_only','data_manager'] },
  { key:'perm_manage_compliance',label:'🛡️ Compliance',    default_roles:['master_admin','admin','education_secretary'] },
  { key:'perm_view_ads',         label:'📣 Advertisements', default_roles:['master_admin'] },
  { key:'perm_manage_ads',       label:'📣 Manage Ads',     default_roles:['master_admin'] },
  { key:'perm_edit_dashboard',   label:'✏️ Edit Dashboard',    default_roles:['master_admin','admin'] },
  { key:'perm_edit_curriculum',  label:'📝 Edit Curriculum',   default_roles:['master_admin','admin','education_secretary'] },
  { key:'perm_view_quiz',        label:'🧩 View Quiz',         default_roles:['master_admin','admin','education_secretary','developer'] },
  { key:'perm_edit_quiz',        label:'📝 Edit Quiz',         default_roles:['master_admin','admin'] },
  { key:'perm_upload_unity',     label:'🎮 Upload Unity',      default_roles:['master_admin','admin','developer','upload_authority'] },
  { key:'perm_approve_content',  label:'✅ Approve Content',   default_roles:['master_admin','admin','dept_education'] },
  { key:'perm_view_geofence',    label:'📍 View Geofences',    default_roles:['master_admin','admin','developer'] },
  { key:'perm_manage_geo',       label:'📍 Manage Geofences',  default_roles:['master_admin','admin'] },
  { key:'perm_send_notif',       label:'📨 Send Notifications', default_roles:['master_admin','admin'] },
  { key:'perm_replay_analytics', label:'🔁 Replay Analytics',  default_roles:['master_admin','admin','district_officer','analytics_only'] },
];

const ROLE_PRESETS = {
  master_admin:       UM_PAGE_PERMS.map(p=>p.key),
  admin:              UM_PAGE_PERMS.filter(p=>!['perm_delete_users'].includes(p.key)).map(p=>p.key),
  education_secretary:['perm_view_dashboard','perm_view_curriculum','perm_view_analytics','perm_view_notif','perm_view_legal','perm_view_settings','perm_export_data','perm_manage_compliance'],
  dept_education:     ['perm_view_dashboard','perm_view_curriculum','perm_view_analytics','perm_view_notif','perm_view_legal','perm_export_data'],
  district_officer:   ['perm_view_dashboard','perm_view_curriculum','perm_view_analytics','perm_view_notif','perm_export_data'],
  developer:          ['perm_view_dashboard','perm_view_curriculum','perm_view_analytics','perm_view_app_builder','perm_view_ar_assets','perm_publish_apps','perm_view_settings','perm_export_data'],
  data_manager:       ['perm_view_dashboard','perm_view_analytics','perm_export_data'],
  analytics_only:     ['perm_view_dashboard','perm_view_analytics','perm_export_data'],
  upload_authority:   ['perm_view_dashboard','perm_view_curriculum','perm_view_ar_assets','perm_publish_apps'],
  view_only:          ['perm_view_dashboard','perm_view_curriculum','perm_view_analytics'],
};

let umPage = 1, umSelected = new Set(), umAllUsers = [];

function buildPermsGrid(containerId, roleKey = '') {
  const perms = ROLE_PRESETS[roleKey] || [];
  const el = document.getElementById(containerId);
  if (!el) return;
  el.innerHTML = UM_PAGE_PERMS.map(p => `
    <label style="display:flex;align-items:center;gap:6px;padding:5px 8px;background:var(--bg3);border:1px solid var(--border);border-radius:6px;cursor:pointer;font-size:11px">
      <input type="checkbox" name="${containerId}-perm" value="${p.key}" ${perms.includes(p.key)?'checked':''}>
      <span>${p.label}</span>
    </label>`).join('');
}

function applyRolePreset(role, prefix='cu') {
  const perms = ROLE_PRESETS[role] || [];
  const grid = document.getElementById(`${prefix}-perms-grid`);
  if (!grid) return;
  grid.querySelectorAll('input[type=checkbox]').forEach(cb => {
    cb.checked = perms.includes(cb.value);
  });
}

function getCheckedPerms(containerId) {
  return [...document.querySelectorAll(`#${containerId} input[type=checkbox][name*=perm]:checked`)].map(c=>c.value);
}

function initUserManagementPage() {
  // Populate state selects
  ['um-filter-state','cu-state','eu-state'].forEach(id => {
    const el = document.getElementById(id);
    if (el && typeof INDIA_STATES !== 'undefined') {
      while (el.options.length > 1) el.remove(1);
      // "All India" grants nationwide access (createUser maps it to null).
      // Only on the create/edit user selects, not the list filter.
      if (id === 'cu-state' || id === 'eu-state') {
        el.appendChild(new Option('All India', 'All India'));
      }
      INDIA_STATES.forEach(s => { const o = new Option(s.name, s.name); el.appendChild(o); });
    }
  });
  buildPermsGrid('cu-perms-grid');
  buildPermsGrid('eu-perms-grid');
  loadUserList();
}

function populateCuDistrict() {
  const state = document.getElementById('cu-state')?.value;
  const el = document.getElementById('cu-district');
  if (!el) return;
  el.innerHTML = '<option value="">All Districts</option>';
  if (state && typeof INDIA_DISTRICTS !== 'undefined') {
    const stateCode = (typeof INDIA_STATES !== 'undefined') ? (INDIA_STATES.find(s=>s.name===state)||{}).code : '';
    const dists = INDIA_DISTRICTS[stateCode] || [];
    dists.forEach(d => el.appendChild(new Option(d,d)));
  }
}

async function loadUserList() {
  const tbody = document.getElementById('um-user-tbody');
  if (tbody) tbody.innerHTML = '<tr><td colspan="10" style="text-align:center;padding:24px;color:var(--text3)">Loading…</td></tr>';

  const state  = document.getElementById('um-filter-state')?.value || '';
  const role   = document.getElementById('um-filter-role')?.value || '';
  const status = document.getElementById('um-filter-status')?.value || '';
  const q      = document.getElementById('um-search')?.value.toLowerCase() || '';
  
  const pageNum = typeof umPage !== 'undefined' ? umPage : 1;
  const params = new URLSearchParams({ page: pageNum, limit: 20 });
  
  if (state)  params.set('state', state);
  if (role)   params.set('role',  role);
  if (status) params.set('active', status === 'active' ? 'true' : status === 'inactive' ? 'false' : '');
  if (q)      params.set('q', q);

  let users = [];
  const res = await safeFetch('/api/users?' + params.toString(), {}, true);
  
  // Intelligently catch whatever real data the backend sends, NO fake fallbacks
  if (res?.data) {
    users = res.data;
  } else if (res?.users) {
    users = res.users;
  } else if (Array.isArray(res)) {
    users = res;
  }

  umAllUsers = users;
  renderUserTable(users);
  if (typeof updateUmKpis === 'function') updateUmKpis(users);
}

const ROLE_LABELS = {
  master_admin:'🔴 Master Admin', admin:'🟠 Admin', district_officer:'🟡 District Officer',
  education_secretary:'🟢 Edu. Secretary', dept_education:'🔵 Dept. Education',
  developer:'🟣 Developer', data_manager:'⚪ Data Manager',
  view_only:'⬜ View Only', analytics_only:'📊 Analytics Only', upload_authority:'📤 Upload Auth'
};

function renderUserTable(users) {
  const tbody = document.getElementById('um-user-tbody');
  if (!tbody) return;
  if (!users.length) { tbody.innerHTML = '<tr><td colspan="10" style="text-align:center;padding:28px;color:var(--text3)">No users found</td></tr>'; return; }
  tbody.innerHTML = users.map(u => {
    const isSelected = umSelected.has(u.id);
    const lastLogin = u.last_login_at ? new Date(u.last_login_at).toLocaleDateString('en-IN') : '—';
    const statusBadge = u.is_active
      ? '<span class="tag tag-g" style="font-size:9px">Active</span>'
      : '<span class="tag" style="background:rgba(71,85,105,.3);color:var(--text2);font-size:9px">Inactive</span>';
    return `<tr style="${isSelected?'background:rgba(99,102,241,.08)':''}">
      <td><input type="checkbox" class="um-row-cb" data-id="${u.id}" ${isSelected?'checked':''} onchange="toggleUserSelect('${u.id}',this.checked)"></td>
      <td><div style="font-weight:600;font-size:12px">${escHtml(u.full_name)}</div><div style="font-size:10px;color:var(--text2)">${escHtml(u.designation||'')}</div></td>
      <td style="font-size:11px">${escHtml(u.email)}</td>
      <td style="font-size:11px">${escHtml(u.phone||'—')}</td>
      <td>${escHtml(ROLE_LABELS[u.role]||u.role)}</td>
      <td style="font-size:11px">${escHtml(u.assigned_state||'—')}</td>
      <td style="font-size:11px">${escHtml(u.assigned_district||'—')}</td>
      <td>${statusBadge}</td>
      <td style="font-size:11px">${lastLogin}</td>
      <td>
        <div style="display:flex;gap:4px">
          <button class="btn btn-s" style="font-size:10px;padding:3px 8px" onclick="openEditUser('${u.id}')">✏️</button>
          <button class="btn btn-s" style="font-size:10px;padding:3px 8px;color:#ef4444;border-color:rgba(239,68,68,.3)" onclick="deleteUser('${u.id}')">🗑️</button>
        </div>
      </td>
    </tr>`;
  }).join('');
  const info = document.getElementById('um-page-info');
  if (info) info.textContent = `${users.length} user${users.length!==1?'s':''} shown`;
}

function updateUmKpis(users) {
  const total    = users.length;
  const active   = users.filter(u=>u.is_active).length;
  const inactive = total - active;
  const states   = new Set(users.map(u=>u.assigned_state).filter(Boolean)).size;
  const set = (id,v) => { const e=document.getElementById(id); if(e) e.textContent=v; };
  set('um-kpi-total',total); set('um-kpi-active',active); set('um-kpi-inactive',inactive); set('um-kpi-states',states);
}

function toggleUserSelect(id, checked) {
  checked ? umSelected.add(id) : umSelected.delete(id);
  updateBulkBar();
}

function toggleSelectAllUsers(checked) {
  document.querySelectorAll('.um-row-cb').forEach(cb => {
    cb.checked = checked;
    toggleUserSelect(cb.dataset.id, checked);
  });
  updateBulkBar();
}

function updateBulkBar() {
  const bar = document.getElementById('um-bulk-bar');
  const cnt = document.getElementById('um-selected-count');
  if (bar) bar.style.display = umSelected.size > 0 ? 'flex' : 'none';
  if (cnt) cnt.textContent = `${umSelected.size} selected`;
}

function clearUmSelection() {
  umSelected.clear();
  document.querySelectorAll('.um-row-cb').forEach(cb => cb.checked = false);
  const all = document.getElementById('um-select-all');
  if (all) all.checked = false;
  updateBulkBar();
}

async function applyBulkRole() {
  const role = document.getElementById('um-bulk-role')?.value;
  if (!role || !umSelected.size) return;
  const ids = [...umSelected];
  const data = await safeFetch('/api/users/bulk-update', { method:'POST', body:JSON.stringify({ ids, updates: { role } }) });
  if (data?.success) {
    showToast(`✅ Role updated to ${ROLE_LABELS[role]||role} for ${ids.length} users`);
    clearUmSelection(); loadUserList();
  }
}

async function bulkToggleStatus(active) {
  const ids = [...umSelected];
  if (!ids.length) return;
  const data = await safeFetch('/api/users/bulk-update', { method:'POST', body:JSON.stringify({ ids, updates: { is_active: active } }) });
  if (data?.success) {
    showToast(`✅ ${ids.length} users ${active?'activated':'deactivated'}`);
    clearUmSelection(); loadUserList();
  }
}

async function bulkDelete() {
  const ids = [...umSelected];
  if (!ids.length) return;
  if (!confirm(`Permanently DELETE ${ids.length} user(s)? They will be deactivated and then removed from the database. This cannot be undone.`)) return;
  // Per spec: deactivate at the backend, then hard-delete from the DB + list.
  await safeFetch('/api/users/bulk-delete', { method:'POST', body:JSON.stringify({ ids }) }, true); // deactivate
  let deleted = 0;
  for (const id of ids) {
    const d = await safeFetch(`/api/users/${encodeURIComponent(id)}`, { method:'DELETE' }, true);
    if (d) deleted++;
  }
  showToast(`🗑️ ${deleted} user(s) deleted`);
  clearUmSelection(); loadUserList();
}

function openEditUser(id) {
  const user = umAllUsers.find(u => u.id === id);
  if (!user) { showToast('⚠️ Error: Could not find user data'); return; }
  document.getElementById('eu-id').value = user.id;
  const titleEl = document.getElementById('edit-user-title');
  if (titleEl) titleEl.innerText = `Edit: ${user.full_name || user.email}`;
  if (!document.querySelector('#eu-perms-grid input[type=checkbox]')) buildPermsGrid('eu-perms-grid');
  const roleSelect = document.getElementById('user-role-select');
  if (roleSelect) roleSelect.value = user.role;
  // Show the permissions this user really has (saved list, else the role preset)
  const perms = Array.isArray(user.ui_permissions) ? user.ui_permissions : (ROLE_PRESETS[user.role] || []);
  document.querySelectorAll('#eu-perms-grid input[type=checkbox]').forEach(cb => { cb.checked = perms.includes(cb.value); });
  const btn = document.getElementById('edit-status-btn');
  if (btn) {
    btn.dataset.active = String(user.is_active !== false);
    btn.innerText = user.is_active !== false ? 'Disable Account' : 'Enable Account';
    btn.style.background = user.is_active !== false ? '#10b981' : '#ef4444';
  }
  const mfa = document.getElementById('eu-mfa'); if (mfa) mfa.checked = user.mfa_required === true;
  openModal('modal-edit-user');
} // <-- DO NOT DELETE THIS BRACKET!


// =========================================================================
// YOUR SUBMIT FUNCTIONS (Paste these right below that closing bracket!)
// =========================================================================

// ════════════════════════════════════════════════════════════════════════════
// USER CREATION & EDITING SUBMITS
// ════════════════════════════════════════════════════════════════════════════

async function createUser() {
  // 1. Gather User Details from modal-create-user (the single, authoritative Create User modal)
  const fullName = document.getElementById('cu-name')?.value?.trim();
  const email    = document.getElementById('cu-email')?.value?.trim();
  const phone    = document.getElementById('cu-phone')?.value?.trim();
  const role     = document.getElementById('cu-role')?.value;
  const password = document.getElementById('cu-password')?.value;
  const state    = document.getElementById('cu-state')?.value;
  const district = document.getElementById('cu-district')?.value;

  // 2. Validate basics so the backend doesn't reject it (Prevents 400 Errors)
  if (!fullName || !email || !role) {
    if(typeof showToast === 'function') showToast('⚠️ Name, Email, and Role are required');
    return;
  }

  // 3. Send the exact ticked permissions (the server maps them)
  const checkedArray = getCheckedPerms('cu-perms-grid');
  const data = await safeFetch('/api/users', {
    method: 'POST',
    body: JSON.stringify({
      full_name: fullName,
      email: email,
      phone: phone,
      role: role,
      assigned_state: state === 'All India' ? null : state,
      assigned_district: district,
      permissions: checkedArray
    })
  });

  // 6. Handle UI Updates if successful
  if (data) {
    // The server already emailed the set-password link (this used to send a second email)
    showToast('✅ User created — set-password email sent to ' + email);

    closeModal('modal-create-user');
    if(typeof loadUserList === 'function') loadUserList(); 
    
    // Clear fields for the next time the modal opens
    document.getElementById('cu-name').value = '';
    document.getElementById('cu-email').value = '';
    document.getElementById('cu-password').value = '';
    document.getElementById('cu-role').value = '';
  }
}

async function saveUserEdit() {
  const id   = document.getElementById('eu-id')?.value;
  const role = document.getElementById('user-role-select')?.value;
  if (!id) { showToast('⚠️ No user selected'); return; }
  const body = {
    role,
    permissions: getCheckedPerms('eu-perms-grid'),                      // exact ticked boxes
    is_active: document.getElementById('edit-status-btn')?.dataset.active !== 'false',
    mfa_required: !!document.getElementById('eu-mfa')?.checked,
  };
  const data = await safeFetch(`/api/users/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(body) });
  if (data) {
    closeModal('modal-edit-user');
    showToast('✅ User updated — new permissions apply at their next sign-in');
    loadUserList();
  }
}

async function deleteUser(id) {
  if (!confirm('Permanently delete this dashboard account? (DPDP Right to Erasure)')) return;
  const data = await safeFetch(`/api/users/${encodeURIComponent(id)}`, { method:'DELETE' });
  if (!data) return;
  showToast('🗑️ User deleted');
  loadUserList();
}

function umChangePage(delta) {
  umPage = Math.max(1, umPage + delta);
  loadUserList();
}

async function handleUserXlsxImport(input) {
  // Real import: one row per user (columns as in "Download Template").
  // Each new user gets the set-password email from the server.
  const file = input.files[0];
  if (!file) return;
  if (typeof XLSX === 'undefined') { showToast('Spreadsheet reader not loaded — refresh and try again'); return; }
  try {
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
    if (!rows.length) { showToast('The file has no rows'); input.value = ''; return; }
    if (rows.length > 200) { showToast('Import at most 200 users per file (Gmail sending limits)'); input.value = ''; return; }
    if (!confirm(`Create ${rows.length} dashboard account(s) from ${file.name}? Each person receives a set-password email.`)) { input.value = ''; return; }
    let ok = 0, skipped = [];
    for (const [n, r] of rows.entries()) {
      const email = String(r.email || '').trim().toLowerCase();
      const role = String(r.role || 'view_only').trim();
      if (!r.full_name || !email) { skipped.push(`row ${n + 2}: name/email missing`); continue; }
      const res = await fetch('/api/users', {
        method: 'POST', headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ full_name: String(r.full_name).trim(), email, phone: String(r.phone || ''), role,
          assigned_state: r.assigned_state || 'All India', assigned_district: r.assigned_district || null,
          permissions: ROLE_PRESETS[role] || ROLE_PRESETS.view_only }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok) ok++; else skipped.push(`row ${n + 2} (${email}): ${d.error || res.status}`);
    }
    showToast(`✅ ${ok} user(s) created` + (skipped.length ? ` · ${skipped.length} skipped` : ''));
    if (skipped.length) console.warn('User import — skipped rows:\n' + skipped.join('\n'));
    if (skipped.length) alert('Skipped rows:\n' + skipped.slice(0, 20).join('\n') + (skipped.length > 20 ? `\n…and ${skipped.length - 20} more` : ''));
    loadUserList();
  } catch (e) {
    showToast('❌ Could not read the file: ' + e.message);
  } finally {
    input.value = '';
  }
}

function downloadUserTemplate(e) {
  e.preventDefault();
  const csv = 'full_name,email,phone,employee_id,designation,department,assigned_state,assigned_district,role\nRahul Sharma,rahul@edu.gov.in,+91 98765 43210,EDU-001,Education Officer,School Education,Uttar Pradesh,Lucknow,district_officer\n';
  const a = document.createElement('a');
  a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
  a.download = 'MITRA_UserImport_Template.csv';
  a.click();
  showToast('📄 Template downloaded');
}

// ════════════════════════════════════════════════════════════════════════════
// COMPLIANCE CHECKLIST JS
// ════════════════════════════════════════════════════════════════════════════

// Re-run every live check now (POST /run-audit), then refresh everything on the page.
// Helper #13 — the "🔄 Re-run checks" button on the findings card.
async function refreshComplianceChecklist() {
  const d = await safeFetch('/api/compliance/run-audit', { method: 'POST', body: '{}' });
  if (!d) return;
  showToast(`🔄 Checks re-run: ${d.passed}/${d.total} passing`);
  refreshComplianceStatus(true);
}

async function loadComplianceScore() {
  const data = await safeFetch('/api/compliance/score');
  if (!data) return; // safeFetch already shows an error toast on failure

  const scoreEl = document.getElementById('compliance-score');
  if (scoreEl) scoreEl.textContent = `${data.score}%`;

  const detailEl = document.getElementById('compliance-score-detail');
  if (detailEl) {
    detailEl.textContent = `${data.passed}/${data.total} checks passed`;
  }

  const barEl = document.getElementById('compliance-score-bar');
  if (barEl) barEl.style.width = `${data.score}%`;

  // Count open (failed) checks by severity, and how many are resolved (passed)
  const checks = data.checks || [];
  const openBySeverity = { critical: 0, high: 0, medium: 0 };
  let resolved = 0;
  checks.forEach(c => {
    if (c.pass) resolved++;
    else if (openBySeverity[c.severity] !== undefined) openBySeverity[c.severity]++;
  });

  const setTag = (id, count, label) => {
    const el = document.getElementById(id);
    if (el) el.textContent = `${count} ${label}`;
  };
  setTag('compliance-tag-critical', openBySeverity.critical, 'Critical');
  setTag('compliance-tag-high',     openBySeverity.high,     'High');
  setTag('compliance-tag-medium',   openBySeverity.medium,   'Medium');
  setTag('compliance-tag-resolved', resolved,                'Resolved');

  // Last audited / next review (next review = 90 days after the audit date)
  if (data.audited_at) {
    const auditedDate = new Date(data.audited_at);
    const lastEl = document.getElementById('compliance-last-audited');
    if (lastEl) lastEl.textContent = auditedDate.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

    const nextEl = document.getElementById('compliance-next-review');
    if (nextEl) {
      const nextDate = new Date(auditedDate);
      nextDate.setDate(nextDate.getDate() + 90);
      nextEl.textContent = nextDate.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    }
  }
}

function refreshComplianceStatus(silent) {
  if (!silent) showToast('🔄 Refreshing compliance status…');
  loadComplianceScore();
  if (typeof renderDPDPATracker === 'function') renderDPDPATracker();
  if (typeof loadAuditFindings === 'function') loadAuditFindings();
  if (typeof loadComplianceSettings === 'function') loadComplianceSettings();
  if (typeof loadComplianceOfficers === 'function') loadComplianceOfficers();
  if (typeof loadConsentCounts === 'function') loadConsentCounts();
  if (typeof loadDataRequests === 'function') loadDataRequests();
  if (typeof loadProgressBackupSummary === 'function') loadProgressBackupSummary();
}

// ── Student progress backup (student_progress) ──────────────────────────────
async function loadProgressBackupSummary() {
  const el = document.getElementById('pb-summary');
  if (!el) return;
  const d = await safeFetch('/api/compliance/progress-backups/summary', { silent: true });
  if (!d) { el.textContent = 'Summary: national staff only.'; return; }
  el.textContent = `${d.total} students have a backup · saved in the last day: ${d.last_1d} · last 7 days: ${d.last_7d} · older than 30 days: ${d.older_than_30d}`;
}

function _pbFmt(iso) {
  if (!iso) return '—';
  const t = new Date(iso);
  return isNaN(t) ? '—' : t.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

async function checkProgressBackup() {
  const id = (document.getElementById('pb-student-id').value || '').trim();
  const out = document.getElementById('pb-result');
  if (!id) { showToast('⚠️ Enter the student ID'); return; }
  out.textContent = 'Loading…';
  const d = await safeFetch('/api/compliance/progress-backup/' + encodeURIComponent(id));
  if (!d) { out.textContent = ''; return; }
  const b = d.backup;
  if (!b) {
    out.innerHTML = '<b>No backup yet.</b> Server quiz attempts: ' + escHtml(String(d.server_quiz_attempts)) + '.';
    return;
  }
  out.innerHTML = '<b>Last saved:</b> ' + escHtml(_pbFmt(b.updated_at))
    + ' · XP ' + escHtml(String(b.xp)) + ' · streak ' + escHtml(String(b.streak_days))
    + ' · badges ' + escHtml(String(b.badges)) + ' · quizzes tried ' + escHtml(String(b.quizzes_tried))
    + ' · lessons watched ' + escHtml(String(b.lessons_watched)) + ' · hero cards ' + escHtml(String(b.hero_cards))
    + '<br>Server quiz attempts: ' + escHtml(String(d.server_quiz_attempts))
    + (b.rebuilt_at ? ' · last rebuilt ' + escHtml(_pbFmt(b.rebuilt_at)) : '')
    + (b.schema < 2 ? ' · <span style="color:#fcd34d">saved by an older app version (no hero cards / lesson XP)</span>' : '');
}

async function rebuildProgressBackup() {
  const id = (document.getElementById('pb-student-id').value || '').trim();
  if (!id) { showToast('⚠️ Enter the student ID'); return; }
  if (!confirm('Rebuild this student\'s progress from server records?\nIt only raises progress (best quiz scores, lessons and quizzes opened) and is logged.')) return;
  const d = await safeFetch('/api/compliance/progress-backup/' + encodeURIComponent(id) + '/rebuild', { method: 'POST', body: '{}' });
  if (!d) return;
  if (!d.rebuilt) { showToast('ℹ️ ' + (d.message || 'Nothing to rebuild')); return; }
  const c = d.counts || {};
  showToast(`✅ Rebuilt: ${c.quizzes || 0} quiz scores, ${c.opened || 0} lessons/quizzes opened. The student gets it at their next sign-in.`);
  checkProgressBackup();
}

// ── Student data-requests queue (DPDPA Right to Erasure / data copy) ─────────
async function loadDataRequests() {
  const listEl = document.getElementById('data-requests-list');
  const badgeEl = document.getElementById('dr-pending-badge');
  if (!listEl) return;
  const data = await safeFetch('/api/compliance/data-requests', { silent: true });
  if (!data) {
    listEl.innerHTML = '<div style="font-size:12px;color:var(--text2);padding:8px">Could not load requests.</div>';
    return;
  }
  if (badgeEl) badgeEl.textContent = (data.pending || 0) + ' pending' + (data.overdue ? ' · ' + data.overdue + ' overdue' : '');
  const rows = data.requests || [];
  if (!rows.length) {
    listEl.innerHTML = '<div style="font-size:12px;color:var(--text3);padding:8px">No student data requests.</div>';
    return;
  }
  const fmtDate = (v) => {
    try {
      const d = v && v._seconds ? new Date(v._seconds * 1000)
        : (v && v.seconds ? new Date(v.seconds * 1000) : new Date(v));
      return isNaN(d) ? '—' : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    } catch (_) { return '—'; }
  };
  listEl.innerHTML = `
    <table class="data-table" style="width:100%">
      <thead><tr>
        <th>Student</th><th>Type</th><th>State / Class</th><th>Requested</th><th>Due</th><th>Status</th><th>Action</th>
      </tr></thead>
      <tbody>
      ${rows.map(r => {
        const status = escHtml(r.status || 'pending');
        const typeLabel = r.type === 'deletion' ? '🗑️ Erasure' : '⬇️ Data copy';
        const isPending = (r.status || 'pending') === 'pending';
        return `<tr>
          <td>${escHtml(r.student_name || r.student_id || '—')}<div style="font-size:10px;color:var(--text3)">${escHtml(r.student_id || '')}</div></td>
          <td>${typeLabel}</td>
          <td>${escHtml([r.state, r.class].filter(Boolean).join(' · ') || '—')}</td>
          <td>${fmtDate(r.requested_at)}</td>
          <td style="${r.overdue ? 'color:#f87171;font-weight:600' : ''}">${r.due_at ? fmtDate(r.due_at) : '—'}${r.overdue ? ' · overdue' : ''}</td>
          <td><span class="tag ${isPending ? '' : 'tag-g'}">${status}</span></td>
          <td>${r.type !== 'deletion' && r.student_id
            ? `<button class="btn btn-s btn-xs" style="margin-right:4px" title="Download everything MITRA holds about this student (JSON) to send them" onclick="downloadDataCopy('${jsq(r.student_id)}')">⬇️ Data copy</button>`
            : ''}${isPending
            ? `<button class="btn btn-s btn-xs" onclick="actionDataRequest('${jsq(r.id)}','actioned')">Mark done</button>`
            : `<span style="font-size:10px;color:var(--text3)">by ${escHtml(r.actioned_by || '—')}</span>`}</td>
        </tr>`;
      }).join('')}
      </tbody>
    </table>`;
}

// Helpdesk: change a student's home state when the family has moved (rule F1).
async function changeHomeState() {
  const id = (document.getElementById('hs-student-id').value || '').trim();
  const state = document.getElementById('hs-state').value;
  const reason = (document.getElementById('hs-reason').value || '').trim();
  if (!id || !state || reason.length < 5) { showToast('⚠️ Enter the student ID, the new state and the reason.'); return; }
  const data = await safeFetch('/api/compliance/students/' + encodeURIComponent(id) + '/home-state', {
    method: 'POST', body: JSON.stringify({ state, reason })
  });
  if (data?.success) {
    showToast('✅ Home state changed: ' + (data.from || '—') + ' → ' + data.to);
    document.getElementById('hs-reason').value = '';
  }
}
(function fillHomeStateOptions() {
  const sel = document.getElementById('hs-state');
  if (!sel || !Array.isArray(window.MITRA_STATES)) return;
  sel.innerHTML = '<option value="">New home state…</option>' + window.MITRA_STATES
    .map(s => '<option value="' + escHtml(s.name) + '">' + escHtml(s.name) + '</option>').join('');
})();

// DPDPA right of access: one JSON file with the student's profile, progress,
// consent, quiz attempts and telemetry, for the officer to send to the family.
async function downloadDataCopy(studentId) {
  const data = await safeFetch('/api/compliance/data-export/' + encodeURIComponent(studentId));
  if (!data || !data.user_id) return;
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `MITRA_data_copy_${studentId}_${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  showToast('⬇️ Data copy downloaded — send it to the student, then press Mark done');
}

async function actionDataRequest(id, status) {
  const data = await safeFetch('/api/compliance/data-requests/' + encodeURIComponent(id) + '/action', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  if (data && data.success) {
    if (typeof showToast === 'function') showToast('✅ Request marked ' + status);
    loadDataRequests();
  } else if (typeof showToast === 'function') {
    showToast('⚠️ Could not update the request');
  }
}

// loadNotifAnalyticsSubTab — canonical version defined above
// Hook into switchAnTab

// (D5) The users-page hook moved into showPage above.

// Init compliance checklist on page load if legal page is active
document.addEventListener('DOMContentLoaded', () => {
  // Populate tenant state filter
  const sfEl = document.getElementById('tf-filter-state');
  if (sfEl && typeof INDIA_STATES !== 'undefined') {
    while (sfEl.options.length > 1) sfEl.remove(1);
    INDIA_STATES.forEach(s => { const o = new Option(s.name, s.name); sfEl.appendChild(o); });
  }
});


// ── Auth-aware file export ───────────────────────────────────────────────────
async function exportWithAuth(url, filename) {
  try {
    showToast('⏳ Preparing export…');
    const res = await fetch(url, { headers: authHeaders() });
    if (res.status === 401) { showSessionExpired(); return; }
    if (!res.ok) { showToastError('Export failed: ' + res.statusText); return; }
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename || 'export';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    showToast('✅ Export downloaded');
  } catch(e) {
    showToastError('Export error: ' + e.message);
  }
}

// ════════════════════════════════════════════════════════════════════════════
// Shared helpers (former stub block — dead/overriding stubs removed during cleanup)
// openPopup · loadQuizAnalyticsDeep · updateUmDistricts are live implementations.
//
// ════════════════════════════════════════════════════════════════════════════
















function openPopup(url, title) {
  if (url) window.open(url, title || '_blank', 'width=800,height=600,noopener,noreferrer');
}


// loadNotifAnalyticsSubTab — canonical async version defined above (line ~9092)

// loadQuizAnalyticsDeep — fetches /api/quiz/analytics/deep and renders into #qa-deep-insights
async function loadQuizAnalyticsDeep() {
  // Reads /api/quiz/analytics/deep → { overview, by_subject[], by_state[] }.
  // Shows honest empty/failed states — never invented numbers.
  const container = document.getElementById('qa-deep-insights');
  if (!container) return;
  container.innerHTML = '<div style="text-align:center;padding:24px;color:var(--text2)">Loading deep analytics…</div>';
  const data = await safeFetch('/api/quiz/analytics/deep?days=30');
  if (!data) { container.innerHTML = '<div style="color:var(--text2);padding:20px">Failed to load deep analytics</div>'; return; }
  const o = data.overview || {};
  if (!o.total_attempts) {
    container.innerHTML = '<div style="color:var(--text2);padding:20px;text-align:center">No quiz attempts yet — insights appear once students start taking quizzes.</div>';
    return;
  }
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const subj   = (data.by_subject || []).slice().sort((a, b) => a.avg_score - b.avg_score);
  const states = (data.by_state   || []).slice().sort((a, b) => b.avg_score - a.avg_score);
  const row = (l, r, tag) => `<div style="display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px solid var(--border);font-size:12px"><span>${l}</span><span class="tag ${tag}" style="font-size:10px">${r}</span></div>`;
  container.innerHTML = `
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:16px">
      <div class="kpi-card"><div class="kpi-val">${Number(o.total_attempts).toLocaleString('en-IN')}</div><div class="kpi-lbl">Attempts</div></div>
      <div class="kpi-card"><div class="kpi-val">${o.avg_score}%</div><div class="kpi-lbl">Avg Score</div></div>
      <div class="kpi-card" style="border-color:rgba(16,185,129,.3)"><div class="kpi-val" style="color:#6ee7b7">${o.pass_rate}%</div><div class="kpi-lbl">Pass Rate (≥40%)</div></div>
      <div class="kpi-card"><div class="kpi-val">${Math.round((o.avg_time_secs || 0) / 60)}m</div><div class="kpi-lbl">Avg Time</div></div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">
      <div class="card">
        <div class="card-title" style="font-size:12px">🏆 States by Avg Score</div>
        ${states.length ? states.slice(0, 8).map(s => row(esc(s.state) + ` <span style="color:var(--text2)">(${s.attempts})</span>`, s.avg_score + '%', 'tag-g')).join('') : '<div style="color:var(--text2);font-size:12px;padding:8px 0">No state data yet</div>'}
      </div>
      <div class="card">
        <div class="card-title" style="font-size:12px">📉 Subjects Needing Support</div>
        ${subj.length ? subj.slice(0, 8).map(s => row('⚠️ ' + esc(s.subject) + ` <span style="color:var(--text2)">· pass ${s.pass_rate}%</span>`, s.avg_score + '%', 'tag-r')).join('') : '<div style="color:var(--text2);font-size:12px;padding:8px 0">No subject data yet</div>'}
      </div>
    </div>`;
}

//-----------------------------------------
  
// --- SECURE OFFLINE DISTRICT POPULATORS ---

  
function updateUmDistricts() {
    const stateSelect = document.getElementById('um-filter-state');
    const districtDropdown = document.getElementById('um-filter-district');
    if (!districtDropdown || !stateSelect) return;

    // Get the selected text
    const stateName = stateSelect.options[stateSelect.selectedIndex].text;

    // Clear the box
    districtDropdown.innerHTML = '<option value="">All Districts</option>';
    if (!stateName || stateName.includes("All")) return;

    // Find the state code to unlock the local dictionary
    const stateObj = INDIA_STATES.find(s => s.name === stateName || s.code === stateName);
    const stateCode = stateObj ? stateObj.code : stateName;

    // Populate from the local secure list
    const districts = INDIA_DISTRICTS[stateCode] || [];
    districts.forEach(dist => {
        districtDropdown.add(new Option(dist, dist));
    });
}

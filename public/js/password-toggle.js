// Moved unchanged from public/index.html (D5 split). Loaded by index.html.
// ── Password show/hide toggle ─────────────────────────────────────
function togglePwdVisibility(inputId, btnId) {
  const inp = document.getElementById(inputId);
  const btn = document.getElementById(btnId);
  if (!inp) return;
  if (inp.type === 'password') {
    inp.type = 'text';
    if (btn) btn.textContent = '🙈';
  } else {
    inp.type = 'password';
    if (btn) btn.textContent = '👁';
  }
}

// ── Build the full page-access grid with Access + Edit toggles ────
const FULL_PAGE_PERMS = [
  { key:'perm_view_dashboard',    label:'🏠 Dashboard',         editKey:'perm_edit_dashboard' },
  { key:'perm_view_curriculum',   label:'📚 Curriculum Map',    editKey:'perm_edit_curriculum' },
  { key:'perm_view_analytics',    label:'📊 Analytics',         editKey:'perm_export_data' },
  { key:'perm_view_app_builder',  label:'🛠️ App Manager',       editKey:'perm_publish_apps' },
  { key:'perm_view_ar_assets',    label:'🎮 AR Assets',         editKey:'perm_upload_unity' },
  { key:'perm_view_notif',        label:'🔔 Notifications',     editKey:'perm_send_notif' },
  { key:'perm_view_legal',        label:'⚖️ Legal / Compliance', editKey:'perm_manage_compliance' },
  { key:'perm_view_ads',          label:'📣 Advertisements',    editKey:'perm_manage_ads' },
  { key:'perm_view_users',        label:'👥 User Management',   editKey:'perm_create_users' },
  { key:'perm_view_geofence',     label:'📍 Geofence',          editKey:'perm_manage_geo' },
  { key:'perm_view_quiz',         label:'📝 Quiz Manager',      editKey:'perm_edit_quiz' },
];

function buildFullPermsGrid(containerId, roleKey) {
  const el = document.getElementById(containerId);
  if (!el) return;
  const preset = (typeof ROLE_PRESETS !== 'undefined' && ROLE_PRESETS[roleKey]) ? ROLE_PRESETS[roleKey] : [];
  el.innerHTML = FULL_PAGE_PERMS.map(p => `
    <div style="display:flex;align-items:center;justify-content:space-between;padding:7px 10px;background:var(--bg2);border:1px solid var(--border);border-radius:7px">
      <span style="font-size:12px;font-weight:500">${p.label}</span>
      <div style="display:flex;align-items:center;gap:12px">
        <div style="display:flex;align-items:center;gap:5px">
          <span style="font-size:10px;color:var(--text2)">Access</span>
          <label class="toggle-wrap" style="width:34px;height:18px">
            <input type="checkbox" value="${p.key}" name="${containerId}-perm" ${preset.includes(p.key)?'checked':''}>
            <span class="toggle-slider" style="border-radius:9px"></span>
          </label>
        </div>
        <div style="display:flex;align-items:center;gap:5px">
          <span style="font-size:10px;color:var(--text2)">Edit</span>
          <label class="toggle-wrap" style="width:34px;height:18px">
            <input type="checkbox" value="${p.editKey}" name="${containerId}-perm" ${preset.includes(p.editKey)?'checked':''}>
            <span class="toggle-slider" style="border-radius:9px;background:#f59e0b" id="edit-slider-${p.editKey}"></span>
          </label>
        </div>
      </div>
    </div>`).join('');
}

// Override applyRolePreset safely to prevent infinite call stacks
if (!window._safeOriginalRolePreset) {
  // 1. Take a picture of the true original function ONCE
  window._safeOriginalRolePreset = typeof applyRolePreset === 'function' ? applyRolePreset : function(){};
  
  // 2. Safely override the global function
  window.applyRolePreset = function(role, prefix) {
    const p = prefix || 'cu';
    
    if (p === 'cu') {
      // If Create User modal, use the new grid builder
      if (typeof buildFullPermsGrid === 'function') {
        buildFullPermsGrid('cu-perms-grid', role);
      }
    } else {
      // If Edit User ('eu'), safely call the true original function
      window._safeOriginalRolePreset(role, p);
    }
  };
}

if (!window._safeOriginalModal) {
  window._safeOriginalModal = window.openModal;
  
  window.openModal = function(id) {
    // 1. Open the modal normally first
    if (window._safeOriginalModal) {
      window._safeOriginalModal(id);
    }
    
    // 2. If it's the Create User modal, build the permissions grid
    if (id === 'modal-create-user') {
      const role = document.getElementById('cu-role')?.value || '';
      if (typeof buildFullPermsGrid === 'function') {
        buildFullPermsGrid('cu-perms-grid', role);
      }
    }
  };
}


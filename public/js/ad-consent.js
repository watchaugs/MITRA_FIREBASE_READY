// Moved unchanged from public/index.html (D5 split). Loaded by index.html.
// ═══════════════════════════════════════════════════════════════════════════
// NEP 2020 AD CONSENT - Frontend Logic
// ═══════════════════════════════════════════════════════════════════════════

// Check if user needs to give ad consent
async function checkAdConsent() {
  try {
    const userId = localStorage.getItem('userId');
    if (!userId) return;

    const res = await fetch(`/api/consent/ad-consent/${userId}`, {
      headers: authHeaders()
    });

    if (res.ok) {
      const data = await res.json();
      
      // If user hasn't given consent, show modal
      if (!data.has_consent) {
        setTimeout(() => {
          openAdConsentModal();
        }, 3000); // Show 3 seconds after login
      }
    }
  } catch (err) {
    console.error('Ad consent check failed:', err);
  }
}

function openAdConsentModal() {
  const modal = document.getElementById('modal-ad-consent');
  if (modal) { modal.style.display = 'flex'; modal.classList.add('open'); }
}

function closeAdConsentModal() {
  const modal = document.getElementById('modal-ad-consent');
  if (modal) { modal.classList.remove('open'); modal.style.display = 'none'; }
}

// When DOB changes, check if user is minor
setTimeout(function() {
  const dobInput = document.getElementById('ad-consent-dob');
  if (dobInput) {
    dobInput.addEventListener('change', function(e) {
      const dob = new Date(e.target.value);
      const today = new Date();
      const age = today.getFullYear() - dob.getFullYear();
      const isBirthday = today.getMonth() > dob.getMonth() || 
                         (today.getMonth() === dob.getMonth() && today.getDate() >= dob.getDate());
      const actualAge = isBirthday ? age : age - 1;
      
      const parentSection = document.getElementById('minor-parent-section');
      if (actualAge < 18) {
        parentSection.style.display = 'block';
      } else {
        parentSection.style.display = 'none';
      }
    });
  }
}, 500);

async function submitAdConsent() {
  const dob = document.getElementById('ad-consent-dob')?.value;
  const consentGiven = document.getElementById('ad-consent-checkbox')?.checked;
  const parentEmail = document.getElementById('ad-consent-parent-email')?.value;
  const userId = localStorage.getItem('userId');

  // Validation
  if (!dob) {
    alert('Please enter your date of birth');
    return;
  }

  if (!consentGiven) {
    alert('Please check the consent box to continue');
    return;
  }

  // Check if minor
  const dobDate = new Date(dob);
  const today = new Date();
  const age = today.getFullYear() - dobDate.getFullYear();
  const isMinor = age < 18;

  if (isMinor && !parentEmail) {
    alert('Parental email is required for users under 18');
    return;
  }

  // Validate parent email format
  if (isMinor && parentEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(parentEmail)) {
    alert('Please enter a valid parent/guardian email');
    return;
  }

  try {
    const res = await fetch('/api/consent/ad-consent', {
      method: 'POST',
      headers: {
        ...authHeaders(),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        user_id: userId,
        date_of_birth: dob,
        consent_given: consentGiven,
        parent_email: isMinor ? parentEmail : null,
        ad_type: 'educational'
      })
    });

    if (res.ok) {
      const data = await res.json();
      
      if (data.is_minor) {
        alert('✅ Parental consent recorded. A confirmation email will be sent to ' + parentEmail);
      } else {
        alert('✅ Ad consent recorded successfully');
      }
      
      closeAdConsentModal();

      // ✅ Refresh compliance trackers after consent is given
      setTimeout(function() {
        if (typeof refreshComplianceTrackers === 'function') {
          refreshComplianceTrackers();
          }
        }, 500);

    } else {
      const error = await res.json();
      alert('❌ ' + (error.error || 'Failed to save consent'));
    }
  } catch (err) {
    console.error('Ad consent submission failed:', err);
    alert('❌ Failed to submit consent. Please try again.');
  }
}

// Hook into existing login function to trigger consent check
const originalDoLogin = window.doLogin;
if (typeof originalDoLogin === 'function') {
  window.doLogin = async function() {
    const result = await originalDoLogin();
    
    // FIXED: Now checks for 'mitra_token'
    if (result && (localStorage.getItem('token') || localStorage.getItem('mitra_token'))) {
      // Ad-consent is an APP-side flow for student end-users, not the admin
      // dashboard (users here are management/developers). Do not run it.
    }
    return result;
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// DPDPA 2023 COMPLIANCE TRACKER - Dynamic Real-Time Status
// ═══════════════════════════════════════════════════════════════════════════
// "Fix →" on the tracker: scroll to the box that fixes the check, light up its
// whole panel, and put the cursor in the field so the admin can type at once.
function jumpToComplianceFix(id) {
  const el = document.getElementById(id);
  if (!el) return;
  // Light up the bordered panel around the field (a lone toggle or number is
  // easy to miss): the nearest ancestor with a visible border.
  let panel = el.parentElement;
  while (panel && panel !== document.body) {
    const cs = getComputedStyle(panel);
    if (parseFloat(cs.borderTopWidth) > 0 && panel.offsetHeight > el.offsetHeight + 16) break;
    panel = panel.parentElement;
  }
  if (!panel || panel === document.body) panel = el;
  panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
  panel.style.transition = 'box-shadow .3s';
  panel.style.boxShadow = '0 0 0 3px var(--accent)';
  setTimeout(() => { panel.style.boxShadow = ''; }, 2200);
  // Text / number / URL boxes get the cursor; switches and buttons get focus.
  setTimeout(() => { try { el.focus({ preventScroll: true }); } catch (_) {} }, 450);
}

async function renderDPDPATracker() {
  const container = document.getElementById('dpdpa-tracker');
  if (!container) return;
  container.innerHTML = '<div style="color:var(--text3);font-size:12px;text-align:center;padding:20px;">⏳ Checking live compliance status…</div>';
  try {
    const call = (window.MitraAPI ? MitraAPI.api : fetch);
    const res  = await call('/api/compliance/status', { headers: (typeof authHeaders === 'function' ? authHeaders() : {}) });
    if (!res.ok) throw new Error('status ' + res.status);
    const data = await res.json();
    const checks = data.checks || [];
    // Map each failing check to the dashboard control that fixes it, so a click
    // scrolls the admin straight to the right form/toggle.
    // Each check → the box on this page that fixes it.
    const _fixTarget = {
      privacy_policy: 'set-privacy-url',        // DPDPA data points
      retention_policy: 'set-retention-days',   // DPDPA data points
      breach_procedure: 'set-breach-contact',   // DPDPA data points
      right_to_erasure: 'auto-purge-toggle',    // Auto-purge switch
      admin_mfa: 'toggle-global-mfa',           // Sign-in code (MFA)
      dpo_appointed: 'dpo-name',                // DPO form
      grievance_officer: 'go-name',             // Grievance Officer form
      consent_mechanism: 'cl-total',            // Consent Log (fills from the app)
      parental_consent: 'cl-parental',          // Consent Log (fills from the app)
      audit_log_active: 'audit-toggle-btn',     // Audit Log card
      // data_localisation is a server setting (DATA_REGION), no box on this page.
    };
    container.innerHTML = checks.map(item => {
      const ok = !!item.status;
      const crit = item.severity === 'critical' && !ok;
      const tgt = !ok ? _fixTarget[item.key] : null;
      const clickAttr = tgt
        ? `onclick="jumpToComplianceFix('${tgt}')" style="cursor:pointer"`
        : '';
      return `
      <div ${clickAttr} style="display:flex;align-items:center;gap:10px;padding:10px;background:${ok ? 'rgba(16,185,129,0.08)' : 'rgba(239,68,68,0.08)'};border-radius:8px;border:1px solid ${ok ? 'rgba(16,185,129,0.2)' : 'rgba(239,68,68,0.2)'};margin-bottom:6px;${tgt ? 'cursor:pointer' : ''}">
        <div style="font-size:18px;flex-shrink:0;">${ok ? '✅' : (crit ? '⛔' : '❌')}</div>
        <div style="flex:1;">
          <div style="font-weight:600;font-size:13px;color:${ok ? 'var(--green)' : 'var(--red)'};">
            ${escHtml(item.title)}${item.severity ? ` <span style="font-size:9px;opacity:.7;text-transform:uppercase">· ${escHtml(item.severity)}</span>` : ''}
          </div>
          <div style="font-size:11px;color:var(--text3);margin-top:2px;">${escHtml(item.description || '')}</div>
        </div>
        ${tgt ? '<div style="font-size:11px;color:var(--accent);flex-shrink:0;">Fix →</div>' : ''}
      </div>`;
    }).join('');
    const passCount = data.passed != null ? data.passed : checks.filter(c => c.status).length;
    const totalCount = data.total != null ? data.total : checks.length;
    const percentage = totalCount ? Math.round((passCount / totalCount) * 100) : 0;
    const scoreEl = document.getElementById('dpdpa-score');
    if (scoreEl) {
      scoreEl.textContent = `${passCount}/${totalCount}`;
      if (data.critical_ok === false) { scoreEl.style.background = 'rgba(239,68,68,0.15)'; scoreEl.style.color = 'var(--red)'; }
      else if (percentage === 100)    { scoreEl.style.background = 'rgba(16,185,129,0.15)'; scoreEl.style.color = 'var(--green)'; }
      else if (percentage >= 80)      { scoreEl.style.background = 'rgba(251,191,36,0.15)'; scoreEl.style.color = 'var(--yellow)'; }
      else                            { scoreEl.style.background = 'rgba(239,68,68,0.15)'; scoreEl.style.color = 'var(--red)'; }
    }
  } catch (err) {
    container.innerHTML = `<div style="color:var(--red);font-size:12px;text-align:center;padding:20px;">⚠️ Failed to load live compliance status<br><button class="btn btn-s btn-sm" onclick="renderDPDPATracker()" style="margin-top:10px;">🔄 Retry</button></div>`;
  }
}

// Load on initial page view if already on compliance
document.addEventListener('DOMContentLoaded', function() {
  const compliancePage = document.getElementById('page-compliance');
  if (compliancePage && compliancePage.classList.contains('on')) {
    setTimeout(renderDPDPATracker, 500);
  }
});

// (D5) The page-loading hooks moved into showPage (one function now).

// Initial page load handlers
document.addEventListener('DOMContentLoaded', function() {
  // Load dashboard stats on initial page load
  setTimeout(loadHomeDashboard, 300);
  
  // Load DPDPA tracker if already on compliance page
  setTimeout(function() {
    const compliancePage = document.getElementById('page-compliance');
    if (compliancePage && compliancePage.classList.contains('on')) {
      renderDPDPATracker();
    }
  }, 500);
});

// ═══════════════════════════════════════════════════════════════════════════
// COMPLIANCE TRACKERS AUTO-REFRESH SYSTEM
// ═══════════════════════════════════════════════════════════════════════════

function refreshComplianceTrackers() {
  console.log('🔄 Refreshing all compliance trackers...');
  
  // Refresh DPDPA 2023 tracker
  if (typeof renderDPDPATracker === 'function') {
    renderDPDPATracker();
  }
  
  // Refresh consent counts
  if (typeof loadConsentCounts === 'function') {
    loadConsentCounts();
  }
  
  console.log('✅ Compliance trackers refreshed');
}

async function loadConsentCounts() {
  try {
    const res = await fetch('/api/compliance/consent-counts', {
      headers: authHeaders()
    });
    
    if (res.ok) {
      const data = await res.json();
      
      const totalEl = document.getElementById('cl-total');
      if (totalEl) totalEl.textContent = (data.total || 0).toLocaleString();
      
      const parentalEl = document.getElementById('cl-parental');
      if (parentalEl) parentalEl.textContent = (data.parental || 0).toLocaleString();
      
      console.log('✅ Consent counts updated:', data);
    }
  } catch (err) {
    console.error('Consent counts error:', err);
  }
}

function refreshDPDPATracker() {
  // Helper #15 — the "🔄 Refresh" button on the DPDPA tracker card
  refreshComplianceTrackers();
}


// --- Quiz Bulk Actions, Filtering & Selection ---

// 1. Select All Checkboxes
function toggleAllQuizzes(source) {
  const checkboxes = document.querySelectorAll('.quiz-checkbox');
  checkboxes.forEach(cb => {
    // Only check boxes that are currently visible (not hidden by search filters)
    if (cb.closest('tr').style.display !== 'none') {
      cb.checked = source.checked;
    }
  });
}

// 2. Search Filter
function applyQuizFilters() {
  const searchTerm = document.getElementById('quiz-search-filter').value.toLowerCase();
  const rows = document.querySelectorAll('#quiz-master-tbody tr'); 
  
  rows.forEach(row => {
    // Skip the "Click Refresh to load" placeholder row
    if (row.children.length === 1) return; 

    const text = row.innerText.toLowerCase();
    if (text.includes(searchTerm)) {
      row.style.display = '';
    } else {
      row.style.display = 'none';
      // Uncheck hidden rows so they don't accidentally get bulk-edited
      const cb = row.querySelector('.quiz-checkbox');
      if (cb) cb.checked = false; 
    }
  });
}

// 3. Execute Bulk Command
async function executeBulkQuizAction(action) {
  const checkedBoxes = document.querySelectorAll('.quiz-checkbox:checked');
  const quizIds = Array.from(checkedBoxes).map(cb => cb.value);

  if (quizIds.length === 0) {
    return showToast('Please select at least one quiz first.');
  }

  if (action === 'delete') {
    const confirmed = confirm(`WARNING: You are about to permanently delete ${quizIds.length} quizzes. Are you sure?`);
    if (!confirmed) return;
  }

  try {
    const response = await fetch('/api/quiz/bulk-action', {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, quizIds })
    });

    if (!response.ok) {
      const j = await response.json().catch(() => ({}));
      throw new Error(j.error || ('HTTP ' + response.status));
    }
    
    showToast(`Success! Applied "${action}" to ${quizIds.length} quizzes.`);
    
    // Uncheck the master box and reload the table
    document.getElementById('selectAllQuizzes').checked = false;
    if (typeof loadQuizList === 'function') {
      loadQuizList(); 
    }
  } catch (error) {
    console.error(error);
    showToast('Bulk action failed: ' + error.message);
  }
}

// --- Secure File Download (Excel) ---
function downloadBulkTemplate() {
  // Serves the static v6 template from /public — the single-sheet format the
  // grouped upload expects (Class/Subject/Topic/State per row, Type column for
  // Sequence rounds). v5 sheets still upload (no Type → MCQ).
  showToast('Downloading template...');
  const a = document.createElement('a');
  a.style.display = 'none';
  a.href = '/MITRA_Quiz_Upload_v6.xlsx';
  a.download = 'MITRA_Quiz_Upload_v6.xlsx';
  document.body.appendChild(a);
  a.click();
  a.remove();
}


// --- Role-Based Permission Guard ---
function hasPageAccess(requiredPermission) {
    const activePermissions = JSON.parse(localStorage.getItem('mitra_permissions') || '[]');
    
    if (!activePermissions.includes(requiredPermission)) {
        const errBanner = document.getElementById('session-expired-banner');
        if (errBanner) {
            errBanner.textContent = "Access Denied: You do not have permission to view this section.";
            errBanner.style.display = 'block';
            setTimeout(() => { errBanner.style.display = 'none'; }, 3000);
        }
        return false; 
    }
    return true; 
}

// --- Dynamic UI Hider ---
function enforceRolePermissions() {
    const activePermissions = JSON.parse(localStorage.getItem('mitra_permissions') || '[]');
    const restrictedElements = document.querySelectorAll('[data-permission]');

    restrictedElements.forEach(element => {
        const requiredPermission = element.getAttribute('data-permission');
        if (!activePermissions.includes(requiredPermission)) {
            element.style.display = 'none';
        } else {
            element.style.display = ''; 
        }
    });

    // Also gate individual action buttons inside each page (create/edit/delete/send/publish/export…)
    try { enforceActionPermissions(); } catch (e) {}
}
// ════════════════════════════════════════════════════════════════════════════
// ACTION-LEVEL RBAC — gate buttons by the function they invoke.
// Pairs with enforceRolePermissions() (which hides whole tabs/pages).
// A user sees/uses an action only if their rights include the mapped permission.
// master_admin bypasses everything, matching the backend requirePerm() rule.
// ════════════════════════════════════════════════════════════════════════════
const ACTION_PERMS = {
  // ── User Management ──
  createUser:'perm_create_users', openEditUser:'perm_create_users', saveUserEdit:'perm_create_users',
  handleUserXlsxImport:'perm_create_users', applyBulkRole:'perm_create_users', applyRolePreset:'perm_create_users',
  toggleUserStatus:'perm_create_users', resetPassword:'perm_create_users',
  updateUmDistricts:'perm_create_users',
  deleteUser:'perm_delete_users', bulkDelete:'perm_delete_users',
  // ── Notifications ──
  sendNotification:'perm_send_notif',
  // ── Quiz ──
  addQuizQuestion:'perm_edit_quiz', removeQuestion:'perm_edit_quiz', saveQuizDraft:'perm_edit_quiz',
  saveAndPublishQuiz:'perm_edit_quiz', saveAndScheduleQuiz:'perm_edit_quiz', publishQuizNow:'perm_edit_quiz',
  quickPublishQuiz:'perm_edit_quiz', quickAddQuizFromDrop:'perm_edit_quiz',
  scheduleQuiz:'perm_edit_quiz', saveQuizLinks:'perm_edit_quiz', submitQuizBulkUpload:'perm_edit_quiz',
  executeBulkQuizAction:'perm_edit_quiz',
  // ── Curriculum ──
  addHierarchyNode:'perm_edit_curriculum', currAddClass:'perm_edit_curriculum', currAddStateBlock:'perm_edit_curriculum',
  currAddTopicManual:'perm_edit_curriculum', currDeleteClass:'perm_edit_curriculum', currDeleteSubject:'perm_edit_curriculum',
  removeStateBlock:'perm_edit_curriculum', saveCurriculum:'perm_edit_curriculum', linkArAssetToTopic:'perm_edit_curriculum',
  openReleaseModal:['perm_edit_curriculum','perm_approve_content'],
  // ── AR Assets / Unity ──
  submitArUpload:'perm_upload_unity', saveAndApplyArAsset:'perm_upload_unity', deleteArAsset:'perm_upload_unity',
  publishArAsset:'perm_publish_apps',
  // ── App Builder / Manager ──
  rollbackApp:'perm_publish_apps',
  otaUpdateApp:'perm_publish_apps',
  // ── Advertisements ──
  openAdEdit:'perm_manage_ads', saveAdCampaign:'perm_manage_ads', saveAdEdit:'perm_manage_ads',
  publishAdCampaign:'perm_manage_ads', scheduleAdCampaign:'perm_manage_ads', handleAdUpload:'perm_manage_ads',
  submitAdConsent:'perm_manage_ads', saveFrequencyConfig:'perm_manage_ads',
  // ── Geofence ──
  saveGeoConfig:'perm_manage_geo', toggleGeofence:'perm_manage_geo', editGeofence:'perm_manage_geo', deleteGeofence:'perm_manage_geo',
  // ── Legal & Compliance ──
  saveDPO:'perm_manage_compliance', saveGrievanceOfficer:'perm_manage_compliance',
  editGrievanceOfficer:'perm_manage_compliance', toggleDPOEdit:'perm_manage_compliance',
  updateComplianceSetting:'perm_manage_compliance',
  hardDeleteUser:'perm_manage_compliance', toggleAutoPurge:'perm_manage_compliance', runAutoPurgeNow:'perm_manage_compliance',
  enforceMfa:'perm_manage_compliance', logIncident:'perm_manage_compliance', refreshComplianceChecklist:'perm_manage_compliance',
  dispatchDueNotifications:'perm_send_notif', openGeoConfig:'perm_manage_geo',
  // ── Exports (any export action) ──
  exportData:'perm_export_data', exportTelemetryXLSX:'perm_export_data', exportQuizAnalytics:'perm_export_data',
  exportCurriculumSummary:'perm_export_data', exportTenantFilesCsv:'perm_export_data',
  exportAdData:'perm_export_data', exportAdGranular:'perm_export_data',
  exportComplianceCSV:'perm_export_data', exportComplianceXLSX:'perm_export_data',
  exportConsentLog:'perm_export_data', exportDPDPAReport:'perm_export_data',
};

function enforceActionPermissions() {
  let perms = [], user = {};
  try { perms = JSON.parse(localStorage.getItem('mitra_permissions') || '[]'); } catch (e) {}
  try { user  = JSON.parse(localStorage.getItem('mitra_user') || '{}'); } catch (e) {}
  const isMaster = (user && user.role === 'master_admin') || localStorage.getItem('mitra_role') === 'master_admin';
  document.querySelectorAll('[onclick],[onchange],[onsubmit]').forEach(el => {
    const h = el.getAttribute('onclick') || el.getAttribute('onchange') || el.getAttribute('onsubmit') || '';
    const m = h.match(/^\s*([A-Za-z_$][\w$]*)\s*\(/);
    if (!m) return;
    const need = ACTION_PERMS[m[1]];
    if (!need) return;
    const allowed = isMaster || (Array.isArray(need) ? need.some(p => perms.includes(p)) : perms.includes(need));
    if (!allowed) {
      el.style.display = 'none';
      try { el.disabled = true; } catch (e) {}
      el.setAttribute('data-perm-hidden', '1');
    } else if (el.getAttribute('data-perm-hidden')) {
      el.style.display = '';
      try { el.disabled = false; } catch (e) {}
      el.removeAttribute('data-perm-hidden');
    }
  });
}

// Re-run on dynamically rendered content (user rows, quiz editor, etc.), debounced.
(function () {
  let t = null;
  const obs = new MutationObserver(() => {
    clearTimeout(t);
    t = setTimeout(() => { try { enforceActionPermissions(); } catch (e) {} }, 300);
  });
  if (document.body) obs.observe(document.body, { childList: true, subtree: true });
})();

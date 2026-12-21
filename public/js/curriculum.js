// Moved unchanged from public/index.html (D5 split). Loaded by index.html.
// ═══════════════════════════════════════════════════════════════════════════════
//  INTERACTIVE CURRICULUM BUILDER — State-Aware Multi-State Trees
// ═══════════════════════════════════════════════════════════════════════════════

let currNodeCounter = 0;
function currId() { return 'cn' + (++currNodeCounter) + Date.now().toString(36); }

const SUBJECTS_LIST = [
  'Science','Mathematics','History','Geography','Biology',
  'Chemistry','Physics','Languages','Civics','Economics','Environmental Science'
];
const CLASSES_LIST = Array.from({length:12},(_,i)=>`Class ${i+1}`);

function subjectSelectHtml(nodeId) {
  return `<select class="sel" id="subj-sel-${nodeId}" style="width:140px;font-size:11px"
    onchange="currSubjectSelected('${nodeId}')">
    <option value="">+ Add Subject</option>
    ${SUBJECTS_LIST.map(s=>`<option>${s}</option>`).join('')}
  </select>`;
}

// Boot: populate hier-add-state dropdown
function initCurriculumLangSelects() {
  const addStateSel = document.getElementById('hier-add-state');
  if (addStateSel) {
    while (addStateSel.options.length > 1) addStateSel.remove(1);
    INDIA_STATES.forEach(s => addStateSel.add(new Option(s.name, s.code)));
  }
}

// ── Toggle state block collapse ───────────────────────────────────────────────
function toggleStateBlock(blockId) {
  const body = document.getElementById(blockId + '-body');
  const chev = document.getElementById(blockId + '-chevron');
  if (!body) return;
  const collapsed = body.classList.toggle('collapsed');
  if (chev) chev.textContent = collapsed ? '▸' : '▾';
}

// ── Collapsible class / subject / topic nodes ────────────────────────────────
// Everything under a node except its header row is hidden when collapsed.
function currToggle(nodeId, open) {
  const node = document.getElementById(nodeId);
  if (!node) return;
  const kids = [...node.children].filter(ch => !ch.classList.contains('tree-item'));
  const show = open === undefined ? kids.some(k => k.classList.contains('tree-collapsed')) : !!open;
  kids.forEach(k => k.classList.toggle('tree-collapsed', !show));
  const chev = document.getElementById('chev-' + nodeId);
  if (chev) chev.textContent = show ? '▾' : '▸';
}
function _currExpandState(blockId) {
  const body = document.getElementById(blockId + '-body');
  const chev = document.getElementById(blockId + '-chevron');
  if (body) body.classList.remove('collapsed');
  if (chev) chev.textContent = '▾';
}
function currExpandAll(open) {
  document.querySelectorAll('.state-tree-block').forEach(b => {
    const body = document.getElementById(b.id + '-body');
    const chev = document.getElementById(b.id + '-chevron');
    if (body) body.classList.toggle('collapsed', !open);
    if (chev) chev.textContent = open ? '▾' : '▸';
  });
  document.querySelectorAll('#state-trees-container .tree-node').forEach(n => currToggle(n.id, open));
}
// "3 subjects · 12 topics" / "5 topics" next to collapsed headers.
function currUpdateCounts() {
  document.querySelectorAll('#state-trees-container .tree-node[data-class]').forEach(c => {
    const el = document.getElementById('count-' + c.id); if (!el) return;
    const ns = c.querySelectorAll('.tree-node[data-subject]').length;
    const nt = c.querySelectorAll('.tree-node[data-topic-name]').length;
    el.textContent = ns ? `· ${ns} subject${ns === 1 ? '' : 's'} · ${nt} topic${nt === 1 ? '' : 's'}` : '';
  });
  document.querySelectorAll('#state-trees-container .tree-node[data-subject]').forEach(sj => {
    const el = document.getElementById('count-' + sj.id); if (!el) return;
    const nt = sj.querySelectorAll('.tree-node[data-topic-name]').length;
    el.textContent = nt ? `· ${nt} topic${nt === 1 ? '' : 's'}` : '';
  });
}
// Where a topic node sits: state, class, subject, topic.
function _currTopicCtx(nodeId) {
  const t = document.getElementById(nodeId);
  const block = t?.closest('.state-tree-block');
  return {
    stateCode: block?.dataset.stateCode || '', stateName: block?.dataset.stateName || '',
    cls: t?.closest('.tree-node[data-class]')?.dataset.class || '',
    subject: t?.closest('.tree-node[data-subject]')?.dataset.subject || '',
    topic: t?.dataset.topicName || '',
  };
}
// Is content with these target_states allowed in this state? (empty = all India)
function _currStateAllows(targetStates, ctx) {
  const ts = (targetStates || []).map(x => String(x).trim()).filter(Boolean);
  if (!ts.length) return true;
  return ts.some(t => _sameStateUI(t, ctx.stateCode) || _sameStateUI(t, ctx.stateName));
}
const _currTopicKey = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');

// ── AR chips on a topic ──────────────────────────────────────────────────────
// Linked (saved with the tree; decides what the app shows):
function _currArChip(nodeId, id, title) {
  const row = document.getElementById(nodeId)?.querySelector('.linked-chips-row');
  if (!row || row.querySelector(`[data-ar-id="${id}"]`)) return;
  row.querySelector(`[data-ar-auto="${id}"]`)?.remove();
  const chip = document.createElement('span');
  chip.className = 'quiz-link-chip'; chip.dataset.arId = id;
  chip.style.cssText = 'background:rgba(99,102,241,.14);border-color:rgba(99,102,241,.3);color:#a5b4fc';
  chip.innerHTML = `🎮 ${escHtml(title)} <span style="opacity:.5;cursor:pointer;margin-left:4px;font-size:11px" title="Unlink (💾 Save to apply)">✕</span>`;
  chip.lastElementChild.onclick = (e) => { e.stopPropagation(); chip.remove(); updateArBadge(nodeId); };
  row.appendChild(chip);
}
// Matched only by the asset's tags (not saved). Live in the app while the topic
// has no linked assets; hidden once it has some. 📌 turns it into a link.
function _currArAutoChip(nodeId, id, title) {
  const row = document.getElementById(nodeId)?.querySelector('.linked-chips-row');
  if (!row || row.querySelector(`[data-ar-id="${id}"],[data-ar-auto="${id}"]`)) return;
  const chip = document.createElement('span');
  chip.className = 'quiz-link-chip ar-auto-chip'; chip.dataset.arAuto = id; chip.dataset.title = title;
  chip.innerHTML = `🏷 ${escHtml(title)} <span class="ar-auto-state" style="font-size:10px"></span> <span style="cursor:pointer;margin-left:2px" title="Link it to this topic">📌</span>`;
  chip.lastElementChild.onclick = (e) => { e.stopPropagation(); _currArChip(nodeId, id, title); updateArBadge(nodeId); };
  row.appendChild(chip);
}
function _currRefreshAutoChips(nodeId) {
  const row = document.getElementById(nodeId)?.querySelector('.linked-chips-row');
  if (!row) return;
  const hasLinks = !!row.querySelector('[data-ar-id]');
  row.querySelectorAll('[data-ar-auto]').forEach(c => {
    const st = c.querySelector('.ar-auto-state');
    if (st) st.textContent = hasLinks ? '· hidden' : '· auto';
    c.title = hasLinks
      ? 'Not shown in the app: this topic has linked assets. 📌 to show it too.'
      : 'Shown in the app by its tags (this topic has no linked assets). 📌 to link it.';
    c.style.textDecoration = hasLinks ? 'line-through' : '';
  });
}

// ── Add a new State Block ─────────────────────────────────────────────────────
function currAddStateBlock() {
  const sel   = document.getElementById('hier-add-state');
  const code  = sel.value;
  const name  = sel.options[sel.selectedIndex]?.text;
  if (!code || !name || name === 'Select State') return showToast('Select a state first');
  if (document.getElementById('stblock-' + code)) {
    showToast(`${name} block already exists`);
    sel.value = '';
    return;
  }
  currAddStateBlockById(code, name, true);
  sel.value = '';
  markCurrDirty();
  showToast(`${name} block added — now select it and add classes`);
  loadAllGeofenceStatuses();
}

function removeStateBlock(blockId) {
  const el = document.getElementById(blockId);
  if (!el) return;
  if (!confirm(`Remove ${el.dataset.stateName || 'this state'} and everything under it? (Takes effect when you press 💾 Save curriculum)`)) return;
  _currRemovedStates.add(el.dataset.stateCode);
  el.remove();
  markCurrDirty();
}

// ═══════════════════════════════════════════════════════════════════════════
// LOAD GEOFENCE SYNC STATUS FROM DATABASE
// ═══════════════════════════════════════════════════════════════════════════

async function loadAllGeofenceStatuses() {
  // Every geofence of the state (active + disabled), each with its own
  // ⏸/▶ · ✎ · 🗑 controls, right under the state name next to "📍 Add Geofence".
  const [list, grace] = await Promise.all([
    safeFetch('/api/geofence'),
    safeFetch('/api/geofence/grace'),
  ]);
  if (!Array.isArray(list)) return;
  window._geoList = list;
  window._geoGrace = grace || { default_days: 7, days_by_state: {} };
  const btn = 'background:none;border:1px solid var(--border);border-radius:6px;color:var(--text2);font-size:10px;padding:0 5px;cursor:pointer;line-height:16px';
  document.querySelectorAll('.state-tree-block').forEach(block => {
    const name = (block.dataset.stateName || '').toLowerCase();
    const all = list.filter(g => String(g.state || '').toLowerCase() === name);
    const el = document.getElementById(block.id + '-geo-status');
    if (!el) return;
    if (!all.length) { el.innerHTML = 'Geofences: <span style="color:var(--accent4)">none yet</span>'; return; }
    const anyOn = all.some(g => g.is_active !== false);
    // The header row toggles the state open/closed; stop chip clicks there.
    el.innerHTML = 'Geofences: <span onclick="event.stopPropagation()">' + all.map(g => {
      const on = g.is_active !== false, id = escHtml(g.id);
      const isState = g.scope === 'state' || !!g.geojson_str;
      const label = escHtml(g.name || g.state) + (isState ? ' 🗺️' : ` ⭕${escHtml(String(g.radius_km || '?'))}km`);
      return `<span style="display:inline-flex;align-items:center;gap:3px;margin:2px 6px 2px 0;${on ? '' : 'opacity:.55'}">` +
        `<span style="color:${on ? 'var(--accent3)' : 'var(--text3)'}">${on ? '●' : '○'} ${label}</span>` +
        `<button style="${btn}" title="${on ? 'Disable' : 'Enable'}" onclick="toggleGeofence('${id}', ${on ? 'false' : 'true'})">${on ? '⏸' : '▶'}</button>` +
        (isState ? '' : `<button style="${btn}" title="Edit circle" onclick="editGeofence('${id}')">✎</button>`) +
        `<button style="${btn}" title="Remove" onclick="deleteGeofence('${id}')">🗑</button></span>`;
    }).join('') + '</span>' + (anyOn ? '' : '<span style="color:var(--red)">· none active: students here have no access</span>') +
      _geoGraceHtml(block.dataset.stateName || '');
  });
}

// ── Offline grace (home-state rule) ─────────────────────────────────────────
// Students use MITRA only inside their registered state. When the app can't
// confirm the location (GPS off, no fix), lessons saved on the phone stay open
// for this many days after the last confirmed check; nothing syncs meanwhile.
function _geoNorm(s) { return String(s || '').trim().toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]/g, ''); }
function _geoGraceDays(state) {
  const g = window._geoGrace || {};
  const v = (g.days_by_state || {})[_geoNorm(state)];
  return Number.isFinite(Number(v)) ? Number(v) : (Number.isFinite(Number(g.default_days)) ? Number(g.default_days) : 7);
}
function _geoGraceHtml(state) {
  const id = 'geo-grace-' + _geoNorm(state);
  const tip = 'Days a student may keep using lessons saved on the phone when the app cannot confirm their location (GPS off). Outside the state the app is always locked. 0–30.';
  return `<span onclick="event.stopPropagation()" title="${tip}" style="display:inline-flex;align-items:center;gap:4px;margin-left:8px">` +
    `· 📴 Offline grace <input id="${id}" data-state="${escHtml(state)}" type="number" min="0" max="30" value="${_geoGraceDays(state)}" ` +
    `style="width:46px;padding:1px 4px;font-size:11px;background:var(--bg2);border:1px solid var(--border);border-radius:5px;color:var(--text)"> days ` +
    `<button style="background:none;border:1px solid var(--border);border-radius:6px;color:var(--text2);font-size:10px;padding:0 6px;cursor:pointer;line-height:16px" ` +
    `onclick="saveGeoGrace('${id}')">Save</button></span>`;
}
async function saveGeoGrace(inputId) {
  const el = document.getElementById(inputId);
  if (!el) return;
  const state = el.dataset.state || '';
  const days = Number(el.value);
  if (!Number.isInteger(days) || days < 0 || days > 30) return showToast('Grace must be 0 to 30 whole days');
  const r = await safeFetch('/api/geofence/grace/' + encodeURIComponent(state), {
    method: 'PUT', body: JSON.stringify({ days }),
  });
  if (r && r.state) {
    window._geoGrace = window._geoGrace || { days_by_state: {} };
    (window._geoGrace.days_by_state = window._geoGrace.days_by_state || {})[_geoNorm(state)] = days;
    showToast(`✅ ${state}: offline grace ${days} day${days === 1 ? '' : 's'} (phones pick it up within a day)`);
  }
}

function _geoById(id) { return (window._geoList || []).find(g => g.id === id) || {}; }
// Warn when this change leaves the state with no active geofence.
function _geoLastActiveWarning(id) {
  const g = _geoById(id);
  const st = String(g.state || '').toLowerCase();
  const othersOn = (window._geoList || []).filter(x => x.id !== id && x.is_active !== false && String(x.state || '').toLowerCase() === st).length;
  return (g.is_active !== false && !othersOn)
    ? `\n\nThis is the only active geofence for ${g.state}. Students there will lose access to all lessons and quizzes (they see "not yet available in your location") the next time the app checks their location.`
    : '';
}
async function toggleGeofence(id, makeActive) {
  const g = _geoById(id);
  if (!makeActive) {
    const ok = await arConfirm({
      title: 'Disable geofence?',
      message: `"${g.name || g.state}" stays saved but stops counting as MITRA territory. You can enable it again any time.` + _geoLastActiveWarning(id),
      okLabel: 'Disable',
    });
    if (!ok) return;
  }
  const r = await safeFetch('/api/geofence/' + encodeURIComponent(id) + '/active', {
    method: 'POST', body: JSON.stringify({ is_active: !!makeActive }),
  });
  if (r && r.id) {
    showToast(makeActive ? `✅ ${g.name || 'Geofence'} enabled` : `⏸ ${g.name || 'Geofence'} disabled`);
    await loadAllGeofenceStatuses();
  }
}
// ✎ on a circle: the same Configure Geofence window, pre-filled, saving in place.
function editGeofence(id) {
  const g = _geoById(id);
  if (!g.id) return;
  openGeoConfig(g.state || '');
  document.getElementById('gf-edit-id').value = g.id;
  document.getElementById('geo-config-title').innerText = 'Edit Geofence';
  document.getElementById('geo-config-state-name').innerText = `Editing: ${g.name || g.state}`;
  document.getElementById('gf-save-btn').innerText = 'Save changes';
  ['gf-whole-state-box', 'gf-or-line'].forEach(x => { const el = document.getElementById(x); if (el) el.style.display = 'none'; });
  const set = (x, v) => { const el = document.getElementById(x); if (el) el.value = (v ?? ''); };
  set('gf-name', g.name); set('gf-district', g.district); set('gf-radius', g.radius_km);
  set('gf-lat', g.lat); set('gf-lng', g.lng);
}
async function deleteGeofence(id) {
  const g = _geoById(id);
  const isState = g.scope === 'state' || !!g.geojson_str;
  const ok = await arConfirm({
    title: 'Remove geofence permanently?',
    message: `"${g.name || g.state}" will be deleted. ` +
      (isState ? 'You can re-apply the state boundary later from "📍 Add Geofence".' : 'This circle cannot be restored; you would have to draw it again.') +
      _geoLastActiveWarning(id),
    typeToConfirm: 'REMOVE',
    okLabel: 'Remove',
  });
  if (!ok) return;
  const r = await safeFetch('/api/geofence/' + encodeURIComponent(id), { method: 'DELETE' });
  if (r && r.id) {
    showToast(`🗑 ${g.name || 'Geofence'} removed`);
    await loadAllGeofenceStatuses();
  }
}

// ── Add Class to currently selected state ────────────────────────────────────
function currAddClass() {
  const stateSel = document.getElementById('hier-add-state');
  const clsSel   = document.getElementById('new-class-select');
  const stateCode = stateSel.value;
  const stateName = stateSel.options[stateSel.selectedIndex]?.text;
  const cls       = clsSel.value;

  if (!stateCode) return showToast('Select a State first');
  if (!cls)       return showToast('Select a Class first');
  if (!document.getElementById('stblock-' + stateCode)) currAddStateBlockById(stateCode, stateName, true);
  const treeEl = document.getElementById('curriculum-tree-' + stateCode);
  if (!treeEl) return showToast('State block not ready, try again');
  if (treeEl.querySelector(`[data-class="${cls}"]`)) {
    showToast(`${cls} already exists under ${stateName}`);
    clsSel.value = '';
    return;
  }
  _currMakeClassNode(stateCode, cls);
  _currExpandState('stblock-' + stateCode);
  clsSel.value = '';
  markCurrDirty();
  showToast(`${cls} added to ${stateName}`);
}

// Shared node builders (used by the buttons AND by loading saved curriculum)
function _currMakeClassNode(stateCode, cls) {
  const treeEl = document.getElementById('curriculum-tree-' + stateCode);
  const emptyMsg = treeEl.querySelector('.tree-empty-msg');
  if (emptyMsg) emptyMsg.remove();
  const nodeId = `cnode-${stateCode}-${cls.replace(/\s/g,'')}`;
  const div = document.createElement('div');
  div.className = 'tree-node';
  div.id = nodeId;
  div.dataset.class = cls;
  div.innerHTML = `
    <div class="tree-item">
      <div class="tree-item-title" style="display:flex;align-items:center;gap:8px;cursor:pointer" onclick="currToggle('${nodeId}')">
        <span class="tree-chev" id="chev-${nodeId}">▾</span>
        <span style="font-size:15px">🏫</span> <strong>${escHtml(cls)}</strong>
        <span class="tree-count" id="count-${nodeId}"></span>
      </div>
      <div class="tree-actions" style="display:flex;gap:6px;align-items:center">
        ${subjectSelectHtml(nodeId)}
        <button class="btn btn-r btn-sm" style="font-size:10px;padding:3px 7px" onclick="currDeleteClass('${nodeId}')">✕</button>
      </div>
    </div>
    <div class="tree-subjects" id="subjects-${nodeId}"></div>`;
  treeEl.appendChild(div);
  return nodeId;
}
function _currMakeSubjectNode(classNodeId, subject) {
  const container = document.getElementById('subjects-' + classNodeId);
  const nodeId = classNodeId + '-' + subject.replace(/\s/g,'').toLowerCase();
  const div = document.createElement('div');
  div.className = 'tree-node'; div.id = nodeId; div.dataset.subject = subject;
  div.innerHTML = `
    <div class="tree-item">
      <div class="tree-item-title" style="display:flex;align-items:center;gap:8px;cursor:pointer" onclick="currToggle('${nodeId}')">
        <span class="tree-chev" id="chev-${nodeId}">▾</span>
        <span style="font-size:13px">📘</span> ${escHtml(subject)}
        <span class="tree-count" id="count-${nodeId}"></span>
      </div>
      <div class="tree-actions" style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
        <input class="inp" id="topic-inp-${nodeId}" placeholder="Type topic name…"
          style="width:200px;height:30px;font-size:12px;padding:4px 10px"
          onkeydown="if(event.key==='Enter')currAddTopicManual('${nodeId}','${classNodeId}','${escHtml(subject)}')">
        <button class="btn btn-s btn-sm" style="font-size:11px"
          onclick="currAddTopicManual('${nodeId}','${classNodeId}','${escHtml(subject)}')">➕ Add Topic</button>
        <button class="btn btn-r btn-sm" style="font-size:10px;padding:3px 7px"
          onclick="currDeleteSubject('${nodeId}','${classNodeId}')">✕</button>
      </div>
    </div>
    <div class="tree-topics" id="topics-${nodeId}"></div>`;
  container.appendChild(div);
  return nodeId;
}
function _currMakeTopicNode(subjectNodeId, classNodeId, subject, topic) {
  const cls = document.getElementById(classNodeId)?.dataset.class || '';
  const topicsContainer = document.getElementById('topics-' + subjectNodeId);
  const nodeId = currId();
  const div = document.createElement('div');
  div.className = 'tree-node'; div.id = nodeId;
  div.dataset.topicName = topic;
  div.innerHTML = `
    <div class="tree-item">
      <div class="tree-item-title" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;cursor:pointer" onclick="currToggle('${nodeId}')">
        <span class="tree-chev" id="chev-${nodeId}">▾</span>
        <span>📌</span>
        <span data-topic="${escHtml(topic)}">${escHtml(topic)}</span>
        <span class="tree-quiz-badge" id="quiz-badge-${nodeId}" style="display:none">🧩 0</span>
        <span class="tree-quiz-badge" id="ar-badge-${nodeId}" style="display:none;background:rgba(99,102,241,.12);color:#a5b4fc;border-color:rgba(99,102,241,.25)">🎮 0</span>
      </div>
      <div class="tree-actions" style="display:flex;gap:5px;flex-wrap:wrap;align-items:center">
        <select class="sel" id="quiz-quick-sel-${nodeId}" style="width:160px;height:28px;font-size:10px"
          onchange="quickAddQuizFromDrop('${nodeId}','${jsq(topic)}','${jsq(cls)}','${jsq(subject)}')">
          <option value="">+ Quick-Link Quiz…</option>
        </select>
        <button class="btn btn-sm" style="background:rgba(99,102,241,.12);color:#a5b4fc;border:1px solid rgba(99,102,241,.25);font-size:11px"
          onclick="openArLinkModal('${nodeId}','${jsq(topic)}')">🎮 Link AR Asset</button>
        <button class="btn btn-sm" style="background:rgba(6,182,212,.1);color:#67e8f9;border:1px solid rgba(6,182,212,.2);font-size:11px"
          onclick="openQuizLinkModal('${nodeId}','${jsq(topic)}','${jsq(cls)}','${jsq(subject)}')">🧩 All Quizzes</button>
        <button class="btn btn-s btn-sm" style="font-size:15px;padding:2px 9px;line-height:1" title="Release / delete"
          onclick="openTopicCtxMenu(event,'${nodeId}','topics-${subjectNodeId}')">⋯</button>
      </div>
    </div>
    <div class="linked-chips-row" style="padding:4px 8px 2px 28px;display:flex;flex-wrap:wrap;gap:4px"></div>`;
  topicsContainer.appendChild(div);
  const stCode = document.getElementById(classNodeId)?.closest('.state-tree-block')?.dataset.stateCode || '';
  populateQuizDropdown('quiz-quick-sel-' + nodeId, cls, subject, topic, stCode);
  return nodeId;
}

function currAddStateBlockById(code, name, isNew) {
  const container = document.getElementById('state-trees-container');
  const blockId = 'stblock-' + code;
  if (document.getElementById(blockId)) return;
  document.getElementById('curr-loading-msg')?.remove();
  const div = document.createElement('div');
  div.className = 'state-tree-block';
  div.id = blockId;
  div.dataset.stateCode = code;
  div.dataset.stateName = name;
  div.innerHTML = `
    <div class="state-tree-header" onclick="toggleStateBlock('${blockId}')">
      <div style="display:flex;align-items:center;gap:10px">
        <span class="state-tree-flag">🗺️</span>
        <div>
          <div style="font-weight:700;font-size:14px">${escHtml(name)}</div>
          <div style="font-size:11px;color:var(--text2)" id="${blockId}-geo-status">Geofences: …</div>
        </div>
      </div>
      <div style="display:flex;gap:6px;align-items:center" onclick="event.stopPropagation()">
        <button class="btn btn-sm" style="background:rgba(16,185,129,.1);color:#6ee7b7;border:1px solid rgba(16,185,129,.2);font-size:11px"
          onclick="openGeoConfig('${escHtml(name)}')">📍 Add Geofence</button>
        <button class="btn btn-r btn-sm" style="font-size:10px;padding:3px 8px"
          onclick="removeStateBlock('${blockId}')">✕ Remove</button>
        <span style="color:var(--text2);font-size:18px;cursor:pointer" id="${blockId}-chevron" onclick="toggleStateBlock('${blockId}')">${isNew ? '▾' : '▸'}</span>
      </div>
    </div>
    <div class="state-tree-body${isNew ? '' : ' collapsed'}" id="${blockId}-body">
      <div class="card" id="curriculum-tree-${code}">
        <div class="tree-empty-msg" style="color:var(--text2);font-size:12px;padding:8px">No classes yet — select this state in the builder bar and click "Add Class to State".</div>
      </div>
    </div>`;
  container.appendChild(div);
  _currRemovedStates.delete(code);
}

function currDeleteClass(nodeId) {
  const el = document.getElementById(nodeId);
  if (el && confirm(`Remove ${el.dataset.class} and its subjects/topics?`)) { el.remove(); markCurrDirty(); }
}

// ── Subject Selected ─────────────────────────────────────────────────────────
function currSubjectSelected(classNodeId) {
  const sel     = document.getElementById('subj-sel-' + classNodeId);
  const subject = sel.value;
  if (!subject) return;
  const container = document.getElementById('subjects-' + classNodeId);
  if (container.querySelector(`[data-subject="${subject}"]`)) {
    showToast(`${subject} already added`); sel.value = ''; return;
  }
  _currMakeSubjectNode(classNodeId, subject);
  currToggle(classNodeId, true);
  sel.value = '';
  markCurrDirty();
}

function currDeleteSubject(nodeId, classNodeId) {
  const el = document.getElementById(nodeId);
  if (el && confirm(`Remove ${el.dataset.subject} and its topics?`)) { el.remove(); markCurrDirty(); }
}

// ── AR Topic Dropdown Population ─────────────────────────────────────────────
let _arAssetsAll = [];  // full cache updated when AR Assets page loads

async function populateArTopicDropdown(subjectNodeId, className, subject) {
  const sel = document.getElementById('artopic-sel-' + subjectNodeId);
  if (!sel) return;
  sel.innerHTML = '<option value="">⌛ Loading…</option>';
  try {
    const params = new URLSearchParams({ limit: 200 });
    if (className) params.append('class_name', className);
    if (subject)   params.append('subject', subject);
    const res = await fetch('/api/unity/assets?' + params, { headers: authHeaders() });
    const data = res.ok ? (await res.json()) : {};
    const assets = data.data || data || [];
    // Deduplicate by topic name
    const topics = [...new Map(
      assets.filter(a => a.topic).map(a => [a.topic, a])
    ).values()];
    if (!topics.length) {
      sel.innerHTML = `<option value="">No AR assets for ${className||'this class'} yet</option>`;
    } else {
      sel.innerHTML = `<option value="">Select AR Topic (${topics.length} available)…</option>` +
        topics.map(a =>
          `<option value="${escHtml(a.topic)}" data-asset-id="${a.id}" data-class="${escHtml(a.class_name||'')}" data-subject="${escHtml(a.subject||'')}">
            ${escHtml(a.topic)} · ${escHtml(a.language||'')}
          </option>`
        ).join('');
    }
  } catch(e) {
    sel.innerHTML = '<option value="">Could not load — check backend</option>';
  }
}

// ── Add Topic via manual text input ─────────────────────────────────────────
function currAddTopicManual(subjectNodeId, classNodeId, subject) {
  const inp = document.getElementById('topic-inp-' + subjectNodeId);
  const topic = inp?.value?.trim();
  if (!topic) return showToast('Type a topic name first');
  const topicsContainer = document.getElementById('topics-' + subjectNodeId);
  if (!topicsContainer) return;
  const existing = [...topicsContainer.querySelectorAll('.tree-item-title span[data-topic]')];
  if (existing.find(s => s.dataset.topic.toLowerCase() === topic.toLowerCase())) {
    showToast(`"${topic}" is already added`); return;
  }
  _currMakeTopicNode(subjectNodeId, classNodeId, subject, topic);
  currToggle(subjectNodeId, true);
  if (inp) inp.value = '';
  markCurrDirty();
  showToast(`"${topic}" added — link AR assets and quizzes, then 💾 Save curriculum`);
  refreshCurriculumSummary();
}

// ── Quick-link quiz directly from topic row dropdown ─────────────────────────
// One request for the whole tree, reused for 20 s only (it used to be kept for
// the whole session, so a quiz made after the page opened never showed up).
let _quizAllCache = null;
function _fetchAllQuizzes(fresh) {
  if (!fresh && _quizAllCache && Date.now() - _quizAllCache.at < 20000) return _quizAllCache.p;
  const p = fetch('/api/quiz?limit=1000', { headers: authHeaders() })
    .then(r => r.ok ? r.json() : {}).then(d => d.data || []).catch(() => []);
  _quizAllCache = { at: Date.now(), p };
  return p;
}
// Linked-quiz chips saved earlier may carry a title in another language:
// show each chip's English title once the quiz list has loaded.
let _enChipTimer = null;
function _currEnglishChipsSoon() {
  clearTimeout(_enChipTimer);
  _enChipTimer = setTimeout(async () => {
    const byId = Object.fromEntries((await _fetchAllQuizzes()).map(q => [q.id, q]));
    document.querySelectorAll('.quiz-link-chip[data-quiz-id]').forEach(ch => {
      const q = byId[ch.dataset.quizId], t = q && (q.title_en || q.title);
      if (t && ch.firstChild && ch.firstChild.nodeType === 3) ch.firstChild.nodeValue = `🧩 ${t} `;
    });
  }, 300);
}
// Quizzes for a topic row: same Class, allowed in this State, not archived.
// A quiz and its translations are ONE entry (the original), carrying all their
// languages (_langs) and ids (_ids): linking it links every language, and the
// app shows each student their own. Same topic first (★), then same subject.
function _quizzesForTopic(all, ctx) {
  const ck = _clsKey(ctx.cls), sk = _currTopicKey(ctx.subject), tk = _currTopicKey(ctx.topic);
  const mine = (all || []).filter(q => q.status !== 'archived'
    && (!ck || _clsKey(q.class_name) === ck)
    && (!(ctx.stateCode || ctx.stateName) || _currStateAllows(q.target_states, ctx)));
  const sets = new Map();
  mine.forEach(q => {
    const g = q.translation_group || q.id;
    if (!sets.has(g)) sets.set(g, []);
    sets.get(g).push(q);
  });
  return [...sets.values()].map(list => {
    // Show the English quiz of the group (dashboard is English-first).
    const main = list.find(q => langCode(q.language) === 'en') || list.find(q => !q.translated_from) || list[0];
    return { ...main,
      _langs: [...new Set(list.map(q => langCode(q.language)).filter(Boolean))],
      _ids: list.map(q => q.id) };
  }).sort((a, b) => (_currTopicKey(b.topic) === tk) - (_currTopicKey(a.topic) === tk)
    || (_currTopicKey(b.subject) === sk) - (_currTopicKey(a.subject) === sk)
    || String(a.title_en || a.title || '').localeCompare(String(b.title_en || b.title || '')));
}
async function populateQuizDropdown(selId, className, subject, topic, stateCode) {
  const sel = document.getElementById(selId);
  if (!sel) return;
  try {
    const nodeId = selId.replace(/^quiz-quick-sel-/, '');
    const c = _currTopicCtx(nodeId);
    const block = document.getElementById('stblock-' + (c.stateCode || stateCode));
    const ctx = { stateCode: c.stateCode || stateCode || '', stateName: c.stateName || block?.dataset.stateName || '',
                  cls: c.cls || className, subject: c.subject || subject, topic: c.topic || topic };
    const quizzes = _quizzesForTopic(await _fetchAllQuizzes(), ctx);
    const tk = _currTopicKey(ctx.topic);
    if (!quizzes.length) {
      sel.innerHTML = `<option value="">No ${escHtml(ctx.cls || 'class')} quizzes yet</option>`;
    } else {
      sel.innerHTML = `<option value="">+ Quick-Link Quiz (${quizzes.length})…</option>` +
        quizzes.map(q => {
          const n = (q._langs || []).length;
          const lang = n > 1 ? ` · ${n} languages` : (n ? ' · ' + langLabel(q._langs[0]) : '');
          return `<option value="${q.id}" data-title="${escHtml(q.title_en || q.title)}" data-ids="${escHtml((q._ids || [q.id]).join(','))}">${tk && _currTopicKey(q.topic) === tk ? '★ ' : ''}${escHtml(q.title_en || q.title)} (${q.question_count||0} Qs${lang})</option>`;
        }).join('');
    }
  } catch(e) {
    sel.innerHTML = '<option value="">Could not load quizzes</option>';
  }
}
// Re-read every topic row's quiz list (on opening the Curriculum Hierarchy tab).
function refreshQuizDropdowns() {
  _quizAllCache = null;
  document.querySelectorAll('select[id^="quiz-quick-sel-"]').forEach(sel => populateQuizDropdown(sel.id));
}

function quickAddQuizFromDrop(nodeId, topicName, className, subject) {
  const sel = document.getElementById('quiz-quick-sel-' + nodeId);
  if (!sel || !sel.value) return showToast('Select a quiz from the dropdown first');
  const quizTitle = sel.options[sel.selectedIndex]?.dataset?.title || 'Quiz';
  const quizId    = sel.value;

  // Add a chip below the topic showing the linked quiz
  const topicDiv = document.getElementById(nodeId);
  let chipsRow = topicDiv.querySelector('.linked-quizzes-row');
  if (!chipsRow) {
    chipsRow = document.createElement('div');
    chipsRow.className = 'linked-quizzes-row';
    chipsRow.style.cssText = 'padding:4px 8px 4px 28px;display:flex;flex-wrap:wrap;gap:4px';
    topicDiv.appendChild(chipsRow);
  }

  // Prevent duplicate (any language of the same quiz counts)
  const sameSet = (sel.options[sel.selectedIndex]?.dataset?.ids || quizId).split(',').filter(Boolean);
  if (sameSet.some(id => chipsRow.querySelector(`[data-quiz-id="${id}"]`))) {
    sel.value = '';
    showToast('Quiz already linked'); return;
  }

  const chip = document.createElement('span');
  chip.className = 'quiz-link-chip';
  chip.dataset.quizId = quizId;
  chip.innerHTML = `🧩 ${escHtml(quizTitle)} <span style="opacity:.5;cursor:pointer;margin-left:4px" onclick="this.parentElement.remove();updateQuizBadge('${nodeId}')">✕</span>`;
  chipsRow.appendChild(chip);

  // Update badge count
  const badge = document.getElementById('quiz-badge-' + nodeId);
  if (badge) {
    badge.style.display = '';
    const count = chipsRow.querySelectorAll('.quiz-link-chip').length;
    badge.textContent = `🧩 ${count}`;
  }

  sel.value = '';
  currToggle(nodeId, true);
  markCurrDirty();
  showToast(`✅ "${quizTitle}" linked to "${topicName}" — 💾 Save curriculum to keep it`);
  refreshCurriculumSummary();
}

function updateQuizBadge(nodeId) {
  const badge = document.getElementById('quiz-badge-' + nodeId);
  const chipsRow = document.getElementById(nodeId)?.querySelector('.linked-quizzes-row');
  if (!badge) return;
  const count = chipsRow ? chipsRow.querySelectorAll('.quiz-link-chip').length : 0;
  badge.style.display = count ? '' : 'none';
  badge.textContent = `🧩 ${count}`;
  markCurrDirty();
  refreshCurriculumSummary();
}


function currDeleteTopic(nodeId) {
  // Helper #9 — now used by the topic menu's "Delete Topic"
  const el = document.getElementById(nodeId);
  if (!el) return false;
  el.remove();
  markCurrDirty();
  refreshCurriculumSummary();
  return true;
}

// ── Filter hierarchy by state/class/subject ───────────────────────────────────
function filterHierarchy() {
  const stateCode = document.getElementById('hier-state').value;
  const cls       = document.getElementById('hier-class').value;
  const subject   = document.getElementById('hier-subject').value;

  // Show/hide state blocks
  document.querySelectorAll('.state-tree-block').forEach(block => {
    const matchesState = !stateCode || block.dataset.stateCode === stateCode;
    block.style.display = matchesState ? '' : 'none';
  });

  // Show/hide class nodes
  document.querySelectorAll('.tree-node[data-class]').forEach(node => {
    const matchCls = !cls || node.dataset.class === cls;
    node.style.display = matchCls ? '' : 'none';
  });

  // Show/hide subject nodes
  document.querySelectorAll('.tree-node[data-subject]').forEach(node => {
    const matchSubj = !subject || node.dataset.subject === subject;
    node.style.display = matchSubj ? '' : 'none';
  });

  showToast('Hierarchy filtered');
}

function resetHierarchyFilters() {
  ['hier-state','hier-district','hier-class','hier-subject'].forEach(id => {
    const el = document.getElementById(id); if (el) el.value = '';
  });
  document.querySelectorAll('.state-tree-block, .tree-node').forEach(el => el.style.display = '');
  showToast('Filters reset');
}

// ── Persist/load hierarchy to backend ────────────────────────────────────────
async function saveCurriculumState(stateCode) {
  // Serialise one state block and save it (POST /api/curriculum/hierarchy).
  const block = document.getElementById('stblock-' + stateCode);
  const treeEl = document.getElementById('curriculum-tree-' + stateCode);
  const classes = [];
  if (treeEl) treeEl.querySelectorAll(':scope > .tree-node[data-class]').forEach(classNode => {
    const classObj = { class_name: classNode.dataset.class, subjects: [] };
    classNode.querySelectorAll('.tree-node[data-subject]').forEach(subNode => {
      const subObj = { subject: subNode.dataset.subject, topics: [] };
      subNode.querySelectorAll('.tree-topics > .tree-node[data-topic-name]').forEach(t => {
        subObj.topics.push({
          topic: t.dataset.topicName,
          ar_assets: [...t.querySelectorAll('[data-ar-id]')].map(c => ({ id: c.dataset.arId, title: (c.firstChild?.textContent || '').replace('🎮', '').trim() })),
          quizzes:   [...t.querySelectorAll('[data-quiz-id]')].map(c => ({ id: c.dataset.quizId, title: (c.firstChild?.textContent || '').replace('🧩', '').trim() })),
        });
      });
      classObj.subjects.push(subObj);
    });
    classes.push(classObj);
  });
  const data = await safeFetch('/api/curriculum/hierarchy', {
    method: 'POST',
    body: JSON.stringify({ state_code: stateCode, state_name: block?.dataset.stateName || stateCode, structure: classes }),
  });
  return !!(data && data.success);
}

// ── Save / load the whole curriculum map (explicit Save button) ─────────────
let _currDirty = false;
const _currRemovedStates = new Set();
let _currLoaded = false;
function markCurrDirty() {
  _currDirty = true;
  if (typeof currUpdateCounts === 'function') currUpdateCounts();
  const el = document.getElementById('curr-dirty');
  if (el) { el.textContent = '● Unsaved changes'; el.style.color = 'var(--yellow)'; }
}
function _markCurrSaved() {
  _currDirty = false;
  const el = document.getElementById('curr-dirty');
  if (el) { el.textContent = 'All changes saved'; el.style.color = 'var(--text3)'; }
}
async function saveCurriculum() {
  const btn = document.getElementById('curr-save-btn');
  if (btn) { btn.disabled = true; btn.textContent = '⏳ Saving…'; }
  let ok = 0, bad = 0;
  for (const block of document.querySelectorAll('.state-tree-block')) {
    (await saveCurriculumState(block.dataset.stateCode)) ? ok++ : bad++;
  }
  for (const code of [..._currRemovedStates]) {   // removed blocks → save an empty structure
    const r = await safeFetch('/api/curriculum/hierarchy', { method: 'POST', body: JSON.stringify({ state_code: code, structure: [] }) });
    if (r && r.success) { ok++; _currRemovedStates.delete(code); } else bad++;
  }
  if (btn) { btn.disabled = false; btn.textContent = '💾 Save curriculum'; }
  if (!bad) { _markCurrSaved(); showToast(`✅ Curriculum saved (${ok} state${ok === 1 ? '' : 's'})`); }
  else showToast(`⚠️ Saved ${ok}, failed ${bad} — your changes are still on screen, try again`);
}
async function loadCurriculumFromServer(force) {
  if (_currLoaded && !force) return;
  if (_currDirty && !confirm('Discard your unsaved curriculum changes and reload?')) return;
  const res = await safeFetch('/api/curriculum/hierarchy');
  const container = document.getElementById('state-trees-container');
  if (!res || !container) return;
  container.innerHTML = '';
  _currRemovedStates.clear();
  (res.data || []).forEach(h => {
    currAddStateBlockById(h.state_code, h.state_name || h.state_code);
    (h.structure || []).forEach(c => {
      const classId = _currMakeClassNode(h.state_code, c.class_name);
      (c.subjects || []).forEach(sj => {
        const subjId = _currMakeSubjectNode(classId, sj.subject);
        (sj.topics || []).forEach(t => {
          const nodeId = _currMakeTopicNode(subjId, classId, sj.subject, t.topic);
          (t.ar_assets || []).forEach(a => _currArChip(nodeId, a.id, a.title || a.id));
          (t.ar_auto || []).forEach(a => _currArAutoChip(nodeId, a.id, a.title || a.id));
          _currRefreshAutoChips(nodeId);
          (t.quizzes || []).forEach(q => {
            let qrow = document.getElementById(nodeId).querySelector('.linked-quizzes-row');
            if (!qrow) { qrow = document.createElement('div'); qrow.className = 'linked-quizzes-row'; qrow.style.cssText = 'padding:4px 8px 4px 28px;display:flex;flex-wrap:wrap;gap:4px'; document.getElementById(nodeId).appendChild(qrow); }
            const chip = document.createElement('span');
            chip.className = 'quiz-link-chip'; chip.dataset.quizId = q.id;
            chip.innerHTML = `🧩 ${escHtml(q.title_en || q.title || q.id)} <span style="opacity:.5;cursor:pointer;margin-left:4px" onclick="this.parentElement.remove();updateQuizBadge('${nodeId}')">✕</span>`;
            qrow.appendChild(chip);
            _currEnglishChipsSoon();
          });
          const ab = document.getElementById('ar-badge-' + nodeId);
          if (ab && (t.ar_assets || []).length) { ab.style.display = ''; ab.textContent = `🎮 ${t.ar_assets.length}`; }
          const qb = document.getElementById('quiz-badge-' + nodeId);
          if (qb && (t.quizzes || []).length) { qb.style.display = ''; qb.textContent = `🧩 ${t.quizzes.length}`; }
        });
      });
    });
  });
  if (!(res.data || []).length) container.innerHTML = '<div class="tree-empty-msg" style="color:var(--text2);font-size:12px;padding:12px">No curriculum saved yet — pick a state above and add classes, then 💾 Save curriculum.</div>';
  currExpandAll(false); // land on a fully collapsed tree
  currUpdateCounts();
  _currLoaded = true;
  _markCurrSaved();
  refreshCurriculumSummary();
  loadAllGeofenceStatuses();
  loadArWatchThreshold();
}
window.addEventListener('beforeunload', e => { if (_currDirty) { e.preventDefault(); e.returnValue = ''; } });

// ═══════════════════════════════════════════════════════════════════════════════
//  AR ASSETS PAGE
// ═══════════════════════════════════════════════════════════════════════════════

let arUploadFile = null;
const AR_FORMATS = ['.glb','.gltf','.fbx','.obj','.zip'];

function handleArFileSelect(event) {
  const file = event.target.files[0];
  if (!file) return;
  arUploadFile = file;
  document.getElementById('ar-upload-status').innerHTML =
    `<span style="color:var(--accent3)">✓ Ready: ${escHtml(file.name)} · ${(file.size/1024/1024).toFixed(2)} MB</span>`;
  document.getElementById('ar-upload-btn').style.display = 'inline-flex';
  const sab = document.getElementById('ar-save-apply-btn');
  if (sab) sab.style.display = 'inline-flex';
  requestQualityEstimate(file);
}

// Allow drag-and-drop on the AR upload zone
document.addEventListener('DOMContentLoaded', () => {
  const zone = document.getElementById('ar-uzone');
  if (!zone) return;
  zone.addEventListener('dragover', e => { e.preventDefault(); zone.style.borderColor = 'var(--accent)'; });
  zone.addEventListener('dragleave', () => { zone.style.borderColor = ''; });
  zone.addEventListener('drop', e => {
    e.preventDefault();
    zone.style.borderColor = '';
    const file = e.dataTransfer.files[0];
    if (file) {
      arUploadFile = file;
      document.getElementById('ar-upload-status').innerHTML =
        `<span style="color:var(--accent3)">✓ Ready: ${escHtml(file.name)} · ${(file.size/1024/1024).toFixed(2)} MB</span>`;
      document.getElementById('ar-upload-btn').style.display = 'inline-flex';
    }
  });
  // Populate AR upload state/language dropdowns
  populateArUploadDropdowns();
});

function populateArUploadDropdowns() {
  const langSel = document.getElementById('ar-up-language');
  if (langSel) {
    while (langSel.options.length > 1) langSel.remove(1);
    INDIA_LANGUAGES.forEach(l => langSel.add(new Option(l, l)));
  }
  const statesSel = document.getElementById('ar-up-states');
  if (statesSel) {
    while (statesSel.options.length > 0) statesSel.remove(0);
    statesSel.add(new Option('All India (no restriction)', ''));
    INDIA_STATES.forEach(s => statesSel.add(new Option(s.name, s.code)));
  }
  // Narration Studio state dropdown (same list as the upload form).
  const studioState = document.getElementById('studio-state');
  if (studioState && studioState.options.length <= 1) {
    // Value = state NAME (it becomes part of the file name, e.g. Gujarat_Class9_…).
    INDIA_STATES.forEach(s => studioState.add(new Option(s.name, s.name)));
  }
}

// ── AR pipeline: browser-side engines (assimp WASM + MindAR compiler) ────────
// Lazy-loaded only when a model/page-image actually needs them, so the
// dashboard's normal load stays light. Files live in /public/ar-engine/.
let _arEnginesPromise = null;
function ensureArEngines() {
  if (_arEnginesPromise) return _arEnginesPromise;
  const load = (src) => new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = () => reject(new Error('Failed to load ' + src));
    document.head.appendChild(s);
  });
  _arEnginesPromise = Promise.all([
    load('/ar-engine/assimpjs.js'),
    load('/ar-engine/studio_compiler.js'),
  ]);
  return _arEnginesPromise;
}

// Pre-warm the engines as soon as a page image is chosen.
// ── Multi-language narration: add / remove a language audio on an asset ──────
async function addLangAudio(assetId) {
  const langEl = document.getElementById(`lang-sel-${assetId}`);
  const fileEl = document.getElementById(`lang-file-${assetId}`);
  const lang = langEl && langEl.value;
  const file = fileEl && fileEl.files[0];
  if (!lang || !file) return alert('Pick a language and an audio file.');
  const fd = new FormData();
  fd.append('language', lang);
  fd.append('audio', file);
  const tooBig = arTooBig(fd);
  if (tooBig) return alert(tooBig);
  const res = await fetch(`/api/ar/assets/${encodeURIComponent(assetId)}/audio`, { method: 'POST', headers: authHeaders(), body: fd });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) return alert(j.error || 'Upload failed');
  alert('Added ' + lang.toUpperCase() + ' narration.');
  if (typeof refreshArAssetList === 'function') refreshArAssetList();
}

async function removeLangAudio(assetId, lang) {
  if (!confirm('Remove ' + lang.toUpperCase() + ' narration?')) return;
  const res = await fetch(`/api/ar/assets/${encodeURIComponent(assetId)}/audio/${encodeURIComponent(lang)}`, { method: 'DELETE', headers: authHeaders() });
  if (!res.ok) { const j = await res.json().catch(()=>({})); return alert(j.error || 'Remove failed'); }
  if (typeof refreshArAssetList === 'function') refreshArAssetList();
}

// ═══ NARRATION STUDIO (standalone TTS) ═══════════════════════════════════════
let _studioLangs = null;           // [{code,name}] full supported list

function toggleStudio() {
  const b = document.getElementById('studio-body');
  if (b) b.style.display = b.style.display === 'none' ? 'block' : 'none';
}
async function _loadStudioLanguages() {
  if (_studioLangs) return _studioLangs;
  try {
    const r = await fetch('/api/ar/bhashini/languages', { headers: authHeaders() });
    const j = await r.json();
    _studioLangs = j.languages || [];
  } catch { _studioLangs = [{ code: 'hi', name: 'Hindi' }, { code: 'en', name: 'English' }]; }
  return _studioLangs;
}
async function initNarrationStudio() {
  const host = document.getElementById('studio-langs');
  if (!host) return;
  const langs = await _loadStudioLanguages();
  host.innerHTML = langs.map(l =>
    `<label style="display:inline-flex;align-items:center;gap:3px"><input type="checkbox" class="studio-lang" value="${l.code}" style="width:auto"> ${l.name}</label>`
  ).join('');
  // Source-language picker (default English) and library filters.
  const src = document.getElementById('studio-source-lang');
  if (src && src.options.length <= 1) {
    src.innerHTML = '';
    langs.forEach(l => src.add(new Option(l.name, l.code, l.code === 'en', l.code === 'en')));
  }
  const copyOpts = (fromId, toId) => {
    const from = document.getElementById(fromId), to = document.getElementById(toId);
    if (!from || !to || to.options.length > 1) return;
    [...from.options].filter(o => o.value).forEach(o => to.add(new Option(o.text, o.value)));
  };
  copyOpts('studio-class', 'studio-filter-class');
  studioTopicRefresh();
  copyOpts('studio-subject', 'studio-filter-subject');
  studioLoadLibrary();
}
function studioLangAll(on) { document.querySelectorAll('.studio-lang').forEach(c => { c.checked = on; }); }

// ── AR page sub-tabs ─────────────────────────────────────────────────────────
function switchArSubTab(tab) {
  const models = tab !== 'narration';
  ['ar-upload-card', 'ar-library-card'].forEach(id => {
    const el = document.getElementById(id); if (el) el.style.display = models ? '' : 'none';
  });
  const studio = document.getElementById('narration-studio');
  if (studio) studio.style.display = models ? 'none' : '';
  document.getElementById('ar-tab-models')?.classList.toggle('on', models);
  document.getElementById('ar-tab-narration')?.classList.toggle('on', !models);
  if (!models) studioLoadLibrary();
}

// ── Step 1: translate for review ────────────────────────────────────────────
// One request per language keeps each call short (no hosting timeout) and lets
// us show progress. Every translation lands in an editable box.
async function studioTranslate() {
  const text = (document.getElementById('studio-text')?.value || '').trim();
  const languages = [...document.querySelectorAll('.studio-lang:checked')].map(c => c.value);
  const source_lang = document.getElementById('studio-source-lang')?.value || 'en';
  const st = document.getElementById('studio-status');
  const box = document.getElementById('studio-review');
  if (!text) { if (st) st.textContent = '⚠ Enter narration text'; return; }
  if (!languages.length) { if (st) st.textContent = '⚠ Tick at least one language'; return; }
  const langs = await _loadStudioLanguages();
  const nameOf = (c) => (langs.find(l => l.code === c) || {}).name || c.toUpperCase();
  box.innerHTML = '';
  document.getElementById('studio-gen-btn').disabled = true;
  let ok = 0; const failed = [];
  for (let i = 0; i < languages.length; i++) {
    const lang = languages[i];
    if (st) st.textContent = `⏳ Translating ${i + 1}/${languages.length} · ${nameOf(lang)}…`;
    const d = await safeFetch('/api/ar/narration-studio/translate', {
      method: 'POST', silent: true,
      body: JSON.stringify({ text, source_lang, languages: [lang] }),
    });
    const t = d && d.translations && d.translations[lang];
    if (!t) { failed.push(nameOf(lang)); continue; }
    ok++;
    const wrap = document.createElement('div');
    wrap.style.cssText = 'margin-bottom:8px';
    wrap.innerHTML = `<div style="font-size:12px;font-weight:600;margin-bottom:3px">${escHtml(nameOf(lang))}${lang === source_lang ? ' <span style="font-weight:400;color:var(--text3)">(original)</span>' : ' <span style="font-weight:400;color:var(--text3)">— check &amp; edit if needed</span>'}</div>
      <textarea class="inp studio-review-text" data-lang="${lang}" rows="3" style="width:100%;font-size:13px"></textarea>`;
    wrap.querySelector('textarea').value = t;
    box.appendChild(wrap);
  }
  if (st) st.textContent = `✅ ${ok} translation(s) ready — review, then Step 2` + (failed.length ? ` · ✗ failed: ${failed.join(', ')}` : '');
  document.getElementById('studio-gen-btn').disabled = ok === 0;
}

// ── Step 2: generate audio from the reviewed text (one file per language) ──
async function studioGenerate() {
  const boxes = [...document.querySelectorAll('.studio-review-text')];
  const st = document.getElementById('studio-status');
  if (!boxes.length) { if (st) st.textContent = '⚠ Run Step 1 (Translate) first'; return; }
  const base = {
    text: (document.getElementById('studio-text')?.value || '').trim(),
    source_lang: document.getElementById('studio-source-lang')?.value || 'en',
    gender: document.getElementById('studio-gender')?.value || 'female',
    class_name: document.getElementById('studio-class')?.value || '',
    subject: document.getElementById('studio-subject')?.value || '',
    topic: (document.getElementById('studio-topic')?.value || '').trim(),
    state: document.getElementById('studio-state')?.value || '',
  };
  if (!base.class_name || !base.subject || !base.topic) {
    if (st) st.textContent = '⚠ Pick Class, Subject and Topic — they name the files and drive the Upload-form filter';
    return;
  }
  const btn = document.getElementById('studio-gen-btn'); if (btn) btn.disabled = true;
  const made = [], noVoice = [], failed = [];
  for (let i = 0; i < boxes.length; i++) {
    const lang = boxes[i].dataset.lang;
    const text = boxes[i].value.trim();
    if (!text) continue;
    if (st) st.textContent = `⏳ Generating audio ${i + 1}/${boxes.length} · ${lang.toUpperCase()}…`;
    const d = await safeFetch('/api/ar/narration-studio/generate', {
      method: 'POST', silent: true,
      body: JSON.stringify({ ...base, languages: [lang], texts: { [lang]: text } }),
    });
    if (!d) { failed.push(lang.toUpperCase()); continue; }
    (d.done || []).forEach(x => made.push(x.name));
    (d.needs_manual || []).forEach(l => noVoice.push(l.toUpperCase()));
    (d.failed || []).forEach(f => failed.push(f.lang.toUpperCase()));
  }
  let msg = `✅ ${made.length} file(s) added to the library (pending approval)`;
  if (noVoice.length) msg += ` · ⚠ no voice for ${noVoice.join(', ')} — upload a file instead`;
  if (failed.length) msg += ` · ✗ failed: ${failed.join(', ')}`;
  if (st) st.textContent = msg;
  if (btn) btn.disabled = false;
  studioLoadLibrary();
}

async function studioLoadLibrary() {
  const host = document.getElementById('studio-library');
  if (!host) return;
  const qs = new URLSearchParams();
  const v = (id) => document.getElementById(id)?.value || '';
  const view = v('studio-filter-status'); // pending | approved | unused | stale
  if (view === 'pending' || view === 'approved' || view === 'stale') qs.set('status', view === 'stale' ? 'pending' : view);
  if (v('studio-filter-class'))   qs.set('class_name', v('studio-filter-class'));
  if (v('studio-filter-subject')) qs.set('subject', v('studio-filter-subject'));
  let d;
  try { const r = await fetch('/api/ar/narration-studio/library' + (qs.toString() ? '?' + qs : ''), { headers: authHeaders() }); d = await r.json(); }
  catch { host.innerHTML = '<em style="color:var(--text3)">Could not load library.</em>'; return; }
  const DAY = 86400000;
  const ageDays = (it) => { const ms = fsMs(it.created_at); return ms ? Math.floor((Date.now() - ms) / DAY) : 0; };
  let rows = (d && d.data) || [];
  if (view === 'unused') rows = rows.filter(it => !(it.used_count > 0));
  if (view === 'stale')  rows = rows.filter(it => ageDays(it) > 30);
  _studioLibItems = Object.fromEntries(rows.map(it => [it.id, it]));
  if (!rows.length) { host.innerHTML = '<em style="color:var(--text3)">No narration files match.</em>'; return; }
  const pendingN = rows.filter(it => it.status !== 'approved').length;
  const toolbar = pendingN ? `<div style="display:flex;gap:8px;align-items:center;margin-bottom:6px;font-size:12px">
      <label style="display:inline-flex;gap:4px;align-items:center"><input type="checkbox" style="width:auto" onchange="document.querySelectorAll('.studio-pick').forEach(c=>c.checked=this.checked)"> Select all pending (${pendingN})</label>
      <button class="btn btn-g btn-sm" onclick="studioApproveSelected()">✓ Approve selected</button>
    </div>` : '';
  host.innerHTML = toolbar + rows.map(it => {
    const age = ageDays(it);
    const badge = it.status === 'approved' ? '<span class="tag tag-g">approved</span>'
      : `<span class="tag tag-y">pending</span>${age > 30 ? ` <span class="tag tag-r" title="Waiting for review for ${age} days — approve or discard">⏰ ${age}d</span>` : ''}`;
    const pick = it.status !== 'approved' ? `<input type="checkbox" class="studio-pick" value="${it.id}" style="width:auto;margin-right:4px">` : '';
    const origin = it.origin === 'upload' ? '<span class="tag" style="opacity:.75">uploaded</span>' : '';
    const usedN = it.used_count || 0;
    const usedBadge = usedN ? `<span class="tag tag-b" title="${escHtml((it.used_by||[]).map(u=>u.title).join(', '))}">used by ${usedN} asset${usedN>1?'s':''}</span>` : '<span class="tag" style="opacity:.6">unused</span>';
    const preview = it.text ? `<details style="margin-top:4px;font-size:12px"><summary style="cursor:pointer;color:var(--text2)">Show text</summary><div style="white-space:pre-wrap;margin-top:4px">${escHtml(it.text)}</div></details>` : '';
    return `<div style="border:1px solid var(--border,#333);border-radius:8px;padding:8px;margin-bottom:6px">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
        <div style="font-size:12px">${pick}<strong style="font-family:monospace">${escHtml(it.name || '')}</strong> ${badge} ${origin} ${usedBadge}</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          ${it.status !== 'approved' ? `<button class="btn btn-g btn-sm" onclick="studioApprove('${it.id}')">✓ Approve</button>` : ''}
          ${it.text && it.origin !== 'upload' ? `<button class="btn btn-s btn-sm" onclick="studioRevoiceOpen('${it.id}')" title="Edit this language's text and generate a new version">🔁 Re-voice</button>` : ''}
          <a class="btn btn-s btn-sm" href="#" onclick="studioDownload('${it.id}','${escHtml(it.name || 'narration')}');return false">⬇ Download</a>
          <button class="btn btn-r btn-sm" ${usedN ? 'disabled title="In use — remove it from those assets first (✏ Edit)"' : ''} onclick="studioDiscard('${it.id}')">✕</button>
        </div>
      </div>
      <audio controls preload="none" src="${it.url_aac || it.url}" style="width:100%;margin-top:6px;height:34px"></audio>
      ${preview}
      <div id="revoice-${it.id}" style="display:none;margin-top:6px"></div>
    </div>`;
  }).join('');
}
let _studioLibItems = {};
async function studioApproveSelected() {
  const ids = [...document.querySelectorAll('.studio-pick:checked')].map(c => c.value);
  if (!ids.length) return showToast('Tick the files to approve');
  let ok = 0;
  for (const id of ids) { if (await safeFetch('/api/ar/narration-studio/' + id + '/approve', { method: 'POST' })) ok++; }
  showToast(`✅ Approved ${ok} file(s)`);
  studioLoadLibrary();
}
// Re-voice ONE language: edit its text, generate a new version (_v2…). The old
// file stays (and stays linked) until you pick the new one on the asset.
function studioRevoiceOpen(id) {
  const it = _studioLibItems[id]; const box = document.getElementById('revoice-' + id);
  if (!it || !box) return;
  if (box.style.display === 'block') { box.style.display = 'none'; return; }
  box.style.display = 'block';
  box.innerHTML = `<textarea class="inp" id="revoice-text-${id}" rows="3" style="width:100%;font-size:13px"></textarea>
    <div style="display:flex;gap:6px;margin-top:4px;align-items:center">
      <button class="btn btn-p btn-sm" onclick="studioRevoice('${id}')">⚡ Generate new version</button>
      <span id="revoice-status-${id}" style="font-size:12px;color:var(--text2)"></span>
    </div>`;
  document.getElementById('revoice-text-' + id).value = it.text || '';
}
async function studioRevoice(id) {
  const it = _studioLibItems[id];
  const text = (document.getElementById('revoice-text-' + id)?.value || '').trim();
  const st = document.getElementById('revoice-status-' + id);
  if (!it || !text) return;
  if (st) st.textContent = '⏳ Generating…';
  const d = await safeFetch('/api/ar/narration-studio/generate', { method: 'POST', body: JSON.stringify({
    text: it.source_text || text, texts: { [it.language]: text }, source_lang: it.source_lang || 'en',
    languages: [it.language], gender: it.gender || 'female',
    class_name: it.class_name || '', subject: it.subject || '', topic: it.topic || '', state: it.state || '',
  }) });
  const made = d && (d.done || [])[0];
  if (st) st.textContent = made ? '✅ ' + made.name + ' (pending approval)' : '✗ Failed';
  if (made) setTimeout(studioLoadLibrary, 800);
}
// Authenticated download (a plain link can't send the login token).
async function studioDownload(id, name) {
  try {
    const r = await fetch('/api/ar/narration-studio/' + id + '/download', { headers: authHeaders() });
    if (!r.ok) { showToast('❌ Download failed'); return; }
    const url = URL.createObjectURL(await r.blob());
    const a = document.createElement('a'); a.href = url; a.download = name + '.m4a'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  } catch { showToast('❌ Download failed'); }
}
async function studioApprove(id) {
  await safeFetch('/api/ar/narration-studio/' + id + '/approve', { method: 'POST' });
  studioLoadLibrary();
}
async function studioDiscard(id) {
  if (!confirm('Discard this narration permanently?')) return;
  await safeFetch('/api/ar/narration-studio/' + id, { method: 'DELETE' });
  studioLoadLibrary();
}

// ── Upload form: narration picker ────────────────────────────────────────────
// Regional language per state (same map as the student app) + Hindi/English.
const _AR_STATE_LANG = {
  'andhra pradesh':'te','arunachal pradesh':'en','assam':'as','bihar':'hi','chhattisgarh':'hi','goa':'kok',
  'gujarat':'gu','haryana':'hi','himachal pradesh':'hi','jharkhand':'hi','karnataka':'kn','kerala':'ml',
  'madhya pradesh':'hi','maharashtra':'mr','manipur':'mni','meghalaya':'en','mizoram':'en','nagaland':'en',
  'odisha':'or','punjab':'pa','rajasthan':'hi','sikkim':'ne','tamil nadu':'ta','telangana':'te','tripura':'bn',
  'uttar pradesh':'hi','uttarakhand':'hi','west bengal':'bn','andaman and nicobar islands':'hi','chandigarh':'hi',
  'dadra and nagar haveli and daman and diu':'gu','delhi':'hi','jammu and kashmir':'ur','ladakh':'hi',
  'lakshadweep':'ml','puducherry':'ta',
};
let _arNarrItems = {};   // id → library item (approved, for the current filter)
let _arEditing = null;   // { id, audios } while editing an existing asset
function _arSelectedStates() {
  const sel = document.getElementById('ar-up-states');
  return sel ? [...sel.selectedOptions].map(o => o.value).filter(Boolean) : [];
}
function _arStateName(v) {
  const s = (typeof INDIA_STATES !== 'undefined') && INDIA_STATES.find(x => x.code === v || x.name === v);
  return s ? s.name : String(v || '');
}
// null = no state restriction (national asset → every language allowed).
function _arAllowedLangs(states) {
  if (!states.length) return null;
  const set = new Set(['hi', 'en']);
  states.forEach(v => { const l = _AR_STATE_LANG[_arStateName(v).toLowerCase()]; if (l) set.add(l); });
  return set;
}
const _arTopicKey = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');

async function arNarrRefresh(preselect) {
  const host = document.getElementById('ar-narr-pickers');
  if (!host) return;
  const cls = document.getElementById('ar-up-class')?.value || '';
  const subj = document.getElementById('ar-up-subject')?.value || '';
  if (!cls || !subj) { host.innerHTML = '<em>Pick Class and Subject above to see narration files.</em>'; _arNarrItems = {}; return; }
  const topic = _arTopicKey(document.getElementById('ar-up-topic')?.value);
  const allowed = _arAllowedLangs(_arSelectedStates());
  const keep = preselect || Object.fromEntries([...document.querySelectorAll('.ar-narr-pick')].map(s => [s.dataset.lang, s.value]));
  let rows = [];
  try {
    const qs = new URLSearchParams({ status: 'approved', class_name: cls, subject: subj });
    const r = await fetch('/api/ar/narration-studio/library?' + qs, { headers: authHeaders() });
    rows = ((await r.json()) || {}).data || [];
  } catch { host.innerHTML = '<em>Could not load narration files.</em>'; return; }
  if (allowed) rows = rows.filter(it => allowed.has(String(it.language).toLowerCase()));
  _arNarrItems = Object.fromEntries(rows.map(it => [it.id, it]));
  const byLang = {};
  rows.forEach(it => (byLang[it.language] ||= []).push(it));
  const langs = Object.keys(byLang).sort();
  // Current narration of the asset being edited, if it isn't a library file.
  const current = (_arEditing && _arEditing.audios) || {};
  Object.keys(current).forEach(l => { if (!byLang[l] && (!allowed || allowed.has(l))) langs.push(l); });
  if (!langs.length) {
    host.innerHTML = `<em>No approved narration for ${escHtml(cls)} · ${escHtml(subj)}${allowed ? ' in ' + [...allowed].join(', ').toUpperCase() : ''}. Generate it in the 🗣 Narration tab, or upload a file below.</em>`;
    return;
  }
  host.innerHTML = langs.map(lang => {
    const items = (byLang[lang] || []).slice().sort((a, b) =>
      (_arTopicKey(b.topic) === topic) - (_arTopicKey(a.topic) === topic) || String(a.name).localeCompare(String(b.name)));
    const curUrl = current[lang];
    const curItem = curUrl ? items.find(it => it.url === curUrl || it.url_aac === curUrl) : null;
    const label = (items[0] && items[0].language_name) || lang.toUpperCase();
    const opts = [`<option value="">— none —</option>`]
      .concat(curUrl && !curItem ? [`<option value="__keep__">(keep current file)</option>`] : [])
      .concat(items.map(it => `<option value="${it.id}">${_arTopicKey(it.topic) === topic && topic ? '★ ' : ''}${escHtml(it.name)}</option>`));
    return `<div style="display:flex;gap:8px;align-items:center;margin-bottom:5px">
      <span style="width:80px;font-weight:600">${escHtml(label)}</span>
      <select class="sel ar-narr-pick" data-lang="${lang}" style="flex:1;min-width:0">${opts.join('')}</select>
    </div>`;
  }).join('') + (topic ? '<div style="font-size:11px;color:var(--text3)">★ = same topic</div>' : '');
  // Selection: keep what was chosen → else the edited asset's current file →
  // else (new upload) the single same-topic file, if there is exactly one.
  document.querySelectorAll('.ar-narr-pick').forEach(s => {
    const lang = s.dataset.lang;
    const has = (v) => [...s.options].some(o => o.value === v);
    if (lang in keep && has(keep[lang])) { s.value = keep[lang]; return; }
    const cur = current[lang];
    if (cur) {
      const it = Object.values(_arNarrItems).find(x => x.language === lang && (x.url === cur || x.url_aac === cur));
      s.value = it ? it.id : '__keep__';
      return;
    }
    if (!_arEditing && topic) {
      const same = Object.values(_arNarrItems).filter(x => x.language === lang && _arTopicKey(x.topic) === topic);
      s.value = same.length === 1 ? same[0].id : '';
      return;
    }
    s.value = '';
  });
}
// [{lang, id}] for languages where a library file is chosen.
function _arNarrPicks() {
  return [...document.querySelectorAll('.ar-narr-pick')]
    .map(s => ({ lang: s.dataset.lang, id: s.value }))
    .filter(p => p.id && p.id !== '__keep__');
}
// Link chosen files; when editing, unlink languages set back to "— none —".
async function _arLinkNarration(assetId, picks, prevAudios) {
  let linked = 0, removed = 0;
  for (const p of picks) {
    const it = _arNarrItems[p.id];
    if (it && (prevAudios[p.lang] === it.url)) continue; // unchanged
    const d = await safeFetch('/api/ar/narration-studio/' + p.id + '/associate', {
      method: 'POST', body: JSON.stringify({ asset_id: assetId }),
    });
    if (d) linked++;
  }
  const kept = new Set([...document.querySelectorAll('.ar-narr-pick')].filter(s => s.value).map(s => s.dataset.lang));
  for (const lang of Object.keys(prevAudios || {})) {
    if (kept.has(lang)) continue;
    const d = await safeFetch(`/api/ar/assets/${encodeURIComponent(assetId)}/audio/${encodeURIComponent(lang)}`, { method: 'DELETE' });
    if (d) removed++;
  }
  return { linked, removed };
}
// ── Upload narration files from the computer (several at once) ──────────────
// Each chosen file gets a language box (English names — the names the library
// files carry, e.g. …_HumanAnatomy_Punjabi_Upload). Used by the AR upload form
// ('ar') and the 🗣 Narration tab ('studio'). Files go to the narration library,
// approved, tagged with Class / Subject / Topic / State like Bhashini files.
function _narrEnglish(l) {
  return l.english || ((/\(([^)]+)\)/.exec(l.name || '') || [])[1]) || l.name || l.code;
}
async function narrFilesPicked(where) {
  const host = document.getElementById(where + '-narr-up-list');
  if (!host) return;
  const files = [...(document.getElementById(where + '-narr-up-files')?.files || [])];
  if (!files.length) { host.innerHTML = ''; return; }
  const langs = (await _loadStudioLanguages())
    .map(l => ({ code: l.code, en: _narrEnglish(l) }))
    .sort((a, b) => a.en.localeCompare(b.en));
  const opts = '<option value="">Choose language…</option>' +
    langs.map(l => `<option value="${escHtml(l.code)}">${escHtml(l.en)}</option>`).join('');
  const size = (b) => b < 1048576 ? Math.ceil(b / 1024) + ' KB' : (b / 1048576).toFixed(1) + ' MB';
  host.innerHTML = files.map((f, i) => `<div style="display:flex;gap:8px;align-items:center;margin-top:5px">
      <span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${escHtml(f.name)}">🎵 ${escHtml(f.name)} <span style="color:var(--text3)">(${size(f.size)})</span></span>
      <select class="sel" id="${where}-narr-lang-${i}" style="width:160px">${opts}</select>
    </div>`).join('');
}
// Sends the chosen files with their languages; returns the server reply or null.
async function _narrUploadBatch(where, tags) {
  const input = document.getElementById(where + '-narr-up-files');
  const files = [...(input?.files || [])];
  if (!files.length) { showToast('⚠ Choose one or more audio files'); return null; }
  const langs = files.map((_, i) => document.getElementById(`${where}-narr-lang-${i}`)?.value || '');
  const miss = langs.findIndex(l => !l);
  if (miss >= 0) { showToast(`⚠ Choose the language of "${files[miss].name}"`); return null; }
  const all = await _loadStudioLanguages();
  const name = (c) => _narrEnglish(all.find(l => l.code === c) || { code: c });
  const dup = langs.find((l, i) => langs.indexOf(l) !== i);
  if (dup) { showToast(`⚠ Two files are tagged ${name(dup)} — one file per language`); return null; }
  const fd = new FormData();
  files.forEach(f => fd.append('audio', f, f.name));
  fd.append('languages', JSON.stringify(langs));
  Object.entries(tags).forEach(([k, v]) => fd.append(k, v || ''));
  const tooBig = arTooBig(fd);
  if (tooBig) return showToastError(tooBig);
  showToast(`⏳ Uploading ${files.length} narration file${files.length > 1 ? 's' : ''}…`);
  try {
    const r = await fetch('/api/ar/narration-studio/upload-multi', { method: 'POST', headers: authHeaders(), body: fd });
    const d = await r.json().catch(() => ({}));
    const done = d.done || [], failed = d.failed || [];
    if (!done.length) {
      showToast('❌ ' + (failed.length ? failed.map(x => `${x.file}: ${x.error}`).join(' · ') : (d.error || 'Upload failed')));
      return null;
    }
    input.value = '';
    document.getElementById(where + '-narr-up-list').innerHTML = '';
    const msg = '✅ Added: ' + done.map(it => it.name).join(', ');
    showToast(failed.length ? msg + ' · ❌ Not added: ' + failed.map(x => `${x.file} (${x.error})`).join(', ') : msg);
    return d;
  } catch { showToast('❌ Upload failed'); return null; }
}
// AR upload form: files are named after this form's Class / Subject / Topic.
async function arNarrUpload() {
  const cls = document.getElementById('ar-up-class')?.value || '';
  const subj = document.getElementById('ar-up-subject')?.value || '';
  const topic = (document.getElementById('ar-up-topic')?.value || '').trim();
  if (!cls || !subj || !topic || topic === '__new__') return showToast('⚠ Fill Class, Subject and AR Topic first — they name the files');
  const states = _arSelectedStates();
  const d = await _narrUploadBatch('ar', {
    class_name: cls, subject: subj, topic,
    state: states.length === 1 ? _arStateName(states[0]) : '',
  });
  if (!d) return;
  // Select the files just uploaded in the Narration picker above.
  const keep = Object.fromEntries([...document.querySelectorAll('.ar-narr-pick')].map(s => [s.dataset.lang, s.value]));
  d.done.forEach(it => { keep[it.language] = it.id; });
  await arNarrRefresh(keep);
}
// 🗣 Narration tab: files are named after the Studio's Class / Subject / Topic / State.
async function studioNarrUpload() {
  const cls = document.getElementById('studio-class')?.value || '';
  const subj = document.getElementById('studio-subject')?.value || '';
  const topic = (document.getElementById('studio-topic')?.value || '').trim();
  if (!cls || !subj || !topic || topic === '__new__') return showToast('⚠ Pick Class, Subject and Topic first — they name the files');
  const d = await _narrUploadBatch('studio', {
    class_name: cls, subject: subj, topic,
    state: document.getElementById('studio-state')?.value || '',
  });
  if (d) studioLoadLibrary();
}
document.addEventListener('DOMContentLoaded', () => {
  ['ar-up-class', 'ar-up-subject', 'ar-up-states'].forEach(id =>
    document.getElementById(id)?.addEventListener('change', async () => { await arTopicRefresh(); arNarrRefresh(); }));
  document.getElementById('ar-up-topic')?.addEventListener('change', async (e) => {
    if (e.target.value === '__new__') await _topicAddNew('ar');
    arNarrRefresh();
  });
  ['studio-class', 'studio-subject', 'studio-state'].forEach(id =>
    document.getElementById(id)?.addEventListener('change', () => studioTopicRefresh()));
  document.getElementById('studio-topic')?.addEventListener('change', (e) => {
    if (e.target.value === '__new__') _topicAddNew('studio');
  });
});

// ── Topic dropdowns fed by the Curriculum tree ──────────────────────────────
// Filters: Class + Subject, and the chosen state(s) when any are picked.
// "+ New topic…" adds it to those states' trees, so tags and tree never drift.
async function _topicOptions(sel, cls, subj, states, keep) {
  if (!sel) return;
  if (!cls || !subj) { sel.innerHTML = '<option value="">Pick Class + Subject first</option>'; return; }
  let rows = [];
  try {
    const qs = new URLSearchParams({ class_name: cls, subject: subj });
    if (states.length) qs.set('states', states.join(','));
    const r = await fetch('/api/curriculum/topics?' + qs, { headers: authHeaders() });
    rows = ((await r.json()) || {}).data || [];
  } catch { /* offline: only "keep" + new */ }
  const want = keep !== undefined ? keep : sel.value;
  const opts = ['<option value="">Select topic…</option>']
    .concat(rows.map(t => `<option value="${escHtml(t.topic)}">${escHtml(t.topic)}${!states.length || states.length > 1 ? ' · ' + escHtml(t.states.join(', ')) : ''}</option>`));
  if (want && want !== '__new__' && !rows.some(t => t.topic === want)) opts.push(`<option value="${escHtml(want)}">${escHtml(want)} · not in tree</option>`);
  opts.push('<option value="__new__">＋ New topic…</option>');
  sel.innerHTML = opts.join('');
  sel.value = want && want !== '__new__' ? want : '';
}
function arTopicRefresh(keep) {
  return _topicOptions(document.getElementById('ar-up-topic'),
    document.getElementById('ar-up-class')?.value || '', document.getElementById('ar-up-subject')?.value || '',
    _arSelectedStates().map(_arStateName), keep);
}
function studioTopicRefresh(keep) {
  const st = document.getElementById('studio-state')?.value || '';
  return _topicOptions(document.getElementById('studio-topic'),
    document.getElementById('studio-class')?.value || '', document.getElementById('studio-subject')?.value || '',
    st ? [st] : [], keep);
}
async function _topicAddNew(where) {
  const ar = where === 'ar';
  const cls = document.getElementById(ar ? 'ar-up-class' : 'studio-class')?.value || '';
  const subj = document.getElementById(ar ? 'ar-up-subject' : 'studio-subject')?.value || '';
  const states = ar ? _arSelectedStates().map(_arStateName)
    : [document.getElementById('studio-state')?.value || ''].filter(Boolean);
  const refresh = ar ? arTopicRefresh : studioTopicRefresh;
  if (!states.length) { showToast('⚠ Pick the target state(s) first — a new topic is added to those states\' curriculum trees'); return refresh(''); }
  const name = (prompt(`New topic for ${cls} · ${subj}\nIt will be added to: ${states.join(', ')}`) || '').trim();
  if (!name) return refresh('');
  const d = await safeFetch('/api/curriculum/topics', { method: 'POST',
    body: JSON.stringify({ states, class_name: cls, subject: subj, topic: name }) });
  if (d) { _currLoaded = false; showToast(`✅ "${name}" added to ${(d.added || []).join(', ')}`); }
  return refresh(d ? name : '');
}

// Row badges: narration languages + where the asset is linked in the tree.
function _arCoverageBadges(a) {
  const langs = Object.keys(a.audios || {});
  const nar = langs.length
    ? `<span class="tag tag-b" title="Narration languages">🔊 ${langs.map(l => escHtml(l.toUpperCase())).join(' ')}</span>`
    : (a.audio_url ? '<span class="tag tag-b" title="Single narration file">🔊 1</span>' : '<span class="tag" style="opacity:.7" title="No narration linked">🔇 none</span>');
  const tl = (window._arTreeLinks || {})[a.id];
  const tree = tl
    ? `<span class="tag tag-g" title="Linked in: ${escHtml(tl.states.join(', '))}">🌳 ${tl.topics} topic${tl.topics === 1 ? '' : 's'}</span>`
    : '<span class="tag tag-y" title="Not linked in the Curriculum tree — shown only where its tags match a topic that has no links">🌳 tags only</span>';
  const kinds = [
    (a.flutter_url || a.native_url) ? '<span class="tag tag-b" title="Has a 3D model">🎮 3D</span>' : '',
    a.video_url ? `<span class="tag tag-b" title="Plays on the scanned page${a.video_sound === 'narration' ? ' (muted — narration plays)' : ''}">🎬 Video ${escHtml(a.video_quality || '')}${a.video_quality ? 'p' : ''}${a.video_mb ? ' · ' + escHtml(String(a.video_mb)) + ' MB' : ''}</span>` : '',
    a.mind_url ? '<span class="tag tag-b" title="Textbook page can be scanned">📄 Page scan</span>' : '',
  ].join('');
  return `<div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px">${kinds}${nar}${tree}</div>`;
}

// ── Edit an existing asset in the Upload form (tags + narration) ────────────
async function editArAsset(id, focus) {
  const a = (window._arAll || {})[id];
  if (!a) return showToast('Asset not found — refresh the list');
  switchArSubTab('models');
  const set = (elId, v) => { const el = document.getElementById(elId); if (el) el.value = v || ''; };
  set('ar-up-class', a.class_name); set('ar-up-subject', a.subject);
  set('ar-up-language', a.language); set('ar-up-title', a.title);
  const sel = document.getElementById('ar-up-states');
  if (sel) [...sel.options].forEach(o => { o.selected = !!o.value && (a.target_states || []).some(t => _sameStateUI(t, o.value)); });
  await arTopicRefresh(a.topic);
  _arEditing = { id, audios: { ...(a.audios || {}) }, hasVideo: !!a.video_url, hasPage: !!a.mind_url,
    hasModel: !!(a.flutter_url || a.native_url), pageUrl: a.target_image_url || '' };
  // Page video settings (and a new video can be chosen here to add/replace it).
  _arVideoReset();
  document.getElementById('ar-up-video-sound').value = a.video_sound || 'video';
  document.getElementById('ar-up-video-view').value = a.video_default_view || '3d';
  document.getElementById('ar-video-view-wrap').style.display = _arEditing.hasModel ? '' : 'none';
  if (a.video_region) document.getElementById('ar-up-vregion').value = JSON.stringify(a.video_region);
  _vrSetImage(a.target_image_url || '');
  document.getElementById('ar-video-current').textContent = a.video_url
    ? `Current: ${a.video_quality || '480'}p · ${a.video_mb ? a.video_mb + ' MB' : ''}${a.video_duration ? ' · ' + Math.round(a.video_duration) + ' s' : ''} — choose a file to replace it`
    : (a.mind_url ? 'No video yet — choose a file to add one' : 'Add a page video by uploading this lesson again with its Textbook Page Image');
  document.getElementById('ar-video-remove-btn').style.display = (a.video_url && _arEditing.hasModel) ? 'inline-flex' : 'none';
  document.getElementById('ar-video-720-note').style.display = a.video_url ? '' : 'none';
  _arVideoOptsVisible(!!a.video_url);
  ['ar-upload-btn', 'ar-save-apply-btn'].forEach(b => { const el = document.getElementById(b); if (el) el.style.display = 'none'; });
  ['ar-edit-save-btn', 'ar-edit-cancel-btn'].forEach(b => { const el = document.getElementById(b); if (el) el.style.display = 'inline-flex'; });
  document.getElementById('ar-upload-status').innerHTML =
    `<span style="color:var(--accent4)">✏ Editing <strong>${escHtml(a.title || a.original_name || id)}</strong> — change tags, narration or the page video, then Save. To replace the 3D file use 🔁 Model on its row.</span>`;
  document.querySelectorAll('.ar-narr-pick').forEach(s => s.remove()); // fresh picker state
  arNarrRefresh();
  document.getElementById(focus === 'video' ? 'ar-video-block' : 'ar-upload-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
async function saveArEdit() {
  if (!_arEditing) return;
  const id = _arEditing.id;
  const body = {
    class_name: document.getElementById('ar-up-class')?.value || '',
    subject: document.getElementById('ar-up-subject')?.value || '',
    topic: (document.getElementById('ar-up-topic')?.value || '').trim(),
    language: document.getElementById('ar-up-language')?.value || '',
    title: (document.getElementById('ar-up-title')?.value || '').trim(),
    target_states: _arSelectedStates(),
  };
  if (!body.class_name || !body.subject || !body.topic) return showToast('Class, Subject and AR Topic are required');
  if (!body.title) body.title = body.topic;
  const newVideo = _arVideoFile();
  if (newVideo && !_arEditing.hasPage) return showToast('⚠ This asset has no Textbook Page Image, so a page video has nowhere to play');
  const vs = _arVideoSettings();
  if (_arEditing.hasVideo && !newVideo) {
    if (vs.video_region) body.video_region = vs.video_region;
    body.video_sound = vs.video_sound;
    if (_arEditing.hasModel) body.video_default_view = vs.video_default_view;
  }
  const ok = await safeFetch('/api/ar/assets/' + encodeURIComponent(id), { method: 'PUT', body: JSON.stringify(body) });
  if (!ok) return;
  let vidMsg = '';
  if (newVideo) {
    const btn = document.getElementById('ar-edit-save-btn'); if (btn) btn.disabled = true;
    try {
      const quality = document.getElementById('ar-up-video-720')?.checked ? '720' : '480';
      const job = await _arVideoUpload(newVideo, quality, _arProgress);
      const d = await safeFetch(`/api/ar/assets/${encodeURIComponent(id)}/video`, { method: 'POST',
        body: JSON.stringify({ video_job: job, ...(vs.video_region ? { video_region: vs.video_region } : {}),
          video_sound: vs.video_sound, ...(_arEditing.hasModel ? { video_default_view: vs.video_default_view } : {}) }) });
      if (!d) return;
      vidMsg = ` · 🎬 video saved (${d.video_mb} MB)`;
    } catch (e) {
      showToastError('Video: ' + (e.message || e));
      return;
    } finally {
      if (btn) btn.disabled = false;
      setTimeout(() => { document.getElementById('ar-uprogress').style.display = 'none'; }, 1500);
    }
  }
  const { linked, removed } = await _arLinkNarration(id, _arNarrPicks(), _arEditing.audios);
  showToast(`✅ Saved${vidMsg}${linked ? ' · ' + linked + ' narration linked' : ''}${removed ? ' · ' + removed + ' removed' : ''}`);
  cancelArEdit();
  refreshArAssetList();
}
function cancelArEdit() {
  _arEditing = null;
  ['ar-edit-save-btn', 'ar-edit-cancel-btn'].forEach(b => { const el = document.getElementById(b); if (el) el.style.display = 'none'; });
  _arVideoReset();
  if (arUploadFile) {
    ['ar-upload-btn', 'ar-save-apply-btn'].forEach(b => { const el = document.getElementById(b); if (el) el.style.display = 'inline-flex'; });
  }
  ['ar-up-class', 'ar-up-subject', 'ar-up-language', 'ar-up-topic', 'ar-up-title'].forEach(i => { const el = document.getElementById(i); if (el) el.value = ''; });
  const sel = document.getElementById('ar-up-states'); if (sel) [...sel.options].forEach(o => { o.selected = false; });
  const st = document.getElementById('ar-upload-status'); if (st) st.innerHTML = '';
  arTopicRefresh();
  arNarrRefresh({});
}


// ── Bhashini narration (Phase 5) ─────────────────────────────────────────────
// Allowed languages per asset come from its target states via /language-config.
let _bhLangConfig = null;
async function _loadLangConfig() {
  if (_bhLangConfig) return _bhLangConfig;
  try {
    const r = await fetch('/api/ar/language-config', { headers: authHeaders() });
    _bhLangConfig = await r.json();
  } catch { _bhLangConfig = { regions: {}, universal: ['hi', 'en'] }; }
  return _bhLangConfig;
}
function _allowedLangsFor(asset, cfg) {
  const set = new Set(cfg.universal || ['hi', 'en']);
  (asset.target_states || []).forEach(s => {
    // regions are keyed by name ("gujarat"); target_states may hold codes ("GJ").
    const k = _stateName(String(s).trim().replace(/_/g, ' ')).toLowerCase();
    (cfg.regions?.[k] || []).forEach(l => set.add(String(l).toLowerCase()));
  });
  if (!(asset.target_states || []).length) {
    // National asset → offer every configured language.
    Object.values(cfg.regions || {}).forEach(arr => arr.forEach(l => set.add(String(l).toLowerCase())));
  }
  return [...set];
}
async function _populateBhashiniLangs(asset) {
  const host = document.getElementById(`bh-langs-${asset.id}`);
  if (!host) return;
  const cfg = await _loadLangConfig();
  const langs = _allowedLangsFor(asset, cfg);
  host.innerHTML = langs.map(l =>
    `<label style="display:inline-flex;align-items:center;gap:3px"><input type="checkbox" class="bh-lang-${asset.id}" value="${l}" checked style="width:auto"> ${l.toUpperCase()}</label>`
  ).join('');
}
async function generateBhashiniNarration(id) {
  const text = (document.getElementById(`bh-text-${id}`)?.value || '').trim();
  const gender = document.getElementById(`bh-gender-${id}`)?.value || 'female';
  const langs = [...document.querySelectorAll('.bh-lang-' + id + ':checked')].map(c => c.value);
  const st = document.getElementById(`bh-status-${id}`);
  if (!text) { if (st) st.textContent = '⚠ Enter narration text first'; return; }
  if (!langs.length) { if (st) st.textContent = '⚠ Tick at least one language'; return; }
  if (st) st.textContent = '⏳ Generating ' + langs.length + ' language(s)…';
  const d = await safeFetch(`/api/ar/assets/${encodeURIComponent(id)}/narration`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ languages: langs, text, gender })
  });
  if (!d) { if (st) st.textContent = '✗ Failed'; return; }
  let msg = '✅ ' + (d.done || []).length + ' done';
  if ((d.needs_manual || []).length) msg += ' · ⚠ no voice (upload manually): ' + d.needs_manual.join(', ').toUpperCase();
  if ((d.failed || []).length) msg += ' · ✗ ' + d.failed.length + ' failed';
  if (st) st.textContent = msg;
  showToast('Bhashini: ' + msg);
  refreshArAssetList();
}
async function checkBhashiniHealth() {
  const r = await fetch('/api/ar/bhashini/health', { headers: authHeaders() });
  const j = await r.json().catch(() => ({}));
  if (!j.configured) return showToast('Bhashini: keys not set yet');
  showToast(j.ok ? '✅ Bhashini keys valid' : '✗ Bhashini: ' + (j.message || 'call failed'));
}

function handleArExtraSelect(kind, ev) {
  if (kind === 'image' && ev.target.files[0]) ensureArEngines().catch(() => {});
  if (kind === 'image') _vrSetImage(ev.target.files[0] ? URL.createObjectURL(ev.target.files[0]) : (_arEditing && _arEditing.pageUrl) || '');
}

// ── 🎬 Page video ────────────────────────────────────────────────────────────
// A video chosen here plays on the scanned page, inside the box drawn on the
// page image. One video per asset; the 3D model becomes optional.
function _arVideoFile() { return document.getElementById('ar-up-video')?.files?.[0] || null; }
function _arVideoSettings() {
  return {
    video_region: (() => { try { return JSON.parse(document.getElementById('ar-up-vregion').value || 'null'); } catch { return null; } })(),
    video_sound: document.getElementById('ar-up-video-sound')?.value || 'video',
    video_default_view: document.getElementById('ar-up-video-view')?.value || '3d',
  };
}
function _arVideoOptsVisible(on) {
  const o = document.getElementById('ar-video-opts'); if (o) o.style.display = on ? 'block' : 'none';
}
function handleArVideoSelect(ev) {
  const f = ev.target.files[0];
  _arVideoOptsVisible(!!f || !!(_arEditing && _arEditing.hasVideo));
  if (!f) return;
  const mb = f.size / 1048576;
  document.getElementById('ar-video-current').textContent = `✓ ${f.name} · ${mb.toFixed(1)} MB → converted on upload`;
  const n = document.getElementById('ar-video-720-note'); if (n) n.style.display = 'none';
  if (!_arEditing) {
    // A video alone is enough to upload (the 3D model is optional).
    document.getElementById('ar-upload-btn').style.display = 'inline-flex';
    const sab = document.getElementById('ar-save-apply-btn'); if (sab) sab.style.display = 'inline-flex';
  }
  if (!document.getElementById('ar-up-vregion').value) _vrSet({ x: 0, y: 0, w: 1, h: 1 });
}
function _arVideoReset() {
  const v = document.getElementById('ar-up-video'); if (v) v.value = '';
  document.getElementById('ar-video-current').textContent = '';
  document.getElementById('ar-video-remove-btn').style.display = 'none';
  document.getElementById('ar-up-video-720').checked = false;
  document.getElementById('ar-up-video-sound').value = 'video';
  document.getElementById('ar-up-video-view').value = '3d';
  document.getElementById('ar-video-view-wrap').style.display = '';
  document.getElementById('ar-video-720-note').style.display = 'none';
  document.getElementById('ar-up-vregion').value = '';
  _vrSetImage('');
  _arVideoOptsVisible(false);
}

// Region editor: box in 0–1 page units from the top-left (x, y, w, h).
let _vrDrag = null;
function _vrSetImage(src) {
  const img = document.getElementById('ar-vregion-img');
  const wrap = document.getElementById('ar-vregion-wrap');
  const empty = document.getElementById('ar-vregion-empty');
  if (!img) return;
  if (!src) { img.removeAttribute('src'); wrap.style.display = 'none'; empty.style.display = ''; return; }
  img.onload = () => { _vrDraw(); };
  img.src = src;
  wrap.style.display = ''; empty.style.display = 'none';
}
function _vrGet() {
  try { const r = JSON.parse(document.getElementById('ar-up-vregion').value || 'null'); if (r) return r; } catch {}
  return { x: 0, y: 0, w: 1, h: 1 };
}
function _vrSet(r) {
  const c = (n) => Math.min(1, Math.max(0, Number(n) || 0));
  let x = c(r.x), y = c(r.y), w = c(r.w), h = c(r.h);
  w = Math.max(0.05, Math.min(w, 1 - x)); h = Math.max(0.05, Math.min(h, 1 - y));
  if (x + w > 1) x = 1 - w; if (y + h > 1) y = 1 - h;
  const r4 = (n) => Math.round(n * 10000) / 10000;
  const out = { x: r4(x), y: r4(y), w: r4(w), h: r4(h) };
  const img = document.getElementById('ar-vregion-img');
  if (img && img.naturalWidth) out.page_aspect = r4(img.naturalHeight / img.naturalWidth);
  document.getElementById('ar-up-vregion').value = JSON.stringify(out);
  _vrDraw();
}
function _vrDraw() {
  const box = document.getElementById('ar-vregion-box');
  if (!box) return;
  const r = _vrGet();
  box.style.left = (r.x * 100) + '%'; box.style.top = (r.y * 100) + '%';
  box.style.width = (r.w * 100) + '%'; box.style.height = (r.h * 100) + '%';
  const ro = document.getElementById('ar-vregion-readout');
  if (ro) ro.textContent = `Box: ${Math.round(r.w * 100)}% × ${Math.round(r.h * 100)}% of the page`;
}
function _vrPoint(ev) {
  const st = document.getElementById('ar-vregion-stage').getBoundingClientRect();
  return { x: Math.min(1, Math.max(0, (ev.clientX - st.left) / (st.width || 1))),
           y: Math.min(1, Math.max(0, (ev.clientY - st.top) / (st.height || 1))) };
}
document.addEventListener('DOMContentLoaded', () => {
  const stage = document.getElementById('ar-vregion-stage');
  if (!stage) return;
  stage.addEventListener('pointerdown', (ev) => {
    const p = _vrPoint(ev), r = _vrGet();
    const mode = ev.target.id === 'ar-vregion-handle' ? 'resize'
      : (ev.target.closest && ev.target.closest('#ar-vregion-box')) ? 'move' : 'draw';
    _vrDrag = { mode, p0: p, r0: r };
    try { stage.setPointerCapture(ev.pointerId); } catch {}
    ev.preventDefault();
  });
  stage.addEventListener('pointermove', (ev) => {
    if (!_vrDrag) return;
    const p = _vrPoint(ev), { mode, p0, r0 } = _vrDrag;
    const dx = p.x - p0.x, dy = p.y - p0.y;
    if (mode === 'move') _vrSet({ x: Math.min(1 - r0.w, Math.max(0, r0.x + dx)), y: Math.min(1 - r0.h, Math.max(0, r0.y + dy)), w: r0.w, h: r0.h });
    else if (mode === 'resize') _vrSet({ x: r0.x, y: r0.y, w: r0.w + dx, h: r0.h + dy });
    else if (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01) _vrSet({ x: Math.min(p.x, p0.x), y: Math.min(p.y, p0.y), w: Math.abs(dx), h: Math.abs(dy) });
  });
  const end = () => { _vrDrag = null; };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);
});

// Upload + convert a video. The file goes straight to storage (signed link),
// then the API converts it in 20-second pieces — each request stays far below
// Firebase Hosting's 60 s limit. onProgress(pct 0–100, label). Returns job_id.
// D4: Cloud Run accepts at most 32 MB per request; Google refuses anything
// bigger before it reaches the server, with no clear message. Check here
// first. Returns '' when the upload fits. (Videos upload straight to storage
// and are not limited.)
function arTooBig(fd) {
  const MAX_MB = 30;
  let bytes = 0;
  for (const [, v] of fd.entries()) if (v instanceof Blob) bytes += v.size;
  return bytes > MAX_MB * 1048576
    ? `Too large to upload: ${(bytes / 1048576).toFixed(1)} MB. The limit is ${MAX_MB} MB per upload — use a smaller or compressed file.`
    : '';
}

async function _arVideoUpload(file, quality, onProgress) {
  const prog = onProgress || (() => {});
  const api = async (url, body) => {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...authHeaders() }, body: JSON.stringify(body || {}) });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401) { showSessionExpired(); throw new Error('Session expired'); }
    if (!r.ok) throw new Error(j.error || ('Video step failed (' + r.status + ')'));
    return j;
  };
  prog(0, 'Starting video upload…');
  const st = await api('/api/ar/video/start', { filename: file.name, size: file.size, quality });
  const job = st.job_id;
  await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    if (st.upload_url) {
      xhr.open('PUT', st.upload_url);
      Object.entries(st.headers || {}).forEach(([k, v]) => xhr.setRequestHeader(k, v));
    } else {
      xhr.open('POST', `/api/ar/video/${job}/source`);
      Object.entries(authHeaders()).forEach(([k, v]) => xhr.setRequestHeader(k, v));
    }
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) prog(Math.round(e.loaded / e.total * 45), `Uploading video… ${(e.loaded / 1048576).toFixed(0)} / ${(e.total / 1048576).toFixed(0)} MB`); };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300) ? resolve()
      : reject(new Error(st.upload_url && xhr.status === 403 ? 'Storage refused the upload (check the bucket CORS rule)' : 'Video upload failed (' + xhr.status + ')'));
    xhr.onerror = () => reject(new Error(st.upload_url ? 'Video upload blocked — the storage bucket needs the CORS rule for this site' : 'Video upload failed'));
    if (st.upload_url) xhr.send(file);
    else { const fd = new FormData(); fd.append('file', file, file.name); xhr.send(fd); }
  });
  prog(46, 'Reading the video…');
  const pr = await api(`/api/ar/video/${job}/probe`);
  const steps = pr.segments + (pr.has_audio ? 1 : 0) + 1;
  let done = 0;
  const tick = (label) => { done++; prog(46 + Math.round(done / steps * 54), label); };
  for (let n = 0; n < pr.segments; n++) {
    prog(46 + Math.round(done / steps * 54), `Converting video ${n + 1} / ${pr.segments} (${quality}p)…`);
    await api(`/api/ar/video/${job}/segment/${n}`);
    tick();
  }
  if (pr.has_audio) { prog(46 + Math.round(done / steps * 54), 'Converting sound…'); await api(`/api/ar/video/${job}/audio`); tick(); }
  prog(46 + Math.round(done / steps * 54), 'Finishing video…');
  const fin = await api(`/api/ar/video/${job}/finish`);
  tick();
  prog(100, `Video ready · ${fin.size_mb} MB`);
  return job;
}
function _arProgress(pct, label) {
  document.getElementById('ar-uprogress').style.display = 'block';
  document.getElementById('ar-upfill').style.width = pct + '%';
  document.getElementById('ar-upct').textContent = Math.round(pct) + '%';
  if (label) document.getElementById('ar-ufname').textContent = label;
}

async function removeArVideo() {
  if (!_arEditing) return;
  if (!(await arConfirm({ title: 'Remove page video', message: 'Remove the video from this asset? Students will see only the 3D model on the page.', okLabel: 'Remove' }))) return;
  const d = await safeFetch(`/api/ar/assets/${encodeURIComponent(_arEditing.id)}/video`, { method: 'DELETE' });
  if (d) { showToast('✅ Video removed'); _arEditing.hasVideo = false; _arVideoReset(); refreshArAssetList(); }
}

// ── Model quality preview ("fast estimate, exact on confirm") ───────────────
let _arEstimate = null;
async function requestQualityEstimate(file) {
  _arEstimate = null;
  const ext = _arExt(file.name);
  const block = document.getElementById('ar-quality-block');
  // Only GLB/GLTF can be analyzed server-side. FBX/OBJ/ZIP are converted in the
  // browser first, so we estimate after that conversion isn't available here —
  // just show the picker without a preview for those.
  if (!['.glb', '.gltf'].includes(ext)) { if (block) block.style.display = 'none'; return; }
  if (block) block.style.display = 'block';
  const analyzing = document.getElementById('ar-quality-analyzing');
  const previewEl = document.getElementById('ar-quality-preview');
  if (analyzing) analyzing.textContent = 'Analyzing…';
  if (previewEl) previewEl.innerHTML = '';
  try {
    const fd = new FormData();
    fd.append('model', file, file.name);
    const tooBig = arTooBig(fd);
    if (tooBig) {
      if (analyzing) analyzing.textContent = '';
      if (previewEl) previewEl.innerHTML = `<span style="color:var(--danger)">${escHtml(tooBig)}</span>`;
      return;
    }
    const token = localStorage.getItem('mitra_token') || '';
    const res = await fetch('/api/ar/estimate', {
      method: 'POST',
      headers: token ? { 'Authorization': 'Bearer ' + token } : {},
      body: fd,
    });
    const data = await res.json().catch(() => ({}));
    if (analyzing) analyzing.textContent = '';
    if (!res.ok) {
      if (previewEl) previewEl.innerHTML = `<span style="color:var(--danger)">${escHtml(data.error || 'Could not analyze model')}</span>`;
      return;
    }
    _arEstimate = data;
    renderQualityPreview();
  } catch (e) {
    if (analyzing) analyzing.textContent = '';
    if (previewEl) previewEl.innerHTML = `<span style="color:var(--danger)">Analysis failed — network error</span>`;
  }
}

function renderQualityPreview() {
  const previewEl = document.getElementById('ar-quality-preview');
  if (!previewEl || !_arEstimate) return;
  const q = document.getElementById('ar-up-quality')?.value || 'medium';
  const p = _arEstimate.presets[q];
  const inp = _arEstimate.input;
  if (!p) return;
  const warnPeak = _arEstimate.est_peak_memory_mb > 850;
  const overLimit = !_arEstimate.within_limits;
  previewEl.innerHTML = `
    <div><b>Original:</b> ${inp.size_mb} MB · ${inp.triangles.toLocaleString()} triangles · ${inp.meshes} mesh(es)</div>
    <div style="margin-top:4px"><b>After “${escHtml(p.label)}”:</b>
      ~${p.est_native_mb} MB · ~${p.est_output_tris.toLocaleString()} triangles
      <span style="color:var(--text2)">(${Math.round(p.ratio * 100)}% kept)</span></div>
    ${p.ratio < 1 ? `<div style="color:var(--accent4);margin-top:4px">✓ Will be auto-decimated on upload — no Blender needed.</div>` : `<div style="color:var(--accent3);margin-top:4px">✓ Already within target — uploaded near full detail.</div>`}
    ${warnPeak && !overLimit ? `<div style="color:var(--accent4);margin-top:4px">⚠ Large model — processing peaks ~${_arEstimate.est_peak_memory_mb} MB on the server. It will still work.</div>` : ''}
    ${overLimit ? `<div style="color:var(--danger);margin-top:4px">✗ ${escHtml(_arEstimate.note)}</div>` : ''}
    <div style="color:var(--text2);margin-top:4px;font-size:12px">Final size is confirmed exactly after you upload.</div>`;
}

const AR3D_FORMATS = ['.glb', '.gltf', '.fbx', '.obj'];
function _arExt(name) { return '.' + (name.split('.').pop() || '').toLowerCase(); }

// FBX/OBJ → GLB in the browser (assimp WASM). GLB passes through untouched.
async function _arToGlb(file) {
  if (_arExt(file.name) === '.glb') return new Uint8Array(await file.arrayBuffer());
  await ensureArEngines();
  const ajs = await assimpjs({ locateFile: (p) => '/ar-engine/' + p });
  const bytes = new Uint8Array(await file.arrayBuffer());
  const list = new ajs.FileList();
  list.AddFile(file.name, bytes);
  const result = ajs.ConvertFileList(list, 'glb2');
  if (!result.IsSuccess()) throw new Error('Model conversion failed: ' + result.GetErrorCode());
  return result.GetFile(0).GetContent();
}

// Textbook page image → compiled MindAR .mind target in the browser.
async function _arToMind(file) {
  await ensureArEngines();
  const img = new Image();
  img.src = URL.createObjectURL(file);
  await img.decode();
  const buf = await window.mitraCompileTarget(img, () => {});
  return buf instanceof Uint8Array ? buf : new Uint8Array(buf);
}

async function submitArUpload() {
  const videoFile = _arVideoFile();
  if (!arUploadFile && !videoFile) return showToast('Choose a 3D model, a page video, or both');

  const cls   = document.getElementById('ar-up-class').value;
  const subj  = document.getElementById('ar-up-subject').value;
  const topic = document.getElementById('ar-up-topic').value.trim();
  const lang  = document.getElementById('ar-up-language').value;
  if (!cls || !subj || !topic) return showToast('Class, Subject and AR Topic are required');

  const title = document.getElementById('ar-up-title').value.trim() || topic;
  const statesSel = document.getElementById('ar-up-states');
  const targetStates = [...statesSel.selectedOptions].map(o => o.value).filter(Boolean);

  const ext = arUploadFile ? _arExt(arUploadFile.name) : '';
  // Flutter-AR track vs Unity track. A video-only asset uses the AR track.
  const isAr3D = !arUploadFile || AR3D_FORMATS.includes(ext);
  const narrPicks = _arNarrPicks(); // chosen library narration, linked after upload
  if (videoFile && !isAr3D) return showToast('A page video goes with a GLB/FBX/OBJ model, or on its own — not with a Unity bundle');
  if (videoFile && !document.getElementById('ar-up-image').files[0]) return showToast('⚠ Add the Textbook Page Image — the video plays on that page');

  document.getElementById('ar-uprogress').style.display = 'block';
  const statusEl = document.getElementById('ar-upload-status');

  let ticker = null;
  try {
    const formData = new FormData();
    let endpoint;

    if (isAr3D) {
      // ── Flutter AR pipeline: convert + compile in the browser, then upload ──
      let glb = null;
      if (arUploadFile) {
        statusEl.innerHTML = '<span style="color:var(--accent4)">⏳ Preparing model in your browser…</span>';
        glb = await _arToGlb(arUploadFile);
      }

      const imageFile = document.getElementById('ar-up-image').files[0];
      const audioFile = document.getElementById('ar-up-audio')?.files?.[0]; // legacy field (removed)
      let mind = null;
      if (imageFile) {
        statusEl.innerHTML = '<span style="color:var(--accent4)">⏳ Compiling AR target from the page image…</span>';
        mind = await _arToMind(imageFile);
      }

      if (glb) formData.append('model', new Blob([glb], { type: 'model/gltf-binary' }), 'model.glb');
      if (imageFile) formData.append('image', imageFile, imageFile.name);
      if (audioFile) formData.append('audio', audioFile, audioFile.name);
      if (mind) formData.append('mind', new Blob([mind], { type: 'application/octet-stream' }), 'targets.mind');
      // Check before the page video is uploaded and converted, not after.
      const tooBigAr = arTooBig(formData);
      if (tooBigAr) throw new Error(tooBigAr);
      if (videoFile) {
        // Straight to storage, converted in steps, then linked by job id.
        statusEl.innerHTML = '<span style="color:var(--accent4)">⏳ Uploading and converting the page video…</span>';
        const quality = document.getElementById('ar-up-video-720')?.checked ? '720' : '480';
        const job = await _arVideoUpload(videoFile, quality, _arProgress);
        formData.append('video_job', job);
        const vs = _arVideoSettings();
        if (vs.video_region) formData.append('video_region', JSON.stringify(vs.video_region));
        formData.append('video_sound', vs.video_sound);
        formData.append('video_default_view', glb ? vs.video_default_view : 'video');
      }
      formData.append('chroma_enabled', document.getElementById('ar-up-chroma')?.checked ? 'true' : 'false');
      formData.append('chroma_color', document.getElementById('ar-up-chroma-color')?.value || '#00ff00');
      formData.append('quality', document.getElementById('ar-up-quality')?.value || 'medium');
      endpoint = '/api/ar/upload-rich';
    } else {
      // ── Existing Unity bundle path — unchanged ──
      formData.append('file', arUploadFile);
      endpoint = '/api/unity/upload';
    }

    formData.append('class_name', cls);
    formData.append('subject', subj);
    formData.append('topic', topic);
    formData.append('language', lang);
    formData.append('title', title);
    if (targetStates.length) formData.append('target_states', JSON.stringify(targetStates));

    const tooBig = arTooBig(formData);
    if (tooBig) throw new Error(tooBig);
    statusEl.innerHTML = '<span style="color:var(--accent4)">⏳ Uploading…</span>';
    document.getElementById('ar-ufname').textContent = 'Uploading...';
    let pct = 0;
    ticker = setInterval(() => {
      pct = Math.min(pct + Math.random() * 8, 92);
      document.getElementById('ar-upfill').style.width = pct + '%';
      document.getElementById('ar-upct').textContent = Math.round(pct) + '%';
    }, 400);

    const token = localStorage.getItem('mitra_token') || '';
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: token ? { 'Authorization': 'Bearer ' + token } : {},
      body: formData,
    });

    clearInterval(ticker); ticker = null;
    document.getElementById('ar-upfill').style.width = '100%';
    document.getElementById('ar-upct').textContent = '100%';

    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      const asset = data.asset || {};
      if (asset.id && narrPicks.length) await _arLinkNarration(asset.id, narrPicks, {});
      const modeTag = isAr3D ? (asset.mind_url ? ' · marker AR' : ' · overlay AR') + (asset.video_url ? ' · 🎬 page video' : '') : '';
      statusEl.innerHTML = `<span style="color:var(--accent3)">✅ Uploaded: ${escHtml(asset.title || data.original_name || (arUploadFile ? arUploadFile.name : 'page video'))} · ${escHtml(cls)} › ${escHtml(subj)} › ${escHtml(topic)}${modeTag}</span>`;
      arUploadFile = null;
      document.getElementById('ar-upload-btn').style.display = 'none';
      const sab = document.getElementById('ar-save-apply-btn'); if (sab) sab.style.display = 'none';
      setTimeout(() => { document.getElementById('ar-uprogress').style.display = 'none'; }, 2000);
      refreshArAssetList();
      ['ar-up-class', 'ar-up-subject', 'ar-up-language'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
      ['ar-up-topic', 'ar-up-title', 'ar-up-image', 'ar-up-audio', 'ar-up-video'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
      _arVideoReset();
      arTopicRefresh();
      arNarrRefresh();
      return asset; // hand the asset back so "Save & Apply" can link it
    } else {
      statusEl.innerHTML = `<span style="color:var(--red)">❌ ${data.error || 'Upload failed'}</span>`;
    }
  } catch (e) {
    if (ticker) clearInterval(ticker);
    statusEl.innerHTML = `<span style="color:var(--red)">✗ ${e && e.message ? e.message : e}</span>`;
    setTimeout(() => { document.getElementById('ar-uprogress').style.display = 'none'; }, 2000);
  }
}

async function refreshArAssetList() {
  const tbody = document.getElementById('ar-assets-tbody');
  if (!tbody) return;
  try {
    const cls = document.getElementById('ar-filter-class')?.value || '';
    const subj = document.getElementById('ar-filter-subject')?.value || '';
    const params = new URLSearchParams();
    if (cls) params.append('class_name', cls);
    if (subj) params.append('subject', subj);
    const [res, links] = await Promise.all([
      fetch('/api/ar/assets?' + params, { headers: authHeaders() }),
      fetch('/api/curriculum/asset-links-summary', { headers: authHeaders() }).then(r => r.ok ? r.json() : {}).catch(() => ({})),
    ]);
    window._arTreeLinks = links || {};
    if (res.ok) {
      const data = await res.json();
      renderArAssetsTable(data.data || data || []);
      if (typeof initNarrationStudio === 'function') initNarrationStudio();
      return;
    }
  } catch (e) {}
  renderArAssetsTable([]);
}

function filterArAssets() { renderArAssetsTable(Object.values(window._arAll || {})); }

function _arPassesFilters(a) {
  const status = document.getElementById('ar-filter-status')?.value || '';
  const state  = (document.getElementById('ar-filter-state')?.value || '').trim().toLowerCase();
  const media  = document.getElementById('ar-filter-media')?.value || '';
  if (status && (a.status || 'uploaded') !== status) return false;
  if (state) {
    // Match the typed text against the code and the name ("gj", "guj", "gujarat").
    const ts = (a.target_states || []).map(s => (String(s) + ' ' + _stateName(s)).toLowerCase());
    const national = !ts.length;
    if (!national && !ts.some(s => s.includes(state))) return false;
  }
  const hasAudio = Object.keys(a.audios || {}).length > 0;
  const hasVideo = !!a.video_url;
  if (media === 'no-audio' && hasAudio) return false;
  if (media === 'has-audio' && !hasAudio) return false;
  if (media === 'no-video' && hasVideo) return false;
  if (media === 'has-video' && !hasVideo) return false;
  return true;
}

function renderArAssetsTable(assets) {
  const tbody = document.getElementById('ar-assets-tbody');
  if (!tbody) return;
  window._arAll = Object.fromEntries((assets || []).map(a => [a.id, a]));
  const rows = (assets || []).filter(_arPassesFilters);
  window._arRows = Object.fromEntries(rows.map(a => [a.id, a]));
  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="11" style="text-align:center;color:var(--text2);padding:24px">No AR assets match the current filters.</td></tr>';
    _syncBulkButtons();
    return;
  }
  tbody.innerHTML = rows.map(a => `
    <tr>
      <td><input type="checkbox" class="ar-row-check" value="${a.id}" onchange="_syncBulkButtons()"></td>
      <td><strong>${escHtml(a.title||a.original_name||'Unnamed')}</strong><div style="font-size:10px;color:var(--text3)">${releaseSummary(a)}</div>${_arCoverageBadges(a)}</td>
      <td>${escHtml(a.class_name||'—')}</td>
      <td>${escHtml(a.subject||'—')}</td>
      <td>${escHtml(a.topic||'—')}</td>
      <td>${escHtml(a.language||'—')}</td>
      <td><span class="tag tag-b">.${escHtml(a.file_format||'pkg')}</span></td>
      <td>${a.file_size_mb ? a.file_size_mb+'MB' : '—'}</td>
      <td><span class="quiz-status-${a.status==='published'?'live':'draft'}">${a.status||'uploaded'}</span></td>
      <td style="font-size:11px">${fsDate(a.created_at)}</td>
      <td>
        <div style="display:flex;gap:4px;flex-wrap:wrap">
          ${a.status !== 'published' && a.status !== 'archived' ? `<button class="btn btn-g btn-sm" onclick="publishArAsset('${a.id}')">▶ Publish</button>` : ''}
          ${(a.status === 'published' || a.status === 'scheduled' || a.status === 'review') ? `<button class="btn btn-s btn-sm" onclick="unpublishArAsset('${a.id}')" title="Take down so it can be edited/deleted">⏸ Unpublish</button>` : ''}
          ${a.status === 'archived' ? `<button class="btn btn-g btn-sm" onclick="restoreArAsset('${a.id}')" title="Recover from recycle bin">♻ Restore</button>` : ''}
          ${a.status !== 'scheduled' && a.status !== 'published' && a.status !== 'archived' ? `<button class="btn btn-s btn-sm" onclick="scheduleArAsset('${a.id}')">📅 Coming soon</button>` : ''}
          <button class="btn btn-s btn-sm" onclick="openReleaseModal('ar','${a.id}')" title="When students can see it">📅</button>
          <button class="btn btn-s btn-sm" onclick="editArAsset('${a.id}')" title="Edit tags & narration in the Upload form">✏ Edit</button>
          <button class="btn btn-s btn-sm" onclick="replaceArMedia('${a.id}','model')" title="${(a.flutter_url || a.native_url) ? 'Replace 3D model' : 'Add a 3D model to this video lesson'}">${(a.flutter_url || a.native_url) ? '🔁 Model' : '➕ 3D model'}</button>
          ${a.mind_url ? `<button class="btn btn-s btn-sm" onclick="editArAsset('${a.id}','video')" title="Add, replace or place the video that plays on the scanned page">🎬 Video</button>` : ''}
          <button class="btn btn-s btn-sm" onclick="regenArAsset('${a.id}','model')" title="Rebuild model from original">♻ Draco</button>
          <button class="btn btn-s btn-sm" onclick="regenArAsset('${a.id}','transcode')" title="Re-compress audio">♻ Audio</button>
          <button class="btn btn-s btn-sm" onclick="downloadArOriginal('${a.id}')" title="Download original GLB">⬇ GLB</button>
          <button class="btn btn-r btn-sm" onclick="deleteArAsset('${a.id}')" title="Delete">✕</button>
        </div>
      </td>
    </tr>
`).join('');


  _syncBulkButtons();
}

function toggleAllArChecks(cb) {
  document.querySelectorAll('.ar-row-check').forEach(c => { c.checked = cb.checked; });
  _syncBulkButtons();
}
function _selectedArIds() {
  return [...document.querySelectorAll('.ar-row-check:checked')].map(c => c.value);
}
function _syncBulkButtons() {
  const n = _selectedArIds().length;
  const del = document.getElementById('ar-bulk-del'), pub = document.getElementById('ar-bulk-pub');
  if (del) del.style.display = n ? '' : 'none';
  if (pub) pub.style.display = n ? '' : 'none';
}

async function publishArAsset(id) {
  const d = await safeFetch(`/api/ar/assets/${encodeURIComponent(id)}/publish`, { method: 'POST', body: '{}' });
  if (d) { showToast('✅ Published — students see it according to its 📅 Release setting'); refreshArAssetList(); }
}
async function unpublishArAsset(id) {
  const a = (window._arAll || {})[id] || {};
  const ok = await arConfirm({ title: 'Unpublish (take down)', message: `Take "${a.title || a.original_name || id}" down from students? It becomes a draft you can then edit or delete.`, okLabel: 'Unpublish' });
  if (!ok) return;
  const res = await fetch(`/api/ar/assets/${encodeURIComponent(id)}/unpublish`, { method: 'POST', headers: { ...authHeaders(), 'Content-Type': 'application/json' }, body: '{}' });
  if (res.status === 409) { const j = await res.json().catch(() => ({})); await arAlert({ title: '🔒 Two-person rule', message: j.reason || 'A different approver must take this down.', steps: j.steps || [] }); return; }
  if (!res.ok) { showToast('✗ Unpublish failed'); return; }
  showToast('⏸ Unpublished — now a draft'); refreshArAssetList();
}
async function restoreArAsset(id) {
  const d = await safeFetch(`/api/ar/assets/${encodeURIComponent(id)}/restore`, { method: 'POST', body: '{}' });
  if (d) { showToast('♻ Restored from recycle bin'); refreshArAssetList(); }
}

// Mark an AR asset "coming soon" — students see it greyed in the app (Rule 3).
async function scheduleArAsset(id) {
  const d = await safeFetch(`/api/ar/assets/${encodeURIComponent(id)}/schedule`, { method: 'POST', body: '{}' });
  if (d) { showToast('📅 Scheduled — shows as "Coming soon" to students'); refreshArAssetList(); }
}

// Learning funnel loader — started → watched → attempted → mastered, per module.
// Sign-in (OTP) funnel: anonymous daily counts sent by the app.
async function loadOtpFunnel() {
  const box = document.getElementById('otp-funnel-body');
  if (!box) return;
  const days = document.getElementById('otp-funnel-days')?.value || 30;
  const d = await safeFetch('/api/analytics/otp-funnel?days=' + days, { silent: true });
  if (!d) { box.innerHTML = '<tr><td colspan="3" style="text-align:center;color:#fca5a5;padding:14px">Could not load</td></tr>'; return; }
  const t = d.totals || {};
  const sumOf = (p) => Object.entries(t).filter(([k]) => k === p || k.startsWith(p + '__')).reduce((s, [, v]) => s + v, 0);
  const reasons = (p) => Object.entries(t).filter(([k]) => k.startsWith(p + '__'))
    .map(([k, v]) => `${k.slice(p.length + 2).replace(/_/g, ' ')} ${v.toLocaleString('en-IN')}`).join(' · ');
  const req = sumOf('code_requested') + sumOf('code_resent');
  const rows = [
    ['📲 Code requested', sumOf('code_requested'), 'Resent: ' + sumOf('code_resent').toLocaleString('en-IN')],
    ['✉️ Code sent', sumOf('code_sent'), ''],
    ['⚠️ Sending failed', sumOf('send_failed'), reasons('send_failed')],
    ['✅ Auto-read allowed', sumOf('autoread_allowed'), 'Tapped "Allow" on the SMS pop-up'],
    ['🚫 Auto-read gave no code', sumOf('autoread_no_code'), 'Pop-up denied or timed out'],
    ['📋 Code pasted', sumOf('code_pasted'), 'Copied from the SMS app'],
    ['⌨️ Code typed', sumOf('code_typed'), 'Entered by hand'],
    ['🎉 Verified', sumOf('verified'), reasons('verified')],
    ['❌ Verification failed', sumOf('verify_failed'), reasons('verify_failed')],
  ];
  const pct = (n) => (req ? Math.round((n / req) * 1000) / 10 + '%' : '—');
  box.innerHTML = rows.map(([label, n, note]) => `<tr><td>${label}</td><td><strong>${n.toLocaleString('en-IN')}</strong> <span style="color:var(--text3);font-size:11px">${pct(n)}</span></td><td style="font-size:11px;color:var(--text2)">${escHtml(note || '')}</td></tr>`).join('');
  const sub = document.getElementById('otp-funnel-sub');
  if (sub) sub.textContent = `Since ${d.since} · % of codes requested (incl. resends) · anonymous counts, no phone numbers`;
}

async function loadFunnel() {
  const body = document.getElementById('funnel-body');
  const totalsEl = document.getElementById('funnel-totals');
  if (!body) return;
  body.innerHTML = '<tr><td colspan="9" style="text-align:center;color:var(--text2);padding:16px">Loading…</td></tr>';
  const d = await safeFetch('/api/analytics/funnel');
  if (!d || !Array.isArray(d.modules)) { body.innerHTML = '<tr><td colspan="9" style="text-align:center;color:var(--red);padding:16px">Could not load funnel.</td></tr>'; return; }
  const t = d.totals || {};
  const sub = document.getElementById('funnel-sub');
  if (sub) sub.textContent = `Started → watched AR → attempted quiz → mastered (${d.mastery_pct || 100}%+, set on the Curriculum page). Health flags weak or mis-levelled content.`;
  if (totalsEl) totalsEl.innerHTML = [
    ['Started', t.started], ['Watched', t.watched], ['Attempted', t.attempted], ['Mastered', t.mastered]
  ].map(([k, v]) => `<div style="background:var(--bg3);border-radius:10px;padding:10px 14px"><div style="font-size:11px;color:var(--text2)">${k}</div><div style="font-size:20px;font-weight:600">${v || 0}</div></div>`).join('');
  const badge = (h) => {
    const map = { ok: ['#10b981', 'OK'], low_engagement: ['#f59e0b', 'Low engagement'], too_hard: ['#ef4444', 'Too hard'], too_easy: ['#6366f1', 'Too easy'] };
    const [c, label] = map[h] || map.ok;
    return `<span style="color:${c};font-weight:600">${label}</span>`;
  };
  body.innerHTML = d.modules.length
    ? d.modules.map(m => `<tr>
        <td>${(m.title || m.ar_id).replace(/[<>&]/g, '')}</td>
        <td>${m.started}</td><td>${m.watched}</td><td>${m.attempted}</td><td>${m.mastered}</td>
        <td>${m.watch_rate}%</td><td>${m.mastery_rate}%</td><td>${m.avg_score}%</td>
        <td>${badge(m.health)}</td></tr>`).join('')
    : '<tr><td colspan="9" style="text-align:center;color:var(--text2);padding:16px">No module data yet.</td></tr>';
}

// AR-watch threshold (% of narration needed before a quiz unlocks).
async function saveArWatchThreshold(v) {
  const n = Number(v);
  if (!(n >= 1 && n <= 100)) return showToast('Enter 1–100');
  const d = await safeFetch('/api/curriculum/learning-settings', { method: 'PUT', body: JSON.stringify({ ar_watch_threshold: n }) });
  if (d) showToast('✅ Saved');
}

// Quiz mastery % (score that unlocks the next module + the funnel's Mastered).
async function saveQuizMasteryPct(v) {
  if (String(v).trim() === '') return;
  const n = Number(v);
  if (!(n >= 1 && n <= 100)) return showToast('Enter 1–100');
  const d = await safeFetch('/api/curriculum/learning-settings', { method: 'PUT', body: JSON.stringify({ quiz_mastery_pct: n }) });
  if (d) showToast('✅ Saved. The Learning Funnel uses it from the next ⬇️ Sync / 🔄 Refresh');
}

// Progress backup cadence (days): how often a phone may upload a student's
// progress copy, only when it changed. Phones pick it up when Learn opens.
async function saveProgressBackupDays(v) {
  if (String(v).trim() === '') return;
  const n = Number(v);
  if (!(n >= 1 && n <= 30)) return showToast('Enter 1–30');
  const d = await safeFetch('/api/curriculum/learning-settings', { method: 'PUT', body: JSON.stringify({ progress_backup_days: n }) });
  if (d) showToast('✅ Saved. Phones use it the next time Learn opens');
}

// Fill the learning-rule fields with what's saved (was never called, so the
// AR-watch field always showed its placeholder).
async function loadArWatchThreshold() {
  const d = await safeFetch('/api/curriculum/learning-settings', { silent: true });
  const el = document.getElementById('ar-watch-threshold');
  if (d && el) el.value = d.ar_watch_threshold || 85;
  const mp = document.getElementById('quiz-mastery-pct');
  if (d && mp) mp.value = d.quiz_mastery_pct || 100;
  const pb = document.getElementById('progress-backup-days');
  if (d && pb) pb.value = d.progress_backup_days || 1;
}

// Type-to-confirm delete (no undo window, immediate backend delete).
async function deleteArAsset(id) {
  const a = (window._arAll || {})[id] || {};
  const name = a.title || a.original_name || id;
  if (['published', 'scheduled', 'review'].includes(a.status)) {
    await arAlert({ title: '🔒 Cannot delete a live asset',
      message: `"${name}" is currently "${a.status}". Published, scheduled or in-review content cannot be deleted directly — it must be taken down first.`,
      steps: ['Open this asset and set its status to Draft (Unpublish).',
        'If it is released in any state, clear its Release settings.',
        'Once it shows "draft"/"uploaded", delete it again.'] });
    return;
  }
  const okDel = await arConfirm({ title: 'Delete AR asset', message: `This permanently deletes "${name}" and all its files. This cannot be undone.`, typeToConfirm: 'DELETE', okLabel: 'Delete' });
  if (!okDel) return;
  const res = await fetch(`/api/ar/assets/${encodeURIComponent(id)}`, {
    method: 'DELETE', headers: { ...authHeaders(), 'Content-Type': 'application/json' }, body: JSON.stringify({ confirm: true })
  });
  if (res.status === 409) {
    const j = await res.json().catch(() => ({}));
    await arAlert({ title: '🔒 Cannot delete', message: j.reason || j.error || 'This asset is live.', steps: j.steps || [] });
    return;
  }
  if (!res.ok) { showToast('✗ Delete failed'); return; }
  showToast('🗑️ Moved to recycle bin (30-day recovery)');
  refreshArAssetList();
}

// Informational dialog with optional numbered steps (plain text, safe rendering).
async function arAlert({ title, message, steps }) {
  const body = message + ((steps && steps.length) ? ('\n\n' + steps.map((x, i) => (i + 1) + '. ' + x).join('\n')) : '');
  const titleEl = document.getElementById('ar-confirm-title');
  if (titleEl && typeof arConfirm === 'function') {
    const msgEl = document.getElementById('ar-confirm-msg');
    if (msgEl) msgEl.style.whiteSpace = 'pre-line';
    return arConfirm({ title, message: body, okLabel: 'Got it' });
  }
  alert(title + '\n\n' + body);
}

function replaceArMedia(id, field) {
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = field === 'model' ? '.glb,.gltf' : field === 'image' ? 'image/*' : field === 'video' ? 'video/*' : 'audio/*';
  inp.onchange = async () => {
    if (!inp.files[0]) return;
    const fd = new FormData();
    fd.append('file', inp.files[0]);
    fd.append('field', field);
    const tooBig = arTooBig(fd);
    if (tooBig) return showToastError(tooBig);
    showToast('⏳ Replacing ' + field + '…');
    // Plain fetch: safeFetch sets Content-Type JSON, which breaks a multipart body.
    const r = await fetch(`/api/ar/assets/${encodeURIComponent(id)}/replace`, { method: 'POST', headers: authHeaders(), body: fd });
    const d = await r.json().catch(() => ({}));
    if (r.status === 401) return showSessionExpired();
    if (!r.ok) return showToastError('Error: ' + (d.error || 'Replace failed'));
    showToast('✅ ' + field + ' replaced'); refreshArAssetList();
  };
  inp.click();
}

async function regenArAsset(id, kind) {
  if (!(await arConfirm({ title: 'Regenerate', message: `Regenerate (${kind}) for this asset?`, okLabel: 'Regenerate' }))) return;
  showToast('⏳ Regenerating ' + kind + '…');
  const d = await safeFetch(`/api/ar/assets/${encodeURIComponent(id)}/regenerate`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind })
  });
  if (d) { showToast('✅ Regenerated (' + kind + ')'); refreshArAssetList(); }
}

async function downloadArOriginal(id) {
  const url = `/api/ar/assets/${encodeURIComponent(id)}/original`;
  const r = await fetch(url, { headers: authHeaders() });
  if (!r.ok) { showToast('⚠ No original GLB stored for this asset'); return; }
  const blob = await r.blob();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = id + '_original.glb';
  document.body.appendChild(a); a.click(); setTimeout(() => a.remove(), 0);
}

async function bulkDeleteSelected() {
  const ids = _selectedArIds();
  if (!ids.length) return;
  if (!(await arConfirm({ title: 'Delete selected assets', message: `Permanently delete ${ids.length} asset(s) and their files. This cannot be undone.`, typeToConfirm: 'DELETE', okLabel: 'Delete' }))) return;
  const d = await safeFetch('/api/ar/assets/bulk', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids, action: 'delete' })
  });
  if (d) { showToast('🗑️ Deleted ' + ids.length + ' asset(s)'); refreshArAssetList(); }
}

async function bulkPublishSelected() {
  const ids = _selectedArIds();
  if (!ids.length) return;
  const d = await safeFetch('/api/ar/assets/bulk', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids, action: 'publish' })
  });
  if (d) { showToast('▶ Published ' + ids.length + ' asset(s)'); refreshArAssetList(); }
}
// ═══════════════════════════════════════════════════════════════════════════════
//  CURRICULUM SUMMARY — Build, filter, export
// ═══════════════════════════════════════════════════════════════════════════════

function buildCurriculumRows() {
  const rows = [];
  document.querySelectorAll('.state-tree-block').forEach(stateBlock => {
    const stateName = stateBlock.dataset.stateName || '';
    const stateCode = stateBlock.dataset.stateCode || '';
    stateBlock.querySelectorAll('.tree-node[data-class]').forEach(classNode => {
      const className = classNode.dataset.class || '';
      classNode.querySelectorAll('.tree-node[data-subject]').forEach(subNode => {
        const subject = subNode.dataset.subject || '';
        const topicNodes = subNode.querySelectorAll('.tree-node[data-topic-name]');
        if (!topicNodes.length) {
          rows.push({ stateName, stateCode, className, subject, topic: '—', arLinked: '—', assetId: '', quizzes: '—', quizCount: 0 });
        } else {
          topicNodes.forEach(topicNode => {
            const topic   = topicNode.dataset.topicName || '—';
            const assetId = topicNode.dataset.assetId || '';
            const arLinked = assetId ? '✅ Yes' : '—';
            const chips = [...(topicNode.querySelectorAll('.quiz-link-chip') || [])];
            const quizTitles = chips.map(c => c.textContent.replace(/✕/g,'').trim());
            rows.push({ stateName, stateCode, className, subject, topic, arLinked, assetId, quizzes: quizTitles.join('; ') || '—', quizCount: quizTitles.length });
          });
        }
      });
    });
  });
  return rows;
}

function refreshCurriculumSummary() {
  const filterState   = document.getElementById('sum-filter-state')?.value || '';
  const filterClass   = document.getElementById('sum-filter-class')?.value || '';
  const filterSubject = document.getElementById('sum-filter-subject')?.value || '';

  let rows = buildCurriculumRows();
  if (filterState)   rows = rows.filter(r => r.stateName === filterState || r.stateCode === filterState);
  if (filterClass)   rows = rows.filter(r => r.className === filterClass);
  if (filterSubject) rows = rows.filter(r => r.subject === filterSubject);

  // KPIs
  const states   = new Set(rows.map(r => r.stateName)).size;
  const classes  = new Set(rows.map(r => r.className)).size;
  const subjects = new Set(rows.map(r => r.subject)).size;
  const topics   = rows.filter(r => r.topic !== '—').length;
  const arCount  = rows.filter(r => r.arLinked === '✅ Yes').length;
  const quizCount= rows.reduce((s, r) => s + r.quizCount, 0);

  document.getElementById('sum-kpi-states').textContent   = states;
  document.getElementById('sum-kpi-classes').textContent  = classes;
  document.getElementById('sum-kpi-subjects').textContent = subjects;
  document.getElementById('sum-kpi-topics').textContent   = topics;
  document.getElementById('sum-kpi-ar').textContent       = arCount;
  document.getElementById('sum-kpi-quiz').textContent     = quizCount;

  // Populate state filter options
  const stateSel = document.getElementById('sum-filter-state');
  if (stateSel) {
    const currentVal = stateSel.value;
    const allStates = [...new Set(buildCurriculumRows().map(r => r.stateName))].filter(Boolean);
    while (stateSel.options.length > 1) stateSel.remove(1);
    allStates.forEach(s => stateSel.add(new Option(s, s)));
    stateSel.value = currentVal;
  }

  // Render table
  const tbody = document.getElementById('sum-tbody');
  if (!tbody) return;
  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="9" style="text-align:center;color:var(--text2);padding:20px">No curriculum entries match the current filters.</td></tr>';
    return;
  }
  tbody.innerHTML = rows.map((r, i) => `
    <tr style="background:${i%2===0?'transparent':'rgba(255,255,255,.01)'}">
      <td><strong>${escHtml(r.stateName)}</strong></td>
      <td><span class="tag tag-b">${escHtml(r.stateCode)}</span></td>
      <td>${escHtml(r.className)}</td>
      <td>${escHtml(r.subject)}</td>
      <td style="font-weight:500">${escHtml(r.topic)}</td>
      <td>${r.arLinked}</td>
      <td style="font-size:10px;color:var(--text3)">${r.assetId ? r.assetId.slice(0,8)+'…' : '—'}</td>
      <td style="font-size:11px;max-width:200px;overflow:hidden;text-overflow:ellipsis">${escHtml(r.quizzes)}</td>
      <td><span class="tree-quiz-badge" style="${r.quizCount?'':'opacity:.4'}">${r.quizCount}</span></td>
    </tr>`).join('');
}

function exportCurriculumSummary(format) {
  const rows = buildCurriculumRows();
  if (!rows.length) return showToast('No curriculum data to export');

  const headers = ['State','State Code','Class','Subject','AR Topic','AR Asset Linked','Asset ID','Quizzes Linked','Quiz Count'];
  const data    = rows.map(r => [r.stateName, r.stateCode, r.className, r.subject, r.topic, r.arLinked, r.assetId, r.quizzes, r.quizCount]);

  if (format === 'csv') {
    const csvLines = [headers.join(','), ...data.map(row => row.map(csvCell).join(','))];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `MITRA_Curriculum_${new Date().toISOString().slice(0,10)}.csv`;
    a.click();
    showToast('CSV exported!');
  } else {
    // XLSX via SheetJS (loaded in page)
    if (typeof XLSX === 'undefined') {
      showToast('XLSX library not loaded — use CSV for now');
      return;
    }
    const ws = XLSX.utils.aoa_to_sheet([headers, ...data]);
    // Style header row
    const range = XLSX.utils.decode_range(ws['!ref']);
    ws['!cols'] = headers.map((h,i) => ({ wch: [15,10,10,18,25,15,12,40,10][i] || 15 }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Curriculum');
    XLSX.writeFile(wb, `MITRA_Curriculum_${new Date().toISOString().slice(0,10)}.xlsx`);
    showToast('XLSX exported!');
  }
}

// Auto-refresh summary when page becomes visible
document.addEventListener('DOMContentLoaded', () => {
  // Populate AR topic dropdowns for existing Gujarat sample
  const gjSciSel = document.getElementById('artopic-sel-cnode-GJ-class10-sci');
  if (gjSciSel) {
    populateArTopicDropdown('cnode-GJ-class10-sci', 'Class 10', 'Science');
  }
  setTimeout(refreshCurriculumSummary, 500);
});


// ══════════════════════════════════════════════════════════════════
// APP MANAGER — Full JavaScript Implementation
// ══════════════════════════════════════════════════════════════════

// ── Tab Switching ─────────────────────────────────────────────────
function switchAmTab(id, btn) {
  document.querySelectorAll('.am-tab').forEach(t => t.classList.remove('on'));
  document.querySelectorAll('.am-panel').forEach(p => {
    p.classList.remove('on');  // FIX: remove 'on' from ALL panels first
  });
  if (btn) btn.classList.add('on');
  const panel = document.getElementById('am-' + id);
  if (panel && !panel.getAttribute('aria-hidden')) panel.classList.add('on');
  if (id === 'tenant') loadTenantFiles();
  if (id === 'apps') { typeof initStateAppForm === 'function' ? initStateAppForm() : (typeof loadDeployedApps === 'function' && loadDeployedApps()); }
  if (id === 'packs') loadPacks();
}

// ── Content packs (App Manager → 📦 Content Packs) ────────────────────────────
const PACK_HELP = {
  theme: 'Colours for the app themes. Key <code>*</code> = every theme (festival skin); or name one: midnightSlate, deepForest, twilightPurple, warmCharcoal, abyssalBlue. Each: <code>gradient</code> [top, bottom] and/or <code>highlight</code>.',
  hero_suit: 'Hero colours / names (<code>heroes</code>, matched by subject <code>keywords</code> — a new subject gets a new hero), new <code>emblems</code> and <code>masks</code>, and extra suit parts (<code>chunks</code>: layer, svg, min_level–max_level 0–4, gender any/boy/girl). Colour tokens in svg: {M} suit, {GL} glow, {AN} accent glow, {SK} skin, {HR} hair.',
  chiku_look: '<code>colors</code> swaps Chiku\'s colours (e.g. fur #B5652A → another), <code>head_extra</code> / <code>body_extra</code> add a hat, glasses or scarf (SVG shapes on his 400×600 canvas, moving with his head / body), <code>parts</code> replaces whole parts (vine, tail, legs, body, wave, ears, head, eyes, squint, smile, mouth_open, tongue, grip).',
  slides: 'Intro slides before sign-in. <code>mode</code>: replace, append or prepend. Each slide: title, title_accent, body (text, or per language {"en":…,"hi":…}), gradient, visual: emoji / heroes / cards / svg / lottie.',
  strings: 'Wording by language: {"en": {"key": "text"}, "hi": {…}}. Overrides any app text (English too). A whole language file here also works for a language the app doesn\'t carry yet.',
  settings: 'Numbers and switches the app reads. Today: <code>ar_gesture_hint_auto_times</code> (how many times the 3D gesture guide opens by itself) and <code>ar_gesture_hint_seconds</code>.',
  lottie: 'Replaces a built-in animation: <code>replaces</code> = assets/animations/splash_animation.json · assets/animations/Confetti.json · assets/lotties/waving_hands.json · the AR globe; <code>animation</code> = the Lottie JSON. Keep a splash 2–4 s long: the app waits for it to finish.',
};
function packTypeHelp() {
  const t = document.getElementById('pk-type')?.value || 'theme';
  const el = document.getElementById('pk-help');
  if (el) el.innerHTML = 'ℹ️ ' + (PACK_HELP[t] || '') + ' File: <code>{"mitra_pack": 1, "type": "' + t + '", "data": {…}}</code>';
}
function _packStatesFill() {
  const sel = document.getElementById('pk-states');
  if (!sel || sel.options.length || typeof INDIA_STATES === 'undefined') return;
  INDIA_STATES.forEach(s => sel.add(new Option(s.name, s.code || s.name)));
}
let _packsCache = [];
async function loadPacks() {
  _packStatesFill(); packTypeHelp();
  const tb = document.getElementById('pk-tbody');
  const d = await safeFetch('/api/app-packs');
  if (!d) { if (tb) tb.innerHTML = '<tr><td colspan="8" style="text-align:center;color:var(--text2);padding:20px">Could not load packs</td></tr>'; return; }
  _packsCache = d.data || [];
  if (!_packsCache.length) { tb.innerHTML = '<tr><td colspan="8" style="text-align:center;color:var(--text2);padding:20px">No packs yet — download a template, edit it, upload it.</td></tr>'; return; }
  const day = v => v ? new Date(v).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '';
  tb.innerHTML = _packsCache.map(p => {
    const live = p.status === 'published';
    const states = (p.target_states || []).length ? p.target_states.join(', ') : 'All India';
    const when = (p.starts_at || p.ends_at) ? `${day(p.starts_at) || 'now'} → ${day(p.ends_at) || 'always'}` : 'always';
    const id = escHtml(p.id);
    return `<tr>
      <td><b>${id}</b><div style="font-size:11px;color:var(--text2)">${escHtml(p.title || '')}</div></td>
      <td>${escHtml(p.type)}</td>
      <td>v${p.version}${p.pending ? ` <span style="color:#fbbf24">· v${p.pending.version} waiting</span>` : ''}</td>
      <td>${live ? '<span class="tag tag-g">● Published</span>' : '<span class="tag tag-b">Draft</span>'}${p.wifi_only ? ' <span class="tag tag-b">Wi-Fi</span>' : ''}${p.min_build ? ` <span class="tag tag-b">build ≥ ${p.min_build}</span>` : ''}</td>
      <td style="font-size:12px">${escHtml(states)}</td>
      <td style="font-size:12px">${escHtml(when)}</td>
      <td style="font-size:12px">${((p.size || 0) / 1024).toFixed(1)} KB</td>
      <td style="white-space:nowrap">
        ${live && !p.pending ? `<button class="btn btn-s btn-sm" onclick="packAction('${id}','unpublish')">⏸ Unpublish</button>`
                             : `<button class="btn btn-p btn-sm" onclick="packAction('${id}','publish')">▶ Publish${p.pending ? ' v' + p.pending.version : ''}</button>`}
        ${p.can_rollback ? `<button class="btn btn-s btn-sm" onclick="packAction('${id}','rollback')" title="Back to the previous version">↩ Rollback</button>` : ''}
        <button class="btn btn-s btn-sm" onclick="packPrefill('${id}')" title="Fill the form to upload a new version or change states / dates">✏️</button>
        <button class="btn btn-r btn-sm" onclick="packAction('${id}','delete')">🗑</button>
      </td></tr>`;
  }).join('');
}
function packPrefill(id) {
  const p = _packsCache.find(x => x.id === id);
  if (!p) return;
  const local = v => { if (!v) return ''; const d = new Date(v); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
  document.getElementById('pk-id').value = p.id;
  document.getElementById('pk-type').value = p.type;
  document.getElementById('pk-title').value = p.title || '';
  document.getElementById('pk-start').value = local(p.starts_at);
  document.getElementById('pk-end').value = local(p.ends_at);
  document.getElementById('pk-minbuild').value = p.min_build || '';
  document.getElementById('pk-wifi').checked = !!p.wifi_only;
  const want = new Set(p.target_states || []);
  [...document.getElementById('pk-states').options].forEach(o => { o.selected = want.has(o.value); });
  packTypeHelp();
  document.getElementById('pk-status').innerHTML = `✏️ Editing <b>${escHtml(p.id)}</b>: choose a file to upload a new version, or <a href="#" onclick="savePackMeta();return false">save states / dates only</a>.`;
  document.getElementById('pk-id').scrollIntoView({ behavior: 'smooth', block: 'center' });
}
function _packMeta() {
  const iso = v => v ? new Date(v).toISOString() : '';
  return {
    title: document.getElementById('pk-title').value.trim(),
    target_states: JSON.stringify([...document.getElementById('pk-states').selectedOptions].map(o => o.value).filter(Boolean)),
    starts_at: iso(document.getElementById('pk-start').value),
    ends_at: iso(document.getElementById('pk-end').value),
    min_build: document.getElementById('pk-minbuild').value || '0',
    wifi_only: document.getElementById('pk-wifi').checked ? 'true' : 'false',
  };
}
async function savePackMeta() {
  const id = document.getElementById('pk-id').value.trim().toLowerCase();
  const st = document.getElementById('pk-status');
  const d = await safeFetch('/api/app-packs/' + encodeURIComponent(id), { method: 'PUT', body: JSON.stringify(_packMeta()) });
  if (d) { st.textContent = '✅ Saved'; loadPacks(); }
}
async function uploadPack() {
  const st = document.getElementById('pk-status');
  const file = document.getElementById('pk-file').files[0];
  const id = document.getElementById('pk-id').value.trim().toLowerCase();
  if (!id) { st.textContent = '⚠ Give the pack an id (e.g. diwali_theme)'; return; }
  if (!file) { st.textContent = '⚠ Choose the pack file (.json)'; return; }
  const fd = new FormData();
  fd.append('id', id);
  fd.append('type', document.getElementById('pk-type').value);
  Object.entries(_packMeta()).forEach(([k, v]) => fd.append(k, v));
  fd.append('publish', document.getElementById('pk-publish').checked ? 'true' : 'false');
  fd.append('file', file);
  st.textContent = '⏳ Checking and uploading…';
  try {
    const r = await fetch('/api/app-packs', { method: 'POST', headers: authHeaders(), body: fd });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      st.innerHTML = '❌ ' + escHtml(j.error || ('HTTP ' + r.status)) +
        (j.problems ? '<ul style="margin:4px 0 0 18px">' + j.problems.map(x => '<li>' + escHtml(x) + '</li>').join('') + '</ul>' : '');
      return;
    }
    st.textContent = `✅ ${j.id} v${j.version} — ${j.status}`;
    document.getElementById('pk-file').value = '';
    loadPacks();
  } catch (e) {
    st.textContent = '❌ Upload failed: ' + e.message;
  }
}
async function packAction(id, action) {
  const ask = { delete: `Delete pack "${id}" and all its versions? Phones remove it at their next check.`,
                unpublish: `Unpublish "${id}"? Phones remove it at their next check.`,
                rollback: `Go back to the previous version of "${id}"?` }[action];
  if (ask && !confirm(ask)) return;
  const d = await safeFetch('/api/app-packs/' + encodeURIComponent(id) + (action === 'delete' ? '' : '/' + action),
    { method: action === 'delete' ? 'DELETE' : 'POST' });
  if (d) { showToast({ publish: '✅ Published', unpublish: '⏸ Unpublished', rollback: '↩ Rolled back', delete: '🗑 Deleted' }[action]); loadPacks(); }
}
async function downloadPackTemplate() {
  const t = document.getElementById('pk-type').value;
  try {
    const r = await fetch('/api/app-packs/template/' + t, { headers: authHeaders() });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const blob = new Blob([JSON.stringify(await r.json(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'mitra_pack_' + t + '.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  } catch (e) { showToast('Template download failed: ' + e.message); }
}

// ── AR Asset Save & Apply ─────────────────────────────────────────
async function saveAndApplyArAsset() {
  // Real "Apply to Curriculum": upload the asset (its tags associate it to the
  // app's curriculum) AND record a curriculum_ar_links entry keyed by AR topic.
  const topic = document.getElementById('ar-up-topic')?.value.trim();
  const cls   = document.getElementById('ar-up-class')?.value;
  const subj  = document.getElementById('ar-up-subject')?.value;
  if (!cls || !subj || !topic) { showToast('⚠️ Fill Class, Subject, and AR Topic before applying'); return; }

  const asset = await submitArUpload(); // returns the uploaded asset on success
  if (asset && asset.id) {
    // Link it to its topic in the Curriculum tree (tree links decide what the
    // app shows). Target states: added to each state's tree; All India: every
    // state whose tree already has this topic.
    const d = await safeFetch('/api/curriculum/apply-asset', { method: 'POST', body: JSON.stringify({ asset_id: asset.id }) });
    if (d) {
      _currLoaded = false; // Curriculum page reloads the tree next time
      showToast(d.linked && d.linked.length
        ? `✅ Uploaded and linked under "${topic}" in: ${d.linked.join(', ')}`
        : `✅ Uploaded — "${topic}" isn't in any state's tree yet; pick target state(s) or add the topic in Curriculum Map`);
    }
  }
}

// Show Save & Apply button when file is selected (hook into existing handler)
const _origHandleArFileSelect = window.handleArFileSelect;
window.handleArFileSelect = function(event) {
  if (_origHandleArFileSelect) _origHandleArFileSelect(event);
  const btn = document.getElementById('ar-save-apply-btn');
  if (btn) btn.style.display = 'inline-flex';
};





// ══════════════════════════════════════════════════════════════
// AR ASSET LINK MODAL — opens from topic row
// ══════════════════════════════════════════════════════════════
let _arLinkTargetNode = null;
let _arLinkTargetName = '';
let _arAssetsModalCache = [];

function openArLinkModal(nodeId, topicName) {
  _arLinkTargetNode = nodeId;
  _arLinkTargetName = topicName;
  const ctx = _currTopicCtx(nodeId);
  const sub = document.getElementById('ar-link-modal-subtitle');
  if (sub) sub.textContent = `Linking to: ${[ctx.stateName, ctx.cls, ctx.subject, topicName].filter(Boolean).join(' › ')}`;
  // Auto-filter to the topic's class + subject (you can still widen it).
  const subjSel = document.getElementById('ar-link-filter-subj');
  if (subjSel && subjSel.options.length <= 9) { // keep in step with SUBJECTS_LIST
    while (subjSel.options.length > 1) subjSel.remove(1);
    SUBJECTS_LIST.forEach(x => subjSel.add(new Option(x, x)));
  }
  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
  setVal('ar-link-search', ''); setVal('ar-link-filter-class', ctx.cls); setVal('ar-link-filter-subj', ctx.subject);
  openModal('modal-ar-asset-link');
  loadArAssetsForModal();
}

async function loadArAssetsForModal() {
  const listEl = document.getElementById('ar-link-modal-list');
  if (!listEl) return;
  listEl.innerHTML = '<div style="text-align:center;color:var(--text2);padding:24px;font-size:13px">Loading AR assets…</div>';
  let assets = [];
  const d = await safeFetch('/api/ar/assets?limit=500');
  if (d) assets = (d.data || []).filter(a => a.status !== 'archived');
  _arAssetsModalCache = assets;
  filterArLinkModal();
}

// Same rule as the AR page's narration picker: the topic's Class + Subject,
// same-topic assets starred and listed first, only assets allowed in this state.
function filterArLinkModal() {
  const ctx = _currTopicCtx(_arLinkTargetNode);
  const search = (document.getElementById('ar-link-search')?.value || '').toLowerCase();
  const cls    = document.getElementById('ar-link-filter-class')?.value || '';
  const subj   = document.getElementById('ar-link-filter-subj')?.value || '';
  let hiddenByState = 0;
  const list = _arAssetsModalCache.filter(a => {
    const text = ((a.title||'') + ' ' + (a.topic||'') + ' ' + (a.subject||'')).toLowerCase();
    if (search && !text.includes(search)) return false;
    if (cls && _clsKey(a.class_name) !== _clsKey(cls)) return false;
    if (subj && _currTopicKey(a.subject) !== _currTopicKey(subj)) return false;
    if (!_currStateAllows(a.target_states, ctx)) { hiddenByState++; return false; }
    return true;
  });
  const topicKey = _currTopicKey(ctx.topic);
  list.sort((a, b) => (_currTopicKey(b.topic) === topicKey) - (_currTopicKey(a.topic) === topicKey)
    || String(a.title || '').localeCompare(String(b.title || '')));
  renderArLinkList(list, hiddenByState);
}

function renderArLinkList(assets, hiddenByState) {
  const listEl = document.getElementById('ar-link-modal-list');
  if (!listEl) return;
  const ctx = _currTopicCtx(_arLinkTargetNode);
  const topicKey = _currTopicKey(ctx.topic);
  const linked = new Set([...(document.getElementById(_arLinkTargetNode)?.querySelectorAll('[data-ar-id]') || [])].map(c => c.dataset.arId));
  const note = hiddenByState ? `<div style="font-size:11px;color:var(--text3);padding:0 4px">${hiddenByState} asset(s) hidden — not targeted at ${escHtml(ctx.stateName)}.</div>` : '';
  if (!assets.length) {
    listEl.innerHTML = '<div style="text-align:center;color:var(--text2);padding:24px;font-size:13px">No AR assets match this Class + Subject.<br>Clear a filter above, or upload one on the AR Assets page.</div>' + note;
    return;
  }
  const iconMap = { unitypackage:'🎮', unity:'🎮', svg:'🔷', png:'🖼️', mp4:'🎬', glb:'🧊', fbx:'🧱', zip:'📦' };
  listEl.innerHTML = assets.map(a => {
    const ext = (a.file_format || a.filename?.split('.').pop() || 'pkg').toLowerCase();
    const icon = iconMap[ext] || '📦';
    const same = topicKey && _currTopicKey(a.topic) === topicKey;
    const isLinked = linked.has(a.id);
    return `<div style="display:flex;align-items:center;gap:12px;padding:10px 14px;background:var(--bg3);border:1px solid var(--border);border-radius:10px;${isLinked ? 'opacity:.55' : 'cursor:pointer'};transition:.15s"
      ${isLinked ? '' : `onmouseenter="this.style.borderColor='var(--accent)'" onmouseleave="this.style.borderColor='var(--border)'" onclick="linkArAssetToTopic('${a.id}')"`}>
      <span style="font-size:28px;flex-shrink:0">${icon}</span>
      <div style="flex:1;min-width:0">
        <div style="font-size:13px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${same ? '★ ' : ''}${escHtml(a.title||a.original_name||'Unnamed')}</div>
        <div style="font-size:11px;color:var(--text2)">${escHtml(a.class_name||'—')} · ${escHtml(a.subject||'—')} · ${escHtml(a.topic||'—')} · .${ext}${(a.target_states||[]).length ? ' · ' + escHtml(a.target_states.map(_stateName).join(', ')) : ' · All India'}</div>
      </div>
      <div style="flex-shrink:0"><span class="tag tag-${a.status==='published'?'g':'b'}">${escHtml(a.status||'uploaded')}</span></div>
      ${isLinked ? '<span class="tag" style="flex-shrink:0">Linked ✓</span>' : '<button class="btn btn-p btn-sm" style="flex-shrink:0">Link →</button>'}
    </div>`;
  }).join('') + note + (topicKey ? '<div style="font-size:11px;color:var(--text3);padding:0 4px">★ = same topic</div>' : '');
}

function linkArAssetToTopic(assetId) {
  if (!_arLinkTargetNode) return;
  const a = _arAssetsModalCache.find(x => x.id === assetId);
  if (!a) return;
  const title = a.title || a.original_name || 'Unnamed';
  _currArChip(_arLinkTargetNode, assetId, title);
  updateArBadge(_arLinkTargetNode);
  currToggle(_arLinkTargetNode, true);
  closeModal('modal-ar-asset-link');
  showToast(`🎮 "${title}" linked to "${_arLinkTargetName}" — 💾 Save curriculum to apply it in the app`);
  refreshCurriculumSummary();
}

function updateArBadge(nodeId) {
  const badge    = document.getElementById('ar-badge-' + nodeId);
  const chipsRow = document.getElementById(nodeId)?.querySelector('.linked-chips-row');
  if (!badge) return;
  const arCount = chipsRow ? [...chipsRow.querySelectorAll('[data-ar-id]')].length : 0;
  badge.style.display = arCount ? '' : 'none';
  badge.textContent   = `🎮 ${arCount}`;
  _currRefreshAutoChips(nodeId);
  markCurrDirty();
  refreshCurriculumSummary();
}

// ══════════════════════════════════════════════════════════════
// TOPIC 3-DOT CONTEXT MENU
// ══════════════════════════════════════════════════════════════
let _ctxNodeId = null, _ctxContainerId = null;

function openTopicCtxMenu(event, nodeId, containerId) {
  event.stopPropagation();
  _ctxNodeId = nodeId;
  _ctxContainerId = containerId;
  const menu = document.getElementById('topic-ctx-menu');
  if (!menu) return;
  menu.style.display = 'block';
  const x = Math.min(event.clientX, window.innerWidth - 220);
  const y = Math.min(event.clientY, window.innerHeight - 180);
  menu.style.left = x + 'px';
  menu.style.top  = y + 'px';
  setTimeout(() => document.addEventListener('click', closeCtxMenu, { once: true }), 10);
}

function closeCtxMenu() {
  const menu = document.getElementById('topic-ctx-menu');
  if (menu) menu.style.display = 'none';
}

function ctxMenuAction(action) {
  closeCtxMenu();
  if (!_ctxNodeId) return;
  const nodeDiv = document.getElementById(_ctxNodeId);
  const topicName = nodeDiv?.dataset.topicName || _ctxNodeId;
  if (action === 'delete') {
    if (confirm(`Delete topic "${topicName}"? Its AR/quiz links on the map are removed (the assets and quizzes themselves stay).`)) {
      currDeleteTopic(_ctxNodeId);
      showToast(`🗑️ "${topicName}" removed — 💾 Save curriculum to keep the change`);
    }
    return;
  }
  // Release actions apply to every AR asset and quiz linked to this topic, for THIS state only.
  const value = action === 'golive' ? 'now' : action === 'hold' ? 'hold' : 'date';
  openTopicRelease(_ctxNodeId, value);
}


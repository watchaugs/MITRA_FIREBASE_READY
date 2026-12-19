// Moved unchanged from public/index.html (D5 split). Loaded by index.html.
// ─── OFFICIAL INDIA DATA (embedded for offline/instant dropdown population) ───
// From /mitra-states.js — the one state list shared with the server (and
// mirrored in the app). Codes match the Curriculum Map's saved trees.
const INDIA_STATES = (window.MITRA_STATES || []).map(s => ({ code: s.code, name: s.name }));
// Any form of a state ("GJ", "Gujarat", "Orissa") → its entry in the one list.
function _stNorm(v) { return String(v == null ? '' : v).trim().toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]/g, ''); }
function _stateEntry(v) {
  const k = _stNorm(v);
  if (!k) return null;
  return (window.MITRA_STATES || []).find(s => [s.code, s.name, ...(s.aliases || [])].some(a => _stNorm(a) === k)) || null;
}
function _stateName(v) { const s = _stateEntry(v); return s ? s.name : String(v == null ? '' : v); }
function _sameStateUI(a, b) {
  const x = _stateEntry(a), y = _stateEntry(b);
  return x && y ? x.code === y.code : (!!_stNorm(a) && _stNorm(a) === _stNorm(b));
}

const INDIA_DISTRICTS = {
  AN:['Nicobars','North and Middle Andaman','South Andaman'],
  AP:['Alluri Sitharama Raju','Anakapalli','Ananthapuramu','Bapatla','Chittoor','East Godavari','Eluru','Guntur','Kakinada','Krishna','Kurnool','Nandyal','Nellore','Palnadu','Prakasam','Srikakulam','Tirupati','Visakhapatnam','Vizianagaram','West Godavari','YSR Kadapa'],
  AR:['Anjaw','Changlang','Dibang Valley','East Kameng','East Siang','Itanagar Capital Complex','Kamle','Kra Daadi','Kurung Kumey','Lohit','Longding','Lower Dibang Valley','Lower Siang','Lower Subansiri','Namsai','Papum Pare','Tawang','Tirap','Upper Siang','Upper Subansiri','West Kameng','West Siang'],
  AS:['Barpeta','Biswanath','Bongaigaon','Cachar','Chirang','Darrang','Dhemaji','Dhubri','Dibrugarh','Dima Hasao','Goalpara','Golaghat','Hailakandi','Hojai','Jorhat','Kamrup','Kamrup Metropolitan','Karbi Anglong','Karimganj','Kokrajhar','Lakhimpur','Majuli','Morigaon','Nagaon','Nalbari','Sivasagar','Sonitpur','Tinsukia','Udalguri'],
  BR:['Araria','Arwal','Aurangabad','Banka','Begusarai','Bhagalpur','Bhojpur','Buxar','Darbhanga','East Champaran','Gaya','Gopalganj','Jamui','Jehanabad','Kaimur','Katihar','Khagaria','Kishanganj','Lakhisarai','Madhepura','Madhubani','Munger','Muzaffarpur','Nalanda','Nawada','Patna','Purnia','Rohtas','Saharsa','Samastipur','Saran','Sheikhpura','Sheohar','Sitamarhi','Siwan','Supaul','Vaishali','West Champaran'],
  CH:['Chandigarh'],
  CT:['Balod','Baloda Bazar','Balrampur','Bastar','Bemetara','Bijapur','Bilaspur','Dantewada','Dhamtari','Durg','Gariaband','Janjgir-Champa','Jashpur','Kabirdham','Kanker','Kondagaon','Korba','Koriya','Mahasamund','Mungeli','Narayanpur','Raigarh','Raipur','Rajnandgaon','Sukma','Surajpur','Surguja'],
  DD:['Dadra and Nagar Haveli','Daman','Diu'],
  DL:['Central Delhi','East Delhi','New Delhi','North Delhi','North East Delhi','North West Delhi','Shahdara','South Delhi','South East Delhi','South West Delhi','West Delhi'],
  GA:['North Goa','South Goa'],
  GJ:['Ahmedabad','Amreli','Anand','Aravalli','Banaskantha','Bharuch','Bhavnagar','Botad','Chhota Udaipur','Dahod','Dang','Devbhoomi Dwarka','Gandhinagar','Gir Somnath','Jamnagar','Junagadh','Kheda','Kutch','Mahisagar','Mehsana','Morbi','Narmada','Navsari','Panchmahal','Patan','Porbandar','Rajkot','Sabarkantha','Surat','Surendranagar','Tapi','Vadodara','Valsad'],
  HR:['Ambala','Bhiwani','Charkhi Dadri','Faridabad','Fatehabad','Gurugram','Hisar','Jhajjar','Jind','Kaithal','Karnal','Kurukshetra','Mahendragarh','Nuh','Palwal','Panchkula','Panipat','Rewari','Rohtak','Sirsa','Sonipat','Yamunanagar'],
  HP:['Bilaspur','Chamba','Hamirpur','Kangra','Kinnaur','Kullu','Lahaul and Spiti','Mandi','Shimla','Sirmaur','Solan','Una'],
  JK:['Anantnag','Bandipora','Baramulla','Budgam','Doda','Ganderbal','Jammu','Kathua','Kishtwar','Kulgam','Kupwara','Poonch','Pulwama','Rajouri','Ramban','Reasi','Samba','Shopian','Srinagar','Udhampur'],
  JH:['Bokaro','Chatra','Deoghar','Dhanbad','Dumka','East Singhbhum','Garhwa','Giridih','Godda','Gumla','Hazaribagh','Jamtara','Khunti','Koderma','Latehar','Lohardaga','Pakur','Palamu','Ramgarh','Ranchi','Sahebganj','Seraikela Kharsawan','Simdega','West Singhbhum'],
  KA:['Bagalkote','Ballari','Belagavi','Bengaluru Rural','Bengaluru Urban','Bidar','Chamarajanagara','Chikkaballapura','Chikkamagaluru','Chitradurga','Dakshina Kannada','Davanagere','Dharwad','Gadag','Hassan','Haveri','Kalaburagi','Kodagu','Kolar','Koppal','Mandya','Mysuru','Raichur','Ramanagara','Shivamogga','Tumakuru','Udupi','Uttara Kannada','Vijayanagara','Vijayapura','Yadgir'],
  KL:['Alappuzha','Ernakulam','Idukki','Kannur','Kasaragod','Kollam','Kottayam','Kozhikode','Malappuram','Palakkad','Pathanamthitta','Thiruvananthapuram','Thrissur','Wayanad'],
  LA:['Kargil','Leh'],
  LD:['Lakshadweep'],
  MP:['Agar Malwa','Alirajpur','Anuppur','Ashoknagar','Balaghat','Barwani','Betul','Bhind','Bhopal','Burhanpur','Chhatarpur','Chhindwara','Damoh','Datia','Dewas','Dhar','Dindori','Guna','Gwalior','Harda','Hoshangabad','Indore','Jabalpur','Jhabua','Katni','Khandwa','Khargone','Mandla','Mandsaur','Morena','Narsimhapur','Neemuch','Panna','Raisen','Rajgarh','Ratlam','Rewa','Sagar','Satna','Sehore','Seoni','Shahdol','Shajapur','Sheopur','Shivpuri','Sidhi','Singrauli','Tikamgarh','Ujjain','Umaria','Vidisha'],
  MH:['Ahmednagar','Akola','Amravati','Aurangabad','Beed','Bhandara','Buldhana','Chandrapur','Dhule','Gadchiroli','Gondia','Hingoli','Jalgaon','Jalna','Kolhapur','Latur','Mumbai City','Mumbai Suburban','Nagpur','Nanded','Nandurbar','Nashik','Osmanabad','Palghar','Parbhani','Pune','Raigad','Ratnagiri','Sangli','Satara','Sindhudurg','Solapur','Thane','Wardha','Washim','Yavatmal'],
  MN:['Bishnupur','Chandel','Churachandpur','Imphal East','Imphal West','Jiribam','Kakching','Kamjong','Kangpokpi','Noney','Pherzawl','Senapati','Tamenglong','Tengnoupal','Thoubal','Ukhrul'],
  ML:['East Garo Hills','East Jaintia Hills','East Khasi Hills','North Garo Hills','Ri Bhoi','South Garo Hills','South West Garo Hills','South West Khasi Hills','West Garo Hills','West Jaintia Hills','West Khasi Hills'],
  MZ:['Aizawl','Champhai','Hnahthial','Khawzawl','Kolasib','Lawngtlai','Lunglei','Mamit','Saiha','Saitual','Serchhip'],
  NL:['Chumoukedima','Dimapur','Kiphire','Kohima','Longleng','Mokokchung','Mon','Niuland','Noklak','Peren','Phek','Shamator','Tuensang','Wokha','Zunheboto'],
  OD:['Angul','Balangir','Balasore','Bargarh','Bhadrak','Boudh','Cuttack','Deogarh','Dhenkanal','Gajapati','Ganjam','Jagatsinghpur','Jajpur','Jharsuguda','Kalahandi','Kandhamal','Kendrapara','Kendujhar','Khordha','Koraput','Malkangiri','Mayurbhanj','Nabarangapur','Nayagarh','Nuapada','Puri','Rayagada','Sambalpur','Subarnapur','Sundargarh'],
  PY:['Karaikal','Mahe','Puducherry','Yanam'],
  PB:['Amritsar','Barnala','Bathinda','Faridkot','Fatehgarh Sahib','Fazilka','Ferozepur','Gurdaspur','Hoshiarpur','Jalandhar','Kapurthala','Ludhiana','Malerkotla','Mansa','Moga','Mohali','Muktsar','Nawanshahr','Pathankot','Patiala','Rupnagar','Sangrur','Tarn Taran'],
  RJ:['Ajmer','Alwar','Banswara','Baran','Barmer','Bharatpur','Bhilwara','Bikaner','Bundi','Chittorgarh','Churu','Dausa','Dholpur','Dungarpur','Ganganagar','Hanumangarh','Jaipur','Jaisalmer','Jalore','Jhalawar','Jhunjhunu','Jodhpur','Karauli','Kota','Nagaur','Pali','Pratapgarh','Rajsamand','Sawai Madhopur','Sikar','Sirohi','Tonk','Udaipur'],
  SK:['Gangtok','Gyalshing','Mangan','Namchi','Pakyong','Soreng'],
  TN:['Ariyalur','Chengalpattu','Chennai','Coimbatore','Cuddalore','Dharmapuri','Dindigul','Erode','Kallakurichi','Kancheepuram','Kanyakumari','Karur','Krishnagiri','Madurai','Mayiladuthurai','Nagapattinam','Namakkal','Nilgiris','Perambalur','Pudukkottai','Ramanathapuram','Ranipet','Salem','Sivaganga','Tenkasi','Thanjavur','Theni','Thoothukudi','Tiruchirappalli','Tirunelveli','Tirupathur','Tiruppur','Tiruvallur','Tiruvannamalai','Tiruvarur','Vellore','Viluppuram','Virudhunagar'],
  TG:['Adilabad','Bhadradri Kothagudem','Hanumakonda','Hyderabad','Jagtial','Jangaon','Jayashankar Bhupalpally','Jogulamba Gadwal','Kamareddy','Karimnagar','Khammam','Kumuram Bheem','Mahabubabad','Mahbubnagar','Mancherial','Medak','Medchal-Malkajgiri','Mulugu','Nagarkurnool','Nalgonda','Narayanpet','Nirmal','Nizamabad','Peddapalli','Rajanna Sircilla','Rangareddy','Sangareddy','Siddipet','Suryapet','Vikarabad','Wanaparthy','Warangal','Yadadri Bhuvanagiri'],
  TR:['Dhalai','Gomati','Khowai','North Tripura','Sepahijala','South Tripura','Unakoti','West Tripura'],
  UP:['Agra','Aligarh','Ambedkar Nagar','Amethi','Amroha','Auraiya','Ayodhya','Azamgarh','Baghpat','Bahraich','Ballia','Balrampur','Banda','Barabanki','Bareilly','Basti','Bhadohi','Bijnor','Budaun','Bulandshahr','Chandauli','Chitrakoot','Deoria','Etah','Etawah','Farrukhabad','Fatehpur','Firozabad','Gautam Buddha Nagar','Ghaziabad','Ghazipur','Gonda','Gorakhpur','Hamirpur','Hapur','Hardoi','Hathras','Jalaun','Jaunpur','Jhansi','Kannauj','Kanpur Dehat','Kanpur Nagar','Kasganj','Kaushambi','Kheri','Kushinagar','Lalitpur','Lucknow','Maharajganj','Mahoba','Mainpuri','Mathura','Mau','Meerut','Mirzapur','Moradabad','Muzaffarnagar','Pilibhit','Pratapgarh','Prayagraj','Rae Bareli','Rampur','Saharanpur','Sambhal','Sant Kabir Nagar','Shahjahanpur','Shamli','Shravasti','Siddharthnagar','Sitapur','Sonbhadra','Sultanpur','Unnao','Varanasi'],
  UK:['Almora','Bageshwar','Chamoli','Champawat','Dehradun','Haridwar','Nainital','Pauri Garhwal','Pithoragarh','Rudraprayag','Tehri Garhwal','Udham Singh Nagar','Uttarkashi'],
  WB:['Alipurduar','Bankura','Birbhum','Cooch Behar','Dakshin Dinajpur','Darjeeling','Hooghly','Howrah','Jalpaiguri','Jhargram','Kalimpong','Kolkata','Malda','Murshidabad','Nadia','North 24 Parganas','Paschim Bardhaman','Paschim Medinipur','Purba Bardhaman','Purba Medinipur','Purulia','South 24 Parganas','Uttar Dinajpur']
};

const INDIA_LANGUAGES = [
  'Assamese','Bengali','Bodo','Dogri','English','Gujarati','Hindi','Kannada',
  'Kashmiri','Konkani','Maithili','Malayalam','Manipuri','Marathi','Nepali',
  'Odia','Punjabi','Sanskrit','Santali','Sindhi','Tamil','Telugu','Urdu',
  'Bhojpuri','Chhattisgarhi','Garhwali','Haryanvi','Kumaoni','Rajasthani','Tulu'
];
// Quizzes store a language CODE ("en"); older ones a name ("English"). Every
// list and filter compares codes, and shows the name.
const LANG_CODE_BY_NAME = {
  assamese:'as', bengali:'bn', bangla:'bn', bodo:'brx', dogri:'doi', english:'en', gujarati:'gu',
  hindi:'hi', kannada:'kn', kashmiri:'ks', konkani:'kok', maithili:'mai', malayalam:'ml',
  manipuri:'mni', marathi:'mr', nepali:'ne', odia:'or', oriya:'or', punjabi:'pa', sanskrit:'sa',
  santali:'sat', santhali:'sat', sindhi:'sd', tamil:'ta', telugu:'te', urdu:'ur',
  bhojpuri:'bho', chhattisgarhi:'hne', garhwali:'gbm', haryanvi:'bgc', kumaoni:'kfy',
  rajasthani:'raj', tulu:'tcy',
};
const LANG_NAME_BY_CODE = Object.fromEntries(INDIA_LANGUAGES.map(n => [LANG_CODE_BY_NAME[n.toLowerCase()], n]));
function langCode(v) { const s = String(v || '').trim().toLowerCase(); return LANG_CODE_BY_NAME[s] || s; }
function langLabel(v) { const c = langCode(v); return c ? (LANG_NAME_BY_CODE[c] || c) : ''; }
// "Class 8" / "8" / "class-8" → "8", so class names written differently still match.
function _clsKey(v) { const s = String(v || '').trim().toLowerCase(); const m = s.match(/\d+/); return m ? m[0] : s; }

// ── Populate all state/district/language selects on page load ─────────────────
function populateAllLocationDropdowns() {
  const stateSelectors = [
    'hier-state','hier-district',
    'qc-state',
    'qa-state','qa-district',
    'mqs-states',
    'geo-state-select'
  ];

  // Populate state dropdowns
  const stateDropdownIds = ['hier-state','qc-state','qa-state','um-filter-state','eu-state'];
  // Also populate hier-add-state
  const hierAddState = document.getElementById('hier-add-state');
  if (hierAddState) {
    while (hierAddState.options.length > 1) hierAddState.remove(1);
    INDIA_STATES.forEach(s => hierAddState.add(new Option(s.name, s.code)));
  }
  stateDropdownIds.forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const currentVal = el.value;
    // Keep first option (All States / All India)
    while (el.options.length > 1) el.remove(1);
    INDIA_STATES.forEach(s => {
      const opt = new Option(s.name, s.code);
      el.add(opt);
    });
    if (currentVal) el.value = currentVal;
  });

  // Populate language dropdowns
  const langDropdownIds = ['hier-language','qa-language','qc-language','mqs-language'];
  langDropdownIds.forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    while (el.options.length > 1) el.remove(1);
    INDIA_LANGUAGES.forEach(lang => el.add(new Option(lang, langCode(lang))));  // value = code ("en")
  });

  // mqs-states multiselect
  const mqsStates = document.getElementById('mqs-states');
  if (mqsStates) {
    while (mqsStates.options.length > 0) mqsStates.remove(0);
    mqsStates.add(new Option('All India (no restriction)',''));
    INDIA_STATES.forEach(s => mqsStates.add(new Option(s.name, s.code)));
  }
}

function populateDistrictDropdown(stateCode, selectId) {
  const el = document.getElementById(selectId);
  if (!el) return;
  while (el.options.length > 1) el.remove(1);
  const districts = INDIA_DISTRICTS[stateCode] || [];
  districts.forEach(d => el.add(new Option(d, d)));
}

function onHierStateChange() {
  const code = document.getElementById('hier-state').value;
  populateDistrictDropdown(code, 'hier-district');
}
function loadQcDistricts() {
  const code = document.getElementById('qc-state').value;
  populateDistrictDropdown(code, 'qc-district');
}
function onQaStateChange() {
  const code = document.getElementById('qa-state').value;
  populateDistrictDropdown(code, 'qa-district');
}

// Also update the replay state dropdown to use official India data

// ── Curriculum tab switcher ───────────────────────────────────────────────────
function switchCurrTab(tabId, btn) {
  document.querySelectorAll('.curr-tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.curr-section').forEach(s => s.classList.remove('active'));
  if (btn) btn.classList.add('active');
  const section = document.getElementById('curr-' + tabId);
  if (section) section.classList.add('active');

  if (tabId === 'quiz-master') loadQuizList();
  if (tabId === 'quiz-manager') loadQuizManagerStats();
  if (tabId === 'hierarchy' && typeof refreshQuizDropdowns === 'function') refreshQuizDropdowns();
}

// filterHierarchy / resetHierarchyFilters — DEDUPLICATED: canonical versions defined below in curriculum section

// ── Quiz Manager — Stats ──────────────────────────────────────────────────────
// ── English-first dashboard ─────────────────────────────────────────────────
// Lists show the English title; the Language column says which language the
// quiz is in. The title in that language is kept for the app (hover to see it).
function quizTitle(q) { return (q && (q.title_en || q.title)) || (q && q.id) || ''; }
function quizTitleCell(q) {
  const tip = q.title && q.title_en && q.title !== q.title_en ? ` title="Title in the app: ${escHtml(q.title)}"` : '';
  const mt = q.title_en_source === 'machine' ? ' <span style="font-size:10px;color:var(--text3)">(machine English)</span>' : '';
  return `<strong${tip}>${escHtml(quizTitle(q))}</strong>${mt}`;
}
function quizNeedsReview(q) { return q.machine_translated === true && (q.translation_review || {}).status !== 'approved'; }
// The review queue: machine translations with no decision yet (rejected ones
// need translating again, not another review).
function quizAwaitingReview(q) { const s = (q.translation_review || {}).status; return q.machine_translated === true && s !== 'approved' && s !== 'rejected'; }
let _qReviewOnly = false;
function toggleQuizReviewQueue() { _qReviewOnly = !_qReviewOnly; loadQuizList(); }
function _qlistFilter(quizzes) {
  const st = document.getElementById('qlist-status-filter')?.value || '';
  let rows = st ? quizzes.filter(q => (q.status || '') === st) : quizzes;   // the server sends every quiz
  if (_qReviewOnly) {
    const order = { red: 0, amber: 1, green: 2 };                          // worst first
    rows = rows.filter(quizAwaitingReview).sort((a, b) =>
      (order[(a.translation_review || {}).grade] ?? 1) - (order[(b.translation_review || {}).grade] ?? 1));
  }
  const chip = document.getElementById('qlist-review-chip');
  if (chip) {
    const n = quizzes.filter(quizAwaitingReview).length;
    chip.textContent = _qReviewOnly ? `✕ Show all quizzes` : `🔍 Needs review · ${n}`;
    chip.style.cssText = !_qReviewOnly && n ? 'background:#fef3c7;color:#92400e;border-color:#f59e0b' : '';
  }
  return rows;
}
function quizReviewBadge(q) {
  if (!q.machine_translated) return '';
  const r = q.translation_review || {};
  const col = { green: '#10b981', amber: '#f59e0b', red: '#ef4444' }[r.grade] || '#94a3b8';
  const txt = r.status === 'approved' ? '✓ Reviewed' : r.status === 'rejected' ? '✗ Rejected' : 'Needs review';
  return ` <span style="font-size:10px;border:1px solid ${col};color:${col};border-radius:8px;padding:1px 6px;white-space:nowrap">${txt}</span>`;
}

async function loadQuizManagerStats() {
  try {
    const res = await fetch('/api/quiz/stats', { headers: authHeaders() });
    if (!res.ok) { useQuizFallbackStats(); return; }
    const s = await res.json();
    const fmt = (n) => (n == null ? '—' : Number(n).toLocaleString('en-IN'));
    document.getElementById('qm-total').textContent = fmt(s.total);
    document.getElementById('qm-live').textContent  = fmt(s.live);
    document.getElementById('qm-sched').textContent = fmt(s.scheduled);
    document.getElementById('qm-questions').textContent = fmt(s.questions);
    // The "publish" box lists the state loaded in the Master list.
  } catch(e) { useQuizFallbackStats(); }
}

function useQuizFallbackStats() {
  document.getElementById('qm-total').textContent = '—';
  document.getElementById('qm-live').textContent  = '—';
  document.getElementById('qm-sched').textContent = '—';
  document.getElementById('qm-questions').textContent = '—';
}

// authHeaders — DEDUPLICATED: canonical version defined in Step 11 AUTH HEADERS HELPER block

// ── Quiz List ─────────────────────────────────────────────────────────────────
// ── Release to students (AR assets, quizzes, curriculum topics) ─────────────
let _relCtx = null;
function _relLocal(iso) {
  if (!iso || iso === 'hold' || iso === 'now') return '';
  const d = new Date(iso); if (isNaN(d)) return '';
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
function releaseSummary(item) {
  const r = (item && item.release) || { mode: 'now' };
  const fmt = v => new Date(v).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
  if (r.mode === 'hold') return '⏸ On hold (hidden)';
  if (r.mode === 'date') return (new Date(r.at) > new Date() ? '⏳ From ' : '✅ Since ') + fmt(r.at);
  if (r.mode === 'per_state') return `🗺️ Per state (${Object.keys(r.by_state || {}).length} set)`;
  return '✅ Visible when published';
}
function relModeChanged() {
  const m = document.getElementById('rel-mode').value;
  document.getElementById('rel-date-row').style.display = m === 'date' ? '' : 'none';
  document.getElementById('rel-states-row').style.display = m === 'per_state' ? '' : 'none';
}
function openReleaseModal(kind, id) {
  const item = (kind === 'ar' ? (window._arRows || {}) : (window._quizRows || {}))[id];
  if (!item) return showToast('Reload the list and try again');
  _relCtx = { kind, id };
  const r = item.release || { mode: 'now' };
  document.getElementById('rel-title').textContent = (kind === 'ar' ? '🎮 ' : '🧩 ') + (item.title_en || item.title || item.topic || item.original_name || 'Item');
  [...document.getElementById('rel-mode').options].forEach(o => { o.disabled = false; });
  document.getElementById('rel-mode').value = r.mode || 'now';
  document.getElementById('rel-at').value = _relLocal(r.at);
  document.getElementById('rel-others').value = r.others === 'now' ? 'now' : 'hold';
  // target_states hold codes ("GJ") since Stage 2: show the name, and read a
  // saved date under any spelling of the state ("gujarat", "gj").
  const targets = (Array.isArray(item.target_states) && item.target_states.length)
    ? item.target_states.map(n => _stateEntry(n) || { name: n }) : (typeof INDIA_STATES !== 'undefined' ? INDIA_STATES : []);
  const map = r.by_state || {};
  document.getElementById('rel-states').innerHTML = targets.map(s => {
    const key = Object.keys(map).find(k => _sameStateUI(k, s.code || s.name));
    const v = key != null ? map[key] : undefined;
    return `<div style="display:flex;gap:8px;align-items:center">
      <span style="flex:1;font-size:12px">${escHtml(s.name)}</span>
      <input type="datetime-local" class="inp rel-st-at" data-state="${escHtml(s.name)}" value="${_relLocal(v)}" style="width:200px;height:30px;font-size:12px">
      <label style="font-size:11px;display:flex;gap:4px;align-items:center"><input type="checkbox" class="rel-st-hold" data-state="${escHtml(s.name)}" ${v === 'hold' ? 'checked' : ''}> Hide</label>
    </div>`;
  }).join('');
  relModeChanged();
  openModal('modal-release');
}
async function saveRelease() {
  if (!_relCtx) return;
  const mode = document.getElementById('rel-mode').value;
  if (_relCtx.kind === 'topic') return _saveTopicRelease(mode);
  const release = { mode };
  if (mode === 'date') {
    const v = document.getElementById('rel-at').value;
    if (!v) return showToast('Pick the date and time');
    release.at = new Date(v).toISOString();
  }
  if (mode === 'per_state') {
    release.by_state = {};
    document.querySelectorAll('#rel-states .rel-st-hold:checked').forEach(c => { release.by_state[c.dataset.state] = 'hold'; });
    document.querySelectorAll('#rel-states .rel-st-at').forEach(i => { if (i.value && !release.by_state[i.dataset.state]) release.by_state[i.dataset.state] = new Date(i.value).toISOString(); });
    release.others = document.getElementById('rel-others').value;
  }
  const url = _relCtx.kind === 'ar' ? `/api/ar/assets/${encodeURIComponent(_relCtx.id)}/release` : `/api/quiz/${encodeURIComponent(_relCtx.id)}/release`;
  const d = await safeFetch(url, { method: 'PUT', body: JSON.stringify({ release }) });
  if (!d) return;
  closeModal('modal-release');
  showToast('✅ Release saved: ' + releaseSummary({ release: d.release }));
  if (_relCtx.kind === 'ar') refreshArAssetList(); else loadQuizList();
}
// Curriculum topic → release every linked AR asset + quiz in that topic's state
function openTopicRelease(nodeId, value) {
  const node = document.getElementById(nodeId);
  const state = node?.closest('.state-tree-block')?.dataset.stateName;
  const ar = [...(node?.querySelectorAll('[data-ar-id]') || [])].map(c => c.dataset.arId);
  const qz = [...(node?.querySelectorAll('[data-quiz-id]') || [])].map(c => c.dataset.quizId);
  if (!state) return showToast('This topic is not under a state');
  if (!ar.length && !qz.length) return showToast('Link an AR asset or a quiz to this topic first');
  _relCtx = { kind: 'topic', state, ar, qz, topic: node.dataset.topicName };
  if (value === 'now' || value === 'hold') return _saveTopicRelease(value);
  document.getElementById('rel-title').textContent = `📌 ${node.dataset.topicName} — ${state} (${ar.length} AR asset(s), ${qz.length} quiz(zes))`;
  const sel = document.getElementById('rel-mode');
  [...sel.options].forEach(o => { o.disabled = (o.value === 'per_state'); });
  sel.value = 'date';
  document.getElementById('rel-at').value = '';
  relModeChanged();
  openModal('modal-release');
}
async function _saveTopicRelease(mode) {
  const c = _relCtx;
  let value = mode;                                   // 'now' | 'hold' | date
  if (mode === 'date') {
    const v = document.getElementById('rel-at').value;
    if (!v) return showToast('Pick the date and time');
    value = new Date(v).toISOString();
  }
  let ok = 0, bad = 0;
  for (const id of c.ar) (await safeFetch(`/api/ar/assets/${encodeURIComponent(id)}/release-state`, { method: 'PUT', body: JSON.stringify({ state: c.state, value }) })) ? ok++ : bad++;
  for (const id of c.qz) (await safeFetch(`/api/quiz/${encodeURIComponent(id)}/release-state`, { method: 'PUT', body: JSON.stringify({ state: c.state, value }) })) ? ok++ : bad++;
  closeModal('modal-release');
  const what = value === 'hold' ? 'hidden' : value === 'now' ? 'released now' : 'released from ' + new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
  showToast(bad ? `⚠️ ${ok} updated, ${bad} failed` : `✅ "${c.topic}" ${what} in ${c.state} (${ok} item(s))`);
}

async function loadQuizList() {
  const tbody = document.getElementById('quiz-master-tbody');
  if (!tbody) return;
  tbody.innerHTML = '<tr><td colspan="12" style="text-align:center;color:var(--text2);padding:20px">Loading...</td></tr>';

  _qtFillStates();
  // State first: nothing loads until a state is picked (only that state's
  // quizzes and the all-states ones are read, not the whole collection).
  const st = document.getElementById('qf-state')?.value || '';
  if (!st) {
    window._quizAll = []; window._quizRows = {};
    tbody.innerHTML = '<tr><td colspan="12" style="text-align:center;color:var(--text2);padding:20px">🗺️ Pick a state above to load its quizzes</td></tr>';
    return;
  }
  const url = `/api/quiz?state=${encodeURIComponent(st)}`;

  try {
    const res = await fetch(url, { headers: authHeaders() });
    if (!res.ok) throw new Error('API error');
    const data = await res.json();
    const quizzes = data.data || [];
    window._quizRows = Object.fromEntries(quizzes.map(q => [q.id, q]));
    window._quizAll = quizzes;
    _qtFillPublishSelect(quizzes);
    _qtNumberingHint(quizzes);
    
    if (!quizzes.length) {
      tbody.innerHTML = '<tr><td colspan="12" style="text-align:center;color:var(--text2);padding:20px">No quizzes for this state yet</td></tr>';
      return;
    }
    renderQuizTree(); // State › Class › Subject › Topic, with the filters above
    
  } catch(e) {
    tbody.innerHTML = '<tr><td colspan="12" style="text-align:center;color:var(--text2);padding:20px">⚠ Connect backend to load live data</td></tr>';
  }
}

// ── Master quiz list: a tree like the Curriculum Map ─────────────────────────
// State › Class › Subject › Topic › quiz. A quiz's language copies sit under
// it. Each copy gets a dashboard name State_LANG_Class_Subject_Topic_vN
// (students still see the quiz's own title). vN = the order quizzes on the
// same state / class / subject / topic were first created.
let _qtCollapsed = null;            // tree nodes closed by the user
let _qtSig = '';                    // filters last used (new filters → open all)
function _qtTime(v) {
  if (!v) return 0;
  if (typeof v === 'object') return ((v._seconds ?? v.seconds) || 0) * 1000;
  return Date.parse(v) || 0;
}
function _qtStates(q) { return Array.isArray(q.target_states) && q.target_states.length ? q.target_states : ['']; }
function _qtSet(q) { return q.translation_group || q.id; }
function _qtPart(v) { return String(v || '').trim().replace(/[_\s]+/g, '-') || 'NA'; }
function _qtStateLabel(st) { return st ? _stateName(st) : 'All states (national)'; }
// Version number stored on the quiz by the server (given once, never reused).
// Key: '<state code or *>|<class>|<subject>|<topic>'. Not numbered yet → '?'.
function _qtVerKey(q, st) {
  const lc = (v) => String(v || '').trim().toLowerCase();
  return [st || '*', _clsKey(q.class_name), lc(q.subject), lc(q.topic)].join('|');
}
function _qtVersions() {
  return (q, st) => (q.version_no && q.version_no[_qtVerKey(q, st)]) || null;
}
function quizCodeName(q, st, verOf) {
  const state = st ? _qtPart(_stateName(st)) : 'AllStates';
  return [state, (langCode(q.language) || 'NA').toUpperCase(), _qtPart(_clsKey(q.class_name)),
          _qtPart(q.subject), _qtPart(q.topic), 'v' + (verOf(q, st) || '?')].join('_');
}
// States to pick from (the one list), plus all-states-only and everything.
function _qtFillStates() {
  const el = document.getElementById('qf-state');
  if (!el || el.dataset.filled) return;
  el.innerHTML = '<option value="">— Pick a state —</option><option value="*">All states (national) only</option>'
    + INDIA_STATES.map(s => `<option value="${escHtml(s.code)}">${escHtml(s.name)}</option>`).join('')
    + '<option value="ALL">Everything (slow)</option>';
  el.dataset.filled = '1';
}
// "Publish a quiz" box: the loaded state's drafts / paused / scheduled.
function _qtFillPublishSelect(quizzes) {
  const sel = document.getElementById('qm-pub-quiz');
  if (!sel) return;
  while (sel.options.length > 1) sel.remove(1);
  quizzes.filter(q => ['draft', 'scheduled', 'paused'].includes(q.status))
    .forEach(q => sel.add(new Option(`${quizTitle(q)} (${q.status})`, q.id)));
}
// Quizzes made before numbering show v?: offer to number them once.
function _qtNumberingHint(quizzes) {
  const btn = document.getElementById('qt-number-btn');
  if (!btn) return;
  const missing = quizzes.filter(q => _qtStates(q).some(st => !(q.version_no && q.version_no[_qtVerKey(q, st)]))).length;
  btn.style.display = missing ? '' : 'none';
  btn.textContent = `🔢 Number ${missing} quiz${missing === 1 ? '' : 'zes'}`;
}
async function qtBackfillVersions() {
  const d = await safeFetch('/api/quiz/versions/backfill', { method: 'POST', body: '{}' });
  if (d && d.success) { showToast(`🔢 ${d.numbered} quiz${d.numbered === 1 ? '' : 'zes'} numbered`); loadQuizList(); }
}
// Dropdowns hold what exists; a choice already made is kept.
function _qtFillFilters(all) {
  const fill = (id, vals, label, text) => {
    const el = document.getElementById(id); if (!el) return;
    const cur = el.value;
    el.innerHTML = `<option value="">${label}</option>` + vals.map(v => `<option value="${escHtml(v)}">${escHtml(text ? text(v) : v)}</option>`).join('');
    if (vals.includes(cur)) el.value = cur;
  };
  const uniq = (a) => [...new Set(a.filter(x => x !== undefined && x !== null))];
  fill('qf-lang', uniq(all.map(q => langCode(q.language)).filter(Boolean)).sort(), 'All languages', c => `${langLabel(c)} (${c.toUpperCase()})`);
  fill('qf-class', uniq(all.map(q => _clsKey(q.class_name)).filter(Boolean)).sort((a, b) => (parseInt(a) || 99) - (parseInt(b) || 99) || a.localeCompare(b)), 'All classes', c => /^\d+$/.test(c) ? 'Class ' + c : c);
  fill('qf-subject', uniq(all.map(q => q.subject).filter(Boolean)).sort(), 'All subjects');
  fill('qf-topic', uniq(all.map(q => q.topic).filter(Boolean)).sort(), 'All topics');
}
function qtClearFilters() {
  ['qf-lang', 'qf-class', 'qf-subject', 'qf-topic', 'quiz-search-filter'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  renderQuizTree();
}
function qtExpandAll(open) {
  _qtCollapsed = new Set(open ? [] : [...document.querySelectorAll('#quiz-master-tbody .qt-node')].map(r => r.dataset.node));
  _qtApplyCollapse();
}
function qtToggle(node) {
  _qtCollapsed.has(node) ? _qtCollapsed.delete(node) : _qtCollapsed.add(node);
  _qtApplyCollapse();
}
function _qtApplyCollapse() {
  document.querySelectorAll('#quiz-master-tbody tr[data-anc]').forEach(r => {
    const hidden = r.dataset.anc.split(' ').some(a => a && _qtCollapsed.has(a));
    r.style.display = hidden ? 'none' : '';
    if (hidden) { const cb = r.querySelector('.quiz-checkbox'); if (cb) cb.checked = false; } // never bulk-edit what you can't see
  });
  document.querySelectorAll('#quiz-master-tbody .qt-node').forEach(r => {
    const a = r.querySelector('.qt-arrow'); if (a) a.textContent = _qtCollapsed.has(r.dataset.node) ? '▸' : '▾';
  });
}
function renderQuizTree() {
  const tbody = document.getElementById('quiz-master-tbody');
  if (!tbody) return;
  const all = window._quizAll || [];
  _qtFillFilters(all);
  const val = (id) => document.getElementById(id)?.value || '';
  const fSt = val('qf-state'), fLang = val('qf-lang'), fCls = val('qf-class'), fSub = val('qf-subject'), fTop = val('qf-topic');
  const term = val('quiz-search-filter').trim().toLowerCase();
  const verOf = _qtVersions();
  const items = [];
  _qlistFilter(all).forEach(q => _qtStates(q).forEach(st => {
    if (fSt && fSt !== 'ALL' && (fSt === '*' ? st !== '' : (st !== '' && !_sameStateUI(st, fSt)))) return;
    if (fLang && langCode(q.language) !== fLang) return;
    if (fCls && _clsKey(q.class_name) !== fCls) return;
    if (fSub && (q.subject || '') !== fSub) return;
    if (fTop && (q.topic || '') !== fTop) return;
    const name = quizCodeName(q, st, verOf);
    if (term && ![name, q.title, q.title_en, q.topic, q.subject].join(' ').toLowerCase().includes(term)) return;
    items.push({ st, q, name });
  }));
  if (!items.length) {
    tbody.innerHTML = `<tr><td colspan="12" style="text-align:center;color:var(--text2);padding:20px">${_qReviewOnly ? '🎉 Nothing waiting for review' : 'No quizzes match these filters'}</td></tr>`;
    return;
  }
  // State › Class › Subject › Topic › quiz (set) › language copies
  const tree = new Map();
  const at = (m, k) => { if (!m.has(k)) m.set(k, new Map()); return m.get(k); };
  items.forEach(it => {
    const topic = at(at(at(at(tree, it.st), _clsKey(it.q.class_name) || '—'), it.q.subject || '—'), it.q.topic || '—');
    const set = _qtSet(it.q);
    if (!topic.has(set)) topic.set(set, []);
    topic.get(set).push(it);
  });
  const sigNow = [fSt, fLang, fCls, fSub, fTop, term, _qReviewOnly].join('|');
  const filtering = !!(fSt || fLang || fCls || fSub || fTop || term || _qReviewOnly);
  const firstTime = _qtCollapsed === null;
  if (firstTime || sigNow !== _qtSig) _qtCollapsed = new Set(); // new filters → show every match
  _qtSig = sigNow;
  const sets = (m) => { let n = 0; const walk = (x) => x instanceof Map ? x.forEach(walk) : n++; walk(m); return n; };
  const byKey = (a, b) => (parseInt(a) || 999) - (parseInt(b) || 999) || String(a).localeCompare(String(b));
  const out = [];
  const node = (key, anc, depth, icon, label, m) => {
    if (firstTime && !filtering && depth >= 1) _qtCollapsed.add(key); // start with classes closed
    out.push(`<tr class="qt-node" data-node="${key}" data-anc="${anc}" onclick="qtToggle(this.dataset.node)" style="cursor:pointer;background:var(--bg2)">
      <td colspan="12" style="padding-left:${10 + depth * 20}px;font-weight:${depth ? 600 : 700}"><span class="qt-arrow">▾</span> ${icon} ${escHtml(label)} <span style="color:var(--text3);font-weight:400">· ${sets(m)} quiz${sets(m) === 1 ? '' : 'zes'}</span></td></tr>`);
  };
  let n = 0;
  const id = () => 'qt' + (n++);
  [...tree.keys()].sort((a, b) => (a === '') - (b === '') || _qtStateLabel(a).localeCompare(_qtStateLabel(b))).forEach(st => {
    const kS = 'S:' + encodeURIComponent(st || '*'), mS = tree.get(st);
    node(kS, '', 0, '🗺️', _qtStateLabel(st), mS);
    [...mS.keys()].sort(byKey).forEach(cls => {
      const kC = kS + '/' + encodeURIComponent(cls), mC = mS.get(cls);
      node(kC, kS, 1, '🎓', /^\d+$/.test(cls) ? 'Class ' + cls : cls, mC);
      [...mC.keys()].sort().forEach(sub => {
        const kSub = kC + '/' + encodeURIComponent(sub), mSub = mC.get(sub);
        node(kSub, `${kS} ${kC}`, 2, '📘', sub, mSub);
        [...mSub.keys()].sort().forEach(top => {
          const kT = kSub + '/' + encodeURIComponent(top), mT = mSub.get(top);
          node(kT, `${kS} ${kC} ${kSub}`, 3, '📄', top, mT);
          const anc = `${kS} ${kC} ${kSub} ${kT}`;
          [...mT.values()]
            .sort((a, b) => (verOf(a[0].q, a[0].st) || 9999) - (verOf(b[0].q, b[0].st) || 9999))
            .forEach(copies => copies
              // the quiz it was translated from first, then by language
              .sort((a, b) => (_qtSet(b.q) === b.q.id) - (_qtSet(a.q) === a.q.id) || langCode(a.q.language).localeCompare(langCode(b.q.language)))
              .forEach((it, i) => out.push(quizRowHtml(it.q, it.name, anc, i > 0))));
        });
      });
    });
  });
  tbody.innerHTML = out.join('');
  _qtApplyCollapse();
}
function quizRowHtml(q, name, anc, isCopy) {
  return `
      <tr class="quiz-row" data-qid="${q.id}" data-anc="${anc}">
        <td style="text-align: center;">
          <input type="checkbox" class="quiz-checkbox" value="${q.id}" style="cursor: pointer;">
        </td>
        <td style="padding-left:${isCopy ? 110 : 90}px">${isCopy ? '<span style="color:var(--text3)">↳ </span>' : ''}<strong title="${escHtml(q.title || '')}">${escHtml(name)}</strong>
          <div style="font-size:11px;color:var(--text2)">${escHtml(quizTitle(q))}${q.title_en_source === 'machine' ? ' <span style="color:var(--text3)">(machine English)</span>' : ''}</div>${quizReviewBadge(q)}</td>
        <td>${escHtml(q.class_name||'—')}</td>
        <td>${escHtml(q.subject||'—')}</td>
        <td>${escHtml(q.topic||'—')}</td>
        <td title="${escHtml(langCode(q.language))}">${escHtml(langLabel(q.language)||'—')}</td>
        <td>${q.question_count||0}</td>
        <td>${quizStatusBadge(q.status)}</td>
        <td style="font-size:11px">${releaseSummary(q)}</td>
        <td>${(q.total_attempts||0).toLocaleString('en-IN')}</td>
        <td>${q.avg_score ? q.avg_score+'%' : '—'}</td>
        <td>
          <div style="display:flex;gap:4px">
            ${q.machine_translated ? `<button class="btn btn-s btn-sm" onclick="toggleQuizReviewDrawer('${q.id}')" title="Compare the English and approve">🔍 Review</button>` : ''}
            ${!['live','published'].includes(q.status) && !quizNeedsReview(q) ? `<button class="btn btn-g btn-sm" onclick="quickPublishQuiz('${q.id}')">▶ Live</button>` : ''}
            ${['live','published'].includes(q.status) ? `<button class="btn btn-s btn-sm" onclick="quickPauseQuiz('${q.id}')">⏸</button>` : ''}
            <button class="btn btn-s btn-sm" onclick="openReleaseModal('quiz','${q.id}')" title="When students can see it">📅</button>
            <button class="btn btn-s btn-sm" onclick="openQuizTranslate('${q.id}')" title="Translate to other languages">🌐 Translate</button>
          </div>
        </td>
      </tr>`;
}

function quizStatusBadge(status) {
  const map = {
    live: '<span class="quiz-status-live">● LIVE</span>',
    published: '<span class="quiz-status-live">● LIVE</span>',
    submitted: '<span class="quiz-status-scheduled">🔍 IN REVIEW</span>',
    scheduled: '<span class="quiz-status-scheduled">⏱ SCHEDULED</span>',
    draft: '<span class="quiz-status-draft">✏ DRAFT</span>',
    paused: '<span class="quiz-status-paused">⏸ PAUSED</span>',
    archived: '<span class="quiz-status-archived">ARCHIVED</span>'
  };
  return map[status] || `<span class="quiz-status-draft">${status}</span>`;
}

async function quickPublishQuiz(id) {
  try {
    const res = await fetch(`/api/quiz/${id}/publish`, { method:'POST', headers: authHeaders() });
    if (res.ok) {
      const d = await res.json().catch(() => ({}));
      const w = (d.waiting_for_review || []).length;
      showToast(w ? `Quiz is now LIVE in all reviewed languages · ${w} translation(s) join after review` : 'Quiz is now LIVE (all languages)');
      loadQuizList(); loadQuizManagerStats();
    }
    else { const e = await res.json().catch(() => ({})); showToast(e.error || 'Publish failed — check backend'); }
  } catch(e) { showToast('Publish failed — network error'); }
}

async function quickPauseQuiz(id) {
  try {
    const res = await fetch(`/api/quiz/${id}/pause`, { method:'POST', headers: authHeaders() });
    if (res.ok) { showToast('Quiz paused (all languages)'); loadQuizList(); }
    else showToast('Pause failed');
  } catch(e) { showToast('Pause failed — network error'); }
}

// ── Quiz translation (Phase 6) ───────────────────────────────────────────────
let _qtrId = null;
const _QTR_LANGS = [
  ['hi','हिंदी'],['en','English'],['gu','ગુજરાતી'],['mr','मराठी'],['ta','தமிழ்'],['te','తెలుగు'],
  ['kn','ಕನ್ನಡ'],['ml','മലയാളം'],['bn','বাংলা'],['pa','ਪੰਜਾਬੀ'],['or','ଓଡ଼ିଆ'],['as','অসমীয়া'],
  ['ur','اردو'],['sa','संस्कृत'],['ne','नेपाली'],['kok','कोंकणी'],['mni','ꯃꯅꯤꯄꯨꯔ'],['brx','बड़ो'],
  ['sat','ᱥᱟᱱᱛᱟᱲᱤ'],['doi','डोगरी'],['ks','کٲشُر'],['mai','मैथिली'],['sd','سنڌي'],
];
function openQuizTranslate(id) {
  _qtrId = id;
  const q = (window._quizRows || {})[id] || {};
  const isLangSubj = _isLanguageSubjectName(q.subject);
  document.getElementById('qtr-sub').textContent = `"${quizTitle(q)}" — pick target languages. Each becomes a variant that must be reviewed (🔍) before it can go live.`;
  document.getElementById('qtr-langskip').style.display = isLangSubj ? 'block' : 'none';
  document.getElementById('qtr-force').checked = false;
  const srcCode = langCode(q.language);
  document.getElementById('qtr-langs').innerHTML = _QTR_LANGS
    .filter(([c]) => c !== srcCode)
    .map(([c, name]) => `<label style="display:inline-flex;align-items:center;gap:3px"><input type="checkbox" class="qtr-lang" value="${c}" style="width:auto"> ${name} (${c})</label>`)
    .join('');
  document.getElementById('qtr-status').textContent = '';
  openModal('modal-quiz-translate');
}
function _isLanguageSubjectName(subject) {
  const s = String(subject || '').trim().toLowerCase();
  return ['english','hindi','bengali','bangla','gujarati','marathi','tamil','telugu','kannada','malayalam','punjabi','odia','oriya','assamese','urdu','sanskrit','sindhi','nepali','konkani','manipuri','meitei','bodo','santhali','santali','dogri','kashmiri','maithili','grammar','language'].includes(s);
}
async function runQuizTranslate() {
  if (!_qtrId) return;
  const targets = [...document.querySelectorAll('.qtr-lang:checked')].map(c => c.value);
  const force = document.getElementById('qtr-force')?.checked || false;
  const st = document.getElementById('qtr-status');
  if (!targets.length) { st.textContent = '⚠ Tick at least one language'; return; }
  // One language per request: each takes about a minute (translate + back-translate).
  const created = [], failed = [];
  for (let i = 0; i < targets.length; i++) {
    st.textContent = `⏳ Translating ${i + 1} of ${targets.length} (${targets[i]})… about a minute each`;
    const d = await safeFetch(`/api/quiz/${encodeURIComponent(_qtrId)}/translate`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target_langs: [targets[i]], force })
    });
    if (!d) { failed.push({ lang: targets[i] }); continue; }
    created.push(...(d.created || [])); failed.push(...(d.failed || []));
  }
  let msg = '✅ ' + created.length + ' created — open 🔍 Review on each before it can go live';
  if (failed.length) msg += ' · ✗ ' + failed.length + ' failed (' + failed.map(f => f.lang).join(', ') + ')';
  st.textContent = msg;
  showToast('Quiz: ' + msg);
  setTimeout(() => { closeModal('modal-quiz-translate'); loadQuizList(); loadQuizManagerStats && loadQuizManagerStats(); }, 1500);
}

// ── 🔍 Review drawer (machine translations, English-only reviewers) ──────────
// Opens under the quiz's row. Per question: the original English, the text in
// the quiz's language (what students see), and Bhashini's translation of it
// back into English. Questions that fail a check are shown first; the rest
// are folded away. "Approve and next" opens the next quiz in the queue.
let _qrvId = null;
const _QRV_MATCH_OK = 0.6;   // same bar the server uses for a green grade
function _qrvFlag(c) {
  c = c || {};
  if (c.script_ok === false || c.numbers_ok === false) return 2;   // must fix
  return (c.match || 0) < _QRV_MATCH_OK ? 1 : 0;                   // 1 = look closely
}
function _qrvClose() {
  document.querySelectorAll('#quiz-master-tbody .qrv-drawer').forEach(r => r.remove());
  document.querySelectorAll('#quiz-master-tbody tr.qrv-open').forEach(r => r.classList.remove('qrv-open'));
  _qrvId = null;
}
function _qrvRow(id) {
  return [...document.querySelectorAll('#quiz-master-tbody tr.quiz-row')].find(r => r.dataset.qid === id);
}
// Kept under the old name: anything that opened the popup now opens the drawer.
function openQuizReview(id) { return toggleQuizReviewDrawer(id, true); }
async function toggleQuizReviewDrawer(id, forceOpen) {
  if (_qrvId === id && !forceOpen) { _qrvClose(); return; }
  _qrvClose();
  const row = _qrvRow(id);
  if (!row) return showToast('Reload the list and try again');
  _qrvId = id;
  row.classList.add('qrv-open');
  const q = (window._quizRows || {})[id] || {};
  const r = q.translation_review || {};
  const lang = langLabel(q.language) || q.language || '';
  const gradeTxt = { green: '🟢 Checks passed', amber: '🟠 Look closely', red: '🔴 Do not approve' }[r.grade] || '⚪ Not checked';
  const tr = document.createElement('tr');
  tr.className = 'qrv-drawer';
  tr.innerHTML = `<td colspan="12" style="background:var(--bg2);padding:14px 16px;border-left:3px solid #6366f1">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px">
      <div style="font-size:13px"><strong>${escHtml(quizTitle(q))}</strong> · ${escHtml(lang)} · ${gradeTxt}${
        r.status && r.status !== 'pending' ? ` · last decision: ${escHtml(r.status)}${r.note ? ' — ' + escHtml(r.note) : ''}` : ''}</div>
      <button class="btn btn-s btn-sm" onclick="_qrvClose()">✕ Close</button>
    </div>
    <div id="qrv-body" style="font-size:12px">Loading…</div>
    <div style="display:flex;gap:8px;align-items:center;margin-top:10px;flex-wrap:wrap">
      <input id="qrv-note" class="inp" style="flex:1;min-width:220px;height:32px" placeholder="Note (needed to reject: say what is wrong)">
      <button class="btn btn-s btn-sm" style="color:#ef4444" onclick="submitQuizReview('reject')">✗ Reject</button>
      <button class="btn btn-s btn-sm" onclick="submitQuizReview('approve')"${r.grade === 'red' ? ' disabled title="Red: a number or the script is wrong. Fix the source or translate again."' : ''}>✓ Approve</button>
      <button class="btn btn-p btn-sm" onclick="submitQuizReview('approve', true)"${r.grade === 'red' ? ' disabled' : ''}>✓ Approve and next →</button>
    </div></td>`;
  row.after(tr);
  tr.scrollIntoView({ block: 'nearest', behavior: 'smooth' });

  let qs = [];
  try { const res = await fetch(`/api/quiz/${encodeURIComponent(id)}/questions`, { headers: authHeaders() }); qs = res.ok ? await res.json() : []; } catch (_) {}
  if (_qrvId !== id) return;                      // another drawer was opened meanwhile
  const body = document.getElementById('qrv-body');
  if (!qs.length) { body.innerHTML = 'No questions found.'; return; }
  if (!qs.some(x => x.back_en)) { body.innerHTML = 'No review data yet for this quiz — run the backfill (scripts/backfill_quiz_english.js) or translate it again.'; return; }

  const ok = (b, label) => `<span style="white-space:nowrap;color:${b ? '#10b981' : '#ef4444'}">${b ? '✓' : '✗'} ${label}</span>`;
  const opts = (arr, ci) => (arr || []).map((o, k) => `<div>${k === ci ? '✅' : '▫️'} ${o ? mmHtml(o) : '(picture)'}</div>`).join('');
  const col = (head, obj, ci, dim) => `<div${dim ? ' style="opacity:.8"' : ''}><div style="color:var(--text3);font-size:11px">${head}</div>
      <div style="font-weight:600">${mmHtml((obj || {}).question_text || '—')}</div>${opts((obj || {}).options, ci)}</div>`;
  const card = (x) => {
    const c = x.checks || {}, ci = x.correct_answer_index ?? 0, f = _qrvFlag(c);
    const edge = ['var(--border)', '#f59e0b', '#ef4444'][f];
    return `<div style="border:1px solid ${edge};border-radius:8px;padding:10px;margin:8px 0;background:var(--bg)">
      <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:6px"><strong>Question ${x._n}</strong>
        <span>${ok(c.script_ok, 'Right script')} · ${ok(c.numbers_ok, 'Numbers kept')} · <span style="color:${(c.match || 0) >= _QRV_MATCH_OK ? '#10b981' : '#f59e0b'}">Meaning match ${Math.round((c.match || 0) * 100)}%</span></span></div>
      <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px">
        ${col('ORIGINAL ENGLISH', x.en_ref, ci)}
        ${col(`IN ${escHtml(lang.toUpperCase())} (what students see)`, x, ci, true)}
        ${col('BACK TO ENGLISH (from the translation)', x.back_en, ci)}
      </div></div>`;
  };
  qs.forEach((x, i) => { x._n = i + 1; x._f = _qrvFlag(x.checks); });
  const flagged = qs.filter(x => x._f).sort((a, b) => b._f - a._f || a._n - b._n);
  const passed = qs.filter(x => !x._f);
  body.innerHTML =
    `<div style="color:var(--text2);margin-bottom:4px">${flagged.length ? `⚠️ ${flagged.length} of ${qs.length} questions need a closer look — shown first.` : `✅ All ${qs.length} questions passed the checks.`}</div>`
    + flagged.map(card).join('')
    + (passed.length ? (flagged.length
        ? `<details style="margin-top:6px"><summary style="cursor:pointer;color:var(--text2)">${passed.length} more question(s) passed the checks — show</summary>${passed.map(card).join('')}</details>`
        : passed.map(card).join('')) : '');
}
// Next quiz waiting for review, in the order the list shows it (skips hidden rows).
function _qrvNextId(afterId) {
  const rows = [...document.querySelectorAll('#quiz-master-tbody tr.quiz-row')].filter(r => r.style.display !== 'none');
  const ids = rows.map(r => r.dataset.qid).filter(id => id !== afterId && quizNeedsReview((window._quizRows || {})[id] || {}));
  const pos = rows.findIndex(r => r.dataset.qid === afterId);
  const after = rows.slice(pos + 1).map(r => r.dataset.qid).find(id => ids.includes(id));
  return after || ids[0] || null;
}
async function submitQuizReview(decision, andNext) {
  const id = _qrvId;
  if (!id) return;
  const note = (document.getElementById('qrv-note')?.value || '').trim();
  if (decision === 'reject' && !note) { document.getElementById('qrv-note')?.focus(); return showToast('Add a note saying what is wrong'); }
  const d = await safeFetch(`/api/quiz/${encodeURIComponent(id)}/review`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ decision, note })
  });
  if (!d) return;
  showToast(decision === 'approve'
    ? (d.status ? `✅ Approved — now ${d.status === 'published' ? 'live' : d.status}, same as the quiz` : '✅ Approved')
    : '✗ Rejected — moved to draft');
  const q = (window._quizRows || {})[id];
  if (q) q.translation_review = { ...(q.translation_review || {}), status: d.review || (decision === 'approve' ? 'approved' : 'rejected') };
  const next = andNext ? _qrvNextId(id) : null;
  _qrvClose();
  await loadQuizList();
  if (andNext) {
    if (next && _qrvRow(next)) toggleQuizReviewDrawer(next, true);
    else showToast('🎉 Nothing left to review in this list');
  }
}

async function publishQuizNow() {
  const id = document.getElementById('qm-pub-quiz').value;
  if (!id) return showToast('Select a quiz first');
  await quickPublishQuiz(id);
}

async function scheduleQuiz() {
  const id = document.getElementById('qm-pub-quiz').value;
  const dt = document.getElementById('qm-pub-datetime').value;
  if (!id) return showToast('Select a quiz first');
  if (!dt) return showToast('Select a date & time');
  // Publishes now with a release date for all states (no scheduler needed)
  const d = await safeFetch(`/api/quiz/${encodeURIComponent(id)}/schedule`, {
    method: 'POST', body: JSON.stringify({ scheduled_at: new Date(dt).toISOString() }),
  });
  if (d) { showToast('📅 Students will see it from ' + new Date(dt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })); loadQuizList(); loadQuizManagerStats(); }
}

async function pauseQuiz() {
  const id = document.getElementById('qm-pub-quiz').value;
  if (!id) return showToast('Select a quiz first');
  await quickPauseQuiz(id);
}

// ── Bulk Upload ───────────────────────────────────────────────────────────────
let quizUploadFile = null;

function handleQuizFileSelect(event) {
  quizUploadFile = event.target.files[0];
  if (quizUploadFile) {
    document.getElementById('quiz-upload-status').innerHTML =
      `<span style="color:var(--accent3)">✓ Ready: <strong>${escHtml(quizUploadFile.name)}</strong> (${(quizUploadFile.size/1024).toFixed(1)} KB) — click Upload File to import</span>`;
    const btn = document.getElementById('quiz-upload-btn');
    btn.disabled = false;
    btn.style.opacity = '1';
    btn.style.cursor = 'pointer';
    btn.style.boxShadow = '0 0 14px rgba(99,102,241,.55)';
    btn.style.transform = 'scale(1.03)';
  }
}

async function submitQuizBulkUpload() {
  if (!quizUploadFile) return showToast('No file selected');
  const statusEl = document.getElementById('quiz-upload-status');
  statusEl.innerHTML = '<span style="color:var(--accent4)">⏳ Reading sheet…</span>';
  try {
    const wb = XLSX.read(await quizUploadFile.arrayBuffer(), { type: 'array' });
    const sheetName = wb.SheetNames.find(n => !['lists','read me first'].includes(n.toLowerCase())) || wb.SheetNames[0];
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { defval: '' });
    // _row = the Excel row number, so skipped rows can be reported back.
    const clean = rows.map((r, i) => ({ ...r, _row: (r.__rowNum__ ?? i + 1) + 1 }))
      .filter(r => String(r.question_text || r.Question || '').trim())
      .map(mmRow);
    if (!clean.length) { statusEl.innerHTML = '<span style="color:var(--red)">❌ No question rows found on the Quizzes tab.</span>'; return; }

    const norm = t => String(t||'').trim().toLowerCase().replace(/\s+/g,' ');
    const groups = new Set(clean.map(r => [r.Class||r.class, r.Subject||r.subject, norm(r.Topic||r.topic), r.State||r.state||'All India'].join('||')));
    if (!confirm(`This file has ${clean.length} questions → ${groups.size} quiz(zes). Proceed?`)) { statusEl.innerHTML=''; return; }

    statusEl.innerHTML = '<span style="color:var(--accent4)">⏳ Creating quizzes…</span>';
    const d = await safeFetch('/api/quiz/bulk-upload-grouped', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rows: clean })
    });
    if (!d) { statusEl.innerHTML = '<span style="color:var(--red)">❌ Upload failed.</span>'; return; }
    const sk = Array.isArray(d.skipped) ? d.skipped : [];
    const skHtml = sk.length
      ? `<div style="color:var(--accent4);margin-top:6px">⚠️ ${sk.length} row(s) skipped:<br>${sk.slice(0, 10).map(x => `Row ${x.row}: ${escHtml(x.reason)}`).join('<br>')}${sk.length > 10 ? '<br>…' : ''}</div>`
      : '';
    statusEl.innerHTML = `<span style="color:var(--accent3)">✅ Created ${d.created_quizzes} quiz(zes), ${d.created_questions} questions. Now click 🌐 Translate on each to generate its state's languages.</span>${skHtml}`;
    quizUploadFile = null;
    const qub = document.getElementById('quiz-upload-btn');
    if (qub) { qub.disabled = true; qub.style.opacity = '.35'; qub.style.cursor = 'not-allowed'; qub.style.boxShadow = ''; qub.style.transform = ''; }
    loadQuizList && loadQuizList();
    loadQuizManagerStats && loadQuizManagerStats();
  } catch (e) {
    statusEl.innerHTML = '<span style="color:var(--red)">❌ ' + (e.message || 'Upload failed') + '</span>';
  }
}

// ── Build individual quiz modal ───────────────────────────────────────────────
// Carry the landing-form values into the modal so nothing is entered twice.
function openQuizBuilderPrefilled() {
  const copy = (fromId, toId) => {
    const f = document.getElementById(fromId), t = document.getElementById(toId);
    if (f && t) t.value = f.value;
  };
  copy('qc-class', 'mqs-class');
  copy('qc-subject', 'mqs-subject');
  copy('qc-title', 'mqs-title');
  // Topic: the Curriculum tree's topics for this Class + Subject.
  mqsTopicRefresh((document.getElementById('qc-topic')?.value || '').trim());
  // Language dropdown options load async; copy the chosen value if present.
  const qLang = document.getElementById('qc-language');
  const mLang = document.getElementById('mqs-language');
  if (qLang && mLang && qLang.value) {
    // ensure the option exists in the modal select before selecting it
    if (![...mLang.options].some(o => o.value === qLang.value)) {
      mLang.add(new Option(qLang.options[qLang.selectedIndex]?.text || qLang.value, qLang.value));
    }
    mLang.value = qLang.value;
  }
  openModal('modal-quiz-single');
}
let mqsQuestions = [];

// ── Topic dropdown, fed by the Curriculum tree ──────────────────────────────
// Class + Subject (and the Target States, when any are picked) decide the
// list, so a quiz's topic always matches the tree. "＋ New topic…" adds it to
// the chosen states' trees (same as the AR upload form).
function _mqsStates() {
  const sel = document.getElementById('mqs-states');
  return sel ? [...sel.selectedOptions].map(o => o.value).filter(Boolean) : [];
}
function mqsTopicRefresh(keep) {
  if (typeof _topicOptions !== 'function') return Promise.resolve();
  return _topicOptions(document.getElementById('mqs-topic'),
    document.getElementById('mqs-class')?.value || '',
    document.getElementById('mqs-subject')?.value || '',
    _mqsStates(), keep);
}
async function mqsTopicAddNew() {
  const cls = document.getElementById('mqs-class')?.value || '';
  const subj = document.getElementById('mqs-subject')?.value || '';
  const states = _mqsStates();
  if (!states.length) {
    showToast('⚠ Pick the Target State(s) first — a new topic is added to those states\' curriculum trees');
    return mqsTopicRefresh('');
  }
  const name = (prompt(`New topic for ${cls} · ${subj}\nIt will be added to: ${states.join(', ')}`) || '').trim();
  if (!name) return mqsTopicRefresh('');
  const d = await safeFetch('/api/curriculum/topics', { method: 'POST',
    body: JSON.stringify({ states, class_name: cls, subject: subj, topic: name }) });
  if (d) {
    if (typeof _currLoaded !== 'undefined') _currLoaded = false;
    showToast(`✅ "${name}" added to ${(d.added || []).join(', ')}`);
  }
  return mqsTopicRefresh(d ? name : '');
}
document.addEventListener('DOMContentLoaded', () => {
  ['mqs-class', 'mqs-subject', 'mqs-states'].forEach(id =>
    document.getElementById(id)?.addEventListener('change', () => mqsTopicRefresh()));
  document.getElementById('mqs-topic')?.addEventListener('change', (e) => {
    if (e.target.value === '__new__') mqsTopicAddNew();
  });
});

// Question labels follow what's on screen: removing Q3 of 3 makes the next
// one Q3 again (stored slots keep their index; only the labels renumber).
function mqsRenumber() {
  const box = document.getElementById('mqs-questions-container');
  if (!box) return;
  let n = 0;
  box.querySelectorAll('.mqs-qnum').forEach(el => {
    n++;
    el.textContent = `Q${n}${el.dataset.suffix || ''}`;
  });
}
// Empty builder after a save, so the next quiz starts at Q1 with no leftovers.
function mqsResetQuestions() {
  mqsQuestions = [];
  const box = document.getElementById('mqs-questions-container');
  if (box) box.innerHTML = '';
  const ph = document.getElementById('mqs-q-placeholder');
  if (ph) ph.style.display = '';
}

// type: undefined / 'mcq' = normal question, 'picture' = pick the right
// picture, 'sequence' = put the steps in the right order.
function addQuizQuestion(type) {
  const container = document.getElementById('mqs-questions-container');
  const placeholder = document.getElementById('mqs-q-placeholder');
  if (placeholder) placeholder.style.display = 'none';

  const idx = mqsQuestions.length;
  const div = document.createElement('div');
  div.className = 'card';
  div.style.cssText = 'padding:14px;background:var(--bg3);border:1px solid var(--border2)';
  div.id = `mqs-q-${idx}`;
  if (type === 'picture' || type === 'sequence') {
    mqsQuestions.push(type === 'picture'
      ? { type, q:'', qimg:'', imgs:['','','',''], caps:['','','',''], ans:'A', expl:'' }
      : { type, q:'', items:['','',''], expl:'' });
    div.innerHTML = mqsRoundHtml(idx);
    container.appendChild(div);
    if (type === 'sequence') mqsRenderSeq(idx);
    mqsRenumber();
    return;
  }
  mqsQuestions.push({ q:'', a:'', b:'', c:'', d:'', ans:'A', expl:'' });
  div.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
      <div class="mqs-qnum" style="font-size:12px;font-weight:600;color:var(--text2)">Q${idx+1}</div>
      <button class="btn btn-r btn-sm" style="padding:3px 8px;font-size:11px" onclick="removeQuestion(${idx})">✕ Remove</button>
    </div>
    <div class="form-row"><label class="lbl">Question *</label>
      <textarea class="inp" style="height:60px;resize:vertical" placeholder="Enter question text..." onchange="mqsQuestions[${idx}].q=this.value">${mqsQuestions[idx].q}</textarea>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px">
      <div><label class="lbl">Option A *</label><input class="inp" placeholder="Option A" onchange="mqsQuestions[${idx}].a=this.value"></div>
      <div><label class="lbl">Option B *</label><input class="inp" placeholder="Option B" onchange="mqsQuestions[${idx}].b=this.value"></div>
      <div><label class="lbl">Option C *</label><input class="inp" placeholder="Option C" onchange="mqsQuestions[${idx}].c=this.value"></div>
      <div><label class="lbl">Option D *</label><input class="inp" placeholder="Option D" onchange="mqsQuestions[${idx}].d=this.value"></div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
      <div><label class="lbl">Correct Answer *</label>
        <select class="sel" onchange="mqsQuestions[${idx}].ans=this.value">
          <option value="A">A</option><option value="B">B</option>
          <option value="C">C</option><option value="D">D</option>
        </select>
      </div>
      <div><label class="lbl">Explanation (optional)</label>
        <input class="inp" placeholder="Brief explanation..." onchange="mqsQuestions[${idx}].expl=this.value">
      </div>
    </div>`;
  container.appendChild(div);
  mqsRenumber();
}

// ── Picture / sequence rounds ────────────────────────────────────────────────
function mqsRoundHtml(idx) {
  const q = mqsQuestions[idx];
  const head = `
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
      <div class="mqs-qnum" data-suffix=" · ${q.type === 'picture' ? '🖼️ Picture round' : '🔢 Sequence round'}" style="font-size:12px;font-weight:600;color:var(--text2)">Q${idx+1} · ${q.type === 'picture' ? '🖼️ Picture round' : '🔢 Sequence round'}</div>
      <button class="btn btn-r btn-sm" style="padding:3px 8px;font-size:11px" onclick="removeQuestion(${idx})">✕ Remove</button>
    </div>
    <div class="form-row"><label class="lbl">Question *</label>
      <textarea class="inp" style="height:60px;resize:vertical" placeholder="${q.type === 'picture' ? 'e.g. Which picture shows a mammal?' : 'e.g. Put the stages of the water cycle in order'}" onchange="mqsQuestions[${idx}].q=this.value"></textarea>
    </div>`;
  const expl = `<div class="form-row"><label class="lbl">Explanation (optional)</label>
      <input class="inp" placeholder="Brief explanation..." onchange="mqsQuestions[${idx}].expl=this.value"></div>`;
  if (q.type === 'sequence') {
    return head + `
    <label class="lbl">Steps in the RIGHT order * (3 to 6) — the app shuffles them for the student</label>
    <div id="mqs-seq-${idx}" style="margin-bottom:6px"></div>
    <button class="btn btn-s btn-sm" id="mqs-seq-add-${idx}" style="margin-bottom:10px" onclick="mqsSeqAdd(${idx})">+ Add step</button>` + expl;
  }
  const slot = (k, label) => `
    <label id="mqs-img-${idx}-${k}" style="display:flex;align-items:center;justify-content:center;height:96px;border:1px dashed var(--border2);border-radius:8px;cursor:pointer;background:var(--bg2) center/contain no-repeat;font-size:11px;color:var(--text2);margin-bottom:6px">
      <span>📷 ${label}</span>
      <input type="file" accept="image/png,image/jpeg,image/webp" style="display:none" onchange="mqsPickImage(${idx},'${k}',this)">
    </label>`;
  const opts = ['A','B','C','D'].map((L, i) => `
      <div><label class="lbl">Option ${L}${i < 2 ? ' *' : ''}</label>${slot(i, 'Choose picture (optional)')}
        <input class="inp" placeholder="Text answer, or caption for the picture" onchange="mqsQuestions[${idx}].caps[${i}]=this.value"></div>`).join('');
  return head + `
    <div class="form-row"><label class="lbl">Picture with the question (optional)</label>${slot('q', 'Choose picture')}</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px">${opts}</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
      <div><label class="lbl">Correct Answer *</label>
        <select class="sel" onchange="mqsQuestions[${idx}].ans=this.value">
          <option value="A">A</option><option value="B">B</option>
          <option value="C">C</option><option value="D">D</option>
        </select>
      </div>${expl.replace('class="form-row"', '')}
    </div>
    <div style="font-size:11px;color:var(--text2);margin-top:6px">Each option can be a picture, text, or both — fill at least 2 (empty ones are left out). The question picture is optional. Pictures are shrunk to 640 px before upload.</div>`;
}

function mqsRenderSeq(idx) {
  const q = mqsQuestions[idx], box = document.getElementById(`mqs-seq-${idx}`);
  if (!q || !box) return;
  box.innerHTML = q.items.map((it, i) => `
    <div style="display:flex;gap:6px;align-items:center;margin-bottom:6px">
      <span style="width:20px;font-size:12px;font-weight:700;color:var(--text2)">${i+1}.</span>
      <input class="inp" style="flex:1" placeholder="Step ${i+1}" value="${escHtml(it)}" onchange="mqsQuestions[${idx}].items[${i}]=this.value">
      <button class="btn btn-s btn-sm" style="padding:3px 7px;font-size:11px" title="Move up" ${i === 0 ? 'disabled' : ''} onclick="mqsSeqMove(${idx},${i},-1)">↑</button>
      <button class="btn btn-s btn-sm" style="padding:3px 7px;font-size:11px" title="Move down" ${i === q.items.length - 1 ? 'disabled' : ''} onclick="mqsSeqMove(${idx},${i},1)">↓</button>
      <button class="btn btn-r btn-sm" style="padding:3px 8px;font-size:11px" title="Remove step" ${q.items.length <= 3 ? 'disabled' : ''} onclick="mqsSeqRemove(${idx},${i})">✕</button>
    </div>`).join('');
  const add = document.getElementById(`mqs-seq-add-${idx}`);
  if (add) add.disabled = q.items.length >= 6;
}
function mqsSeqAdd(idx) {
  const q = mqsQuestions[idx];
  if (!q || q.items.length >= 6) return;
  q.items.push('');
  mqsRenderSeq(idx);
}
function mqsSeqMove(idx, i, d) {
  const q = mqsQuestions[idx], j = i + d;
  if (!q || j < 0 || j >= q.items.length) return;
  [q.items[i], q.items[j]] = [q.items[j], q.items[i]];
  mqsRenderSeq(idx);
}
function mqsSeqRemove(idx, i) {
  const q = mqsQuestions[idx];
  if (!q || q.items.length <= 3) return;
  q.items.splice(i, 1);
  mqsRenderSeq(idx);
}

// Shrink a picture to max `max` px on its longest side → JPEG blob.
function mqsShrinkImage(file, max) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * k));
      c.height = Math.max(1, Math.round(img.naturalHeight * k));
      const g = c.getContext('2d');
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob(b => b ? resolve(b) : reject(new Error('Could not read the picture')), 'image/jpeg', 0.82);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read the picture')); };
    img.src = url;
  });
}

async function mqsPickImage(idx, slot, input) {
  const f = input.files && input.files[0];
  const q = mqsQuestions[idx];
  input.value = '';
  if (!f || !q) return;
  const box = document.getElementById(`mqs-img-${idx}-${slot}`);
  const span = box && box.querySelector('span');
  if (span) span.textContent = '⏳ Uploading…';
  try {
    const blob = await mqsShrinkImage(f, 640);
    const fd = new FormData();
    fd.append('image', blob, 'picture.jpg');
    const r = await fetch('/api/quiz/image', { method: 'POST', headers: authHeaders(), body: fd });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.url) throw new Error(d.error || 'Picture upload failed');
    if (slot === 'q') q.qimg = d.url; else q.imgs[Number(slot)] = d.url;
    if (box) box.style.backgroundImage = `url("${d.url}")`;
    if (span) span.textContent = '';
  } catch (e) {
    if (span) span.textContent = '📷 Choose picture';
    showToast('❌ ' + (e.message || 'Picture upload failed'));
  }
}

// Builds the bulk-upload rows. Returns null (after a toast) if a round is incomplete.
function mqsBuildQuestions() {
  const letters = ['A', 'B', 'C', 'D'];
  const out = [];
  const all = mqsQuestions.filter(Boolean);
  for (let n = 0; n < all.length; n++) {
    const q = all[n];
    if (!q.type) {
      if (q.q && q.a && q.b && q.c && q.d) out.push({
        question_text: q.q, options: [q.a, q.b, q.c, q.d],
        correct_answer_index: Math.max(0, letters.indexOf(String(q.ans || 'A').trim().toUpperCase())),
        explanation: q.expl || '',
      });
      continue;
    }
    if (!String(q.q || '').trim()) { showToast(`Q${n+1}: enter the question`); return null; }
    if (q.type === 'sequence') {
      const items = q.items.map(x => String(x || '').trim()).filter(Boolean);
      if (items.length < 3) { showToast(`Q${n+1}: a sequence round needs at least 3 steps`); return null; }
      out.push({ type: 'sequence', question_text: q.q, options: items, correct_answer_index: 0, explanation: q.expl || '' });
      continue;
    }
    // An option counts when it has a picture OR text (or both). The question
    // picture stays optional.
    const has = i => !!q.imgs[i] || !!String(q.caps[i] || '').trim();
    const filled = [0, 1, 2, 3].filter(has);
    if (filled.length < 2) { showToast(`Q${n+1}: fill at least 2 options — a picture or text each`); return null; }
    const ai = letters.indexOf(String(q.ans || 'A').toUpperCase());
    if (!has(ai)) { showToast(`Q${n+1}: the correct answer (${letters[ai]}) is empty — add a picture or text`); return null; }
    out.push({
      type: 'picture', question_text: q.q,
      options: filled.map(i => String(q.caps[i] || '').trim()),
      option_images: filled.map(i => q.imgs[i] || ''), // '' = text-only option
      correct_answer_index: filled.indexOf(ai),
      ...(q.qimg ? { question_image: q.qimg } : {}),
      explanation: q.expl || '',
    });
  }
  return out;
}

function removeQuestion(idx) {
  const el = document.getElementById(`mqs-q-${idx}`);
  if (el) el.remove();
  mqsQuestions[idx] = null;
  mqsRenumber();
  const remaining = mqsQuestions.filter(Boolean);
  if (!remaining.length) {
    const ph = document.getElementById('mqs-q-placeholder');
    if (ph) ph.style.display = '';
  }
}

async function saveQuizDraft()          { await saveMqsQuiz('draft'); }
async function saveAndPublishQuiz()     { await saveMqsQuiz('live');  }
async function saveAndScheduleQuiz()   {
  // Create it live but ON HOLD, then pick when students see it
  const id = await saveMqsQuiz('live', { mode: 'hold' });
  if (id) { await loadQuizList(); openReleaseModal('quiz', id); }
}

async function saveMqsQuiz(desiredStatus, release) {
  const title   = document.getElementById('mqs-title').value.trim();
  const cls     = document.getElementById('mqs-class').value;
  const subject = document.getElementById('mqs-subject').value;
  const topic   = document.getElementById('mqs-topic').value.trim();
  const lang    = document.getElementById('mqs-language').value;

  if (!title) return showToast('Quiz title required');
  if (!cls || !subject) return showToast('Class and subject required');
  if (!topic || topic === '__new__') return showToast('Pick a topic from the Curriculum tree (or ＋ New topic…)');

  const questions = mqsBuildQuestions();
  if (!questions) return;
  if (!questions.length) return showToast('Add at least one question');

  const mqsStatesSel = document.getElementById('mqs-states');
  const targetStates = mqsStatesSel ? [...mqsStatesSel.selectedOptions].map(o => o.value).filter(Boolean) : [];

  try {
    const qRes = await fetch('/api/quiz', {
      method: 'POST', 
      // FIX 1: Merge authHeaders with the Content-Type label
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title, class_name: cls, subject, topic, language: lang,
        target_states: targetStates,
        go_live_immediately: desiredStatus === 'live',
        ...(release ? { release } : {})
      })
    });
    
    if (!qRes.ok) throw new Error((await qRes.json().catch(() => ({}))).error || 'Could not create the quiz');
    const quiz = await qRes.json();

    // Save all questions in one call (the old per-question route did not exist, so nothing was saved)
    const up = await fetch('/api/quiz/bulk-upload', {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        quiz_id: quiz.id,
        questions: questions.map((q, i) => ({ ...q, sort_order: i })),
      }),
    });
    const upData = await up.json().catch(() => ({}));
    if (!up.ok) {
      // Don't leave an empty quiz behind
      await fetch(`/api/quiz/${encodeURIComponent(quiz.id)}`, { method: 'DELETE', headers: authHeaders() }).catch(() => {});
      throw new Error(upData.error || 'The questions could not be saved, so the new quiz was archived');
    }

    showToast(`✅ Quiz saved as ${quiz.status === 'live' ? 'LIVE' : 'draft'} with ${upData.uploaded} question(s)` + (quiz.status === 'live' ? ' — use 📅 to control when students see it' : ''));
    closeModal('modal-quiz-single');
    mqsResetQuestions();
    loadQuizManagerStats();
    if (typeof loadQuizList === 'function') loadQuizList();
    return quiz.id;
  } catch(e) {
    showToast('❌ ' + (e.message || 'Could not save the quiz'));
  }
}

// ── Quiz Link Modal ───────────────────────────────────────────────────────────
let currentLinkNodeId = null;
let allQuizzesCache = [];

async function openQuizLinkModal(nodeId, topicName, className, subjectName) {
  currentLinkNodeId = nodeId;
  document.getElementById('quiz-link-node-info').textContent =
    `Linking quizzes to: ${topicName} › ${className} › ${subjectName}`;

  const listEl = document.getElementById('quiz-link-list');
  listEl.innerHTML = '<div style="color:var(--text2);text-align:center;padding:16px">Loading quizzes...</div>';

  // Language filter: value = code, so it matches "en" and older "English".
  const langSel = document.getElementById('quiz-link-lang-filter');
  while (langSel.options.length > 1) langSel.remove(1);
  INDIA_LANGUAGES.forEach(l => langSel.add(new Option(l, langCode(l))));
  langSel.value = '';

  openModal('modal-quiz-link');

  // Same rule as the Quick-Link dropdown: this State + Class, translations as
  // one entry, same topic first. Always fresh, so a quiz made a moment ago shows.
  const all = await _fetchAllQuizzes(true);
  allQuizzesCache = _quizzesForTopic(all, _currTopicCtx(nodeId));
  renderQuizLinkList(allQuizzesCache);
}

function filterQuizLinkList() {
  const lang = document.getElementById('quiz-link-lang-filter').value;
  const filtered = lang ? allQuizzesCache.filter(q => (q._langs || []).includes(lang)) : allQuizzesCache;
  renderQuizLinkList(filtered);
}

function renderQuizLinkList(quizzes) {
  const listEl = document.getElementById('quiz-link-list');
  const ctx = _currTopicCtx(currentLinkNodeId);
  if (!quizzes.length) {
    const lang = document.getElementById('quiz-link-lang-filter')?.value;
    listEl.innerHTML = `<div style="color:var(--text2);text-align:center;padding:16px">No ${escHtml(ctx.cls || '')} quizzes${lang ? ' in ' + escHtml(langLabel(lang)) : ''} for ${escHtml(ctx.stateName || 'this state')} yet.<br><span style="font-size:11px">Make one in Quiz Manager (or upload a sheet) with Class "${escHtml(ctx.cls || '')}" and State ${escHtml(ctx.stateName || '')} or All India.</span></div>`;
    return;
  }
  const tk = _currTopicKey(ctx.topic);
  const linked = new Set([...(document.getElementById(currentLinkNodeId)?.querySelectorAll('[data-quiz-id]') || [])].map(c => c.dataset.quizId));
  listEl.innerHTML = quizzes.map(q => {
    const isLinked = (q._ids || [q.id]).some(id => linked.has(id));
    const langs = q._langs || [];
    const langTxt = langs.length > 1 ? `${langs.length} languages (${langs.join(', ')})` : langLabel(langs[0] || q.language);
    return `
    <label class="checklist-item" style="cursor:pointer${isLinked ? ';opacity:.55' : ''}">
      <input type="checkbox" value="${q.id}" ${isLinked ? 'checked disabled title="Already linked"' : ''} style="accent-color:var(--accent);width:14px;height:14px">
      <div>
        <div style="font-weight:500;font-size:13px">${tk && _currTopicKey(q.topic) === tk ? '★ ' : ''}${escHtml(quizTitle(q))}${isLinked ? ' · linked' : ''}</div>
        <div style="font-size:11px;color:var(--text2)">${[q.class_name, q.subject, q.topic, langTxt].filter(Boolean).map(escHtml).join(' · ')} · ${q.question_count||0} Qs · ${quizStatusBadge(q.status)}</div>
      </div>
    </label>`;
  }).join('') + (tk ? '<div style="font-size:11px;color:var(--text3);padding:0 4px">★ = same topic · translations are one entry: linking it links every language</div>' : '');
}

async function saveQuizLinks() {
  const selected = [...document.querySelectorAll('#quiz-link-list input:checked:not(:disabled)')].map(el => el.value);
  if (!selected.length) return showToast('Select at least one quiz');

  // Persist each link to backend
  let saved = 0;
  for (const quizId of selected) {
    try {
      const r = await fetch('/api/curriculum/quiz-links', {
        method: 'POST', headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        // It now perfectly sends the dynamic text ID (like 'cnode-GJ-...')
        body: JSON.stringify({ node_id: currentLinkNodeId, quiz_id: quizId })
      });
      if (r.ok) saved++;
    } catch(e) { /* offline: still show in UI */ saved++; }
  }

  // Add chips to topic row
  const nodeDiv = document.getElementById(currentLinkNodeId);
  if (nodeDiv) {
    let chipsRow = nodeDiv.querySelector('.linked-quizzes-row');
    if (!chipsRow) {
      chipsRow = document.createElement('div');
      chipsRow.className = 'linked-quizzes-row';
      chipsRow.style.cssText = 'padding:4px 8px 4px 28px;display:flex;flex-wrap:wrap;gap:4px';
      nodeDiv.appendChild(chipsRow);
    }
    [...document.querySelectorAll('#quiz-link-list input:checked:not(:disabled)')].forEach(inp => {
      if (chipsRow.querySelector(`[data-quiz-id="${inp.value}"]`)) return;
      const labelEl = inp.closest('label');
      const title = labelEl?.querySelector('div:first-child')?.textContent?.trim() || 'Quiz';
      const chip = document.createElement('span');
      chip.className = 'quiz-link-chip'; chip.dataset.quizId = inp.value;
      chip.innerHTML = `🧩 ${escHtml(title)} <span style="opacity:.5;cursor:pointer;margin-left:4px" onclick="this.parentElement.remove();updateQuizBadge('${currentLinkNodeId}')">✕</span>`;
      chipsRow.appendChild(chip);
    });
    updateQuizBadge(currentLinkNodeId);
    currToggle(currentLinkNodeId, true);
  }

  showToast(`✅ ${saved} quiz(zes) linked — 💾 Save curriculum to apply it in the app`);
  closeModal('modal-quiz-link');
  refreshCurriculumSummary();
}

// ── Quiz Analytics ────────────────────────────────────────────────────────────
let quizCharts = {};

async function loadQuizAnalytics() {
  const state    = document.getElementById('qa-state')?.value || '';
  const district = document.getElementById('qa-district')?.value || '';
  const cls      = document.getElementById('qa-class')?.value || '';
  const subject  = document.getElementById('qa-subject')?.value || '';
  const lang     = document.getElementById('qa-language')?.value || '';
  const days     = document.getElementById('qa-days')?.value || 30;

  // Update label
  const parts = [];
  if (state) { const s = INDIA_STATES.find(x => x.code === state); if (s) parts.push(s.name); }
  if (district) parts.push(district);
  if (cls) parts.push(cls);
  if (subject) parts.push(subject);
  const labelEl = document.getElementById('qa-filter-label');
  if (labelEl) labelEl.textContent = `Showing: ${parts.length ? parts.join(' · ') : 'All India'} · Last ${days} days`;

  try {
    const params = new URLSearchParams({ days });
    if (state) params.append('state', state);
    if (district) params.append('district', district);
    if (cls) params.append('class_name', cls);
    if (subject) params.append('subject', subject);
    if (lang) params.append('language', lang);

    const src = document.getElementById('qa-source')?.value || 'full';
    if (src === 'full') params.append('source', 'full');
    const res = await fetch('/api/quiz/analytics?' + params, { headers: authHeaders() });
    if (!res.ok) throw new Error('Analytics API error');
    const data = await res.json();
    window._qaLast = { data, label: labelEl ? labelEl.textContent : '' }; // for 🖨️ PDF
    const srcEl = document.getElementById('qa-source-note');
    if (srcEl) srcEl.textContent = data.source === 'full'
      ? `Full numbers from the last 🔄 Refresh (${new Date(data.refreshed_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })})`
        + (data.kpi && data.kpi.unique_students == null ? ' · Unique students and completion need only State and Period filters' : '')
      : (src === 'full' ? 'Not refreshed yet — showing the latest 2,000 attempts' : 'Latest 2,000 attempts (live)');
    updateQuizKpis(data.kpi);
    renderQuizCharts(data);
    renderQuizTopTable(data.top_quizzes || []);
    renderQuizHardest(data.hardest);
  } catch(e) {
    updateQuizKpis({ total_attempts: 0, unique_students: 0, avg_score_pct: 0, completion_rate: 0 });
    ['chart-quiz-score-dist','chart-quiz-by-subject','chart-quiz-by-class','chart-quiz-by-state'].forEach(id => _chartEmpty(id, 'Could not load quiz analytics.'));
    document.getElementById('qa-top-table-body').innerHTML =
      '<tr><td colspan="9" style="text-align:center;color:#fca5a5;padding:16px">Could not load quiz analytics — please retry.</td></tr>';
  }
}

function updateQuizKpis(kpi) {
  if (!kpi) return;
  const n = v => (v == null ? '—' : parseInt(v).toLocaleString('en-IN'));
  document.getElementById('qa-total-attempts').textContent = n(kpi.total_attempts);
  document.getElementById('qa-unique-students').textContent = n(kpi.unique_students);
  document.getElementById('qa-avg-score').textContent = kpi.avg_score_pct ? kpi.avg_score_pct + '%' : '—';
  document.getElementById('qa-completion').textContent = kpi.completion_rate ? kpi.completion_rate + '%' : '—';
}

function renderQuizCharts(data) {
  ['chart-quiz-score-dist','chart-quiz-by-subject','chart-quiz-by-class','chart-quiz-by-state'].forEach(id => _chartFill(id));
  if (!data.score_distribution?.length) _chartEmpty('chart-quiz-score-dist', 'No quiz attempts yet.');
  if (!data.by_subject?.length) _chartEmpty('chart-quiz-by-subject', 'No quiz attempts yet.');
  if (!data.by_class?.length)   _chartEmpty('chart-quiz-by-class', 'No quiz attempts yet.');
  if (!data.by_state?.length)   _chartEmpty('chart-quiz-by-state', 'No quiz attempts yet.');
  // Score distribution
  if (data.score_distribution?.length) {
    const labels = data.score_distribution.map(r => r.bucket);
    const counts = data.score_distribution.map(r => parseInt(r.count));
    drawOrUpdateChart('chart-quiz-score-dist', 'bar', labels, [{ label:'Students', data: counts, backgroundColor: ['#6366f1','#10b981','#f59e0b','#06b6d4'] }]);
  }
  if (data.by_subject?.length) {
    const labels = data.by_subject.map(r => r.subject);
    const counts = data.by_subject.map(r => parseInt(r.attempts));
    drawOrUpdateChart('chart-quiz-by-subject', 'doughnut', labels, [{ data: counts, backgroundColor: ['#6366f1','#10b981','#f59e0b','#06b6d4','#ec4899','#8b5cf6','#14b8a6','#f97316'] }]);
  }
  if (data.by_class?.length) {
    const labels = data.by_class.map(r => r.class_name);
    const scores = data.by_class.map(r => parseFloat(r.avg_score));
    drawOrUpdateChart('chart-quiz-by-class', 'bar', labels, [{ label:'Avg Score %', data: scores, backgroundColor:'rgba(16,185,129,.6)', borderColor:'var(--accent3)', borderWidth:1 }]);
  }
  if (data.by_state?.length) {
    const labels = data.by_state.slice(0,12).map(r => r.state);
    const counts = data.by_state.slice(0,12).map(r => parseInt(r.attempts));
    drawOrUpdateChart('chart-quiz-by-state', 'bar', labels, [{ label:'Attempts', data: counts, backgroundColor:'rgba(99,102,241,.6)' }]);
  }
}


function renderQuizHardest(rows) {
  const box = document.getElementById('qa-hardest-body');
  if (!box) return;
  if (!rows) { box.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--text2);padding:14px">Shown with full numbers (after 🔄 Refresh)</td></tr>'; return; }
  if (!rows.length) { box.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--text2);padding:14px">No question has 5 or more answers yet</td></tr>'; return; }
  box.innerHTML = rows.map((h, i) => `<tr>
    <td>${i + 1}</td><td><strong>${escHtml(h.title || '')}</strong></td><td>${escHtml(h.class_name || '—')}</td><td>${escHtml(h.subject || '—')}</td>
    <td>${escHtml(String(h.question || '').replace(/^q/i, 'Q'))} ${h.text ? `<div style="font-size:11px;color:var(--text2)">${escHtml(h.text)}</div>` : ''}</td>
    <td>${Number(h.answers || 0).toLocaleString('en-IN')}</td>
    <td><strong style="color:${h.wrong_pct >= 60 ? '#f87171' : h.wrong_pct >= 40 ? '#fbbf24' : 'inherit'}">${h.wrong_pct}%</strong></td></tr>`).join('');
}

function renderQuizTopTable(quizzes) {
  const tbody = document.getElementById('qa-top-table-body');
  if (!tbody) return;
  if (!quizzes.length) { tbody.innerHTML = '<tr><td colspan="9" style="text-align:center;color:var(--text2);padding:16px">No data</td></tr>'; return; }
  tbody.innerHTML = quizzes.map(q => `
    <tr>
      <td><strong>${escHtml(quizTitle(q))}</strong></td>
      <td>${escHtml(q.class_name||'—')}</td><td>${escHtml(q.subject||'—')}</td>
      <td>${escHtml(q.topic||'—')}</td><td>${escHtml(String(q.language||'').split(',').map(s => langLabel(s.trim())).filter(Boolean).join(', ')||'—')}</td>
      <td>${quizStatusBadge(q.status)}</td>
      <td>${parseInt(q.attempts||0).toLocaleString('en-IN')}</td>
      <td>${(q.avg_score_pct ?? q.avg_score) ? (q.avg_score_pct ?? q.avg_score)+'%' : '—'}</td>
      <td>${q.completion_rate ? q.completion_rate+'%' : '—'}</td>
    </tr>
  `).join('');
}

function drawOrUpdateChart(canvasId, type, labels, datasets) {
  const ctx = document.getElementById(canvasId);
  if (!ctx) return;
  if (quizCharts[canvasId]) { quizCharts[canvasId].destroy(); }
  quizCharts[canvasId] = new Chart(ctx, {
    type,
    data: { labels, datasets },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { labels: { color: '#94a3b8', font: { family: 'DM Sans' } } } },
      scales: type !== 'doughnut' ? {
        x: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(30,45,74,.5)' } },
        y: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(30,45,74,.5)' } }
      } : {}
    }
  });
}

async function exportQuizAnalytics(format) {
  const fmt = format === 'csv' ? 'csv' : 'xlsx';
  try {
    // Same filters as the screen, so the file matches what is shown.
    const params = new URLSearchParams({ format: fmt, days: document.getElementById('qa-days')?.value || 30 });
    [['qa-state','state'],['qa-district','district'],['qa-class','class_name'],['qa-subject','subject'],['qa-language','language']]
      .forEach(([el, key]) => { const v = document.getElementById(el)?.value || ''; if (v) params.append(key, v); });
    const res = await fetch('/api/quiz/analytics/export?' + params, { headers: authHeaders() });
    if (res.ok) {
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `MITRA_Quiz_Analytics_${new Date().toISOString().slice(0,10)}.${fmt}`;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } else { showToast('Export failed — check backend'); }
  } catch(e) { showToast('Connect backend for analytics export'); }
}

// ── Utility ───────────────────────────────────────────────────────────────────
function escHtml(str) {
  if (!str) return '';
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
// Text with formulas (x², H₂O, $\frac{a}{b}$) drawn the way the app shows it; escaped.
function mmHtml(str) {
  return window.MitraMath ? MitraMath.html(str) : escHtml(str);
}
// Excel rows: shorthand typed in the sheet (x^2, H_2O, sqrt(, ->) becomes real
// characters in the question, the options A–F and the explanation.
function mmRow(r) {
  if (!window.MitraMath) return r;
  const out = { ...r };
  for (const k of ['question_text', 'Question', 'A', 'B', 'C', 'D', 'E', 'F', 'Explanation', 'explanation']) {
    if (typeof out[k] === 'string') out[k] = MitraMath.shorthand(out[k]);
  }
  return out;
}
// One CSV cell for downloads: quoted, and text starting with = + - @ (or a tab /
// carriage return) gets a leading ' so Excel shows it instead of running it (CWE-1236).
function csvCell(v) {
  let s = v == null ? '' : String(v);
  if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}
// For a value placed INSIDE an inline handler string — onclick="fn('...')":
// JS-escape (backslash, quote, newline) first, THEN HTML-escape, so a name like
// "Newton's Laws" can't break out of the quotes or inject markup.
function jsq(v) {
  return escHtml(String(v == null ? '' : v)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\r?\n/g, ' '));
}
// ------------------------------------------------------------------------------
// ── Boot: populate all dropdowns when page loads ──────────────────────────────
document.addEventListener('DOMContentLoaded', function() {
  populateAllLocationDropdowns();
  initCurriculumLangSelects();

  // Only fetch secure data when signed in (the key was wrong: 'token' is never set)
  if (localStorage.getItem('mitra_token')) {
      refreshArAssetList();
  }

});

// ═══════════════════════════════════════════════════════════════════
// legal-page.js — shows the PUBLISHED Privacy Policy / Terms of Service
// (Legal & Compliance → Policies) on /privacy-policy and /terms-of-service.
//
//   <script src="/legal-page.js" data-doc="privacy"></script>
//
// Until a version is published (or if the server can't be reached) the page
// keeps its built-in text. Language: ?lang=xx, else the browser language if
// that language is published, else English. Officer contacts always come
// live from /api/public/contact (Legal & Compliance → Officers).
// Text is inserted with textContent only, never as HTML.
// ═══════════════════════════════════════════════════════════════════
(function () {
  'use strict';
  var script = document.currentScript;
  var DOC = script && script.getAttribute('data-doc');
  if (DOC !== 'privacy' && DOC !== 'terms') return;

  var NAMES = {
    en: 'English', as: 'অসমীয়া', bn: 'বাংলা', brx: 'बड़ो', doi: 'डोगरी', gu: 'ગુજરાતી', hi: 'हिन्दी',
    kn: 'ಕನ್ನಡ', ks: 'کٲشُر', kok: 'कोंकणी', mai: 'मैथिली', ml: 'മലയാളം', mni: 'মৈতৈলোন্', mr: 'मराठी',
    ne: 'नेपाली', or: 'ଓଡ଼ିଆ', pa: 'ਪੰਜਾਬੀ', sa: 'संस्कृतम्', sat: 'ᱥᱟᱱᱛᱟᱲᱤ', sd: 'سنڌي', ta: 'தமிழ்',
    te: 'తెలుగు', ur: 'اردو',
  };
  var RTL = { ur: 1, ks: 1, sd: 1 };

  function el(tag, text, attrs) {
    var e = document.createElement(tag);
    if (text != null) e.textContent = text;
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }

  // "## " heading · "- " bullet · "- a | b | c" table row · other lines: paragraph
  function render(text) {
    var frag = document.createDocumentFragment();
    var lines = String(text || '').replace(/\r/g, '').split('\n');
    var i = 0;
    while (i < lines.length) {
      var line = lines[i];
      if (!line.trim()) { i++; continue; }
      var h = line.match(/^\s*##\s+(.*)$/);
      if (h) { frag.appendChild(el('h2', h[1].trim())); i++; continue; }
      if (/^\s*-\s+/.test(line)) {
        var items = [];
        while (i < lines.length && /^\s*-\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*-\s+/, '')); i++; }
        var isTable = items.length > 1 && items.every(function (x) { return x.indexOf(' | ') !== -1; });
        if (isTable) {
          var table = el('table');
          items.forEach(function (row, r) {
            var tr = el('tr');
            row.split(' | ').forEach(function (c) { tr.appendChild(el(r === 0 ? 'th' : 'td', c.trim())); });
            table.appendChild(tr);
          });
          frag.appendChild(table);
        } else {
          var ul = el('ul');
          items.forEach(function (x) { ul.appendChild(el('li', x)); });
          frag.appendChild(ul);
        }
        continue;
      }
      var p = el('p');
      var first = true;
      while (i < lines.length && lines[i].trim() && !/^\s*(##\s+|-\s+)/.test(lines[i])) {
        if (!first) p.appendChild(el('br'));
        p.appendChild(document.createTextNode(lines[i].trim()));
        first = false; i++;
      }
      frag.appendChild(p);
    }
    return frag;
  }

  function officerLine(label, o) {
    var p = el('p');
    p.appendChild(el('strong', label + ': '));
    if (!o) { p.appendChild(document.createTextNode('shown in the MITRA app under Profile → Grievance & Data Protection')); return p; }
    p.appendChild(document.createTextNode(o.name || ''));
    if (o.email) {
      p.appendChild(document.createTextNode(' · '));
      p.appendChild(el('a', o.email, { href: 'mailto:' + o.email }));
    }
    if (o.phone) p.appendChild(document.createTextNode(' · ' + o.phone));
    return p;
  }

  function wantedLang(published) {
    var q = (new URLSearchParams(location.search).get('lang') || '').toLowerCase();
    if (q && published.indexOf(q) !== -1) return q;
    var nav = String(navigator.language || 'en').toLowerCase().split('-')[0];
    return published.indexOf(nav) !== -1 ? nav : 'en';
  }

  function get(url) {
    return fetch(url).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }

  // Replace everything between <h1> and <footer> (built-in text, scripts excepted).
  function clearBody() {
    var h1 = document.querySelector('h1');
    var footer = document.querySelector('footer');
    if (!h1 || !footer) return null;
    var n = h1.nextSibling;
    while (n && n !== footer) {
      var next = n.nextSibling;
      if (!(n.nodeType === 1 && n.tagName === 'SCRIPT')) n.parentNode.removeChild(n);
      n = next;
    }
    var box = el('main', null, { id: 'published-policy' });
    footer.parentNode.insertBefore(box, footer);
    return box;
  }

  function show(pub, contact) {
    var box = document.getElementById('published-policy') || clearBody();
    if (!box) return;
    box.textContent = '';
    document.documentElement.setAttribute('lang', pub.lang);
    box.setAttribute('dir', RTL[pub.lang] ? 'rtl' : 'ltr');

    var meta = el('p', null, { class: 'policy-meta' });
    var date = pub.published_at ? new Date(pub.published_at).toLocaleDateString('en-IN', { dateStyle: 'long' }) : '';
    meta.appendChild(el('strong', 'Version ' + pub.version));
    if (date) meta.appendChild(document.createTextNode(' · published ' + date));
    if (pub.languages && pub.languages.length > 1) {
      meta.appendChild(document.createTextNode(' · '));
      var sel = el('select', null, { 'aria-label': 'Language' });
      pub.languages.forEach(function (l) {
        var o = el('option', NAMES[l] || l, { value: l });
        if (l === pub.lang) o.selected = true;
        sel.appendChild(o);
      });
      sel.addEventListener('change', function () {
        var u = new URL(location.href); u.searchParams.set('lang', sel.value);
        history.replaceState(null, '', u.toString());
        load(sel.value);
      });
      meta.appendChild(sel);
    }
    box.appendChild(meta);
    if (pub.external_url) {
      var ext = el('p', null, { class: 'warning' });
      ext.appendChild(document.createTextNode('Official copy: '));
      ext.appendChild(el('a', pub.external_url, { href: pub.external_url, target: '_blank', rel: 'noopener' }));
      box.appendChild(ext);
    }
    box.appendChild(render(pub.text));

    var c = el('div', null, { class: 'contact', id: 'contact' });
    c.appendChild(el('h2', DOC === 'privacy' ? 'Grievance Officer & Data Protection Officer' : 'Contact'));
    c.appendChild(officerLine('Grievance Officer', contact && contact.grievance_officer));
    if (DOC === 'privacy') c.appendChild(officerLine('Data Protection Officer', contact && contact.dpo));
    box.appendChild(c);

    // The footer's built-in "Privacy Policy v2.1" / "Terms of Service v2.0"
    // would contradict the published version: show the published one.
    var footer = document.querySelector('footer');
    if (footer) {
      var w = document.createTreeWalker(footer, NodeFilter.SHOW_TEXT);
      for (var n = w.nextNode(); n; n = w.nextNode()) {
        n.nodeValue = n.nodeValue.replace(/(Privacy Policy|Terms of Service) v[\d.]+/, '$1 version ' + pub.version);
      }
    }
  }

  var contactP = get('/api/public/contact');
  function load(lang) {
    var url = '/api/public/legal/' + DOC + (lang ? '?lang=' + encodeURIComponent(lang) : '');
    return Promise.all([get(url), contactP]).then(function (r) {
      var pub = r[0];
      if (!pub || !pub.text) return;            // not published / unreachable → keep the built-in page
      if (!lang) {
        var want = wantedLang(pub.languages || ['en']);
        if (want !== pub.lang) return load(want);
      }
      show(pub, r[1]);
    });
  }
  load(null);
})();
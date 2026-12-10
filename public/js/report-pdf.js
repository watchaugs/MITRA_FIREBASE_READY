// ═══════════════════════════════════════════════════════════════════════════
// public/js/report-pdf.js — PDF reports made in the browser (no server work).
//
// Opens a print-ready page and the browser's Print dialog: choose
// "Save as PDF". Three reports:
//   printReportPdf('monthly')  key numbers + top 10 of each table
//   printReportPdf('summary')  every table, as in the 16-sheet workbook
//   printQuizAnalyticsPdf()    the Quiz Analytics view as filtered on screen
// Monthly and Summary read the scope saved by the last 🔄 Refresh (the same
// data as the PPT and the XLSX).
// ═══════════════════════════════════════════════════════════════════════════
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtN = (v) => (typeof v === 'number' ? v.toLocaleString('en-IN') : esc(v == null || v === '' ? '—' : v));
  const brand = "'Schluber', Impact, 'Arial Narrow Bold', 'Arial Narrow', sans-serif";

  function shell(title, scope, sub, body) {
    const origin = location.origin;
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title)} — ${esc(scope)}</title>
<style>
@font-face{font-family:'Schluber';src:url('${origin}/fonts/Schluber.ttf') format('truetype');font-display:block}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:'DM Sans',Arial,sans-serif;color:#181717;font-size:11px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
@page{size:A4 portrait;margin:12mm 10mm 14mm}
.head{display:flex;align-items:center;gap:16px;background:#181717;color:#fff;padding:14px 18px;border-bottom:5px solid #FFC000}
.head .logo{background:#fff;border-radius:10px;padding:6px 10px}.head img{height:58px;display:block}
.head h1{font-family:${brand};font-weight:400;letter-spacing:1.5px;font-size:26px;line-height:1.05}
.head .sub{color:#d1d5db;font-size:11px;margin-top:4px}
.sec{margin-top:16px;page-break-inside:auto}
.sec h2{font-family:${brand};font-weight:400;letter-spacing:1px;font-size:17px;border-left:6px solid #FFC000;padding-left:8px;margin-bottom:8px}
.sec h3{font-size:11px;font-weight:800;letter-spacing:.5px;color:#92400e;text-transform:uppercase;margin:10px 0 5px}
.page{page-break-before:always}
.tiles{display:flex;gap:8px;flex-wrap:wrap}
.tile{flex:1;min-width:110px;background:#181717;color:#fff;border-radius:8px;padding:8px 10px;border-bottom:3px solid #FFC000}
.tile b{display:block;font-family:${brand};font-weight:400;font-size:20px;color:#FFC000;letter-spacing:1px}
.tile span{font-size:9.5px;color:#d1d5db}
.insight{background:#fffbeb;border-left:4px solid #FFC000;padding:6px 9px;margin:8px 0;font-size:10.5px}
table{width:100%;border-collapse:collapse;margin-top:2px}
th{background:#181717;color:#FFC000;text-align:left;font-size:9.5px;padding:5px 6px;letter-spacing:.3px}
td{padding:4px 6px;border-bottom:1px solid #eee;font-size:10px;vertical-align:top}
tr:nth-child(even) td{background:#fafafa}
td.num{text-align:right;white-space:nowrap}
.foot{margin-top:18px;font-size:8.5px;color:#6b7280;border-top:1px solid #e5e7eb;padding-top:6px}
.empty{color:#6b7280;font-style:italic;padding:4px 0}
</style></head><body>
<div class="head"><div class="logo"><img src="${origin}/img/watchaugs-logo.png" alt="WatchAugs"></div>
<div><h1>${esc(title)}</h1><div class="sub">${esc(scope)} · ${esc(sub)}</div></div></div>
${body}
<div class="foot">MITRA · WatchAugs Technologies Pvt. Ltd. · Aggregated, anonymised figures — no student's personal data. Generated ${esc(new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }))}.</div>
</body></html>`;
  }

  function openAndPrint(html) {
    const win = window.open('', '_blank', 'width=1000,height=900');
    if (!win) { if (typeof showToast === 'function') showToast('Allow pop-ups for this site to make the PDF'); return; }
    win.document.write(html);
    win.document.close();
    win.focus();
    const imgs = [...win.document.images];
    const fonts = win.document.fonts ? win.document.fonts.ready : Promise.resolve();
    const loaded = Promise.all(imgs.map(i => i.complete ? null : new Promise(ok => { i.onload = ok; i.onerror = ok; })));
    Promise.all([fonts, loaded]).then(() => setTimeout(() => win.print(), 250));
  }

  const tilesHtml = (tiles) => (tiles && tiles.length)
    ? `<div class="tiles">${tiles.map(t => `<div class="tile"><b>${esc(t[0])}</b><span>${esc(t[1])}</span></div>`).join('')}</div>` : '';
  const unitOf = (k) => (k.unit === 'pct' ? '%' : k.unit === 'min' ? ' min' : '');
  const kpiHtml = (kpis) => (kpis && kpis.length)
    ? `<table><tr><th>Measure</th><th style="text-align:right">Value</th><th>Target</th></tr>${kpis.map(k =>
        `<tr><td>${esc(k.label)}</td><td class="num">${fmtN(k.value)}${unitOf(k)}</td><td>${esc(k.target || '')}</td></tr>`).join('')}</table>` : '';
  function tableHtml(headers, rows, limit) {
    const list = (rows || []).slice(0, limit || undefined);
    if (!list.length) return '<div class="empty">No data in this period.</div>';
    const more = limit && rows.length > limit ? `<div class="empty">Top ${limit} of ${rows.length} shown — the Summary PDF has all.</div>` : '';
    return `<table><tr>${headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr>${list.map(r =>
      `<tr>${headers.map((_, i) => `<td class="${typeof r[i] === 'number' ? 'num' : ''}">${fmtN(r[i])}</td>`).join('')}</tr>`).join('')}</table>${more}`;
  }

  // Sections and table columns follow lib/summary_report.js.
  const SECTIONS = [
    ['govt_kpi', 'Government KPI Summary', d => kpiHtml(d.kpis)],
    ['reach', 'Reach & Engagement', (d, L) => kpiHtml(d.kpis)
      + '<h3>Gender split</h3>' + tableHtml(['#', 'Gender', 'Students', '% of Total', 'Sessions', 'Avg Session Min'], d.gender, L)
      + '<h3>Mobile owner split</h3>' + tableHtml(['#', 'Mobile Owner', 'Students', '% of Total', 'Sessions', 'Avg Session Min'], d.owner, L)
      + '<h3>Class-wise engagement</h3>' + tableHtml(['#', 'Class', 'Students', 'Sessions', 'Avg Session Min', 'AR Completion %'], d.classwise, L)],
    ['learning', 'Learning Outcomes', (d, L) => kpiHtml(d.kpis)
      + '<h3>Subject-wise</h3>' + tableHtml(['#', 'Subject', 'Attempts', 'Avg Score %', 'Completed', 'Completion %'], d.subject, L)],
    ['sessions', 'Sessions & Behaviour', (d, L) => kpiHtml(d.kpis)
      + '<h3>Session duration</h3>' + tableHtml(['#', 'Duration Band', 'Sessions', '% of Total'], d.distribution, L)
      + '<h3>AR tiers</h3>' + tableHtml(['#', 'AR Tier', 'Sessions', '% Share', 'Avg Duration Min', 'Completion %'], d.ar_tier, L)],
    ['devices', 'Devices & Connectivity', (d, L) => kpiHtml(d.overview)
      + '<h3>Network type</h3>' + tableHtml(['#', 'Network Type', 'Sessions', '% of Total'], d.network, L)],
    ['language', 'Language & Accessibility', (d, L) => tableHtml(['#', 'Language', 'Sessions', '% of Total'], d.usage, L)
      + '<h3>Accessibility features</h3>' + kpiHtml(d.features)],
    ['curriculum_ar', 'Curriculum & AR Content', (d, L) => tableHtml(['#', 'Class', 'Subject', 'Topic', 'AR Tier', 'Status', 'Launches', 'Unique', 'Avg Dwell', 'Completion %', 'Replay %', 'Pre %', 'Post %'], d.modules, L)],
    ['quiz', 'Quiz Performance', (d, L) => kpiHtml(d.kpis)
      + '<h3>Quiz bank</h3>' + tableHtml(['#', 'Class', 'Subject', 'Quiz Title', "Bloom's", 'Board', 'Questions', 'Attempts', 'Avg Score %', 'Completions', 'Abandoned'], d.bank, L)
      + '<h3>Hardest questions (top 10 by % answered wrong)</h3>' + tableHtml(['#', 'Class', 'Subject', 'Quiz', 'Question', 'Question Text', 'Answers', '% Wrong'], d.hard)],
    ['notifications', 'Notifications', (d, L) => tableHtml(['#', 'Type', 'Target Class', 'Sent', 'Delivered', 'Opened', 'Clicked', 'Opt-Outs'], d.campaigns, L)],
    ['feedback', 'Feedback & NPS', d => kpiHtml(d.kpis)],
    ['advertising', 'Advertising', (d, L) => tableHtml(['#', 'Campaign', 'Type', 'Impressions', 'Reach', 'Clicks', 'CTR %', 'Avg View Sec', 'Completion %', 'Compliance'], d.campaigns, L)],
    ['districts', 'District Drilldown', (d, L) => tableHtml(['#', 'State', 'District', 'Area', 'Aspirational', 'Active Users', 'Quiz Attempts', 'Avg Quiz %', 'AR Sessions', 'AR Completion %', 'Schools'], d.rows, L)],
  ];

  window.printReportPdf = async function (kind) {
    const scope = (document.getElementById('exp-scope')?.value || '').trim() || 'All India';
    if (typeof showToast === 'function') showToast('⏳ Preparing the ' + (kind === 'monthly' ? 'Monthly' : 'Summary') + ' PDF for ' + scope + '…');
    let p;
    try {
      const res = await fetch('/api/analytics/report.json?scope=' + encodeURIComponent(scope), { headers: authHeaders() });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'failed');
      p = await res.json();
    } catch (e) { if (typeof showToast === 'function') showToast('❌ ' + (e.message || 'Report failed')); return; }
    const data = p.data || {};
    if (!Object.keys(data).length) { if (typeof showToast === 'function') showToast('No report yet — press 🔄 Refresh on Analytics first'); return; }
    const limit = kind === 'monthly' ? 10 : 0;
    const gen = p.generated ? new Date(p.generated) : new Date();
    const month = gen.toLocaleString('en-IN', { month: 'long', year: 'numeric' });
    const body = SECTIONS.map(([key, title, fn], i) => {
      const d = data[key] || {};
      return `<div class="sec${i && kind !== 'monthly' ? ' page' : ''}"><h2>${esc(title)}</h2>${tilesHtml(d.tiles)}${d.insight ? `<div class="insight">${esc(d.insight)}</div>` : ''}${fn(d, limit)}</div>`;
    }).join('');
    openAndPrint(shell(kind === 'monthly' ? 'MONTHLY REPORT' : 'SUMMARY REPORT', scope,
      `${month} · data as of the last Refresh, ${gen.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}`, body));
  };

  window.printQuizAnalyticsPdf = function () {
    const last = window._qaLast;
    if (!last || !last.data) { if (typeof showToast === 'function') showToast('Apply the filters first'); return; }
    const d = last.data;
    const k = d.kpi || {};
    const n = (v) => (v == null ? '—' : Number(v).toLocaleString('en-IN'));
    const pc = (v) => (v == null || v === 0 ? '—' : v + '%');
    const tiles = [[n(k.total_attempts), 'Total attempts'], [n(k.unique_students), 'Unique students'], [pc(k.avg_score_pct), 'Avg score'], [pc(k.completion_rate), 'Completion rate']];
    const langs = (q) => String(q.language || '').split(',').map(s => (typeof langLabel === 'function' ? langLabel(s.trim()) : s.trim())).filter(Boolean).join(', ');
    const src = d.source === 'full'
      ? 'Full numbers from the last Refresh, ' + new Date(d.refreshed_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
      : 'Latest 2,000 attempts (live)';
    const body = `<div class="sec">${tilesHtml(tiles)}<div class="insight">${esc(last.label)} · ${esc(src)}</div></div>
      <div class="sec"><h2>Top quizzes</h2>${tableHtml(['Quiz', 'Class', 'Subject', 'Topic', 'Languages', 'Attempts', 'Avg Score %'],
        (d.top_quizzes || []).map(q => [q.title_en || q.title, q.class_name || '', q.subject || '', q.topic || '', langs(q), q.attempts, q.avg_score_pct]))}</div>
      <div class="sec"><h2>Hardest questions</h2>${d.hardest ? tableHtml(['#', 'Quiz', 'Class', 'Subject', 'Question', 'Question Text', 'Answers', '% Wrong'],
        d.hardest.map((h, i) => [i + 1, h.title, h.class_name, h.subject, String(h.question || '').replace(/^q/i, 'Q'), h.text, h.answers, h.wrong_pct])) : '<div class="empty">Shown with full numbers (after 🔄 Refresh).</div>'}</div>
      <div class="sec"><h2>Score distribution</h2>${tableHtml(['Score band', 'Attempts'], (d.score_distribution || []).map(r => [r.bucket, r.count]))}</div>
      <div class="sec"><h2>By subject</h2>${tableHtml(['Subject', 'Attempts', 'Avg Score %', 'Pass Rate %'], (d.by_subject || []).map(r => [r.subject, r.attempts, r.avg_score, r.pass_rate]))}</div>
      <div class="sec"><h2>By class</h2>${tableHtml(['Class', 'Attempts', 'Avg Score %', 'Pass Rate %'], (d.by_class || []).map(r => [r.class_name, r.attempts, r.avg_score, r.pass_rate]))}</div>
      <div class="sec"><h2>By state</h2>${tableHtml(['State', 'Attempts', 'Avg Score %', 'Pass Rate %'], (d.by_state || []).map(r => [r.state, r.attempts, r.avg_score, r.pass_rate]))}</div>`;
    openAndPrint(shell('QUIZ ANALYTICS', 'MITRA', new Date().toLocaleDateString('en-IN', { dateStyle: 'medium' }), body));
  };
})();
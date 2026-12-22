/* ClauseCheck business module: AI-assisted contract and clause risk review (local-first, BYOK).
   Flow: paste or import contract text (.txt) -> clause extraction -> risk classification
   (High/Medium/Low) with basic highlighting -> plain-language explanations (Pro, BYOK AI) ->
   suggested negotiation language (Pro) -> export the review report (Pro).
   Free: clause extraction + basic risk highlighting, 3 reviews per week (soft limit).
   Pro: unlimited reviews + plain-language explanations + negotiation suggestions + export.
   ClauseCheck reviews contracts only; it does not generate contracts and does not review general
   documents. It is not a law firm, does not provide legal advice, and is not a substitute for review
   by a qualified attorney. v1 excludes .docx/.pdf import (v2), cloud storage, and subscriptions. */

export const MODULE = {
  id: 'clausecheck',
  title: 'Review',
  order: 70,
  async init(ctx) {
    const api = makeClauseCheck(ctx.config, ctx);
    ctx.clausecheck = api;
    return api;
  },
  render(el) { el.__api.render(el); }
};

export function makeClauseCheck(config, ctx) {
  const aiLimit = (ctx && ctx.limit) || null;
  const maxAI = (aiLimit && aiLimit.max) || 3;
  const isPro = () => Boolean(ctx && ctx.pro && ctx.pro.isPro && ctx.pro.isPro());
  const CAPTION = 'AI review is informational only and may miss risks. Not legal advice. Have a qualified attorney review before signing.';
  const SCOPE = 'ClauseCheck is an AI-assisted contract review tool. It reviews contracts and clauses only; it does not generate contracts and does not review general documents. It is not a law firm, does not provide legal advice, and is not a substitute for review by a qualified attorney.';
  const MAX_CHARS = 60000;

  /* ---------- local clause splitting + risk classification (no AI, on-device) ---------- */
  const HIGH = [
    'indemnif', 'limitation of liability', 'liability cap', 'waive', 'injunction', 'injunctive relief',
    'non-compete', 'noncompete', 'non-solicitation', 'non solicitation', 'unilateral', 'unilaterally',
    'amend at any time', 'auto-renew', 'automatic renewal', 'perpetual', 'irrevocable',
    'governing law', 'exclusive jurisdiction', 'jury trial', 'waiver of', 'liquidated damages',
    'penalty', 'pay no more than', 'survive termination', 'entire agreement', 'no oral modification'
  ];
  const MEDIUM = [
    'termination for convenience', 'cure period', 'force majeure', 'confidential', 'intellectual property',
    'ownership of', 'payment terms', 'late fee', 'interest', 'assignment', 'audit right',
    'cap of', 'liability shall not', 'exclusiv', 'material breach', 'termination notice',
    'data protection', 'cross-border', 'third-party beneficiary'
  ];
  const LOW = [
    'definitions', 'notices', 'counterparts', 'severability', 'amendments in writing', 'headings',
    'interpretation', 'waiver', 'no agency', 'governing language', 'entire agreement in writing'
  ];

  function classify(text) {
    const t = ' ' + String(text || '').toLowerCase() + ' ';
    let risk = 'Low';
    const hits = [];
    for (const k of HIGH) if (t.includes(k)) { risk = 'High'; hits.push(k); }
    for (const k of MEDIUM) if (t.includes(k)) { if (risk !== 'High') risk = 'Medium'; hits.push(k); }
    for (const k of LOW) if (t.includes(k) && risk === 'Low') hits.push(k);
    return { risk, hits: hits.slice(0, 6) };
  }

  function splitClauses(text) {
    const src = String(text || '').replace(/\r\n?/g, '\n').trim();
    if (!src) return [];
    // Split on numbering ("1.", "1)", "Section 2", "ARTICLE 3") or blank lines.
    const parts = src.split(/(?:\n\s*){2,}|\n(?=\s*(?:section|article|clause|paragraph)\s+\d|\s*\d{1,3}[\.\)]\s)/i);
    const out = [];
    for (const p of parts) {
      const t = p.trim();
      if (!t) continue;
      if (t.length < 40 && out.length) { out[out.length - 1].text += ' ' + t; continue; }
      out.push({ text: t.slice(0, 1200) });
    }
        return out.slice(0, 120).map((c) => {
      const cls = classify(c.text);
      // Classify once and read the result explicitly: passing { risk: c.risk } into
      // Object.assign would evaluate c.risk before the assign ran and overwrite it with undefined.
      return { text: c.text, risk: cls.risk, hits: cls.hits };
    });
  }

  /* ---------- DB ---------- */
  async function listDocs() {
    return (await ctx.db.getAll('docs')).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }
  async function listReviews(docId) {
    return (await ctx.db.getAll('reviews'))
      .filter((r) => r.docId === docId)
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }
  async function addDoc(title, text) {
    const id = await ctx.db.add('docs', { id: 'doc-' + Date.now(), title: title || 'Contract ' + new Date().toISOString().slice(0, 10), text, ts: Date.now(), createdAt: new Date().toISOString() });
    return { ok: true, id };
  }
  async function removeDoc(id) {
    await ctx.db.remove('docs', id);
    return { ok: true };
  }
  async function addReview(docId, clauses, meta) {
    const id = await ctx.db.add('reviews', { id: 'rev-' + Date.now(), docId, clauses, createdAt: new Date().toISOString(), source: meta || 'local' });
    return { ok: true, id };
  }

  /* ---------- review ---------- */
  async function runReview(opts) {
    opts = opts || {};
    const text = opts.text || '';
    if (String(text).trim().length < 200) return { ok: false, error: 'Paste at least a short contract section (200 characters) to review.' };
    if (!isPro() && aiLimit && aiLimit.remaining() === 0) {
      return { ok: false, error: 'Weekly limit reached (' + maxAI + ' reviews per week on the free plan). Pro removes the limit.' };
    }
    const clauses = splitClauses(text);
    if (!clauses.length) return { ok: false, error: 'No clauses found in the text. v1 reviews plain-text contracts; .docx and .pdf import arrive in v2.' };
    const review = { local: true, ai: false, clauses };
    const apiKey = (ctx.settings && ctx.settings.getKey()) || '';
    if (isPro() && apiKey) {
      const r = await ctx.gemini.extract(text.slice(0, MAX_CHARS), { apiKey, provider: 'gemini' });
      if (r.ok && r.data && r.data.clauses && r.data.clauses.length) {
        // Merge AI explanations / suggestions onto the locally split clauses.
        const aiClauses = r.data.clauses.map((c) => ({
          text: String(c.text || '').slice(0, 1200),
          risk: c.risk === 'High' || c.risk === 'Medium' || c.risk === 'Low' ? c.risk : 'Low',
          explain: String(c.explain || c.explanation || ''),
          suggestion: String(c.suggestion || '')
        }));
        review.ai = true;
        review.clauses = aiClauses;
      }
    } else if (isPro() && !apiKey) {
      review.note = 'Add your own Gemini key in Settings to get plain-language explanations and negotiation suggestions.';
    }
    if (!isPro()) {
      review.note = 'Free review: extraction and basic risk highlighting only. Pro adds plain-language explanations, negotiation suggestions, and export.';
    }
    if (!isPro() && aiLimit) aiLimit.recordUsage();
    return { ok: true, review };
  }

  /* ---------- export (Pro) ---------- */
  function download(filename, text) {
    const blob = new Blob([text], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
  function reportText(title, clauses, ai) {
    const lines = ['# ClauseCheck review report', '', '**Contract:** ' + (title || '') + '', '**Source:** ' + (ai ? 'AI-assisted review (your own Gemini key)' : 'Local risk scan') + '', '', '> ' + CAPTION, '', '## Clauses', ''];
    (clauses || []).forEach((c, i) => {
      lines.push('### ' + (i + 1) + '. [' + c.risk + ']');
      lines.push('');
      lines.push('>' + c.text);
      if (c.explain) { lines.push('', '**What it means:** ' + c.explain); }
      if (c.suggestion) { lines.push('**Suggested negotiation language:** ' + c.suggestion); }
      lines.push('');
    });
    return lines.join('\n');
  }
  async function exportReport(title, clauses, ai, format) {
    if (!isPro()) return { ok: false, error: 'Export is a Pro feature. Upgrade to Pro to export your review reports.' };
    const body = reportText(title, clauses, ai);
    const ext = format === 'txt' ? 'txt' : 'md';
    download('clausecheck-review.' + ext, body);
    return { ok: true, file: 'clausecheck-review.' + ext };
  }
  function printReport(title, clauses, ai) {
    const w = window.open('', '_blank');
    if (!w) return { ok: false, error: 'Pop-up blocked. Allow pop-ups to print the report.' };
    const rows = (clauses || []).map((c) =>
      '<h3>[' + c.risk + ']</h3><p>' + c.text + '</p>' + (c.explain ? '<p><b>What it means:</b> ' + c.explain + '</p>' : '') + (c.suggestion ? '<p><b>Suggested language:</b> ' + c.suggestion + '</p>' : '')).join('');
    w.document.write('<html><head><title>ClauseCheck review</title><style>body{font-family:sans-serif;max-width:820px;margin:24px;line-height:1.5}</style></head><body><h1>' + title + '</h1><p><em>' + CAPTION + '</em></p>' + rows + '</body></html>');
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 250);
    return { ok: true };
  }

  /* ---------- UI ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  const RISK_CLS = { High: 'risk-high', Medium: 'risk-med', Low: 'risk-low' };

  function reviewSummaryHtml(review) {
    const counts = { High: 0, Medium: 0, Low: 0 };
    (review.clauses || []).forEach((c) => { counts[c.risk] = (counts[c.risk] || 0) + 1; });
    return '<p><b>' + (review.clauses || []).length + ' clauses</b> — High ' + counts.High + ', Medium ' + counts.Medium + ', Low ' + counts.Low + '.' +
      (review.note ? '<br><span class="muted small">' + esc(review.note) + '</span>' : '') + '</p>';
  }

  async function render(el) {
    const api = el.__api;
    const docs = await listDocs();
    const current = docs[0];
    const left = aiLimit ? aiLimit.remaining() : maxAI;
    const latest = current ? (await listReviews(current.id))[0] : null;

    const docRows = docs.map((d) =>
      '<div class="item"><b>' + esc(d.title) + '</b> <span class="muted small">' + esc(d.text.length) + ' chars · ' + esc(String(d.createdAt).slice(0, 10)) + '</span>' +
      '<span class="grow"></span><button class="ghost" data-del="' + esc(d.id) + '">Delete</button></div>').join('');
    const clRows = latest ? latest.clauses.map((c) =>
      '<div class="item ' + (RISK_CLS[c.risk] || '') + '"><span class="badge">' + c.risk + '</span> <span class="small">' + esc(c.text.slice(0, 420)) + (c.text.length > 420 ? '…' : '') + '</span>' +
      (c.explain ? '<p class="muted small"><b>What it means:</b> ' + esc(c.explain) + '</p>' : '') +
      (c.suggestion ? '<p class="muted small"><b>Suggested language:</b> ' + esc(c.suggestion) + '<button class="ghost" data-copy="' + esc(c.suggestion) + '">Copy</button></p>' : '') +
      '</div>').join('') : '';

    el.innerHTML =
      '<div class="panel"><h2>Contract text</h2>' +
      '<div class="row"><input type="file" data-x="file" accept=".txt,.md,.text,text/plain" /><input data-x="title" placeholder="Contract title" style="flex:1" /></div>' +
      '<label><span>Paste contract text here (v1 reads plain text; .docx and .pdf arrive in v2)</span><textarea data-x="text" rows="10" placeholder="Paste the contract or clause text to review…"></textarea></label>' +
      '<div class="row"><button class="primary" data-x="save">Save &amp; review</button></div>' +
      '<p class="muted small" data-x="notice"></p></div>' +
      '<div class="panel"><h2>AI review</h2>' +
      '<p class="muted small">' + (isPro() ? 'Pro: unlimited reviews with plain-language explanations and negotiation suggestions.' : 'Free: extraction and basic risk highlighting, ' + left + ' of ' + maxAI + ' reviews left this week.') + ' Use your own Gemini key; it is held only for the session.</p>' +
      '<div class="row"><button class="ghost" data-x="ai">Run AI review (Pro)</button></div>' +
      '<div data-x="aiout" class="small"></div>' +
      '<p class="muted small">' + CAPTION + ' ' + SCOPE + '</p></div>' +
      '<div class="panel"><h2>Review results</h2><div class="list" data-x="clauses">' + (clRows || '<p class="muted">Save a contract and run a review to see clause-level risk flags.</p>') + '</div>' +
      (latest ? '<div class="row"><button class="ghost" data-x="exp">Export report (Pro)</button><button class="ghost" data-x="print">Print to PDF (Pro)</button></div>' : '') +
      '<p class="muted small" data-x="expmsg"></p></div>' +
      '<div class="panel"><h2>Your contracts</h2><div class="list" data-x="docs">' + (docRows || '<p class="muted">No contracts saved yet.</p>') + '</div></div>';

    const q = (x) => el.querySelector('[data-x="' + x + '"]');
    const qqa = (x) => el.querySelector('[data-x="' + x + '"]');

    function runLocalAndStore(text, docId) {
      return runReview({ text }).then((r) => {
        if (!r.ok) return r;
        return addReview(docId, r.review.clauses, r.review.ai ? 'ai' : 'local').then(() => r);
      });
    }

    q('save').addEventListener('click', async () => {
      const text = q('text').value;
      if (!text.trim()) { q('notice').textContent = 'Paste contract text or choose a .txt file first.'; return; }
      const title = q('title').value.trim() || ('Contract ' + new Date().toISOString().slice(0, 10));
      const s = await addDoc(title, String(text).slice(0, MAX_CHARS));
      if (!s.ok) { q('notice').textContent = 'Could not save the contract.'; return; }
      // "Save & review": save the contract, then run the review and show the results.
      const r = await runLocalAndStore(text, s.id);
      await render(el);
      const box = q('aiout');
      if (r.ok) {
        box.innerHTML = reviewSummaryHtml(r.review);
        q('notice').textContent = 'Contract saved and reviewed.';
      } else {
        box.innerHTML = '<p class="muted small">' + esc(r.error || 'Review failed.') + '</p>';
        q('notice').textContent = 'Contract saved. ' + (r.error || '');
      }
    });
    q('file').addEventListener('change', async () => {
      const f = q('file').files && q('file').files[0];
      if (!f) return;
      const text = await f.text();
      q('text').value = text.slice(0, MAX_CHARS);
      if (!q('title').value) q('title').value = f.name.replace(/\.[^.]+$/, '');
    });
    q('ai').addEventListener('click', async () => {
      const text = q('text').value;
      if (!String(text).trim()) { q('aiout').innerHTML = '<p class="muted small">Paste contract text or choose a .txt file first.</p>'; return; }
      const normalized = String(text).slice(0, MAX_CHARS);
      // Attach the review to a real contract record, even when the user never clicked
      // "Save & review" first: otherwise the results panel finds nothing to display.
      let docId = (current && current.text === normalized) ? current.id : null;
      if (!docId) {
        const title = q('title').value.trim() || ('Contract ' + new Date().toISOString().slice(0, 10));
        const s = await addDoc(title, normalized);
        docId = s.ok ? s.id : ('doc-' + Date.now());
      }
      const r = await runLocalAndStore(text, docId);
      await render(el);
      const box = q('aiout');
      if (!r.ok) { box.innerHTML = '<p class="muted small">' + esc(r.error || 'Review failed.') + '</p>'; return; }
      box.innerHTML = reviewSummaryHtml(r.review);
    });
    el.querySelectorAll('[data-del]').forEach((b) => {
      b.addEventListener('click', async () => { await api.removeDoc(b.dataset.del); await render(el); });
    });
    if (q('exp')) q('exp').addEventListener('click', async () => {
      const r = await api.exportReport(current ? current.title : '', latest ? latest.clauses : [], Boolean(latest && latest.source === 'ai'), 'md');
      q('expmsg').textContent = r.ok ? 'Exported ' + r.file + ' (opens in Word). Use Print for PDF.' : r.error;
    });
    if (q('print')) q('print').addEventListener('click', async () => {
      const r = api.printReport(current ? current.title : '', latest ? latest.clauses : [], Boolean(latest && latest.source === 'ai'));
      q('expmsg').textContent = r.ok ? 'Opened a print view - choose "Save as PDF".' : r.error;
    });
    el.querySelectorAll('[data-copy]').forEach((b) => {
      b.addEventListener('click', () => {
        try { navigator.clipboard.writeText(b.dataset.copy); } catch (e) {}
        b.textContent = 'Copied';
      });
    });
  }

  return { splitClauses, classify, runReview, listDocs, listReviews, addDoc, removeDoc, addReview, exportReport, printReport, render };
}

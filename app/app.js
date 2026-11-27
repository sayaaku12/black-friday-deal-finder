// Black Friday Deal Finder — rendering, search, filters and sorting.
// Data lives in deals.js (a checked snapshot, no network at runtime).
// All row text is set through textContent / DOM APIs, never innerHTML with
// user input, so a hostile search string cannot inject markup.

import { DEALS } from './deals.js';

const byId = (id) => document.getElementById(id);

const state = { q: '', category: 'all', store: 'all', minPct: 0, sort: 'pct' };

// One derived number per deal, computed once: dollars saved, rounded to cents.
for (const d of DEALS) d.saving = Math.round((d.usual - d.sale) * 100) / 100;

const SORTS = {
  pct: (a, b) => b.pct - a.pct || b.saving - a.saving,
  saving: (a, b) => b.saving - a.saving || b.pct - a.pct,
  low: (a, b) => a.sale - b.sale || b.pct - a.pct,
  high: (a, b) => b.sale - a.sale || b.pct - a.pct,
};

function money(n) {
  return '$' + (Number.isInteger(n) ? String(n) : n.toFixed(2));
}

function uniqueSorted(values) {
  return [...new Set(values)].sort((a, b) => a.localeCompare(b));
}

function fillSelect(select, values) {
  for (const v of values) {
    const opt = document.createElement('option');
    opt.value = v;
    opt.textContent = v;
    select.appendChild(opt);
  }
}

function matches(d) {
  if (state.category !== 'all' && d.category !== state.category) return false;
  if (state.store !== 'all' && d.store !== state.store) return false;
  if (d.pct < state.minPct) return false;
  if (state.q) {
    const hay = [d.product, d.store, d.category, d.verdict, d.reason, d.notes]
      .join(' ')
      .toLowerCase();
    if (!hay.includes(state.q)) return false;
  }
  return true;
}

function verdictClass(verdict) {
  return verdict === 'REAL DEAL' ? 'pill-real' : verdict === 'OK' ? 'pill-ok' : 'pill-weak';
}

function cell(text, label, className) {
  const td = document.createElement('td');
  if (label) td.setAttribute('data-label', label);
  if (className) td.className = className;
  td.textContent = text;
  return td;
}

function linkCell(href, text, label) {
  const td = document.createElement('td');
  if (label) td.setAttribute('data-label', label);
  const a = document.createElement('a');
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener';
  a.textContent = text;
  td.appendChild(a);
  return td;
}

function productCell(d) {
  const td = document.createElement('td');
  td.setAttribute('data-label', 'Product');
  const name = document.createElement('span');
  name.className = 'product-name';
  name.textContent = d.product;
  td.appendChild(name);
  const meta = document.createElement('div');
  meta.className = 'product-meta';
  const src = document.createElement('a');
  src.href = d.source;
  src.target = '_blank';
  src.rel = 'noopener';
  src.textContent = 'price source';
  meta.appendChild(src);
  if (d.notes) {
    const notes = document.createElement('span');
    notes.className = 'notes';
    notes.textContent = ' · ' + d.notes;
    meta.appendChild(notes);
  }
  td.appendChild(meta);
  return td;
}

function verdictCell(d) {
  const td = document.createElement('td');
  td.setAttribute('data-label', 'Verdict');
  const pill = document.createElement('span');
  pill.className = 'pill ' + verdictClass(d.verdict);
  pill.textContent = d.verdict;
  td.appendChild(pill);
  const reason = document.createElement('span');
  reason.className = 'verdict-reason';
  reason.textContent = d.reason;
  td.appendChild(reason);
  return td;
}

function renderStats() {
  const total = DEALS.length;
  const avg = DEALS.reduce((s, d) => s + d.pct, 0) / total;
  const best = Math.max(...DEALS.map((d) => d.pct));
  const real = DEALS.filter((d) => d.verdict === 'REAL DEAL').length;
  const stores = new Set(DEALS.map((d) => d.store)).size;
  const cats = new Set(DEALS.map((d) => d.category)).size;
  byId('stat-deals').textContent = String(total);
  byId('stat-avg').textContent = avg.toFixed(1) + '%';
  byId('stat-best').textContent = '−' + best + '%';
  byId('stat-real').textContent = real + ' / ' + total;
  byId('stat-scope').textContent = String(stores);
  byId('stat-scope-label').textContent = 'stores · ' + cats + ' categories';
}

function render() {
  const rows = byId('rows');
  rows.replaceChildren();
  const shown = DEALS.filter(matches).sort(SORTS[state.sort]);
  for (const d of shown) {
    const tr = document.createElement('tr');
    tr.appendChild(productCell(d));
    tr.appendChild(cell(d.store, 'Store', 'store'));
    tr.appendChild(cell(money(d.sale), 'Sale', 'num sale'));
    tr.appendChild(cell(money(d.usual), 'Was', 'num was'));
    tr.appendChild(cell(money(d.saving), 'You save', 'num save'));
    tr.appendChild(cell('−' + d.pct + '%', 'Off', 'num off'));
    tr.appendChild(verdictCell(d));
    tr.appendChild(cell(d.checked.replace(' 14:', ', 14:'), 'Checked', 'checked'));
    tr.appendChild(linkCell(d.url, 'View at ' + d.store + ' ↗', 'Link'));
    rows.appendChild(tr);
  }
  byId('count').textContent =
    'Showing ' + shown.length + ' of ' + DEALS.length + ' deals';
  byId('empty').hidden = shown.length !== 0;
  for (const th of document.querySelectorAll('thead th[data-sort]')) {
    th.classList.toggle('sorted', SORTS[state.sort] && th.dataset.sort === state.sort);
  }
}

function resetAll() {
  state.q = '';
  state.category = 'all';
  state.store = 'all';
  state.minPct = 0;
  state.sort = 'pct';
  byId('q').value = '';
  byId('f-category').value = 'all';
  byId('f-store').value = 'all';
  byId('f-discount').value = '0';
  byId('f-sort').value = 'pct';
  render();
}

fillSelect(byId('f-category'), uniqueSorted(DEALS.map((d) => d.category)));
fillSelect(byId('f-store'), uniqueSorted(DEALS.map((d) => d.store)));

byId('q').addEventListener('input', (e) => {
  state.q = e.target.value.trim().toLowerCase();
  render();
});
byId('f-category').addEventListener('change', (e) => {
  state.category = e.target.value;
  render();
});
byId('f-store').addEventListener('change', (e) => {
  state.store = e.target.value;
  render();
});
byId('f-discount').addEventListener('change', (e) => {
  state.minPct = Number(e.target.value);
  render();
});
byId('f-sort').addEventListener('change', (e) => {
  state.sort = e.target.value;
  render();
});
byId('reset').addEventListener('click', resetAll);
byId('reset2').addEventListener('click', resetAll);

for (const th of document.querySelectorAll('thead th[data-sort]')) {
  th.addEventListener('click', () => {
    state.sort = th.dataset.sort;
    byId('f-sort').value = state.sort;
    render();
  });
}

renderStats();
render();

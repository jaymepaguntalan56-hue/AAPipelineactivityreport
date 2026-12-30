/**
 * @file kpi-cards.js
 * @description KPI value bindings: renders any element marked data-draw="val".
 */
// Any element with data-draw="val" shows one field of one row of a dataset or calculation.
dash.draw('val', (el) => {
  const id = el.dataset.source, field = el.dataset.field, fmt = el.dataset.fmt || 'int';
  const d = dash.data(id);
  el.classList.remove('dash-skeleton');
  if (d.status !== 'ok' || !Array.isArray(d.data)) { el.textContent = '—'; return; }
  let row = d.data[0];
  if (el.dataset.where) {
    const [k, v] = el.dataset.where.split('=').map(decodeURIComponent);
    row = d.data.find((r) => String(r[k]) === v);
  }
  const v = row ? row[field] : null;
  el.classList.remove('par-up', 'par-down', 'par-flat');
  if (fmt === 'chg') {
    const prev = d.data.find((r) => r.period === 'previous');
    const n = prev && prev.weeks ? prev.weeks : 0;
    if (v == null) { el.textContent = n ? 'no prior baseline' : 'no earlier weeks to compare'; el.classList.add('par-flat'); return; }
    el.textContent = (v > 0 ? '+' : '') + v + '% vs prior ' + n + (n === 1 ? ' week' : ' weeks');
    el.classList.add(v > 0 ? 'par-up' : v < 0 ? 'par-down' : 'par-flat');
    return;
  }
  if (v == null) { el.textContent = '—'; return; }
  el.textContent = fmt === 'pct' ? v + '%' : fmt === 'date' ? PAR.fmtDate(v) : fmt === 'money' ? PAR.money(v) : PAR.int(v);
});

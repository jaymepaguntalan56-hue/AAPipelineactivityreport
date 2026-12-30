/**
 * @file filters.controller.js
 * @description Date-range presets, date pickers, metric selector and search inputs.
 */
(function () {
  // Works out the From/To dates for each quick-range button from the data.
  const presetRange = (name) => {
    const weeks = dash.data('weekly').data.map((r) => r.week).sort();
    const totals = dash.data('log_totals');
    const maxLog = totals.status === 'ok' ? (totals.data.find((r) => r.period === 'all') || {}).max_date : null;
    const last = weeks[weeks.length - 1];
    if (!last) return null;
    const end = maxLog && maxLog > last ? maxLog : last;
    const back = (n) => PAR.addDays(weeks[Math.max(0, weeks.length - n)], -6);
    switch (name) {
      case 'week': return { from: PAR.addDays(last, -6), to: last };
      case '4w': return { from: back(4), to: last };
      case '13w': return { from: back(13), to: last };
      case 'ytd': return { from: end.slice(0, 4) + '-01-01', to: end };
      case 'since': return { from: PAR.addDays(last, 1), to: end };
      case 'all': return { from: '2020-01-01', to: end };
      default: return null;
    }
  };
  window.PAR.presetRange = presetRange;

  document.querySelectorAll('.par-chip[data-preset]').forEach((b) => {
    b.addEventListener('click', () => { const r = presetRange(b.dataset.preset); if (r) dash.setParams(r); });
  });

  // Date pickers: only use a fully typed, valid date.
  document.querySelectorAll('#from, #to').forEach((inp) => {
    inp.addEventListener('change', () => {
      if (!(inp.value && inp.validity.valid)) return;
      dash.setParams({ [inp.id]: inp.value });
    });
    inp.addEventListener('blur', () => { inp.value = dash.params()[inp.id] || ''; });
  });

  document.querySelectorAll('#metric').forEach((sel) => sel.addEventListener('change', () => dash.setParams({ metric: sel.value })));

  // Search boxes wait a moment after typing before filtering.
  const search = (id, param) => document.querySelectorAll('#' + id).forEach((inp) => {
    let t;
    inp.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => dash.setParams({ [param]: inp.value || '' }), 200); });
  });
  search('log-q', 'lq');
  search('pipe-q', 'pq');
  search('dead-q', 'dq');

  // Keep the controls in step with the current filters.
  dash.onData(() => {
    const p = dash.params();
    document.querySelectorAll('#from, #to').forEach((inp) => { if (document.activeElement !== inp) inp.value = p[inp.id] || ''; });
    document.querySelectorAll('#metric').forEach((s) => { s.value = p.metric || 'received'; });
    [['log-q', 'lq'], ['pipe-q', 'pq'], ['dead-q', 'dq']].forEach(([id, k]) =>
      document.querySelectorAll('#' + id).forEach((inp) => { if (document.activeElement !== inp) inp.value = p[k] || ''; }));
    document.querySelectorAll('.par-chip[data-preset]').forEach((b) => {
      const r = presetRange(b.dataset.preset);
      const on = !!r && r.from === p.from && r.to === p.to;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    const t = dash.data('range_totals');
    const sel = t.status === 'ok' ? t.data.find((r) => r.period === 'selected') : null;
    const empty = !!sel && sel.weeks === 0;
    document.querySelectorAll('#lede').forEach((e) => { e.hidden = empty; });
    document.querySelectorAll('#lede-empty').forEach((e) => { e.hidden = !empty; });
  });
})();

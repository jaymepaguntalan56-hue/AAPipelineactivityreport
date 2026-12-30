/**
 * @file store.js
 * @description Reactive data store and render scheduler: datasets, derived metrics, filter state, URL sync and component redraws.
 */
(function () {
  const raw = window.PAR_DATA || {};
  const datasets = {
    weekly: raw.weekly || [],
    pipeline: raw.pipeline || [],
    dead: raw.dead || [],
    status_log: raw.status_log || [],
  };

  // Default range: Jan 1 of the latest year in the data through the latest date in the data.
  const latest = [
    ...datasets.status_log.map((r) => r.date),
    ...datasets.weekly.map((r) => r.week),
  ].filter(Boolean).sort().pop() || new Date().toISOString().slice(0, 10);
  const DEFAULTS = {
    from: latest.slice(0, 4) + '-01-01',
    to: latest,
    metric: 'received',
    lq: '', pq: '', dq: '', pstatus: '', dgroup: '', zoho: '',
  };

  // Restore filters from the address bar (so a copied link opens the same view).
  const fromUrl = {};
  new URLSearchParams(location.search).forEach((v, k) => { if (k in DEFAULTS) fromUrl[k] = v; });
  let params = { ...DEFAULTS, ...fromUrl };

  const calcs = {};
  const draws = {};
  const onDataFns = [];
  let cache = {};
  let started = false;

  function data(id) {
    if (id in datasets) return { status: 'ok', data: datasets[id] };
    const c = calcs[id];
    if (!c) return { status: 'missing', data: [] };
    if (!(id in cache)) {
      try {
        cache[id] = { status: 'ok', data: c.fn(...c.inputs.map((i) => data(i).data)) };
      } catch (err) {
        console.error('Calculation failed:', id, err);
        cache[id] = { status: 'error', data: [], message: String(err) };
      }
    }
    return cache[id];
  }

  function runDraw(name) {
    const def = draws[name];
    if (!def) return;
    document.querySelectorAll(`[data-draw="${name}"]`).forEach((el) => {
      try {
        if (typeof def === 'function') { def(el); return; }
        if (!el.__made) { el.replaceChildren(); el.__made = { value: def.mount ? def.mount(el) : undefined }; }
        if (def.update) def.update(el, el.__made.value);
      } catch (err) {
        console.error('Drawing failed:', name, err);
      }
    });
  }

  function refresh() {
    cache = {};
    onDataFns.forEach((fn) => { try { fn(); } catch (err) { console.error(err); } });
    Object.keys(draws).forEach(runDraw);
  }

  function syncUrl() {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => { if (v !== '' && v != null && v !== DEFAULTS[k]) q.set(k, v); });
    const s = q.toString();
    history.replaceState(null, '', location.pathname + (s ? '?' + s : '') + location.hash);
  }

  window.dash = {
    data,
    calc(id, def) { calcs[id] = def; },
    params: () => params,
    setParams(next) {
      Object.entries(next).forEach(([k, v]) => { params[k] = v == null ? '' : v; });
      syncUrl();
      refresh();
    },
    resetParams() { params = { ...DEFAULTS }; syncUrl(); refresh(); },
    draw(name, def) {
      if (def === undefined) return runDraw(name);
      draws[name] = def;
      if (started) runDraw(name);
    },
    onData(fn) { onDataFns.push(fn); try { fn(); } catch (err) { console.error(err); } },
    colors: ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)'],
    sourceFile: raw.source_file || '',
  };

  // Redraw charts when the window is resized.
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => Object.keys(draws).forEach(runDraw), 150);
  });

  // Every script on the page has loaded by the time this fires.
  window.addEventListener('DOMContentLoaded', () => { started = true; refresh(); });
})();

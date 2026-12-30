/**
 * @file tabs.controller.js
 * @description Sheet tabs (Pipeline Report, Zoho Deals, Dead Report, Active Pipeline),
 *              the "Hide Zoho Deals" switch, deep links (#report, #zoho, ...) and print layout.
 */
(function () {
  const TABS = ['report', 'zoho', 'dead', 'active'];
  const DATED = ['report', 'zoho']; // tabs the date range applies to
  let current = 'report';
  const zohoHidden = () => dash.params().zoho === 'hide';

  function show(name) {
    if (!TABS.includes(name) || (name === 'zoho' && zohoHidden())) name = 'report';
    current = name;
    document.querySelectorAll('.par-tab[data-tab]').forEach((b) => {
      const on = b.dataset.tab === name;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
    });
    document.querySelectorAll('.par-panel[data-panel]').forEach((s) => { s.hidden = s.dataset.panel !== name; });
    document.querySelectorAll('#dates').forEach((s) => { s.hidden = !DATED.includes(name); });
    history.replaceState(null, '', location.pathname + location.search + '#' + name);
    window.dispatchEvent(new Event('resize')); // redraw charts now that the panel is visible
  }

  document.querySelectorAll('.par-tab[data-tab]').forEach((b) => b.addEventListener('click', () => show(b.dataset.tab)));
  document.querySelectorAll('#hide-zoho').forEach((c) => c.addEventListener('change', () => dash.setParams({ zoho: c.checked ? 'hide' : '' })));

  dash.onData(() => {
    const hide = zohoHidden();
    document.querySelectorAll('.par-tab[data-tab="zoho"]').forEach((b) => { b.hidden = hide; });
    document.querySelectorAll('#hide-zoho').forEach((c) => { c.checked = hide; });
    if (hide && current === 'zoho') show('report');
  });

  show((location.hash || '').replace('#', '') || 'report');

  // Printing / Save as PDF: every tab on its own page (Zoho Deals left out while hidden).
  let before = null;
  window.addEventListener('beforeprint', () => {
    if (before === null) before = current;
    document.querySelectorAll('.par-panel[data-panel]').forEach((s) => { s.hidden = zohoHidden() && s.dataset.panel === 'zoho'; });
    document.querySelectorAll('#dates').forEach((s) => { s.hidden = false; });
  });
  window.addEventListener('afterprint', () => { if (before !== null) { show(before); before = null; } });
})();

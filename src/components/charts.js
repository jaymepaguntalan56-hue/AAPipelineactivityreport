/**
 * @file charts.js
 * @description D3 SVG charts: weekly time series and stacked Zoho activity chart.
 */
dash.draw('trend', (el) => {
  if (PAR.status(el, 'weekly', 'weekly_rates') !== 'ok') return PAR.failText(el, 'the weekly trend');
  const metric = dash.params().metric || 'received';
  const { from, to } = PAR.range();
  const rates = new Map(dash.data('weekly_rates').data.map((r) => [r.week, r.pass_rate]));
  const rows = [...dash.data('weekly').data].sort((a, b) => (a.week < b.week ? -1 : 1))
    .map((w) => ({ week: w.week, v: metric === 'pass_rate' ? rates.get(w.week) : w[metric], on: w.week >= from && w.week <= to }));
  const opt = document.querySelector('#metric option[value="' + metric + '"]');
  const label = opt ? opt.textContent : metric;

  const W = el.clientWidth || 600, H = 260, m = { t: 12, r: 8, b: 28, l: 40 };
  const svg = d3.create('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img').attr('aria-label', label + ' by week');
  const x = d3.scaleBand().domain(rows.map((r) => r.week)).range([m.l, W - m.r]).padding(0.18);
  const y = d3.scaleLinear().domain([0, d3.max(rows, (r) => r.v) || 1]).nice().range([H - m.b, m.t]);
  svg.append('g').attr('transform', `translate(${m.l},0)`)
    .call(d3.axisLeft(y).ticks(5).tickSize(-(W - m.l - m.r)).tickFormat((v) => (metric === 'pass_rate' ? v + '%' : d3.format('~s')(v))))
    .call((g) => g.select('.domain').remove());
  const every = Math.max(1, Math.ceil(rows.length / Math.max(2, Math.floor((W - m.l) / 60))));
  svg.append('g').attr('transform', `translate(0,${H - m.b})`)
    .call(d3.axisBottom(x).tickValues(rows.filter((_, i) => i % every === 0).map((r) => r.week)).tickFormat(PAR.fmtShort).tickSizeOuter(0));

  const tip = PAR.tip(el);
  const pick = (r) => { tip.hide(); dash.setParams({ from: PAR.addDays(r.week, -6), to: r.week }); };
  svg.append('g').selectAll('rect').data(rows).join('rect')
    .attr('x', (r) => x(r.week)).attr('width', x.bandwidth())
    .attr('y', (r) => y(r.v || 0)).attr('height', (r) => y(0) - y(r.v || 0)).attr('rx', 2)
    .style('fill', (r) => (r.on ? dash.colors[0] : 'var(--chart-muted)')).style('opacity', (r) => (r.on ? 1 : 0.55));
  // Full-height invisible columns so every week is easy to point at and click.
  svg.append('g').selectAll('rect').data(rows).join('rect')
    .attr('x', (r) => x(r.week) - (x.step() - x.bandwidth()) / 2).attr('width', x.step()).attr('y', m.t).attr('height', H - m.b - m.t)
    .style('fill', 'transparent').style('cursor', 'pointer')
    .on('mousemove', (ev, r) => tip.show(ev, ['Week ending ' + PAR.fmtDate(r.week), label + ': ' + (r.v == null ? '—' : metric === 'pass_rate' ? r.v + '%' : PAR.int(r.v)), 'Click to show this week']))
    .on('mouseleave', () => tip.hide())
    .on('click', (ev, r) => pick(r));
  el.replaceChildren(svg.node());
});

dash.draw('log_chart', (el) => {
  if (PAR.status(el, 'log_series') !== 'ok') return PAR.failText(el, 'Zoho changes');
  const rows = dash.data('log_series').data;
  if (!rows.length) {
    const p = document.createElement('p'); p.className = 'par-muted'; p.textContent = 'No Zoho status changes in this range.';
    return el.replaceChildren(p);
  }
  const keys = ['new_deals', 'to_dead', 'to_other'];
  const names = { new_deals: 'New deals', to_dead: 'Moved to Dead', to_other: 'Other stage' };
  const W = el.clientWidth || 600, H = 240, m = { t: 12, r: 8, b: 28, l: 40 };
  const svg = d3.create('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img').attr('aria-label', 'Zoho status changes by ' + rows[0].by + ', stacked by type');
  const x = d3.scaleBand().domain(rows.map((r) => r.period)).range([m.l, W - m.r]).padding(0.15);
  const stack = d3.stack().keys(keys)(rows);
  const y = d3.scaleLinear().domain([0, d3.max(rows, (r) => r.new_deals + r.to_dead + r.to_other) || 1]).nice().range([H - m.b, m.t]);
  svg.append('g').attr('transform', `translate(${m.l},0)`)
    .call(d3.axisLeft(y).ticks(5).tickSize(-(W - m.l - m.r)).tickFormat(d3.format('~s')))
    .call((g) => g.select('.domain').remove());
  const every = Math.max(1, Math.ceil(rows.length / Math.max(2, Math.floor((W - m.l) / 60))));
  svg.append('g').attr('transform', `translate(0,${H - m.b})`)
    .call(d3.axisBottom(x).tickValues(rows.filter((_, i) => i % every === 0).map((r) => r.period)).tickFormat(PAR.fmtShort).tickSizeOuter(0));
  const tip = PAR.tip(el);
  svg.append('g').selectAll('g').data(stack).join('g').style('fill', (_, i) => dash.colors[i])
    .selectAll('rect').data((d) => d).join('rect')
    .attr('x', (d) => x(d.data.period)).attr('width', x.bandwidth())
    .attr('y', (d) => y(d[1])).attr('height', (d) => Math.max(0, y(d[0]) - y(d[1])));
  svg.append('g').selectAll('rect').data(rows).join('rect')
    .attr('x', (r) => x(r.period)).attr('width', x.bandwidth()).attr('y', m.t).attr('height', H - m.b - m.t).style('fill', 'transparent')
    .on('mousemove', (ev, r) => tip.show(ev, [(r.by === 'week' ? 'Week ending ' : '') + PAR.fmtDate(r.period), ...keys.map((k) => names[k] + ': ' + PAR.int(r[k]))]))
    .on('mouseleave', () => tip.hide());
  el.replaceChildren(svg.node());
});

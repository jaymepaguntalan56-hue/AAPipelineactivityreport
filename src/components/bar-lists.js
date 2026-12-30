/**
 * @file bar-lists.js
 * @description Funnel, outcome, outreach, status and reason breakdown components.
 */
dash.draw('funnel', (el) => {
  if (PAR.status(el, 'range_totals') !== 'ok') return PAR.failText(el, 'the funnel');
  const r = dash.data('range_totals').data.find((x) => x.period === 'selected');
  const stages = [['Received', 'received'], ['Screened', 'screened'], ['Passed screening', 'passed'], ['Reached out', 'reached_out'], ['Underwritten', 'underwritten'], ['Reviewed with IC', 'ic_reviewed'], ['Offered on', 'offered']];
  const base = r.received || 0;
  PAR.hbars(el, base ? stages.map(([name, f]) => ({ name, value: r[f], key: f, sub: '(' + d3.format('.1~%')(r[f] / base) + ')' })) : [], {
    empty: 'No weekly data in this range.',
  });
});

dash.draw('outcomes', (el) => {
  if (PAR.status(el, 'range_outcomes') !== 'ok') return PAR.failText(el, 'screening outcomes');
  const rows = dash.data('range_outcomes').data;
  const total = d3.sum(rows, (r) => r.count);
  PAR.hbars(el, total ? rows.map((r) => ({ name: r.outcome, value: r.count, key: r.outcome, sub: '(' + d3.format('.1~%')(r.count / total) + ')' })) : [], {
    color: (r) => (r.key === 'Dead' ? 'var(--chart-muted)' : dash.colors[0]),
    empty: 'No weekly data in this range.',
  });
});

dash.draw('outreach', (el) => {
  if (PAR.status(el, 'range_outreach') !== 'ok') return PAR.failText(el, 'outreach');
  const rows = dash.data('range_outreach').data;
  PAR.hbars(el, d3.sum(rows, (r) => r.count) ? rows.map((r) => ({ name: r.who, value: r.count, key: r.who, sub: r.zoho != null ? `· Zoho ${r.zoho}, manual ${r.manual}` : '' })) : [], {
    color: (r, i) => dash.colors[i % dash.colors.length],
    empty: 'No outreach recorded in this range.',
  });
});

dash.draw('log_status', (el) => {
  if (PAR.status(el, 'log_by_status') !== 'ok') return PAR.failText(el, 'Zoho statuses');
  const rows = dash.data('log_by_status').data.slice(0, 12);
  PAR.hbars(el, rows.map((r) => ({ name: r.status, value: r.count, key: r.status })), {
    color: (r) => (r.key === 'Dead' ? 'var(--chart-muted)' : r.key === 'Need to Screen' ? dash.colors[0] : dash.colors[2]),
    onClick: (r) => dash.setParams({ lq: r.key }),
    empty: 'No Zoho status changes in this range.',
  });
});

dash.draw('log_who', (el) => {
  if (PAR.status(el, 'log_by_contact') !== 'ok') return PAR.failText(el, 'contact owners');
  const rows = dash.data('log_by_contact').data;
  PAR.hbars(el, rows.map((r) => ({ name: r.contact, value: r.count, key: r.contact })), {
    color: (r, i) => dash.colors[i % dash.colors.length],
    empty: 'No contact owner named in this range.',
  });
});

dash.draw('pipe_status', (el) => {
  if (PAR.status(el, 'pipeline_by_status') !== 'ok') return PAR.failText(el, 'pipeline statuses');
  const active = dash.params().pstatus || null;
  PAR.hbars(el, dash.data('pipeline_by_status').data.map((r) => ({ name: r.status, value: r.count, key: r.status })), {
    color: (r) => (r.key === 'Active Pursuit' ? dash.colors[1] : dash.colors[0]),
    active,
    onClick: (r) => dash.setParams({ pstatus: active === r.key ? '' : r.key }),
  });
});

dash.draw('dead_reasons', (el) => {
  if (PAR.status(el, 'dead_by_reason') !== 'ok') return PAR.failText(el, 'dead-deal reasons');
  const active = dash.params().dgroup || null;
  PAR.hbars(el, dash.data('dead_by_reason').data.map((r) => ({ name: r.category, value: r.count, key: r.category })), {
    color: () => 'var(--chart-muted)',
    active,
    onClick: (r) => dash.setParams({ dgroup: active === r.key ? '' : r.key }),
  });
});

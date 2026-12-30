/**
 * @file metrics.service.js
 * @description Business logic: period totals, period-over-period change, funnel, outreach, Zoho activity and pipeline aggregations.
 */
dash.calc('weekly_rates', {
  title: 'Weekly pass rate',
  description: 'Passed screening ÷ deals screened, for each week.',
  inputs: ['weekly'],
  fn: (weekly) => weekly.map((w) => ({ week: w.week, pass_rate: w.screened ? Math.round((1000 * (w.passed || 0)) / w.screened) / 10 : null })),
});

dash.calc('range_totals', {
  title: 'Totals for the chosen dates',
  description: 'Weekly rows summed over the weeks whose week-ending date is in the range, the same number of weeks just before, and the change between them.',
  inputs: ['weekly'],
  fn: (weekly) => {
    const p = dash.params();
    const from = p.from || '2000-01-01', to = p.to || '2100-01-01';
    const fields = ['received', 'on_market', 'off_market', 'screened', 'passed', 'failed', 'reached_out', 'underwritten', 'ic_reviewed', 'offered', 'third_party', 'third_party_uw'];
    const weeks = [...weekly].sort((a, b) => (a.week < b.week ? -1 : 1));
    const idx = weeks.map((w, i) => (w.week >= from && w.week <= to ? i : -1)).filter((i) => i >= 0);
    const sum = (rows) => {
      const o = {};
      fields.forEach((f) => { o[f] = rows.reduce((s, r) => s + (Number(r[f]) || 0), 0); });
      o.pass_rate = o.screened ? Math.round((1000 * o.passed) / o.screened) / 10 : null;
      o.weeks = rows.length;
      o.first_week = rows.length ? rows[0].week : null;
      o.last_week = rows.length ? rows[rows.length - 1].week : null;
      if (rows.length) { const d = new Date(rows[0].week + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - 6); o.first_day = d.toISOString().slice(0, 10); } else o.first_day = null;
      return o;
    };
    const sel = idx.map((i) => weeks[i]);
    const start = idx.length ? idx[0] : 0;
    const prevRows = idx.length && start - idx.length >= 0 ? weeks.slice(start - idx.length, start) : [];
    const s = sum(sel), pr = prevRows.length ? sum(prevRows) : null;
    const chg = { period: 'change' };
    fields.forEach((f) => { chg[f] = pr && pr[f] ? Math.round((100 * (s[f] - pr[f])) / pr[f]) : null; });
    chg.pass_rate = pr && pr.pass_rate != null && s.pass_rate != null ? Math.round(10 * (s.pass_rate - pr.pass_rate)) / 10 : null;
    chg.weeks = pr ? pr.weeks : 0;
    return [{ period: 'selected', ...s }, pr ? { period: 'previous', ...pr } : { period: 'previous', weeks: 0 }, chg];
  },
});

dash.calc('range_outcomes', {
  title: 'Screening outcomes in range',
  description: 'Deals by the status given at screening, summed over the selected weeks.',
  inputs: ['weekly'],
  fn: (weekly) => {
    const p = dash.params(); const from = p.from || '2000-01-01', to = p.to || '2100-01-01';
    const sel = weekly.filter((w) => w.week >= from && w.week <= to);
    const s = (f) => sel.reduce((a, r) => a + (Number(r[f]) || 0), 0);
    return [
      { outcome: 'Dead', count: s('dead') },
      { outcome: 'Assess underwriting potential', count: s('assess_uw') },
      { outcome: 'Need to contact (level 1)', count: s('need_contact_l1') },
      { outcome: 'Discuss in screening meeting', count: s('discuss') },
      { outcome: 'Waiting on info', count: s('waiting_info') },
      { outcome: 'Path to closing', count: s('path_to_closing') },
    ];
  },
});

dash.calc('range_outreach', {
  title: 'Outreach by person in range',
  description: 'Reached-out counts per person summed over the selected weeks, with Zoho and manual tracking for Greg and Brian.',
  inputs: ['weekly'],
  fn: (weekly) => {
    const p = dash.params(); const from = p.from || '2000-01-01', to = p.to || '2100-01-01';
    const sel = weekly.filter((w) => w.week >= from && w.week <= to);
    const s = (f) => sel.reduce((a, r) => a + (Number(r[f]) || 0), 0);
    return [
      { who: 'Greg', count: s('greg_reached'), zoho: s('greg_zoho'), manual: s('greg_manual') },
      { who: 'Brian', count: s('brian_reached'), zoho: s('brian_zoho'), manual: s('brian_manual') },
      { who: 'Screening team', count: s('team_reached'), zoho: null, manual: null },
    ];
  },
});

dash.calc('log_totals', {
  title: 'Zoho status changes in range',
  description: 'Counts of Zoho Deals rows whose current-status date is in the range; a row with no previous status is a new deal.',
  inputs: ['status_log'],
  fn: (log) => {
    const p = dash.params(); const from = p.from || '2000-01-01', to = p.to || '2100-01-01';
    const sel = log.filter((r) => r.date && r.date >= from && r.date <= to);
    const isNew = (r) => !r.prev_status;
    return [
      { period: 'selected', changes: sel.length, new_deals: sel.filter(isNew).length, to_dead: sel.filter((r) => !isNew(r) && r.status === 'Dead').length, to_other: sel.filter((r) => !isNew(r) && r.status !== 'Dead').length },
      { period: 'all', max_date: log.reduce((m, r) => (r.date && r.date > m ? r.date : m), '') },
    ];
  },
});

dash.calc('log_series', {
  title: 'Zoho changes over time',
  description: 'Status changes in the range by day (45 days or fewer) or by week ending Friday, split into new deals, moved to Dead and other.',
  inputs: ['status_log'],
  fn: (log) => {
    const p = dash.params();
    let from = p.from || '2000-01-01', to = p.to || '2100-01-01';
    const sel = log.filter((r) => r.date && r.date >= from && r.date <= to);
    if (!sel.length) return [];
    const minD = sel.reduce((m, r) => (r.date < m ? r.date : m), sel[0].date);
    const maxD = sel.reduce((m, r) => (r.date > m ? r.date : m), sel[0].date);
    if (from < minD) from = minD; if (to > maxD) to = maxD;
    const day = (s) => new Date(s + 'T00:00:00Z');
    const span = (day(to) - day(from)) / 864e5;
    const daily = span <= 45;
    const key = (s) => { if (daily) return s; const d = day(s); d.setUTCDate(d.getUTCDate() + ((5 - d.getUTCDay() + 7) % 7)); return d.toISOString().slice(0, 10); };
    const m = new Map();
    for (let d = day(from); d <= day(to); d.setUTCDate(d.getUTCDate() + 1)) { const k = key(d.toISOString().slice(0, 10)); if (!m.has(k)) m.set(k, { period: k, by: daily ? 'day' : 'week', new_deals: 0, to_dead: 0, to_other: 0 }); }
    sel.forEach((r) => { const o = m.get(key(r.date)); if (!o) return; if (!r.prev_status) o.new_deals++; else if (r.status === 'Dead') o.to_dead++; else o.to_other++; });
    return [...m.values()];
  },
});

dash.calc('log_by_status', {
  title: 'Zoho changes by new status',
  description: 'Status changes in the range counted by the status each deal moved to.',
  inputs: ['status_log'],
  fn: (log) => {
    const p = dash.params(); const from = p.from || '2000-01-01', to = p.to || '2100-01-01';
    const c = new Map();
    log.forEach((r) => { if (r.date && r.date >= from && r.date <= to) c.set(r.status || '(blank)', (c.get(r.status || '(blank)') || 0) + 1); });
    return [...c].map(([status, count]) => ({ status, count })).sort((a, b) => b.count - a.count);
  },
});

dash.calc('log_by_contact', {
  title: 'Zoho changes by contact owner',
  description: 'Status changes in the range that name who should make contact, counted by that person.',
  inputs: ['status_log'],
  fn: (log) => {
    const p = dash.params(); const from = p.from || '2000-01-01', to = p.to || '2100-01-01';
    const c = new Map();
    log.forEach((r) => { if (r.contact && r.date && r.date >= from && r.date <= to) c.set(r.contact, (c.get(r.contact) || 0) + 1); });
    return [...c].map(([contact, count]) => ({ contact, count })).sort((a, b) => b.count - a.count);
  },
});

dash.calc('log_view', {
  title: 'Zoho changes list',
  description: 'Status changes in the range, newest first, matching the search box; n is the row number in the Zoho Deals sheet.',
  inputs: ['status_log'],
  fn: (log) => {
    const p = dash.params(); const from = p.from || '2000-01-01', to = p.to || '2100-01-01';
    const q = String(p.lq || '').trim().toLowerCase();
    return log.map((r, i) => ({ n: i + 2, ...r }))
      .filter((r) => r.date && r.date >= from && r.date <= to)
      .filter((r) => !q || [r.deal, r.status, r.prev_status, r.market, r.contact].some((v) => v && String(v).toLowerCase().includes(q)))
      .sort((a, b) => (a.date === b.date ? b.n - a.n : a.date < b.date ? 1 : -1));
  },
});

dash.calc('pipeline_totals', {
  title: 'Pipeline totals',
  description: 'Deals, Active Pursuit deals, units and asking prices across the Pipeline sheet (blank units or prices are skipped).',
  inputs: ['pipeline'],
  fn: (pipeline) => [{
    scope: 'all',
    deals: pipeline.length,
    active: pipeline.filter((r) => r.status === 'Active Pursuit').length,
    units: pipeline.reduce((s, r) => s + (Number(r.units) || 0), 0),
    asking: pipeline.reduce((s, r) => s + (Number(r.asking_price) || 0), 0),
  }],
});

dash.calc('pipeline_by_status', {
  title: 'Pipeline by status',
  description: 'Deals in the Pipeline sheet counted by status, in funnel order.',
  inputs: ['pipeline'],
  fn: (pipeline) => {
    const order = ['Need to Screen', 'Assess Underwriting Potential', 'Need to Contact Lv. 1', 'Need to Contact Lv. 2', 'Need to Contact Lv. 3', 'Need to Underwrite', 'Need to Review Underwriting', 'Third Party Discussing', 'Active Pursuit'];
    const c = new Map();
    pipeline.forEach((r) => c.set(r.status || '(no status)', (c.get(r.status || '(no status)') || 0) + 1));
    return [...c].map(([status, count]) => ({ status, count })).sort((a, b) => { const ia = order.indexOf(a.status), ib = order.indexOf(b.status); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
  },
});


dash.calc('dead_view', {
  title: 'Dead deals with reason group',
  description: 'Dead Report rows, each given a reason group by matching words in its reason; filtered by the chosen group and the search box. n is the row number in the sheet.',
  inputs: ['dead'],
  fn: (dead) => {
    const groups = [
      ['Too few units', /fewer units/i], ['Land too small', /not enough land|too small/i], ['Land too large', /too large/i],
      ['Flood zone', /flood/i], ['Zoning', /zon(ed|ing)/i], ['Doesn’t score for 9% / 4%', /score/i],
      ['Returns or funding gap', /cash on cash|gap|underwrit/i], ['Rents above 80% AMI', /AMI/i], ['Owner or seller', /owner|seller|awarded|sold/i],
    ];
    const p = dash.params(); const q = String(p.dq || '').trim().toLowerCase(); const g = p.dgroup || '';
    return dead.map((r, i) => {
      const hit = r.reason ? groups.find(([, re]) => re.test(r.reason)) : null;
      return { n: i + 2, ...r, category: !r.reason ? 'No reason written' : hit ? hit[0] : 'Other' };
    }).filter((r) => (!g || r.category === g) && (!q || [r.name, r.city, r.reason, r.state].some((v) => v && String(v).toLowerCase().includes(q))));
  },
});

dash.calc('dead_by_reason', {
  title: 'Dead deals by reason group',
  description: 'Dead Report rows counted by reason group (all rows, ignoring the search box).',
  inputs: ['dead'],
  fn: (dead) => {
    const groups = [
      ['Too few units', /fewer units/i], ['Land too small', /not enough land|too small/i], ['Land too large', /too large/i],
      ['Flood zone', /flood/i], ['Zoning', /zon(ed|ing)/i], ['Doesn’t score for 9% / 4%', /score/i],
      ['Returns or funding gap', /cash on cash|gap|underwrit/i], ['Rents above 80% AMI', /AMI/i], ['Owner or seller', /owner|seller|awarded|sold/i],
    ];
    const c = new Map();
    dead.forEach((r) => { const hit = r.reason ? groups.find(([, re]) => re.test(r.reason)) : null; const k = !r.reason ? 'No reason written' : hit ? hit[0] : 'Other'; c.set(k, (c.get(k) || 0) + 1); });
    return [...c].map(([category, count]) => ({ category, count })).sort((a, b) => b.count - a.count);
  },
});

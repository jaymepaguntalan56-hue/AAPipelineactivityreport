/**
 * @file tables.js
 * @description Data tables: weekly summary, status-change log, pipeline (with drill-down) and dead-deal report.
 */
const parCell = (text, cls) => {
  const td = document.createElement('td');
  if (cls) td.className = cls;
  td.textContent = text == null || text === '' ? '—' : text;
  return td;
};
const parMsgRow = (text, cols, cls) => {
  const tr = document.createElement('tr');
  const td = parCell(text);
  td.colSpan = cols;
  td.className = cls;
  tr.appendChild(td);
  return tr;
};

dash.draw('weekly_rows', (tb) => {
  const { from, to } = PAR.range();
  const rate = new Map(dash.data('weekly_rates').data.map((x) => [x.week, x.pass_rate]));
  const rows = dash.data('weekly').data.filter((x) => x.week >= from && x.week <= to).sort((a, b) => (a.week < b.week ? 1 : -1));
  const trs = rows.map((x) => {
    const tr = document.createElement('tr');
    tr.append(
      parCell(PAR.fmtDate(x.week)),
      ...['received', 'on_market', 'off_market', 'screened', 'passed', 'failed'].map((f) => parCell(PAR.int(x[f]), 'n')),
      parCell(rate.get(x.week) == null ? '—' : rate.get(x.week) + '%', 'n'),
      ...['reached_out', 'underwritten', 'ic_reviewed', 'offered'].map((f) => parCell(PAR.int(x[f]), 'n')),
    );
    return tr;
  });
  tb.replaceChildren(...(trs.length ? trs : [parMsgRow('No weekly summary week in this range.', 12, 'par-muted')]));
});

dash.draw('weekly_foot', (tf) => {
  const s = dash.data('range_totals').data.find((x) => x.period === 'selected');
  if (!s || !s.weeks) { tf.replaceChildren(); return; }
  const tr = document.createElement('tr');
  const mk = (f, fmt) => parCell(fmt === 'pct' ? (s[f] == null ? '—' : s[f] + '%') : PAR.int(s[f]), 'n');
  tr.append(parCell('Total, ' + s.weeks + (s.weeks === 1 ? ' week' : ' weeks')), mk('received'), mk('on_market'), mk('off_market'), mk('screened'), mk('passed'), mk('failed'), mk('pass_rate', 'pct'), mk('reached_out'), mk('underwritten'), mk('ic_reviewed'), mk('offered'));
  tf.replaceChildren(tr);
});

dash.draw('log_count', (el) => {
  const n = dash.data('log_view').data.length;
  el.textContent = n > 300
    ? `${PAR.int(n)} changes match; showing the newest 300. Narrow the dates or search to see others.`
    : `${PAR.int(n)} ${n === 1 ? 'change matches' : 'changes match'}.`;
});

dash.draw('log_rows', (tb) => {
  tb.replaceChildren(...dash.data('log_view').data.slice(0, 300).map((r) => {
    const tr = document.createElement('tr');
    tr.append(parCell(PAR.fmtDate(r.date)), parCell(r.deal), parCell(r.prev_status || 'New'), parCell(r.status), parCell(r.market), parCell(r.contact));
    return tr;
  }));
});

// Pipeline rows that match the chosen status and the search box.
const parPipeRows = () => {
  const p = dash.params();
  const q = String(p.pq || '').toLowerCase().trim();
  return dash.data('pipeline').data.filter((r) => (!p.pstatus || r.status === p.pstatus)
    && (!q || [r.name, r.city, r.broker, r.company, r.tag, r.state, r.next_steps].some((v) => v && v.toLowerCase().includes(q))));
};

dash.draw('pipe_count', (el) => {
  const p = dash.params();
  el.textContent = `${parPipeRows().length} of ${dash.data('pipeline').data.length} deals shown`
    + (p.pstatus ? ` · status: ${p.pstatus} (click it again to clear)` : '') + '.';
});

dash.draw('pipe_rows', {
  mount: () => ({ open: new Set() }), // remembers which deals are expanded
  update: (tb, made) => {
    const out = [];
    parPipeRows().forEach((r) => {
      const tr = document.createElement('tr');
      tr.className = 'is-click';
      tr.tabIndex = 0;
      tr.setAttribute('aria-expanded', String(made.open.has(r.name)));
      const st = document.createElement('td');
      const pill = document.createElement('span');
      pill.className = 'par-pill';
      pill.textContent = r.status || '—';
      st.appendChild(pill);
      tr.append(parCell(r.name), st, parCell(r.tag), parCell(r.property_type), parCell(PAR.int(r.units), 'n'),
        parCell(r.acres == null ? '—' : d3.format(',.2~f')(r.acres), 'n'), parCell(PAR.money(r.asking_price), 'n'),
        parCell(r.city), parCell(r.state), parCell(r.broker || r.company));
      tr.onclick = () => { if (made.open.has(r.name)) made.open.delete(r.name); else made.open.add(r.name); dash.draw('pipe_rows'); };
      tr.onkeydown = (e) => { if (e.key === 'Enter') tr.onclick(); };
      out.push(tr);
      if (made.open.has(r.name)) {
        const dr = document.createElement('tr');
        dr.className = 'par-detail';
        const td = document.createElement('td');
        td.colSpan = 10;
        const parts = [];
        if (r.next_steps) parts.push('Next steps: ' + r.next_steps);
        if (r.description) parts.push('Notes: ' + r.description);
        if (r.street) parts.push('Address: ' + [r.street, r.city, r.state].filter(Boolean).join(', '));
        if (r.broker || r.company) parts.push('Broker / company: ' + [r.broker, r.company].filter(Boolean).join(' — '));
        td.textContent = parts.join('\n\n') || 'No notes.';
        dr.appendChild(td);
        out.push(dr);
      }
    });
    tb.replaceChildren(...(out.length ? out : [parMsgRow('No deals match.', 10, 'par-muted')]));
  },
});

dash.draw('dead_count', (el) => {
  const n = dash.data('dead_view').data.length;
  const g = dash.params().dgroup;
  el.textContent = `${n} ${n === 1 ? 'deal' : 'deals'} shown` + (g ? ` · reason: ${g} (click it again to clear)` : '') + '.';
});

dash.draw('dead_rows', (tb) => {
  const out = dash.data('dead_view').data.map((r) => {
    const tr = document.createElement('tr');
    const reason = parCell(r.reason);
    reason.classList.add('par-wrap');
    tr.append(parCell(r.name), parCell(r.category), reason, parCell(PAR.int(r.units), 'n'),
      parCell(r.acres == null ? '—' : d3.format(',.2~f')(r.acres), 'n'), parCell(PAR.money(r.asking_price), 'n'),
      parCell(r.city), parCell(r.state));
    return tr;
  });
  tb.replaceChildren(...(out.length ? out : [parMsgRow('No deals match.', 8, 'par-muted')]));
});

dash.draw('footer', (el) => {
  el.textContent = dash.sourceFile ? 'Data from ' + dash.sourceFile + '.' : '';
});

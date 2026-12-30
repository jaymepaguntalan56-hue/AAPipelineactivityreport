/**
 * @file formatters.js
 * @description Shared utilities: number/date formatting, tooltips and the horizontal bar-list component.
 */
(function () {
  const parse = d3.utcParse('%Y-%m-%d');
  const iso = d3.utcFormat('%Y-%m-%d');

  window.PAR = {
    parse,
    iso,
    fmtDate: (s) => { const d = s && parse(s); return d ? d3.utcFormat('%b %-d, %Y')(d) : '—'; },
    fmtShort: (s) => { const d = s && parse(s); return d ? d3.utcFormat('%b %-d')(d) : '—'; },
    int: (v) => (v == null || Number.isNaN(v) ? '—' : d3.format(',')(v)),
    money: (v) => (v == null ? '—' : '$' + d3.format('.3~s')(v).replace('G', 'B')),
    addDays: (s, n) => iso(d3.utcDay.offset(parse(s), n)),
    range: () => { const p = dash.params(); return { from: p.from || '2000-01-01', to: p.to || '2100-01-01' }; },
    enc: (v) => encodeURIComponent(String(v)),

    // Clears the loading placeholder; returns 'ok', 'loading' or the first bad status.
    status(el, ...ids) {
      const bad = ids.map((id) => dash.data(id).status).find((s) => s !== 'ok');
      if (bad === 'loading') return 'loading';
      el.classList.remove('dash-skeleton');
      return bad || 'ok';
    },

    failText(el, what) {
      const p = document.createElement('p');
      p.className = 'par-error';
      p.textContent = 'Couldn’t load ' + what + '.';
      el.replaceChildren(p);
    },

    // A tooltip that lives inside a chart's box.
    tip(el) {
      let t = el.querySelector(':scope > .par-tip');
      if (!t) { t = document.createElement('div'); t.className = 'par-tip'; t.hidden = true; el.appendChild(t); }
      return {
        show(ev, lines) {
          t.replaceChildren(...lines.map((l, i) => {
            const d = document.createElement('div');
            if (i === 0) { const b = document.createElement('b'); b.textContent = l; d.appendChild(b); } else d.textContent = l;
            return d;
          }));
          t.hidden = false;
          const r = el.getBoundingClientRect();
          let x = ev.clientX - r.left + 12;
          const y = ev.clientY - r.top - 10;
          const w = t.offsetWidth;
          if (x + w > el.clientWidth) x = Math.max(0, ev.clientX - r.left - w - 12);
          t.style.left = x + 'px';
          t.style.top = Math.max(0, y) + 'px';
        },
        hide() { t.hidden = true; },
      };
    },

    // Horizontal bar list made of divs. rows: {name, value, text?, sub?, key}
    hbars(el, rows, opt = {}) {
      const max = d3.max(rows, (r) => r.value) || 1;
      const color = opt.color || dash.colors[0];
      const items = rows.map((r, i) => {
        const row = document.createElement('div');
        row.className = 'par-hbar' + (opt.onClick ? ' is-click' : '') + (opt.active && opt.active !== r.key ? ' is-dim' : '');
        const name = document.createElement('div');
        name.className = 'par-hbar-name';
        name.textContent = r.name;
        const track = document.createElement('div');
        track.className = 'par-hbar-track';
        const fill = document.createElement('div');
        fill.className = 'par-hbar-fill';
        fill.style.width = `calc(${(100 * (r.value || 0)) / max}% * 0.78)`;
        fill.style.background = typeof color === 'function' ? color(r, i) : color;
        const val = document.createElement('div');
        val.className = 'par-hbar-val';
        const num = document.createElement('span');
        num.textContent = r.text ?? PAR.int(r.value);
        val.appendChild(num);
        if (r.sub) { const s = document.createElement('small'); s.textContent = ' ' + r.sub; val.appendChild(s); }
        track.append(fill, val);
        row.append(name, track);
        if (opt.onClick) {
          row.tabIndex = 0;
          row.setAttribute('role', 'button');
          row.onclick = () => opt.onClick(r);
          row.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); opt.onClick(r); } };
        }
        return row;
      });
      if (!items.length) {
        const p = document.createElement('p');
        p.className = 'par-muted';
        p.textContent = opt.empty || 'Nothing in this range.';
        items.push(p);
      }
      el.replaceChildren(...items);
    },
  };
})();

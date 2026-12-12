/**
 * File:    t-reports.js
 * Author:  Jessica Ottor
 * Version: 4.0 (Iteration 4)
 * Purpose: US-23 Weekly class report: summary numbers and simple bar and
 *          line charts drawn as SVG (no chart library).
 */
const ACCENT = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#d9694c';
const HEAD = getComputedStyle(document.documentElement).getPropertyValue('--head').trim() || '#22344f';
const label = d => 'from ' + new Date(d + 'T00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

/** Vertical bar chart. values: numbers, labels: strings. */
function bars(el, values, labels, color, suffix = '') {
  const W = 520, H = 220, pad = 30, max = Math.max(1, ...values), bw = (W - pad * 2) / values.length;
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H + 30}" role="img" aria-label="bar chart">
    <line x1="${pad}" y1="${H}" x2="${W - pad}" y2="${H}" stroke="#d8d4cc"/>
    ${values.map((v, i) => {
      const h = v === null ? 0 : (H - 30) * v / max, x = pad + i * bw + bw * 0.2;
      return `<rect class="grow" x="${x}" y="${H - h}" width="${bw * 0.6}" height="${h}" rx="4" fill="${i === values.length - 1 ? color : color + '99'}" style="animation-delay:${i * 80}ms"/>
        <text x="${x + bw * 0.3}" y="${H - h - 6}" text-anchor="middle" font-size="13" font-weight="bold" fill="#2d2f33">${v === null ? '-' : v + suffix}</text>
        <text x="${x + bw * 0.3}" y="${H + 18}" text-anchor="middle" font-size="12" fill="#6b7078">${labels[i]}</text>`;
    }).join('')}</svg>`;
}

/** Line chart for scores 0 to 100. */
function line(el, values, labels, color) {
  const W = 520, H = 220, pad = 34, step = (W - pad * 2) / (values.length - 1);
  const y = v => H - (H - 20) * v / 100;
  const pts = values.map((v, i) => (v === null ? null : [pad + i * step, y(v)])).filter(Boolean);
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H + 30}" role="img" aria-label="line chart">
    ${[0, 50, 100].map(g => `<line x1="${pad}" y1="${y(g)}" x2="${W - pad}" y2="${y(g)}" stroke="#eeeae3"/><text x="${pad - 6}" y="${y(g) + 4}" text-anchor="end" font-size="11" fill="#6b7078">${g}</text>`).join('')}
    <polyline class="draw" points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="3"/>
    ${values.map((v, i) => (v === null ? '' : `<circle cx="${pad + i * step}" cy="${y(v)}" r="5" fill="#fff" stroke="${color}" stroke-width="3"/><text x="${pad + i * step}" y="${y(v) - 10}" text-anchor="middle" font-size="12" font-weight="bold">${v}%</text>`)).join('')}
    ${labels.map((l, i) => `<text x="${pad + i * step}" y="${H + 18}" text-anchor="middle" font-size="12" fill="#6b7078">${l}</text>`).join('')}</svg>`;
}

async function load() {
  await teacherNav('Reports');
  const r = (await api('/api/reports/weekly')).data;
  const w = r.weeks, labels = w.map(x => label(x.start));
  $('rThis').textContent = r.summary.thisWeek;
  $('rChange').textContent = (r.summary.change > 0 ? '+' : '') + r.summary.change;
  $('rActive').textContent = `${r.summary.activeThisWeek} of ${r.classSize}`;
  $('rHome').textContent = w[w.length - 1].homeActivities;
  bars($('cTopics'), w.map(x => x.topicsFinished), labels, ACCENT);
  bars($('cActive'), w.map(x => x.activeStudents), labels, HEAD);
  line($('cScore'), w.map(x => x.avgScore), labels, ACCENT);
  const max = Math.max(1, ...r.byCategory.map(c => c.finished));
  $('cCats').innerHTML = r.byCategory.map(c => `<div class="hbar"><span class="hl">${catDot(c.name)}${esc(c.name)}</span>
    <div class="track"><i style="width:${Math.round(100 * c.finished / max)}%"></i></div><span class="hr">${c.finished}</span></div>`).join('');
}
load();

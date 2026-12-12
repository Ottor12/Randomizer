/**
 * File:    teacher.js
 * Author:  Jessica Ottor
 * Version: 4.0 (Iteration 4)
 * Purpose: Shared helpers for every teacher page: the top menu, sign out,
 *          JSON requests, safe text, status messages, student name cells,
 *          category colors, score colors and sortable, searchable tables.
 */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Fetch JSON helper. Sends the teacher back to sign in if the session ended. */
async function api(url, method = 'GET', body) {
  const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  if (res.status === 401) { location.href = '/'; throw new Error('signed out'); }
  return { ok: res.ok, data: await res.json() };
}

/** Green or red message under a form. */
function note(el, ok, text) { el.textContent = text; el.className = 'msg ' + (ok ? 'ok' : 'err'); }

/** Round badge with the student's first initial. */
const initial = name => `<span class="av">${esc(name.charAt(0).toUpperCase())}</span>`;

/** Category colors (same as the student side): [soft, strong]. */
const CAT_COLORS = {
  Coding: ['#dce8f7', '#2f6fb5'], Geography: ['#e0f0dd', '#3f8f3a'], History: ['#fbe9d3', '#b8701a'],
  Math: ['#f8dfe0', '#c0474b'], Reading: ['#d9f0ed', '#23827a'], Science: ['#f8f0cc', '#9a7d0a']
};
const catColor = (name, strong) => (CAT_COLORS[name] || ['#e8e2f4', '#6d4fb3'])[strong ? 1 : 0];
const catDot = name => `<span class="catdot" style="background:${catColor(name, true)}"></span>`;

/** Score shading for grade tables: green 85+, yellow 70 to 84, red under 70. */
const scoreClass = v => (v === null || v === undefined ? 'sc-none' : v >= 85 ? 'sc-hi' : v >= 70 ? 'sc-mid' : 'sc-lo');

/** Student cell: avatar, "Last, First M." and the student ID. */
function person(s, link = true) {
  const name = esc(s.sortName || s.name);
  return `<div class="person">${avatarHTML(s.avatar, s.avatarColor, 30)}<div>` +
    (link ? `<a href="t-student.html?id=${s.id}">${name}</a>` : `<b>${name}</b>`) +
    `<small>${esc(s.studentNo || '')}</small></div></div>`;
}

/** Colored rank tag. */
const rankTag = r => `<span class="ranktag" style="color:${r.color};border-color:${r.color}">${esc(r.name)}</span>`;

/**
 * Makes a table sortable (click a header) and searchable (input box).
 * cols: [{ label, key (sort value function or field), html (cell function), cls }]
 */
function smartTable(table, cols, rows, opts = {}) {
  let sortIdx = opts.sortIdx ?? null, dir = opts.dir || 1, query = '';
  const val = (c, r) => (typeof c.key === 'function' ? c.key(r) : r[c.key]);
  function draw() {
    let list = rows.filter(r => !query || (opts.search ? opts.search(r) : JSON.stringify(r)).toLowerCase().includes(query));
    if (opts.filter) list = list.filter(opts.filter);
    if (sortIdx !== null) {
      const c = cols[sortIdx];
      list = list.slice().sort((a, b) => {
        const x = val(c, a), y = val(c, b);
        if (x === null || x === undefined) return 1;
        if (y === null || y === undefined) return -1;
        return (typeof x === 'string' ? x.localeCompare(y) : x - y) * dir;
      });
    }
    table.innerHTML = `<thead><tr>${cols.map((c, i) => `<th class="${c.key ? 'sortable' : ''} ${c.cls || ''}" data-i="${i}">${c.label}${i === sortIdx ? (dir > 0 ? ' &#9650;' : ' &#9660;') : ''}</th>`).join('')}</tr></thead>
      <tbody>${list.map(r => `<tr class="${opts.rowClass ? opts.rowClass(r) : ''}">${cols.map(c => `<td class="${c.cls || ''}">${c.html(r)}</td>`).join('')}</tr>`).join('') ||
      `<tr><td colspan="${cols.length}" class="sub">No matches.</td></tr>`}${opts.footer || ''}</tbody>`;
    if (opts.count) opts.count.textContent = `${list.length} of ${rows.length}`;
  }
  table.onclick = e => {
    const th = e.target.closest('th.sortable');
    if (!th) return;
    const i = Number(th.dataset.i);
    dir = sortIdx === i ? -dir : 1; sortIdx = i; draw();
  };
  if (opts.input) opts.input.oninput = () => { query = opts.input.value.trim().toLowerCase(); draw(); };
  draw();
  return { redraw: draw, setFilter: f => { opts.filter = f; draw(); } };
}

/** Draws the top menu and marks the current page. */
async function teacherNav(active) {
  const pages = [['home.html', 'Home'], ['t-students.html', 'Students'], ['t-library.html', 'Library'],
    ['t-assignments.html', 'Assignments'], ['t-grades.html', 'Grades'], ['t-reports.html', 'Reports']];
  document.body.classList.add('teacher');
  $('nav').innerHTML = `<a class="logo" href="home.html">Randomizer <small>Teacher</small></a>
    <nav class="tnav">${pages.map(([href, label]) => `<a href="${href}" class="${label === active ? 'on' : ''}">${label}</a>`).join('')}</nav>
    <div class="who"><select id="roomPick" aria-label="Class"></select><span id="teacherName"></span><button class="ghost" id="logout">Sign out</button></div>`;
  $('logout').onclick = async () => { await api('/api/logout', 'POST'); location.href = '/'; };
  const { data } = await api('/api/me');
  $('teacherName').textContent = data.teacher.name;
  // US-25 Class switcher
  const rooms = (await api('/api/homerooms')).data;
  $('roomPick').innerHTML = rooms.map(r => `<option value="${r.id}" ${r.current ? 'selected' : ''}>${esc(r.name)} (${r.students})</option>`).join('') +
    '<option value="new">+ Add a class</option>';
  $('roomPick').onchange = async () => {
    const v = $('roomPick').value;
    if (v === 'new') { location.href = 't-students.html#newclass'; return; }
    await api('/api/homerooms/current', 'PUT', { id: Number(v) });
    location.reload();
  };
}

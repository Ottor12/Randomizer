/**
 * File:    home.js
 * Author:  Jessica Ottor
 * Version: 3.1 (Iteration 3 polish)
 * Purpose: Teacher Home dashboard: greeting and stats (US-1, US-2), needs a
 *          nudge (US-3), upcoming assignments (US-12), top XP, class average
 *          by category and how many students are at each rank.
 */
function hello() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}
const bar = (label, pctVal, color, right) => `<div class="hbar"><span class="hl">${label}</span>
  <div class="track"><i style="width:${pctVal}%;background:${color}"></i></div><span class="hr">${right}</span></div>`;

async function load() {
  await teacherNav('Home');
  const { data } = await api('/api/home');
  const g = (await api('/api/grades')).data;
  $('greeting').textContent = `${hello()}, ${data.teacher.name}`;
  $('roomLine').textContent = `${data.homeroom.name} | ${data.homeroom.grade} | ${data.stats.topicsInLibrary} topics in the library`;
  $('joinCode').textContent = data.homeroom.joinCode;
  $('tStudents').textContent = data.stats.students;
  $('tActive').textContent = data.stats.activeThisWeek;
  $('tLevel').textContent = data.stats.avgLevel;
  $('tAvg').textContent = g.classOverall !== null ? g.classOverall + '%' : '-';
  $('tNudge').textContent = data.stats.needNudge;

  const nudges = data.students.filter(s => s.needsNudge);
  $('nudgeList').innerHTML = nudges.length
    ? nudges.map(s => `<li>${person(s)}<span class="pill late">${esc(s.nudgeReason)}</span></li>`).join('')
    : '<li class="sub">Everyone has played this week.</li>';

  $('topList').innerHTML = data.students.slice(0, 5).map((s, i) =>
    `<li><span class="place">${i + 1}</span>${person(s)}<span class="right">${rankTag(s.rank)} <b>${s.xp}</b> XP</span></li>`).join('');

  const a = (await api('/api/assignments')).data;
  $('upcoming').innerHTML = a.length ? a.map(x => {
    const p = x.totalStudents ? Math.round(100 * x.doneCount / x.totalStudents) : 0;
    return `<div class="upc"><div class="spread"><span>${catDot(x.category)}<b>${esc(x.title)}</b></span>
      ${x.overdue ? '<span class="pill late">Overdue</span>' : `<span class="pill soon">Due in ${x.daysLeft} day${x.daysLeft === 1 ? '' : 's'}</span>`}</div>
      ${bar('', p, catColor(x.category, true), `${x.doneCount} of ${x.totalStudents}`)}</div>`;
  }).join('') : '<p class="sub">Nothing assigned yet.</p>';

  $('catBars').innerHTML = g.categories.map(c => {
    const v = g.classAverage[c];
    return bar(`${catDot(c)}${esc(c)}`, v || 0, catColor(c, true), v !== null ? v + '%' : '-');
  }).join('');

  const ranks = ['Rookie', 'Explorer', 'Adventurer', 'Navigator', 'Trailblazer', 'Legend'];
  const colors = {};
  data.students.forEach(s => (colors[s.rank.name] = s.rank.color));
  const fallback = ['#7a8699', '#3f8f3a', '#2f6fb5', '#6d4fb3', '#b8701a', '#c0474b'];
  $('rankBars').innerHTML = ranks.map((r, i) => {
    const n = data.students.filter(s => s.rank.name === r).length;
    return bar(esc(r), data.students.length ? Math.round(100 * n / data.students.length) : 0, colors[r] || fallback[i], `${n}`);
  }).join('');
}
load();

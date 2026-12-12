/**
 * File:    t-student.js
 * Author:  Jessica Ottor
 * Version: 3.1 (Iteration 3 polish)
 * Purpose: Student detail page for the teacher (US-11): profile header with
 *          avatar, full name, student ID and rank, then level, XP, streak,
 *          badges, assignments, Home Mode activity and every topic finished.
 */
async function load() {
  await teacherNav('Students');
  const id = new URLSearchParams(location.search).get('id');
  const { ok, data } = await api(`/api/students/${id}/detail`);
  if (!ok) { $('sName').textContent = data.error; return; }
  document.title = `Randomizer | ${data.fullName}`;
  $('profile').style.borderTopColor = data.rank.color;
  $('pAvatar').innerHTML = avatarHTML(data.avatar, data.avatarColor, 72);
  $('sName').textContent = data.sortName;
  $('sMeta').textContent = `Student ID ${data.studentNo} | Signs in as ${data.firstName}` +
    (data.daysAway !== null ? ` | Last active ${data.daysAway === 0 ? 'today' : data.daysAway + ' days ago'}` : ' | Not started');
  $('sTags').innerHTML = rankTag(data.rank) + ' ' +
    (data.needsNudge ? `<span class="pill late">${esc(data.nudgeReason)}</span>` : '<span class="pill ok">On track</span>');
  $('dBadges').innerHTML = data.badges.map(b => `<span class="badge" title="${esc(b.rule)}">${esc(b.name)}</span>`).join(' ') || '<span class="sub">No badges yet</span>';
  $('dLevel').textContent = data.level;
  $('dXp').textContent = data.xp;
  $('dStreak').textContent = data.streak;
  $('dAvg').innerHTML = data.avgScore !== null ? data.avgScore + '%' : '-';
  $('dHomeXp').textContent = data.home.homeXp;
  $('dAssign').innerHTML = data.assignments.length
    ? data.assignments.map(a => `<tr><td>${esc(a.title)}</td><td>${esc(a.dueDate)}</td>
        <td>${a.done ? (a.score !== null ? `<span class="score ${scoreClass(a.score)}">${a.score}%</span>` : '<span class="pill ok">Explored</span>') : '<span class="pill late">Not done</span>'}</td></tr>`).join('')
    : '<tr><td class="sub">No assignments.</td></tr>';
  $('dHome').innerHTML = `<div><b>${data.home.storiesRead}</b><span>Stories read</span></div>
    <div><b>${data.home.gamesPlayed}</b><span>Games played</span></div><div><b>${data.home.homeXp}</b><span>XP at home</span></div>`;
  $('dTopics').innerHTML = data.topics.length
    ? data.topics.map(t => `<tr><td>${catDot(t.category)}${esc(t.category)}</td><td>${esc(t.title)}</td>
        <td>${t.score !== null ? `<span class="score ${scoreClass(t.score)}">${t.score}%</span>` : 'Explored'}</td><td>${esc((t.completedAt || '').slice(0, 10))}</td></tr>`).join('')
    : '<tr><td class="sub" colspan="4">No topics finished yet.</td></tr>';
}
load();

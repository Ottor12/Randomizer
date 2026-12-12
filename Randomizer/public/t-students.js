/**
 * File:    t-students.js
 * Author:  Jessica Ottor
 * Version: 4.0 (Iteration 4)
 * Purpose: Teacher Students page: class progress with search, filter and
 *          sortable columns (US-2), add, remove and show PIN (US-6), and links
 *          to each student's detail page (US-11).
 */
let table = null;
const FILTERS = { all: null, nudge: s => s.needsNudge, ok: s => !s.needsNudge };

async function loadRoster() {
  const { data } = await api('/api/home');
  table = smartTable($('roster'), [
    { label: 'Student', key: 'sortName', html: s => person(s) },
    { label: 'Rank', key: s => s.rank.index, html: s => rankTag(s.rank) },
    { label: 'Level and XP', key: 'xp', html: s => `<b>Level ${s.level}</b> <span class="sub">${s.xp} XP</span><div class="xpbar"><i style="width:${s.xpIntoLevel}%;background:${s.rank.color}"></i></div>` },
    { label: 'Streak', key: 'streak', html: s => (s.streak ? `${s.streak} day${s.streak === 1 ? '' : 's'}` : '-') },
    { label: 'Topics', key: 'topicsDone', html: s => s.topicsDone },
    { label: 'Avg score', key: 'avgScore', html: s => `<span class="score ${scoreClass(s.avgScore)}">${s.avgScore !== null ? s.avgScore + '%' : '-'}</span>` },
    { label: 'Status', key: s => (s.needsNudge ? 0 : 1), html: s => (s.needsNudge ? `<span class="pill late">${esc(s.nudgeReason)}</span>` : '<span class="pill ok">On track</span>') },
    { label: 'Badges', key: s => s.badges.length, html: s => (s.badges.length ? `<span class="bcount" title="${esc(s.badges.map(b => b.name).join(', '))}">${s.badges.length} badge${s.badges.length === 1 ? '' : 's'}</span>` : '-') },
    { label: '', html: s => `<button class="link" data-pin="${s.id}" data-name="${esc(s.fullName)}">Reset PIN</button><button class="link danger" data-remove="${s.id}" data-name="${esc(s.fullName)}">Remove</button>`, cls: 'actions' }
  ], data.students, { input: $('search'), count: $('count'), sortIdx: 0, search: s => `${s.fullName} ${s.sortName} ${s.studentNo}`,
    filter: FILTERS[document.querySelector('#filter .on').dataset.f] });
}

$('filter').onclick = e => {
  const b = e.target.closest('button');
  if (!b) return;
  document.querySelectorAll('#filter button').forEach(x => x.classList.toggle('on', x === b));
  table.setFilter(FILTERS[b.dataset.f]);
};

$('roster').addEventListener('click', async e => {
  const pinId = e.target.dataset.pin, removeId = e.target.dataset.remove;
  if (pinId) {
    if (!confirm(`Give ${e.target.dataset.name} a new PIN? Their old PIN will stop working.`)) return;
    const { ok, data } = await api(`/api/students/${pinId}/reset-pin`, 'POST');
    note($('rosterMsg'), ok, ok ? data.message : data.error);
  }
  if (removeId) {
    if (!confirm(`Remove ${e.target.dataset.name} from the class? Their progress will be deleted.`)) return;
    const { ok, data } = await api(`/api/students/${removeId}`, 'DELETE');
    note($('rosterMsg'), ok, ok ? data.message : data.error);
    if (ok) loadRoster();
  }
});

$('addToggle').onclick = () => { $('addCard').classList.toggle('hidden'); $('firstName').focus(); };

$('studentForm').addEventListener('submit', async e => {
  e.preventDefault();
  const { ok, data } = await api('/api/students', 'POST',
    { firstName: $('firstName').value, middleName: $('middleName').value, lastName: $('lastName').value });
  note($('studentMsg'), ok, ok ? data.message : data.error);
  if (ok) { $('studentForm').reset(); loadRoster(); }
});

teacherNav('Students');
loadRoster();

/* US-25 Add another class */
$('classToggle').onclick = () => { $('classCard').classList.toggle('hidden'); $('className').focus(); };
if (location.hash === '#newclass') $('classCard').classList.remove('hidden');
$('classForm').addEventListener('submit', async e => {
  e.preventDefault();
  const { ok, data } = await api('/api/homerooms', 'POST', { name: $('className').value, grade: $('classGrade').value });
  note($('classMsg'), ok, ok ? data.message : data.error);
  if (ok) setTimeout(() => (location.href = 't-students.html'), 1200);
});

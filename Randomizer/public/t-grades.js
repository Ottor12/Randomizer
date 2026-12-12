/**
 * File:    t-grades.js
 * Author:  Jessica Ottor
 * Version: 3.1 (Iteration 3 polish)
 * Purpose: Teacher Grades page: class grades by category with CSV and Excel
 *          export (US-16), and a saved link to the school gradebook (US-17).
 */
const pct = v => (v === null || v === undefined ? '-' : v + '%');

async function load() {
  await teacherNav('Grades');
  const g = (await api('/api/grades')).data;
  const cell = v => `<span class="score ${scoreClass(v)}">${pct(v)}</span>`;
  smartTable($('gTable'), [
    { label: 'Student', key: 'name', html: r => person(r), cls: 'first' },
    { label: 'ID', key: 'studentNo', html: r => esc(r.studentNo) },
    ...g.categories.map(c => ({ label: `${catDot(c)}${esc(c)}`, key: r => r.byCategory[c], html: r => cell(r.byCategory[c]) })),
    { label: 'Overall', key: 'overall', html: r => `<b>${cell(r.overall)}</b>` },
    { label: 'Topics', key: 'topicsDone', html: r => r.topicsDone }
  ], g.rows, { input: $('search'), count: $('count'), sortIdx: 0, search: r => `${r.name} ${r.studentNo}`,
    footer: `<tr class="avgrow"><td class="first">Class average</td><td></td>${g.categories.map(c => `<td>${cell(g.classAverage[c])}</td>`).join('')}<td>${cell(g.classOverall)}</td><td></td></tr>` });
  showGradebook(g.gradebookUrl);
}

function showGradebook(url) {
  $('gbUrl').value = url || '';
  $('gbOpen').classList.toggle('hidden', !url);
  if (url) $('gbOpen').href = url;
}

$('gbForm').addEventListener('submit', async e => {
  e.preventDefault();
  const { ok, data } = await api('/api/gradebook', 'PUT', { url: $('gbUrl').value });
  note($('gbMsg'), ok, ok ? data.message : data.error);
  if (ok) showGradebook(data.gradebookUrl);
});

load();

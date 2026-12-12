/**
 * File:    t-assignments.js
 * Author:  Jessica Ottor
 * Version: 3.1 (Iteration 3 polish)
 * Purpose: Teacher Assignments page (US-12): assign a topic to the class with
 *          a due date, see how many students finished it, remove it.
 */
async function loadTopics() {
  const lib = (await api('/api/library')).data;
  $('aTopic').innerHTML = '<option value="">Choose a topic</option>' +
    lib.map(c => `<optgroup label="${esc(c.name)}">${c.topics.map(t => `<option value="${t.id}">${esc(t.title)}</option>`).join('')}</optgroup>`).join('');
  const d = new Date(); d.setDate(d.getDate() + 7);
  $('aDue').value = d.toISOString().slice(0, 10);
}

async function loadAssignments() {
  const a = (await api('/api/assignments')).data;
  $('aRows').innerHTML = a.length ? a.map(x => `<tr>
      <td><b>${esc(x.title)}</b></td><td>${catDot(x.category)}${esc(x.category)}</td>
      <td>${esc(x.dueDate)} ${x.overdue ? '<span class="pill late">Overdue</span>' : `<span class="pill soon">${x.daysLeft} day${x.daysLeft === 1 ? '' : 's'} left</span>`}</td>
      <td>${x.doneCount} of ${x.totalStudents}<div class="xpbar"><i style="width:${x.totalStudents ? Math.round(100 * x.doneCount / x.totalStudents) : 0}%;background:${catColor(x.category, true)}"></i></div></td>
      <td><button class="link danger" data-del="${x.id}" data-title="${esc(x.title)}">Remove</button></td></tr>`).join('')
    : '<tr><td class="sub" colspan="5">Nothing assigned yet.</td></tr>';
}

$('assignForm').addEventListener('submit', async e => {
  e.preventDefault();
  const { ok, data } = await api('/api/assignments', 'POST', { topicId: $('aTopic').value, dueDate: $('aDue').value });
  note($('assignMsg'), ok, ok ? data.message : data.error);
  if (ok) loadAssignments();
});

$('aRows').addEventListener('click', async e => {
  if (!e.target.dataset.del) return;
  if (!confirm(`Remove the assignment "${e.target.dataset.title}"? Scores are kept.`)) return;
  const { ok, data } = await api(`/api/assignments/${e.target.dataset.del}`, 'DELETE');
  note($('aMsg'), ok, ok ? data.message : data.error);
  if (ok) loadAssignments();
});

teacherNav('Assignments');
loadTopics();
loadAssignments();

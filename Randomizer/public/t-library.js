/**
 * File:    t-library.js
 * Author:  Jessica Ottor
 * Version: 3.0 (Iteration 3)
 * Purpose: Teacher Library page: browse topics (US-4), add a topic (US-5),
 *          edit or remove your own topics (US-15) and write quiz questions
 *          for them (US-14).
 */
let library = [];
let editingId = null;
let questionTopic = null;

async function loadLibrary() {
  library = (await api('/api/library')).data;
  if (!$('category').options.length)
    $('category').innerHTML = '<option value="">Choose a category</option>' + library.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
  $('library').innerHTML = library.map(c => `
    <div class="cat" data-category="${esc(c.name)}" style="border-top:4px solid ${catColor(c.name, true)}">
      <h3>${esc(c.name)} <small>${c.topics.length} topics</small></h3>
      ${c.topics.map(t => `<div class="topic">
        <b>${esc(t.title)}${t.addedByMe ? '<span class="new">Added by you</span>' : ''}</b>
        <p>${esc(t.description)}</p>
        ${t.link ? `<a href="${esc(t.link)}" target="_blank" rel="noopener">Open website</a> | ` : ''}<span class="sub">${t.completedBy} done | ${t.hasQuiz ? 'has a quiz' : 'explore only'}</span>
        ${t.addedByMe ? `<div class="row tight"><button class="link" data-edit="${t.id}">Edit</button>
          <button class="link" data-questions="${t.id}" data-title="${esc(t.title)}">Questions</button>
          <button class="link danger" data-del="${t.id}" data-title="${esc(t.title)}">Remove</button></div>` : ''}
      </div>`).join('')}
    </div>`).join('');
}

function findTopic(id) {
  for (const c of library) for (const t of c.topics) if (t.id === Number(id)) return { ...t, categoryId: c.id };
}

function resetForm() {
  editingId = null;
  $('addForm').reset();
  $('formTitle').textContent = 'Add a topic or website';
  $('addBtn').textContent = 'Add to library';
  $('cancelEdit').classList.add('hidden');
}

/* US-5 add, US-15 save edits */
$('addForm').addEventListener('submit', async e => {
  e.preventDefault();
  const body = { title: $('title').value, categoryId: $('category').value, description: $('description').value, link: $('link').value };
  const { ok, data } = editingId ? await api(`/api/topics/${editingId}`, 'PUT', body) : await api('/api/topics', 'POST', body);
  note($('addMsg'), ok, ok ? data.message : data.error);
  if (ok) { resetForm(); loadLibrary(); }
});
$('cancelEdit').onclick = () => { resetForm(); note($('addMsg'), true, ''); };

$('library').addEventListener('click', async e => {
  const d = e.target.dataset;
  if (d.edit) {               // US-15 edit: fill the form at the top
    const t = findTopic(d.edit);
    editingId = t.id;
    $('title').value = t.title; $('category').value = t.categoryId; $('description').value = t.description; $('link').value = t.link || '';
    $('formTitle').textContent = `Edit "${t.title}"`;
    $('addBtn').textContent = 'Save changes';
    $('cancelEdit').classList.remove('hidden');
    $('addCard').scrollIntoView({ behavior: 'smooth' });
  }
  if (d.del) {                // US-15 remove
    if (!confirm(`Remove "${d.title}"? Its questions, scores and assignments will be deleted.`)) return;
    const { ok, data } = await api(`/api/topics/${d.del}`, 'DELETE');
    note($('libMsg'), ok, ok ? data.message : data.error);
    if (ok) loadLibrary();
  }
  if (d.questions) {          // US-14 open the question editor
    questionTopic = Number(d.questions);
    $('qTitle').textContent = `Quiz questions: ${d.title}`;
    $('qCard').classList.remove('hidden');
    note($('qMsg'), true, '');
    await loadQuestions();
    $('qCard').scrollIntoView({ behavior: 'smooth' });
  }
});

/* US-14 questions */
async function loadQuestions() {
  const { data } = await api(`/api/topics/${questionTopic}/questions`);
  $('qList').innerHTML = data.length
    ? data.map(q => `<li><b>${esc(q.prompt)}</b> <button class="link danger" data-qdel="${q.id}">Remove</button>
        <div class="sub">${q.choices.map((c, i) => i === q.answer ? `<u>${esc(c)}</u> (correct)` : esc(c)).join(' | ')}</div></li>`).join('')
    : '<li class="sub">No questions yet.</li>';
}
$('qList').addEventListener('click', async e => {
  if (!e.target.dataset.qdel) return;
  const { ok, data } = await api(`/api/questions/${e.target.dataset.qdel}`, 'DELETE');
  note($('qMsg'), ok, ok ? data.message : data.error);
  loadQuestions(); loadLibrary();
});
$('qForm').addEventListener('submit', async e => {
  e.preventDefault();
  const picked = document.querySelector('input[name=qAns]:checked');
  const body = { prompt: $('qPrompt').value, choices: [...document.querySelectorAll('.ch')].map(i => i.value), answer: picked ? picked.value : null };
  const { ok, data } = await api(`/api/topics/${questionTopic}/questions`, 'POST', body);
  note($('qMsg'), ok, ok ? data.message : data.error);
  if (ok) { $('qForm').reset(); loadQuestions(); loadLibrary(); }
});
$('qClose').onclick = () => $('qCard').classList.add('hidden');

teacherNav('Library');
loadLibrary();

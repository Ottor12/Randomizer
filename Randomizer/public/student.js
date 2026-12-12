/**
 * File:    student.js
 * Author:  Jessica Ottor
 * Version: 4.0 (Iteration 4)
 * Purpose: Student Class Mode page: assigned topics first (US-13), level,
 *          XP, streak and badges (US-10), the category wheel with 2 re-spins
 *          (US-8), and quizzes or exploring a topic to earn XP (US-9).
 */
let topic = null;          // the topic on screen (from the wheel or an assignment)
let categories = [];
let rotation = 0;
let spinning = false;

/* ---------- US-10 ---------- */
async function loadMe() {
  const data = await refreshChip();
  $('hi').textContent = `Hi, ${data.name}!`;
  $('room').textContent = data.homeroom;
  $('level').textContent = `Level ${data.level}`;
  $('xpFill').style.width = `${data.xpIntoLevel}%`;
  $('xpLine').textContent = `${data.xp} XP total | ${data.xpPerLevel - data.xpIntoLevel} XP to Level ${data.level + 1}`;
  $('streak').textContent = data.streak;
  $('done').textContent = data.topicsDone;
  $('badges').innerHTML = data.badges.length
    ? data.badges.map(b => `<span class="badge" title="${esc(b.rule)}">${esc(b.name)}</span>`).join(' ')
    : '<span class="sub">None yet. Finish your first topic to earn one.</span>';
  $('catRows').innerHTML = data.categories.map(c => `<tr><td><span class="catdot" style="background:${catColor(c.name, true)}"></span>${esc(c.name)}</td>
    <td>${c.done} of ${c.total}</td>
    <td><div class="xpbar"><i style="width:${c.total ? Math.round(100 * c.done / c.total) : 0}%;background:${catColor(c.name, true)}"></i></div></td></tr>`).join('');
  return data;
}

/* ---------- US-13 assigned topics ---------- */
let assignments = [];
async function loadAssignments() {
  assignments = (await api('/api/student/assignments')).data;
  $('assignCard').classList.toggle('hidden', assignments.length === 0);
  $('assignList').innerHTML = assignments.map(a => `
    <div class="assign ${a.done ? 'done' : ''}" style="border-left-color:${catColor(a.category, true)}">
      <div><span class="sub">${esc(a.category)}</span><b>${esc(a.title)}</b>
        <span class="due ${a.overdue && !a.done ? 'late' : ''}">${a.done ? (a.myScore !== null ? `Done | ${a.myScore}%` : 'Done') : a.overdue ? 'Overdue' : a.daysLeft === 0 ? 'Due today' : `Due in ${a.daysLeft} day${a.daysLeft === 1 ? '' : 's'}`}</span></div>
      <button data-start="${a.topicId}" class="${a.done ? 'secondary' : ''}">${a.done ? 'Try again' : 'Start'}</button>
    </div>`).join('');
}
$('assignList').addEventListener('click', e => {
  const id = Number(e.target.dataset.start);
  if (!id) return;
  const a = assignments.find(x => x.topicId === id);
  showTopic({ id: a.topicId, title: a.title, description: a.description, link: a.link, category: a.category,
    hasQuiz: a.hasQuiz, done: a.done, bestScore: a.myScore }, null);
  $('spinCard').scrollIntoView({ behavior: 'smooth' });
});

/* ---------- US-8 the wheel ---------- */
const pt = (r, deg) => [r * Math.sin(deg * Math.PI / 180), -r * Math.cos(deg * Math.PI / 180)];

function drawWheel() {
  const n = categories.length, step = 360 / n;
  $('wheel').innerHTML = categories.map((c, i) => {
    const [x1, y1] = pt(100, i * step), [x2, y2] = pt(100, (i + 1) * step);
    const mid = i * step + step / 2;
    return `<path d="M0 0 L${x1} ${y1} A100 100 0 0 1 ${x2} ${y2} Z" fill="${catColor(c.name)}" stroke="#fff" stroke-width="2"/>
      <text transform="rotate(${mid}) translate(0 -66)" text-anchor="middle" dominant-baseline="middle" class="slice">${esc(c.name)}</text>`;
  }).join('') + '<circle r="100" fill="none" stroke="#1a5fb4" stroke-width="3"/>';
}

/** Turns the wheel so the category lands under the pointer. Resolves when it stops. */
function spinTo(categoryName, turns = 5, duration = 3500) {
  const n = categories.length, step = 360 / n;
  const i = Math.max(0, categories.findIndex(c => c.name === categoryName));
  const centre = i * step + step / 2;
  const jitter = (Math.random() - 0.5) * step * 0.6;
  const target = rotation + turns * 360 + (((-centre - jitter - rotation) % 360) + 360) % 360;
  const travel = target - rotation;
  $('wheel').style.transition = duration ? `transform ${duration}ms cubic-bezier(0.33, 1, 0.68, 1)` : 'none';
  $('wheel').style.transform = `rotate(${target}deg)`;
  const ticks = duration ? Math.floor(travel / step) : 0;   // one tick per slice, slowing down with the wheel
  for (let k = 1; k <= ticks; k++) setTimeout(sound.tick, (1 - Math.cbrt(1 - k / ticks)) * duration);
  rotation = target;
  return new Promise(done => setTimeout(done, duration + 100));
}

/** Shows a topic card. respinsLeft is null when the topic came from an assignment. */
function showTopic(t, respinsLeft) {
  topic = t;
  $('quizCard').classList.add('hidden');
  note($('exploreMsg'), true, '');
  $('wheelHint').classList.add('hidden');
  $('topicBox').classList.remove('hidden');
  $('topicBox').style.borderLeftColor = catColor(t.category, true);
  $('topicBox').style.background = catColor(t.category) + '33';
  $('tCat').textContent = t.category + (respinsLeft === null ? ' | assigned by your teacher' : '');
  $('tTitle').textContent = t.title;
  $('tDesc').textContent = t.description;
  $('tDone').textContent = t.done ? (t.bestScore !== null ? `You've done this one before. Best score: ${t.bestScore}%` : `You've explored this one before.`) : '';
  $('tLink').classList.toggle('hidden', !t.link);
  if (t.link) $('tLink').href = t.link;
  $('quizBtn').classList.toggle('hidden', !t.hasQuiz);
  $('exploreBtn').classList.toggle('hidden', t.hasQuiz);
  if (respinsLeft !== null) showRespins(respinsLeft, true); else $('respinBtn').classList.add('hidden');
  flash($('topicBox'));
}

function showRespins(left, hasTopic) {
  $('respins').innerHTML = `Re-spins left: ${[0, 1].map(i => `<span class="dot ${i < left ? 'on' : ''}"></span>`).join('')}`;
  $('respinBtn').classList.toggle('hidden', !hasTopic);
  $('respinBtn').disabled = left <= 0;
  $('respinBtn').textContent = left > 0 ? `Spin again (${left} left)` : 'No re-spins left';
}

async function spin() {
  if (spinning) return;
  spinning = true;
  $('spinBtn').disabled = true; $('respinBtn').disabled = true;
  note($('exploreMsg'), true, '');
  $('quizCard').classList.add('hidden');
  const { ok, data } = await api('/api/student/spin', 'POST');
  if (!ok) {
    note($('exploreMsg'), false, data.error); sound.wrong();
    spinning = false; $('spinBtn').disabled = false; showRespins(0, true);
    return;
  }
  $('topicBox').classList.add('hidden');
  await spinTo(data.topic.category);
  sound.right();
  showTopic(data.topic, data.respinsLeft);
  spinning = false; $('spinBtn').disabled = false;
}
$('spinBtn').onclick = spin;
$('respinBtn').onclick = spin;

async function loadWheel(me) {
  categories = (await api('/api/student/categories')).data;
  drawWheel();
  if (me.activeTopic) { await spinTo(me.activeTopic.category, 0, 0); showTopic(me.activeTopic, me.respinsLeft); }
  else showRespins(me.respinsLeft, false);
}

/** After finishing any topic: refresh everything; the wheel is ready again if it was the wheel's topic. */
async function afterFinish() {
  const doneBefore = assignments.filter(a => a.done).length;
  const me = await loadMe();
  await loadAssignments();
  if (assignments.filter(a => a.done).length > doneBefore) {
    setTimeout(sound.fanfare, 900);
    $('wheelHint').textContent = 'Assignment finished! Your teacher will see it.';
    $('wheelHint').classList.remove('hidden');
  }
  if (!me.activeTopic) {
    showRespins(me.respinsLeft, false);
    $('wheelHint').textContent = 'Nice work! Spin the wheel for your next topic.';
    $('wheelHint').classList.remove('hidden');
  }
}

/* ---------- US-9 explore a topic that has no quiz ---------- */
$('exploreBtn').onclick = async () => {
  const { ok, data } = await api(`/api/student/topics/${topic.id}/explore`, 'POST');
  if (ok && data.xpEarned) sound.right();
  if (ok && data.newBadges.length) { setTimeout(sound.badge, 400); flash($('badges')); }
  note($('exploreMsg'), ok, ok ? data.message + (data.newBadges.length ? ` New badge: ${data.newBadges.join(', ')}` : '') : data.error);
  if (ok) afterFinish();
};

/* ---------- US-9 quiz ---------- */
$('quizBtn').onclick = async () => {
  const { ok, data } = await api(`/api/student/topics/${topic.id}/quiz`);
  if (!ok) return note($('exploreMsg'), false, data.error);
  $('quizTitle').textContent = `Quiz: ${data.topic.title}`;
  $('quizCard').style.borderTopColor = catColor(topic.category, true);
  $('quizForm').innerHTML = data.questions.map((q, i) => `
    <fieldset class="q"><legend>${i + 1}. ${esc(q.prompt)}</legend>
      ${q.choices.map((c, j) => `<label id="opt-${q.id}-${j}"><input type="radio" name="${q.id}" value="${j}"> ${esc(c)}</label>`).join('')}
    </fieldset>`).join('');
  $('result').classList.add('hidden');
  $('submitQuiz').disabled = false;
  note($('quizMsg'), true, '');
  $('quizCard').classList.remove('hidden');
  $('quizCard').scrollIntoView({ behavior: 'smooth' });
};

$('submitQuiz').onclick = async () => {
  const answers = {};
  new FormData($('quizForm')).forEach((v, k) => (answers[k] = Number(v)));
  const { ok, data } = await api(`/api/student/topics/${topic.id}/quiz`, 'POST', { answers });
  if (!ok) return note($('quizMsg'), false, data.error);
  note($('quizMsg'), true, '');
  data.results.forEach(r => {
    $(`opt-${r.questionId}-${r.answer}`).classList.add('right');
    if (!r.correct) $(`opt-${r.questionId}-${answers[r.questionId]}`).classList.add('wrong');
  });
  $('quizForm').querySelectorAll('input').forEach(i => (i.disabled = true));
  if (data.correct === data.total) sound.right(); else if (data.correct === 0) sound.wrong();
  else { sound.right(); setTimeout(sound.wrong, 400); }
  if (data.newBadges.length) { setTimeout(sound.badge, 700); setTimeout(() => flash($('badges')), 300); }
  $('submitQuiz').disabled = true;
  $('result').innerHTML = `<b>${data.correct} of ${data.total} right (${data.percent}%)</b> | +${data.xpEarned} XP` +
    (data.xpEarned === 0 && data.correct > 0 ? ' (retakes only earn XP for beating your best)' : '') +
    ` | You are now Level ${data.level} with ${data.totalXp} XP` +
    (data.newBadges.length ? `<br>New badge: ${data.newBadges.map(esc).join(', ')}` : '');
  $('result').classList.remove('hidden');
  afterFinish();
};

(async () => {
  await studentHeader('class');
  const me = await loadMe();
  await loadAssignments();
  await loadWheel(me);
})();

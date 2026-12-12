/**
 * File:    home-stories.js
 * Author:  Jessica Ottor
 * Version: 4.0 (Iteration 4)
 * Purpose: Home Mode Stories page (US-19): a shelf of short stories; read
 *          one, answer 2 questions, earn XP the first time.
 */
let story = null;

async function loadShelf() {
  const list = (await api('/api/student/stories')).data;
  const sum = (await api('/api/student/home')).data;
  $('homeLine').textContent = `Stories read: ${sum.storiesRead} of ${sum.storiesTotal} | Games played: ${sum.gamesPlayed} | XP earned at home: ${sum.homeXp}`;
  $('storyGrid').innerHTML = list.map(s => `
    <button class="storycard" data-id="${s.id}" style="border-top-color:${catColor(s.category, true)};background:${catColor(s.category)}40">
      <span class="sub">${esc(s.category)}</span><b>${esc(s.title)}</b><span class="sub">${s.read ? 'Read' : 'New'}</span>
    </button>`).join('');
}

$('storyGrid').addEventListener('click', async e => {
  const card = e.target.closest('.storycard');
  if (!card) return;
  sound.page();
  story = (await api(`/api/student/stories/${card.dataset.id}`)).data;
  $('sCat').textContent = story.category;
  $('sTitle').textContent = story.title;
  $('sBody').innerHTML = story.paragraphs.map(p => `<p>${esc(p)}</p>`).join('');
  $('reader').style.borderTopColor = catColor(story.category, true);
  $('sForm').innerHTML = story.questions.map((q, i) => `
    <fieldset class="q"><legend>${i + 1}. ${esc(q.prompt)}</legend>
      ${q.choices.map((c, j) => `<label id="sopt-${q.id}-${j}"><input type="radio" name="${q.id}" value="${j}"> ${esc(c)}</label>`).join('')}
    </fieldset>`).join('');
  $('sCheck').disabled = false;
  $('sResult').classList.add('hidden');
  note($('sMsg'), true, '');
  $('shelf').classList.add('hidden');
  $('reader').classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

$('sCheck').onclick = async () => {
  const answers = {};
  new FormData($('sForm')).forEach((v, k) => (answers[k] = Number(v)));
  const { ok, data } = await api(`/api/student/stories/${story.id}`, 'POST', { answers });
  if (!ok) return note($('sMsg'), false, data.error);
  data.results.forEach(r => {
    $(`sopt-${r.questionId}-${r.answer}`).classList.add('right');
    if (!r.correct) $(`sopt-${r.questionId}-${answers[r.questionId]}`).classList.add('wrong');
  });
  $('sForm').querySelectorAll('input').forEach(i => (i.disabled = true));
  $('sCheck').disabled = true;
  data.correct === data.total ? sound.right() : sound.wrong();
  if (data.newBadges.length) setTimeout(sound.badge, 600);
  $('sResult').innerHTML = `<b>${data.correct} of ${data.total} right</b> | ` +
    (data.firstTime ? rewardLine(data.xpEarned, data.newBadges) : 'You read this one before, so no extra XP. Try a new story!');
  $('sResult').classList.remove('hidden');
  refreshChip();
};

$('sBack').onclick = () => { sound.page(); $('reader').classList.add('hidden'); $('shelf').classList.remove('hidden'); loadShelf(); };

(async () => { await studentHeader('home'); homeTabs('Stories'); loadShelf(); })();

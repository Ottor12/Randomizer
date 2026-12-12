/**
 * File:    home-games.js
 * Author:  Jessica Ottor
 * Version: 4.0 (Iteration 4)
 * Purpose: Home Mode Games page (US-20): Math Sprint (60 seconds of sums)
 *          and Word Scramble (5 words with clues). The server makes the
 *          questions and checks the answers.
 */
let problems = [], current = 0, mathAnswers = {}, right = 0, timer = null;

function showOnly(id) {
  ['gamePick', 'mathCard', 'scrCard'].forEach(x => $(x).classList.toggle('hidden', x !== id));
}

/* ---------- Math Sprint ---------- */
$('mathStart').onclick = async () => {
  const g = (await api('/api/student/games/math')).data;
  problems = g.problems; current = 0; mathAnswers = {}; right = 0;
  showOnly('mathCard');
  $('mathResult').classList.add('hidden'); $('mathBack').classList.add('hidden');
  // 3, 2, 1, Go! countdown with beeps
  $('mathForm').classList.add('hidden');
  for (const n of ['3', '2', '1']) { $('problem').textContent = n; $('timer').textContent = ''; sound.beep(); flash($('problem')); await new Promise(r => setTimeout(r, 700)); }
  sound.go();
  $('mathForm').classList.remove('hidden');
  $('problem').textContent = problems[0].text;
  $('mathCount').textContent = 'Answered: 0';
  $('mathAns').value = ''; $('mathAns').focus();
  let left = g.seconds;
  $('timer').textContent = left; $('timer').classList.remove('low');
  timer = setInterval(() => {
    left -= 1; $('timer').textContent = left;
    if (left <= 10) $('timer').classList.add('low');
    if (left <= 5 && left > 0) sound.warn();
    if (left <= 0) finishMath();
  }, 1000);
};

$('mathForm').addEventListener('submit', e => {
  e.preventDefault();
  const v = $('mathAns').value.trim();
  if (v === '') return;
  mathAnswers[problems[current].id] = Number(v);
  sound.tick();
  current += 1;
  $('mathCount').textContent = `Answered: ${current}`;
  $('mathAns').value = '';
  if (current >= problems.length) return finishMath();
  $('problem').textContent = problems[current].text;
  flash($('problem'));
});

async function finishMath() {
  clearInterval(timer);
  $('mathForm').classList.add('hidden');
  $('problem').textContent = "Time's up!";
  const { data } = await api('/api/student/games/math', 'POST', { answers: mathAnswers });
  data.correct ? sound.right() : sound.wrong();
  $('mathResult').innerHTML = `<b>${data.correct} right out of ${data.tried} answered</b> | ${rewardLine(data.xpEarned, data.newBadges)}`;
  $('mathResult').classList.remove('hidden');
  $('mathBack').classList.remove('hidden');
  refreshChip();
}
$('mathBack').onclick = () => showOnly('gamePick');

/* ---------- Word Scramble ---------- */
$('scrStart').onclick = async () => {
  const g = (await api('/api/student/games/scramble')).data;
  showOnly('scrCard');
  $('scrResult').classList.add('hidden'); $('scrBack').classList.add('hidden'); $('scrCheck').disabled = false;
  $('scrForm').innerHTML = g.words.map(w => `
    <div class="scr" id="scr-${w.id}">
      <div class="letters">${w.letters.split('').map(l => `<span>${esc(l)}</span>`).join('')}</div>
      <div class="sub">Clue: ${esc(w.hint)} (${w.length} letters)</div>
      <input name="${w.id}" maxlength="${w.length}" autocomplete="off" aria-label="Your word">
    </div>`).join('');
};

$('scrCheck').onclick = async () => {
  const answers = {};
  new FormData($('scrForm')).forEach((v, k) => (answers[k] = v));
  const { data } = await api('/api/student/games/scramble', 'POST', { answers });
  data.results.forEach((r, i) => {
    setTimeout(() => (r.correct ? sound.pop() : sound.warn()), i * 220);
    const box = $(`scr-${r.id}`);
    box.classList.add(r.correct ? 'right' : 'wrong');
    if (!r.correct) box.insertAdjacentHTML('beforeend', `<div class="sub">The word was ${esc(r.word)}</div>`);
  });
  $('scrForm').querySelectorAll('input').forEach(i => (i.disabled = true));
  $('scrCheck').disabled = true;
  setTimeout(() => (data.correct >= 3 ? sound.fanfare() : data.correct ? sound.right() : sound.wrong()), data.results.length * 220 + 100);
  $('scrResult').innerHTML = `<b>${data.correct} of ${data.total} words</b> | ${rewardLine(data.xpEarned, data.newBadges)}`;
  $('scrResult').classList.remove('hidden');
  $('scrBack').classList.remove('hidden');
  refreshChip();
};
$('scrBack').onclick = () => showOnly('gamePick');

(async () => { await studentHeader('home'); homeTabs('Games'); })();

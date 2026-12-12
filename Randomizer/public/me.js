/**
 * File:    me.js
 * Author:  Jessica Ottor
 * Version: 4.0 (Iteration 4)
 * Purpose: Student My Home page (opened from the Randomizer logo): all of
 *          the student's progress, their rank, badges, category progress,
 *          recent activity, an avatar picker, and the opt-in class top 5.
 */
let me = null, pickIcon = null, pickColor = null;

/** One upbeat line that points out how well the student is doing. */
function highlight(d) {
  if (d.xp === 0) return 'Welcome! Spin the wheel in Class Mode to earn your first XP.';
  const parts = [];
  if (d.streak >= 3) parts.push(`You're on a ${d.streak}-day streak!`);
  if (d.bestCategory) parts.push(`Your strongest category is ${d.bestCategory}.`);
  if (d.rank.next) parts.push(`${d.rank.next.xpNeeded - d.xp} XP to become a ${d.rank.next.name}.`);
  else parts.push('You reached the top rank. Amazing work!');
  return parts.join(' ');
}

const ago = t => {
  const days = Math.floor((Date.now() - new Date(t.replace(' ', 'T'))) / 86400000);
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
};

async function load() {
  await studentHeader('class');
  document.body.classList.add('memode');
  me = (await api('/api/student/overview')).data;
  $('bigAvatar').innerHTML = avatarHTML(me.avatar, me.avatarColor, 96);
  $('hi').textContent = `Hi, ${me.firstName}!`;
  $('fullName').textContent = `${me.fullName} | ${me.homeroom}`;
  $('rankPill').textContent = me.rank.name;
  $('rankPill').style.background = me.rank.color;
  $('levelLine').textContent = `Level ${me.level}`;
  $('xpFill').style.width = `${me.xpIntoLevel}%`;
  $('xpFill').style.background = me.rank.color;
  $('xpLine').textContent = `${me.xpPerLevel - me.xpIntoLevel} XP to Level ${me.level + 1}`;
  $('highlight').textContent = highlight(me);
  $('hero').style.borderTopColor = me.rank.color;

  floatBubbles([['tXp', me.xp], ['tStreak', me.streak], ['tTopics', me.topicsDone],
    ['tBadges', me.allBadges.filter(b => b.earned).length, ` of ${me.allBadges.length}`],
    ['tStories', me.home.storiesRead], ['tGames', me.home.gamesPlayed]]);

  $('ladder').innerHTML = me.ranks.slice().reverse().map(r => {
    const state = r.name === me.rank.name ? 'now' : me.level >= r.level ? 'past' : 'locked';
    return `<li class="${state}"><span class="rdot" style="background:${state === 'locked' ? '#ccc' : r.color}"></span>
      <b>${esc(r.name)}</b><span class="sub">Level ${r.level}+</span>${state === 'now' ? '<span class="you">You are here</span>' : ''}</li>`;
  }).join('');

  $('badgeGrid').innerHTML = me.allBadges.map(b => `
    <div class="bcard ${b.earned ? 'earned' : 'locked'}"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M12 3l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.5-4.8 2.5.9-5.4-3.9-3.8 5.4-.8z"/></svg>
      <b>${esc(b.name)}</b><span>${esc(b.rule)}</span></div>`).join('');

  $('catGrid').innerHTML = me.categories.map(c => `
    <div class="catcard" style="border-top-color:${catColor(c.name, true)}">
      <div class="spread"><b>${esc(c.name)}</b><span class="sub">${c.done} of ${c.total}</span></div>
      <div class="xpbar wide"><i style="width:${c.total ? Math.round(100 * c.done / c.total) : 0}%;background:${catColor(c.name, true)}"></i></div>
      <span class="sub">${c.avgScore !== null ? `Average quiz score ${c.avgScore}%` : 'No quiz scores yet'}</span>
    </div>`).join('');

  const a = me.assignments;
  $('assignSum').innerHTML = a.total
    ? `<div class="asum"><span class="pill ok">${a.done} done</span><span class="pill soon">${a.dueSoon} due soon</span>${a.overdue ? `<span class="pill late">${a.overdue} overdue</span>` : ''}</div>`
    : '<p class="sub">Nothing assigned right now.</p>';

  $('recent').innerHTML = me.recent.length ? me.recent.map(r => {
    const label = r.kind === 'topic' ? (r.score !== null ? `Quiz: ${r.what} (${r.score}%)` : `Explored: ${r.what}`)
      : r.kind === 'story' ? `Read: ${r.what}` : `Played: ${r.what}`;
    return `<li><span class="rk ${r.kind === 'topic' ? 'cls' : 'hm'}"></span>${esc(label)}<span class="sub">${ago(r.at)}</span></li>`;
  }).join('') : '<li class="sub">Nothing yet. Your activity will show here.</li>';

  drawBoard();
  $('boardToggle').checked = me.onBoard;
}

function drawBoard() {
  $('board').innerHTML = me.board.length ? me.board.map((b, i) => `
    <li class="${b.me ? 'mine' : ''}"><span class="place">${i + 1}</span>${avatarHTML(b.avatar, b.avatarColor, 30)}
      <b>${esc(b.name)}</b><span class="sub">${esc(b.rank)} | ${b.xp} XP</span></li>`).join('')
    : '<li class="sub">No one has joined yet.</li>';
}

$('boardToggle').onchange = async () => {
  await api('/api/student/profile', 'PUT', { onBoard: $('boardToggle').checked });
  me = (await api('/api/student/overview')).data;
  drawBoard();
};

/* ---------- Number bubbles: float around, land in place, then count up ---------- */
let bubblesShown = false;
function floatBubbles(values) {
  const set = (id, v, tail = '') => { $(id).textContent = v + tail; };
  const calm = bubblesShown || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (calm) { values.forEach(([id, v, tail]) => set(id, v, tail)); return; }
  bubblesShown = true;
  // Welcome chime once per sign in
  try { if (!sessionStorage.getItem('welcomed')) { sessionStorage.setItem('welcomed', '1'); setTimeout(sound.welcome, 300); } } catch (e) { /* storage blocked */ }
  const tiles = values.map(([id]) => $(id).parentElement);
  values.forEach(([id, , tail]) => set(id, '?', ''));
  // 1. scatter: each bubble starts somewhere random and bobs
  tiles.forEach(t => {
    const x = (Math.random() - 0.5) * 360, y = (Math.random() - 0.5) * 140;
    t.classList.add('float');
    t.style.setProperty('--bob', (1.2 + Math.random()) + 's');
    t.style.transform = `translate(${x}px, ${y}px) scale(${0.7 + Math.random() * 0.4})`;
  });
  // 2. land one by one, then count up to the real number
  tiles.forEach((t, i) => setTimeout(() => {
    t.classList.remove('float'); t.classList.add('land');
    t.style.transform = 'translate(0, 0) scale(1)';
    setTimeout(() => {
      const [id, v, tail = ''] = values[i];
      const start = performance.now(), ms = 600;
      const step = now => {
        const k = Math.min(1, (now - start) / ms);
        set(id, Math.round(v * (1 - Math.pow(1 - k, 3))), tail);
        if (k < 1) requestAnimationFrame(step); else { t.classList.add('done'); sound.pop(); }
      };
      requestAnimationFrame(step);
    }, 700);
  }, 1400 + i * 220));
}

/* ---------- Avatar picker ---------- */
function drawPicker() {
  $('iconPick').innerHTML = me.avatars.map(id =>
    `<button type="button" class="pick ${id === pickIcon ? 'on' : ''}" data-icon="${id}" aria-label="${id}">${avatarHTML(id, pickColor, 48)}</button>`).join('');
  $('colorPick').innerHTML = me.avatarColors.map(c =>
    `<button type="button" class="swatch ${c === pickColor ? 'on' : ''}" data-color="${c}" style="background:${c}" aria-label="color ${c}"></button>`).join('');
}
$('lookBtn').onclick = () => {
  pickIcon = me.avatar; pickColor = me.avatarColor; drawPicker();
  $('lookCard').classList.remove('hidden'); $('lookCard').scrollIntoView({ behavior: 'smooth' });
};
$('lookCancel').onclick = () => $('lookCard').classList.add('hidden');
$('iconPick').onclick = e => { const b = e.target.closest('[data-icon]'); if (b) { pickIcon = b.dataset.icon; sound.tick(); drawPicker(); } };
$('colorPick').onclick = e => { const b = e.target.closest('[data-color]'); if (b) { pickColor = b.dataset.color; sound.tick(); drawPicker(); } };
$('lookSave').onclick = async () => {
  const { ok, data } = await api('/api/student/profile', 'PUT', { avatar: pickIcon, avatarColor: pickColor });
  note($('lookMsg'), ok, ok ? 'Saved! Looking good.' : data.error);
  if (ok) { sound.badge(); $('lookCard').classList.add('hidden'); load(); }
};

load();

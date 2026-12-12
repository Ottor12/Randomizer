/**
 * File:    student-common.js
 * Author:  Jessica Ottor
 * Version: 4.0 (Iteration 4)
 * Purpose: Shared code for every student page: the header with the
 *          Class Mode / Home Mode switch (US-18), level chip, sound button,
 *          sign out, category colors, sounds and JSON requests.
 */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Fetch JSON helper. Sends the student back to sign in if the session ended. */
async function api(url, method = 'GET', body) {
  const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  if (res.status === 401) { location.href = '/'; throw new Error('signed out'); }
  return { ok: res.ok, data: await res.json() };
}
function note(el, ok, text) { el.textContent = text; el.className = 'msg ' + (ok ? 'ok' : 'err'); }

/** One color per category: [soft fill, strong accent]. Used on the wheel, cards and bars. */
const CAT_COLORS = {
  Coding: ['#a9c5ea', '#2f6fb5'], Geography: ['#b5dbb0', '#3f8f3a'], History: ['#f6cf9f', '#b8701a'],
  Math: ['#efb3b4', '#c0474b'], Reading: ['#a9dcd7', '#23827a'], Science: ['#f2e2a0', '#9a7d0a']
};
const catColor = (name, strong) => (CAT_COLORS[name] || ['#cdbfe6', '#6d4fb3'])[strong ? 1 : 0];

/* ---------- Sounds (made in the browser, no audio files) ---------- */
let soundOn = true;
try { soundOn = localStorage.getItem('randomizerSound') !== 'off'; } catch (e) { /* storage blocked */ }
let audio = null;

/** Plays a short sequence of tones: [[frequency Hz, length s], ...]. */
function tones(notes, type = 'sine') {
  if (!soundOn) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    let t = audio.currentTime;
    notes.forEach(([freq, len]) => {
      const osc = audio.createOscillator(), gain = audio.createGain();
      osc.type = type; osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.15, t); gain.gain.exponentialRampToValueAtTime(0.001, t + len);
      osc.connect(gain); gain.connect(audio.destination); osc.start(t); osc.stop(t + len);
      t += len * 0.9;
    });
  } catch (e) { /* no audio support */ }
}
const sound = {
  right: () => tones([[880, 0.15], [1320, 0.2]]),
  wrong: () => tones([[220, 0.3]], 'triangle'),
  levelUp: () => tones([[523, 0.12], [659, 0.12], [784, 0.12], [1047, 0.3]]),
  badge: () => tones([[784, 0.15], [1175, 0.25]]),
  tick: () => tones([[1400, 0.02]], 'square'),
  // Iteration 4 sounds
  welcome: () => tones([[392, 0.12], [523, 0.12], [659, 0.12], [784, 0.25]], 'triangle'),
  pop: () => tones([[660, 0.04], [990, 0.06]]),
  whoosh: () => tones([[300, 0.05], [450, 0.05], [700, 0.05], [1000, 0.08]], 'sine'),
  page: () => tones([[1800, 0.015], [1200, 0.02]], 'triangle'),
  beep: () => tones([[880, 0.08]], 'square'),
  go: () => tones([[1320, 0.25]], 'square'),
  warn: () => tones([[520, 0.06]], 'square'),
  fanfare: () => tones([[523, 0.1], [523, 0.1], [523, 0.1], [698, 0.35], [880, 0.15], [1047, 0.4]], 'triangle')
};

/** Briefly highlights an element (level up, new badge, new topic). */
function flash(el) { if (!el) return; el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }

let lastLevel = null;

/** Draws the header. mode is 'class' or 'home'. Returns the student's data from /api/student/me. */
async function studentHeader(mode) {
  document.body.classList.add(mode === 'home' ? 'homemode' : 'classmode');
  $('nav').innerHTML = `<a class="logo" href="me.html" title="My Home: all my progress">Randomizer</a>
    <div class="modeswitch" role="tablist" aria-label="Mode">
      <a href="student.html" class="${mode === 'class' ? 'on' : ''}" role="tab">Class Mode</a>
      <a href="home-stories.html" class="${mode === 'home' ? 'on' : ''}" role="tab">Home Mode</a>
    </div>
    <div class="who"><a href="me.html" class="mechip" title="My Home"><span id="myAvatar"></span><span id="studentName"></span></a><span id="levelChip" class="chip"></span>
      <button class="ghost" id="soundBtn">Sound: on</button><button class="ghost" id="logout">Sign out</button></div>`;
  const showSound = () => { $('soundBtn').textContent = soundOn ? 'Sound: on' : 'Sound: off'; };
  $('soundBtn').onclick = () => {
    soundOn = !soundOn;
    try { localStorage.setItem('randomizerSound', soundOn ? 'on' : 'off'); } catch (e) { /* ignore */ }
    showSound(); if (soundOn) sound.right();
  };
  showSound();
  $('logout').onclick = async () => { await api('/api/student/logout', 'POST'); location.href = '/'; };
  // Whoosh when switching between Class Mode and Home Mode
  document.querySelectorAll('.modeswitch a').forEach(a => a.addEventListener('click', e => {
    if (a.classList.contains('on') || !soundOn) return;
    e.preventDefault(); sound.whoosh(); setTimeout(() => (location.href = a.href), 260);
  }));
  return refreshChip();
}

/** Updates the level chip in the header; plays the level-up chime when the level goes up. */
async function refreshChip() {
  const { data } = await api('/api/student/me');
  $('studentName').textContent = data.name;
  $('levelChip').textContent = `${data.rank.name} | Level ${data.level} | ${data.xp} XP`;
  if (typeof avatarHTML === 'function') $('myAvatar').innerHTML = avatarHTML(data.avatar, data.avatarColor, 28);
  if (lastLevel !== null && data.level > lastLevel) { sound.levelUp(); flash($('levelChip')); }
  lastLevel = data.level;
  return data;
}

/** The Home Mode tabs: Stories, Games, Fun Links. */
function homeTabs(active) {
  const tabs = [['home-stories.html', 'Stories'], ['home-games.html', 'Games'], ['home-links.html', 'Fun Links']];
  $('hometabs').innerHTML = tabs.map(([href, label]) => `<a href="${href}" class="${label === active ? 'on' : ''}">${label}</a>`).join('');
}

/** "+10 XP" result line with any new badges. */
function rewardLine(xp, badges) {
  return `+${xp} XP` + (badges && badges.length ? ` | New badge: ${badges.map(esc).join(', ')}` : '');
}

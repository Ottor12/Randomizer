/**
 * File:    app.js
 * Author:  Jessica Ottor
 * Version: 4.0 (Iteration 4)
 * Purpose: Express app for Randomizer. Teacher side (Iteration 1) and
 *          student side (Iteration 2). Exported as createApp(db) so the
 *          acceptance tests can run it against an in-memory database.
 *
 * Story map
 *   Iteration 1 (teacher)
 *   US-1  Sign in to my homeroom home page    POST /api/login, POST /api/logout, GET /api/me
 *   US-2  See my class progress at a glance   GET  /api/home
 *   US-3  Spot students who need a nudge      GET  /api/home  (needsNudge flag)
 *   US-4  Browse the topic library            GET  /api/library
 *   US-5  Add a topic or website link         POST /api/topics
 *   Iteration 2 (student, plus one teacher story)
 *   US-6  Teacher adds and removes students   POST /api/students, DELETE /api/students/:id
 *   US-7  Student signs in with class code    POST /api/student/login, POST /api/student/logout
 *   US-8  Student spins the wheel for a topic GET  /api/student/categories, POST /api/student/spin
 *                                             (2 re-spins, reset after finishing the topic)
 *   US-9  Student takes a quiz and earns XP   GET/POST /api/student/topics/:id/quiz,
 *                                             POST /api/student/topics/:id/explore
 *   US-10 Student sees own level and badges   GET  /api/student/me
 *   Iteration 3
 *   US-11 Teacher opens a student detail page GET  /api/students/:id/detail
 *   US-12 Teacher assigns a topic + due date  GET/POST /api/assignments, DELETE /api/assignments/:id
 *   US-13 Student sees assigned topics first  GET  /api/student/assignments
 *   US-14 Teacher writes quiz questions       GET/POST /api/topics/:id/questions, DELETE /api/questions/:id
 *   US-15 Teacher edits / removes own topic   PUT /api/topics/:id, DELETE /api/topics/:id
 *   US-16 Grades page and export              GET /api/grades, /api/grades/export.csv, /api/grades/export.xlsx
 *   US-17 Link the school gradebook           PUT /api/gradebook
 *   US-18 Student Class Mode / Home Mode      GET /api/student/home
 *   US-19 Home Mode stories                   GET /api/student/stories, GET/POST /api/student/stories/:id
 *   US-20 Home Mode learning games            GET/POST /api/student/games/math, /api/student/games/scramble
 *   Iteration 3 polish
 *   My Home page, ranks, avatars, opt-in top 5 GET /api/student/overview, PUT /api/student/profile
 *   Full student names and IDs for gradebooks, sign in with class code + PIN
 *   Iteration 4
 *   US-21 OneRoster gradebook export            GET  /api/grades/oneroster.zip
 *   US-22 PINs stored as keyed hashes, reset     POST /api/students/:id/reset-pin
 *   US-23 Weekly class report                    GET  /api/reports/weekly
 *   US-24 Avatars, ranks, opt-in top 5           GET /api/student/overview, PUT /api/student/profile
 *   US-25 More than one homeroom                 GET/POST /api/homerooms, PUT /api/homerooms/current
 */
const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const path = require('path');

const XP_PER_LEVEL = 100;
const XP_PER_CORRECT = 10;
const XP_FOR_EXPLORING = 5;
const NUDGE_DAYS = 7;
const NAME_RULE = /^[A-Za-z][A-Za-z' -]{1,19}$/;

/** Level from XP: 0-99 = level 1, 100-199 = level 2, and so on. */
const levelFor = xp => Math.floor(xp / XP_PER_LEVEL) + 1;

/** Badges a student has earned, from their stats. Text only. */
function badgesFor(s) {
  const b = [];
  if (s.topicsDone >= 1) b.push({ name: 'First Topic', rule: 'Finished 1 topic' });
  if (s.streak_days >= 5) b.push({ name: '5-Day Streak', rule: 'Played 5 days in a row' });
  if (s.categoriesTried >= 3) b.push({ name: 'Explorer', rule: 'Tried 3 or more categories' });
  if (s.topicsDone >= 8) b.push({ name: 'Topic Champ', rule: 'Finished 8 topics' });
  if (s.storiesRead >= 3) b.push({ name: 'Bookworm', rule: 'Read 3 Home Mode stories' });
  return b;
}

/** Ranks go up with level. [lowest level, name, color] */
const RANKS = [[1, 'Rookie', '#7a8699'], [2, 'Explorer', '#3f8f3a'], [4, 'Adventurer', '#2f6fb5'],
  [6, 'Navigator', '#6d4fb3'], [8, 'Trailblazer', '#b8701a'], [10, 'Legend', '#c0474b']];
function rankFor(level) {
  let i = 0;
  RANKS.forEach((r, k) => { if (level >= r[0]) i = k; });
  const next = RANKS[i + 1];
  return { name: RANKS[i][1], color: RANKS[i][2], index: i,
    next: next ? { name: next[1], level: next[0], xpNeeded: (next[0] - 1) * XP_PER_LEVEL } : null };
}
const AVATARS = ['star', 'rocket', 'owl', 'cat', 'dog', 'fox', 'lion', 'turtle', 'fish', 'robot', 'planet', 'book', 'bolt', 'flower', 'sun'];
const AVATAR_COLORS = ['#2f6fb5', '#3f8f3a', '#b8701a', '#c0474b', '#23827a', '#9a7d0a', '#6d4fb3', '#d1477f'];

/** Name helpers: "Amara C. Okafor" and "Okafor, Amara C." */
const initialOf = m => (m ? ` ${m.charAt(0)}.` : '');
const fullName = s => `${s.first_name}${initialOf(s.middle_name)}${s.last_name ? ' ' + s.last_name : ''}`;
const sortName = s => (s.last_name ? `${s.last_name}, ${s.first_name}${initialOf(s.middle_name)}` : s.first_name);

/** True when a link is a proper http(s) web address. */
function isWebLink(value) {
  try { return ['http:', 'https:'].includes(new URL(value).protocol); } catch { return false; }
}

/** Random 4-digit PIN as text, e.g. "0427". */
const makePin = () => String(Math.floor(Math.random() * 10000)).padStart(4, '0');

/**
 * US-22 PINs are never stored. We store a keyed hash (HMAC-SHA256) of the
 * homeroom id plus the PIN. The key lives outside the database, so a copied
 * database does not reveal PINs, and sign in is still one quick lookup.
 */
const crypto = require('crypto');
const PIN_KEY = process.env.RANDOMIZER_PIN_KEY || 'randomizer-dev-pin-key';
const pinHash = (roomId, pin) => crypto.createHmac('sha256', PIN_KEY).update(`${roomId}:${pin}`).digest('hex');

function createApp(db) {
  const app = express();
  app.use(express.json());
  // Behind a host's HTTPS proxy (Render, Railway), trust it so secure cookies work
  if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);
  app.use(session({
    secret: process.env.SESSION_SECRET || 'randomizer-dev-secret-change-me',
    resave: false, saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 1000 * 60 * 60 * 8 }
  }));
  app.get('/healthz', (req, res) => res.json({ ok: true }));
  app.use(express.static(path.join(__dirname, '..', 'public')));

  const wrap = fn => (req, res) => fn(req, res).catch(err => {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  });
  const requireTeacher = (req, res, next) =>
    req.session.teacher ? next() : res.status(401).json({ error: 'Please sign in first.' });
  const requireStudent = (req, res, next) =>
    req.session.student ? next() : res.status(401).json({ error: 'Please sign in first.' });

  /** Stats for every student in a homeroom (shared by teacher and student views). */
  async function studentStats(where, params) {
    const rows = await db.all(
      `SELECT s.*, CAST(julianday(date('now','localtime')) - julianday(s.last_active) AS INTEGER) AS daysAway,
              COUNT(c.topic_id) AS topicsDone,
              COUNT(DISTINCT t.category_id) AS categoriesTried,
              ROUND(AVG(c.score)) AS avgScore,
              (SELECT COUNT(DISTINCT h.item_id) FROM home_activity h WHERE h.student_id = s.id AND h.kind = 'story') AS storiesRead
       FROM students s
       LEFT JOIN completions c ON c.student_id = s.id
       LEFT JOIN topics t ON t.id = c.topic_id
       WHERE ${where} GROUP BY s.id ORDER BY s.xp DESC, s.first_name`, params);
    return rows.map(s => ({
      id: s.id, name: s.first_name, firstName: s.first_name, middleName: s.middle_name, lastName: s.last_name,
      fullName: fullName(s), sortName: sortName(s), studentNo: s.student_no,
      avatar: s.avatar, avatarColor: s.avatar_color, onBoard: !!s.show_on_board,
      rank: rankFor(levelFor(s.xp)), xp: s.xp,
      level: levelFor(s.xp), xpIntoLevel: s.xp % XP_PER_LEVEL,
      streak: s.streak_days, topicsDone: s.topicsDone, avgScore: s.avgScore,
      daysAway: s.daysAway, badges: badgesFor(s),
      needsNudge: s.last_active === null || s.daysAway >= NUDGE_DAYS,
      nudgeReason: s.last_active === null ? 'Has not started yet' : (s.daysAway >= NUDGE_DAYS ? `Away ${s.daysAway} days` : null)
    }));
  }

  /* ================= Teacher side ================= */

  /* US-1 Sign in */
  app.post('/api/login', wrap(async (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ error: 'Enter your username and password.' });
    const t = await db.get('SELECT * FROM teachers WHERE username = ?', [username.trim().toLowerCase()]);
    if (!t || !(await bcrypt.compare(password, t.password_hash)))
      return res.status(401).json({ error: 'That username or password is not right.' });
    req.session.teacher = { id: t.id, name: t.display_name };
    res.json({ teacher: req.session.teacher });
  }));
  app.post('/api/logout', (req, res) => { delete req.session.teacher; res.json({ ok: true }); });
  app.get('/api/me', (req, res) =>
    req.session.teacher ? res.json({ teacher: req.session.teacher }) : res.status(401).json({ error: 'Not signed in.' }));

  /** US-25 The homeroom the teacher is looking at (the first one unless she switched). */
  async function myRoom(req) {
    const want = req.session.teacher.roomId;
    return (want && await db.get('SELECT * FROM homerooms WHERE id = ? AND teacher_id = ?', [want, req.session.teacher.id])) ||
      db.get('SELECT * FROM homerooms WHERE teacher_id = ? ORDER BY id LIMIT 1', [req.session.teacher.id]);
  }

  /** A new PIN that no one else in the homeroom has. */
  async function freshPin(roomId) {
    let pin;
    do { pin = makePin(); } while (await db.get('SELECT 1 FROM students WHERE homeroom_id = ? AND pin = ?', [roomId, pinHash(roomId, pin)]));
    return pin;
  }

  /* US-25 Homerooms: list, add, switch */
  app.get('/api/homerooms', requireTeacher, wrap(async (req, res) => {
    const cur = await myRoom(req);
    const rooms = await db.all(`SELECT h.id, h.name, h.grade, h.join_code AS joinCode, COUNT(s.id) AS students
      FROM homerooms h LEFT JOIN students s ON s.homeroom_id = h.id WHERE h.teacher_id = ? GROUP BY h.id ORDER BY h.id`, [req.session.teacher.id]);
    res.json(rooms.map(r => ({ ...r, current: r.id === cur.id })));
  }));
  app.post('/api/homerooms', requireTeacher, wrap(async (req, res) => {
    const name = (req.body.name || '').trim(), grade = (req.body.grade || '').trim();
    if (!/^[A-Za-z0-9 ]{2,20}$/.test(name)) return res.status(400).json({ error: 'Enter a class name (2 to 20 letters or numbers), like Room 5A.' });
    if (!/^Grade [3-6]$/.test(grade)) return res.status(400).json({ error: 'Pick a grade from 3 to 6.' });
    if (await db.get('SELECT 1 FROM homerooms WHERE teacher_id = ? AND lower(name) = lower(?)', [req.session.teacher.id, name]))
      return res.status(409).json({ error: `You already have a class called ${name}.` });
    let code = name.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 6);
    while (code.length < 4 || await db.get('SELECT 1 FROM homerooms WHERE join_code = ?', [code]))
      code = code.slice(0, 4) + Math.floor(10 + Math.random() * 90);
    const r = await db.run('INSERT INTO homerooms (name, grade, join_code, teacher_id) VALUES (?,?,?,?)', [name, grade, code, req.session.teacher.id]);
    req.session.teacher.roomId = r.lastID;
    res.status(201).json({ id: r.lastID, joinCode: code, message: `Added ${name}. Students join with code ${code}.` });
  }));
  app.put('/api/homerooms/current', requireTeacher, wrap(async (req, res) => {
    const r = await db.get('SELECT id, name FROM homerooms WHERE id = ? AND teacher_id = ?', [req.body.id, req.session.teacher.id]);
    if (!r) return res.status(404).json({ error: 'That class is not yours.' });
    req.session.teacher.roomId = r.id;
    res.json({ message: `Now showing ${r.name}.` });
  }));

  /* US-2 + US-3 Home page data */
  app.get('/api/home', requireTeacher, wrap(async (req, res) => {
    const room = await myRoom(req);
    const totalTopics = (await db.get('SELECT COUNT(*) AS n FROM topics')).n;
    const students = await studentStats('s.homeroom_id = ?', [room.id]);
    res.json({
      teacher: req.session.teacher,
      homeroom: { name: room.name, grade: room.grade, joinCode: room.join_code },
      stats: {
        students: students.length,
        activeThisWeek: students.filter(s => !s.needsNudge).length,
        avgLevel: students.length ? +(students.reduce((a, s) => a + s.level, 0) / students.length).toFixed(1) : 0,
        topicsInLibrary: totalTopics,
        needNudge: students.filter(s => s.needsNudge).length
      },
      students
    });
  }));

  /* US-4 Topic library */
  app.get('/api/library', requireTeacher, wrap(async (req, res) => {
    const cats = await db.all('SELECT * FROM categories ORDER BY name');
    const topics = await db.all(
      `SELECT t.*, (SELECT COUNT(*) FROM completions c WHERE c.topic_id = t.id) AS completedBy,
              (SELECT COUNT(*) FROM questions q WHERE q.topic_id = t.id) AS questionCount
       FROM topics t ORDER BY t.id DESC`);
    res.json(cats.map(c => ({
      id: c.id, name: c.name,
      topics: topics.filter(t => t.category_id === c.id).map(t => ({
        id: t.id, title: t.title, description: t.description, link: t.link,
        completedBy: t.completedBy, hasQuiz: t.questionCount > 0,
        addedByMe: t.added_by === req.session.teacher.id
      }))
    })));
  }));

  /* US-5 Add a topic or link */
  app.post('/api/topics', requireTeacher, wrap(async (req, res) => {
    const title = (req.body.title || '').trim();
    const description = (req.body.description || '').trim();
    const link = (req.body.link || '').trim();
    const categoryId = Number(req.body.categoryId);

    if (!title) return res.status(400).json({ error: 'Give the topic a title.' });
    if (title.length > 60) return res.status(400).json({ error: 'Keep the title under 60 characters.' });
    if (!description) return res.status(400).json({ error: 'Add a short description so students know what it is about.' });
    if (link && !isWebLink(link)) return res.status(400).json({ error: 'The link must start with http:// or https://' });
    const cat = await db.get('SELECT id, name FROM categories WHERE id = ?', [categoryId]);
    if (!cat) return res.status(400).json({ error: 'Pick a category.' });
    const dup = await db.get('SELECT id FROM topics WHERE category_id = ? AND lower(title) = lower(?)', [cat.id, title]);
    if (dup) return res.status(409).json({ error: `"${title}" is already in ${cat.name}.` });

    const r = await db.run('INSERT INTO topics (category_id, title, description, link, added_by) VALUES (?,?,?,?,?)',
      [cat.id, title, description, link || null, req.session.teacher.id]);
    res.status(201).json({ id: r.lastID, message: `Added "${title}" to ${cat.name}.` });
  }));

  /* US-6 Add and remove students */
  app.post('/api/students', requireTeacher, wrap(async (req, res) => {
    const first = (req.body.firstName || '').trim();
    const middle = (req.body.middleName || '').trim();
    const last = (req.body.lastName || '').trim();
    if (!NAME_RULE.test(first)) return res.status(400).json({ error: 'Enter a first name using letters only (2 to 20 characters).' });
    if (middle && !NAME_RULE.test(middle)) return res.status(400).json({ error: 'The middle name can only use letters (2 to 20 characters).' });
    if (!NAME_RULE.test(last)) return res.status(400).json({ error: 'Enter a last name using letters only (2 to 20 characters).' });
    const room = await myRoom(req);
    const dup = await db.get('SELECT id FROM students WHERE homeroom_id = ? AND lower(first_name) = lower(?) AND lower(last_name) = lower(?)', [room.id, first, last]);
    if (dup) return res.status(409).json({ error: `There is already a student named ${first} ${last} in this class.` });
    const pin = await freshPin(room.id);
    const maxNo = await db.get(`SELECT MAX(CAST(substr(student_no, 2) AS INTEGER)) AS n FROM students WHERE student_no LIKE 'S%'`);
    const studentNo = 'S' + ((maxNo.n || 24000) + 1);
    const r = await db.run('INSERT INTO students (homeroom_id, first_name, middle_name, last_name, student_no, pin) VALUES (?,?,?,?,?,?)',
      [room.id, first, middle || null, last, studentNo, pinHash(room.id, pin)]);
    res.status(201).json({ id: r.lastID, name: first, studentNo, pin, message: `Added ${first} ${last} (${studentNo}). Their PIN is ${pin}.` });
  }));

  app.delete('/api/students/:id', requireTeacher, wrap(async (req, res) => {
    const s = await db.get(
      `SELECT s.id, s.first_name FROM students s JOIN homerooms h ON h.id = s.homeroom_id
       WHERE s.id = ? AND h.teacher_id = ?`, [req.params.id, req.session.teacher.id]);
    if (!s) return res.status(404).json({ error: 'That student is not in your class.' });
    await db.run('DELETE FROM completions WHERE student_id = ?', [s.id]);
    await db.run('DELETE FROM home_activity WHERE student_id = ?', [s.id]);
    await db.run('DELETE FROM students WHERE id = ?', [s.id]);
    res.json({ message: `Removed ${s.first_name} from the class.` });
  }));

  /* US-22 PINs cannot be shown (only a hash is kept), so the teacher resets one and sees the new PIN once. */
  app.post('/api/students/:id/reset-pin', requireTeacher, wrap(async (req, res) => {
    const s = await db.get(
      `SELECT s.id, s.first_name, s.homeroom_id FROM students s JOIN homerooms h ON h.id = s.homeroom_id
       WHERE s.id = ? AND h.teacher_id = ?`, [req.params.id, req.session.teacher.id]);
    if (!s) return res.status(404).json({ error: 'That student is not in your class.' });
    const pin = await freshPin(s.homeroom_id);
    await db.run('UPDATE students SET pin = ? WHERE id = ?', [pinHash(s.homeroom_id, pin), s.id]);
    res.json({ name: s.first_name, pin, message: `${s.first_name}'s new PIN is ${pin}. Write it down: it will not be shown again.` });
  }));

  /* ================= Student side ================= */

  /* US-7 Student sign in */
  app.post('/api/student/login', wrap(async (req, res) => {
    const code = (req.body.code || '').trim().toUpperCase();
    const pin = (req.body.pin || '').trim();
    if (!code || !pin) return res.status(400).json({ error: 'Fill in your class code and PIN.' });
    const room = await db.get('SELECT id, name FROM homerooms WHERE join_code = ?', [code]);
    if (!room) return res.status(401).json({ error: 'We could not find that class code. Check with your teacher.' });
    const s = /^\d{4}$/.test(pin) && await db.get('SELECT id, first_name FROM students WHERE homeroom_id = ? AND pin = ?', [room.id, pinHash(room.id, pin)]);
    if (!s) return res.status(401).json({ error: 'That PIN does not match. Try again or ask your teacher.' });
    req.session.student = { id: s.id, name: s.first_name, homeroom: room.name };
    res.json({ student: req.session.student });
  }));
  app.post('/api/student/logout', (req, res) => { delete req.session.student; res.json({ ok: true }); });

  /* US-10 Student sees own level, streak and badges */
  app.get('/api/student/me', requireStudent, wrap(async (req, res) => {
    const [me] = await studentStats('s.id = ?', [req.session.student.id]);
    if (!me) { delete req.session.student; return res.status(401).json({ error: 'Please sign in first.' }); }
    const categories = await db.all(
      `SELECT c.name, COUNT(t.id) AS total,
              SUM(CASE WHEN EXISTS (SELECT 1 FROM completions x WHERE x.topic_id = t.id AND x.student_id = ?) THEN 1 ELSE 0 END) AS done
       FROM categories c LEFT JOIN topics t ON t.category_id = c.id GROUP BY c.id ORDER BY c.name`, [req.session.student.id]);
    const w = await db.get('SELECT active_topic_id, respins_left FROM students WHERE id = ?', [req.session.student.id]);
    res.json({ ...me, homeroom: req.session.student.homeroom, xpPerLevel: XP_PER_LEVEL, categories,
      respinsLeft: w.respins_left, activeTopic: w.active_topic_id ? await topicFor(req.session.student.id, w.active_topic_id) : null });
  }));

  /* My Home page: everything about the student in one place */
  app.get('/api/student/overview', requireStudent, wrap(async (req, res) => {
    const sid = req.session.student.id;
    const [me] = await studentStats('s.id = ?', [sid]);
    const st = await db.get('SELECT homeroom_id FROM students WHERE id = ?', [sid]);
    const categories = await db.all(
      `SELECT c.name, COUNT(t.id) AS total,
              SUM(CASE WHEN EXISTS (SELECT 1 FROM completions x WHERE x.topic_id = t.id AND x.student_id = ?) THEN 1 ELSE 0 END) AS done,
              (SELECT ROUND(AVG(x.score)) FROM completions x JOIN topics t2 ON t2.id = x.topic_id WHERE t2.category_id = c.id AND x.student_id = ?) AS avgScore
       FROM categories c LEFT JOIN topics t ON t.category_id = c.id GROUP BY c.id ORDER BY c.name`, [sid, sid]);
    const home = await db.get(
      `SELECT COUNT(DISTINCT CASE WHEN kind = 'story' THEN item_id END) AS storiesRead,
              SUM(CASE WHEN kind != 'story' THEN 1 ELSE 0 END) AS gamesPlayed, COALESCE(SUM(xp), 0) AS homeXp
       FROM home_activity WHERE student_id = ?`, [sid]);
    const recent = await db.all(
      `SELECT * FROM (
         SELECT x.completed_at AS at, 'topic' AS kind, t.title AS what, x.score FROM completions x JOIN topics t ON t.id = x.topic_id WHERE x.student_id = ?
         UNION ALL
         SELECT h.created_at, h.kind, COALESCE(st.title, CASE h.kind WHEN 'math' THEN 'Math Sprint' ELSE 'Word Scramble' END), h.xp
         FROM home_activity h LEFT JOIN stories st ON st.id = h.item_id AND h.kind = 'story' WHERE h.student_id = ?)
       ORDER BY at DESC LIMIT 6`, [sid, sid]);
    const assignments = await assignmentRows(st.homeroom_id, sid);
    const classRows = await studentStats('s.homeroom_id = ?', [st.homeroom_id]);
    const board = classRows.filter(s => s.onBoard && s.xp > 0).slice(0, 5)
      .map(s => ({ name: `${s.firstName} ${s.lastName ? s.lastName.charAt(0) + '.' : ''}`.trim(), xp: s.xp, level: s.level,
        rank: s.rank.name, avatar: s.avatar, avatarColor: s.avatarColor, me: s.id === sid }));
    const allBadges = [['First Topic', 'Finish 1 topic'], ['5-Day Streak', 'Play 5 days in a row'], ['Explorer', 'Try 3 or more categories'],
      ['Topic Champ', 'Finish 8 topics'], ['Bookworm', 'Read 3 Home Mode stories']]
      .map(([name, rule]) => ({ name, rule, earned: me.badges.some(b => b.name === name) }));
    const best = categories.filter(c => c.done).sort((a, b) => b.done / b.total - a.done / a.total)[0];
    res.json({ ...me, homeroom: req.session.student.homeroom, xpPerLevel: XP_PER_LEVEL, categories, allBadges,
      home: { storiesRead: home.storiesRead || 0, gamesPlayed: home.gamesPlayed || 0, homeXp: home.homeXp },
      assignments: { total: assignments.length, done: assignments.filter(a => a.done).length,
        dueSoon: assignments.filter(a => !a.done && !a.overdue).length, overdue: assignments.filter(a => !a.done && a.overdue).length },
      recent, board, bestCategory: best ? best.name : null,
      classSize: classRows.length, ranks: RANKS.map(([level, name, color]) => ({ level, name, color })),
      avatars: AVATARS, avatarColors: AVATAR_COLORS });
  }));

  /* Avatar, color and top 5 choice. The name cannot be changed here. */
  app.put('/api/student/profile', requireStudent, wrap(async (req, res) => {
    const { avatar, avatarColor, onBoard } = req.body;
    if (avatar !== undefined && !AVATARS.includes(avatar)) return res.status(400).json({ error: 'Pick one of the icons.' });
    if (avatarColor !== undefined && !AVATAR_COLORS.includes(avatarColor)) return res.status(400).json({ error: 'Pick one of the colors.' });
    const cur = await db.get('SELECT avatar, avatar_color, show_on_board FROM students WHERE id = ?', [req.session.student.id]);
    await db.run('UPDATE students SET avatar = ?, avatar_color = ?, show_on_board = ? WHERE id = ?',
      [avatar ?? cur.avatar, avatarColor ?? cur.avatar_color, onBoard === undefined ? cur.show_on_board : (onBoard ? 1 : 0), req.session.student.id]);
    res.json({ message: 'Saved.' });
  }));

  /* US-8 Spin for a random topic */
  app.get('/api/student/categories', requireStudent, wrap(async (req, res) => {
    res.json(await db.all('SELECT id, name FROM categories ORDER BY name'));
  }));

  /** Topic details for the student, including whether they have done it. */
  async function topicFor(studentId, topicId) {
    const t = await db.get(
      `SELECT t.id, t.title, t.description, t.link, c.name AS category,
              (SELECT COUNT(*) FROM questions q WHERE q.topic_id = t.id) AS questionCount,
              (SELECT score FROM completions x WHERE x.topic_id = t.id AND x.student_id = ?) AS bestScore,
              EXISTS (SELECT 1 FROM completions x WHERE x.topic_id = t.id AND x.student_id = ?) AS done
       FROM topics t JOIN categories c ON c.id = t.category_id WHERE t.id = ?`, [studentId, studentId, topicId]);
    return t && { id: t.id, title: t.title, description: t.description, link: t.link, category: t.category,
      hasQuiz: t.questionCount > 0, done: !!t.done, bestScore: t.bestScore };
  }

  /* The wheel: the server picks the topic (so it can't be gamed), the page animates to its category.
     First spin is free. Spinning again before finishing the topic uses one of 2 re-spins. */
  app.post('/api/student/spin', requireStudent, wrap(async (req, res) => {
    const sid = req.session.student.id;
    const me = await db.get('SELECT active_topic_id, respins_left FROM students WHERE id = ?', [sid]);
    const isRespin = me.active_topic_id !== null;
    if (isRespin && me.respins_left <= 0)
      return res.status(403).json({ error: 'No re-spins left. Give this topic a try first!', respinsLeft: 0 });

    let pool = await db.all('SELECT id FROM topics');
    if (pool.length > 1) pool = pool.filter(t => t.id !== me.active_topic_id);
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const respinsLeft = isRespin ? me.respins_left - 1 : me.respins_left;
    await db.run('UPDATE students SET active_topic_id = ?, respins_left = ? WHERE id = ?', [pick.id, respinsLeft, sid]);
    res.json({ topic: await topicFor(sid, pick.id), respinsLeft, isRespin });
  }));

  /** Finishing the topic the wheel landed on clears it and gives back 2 re-spins. */
  async function finishSpin(studentId, topicId) {
    await db.run(`UPDATE students SET active_topic_id = NULL, respins_left = 2
                  WHERE id = ? AND active_topic_id = ?`, [studentId, topicId]);
  }

  /** Records activity for today and updates the streak. */
  async function markActive(studentId) {
    const d = await db.get(`SELECT last_active, streak_days, date('now','localtime') AS today,
                            date('now','localtime','-1 day') AS yesterday FROM students WHERE id = ?`, [studentId]);
    let streak = d.streak_days;
    if (d.last_active === d.yesterday) streak += 1;
    else if (d.last_active !== d.today) streak = 1;
    else if (streak === 0) streak = 1;
    await db.run('UPDATE students SET streak_days = ?, last_active = ? WHERE id = ?', [streak, d.today, studentId]);
  }

  /** Badge names a student has right now. */
  async function badgeNames(studentId) {
    const [me] = await studentStats('s.id = ?', [studentId]);
    return me.badges.map(b => b.name);
  }

  /* US-9 Take a quiz and earn XP */
  app.get('/api/student/topics/:id/quiz', requireStudent, wrap(async (req, res) => {
    const topic = await db.get('SELECT id, title, link FROM topics WHERE id = ?', [req.params.id]);
    if (!topic) return res.status(404).json({ error: 'Topic not found.' });
    const qs = await db.all('SELECT id, prompt, choices FROM questions WHERE topic_id = ? ORDER BY id', [topic.id]);
    if (qs.length === 0) return res.status(404).json({ error: 'This topic does not have a quiz yet.' });
    res.json({ topic, questions: qs.map(q => ({ id: q.id, prompt: q.prompt, choices: JSON.parse(q.choices) })) });
  }));

  app.post('/api/student/topics/:id/quiz', requireStudent, wrap(async (req, res) => {
    const sid = req.session.student.id;
    const topicId = Number(req.params.id);
    const answers = req.body.answers || {};
    const qs = await db.all('SELECT id, answer FROM questions WHERE topic_id = ? ORDER BY id', [topicId]);
    if (qs.length === 0) return res.status(404).json({ error: 'This topic does not have a quiz yet.' });
    if (qs.some(q => answers[q.id] === undefined || answers[q.id] === null || answers[q.id] === ''))
      return res.status(400).json({ error: 'Answer every question before you submit.' });

    const before = await badgeNames(sid);
    const results = qs.map(q => ({ questionId: q.id, correct: Number(answers[q.id]) === q.answer, answer: q.answer }));
    const correct = results.filter(r => r.correct).length;
    const percent = Math.round((correct / qs.length) * 100);
    // Retakes only earn XP for right answers beyond the previous best (no farming easy quizzes)
    const prev = await db.get('SELECT score FROM completions WHERE student_id = ? AND topic_id = ?', [sid, topicId]);
    const prevCorrect = prev && prev.score !== null ? Math.round(prev.score * qs.length / 100) : 0;
    const xpEarned = Math.max(0, correct - prevCorrect) * XP_PER_CORRECT;

    await db.run('UPDATE students SET xp = xp + ? WHERE id = ?', [xpEarned, sid]);
    await db.run(`INSERT INTO completions (student_id, topic_id, score, completed_at) VALUES (?,?,?, datetime('now','localtime'))
                  ON CONFLICT(student_id, topic_id) DO UPDATE SET score = MAX(COALESCE(score, 0), excluded.score),
                  completed_at = excluded.completed_at`,
      [sid, topicId, percent]);
    await markActive(sid);
    await finishSpin(sid, topicId);
    const after = await badgeNames(sid);
    const me = (await studentStats('s.id = ?', [sid]))[0];
    res.json({ correct, total: qs.length, percent, xpEarned, totalXp: me.xp, level: me.level,
      streak: me.streak, newBadges: after.filter(b => !before.includes(b)), results });
  }));

  app.post('/api/student/topics/:id/explore', requireStudent, wrap(async (req, res) => {
    const sid = req.session.student.id;
    const topic = await db.get('SELECT id FROM topics WHERE id = ?', [req.params.id]);
    if (!topic) return res.status(404).json({ error: 'Topic not found.' });
    const already = await db.get('SELECT 1 FROM completions WHERE student_id = ? AND topic_id = ?', [sid, topic.id]);
    const before = await badgeNames(sid);
    let xpEarned = 0;
    if (!already) {
      xpEarned = XP_FOR_EXPLORING;
      await db.run('UPDATE students SET xp = xp + ? WHERE id = ?', [xpEarned, sid]);
      await db.run(`INSERT INTO completions (student_id, topic_id, score, completed_at) VALUES (?,?,NULL, datetime('now','localtime'))`, [sid, topic.id]);
    }
    await markActive(sid);
    await finishSpin(sid, topic.id);
    const after = await badgeNames(sid);
    res.json({ xpEarned, newBadges: after.filter(b => !before.includes(b)),
      message: xpEarned ? `Nice exploring! +${xpEarned} XP` : 'You already explored this one. No extra XP this time.' });
  }));

  /* ======================= Iteration 3 ======================= */

  const DATE_RULE = /^\d{4}-\d{2}-\d{2}$/;
  const XP_PER_STORY_ANSWER = 10;
  const XP_PER_SCRAMBLE_WORD = 5;
  const MAX_GAME_XP = 20;
  const MAX_QUESTIONS_PER_TOPIC = 5;

  /** The signed-in teacher's homeroom. */

  /** A topic the signed-in teacher added (only those can be changed). */
  const myTopic = (req, id) => db.get('SELECT * FROM topics WHERE id = ? AND added_by = ?', [id, req.session.teacher.id]);

  /** A student in the signed-in teacher's class. */
  const myStudent = (req, id) => db.get(
    `SELECT s.* FROM students s JOIN homerooms h ON h.id = s.homeroom_id WHERE s.id = ? AND h.teacher_id = ?`,
    [id, req.session.teacher.id]);

  /** Checks a topic form. Returns an error message, or null when it is fine. */
  async function topicFormError(body, excludeId) {
    const title = (body.title || '').trim(), description = (body.description || '').trim(), link = (body.link || '').trim();
    if (!title) return 'Give the topic a title.';
    if (title.length > 60) return 'Keep the title under 60 characters.';
    if (!description) return 'Add a short description so students know what it is about.';
    if (link && !isWebLink(link)) return 'The link must start with http:// or https://';
    const cat = await db.get('SELECT id, name FROM categories WHERE id = ?', [Number(body.categoryId)]);
    if (!cat) return 'Pick a category.';
    const dup = await db.get('SELECT id FROM topics WHERE category_id = ? AND lower(title) = lower(?) AND id != ?', [cat.id, title, excludeId || 0]);
    if (dup) return `"${title}" is already in ${cat.name}.`;
    return null;
  }

  /* US-11 Student detail page */
  app.get('/api/students/:id/detail', requireTeacher, wrap(async (req, res) => {
    const st = await myStudent(req, req.params.id);
    if (!st) return res.status(404).json({ error: 'That student is not in your class.' });
    const [stats] = await studentStats('s.id = ?', [st.id]);
    const topics = await db.all(
      `SELECT t.title, c.name AS category, x.score, x.completed_at AS completedAt
       FROM completions x JOIN topics t ON t.id = x.topic_id JOIN categories c ON c.id = t.category_id
       WHERE x.student_id = ? ORDER BY c.name, t.title`, [st.id]);
    const home = await db.get(
      `SELECT COUNT(DISTINCT CASE WHEN kind = 'story' THEN item_id END) AS storiesRead,
              SUM(CASE WHEN kind != 'story' THEN 1 ELSE 0 END) AS gamesPlayed, COALESCE(SUM(xp), 0) AS homeXp
       FROM home_activity WHERE student_id = ?`, [st.id]);
    const assignments = await db.all(
      `SELECT t.title, a.due_date AS dueDate, x.score, (x.student_id IS NOT NULL) AS done
       FROM assignments a JOIN topics t ON t.id = a.topic_id
       LEFT JOIN completions x ON x.topic_id = a.topic_id AND x.student_id = ?
       WHERE a.homeroom_id = ? ORDER BY a.due_date`, [st.id, st.homeroom_id]);
    res.json({ ...stats, topics, home: { storiesRead: home.storiesRead || 0, gamesPlayed: home.gamesPlayed || 0, homeXp: home.homeXp },
      assignments: assignments.map(a => ({ ...a, done: !!a.done })) });
  }));

  /* US-12 Assign a topic with a due date */
  async function assignmentRows(roomId, studentId) {
    const total = (await db.get('SELECT COUNT(*) AS n FROM students WHERE homeroom_id = ?', [roomId])).n;
    const rows = await db.all(
      `SELECT a.id, a.topic_id AS topicId, a.due_date AS dueDate, t.title, t.description, t.link, c.name AS category,
              (SELECT COUNT(*) FROM questions q WHERE q.topic_id = t.id) AS questionCount,
              (SELECT COUNT(*) FROM completions x JOIN students s ON s.id = x.student_id
                 WHERE x.topic_id = a.topic_id AND s.homeroom_id = a.homeroom_id) AS doneCount,
              (SELECT score FROM completions x WHERE x.topic_id = a.topic_id AND x.student_id = ?) AS myScore,
              EXISTS (SELECT 1 FROM completions x WHERE x.topic_id = a.topic_id AND x.student_id = ?) AS mine,
              CAST(julianday(a.due_date) - julianday(date('now','localtime')) AS INTEGER) AS daysLeft
       FROM assignments a JOIN topics t ON t.id = a.topic_id JOIN categories c ON c.id = t.category_id
       WHERE a.homeroom_id = ? ORDER BY a.due_date, t.title`, [studentId || 0, studentId || 0, roomId]);
    return rows.map(r => ({ id: r.id, topicId: r.topicId, title: r.title, description: r.description, link: r.link,
      category: r.category, hasQuiz: r.questionCount > 0, dueDate: r.dueDate, daysLeft: r.daysLeft, overdue: r.daysLeft < 0,
      doneCount: r.doneCount, totalStudents: total, done: !!r.mine, myScore: r.myScore }));
  }

  app.get('/api/assignments', requireTeacher, wrap(async (req, res) => {
    const room = await myRoom(req);
    res.json(await assignmentRows(room.id));
  }));

  app.post('/api/assignments', requireTeacher, wrap(async (req, res) => {
    const room = await myRoom(req);
    const topic = await db.get('SELECT id, title FROM topics WHERE id = ?', [Number(req.body.topicId)]);
    const due = (req.body.dueDate || '').trim();
    if (!topic) return res.status(400).json({ error: 'Pick a topic to assign.' });
    if (!DATE_RULE.test(due)) return res.status(400).json({ error: 'Pick a due date.' });
    const past = await db.get(`SELECT ? < date('now','localtime') AS past`, [due]);
    if (past.past) return res.status(400).json({ error: 'The due date cannot be in the past.' });
    const dup = await db.get('SELECT id FROM assignments WHERE homeroom_id = ? AND topic_id = ?', [room.id, topic.id]);
    if (dup) return res.status(409).json({ error: `"${topic.title}" is already assigned.` });
    const r = await db.run('INSERT INTO assignments (homeroom_id, topic_id, due_date) VALUES (?,?,?)', [room.id, topic.id, due]);
    res.status(201).json({ id: r.lastID, message: `Assigned "${topic.title}", due ${due}.` });
  }));

  app.delete('/api/assignments/:id', requireTeacher, wrap(async (req, res) => {
    const room = await myRoom(req);
    const r = await db.run('DELETE FROM assignments WHERE id = ? AND homeroom_id = ?', [req.params.id, room.id]);
    if (!r.changes) return res.status(404).json({ error: 'Assignment not found.' });
    res.json({ message: 'Assignment removed.' });
  }));

  /* US-13 Student sees assigned topics first */
  app.get('/api/student/assignments', requireStudent, wrap(async (req, res) => {
    const st = await db.get('SELECT homeroom_id FROM students WHERE id = ?', [req.session.student.id]);
    res.json(await assignmentRows(st.homeroom_id, req.session.student.id));
  }));

  /* US-14 Teacher writes quiz questions for their own topics */
  app.get('/api/topics/:id/questions', requireTeacher, wrap(async (req, res) => {
    const t = await myTopic(req, req.params.id);
    if (!t) return res.status(404).json({ error: 'You can only see questions for topics you added.' });
    const qs = await db.all('SELECT id, prompt, choices, answer FROM questions WHERE topic_id = ? ORDER BY id', [t.id]);
    res.json(qs.map(q => ({ ...q, choices: JSON.parse(q.choices) })));
  }));

  app.post('/api/topics/:id/questions', requireTeacher, wrap(async (req, res) => {
    const t = await myTopic(req, req.params.id);
    if (!t) return res.status(404).json({ error: 'You can only add questions to topics you added.' });
    const prompt = (req.body.prompt || '').trim();
    const choices = (req.body.choices || []).map(c => String(c || '').trim());
    const answer = Number(req.body.answer);
    if (!prompt) return res.status(400).json({ error: 'Write the question.' });
    if (choices.length !== 4 || choices.some(c => !c)) return res.status(400).json({ error: 'Fill in all 4 answer choices.' });
    if (new Set(choices.map(c => c.toLowerCase())).size !== 4) return res.status(400).json({ error: 'The 4 choices must all be different.' });
    if (![0, 1, 2, 3].includes(answer)) return res.status(400).json({ error: 'Mark which choice is correct.' });
    const count = (await db.get('SELECT COUNT(*) AS n FROM questions WHERE topic_id = ?', [t.id])).n;
    if (count >= MAX_QUESTIONS_PER_TOPIC) return res.status(400).json({ error: `A topic can have up to ${MAX_QUESTIONS_PER_TOPIC} questions.` });
    const r = await db.run('INSERT INTO questions (topic_id, prompt, choices, answer) VALUES (?,?,?,?)', [t.id, prompt, JSON.stringify(choices), answer]);
    res.status(201).json({ id: r.lastID, message: `Question added. "${t.title}" now has ${count + 1} question(s).` });
  }));

  app.delete('/api/questions/:id', requireTeacher, wrap(async (req, res) => {
    const q = await db.get(`SELECT q.id FROM questions q JOIN topics t ON t.id = q.topic_id WHERE q.id = ? AND t.added_by = ?`,
      [req.params.id, req.session.teacher.id]);
    if (!q) return res.status(404).json({ error: 'Question not found.' });
    await db.run('DELETE FROM questions WHERE id = ?', [q.id]);
    res.json({ message: 'Question removed.' });
  }));

  /* US-15 Edit or remove a topic the teacher added */
  app.put('/api/topics/:id', requireTeacher, wrap(async (req, res) => {
    const t = await myTopic(req, req.params.id);
    if (!t) return res.status(404).json({ error: 'You can only edit topics you added.' });
    const err = await topicFormError(req.body, t.id);
    if (err) return res.status(400).json({ error: err });
    await db.run('UPDATE topics SET title = ?, description = ?, link = ?, category_id = ? WHERE id = ?',
      [req.body.title.trim(), req.body.description.trim(), (req.body.link || '').trim() || null, Number(req.body.categoryId), t.id]);
    res.json({ message: `Saved "${req.body.title.trim()}".` });
  }));

  app.delete('/api/topics/:id', requireTeacher, wrap(async (req, res) => {
    const t = await myTopic(req, req.params.id);
    if (!t) return res.status(404).json({ error: 'You can only remove topics you added.' });
    await db.run('UPDATE students SET active_topic_id = NULL, respins_left = 2 WHERE active_topic_id = ?', [t.id]);
    for (const table of ['questions', 'completions', 'assignments']) await db.run(`DELETE FROM ${table} WHERE topic_id = ?`, [t.id]);
    await db.run('DELETE FROM topics WHERE id = ?', [t.id]);
    res.json({ message: `Removed "${t.title}" from the library.` });
  }));

  /* US-16 Grades page and export */
  async function gradeData(room) {
    const categories = (await db.all('SELECT id, name FROM categories ORDER BY name'));
    const students = await db.all('SELECT * FROM students WHERE homeroom_id = ? ORDER BY last_name, first_name', [room.id]);
    const scores = await db.all(
      `SELECT x.student_id AS sid, t.category_id AS cid, x.score FROM completions x
       JOIN topics t ON t.id = x.topic_id JOIN students s ON s.id = x.student_id WHERE s.homeroom_id = ?`, [room.id]);
    const avg = list => { const v = list.filter(n => n !== null); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null; };
    const rows = students.map(st => {
      const mine = scores.filter(x => x.sid === st.id);
      return { id: st.id, name: sortName(st), studentNo: st.student_no, avatar: st.avatar, avatarColor: st.avatar_color, topicsDone: mine.length, overall: avg(mine.map(x => x.score)),
        byCategory: Object.fromEntries(categories.map(c => [c.name, avg(mine.filter(x => x.cid === c.id).map(x => x.score))])) };
    });
    const classAverage = Object.fromEntries(categories.map(c => [c.name, avg(scores.filter(x => x.cid === c.id).map(x => x.score))]));
    return { categories: categories.map(c => c.name), rows, classAverage, classOverall: avg(scores.map(x => x.score)) };
  }

  /** One row per student per finished topic: the shape most school gradebooks accept on import. */
  const importRows = room => db.all(
    `SELECT s.student_no AS studentNo, s.last_name AS lastName, s.first_name AS firstName, s.middle_name AS middleName,
            t.title AS assignment, c.name AS category, x.score, date(x.completed_at) AS completed
     FROM completions x JOIN students s ON s.id = x.student_id JOIN topics t ON t.id = x.topic_id
     JOIN categories c ON c.id = t.category_id WHERE s.homeroom_id = ? ORDER BY s.last_name, s.first_name, c.name, t.title`, [room.id]);

  app.get('/api/grades', requireTeacher, wrap(async (req, res) => {
    const room = await myRoom(req);
    res.json({ homeroom: room.name, gradebookUrl: room.gradebook_url, ...(await gradeData(room)) });
  }));

  /** Puts a CSV value in quotes when needed. */
  const csvCell = v => { const t = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };

  app.get('/api/grades/export.csv', requireTeacher, wrap(async (req, res) => {
    const room = await myRoom(req);
    const rows = await importRows(room);
    const lines = [['Student ID', 'Last name', 'First name', 'Middle name', 'Class', 'Assignment', 'Category', 'Score (%)', 'Completed']]
      .concat(rows.map(r => [r.studentNo, r.lastName, r.firstName, r.middleName, room.name, r.assignment, r.category, r.score === null ? 'Explored' : r.score, r.completed]));
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="randomizer-grades-${room.join_code}.csv"`);
    res.send(lines.map(l => l.map(csvCell).join(',')).join('\r\n') + '\r\n');
  }));

  app.get('/api/grades/export.xlsx', requireTeacher, wrap(async (req, res) => {
    const ExcelJS = require('exceljs');
    const room = await myRoom(req);
    const wb = new ExcelJS.Workbook();
    wb.creator = 'Randomizer';
    const imp = wb.addWorksheet('Gradebook import');
    imp.columns = [{ header: 'Student ID', key: 'studentNo', width: 11 }, { header: 'Last name', key: 'lastName', width: 14 },
      { header: 'First name', key: 'firstName', width: 12 }, { header: 'Middle name', key: 'middleName', width: 12 }, { header: 'Class', key: 'cls', width: 10 },
      { header: 'Assignment', key: 'assignment', width: 26 }, { header: 'Category', key: 'category', width: 12 },
      { header: 'Score (%)', key: 'score', width: 10 }, { header: 'Completed', key: 'completed', width: 12 }];
    for (const r of await importRows(room)) imp.addRow({ ...r, cls: room.name, score: r.score === null ? 'Explored' : r.score });
    const g = await gradeData(room);
    const sum = wb.addWorksheet('Summary');
    sum.columns = [{ header: 'Student ID', key: 'studentNo', width: 11 }, { header: 'Student', key: 'name', width: 22 }, { header: 'Topics done', key: 'topicsDone', width: 12 },
      { header: 'Overall (%)', key: 'overall', width: 12 }, ...g.categories.map(c => ({ header: c, key: c, width: 12 }))];
    for (const r of g.rows) sum.addRow({ studentNo: r.studentNo, name: r.name, topicsDone: r.topicsDone, overall: r.overall, ...r.byCategory });
    sum.addRow({ name: 'Class average', overall: g.classOverall, ...g.classAverage });
    for (const ws of [imp, sum]) { ws.getRow(1).font = { bold: true }; ws.views = [{ state: 'frozen', ySplit: 1 }]; }
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="randomizer-grades-${room.join_code}.xlsx"`);
    await wb.xlsx.write(res);
    res.end();
  }));

  /* US-17 Link the school gradebook */
  app.put('/api/gradebook', requireTeacher, wrap(async (req, res) => {
    const url = (req.body.url || '').trim();
    if (url && !isWebLink(url)) return res.status(400).json({ error: 'The gradebook link must start with http:// or https://' });
    const room = await myRoom(req);
    await db.run('UPDATE homerooms SET gradebook_url = ? WHERE id = ?', [url || null, room.id]);
    res.json({ gradebookUrl: url || null, message: url ? 'Gradebook link saved.' : 'Gradebook link removed.' });
  }));

  /* US-18 Class Mode and Home Mode: summary for the Home Mode pages */
  app.get('/api/student/home', requireStudent, wrap(async (req, res) => {
    const sid = req.session.student.id;
    const h = await db.get(
      `SELECT COUNT(DISTINCT CASE WHEN kind = 'story' THEN item_id END) AS storiesRead,
              SUM(CASE WHEN kind != 'story' THEN 1 ELSE 0 END) AS gamesPlayed, COALESCE(SUM(xp), 0) AS homeXp
       FROM home_activity WHERE student_id = ?`, [sid]);
    const total = (await db.get('SELECT COUNT(*) AS n FROM stories')).n;
    res.json({ storiesRead: h.storiesRead || 0, storiesTotal: total, gamesPlayed: h.gamesPlayed || 0, homeXp: h.homeXp });
  }));

  /** Adds home XP, logs the activity and updates the streak. Returns new badges. */
  async function recordHome(sid, kind, itemId, score, xp) {
    const before = await badgeNames(sid);
    if (xp) await db.run('UPDATE students SET xp = xp + ? WHERE id = ?', [xp, sid]);
    await db.run('INSERT INTO home_activity (student_id, kind, item_id, score, xp) VALUES (?,?,?,?,?)', [sid, kind, itemId, score, xp]);
    await markActive(sid);
    const after = await badgeNames(sid);
    const me = (await studentStats('s.id = ?', [sid]))[0];
    return { totalXp: me.xp, level: me.level, newBadges: after.filter(b => !before.includes(b)) };
  }

  /* US-19 Stories */
  app.get('/api/student/stories', requireStudent, wrap(async (req, res) => {
    const rows = await db.all(
      `SELECT st.id, st.title, st.category,
              EXISTS (SELECT 1 FROM home_activity h WHERE h.kind = 'story' AND h.item_id = st.id AND h.student_id = ?) AS read
       FROM stories st ORDER BY st.id`, [req.session.student.id]);
    res.json(rows.map(r => ({ ...r, read: !!r.read })));
  }));

  app.get('/api/student/stories/:id', requireStudent, wrap(async (req, res) => {
    const st = await db.get('SELECT * FROM stories WHERE id = ?', [req.params.id]);
    if (!st) return res.status(404).json({ error: 'Story not found.' });
    const qs = JSON.parse(st.questions);
    res.json({ id: st.id, title: st.title, category: st.category, paragraphs: st.body.split('\n\n'),
      questions: qs.map((q, i) => ({ id: i, prompt: q.prompt, choices: q.choices })) });
  }));

  app.post('/api/student/stories/:id', requireStudent, wrap(async (req, res) => {
    const sid = req.session.student.id;
    const st = await db.get('SELECT * FROM stories WHERE id = ?', [req.params.id]);
    if (!st) return res.status(404).json({ error: 'Story not found.' });
    const qs = JSON.parse(st.questions);
    const answers = req.body.answers || {};
    if (qs.some((q, i) => answers[i] === undefined || answers[i] === null || answers[i] === ''))
      return res.status(400).json({ error: 'Answer both questions to finish the story.' });
    const results = qs.map((q, i) => ({ questionId: i, correct: Number(answers[i]) === q.answer, answer: q.answer }));
    const correct = results.filter(r => r.correct).length;
    const readBefore = await db.get(`SELECT 1 FROM home_activity WHERE kind = 'story' AND item_id = ? AND student_id = ?`, [st.id, sid]);
    const xpEarned = readBefore ? 0 : correct * XP_PER_STORY_ANSWER;
    const r = await recordHome(sid, 'story', st.id, correct, xpEarned);
    res.json({ correct, total: qs.length, xpEarned, firstTime: !readBefore, results, ...r });
  }));

  /* US-20 Learning games: Math Sprint and Word Scramble (answers kept on the server) */
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

  app.get('/api/student/games/math', requireStudent, wrap(async (req, res) => {
    const problems = [];
    for (let i = 0; i < 40; i++) {
      const kind = i % 3;
      if (kind === 0) { const a = rnd(2, 50), b = rnd(2, 49); problems.push([`${a} + ${b}`, a + b]); }
      else if (kind === 1) { const a = rnd(10, 60), b = rnd(1, a); problems.push([`${a} - ${b}`, a - b]); }
      else { const a = rnd(2, 12), b = rnd(2, 12); problems.push([`${a} x ${b}`, a * b]); }
    }
    req.session.math = { answers: problems.map(p => p[1]), started: Date.now() };
    res.json({ seconds: 60, problems: problems.map((p, id) => ({ id, text: p[0] })) });
  }));

  app.post('/api/student/games/math', requireStudent, wrap(async (req, res) => {
    const game = req.session.math;
    if (!game) return res.status(400).json({ error: 'Start a new game first.' });
    delete req.session.math;
    const answers = req.body.answers || {};
    const correct = game.answers.filter((a, id) => answers[id] !== undefined && answers[id] !== '' && Number(answers[id]) === a).length;
    const tried = Object.keys(answers).length;
    const xpEarned = Math.min(correct, MAX_GAME_XP);
    const r = await recordHome(req.session.student.id, 'math', null, correct, xpEarned);
    res.json({ correct, tried, xpEarned, ...r });
  }));

  const WORDS = [['planet', 'Earth is one of these'], ['ocean', 'A huge body of salt water'], ['desert', 'A very dry place, home to camels'],
    ['river', 'Water flowing to the sea, like the Nile'], ['island', 'Land with water all around it'], ['compass', 'It points north'],
    ['pyramid', 'Built in Ancient Egypt'], ['habitat', 'Where an animal lives'], ['fraction', '1/2 and 3/4 are these'],
    ['cloud', 'Made of tiny water drops in the sky'], ['volcano', 'A mountain that can erupt'], ['magnet', 'It sticks to iron'],
    ['robot', 'A machine that follows instructions'], ['moon', 'It goes around the Earth'], ['forest', 'A place with many trees'],
    ['sahara', 'The biggest desert in Africa'], ['hexagon', 'A shape with 6 sides'], ['stanza', 'A group of lines in a poem'],
    ['debug', 'To find and fix mistakes in code'], ['season', 'Summer, winter, spring or fall'], ['minute', '60 of these make an hour'],
    ['inventor', 'A person who makes something new'], ['leaf', 'Plants use it to catch sunlight'], ['abuja', 'The capital of Nigeria'],
    ['rhyme', 'Cat and hat do this'], ['thunder', 'The loud sound in a storm'], ['angle', 'A right one is 90 degrees']];

  /** Shuffles a word's letters so it never comes out the same as the word. */
  function scramble(w) {
    let s = w;
    while (s === w) s = w.split('').sort(() => Math.random() - 0.5).join('');
    return s;
  }

  app.get('/api/student/games/scramble', requireStudent, wrap(async (req, res) => {
    const pick = [...WORDS].sort(() => Math.random() - 0.5).slice(0, 5);
    req.session.scramble = pick.map(p => p[0]);
    res.json({ words: pick.map(([w, hint], id) => ({ id, letters: scramble(w).toUpperCase(), hint, length: w.length })) });
  }));

  app.post('/api/student/games/scramble', requireStudent, wrap(async (req, res) => {
    const words = req.session.scramble;
    if (!words) return res.status(400).json({ error: 'Start a new game first.' });
    delete req.session.scramble;
    const answers = req.body.answers || {};
    const results = words.map((w, id) => ({ id, word: w.toUpperCase(), correct: String(answers[id] || '').trim().toLowerCase() === w }));
    const correct = results.filter(r => r.correct).length;
    const xpEarned = Math.min(correct * XP_PER_SCRAMBLE_WORD, MAX_GAME_XP);
    const r = await recordHome(req.session.student.id, 'scramble', null, correct, xpEarned);
    res.json({ correct, total: words.length, xpEarned, results, ...r });
  }));

  /* US-23 Weekly class report: last 6 weeks, as 7-day windows ending today */
  app.get('/api/reports/weekly', requireTeacher, wrap(async (req, res) => {
    const room = await myRoom(req);
    const size = (await db.get('SELECT COUNT(*) AS n FROM students WHERE homeroom_id = ?', [room.id])).n;
    const weeks = [];
    for (let w = 5; w >= 0; w--) {
      const start = `date('now','localtime','-${w * 7 + 6} days')`, end = `date('now','localtime','-${w * 7} days')`;
      const c = await db.get(`SELECT COUNT(*) AS n, ROUND(AVG(x.score)) AS avg, ${start} AS s, ${end} AS e FROM completions x JOIN students st ON st.id = x.student_id
        WHERE st.homeroom_id = ? AND date(x.completed_at) BETWEEN ${start} AND ${end}`, [room.id]);
      const h = await db.get(`SELECT COUNT(*) AS n FROM home_activity a JOIN students st ON st.id = a.student_id
        WHERE st.homeroom_id = ? AND date(a.created_at) BETWEEN ${start} AND ${end}`, [room.id]);
      const act = await db.get(`SELECT COUNT(DISTINCT sid) AS n FROM (
          SELECT x.student_id AS sid, x.completed_at AS at FROM completions x UNION ALL SELECT a.student_id, a.created_at FROM home_activity a) u
        JOIN students st ON st.id = u.sid WHERE st.homeroom_id = ? AND date(u.at) BETWEEN ${start} AND ${end}`, [room.id]);
      weeks.push({ start: c.s, end: c.e, topicsFinished: c.n, avgScore: c.avg, homeActivities: h.n, activeStudents: act.n });
    }
    const byCategory = await db.all(`SELECT c.name, COUNT(x.topic_id) AS finished FROM categories c
      LEFT JOIN topics t ON t.category_id = c.id
      LEFT JOIN completions x ON x.topic_id = t.id AND x.student_id IN (SELECT id FROM students WHERE homeroom_id = ?) AND date(x.completed_at) >= date('now','localtime','-28 days')
      GROUP BY c.id ORDER BY c.name`, [room.id]);
    const last = weeks[5], prev = weeks[4];
    res.json({ homeroom: room.name, classSize: size, weeks, byCategory,
      summary: { thisWeek: last.topicsFinished, lastWeek: prev.topicsFinished, change: last.topicsFinished - prev.topicsFinished,
        activeThisWeek: last.activeStudents } });
  }));

  /* US-21 OneRoster 1.1 CSV bundle (the format PowerSchool, Google Classroom and Canvas import) */
  app.get('/api/grades/oneroster.zip', requireTeacher, wrap(async (req, res) => {
    const JSZip = require('jszip');
    const room = await myRoom(req);
    const t = await db.get('SELECT * FROM teachers WHERE id = ?', [req.session.teacher.id]);
    const students = await db.all('SELECT * FROM students WHERE homeroom_id = ? ORDER BY last_name, first_name', [room.id]);
    const rows = await db.all(`SELECT x.student_id, x.topic_id, x.score, date(x.completed_at) AS d, t.title, c.name AS cat
      FROM completions x JOIN topics t ON t.id = x.topic_id JOIN categories c ON c.id = t.category_id
      JOIN students s ON s.id = x.student_id WHERE s.homeroom_id = ? AND x.score IS NOT NULL`, [room.id]);
    const csv = lines => lines.map(r => r.map(v => (v === null || v === undefined ? '' : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v)).join(',')).join('\r\n') + '\r\n';
    const now = new Date().toISOString().slice(0, 19) + 'Z', today = now.slice(0, 10);
    const cls = `class-${room.id}`, org = 'org-1', term = 'term-1';
    const items = [...new Map(rows.map(r => [r.topic_id, r])).values()];
    const zip = new JSZip();
    zip.file('manifest.csv', csv([['propertyName', 'value'], ['manifest.version', '1.0'], ['oneroster.version', '1.1'],
      ['file.academicSessions', 'bulk'], ['file.categories', 'bulk'], ['file.classes', 'bulk'], ['file.classResources', 'absent'],
      ['file.courses', 'bulk'], ['file.courseResources', 'absent'], ['file.demographics', 'absent'], ['file.enrollments', 'bulk'],
      ['file.lineItems', 'bulk'], ['file.orgs', 'bulk'], ['file.resources', 'absent'], ['file.results', 'bulk'], ['file.users', 'bulk'],
      ['source.systemName', 'Randomizer'], ['source.systemCode', 'randomizer']]));
    zip.file('orgs.csv', csv([['sourcedId', 'status', 'dateLastModified', 'name', 'type', 'identifier', 'parentSourcedId'], [org, 'active', now, 'Randomizer School', 'school', '', '']]));
    zip.file('academicSessions.csv', csv([['sourcedId', 'status', 'dateLastModified', 'title', 'type', 'startDate', 'endDate', 'parentSourcedId', 'schoolYear'],
      [term, 'active', now, 'School year', 'schoolYear', `${today.slice(0, 4)}-08-01`, `${+today.slice(0, 4) + 1}-06-30`, '', +today.slice(0, 4) + 1]]));
    zip.file('courses.csv', csv([['sourcedId', 'status', 'dateLastModified', 'schoolYearSourcedId', 'title', 'courseCode', 'grades', 'orgSourcedId', 'subjects', 'subjectCodes'],
      ['course-1', 'active', now, term, 'Randomizer Learning', 'RND', room.grade.replace('Grade ', '0'), org, '', '']]));
    zip.file('classes.csv', csv([['sourcedId', 'status', 'dateLastModified', 'title', 'grades', 'courseSourcedId', 'classCode', 'classType', 'location', 'schoolSourcedId', 'termSourcedIds', 'subjects', 'subjectCodes', 'periods'],
      [cls, 'active', now, room.name, room.grade.replace('Grade ', '0'), 'course-1', room.join_code, 'homeroom', '', org, term, '', '', '']]));
    zip.file('users.csv', csv([['sourcedId', 'status', 'dateLastModified', 'enabledUser', 'orgSourcedIds', 'role', 'username', 'userIds', 'givenName', 'familyName', 'middleName', 'identifier', 'email', 'sms', 'phone', 'agentSourcedIds', 'grades', 'password'],
      [`teacher-${t.id}`, 'active', now, 'true', org, 'teacher', t.username, '', t.display_name, '', '', '', '', '', '', '', '', ''],
      ...students.map(s => [s.student_no, 'active', now, 'true', org, 'student', s.student_no, '', s.first_name, s.last_name, s.middle_name, s.student_no, '', '', '', '', room.grade.replace('Grade ', '0'), ''])]));
    zip.file('enrollments.csv', csv([['sourcedId', 'status', 'dateLastModified', 'classSourcedId', 'schoolSourcedId', 'userSourcedId', 'role', 'primary', 'beginDate', 'endDate'],
      [`enr-t${t.id}`, 'active', now, cls, org, `teacher-${t.id}`, 'teacher', 'true', '', ''],
      ...students.map(s => [`enr-${s.student_no}`, 'active', now, cls, org, s.student_no, 'student', 'false', '', ''])]));
    const cats = [...new Set(items.map(i => i.cat))];
    zip.file('categories.csv', csv([['sourcedId', 'status', 'dateLastModified', 'title'], ...cats.map(c => [`cat-${c.toLowerCase()}`, 'active', now, c])]));
    zip.file('lineItems.csv', csv([['sourcedId', 'status', 'dateLastModified', 'title', 'description', 'assignDate', 'dueDate', 'classSourcedId', 'categorySourcedId', 'gradingPeriodSourcedId', 'resultValueMin', 'resultValueMax'],
      ...items.map(i => [`topic-${i.topic_id}`, 'active', now, i.title, `${i.cat} quiz`, today, today, cls, `cat-${i.cat.toLowerCase()}`, term, 0, 100])]));
    const sNo = Object.fromEntries(students.map(s => [s.id, s.student_no]));
    zip.file('results.csv', csv([['sourcedId', 'status', 'dateLastModified', 'lineItemSourcedId', 'studentSourcedId', 'scoreStatus', 'score', 'scoreDate', 'comment'],
      ...rows.map(r => [`res-${r.student_id}-${r.topic_id}`, 'active', now, `topic-${r.topic_id}`, sNo[r.student_id], 'fully graded', r.score, r.d, ''])]));
    const buf = await zip.generateAsync({ type: 'nodebuffer' });
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${room.join_code}_oneroster.zip"`);
    res.send(buf);
  }));

  return app;
}

module.exports = { createApp, levelFor, badgesFor, pinHash };

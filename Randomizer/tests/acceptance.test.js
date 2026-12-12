/**
 * File:    acceptance.test.js
 * Author:  Jessica Ottor (acceptance tests drafted with Claude, Anthropic)
 * Version: 4.0 (Iteration 4)
 * Purpose: Automated acceptance tests for user stories US-1 to US-20.
 *          Each test ID (AT-x.y) matches the Iteration 1 document and is
 *          written as Given / When / Then from the user's point of view
 *          (format from martinfowler.com "GivenWhenThen"; definition of an
 *          acceptance test from the Agile Alliance glossary).
 *          Runs against a fresh in-memory database:  npm test
 */
const { test, before, after, describe } = require('node:test');
const assert = require('node:assert');
const { openDb } = require('../src/db');
const { seedIfEmpty } = require('../src/seed');
const { createApp } = require('../src/app');

let server, base, db;
before(async () => {
  db = openDb(':memory:');
  await db.init();
  await seedIfEmpty(db);
  server = createApp(db).listen(0);
  base = `http://localhost:${server.address().port}`;
});
after(() => server.close());

/** A browser stand-in that keeps the teacher's session cookie. */
function browser() {
  let cookie = '';
  return async (path, method = 'GET', body) => {
    const res = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: body ? JSON.stringify(body) : undefined });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    return { status: res.status, data: await res.json().catch(() => ({})) };
  };
}
async function signedInTeacher() {
  const b = browser();
  await b('/api/login', 'POST', { username: 'ms.ottor', password: 'class123' });
  return b;
}

describe('US-1 Sign in to my homeroom home page', () => {
  test('AT-1.1 Given the right username and password, when I sign in, then I see my name and my homeroom', async () => {
    const b = browser();
    assert.strictEqual((await b('/api/login', 'POST', { username: 'ms.ottor', password: 'class123' })).status, 200);
    const home = (await b('/api/home')).data;
    assert.strictEqual(home.teacher.name, 'Ms. Ottor');
    assert.strictEqual(home.homeroom.name, 'Room 4B');
  });
  test('AT-1.2 Given a wrong password, when I sign in, then I see a friendly error and stay on the sign in page', async () => {
    const r = await browser()('/api/login', 'POST', { username: 'ms.ottor', password: 'wrong' });
    assert.strictEqual(r.status, 401);
    assert.strictEqual(r.data.error, 'That username or password is not right.');
  });
  test('AT-1.3 Given I signed out, when I try to open my home page, then I am sent back to sign in', async () => {
    const b = await signedInTeacher();
    await b('/api/logout', 'POST');
    assert.strictEqual((await b('/api/home')).status, 401);
  });
});

describe('US-2 See my class progress at a glance', () => {
  test('AT-2.1 Given my class of 24, when my home page opens, then every student shows level, XP, streak, topics done and badges', async () => {
    const { students } = (await (await signedInTeacher())('/api/home')).data;
    assert.strictEqual(students.length, 24);
    for (const s of students) for (const k of ['level', 'xp', 'streak', 'topicsDone', 'badges']) assert.ok(k in s);
  });
  test('AT-2.2 Given different XP totals, when I look at the list, then the highest XP student is at the top', async () => {
    const { students } = (await (await signedInTeacher())('/api/home')).data;
    assert.strictEqual(students[0].name, 'Amara');
    assert.ok(students.every((s, i) => i === 0 || students[i - 1].xp >= s.xp));
  });
  test('AT-2.3 Given Amara has 640 XP and 8 topics, then she shows Level 7 and the Topic Champ badge', async () => {
    const { students } = (await (await signedInTeacher())('/api/home')).data;
    const amara = students.find(s => s.name === 'Amara');
    assert.strictEqual(amara.level, 7);
    assert.ok(amara.badges.some(b => b.name.startsWith('Topic Champ')));
  });
});

describe('US-3 Spot students who need a nudge', () => {
  test('AT-3.1 Given 5 students away 7+ days and 2 who never started (Noah, Ruby), then all 7 are under Needs a nudge', async () => {
    const { students, stats } = (await (await signedInTeacher())('/api/home')).data;
    const flagged = students.filter(s => s.needsNudge).map(s => s.name).sort();
    assert.deepStrictEqual(flagged, ['Ava', 'Diego', 'Jess', 'Lucas', 'Noah', 'Omar', 'Ruby']);
    assert.strictEqual(stats.needNudge, 7);
  });
  test('AT-3.2 Given Amara played today, then she is NOT flagged', async () => {
    const { students } = (await (await signedInTeacher())('/api/home')).data;
    assert.strictEqual(students.find(s => s.name === 'Amara').needsNudge, false);
  });
  test('AT-3.3 Given Noah never started, then the reason says "Has not started yet"', async () => {
    const { students } = (await (await signedInTeacher())('/api/home')).data;
    assert.strictEqual(students.find(s => s.name === 'Noah').nudgeReason, 'Has not started yet');
  });
});

describe('US-4 Browse the topic library by category', () => {
  test('AT-4.1 When I open the library, then I see all 6 categories with their topics', async () => {
    const lib = (await (await signedInTeacher())('/api/library')).data;
    assert.deepStrictEqual(lib.map(c => c.name), ['Coding', 'Geography', 'History', 'Math', 'Reading', 'Science']);
    assert.ok(lib.every(c => c.topics.length > 0));
  });
  test('AT-4.2 Given a topic has a website, then it shows a link students can open', async () => {
    const lib = (await (await signedInTeacher())('/api/library')).data;
    const solar = lib.find(c => c.name === 'Science').topics.find(t => t.title === 'The Solar System');
    assert.strictEqual(solar.link, 'https://spaceplace.nasa.gov/planets/');
  });
});

describe('US-5 Add a topic or website link to a category', () => {
  test('AT-5.1 Given a title, category, description and link, when I add it, then it appears in that category and the topic count goes up', async () => {
    const b = await signedInTeacher();
    const before = (await b('/api/home')).data.stats.topicsInLibrary;
    const sci = (await b('/api/library')).data.find(c => c.name === 'Science');
    const r = await b('/api/topics', 'POST', { title: 'Volcanoes', categoryId: sci.id, description: 'Why volcanoes erupt', link: 'https://kids.nationalgeographic.com/science' });
    assert.strictEqual(r.status, 201);
    assert.strictEqual(r.data.message, 'Added "Volcanoes" to Science.');
    const after = (await b('/api/library')).data.find(c => c.name === 'Science');
    assert.ok(after.topics.some(t => t.title === 'Volcanoes' && t.addedByMe));
    assert.strictEqual((await b('/api/home')).data.stats.topicsInLibrary, before + 1);
  });
  test('AT-5.2 Given no title, when I click Add, then I am told to add a title and nothing is saved', async () => {
    const r = await (await signedInTeacher())('/api/topics', 'POST', { title: '', categoryId: 1, description: 'x' });
    assert.strictEqual(r.data.error, 'Give the topic a title.');
  });
  test('AT-5.3 Given a link without http(s), then I am told the link format is wrong', async () => {
    const r = await (await signedInTeacher())('/api/topics', 'POST', { title: 'Maps', categoryId: 1, description: 'x', link: 'maps.com' });
    assert.strictEqual(r.status, 400);
    assert.match(r.data.error, /http/);
  });
  test('AT-5.4 Given "Volcanoes" is already in Science, when I add it again, then I am told it is already there', async () => {
    const b = await signedInTeacher();
    const sci = (await b('/api/library')).data.find(c => c.name === 'Science');
    const r = await b('/api/topics', 'POST', { title: 'volcanoes', categoryId: sci.id, description: 'again' });
    assert.strictEqual(r.status, 409);
  });
});

/* ======================= Iteration 2 ======================= */

async function signedInStudent(name = 'Noah', pin = '1468', code = 'ROOM4B') {
  const b = browser();
  await b('/api/student/login', 'POST', { code, pin });
  return b;
}
let toluId;

describe('US-6 Teacher adds and removes students', () => {
  test('AT-6.1 Given a first, middle and last name, when I add the student, then they get a student ID, a 4-digit PIN and appear in my class with 0 XP', async () => {
    const t = await signedInTeacher();
    const r = await t('/api/students', 'POST', { firstName: 'Tolu', middleName: 'Ada', lastName: 'Adeyemi' });
    assert.strictEqual(r.status, 201);
    assert.match(r.data.pin, /^\d{4}$/);
    assert.match(r.data.studentNo, /^S\d{5}$/);
    toluId = r.data.id;
    const tolu = (await t('/api/home')).data.students.find(s => s.name === 'Tolu');
    assert.strictEqual(tolu.xp, 0);
    assert.strictEqual(tolu.sortName, 'Adeyemi, Tolu A.');
  });
  test('AT-6.2 Given a name with numbers or a blank name, when I click Add, then I am told to use letters only', async () => {
    const t = await signedInTeacher();
    for (const firstName of ['', 'T0lu99']) {
      const r = await t('/api/students', 'POST', { firstName, lastName: 'Adeyemi' });
      assert.strictEqual(r.status, 400);
      assert.match(r.data.error, /letters only/);
    }
  });
  test('AT-6.3 Given Amara Okafor is already in the class, when I add "amara okafor", then I am told she is already there', async () => {
    const r = await (await signedInTeacher())('/api/students', 'POST', { firstName: 'amara', lastName: 'okafor' });
    assert.strictEqual(r.status, 409);
  });
  test('AT-6.4 Given Tolu is in my class, when I remove her, then she leaves the list and can no longer sign in', async () => {
    const t = await signedInTeacher();
    const pin = (await t(`/api/students/${toluId}/reset-pin`, 'POST')).data.pin;
    assert.strictEqual((await t(`/api/students/${toluId}`, 'DELETE')).status, 200);
    assert.ok(!(await t('/api/home')).data.students.some(s => s.name === 'Tolu'));
    const s = await browser()('/api/student/login', 'POST', { code: 'ROOM4B', pin });
    assert.strictEqual(s.status, 401);
  });
});

describe('US-7 Student signs in with class code and PIN', () => {
  test('AT-7.1 Given the right code and PIN, when Noah signs in, then he sees his own page at Level 1 with 0 XP', async () => {
    const s = await signedInStudent();
    const me = (await s('/api/student/me')).data;
    assert.deepStrictEqual([me.name, me.level, me.xp], ['Noah', 1, 0]);
  });
  test('AT-7.2 Given the class code typed in lowercase, then sign in still works', async () => {
    const r = await browser()('/api/student/login', 'POST', { code: 'room4b', pin: '1468' });
    assert.strictEqual(r.status, 200);
  });
  test('AT-7.3 Given a wrong PIN, then Noah sees a friendly message and is not signed in', async () => {
    const r = await browser()('/api/student/login', 'POST', { code: 'ROOM4B', pin: '0000' });
    assert.strictEqual(r.status, 401);
    assert.match(r.data.error, /PIN does not match/);
  });
  test('AT-7.4 Given a class code that does not exist, then the student is told to check with the teacher', async () => {
    const r = await browser()('/api/student/login', 'POST', { code: 'ZZZ999', pin: '1468' });
    assert.match(r.data.error, /could not find that class code/);
  });
  test('AT-7.5 Given nobody is signed in, when the student page loads, then it sends them back to sign in', async () => {
    assert.strictEqual((await browser()('/api/student/me')).status, 401);
  });
});

describe('US-8 Student spins the wheel for a topic', () => {
  test('AT-8.1 When Mateo clicks SPIN, then the wheel lands on a category and shows a topic from it with a title and description', async () => {
    const s = await signedInStudent('Mateo', '6604');
    const cats = (await s('/api/student/categories')).data.map(c => c.name);
    const r = (await s('/api/student/spin', 'POST')).data;
    assert.ok(cats.includes(r.topic.category) && r.topic.title && r.topic.description);
    assert.strictEqual(r.respinsLeft, 2);
  });
  test('AT-8.2 Given Mateo has a topic, when he spins again twice, then he has 1 and then 0 re-spins left and never gets the same topic twice in a row', async () => {
    const s = await signedInStudent('Mateo', '6604');
    const first = (await s('/api/student/me')).data.activeTopic.id;
    const r1 = (await s('/api/student/spin', 'POST')).data;
    const r2 = (await s('/api/student/spin', 'POST')).data;
    assert.deepStrictEqual([r1.respinsLeft, r2.respinsLeft], [1, 0]);
    assert.notStrictEqual(r1.topic.id, first);
    assert.notStrictEqual(r2.topic.id, r1.topic.id);
  });
  test('AT-8.3 Given Mateo has no re-spins left, when he spins again, then he is told to give this topic a try first', async () => {
    const s = await signedInStudent('Mateo', '6604');
    const r = await s('/api/student/spin', 'POST');
    assert.strictEqual(r.status, 403);
    assert.match(r.data.error, /No re-spins left/);
  });
  test('AT-8.4 Given Mateo signs out and back in, then the same topic is still waiting (refreshing does not dodge it)', async () => {
    const before = (await (await signedInStudent('Mateo', '6604'))('/api/student/me')).data;
    const after = (await (await signedInStudent('Mateo', '6604'))('/api/student/me')).data;
    assert.strictEqual(after.activeTopic.id, before.activeTopic.id);
    assert.strictEqual(after.respinsLeft, 0);
  });
  test('AT-8.5 Given Mateo finishes the topic he landed on, then his 2 re-spins come back', async () => {
    const s = await signedInStudent('Mateo', '6604');
    const t = (await s('/api/student/me')).data.activeTopic;
    if (t.hasQuiz) {
      const qs = (await s(`/api/student/topics/${t.id}/quiz`)).data.questions;
      const answers = Object.fromEntries(qs.map(q => [q.id, 0]));
      await s(`/api/student/topics/${t.id}/quiz`, 'POST', { answers });
    } else {
      await s(`/api/student/topics/${t.id}/explore`, 'POST');
    }
    const me = (await s('/api/student/me')).data;
    assert.deepStrictEqual([me.respinsLeft, me.activeTopic], [2, null]);
  });
});

describe('US-9 Student takes a quiz and earns XP', () => {
  test('AT-9.1 When Noah opens the Solar System quiz, then he sees 3 questions and the answers are not given away', async () => {
    const q = (await (await signedInStudent())('/api/student/topics/1/quiz')).data.questions;
    assert.strictEqual(q.length, 3);
    assert.strictEqual(q[0].answer, undefined);
  });
  test('AT-9.2 Given Noah answers all 3 right, then he sees 3 of 3, earns 30 XP, starts a 1-day streak and gets the First Topic badge', async () => {
    const s = await signedInStudent();
    const qs = (await s('/api/student/topics/1/quiz')).data.questions;
    const r = (await s('/api/student/topics/1/quiz', 'POST', { answers: { [qs[0].id]: 2, [qs[1].id]: 1, [qs[2].id]: 0 } })).data;
    assert.deepStrictEqual([r.correct, r.total, r.xpEarned, r.totalXp, r.streak], [3, 3, 30, 30, 1]);
    assert.deepStrictEqual(r.newBadges, ['First Topic']);
  });
  test('AT-9.3 Given a question is left blank, when Noah submits, then he is asked to answer every question', async () => {
    const s = await signedInStudent();
    const qs = (await s('/api/student/topics/4/quiz')).data.questions;
    const r = await s('/api/student/topics/4/quiz', 'POST', { answers: { [qs[0].id]: 1 } });
    assert.strictEqual(r.status, 400);
  });
  test('AT-9.4 Given a teacher topic with no quiz (Volcanoes), when Noah clicks "I explored this", then he earns 5 XP once only', async () => {
    const s = await signedInStudent();
    const t = await signedInTeacher();
    const volcano = (await t('/api/library')).data.find(c => c.name === 'Science').topics.find(x => x.title === 'Volcanoes');
    assert.strictEqual((await s(`/api/student/topics/${volcano.id}/explore`, 'POST')).data.xpEarned, 5);
    assert.strictEqual((await s(`/api/student/topics/${volcano.id}/explore`, 'POST')).data.xpEarned, 0);
  });
  test('AT-9.5 Given Noah has now played, when the teacher opens her home page, then Noah is no longer under Needs a nudge', async () => {
    const noah = (await (await signedInTeacher())('/api/home')).data.students.find(s => s.name === 'Noah');
    assert.deepStrictEqual([noah.needsNudge, noah.xp], [false, 35]);
  });
});

describe('US-10 Student sees own level, streak and badges', () => {
  test('AT-10.1 Given Noah finished 2 Science topics, when he opens his page, then he sees 35 XP, 2 topics done, Science 2 of 6, and the First Topic badge', async () => {
    const me = (await (await signedInStudent())('/api/student/me')).data;
    assert.deepStrictEqual([me.xp, me.topicsDone, me.level], [35, 2, 1]);
    const sci = me.categories.find(c => c.name === 'Science');
    assert.deepStrictEqual([sci.done, sci.total], [2, 6]);
    assert.ok(me.badges.some(b => b.name === 'First Topic'));
  });
  test('AT-10.2 Given Amara has 640 XP, a 9-day streak and 8 topics, then she sees Level 7 and the Topic Champ and 5-Day Streak badges', async () => {
    const me = (await (await signedInStudent('Amara', '4821'))('/api/student/me')).data;
    assert.strictEqual(me.level, 7);
    const names = me.badges.map(b => b.name);
    assert.ok(names.includes('Topic Champ') && names.includes('5-Day Streak'));
  });
});

/* ===================== Iteration 3 ===================== */
const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA'); };
async function studentId(t, name) { return (await t('/api/home')).data.students.find(s => s.name === name).id; }
async function newTopic(t, title) {
  const cats = (await t('/api/library')).data;
  return (await t('/api/topics', 'POST', { title, description: 'Test topic.', categoryId: cats[0].id })).data.id;
}

describe('US-11 Teacher opens a student detail page', () => {
  test('AT-11.1 Given Amara is in my class, when I open her page, then I see her stats, topics, assignments and Home Mode activity', async () => {
    const t = await signedInTeacher();
    const d = (await t(`/api/students/${await studentId(t, 'Amara')}/detail`)).data;
    assert.strictEqual(d.xp, 640);
    assert.ok(d.topics.length >= 1 && Array.isArray(d.assignments));
    for (const k of ['storiesRead', 'gamesPlayed', 'homeXp']) assert.ok(k in d.home);
  });
  test('AT-11.2 Given a student id that is not in my class, when I open it, then I see "not in your class"', async () => {
    const r = await (await signedInTeacher())('/api/students/9999/detail');
    assert.strictEqual(r.status, 404);
    assert.match(r.data.error, /not in your class/);
  });
});

describe('US-12 Teacher assigns a topic with a due date', () => {
  let topicId;
  test('AT-12.1 Given a topic and a future date, when I assign it, then it shows in my assignments with 0 of 24 done', async () => {
    const t = await signedInTeacher();
    topicId = await newTopic(t, 'Assign Test');
    const r = await t('/api/assignments', 'POST', { topicId, dueDate: day(3) });
    assert.strictEqual(r.status, 201);
    const a = (await t('/api/assignments')).data.find(x => x.topicId === topicId);
    assert.deepStrictEqual([a.doneCount, a.totalStudents], [0, 24]);
  });
  test('AT-12.2 Given the same topic, when I assign it again, then I am told it is already assigned', async () => {
    const r = await (await signedInTeacher())('/api/assignments', 'POST', { topicId, dueDate: day(4) });
    assert.strictEqual(r.status, 409);
    assert.match(r.data.error, /already assigned/);
  });
  test('AT-12.3 Given a date in the past or no date, when I assign, then I see a friendly error', async () => {
    const t = await signedInTeacher();
    const other = await newTopic(t, 'Past Test');
    assert.match((await t('/api/assignments', 'POST', { topicId: other, dueDate: day(-1) })).data.error, /past/);
    assert.match((await t('/api/assignments', 'POST', { topicId: other, dueDate: '' })).data.error, /due date/);
  });
});

describe('US-13 Student sees assigned topics first', () => {
  test('AT-13.1 Given my teacher assigned topics, when I open Class Mode, then I see them with due dates, soonest first', async () => {
    const list = (await (await signedInStudent('Ava', '9081'))('/api/student/assignments')).data;
    assert.ok(list.length >= 3);
    for (let i = 1; i < list.length; i++) assert.ok(list[i - 1].dueDate <= list[i].dueDate);
    assert.ok('daysLeft' in list[0] && 'done' in list[0]);
  });
  test('AT-13.2 Given I finish an assigned topic, then it shows as done and the teacher sees one more done', async () => {
    const s = await signedInStudent('Ava', '9081');
    const a = (await s('/api/student/assignments')).data.find(x => x.title === 'Assign Test');
    await s(`/api/student/topics/${a.topicId}/explore`, 'POST');
    assert.strictEqual((await s('/api/student/assignments')).data.find(x => x.title === 'Assign Test').done, true);
    const t = (await (await signedInTeacher())('/api/assignments')).data.find(x => x.title === 'Assign Test');
    assert.strictEqual(t.doneCount, 1);
  });
});

describe('US-14 Teacher writes quiz questions', () => {
  let topicId;
  test('AT-14.1 Given my own topic, when I add a question with 4 choices and an answer, then the topic now has a quiz', async () => {
    const t = await signedInTeacher();
    topicId = await newTopic(t, 'Quiz Test');
    const r = await t(`/api/topics/${topicId}/questions`, 'POST', { prompt: 'What is 2 + 2?', choices: ['3', '4', '5', '6'], answer: 1 });
    assert.strictEqual(r.status, 201);
    const q = (await (await signedInStudent('Jess', '2245'))(`/api/student/topics/${topicId}/quiz`)).data.questions;
    assert.strictEqual(q.length, 1);
    assert.strictEqual(q[0].answer, undefined);
  });
  test('AT-14.2 Given a missing choice or repeated choices, when I save, then I see a friendly error', async () => {
    const t = await signedInTeacher();
    assert.match((await t(`/api/topics/${topicId}/questions`, 'POST', { prompt: 'Q', choices: ['a', '', 'c', 'd'], answer: 0 })).data.error, /all 4/);
    assert.match((await t(`/api/topics/${topicId}/questions`, 'POST', { prompt: 'Q', choices: ['a', 'a', 'c', 'd'], answer: 0 })).data.error, /different/);
  });
  test('AT-14.3 Given a built-in topic, when I try to add a question, then I am told I can only change my own topics', async () => {
    const r = await (await signedInTeacher())('/api/topics/1/questions', 'POST', { prompt: 'Q', choices: ['a', 'b', 'c', 'd'], answer: 0 });
    assert.strictEqual(r.status, 404);
  });
});

describe('US-15 Teacher edits or removes a topic she added', () => {
  test('AT-15.1 Given my topic, when I change its title, then the library shows the new title', async () => {
    const t = await signedInTeacher();
    const cats = (await t('/api/library')).data;
    const id = await newTopic(t, 'Edit Me');
    const r = await t(`/api/topics/${id}`, 'PUT', { title: 'Edited Topic', description: 'New words.', categoryId: cats[0].id });
    assert.strictEqual(r.status, 200);
    assert.match(r.data.message, /Edited Topic/);
  });
  test('AT-15.2 Given my topic, when I remove it, then it is gone; built-in topics cannot be removed', async () => {
    const t = await signedInTeacher();
    const id = await newTopic(t, 'Remove Me');
    assert.strictEqual((await t(`/api/topics/${id}`, 'DELETE')).status, 200);
    assert.strictEqual((await t(`/api/topics/${id}`, 'DELETE')).status, 404);
    assert.strictEqual((await t('/api/topics/1', 'DELETE')).status, 404);
  });
});

describe('US-16 Grades page and export', () => {
  test('AT-16.1 When I open Grades, then I see every student with an overall score and a class average', async () => {
    const g = (await (await signedInTeacher())('/api/grades')).data;
    assert.strictEqual(g.rows.length, 24);
    assert.ok(g.categories.length === 6 && 'classOverall' in g);
  });
  test('AT-16.2 When I export CSV, then I get an import-ready file with Student ID, Last, First and Middle name, Class, Assignment, Category, Score, Completed', async () => {
    const t = await signedInTeacher();
    const cookie = await (async () => { const r = await fetch(base + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'ms.ottor', password: 'class123' }) }); return r.headers.get('set-cookie').split(';')[0]; })();
    const csv = await fetch(base + '/api/grades/export.csv', { headers: { Cookie: cookie } });
    assert.match(csv.headers.get('content-type'), /text\/csv/);
    assert.strictEqual((await csv.text()).split('\r\n')[0], 'Student ID,Last name,First name,Middle name,Class,Assignment,Category,Score (%),Completed');
    const xl = await fetch(base + '/api/grades/export.xlsx', { headers: { Cookie: cookie } });
    assert.match(xl.headers.get('content-type'), /spreadsheetml/);
    assert.ok((await xl.arrayBuffer()).byteLength > 1000);
    assert.ok(t);
  });
  test('AT-16.3 Given I am not signed in, when I try to export, then I am refused', async () => {
    assert.strictEqual((await fetch(base + '/api/grades/export.csv')).status, 401);
  });
});

describe('US-17 Link the school gradebook', () => {
  test('AT-17.1 Given a web link, when I save it, then it shows on my Grades page', async () => {
    const t = await signedInTeacher();
    assert.strictEqual((await t('/api/gradebook', 'PUT', { url: 'https://gradebook.example.org/room4b' })).status, 200);
    assert.strictEqual((await t('/api/grades')).data.gradebookUrl, 'https://gradebook.example.org/room4b');
  });
  test('AT-17.2 Given a link that is not a web address, when I save it, then I see a friendly error', async () => {
    const r = await (await signedInTeacher())('/api/gradebook', 'PUT', { url: 'gradebook' });
    assert.strictEqual(r.status, 400);
  });
});

describe('US-18 Student Class Mode and Home Mode', () => {
  test('AT-18.1 When a student opens Home Mode, then she sees her stories read, games played and home XP', async () => {
    const h = (await (await signedInStudent('Jess', '2245'))('/api/student/home')).data;
    for (const k of ['storiesRead', 'storiesTotal', 'gamesPlayed', 'homeXp']) assert.ok(k in h);
    assert.strictEqual(h.storiesTotal, 8);
  });
  test('AT-18.2 Given a student is not signed in, when Home Mode loads, then she is sent to sign in', async () => {
    assert.strictEqual((await browser()('/api/student/home')).status, 401);
  });
});

describe('US-19 Home Mode stories', () => {
  test('AT-19.1 When Jess opens a story, then she sees its paragraphs and 2 questions without the answers', async () => {
    const st = (await (await signedInStudent('Jess', '2245'))('/api/student/stories/1')).data;
    assert.ok(st.paragraphs.length >= 2);
    assert.strictEqual(st.questions.length, 2);
    assert.strictEqual(st.questions[0].answer, undefined);
  });
  test('AT-19.2 Given Jess answers, then she earns 10 XP per right answer the first time and 0 XP when she reads it again', async () => {
    const s = await signedInStudent('Jess', '2245');
    const first = (await s('/api/student/stories/1', 'POST', { answers: { 0: 0, 1: 0 } })).data;
    assert.strictEqual(first.xpEarned, first.correct * 10);
    assert.strictEqual(first.firstTime, true);
    const again = (await s('/api/student/stories/1', 'POST', { answers: { 0: 0, 1: 0 } })).data;
    assert.deepStrictEqual([again.xpEarned, again.firstTime], [0, false]);
  });
  test('AT-19.3 Given a question is left blank, when Jess checks, then she is asked to answer both', async () => {
    const r = await (await signedInStudent('Jess', '2245'))('/api/student/stories/2', 'POST', { answers: { 0: 1 } });
    assert.strictEqual(r.status, 400);
  });
  test('AT-19.4 Given Jess reads 3 stories, then she earns the Bookworm badge', async () => {
    const s = await signedInStudent('Jess', '2245');
    await s('/api/student/stories/2', 'POST', { answers: { 0: 0, 1: 0 } });
    await s('/api/student/stories/3', 'POST', { answers: { 0: 0, 1: 0 } });
    assert.ok((await s('/api/student/me')).data.badges.some(b => b.name === 'Bookworm'));
  });
});

describe('US-20 Home Mode learning games', () => {
  test('AT-20.1 When Jess starts Math Sprint, then she gets 60 seconds of problems with no answers sent', async () => {
    const g = (await (await signedInStudent('Jess', '2245'))('/api/student/games/math')).data;
    assert.strictEqual(g.seconds, 60);
    assert.ok(g.problems.length > 10 && g.problems[0].answer === undefined);
  });
  test('AT-20.2 Given Jess answers 3 sums right, then she earns 3 XP; she cannot submit the same game twice', async () => {
    const s = await signedInStudent('Jess', '2245');
    const g = (await s('/api/student/games/math')).data;
    const solve = t => { const [a, op, b] = t.split(' '); return op === '+' ? +a + +b : op === '-' ? a - b : a * b; };
    const answers = Object.fromEntries(g.problems.slice(0, 3).map(p => [p.id, solve(p.text)]));
    const r = (await s('/api/student/games/math', 'POST', { answers })).data;
    assert.deepStrictEqual([r.correct, r.xpEarned], [3, 3]);
    assert.strictEqual((await s('/api/student/games/math', 'POST', { answers })).status, 400);
  });
  test('AT-20.3 When Jess plays Word Scramble, then she sees 5 scrambled words with clues and gets 5 XP per right word', async () => {
    const s = await signedInStudent('Jess', '2245');
    const g = (await s('/api/student/games/scramble')).data;
    assert.strictEqual(g.words.length, 5);
    assert.ok(g.words[0].hint && g.words[0].word === undefined);
    const r = (await s('/api/student/games/scramble', 'POST', { answers: { 0: 'zzz' } })).data;
    assert.strictEqual(r.xpEarned, r.correct * 5);
    assert.strictEqual(r.results.length, 5);
  });
  test('AT-20.4 Given Jess played at home, when the teacher opens her page, then her Home Mode activity shows', async () => {
    const t = await signedInTeacher();
    const d = (await t(`/api/students/${await studentId(t, 'Jess')}/detail`)).data;
    assert.ok(d.home.storiesRead >= 3 && d.home.gamesPlayed >= 2);
  });
});

/* ===================== Iteration 3 polish ===================== */
describe('My Home page, ranks, avatars and class top 5', () => {
  test('AT-P.1 When Amara opens My Home, then she sees her full name, rank Navigator, all 5 badges (earned or locked) and progress by category', async () => {
    const o = (await (await signedInStudent('Amara', '4821'))('/api/student/overview')).data;
    assert.strictEqual(o.fullName, 'Amara C. Okafor');
    assert.strictEqual(o.rank.name, 'Navigator');
    assert.strictEqual(o.rank.next.name, 'Trailblazer');
    assert.strictEqual(o.allBadges.length, 5);
    assert.strictEqual(o.categories.length, 6);
  });
  test('AT-P.2 Given Noah picks the rocket icon and a green color, then it is saved but his name does not change', async () => {
    const s = await signedInStudent();
    assert.strictEqual((await s('/api/student/profile', 'PUT', { avatar: 'rocket', avatarColor: '#3f8f3a', firstName: 'Bob' })).status, 200);
    const me = (await s('/api/student/me')).data;
    assert.deepStrictEqual([me.avatar, me.avatarColor, me.name], ['rocket', '#3f8f3a', 'Noah']);
  });
  test('AT-P.3 Given an icon or color that is not on the list, when saving, then a friendly error is shown', async () => {
    const s = await signedInStudent();
    assert.strictEqual((await s('/api/student/profile', 'PUT', { avatar: 'dragon' })).status, 400);
    assert.strictEqual((await s('/api/student/profile', 'PUT', { avatarColor: 'javascript:1' })).status, 400);
  });
  test('AT-P.4 The class top 5 only shows students who opted in, by first name and last initial', async () => {
    const s = await signedInStudent('Chloe', '7139');
    let o = (await s('/api/student/overview')).data;
    assert.ok(o.board.length <= 5 && !o.board.some(b => b.name.startsWith('Chloe')));
    assert.strictEqual(o.board[0].name, 'Amara O.');
    await s('/api/student/profile', 'PUT', { onBoard: false });
    const a = await signedInStudent('Amara', '4821');
    await a('/api/student/profile', 'PUT', { onBoard: false });
    o = (await s('/api/student/overview')).data;
    assert.ok(!o.board.some(b => b.name === 'Amara O.'));
    await a('/api/student/profile', 'PUT', { onBoard: true });
  });
});

describe('Full student names and IDs for gradebooks', () => {
  test('AT-N.1 The teacher sees each student as "Last, First M." with a student ID', async () => {
    const { students } = (await (await signedInTeacher())('/api/home')).data;
    const amara = students.find(s => s.name === 'Amara');
    assert.deepStrictEqual([amara.sortName, amara.studentNo], ['Okafor, Amara C.', 'S24001']);
    assert.ok(students.every(s => s.lastName && /^S\d{5}$/.test(s.studentNo)));
  });
  test('AT-N.2 Grades are listed by last name', async () => {
    const g = (await (await signedInTeacher())('/api/grades')).data;
    const names = g.rows.map(r => r.name);
    assert.deepStrictEqual(names, [...names].sort((a, b) => a.localeCompare(b)));
  });
  test('AT-N.3 Given a missing last name, when the teacher adds a student, then she is asked for one', async () => {
    const r = await (await signedInTeacher())('/api/students', 'POST', { firstName: 'Tobi' });
    assert.strictEqual(r.status, 400);
    assert.match(r.data.error, /last name/);
  });
});

/* ===================== Iteration 4 ===================== */
describe('US-21 OneRoster gradebook export', () => {
  test('AT-21.1 When the teacher exports OneRoster, then she gets a zip with users, classes, line items and results', async () => {
    const JSZip = require('jszip');
    const r = await fetch(base + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'ms.ottor', password: 'class123' }) });
    const cookie = r.headers.get('set-cookie').split(';')[0];
    const z = await fetch(base + '/api/grades/oneroster.zip', { headers: { Cookie: cookie } });
    assert.match(z.headers.get('content-type'), /zip/);
    const zip = await JSZip.loadAsync(Buffer.from(await z.arrayBuffer()));
    for (const f of ['manifest.csv', 'users.csv', 'classes.csv', 'enrollments.csv', 'lineItems.csv', 'results.csv']) assert.ok(zip.file(f), f);
    const users = await zip.file('users.csv').async('string');
    assert.match(users, /S24001,active,.*,student,S24001,,Amara,Okafor,Chidinma/);
    assert.match((await zip.file('results.csv').async('string')).split('\r\n')[0], /^sourcedId,status,dateLastModified,lineItemSourcedId,studentSourcedId/);
  });
  test('AT-21.2 Given no one is signed in, the OneRoster export is refused', async () => {
    assert.strictEqual((await fetch(base + '/api/grades/oneroster.zip')).status, 401);
  });
});

describe('US-22 PINs are stored safely and can be reset', () => {
  test('AT-22.1 The database never holds a plain 4-digit PIN', async () => {
    const rows = await db.all('SELECT pin FROM students');
    assert.ok(rows.length > 0 && rows.every(r => /^[0-9a-f]{64}$/.test(r.pin)));
  });
  test('AT-22.2 Given the teacher resets Leo\'s PIN, then the new PIN works and the old one does not', async () => {
    const t = await signedInTeacher();
    const leo = (await t('/api/home')).data.students.find(s => s.name === 'Leo');
    const r = await t(`/api/students/${leo.id}/reset-pin`, 'POST');
    assert.match(r.data.pin, /^\d{4}$/);
    assert.strictEqual((await browser()('/api/student/login', 'POST', { code: 'ROOM4B', pin: r.data.pin })).status, 200);
    if (r.data.pin !== '3370') assert.strictEqual((await browser()('/api/student/login', 'POST', { code: 'ROOM4B', pin: '3370' })).status, 401);
  });
});

describe('US-23 Weekly class report', () => {
  test('AT-23.1 When the teacher opens Reports, then she sees 6 weeks of topics finished, active students and scores', async () => {
    const r = (await (await signedInTeacher())('/api/reports/weekly')).data;
    assert.strictEqual(r.weeks.length, 6);
    assert.ok(r.weeks.every(w => 'topicsFinished' in w && 'activeStudents' in w && 'avgScore' in w));
    assert.ok(r.weeks.reduce((n, w) => n + w.topicsFinished, 0) > 0);
    assert.strictEqual(r.byCategory.length, 6);
  });
});

describe('US-25 More than one homeroom', () => {
  test('AT-25.1 The teacher sees both classes and can switch to Room 5A', async () => {
    const t = await signedInTeacher();
    const rooms = (await t('/api/homerooms')).data;
    assert.deepStrictEqual(rooms.map(r => r.name), ['Room 4B', 'Room 5A']);
    await t('/api/homerooms/current', 'PUT', { id: rooms[1].id });
    const h = (await t('/api/home')).data;
    assert.strictEqual(h.homeroom.name, 'Room 5A');
    assert.strictEqual(h.students.length, 6);
  });
  test('AT-25.2 Given a new class name and grade, when the teacher adds it, then it gets its own join code', async () => {
    const t = await signedInTeacher();
    const r = await t('/api/homerooms', 'POST', { name: 'Room 6C', grade: 'Grade 6' });
    assert.strictEqual(r.status, 201);
    assert.match(r.data.joinCode, /^[A-Z0-9]{4,6}$/);
    assert.strictEqual((await t('/api/homerooms', 'POST', { name: 'Room 6C', grade: 'Grade 6' })).status, 409);
    assert.strictEqual((await t('/api/homerooms', 'POST', { name: 'X', grade: 'Grade 9' })).status, 400);
  });
  test('AT-25.3 A Room 5A student signs in with code ROOM5A, and a teacher cannot switch to a class that is not hers', async () => {
    assert.strictEqual((await browser()('/api/student/login', 'POST', { code: 'ROOM5A', pin: '5301' })).status, 200);
    assert.strictEqual((await (await signedInTeacher())('/api/homerooms/current', 'PUT', { id: 999 })).status, 404);
  });
});

/**
 * File:    db.js
 * Author:  Jessica Ottor
 * Version: 3.1 (Iteration 3 polish)
 * Purpose: Opens the SQLite database, creates the schema (teachers, homerooms,
 *          students, categories, topics, questions, completions, assignments,
 *          stories, home_activity), and wraps the
 *          sqlite3 callback API in small promise helpers (run, get, all).
 */
const sqlite3 = require('sqlite3');
const path = require('path');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS teachers (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  username      TEXT UNIQUE NOT NULL,
  display_name  TEXT NOT NULL,
  password_hash TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS homerooms (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  grade      TEXT NOT NULL,
  join_code  TEXT UNIQUE NOT NULL,
  teacher_id INTEGER NOT NULL REFERENCES teachers(id),
  gradebook_url TEXT                 -- school gradebook link saved by the teacher (US-17)
);
CREATE TABLE IF NOT EXISTS students (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  homeroom_id INTEGER NOT NULL REFERENCES homerooms(id),
  first_name  TEXT NOT NULL,
  middle_name TEXT,                          -- optional
  last_name   TEXT NOT NULL DEFAULT '',
  student_no  TEXT,                          -- school student ID shown in gradebooks, e.g. S24001
  pin         TEXT NOT NULL,                 -- unique in the homeroom (students sign in with code + PIN)
  avatar      TEXT NOT NULL DEFAULT 'star',  -- icon id picked by the student
  avatar_color TEXT NOT NULL DEFAULT '#2f6fb5',
  show_on_board INTEGER NOT NULL DEFAULT 0,  -- 1 = opted in to the class top 5
  xp          INTEGER NOT NULL DEFAULT 0,
  streak_days INTEGER NOT NULL DEFAULT 0,
  last_active DATE,
  active_topic_id INTEGER REFERENCES topics(id),  -- topic the wheel landed on, not finished yet
  respins_left    INTEGER NOT NULL DEFAULT 2      -- re-spins left before finishing a topic
);
CREATE TABLE IF NOT EXISTS categories (
  id    INTEGER PRIMARY KEY AUTOINCREMENT,
  name  TEXT UNIQUE NOT NULL
);
CREATE TABLE IF NOT EXISTS topics (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  category_id INTEGER NOT NULL REFERENCES categories(id),
  title       TEXT NOT NULL,
  description TEXT NOT NULL,
  link        TEXT,
  added_by    INTEGER REFERENCES teachers(id),
  created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS questions (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  topic_id INTEGER NOT NULL REFERENCES topics(id),
  prompt   TEXT NOT NULL,
  choices  TEXT NOT NULL,          -- JSON array of 4 answers
  answer   INTEGER NOT NULL        -- index of the correct answer (0-3)
);
CREATE TABLE IF NOT EXISTS completions (
  student_id INTEGER NOT NULL REFERENCES students(id),
  topic_id   INTEGER NOT NULL REFERENCES topics(id),
  score      INTEGER,              -- best quiz score in %, NULL if explored only
  completed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (student_id, topic_id)
);
CREATE TABLE IF NOT EXISTS assignments (   -- US-12: topic assigned to a class with a due date
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  homeroom_id INTEGER NOT NULL REFERENCES homerooms(id),
  topic_id    INTEGER NOT NULL REFERENCES topics(id),
  due_date    DATE NOT NULL,
  created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (homeroom_id, topic_id)
);
CREATE TABLE IF NOT EXISTS stories (       -- US-19: Home Mode stories
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  title     TEXT NOT NULL,
  category  TEXT NOT NULL,
  body      TEXT NOT NULL,                 -- paragraphs separated by blank lines
  questions TEXT NOT NULL                  -- JSON: [{prompt, choices[4], answer}]
);
CREATE TABLE IF NOT EXISTS home_activity ( -- US-19, US-20: stories read and games played at home
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL REFERENCES students(id),
  kind       TEXT NOT NULL,                -- 'story', 'math', 'scramble'
  item_id    INTEGER,                      -- story id for stories
  score      INTEGER NOT NULL,             -- right answers
  xp         INTEGER NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);`;

/**
 * Opens a database (file path or ':memory:') and returns promise helpers.
 */
function openDb(file) {
  // DB_PATH lets a host keep the database on a persistent disk
  const target = file || process.env.DB_PATH || path.join(__dirname, '..', 'randomizer.sqlite');
  const raw = new sqlite3.Database(target);

  const run = (sql, params = []) =>
    new Promise((resolve, reject) =>
      raw.run(sql, params, function (err) {
        if (err) reject(err);
        else resolve({ lastID: this.lastID, changes: this.changes });
      }));
  const get = (sql, params = []) =>
    new Promise((resolve, reject) => raw.get(sql, params, (e, r) => (e ? reject(e) : resolve(r))));
  const all = (sql, params = []) =>
    new Promise((resolve, reject) => raw.all(sql, params, (e, r) => (e ? reject(e) : resolve(r))));
  const exec = sql => new Promise((resolve, reject) => raw.exec(sql, e => (e ? reject(e) : resolve())));

  return { raw, run, get, all, exec, init: () => exec(SCHEMA) };
}

module.exports = { openDb };

/**
 * File:    server.js
 * Author:  Jessica Ottor
 * Version: 4.0 (Iteration 4)
 * Purpose: Entry point. Opens the database, seeds it on first run,
 *          and starts the web server on http://localhost:3000
 */
const { openDb } = require('./src/db');
const { seedIfEmpty } = require('./src/seed');
const { createApp } = require('./src/app');

const PORT = process.env.PORT || 3000;
const db = openDb();

db.init()
  .then(() => seedIfEmpty(db))
  .then(seeded => {
    if (seeded) console.log('First run: topic bank loaded.');
    createApp(db).listen(PORT, '0.0.0.0', () => console.log(`Randomizer running on port ${PORT}`));
  });

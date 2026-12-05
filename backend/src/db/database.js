const fs = require('fs');
const path = require('path');
const { getConfig } = require('../config');
const { plantToday, addDays } = require('../lib/dates');
const { computePriorityScore } = require('../services/priority');

let DatabaseSync;
try {
  ({ DatabaseSync } = require('node:sqlite'));
} catch (error) {
  console.error('This API needs Node.js 22.5 or newer, which includes node:sqlite.');
  throw error;
}

const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');

const SEED = [
  { productName: 'Aluminum gearbox housing', quantity: 240, dueIn: 2, status: 'Pending' },
  { productName: 'PCB assembly, motor controller', quantity: 80, dueIn: 6, status: 'In Progress' },
  { productName: 'Stainless shaft 20mm', quantity: 500, dueIn: -1, status: 'Pending' },
  { productName: 'Injection-molded end cap', quantity: 1200, dueIn: 21, status: 'Pending' },
  { productName: 'Wiring harness, line 3', quantity: 60, dueIn: 1, status: 'In Progress' },
  { productName: 'Powder-coated enclosure', quantity: 150, dueIn: 14, status: 'Completed' },
  { productName: 'Bearing kit 6204-2RS', quantity: 2000, dueIn: 4, status: 'Pending' },
  { productName: 'Laser-cut mounting plate', quantity: 90, dueIn: 9, status: 'Completed' },
];

function openDatabase(filename) {
  const db = new DatabaseSync(filename);
  if (filename !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(schema);
  return db;
}

function seedIfEmpty(db) {
  const row = db.prepare('SELECT COUNT(*) AS count FROM orders').get();
  if (Number(row.count) > 0) return;

  const timeZone = getConfig().plantTz;
  const today = plantToday(new Date(), timeZone);
  const now = new Date().toISOString();
  const insert = db.prepare(`
    INSERT INTO orders (
      product_name, quantity, status, due_date, priority_score, version, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, 1, ?, ?)
  `);

  for (const item of SEED) {
    const dueDate = addDays(today, item.dueIn);
    const priorityScore = computePriorityScore(
      { quantity: item.quantity, dueDate },
      new Date(),
      timeZone,
    );
    insert.run(item.productName, item.quantity, item.status, dueDate, priorityScore, now, now);
  }
}

module.exports = { openDatabase, seedIfEmpty };

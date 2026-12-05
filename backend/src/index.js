const fs = require('fs');
const path = require('path');
require('dotenv').config();

const { getConfig } = require('./config');
const { openDatabase, seedIfEmpty } = require('./db/database');
const { createApp } = require('./app');

const config = getConfig();
fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });

const db = openDatabase(config.dbPath);
seedIfEmpty(db);

const app = createApp(db);
const server = app.listen(config.port, () => {
  console.log(`Orders API listening on http://localhost:${config.port}`);
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

const path = require('path');

function getConfig() {
  return {
    port: Number(process.env.PORT || 4000),
    jwtSecret: process.env.JWT_SECRET || 'dev-only-change-me',
    tokenTtl: process.env.TOKEN_TTL || '8h',
    demoUser: process.env.DEMO_USER || 'manager',
    demoPassword: process.env.DEMO_PASSWORD || 'sudu-demo',
    corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    plantTz: process.env.PLANT_TZ || 'Asia/Kolkata',
    dbPath: process.env.DB_PATH || path.join(__dirname, '..', 'data', 'orders.db'),
  };
}

module.exports = { getConfig };

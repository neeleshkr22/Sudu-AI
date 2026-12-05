const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { getConfig } = require('./config');
const { requireAuth } = require('./middleware/auth');
const { errorHandler } = require('./middleware/errorHandler');
const { createAuthRouter } = require('./routes/auth');
const { createOrderRouter } = require('./routes/orders');

function createApp(db) {
  const app = express();
  const config = getConfig();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({
    origin: config.corsOrigin,
    methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  }));
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/auth', createAuthRouter());
  app.use('/api/orders', requireAuth, createOrderRouter(db));

  app.use((req, res) => {
    res.status(404).json({ error: 'Not found' });
  });
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };

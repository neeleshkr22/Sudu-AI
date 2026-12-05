const express = require('express');
const { getConfig } = require('../config');
const { httpError } = require('../lib/httpError');
const { passwordsMatch, signToken } = require('../middleware/auth');

const attempts = new Map();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 8;

function recentFailures(ip) {
  const now = Date.now();
  const fresh = (attempts.get(ip) || []).filter((time) => now - time < WINDOW_MS);
  attempts.set(ip, fresh);
  return fresh;
}

function createAuthRouter() {
  const router = express.Router();

  router.post('/login', (req, res, next) => {
    const ip = req.ip || 'local';
    if (recentFailures(ip).length >= MAX_ATTEMPTS) {
      return next(httpError(429, 'Too many login attempts. Try again in a few minutes.'));
    }

    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!username || !password) {
      return next(httpError(400, 'Username and password are required.'));
    }

    const config = getConfig();
    const valid = passwordsMatch(username, config.demoUser) && passwordsMatch(password, config.demoPassword);
    if (!valid) {
      recentFailures(ip).push(Date.now());
      return next(httpError(401, 'Invalid username or password.'));
    }

    attempts.delete(ip);
    res.json({
      token: signToken(config.demoUser),
      username: config.demoUser,
      role: 'manufacturing_manager',
    });
  });

  return router;
}

module.exports = { createAuthRouter };

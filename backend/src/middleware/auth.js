const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { getConfig } = require('../config');
const { httpError } = require('../lib/httpError');

function passwordsMatch(left, right) {
  const leftHash = crypto.createHash('sha256').update(String(left)).digest();
  const rightHash = crypto.createHash('sha256').update(String(right)).digest();
  return crypto.timingSafeEqual(leftHash, rightHash);
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) return next(httpError(401, 'Authentication required.'));

  try {
    const payload = jwt.verify(match[1], getConfig().jwtSecret);
    req.user = { username: payload.sub, role: payload.role };
    return next();
  } catch {
    return next(httpError(401, 'Authentication required.'));
  }
}

function signToken(username) {
  const config = getConfig();
  return jwt.sign(
    { sub: username, role: 'manufacturing_manager' },
    config.jwtSecret,
    { expiresIn: config.tokenTtl },
  );
}

module.exports = { requireAuth, signToken, passwordsMatch };

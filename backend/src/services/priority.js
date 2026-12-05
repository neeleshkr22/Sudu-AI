const { daysUntil } = require('../lib/dates');

/**
 * Mock priority model. Closer due dates dominate; larger quantities raise the score.
 * Quantity is capped at 1,000 so a single huge batch cannot pin every order at 100.
 * The result is stored when the order is written, so the board does not recompute it per row.
 */
function computePriorityScore({ quantity, dueDate }, now = new Date(), timeZone = 'Asia/Kolkata') {
  const days = daysUntil(dueDate, now, timeZone);
  let urgency;
  if (days < 0) urgency = 100;
  else if (days === 0) urgency = 92;
  else if (days >= 45) urgency = 8;
  else urgency = Math.round(92 - (days / 45) * 84);

  const quantityFactor = Math.round((Math.min(quantity, 1000) / 1000) * 100);
  const score = Math.round(urgency * 0.65 + quantityFactor * 0.35);
  return Math.max(0, Math.min(100, score));
}

module.exports = { computePriorityScore };

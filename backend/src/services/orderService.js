const { getConfig } = require('../config');
const { plantToday } = require('../lib/dates');
const { httpError } = require('../lib/httpError');
const { NEXT_STATUS } = require('../domain/orderStates');
const { computePriorityScore } = require('./priority');
const { validateCreate, validateStatusUpdate } = require('../validators/orderValidator');
const { STATUSES } = require('../domain/orderStates');

const SORTS = {
  priority: "CASE WHEN status = 'Completed' THEN 1 ELSE 0 END, priority_score DESC, due_date ASC",
  dueDate: 'due_date ASC, id ASC',
  newest: 'id DESC',
};

function escapeLike(value) {
  return value.replace(/[!%_]/g, (character) => `!${character}`);
}

function toOrder(row) {
  return {
    id: Number(row.id),
    productName: row.product_name,
    quantity: Number(row.quantity),
    status: row.status,
    dueDate: row.due_date,
    priorityScore: Number(row.priority_score),
    version: Number(row.version),
    nextStatus: NEXT_STATUS[row.status] ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function plantDate() {
  return plantToday(new Date(), getConfig().plantTz);
}

function parseListQuery(query) {
  const errors = [];
  const status = query.status ? String(query.status) : '';
  if (status && !STATUSES.includes(status)) {
    errors.push({
      field: 'status',
      message: 'Status must be Pending, In Progress, or Completed.',
    });
  }

  const sort = query.sort ? String(query.sort) : 'priority';
  if (!Object.prototype.hasOwnProperty.call(SORTS, sort)) {
    errors.push({
      field: 'sort',
      message: 'Sort must be priority, dueDate, or newest.',
    });
  }

  const page = query.page === undefined ? 1 : Number(query.page);
  const limit = query.limit === undefined ? 20 : Number(query.limit);
  if (!Number.isInteger(page) || page < 1) {
    errors.push({ field: 'page', message: 'Page must be a whole number starting at 1.' });
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    errors.push({ field: 'limit', message: 'Limit must be a whole number from 1 to 100.' });
  }

  const rawOverdue = query.overdue === undefined ? '' : String(query.overdue);
  if (rawOverdue && !['1', '0', 'true', 'false'].includes(rawOverdue)) {
    errors.push({ field: 'overdue', message: 'Overdue must be true or false.' });
  }

  const q = query.q ? String(query.q).trim().slice(0, 120) : '';
  return {
    errors,
    value: {
      status,
      sort,
      page,
      limit,
      q,
      overdue: rawOverdue === '1' || rawOverdue === 'true',
    },
  };
}

function summarize(db, today) {
  const row = db.prepare(`
    SELECT
      COUNT(*) AS total,
      COALESCE(SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END), 0) AS pending,
      COALESCE(SUM(CASE WHEN status = 'In Progress' THEN 1 ELSE 0 END), 0) AS in_progress,
      COALESCE(SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END), 0) AS completed,
      COALESCE(SUM(CASE WHEN status != 'Completed' AND due_date < ? THEN 1 ELSE 0 END), 0) AS overdue
    FROM orders
  `).get(today);

  return {
    total: Number(row.total),
    pending: Number(row.pending),
    inProgress: Number(row.in_progress),
    completed: Number(row.completed),
    overdue: Number(row.overdue),
  };
}

function getOrder(db, id) {
  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  return row ? toOrder(row) : null;
}

function listOrders(db, query) {
  const parsed = parseListQuery(query);
  if (parsed.errors.length) {
    throw httpError(400, 'Some filters are not valid.', parsed.errors);
  }

  const { status, sort, page, limit, q, overdue } = parsed.value;
  const today = plantDate();
  const where = [];
  const params = [];

  if (status) {
    where.push('status = ?');
    params.push(status);
  }
  if (overdue) {
    where.push("status != 'Completed'");
    where.push('due_date < ?');
    params.push(today);
  }
  if (q) {
    where.push("product_name LIKE ? ESCAPE '!'");
    params.push(`%${escapeLike(q)}%`);
  }

  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const countRow = db.prepare(`SELECT COUNT(*) AS count FROM orders ${clause}`).get(...params);
  const rows = db.prepare(
    `SELECT * FROM orders ${clause} ORDER BY ${SORTS[sort]} LIMIT ? OFFSET ?`,
  ).all(...params, limit, (page - 1) * limit);

  return {
    data: rows.map(toOrder),
    page,
    limit,
    total: Number(countRow.count),
    today,
    summary: summarize(db, today),
  };
}

function createOrder(db, body) {
  const parsed = validateCreate(body);
  if (parsed.errors.length) {
    throw httpError(400, 'The order could not be saved. Check the highlighted fields.', parsed.errors);
  }

  const now = new Date().toISOString();
  const priorityScore = computePriorityScore(parsed.value, new Date(), getConfig().plantTz);
  const result = db.prepare(`
    INSERT INTO orders (
      product_name, quantity, status, due_date, priority_score, version, created_at, updated_at
    ) VALUES (?, ?, 'Pending', ?, ?, 1, ?, ?)
  `).run(
    parsed.value.productName,
    parsed.value.quantity,
    parsed.value.dueDate,
    priorityScore,
    now,
    now,
  );

  return getOrder(db, Number(result.lastInsertRowid));
}

function updateOrderStatus(db, id, body) {
  if (!Number.isInteger(id) || id < 1) {
    throw httpError(400, 'Order id must be a positive whole number.');
  }

  const parsed = validateStatusUpdate(body);
  if (parsed.errors.length) {
    throw httpError(400, 'The status update is not valid.', parsed.errors);
  }

  const current = getOrder(db, id);
  if (!current) throw httpError(404, 'That production order was not found.');

  if (current.version !== parsed.value.version) {
    throw httpError(409, 'This order was updated by someone else. Refresh and try again.');
  }

  if (current.status === parsed.value.status) {
    throw httpError(409, `This order is already ${current.status}.`);
  }

  if (NEXT_STATUS[current.status] !== parsed.value.status) {
    throw httpError(409, `Cannot move an order from ${current.status} to ${parsed.value.status}.`);
  }

  const now = new Date().toISOString();
  const result = db.prepare(`
    UPDATE orders
    SET status = ?, version = version + 1, updated_at = ?
    WHERE id = ? AND version = ?
  `).run(parsed.value.status, now, id, parsed.value.version);

  if (Number(result.changes) === 0) {
    throw httpError(409, 'This order was updated by someone else. Refresh and try again.');
  }

  return getOrder(db, id);
}

module.exports = {
  listOrders,
  createOrder,
  updateOrderStatus,
  parseListQuery,
};

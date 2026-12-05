const { isIsoDate } = require('../lib/dates');
const { STATUSES } = require('../domain/orderStates');

function validateCreate(body) {
  const errors = [];
  const productName = typeof body?.productName === 'string'
    ? body.productName.trim().replace(/\s+/g, ' ')
    : '';

  if (productName.length < 2 || productName.length > 120) {
    errors.push({
      field: 'productName',
      message: 'Product name must be between 2 and 120 characters.',
    });
  }

  const rawQuantity = body?.quantity;
  const quantity = typeof rawQuantity === 'number' || typeof rawQuantity === 'string'
    ? Number(rawQuantity)
    : NaN;
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1000000) {
    errors.push({
      field: 'quantity',
      message: 'Quantity must be a whole number between 1 and 1,000,000.',
    });
  }

  const dueDate = typeof body?.dueDate === 'string' ? body.dueDate : '';
  if (!isIsoDate(dueDate)) {
    errors.push({
      field: 'dueDate',
      message: 'Due date must be a real calendar date in YYYY-MM-DD format.',
    });
  }

  return {
    errors,
    value: { productName, quantity, dueDate },
  };
}

function validateStatusUpdate(body) {
  const errors = [];
  const status = body?.status;
  if (!STATUSES.includes(status)) {
    errors.push({
      field: 'status',
      message: 'Status must be Pending, In Progress, or Completed.',
    });
  }

  const version = typeof body?.version === 'number' ? body.version : Number(body?.version);
  if (!Number.isInteger(version) || version < 1) {
    errors.push({
      field: 'version',
      message: 'Version must be a positive whole number.',
    });
  }

  return {
    errors,
    value: { status, version },
  };
}

module.exports = { validateCreate, validateStatusUpdate };

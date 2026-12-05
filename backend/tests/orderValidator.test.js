const { validateCreate, validateStatusUpdate } = require('../src/validators/orderValidator');

describe('order validation', () => {
  it('accepts a complete order and rejects a non-positive quantity', () => {
    const valid = validateCreate({
      productName: '  Fixture plate  ',
      quantity: 12,
      dueDate: '2026-12-20',
    });
    expect(valid.errors).toEqual([]);
    expect(valid.value.productName).toBe('Fixture plate');

    const invalid = validateCreate({
      productName: 'Fixture plate',
      quantity: 0,
      dueDate: '2026-12-20',
    });
    expect(invalid.errors.map((error) => error.field)).toContain('quantity');
  });

  it('rejects an impossible due date and a status change without a version', () => {
    const badDate = validateCreate({
      productName: 'Fixture plate',
      quantity: 4,
      dueDate: '2026-02-31',
    });
    expect(badDate.errors.map((error) => error.field)).toContain('dueDate');

    const badStatus = validateStatusUpdate({ status: 'Shipped', version: 'nope' });
    expect(badStatus.errors.map((error) => error.field)).toEqual(
      expect.arrayContaining(['status', 'version']),
    );
  });
});

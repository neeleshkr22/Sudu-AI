const { computePriorityScore } = require('../src/services/priority');

const now = new Date('2026-12-05T08:00:00.000Z');

describe('priority score', () => {
  it('scores a closer, larger order above a distant, smaller one', () => {
    const overdue = computePriorityScore(
      { quantity: 800, dueDate: '2026-12-04' },
      now,
      'UTC',
    );
    const distant = computePriorityScore(
      { quantity: 10, dueDate: '2026-12-30' },
      now,
      'UTC',
    );

    expect(overdue).toBe(93);
    expect(distant).toBeLessThan(overdue);
  });

  it('caps quantity so an extreme batch does not outrank the due date', () => {
    const atCap = computePriorityScore({ quantity: 1000, dueDate: '2026-12-20' }, now, 'UTC');
    const aboveCap = computePriorityScore({ quantity: 5000, dueDate: '2026-12-20' }, now, 'UTC');
    const dueToday = computePriorityScore({ quantity: 10, dueDate: '2026-12-05' }, now, 'UTC');

    expect(atCap).toBe(aboveCap);
    expect(dueToday).toBe(60);
    expect(atCap).toBeGreaterThan(0);
    expect(atCap).toBeLessThanOrEqual(100);
  });

  it('rejects a due date the calendar does not contain', () => {
    expect(() => computePriorityScore(
      { quantity: 10, dueDate: '2026-02-31' },
      now,
      'UTC',
    )).toThrow(/due date/i);
  });
});

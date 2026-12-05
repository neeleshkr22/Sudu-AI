import { describe, expect, it } from 'vitest';
import { daysUntil, dueHint, orderCode, priorityBand } from './format';

describe('order display helpers', () => {
  it('formats an order code and a priority band', () => {
    expect(orderCode(7)).toBe('PO-0007');
    expect(priorityBand(93)).toBe('Critical');
    expect(priorityBand(61)).toBe('High');
    expect(priorityBand(40)).toBe('Medium');
    expect(priorityBand(12)).toBe('Low');
  });

  it('describes overdue, due today, and a later due date against the plant date', () => {
    expect(daysUntil('2026-12-04', '2026-12-05')).toBe(-1);
    expect(dueHint('2026-12-04', 'Pending', '2026-12-05')).toBe('1 day overdue');
    expect(dueHint('2026-12-05', 'In Progress', '2026-12-05')).toBe('Due today');
    expect(dueHint('2026-12-20', 'Completed', '2026-12-05')).toBe('Closed');
  });
});

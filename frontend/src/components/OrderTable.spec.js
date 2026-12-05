import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import OrderTable from './OrderTable.vue';

const orders = [
  {
    id: 12,
    productName: 'Aluminum gearbox housing',
    quantity: 240,
    status: 'Pending',
    dueDate: '2026-12-07',
    priorityScore: 66,
    version: 1,
    nextStatus: 'In Progress',
  },
  {
    id: 4,
    productName: 'Powder-coated enclosure',
    quantity: 150,
    status: 'Completed',
    dueDate: '2026-12-19',
    priorityScore: 40,
    version: 1,
    nextStatus: null,
  },
];

describe('OrderTable', () => {
  it('renders the required columns and order values', () => {
    const wrapper = mount(OrderTable, {
      props: { orders, today: '2026-12-05', advancingId: null },
    });
    const text = wrapper.text();

    expect(text).toContain('Order ID');
    expect(text).toContain('Product name');
    expect(text).toContain('Quantity');
    expect(text).toContain('Status');
    expect(text).toContain('Due date');
    expect(text).toContain('PO-0012');
    expect(text).toContain('Aluminum gearbox housing');
    expect(text).toContain('Pending');
    expect(text).toContain('240');
    expect(text).toContain('High');
  });

  it('emits an advance for an open order and disables a completed one', async () => {
    const wrapper = mount(OrderTable, {
      props: { orders, today: '2026-12-05', advancingId: null },
    });
    const buttons = wrapper.findAll('button');

    expect(buttons[1].attributes('disabled')).toBeDefined();
    await buttons[0].trigger('click');

    expect(wrapper.emitted('advance')[0][0].id).toBe(12);
    expect(buttons[0].attributes('aria-label')).toContain('In Progress');
  });
});

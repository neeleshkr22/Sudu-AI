<script setup>
import { actionLabel, dueHint, formatDate, isOverdue, orderCode, priorityBand } from '../lib/format';

defineProps({
  orders: { type: Array, default: () => [] },
  today: { type: String, default: '' },
  advancingId: { type: Number, default: null },
});

defineEmits(['advance']);
</script>

<template>
  <div class="table-wrap">
    <table>
      <caption class="sr-only">Production orders, with priority and a status action</caption>
      <thead>
        <tr>
          <th scope="col">Order ID</th>
          <th scope="col">Product name</th>
          <th scope="col">Quantity</th>
          <th scope="col">Status</th>
          <th scope="col">Due date</th>
          <th scope="col">Priority</th>
          <th scope="col">Update status</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="order in orders" :key="order.id" :class="{ late: isOverdue(order, today) }">
          <td data-label="Order ID"><span class="code">{{ orderCode(order.id) }}</span></td>
          <td data-label="Product name">{{ order.productName }}</td>
          <td data-label="Quantity">{{ order.quantity.toLocaleString('en-GB') }}</td>
          <td data-label="Status">
            <span class="status" :class="`status-${order.status === 'In Progress' ? 'progress' : order.status === 'Completed' ? 'done' : 'pending'}`">
              {{ order.status }}
            </span>
          </td>
          <td data-label="Due date">
            <span class="date-main">{{ formatDate(order.dueDate) }}</span>
            <span class="date-hint">{{ dueHint(order.dueDate, order.status, today) }}</span>
          </td>
          <td data-label="Priority">
            <span class="priority">
              <span class="priority-score">{{ order.priorityScore }}</span>
              <span class="priority-band">{{ priorityBand(order.priorityScore) }}</span>
            </span>
            <span class="priority-track" aria-hidden="true">
              <span class="priority-fill" :style="{ width: `${order.priorityScore}%` }"></span>
            </span>
          </td>
          <td data-label="Update status">
            <button
              type="button"
              class="button button-small"
              :disabled="!order.nextStatus || advancingId === order.id"
              :aria-label="order.nextStatus
                ? `Set ${orderCode(order.id)}, ${order.productName}, to ${order.nextStatus}`
                : `${orderCode(order.id)} is completed`"
              @click="$emit('advance', order)"
            >
              {{ advancingId === order.id ? 'Saving…' : actionLabel(order) }}
            </button>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup>
defineProps({
  summary: {
    type: Object,
    required: true,
  },
  status: {
    type: String,
    default: '',
  },
  overdue: {
    type: Boolean,
    default: false,
  },
});

defineEmits(['select']);

const cards = [
  { id: 'all', label: 'All orders', key: 'total' },
  { id: 'Pending', label: 'Pending', key: 'pending' },
  { id: 'In Progress', label: 'In progress', key: 'inProgress' },
  { id: 'Completed', label: 'Completed', key: 'completed' },
  { id: 'overdue', label: 'Overdue', key: 'overdue' },
];
</script>

<template>
  <div class="kpis" role="group" aria-label="Filter orders by summary">
    <button
      v-for="card in cards"
      :key="card.id"
      type="button"
      class="kpi"
      :class="{
        active: card.id === 'overdue' ? overdue : card.id === 'all' ? !status && !overdue : status === card.id,
        danger: card.id === 'overdue' && summary.overdue > 0,
      }"
      :aria-pressed="card.id === 'overdue' ? overdue : card.id === 'all' ? !status && !overdue : status === card.id"
      @click="$emit('select', card.id)"
    >
      <span class="kpi-value">{{ summary[card.key] }}</span>
      <span class="kpi-label">{{ card.label }}</span>
    </button>
  </div>
</template>

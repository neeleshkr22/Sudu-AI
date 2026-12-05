<script setup>
import { onMounted, ref } from 'vue';
import { formatDate } from '../lib/format';
import { useOrderStore } from '../stores/orders';
import KpiStrip from './KpiStrip.vue';
import OrderForm from './OrderForm.vue';
import OrderTable from './OrderTable.vue';

const orders = useOrderStore();
const formRef = ref(null);
let searchTimer;

onMounted(() => {
  orders.fetchOrders();
});

function onSearch(event) {
  const value = event.target.value;
  window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(() => {
    orders.setQuery(value);
  }, 250);
}

function onSort(event) {
  orders.setSort(event.target.value);
}

async function onCreate(payload) {
  const created = await orders.createOrder(payload);
  if (created) formRef.value?.reset();
}

function onKpi(id) {
  if (id === 'overdue') orders.setOverdue();
  else if (id === 'all') orders.setStatus('');
  else orders.setStatus(id);
}
</script>

<template>
  <section class="dashboard">
    <div class="intro">
      <p class="kicker">Manufacturing board</p>
      <h2>What the floor needs next</h2>
      <p>
        Open work is sorted by priority. A higher score means the due date is closer, the batch is larger, or both.
        Plant date {{ orders.today ? formatDate(orders.today) : '…' }} (Asia/Kolkata).
      </p>
    </div>

    <KpiStrip
      :summary="orders.summary"
      :status="orders.status"
      :overdue="orders.overdue"
      @select="onKpi"
    />

    <p v-if="orders.notice" class="banner banner-ok" role="status">{{ orders.notice }}</p>
    <p v-if="orders.error" class="banner banner-error" role="alert">{{ orders.error }}</p>

    <div class="layout">
      <OrderForm
        ref="formRef"
        :saving="orders.saving"
        :field-errors="orders.fieldErrors"
        @submit="onCreate"
      />

      <section class="panel list-panel" :aria-busy="orders.loading">
        <div class="panel-head list-head">
          <div>
            <h2>Order list</h2>
            <p>{{ orders.rangeLabel }}</p>
          </div>
          <div class="tools">
            <div class="field compact">
              <label for="order-search">Search by product name</label>
              <input
                id="order-search"
                type="search"
                placeholder="Housing, shaft, harness…"
                @input="onSearch"
              />
            </div>
            <div class="field compact">
              <label for="order-sort">Sort</label>
              <select id="order-sort" :value="orders.sort" @change="onSort">
                <option value="priority">Priority</option>
                <option value="dueDate">Due date</option>
                <option value="newest">Newest</option>
              </select>
            </div>
          </div>
        </div>

        <div class="filters" role="group" aria-label="Filter by status">
          <button type="button" :aria-pressed="!orders.status && !orders.overdue" @click="orders.setStatus('')">All</button>
          <button type="button" :aria-pressed="orders.status === 'Pending'" @click="orders.setStatus('Pending')">Pending</button>
          <button type="button" :aria-pressed="orders.status === 'In Progress'" @click="orders.setStatus('In Progress')">In progress</button>
          <button type="button" :aria-pressed="orders.status === 'Completed'" @click="orders.setStatus('Completed')">Completed</button>
          <button type="button" :aria-pressed="orders.overdue" @click="orders.setOverdue()">Overdue</button>
        </div>

        <p v-if="orders.loading && orders.orders.length === 0" class="empty" role="status">
          Loading production orders…
        </p>
        <p v-else-if="!orders.loading && orders.orders.length === 0" class="empty">
          {{ orders.summary.total === 0
            ? 'No production orders yet. Add the first one with the form.'
            : 'No orders match this view. Clear the search or choose another filter.' }}
        </p>
        <OrderTable
          v-else
          :orders="orders.orders"
          :today="orders.today"
          :advancing-id="orders.advancingId"
          @advance="orders.advance"
        />

        <nav v-if="orders.total > orders.limit" class="pager" aria-label="Order pages">
          <button type="button" class="button button-quiet" :disabled="orders.page <= 1" @click="orders.setPage(orders.page - 1)">
            Previous
          </button>
          <span>Page {{ orders.page }} of {{ orders.pageCount }}</span>
          <button
            type="button"
            class="button button-quiet"
            :disabled="orders.page >= orders.pageCount"
            @click="orders.setPage(orders.page + 1)"
          >
            Next
          </button>
        </nav>
      </section>
    </div>
    <p class="footnote">Status moves forward only: Pending, then In Progress, then Completed.</p>
  </section>
</template>

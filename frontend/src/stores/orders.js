import { defineStore } from 'pinia';
import { api } from '../api/client';
import { orderCode } from '../lib/format';
import { useAuthStore } from './auth';

function emptySummary() {
  return { total: 0, pending: 0, inProgress: 0, completed: 0, overdue: 0 };
}

export const useOrderStore = defineStore('orders', {
  state: () => ({
    orders: [],
    summary: emptySummary(),
    today: '',
    page: 1,
    limit: 5,
    total: 0,
    status: '',
    overdue: false,
    q: '',
    sort: 'priority',
    loading: false,
    saving: false,
    advancingId: null,
    requestSerial: 0,
    error: '',
    notice: '',
    fieldErrors: {},
  }),
  getters: {
    pageCount(state) {
      return Math.max(1, Math.ceil(state.total / state.limit));
    },
    rangeLabel(state) {
      if (state.total === 0) return 'No matching orders';
      const start = (state.page - 1) * state.limit + 1;
      const end = Math.min(state.total, state.page * state.limit);
      return `Showing ${start}–${end} of ${state.total}`;
    },
  },
  actions: {
    token() {
      return useAuthStore().token;
    },
    reset() {
      this.requestSerial += 1;
      this.orders = [];
      this.summary = emptySummary();
      this.today = '';
      this.page = 1;
      this.total = 0;
      this.status = '';
      this.overdue = false;
      this.q = '';
      this.sort = 'priority';
      this.loading = false;
      this.saving = false;
      this.advancingId = null;
      this.error = '';
      this.notice = '';
      this.fieldErrors = {};
    },
    handleError(error, fallback) {
      if (error.status === 401) {
        const auth = useAuthStore();
        this.reset();
        auth.logout();
        auth.error = 'Your session ended. Sign in again.';
        return;
      }
      this.error = error.message || fallback;
    },
    async fetchOrders({ background = false } = {}) {
      const serial = ++this.requestSerial;
      if (!background) this.loading = true;
      if (!background) this.error = '';
      try {
        const params = new URLSearchParams({
          page: String(this.page),
          limit: String(this.limit),
          sort: this.sort,
        });
        if (this.status) params.set('status', this.status);
        if (this.overdue) params.set('overdue', 'true');
        if (this.q) params.set('q', this.q);
        const data = await api(`/api/orders?${params}`, { token: this.token() });
        if (serial !== this.requestSerial) return;
        this.orders = data.data;
        this.total = data.total;
        this.summary = data.summary;
        this.today = data.today;
        const pageCount = Math.max(1, Math.ceil(this.total / this.limit));
        if (this.page > pageCount) {
          this.page = pageCount;
          await this.fetchOrders({ background: true });
        }
      } catch (error) {
        if (serial !== this.requestSerial) return;
        this.handleError(error, 'Could not load production orders.');
      } finally {
        if (serial === this.requestSerial) this.loading = false;
      }
    },
    async setStatus(status) {
      this.status = status;
      this.overdue = false;
      this.page = 1;
      this.notice = '';
      await this.fetchOrders();
    },
    async setOverdue() {
      this.overdue = true;
      this.status = '';
      this.page = 1;
      this.notice = '';
      await this.fetchOrders();
    },
    async setSort(sort) {
      this.sort = sort;
      this.page = 1;
      await this.fetchOrders();
    },
    async setQuery(query) {
      this.q = query.trim();
      this.page = 1;
      await this.fetchOrders();
    },
    async setPage(page) {
      this.page = page;
      await this.fetchOrders();
    },
    async createOrder(payload) {
      this.saving = true;
      this.fieldErrors = {};
      this.error = '';
      this.notice = '';
      try {
        await api('/api/orders', {
          method: 'POST',
          token: this.token(),
          body: payload,
        });
        this.notice = `Added ${payload.productName.trim()}.`;
        this.page = 1;
        this.status = '';
        this.overdue = false;
        await this.fetchOrders({ background: true });
        return true;
      } catch (error) {
        if (error.status === 400 && Array.isArray(error.details)) {
          this.fieldErrors = Object.fromEntries(error.details.map((item) => [item.field, item.message]));
          this.error = error.message;
        } else {
          this.handleError(error, 'Could not create the order.');
        }
        return false;
      } finally {
        this.saving = false;
      }
    },
    async advance(order) {
      if (!order.nextStatus) return;
      this.advancingId = order.id;
      this.error = '';
      this.notice = '';
      try {
        await api(`/api/orders/${order.id}`, {
          method: 'PATCH',
          token: this.token(),
          body: { status: order.nextStatus, version: order.version },
        });
        this.notice = `${orderCode(order.id)} is now ${order.nextStatus}.`;
        await this.fetchOrders({ background: true });
      } catch (error) {
        if (error.status === 409) {
          await this.fetchOrders({ background: true });
          this.error = 'That order changed before the update was saved. The list has been refreshed.';
        } else {
          this.handleError(error, 'Could not update the order status.');
        }
      } finally {
        this.advancingId = null;
      }
    },
  },
});

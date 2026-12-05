import { defineStore } from 'pinia';
import { api } from '../api/client';

const TOKEN_KEY = 'sudu.orders.token';
const USER_KEY = 'sudu.orders.user';

export const useAuthStore = defineStore('auth', {
  state: () => ({
    token: '',
    username: '',
    error: '',
    submitting: false,
  }),
  getters: {
    isAuthenticated: (state) => Boolean(state.token),
  },
  actions: {
    restore() {
      this.token = sessionStorage.getItem(TOKEN_KEY) || '';
      this.username = sessionStorage.getItem(USER_KEY) || '';
    },
    async login(username, password) {
      this.submitting = true;
      this.error = '';
      try {
        const data = await api('/api/auth/login', {
          method: 'POST',
          body: { username, password },
        });
        this.token = data.token;
        this.username = data.username;
        sessionStorage.setItem(TOKEN_KEY, data.token);
        sessionStorage.setItem(USER_KEY, data.username);
      } catch (error) {
        if (error.status === 429 || error.status === 400) this.error = error.message;
        else if (!error.status) this.error = 'The API is not reachable. Start the backend on port 4000 and try again.';
        else this.error = 'Those credentials were not accepted.';
      } finally {
        this.submitting = false;
      }
    },
    logout() {
      this.token = '';
      this.username = '';
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(USER_KEY);
    },
  },
});

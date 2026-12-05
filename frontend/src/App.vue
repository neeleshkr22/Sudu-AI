<script setup>
import { onMounted } from 'vue';
import { useAuthStore } from './stores/auth';
import { useOrderStore } from './stores/orders';
import LoginPanel from './components/LoginPanel.vue';
import DashboardView from './components/DashboardView.vue';
import logoUrl from './assets/sudu-logo.png';

const auth = useAuthStore();
const orders = useOrderStore();

onMounted(() => {
  auth.restore();
});

function onLogout() {
  orders.reset();
  auth.logout();
}
</script>

<template>
  <div class="app-shell">
    <a class="skip" href="#main">Skip to content</a>
    <header class="topbar">
      <div class="brand">
        <img class="brand-logo" :src="logoUrl" alt="SuDu AI" />
        <span class="brand-rule" aria-hidden="true"></span>
        <div>
          <p class="eyebrow">Manufacturing</p>
          <h1>Production orders</h1>
        </div>
      </div>
      <div v-if="auth.isAuthenticated" class="session">
        <p>
          <span class="session-label">Signed in</span>
          {{ auth.username }}
        </p>
        <button type="button" class="button button-quiet" @click="onLogout">Log out</button>
      </div>
    </header>
    <main id="main">
      <LoginPanel v-if="!auth.isAuthenticated" />
      <DashboardView v-else />
    </main>
  </div>
</template>

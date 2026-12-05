<script setup>
import { ref } from 'vue';
import { useAuthStore } from '../stores/auth';
import logoUrl from '../assets/sudu-logo.png';

const auth = useAuthStore();
const username = ref('manager');
const password = ref('sudu-demo');
const showPassword = ref(false);

async function onSubmit() {
  await auth.login(username.value, password.value);
}
</script>

<template>
  <section class="login-layout">
    <div class="login-copy">
      <img class="login-logo" :src="logoUrl" alt="" />
      <p class="kicker">Shop-floor board</p>
      <h2>See what to build, then move it forward.</h2>
      <p>
        Manufacturing managers use this board to open a production order, watch the due date,
        and mark work as it starts and finishes. The priority number puts late and large jobs first.
      </p>
    </div>
    <form class="panel login-card" @submit.prevent="onSubmit">
      <h2>Sign in</h2>
      <p class="hint">
        Review account for this prototype:
        <strong>manager</strong> / <strong>sudu-demo</strong>. The fields are filled in so you can enter immediately.
      </p>
      <div class="field">
        <label for="username">Username</label>
        <input
          id="username"
          v-model="username"
          name="username"
          type="text"
          autocomplete="username"
          required
        />
      </div>
      <div class="field">
        <label for="password">Password</label>
        <div class="password-row">
          <input
            id="password"
            v-model="password"
            name="password"
            :type="showPassword ? 'text' : 'password'"
            autocomplete="current-password"
            required
          />
          <button
            type="button"
            class="button button-quiet"
            :aria-pressed="showPassword"
            @click="showPassword = !showPassword"
          >
            {{ showPassword ? 'Hide' : 'Show' }}
          </button>
        </div>
      </div>
      <p v-if="auth.error" class="banner banner-error" role="alert">{{ auth.error }}</p>
      <button type="submit" class="button button-primary" :disabled="auth.submitting">
        {{ auth.submitting ? 'Signing in…' : 'Sign in' }}
      </button>
    </form>
  </section>
</template>

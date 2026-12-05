<script setup>
import { reactive } from 'vue';

defineProps({
  saving: { type: Boolean, default: false },
  fieldErrors: { type: Object, default: () => ({}) },
});

const emit = defineEmits(['submit']);

const form = reactive({
  productName: '',
  quantity: '',
  dueDate: '',
});

function onSubmit() {
  const quantity = typeof form.quantity === 'number' ? form.quantity : Number(form.quantity);
  emit('submit', {
    productName: form.productName,
    quantity,
    dueDate: form.dueDate,
  });
}

function reset() {
  form.productName = '';
  form.quantity = '';
  form.dueDate = '';
  document.getElementById('product-name')?.focus();
}

defineExpose({ reset });
</script>

<template>
  <form class="panel" aria-labelledby="create-heading" @submit.prevent="onSubmit">
    <div class="panel-head">
      <h2 id="create-heading">New production order</h2>
      <p>New orders start as Pending. Priority is calculated from the quantity and due date.</p>
    </div>
    <div class="field">
      <label for="product-name">Product name</label>
      <input
        id="product-name"
        v-model="form.productName"
        name="productName"
        type="text"
        required
        minlength="2"
        maxlength="120"
        autocomplete="off"
        :aria-invalid="Boolean(fieldErrors.productName)"
        :aria-describedby="fieldErrors.productName ? 'product-name-error' : undefined"
      />
      <p v-if="fieldErrors.productName" id="product-name-error" class="field-error">
        {{ fieldErrors.productName }}
      </p>
    </div>
    <div class="split">
      <div class="field">
        <label for="quantity">Quantity</label>
        <input
          id="quantity"
          v-model.number="form.quantity"
          name="quantity"
          type="number"
          min="1"
          max="1000000"
          step="1"
          required
          inputmode="numeric"
          :aria-invalid="Boolean(fieldErrors.quantity)"
          :aria-describedby="fieldErrors.quantity ? 'quantity-hint quantity-error' : 'quantity-hint'"
        />
        <p id="quantity-hint" class="hint">Whole units, at least 1.</p>
        <p v-if="fieldErrors.quantity" id="quantity-error" class="field-error">
          {{ fieldErrors.quantity }}
        </p>
      </div>
      <div class="field">
        <label for="due-date">Due date</label>
        <input
          id="due-date"
          v-model="form.dueDate"
          name="dueDate"
          type="date"
          required
          :aria-invalid="Boolean(fieldErrors.dueDate)"
          :aria-describedby="fieldErrors.dueDate ? 'due-date-hint due-date-error' : 'due-date-hint'"
        />
        <p id="due-date-hint" class="hint">Past dates are allowed and count as overdue.</p>
        <p v-if="fieldErrors.dueDate" id="due-date-error" class="field-error">
          {{ fieldErrors.dueDate }}
        </p>
      </div>
    </div>
    <button type="submit" class="button button-primary" :disabled="saving">
      {{ saving ? 'Saving…' : 'Create order' }}
    </button>
  </form>
</template>

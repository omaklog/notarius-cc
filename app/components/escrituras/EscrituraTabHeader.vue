<script setup lang="ts">
defineProps<{ title: string; description?: string }>()
</script>

<template>
  <header class="tab-header">
    <div class="tab-header__copy">
      <div class="tab-header__title">
        <h2>{{ title }}</h2>
        <slot name="status" />
      </div>
      <p v-if="description">{{ description }}</p>
    </div>
    <div v-if="$slots.actions" class="tab-header__actions">
      <slot name="actions" />
    </div>
  </header>
</template>

<style scoped>
.tab-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 16px;
  margin-block-end: 16px;
}

.tab-header__copy {
  min-width: 0;
}

.tab-header__title,
.tab-header__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.tab-header h2 {
  margin: 0;
  color: var(--notaria-shell-ink);
  font: 700 1rem/1.5rem var(--font-sans);
}

.tab-header p {
  margin: 2px 0 0;
  color: var(--color-text-muted);
  font: 400 0.75rem/1.125rem var(--font-sans);
}
</style>

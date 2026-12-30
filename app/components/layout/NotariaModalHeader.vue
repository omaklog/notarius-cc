<script setup lang="ts">
defineProps<{
  title: string
  titleId?: string
  description?: string
  descriptionId?: string
  icon?: string
  closable?: boolean
  closeLabel?: string
  closeDisabled?: boolean
}>()

defineEmits<{ close: [] }>()
</script>

<template>
  <header class="notaria-modal-header" :class="{ 'notaria-modal-header--with-actions': $slots.actions }">
    <div class="notaria-modal-header__heading">
      <v-icon v-if="icon" :icon="icon" size="22" aria-hidden="true" />
      <div class="notaria-modal-header__text">
        <h2 :id="titleId" class="notaria-modal-header__title">
          {{ title }}
        </h2>
        <div v-if="description || $slots.description" :id="descriptionId" class="notaria-modal-header__description">
          <slot name="description">{{ description }}</slot>
        </div>
      </div>
    </div>
    <div v-if="$slots.actions || closable" class="notaria-modal-header__actions">
      <slot name="actions" />
      <v-btn
        v-if="closable"
        icon="mdi-close"
        variant="text"
        size="small"
        density="comfortable"
        :aria-label="closeLabel ?? 'Cerrar'"
        :disabled="closeDisabled"
        @click="$emit('close')"
      />
    </div>
  </header>
</template>

<style scoped>
.notaria-modal-header {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 12px 16px;
  color: white;
  background-color: var(--color-ink-primary);
  border-bottom: 1px solid var(--color-border);
}

.notaria-modal-header__heading {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
}

.notaria-modal-header__heading > .v-icon {
  flex: none;
  margin-top: 1px;
}

.notaria-modal-header__text {
  min-width: 0;
  overflow-wrap: anywhere;
}

.notaria-modal-header__title {
  margin: 0;
  font: 700 1.0625rem/1.5rem var(--font-display);
}

.notaria-modal-header__description {
  margin-top: 2px;
  font: 400 0.75rem/1rem var(--font-sans);
}

.notaria-modal-header__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.notaria-modal-header__actions :deep(:is(.v-btn, select):focus-visible) {
  outline: 2px solid currentColor;
  outline-offset: 2px;
}

@media (max-width: 599px) {
  .notaria-modal-header--with-actions {
    flex-wrap: wrap;
  }

  .notaria-modal-header--with-actions .notaria-modal-header__actions {
    width: 100%;
  }
}
</style>

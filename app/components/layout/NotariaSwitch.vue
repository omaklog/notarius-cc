<script setup lang="ts">
const activo = defineModel<boolean>({ required: true })
</script>

<template>
  <v-switch
    v-model="activo"
    color="success"
    density="compact"
    size="x-small"
    inset
    hide-details
    class="notaria-switch"
  >
    <template v-if="$slots.label" #label="props">
      <slot name="label" v-bind="props" />
    </template>
  </v-switch>
</template>

<style scoped>
.notaria-switch {
  --v-switch-thumb-height: var(--space-4);
  --v-switch-thumb-width: var(--space-4);
  --v-switch-inset-thumb-off-scale: 1;
}

/* El área del input se mantiene centrada mientras se mueve la perilla. */
.notaria-switch :deep(.v-selection-control__wrapper),
.notaria-switch :deep(.v-selection-control__input) {
  inline-size: 44px;
  block-size: 44px;
}

.notaria-switch :deep(.v-selection-control__input) {
  transform: none;
}

.notaria-switch :deep(.v-switch__track) {
  min-inline-size: 36px;
  border-radius: var(--radius-pill);
  opacity: 1;
}

.notaria-switch :deep(.v-switch__thumb) {
  translate: calc(-1 * var(--space-2)) 0;
}

.notaria-switch :deep(.v-selection-control--dirty .v-switch__thumb) {
  translate: var(--space-2) 0;
}

.notaria-switch :deep(.v-selection-control--focus-visible .v-switch__track) {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}

@media (prefers-reduced-motion: no-preference) {
  .notaria-switch :deep(.v-switch__thumb),
  .notaria-switch :deep(.v-selection-control--dirty .v-switch__thumb) {
    transition: translate 150ms ease;
  }
}

@media (forced-colors: none) {
  .notaria-switch :deep(.v-selection-control:not(.v-selection-control--dirty) .v-switch__track) {
    background-color: color-mix(in srgb, var(--color-text-muted) 65%, var(--color-surface-variant));
  }

  .notaria-switch :deep(.v-switch__thumb) {
    background-color: white;
  }
}
</style>

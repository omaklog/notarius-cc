<script setup lang="ts">
defineProps<{ url: string | null }>()
</script>

<template>
  <v-avatar v-if="url" :image="url" rounded="lg" size="32" class="notaria-logo" aria-hidden="true" />
  <span v-else class="notaria-logo notaria-logo--fallback" aria-hidden="true">
    <v-icon icon="mdi-bank" size="21" />
  </span>
</template>

<style scoped>
.notaria-logo {
  flex: none;
}

.notaria-logo :deep(.v-img__img) {
  object-fit: contain;
}

.notaria-logo--fallback {
  display: grid;
  position: relative;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 6px;
  background: #1b3a5f;
  color: #fff;
}

.notaria-logo--fallback::after {
  content: '';
  position: absolute;
  top: 5px;
  right: 5px;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: #c99a4a;
}
</style>

<script setup lang="ts">
import { ref, useId } from 'vue'

const panelId = useId()
const abierto = ref(false)
</script>

<template>
  <v-btn
    type="button"
    variant="outlined"
    color="primary"
    block
    rounded="lg"
    size="large"
    class="filtros-desplegables__boton d-lg-none bg-surface border"
    :class="{ 'mb-4': !abierto }"
    prepend-icon="mdi-dots-vertical"
    :append-icon="abierto ? 'mdi-chevron-up' : 'mdi-chevron-down'"
    :aria-expanded="abierto"
    :aria-controls="panelId"
    @click="abierto = !abierto"
  >
    Filtros
  </v-btn>

  <v-card
    :id="panelId"
    variant="outlined"
    class="mb-4 pa-4 bg-surface rounded-lg mt-3 mt-lg-0"
    :class="{ 'd-none d-lg-block': !abierto }"
  >
    <slot />
  </v-card>
</template>

<style scoped>
.filtros-desplegables__boton :deep(.v-btn__content) {
  flex: 1;
  justify-content: flex-start;
}
</style>

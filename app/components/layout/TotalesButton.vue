<script setup lang="ts">
defineProps<{ panelId: string }>()
const abierto = defineModel<boolean>({ required: true })
</script>

<template>
  <v-btn
    type="button"
    variant="outlined"
    color="primary"
    :append-icon="abierto ? 'mdi-chevron-up' : 'mdi-chevron-down'"
    :aria-expanded="abierto"
    :aria-controls="panelId"
    @click="abierto = !abierto"
  >
    {{ abierto ? 'Ocultar totales' : 'Ver totales' }}
  </v-btn>
</template>

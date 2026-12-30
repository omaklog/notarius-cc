<script setup lang="ts">
const password = defineModel<string>('password', { required: true })
const confirmation = defineModel<string>('confirmation', { required: true })
</script>

<template>
  <v-text-field
    v-model="password"
    label="Contraseña nueva"
    type="password"
    autocomplete="new-password"
    variant="outlined"
    required
    hint="Mínimo 6 caracteres."
    persistent-hint
  />
  <v-text-field
    v-model="confirmation"
    label="Confirmar contraseña nueva"
    type="password"
    autocomplete="new-password"
    variant="outlined"
    required
  />
</template>

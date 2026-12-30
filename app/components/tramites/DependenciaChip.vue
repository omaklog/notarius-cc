<script setup lang="ts">
withDefaults(defineProps<{
  texto: string
  size?: 'small' | 'x-small'
}>(), {
  size: 'small',
})
</script>

<template>
  <v-chip :size="size" variant="outlined" color="primary" class="font-weight-medium">
    {{ texto }}
  </v-chip>
</template>

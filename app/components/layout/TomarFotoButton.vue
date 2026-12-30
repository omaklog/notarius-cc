<script setup lang="ts">
import { ref } from 'vue'
import { identificarFormatoExpediente } from '~/utils/formatosExpediente'

defineProps<{ disabled?: boolean }>()
const emit = defineEmits<{ foto: [archivo: File] }>()
const inputCamara = ref<HTMLInputElement | null>(null)

function seleccionarFoto(event: Event) {
  const input = event.currentTarget as HTMLInputElement
  const archivo = input.files?.[0]
  input.value = ''
  if (!archivo) return

  const { mime, vista } = identificarFormatoExpediente(archivo.name, archivo.type)
  if (vista !== 'imagen') return

  emit('foto', archivo.type === mime ? archivo : new File([archivo], archivo.name, {
    type: mime,
    lastModified: archivo.lastModified,
  }))
}
</script>

<template>
  <div>
    <v-btn
      type="button"
      color="primary"
      variant="outlined"
      size="small"
      prepend-icon="mdi-camera-outline"
      class="text-none"
      :disabled="disabled"
      @click="inputCamara?.click()"
    >
      Tomar foto
    </v-btn>
    <input
      ref="inputCamara"
      type="file"
      accept="image/*"
      capture="environment"
      hidden
      :disabled="disabled"
      @change="seleccionarFoto"
    />
  </div>
</template>

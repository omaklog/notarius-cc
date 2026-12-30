<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    estatusGlobal: 'aprobado' | 'bloqueado' | 'pendiente'
    motivosBloqueo?: string[]
    fechaDictamen?: string | null
  }>(),
  {
    estatusGlobal: 'pendiente',
    motivosBloqueo: () => [],
    fechaDictamen: null
  }
)

const emit = defineEmits<{
  'descargar-ficha': []
}>()

const config = computed(() => {
  if (props.estatusGlobal === 'aprobado') {
    return {
      color: 'success',
      badgeText: 'Dictamen Automatizado',
      title: 'ESTADO GLOBAL: VERIFICADO — CUMPLIMIENTO SATISFECHO',
      description: 'Todos los otorgantes verificados, debida diligencia PEP autorizada y límites de efectivo respetados conforme a LFPIORPI Art. 17 y Art. 32.',
      icon: 'mdi-shield-check',
    }
  }

  if (props.estatusGlobal === 'bloqueado') {
    return {
      color: 'error',
      badgeText: 'Bloqueo Protocolar LFPIORPI',
      title: 'ESTADO GLOBAL: BLOQUEADO — IMPEDIMENTO DETECTADO',
      description: props.motivosBloqueo.length > 0
        ? props.motivosBloqueo.join(' • ')
        : 'Existen inconsistencias críticas, coincidencias en listas o exceso en efectivo que impiden protocolizar.',
      icon: 'mdi-alert-octagon',
    }
  }

  return {
    color: 'warning',
    badgeText: 'Dictamen en Trámite',
    title: 'ESTADO GLOBAL: PENDIENTE DE REVISIÓN NOTARIAL',
    description: 'Faltan cotejos en listas oficiales o autorizaciones de debida diligencia para liberar el instrumento.',
    icon: 'mdi-clock-alert-outline',
  }
})

function formatFecha(iso: string | null | undefined): string {
  if (!iso) {
    return 'Pendiente'
  }
  try {
    return new Intl.DateTimeFormat('es-MX', {
      dateStyle: 'short',
      timeStyle: 'medium'
    }).format(new Date(iso))
  } catch {
    return iso
  }
}
</script>

<template>
  <v-card variant="outlined" class="escritura-tab-card pa-4">
    <div class="d-flex flex-wrap align-start justify-space-between ga-4">
      <div class="d-flex align-start ga-3">
        <v-avatar :color="config.color" :icon="config.icon" variant="tonal" size="40" />
        <div>
          <v-chip :color="config.color" variant="tonal" size="small" class="mb-2">
            {{ config.badgeText }}
          </v-chip>
          <h3 class="notaria-card-title ma-0">{{ config.title }}</h3>
          <p class="notaria-lead mt-1 mb-0">{{ config.description }}</p>
        </div>
      </div>
      <div class="d-flex flex-wrap align-center ga-3">
        <div class="notaria-metric-label">
          Fecha de dictamen notarial
          <div class="text-high-emphasis">{{ formatFecha(fechaDictamen) }}</div>
        </div>
        <v-btn
          variant="outlined"
          color="primary"
          size="small"
          class="text-none"
          prepend-icon="mdi-file-certificate-outline"
          @click="emit('descargar-ficha')"
        >
          Ficha PLD
        </v-btn>
      </div>
    </div>
  </v-card>
</template>

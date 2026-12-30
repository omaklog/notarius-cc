<template>
  <v-card variant="outlined" class="mb-4 pa-4 timeline-card bg-surface">
    <div class="ciclo-encabezado">
      <div class="ciclo-identidad">
        <v-icon color="primary" icon="mdi-progress-clock" />
        <div>
          <h3 class="notaria-card-title text-primary ma-0">
            Ciclo Procesal del Instrumento Notarial
          </h3>
          <p v-if="faseActual" class="text-body-2 text-medium-emphasis ma-0">
            Fase actual: <strong>{{ faseActual.titulo }}</strong> · {{ faseActual.resumen }}
          </p>
          <p v-else class="text-body-2 text-medium-emphasis ma-0">
            {{ tramites.length ? 'Sin trámites pendientes' : 'Sin trámites registrados' }}
          </p>
        </div>
      </div>

      <v-btn
        color="primary"
        variant="outlined"
        size="small"
        :append-icon="mostrarCiclo ? 'mdi-chevron-up' : 'mdi-chevron-down'"
        :aria-expanded="mostrarCiclo"
        :aria-controls="cicloId"
        @click="mostrarCiclo = !mostrarCiclo"
      >
        {{ mostrarCiclo ? 'Ocultar ciclo procesal' : 'Ver ciclo procesal' }}
      </v-btn>
    </div>

    <div v-show="mostrarCiclo" :id="cicloId" class="ciclo-fases mt-3">
      <v-card
        v-for="(fase, idx) in fases"
        :key="fase.key"
        tag="button"
        type="button"
        variant="flat"
        class="pa-3 fase-card"
        :class="[
          `fase-${fase.estado}`,
          { 'fase-activa': faseSeleccionada === fase.key }
        ]"
        :aria-pressed="faseSeleccionada === fase.key"
        @click="seleccionarFase(fase.key)"
      >
        <div class="d-flex align-start justify-space-between ga-2 mb-1">
          <span class="notaria-card-title notaria-card-title--compact">
            {{ idx + 1 }}. {{ fase.titulo }}
          </span>
          <v-icon :icon="indicadores[fase.estado].icono" size="18" />
        </div>

        <div class="text-caption mb-2 text-medium-emphasis">
          {{ fase.subtitulo }}
        </div>

        <v-chip
          size="x-small"
          :color="indicadores[fase.estado].color"
          variant="tonal"
          class="font-weight-medium"
        >
          {{ fase.resumen }}
        </v-chip>
      </v-card>
    </div>
  </v-card>
</template>

<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import type { FaseProcesal, TramiteResumen } from '~/types/tramites'

const props = defineProps<{
  tramites: TramiteResumen[]
  faseSeleccionada?: FaseProcesal | null
}>()

const emit = defineEmits<{
  (e: 'update:faseSeleccionada', fase: FaseProcesal | null): void
}>()

const fasesProcesales: Array<{ key: FaseProcesal; titulo: string; subtitulo: string }> = [
  { key: 'previo', titulo: 'Previo a Firma', subtitulo: 'CLG, avalúo, permisos' },
  { key: 'firma_otorgamiento', titulo: 'Firma y Otorgamiento', subtitulo: '2do aviso y certificación' },
  { key: 'posterior_fiscal', titulo: 'Posterior / Fiscal', subtitulo: 'Pago de ISAI e ISR' },
  { key: 'inscripcion_definitiva', titulo: 'Inscripción RPP', subtitulo: 'Testimonio con volante' },
  { key: 'entrega_cliente', titulo: 'Entrega Cliente', subtitulo: 'Archivo y liquidación' }
]

const mostrarCiclo = ref(false)
const cicloId = `ciclo-procesal-${useId()}`

const indicadores = {
  vacia: { icono: 'mdi-minus', color: 'grey' },
  alerta: { icono: 'mdi-alert-circle-outline', color: 'error' },
  completada: { icono: 'mdi-check-circle-outline', color: 'success' },
  'en-proceso': { icono: 'mdi-clock-outline', color: 'primary' }
} as const

const fases = computed(() => fasesProcesales.map(fase => {
  const tramites = props.tramites.filter(tramite => tramite.fase === fase.key)
  const concluidos = tramites.filter(tramite => tramite.estado === 'concluido_favorable').length
  const tienePendientes = tramites.some(tramite =>
    tramite.estado !== 'concluido_favorable' && tramite.estado !== 'rechazado_cancelado'
  )

  let estado: keyof typeof indicadores = 'vacia'
  if (tramites.some(tramite => tramite.estado === 'prevenido_observado')) {
    estado = 'alerta'
  } else if (tienePendientes) {
    estado = 'en-proceso'
  } else if (tramites.length) {
    estado = 'completada'
  }

  return {
    ...fase,
    estado,
    tienePendientes,
    resumen: tramites.length ? `${concluidos}/${tramites.length} concluidos` : 'Sin trámites'
  }
}))

const faseActual = computed(() => fases.value.find(fase => fase.tienePendientes))

function seleccionarFase(faseKey: FaseProcesal) {
  if (props.faseSeleccionada === faseKey) {
    emit('update:faseSeleccionada', null)
  } else {
    emit('update:faseSeleccionada', faseKey)
  }
}
</script>

<style scoped>
.timeline-card {
  border-radius: 8px;
}

.ciclo-encabezado {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
}

.ciclo-identidad {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: start;
  gap: 8px;
}

.ciclo-fases {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 156px), 1fr));
  gap: 8px;
}

.fase-card {
  min-width: 0;
  text-align: start;
  border: 1px solid var(--color-border);
  border-radius: 6px;
  background: var(--color-surface);
}

.fase-card:hover,
.fase-card:focus-visible {
  border-color: var(--color-ink);
  box-shadow: 0 2px 4px rgba(27, 58, 95, 0.08);
}

.fase-activa {
  outline: 2px solid var(--color-ink);
  outline-offset: -2px;
  background-color: var(--color-surface-variant);
}

.fase-completada {
  border-inline-start: 3px solid var(--color-success);
}

.fase-en-proceso {
  border-inline-start: 3px solid var(--color-ink);
}

.fase-alerta {
  border-inline-start: 3px solid var(--color-danger);
}

.fase-vacia {
  opacity: 0.8;
}
</style>

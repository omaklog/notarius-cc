<template>
  <section class="historial-movimientos" aria-label="Historial del trámite">
    <header class="historial-cabecera">
      <h4 class="notaria-card-title notaria-card-title--compact ma-0">Historial del trámite</h4>
    </header>

    <div v-if="cargando" class="pa-4" role="status" aria-label="Cargando movimientos">
      <v-progress-circular indeterminate color="primary" size="20" />
    </div>
    <ol
      v-else-if="movimientos.length"
      class="historial-linea"
      role="list"
      aria-label="Movimientos del más reciente al más antiguo"
    >
      <li v-for="(movimiento, indice) in eventos" :key="movimiento.paso.registro_id" class="historial-evento">
        <div class="historial-riel" aria-hidden="true">
          <v-avatar
            :color="movimiento.color"
            :variant="movimiento.concluye ? 'flat' : 'tonal'"
            size="32"
            class="historial-marcador"
            :style="{ backgroundColor: movimiento.concluye ? 'var(--color-success, #2F6F4E)' : 'var(--color-surface)' }"
          >
            <v-icon :icon="movimiento.icono" :color="movimiento.concluye ? 'white' : undefined" size="18" />
          </v-avatar>
        </div>
        <div class="historial-ficha">
          <div class="historial-ficha-cabecera">
            <div class="historial-ficha-titulo">
              <strong>{{ movimiento.paso.paso_nombre }}</strong>
              <span v-if="movimiento.concluye" class="text-caption text-success">Paso de cierre</span>
              <v-chip v-if="indice === 0" color="primary" size="x-small" variant="tonal">Último movimiento</v-chip>
            </div>
            <time class="font-mono text-caption text-medium-emphasis" :datetime="movimiento.paso.fecha_registro">
              {{ formatearFecha(movimiento.paso.fecha_registro) }}
            </time>
          </div>
          <div
            v-if="movimiento.paso.notas || movimiento.paso.completado_por_nombre || movimiento.paso.folio_volante || movimiento.paso.orden_pago_id"
            class="historial-meta text-caption text-medium-emphasis"
          >
            <span v-if="movimiento.paso.completado_por_nombre">
              Resp. <strong class="text-high-emphasis">{{ movimiento.paso.completado_por_nombre }}</strong>
            </span>
            <span v-if="movimiento.paso.notas">{{ movimiento.paso.notas }}</span>
            <span v-if="movimiento.paso.folio_volante">
              Referencia histórica: {{ movimiento.paso.folio_volante }}
            </span>
            <v-chip
              v-if="movimiento.paso.orden_pago_id"
              size="x-small"
              variant="tonal"
              :color="movimiento.paso.orden_pago_estado === 'pagado' ? 'success' : 'primary'"
            >
              Orden {{ movimiento.paso.orden_pago_folio || 'vinculada' }}{{ movimiento.paso.orden_pago_estado === 'pagado' ? ' · Pagada' : '' }}
              {{ movimiento.paso.orden_pago_monto == null ? '' : ` · ${formatoMonto.format(movimiento.paso.orden_pago_monto)}` }}
            </v-chip>
          </div>
        </div>
      </li>
    </ol>
    <p v-else class="ma-0 pa-4 text-body-2 text-medium-emphasis">Sin movimientos registrados.</p>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { HistorialPasoEscritura } from '~/types/tramites'
import { obtenerIconoPasoTramite } from '~/utils/iconosPasosTramite'

const props = defineProps<{
  movimientos: HistorialPasoEscritura[]
  cargando: boolean
  pasosConcluyentes: ReadonlySet<number>
}>()

const formatoFecha = new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeStyle: 'short' })
const formatoMonto = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' })
const eventos = computed(() => props.movimientos.map(paso => ({ paso, ...indicadorPaso(paso) })))

function indicadorPaso(paso: HistorialPasoEscritura) {
  const icono = obtenerIconoPasoTramite(paso.paso_icono)
  const concluye = props.pasosConcluyentes.has(paso.paso_id)
  const color = concluye || paso.orden_pago_estado === 'pagado' ? 'success' : icono.color
  return { color, icono: icono.value, concluye }
}

function formatearFecha(valor: string) {
  const fecha = new Date(valor)
  return Number.isNaN(fecha.getTime()) ? 'Sin fecha' : formatoFecha.format(fecha)
}
</script>

<style scoped>
.historial-movimientos {
  container-type: inline-size;
  padding: 14px 16px;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  background: var(--color-surface);
}

.historial-cabecera {
  padding-block-end: 10px;
  border-block-end: 1px solid var(--color-border);
  color: var(--color-ink);
}

.historial-linea {
  --historial-separacion: 18px;
  list-style: none;
  padding: 14px 0 2px;
  margin: 0;
}

.historial-evento {
  display: grid;
  grid-template-columns: 32px minmax(0, 1fr);
  gap: 10px;
}

.historial-evento + .historial-evento {
  margin-block-start: var(--historial-separacion);
}

.historial-riel {
  position: relative;
  padding-block-start: 2px;
}

.historial-evento:not(:last-child) .historial-riel::after {
  content: '';
  position: absolute;
  inset-block: 18px calc(-1 * (var(--historial-separacion) + 18px));
  inset-inline-start: 15px;
  inline-size: 2px;
  background: color-mix(in srgb, var(--color-ink) 26%, var(--color-border));
}

.historial-marcador {
  position: relative;
  z-index: 1;
  outline: 2px solid var(--color-surface);
  box-shadow: var(--notaria-shell-shadow, none);
}

.historial-ficha {
  min-width: 0;
  padding-block: 2px;
  overflow-wrap: anywhere;
}

.historial-ficha-cabecera,
.historial-ficha-titulo,
.historial-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 8px;
}

.historial-ficha-cabecera {
  justify-content: space-between;
  font-size: var(--text-sm, 0.875rem);
}

.historial-ficha-cabecera time {
  flex-shrink: 0;
}

.historial-meta {
  margin-block-start: 4px;
}

@container (max-width: 420px) {
  .historial-evento {
    gap: 8px;
  }
}
</style>

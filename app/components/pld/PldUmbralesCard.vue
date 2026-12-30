<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { usePldCalculations } from '~/composables/usePldCalculations'
import { usePldStore } from '~/stores/pld'

const props = withDefaults(
  defineProps<{
    escrituraId: string
    montoOperacion?: number | null
    montoEfectivo?: number | null
    esActividadVulnerable?: boolean
    fraccionArt17?: string | null
    umbralIdentificacionUma?: number | null
    umbralAvisoUma?: number | null
    limiteEfectivoUma?: number | null
    valorUma?: number | null
    fechaCelebracion?: string | null
  }>(),
  {
    montoOperacion: 0,
    montoEfectivo: 0,
    esActividadVulnerable: true,
    fraccionArt17: 'Fracc. V (Inmuebles)',
    umbralIdentificacionUma: 8025,
    umbralAvisoUma: 16050,
    limiteEfectivoUma: 8025,
    valorUma: 113.14,
    fechaCelebracion: null
  }
)

const emit = defineEmits<{
  'update:montoEfectivo': [monto: number]
  guardado: []
}>()

const pldStore = usePldStore()

// Estado local para edición de monto en efectivo
const editandoEfectivo = ref(false)
const inputMontoEfectivo = ref<number>(props.montoEfectivo || 0)
const guardandoEfectivo = ref(false)

watch(() => props.montoEfectivo, (val) => {
  inputMontoEfectivo.value = val || 0
})

// Uso del composable de cálculo reactivo
const calc = usePldCalculations({
  montoOperacion: () => props.montoOperacion,
  montoEfectivo: () => inputMontoEfectivo.value,
  valorUma: () => props.valorUma,
  esActividadVulnerable: () => props.esActividadVulnerable,
  umbralIdentificacionUma: () => props.umbralIdentificacionUma,
  umbralAvisoUma: () => props.umbralAvisoUma,
  limiteEfectivoUma: () => props.limiteEfectivoUma
})

// Porcentaje de uso del límite de efectivo
const porcentajeEfectivo = computed(() => {
  if (!calc.limiteEfectivoMoneda.value || calc.limiteEfectivoMoneda.value <= 0) return 0
  const pct = (calc.montoEf.value / calc.limiteEfectivoMoneda.value) * 100
  return Math.min(Math.round(pct * 100) / 100, 100)
})

// Margen disponible en efectivo (o exceso si rebasado)
const margenDisponible = computed(() => {
  const diff = calc.limiteEfectivoMoneda.value - calc.montoEf.value
  return diff
})

const anioUma = computed(() => {
  if (props.fechaCelebracion) {
    const y = new Date(props.fechaCelebracion).getFullYear()
    if (!isNaN(y)) return y
  }
  return new Date().getFullYear()
})

async function guardarCambioEfectivo(): Promise<void> {
  guardandoEfectivo.value = true
  try {
    const nuevoMonto = Number(inputMontoEfectivo.value) || 0
    await pldStore.guardarMontoEfectivo(props.escrituraId, nuevoMonto)
    emit('update:montoEfectivo', nuevoMonto)
    emit('guardado')
    editandoEfectivo.value = false
  } catch (err) {
    // Error capturado en store
  } finally {
    guardandoEfectivo.value = false
  }
}

function cancelarEdicion(): void {
  inputMontoEfectivo.value = props.montoEfectivo || 0
  editandoEfectivo.value = false
}
</script>

<template>
  <section class="pld-umbrales">
    <!-- Tarjeta 1: Cálculo Económico LFPIORPI -->
    <div class="pld-umbral">
      <div class="d-flex flex-column ga-2">
        <div class="d-flex align-center justify-space-between ga-2">
          <span class="text-caption font-weight-bold text-uppercase tracking-wider text-medium-emphasis font-mono">
            Base Económica
          </span>
          <v-icon icon="mdi-calculator-variant-outline" color="primary" size="18" />
        </div>
        <h3 class="notaria-card-title notaria-card-title--compact notaria-weight-bold">Cálculo Económico LFPIORPI</h3>

        <div class="d-flex flex-column ga-2 pt-1">
          <div class="d-flex justify-space-between align-baseline ga-2 text-caption pb-1 border-b">
            <span class="text-medium-emphasis">Monto de Operación:</span>
            <span class="font-weight-medium text-high-emphasis text-body-2 font-mono">
              {{ calc.formatearMoneda(calc.montoOp.value) }}
            </span>
          </div>
          <div class="d-flex justify-space-between align-center ga-2 text-caption pb-1 border-b">
            <span class="text-medium-emphasis">UMA Vigente ({{ anioUma }}):</span>
            <span class="font-mono text-medium-emphasis">
              {{ calc.formatearMoneda(calc.uma.value) }}/día
            </span>
          </div>
          <div class="d-flex justify-space-between align-baseline ga-2 text-caption pt-1">
            <span class="text-medium-emphasis font-weight-medium">Equivalente Total:</span>
            <span class="font-mono font-weight-bold text-primary text-body-1">
              {{ calc.formatearUma(calc.vecesUma.value) }}
            </span>
          </div>
        </div>
      </div>

      <div class="mt-4 pt-3 border-t text-caption text-medium-emphasis d-flex align-center ga-2">
        <v-icon icon="mdi-information-outline" size="14" color="grey" />
        <span>
          {{ esActividadVulnerable ? `Actividad vulnerable: Art. 17 ${fraccionArt17}` : 'Actividad NO vulnerable (Screening universal aplicable)' }}
        </span>
      </div>
    </div>

    <!-- Tarjeta 2: Dictamen de Avisos SAT / UIF -->
    <div class="pld-umbral">
      <div class="d-flex flex-column ga-2">
        <div class="d-flex align-center justify-space-between ga-2">
          <span class="text-caption font-weight-bold text-uppercase tracking-wider text-medium-emphasis font-mono">
            Fiscalización SAT / UIF
          </span>
          <v-icon icon="mdi-alert-decagram-outline" color="warning" size="18" />
        </div>
        <h3 class="notaria-card-title notaria-card-title--compact notaria-weight-bold">Dictamen de Avisos SAT / UIF</h3>

        <div class="d-flex flex-column ga-2 pt-1 text-caption">
          <div class="d-flex align-center justify-space-between ga-2">
            <span class="text-medium-emphasis">Umbral Identificación ({{ umbralIdentificacionUma }} UMA):</span>
            <span
              class="font-mono font-weight-medium d-inline-flex align-center ga-1"
              :class="calc.requiereIdentificacion.value ? 'text-success' : 'text-medium-emphasis'"
            >
              <v-icon
                :icon="calc.requiereIdentificacion.value ? 'mdi-check-circle' : 'mdi-minus-circle-outline'"
                size="14"
              />
              {{ calc.requiereIdentificacion.value ? 'Rebasado' : 'No Rebasado' }}
            </span>
          </div>

          <div class="d-flex align-center justify-space-between ga-2">
            <span class="text-medium-emphasis">Umbral Aviso Mensual ({{ umbralAvisoUma }} UMA):</span>
            <span
              class="font-mono font-weight-medium d-inline-flex align-center ga-1"
              :class="calc.requiereAvisoSat.value ? 'text-warning' : 'text-medium-emphasis'"
            >
              <v-icon
                :icon="calc.requiereAvisoSat.value ? 'mdi-alert' : 'mdi-minus-circle-outline'"
                size="14"
              />
              {{ calc.requiereAvisoSat.value ? 'Rebasado' : 'No Rebasado' }}
            </span>
          </div>

          <!-- Estado del aviso ordinario -->
          <div
            v-if="calc.requiereAvisoSat.value"
            class="mt-2 bg-surface-variant rounded pa-2 text-caption d-flex align-start ga-1"
          >
            <v-icon icon="mdi-calendar-clock" color="warning" size="16" class="shrink-0 mt-0.5" />
            <span>
              <strong>Sujeto a Aviso Ordinario SAT:</strong> a más tardar el día 17 del mes siguiente a la protocolización.
            </span>
          </div>
          <div
            v-else
            class="mt-2 bg-surface-variant rounded pa-2 text-caption text-medium-emphasis d-flex align-start ga-1"
          >
            <v-icon icon="mdi-check" color="success" size="16" class="shrink-0 mt-0.5" />
            <span>Operación exenta de aviso ordinario mensual al SAT.</span>
          </div>
        </div>
      </div>

      <div class="mt-4 pt-3 border-t text-caption text-medium-emphasis d-flex justify-space-between align-center ga-2">
        <span>Portal SPPLD</span>
        <span class="font-mono font-weight-medium text-warning">
          {{ calc.requiereAvisoSat.value ? 'Aviso Tipo 05' : 'Sin Aviso' }}
        </span>
      </div>
    </div>

    <!-- Tarjeta 3: Control de Efectivo (Art. 32 LFPIORPI) -->
    <div
      class="pld-umbral"
      :class="{ 'pld-umbral--alerta': calc.excedeLimiteEfectivo.value }"
    >
      <div class="d-flex flex-column ga-2">
        <div class="d-flex align-center justify-space-between ga-2">
          <span class="text-caption font-weight-bold text-uppercase tracking-wider text-medium-emphasis font-mono">
            Art. 32 LFPIORPI
          </span>
          <v-icon
            :icon="calc.excedeLimiteEfectivo.value ? 'mdi-alert-octagon' : 'mdi-cash-multiple'"
            :color="calc.excedeLimiteEfectivo.value ? 'error' : 'success'"
            size="18"
          />
        </div>

        <div class="d-flex align-center justify-space-between ga-2">
          <h3 class="notaria-card-title notaria-card-title--compact notaria-weight-bold">Control de Efectivo (Restricción)</h3>
          <button
            v-if="!editandoEfectivo"
            type="button"
            class="text-caption text-primary hover:underline font-mono d-inline-flex align-center ga-1"
            @click="editandoEfectivo = true"
          >
            <v-icon icon="mdi-pencil-outline" size="13" />
            Editar
          </button>
        </div>

        <!-- Modo Edición Rápida -->
        <div v-if="editandoEfectivo" class="d-flex flex-column ga-2 pt-1">
          <label class="block text-caption font-mono text-medium-emphasis">
            Monto liquidado en Efectivo (MXN):
          </label>
          <div class="d-flex flex-wrap align-center ga-2">
            <input
              v-model.number="inputMontoEfectivo"
              type="number"
              min="0"
              step="1000"
              class="pld-monto-input text-caption font-mono rounded"
            >
            <v-btn
              size="x-small"
              color="primary"
              :loading="guardandoEfectivo"
              @click="guardarCambioEfectivo"
            >
              Guardar
            </v-btn>
            <v-btn
              size="x-small"
              variant="text"
              @click="cancelarEdicion"
            >
              ✕
            </v-btn>
          </div>
        </div>

        <!-- Modo Lectura -->
        <div v-else class="d-flex flex-column ga-2 pt-1 text-caption">
          <div class="d-flex justify-space-between align-baseline ga-2">
            <span class="text-medium-emphasis">Monto liquidado en Efectivo:</span>
            <span class="font-mono font-weight-medium text-high-emphasis text-body-2">
              {{ calc.formatearMoneda(calc.montoEf.value) }}
            </span>
          </div>
          <div class="text-caption text-medium-emphasis font-mono text-right">
            ({{ calc.formatearUma(calc.vecesUmaEfectivo.value) }} liquidado)
          </div>

          <div class="d-flex justify-space-between align-baseline ga-2 pt-1 border-t">
            <span class="text-medium-emphasis">Límite Legal Máximo ({{ limiteEfectivoUma }} UMA):</span>
            <span class="font-mono font-weight-medium text-high-emphasis">
              {{ calc.formatearMoneda(calc.limiteEfectivoMoneda.value) }}
            </span>
          </div>

          <!-- Barra de Uso de Efectivo -->
          <div class="pt-1">
            <div class="d-flex flex-wrap justify-space-between text-caption text-medium-emphasis mb-1 font-mono">
              <span>Margen utilizado: {{ porcentajeEfectivo }}%</span>
              <span
                :class="calc.excedeLimiteEfectivo.value ? 'text-error font-weight-bold' : 'text-success font-weight-medium'"
              >
                {{ calc.excedeLimiteEfectivo.value
                  ? `Exceso: ${calc.formatearMoneda(Math.abs(margenDisponible))}`
                  : `Disponible: ${calc.formatearMoneda(margenDisponible)}`
                }}
              </span>
            </div>
            <v-progress-linear
              :model-value="porcentajeEfectivo"
              :color="calc.excedeLimiteEfectivo.value ? 'error' : 'success'"
              aria-label="Margen de efectivo utilizado"
              rounded
            />
          </div>
        </div>
      </div>

      <!-- Badge de Estatus de Efectivo -->
      <div class="mt-4 pt-3 border-t d-flex align-center justify-space-between ga-2">
        <span
          v-if="calc.excedeLimiteEfectivo.value"
          class="d-inline-flex align-center ga-2 text-caption font-weight-medium text-error"
        >
          <v-icon icon="mdi-alert-octagon" size="15" color="error" />
          Excede Tope de Efectivo (Bloqueante)
        </span>
        <span
          v-else
          class="d-inline-flex align-center ga-2 text-caption font-weight-medium text-success"
        >
          <v-icon icon="mdi-check-circle" size="15" color="success" />
          Cumple Límite de Efectivo
        </span>
        <span class="text-caption font-mono text-medium-emphasis">
          Art. 32 Fracc. I
        </span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.pld-umbrales {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
  gap: 12px;
}

.pld-umbral {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-width: 0;
  padding: 16px;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  background: var(--color-surface);
}

.pld-umbral--alerta {
  border-color: var(--color-danger);
}

.pld-umbral h3 {
  margin: 0;
}

.pld-monto-input {
  width: 100%;
  min-width: 0;
  padding: 6px 8px;
  border: 1px solid var(--color-border);
}
</style>

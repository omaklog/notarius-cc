<script setup lang="ts">
import NotariaModalHeader from '~/components/layout/NotariaModalHeader.vue'
import { ref, computed, watch } from 'vue'
import type {
  OrdenPago,
  OrdenPagoFormData,
  DependenciaOficialLite,
} from '~/types/ordenesPago'

const props = defineProps<{
  modelValue: boolean
  escrituraId: string
  orden?: OrdenPago | null
  tramitePreseleccionadoId?: string | null
  dependencias?: DependenciaOficialLite[]
  dependenciaIdPreseleccionada?: string | null
  conceptoPreseleccionado?: string | null
  guardarOperacion?: (data: OrdenPagoFormData) => Promise<void>
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved', data: OrdenPagoFormData, ordenId?: string): void
}>()

const formRef = ref<any>(null)
const esValido = ref(false)
const guardando = ref(false)
const errorGuardado = ref<string | null>(null)

// Campos del formulario
const dependenciaId = ref<string>('')
const concepto = ref<string>('')
const monto = ref<number | string>('')
const lineaCaptura = ref<string>('')
const fechaEmision = ref<string>('')
const fechaVencimiento = ref<string>('')
const tramiteId = ref<string | null>(null)
const observaciones = ref<string>('')

const esEdicion = computed(() => !!props.orden?.id)

function inicializarFormulario() {
  errorGuardado.value = null
  if (props.orden) {
    dependenciaId.value = props.orden.dependencia_id || ''
    concepto.value = props.orden.concepto || ''
    monto.value = props.orden.monto
    lineaCaptura.value = props.orden.linea_captura || ''
    fechaEmision.value = props.orden.fecha_emision_linea || new Date().toISOString().slice(0, 10)
    fechaVencimiento.value = props.orden.fecha_vencimiento_linea || ''
    tramiteId.value = props.orden.tramite_id || null
    observaciones.value = props.orden.observaciones || ''
  } else {
    if (props.dependenciaIdPreseleccionada) {
      const match = props.dependencias?.find((d) => d.id === props.dependenciaIdPreseleccionada)
      dependenciaId.value = match ? match.id : props.dependenciaIdPreseleccionada
    } else {
      dependenciaId.value = props.dependencias?.[0]?.id || ''
    }
    concepto.value = props.conceptoPreseleccionado || ''
    monto.value = ''
    lineaCaptura.value = ''
    fechaEmision.value = new Date().toISOString().slice(0, 10)
    fechaVencimiento.value = ''
    tramiteId.value = props.tramitePreseleccionadoId || null
    observaciones.value = ''
  }
}

watch(
  () => props.modelValue,
  (val) => {
    if (val) inicializarFormulario()
  },
  { immediate: true }
)

watch(
  () => props.dependencias,
  (nuevasDeps) => {
    if (props.modelValue && !props.orden && nuevasDeps?.length) {
      if (props.dependenciaIdPreseleccionada && nuevasDeps.some((d) => d.id === props.dependenciaIdPreseleccionada)) {
        dependenciaId.value = props.dependenciaIdPreseleccionada
      } else if (!dependenciaId.value) {
        dependenciaId.value = nuevasDeps[0].id
      }
    }
  },
  { deep: true }
)

watch(
  () => props.dependenciaIdPreseleccionada,
  (nuevaDepId) => {
    if (props.modelValue && !props.orden && nuevaDepId) {
      dependenciaId.value = nuevaDepId
    }
  }
)

watch(
  () => props.conceptoPreseleccionado,
  (nuevoConcepto) => {
    if (props.modelValue && !props.orden && nuevoConcepto !== undefined) {
      concepto.value = nuevoConcepto || ''
    }
  }
)

function cerrar() {
  try {
    formRef.value?.resetValidation?.()
  } catch {}
  emit('update:modelValue', false)
}

async function guardar() {
  if (guardando.value) return
  if (!dependenciaId.value) return
  if (!concepto.value || concepto.value.trim() === '') return
  const numMonto = Number(monto.value)
  if (isNaN(numMonto) || numMonto < 0) return

  guardando.value = true
  errorGuardado.value = null
  try {
    const payload: OrdenPagoFormData = {
      escritura_id: props.escrituraId,
      tramite_id: tramiteId.value || null,
      dependencia_id: dependenciaId.value,
      concepto: concepto.value.trim(),
      monto: numMonto,
      linea_captura: lineaCaptura.value ? lineaCaptura.value.trim() : null,
      fecha_emision_linea: fechaEmision.value || new Date().toISOString().slice(0, 10),
      fecha_vencimiento_linea: fechaVencimiento.value || null,
      observaciones: observaciones.value ? observaciones.value.trim() : null,
    }

    if (props.guardarOperacion) {
      await props.guardarOperacion(payload)
    } else {
      emit('saved', payload, props.orden?.id)
    }
    cerrar()
  } catch (error: unknown) {
    errorGuardado.value = (error as { message?: string })?.message || 'No se pudo guardar la orden de pago.'
  } finally {
    guardando.value = false
  }
}
</script>

<template>
  <v-dialog
    :model-value="modelValue"
    max-width="700px"
    :persistent="guardando"
    @update:model-value="cerrar"
  >
    <v-card class="rounded-lg">
      <NotariaModalHeader
        :title="esEdicion ? `Modificar Orden ${orden?.folio || ''}` : 'Registrar Orden de Pago de Derechos'"
        icon="mdi-receipt-text-outline"
        closable
        :close-disabled="guardando"
        @close="cerrar"
      />

      <v-divider />

      <v-card-text class="pa-6">
        <v-form ref="formRef" v-model="esValido" @submit.prevent="guardar">
          <v-row density="comfortable">
            <!-- Dependencia Receptora -->
            <v-col cols="12">
              <v-select
                v-model="dependenciaId"
                :items="dependencias || []"
                item-title="nombre"
                item-value="id"
                label="Dependencia Receptora *"
                variant="outlined"
                density="comfortable"
                prepend-inner-icon="mdi-office-building"
                :rules="[(v) => !!v || 'La dependencia es obligatoria']"
                required
              >
                <template #item="{ props: itemProps, item }">
                  <v-list-item v-bind="itemProps" :subtitle="item?.raw?.sigla || ''" />
                </template>
              </v-select>
            </v-col>

            <!-- Concepto -->
            <v-col cols="12">
              <v-text-field
                v-model="concepto"
                label="Concepto Oficial de los Derechos *"
                placeholder="Ej. Derechos de Inscripción RPP, Impuesto ISAI, Avalúo Catastral..."
                variant="outlined"
                density="comfortable"
                prepend-inner-icon="mdi-format-list-bulleted"
                :rules="[(v) => !!v || 'El concepto es obligatorio']"
                required
              />
            </v-col>

            <!-- Monto -->
            <v-col cols="12" sm="6">
              <v-text-field
                v-model="monto"
                label="Monto Oficial (MXN) *"
                type="number"
                step="0.01"
                min="0"
                prefix="$"
                variant="outlined"
                density="comfortable"
                prepend-inner-icon="mdi-currency-usd"
                :rules="[
                  (v) => (v !== '' && v !== null) || 'El monto es obligatorio',
                  (v) => Number(v) >= 0 || 'El monto no puede ser negativo',
                ]"
                required
              />
            </v-col>

            <!-- Línea de Captura -->
            <v-col cols="12" sm="6">
              <v-text-field
                v-model="lineaCaptura"
                label="Línea de captura oficial (opcional)"
                placeholder="Código de barras / línea numérica"
                variant="outlined"
                density="comfortable"
                prepend-inner-icon="mdi-barcode-scan"
                hint="Captúrala si la dependencia ya la emitió."
                persistent-hint
              />
            </v-col>

            <!-- Fecha de Emisión -->
            <v-col cols="12" sm="6">
              <v-text-field
                v-model="fechaEmision"
                label="Fecha de Emisión de la Línea"
                type="date"
                variant="outlined"
                density="comfortable"
                prepend-inner-icon="mdi-calendar-start"
              />
            </v-col>

            <!-- Fecha de Vencimiento -->
            <v-col cols="12" sm="6">
              <v-text-field
                v-model="fechaVencimiento"
                label="Fecha de Vencimiento de la Línea"
                type="date"
                variant="outlined"
                density="comfortable"
                prepend-inner-icon="mdi-calendar-clock"
                hint="Fecha límite para liquidar sin recargos"
                persistent-hint
              />
            </v-col>

            <!-- Observaciones -->
            <v-col cols="12">
              <v-textarea
                v-model="observaciones"
                label="Observaciones o Notas Internas"
                placeholder="Comentarios adicionales para tesorería..."
                rows="2"
                variant="outlined"
                density="comfortable"
                prepend-inner-icon="mdi-note-text-outline"
                hide-details="auto"
              />
            </v-col>
          </v-row>
        </v-form>
        <v-alert v-if="errorGuardado" type="error" variant="tonal" class="mt-3">
          {{ errorGuardado }}
        </v-alert>
      </v-card-text>

      <v-divider />

      <v-card-actions class="pa-4 bg-grey-lighten-4 justify-end">
        <v-btn variant="text" color="grey-darken-1" :disabled="guardando" @click="cerrar">
          Cancelar
        </v-btn>
        <v-btn
          color="primary"
          variant="elevated"
          :loading="guardando"
          :disabled="!esValido"
          prepend-icon="mdi-content-save"
          @click="guardar"
        >
          {{ esEdicion ? 'Actualizar Orden' : 'Guardar Orden' }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

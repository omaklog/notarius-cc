<script setup lang="ts">
import NotariaModalHeader from '~/components/layout/NotariaModalHeader.vue'
import { ref, watch } from 'vue'
import type { OrdenPago, MetodoPagoDerechos } from '~/types/ordenesPago'
import { formatearMonedaMXN } from '~/utils/ordenesPagoUtils'
import { useExpedienteDocumentos } from '~/composables/useExpedienteDocumentos'
import TomarFotoButton from '~/components/layout/TomarFotoButton.vue'

const props = defineProps<{
  modelValue: boolean
  orden: OrdenPago | null
  escrituraId: string
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (
    e: 'liquidado',
    data: {
      orden_pago_id: string
      metodo_pago: MetodoPagoDerechos
      folio_autorizacion_bancaria: string
      fecha_pago: string
      observaciones?: string | null
    },
    comprobanteDocId?: string | null
  ): void
}>()

const { subirDocumento } = useExpedienteDocumentos()

const metodoPago = ref<MetodoPagoDerechos>('transferencia_spei')
const folioAutorizacion = ref<string>('')
const fechaPago = ref<string>(new Date().toISOString().slice(0, 10))
const observaciones = ref<string>('')
const archivoComprobante = ref<File | null>(null)
const liquidando = ref(false)
const errorMsg = ref<string | null>(null)

const opcionesMetodo = [
  { title: 'Transferencia SPEI (Interbancaria)', value: 'transferencia_spei' },
  { title: 'Cheque de Caja', value: 'cheque_caja' },
  { title: 'Tarjeta de Débito / Crédito', value: 'tarjeta_credito_debito' },
  { title: 'Efectivo en Ventanilla Bancaria / Recaudadora', value: 'efectivo_ventanilla' },
  { title: 'Cargo Directo a Cuenta Notaría', value: 'cargo_cuenta_notaria' },
]

function inicializar() {
  metodoPago.value = 'transferencia_spei'
  folioAutorizacion.value = ''
  fechaPago.value = new Date().toISOString().slice(0, 10)
  observaciones.value = ''
  archivoComprobante.value = null
  errorMsg.value = null
}

watch(
  () => props.modelValue,
  (val) => {
    if (val) inicializar()
  }
)

function cerrar() {
  emit('update:modelValue', false)
}

async function confirmarLiquidacion() {
  if (!props.orden || liquidando.value) return
  if (!folioAutorizacion.value || folioAutorizacion.value.trim() === '') {
    errorMsg.value = 'La clave de rastreo SPEI o folio de autorización es obligatoria'
    return
  }

  liquidando.value = true
  errorMsg.value = null

  try {
    let comprobanteDocId: string | null = null

    // Si se adjuntó archivo, subirlo a Supabase Storage y registrar en expediente_documentos
    if (archivoComprobante.value) {
      const docSubido = await subirDocumento({
        entidadTipo: 'escritura',
        entidadId: props.escrituraId,
        categoria: 'comprobante_pago',
        archivo: archivoComprobante.value,
        nombreArchivo: archivoComprobante.value.name,
        metadata: {
          orden_pago_id: props.orden.id,
          orden_folio: props.orden.folio,
          metodo_pago: metodoPago.value,
          folio_autorizacion: folioAutorizacion.value.trim(),
        },
      })
      comprobanteDocId = docSubido.id
    }

    emit(
      'liquidado',
      {
        orden_pago_id: props.orden.id,
        metodo_pago: metodoPago.value,
        folio_autorizacion_bancaria: folioAutorizacion.value.trim(),
        fecha_pago: fechaPago.value || new Date().toISOString().slice(0, 10),
        observaciones: observaciones.value ? observaciones.value.trim() : null,
      },
      comprobanteDocId
    )

    cerrar()
  } catch (err: any) {
    errorMsg.value = `No se pudo guardar el comprobante. ${err instanceof Error ? err.message : 'Intenta de nuevo.'}`
  } finally {
    liquidando.value = false
  }
}
</script>

<template>
  <v-dialog
    :model-value="modelValue"
    max-width="600px"
    persistent
    @update:model-value="cerrar"
  >
    <v-card v-if="orden" class="rounded-lg">
      <NotariaModalHeader
        :title="`Asentar Pago Bancario — ${orden.folio}`"
        icon="mdi-bank-transfer"
        closable
        :close-disabled="liquidando"
        @close="cerrar"
      />

      <v-divider />

      <v-card-text class="pa-6">
        <!-- Resumen de la Orden a Liquidar -->
        <div class="mb-4 pa-3 rounded bg-surface-variant border">
          <div class="d-flex flex-wrap justify-space-between align-center ga-2 mb-1">
            <span class="text-subtitle-2 font-weight-bold">
              {{ orden.concepto }}
            </span>
            <span class="text-h6 font-weight-bold text-no-wrap">
              {{ formatearMonedaMXN(orden.monto) }}
            </span>
          </div>
          <div class="text-caption text-medium-emphasis">
            Dependencia: <strong>{{ orden.dependencia?.nombre || orden.dependencia?.sigla || 'Oficial' }}</strong>
            <span v-if="orden.linea_captura" class="ml-2">
              | Línea: <code class="font-weight-bold">{{ orden.linea_captura }}</code>
            </span>
          </div>
        </div>

        <v-alert
          v-if="errorMsg"
          type="error"
          variant="tonal"
          density="compact"
          class="mb-4"
          closable
          @click:close="errorMsg = null"
        >
          {{ errorMsg }}
        </v-alert>

        <v-row density="comfortable">
          <!-- Método de Pago -->
          <v-col cols="12">
            <v-select
              v-model="metodoPago"
              :items="opcionesMetodo"
              label="Método de Pago Bancario *"
              variant="outlined"
              density="comfortable"
              prepend-inner-icon="mdi-credit-card-outline"
              required
            />
          </v-col>

          <!-- Clave de Rastreo SPEI / Folio Bancario -->
          <v-col cols="12" sm="7">
            <v-text-field
              v-model="folioAutorizacion"
              label="Clave de Rastreo SPEI / Folio de Autorización *"
              placeholder="Ej. 20260916000491823 o folio bancario"
              variant="outlined"
              density="comfortable"
              prepend-inner-icon="mdi-numeric"
              :rules="[(v) => !!v || 'La clave o folio bancario es obligatoria']"
              required
            />
          </v-col>

          <!-- Fecha de Pago -->
          <v-col cols="12" sm="5">
            <v-text-field
              v-model="fechaPago"
              label="Fecha de Pago *"
              type="date"
              variant="outlined"
              density="comfortable"
              prepend-inner-icon="mdi-calendar-check"
              required
            />
          </v-col>

          <!-- Comprobante Bancario en PDF o Imagen -->
          <v-col cols="12">
            <v-file-input
              v-model="archivoComprobante"
              label="Comprobante Bancario Oficial (PDF o Imagen)"
              accept=".pdf,image/*"
              variant="outlined"
              density="comfortable"
              prepend-inner-icon="mdi-file-upload-outline"
              prepend-icon=""
              show-size
              hint="Se guardará con validez probatoria en el expediente digital"
              persistent-hint
              :disabled="liquidando"
            />
            <TomarFotoButton class="mt-2" :disabled="liquidando" @foto="archivoComprobante = $event" />
          </v-col>

          <!-- Observaciones / Comentarios de Tesorería -->
          <v-col cols="12">
            <v-textarea
              v-model="observaciones"
              label="Notas de Tesorería / Conciliación"
              placeholder="Cuenta origen, referencia de ventanilla o detalles de caja..."
              rows="2"
              variant="outlined"
              density="comfortable"
              prepend-inner-icon="mdi-comment-text-outline"
              hide-details="auto"
            />
          </v-col>
        </v-row>
      </v-card-text>

      <v-divider />

      <v-card-actions class="pa-4 bg-surface justify-end">
        <v-btn variant="text" class="text-capitalize" :disabled="liquidando" @click="cerrar">
          Cancelar
        </v-btn>
        <v-btn
          color="primary"
          variant="flat"
          class="text-capitalize text-surface px-4 font-weight-medium"
          :loading="liquidando"
          prepend-icon="mdi-check"
          @click="confirmarLiquidacion"
        >
          Confirmar Liquidación
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

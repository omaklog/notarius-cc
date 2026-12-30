<script setup lang="ts">
import DependenciaChip from '~/components/tramites/DependenciaChip.vue'
import NotariaModalHeader from '~/components/layout/NotariaModalHeader.vue'
import { ref, onMounted, computed } from 'vue'
import type { OrdenPago, OrdenPagoFormData, LiquidarOrdenPagoData } from '~/types/ordenesPago'
import {
  formatearMonedaMXN,
  getSemaforoColor,
  getEstadoOrdenLabel,
  getEstadoOrdenColor,
} from '~/utils/ordenesPagoUtils'
import { useOrdenesPago } from '~/composables/useOrdenesPago'
import { useNotificaciones } from '~/composables/useNotificaciones'
import { useSupabaseClient } from '#imports'
import OrdenPagoFormModal from '~/components/ordenesPago/OrdenPagoFormModal.vue'
import OrdenPagoLiquidarModal from '~/components/ordenesPago/OrdenPagoLiquidarModal.vue'
import RedactarNotificacionModal from '~/components/notificaciones/modal/RedactarNotificacionModal.vue'
import EscrituraTabHeader from '~/components/escrituras/EscrituraTabHeader.vue'
import TotalesButton from '~/components/layout/TotalesButton.vue'
import { useTotalesColapsables } from '~/composables/useTotalesColapsables'

const { mostrarTotales, totalesId } = useTotalesColapsables()


const props = withDefaults(
  defineProps<{
    escrituraId: string
    readOnly?: boolean
  }>(),
  {
    readOnly: false,
  }
)

const emit = defineEmits<{
  (e: 'actualizado'): void
}>()

const {
  ordenes,
  dependencias,
  cargando,
  error,
  resumenFinanciero,
  cargarDependencias,
  cargarOrdenes,
  guardarOrden,
  liquidarOrden,
  cancelarOrden,
} = useOrdenesPago(props.escrituraId)

// Estados locales de modales
const modalFormVisible = ref(false)
const modalLiquidarVisible = ref(false)
const ordenEnEdicion = ref<OrdenPago | null>(null)
const ordenALiquidar = ref<OrdenPago | null>(null)

// Modal de cancelación
const modalCancelarVisible = ref(false)
const ordenACancelar = ref<OrdenPago | null>(null)
const motivoCancelacion = ref('')
const cancelando = ref(false)
const errorCancelar = ref<string | null>(null)

// Filtro rápido en tabla
const busqueda = ref<string | null>('')
const filtroEstado = ref<string>('todos')
const filtroDependencia = ref<string | null>(null)

// Notificaciones contextuales al compareciente
const modalNotificarVisible = ref(false)
const plantillaCodigoANotificar = ref<string>('ORDEN_PAGO_EMITIDA')
const variablesNotificar = ref<Record<string, any>>({})
const comparecienteANotificar = ref<{ id?: string; nombre: string; contacto: string; canal?: any } | undefined>()

let plantillas = ref<any[]>([])
try {
  const notifComposable = useNotificaciones()
  plantillas = notifComposable.plantillas
  if (notifComposable.cargarPlantillas) {
    notifComposable.cargarPlantillas()
  }
} catch {
  // Entorno de test unitario sin plugin de notificaciones
}

async function abrirNotificarOrden(ord: OrdenPago) {
  plantillaCodigoANotificar.value = ord.estado === 'pagado' ? 'PAGO_LIQUIDADO' : 'ORDEN_PAGO_EMITIDA'
  variablesNotificar.value = {
    folio_tramite: ord.folio,
    dependencia: ord.dependencia?.sigla || 'Dependencia',
    monto: formatearMonedaMXN(ord.monto),
    concepto: ord.concepto,
    linea_captura: ord.linea_captura || '',
  }

  try {
    const supabase = useSupabaseClient()
    const { data } = await supabase
      .from('escritura_comparecientes')
      .select('compareciente_id, comparecientes (id, nombre, email, telefono)')
      .eq('escritura_id', props.escrituraId)
      .limit(1)

    if (data && data.length > 0 && (data[0] as any).comparecientes) {
      const c = (data[0] as any).comparecientes
      comparecienteANotificar.value = {
        id: c.id,
        nombre: c.nombre,
        contacto: c.telefono || c.email || '',
        canal: c.telefono ? 'whatsapp' : 'correo',
      }
    } else {
      comparecienteANotificar.value = undefined
    }
  } catch {
    comparecienteANotificar.value = undefined
  }

  modalNotificarVisible.value = true
}


// Feedback / Snackbars
const snackbarVisible = ref(false)
const snackbarMensaje = ref('')
const snackbarColor = ref('success')

function mostrarNotificacion(mensaje: string, color = 'success') {
  snackbarMensaje.value = mensaje
  snackbarColor.value = color
  snackbarVisible.value = true
}

onMounted(async () => {
  await Promise.all([cargarDependencias(), cargarOrdenes()])
})

// Lista filtrada en cliente
const ordenesFiltradas = computed(() => {
  const term = busqueda.value?.trim().toLowerCase() ?? ''
  return ordenes.value.filter((o) => {
    if (filtroEstado.value !== 'todos' && o.estado !== filtroEstado.value) {
      return false
    }
    if (filtroDependencia.value && o.dependencia_id !== filtroDependencia.value) return false
    if (term) {
      const matchFolio = o.folio.toLowerCase().includes(term)
      const matchConcepto = o.concepto.toLowerCase().includes(term)
      const matchLinea = o.linea_captura?.toLowerCase().includes(term) || false
      const matchDep = o.dependencia?.sigla?.toLowerCase().includes(term) || false
      if (!matchFolio && !matchConcepto && !matchLinea && !matchDep) return false
    }
    return true
  })
})

function abrirNuevaOrden() {
  ordenEnEdicion.value = null
  modalFormVisible.value = true
}

function abrirEditarOrden(orden: OrdenPago) {
  ordenEnEdicion.value = orden
  modalFormVisible.value = true
}

function abrirLiquidarOrden(orden: OrdenPago) {
  ordenALiquidar.value = orden
  modalLiquidarVisible.value = true
}

function abrirCancelarOrden(orden: OrdenPago) {
  ordenACancelar.value = orden
  motivoCancelacion.value = ''
  errorCancelar.value = null
  modalCancelarVisible.value = true
}

async function onGuardarOrden(data: OrdenPagoFormData, ordenId?: string) {
  try {
    await guardarOrden(data, ordenId)
    mostrarNotificacion(
      ordenId ? 'Orden de pago actualizada exitosamente' : 'Orden de pago registrada exitosamente'
    )
    emit('actualizado')
  } catch (err: any) {
    mostrarNotificacion(err.message || 'Error al guardar la orden', 'error')
  }
}

async function onLiquidarOrden(
  data: LiquidarOrdenPagoData,
  comprobanteDocId?: string | null
) {
  try {
    await liquidarOrden(data, comprobanteDocId)
    mostrarNotificacion('Pago bancario asentado y conciliado con éxito')
    emit('actualizado')
  } catch (err: any) {
    mostrarNotificacion(err.message || 'Error al liquidar la orden', 'error')
  }
}

async function confirmarCancelacion() {
  if (!ordenACancelar.value) return
  if (!motivoCancelacion.value.trim()) {
    errorCancelar.value = 'Debe indicar el motivo legal de cancelación'
    return
  }

  cancelando.value = true
  try {
    await cancelarOrden(ordenACancelar.value.id, motivoCancelacion.value)
    modalCancelarVisible.value = false
    mostrarNotificacion('Orden de pago cancelada correctamente', 'warning')
    emit('actualizado')
  } catch (err: any) {
    errorCancelar.value = err.message || 'Error al cancelar la orden'
  } finally {
    cancelando.value = false
  }
}
</script>

<template>
  <div class="ordenes-pago-tab">
    <EscrituraTabHeader title="Órdenes de pago" description="Consulta los derechos a terceros, líneas de captura y pagos del instrumento.">
      <template #actions>
        <v-btn v-if="!readOnly" color="primary" prepend-icon="mdi-plus" variant="flat" size="small" class="text-none" @click="abrirNuevaOrden">
          Nueva Orden de Pago
        </v-btn>
        <TotalesButton v-model="mostrarTotales" :panel-id="totalesId" />
      </template>
    </EscrituraTabHeader>

    <v-alert v-if="error" type="error" variant="tonal" density="compact" class="mb-4">
      {{ error }}
      <template #append>
        <v-btn variant="text" size="small" @click="cargarOrdenes()">Reintentar</v-btn>
      </template>
    </v-alert>

    <!-- Tarjetas de Resumen Financiero y KPIs -->
    <v-row v-show="mostrarTotales" :id="totalesId" density="comfortable" class="mb-3">
      <v-col cols="6" sm="3">
        <v-card variant="outlined" class="pa-3 text-center metric-card">
          <div class="notaria-metric-label">Total ordenado</div>
          <div class="notaria-metric-value notaria-metric-value--compact text-primary">
            {{ formatearMonedaMXN(resumenFinanciero.total_monto) }}
          </div>
          <div class="text-caption text-grey">
            {{ resumenFinanciero.total_ordenes }} orden(es) activas
          </div>
        </v-card>
      </v-col>

      <v-col cols="6" sm="3">
        <v-card variant="outlined" class="pa-3 text-center metric-card">
          <div class="notaria-metric-label">Pagado / Conciliado</div>
          <div class="notaria-metric-value notaria-metric-value--compact text-success">
            {{ formatearMonedaMXN(resumenFinanciero.monto_pagado) }}
          </div>
          <div class="text-caption text-success">
            Fondos ejercidos a terceros
          </div>
        </v-card>
      </v-col>

      <v-col cols="6" sm="3">
        <v-card variant="outlined" class="pa-3 text-center metric-card">
          <div class="notaria-metric-label">Pendiente por pagar</div>
          <div
            :class="[
              'notaria-metric-value notaria-metric-value--compact',
              resumenFinanciero.monto_pendiente > 0 ? 'text-amber-darken-3' : 'text-success',
            ]"
          >
            {{ formatearMonedaMXN(resumenFinanciero.monto_pendiente) }}
          </div>
          <div class="text-caption text-medium-emphasis">
            {{ resumenFinanciero.monto_pendiente > 0 ? 'Por transferir' : 'Al corriente' }}
          </div>
        </v-card>
      </v-col>

      <v-col cols="6" sm="3">
        <v-card variant="outlined" class="pa-3 text-center metric-card">
          <div class="notaria-metric-label">Líneas por vencer / vencidas</div>
          <div
            :class="[
              'notaria-metric-value notaria-metric-value--compact',
              resumenFinanciero.ordenes_vencidas > 0
                ? 'text-error'
                : resumenFinanciero.ordenes_por_vencer > 0
                ? 'text-warning'
                : 'text-grey',
            ]"
          >
            {{ resumenFinanciero.ordenes_vencidas + resumenFinanciero.ordenes_por_vencer }}
          </div>
          <div class="text-caption text-medium-emphasis">
            {{ resumenFinanciero.ordenes_vencidas }} vencida(s) | {{ resumenFinanciero.ordenes_por_vencer }} urgente(s)
          </div>
        </v-card>
      </v-col>
    </v-row>

    <!-- Alerta Informativa No Bloqueante de Saldo Pendiente -->
    <v-alert
      v-if="resumenFinanciero.monto_pendiente > 0"
      type="warning"
      variant="tonal"
      density="comfortable"
      class="mb-4 rounded-lg border-warning"
      icon="mdi-information-outline"
    >
      <div class="d-flex align-center justify-space-between flex-wrap gap-2">
        <div>
          <div class="font-weight-bold text-subtitle-2">
            CONTROL DE DERECHOS A TERCEROS: SALDO PENDIENTE DE LIQUIDAR
          </div>
          <div class="text-body-2">
            Existen órdenes de derechos oficiales pendientes por un total de
            <strong>{{ formatearMonedaMXN(resumenFinanciero.monto_pendiente) }}</strong>.
            Esta condición no bloquea la protocolización del acto notarial, pero se recomienda liquidar oportunamente para evitar recargos o demoras en la calificación registral.
          </div>
        </div>
      </div>
    </v-alert>

    <v-alert
      v-else-if="resumenFinanciero.total_ordenes > 0"
      type="success"
      variant="tonal"
      density="compact"
      class="mb-4 rounded-lg"
      icon="mdi-check-decagram-outline"
    >
      <span class="text-caption font-weight-medium">
        Todos los derechos oficiales registrados para esta escritura se encuentran totalmente liquidados y conciliados.
      </span>
    </v-alert>

    <!-- Barra de Acciones y Filtros -->
    <v-card variant="outlined" class="escritura-tab-card pa-3 mb-4">
      <div class="ordenes-filtros">
        <v-text-field
          v-model="busqueda"
          label="Folio, línea de captura o concepto"
          prepend-inner-icon="mdi-magnify"
          variant="outlined"
          density="compact"
          hide-details
          clearable
        />
        <v-select
          v-model="filtroEstado"
          label="Estado"
          :items="[
            { title: 'Todos los estados', value: 'todos' },
            { title: 'Pendientes', value: 'pendiente' },
            { title: 'En Tesorería', value: 'en_tesoreria' },
            { title: 'Pagados', value: 'pagado' },
            { title: 'Cancelados', value: 'cancelado' },
          ]"
          variant="outlined"
          density="compact"
          hide-details
        />
        <v-select
          v-model="filtroDependencia"
          :items="dependencias"
          item-title="nombre"
          item-value="id"
          label="Dependencia"
          variant="outlined"
          density="compact"
          hide-details
          clearable
        />
      </div>
    </v-card>

    <!-- Tabla de Órdenes de Pago -->
    <v-card variant="outlined" class="notaria-table-card">
      <v-table class="notaria-table" hover density="comfortable">
        <thead>
          <tr>
            <th scope="col" class="text-left">Folio</th>
            <th scope="col" class="text-left">Dependencia</th>
            <th scope="col" class="text-left">Concepto</th>
            <th scope="col" class="text-right">Monto (MXN)</th>
            <th scope="col" class="text-center">Línea & Vigencia</th>
            <th scope="col" class="text-center">Estado</th>
            <th v-if="!readOnly" scope="col" class="text-center">Acciones</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="cargando">
            <td :colspan="readOnly ? 6 : 7" class="text-center pa-6 text-medium-emphasis">
              <v-progress-circular indeterminate color="primary" size="24" class="mr-2" />
              Cargando órdenes de pago...
            </td>
          </tr>
          <tr v-else-if="!error && ordenesFiltradas.length === 0">
            <td :colspan="readOnly ? 6 : 7">
              <div class="escritura-tab-empty">
                <v-avatar size="44" color="primary" variant="tonal" icon="mdi-receipt-text-outline" class="mb-2" />
                <h3>{{ ordenes.length ? 'Sin órdenes con estos filtros' : 'Sin órdenes de pago' }}</h3>
                <p>{{ ordenes.length ? 'Cambia los filtros para consultar otras órdenes.' : 'Este instrumento aún no tiene órdenes de pago registradas.' }}</p>
                <v-btn v-if="!ordenes.length && !readOnly" variant="outlined" color="primary" size="small" class="mt-3 text-none" @click="abrirNuevaOrden">
                  Nueva orden
                </v-btn>
              </div>
            </td>
          </tr>
          <tr v-for="ord in ordenesFiltradas" :key="ord.id">
            <!-- Folio -->
            <td>
              <span class="font-weight-bold text-primary">{{ ord.folio }}</span>
            </td>

            <!-- Dependencia -->
            <td>
              <DependenciaChip :texto="ord.dependencia?.sigla || 'GOB'" />
            </td>

            <!-- Concepto -->
            <td>
              <div class="font-weight-medium">{{ ord.concepto }}</div>
              <div v-if="ord.tramite_folio" class="text-caption text-grey">
                Trámite: {{ ord.tramite_folio }}
              </div>
            </td>

            <!-- Monto -->
            <td class="text-right font-weight-bold">
              {{ formatearMonedaMXN(ord.monto) }}
            </td>

            <!-- Línea de Captura & Semáforo -->
            <td class="text-center">
              <div v-if="ord.linea_captura" class="mb-1">
                <code class="text-caption font-weight-bold">{{ ord.linea_captura }}</code>
              </div>
              <v-chip
                v-if="ord.semaforo"
                size="x-small"
                :color="getSemaforoColor(ord.semaforo)"
                variant="flat"
                class="font-weight-medium"
              >
                {{
                  ord.estado === 'pagado'
                    ? 'Pagado'
                    : ord.semaforo === 'rojo'
                    ? (ord.dias_restantes ?? 0) < 0 ? 'Vencida' : 'Vence hoy'
                    : ord.semaforo === 'amarillo'
                    ? `Vence en ${ord.dias_restantes} d`
                    : ord.semaforo === 'verde'
                    ? `Vence en ${ord.dias_restantes} d`
                    : 'Sin vigencia'
                }}
              </v-chip>
            </td>

            <!-- Estado -->
            <td class="text-center">
              <v-chip
                size="small"
                :color="getEstadoOrdenColor(ord.estado)"
                variant="tonal"
                class="font-weight-medium"
              >
                {{ getEstadoOrdenLabel(ord.estado) }}
              </v-chip>
            </td>

            <!-- Acciones -->
            <td v-if="!readOnly" class="text-center">
              <div class="d-flex align-center justify-center gap-1">
                <!-- Botón Liquidar (para órdenes pendientes) -->
                <v-btn
                  v-if="ord.estado === 'pendiente' || ord.estado === 'en_tesoreria'"
                  size="small"
                  color="success"
                  variant="flat"
                  prepend-icon="mdi-bank-transfer"
                  @click="abrirLiquidarOrden(ord)"
                >
                  Liquidar
                </v-btn>

                <!-- Botón Notificar al Cliente -->
                <v-btn
                  v-if="ord.estado !== 'cancelado'"
                  icon="mdi-bell-outline"
                  size="small"
                  variant="text"
                  color="primary"
                  title="Notificar Orden al Cliente"
                  @click="abrirNotificarOrden(ord)"
                />

                <!-- Menú de opciones adicionales -->
                <v-menu location="bottom end">
                  <template #activator="{ props: menuProps }">
                    <v-btn icon="mdi-dots-vertical" size="small" variant="text" v-bind="menuProps" />
                  </template>
                  <v-list density="compact">
                    <v-list-item
                      v-if="ord.estado !== 'cancelado'"
                      prepend-icon="mdi-bell-outline"
                      title="Notificar al Cliente"
                      @click="abrirNotificarOrden(ord)"
                    />
                    <v-list-item
                      v-if="ord.estado !== 'cancelado'"
                      prepend-icon="mdi-pencil-outline"
                      title="Modificar Datos"
                      @click="abrirEditarOrden(ord)"
                    />

                    <v-list-item
                      v-if="ord.estado === 'pendiente' || ord.estado === 'en_tesoreria'"
                      prepend-icon="mdi-cancel"
                      title="Cancelar Orden"
                      class="text-error"
                      @click="abrirCancelarOrden(ord)"
                    />
                  </v-list>
                </v-menu>
              </div>
            </td>
          </tr>
        </tbody>
      </v-table>
    </v-card>

    <!-- Modales -->
    <OrdenPagoFormModal
      v-model="modalFormVisible"
      :escritura-id="escrituraId"
      :orden="ordenEnEdicion"
      :dependencias="dependencias"
      @saved="onGuardarOrden"
    />

    <OrdenPagoLiquidarModal
      v-model="modalLiquidarVisible"
      :escritura-id="escrituraId"
      :orden="ordenALiquidar"
      @liquidado="onLiquidarOrden"
    />

    <!-- Modal Notificar al Compareciente -->
    <RedactarNotificacionModal
      v-model="modalNotificarVisible"
      :plantillas="plantillas"
      :escritura-id-preseleccionada="escrituraId"
      :compareciente-preseleccionado="comparecienteANotificar"
      :plantilla-preseleccionada-codigo="plantillaCodigoANotificar"
      :variables-precalculadas="variablesNotificar"
      @enviado="mostrarNotificacion('Notificación enviada al compareciente con éxito')"
    />


    <!-- Modal de Cancelación -->
    <v-dialog v-model="modalCancelarVisible" max-width="500px" persistent>
      <v-card class="rounded-lg">
        <NotariaModalHeader
          :title="`Cancelar Orden ${ordenACancelar?.folio ?? ''}`"
          icon="mdi-alert-circle-outline"
          closable
          @close="modalCancelarVisible = false"
        />
        <v-card-text class="pa-6">
          <p class="text-body-2 mb-4">
            Indique la justificación formal para cancelar esta orden de pago de derechos. La orden quedará archivada en auditoría con su motivo.
          </p>
          <v-alert
            v-if="errorCancelar"
            type="error"
            variant="tonal"
            density="compact"
            class="mb-3"
          >
            {{ errorCancelar }}
          </v-alert>
          <v-textarea
            v-model="motivoCancelacion"
            label="Motivo Legal de Cancelación *"
            placeholder="Ej. Error en la emisión de la línea de captura por la dependencia, revocación del trámite..."
            rows="3"
            variant="outlined"
            density="comfortable"
            :rules="[(v) => !!v.trim() || 'El motivo es obligatorio']"
          />
        </v-card-text>
        <v-card-actions class="pa-4 bg-grey-lighten-4 justify-end">
          <v-btn variant="text" @click="modalCancelarVisible = false">Cerrar</v-btn>
          <v-btn
            color="error"
            variant="elevated"
            :loading="cancelando"
            @click="confirmarCancelacion"
          >
            Confirmar Cancelación
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Feedback Snackbar -->
    <v-snackbar v-model="snackbarVisible" :color="snackbarColor" timeout="4000">
      {{ snackbarMensaje }}
    </v-snackbar>
  </div>
</template>

<style scoped>
.metric-card {
  border-radius: 8px;
  border-color: var(--color-border);
  background-color: var(--color-surface);
  height: 100%;
  overflow-wrap: anywhere;
}

.ordenes-filtros {
  display: grid;
  grid-template-columns: minmax(0, 2fr) repeat(2, minmax(0, 1fr));
  gap: 8px;
}

@media (max-width: 959px) {
  .ordenes-filtros {
    grid-template-columns: 1fr;
  }
}
.gap-1 {
  gap: 4px;
}
.gap-2 {
  gap: 8px;
}
.gap-3 {
  gap: 12px;
}
</style>

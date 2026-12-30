<template>
  <v-container fluid class="pa-0">
    <header class="mb-6">
      <h1 class="notaria-page-title mb-1">
        Centro de Reportes Notariales
      </h1>
      <p class="notaria-lead mb-0">
        Métricas de operación, auditoría de gestoría, índices del protocolo y control financiero.
      </p>
    </header>

    <!-- Navegación por Pestañas Principales -->
    <v-card variant="outlined" class="mb-6">
      <v-tabs
        v-model="tabActiva"
        class="notaria-detail-tabs"
        color="primary"
        align-tabs="start"
        density="comfortable"
        show-arrows
      >
        <v-tab value="dashboard">
          <v-icon start icon="mdi-view-dashboard-outline" />
          Dashboard Ejecutivo
        </v-tab>

        <v-tab value="general">
          <v-icon start icon="mdi-table-large" />
          Reporte General de Escrituras
        </v-tab>

        <v-tab value="indices">
          <v-icon start icon="mdi-book-open-page-variant-outline" />
          Índices por Volumen
        </v-tab>

        <!-- Pestaña Condicional de Finanzas (§4 RLS y Permisos) -->
        <v-tab
          v-if="puedeVerFinanzas"
          value="finanzas"
        >
          <v-icon start icon="mdi-cash-multiple" />
          Finanzas y Honorarios
        </v-tab>
      </v-tabs>
    </v-card>

    <!-- Contenido de las Pestañas -->
    <v-window v-model="tabActiva">
      <!-- 1. PESTAÑA DASHBOARD EJECUTIVO -->
      <v-window-item value="dashboard">
        <!-- Barra de Periodo y Tarjetas de KPIs -->
        <ReportesKpisBar
          :kpis="kpisMes"
          :mes="periodo.mes"
          :anio="periodo.anio"
          :cargando="cargando"
          @cambio-periodo="onCambioPeriodo"
          @refrescar="cargarDashboard"
        />

        <!-- Gráficas del Mes: Redactores y Actos -->
        <v-row density="comfortable">
          <v-col cols="12" md="6">
            <ReportesGraficaRedactores
              :redactores="cargaRedactores"
              :cargando="cargando"
            />
          </v-col>

          <v-col cols="12" md="6">
            <ReportesGraficaActosTop
              :actos="topActos"
              :cargando="cargando"
            />
          </v-col>
        </v-row>
      </v-window-item>

      <!-- 2. PESTAÑA REPORTE GENERAL DE ESCRITURAS -->
      <v-window-item value="general">
        <ReporteGeneralEscriturasTable
          :escrituras="escriturasFiltradasGeneral"
          :cargando="cargandoGeneral"
          :filtro-estatus="filtroEstatusGeneral"
          :busqueda="busquedaGeneral"
          @update:filtro-estatus="filtroEstatusGeneral = $event"
          @update:busqueda="busquedaGeneral = $event"
          @exportar-csv="exportarReporteGeneralCSV"
          @refrescar="cargarReporteGeneral"
        />
      </v-window-item>

      <!-- 3. PESTAÑA ÍNDICES POR VOLUMEN -->
      <v-window-item value="indices">
        <VolumenesCardsGrid
          :volumenes="volumenes"
          :cargando="cargandoVolumenes"
          :error-carga="errorVolumenes"
          :puede-gestionar="puedeGestionarVolumenes"
          @recargar="cargarVolumenes"
          @solicitar-estado="volumenPorCambiar = $event"
          :volumen-seleccionado-id="volumenActivo"
          @seleccionar-volumen="onAbrirVolumen"
        />

        <v-dialog
          :model-value="volumenPorCambiar !== null"
          :persistent="guardandoEstado"
          :aria-labelledby="tituloCambioEstadoId"
          max-width="460"
          @update:model-value="!$event && (volumenPorCambiar = null)"
        >
          <v-card v-if="volumenPorCambiar">
            <v-sheet theme="notariaLight" color="primary">
              <v-card-title :id="tituloCambioEstadoId" class="pa-4 text-wrap text-white">
                {{ volumenPorCambiar.cerrado ? 'Reabrir' : 'Cerrar' }} volumen {{ volumenPorCambiar.volumen }}
              </v-card-title>
            </v-sheet>
            <v-card-text>
              {{ volumenPorCambiar.cerrado
                ? 'El volumen volverá a aparecer entre los activos.'
                : 'Si el volumen ya se reportó o entregó, puedes moverlo al histórico. Su índice seguirá disponible.' }}
            </v-card-text>
            <v-card-actions class="justify-end pa-4">
              <v-btn variant="text" :disabled="guardandoEstado" @click="volumenPorCambiar = null">Cancelar</v-btn>
              <v-btn color="primary" variant="flat" :loading="guardandoEstado" @click="onCambiarEstado">
                {{ volumenPorCambiar.cerrado ? 'Reabrir volumen' : 'Cerrar volumen' }}
              </v-btn>
            </v-card-actions>
          </v-card>
        </v-dialog>

        <!-- Modal de Captura de Foliado por Volumen -->
        <VolumenDetalleFoliadoModal
          v-model="modalFoliadoVisible"
          :volumen="volumenActivo"
          :escrituras="escriturasDelVolumen"
          :cargando="cargandoDetalleVolumen"
          :guardando="guardandoFoliado"
          @guardar-foliado="onGuardarFoliado"
          @imprimir-indice="modalImpresionVisible = true"
          @exportar-csv="onExportarIndiceCSV"
        />

        <!-- Vista Imprimible Oficial del Índice Notarial -->
        <ReporteIndiceVolumenImprimible
          v-model="modalImpresionVisible"
          :volumen="volumenActivo"
          :anio="periodo.anio"
          :escrituras="escriturasDelVolumen"
          @exportar-csv="onExportarIndiceCSV"
        />
      </v-window-item>

      <!-- 4. PESTAÑA FINANZAS (PROTEGIDA) -->
      <v-window-item v-if="puedeVerFinanzas" value="finanzas">
        <ReportesFinanzasTab
          :finanzas="finanzas"
          :cargando="cargandoFinanzas"
          @refrescar="cargarFinanzas"
        />
      </v-window-item>
    </v-window>

    <!-- Notificación Snackbar -->
    <v-snackbar
      v-model="snackbarVisible"
      :color="snackbarColor"
      location="top right"
      :timeout="3500"
    >
      {{ snackbarMensaje }}
      <template #actions>
        <v-btn variant="text" color="white" @click="snackbarVisible = false">
          Cerrar
        </v-btn>
      </template>
    </v-snackbar>
  </v-container>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, useId } from 'vue'
import type { VolumenIndiceCard } from '~/types/reportes'
import { useReportesNotariales } from '~/composables/useReportesNotariales'
import { useAuth } from '~/composables/useAuth'

import ReportesKpisBar from '~/components/reportes/ReportesKpisBar.vue'
import ReportesGraficaRedactores from '~/components/reportes/ReportesGraficaRedactores.vue'
import ReportesGraficaActosTop from '~/components/reportes/ReportesGraficaActosTop.vue'
import ReporteGeneralEscriturasTable from '~/components/reportes/ReporteGeneralEscriturasTable.vue'
import VolumenesCardsGrid from '~/components/reportes/indices/VolumenesCardsGrid.vue'
import VolumenDetalleFoliadoModal from '~/components/reportes/indices/VolumenDetalleFoliadoModal.vue'
import ReporteIndiceVolumenImprimible from '~/components/reportes/indices/ReporteIndiceVolumenImprimible.vue'
import ReportesFinanzasTab from '~/components/reportes/ReportesFinanzasTab.vue'

const { hasPermiso } = useAuth()
const puedeVerFinanzas = computed(() => hasPermiso('reportes', 'ver_financieros'))

const {
  periodo,
  cargando,
  kpisMes,
  cargaRedactores,
  topActos,
  escriturasGeneral,
  escriturasFiltradasGeneral,
  filtroEstatusGeneral,
  busquedaGeneral,
  cargandoGeneral,
  volumenes,
  volumenActivo,
  escriturasDelVolumen,
  cargandoVolumenes,
  errorVolumenes,
  puedeGestionarVolumenes,
  cambiarEstadoVolumen,
  cargandoDetalleVolumen,
  guardandoFoliado,
  finanzas,
  cargandoFinanzas,
  cambiarPeriodo,
  cargarDashboard,
  cargarReporteGeneral,
  exportarReporteGeneralCSV,
  cargarVolumenes,
  seleccionarVolumen,
  actualizarFoliadoEscritura,
  exportarIndiceVolumenCSV,
  cargarFinanzas,
} = useReportesNotariales()

const tabActiva = ref('dashboard')
const modalFoliadoVisible = ref(false)
const modalImpresionVisible = ref(false)
const volumenPorCambiar = ref<VolumenIndiceCard | null>(null)
const tituloCambioEstadoId = useId()
const guardandoEstado = ref(false)

const snackbarVisible = ref(false)
const snackbarMensaje = ref('')
const snackbarColor = ref('success')

function notificar(msg: string, color = 'success') {
  snackbarMensaje.value = msg
  snackbarColor.value = color
  snackbarVisible.value = true
}

async function onCambioPeriodo(payload: { mes: number; anio: number }) {
  await cambiarPeriodo(payload.mes, payload.anio)
}

async function onAbrirVolumen(vol: number) {
  modalFoliadoVisible.value = true
  await seleccionarVolumen(vol)
}

async function onCambiarEstado() {
  const volumen = volumenPorCambiar.value
  if (!volumen || guardandoEstado.value) return
  guardandoEstado.value = true
  try {
    await cambiarEstadoVolumen(volumen)
    notificar(volumen.cerrado ? 'Volumen reabierto' : 'Volumen cerrado')
  } catch (error: unknown) {
    const mensaje = (error as { message?: string })?.message
    notificar(mensaje || 'No se pudo cambiar el estado del volumen', 'error')
  } finally {
    volumenPorCambiar.value = null
    guardandoEstado.value = false
  }
}

async function onGuardarFoliado(payload: {
  escrituraId: string
  paginaInicial: number | null
  paginaFinal: number | null
}) {
  try {
    await actualizarFoliadoEscritura(payload.escrituraId, payload.paginaInicial, payload.paginaFinal)
    notificar('Foliado actualizado correctamente')
  } catch (e: any) {
    notificar(e.message || 'Error al actualizar foliado', 'error')
  }
}

function onExportarIndiceCSV() {
  if (volumenActivo.value !== null) {
    exportarIndiceVolumenCSV(volumenActivo.value)
    notificar(`Índice del Volumen ${volumenActivo.value} exportado con éxito`)
  }
}

onMounted(async () => {
  await Promise.all([
    cargarDashboard(),
    cargarReporteGeneral(),
    cargarVolumenes(),
    puedeVerFinanzas.value ? cargarFinanzas() : Promise.resolve(),
  ])
})
</script>

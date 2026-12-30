<template>
  <div class="tramites-tab">
    <EscrituraTabHeader
      title="Trámites del instrumento"
      description="Consulta las fases, dependencias y movimientos de gestoría de la escritura."
    >
      <template #actions>
        <TotalesButton v-model="mostrarTotales" :panel-id="totalesId" />
      </template>
    </EscrituraTabHeader>
    <!-- Barra de Métricas y KPIs de la Escritura -->
    <v-row v-show="mostrarTotales" :id="totalesId" density="comfortable" class="mb-3">
      <v-col cols="6" sm="3">
        <v-card variant="outlined" class="escritura-tab-card pa-3 h-100">
          <div class="notaria-metric-label">Total Trámites</div>
          <div class="notaria-metric-value notaria-metric-value--compact text-primary">{{ tramites.length }}</div>
        </v-card>
      </v-col>
      <v-col cols="6" sm="3">
        <v-card variant="outlined" class="escritura-tab-card pa-3 h-100">
          <div class="notaria-metric-label">En Trámite</div>
          <div class="notaria-metric-value notaria-metric-value--compact text-info">{{ conteoEnTramite }}</div>
        </v-card>
      </v-col>
      <v-col cols="6" sm="3">
        <v-card variant="outlined" class="escritura-tab-card pa-3 h-100">
          <div class="notaria-metric-label">Concluidos</div>
          <div class="notaria-metric-value notaria-metric-value--compact text-success">{{ conteoConcluidos }}</div>
        </v-card>
      </v-col>
      <v-col cols="6" sm="3">
        <v-card variant="outlined" class="escritura-tab-card pa-3 h-100">
          <div class="notaria-metric-label">Prevenidos / Urgentes</div>
          <div :class="['notaria-metric-value notaria-metric-value--compact', conteoPrevenidos > 0 ? 'text-error' : 'text-grey']">
            {{ conteoPrevenidos }}
          </div>
        </v-card>
      </v-col>
    </v-row>

    <section>
      <div class="d-flex align-center justify-space-between flex-wrap ga-3 mb-3">
        <h3 class="notaria-section-title ma-0">Gestoría y trámites por dependencia</h3>
        <div class="d-flex flex-wrap ga-2">
          <v-btn
            v-if="tramites.length === 0"
            variant="outlined"
            color="primary"
            size="small"
            class="text-none"
            prepend-icon="mdi-magic-staff"
            :loading="generandoPlantilla"
            @click="generarPlantilla"
          >
            Sugerir trámites por acto
          </v-btn>
          <v-btn
            color="primary"
            variant="flat"
            size="small"
            class="text-none"
            prepend-icon="mdi-bank-plus"
            @click="dialogoDependencia = true"
          >
            Iniciar gestión en dependencia
          </v-btn>
        </div>
      </div>

      <TramitesDependenciasCards
        :key="escrituraId"
        :escritura-id="escrituraId"
        :tramites="tramitesConSemaforo"
        :resumen-movimientos="resumenMovimientos"
        @paso-agregado="recargarTramites"
      >
        <template #default="{ tramite, resumenMovimiento }">
          <div class="d-flex align-center flex-wrap ga-2 text-caption text-medium-emphasis">
            <v-chip label size="small" variant="flat" :color="colorSegunEstado(tramite.estado)" class="tramite-marca font-weight-medium">
              {{ resumenMovimiento?.ultimoPaso || tramite.tipo_tramite_nombre || 'Trámite notarial' }}
              · {{ labelEstado(tramite.estado) }}
            </v-chip>
            <span v-if="resumenMovimiento && tramite.tipo_tramite_nombre && resumenMovimiento.ultimoPaso !== tramite.tipo_tramite_nombre">
              {{ tramite.tipo_tramite_nombre }}
            </span>
            <span v-if="tramite.folio_dependencia" class="font-mono">
              Folio: <strong class="text-primary">{{ tramite.folio_dependencia }}</strong>
            </span>
            <span v-if="tramite.estado === 'concluido_favorable' && tramite.fecha_conclusion" class="font-mono">
              Cierre: {{ formatFecha(tramite.fecha_conclusion) }}
            </span>
            <span v-else class="font-mono">{{ formatFecha(resumenMovimiento?.fecha || tramite.fecha_ingreso || tramite.fecha_solicitud) }}</span>
            <span>{{ labelFase(tramite.fase) }}</span>
            <v-chip v-if="tramite.fecha_limite_estimada" size="x-small" variant="tonal" :color="tramite.semaforoColor">
              {{ tramite.semaforoEtiqueta }} · {{ formatFecha(tramite.fecha_limite_estimada) }}
            </v-chip>
            <v-chip v-if="tramite.orden_pago_id" size="x-small" variant="tonal" color="primary">
              Orden vinculada
            </v-chip>
            <CustodiaTramiteBadge
              v-if="tramite.custodia_actual_rol || tramite.custodio_nombre || tramite.responsable_nombre"
              :rol-custodio="tramite.custodia_actual_rol"
              :custodio-nombre="tramite.custodio_nombre || tramite.responsable_nombre || 'Sin asignar'"
              :detenido-por-solventacion="tramite.detenido_por_solventacion"
              :horas-en-custodia="tramite.horas_en_custodia || 0"
              compacto
            />
          </div>
        </template>
        <template #acciones="{ tramite }">
          <v-menu location="bottom end">
            <template #activator="{ props: menuProps }">
              <v-btn
                v-bind="menuProps"
                icon="mdi-dots-vertical"
                variant="text"
                size="small"
                :aria-label="`Acciones de ${tramite.tipo_tramite_nombre || 'trámite'}`"
              />
            </template>
            <v-list density="compact">
              <v-list-item title="Editar trámite" prepend-icon="mdi-pencil-outline" @click="abrirEditarTramite(tramite)" />
              <v-list-item title="Gestionar custodia" prepend-icon="mdi-swap-horizontal" @click="abrirTurnado(tramite)" />
              <v-list-item title="Bitácora de custodia" prepend-icon="mdi-history" @click="abrirBitacora(tramite)" />
              <v-list-item
                v-if="tramite.estado !== 'concluido_favorable' && tramite.estado !== 'rechazado_cancelado'"
                title="Marcar como concluido"
                prepend-icon="mdi-check"
                @click="marcarConcluido(tramite)"
              />
              <v-list-item
                v-if="tramite.estado === 'concluido_favorable'"
                title="Reabrir trámite"
                prepend-icon="mdi-lock-open-outline"
                @click="reabrirTramite(tramite)"
              />
              <v-list-item
                v-if="tramite.estado !== 'concluido_favorable' && tramite.estado !== 'rechazado_cancelado'"
                :title="tramite.estado === 'prevenido_observado' ? 'Subsanar prevención' : 'Registrar prevención'"
                prepend-icon="mdi-alert-circle-outline"
                @click="abrirPrevencion(tramite)"
              />
              <v-list-item title="Eliminar trámite" prepend-icon="mdi-delete-outline" @click="confirmarEliminar(tramite)" />
            </v-list>
          </v-menu>
        </template>
      </TramitesDependenciasCards>
    </section>

    <TramiteNuevaDependenciaModal
      v-model="dialogoDependencia"
      :dependencias-disponibles="dependenciasDisponibles"
      @seleccionada="abrirNuevoTramite"
    />

    <TramiteFormModal
      v-model="dialogoFormulario"
      :escritura-id="escrituraId"
      :tramite="tramiteSeleccionado"
      :dependencia-inicial-id="dependenciaInicialId"
      @saved="recargarTramites"
    />

    <TramitePrevencionModal
      v-model="dialogoPrevencion"
      :tramite="tramiteSeleccionado"
      @saved="recargarTramites"
    />

    <!-- Modal de Turnado y Custodia -->
    <TurnadoTramiteModal
      v-model="dialogoTurnado"
      :tramite-id="tramiteParaTurnar?.id || ''"
      :escritura-id="escrituraId"
      :tramite-nombre="tramiteParaTurnar?.tipo_tramite_nombre || ''"
      :accion-inicial="accionTurnadoInicial"
      :custodio-actual-nombre="tramiteParaTurnar?.custodio_nombre || ''"
      @turnado-exitoso="onTurnadoExitoso"
    />

    <!-- Drawer / Diálogo de Bitácora de Turnado -->
    <BitacoraTurnadoDrawer
      v-model="dialogoBitacora"
      :tramite-id="tramiteParaBitacora?.id"
      :escritura-id="escrituraId"
      :tramite-nombre="tramiteParaBitacora?.tipo_tramite_nombre"
      :custodio-actual-nombre="tramiteParaBitacora?.custodio_nombre"
    />

    <!-- Diálogo de Confirmación de Eliminación -->
    <v-dialog v-model="dialogoEliminar" max-width="450px">
      <v-card>
        <NotariaModalHeader title="¿Eliminar Trámite Notarial?" />
        <v-card-text class="pa-4 pt-0">
          Se eliminará el trámite <strong>{{ tramiteAEliminar?.tipo_tramite_nombre }}</strong> y su historial asociado. Esta acción no se puede deshacer.
        </v-card-text>
        <v-card-actions class="pa-4">
          <v-spacer />
          <v-btn variant="outlined" color="grey" @click="dialogoEliminar = false">
            Cancelar
          </v-btn>
          <v-btn color="error" variant="flat" :loading="eliminando" @click="ejecutarEliminar">
            Eliminar
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup lang="ts">
import NotariaModalHeader from '~/components/layout/NotariaModalHeader.vue'
import EscrituraTabHeader from '~/components/escrituras/EscrituraTabHeader.vue'
import { ref, computed, watch } from 'vue'
import { useTramites } from '~/composables/useTramites'
import { calcularSemaforoTramite } from '~/utils/diasHabiles'
import TramitesDependenciasCards from '~/components/tramites/TramitesDependenciasCards.vue'
import TramiteNuevaDependenciaModal from '~/components/tramites/TramiteNuevaDependenciaModal.vue'
import TramiteFormModal from '~/components/tramites/TramiteFormModal.vue'
import TramitePrevencionModal from '~/components/tramites/TramitePrevencionModal.vue'
import CustodiaTramiteBadge from '~/components/tramites/CustodiaTramiteBadge.vue'
import TurnadoTramiteModal from '~/components/tramites/TurnadoTramiteModal.vue'
import BitacoraTurnadoDrawer from '~/components/tramites/BitacoraTurnadoDrawer.vue'
import type {
  DependenciaOficial,
  FaseProcesal,
  EstadoTramite,
  ResumenMovimientosTramite,
  TramiteResumen
} from '~/types/tramites'
import TotalesButton from '~/components/layout/TotalesButton.vue'
import { useTotalesColapsables } from '~/composables/useTotalesColapsables'

const { mostrarTotales, totalesId } = useTotalesColapsables()

const props = defineProps<{
  escrituraId: string
  actoJuridicoId?: string
}>()

const {
  tramites,
  dependencias,
  tiposTramite,
  cargarCatalogos,
  cargarPasosCatalogo,
  cargarTarjetasDependencias,
  cargarResumenMovimientosEscritura,
  cargarTramitesEscritura,
  cambiarEstadoTramite,
  eliminarTramite,
  generarPlantillaTramites
} = useTramites()

const resumenMovimientos = ref<Record<string, ResumenMovimientosTramite>>({})
const dialogoDependencia = ref(false)
const dependenciaInicialId = ref<string | null>(null)
const dependenciasDisponibles = computed(() =>
  dependencias.value.filter(dep => tiposTramite.value.some(tipo => tipo.dependencia_id === dep.id))
)
const dialogoFormulario = ref(false)
const dialogoPrevencion = ref(false)
const dialogoEliminar = ref(false)
const generandoPlantilla = ref(false)
const eliminando = ref(false)
const tramiteSeleccionado = ref<TramiteResumen | null>(null)
const tramiteAEliminar = ref<TramiteResumen | null>(null)

const dialogoTurnado = ref(false)
const dialogoBitacora = ref(false)
const tramiteParaTurnar = ref<TramiteResumen | null>(null)
const tramiteParaBitacora = ref<TramiteResumen | null>(null)
const accionTurnadoInicial = ref<'turnar' | 'devolver' | 'solventar' | 'concluir'>('turnar')

function abrirTurnado(tramite: TramiteResumen) {
  tramiteParaTurnar.value = tramite
  if (tramite.detenido_por_solventacion) {
    accionTurnadoInicial.value = 'solventar'
  } else if (tramite.custodia_actual_rol === 'gestor') {
    accionTurnadoInicial.value = 'devolver'
  } else {
    accionTurnadoInicial.value = 'turnar'
  }
  dialogoTurnado.value = true
}

function abrirBitacora(tramite: TramiteResumen) {
  tramiteParaBitacora.value = tramite
  dialogoBitacora.value = true
}

async function onTurnadoExitoso() {
  await cargarTramitesEscritura(props.escrituraId)
}

const conteoEnTramite = computed(() => {
  return tramites.value.filter(
    (t) => t.estado === 'en_proceso' || t.estado === 'ingresado_dependencia' || t.estado === 'solicitado'
  ).length
})

const conteoConcluidos = computed(() => {
  return tramites.value.filter((t) => t.estado === 'concluido_favorable').length
})

const conteoPrevenidos = computed(() => {
  return tramites.value.filter(
    (t) => t.estado === 'prevenido_observado' || t.semaforo === 'rojo'
  ).length
})

const tramitesConSemaforo = computed(() =>
  tramites.value.map((t) => {
    const sem = calcularSemaforoTramite(t.fecha_limite_estimada, t.estado)
    return {
      ...t,
      semaforoColor: sem.color,
      semaforoEtiqueta: sem.etiqueta
    }
  })
)

async function recargarTramites() {
  const escrituraId = props.escrituraId
  if (!escrituraId) return
  await Promise.all([
    cargarTramitesEscritura(escrituraId),
    cargarTarjetasDependencias(escrituraId),
    cargarResumenMovimientosEscritura(escrituraId).then(resumen => {
      if (escrituraId === props.escrituraId) resumenMovimientos.value = resumen
    }).catch(() => {
      if (escrituraId === props.escrituraId) resumenMovimientos.value = {}
    })
  ])
}

watch(() => props.escrituraId, async () => {
  resumenMovimientos.value = {}
  if (!props.escrituraId) return
  await Promise.all([cargarCatalogos(), cargarPasosCatalogo()])
  await recargarTramites()
}, { immediate: true })

function abrirNuevoTramite(dependencia: DependenciaOficial) {
  tramiteSeleccionado.value = null
  dependenciaInicialId.value = dependencia.id
  dialogoFormulario.value = true
}

function abrirEditarTramite(tramite: TramiteResumen) {
  tramiteSeleccionado.value = tramite
  dependenciaInicialId.value = null
  dialogoFormulario.value = true
}

function abrirPrevencion(tramite: TramiteResumen) {
  tramiteSeleccionado.value = tramite
  dialogoPrevencion.value = true
}

async function marcarConcluido(tramite: TramiteResumen) {
  await cambiarEstadoTramite(tramite.id, 'concluido_favorable')
  await recargarTramites()
}

async function reabrirTramite(tramite: TramiteResumen) {
  await cambiarEstadoTramite(tramite.id, 'en_proceso')
  await recargarTramites()
}

function confirmarEliminar(tramite: TramiteResumen) {
  tramiteAEliminar.value = tramite
  dialogoEliminar.value = true
}

async function ejecutarEliminar() {
  if (!tramiteAEliminar.value?.id) return
  eliminando.value = true
  try {
    await eliminarTramite(tramiteAEliminar.value.id)
    dialogoEliminar.value = false
    await recargarTramites()
  } finally {
    eliminando.value = false
  }
}

async function generarPlantilla() {
  generandoPlantilla.value = true
  try {
    await generarPlantillaTramites(props.escrituraId)
    await recargarTramites()
  } finally {
    generandoPlantilla.value = false
  }
}

function labelFase(fase: FaseProcesal): string {
  const mapa: Record<FaseProcesal, string> = {
    previo: 'Previo',
    firma_otorgamiento: 'Firma',
    posterior_fiscal: 'Posterior',
    inscripcion_definitiva: 'Inscripción',
    entrega_cliente: 'Entrega'
  }
  return mapa[fase] || fase
}

function labelEstado(estado: EstadoTramite): string {
  const mapa: Record<EstadoTramite, string> = {
    solicitado: 'Solicitado',
    en_proceso: 'En Proceso',
    ingresado_dependencia: 'Ingresado',
    prevenido_observado: 'Prevenido',
    subsanado: 'Subsanado',
    concluido_favorable: 'Concluido',
    rechazado_cancelado: 'Cancelado'
  }
  return mapa[estado] || estado
}

function colorSegunEstado(estado: EstadoTramite): string {
  const mapa: Record<EstadoTramite, string> = {
    solicitado: 'grey',
    en_proceso: 'info',
    ingresado_dependencia: 'primary',
    prevenido_observado: 'error',
    subsanado: 'warning',
    concluido_favorable: 'success',
    rechazado_cancelado: 'grey'
  }
  return mapa[estado] || 'grey'
}

function formatFecha(fecha?: string | null): string {
  if (!fecha) return ''
  const partes = fecha.split('T')[0].split('-')
  if (partes.length === 3) {
    return `${partes[2]}/${partes[1]}/${partes[0]}`
  }
  return fecha
}
</script>

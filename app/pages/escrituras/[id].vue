<script setup lang="ts">
import { useRouter } from 'vue-router'
import { computed, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useSupabaseClient } from '#imports'
import ComparecientesTab from '~/components/escrituras/tabs/ComparecientesTab.vue'
import ExpedienteTab from '~/components/escrituras/tabs/ExpedienteTab.vue'
import PldCotejos from '~/components/pld/PldCotejos.vue'
import PldTab from '~/components/escrituras/tabs/PldTab.vue'
import TramitesTab from '~/components/escrituras/tabs/TramitesTab.vue'
import OrdenesPagoTab from '~/components/escrituras/tabs/OrdenesPagoTab.vue'
import AvisosTab from '~/components/escrituras/tabs/AvisosTab.vue'
import GeorreferenciacionTab from '~/components/escrituras/tabs/GeorreferenciacionTab.vue'
import ProtocolizarButton from '~/components/escrituras/ProtocolizarButton.vue'
import AnularDialog from '~/components/escrituras/AnularDialog.vue'
import NotificacionesHistorialDialog from '~/components/notificaciones/modal/NotificacionesHistorialDialog.vue'
import { mensajesAccesoCumplimiento, useAccesoModuloCumplimiento } from '~/composables/useAccesoModuloCumplimiento'

const route = useRoute()
const router = useRouter()
const escrituraId = route.params.id as string
const supabase = useSupabaseClient()
const { cargarModulos, estadoAcceso } = useAccesoModuloCumplimiento()

interface EscrituraDetalle {
  instrumento: number
  anio: number
  volumen: number | null
  fechaCelebracion: string | null
  objeto: string
  estatus: string
  responsableId: string | null
  actoJuridicoId: string
  actoJuridicoNombre: string
  esActividadVulnerable: boolean
  actoJuridicoTipo: string
}

const escritura = ref<EscrituraDetalle | null>(null)
const loading = ref(true)
const tab = ref('comparecientes')
const totalComparecientes = ref<number | null>(null)
const modalHistorialNotificacionesVisible = ref(false)
const avisoAcceso = ref('')
const pestanaSolicitada = ref<'pld' | 'avisos' | null>(null)
const accesoPld = computed(() => estadoAcceso('pld', escritura.value?.responsableId ?? null))
const verificados = ref(0)
const mostrarAnalisis = computed(() => accesoPld.value === 'disponible' && escritura.value?.esActividadVulnerable)
const accesoAvisos = computed(() => estadoAcceso('avisos_sat', escritura.value?.responsableId ?? null))

function formatFecha(fecha: string | null | undefined): string {
  if (!fecha) return 'Sin fecha'
  const partes = fecha.split('-')
  if (partes.length === 3) return `${partes[2]}/${partes[1]}/${partes[0]}`
  return fecha
}

async function cargar(): Promise<void> {
  loading.value = true
  const { data } = await supabase
    .from('escrituras')
    .select('instrumento, anio, volumen, fecha_celebracion, objeto, estatus, responsable_id, acto_juridico_id, actos_juridicos(nombre, tipo, es_actividad_vulnerable)')
    .eq('id', escrituraId)
    .single()

  if (data) {
    const acto = data.actos_juridicos as unknown as { nombre: string; tipo: string; es_actividad_vulnerable: boolean } | null
    escritura.value = {
      instrumento: data.instrumento,
      anio: data.anio,
      volumen: data.volumen ?? null,
      fechaCelebracion: data.fecha_celebracion ?? null,
      objeto: data.objeto,
      estatus: data.estatus,
      responsableId: data.responsable_id ?? null,
      actoJuridicoId: data.acto_juridico_id,
      actoJuridicoNombre: acto?.nombre ?? '',
      esActividadVulnerable: acto?.es_actividad_vulnerable === true,
      actoJuridicoTipo: acto?.tipo ?? '',
    }
  }
  loading.value = false
}

onMounted(() => {
  void cargar()
  void cargarModulos()
})

watch(() => route.query.tab, (valor) => {
  pestanaSolicitada.value = valor === 'pld' || valor === 'avisos' ? valor : null
}, { immediate: true })

watch([pestanaSolicitada, accesoPld, accesoAvisos, loading, mostrarAnalisis], ([solicitada, pld, avisos, cargando]) => {
  if (cargando) return

  const seleccionada = solicitada ?? tab.value
  if (seleccionada !== 'pld' && seleccionada !== 'avisos') return
  const acceso = seleccionada === 'pld' ? pld : avisos
  if (acceso === 'pendiente') return

  pestanaSolicitada.value = null
  const soloCotejo = seleccionada === 'pld' && !mostrarAnalisis.value
  tab.value = acceso === 'disponible' && !soloCotejo ? seleccionada : 'comparecientes'
  avisoAcceso.value = acceso === 'disponible' ? '' : mensajesAccesoCumplimiento[acceso]
})

function refrescarAccesoCumplimiento(): void {
  void cargarModulos({ forzar: true })
}

const esTraslativo = computed(() => escritura.value?.actoJuridicoTipo === 'traslativo')
const esBorrador = computed(() => escritura.value?.estatus === 'borrador')
const esProtocolizada = computed(() => escritura.value?.estatus === 'protocolizada')

const estatusColor: Record<string, string> = {
  borrador: 'warning',
  protocolizada: 'success',
  anulada: 'error',
}

function volver(): void {
  router.push('/escrituras')
}

const protocolizarBtnRef = ref<any>(null)

async function onProtocolizada(): Promise<void> {
  await cargar()
}

async function onCambioCumplimiento(): Promise<void> {
  if (protocolizarBtnRef.value?.validar) {
    await protocolizarBtnRef.value.validar()
  }
}

const fullscreenGeo = ref(false)
const geoFullscreenTarget = useTemplateRef<HTMLElement>('geoFullscreenTarget')
</script>

<template>
  <div v-if="!loading && escritura">
    <!-- Breadcrumb & Back navigation -->
    <div class="d-flex align-center mb-3">
      <v-btn
        variant="text"
        density="compact"
        prepend-icon="mdi-arrow-left"
        class="text-body-2 text-primary font-weight-medium px-1"
        @click="volver"
      >
        Volver a Escrituras
      </v-btn>
    </div>

    <!-- Encabezado Institucional del Instrumento -->
    <v-card tag="section" aria-label="Cabecera del Instrumento Notarial" variant="outlined" class="escritura-header mb-3">
      <header class="escritura-header__top">
        <div class="escritura-header__identity">
          <div class="d-flex align-center flex-wrap ga-2">
            <h1 class="escritura-header__title">
              Instrumento: {{ escritura.instrumento }} — Volumen: {{ escritura.volumen ?? '—' }}
            </h1>
            <v-chip
              :color="estatusColor[escritura.estatus]"
              size="x-small"
              variant="flat"
              class="escritura-header__status text-capitalize"
              :class="{ 'escritura-header__status--borrador': esBorrador }"
            >
              {{ escritura.estatus }}
            </v-chip>
          </div>
          <p class="escritura-header__object">
            Objeto: <strong>{{ escritura.objeto || '—' }}</strong>
          </p>
        </div>

        <div class="escritura-header__actions d-flex flex-wrap align-center ga-2">
          <v-btn
            data-testid="btn-notificaciones-escritura"
            variant="outlined"
            color="primary"
            class="text-none font-weight-medium rounded-lg"
            prepend-icon="mdi-bell-outline"
            @click="modalHistorialNotificacionesVisible = true"
          >
            Avisos Notariales
          </v-btn>
          <ProtocolizarButton ref="protocolizarBtnRef" v-if="esBorrador" :escritura-id="escrituraId" @protocolizada="onProtocolizada" />
          <AnularDialog v-if="esProtocolizada" :escritura-id="escrituraId" @anulada="cargar" />
        </div>
      </header>

      <dl class="escritura-header__meta">
        <div class="escritura-header__field">
          <dt>Fecha de celebración</dt>
          <dd>
            <v-icon icon="mdi-calendar-blank-outline" size="14" aria-hidden="true" />
            {{ formatFecha(escritura.fechaCelebracion) }}
          </dd>
        </div>
        <div class="escritura-header__field">
          <dt>Acto jurídico</dt>
          <dd>
            <v-icon icon="mdi-gavel" size="14" aria-hidden="true" />
            <span>{{ escritura.actoJuridicoNombre || '—' }}</span>
            <v-chip size="x-small" variant="tonal" :color="esTraslativo ? 'secondary' : 'default'">
              {{ esTraslativo ? 'Traslativo' : 'No traslativo' }}
            </v-chip>
          </dd>
        </div>
        <div class="escritura-header__field">
          <dt>Comparecientes</dt>
          <dd>
            <v-icon icon="mdi-account-group-outline" size="14" aria-hidden="true" />
            <span v-if="totalComparecientes === null">—</span>
            <span v-else>{{ totalComparecientes }} {{ totalComparecientes === 1 ? 'vinculado' : 'vinculados' }}</span>
          </dd>
        </div>
      </dl>
    </v-card>

    <v-alert v-if="avisoAcceso" type="info" variant="tonal" class="mb-4" closable @click:close="avisoAcceso = ''">
      {{ avisoAcceso }}
    </v-alert>

    <!-- Pestañas del Hub Notarial -->
    <v-tabs v-model="tab" class="escritura-tabs" aria-label="Secciones del instrumento" color="primary" show-arrows="mobile">
      <v-tab id="escritura-tab-comparecientes" value="comparecientes" aria-controls="escritura-panel-comparecientes">Comparecientes</v-tab>
      <v-tab v-if="mostrarAnalisis" id="escritura-tab-pld" value="pld" aria-controls="escritura-panel-pld">Cumplimiento PLD</v-tab>
      <v-tab id="escritura-tab-expediente" value="expediente" aria-controls="escritura-panel-expediente">Expediente</v-tab>
      <v-tab id="escritura-tab-tramites" value="tramites" aria-controls="escritura-panel-tramites">Trámites</v-tab>
      <v-tab v-if="accesoAvisos === 'disponible'" id="escritura-tab-avisos" value="avisos" aria-controls="escritura-panel-avisos">Avisos SAT/UIF</v-tab>
      <v-tab id="escritura-tab-ordenes" value="ordenes" aria-controls="escritura-panel-ordenes">Órdenes de pago</v-tab>
      <v-tab id="escritura-tab-honorarios" value="honorarios" aria-controls="escritura-panel-honorarios">Honorarios</v-tab>
      <v-tab v-if="esTraslativo" id="escritura-tab-georreferenciacion" value="georreferenciacion" aria-controls="escritura-panel-georreferenciacion">Georreferenciación</v-tab>
    </v-tabs>

    <v-window v-model="tab" class="escritura-tab-panels" :touch="false">
      <v-window-item id="escritura-panel-comparecientes" value="comparecientes" role="tabpanel" aria-labelledby="escritura-tab-comparecientes" tabindex="0" eager>
        <ComparecientesTab
          :escritura-id="escrituraId"
          :acto-juridico-id="escritura.actoJuridicoId"
          @actualizar-total="totalComparecientes = $event"
        >
          <template #cotejos="{ comparecientes }">
            <PldCotejos
              v-if="accesoPld === 'disponible'"
              :escritura-id="escrituraId"
              :responsable-id="escritura.responsableId"
              :comparecientes="comparecientes"
              @verificados="verificados = $event"
              @cambio-cumplimiento="onCambioCumplimiento"
              @restriccion-cumplimiento="refrescarAccesoCumplimiento"
            />
          </template>
        </ComparecientesTab>
      </v-window-item>
      <v-window-item v-if="mostrarAnalisis" id="escritura-panel-pld" value="pld" role="tabpanel" aria-labelledby="escritura-tab-pld" tabindex="0">
        <PldTab
          :escritura-id="escrituraId"
          :responsable-id="escritura.responsableId"
          :fecha-celebracion="escritura.fechaCelebracion"
          :total-comparecientes="totalComparecientes"
          :verificados="verificados"
          @ver-cotejos="tab = 'comparecientes'"
          @cambio-cumplimiento="onCambioCumplimiento"
          @restriccion-cumplimiento="refrescarAccesoCumplimiento"
        />
      </v-window-item>
      <v-window-item id="escritura-panel-expediente" value="expediente" role="tabpanel" aria-labelledby="escritura-tab-expediente" tabindex="0">
        <ExpedienteTab
          :escritura-id="escrituraId"
          :escritura-numero="escritura.instrumento"
        />
      </v-window-item>
      <v-window-item id="escritura-panel-tramites" value="tramites" role="tabpanel" aria-labelledby="escritura-tab-tramites" tabindex="0">
        <TramitesTab :escritura-id="escrituraId" :acto-juridico-id="escritura?.actoJuridicoId" />
      </v-window-item>
      <v-window-item v-if="accesoAvisos === 'disponible'" id="escritura-panel-avisos" value="avisos" role="tabpanel" aria-labelledby="escritura-tab-avisos" tabindex="0">
        <AvisosTab
          :escritura-id="escrituraId"
          :estatus-escritura="escritura?.estatus"
          @status-change="onCambioCumplimiento"
        />
      </v-window-item>
      <v-window-item id="escritura-panel-ordenes" value="ordenes" role="tabpanel" aria-labelledby="escritura-tab-ordenes" tabindex="0">
        <OrdenesPagoTab :escritura-id="escrituraId" />
      </v-window-item>
      <v-window-item id="escritura-panel-honorarios" value="honorarios" role="tabpanel" aria-labelledby="escritura-tab-honorarios" tabindex="0">
        <HonorariosTab
          :escritura-id="escrituraId"
          :estatus-escritura="escritura.estatus"
          @status-change="onCambioCumplimiento"
        />
      </v-window-item>
      <v-window-item v-if="esTraslativo" id="escritura-panel-georreferenciacion" value="georreferenciacion" role="tabpanel" aria-labelledby="escritura-tab-georreferenciacion" tabindex="0">
        <Teleport :to="geoFullscreenTarget ?? 'body'" :disabled="!fullscreenGeo || !geoFullscreenTarget">
          <GeorreferenciacionTab
            :escritura-id="escrituraId"
            :acto-juridico-id="escritura.actoJuridicoId"
            :instrumento="escritura.instrumento"
            :is-fullscreen="fullscreenGeo"
            @status-change="onCambioCumplimiento"
            @abrir-fullscreen="fullscreenGeo = true"
            @cerrar-fullscreen="fullscreenGeo = false"
          />
        </Teleport>
      </v-window-item>
    </v-window>

    <!-- Modal de Pantalla Completa para Georreferenciación -->
    <v-dialog
      v-if="esTraslativo"
      v-model="fullscreenGeo"
      aria-label="Georreferenciación en pantalla completa"
      content-class="geo-fullscreen-contenido"
      eager
      fullscreen
      persistent
      transition="dialog-bottom-transition"
      :scrim="false"
    >
      <v-card class="geo-fullscreen-shell bg-background" @keydown.esc="fullscreenGeo = false">
        <div ref="geoFullscreenTarget" class="geo-fullscreen-target" />
      </v-card>
    </v-dialog>

    <!-- Modal Historial de Notificaciones y Avisos de la Escritura -->
    <NotificacionesHistorialDialog
      v-if="modalHistorialNotificacionesVisible"
      v-model="modalHistorialNotificacionesVisible"
      :escritura-id="escrituraId"
      :instrumento="escritura?.instrumento"
    />
  </div>
</template>

<style scoped>
:global(.v-dialog--fullscreen > .geo-fullscreen-contenido.v-overlay__content) {
  box-sizing: border-box;
  height: 100dvh;
  max-height: 100dvh;
  border: 0;
  border-radius: 0;
  overflow: hidden;
}

.geo-fullscreen-shell.v-card,
.geo-fullscreen-target {
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  border: 0;
  border-radius: 0;
}

.escritura-header {
  border-color: var(--color-border);
  border-radius: 8px;
  box-shadow: var(--notaria-shell-shadow);
}

.escritura-header__top {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px 12px;
  padding: 12px 16px;
}

.escritura-header__identity {
  flex: 1 1 20rem;
  display: grid;
  gap: 2px;
  min-width: 0;
}

.escritura-header__title {
  margin: 0;
  color: var(--notaria-shell-ink);
  font: 700 1.375rem/1.25 var(--font-sans);
  letter-spacing: -0.025em;
  overflow-wrap: anywhere;
}

.escritura-header__status {
  font-weight: 600;
}

.escritura-header__status--borrador.v-chip {
  background-color: #94651d;
  color: #fff;
}

.escritura-header__object {
  margin: 0;
  color: var(--color-text-muted);
  font: 500 0.75rem/1.125rem var(--font-sans);
  overflow-wrap: anywhere;
}

.escritura-header__object strong {
  color: var(--color-ink-text);
  font-weight: 600;
}

.escritura-header__actions :deep(.v-btn) {
  height: 30px;
  padding-inline: 12px;
  border-radius: 6px;
  font: 600 0.75rem/1rem var(--font-sans);
  letter-spacing: normal;
  text-transform: none;
}

.escritura-header__actions :deep(.v-btn__prepend .v-icon) {
  font-size: 14px;
}

.escritura-header__meta {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin: 0;
  padding: 8px 0;
  border-block-start: 1px solid var(--color-border);
  background-color: var(--color-surface-variant);
}

.escritura-header__field {
  display: grid;
  align-content: center;
  gap: 3px;
  padding-inline: 16px;
}

.escritura-header__field + .escritura-header__field {
  border-inline-start: 1px solid var(--color-border);
}

.escritura-header__field dt {
  color: var(--color-text-muted);
  font: 600 0.625rem/0.8125rem var(--font-sans);
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

.escritura-header__field dd {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 6px;
  margin: 0;
  color: var(--color-ink-text);
  font: 700 0.75rem/1rem var(--font-sans);
  overflow-wrap: anywhere;
}

.escritura-header__field dd > .v-icon {
  color: var(--notaria-shell-accent);
}

.escritura-tabs {
  margin-block: 4px 16px;
  border-block-end: 1px solid var(--color-border);
}

.escritura-tabs :deep(.v-slide-group__content) {
  gap: 24px;
}

.escritura-tabs :deep(.v-tab.v-btn) {
  min-width: 0;
  padding-inline: 0;
  color: var(--color-text-muted);
  font: 500 0.875rem/1.25rem var(--font-sans);
  letter-spacing: normal;
  text-transform: none;
}

.escritura-tabs :deep(.v-tab[aria-selected="true"]) {
  color: var(--notaria-shell-ink);
  font-weight: 600;
}

.escritura-tabs :deep(.v-tab .v-btn__overlay) {
  display: none;
}

.escritura-tabs :deep(.v-tab:focus-visible),
.escritura-tab-panels :deep([role="tabpanel"]:focus-visible) {
  outline: 2px solid var(--notaria-shell-ink);
  outline-offset: -2px;
}

.escritura-tabs :deep(.v-tab:not([aria-selected="true"]):hover) {
  color: var(--notaria-shell-ink);
}

@media (max-width: 599px) {
  .escritura-tabs :deep(.v-slide-group__content) {
    gap: 16px;
  }

  .escritura-header__title {
    font-size: 1.25rem;
  }

  .escritura-header__meta {
    grid-template-columns: 1fr;
    padding-block: 0;
  }

  .escritura-header__field {
    padding-block: 6px;
  }

  .escritura-header__field + .escritura-header__field {
    border-inline-start: 0;
    border-block-start: 1px solid var(--color-border);
  }
}
</style>

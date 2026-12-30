<template>
  <div class="georreferenciacion-tab" :class="{ 'georreferenciacion-tab--fullscreen': isFullscreen }">
    <NotariaModalHeader
      title="Ubicación del predio"
      icon="mdi-map-marker-outline"
      :description="instrumento == null ? undefined : `Instrumento ${instrumento}`"
      v-if="isFullscreen"
      class="geo-screen-header"
    >
      <template #actions>
        <div class="geo-screen-header__acciones" role="group" aria-label="Acciones de pantalla completa">
          <label v-if="predioActivo" class="geo-lote-select">
            <span class="geo-lote-select__etiqueta">Lote:</span>
            <span class="geo-lote-select__campo">
              <select
                aria-label="Lote"
                :title="predioActivo.id ? predioActivo.etiqueta : predioForm.etiqueta"
                :value="predioActivo.id"
                :disabled="guardando || cargando"
                @change="seleccionarLoteDesdeLista"
              >
                <option v-if="!predioActivo.id" value="">{{ predioForm.etiqueta || 'Nuevo predio' }} (Borrador)</option>
                <option v-for="predio in predios" :key="predio.id" :value="predio.id">{{ predio.etiqueta || 'Sin nombre' }}</option>
              </select>
              <v-icon icon="mdi-chevron-down" size="16" aria-hidden="true" />
            </span>
          </label>
          <v-btn
            v-if="!readOnly"
            variant="outlined"
            size="small"
            class="text-none geo-screen-header__agregar"
            aria-label="Agregar lote"
            title="Agregar lote"
            :disabled="guardando || cargando"
            @click="agregarNuevoLote"
          >
            <v-icon icon="mdi-plus" size="17" aria-hidden="true" />
            <span>Agregar lote</span>
          </v-btn>
          <span class="geo-screen-header__separador" aria-hidden="true" />
          <v-btn
            icon="mdi-close"
            variant="text"
            class="geo-screen-header__salir"
            aria-label="Cerrar pantalla completa"
            title="Salir de pantalla completa"
            @click="toggleFullscreen"
          />
        </div>
      </template>
    </NotariaModalHeader>
    <EscrituraTabHeader
      v-if="!isFullscreen"
      class="geo-titulo"
      title="Georreferenciación y polígono catastral"
      :description="tieneGeorreferenciacionValida
        ? `Requisito de Protocolización Cumplido · ${predios.length} ${predios.length === 1 ? 'predio registrado' : 'predios registrados'}`
        : 'Delimita un predio para protocolizar.'"
    >
      <template v-if="!cargando" #status>
        <v-chip :color="tieneGeorreferenciacionValida ? 'success' : 'warning'" size="small" variant="tonal">
          {{ tieneGeorreferenciacionValida ? 'Predio delimitado' : 'Pendiente de Delimitar' }}
        </v-chip>
      </template>
      <template v-if="predioActivo && !cargando" #actions>
        <v-btn
          color="primary"
          variant="outlined"
          size="small"
          prepend-icon="mdi-map-marker-account-outline"
          class="text-none"
          aria-label="Citar para Ubicación"
          title="Citar para Ubicación"
          :disabled="guardando"
          @click="abrirNotificarUbicacionPredial"
        >
          Citar para Ubicación
        </v-btn>
      </template>
    </EscrituraTabHeader>

    <v-card
      v-if="!isFullscreen && predioActivo"
      variant="outlined"
      class="escritura-tab-card geo-toolbar mb-3"
    >
      <div class="geo-toolbar__lotes">
        <div class="geo-lotes" role="group" aria-label="Lotes y predios">
          <v-chip
            v-for="p in predios"
            :key="p.id || p.etiqueta"
            tag="button"
            type="button"
            :color="predioActivo?.id === p.id && p.id ? 'primary' : 'default'"
            :variant="predioActivo?.id === p.id && p.id ? 'flat' : 'outlined'"
            filter
            class="font-weight-medium cursor-pointer"
            :aria-pressed="Boolean(p.id && predioActivo?.id === p.id)"
            @click="alSeleccionarLote(p)"
          >
            <v-icon
              start
              :icon="tieneGeometriaCompleta(p) ? 'mdi-vector-polygon' : 'mdi-vector-polygon-variant'"
              size="16"
            />
            {{ p.etiqueta || 'Sin nombre' }}
            <span v-if="p.superficie_terreno_m2" class="text-caption ml-1 font-weight-regular opacity-80">
              ({{ formatearNumero(p.superficie_terreno_m2) }} m²)
            </span>
          </v-chip>
          <!-- Chip para predio nuevo borrador no guardado -->
          <v-chip
            v-if="predioActivo && !predioActivo.id"
            color="primary"
            variant="flat"
            class="font-weight-medium"
          >
            <v-icon start icon="mdi-plus" size="16" />
            {{ predioForm.etiqueta || 'Nuevo Predio' }} (Borrador)
          </v-chip>
        </div>
        <v-btn
          v-if="!readOnly"
          variant="text"
          color="primary"
          size="small"
          prepend-icon="mdi-plus"
          class="text-none"
          :disabled="guardando || cargando"
          @click="agregarNuevoLote"
        >
          Agregar lote
        </v-btn>
      </div>
      <div class="geo-toolbar__actions">
        <v-btn
          v-if="predioActivo"
          variant="outlined"
          color="primary"
          size="small"
          class="geo-fullscreen text-none"
          aria-label="Pantalla completa"
          title="Pantalla completa"
          @click="toggleFullscreen"
        >
          <v-icon icon="mdi-fullscreen" size="18" />
          <span class="d-none d-sm-inline ml-1">Pantalla completa</span>
        </v-btn>
      </div>
    </v-card>

    <!-- Estado de Carga Inicial -->
    <div v-if="cargando" class="d-flex justify-center align-center pa-8">
      <v-progress-circular indeterminate color="primary" size="48" />
      <span class="ml-3 text-body-2 text-grey-darken-1">Cargando información geográfica...</span>
    </div>

    <!-- Contenido Principal: Mapa + Panel de Datos -->
    <div v-else-if="predioActivo" class="geo-workspace">
      <v-row density="comfortable" class="geo-workspace__row">
        <!-- Columna Izquierda: Mapa Interactivo Leaflet -->
        <v-col cols="12" :lg="isFullscreen ? 12 : 8" class="geo-workspace__mapa">
          <v-card variant="outlined" class="escritura-tab-card geo-map-card" :class="{ 'geo-map-card--fullscreen': isFullscreen }">
            <!-- Mapa montado bajo ClientOnly para evitar errores SSR de Leaflet -->
            <div class="geo-map" :class="{ 'geo-map--fullscreen': isFullscreen }">
              <ClientOnly>
                <PredioMapaLeaflet
                  ref="mapaRef"
                  v-model="coordenadasAnillo"
                  :predios="predios"
                  :predio-activo-id="predioActivo.id"
                  :seleccion-mapa="seleccionMapa"
                  :editable="!readOnly"
                  :fullscreen="isFullscreen"
                  @change="alModificarCoordenadas"
                  @inicio-dibujo="despejarMapaParaDibujar"
                  @cancelar-dibujo="restaurarPanelAlCancelarDibujo"
                >
                  <template #overlay>
                    <div ref="geoMapOverlay" class="geo-map-overlay" />
                  </template>
                </PredioMapaLeaflet>
                <template #fallback>
                  <v-sheet
                    color="surface-variant"
                    class="geo-map__placeholder d-flex flex-column align-center justify-center rounded-lg border border-dashed border-grey-lighten-2"
                  >
                    <v-progress-circular indeterminate color="primary" size="36" class="mb-2" />
                    <span class="text-caption text-grey-darken-1">Cargando mapa interactivo...</span>
                  </v-sheet>
                </template>
              </ClientOnly>
            </div>
          </v-card>

          <Teleport :to="geoPanelAcciones ?? 'body'" :disabled="isFullscreen || !geoPanelAcciones">
            <v-card :tag="isFullscreen ? 'footer' : 'div'" variant="outlined" class="geo-map-footer" :class="{ 'geo-map-footer--panel': !isFullscreen }">
              <div v-if="isFullscreen" class="geo-map-footer__summary">
                <v-icon :color="requisitoGuardado ? 'warning' : 'success'" icon="mdi-circle" size="8" />
                <div>
                  <strong>{{ predioForm.superficie_terreno_m2
                    ? `${formatearNumero(predioForm.superficie_terreno_m2)} m² calculados`
                    : 'Sin superficie calculada' }}</strong>
                  <span v-if="!readOnly && !cargando && requisitoGuardado" role="status"> {{ requisitoGuardado }}</span>
                </div>
              </div>
              <p v-if="!isFullscreen && !readOnly && requisitoGuardado" class="geo-save-hint text-caption" role="status">
                {{ requisitoGuardado }}
              </p>
              <div class="geo-secondary-actions" role="group" aria-label="Acciones del predio">
                <!-- Reservar la posición del botón para la animación de cierre del panel. -->
                <v-btn
                  v-if="isFullscreen"
                  :id="geoDetailsButtonId"
                  variant="outlined"
                  color="primary"
                  size="small"
                  class="text-none geo-icono-movil"
                  :style="{ visibility: detallesFullscreen ? 'hidden' : undefined }"
                  :prepend-icon="readOnly ? 'mdi-form-textbox' : 'mdi-pencil-outline'"
                  :aria-label="readOnly ? 'Ver datos del predio' : 'Editar datos del predio'"
                  :title="readOnly ? 'Ver datos del predio' : 'Editar datos del predio'"
                  :aria-expanded="detallesFullscreen"
                  :aria-controls="geoDetailsId"
                  @click="mostrarDetalles(true)"
                >
                  <span>{{ readOnly ? 'Ver datos del predio' : 'Editar datos del predio' }}</span>
                </v-btn>
                <v-btn
                  v-if="!readOnly"
                  variant="flat"
                  color="primary"
                  size="small"
                  prepend-icon="mdi-content-save-outline"
                  class="text-none geo-guardar-predio"
                  :loading="guardando"
                  :disabled="guardando || cargando || Boolean(requisitoGuardado)"
                  @click="guardarPredioActual()"
                >
                  Guardar Predio
                </v-btn>
              </div>
            </v-card>
          </Teleport>
        </v-col>

        <!-- Panel de datos del predio, compartido con pantalla completa -->
        <v-col :hidden="isFullscreen" class="geo-details-column" cols="12" lg="4">
          <Teleport :to="geoMapOverlay ?? 'body'" :disabled="!isFullscreen || !geoMapOverlay">
            <section
              :id="geoDetailsId"
              :hidden="isFullscreen && !detallesFullscreen"
              class="geo-details-panel"
              :class="{ 'geo-details-floating': isFullscreen }"
              aria-label="Datos del predio"
              @keydown.esc="cerrarDetallesConEscape"
            >
              <header class="geo-details-panel__header">
                <h3 class="notaria-card-title text-primary ma-0">Datos del predio</h3>
                <v-btn
                  v-if="isFullscreen"
                  icon="mdi-close"
                  variant="text"
                  size="small"
                  density="compact"
                  aria-label="Cerrar datos del predio"
                  @click="mostrarDetalles(false)"
                />
                <div v-else class="geo-acciones-cabecera">
                  <v-btn
                    color="primary"
                    variant="outlined"
                    size="small"
                    prepend-icon="mdi-file-pdf-box"
                    class="text-none"
                    aria-label="Cédula PDF"
                    title="Cédula PDF"
                    :loading="generandoPdf"
                    :disabled="guardando || cargando"
                    @click="abrirModalReportePdf"
                  >
                    Cédula PDF
                  </v-btn>
                  <v-btn
                    v-if="!readOnly && predioActivo.id"
                    color="error"
                    variant="outlined"
                    size="small"
                    prepend-icon="mdi-trash-can-outline"
                    class="text-none"
                    aria-label="Eliminar Lote"
                    :disabled="guardando"
                    @click="confirmarEliminarLote(predioActivo)"
                  >
                    Eliminar lote
                  </v-btn>
                </div>
              </header>
              <v-tabs v-model="seccionDetalles" aria-label="Secciones de datos del predio" class="geo-detail-tabs" :height="32">
                <v-tab :id="`${geoDetailsId}-tab-datos`" :aria-controls="`${geoDetailsId}-datos`" value="datos">Datos</v-tab>
                <v-tab :id="`${geoDetailsId}-tab-colindancias`" :aria-controls="`${geoDetailsId}-colindancias`" value="colindancias">Colindancias</v-tab>
                <v-tab :id="`${geoDetailsId}-tab-fachada`" :aria-controls="`${geoDetailsId}-fachada`" value="fachada">Fachada</v-tab>
              </v-tabs>
              <div class="geo-details">
                <!-- Tarjeta: Datos Generales del Lote -->
                <v-card v-show="seccionDetalles === 'datos'" :id="`${geoDetailsId}-datos`" role="tabpanel"
                  :aria-labelledby="`${geoDetailsId}-tab-datos`" variant="outlined" class="escritura-tab-card geo-main-fields pa-4"
                >
                  <div v-if="!isFullscreen" class="geo-main-fields__wide geo-area-calculada">
                    <div>
                      <div class="notaria-metric-label">Superficie calculada del polígono</div>
                      <strong v-if="predioForm.superficie_terreno_m2" class="geo-area-calculada__valor">
                        {{ formatearNumero(predioForm.superficie_terreno_m2) }} m²
                      </strong>
                      <span v-else class="text-body-2">Sin superficie calculada</span>
                    </div>
                    <v-icon icon="mdi-ruler-square" size="20" aria-hidden="true" />
                  </div>
                  <h3 v-else class="notaria-card-title text-primary mt-0 mb-3 d-flex align-center geo-main-fields__wide">
                    <v-icon icon="mdi-information-outline" size="18" class="mr-1.5 text-primary" />
                    <span>Datos del lote o fracción</span>
                  </h3>

                  <v-text-field
                    v-model="predioForm.etiqueta"
                    label="Identificador del lote *"
                    placeholder="Ej: Predio Principal, Lote 4B, Fracción Norte"
                    variant="outlined"
                    density="compact"
                    class="geo-main-fields__item"
                    :disabled="readOnly"
                    hide-details
                  />

                  <v-text-field
                    v-model.number="predioForm.superficie_declarada_m2"
                    :label="isFullscreen ? 'Superficie (m²)' : 'Superficie declarada (m²)'"
                    placeholder="Ej: 250.00 (Opcional)"
                    type="number"
                    step="0.01"
                    variant="outlined"
                    density="compact"
                    class="geo-main-fields__item"
                    :disabled="readOnly"
                    hide-details
                  />

                  <v-textarea
                    v-model="predioForm.descripcion"
                    label="Ubicación o referencias"
                    placeholder="Notas adicionales sobre el predio o acceso..."
                    variant="outlined"
                    density="compact"
                    :rows="isFullscreen ? 2 : 4"
                    class="geo-main-fields__wide"
                    :disabled="readOnly"
                    hide-details
                  />
                </v-card>

                <!-- Tarjeta: Medidas y Colindancias Orientadas -->
                <v-card v-show="seccionDetalles === 'colindancias'" :id="`${geoDetailsId}-colindancias`" role="tabpanel"
                  :aria-labelledby="`${geoDetailsId}-tab-colindancias`" tabindex="-1" variant="outlined" class="escritura-tab-card pa-4"
                >
                  <PredioColindanciasForm
                    v-model="predioForm.colindancias"
                    :coordenadas-poligono="coordenadasAnillo"
                    :editable="!readOnly"
                    @change="alModificarColindancias"
                  />
                </v-card>

                <!-- Tarjeta: Testigo de Fachada (Storage expedientes) -->
                <v-card v-show="seccionDetalles === 'fachada'" :id="`${geoDetailsId}-fachada`" role="tabpanel"
                  :aria-labelledby="`${geoDetailsId}-tab-fachada`" variant="outlined" class="escritura-tab-card pa-4"
                >
                  <PredioFachadaUpload
                    :compacto="isFullscreen"
                    :foto-url="predioForm.foto_fachada_url"
                    :escritura-id="escrituraId"
                    :predio-id="predioForm.id"
                    :editable="!readOnly"
                    @uploaded="alSubirFachada"
                    @deleted="alEliminarFachada"
                  />
                </v-card>
              </div>
              <div v-if="!isFullscreen" ref="geoPanelAcciones" class="geo-panel-acciones" />
            </section>
          </Teleport>
        </v-col>
      </v-row>
    </div>

    <!-- Estado Vacío: Si no hay predios ni lote activo -->
    <v-sheet
      v-else
      color="surface"
      class="pa-8 text-center rounded-lg border border-dashed border-grey-lighten-2 my-4"
    >
      <v-avatar color="primary" variant="tonal" size="64" class="mb-3">
        <v-icon icon="mdi-map-marker-plus-outline" size="36" color="primary" />
      </v-avatar>
      <div class="text-h6 font-weight-bold text-grey-darken-3 mb-1">
        Sin Predios Registrados
      </div>
      <div class="text-body-2 text-grey-darken-1 mb-4" style="max-width: 500px; margin: 0 auto;">
        Esta escritura no tiene inmuebles ni predios delimitados. Comienza registrando el predio principal o lote para trazar su polígono en el mapa.
      </div>
      <v-btn
        v-if="!readOnly"
        color="primary"
        variant="elevated"
        prepend-icon="mdi-plus"
        class="text-capitalize font-weight-bold"
        @click="agregarNuevoLote"
      >
        Agregar Predio Principal
      </v-btn>
    </v-sheet>

    <v-dialog
      v-model="avisoColindanciasVisible"
      role="alertdialog"
      :aria-labelledby="`${geoDetailsId}-aviso-titulo`"
      :aria-describedby="`${geoDetailsId}-aviso-texto`"
      max-width="440"
      @after-leave="enfocarRevisionColindancias"
    >
      <v-card>
        <NotariaModalHeader
          title="Revisa las colindancias"
          icon="mdi-alert-circle-outline"
          :title-id="`${geoDetailsId}-aviso-titulo`"
        />
        <div :id="`${geoDetailsId}-aviso-texto`" class="text-body-2 px-4 py-3 text-center">
          <p>El polígono tiene <strong>{{ ladosPoligono }} lados</strong> y en la lista hay <strong>{{ totalColindancias }}</strong> {{ totalColindancias === 1 ? 'colindancia' : 'colindancias' }}.</p>
          <p v-if="colindanciasCapturadas < totalColindancias" class="mt-2">
            {{ totalColindancias - colindanciasCapturadas === 1 ? 'Falta completar «Colinda con» en una colindancia.' : `Falta completar «Colinda con» en ${totalColindancias - colindanciasCapturadas} colindancias.` }}
          </p>
        </div>
        <v-card-actions class="px-4 pb-4 pt-0 justify-center flex-wrap">
          <v-btn variant="outlined" color="primary" class="text-none" @click="guardarPredioActual(true)">
            Guardar de todos modos
          </v-btn>
          <v-btn variant="flat" color="primary" class="text-none" @click="revisarColindancias">
            Revisar colindancias
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Diálogo de Confirmación para Eliminar Lote -->
    <v-dialog v-model="dialogoEliminarVisible" max-width="450">
      <v-card>
        <NotariaModalHeader title="¿Eliminar este lote?" icon="mdi-alert-circle-outline" />
        <v-card-text class="pa-4 pt-0 text-body-2 text-grey-darken-2">
          ¿Estás seguro de que deseas eliminar el lote
          <strong>"{{ loteAEliminar?.etiqueta }}"</strong>?
          Se eliminará su delimitación geográfica, superficie y colindancias registradas.
        </v-card-text>
        <v-card-actions class="pa-4">
          <v-spacer />
          <v-btn
            variant="text"
            color="grey-darken-2"
            class="text-capitalize"
            :disabled="guardando"
            @click="dialogoEliminarVisible = false"
          >
            Cancelar
          </v-btn>
          <v-btn
            variant="elevated"
            color="error"
            class="text-capitalize font-weight-bold"
            :loading="guardando"
            @click="ejecutarEliminarLote"
          >
            Eliminar
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Modal de Previsualización e Impresión de Cédula PDF -->
    <v-dialog v-model="modalPdfVisible" max-width="1120" :fullscreen="xs" scrollable>
      <v-card>
        <NotariaModalHeader
          title="Cédula Técnica Notarial de Georreferenciación — Vista Previa"
          icon="mdi-file-document-outline"
          closable
          @close="modalPdfVisible = false"
        >
          <template #actions>
            <!-- Controles de Zoom del croquis con botones de iconos - y + -->
            <div class="d-flex align-center mr-3">
              <span class="text-caption mr-2 font-weight-medium">Zoom croquis:</span>
              <v-btn
                icon="mdi-minus"
                size="x-small"
                variant="tonal"
                title="Alejar mapa (abarcar más calles)"
                :disabled="!rangoZoomCroquis || zoomCroquisPdf <= rangoZoomCroquis.minimo || generandoPdf"
                @click="disminuirZoomPdf"
              />
              <v-btn
                icon="mdi-plus"
                size="x-small"
                variant="tonal"
                class="ml-1"
                title="Acercar mapa (mayor detalle del predio)"
                :disabled="!rangoZoomCroquis || zoomCroquisPdf >= rangoZoomCroquis.maximo || generandoPdf"
                @click="aumentarZoomPdf"
              />
            </div>

            <v-btn
              variant="outlined"
              size="small"
              prepend-icon="mdi-printer"
              class="text-capitalize font-weight-bold mr-2"
              :loading="generandoPdf"
              @click="imprimirCedulaPdf"
            >
              Imprimir / Descargar PDF
            </v-btn>
          </template>
        </NotariaModalHeader>
        <v-card-text class="pa-1 pa-sm-3" style="height: 75vh; background-color: #525659;">
          <iframe
            :srcdoc="htmlReportePdf"
            title="Vista previa de la Cédula Técnica de Georreferenciación"
            class="rounded elevation-2"
            style="width: 100%; height: 100%; border: none; background: white; display: block;"
          />
        </v-card-text>
        <v-card-actions class="pa-3 bg-surface border-t flex-wrap">
          <span class="text-caption text-grey-darken-1 ml-2">
            La cédula técnica incorpora el croquis del polígono, medidas, colindancias y fotografía de fachada.
          </span>
          <v-spacer />
          <v-btn variant="text" color="grey-darken-2" class="text-capitalize" @click="modalPdfVisible = false">
            Cerrar
          </v-btn>
          <v-btn
            variant="elevated"
            color="primary"
            class="text-capitalize font-weight-bold"
            prepend-icon="mdi-printer"
            @click="imprimirCedulaPdf"
          >
            Imprimir / Descargar PDF
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Snackbar de Feedback -->
    <v-snackbar v-model="snackbar.visible" :color="snackbar.color" :timeout="3500">
      {{ snackbar.texto }}
      <template #actions>
        <v-btn variant="text" color="white" @click="snackbar.visible = false">Cerrar</v-btn>
      </template>
    </v-snackbar>

    <!-- Modal Notificar al Compareciente para Ubicación Predial -->
    <RedactarNotificacionModal
      v-model="modalNotificarVisible"
      :plantillas="plantillas"
      :escritura-id-preseleccionada="escrituraId"
      :compareciente-preseleccionado="comparecienteANotificar"
      :plantilla-preseleccionada-codigo="plantillaCodigoANotificar"
      :variables-precalculadas="variablesNotificar"
      @enviado="mostrarMensaje('Citatorio para ubicación predial despachado con éxito')"
    />
  </div>
</template>

<script setup lang="ts">
import NotariaModalHeader from '~/components/layout/NotariaModalHeader.vue'
import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick, useId, useTemplateRef } from 'vue'
import { useDisplay } from 'vuetify'
import { useSupabaseClient } from '#imports'
import type { PredioItem, ColindanciaItem, GeoJSONPolygon } from '~/types/predios'
import { usePredios } from '~/composables/usePredios'
import { useNotificaciones } from '~/composables/useNotificaciones'
import { calcularAreaPoligonoM2, calcularCentroide, obtenerLadosPoligono } from '~/utils/geometriaUtils'
import { contarColindanciasCapturadas, validarGuardadoPredio } from '~/utils/validarGuardadoPredio'
import { generarHtmlCedulaGeorreferenciacion } from '~/utils/pdfCedulaGeorreferenciacion'
import { useConfiguracionNotarial } from '~/composables/useConfiguracionNotarial'
import PredioMapaLeaflet from '~/components/georreferenciacion/PredioMapaLeaflet.vue'
import PredioColindanciasForm from '~/components/georreferenciacion/PredioColindanciasForm.vue'
import PredioFachadaUpload from '~/components/georreferenciacion/PredioFachadaUpload.vue'
import RedactarNotificacionModal from '~/components/notificaciones/modal/RedactarNotificacionModal.vue'
import EscrituraTabHeader from '~/components/escrituras/EscrituraTabHeader.vue'

const props = withDefaults(
  defineProps<{
    escrituraId: string
    instrumento?: number | string | null
    actoJuridicoId?: string
    readOnly?: boolean
    isFullscreen?: boolean
  }>(),
  {
    readOnly: false,
    isFullscreen: false
  }
)

const emit = defineEmits<{
  'status-change': []
  'cambio-cumplimiento': []
  'abrir-fullscreen': []
  'cerrar-fullscreen': []
  'toggle-fullscreen': []
}>()

const supabase = useSupabaseClient()
const mapaRef = ref<any>(null)
const detallesFullscreen = ref(props.isFullscreen)
const seccionDetalles = ref('datos')
const geoDetailsId = useId()
const geoDetailsButtonId = `${geoDetailsId}-boton`
const geoMapOverlay = useTemplateRef<HTMLElement>('geoMapOverlay')
const geoPanelAcciones = useTemplateRef<HTMLElement>('geoPanelAcciones')
let cierreDetalles: Animation | undefined
let panelMinimizadoParaDibujar = false

const {
  predios,
  predioActivo,
  cargando,
  guardando,
  cargarPredios,
  seleccionarPredio,
  crearPredioVacio,
  guardarPredio,
  eliminarPredio
} = usePredios()
function seleccionarLoteDesdeLista(evento: Event) {
  const id = (evento.target as HTMLSelectElement).value
  const lote = predios.value.find(predio => predio.id === id)
  if (lote) alSeleccionarLote(lote)
}

// Datos complementarios de la escritura para la Cédula Notarial
const datosEscritura = ref<any>(null)

// Formulario local del predio activo
const predioForm = ref<PredioItem>({
  id: '',
  escritura_id: props.escrituraId,
  etiqueta: 'Predio Principal',
  descripcion: null,
  superficie_terreno_m2: 0,
  superficie_declarada_m2: null,
  geometria: {
    type: 'Polygon',
    coordinates: [[]]
  },
  centroide: null,
  colindancias: [],
  foto_fachada_url: null,
  foto_fachada_storage_path: null
})

// Vértices del polígono actual (anillo exterior [[lng, lat], ...])
const coordenadasAnillo = ref<[number, number][]>([])
const seleccionMapa = ref(0)
const requisitoGuardado = computed(() => validarGuardadoPredio(coordenadasAnillo.value, predioForm.value.colindancias))
const ladosPoligono = computed(() => obtenerLadosPoligono(coordenadasAnillo.value).length)
const totalColindancias = computed(() => predioForm.value.colindancias.length)
const colindanciasCapturadas = computed(() => contarColindanciasCapturadas(predioForm.value.colindancias))
const avisoColindanciasVisible = ref(false)
let volverAColindancias = false

// Diálogo de eliminación
const dialogoEliminarVisible = ref(false)
const loteAEliminar = ref<PredioItem | null>(null)

// Modal de Cédula PDF
const { xs } = useDisplay()
const modalPdfVisible = ref(false)
const generandoPdf = ref(false)
const htmlReportePdf = ref('')
const { cargarConfiguracion, titularCompleto } = useConfiguracionNotarial()
const rangoZoomCroquis = ref<{ minimo: number; maximo: number; inicial: number } | null>(null)
const zoomCroquisPdf = ref(0)

// Feedback
const snackbar = ref({
  visible: false,
  texto: '',
  color: 'success'
})

function mostrarMensaje(texto: string, color = 'success') {
  snackbar.value = {
    visible: true,
    texto,
    color
  }
}

// Notificaciones contextuales al compareciente (Cita para Ubicación Predial)
const modalNotificarVisible = ref(false)
const plantillaCodigoANotificar = ref('CITA_FIRMA_WHATSAPP')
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
  // Test unitario sin composable de notificaciones
}

async function abrirNotificarUbicacionPredial() {
  plantillaCodigoANotificar.value = 'CITA_FIRMA_WHATSAPP'
  const etiqueta = predioForm.value.etiqueta || predioActivo.value?.etiqueta || 'Predio Principal'
  const sup = predioForm.value.superficie_terreno_m2
    ? `${formatearNumero(predioForm.value.superficie_terreno_m2)} m²`
    : 'Superficie por definir'

  variablesNotificar.value = {
    etiqueta_predio: etiqueta,
    superficie: sup,
    numero_instrumento: datosEscritura.value?.instrumento || 'S/N',
    acto: datosEscritura.value?.actos_juridicos?.nombre || 'Acto Notarial',
    fecha_cita: 'en notaría para ubicar y delimitar el predio en sistema',
  }

  try {
    const q = supabase.from?.('escritura_comparecientes')
    if (q?.select) {
      let qSelect = q.select('compareciente_id, comparecientes (id, nombre, email, telefono)')
      if (qSelect?.eq) {
        qSelect = qSelect.eq('escritura_id', props.escrituraId)
      }
      if (qSelect?.limit) {
        qSelect = qSelect.limit(1)
      }
      const { data } = await qSelect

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
    }
  } catch {
    comparecienteANotificar.value = undefined
  }

  modalNotificarVisible.value = true
}

// Cargar predios y datos del instrumento al montar
onMounted(async () => {
  if (props.escrituraId) {
    cargarDatosEscritura()
    const lista = await cargarPredios(props.escrituraId)
    if (lista && lista.length > 0) {
      sincronizarFormularioConActivo(lista[0])
    } else {
      const nuevo = crearPredioVacio(props.escrituraId)
      seleccionarPredio(nuevo)
      sincronizarFormularioConActivo(nuevo)
    }
  }
})

async function cargarDatosEscritura() {
  if (!props.escrituraId) return
  try {
    const { data } = await supabase
      .from('escrituras')
      .select('instrumento, anio, volumen, fecha_celebracion, objeto, acto_juridico_id, actos_juridicos(nombre)')
      .eq('id', props.escrituraId)
      .maybeSingle()

    if (data) {
      datosEscritura.value = data
    }
  } catch (err) {
    console.warn('Error al cargar datos de escritura para reporte:', err)
  }
}

// Redimensionar el mapa cuando cambie el modo pantalla completa
watch(
  () => props.isFullscreen,
  (pantallaCompleta) => {
    cancelarCierreDetalles()
    panelMinimizadoParaDibujar = false
    detallesFullscreen.value = pantallaCompleta
    nextTick(() => {
      mapaRef.value?.redimensionarMapa?.()
    })
  }
)

onBeforeUnmount(cancelarCierreDetalles)

function toggleFullscreen() {
  if (props.isFullscreen) {
    emit('cerrar-fullscreen')
  } else {
    emit('abrir-fullscreen')
  }
  emit('toggle-fullscreen')
}

function despejarMapaParaDibujar() {
  panelMinimizadoParaDibujar = props.isFullscreen && detallesFullscreen.value
  if (panelMinimizadoParaDibujar) void mostrarDetalles(false, false)
}

function restaurarPanelAlCancelarDibujo() {
  if (props.isFullscreen && panelMinimizadoParaDibujar) {
    cancelarCierreDetalles()
    void mostrarDetalles(true, false)
  }
  panelMinimizadoParaDibujar = false
}

async function mostrarDetalles(abierto: boolean, devolverFoco = true) {
  if (cierreDetalles) return

  const panel = document.getElementById(geoDetailsId)
  const boton = document.getElementById(geoDetailsButtonId)
  let animacion: Animation | undefined

  if (!abierto && panel && boton && typeof panel.animate === 'function' &&
      !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    const origen = panel.getBoundingClientRect()
    const destino = boton.getBoundingClientRect()
    if (origen.width && origen.height && destino.width && destino.height) {
      const x = destino.left - origen.left
      const y = destino.top - origen.top
      animacion = panel.animate([
        { transformOrigin: 'top left', transform: 'none', opacity: 1 },
        {
          transformOrigin: 'top left',
          transform: `translate(${x}px, ${y}px) scale(${destino.width / origen.width}, ${destino.height / origen.height})`,
          opacity: 0,
        },
      ], { duration: 280, easing: 'cubic-bezier(0.4, 0, 0.25, 1)', fill: 'forwards' })
      cierreDetalles = animacion
      try {
        await animacion.finished
      } catch {
        return
      }
      if (cierreDetalles !== animacion) return
    }
  }

  detallesFullscreen.value = abierto
  await nextTick()
  if (animacion && cierreDetalles === animacion) cancelarCierreDetalles()
  if (!props.isFullscreen || !devolverFoco) return

  const elemento = abierto ? panel?.querySelector('button') : boton
  elemento?.focus({ preventScroll: true })
}

function cancelarCierreDetalles() {
  cierreDetalles?.cancel()
  cierreDetalles = undefined
}

function cerrarDetallesConEscape(event: KeyboardEvent) {
  if (!props.isFullscreen || !detallesFullscreen.value || event.defaultPrevented) return
  event.stopPropagation()
  event.preventDefault()
  void mostrarDetalles(false)
}

// Observar cambio en predioActivo de usePredios
watch(
  () => predioActivo.value,
  (nuevo) => {
    if (nuevo) {
      sincronizarFormularioConActivo(nuevo)
    }
  },
  { deep: true }
)

function sincronizarFormularioConActivo(item: PredioItem) {
  predioForm.value = {
    id: item.id || '',
    escritura_id: item.escritura_id || props.escrituraId,
    etiqueta: item.etiqueta || 'Predio Principal',
    descripcion: item.descripcion ?? null,
    superficie_terreno_m2: item.superficie_terreno_m2 ?? 0,
    superficie_declarada_m2: item.superficie_declarada_m2 ?? null,
    geometria: item.geometria || {
      type: 'Polygon',
      coordinates: [[]]
    },
    centroide: item.centroide ?? null,
    colindancias: item.colindancias ? [...item.colindancias] : [],
    foto_fachada_url: item.foto_fachada_url ?? null,
    foto_fachada_storage_path: item.foto_fachada_storage_path ?? null
  }

  const ring = item.geometria?.coordinates?.[0] || []
  coordenadasAnillo.value = ring.map((c) => [c[0], c[1]] as [number, number])
}

// Validación de protocolo: tiene al menos un predio con geometría válida (>= 3 vértices)
const tieneGeorreferenciacionValida = computed(() => {
  return predios.value.some((p) => {
    const coords = p.geometria?.coordinates?.[0]
    return Array.isArray(coords) && coords.length >= 3
  })
})

function tieneGeometriaCompleta(item: PredioItem): boolean {
  const coords = item.geometria?.coordinates?.[0]
  return Array.isArray(coords) && coords.length >= 3
}

function alSeleccionarLote(p: PredioItem) {
  if (p.id && p.id === predioActivo.value?.id) {
    mapaRef.value?.centrarEnPredio?.()
    return
  }
  seleccionarPredio(p)
  sincronizarFormularioConActivo(p)
}

function agregarNuevoLote() {
  const nuevo = crearPredioVacio(props.escrituraId)
  seleccionarPredio(nuevo)
  sincronizarFormularioConActivo(nuevo)
  seleccionMapa.value++
}

function alModificarCoordenadas(coords: [number, number][]) {
  coordenadasAnillo.value = [...coords]

  // Actualizar geometría en predioForm
  predioForm.value.geometria = {
    type: 'Polygon',
    coordinates: [coords]
  }

  // Si tiene >= 3 vértices, auto-calcular superficie y centroide
  if (coords.length >= 3) {
    const area = calcularAreaPoligonoM2(coords)
    predioForm.value.superficie_terreno_m2 = area
    const centro = calcularCentroide(coords)
    predioForm.value.centroide = {
      type: 'Point',
      coordinates: centro
    }
  } else {
    predioForm.value.superficie_terreno_m2 = 0
    predioForm.value.centroide = null
  }
}

function alModificarColindancias(colindancias: ColindanciaItem[]) {
  predioForm.value.colindancias = [...colindancias]
}

function alSubirFachada(data: { url: string; path: string }) {
  predioForm.value.foto_fachada_url = data.url
  predioForm.value.foto_fachada_storage_path = data.path
  mostrarMensaje('Fotografía de fachada vinculada exitosamente')
}

function alEliminarFachada() {
  predioForm.value.foto_fachada_url = null
  predioForm.value.foto_fachada_storage_path = null
}

function revisarColindancias() {
  volverAColindancias = true
  avisoColindanciasVisible.value = false
}

async function enfocarRevisionColindancias() {
  if (!volverAColindancias) return
  volverAColindancias = false

  seccionDetalles.value = 'colindancias'
  if (props.isFullscreen) {
    await mostrarDetalles(true, false)
  }
  await nextTick()
  document.getElementById(`${geoDetailsId}-colindancias`)?.focus({ preventScroll: props.isFullscreen })
}

async function guardarPredioActual(aceptarDiferencia = false) {
  if (props.readOnly || guardando.value || cargando.value || requisitoGuardado.value) return

  if (!predioForm.value.etiqueta.trim()) {
    mostrarMensaje('Por favor asigna un nombre o etiqueta al lote', 'error')
    return
  }

  if (!aceptarDiferencia && (ladosPoligono.value !== totalColindancias.value || colindanciasCapturadas.value !== totalColindancias.value)) {
    avisoColindanciasVisible.value = true
    return
  }
  avisoColindanciasVisible.value = false

  const payload: Partial<PredioItem> & { escritura_id: string; geometria: GeoJSONPolygon } = {
    id: predioForm.value.id || undefined,
    escritura_id: props.escrituraId,
    etiqueta: predioForm.value.etiqueta.trim(),
    descripcion: predioForm.value.descripcion || null,
    superficie_terreno_m2: predioForm.value.superficie_terreno_m2 || null,
    superficie_declarada_m2: predioForm.value.superficie_declarada_m2 || null,
    geometria: {
      type: 'Polygon',
      coordinates: [coordenadasAnillo.value]
    },
    centroide: predioForm.value.centroide,
    colindancias: predioForm.value.colindancias || [],
    foto_fachada_url: predioForm.value.foto_fachada_url,
    foto_fachada_storage_path: predioForm.value.foto_fachada_storage_path
  }

  const guardado = await guardarPredio(payload)

  if (guardado) {
    sincronizarFormularioConActivo(guardado)
    mostrarMensaje('Predio guardado correctamente')
    // Notificar al Hub Notarial para revalidar el Gate de Protocolización
    emit('status-change')
    emit('cambio-cumplimiento')
  } else {
    mostrarMensaje('Error al guardar el predio', 'error')
  }
}

function confirmarEliminarLote(item: PredioItem) {
  loteAEliminar.value = item
  dialogoEliminarVisible.value = true
}

async function ejecutarEliminarLote() {
  if (!loteAEliminar.value) return

  if (loteAEliminar.value.id) {
    const ok = await eliminarPredio(loteAEliminar.value.id)
    if (ok) {
      mostrarMensaje('Lote eliminado correctamente')
      dialogoEliminarVisible.value = false
      loteAEliminar.value = null

      if (predios.value.length > 0) {
        alSeleccionarLote(predios.value[0])
      } else {
        const nuevo = crearPredioVacio(props.escrituraId)
        seleccionarPredio(nuevo)
        sincronizarFormularioConActivo(nuevo)
      }

      emit('status-change')
      emit('cambio-cumplimiento')
    } else {
      mostrarMensaje('Error al eliminar el lote', 'error')
    }
  } else {
    // Si era borrador sin guardar
    dialogoEliminarVisible.value = false
    loteAEliminar.value = null
    if (predios.value.length > 0) {
      alSeleccionarLote(predios.value[0])
    }
  }
}

// Generación de Reporte / Cédula Técnica Notarial PDF
async function abrirModalReportePdf() {
  rangoZoomCroquis.value = mapaRef.value?.obtenerZoomCroquis?.() ?? null
  zoomCroquisPdf.value = rangoZoomCroquis.value?.inicial ?? 0
  await generarVistaPreviaPdf()
}

async function generarVistaPreviaPdf() {
  generandoPdf.value = true

  try {
    const predio = predioForm.value
    const [notaria, mapaBase64] = await Promise.all([
      cargarConfiguracion(),
      mapaRef.value?.capturarMapaBase64?.(rangoZoomCroquis.value ? zoomCroquisPdf.value : undefined),
    ])
    if (predio !== predioForm.value) return

    const acto = datosEscritura.value?.actos_juridicos?.nombre || 'Acto Traslativo de Dominio'

    htmlReportePdf.value = generarHtmlCedulaGeorreferenciacion({
      instrumentoNumero: datosEscritura.value?.instrumento || 'S/N',
      volumen: datosEscritura.value?.volumen || null,
      actoJuridico: acto,
      objeto: datosEscritura.value?.objeto || '',
      fechaCelebracion: datosEscritura.value?.fecha_celebracion || null,
      notarioTitular: notaria ? titularCompleto.value : undefined,
      numeroNotaria: notaria?.numero_notaria,
      entidadFederativa: notaria?.entidad_federativa,
      etiqueta: predioForm.value.etiqueta || 'Predio Principal',
      descripcion: predioForm.value.descripcion || null,
      superficieCalculadaM2: predioForm.value.superficie_terreno_m2,
      superficieDeclaradaM2: predioForm.value.superficie_declarada_m2,
      centroide: predioForm.value.centroide?.coordinates
        ? { lng: predioForm.value.centroide.coordinates[0], lat: predioForm.value.centroide.coordinates[1] }
        : null,
      coordenadasPoligono: coordenadasAnillo.value,
      colindancias: predioForm.value.colindancias || [],
      mapaCapturaUrl: mapaBase64,
      fotoFachadaUrl: predioForm.value.foto_fachada_url
    })

    modalPdfVisible.value = true
  } catch (err: any) {
    mostrarMensaje('Error al generar la cédula técnica: ' + (err?.message || ''), 'error')
  } finally {
    generandoPdf.value = false
  }
}

async function aumentarZoomPdf() {
  if (rangoZoomCroquis.value && zoomCroquisPdf.value < rangoZoomCroquis.value.maximo && !generandoPdf.value) {
    zoomCroquisPdf.value++
    await generarVistaPreviaPdf()
  }
}

async function disminuirZoomPdf() {
  if (rangoZoomCroquis.value && zoomCroquisPdf.value > rangoZoomCroquis.value.minimo && !generandoPdf.value) {
    zoomCroquisPdf.value--
    await generarVistaPreviaPdf()
  }
}

function imprimirCedulaPdf() {
  const win = window.open('', '_blank')
  if (win) {
    win.document.write(htmlReportePdf.value)
    win.document.close()
    win.focus()
    setTimeout(() => {
      win.print()
    }, 400)
  }
}

function formatearNumero(val: number | null | undefined): string {
  if (val === null || val === undefined || isNaN(val)) return '0.00'
  return Number(val).toLocaleString('es-MX', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })
}
</script>

<style scoped>
.georreferenciacion-tab {
  font-family: inherit;
}

.georreferenciacion-tab--fullscreen {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
}

.geo-screen-header__acciones,
.geo-lote-select {
  display: flex;
  align-items: center;
  min-width: 0;
  gap: 8px;
}

.geo-screen-header__acciones {
  flex: none;
  gap: 12px;
}

.geo-lote-select {
  width: clamp(10.625rem, 18vw, 15rem);
  min-height: 30px;
  padding: 2px 9px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.1);
  font-size: 0.75rem;
}

.geo-lote-select__campo {
  position: relative;
  flex: 1;
  min-width: 0;
}

.geo-lote-select select {
  display: block;
  width: 100%;
  min-width: 0;
  border: 0;
  appearance: none;
  padding: 2px 18px 2px 0;
  overflow: hidden;
  color: inherit;
  background: transparent;
  font: inherit;
  font-weight: 600;
  text-overflow: ellipsis;
  cursor: pointer;
}

.geo-lote-select__campo .v-icon {
  position: absolute;
  inset: 50% 0 auto auto;
  transform: translateY(-50%);
  pointer-events: none;
}

.geo-lote-select option {
  color: rgb(var(--v-theme-on-surface));
  background: rgb(var(--v-theme-surface));
}

.geo-screen-header__agregar.v-btn,
.geo-screen-header__salir.v-btn {
  height: 32px;
  border-radius: 6px;
}

.geo-screen-header__agregar.v-btn {
  padding-inline: 10px;
  border-color: rgba(255, 255, 255, 0.16);
  background: rgba(255, 255, 255, 0.1);
  font-size: 0.75rem;
}

.geo-screen-header__agregar :deep(.v-btn__content) {
  gap: 6px;
}

.geo-screen-header__salir.v-btn {
  width: 32px;
}

.geo-screen-header__separador {
  width: 1px;
  height: 20px;
  background: rgba(255, 255, 255, 0.2);
}

.georreferenciacion-tab--fullscreen .geo-workspace,
.georreferenciacion-tab--fullscreen .geo-workspace__row,
.georreferenciacion-tab--fullscreen .geo-workspace__mapa,
.geo-map-card--fullscreen {
  display: flex;
  flex-direction: column;
  flex: 1 1 0;
  min-height: 0;
}

.georreferenciacion-tab--fullscreen .geo-workspace__row {
  margin: 0;
  flex-wrap: nowrap;
}

.georreferenciacion-tab--fullscreen .geo-workspace__mapa {
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
  padding: 0;
}

.geo-toolbar,
.geo-toolbar__actions,
.geo-secondary-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.geo-toolbar {
  padding: 8px 12px;
}

.geo-toolbar__lotes {
  display: flex;
  flex: 1 1 13rem;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.geo-save-hint {
  flex-basis: 100%;
  margin: 0;
}

.geo-fullscreen.v-btn {
  min-width: 36px;
  padding-inline: 8px;
}

.geo-lotes {
  display: flex;
  flex: 1 1 12rem;
  min-width: 0;
  gap: 6px;
  overflow-x: auto;
  padding-block: 3px;
}

.geo-lotes .v-chip {
  flex: none;
}

.geo-secondary-actions {
  flex-basis: 100%;
}

.geo-map {
  --predio-map-height: clamp(25rem, 58dvh, 39rem);
}

.georreferenciacion-tab:not(.georreferenciacion-tab--fullscreen) .geo-map-card {
  display: flex;
  height: 100%;
  border-radius: 10px;
}

.geo-map-card:not(.geo-map-card--fullscreen) .geo-map {
  display: flex;
  flex: 1;
  min-width: 0;
}

.geo-map--fullscreen {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  min-height: 0;
}

.geo-map-card--fullscreen.v-card {
  z-index: 1;
  padding: 0 !important;
  border: 0;
  border-radius: 0;
  overflow: clip;
}

.geo-map__placeholder {
  height: var(--predio-map-height);
}

.geo-map--fullscreen .geo-map__placeholder {
  height: 100%;
}

.geo-map-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
  padding: 10px 12px;
}

.geo-map-footer__summary {
  display: flex;
  align-items: baseline;
  gap: 6px;
  flex: 1 1 14rem;
  min-width: 0;
  overflow-wrap: anywhere;
  font-size: 0.75rem;
  line-height: 1.25;
}

.geo-map-footer__summary span[role='status'] {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  margin-inline-start: 4px;
}

.georreferenciacion-tab--fullscreen .geo-map-footer.v-card {
  z-index: 2;
  margin: 0 !important;
  padding: 6px 10px;
  padding-block-end: max(10px, env(safe-area-inset-bottom));
  gap: 5px 12px;
  border-width: 1px 0 0;
  border-radius: 0;
}

.georreferenciacion-tab--fullscreen .geo-secondary-actions {
  flex-basis: auto;
  gap: 5px;
}

.geo-panel-acciones {
  margin-block-start: auto;
}

.geo-map-footer--panel.v-card {
  padding: 10px;
  border-width: 1px 0 0;
  border-radius: 0;
  background: rgba(var(--v-theme-primary), 0.035);
}

.geo-map-footer--panel .geo-secondary-actions {
  display: flex;
}

.geo-map-footer--panel .geo-guardar-predio {
  width: 100%;
}

.geo-map-footer--panel .v-btn {
  height: auto;
  min-height: 34px;
  padding: 4px 6px;
}

.geo-map-footer--panel :deep(.v-btn__content) {
  white-space: normal;
  line-height: 1.2;
}

.geo-details {
  min-height: 0;
}

.geo-details-column[hidden],
.geo-details-floating[hidden] {
  display: none;
}

.geo-map-overlay {
  position: absolute;
  z-index: 2;
  inset-block: var(--geo-panel-top, 8px) var(--geo-panel-bottom, 8px);
  inset-inline-end: 12px;
  width: min(390px, calc(100% - 24px));
  container: geo-panel / size;
  display: flex;
  align-items: flex-start;
  pointer-events: none;
}

.geo-details-panel {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: 10px;
  background: rgb(var(--v-theme-surface));
}

.geo-details-column .geo-details-panel:not(.geo-details-floating) {
  height: 100%;
}

.geo-details-floating {
  width: 100%;
  max-height: 100%;
  background: rgba(var(--v-theme-surface), 0.95);
  backdrop-filter: blur(10px);
  box-shadow: 0 6px 24px rgb(0 0 0 / 0.18);
  pointer-events: auto;
}

.geo-details-panel__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 34px;
  gap: 8px;
  padding: 4px 10px;
  border-block-end: 1px solid var(--color-border);
}

.geo-titulo :deep(.tab-header__actions),
.geo-acciones-cabecera {
  margin-inline-start: auto;
}

.geo-details-panel:not(.geo-details-floating) .geo-details-panel__header,
.geo-acciones-cabecera {
  flex-wrap: wrap;
}

.geo-acciones-cabecera {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
}

.geo-detail-tabs {
  border-block-end: 1px solid var(--color-border);
}

.geo-detail-tabs :deep(.v-tab) {
  flex: 1 0 auto;
  min-width: 0;
  padding-inline: 8px;
  font-size: 0.75rem;
  letter-spacing: 0;
  text-transform: none;
}

.geo-main-fields.v-card {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
  gap: 10px;
}

.geo-main-fields__wide {
  grid-column: 1 / -1;
}

.geo-main-fields__item,
.geo-main-fields__wide {
  margin-block-end: 0 !important;
}

.geo-details-panel:not(.geo-details-floating) .geo-main-fields {
  grid-template-columns: minmax(0, 1fr);
}

.geo-area-calculada {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px;
  border: 1px solid rgba(var(--v-theme-primary), 0.2);
  border-radius: 8px;
  color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), 0.075);
}

.geo-area-calculada__valor {
  font-size: 1.35rem;
  line-height: 1.25;
}

.geo-details > .escritura-tab-card {
  padding: 10px !important;
  border: 0;
  border-radius: 0;
  background-color: transparent !important;
}

@container geo-panel (max-height: 235px) {
  .geo-details > .escritura-tab-card {
    padding: 6px 8px !important;
  }

  .geo-details-floating .geo-main-fields.v-card {
    gap: 6px;
  }

  .geo-details-floating .geo-main-fields > h3 {
    display: none !important;
  }
}

@media (max-width: 760px) {
  .georreferenciacion-tab--fullscreen .geo-icono-movil :deep(.v-btn__content > span) {
    display: none;
  }

  .georreferenciacion-tab--fullscreen .geo-icono-movil :deep(.v-btn__prepend) {
    margin-inline: 0;
  }

  .georreferenciacion-tab--fullscreen .geo-icono-movil.v-btn {
    min-width: 32px;
    padding-inline: 6px;
  }
}

@media (max-width: 599px) {
  .geo-map:not(.geo-map--fullscreen) {
    --predio-map-height: clamp(16rem, 42dvh, 23rem);
  }

  .geo-lote-select__etiqueta,
  .geo-screen-header__agregar :deep(.v-btn__content > span) {
    display: none;
  }

  .geo-screen-header__acciones {
    gap: 4px;
  }

  .geo-lote-select {
    width: clamp(5.5rem, 27vw, 9rem);
    padding-inline: 5px;
  }

  .geo-screen-header__agregar.v-btn {
    min-width: 32px;
    padding-inline: 0;
  }

  .geo-map-overlay {
    inset-inline-end: 8px;
    width: calc(100% - 16px);
  }

  .georreferenciacion-tab--fullscreen .geo-secondary-actions {
    margin-inline-start: auto;
  }
}

.cursor-pointer {
  cursor: pointer;
}
</style>

<template>
  <div class="predio-mapa-wrapper position-relative" :class="fullscreen ? 'predio-mapa-wrapper--fullscreen' : 'predio-mapa-wrapper--embedded'">
    <!-- Barra superior de búsqueda y controles de mapa -->
    <div class="map-controls-bar">
      <div class="map-navigation">
        <!-- Buscador de ubicación -->
        <v-text-field
          v-model="busquedaTexto"
          placeholder="Buscar calle, municipio o código postal"
          aria-label="Buscar ubicación del predio"
          prepend-inner-icon="mdi-magnify"
          density="compact"
          variant="outlined"
          hide-details
          class="map-search"
          :loading="buscando"
          @keyup.enter="buscarUbicacion"
        >
          <template #append-inner>
            <v-btn
              size="x-small"
              color="primary"
              variant="text"
              class="font-weight-bold text-capitalize"
              :disabled="!busquedaTexto.trim() || buscando"
              @click="buscarUbicacion"
            >
              Buscar
            </v-btn>
          </template>
        </v-text-field>

        <div class="map-tools">
          <!-- Botón GPS: Ubicación actual del dispositivo -->
          <v-btn
            icon
            size="small"
            variant="tonal"
            color="primary"
            title="Centrar en mi ubicación actual"
            aria-label="Centrar en mi ubicación actual"
            :loading="obteniendoUbicacion"
            @click="obtenerUbicacionDispositivo()"
          >
            <v-icon icon="mdi-crosshairs-gps" size="18" />
          </v-btn>
          <!-- Botón Centrar en el Predio trazado -->
          <v-btn
            v-if="!dibujando && vertices.length >= 3"
            icon
            size="small"
            variant="tonal"
            color="primary"
            title="Centrar mapa en el lote/predio"
            aria-label="Centrar mapa en el predio"
            @click="centrarEnPredio"
          >
            <v-icon icon="mdi-crosshairs" size="18" />
          </v-btn>

        </div>

        <!-- Selector de Capa (Calles / Satélite) -->
        <v-btn-toggle v-model="capaActiva" mandatory density="compact" color="primary" class="map-layer-toggle" aria-label="Capa del mapa">
          <v-btn value="calles" size="small" aria-label="Calles" :aria-pressed="capaActiva === 'calles'" title="Calles">
            <v-icon icon="mdi-map" size="16" />
            <span class="map-layer-label">Calles</span>
          </v-btn>
          <v-btn value="satelite" size="small" aria-label="Satélite" :aria-pressed="capaActiva === 'satelite'" title="Satélite">
            <v-icon icon="mdi-satellite-variant" size="16" />
            <span class="map-layer-label">Satélite</span>
          </v-btn>
        </v-btn-toggle>
      </div>

      <div class="map-tools map-drawing-tools" role="group" aria-label="Herramientas del polígono">
        <v-btn
          v-if="editable"
          ref="botonDibujo"
          :color="dibujando && !fullscreen ? 'success' : 'primary'"
          variant="flat"
          size="small"
          :prepend-icon="dibujando ? 'mdi-check' : 'mdi-vector-polygon'"
          class="text-none mapa-accion-dibujo"
          :aria-label="dibujando ? `Cerrar polígono (${vertices.length})` : 'Dibujar polígono'"
          :disabled="dibujando ? vertices.length < 3 : vertices.length > 0"
          @click="dibujando ? finalizarDibujo() : iniciarDibujo()"
        >
          <span>{{ dibujando ? `Cerrar polígono (${vertices.length})` : 'Dibujar polígono' }}</span>
          <span aria-hidden="true">{{ dibujando ? `Cerrar (${vertices.length})` : 'Dibujar' }}</span>
        </v-btn>
        <v-btn
          v-if="dibujando"
          variant="outlined"
          size="small"
          prepend-icon="mdi-close"
          class="text-none"
          aria-label="Cancelar trazado"
          @click="cancelarDibujo"
        >
          Cancelar
        </v-btn>
        <v-btn
          v-if="!dibujando"
          :variant="midiendo ? 'tonal' : 'text'"
          :color="!fullscreen || midiendo ? 'primary' : undefined"
          size="small"
          prepend-icon="mdi-ruler"
          class="text-none mapa-accion-secundaria"
          aria-label="Medir distancia"
          title="Medir distancia"
          :aria-pressed="midiendo"
          @click="alternarMedicion"
        >
          <span>Medir distancia</span>
        </v-btn>
        <span v-if="fullscreen && editable && !dibujando" class="map-tool-divider" aria-hidden="true" />
        <v-btn
          v-if="editable && !dibujando"
          color="error"
          variant="text"
          size="small"
          :prepend-icon="fullscreen ? 'mdi-trash-can-outline' : 'mdi-eraser'"
          class="text-none mapa-accion-secundaria"
          aria-label="Limpiar trazo"
          title="Limpiar trazo"
          :disabled="!vertices.length"
          @click="limpiarTrazo"
        >
          <span>Limpiar trazo</span>
        </v-btn>
        <span v-if="!fullscreen && !dibujando && vertices.length >= 3" class="map-vertex-count text-caption">
          {{ cantidadVertices }} vértices delimitados
        </span>
      </div>
    </div>

    <div v-if="midiendo || avisoUbicacion" class="map-status text-caption text-medium-emphasis mb-2"
      role="status" :aria-live="puntoMedicion ? 'off' : 'polite'"
    >
      {{ midiendo ? textoMedicion : avisoUbicacion }}
    </div>

    <!-- Menú desplegable con resultados de búsqueda -->
    <v-card
      v-if="resultadosBusqueda.length > 0"
      class="resultados-busqueda-card position-absolute elevation-4 rounded-lg"
    >
      <v-list density="compact">
        <v-list-item
          v-for="(r, idx) in resultadosBusqueda"
          :key="idx"
          link
          @click="seleccionarResultado(r)"
        >
          <template #prepend>
            <v-icon icon="mdi-map-marker-outline" color="primary" size="18" class="mr-2" />
          </template>
          <v-list-item-title class="text-caption font-weight-medium text-grey-darken-3">
            {{ r.display_name }}
          </v-list-item-title>
        </v-list-item>
      </v-list>
    </v-card>

    <!-- Contenedor del Mapa Leaflet -->
    <div class="map-viewport">
      <div
        ref="mapContainer"
        class="mapa-leaflet-canvas rounded-lg border border-grey-lighten-2 shadow-xs position-relative"
        :class="{ 'mapa-leaflet-canvas--dibujando': dibujando, 'mapa-leaflet-canvas--midiendo': midiendo }"
        @pointerdown="iniciarMedicionConPuntero"
        @pointermove="moverMedicionConPuntero"
        @pointerup="finalizarMedicionConPuntero"
        @pointercancel="cancelarMedicionConPuntero"
        @lostpointercapture="cancelarMedicionConPuntero"
      >
        <div
          v-if="dibujando"
          class="map-drawing-hint position-absolute bg-primary text-white text-caption rounded-lg"
          role="status"
        >
          <v-icon icon="mdi-pencil-outline" size="16" class="mr-1.5" />
          {{ vertices.length >= 3 ? 'Pulsa el primer punto para cerrar el polígono' : 'Marca al menos 3 vértices en el mapa' }}
        </div>
      </div>
      <slot name="overlay" />
    </div>

    <div class="map-caption text-caption text-medium-emphasis mt-1 px-1">
      <div>
        <span v-if="vertices.length >= 3 && !dibujando">
          <strong v-if="fullscreen" class="text-primary">{{ cantidadVertices }} vértices delimitados</strong>
          <template v-if="puedeArrastrarVertices">{{ fullscreen ? ' · ' : '' }}Arrastra los vértices para ajustar el trazo</template>
        </span>
        <span v-else-if="dibujando">
          {{ vertices.length }} vértices colocados · Arrastra un punto para ajustar su posición.
        </span>
        <span v-else-if="editable">Selecciona «Dibujar polígono» para comenzar.</span>
        <span v-else>Sin polígono trazado.</span>
      </div>
      <div class="font-size-xs text-grey">OpenStreetMap &copy; Esri World Imagery</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import type { PredioItem, ResultadoBusquedaGeografica } from '~/types/predios'
import { calcularDistanciaMetros } from '~/utils/geometriaUtils'

const props = withDefaults(
  defineProps<{
    modelValue?: [number, number][] // Anillo exterior: [[lng, lat], [lng, lat], ...]
    predios?: PredioItem[]
    predioActivoId?: string | null
    seleccionMapa?: number
    editable?: boolean
    fullscreen?: boolean
  }>(),
  {
    modelValue: () => [],
    predios: () => [],
    predioActivoId: null,
    seleccionMapa: 0,
    editable: true,
    fullscreen: false
  }
)

const emit = defineEmits<{
  'update:modelValue': [coords: [number, number][]]
  change: [coords: [number, number][]]
  'inicio-dibujo': []
  'cancelar-dibujo': []
}>()

const mapContainer = ref<HTMLElement | null>(null)
const botonDibujo = ref<{ $el: HTMLButtonElement } | null>(null)
let mapInstance: any = null
let L: any = null
let mapResizeObserver: ResizeObserver | undefined

let layerCalles: any = null
let layerSatelite: any = null

let polygonLayer: any = null
let tempPolylineLayer: any = null
let markerLayers: any[] = []
let otrosPrediosLayers: any[] = []

const capaActiva = ref<'calles' | 'satelite'>('calles')
const busquedaTexto = ref('')
const buscando = ref(false)
const resultadosBusqueda = ref<ResultadoBusquedaGeografica[]>([])

const dibujando = ref(false)
const midiendo = ref(false)
const puedeArrastrarVertices = computed(() => props.editable && !midiendo.value)
const distanciaMedida = ref<number | null>(null)
const puntoMedicion = ref<[number, number] | null>(null)
const formatoDistancia = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 2 })
const textoMedicion = computed(() => {
  if (distanciaMedida.value !== null) return `Distancia: ${formatoDistancia.format(distanciaMedida.value)} m`
  if (puntoMedicion.value) return 'Mueve el puntero o toca el punto final.'
  return 'Arrastra entre dos puntos o márcalos con clics.'
})
let gestoMedicion: { id: number; inicio: boolean; x: number; y: number; arrastro: boolean } | null = null
let lineaMedicion: import('leaflet').Polyline | null = null
let etiquetaMedicion: import('leaflet').Tooltip | null = null
let centradoInicialVigente = true
const avisoUbicacion = ref('')
// Vértices locales: [[lng, lat], ...]
const vertices = ref<[number, number][]>([])
const cantidadVertices = computed(() => vertices.value.length - Number(anilloCerrado(vertices.value)))
const obteniendoUbicacion = ref(false)

// Coordenadas por defecto (Centro de México)
const CENTRO_DEFAULT: [number, number] = [19.432608, -99.133209] // CDMX [lat, lng]

function obtenerUbicacionDispositivo(inicial = false) {
  if (obteniendoUbicacion.value) return
  avisoUbicacion.value = ''
  if (!navigator.geolocation) {
    avisoUbicacion.value = 'La ubicación del dispositivo no está disponible. Puedes buscar una dirección.'
    return
  }

  obteniendoUbicacion.value = true
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      obteniendoUbicacion.value = false
      if (!mapInstance || (inicial && (!centradoInicialVigente || vertices.value.length || dibujando.value || midiendo.value))) return
      mapInstance.setView([coords.latitude, coords.longitude], 16)
    },
    () => {
      obteniendoUbicacion.value = false
      if (!inicial || (centradoInicialVigente && !vertices.value.length)) {
        avisoUbicacion.value = 'Ubicación no disponible. Usa el GPS o busca una dirección.'
      }
    },
    { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 },
  )
}

onMounted(async () => {
  if (typeof window === 'undefined') return

  try {
    L = await import('leaflet')
    await import('leaflet/dist/leaflet.css')

    // Corregir rutas de iconos por defecto de Leaflet
    delete (L.Icon.Default.prototype as any)._getIconUrl
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
      iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
      shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png'
    })

    inicializarMapa()
  } catch (err) {
    console.warn('No se pudo inicializar Leaflet en este entorno:', err)
  }
})

onBeforeUnmount(() => {
  mapResizeObserver?.disconnect()
  if (mapInstance) {
    mapInstance.remove()
    mapInstance = null
  }
})

function inicializarMapa() {
  if (!mapContainer.value || !L) return

  layerCalles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors',
    crossOrigin: true
  })

  layerSatelite = L.tileLayer(
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    {
      maxZoom: 19,
      attribution: 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community',
      crossOrigin: true
    }
  )

  mapInstance = L.map(mapContainer.value, {
    center: CENTRO_DEFAULT,
    zoom: 15,
    layers: [layerCalles],
    zoomControl: false,
    trackResize: typeof ResizeObserver === 'undefined',
    attributionControl: false
  })

  L.control.zoom({ position: 'bottomright', zoomInTitle: 'Acercar', zoomOutTitle: 'Alejar' }).addTo(mapInstance)
  mapInstance.on('dragstart zoomstart', () => { centradoInicialVigente = false })
  mapInstance.on('click', (e: import('leaflet').LeafletMouseEvent) => {
    if (!dibujando.value || !props.editable) return
    const lng = Math.round(e.latlng.lng * 1000000) / 1000000
    const lat = Math.round(e.latlng.lat * 1000000) / 1000000
    agregarVertice([lng, lat])
  })

  sincronizarModelo()
  renderizarOtrosPredios()
  if (!vertices.value.length) obtenerUbicacionDispositivo(true)

  if (typeof ResizeObserver !== 'undefined') {
    mapResizeObserver = new ResizeObserver(([entry]) => {
      if (entry?.contentRect.width && entry.contentRect.height) {
        mapInstance?.invalidateSize({ pan: props.fullscreen, debounceMoveend: true })
      }
    })
    mapResizeObserver.observe(mapContainer.value)
  }
}

// Cambiar entre capa calles y satélite
watch(capaActiva, (nuevaCapa) => {
  if (!mapInstance || !layerCalles || !layerSatelite) return
  if (nuevaCapa === 'satelite') {
    mapInstance.removeLayer(layerCalles)
    mapInstance.addLayer(layerSatelite)
  } else {
    mapInstance.removeLayer(layerSatelite)
    mapInstance.addLayer(layerCalles)
  }
})

watch(
  [() => props.modelValue, () => props.predioActivoId, () => props.seleccionMapa],
  ([nuevasCoords, id, seleccion], [, idAnterior, seleccionAnterior]) => {
    if (id !== idAnterior || seleccion !== seleccionAnterior) {
      dibujando.value = false
      if (midiendo.value) alternarMedicion()
      centradoInicialVigente = false
      mapInstance?.stop()
    } else if (dibujando.value || (nuevasCoords.length === vertices.value.length &&
        nuevasCoords.every(([lng, lat], i) => lng === vertices.value[i]?.[0] && lat === vertices.value[i]?.[1]))) {
      return
    }
    sincronizarModelo()
  },
  { deep: true }
)

watch(puedeArrastrarVertices, (habilitado) => {
  for (const marker of markerLayers) {
    if (habilitado) marker.dragging?.enable()
    else marker.dragging?.disable()
  }
})

// Sincronizar otros predios de la escritura
watch(
  [() => props.predios, () => props.predioActivoId],
  () => {
    renderizarOtrosPredios()
  },
  { deep: true }
)

function sincronizarModelo() {
  vertices.value = props.modelValue.length >= 3 ? [...props.modelValue] : []
  if (vertices.value.length) {
    dibujarPoligonoFinal(vertices.value)
    centrarEnPredio()
  } else {
    limpiarCapasDibujo()
  }
}

function iniciarDibujo() {
  if (midiendo.value) alternarMedicion()
  centradoInicialVigente = false
  dibujando.value = true
  limpiarCapasDibujo()
  vertices.value = []
  emit('inicio-dibujo')
}

function agregarVertice(coord: [number, number]) {
  vertices.value.push(coord)
  actualizarCapaTemporal()
}

function actualizarCapaTemporal() {
  if (!mapInstance || !L) return

  if (tempPolylineLayer) {
    mapInstance.removeLayer(tempPolylineLayer)
    tempPolylineLayer = null
  }

  markerLayers.forEach((m) => mapInstance.removeLayer(m))
  markerLayers = []

  const latlngs = vertices.value.map(([lng, lat]) => [lat, lng])

  if (latlngs.length > 1) {
    tempPolylineLayer = L.polyline(latlngs, {
      color: '#1B3A5F',
      weight: 3,
      dashArray: '5, 5'
    }).addTo(mapInstance)
  }

  const vertexDrawingIcon = L.divIcon({
    className: 'vertex-marker-icon',
    html: '<div class="vertex-drawing-point"></div>',
    iconSize: [16, 16],
    iconAnchor: [8, 8]
  })
  const vertexClosingIcon = vertices.value.length >= 3 ? L.divIcon({
    className: 'vertex-marker-icon vertex-marker-icon--cierre',
    html: '<div class="vertex-drawing-point"></div>',
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  }) : null

  vertices.value.forEach((coord, idx) => {
    const [lng, lat] = coord
    const iconoCierre = idx === 0 ? vertexClosingIcon : null
    const marker = L.marker([lat, lng], {
      draggable: props.editable,
      icon: iconoCierre ?? vertexDrawingIcon,
      keyboard: Boolean(iconoCierre),
      title: iconoCierre ? 'Cerrar polígono' : undefined,
      zIndexOffset: iconoCierre ? 1000 : 0,
    }).addTo(mapInstance)

    marker.on('click', (e: import('leaflet').LeafletMouseEvent) => {
      L.DomEvent.stopPropagation(e)
      if (iconoCierre && dibujando.value) finalizarDibujo()
    })

    // Actualizar coordenadas en tiempo real al arrastrar el vértice
    marker.on('drag', (e: any) => {
      const newLatLng = e.latlng
      const newLng = Math.round(newLatLng.lng * 1000000) / 1000000
      const newLat = Math.round(newLatLng.lat * 1000000) / 1000000

      vertices.value[idx] = [newLng, newLat]

      if (tempPolylineLayer) {
        tempPolylineLayer.setLatLngs(vertices.value.map(([g, t]) => [t, g]))
      }
    })

    markerLayers.push(marker)
  })
}

function anilloCerrado(coords: [number, number][]): boolean {
  const primero = coords[0]
  const ultimo = coords[coords.length - 1]
  return coords.length > 3 && primero[0] === ultimo[0] && primero[1] === ultimo[1]
}

function finalizarDibujo() {
  if (vertices.value.length < 3) return
  dibujando.value = false

  // Cerrar polígono asegurando que el último punto cierre con el primero
  const coords = [...vertices.value]
  if (!anilloCerrado(coords)) {
    coords.push([...coords[0]])
  }

  vertices.value = [...coords]
  dibujarPoligonoFinal(vertices.value)
  if (!props.fullscreen) centrarEnPredio()

  emit('update:modelValue', coords)
  emit('change', coords)
}

function cancelarDibujo() {
  dibujando.value = false
  vertices.value = []
  limpiarCapasDibujo()
  emit('cancelar-dibujo')
  nextTick(() => botonDibujo.value?.$el.focus({ preventScroll: true }))
}

function limpiarTrazo() {
  if (midiendo.value) alternarMedicion()
  dibujando.value = false
  vertices.value = []
  limpiarCapasDibujo()
  emit('update:modelValue', [])
  emit('change', [])
}

function limpiarCapasDibujo() {
  if (!mapInstance) return

  if (polygonLayer) {
    mapInstance.removeLayer(polygonLayer)
    polygonLayer = null
  }

  if (tempPolylineLayer) {
    mapInstance.removeLayer(tempPolylineLayer)
    tempPolylineLayer = null
  }

  markerLayers.forEach((m) => mapInstance.removeLayer(m))
  markerLayers = []
}

function dibujarPoligonoFinal(coords: [number, number][]) {
  if (!mapInstance || !L || coords.length < 3) return

  limpiarCapasDibujo()

  const latlngs = coords.map(([lng, lat]) => [lat, lng])

  polygonLayer = L.polygon(latlngs, {
    color: '#1B3A5F',
    weight: 3,
    fillColor: '#A9762E',
    fillOpacity: 0.35
  }).addTo(mapInstance)

  // Marcadores para editar cada vértice (excepto el duplicado de cierre si existe)
  const esCerrado = anilloCerrado(coords)
  const n = esCerrado ? coords.length - 1 : coords.length

  const finalVertexIcon = L.divIcon({
    className: 'vertex-marker-icon',
    html: '<div class="vertex-final-point"></div>',
    iconSize: [16, 16],
    iconAnchor: [8, 8]
  })

  for (let i = 0; i < n; i++) {
    const [lng, lat] = coords[i]
    const marker = L.marker([lat, lng], {
      draggable: puedeArrastrarVertices.value,
      icon: finalVertexIcon
    }).addTo(mapInstance)

    marker.on('click', (e: any) => {
      L.DomEvent.stopPropagation(e)
    })

    marker.on('drag', (e: any) => {
      const newLatLng = e.latlng
      const newLng = Math.round(newLatLng.lng * 1000000) / 1000000
      const newLat = Math.round(newLatLng.lat * 1000000) / 1000000

      vertices.value[i] = [newLng, newLat]

      // Si es el primer vértice y el polígono es cerrado, sincronizar el último de cierre
      if (i === 0 && esCerrado) {
        vertices.value[vertices.value.length - 1] = [newLng, newLat]
      }

      polygonLayer.setLatLngs(vertices.value.map(([g, t]) => [t, g]))
    })

    marker.on('dragend', () => {
      emit('update:modelValue', [...vertices.value])
      emit('change', [...vertices.value])
    })

    markerLayers.push(marker)
  }
}

function alternarMedicion() {
  midiendo.value = !midiendo.value
  centradoInicialVigente = false
  if (midiendo.value) mapInstance?.dragging?.disable()
  else mapInstance?.dragging?.enable()
  reiniciarMedicion()
}

function reiniciarMedicion() {
  const id = gestoMedicion?.id
  gestoMedicion = null
  if (id !== undefined && mapContainer.value?.hasPointerCapture?.(id)) {
    mapContainer.value.releasePointerCapture(id)
  }
  puntoMedicion.value = null
  distanciaMedida.value = null
  lineaMedicion?.remove()
  lineaMedicion = null
  etiquetaMedicion?.remove()
  etiquetaMedicion = null
}

function iniciarMedicionConPuntero(evento: PointerEvent) {
  if (!midiendo.value || !mapInstance || !evento.isPrimary || evento.button !== 0 || gestoMedicion ||
      (evento.target as Element).closest('.leaflet-control')) return

  const inicio = puntoMedicion.value === null
  if (inicio) {
    reiniciarMedicion()
    const { lat, lng } = mapInstance.mouseEventToLatLng(evento)
    puntoMedicion.value = [lng, lat]
  }
  gestoMedicion = { id: evento.pointerId, inicio, x: evento.clientX, y: evento.clientY, arrastro: false }
  mapContainer.value?.setPointerCapture?.(evento.pointerId)
}

function moverMedicionConPuntero(evento: PointerEvent) {
  if (!puntoMedicion.value || !evento.isPrimary) return
  if (gestoMedicion) {
    if (gestoMedicion.id !== evento.pointerId) return
    gestoMedicion.arrastro ||= Math.hypot(evento.clientX - gestoMedicion.x, evento.clientY - gestoMedicion.y) >= 4
    if (gestoMedicion.inicio && !gestoMedicion.arrastro) return
  }
  actualizarMedicion(evento)
}

function finalizarMedicionConPuntero(evento: PointerEvent) {
  if (gestoMedicion?.id !== evento.pointerId) return
  const { inicio, arrastro, x, y } = gestoMedicion
  gestoMedicion = null
  if (inicio && !arrastro && Math.hypot(evento.clientX - x, evento.clientY - y) < 4) return

  actualizarMedicion(evento)
  puntoMedicion.value = null
}

function cancelarMedicionConPuntero(evento: PointerEvent) {
  if (gestoMedicion?.id === evento.pointerId) reiniciarMedicion()
}

function actualizarMedicion(evento: PointerEvent) {
  if (!puntoMedicion.value || !mapInstance || !L) return

  const [lngInicial, latInicial] = puntoMedicion.value
  const { lat, lng } = mapInstance.mouseEventToLatLng(evento)
  const extremos: [number, number][] = [[latInicial, lngInicial], [lat, lng]]
  const distancia = calcularDistanciaMetros(puntoMedicion.value, [lng, lat])
  distanciaMedida.value = distancia

  if (lineaMedicion) lineaMedicion.setLatLngs(extremos)
  else lineaMedicion = L.polyline(extremos, { color: '#1B3A5F', weight: 3, dashArray: '5 5', interactive: false }).addTo(mapInstance)

  etiquetaMedicion ??= L.tooltip({ className: 'mapa-medida-etiqueta', direction: 'top', offset: [0, -10], opacity: 1 })
  etiquetaMedicion?.setLatLng([lat, lng]).setContent(`${formatoDistancia.format(distancia)} m`).addTo(mapInstance)
}

function centrarEnPredio() {
  if (polygonLayer && mapInstance) {
    try {
      mapInstance.fitBounds(polygonLayer.getBounds(), { padding: [50, 50], maxZoom: 17 })
    } catch {
      // Si bounds es singular, ignorar
    }
  }
}

// Renderizar polígonos de otros predios de la misma escritura
function renderizarOtrosPredios() {
  if (!mapInstance || !L) return

  otrosPrediosLayers.forEach((l) => mapInstance.removeLayer(l))
  otrosPrediosLayers = []

  const otros = props.predios.filter((p) => p.id && p.id !== props.predioActivoId && p.geometria?.coordinates?.[0]?.length >= 3)

  otros.forEach((p) => {
    const ring = p.geometria.coordinates[0]
    const latlngs = ring.map(([lng, lat]) => [lat, lng])

    const poly = L.polygon(latlngs, {
      color: '#757575',
      weight: 2,
      dashArray: '4, 4',
      fillColor: '#9e9e9e',
      fillOpacity: 0.2
    }).addTo(mapInstance)

    poly.bindTooltip(p.etiqueta, { permanent: false, direction: 'center' })
    otrosPrediosLayers.push(poly)
  })
}

// Buscador Geográfico mediante Nominatim OSM
async function buscarUbicacion() {
  const query = busquedaTexto.value.trim()
  if (!query) return

  buscando.value = true
  resultadosBusqueda.value = []

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&countrycodes=mx&limit=5`
    )
    if (!res.ok) throw new Error('Error al consultar Nominatim')
    const data = await res.json()
    resultadosBusqueda.value = data.map((item: any) => ({
      display_name: item.display_name,
      lat: parseFloat(item.lat),
      lon: parseFloat(item.lon)
    }))
  } catch (err) {
    console.warn('Error en geocodificación:', err)
  } finally {
    buscando.value = false
  }
}

function seleccionarResultado(r: ResultadoBusquedaGeografica) {
  centradoInicialVigente = false
  resultadosBusqueda.value = []
  busquedaTexto.value = r.display_name

  if (mapInstance) {
    mapInstance.setView([r.lat, r.lon], 17)
  }
}

function esperarCargaTiles(): Promise<void> {
  return new Promise<void>((resolve) => {
    if (!mapInstance) return resolve()

    let resuelto = false
    const terminar = () => {
      if (!resuelto) {
        resuelto = true
        resolve()
      }
    }

    const capa = capaActiva.value === 'satelite' ? layerSatelite : layerCalles
    if (capa) {
      if (typeof capa.isLoading === 'function' && !capa.isLoading()) {
        setTimeout(terminar, 100)
        return
      }

      if (typeof capa.once === 'function') {
        capa.once('load', () => {
          setTimeout(terminar, 80)
        })
      }
    }

    // Timeout máximo de seguridad
    setTimeout(terminar, 600)
  })
}

// Proporción fija para que el croquis impreso conserve detalle aunque el mapa ocupe una pantalla ancha.
const PROPORCION_CROQUIS = 1.5
const MARGEN_CROQUIS = 48

function dimensionesCroquis() {
  const ancho = mapContainer.value?.clientWidth || 800
  const alto = mapContainer.value?.clientHeight || 480
  const width = Math.min(ancho, Math.round(alto * PROPORCION_CROQUIS))
  const height = Math.min(alto, Math.round(ancho / PROPORCION_CROQUIS))
  return { ancho, alto, width, height }
}

function obtenerZoomCroquis() {
  if (!mapInstance) return null

  const minimo = mapInstance.getMinZoom()
  const maximoCapa = mapInstance.getMaxZoom()
  const limites = polygonLayer?.getBounds()
  if (!limites?.isValid()) {
    return { minimo, maximo: maximoCapa, inicial: mapInstance.getZoom() }
  }

  const { ancho, alto, width, height } = dimensionesCroquis()
  const margen = Math.min(MARGEN_CROQUIS, width - 1, height - 1)
  const encuadre = mapInstance.getBoundsZoom(limites, false, [
    ancho - width + margen,
    alto - height + margen,
  ])
  const maximo = Math.min(maximoCapa, encuadre)
  return { minimo, maximo, inicial: maximo }
}

async function capturarMapaBase64(configZoom?: number): Promise<string | null> {
  const contenedor = mapContainer.value
  const mapa = mapInstance
  const rango = obtenerZoomCroquis()
  if (!contenedor || !mapa || !rango) return null

  const { ancho, alto, width, height } = dimensionesCroquis()
  const offsetX = (ancho - width) / 2
  const offsetY = (alto - height) / 2
  const centroAnterior = mapa.getCenter()
  const zoomAnterior = mapa.getZoom()
  const limites = polygonLayer?.getBounds()
  const centro = limites?.isValid() ? limites.getCenter() : centroAnterior
  const zoom = Math.max(rango.minimo, Math.min(configZoom ?? rango.inicial, rango.maximo))
  const cambioVista = zoom !== zoomAnterior || !centro.equals(centroAnterior)
  const predioId = props.predioActivoId
  const seleccion = props.seleccionMapa

  try {
    if (cambioVista) mapa.setView(centro, zoom, { animate: false })
    await esperarCargaTiles()
    if (mapa !== mapInstance || predioId !== props.predioActivoId || seleccion !== props.seleccionMapa) return null

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return null

    // Fondo cartográfico neutro
    ctx.fillStyle = '#e8ecef'
    ctx.fillRect(0, 0, width, height)

    // Dibujar tiles de Leaflet si están en el DOM
    const containerRect = contenedor.getBoundingClientRect()
    const tileImages = contenedor.querySelectorAll<HTMLImageElement>('.leaflet-tile-pane img.leaflet-tile-loaded')
    let tilesCopiados = 0

    tileImages.forEach((img) => {
      try {
        if (
          img.complete &&
          img.naturalWidth > 0 &&
          window.getComputedStyle(img).display !== 'none' &&
          window.getComputedStyle(img).opacity !== '0'
        ) {
          const rect = img.getBoundingClientRect()
          const dx = rect.left - containerRect.left - offsetX
          const dy = rect.top - containerRect.top - offsetY
          ctx.drawImage(img, dx, dy, rect.width, rect.height)
          tilesCopiados++
        }
      } catch {
        // Silencioso si algún tile no permite export
      }
    })

    // Si no hubo tiles copiados o para complementar, trazar cuadrícula cartográfica tenue
    if (tilesCopiados === 0) {
      ctx.fillStyle = '#f4f6f8'
      ctx.fillRect(0, 0, width, height)
      ctx.strokeStyle = '#d0d7de'
      ctx.lineWidth = 1
      for (let x = 0; x < width; x += 40) {
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.lineTo(x, height)
        ctx.stroke()
      }
      for (let y = 0; y < height; y += 40) {
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(width, y)
        ctx.stroke()
      }
    }

    const proyectarPunto = ([lng, lat]: [number, number]) => {
      const punto = mapa.latLngToContainerPoint([lat, lng])
      return { x: punto.x - offsetX, y: punto.y - offsetY }
    }

    // Dibujar otros predios de la misma escritura (subdivisiones) en gris tenue
    if (props.predios && props.predios.length > 0) {
      const otros = props.predios.filter(
        (p) => p.id && p.id !== props.predioActivoId && p.geometria?.coordinates?.[0]?.length >= 3
      )
      otros.forEach((p) => {
        const ring = p.geometria.coordinates[0]
        const pts = ring.map(proyectarPunto)
        if (pts.length >= 3) {
          ctx.beginPath()
          ctx.moveTo(pts[0].x, pts[0].y)
          for (let i = 1; i < pts.length; i++) {
            ctx.lineTo(pts[i].x, pts[i].y)
          }
          ctx.closePath()
          ctx.fillStyle = 'rgba(158, 158, 158, 0.25)'
          ctx.fill()
          ctx.strokeStyle = '#757575'
          ctx.lineWidth = 1.5
          ctx.setLineDash([4, 4])
          ctx.stroke()
          ctx.setLineDash([])
        }
      })
    }

    // Dibujar el polígono delimitado del predio
    if (vertices.value && vertices.value.length >= 3) {
      const coords = [...vertices.value]
      const esCerrado = anilloCerrado(coords)
      const puntos = coords.map(proyectarPunto)

      ctx.beginPath()
      ctx.moveTo(puntos[0].x, puntos[0].y)
      for (let i = 1; i < puntos.length; i++) {
        ctx.lineTo(puntos[i].x, puntos[i].y)
      }
      ctx.closePath()

      // Relleno suave de polígono notarial
      ctx.fillStyle = 'rgba(169, 118, 46, 0.35)'
      ctx.fill()

      // Borde del polígono
      ctx.strokeStyle = '#1B3A5F'
      ctx.lineWidth = 3
      ctx.stroke()

      // Dibujar marcadores numerados en cada vértice
      const n = esCerrado ? puntos.length - 1 : puntos.length
      for (let i = 0; i < n; i++) {
        const pt = puntos[i]
        ctx.beginPath()
        ctx.arc(pt.x, pt.y, 10, 0, Math.PI * 2)
        ctx.fillStyle = '#ffffff'
        ctx.fill()
        ctx.strokeStyle = '#1B3A5F'
        ctx.lineWidth = 2
        ctx.stroke()

        ctx.fillStyle = '#1B3A5F'
        ctx.font = 'bold 10px sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(String(i + 1), pt.x, pt.y)
      }
    }

    // Rosa de los vientos (Indicador de Norte)
    const northX = width - 40
    const northY = 40
    ctx.beginPath()
    ctx.arc(northX, northY, 18, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)'
    ctx.fill()
    ctx.strokeStyle = '#1B3A5F'
    ctx.lineWidth = 1.5
    ctx.stroke()

    ctx.fillStyle = '#B23A34'
    ctx.font = 'bold 11px sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('N ↑', northX, northY)

    return canvas.toDataURL('image/jpeg', 0.9)
  } catch (e) {
    console.warn('Error al capturar mapa a canvas:', e)
    return null
  } finally {
    if (cambioVista && mapa === mapInstance && predioId === props.predioActivoId && seleccion === props.seleccionMapa &&
        mapa.getZoom() === zoom && mapa.getCenter().equals(centro)) {
      mapa.setView(centroAnterior, zoomAnterior, { animate: false })
    }
  }
}

function redimensionarMapa() {
  if (mapResizeObserver) return
  nextTick(() => {
    mapInstance?.invalidateSize({ pan: props.fullscreen })
  })
}

defineExpose({
  capturarMapaBase64,
  obtenerZoomCroquis,
  redimensionarMapa,
  obtenerUbicacionDispositivo,
  centrarEnPredio,
})
</script>

<style scoped>
.predio-mapa-wrapper {
  font-family: inherit;
}

.map-controls-bar,
.map-tools,
.map-caption {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.map-controls-bar {
  margin-block-end: 8px;
}

.map-navigation {
  display: contents;
}

.map-drawing-tools {
  padding: 3px;
  border: 1px solid var(--color-border);
  border-radius: 6px;
  background-color: var(--color-surface);
}

.map-drawing-tools :deep(.v-btn) {
  padding-inline: 8px;
  letter-spacing: 0;
}

.mapa-accion-dibujo :deep(.v-btn__content > span[aria-hidden]) {
  display: none;
}

.map-search {
  flex: 1 1 14rem;
  min-width: 0;
}

.map-layer-toggle :deep(.v-btn) {
  min-width: 36px;
  padding-inline: 8px;
}

.map-layer-label {
  margin-inline-start: 4px;
}

.map-caption {
  justify-content: space-between;
}

.mapa-leaflet-canvas {
  z-index: 1;
  width: 100%;
  height: var(--predio-map-height, 460px);
  background: var(--color-surface-variant);
}

.mapa-leaflet-canvas--dibujando {
  cursor: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'%3E%3Cpath fill='%231B3A5F' stroke='white' stroke-width='1.5' stroke-linejoin='round' d='M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25ZM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83Z'/%3E%3C/svg%3E") 3 21, crosshair;
}

.mapa-leaflet-canvas.mapa-leaflet-canvas--midiendo {
  cursor: crosshair;
  touch-action: none;
}

.mapa-leaflet-canvas--midiendo :deep(.vertex-marker-icon) {
  cursor: crosshair;
}

:deep(.mapa-medida-etiqueta) {
  border-color: #1b3a5f;
  color: #1b3a5f;
  font-weight: 600;
}

.map-viewport {
  position: relative;
  isolation: isolate;
}

.predio-mapa-wrapper--embedded {
  display: grid;
  grid-template-rows: minmax(var(--predio-map-height, 28rem), 1fr) auto;
  grid-template-areas: 'mapa' 'leyenda';
  flex: 1;
  container: mapa-predio / inline-size;
}

.predio-mapa-wrapper--embedded .map-controls-bar {
  display: contents;
}

.predio-mapa-wrapper--embedded :is(.map-navigation, .map-drawing-tools, .map-status, .map-viewport) {
  grid-area: mapa;
  min-width: 0;
}

.predio-mapa-wrapper--embedded .mapa-leaflet-canvas {
  height: 100%;
  border: 0 !important;
  border-radius: 0 !important;
}

.predio-mapa-wrapper--embedded .map-navigation {
  display: flex;
  gap: 6px;
  align-items: center;
  align-self: start;
  z-index: 3;
  margin: 10px;
  pointer-events: none;
}

.predio-mapa-wrapper--embedded .map-navigation > * {
  pointer-events: auto;
}

.predio-mapa-wrapper--embedded .map-navigation .map-tools {
  flex-wrap: nowrap;
  gap: 4px;
}

.predio-mapa-wrapper--embedded .map-navigation :is(.map-search, .map-layer-toggle, .v-btn--icon),
.predio-mapa-wrapper--embedded :is(.map-drawing-tools, .map-status) {
  border-radius: 8px;
  background: rgba(var(--v-theme-surface), 0.96);
  backdrop-filter: blur(8px);
  box-shadow: var(--notaria-shell-shadow);
}

.predio-mapa-wrapper--embedded .map-drawing-tools {
  align-self: end;
  justify-content: center;
  justify-self: center;
  z-index: 3;
  max-width: calc(100% - 64px);
  margin: 0 42px 12px 0;
  padding: 4px;
}

.map-vertex-count {
  padding: 2px 6px;
  border-radius: 6px;
  background: rgba(var(--v-theme-primary), 0.08);
  white-space: nowrap;
}

.predio-mapa-wrapper--embedded .map-status {
  align-self: start;
  justify-self: start;
  z-index: 2;
  margin: 58px 10px 0 !important;
  padding: 4px 6px;
  pointer-events: none;
}

.predio-mapa-wrapper--embedded .map-drawing-hint {
  inset-block-start: 88px;
  inset-inline-start: 10px;
}

.predio-mapa-wrapper--embedded .resultados-busqueda-card {
  inset: 54px 10px auto;
}

.predio-mapa-wrapper--embedded .map-caption {
  grid-area: leyenda;
  padding: 4px 8px !important;
}

@container mapa-predio (max-width: 535px) {
  .map-navigation .map-layer-label,
  .map-drawing-tools .mapa-accion-secundaria :deep(.v-btn__content > span),
  .map-drawing-tools .mapa-accion-dibujo :deep(.v-btn__content > span:not([aria-hidden])) {
    display: none;
  }

  .map-drawing-tools .mapa-accion-dibujo :deep(.v-btn__content > span[aria-hidden]) {
    display: inline;
  }

  .map-drawing-tools .mapa-accion-secundaria :deep(.v-btn__prepend) {
    margin-inline: 0;
  }

  .map-drawing-tools .mapa-accion-secundaria.v-btn {
    min-width: 30px;
    padding-inline: 4px;
  }
}

.predio-mapa-wrapper--fullscreen {
  --geo-offset-panel: 0px;
  --mapa-espacio-zoom: 52px;
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
  grid-template-areas: 'mapa' 'leyenda';
  flex: 1 1 0;
  min-height: 0;
}

.predio-mapa-wrapper--fullscreen .map-controls-bar {
  display: contents;
}

.predio-mapa-wrapper--fullscreen :is(.map-navigation, .map-drawing-tools, .map-status, .map-viewport) {
  grid-area: mapa;
  min-width: 0;
}

.predio-mapa-wrapper--fullscreen .map-navigation {
  display: flex;
  align-items: center;
  align-self: start;
  gap: 6px;
  z-index: 3;
  margin: 12px calc(12px + var(--geo-offset-panel)) 0 12px;
  pointer-events: none;
}

.predio-mapa-wrapper--fullscreen .map-navigation > * {
  pointer-events: auto;
}

.predio-mapa-wrapper--fullscreen .map-navigation .map-search {
  max-width: 30rem;
}

.predio-mapa-wrapper--fullscreen .map-navigation .map-tools {
  flex-wrap: nowrap;
  gap: 4px;
}

.predio-mapa-wrapper--fullscreen .map-navigation :is(.map-search, .v-btn--icon),
.predio-mapa-wrapper--fullscreen :is(.map-layer-toggle, .map-drawing-tools, .map-status) {
  border: 1px solid var(--color-border);
  border-radius: 8px;
  background: rgb(var(--v-theme-surface));
  box-shadow: 0 2px 8px rgb(0 0 0 / 16%);
}

.predio-mapa-wrapper--fullscreen .map-layer-toggle {
  flex: none;
  gap: 2px;
  height: auto;
  padding: 3px;
  margin-inline-start: auto;
}

.predio-mapa-wrapper--fullscreen .map-layer-toggle :deep(.v-btn) {
  min-height: 28px;
  border-radius: 5px !important;
  font-size: 0.75rem;
  letter-spacing: 0;
  text-transform: none;
}

.predio-mapa-wrapper--fullscreen .map-layer-toggle :deep(.v-btn--active) {
  color: rgb(var(--v-theme-on-primary)) !important;
  background: rgb(var(--v-theme-primary));
}

.predio-mapa-wrapper--fullscreen .map-drawing-tools {
  align-self: end;
  justify-self: center;
  justify-content: center;
  z-index: 3;
  max-width: calc(100% - var(--geo-offset-panel) - var(--mapa-espacio-zoom) - 12px);
  margin: 0 calc(var(--geo-offset-panel) + var(--mapa-espacio-zoom)) 12px 0;
  gap: 4px;
  padding: 5px;
  border-radius: 10px;
}

.predio-mapa-wrapper--fullscreen .map-drawing-tools :deep(.v-btn) {
  min-height: 30px;
  border-radius: 6px;
  font-size: 0.75rem;
}

.map-tool-divider {
  width: 1px;
  height: 20px;
  background-color: var(--color-border);
}

.predio-mapa-wrapper--fullscreen .map-viewport {
  min-height: 0;
}

.predio-mapa-wrapper--fullscreen .mapa-leaflet-canvas {
  height: 100%;
  border: 0 !important;
  border-radius: 0 !important;
}

.predio-mapa-wrapper--fullscreen .map-caption {
  grid-area: leyenda;
  margin: 0 !important;
  padding: 2px 8px !important;
  font-size: 0.6875rem !important;
  line-height: 1.3;
}

.predio-mapa-wrapper--fullscreen .map-status {
  align-self: start;
  justify-self: start;
  z-index: 3;
  max-width: calc(100% - var(--geo-offset-panel) - 24px);
  margin: 60px 12px 0 !important;
  padding: 3px 6px;
  pointer-events: none;
}

.predio-mapa-wrapper--fullscreen .map-drawing-hint {
  inset-block-start: 92px;
  inset-inline-start: 12px;
}

.predio-mapa-wrapper--fullscreen .resultados-busqueda-card {
  inset: 56px calc(12px + var(--geo-offset-panel)) auto 12px;
  max-width: 30rem;
}

@media (min-width: 920px) {
  .predio-mapa-wrapper--fullscreen:has(:deep(.geo-details-floating:not([hidden]))) {
    --geo-offset-panel: 412px;
  }

  .predio-mapa-wrapper--fullscreen :deep(.leaflet-control-zoom) {
    margin-inline-end: calc(10px + var(--geo-offset-panel));
  }
}

@media (max-width: 919px) {
  .predio-mapa-wrapper--fullscreen {
    --geo-panel-top: 56px;
    --geo-panel-bottom: 58px;
    --mapa-espacio-zoom: 78px;
  }

  .predio-mapa-wrapper--fullscreen:has(.map-status) {
    --geo-panel-top: 89px;
  }

  .predio-mapa-wrapper--fullscreen :deep(.leaflet-control-zoom) {
    display: flex;
  }

  .predio-mapa-wrapper--fullscreen :deep(.leaflet-control-zoom a:first-child) {
    border-radius: 3px 0 0 3px;
    border-block-end: 0;
    border-inline-end: 1px solid var(--color-border);
  }

  .predio-mapa-wrapper--fullscreen :deep(.leaflet-control-zoom a:last-child) {
    border-radius: 0 3px 3px 0;
  }
}

.map-drawing-hint {
  inset-block-start: 12px;
  inset-inline-start: 48px;
  z-index: 800;
  max-width: calc(100% - 60px);
  padding: 4px 8px;
  pointer-events: none;
}

.resultados-busqueda-card {
  z-index: 1000;
  inset-block-start: 44px;
  inset-inline: 0;
  max-height: 200px;
  overflow-y: auto;
}

@media (max-width: 1060px) {
  .predio-mapa-wrapper--fullscreen .mapa-accion-secundaria :deep(.v-btn__content > span) {
    display: none;
  }

  .predio-mapa-wrapper--fullscreen .mapa-accion-secundaria :deep(.v-btn__prepend) {
    margin-inline: 0;
  }

  .predio-mapa-wrapper--fullscreen .mapa-accion-secundaria.v-btn {
    min-width: 30px;
    padding-inline: 4px;
  }

  .predio-mapa-wrapper--fullscreen .mapa-accion-dibujo :deep(.v-btn__content > span:not([aria-hidden])) {
    display: none;
  }

  .predio-mapa-wrapper--fullscreen .mapa-accion-dibujo :deep(.v-btn__content > span[aria-hidden]) {
    display: inline;
  }

}

@media (max-width: 599px) {
  .predio-mapa-wrapper--fullscreen .map-navigation {
    gap: 4px;
    margin: 8px 6px 0;
  }

  .predio-mapa-wrapper--fullscreen .map-layer-label {
    display: none;
  }

  .predio-mapa-wrapper--fullscreen .map-caption > div:first-child {
    display: none;
  }
}

:deep(.vertex-marker-icon) {
  background: transparent !important;
  border: none !important;
}

:deep(.vertex-drawing-point),
:deep(.vertex-final-point) {
  width: 100%;
  height: 100%;
  border: 2px solid white;
  border-radius: 50%;
  box-shadow: 0 1px 4px rgb(0 0 0 / 60%);
}

:deep(.vertex-drawing-point) {
  background-color: #a9762e;
  cursor: grab;
}

:deep(.vertex-final-point) {
  background-color: #1b3a5f;
}

:deep(.leaflet-marker-draggable .vertex-final-point) {
  cursor: grab;
}

:deep(.leaflet-drag-target .vertex-final-point) {
  cursor: grabbing;
}

:deep(.vertex-marker-icon--cierre .vertex-drawing-point) {
  background-color: #1b3a5f;
  box-shadow: 0 0 0 2px #1b3a5f;
  cursor: pointer;
}
</style>

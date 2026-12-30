<template>
  <div class="volumenes-cards-grid">
    <!-- Encabezado de la Sección de Volúmenes -->
    <div class="mb-4">
      <h2 class="notaria-section-title mb-0 d-flex align-center ga-2">
        <v-icon icon="mdi-bookshelf" color="primary" class="flex-shrink-0" size="22" />
        <span>Volúmenes del Protocolo Notarial</span>
      </h2>
      <p class="notaria-lead mb-0">
        Supervisión de foliado, captura de páginas de inicio/fin y emisión de índices notariales oficiales.
      </p>
    </div>

    <v-card variant="outlined" class="pa-4 mb-4 rounded-lg bg-surface">
      <div class="d-flex flex-column flex-sm-row ga-3">
        <v-text-field
          v-model="busqueda" label="Número de volumen" prepend-inner-icon="mdi-magnify"
          inputmode="numeric" variant="outlined" density="compact" clearable hide-details
        />
        <v-select
          v-model="anio" :items="opcionesAnio" label="Año"
          variant="outlined" density="compact" hide-details
        />
        <v-select
          v-model="estadoVisible" :items="opcionesEstado" label="Estado"
          variant="outlined" density="compact" hide-details
        >
          <template #item="{ item, props: opcion }">
            <!-- Vuetify no emite un cambio al elegir el valor que ya está visible. -->
            <v-list-item v-bind="opcion" role="option" @click="estadoElegido = item.value" />
          </template>
        </v-select>
      </div>
    </v-card>

    <v-alert v-if="errorCarga" type="error" variant="tonal" class="mb-4">
      {{ errorCarga }}
      <template #append>
        <v-btn variant="text" @click="emit('recargar')">Reintentar</v-btn>
      </template>
    </v-alert>

    <!-- Estado Cargando -->
    <div v-else-if="cargando" class="d-flex justify-center align-center pa-10">
      <v-progress-circular indeterminate color="primary" size="36" />
      <span class="ml-3 text-caption text-grey-darken-1">Cargando volúmenes del protocolo...</span>
    </div>

    <!-- Estado Vacío -->
    <v-card
      v-else-if="volumenesVisibles.length === 0"
      variant="outlined"
      class="text-center pa-8 border-dashed rounded-lg bg-surface"
    >
      <v-icon icon="mdi-book-remove-outline" size="44" color="grey-darken-1" class="mb-2" />
      <div class="text-subtitle-1 font-weight-bold text-grey-darken-3">No hay volúmenes para mostrar</div>
      <div class="text-caption text-grey-darken-1">Prueba con otro número, año o estado.</div>
    </v-card>

    <!-- Cuadrícula de Cards de Volumen -->
    <v-row v-else density="comfortable">
      <v-col
        v-for="vol in volumenesVisibles"
        :key="vol.volumen"
        cols="12"
        sm="6"
      >
        <v-card
          variant="outlined"
          class="volumen-card rounded-lg bg-surface h-100 d-flex flex-column cursor-pointer"
          :class="{ 'card-activo': volumenSeleccionadoId === vol.volumen }"
          @click="emit('seleccionar-volumen', vol.volumen)"
        >
          <div class="pa-4 pa-lg-6 flex-grow-1">
            <div class="d-flex align-start ga-3 mb-5">
              <v-avatar
                :color="vol.cerrado ? 'muted' : 'primary'"
                variant="tonal"
                rounded="lg"
                size="40"
              >
                <v-icon icon="mdi-book-open-page-variant" size="22" />
              </v-avatar>
              <div class="flex-grow-1">
                <h4 class="text-h6 font-weight-bold">Volumen {{ vol.volumen }}</h4>
                <div class="text-body-2 text-medium-emphasis">
                  {{ vol.anios.length === 1 ? 'Año' : 'Años' }} {{ vol.anios.join(', ') }}
                </div>
              </div>
              <v-chip size="small" :color="vol.cerrado ? 'muted' : 'success'" variant="tonal">
                {{ vol.cerrado ? 'Cerrado' : 'Activo' }}
              </v-chip>
            </div>

            <dl class="text-body-2">
              <div class="volumen-metrica">
                <dt class="text-medium-emphasis">Rango registrado</dt>
                <dd class="font-weight-medium text-end">Instrumento {{ vol.instrumento_desde }} al {{ vol.instrumento_hasta }}</dd>
              </div>
              <div class="volumen-metrica">
                <dt class="text-medium-emphasis">Total de instrumentos</dt>
                <dd class="font-weight-medium text-end">{{ vol.total_escrituras }}</dd>
              </div>
            </dl>

            <div class="mt-4">
              <div class="volumen-metrica text-caption mb-2">
                <span class="text-medium-emphasis">Instrumentos con foliado</span>
                <span class="font-weight-bold">{{ vol.escrituras_foliadas }} / {{ vol.total_escrituras }}</span>
              </div>
              <v-progress-linear
                :model-value="vol.total_escrituras > 0 ? (vol.escrituras_foliadas / vol.total_escrituras) * 100 : 0"
                :aria-label="`Instrumentos con foliado del volumen ${vol.volumen}`"
                color="primary"
                height="8"
                rounded
              />
            </div>
          </div>

          <v-divider />
          <v-card-actions class="volumen-acciones px-4 px-lg-6 py-4 ga-3 flex-wrap">
            <v-btn
              variant="flat"
              color="primary"
              density="compact"
              class="volumen-accion volumen-accion-principal text-none"
              @click.stop="emit('seleccionar-volumen', vol.volumen)"
            >
              Detalle de Foliado e Índice
            </v-btn>
            <v-btn
              v-if="puedeGestionar"
              variant="outlined"
              color="primary"
              density="compact"
              :prepend-icon="vol.cerrado ? 'mdi-lock-open-outline' : 'mdi-lock-outline'"
              class="volumen-accion text-none"
              @click.stop="emit('solicitar-estado', vol)"
            >
              {{ vol.cerrado ? 'Reabrir volumen' : 'Cerrar volumen' }}
            </v-btn>
          </v-card-actions>
        </v-card>
      </v-col>
    </v-row>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { VolumenIndiceCard } from '~/types/reportes'

const props = withDefaults(
  defineProps<{
    volumenes: VolumenIndiceCard[]
    cargando?: boolean
    errorCarga?: string
    puedeGestionar?: boolean
    volumenSeleccionadoId?: number | null
  }>(),
  {
    cargando: false,
    volumenSeleccionadoId: null,
  }
)

const emit = defineEmits<{
  (e: 'seleccionar-volumen', volumen: number): void
  (e: 'solicitar-estado', volumen: VolumenIndiceCard): void
  (e: 'recargar'): void
}>()
const busqueda = ref<string | null>('')
const anio = ref<number | 'todos'>('todos')
type EstadoFiltro = 'activos' | 'cerrados' | 'todos'
const estadoElegido = ref<EstadoFiltro | null>(null)

const numeroBuscado = computed(() => busqueda.value?.trim() ?? '')
const estadoVisible = computed<EstadoFiltro>({
  get: () => estadoElegido.value ?? (numeroBuscado.value ? 'todos' : 'activos'),
  set: (estado) => { estadoElegido.value = estado },
})

const opcionesEstado: { title: string; value: EstadoFiltro }[] = [
  { title: 'Activos', value: 'activos' },
  { title: 'Cerrados', value: 'cerrados' },
  { title: 'Todos', value: 'todos' },
]

const opcionesAnio = computed(() => [
  { title: 'Todos los años', value: 'todos' },
  ...[...new Set(props.volumenes.flatMap((vol) => vol.anios))]
    .sort((a, b) => b - a).map((valor) => ({ title: String(valor), value: valor })),
])

const volumenesVisibles = computed(() => props.volumenes.filter((vol) =>
  (!numeroBuscado.value || (/^\d+$/.test(numeroBuscado.value) && vol.volumen === Number(numeroBuscado.value))) &&
  (anio.value === 'todos' || vol.anios.includes(anio.value)) &&
  (estadoVisible.value === 'todos' || vol.cerrado === (estadoVisible.value === 'cerrados'))
))
</script>

<style scoped>
.volumen-card {
  border-color: var(--color-border);
}

.volumen-card:hover,
.volumen-card.card-activo {
  border-color: rgb(var(--v-theme-primary));
}

.volumen-metrica {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: baseline;
  gap: var(--space-1) var(--space-2);
}

.volumen-metrica + .volumen-metrica {
  margin-top: var(--space-2);
}

.volumen-metrica dd {
  margin-inline-start: auto;
}

.volumen-acciones .volumen-accion {
  flex: 1 0 auto;
  min-width: 0;
  max-width: 100%;
  min-height: 44px;
  height: auto;
  padding: var(--space-2) var(--space-4);
  line-height: 1.25;
  white-space: normal;
}

.volumen-acciones .volumen-accion-principal {
  flex-grow: 2;
}

.volumen-accion:deep(.v-btn__content) {
  white-space: normal;
}
</style>

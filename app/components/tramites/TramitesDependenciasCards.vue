<template>
  <v-card v-if="!grupos.length" variant="outlined" class="text-center pa-5">
    <v-progress-circular v-if="cargando" indeterminate color="primary" size="24" />
    <p v-else class="ma-0 text-medium-emphasis">
      No se han iniciado trámites para esta escritura.
    </p>
  </v-card>

  <ul v-else class="grupos-tramites" role="list">
    <li v-for="grupo in grupos" :key="grupo.id" class="grupo-tramites">
      <ul class="filas-tramites" role="list">
        <li
          v-for="(fila, indice) in grupo.filas"
          :key="fila.id"
          class="fila-tramite"
          :class="{ 'fila-tramite--abierta': abiertos.has(fila.id) }"
        >
          <div class="fila-resumen">
            <div v-if="indice === 0" class="fila-identidad">
              <v-avatar rounded size="32" color="primary" variant="tonal" aria-hidden="true">
                <v-icon :icon="iconoDependencia(grupo.clave)" size="18" />
              </v-avatar>
              <h3 class="notaria-card-title grupo-titulo">
                <a v-if="grupo.portal" :href="grupo.portal" target="_blank" rel="noopener">{{ grupo.nombre }}</a>
                <span v-else>{{ grupo.nombre }}</span>
              </h3>
              <div v-if="grupo.sigla || grupo.dias != null" class="dependencia-meta">
                <DependenciaChip v-if="grupo.sigla" :texto="grupo.sigla" size="x-small" />
                <span v-if="grupo.dias != null" class="text-caption text-medium-emphasis">
                  Compromiso: {{ grupo.dias }} días hábiles
                </span>
              </div>
            </div>
            <div class="fila-datos">
              <slot v-if="fila.tramite" :tramite="fila.tramite" :resumen-movimiento="resumenMovimientos?.[fila.id]" />
              <span v-else class="text-body-2 text-medium-emphasis">Movimientos sin trámite asignado</span>
            </div>

            <div class="fila-acciones">
              <v-btn
                v-if="fila.tramite"
                type="button"
                color="primary"
                variant="tonal"
                size="small"
                class="text-none accion-paso"
                prepend-icon="mdi-plus"
                :disabled="grupo.clave == null || !obtenerPasosPorDependencia(grupo.clave).length"
                @click="abrirPaso(grupo, fila.tramite)"
              >
                Agregar paso
              </v-btn>
              <v-btn
                type="button"
                :color="abiertos.has(fila.id) ? 'primary' : undefined"
                variant="outlined"
                size="small"
                class="text-none accion-historial"
                :append-icon="abiertos.has(fila.id) ? 'mdi-chevron-up' : 'mdi-chevron-down'"
                :aria-expanded="abiertos.has(fila.id)"
                :aria-controls="`${listaId}-${fila.id}`"
                @click="alternarHistorial(grupo, fila)"
              >
                {{ etiquetaHistorial(fila) }}
              </v-btn>
              <slot v-if="fila.tramite" name="acciones" :tramite="fila.tramite" />
            </div>
          </div>

          <div :id="`${listaId}-${fila.id}`">
            <TramitesMovimientosTimeline
              v-if="abiertos.has(fila.id)"
              class="historial-tramite"
              :movimientos="historiales[fila.id] || []"
              :cargando="cargandoHistorial.has(fila.id)"
              :pasos-concluyentes="pasosConcluyentes"
            />
          </div>
        </li>
      </ul>
    </li>
  </ul>

  <TramitePasoModal
    v-if="seleccion"
    v-model="mostrarPaso"
    :escritura-id="escrituraId"
    :tramite-id="seleccion.tramite.id"
    :tramite-nombre="seleccion.tramite.tipo_tramite_nombre"
    :dependencia="seleccion.dependencia"
    @guardado="alGuardarPaso"
  />
</template>

<script setup lang="ts">
import DependenciaChip from '~/components/tramites/DependenciaChip.vue'
import { computed, ref, useId } from 'vue'
import { useTramites } from '~/composables/useTramites'
import type { HistorialPasoEscritura, ResumenMovimientosTramite, TramiteResumen } from '~/types/tramites'
import TramitePasoModal from './TramitePasoModal.vue'
import TramitesMovimientosTimeline from './TramitesMovimientosTimeline.vue'

interface Fila {
  id: string
  tramite?: TramiteResumen
  total?: number
}

interface Grupo {
  id: string
  nombre: string
  sigla?: string
  portal?: string | null
  clave?: number
  dias?: number
  filas: Fila[]
}

const props = defineProps<{
  escrituraId: string
  tramites: TramiteResumen[]
  resumenMovimientos?: Record<string, ResumenMovimientosTramite>
}>()
const emit = defineEmits<{ (e: 'paso-agregado'): void }>()

const {
  dependencias, dependenciasCards, pasosCatalogo, cargando, obtenerPasosPorDependencia, cargarHistorialDependencia
} = useTramites()

const pasosConcluyentes = computed(() =>
  new Set(pasosCatalogo.value.filter(paso => paso.concluye_tramite).map(paso => paso.id))
)

const listaId = useId()
const seleccion = ref<{
  tramite: TramiteResumen
  dependencia: { id: string; clave_numerica: number; nombre: string; sigla?: string }
} | null>(null)
const mostrarPaso = ref(false)
const abiertos = ref(new Set<string>())
const cargandoHistorial = ref(new Set<string>())
const historiales = ref<Record<string, HistorialPasoEscritura[]>>({})

const grupos = computed(() => {
  const resultado = new Map<string, Grupo>()
  for (const tramite of props.tramites) {
    const dep = dependencias.value.find(d => d.id === tramite.dependencia_id || d.sigla === tramite.dependencia_sigla)
    const resumen = dependenciasCards.value.find(d => d.dependencia_id === tramite.dependencia_id)
    const grupo: Grupo = resultado.get(tramite.dependencia_id) ?? {
      id: tramite.dependencia_id,
      nombre: tramite.dependencia_nombre || dep?.nombre || tramite.dependencia_sigla || 'Dependencia',
      sigla: tramite.dependencia_sigla || dep?.sigla,
      portal: dep?.portal_web,
      clave: dep?.clave_numerica ?? resumen?.dependencia_clave,
      dias: dep?.dias_habiles_compromiso ?? resumen?.dependencia_dias_habiles,
      filas: [],
    }
    grupo.filas.push({ id: tramite.id, tramite })
    resultado.set(grupo.id, grupo)
  }
  for (const resumen of dependenciasCards.value) {
    if (!resumen.movimientos_sin_tramite) continue
    const id = resumen.dependencia_id || `dependencia-${resumen.dependencia_clave}`
    const grupo: Grupo = resultado.get(id) ?? {
      id,
      nombre: resumen.dependencia_nombre,
      sigla: resumen.dependencia_sigla,
      clave: resumen.dependencia_clave,
      dias: resumen.dependencia_dias_habiles,
      filas: [],
    }
    grupo.filas.push({ id: `historico-${id}`, total: resumen.movimientos_sin_tramite })
    resultado.set(id, grupo)
  }
  return [...resultado.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es-MX'))
})

async function cargarHistorial(grupo: Grupo, fila: Fila) {
  if ((!fila.tramite && grupo.clave == null) || cargandoHistorial.value.has(fila.id)) return
  cargandoHistorial.value.add(fila.id)
  try {
    historiales.value[fila.id] = await cargarHistorialDependencia(
      props.escrituraId, grupo.clave, fila.tramite?.id ?? null
    )
  } finally {
    cargandoHistorial.value.delete(fila.id)
  }
}

function alternarHistorial(grupo: Grupo, fila: Fila) {
  if (abiertos.value.delete(fila.id)) return
  abiertos.value.add(fila.id)
  void cargarHistorial(grupo, fila)
}

function abrirPaso(grupo: Grupo, tramite: TramiteResumen) {
  if (grupo.clave == null) return
  seleccion.value = {
    tramite,
    dependencia: { id: grupo.id, clave_numerica: grupo.clave, nombre: grupo.nombre, sigla: grupo.sigla },
  }
  mostrarPaso.value = true
}

async function alGuardarPaso() {
  emit('paso-agregado')
  const grupo = grupos.value.find(g => g.id === seleccion.value?.dependencia.id)
  const fila = grupo?.filas.find(f => f.id === seleccion.value?.tramite.id)
  if (grupo && fila && abiertos.value.has(fila.id)) await cargarHistorial(grupo, fila)
}

function etiquetaHistorial(fila: Fila) {
  const total = props.resumenMovimientos?.[fila.id]?.total ?? fila.total ?? historiales.value[fila.id]?.length
  return total == null ? 'Historial' : `Historial (${total})`
}

function iconoDependencia(clave?: number) {
  if (clave === 1) return 'mdi-map-outline'
  if (clave === 2) return 'mdi-city-variant-outline'
  if (clave === 3) return 'mdi-bank-outline'
  return 'mdi-office-building-outline'
}

</script>

<style scoped>
.grupos-tramites, .filas-tramites {
  list-style: none;
  margin: 0;
  padding: 0;
}

.grupos-tramites {
  container-type: inline-size;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  background: var(--color-surface);
  box-shadow: var(--notaria-shell-shadow, none);
}

.grupo-tramites + .grupo-tramites,
.fila-tramite + .fila-tramite {
  border-block-start: 1px solid var(--color-border);
}

.fila-tramite {
  padding: 14px 16px;
}

.grupo-tramites:first-child .fila-tramite:first-child {
  border-radius: 11px 11px 0 0;
}

.grupo-tramites:last-child .fila-tramite:last-child {
  border-end-start-radius: 11px;
  border-end-end-radius: 11px;
}

.fila-tramite--abierta {
  background: var(--color-surface-variant);
}

.fila-resumen {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-areas: "identidad" "datos" "acciones";
  gap: 6px 16px;
  align-items: center;
}

.fila-identidad,
.dependencia-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
}

.fila-identidad {
  grid-area: identidad;
}

.grupo-titulo {
  color: var(--color-ink);
  margin: 0;
}

.grupo-titulo a {
  color: inherit;
  text-underline-offset: 2px;
}

.fila-datos {
  grid-area: datos;
  min-width: 0;
  overflow-wrap: anywhere;
}

.fila-datos :deep(.tramite-marca) {
  max-width: 100%;
  height: auto;
  min-height: 24px;
  white-space: normal;
}

.fila-tramite + .fila-tramite .fila-resumen {
  grid-template-areas: "datos" "acciones";
}

.fila-acciones {
  grid-area: acciones;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
}

.accion-paso,
.accion-historial {
  min-height: 32px;
  border: 1px solid var(--color-border);
  font-family: var(--font-notaria-body);
  font-size: var(--text-sm, 0.875rem);
}

.accion-historial[aria-expanded="true"] {
  border-color: var(--color-ink);
}

.historial-tramite {
  margin-block-start: 12px;
}

@container (max-width: 460px) {
  .fila-tramite {
    padding-inline: 12px;
  }

  .fila-identidad {
    display: grid;
    grid-template-columns: 32px minmax(0, 1fr);
  }

  .dependencia-meta {
    grid-column: 2;
  }

  .accion-paso,
  .accion-historial {
    padding-inline: 9px;
    font-size: var(--text-xs, 0.8125rem);
  }
}

@container (min-width: 740px) {
  .fila-resumen {
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas: "identidad acciones" "datos acciones";
  }

  .fila-tramite + .fila-tramite .fila-resumen {
    grid-template-areas: "datos acciones";
  }

  .fila-datos,
  .historial-tramite {
    margin-inline-start: 42px;
  }
}
</style>

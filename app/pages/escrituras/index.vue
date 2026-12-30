<script setup lang="ts">
import NotariaModalHeader from '~/components/layout/NotariaModalHeader.vue'
import { computed, onMounted, ref } from 'vue'
import { useDisplay } from 'vuetify'
import { useSupabaseClient } from '#imports'
import EscrituraForm from '~/components/escrituras/EscrituraForm.vue'
import type { ActoJuridicoOption, EscrituraFormValues } from '~/components/escrituras/EscrituraForm.vue'
import EscriturasFiltros from '~/components/escrituras/EscriturasFiltros.vue'
import type { EscriturasFiltrosValues, ResponsableItem } from '~/components/escrituras/EscriturasFiltros.vue'
import { useAuth } from '~/composables/useAuth'
import TotalesButton from '~/components/layout/TotalesButton.vue'
import { useTotalesColapsables } from '~/composables/useTotalesColapsables'

const { mostrarTotales, totalesId } = useTotalesColapsables()
const { xs } = useDisplay()

interface EscrituraRow {
  id: string
  instrumento: number
  anio: number
  volumen: number | null
  fecha_celebracion: string | null
  estatus: string
  objeto: string
  acto_juridico_nombre: string
  acto_juridico_tipo: string
}

const supabase = useSupabaseClient()
const { user } = useAuth()

const escrituras = ref<EscrituraRow[]>([])
const actosJuridicos = ref<ActoJuridicoOption[]>([])
const responsables = ref<ResponsableItem[]>([])
const loading = ref(true)
const showCreateDialog = ref(false)
const errorRegistro = ref<{ mensaje: string; escrituraId?: string } | null>(null)

function formatFecha(fecha: string | null | undefined): string {
  if (!fecha) return 'Sin fecha'
  const partes = fecha.split('-')
  if (partes.length === 3) return `${partes[2]}/${partes[1]}/${partes[0]}`
  return fecha
}

const filtros = ref<EscriturasFiltrosValues>({
  estatus: null,
  actoJuridicoId: null,
  fechaDesde: null,
  fechaHasta: null,
  responsableId: null,
})

const estatusColor: Record<string, string> = {
  borrador: 'warning',
  protocolizada: 'success',
  anulada: 'error',
}

const indicadores = computed(() => [
  { etiqueta: 'Total Registradas', valor: escrituras.value.length, color: 'primary', icono: 'mdi-book-open-page-variant-outline' },
  { etiqueta: 'Protocolizadas', valor: escrituras.value.filter(e => e.estatus === 'protocolizada').length, color: 'success', icono: 'mdi-check-decagram-outline' },
  { etiqueta: 'En Borrador', valor: escrituras.value.filter(e => e.estatus === 'borrador').length, color: 'warning', icono: 'mdi-file-edit-outline' },
  { etiqueta: 'Anuladas', valor: escrituras.value.filter(e => e.estatus === 'anulada').length, color: 'error', icono: 'mdi-file-cancel-outline' },
])

async function cargarEscrituras(): Promise<void> {
  loading.value = true
  let query = supabase
    .from('escrituras')
    .select('id, instrumento, anio, volumen, fecha_celebracion, estatus, objeto, actos_juridicos(nombre, tipo)')
    .order('created_at', { ascending: false })

  if (filtros.value.estatus) {
    query = query.eq('estatus', filtros.value.estatus)
  }
  if (filtros.value.actoJuridicoId) {
    query = query.eq('acto_juridico_id', filtros.value.actoJuridicoId)
  }
  if (filtros.value.responsableId) {
    query = query.eq('responsable_id', filtros.value.responsableId)
  }
  if (filtros.value.fechaDesde) {
    query = query.gte('fecha_celebracion', filtros.value.fechaDesde)
  }
  if (filtros.value.fechaHasta) {
    query = query.lte('fecha_celebracion', filtros.value.fechaHasta)
  }

  const { data } = await query

  escrituras.value = (data ?? []).map((row: any) => {
    const acto = row.actos_juridicos as unknown as { nombre: string; tipo: string } | null
    return {
      id: row.id,
      instrumento: row.instrumento,
      anio: row.anio,
      volumen: row.volumen ?? null,
      fecha_celebracion: row.fecha_celebracion ?? null,
      estatus: row.estatus,
      objeto: row.objeto,
      acto_juridico_nombre: acto?.nombre ?? '',
      acto_juridico_tipo: acto?.tipo ?? '',
    }
  })
  loading.value = false
}

async function cargarActosJuridicos(): Promise<void> {
  const { data } = await supabase
    .from('actos_juridicos')
    .select('id, nombre')
    .eq('activo', true)
    .order('nombre')
  actosJuridicos.value = data ?? []
}

async function cargarResponsables(): Promise<void> {
  const { data } = await supabase
    .from('profiles')
    .select('id, nombre_completo')
    .eq('activo', true)
    .order('nombre_completo')
  responsables.value = data ?? []
}

function onFiltrar(nuevosFiltros: EscriturasFiltrosValues): void {
  filtros.value = nuevosFiltros
  cargarEscrituras()
}

onMounted(() => {
  cargarEscrituras()
  cargarActosJuridicos()
  cargarResponsables()
})

function abrirRegistro(): void {
  errorRegistro.value = null
  showCreateDialog.value = true
}

async function buscarEscrituraPorInstrumento(instrumento: number): Promise<string | undefined> {
  const { data } = await supabase
    .from('escrituras')
    .select('id')
    .eq('instrumento', instrumento)
    .maybeSingle()
  return data?.id
}

function mostrarInstrumentoDuplicado(instrumento: number, escrituraId?: string): void {
  errorRegistro.value = {
    mensaje: `El número de escritura ${instrumento} ya está registrado en el protocolo notarial.`,
    escrituraId,
  }
}

async function crearEscritura(values: EscrituraFormValues): Promise<void> {
  errorRegistro.value = null
  const usuarioId = user.value?.id
  if (!usuarioId) return

  const escrituraId = await buscarEscrituraPorInstrumento(values.instrumento)
  if (escrituraId) {
    mostrarInstrumentoDuplicado(values.instrumento, escrituraId)
    return
  }

  const { error } = await supabase.from('escrituras').insert({
    instrumento: values.instrumento,
    volumen: values.volumen,
    acto_juridico_id: values.actoJuridicoId,
    objeto: values.objeto,
    pagina_inicial: values.paginaInicial,
    pagina_final: values.paginaFinal,
    fecha_celebracion: values.fechaCelebracion,
    monto_operacion: values.montoOperacion,
    observaciones: values.observaciones,
    responsable_id: usuarioId,
    created_by: usuarioId,
  })

  if (error) {
    if (error.code === '23505' && error.message.includes('escrituras_instrumento_key')) {
      const escrituraId = await buscarEscrituraPorInstrumento(values.instrumento)
      mostrarInstrumentoDuplicado(values.instrumento, escrituraId)
    } else {
      errorRegistro.value = { mensaje: error.message }
    }
    return
  }

  showCreateDialog.value = false
  await cargarEscrituras()
}
</script>

<template>
  <div>
    <!-- Header Notarial -->
    <div class="d-flex flex-wrap align-center justify-space-between mb-4 ga-3">
      <div>
        <h1 class="notaria-page-title notaria-page-title--protocol">Protocolo Notarial — Escrituras</h1>
        <p class="notaria-lead mt-1">
          Libro de Protocolo Ordinario · Control centralizado de instrumentos y archivo notarial
        </p>
      </div>
      <div class="d-flex flex-wrap align-center justify-end ga-2 ml-auto">
        <v-btn color="primary" prepend-icon="mdi-plus" elevation="1" @click="abrirRegistro">
          Registrar escritura
        </v-btn>
        <TotalesButton v-model="mostrarTotales" :panel-id="totalesId" />
      </div>
    </div>

    <!-- Tarjetas de Métricas Rápidas (KPIs) -->
    <v-row v-show="mostrarTotales" :id="totalesId" density="comfortable" class="mb-4">
      <v-col v-for="indicador in indicadores" :key="indicador.etiqueta" cols="6" md="3">
        <v-card variant="outlined" class="notaria-metric-card d-flex align-center justify-space-between ga-2 pa-4 h-100">
          <div>
            <div class="notaria-metric-label">{{ indicador.etiqueta }}</div>
            <div class="notaria-metric-value mt-1" :class="`text-${indicador.color}`">{{ indicador.valor }}</div>
          </div>
          <v-avatar
            class="d-none d-md-inline-flex"
            :color="indicador.color"
            :icon="indicador.icono"
            variant="tonal"
            rounded="lg"
            size="44"
            aria-hidden="true"
          />
        </v-card>
      </v-col>
    </v-row>

    <EscriturasFiltros
      :actos-juridicos="actosJuridicos"
      :responsables="responsables"
      @filter="onFiltrar"
    />

    <ul v-if="xs && !loading && escrituras.length > 0" role="list" class="escrituras-fichas d-flex flex-column ga-3 mt-4 pa-0">
      <li v-for="escritura in escrituras" :key="escritura.id">
        <v-card
          :to="`/escrituras/${escritura.id}`"
          variant="outlined"
          rounded="lg"
          class="escritura-ficha border pa-4"
        >
          <header class="escritura-ficha__encabezado ga-2">
            <v-avatar color="primary" variant="tonal" rounded="lg" aria-hidden="true">
              <v-icon icon="mdi-file-document-outline" size="22" />
            </v-avatar>
            <div>
              <div class="notaria-card-title text-title-medium font-weight-bold text-primary">Instrumento: {{ escritura.instrumento }}</div>
              <div class="text-caption text-body-small text-medium-emphasis">Volumen: {{ escritura.volumen ?? '—' }}</div>
            </div>
            <v-icon icon="mdi-chevron-right" size="20" class="text-medium-emphasis" aria-hidden="true" />
          </header>

          <v-divider class="my-3" />

          <div class="d-flex flex-column ga-2">
            <p class="ma-0 text-body-2 text-body-medium">{{ escritura.objeto }}</p>
            <div class="escritura-ficha__acto d-flex align-start ga-2 text-caption text-body-small text-medium-emphasis">
              <v-icon icon="mdi-gavel" size="14" class="mt-1 text-secondary" aria-hidden="true" />
              <div class="escritura-ficha__acto-texto">
                <div>Acto jurídico: <strong class="text-high-emphasis">{{ escritura.acto_juridico_nombre }}</strong></div>
                <v-chip
                  size="x-small"
                  variant="tonal"
                  :color="escritura.acto_juridico_tipo === 'traslativo' ? 'secondary' : 'default'"
                  class="mt-1"
                >
                  {{ escritura.acto_juridico_tipo === 'traslativo' ? 'Traslativo' : 'No traslativo' }}
                </v-chip>
              </div>
            </div>
          </div>

          <v-divider class="my-3" />

          <footer class="d-flex align-center justify-space-between ga-2">
            <div class="d-flex align-center ga-2 text-caption text-body-small text-medium-emphasis">
              <v-icon icon="mdi-calendar-blank-outline" size="14" class="text-secondary" aria-hidden="true" />
              <div>
                <div>Fecha de celebración</div>
                <strong class="d-block text-high-emphasis">{{ formatFecha(escritura.fecha_celebracion) }}</strong>
              </div>
            </div>
            <v-chip
              :color="estatusColor[escritura.estatus]"
              size="small"
              variant="flat"
              class="flex-shrink-0 text-capitalize font-weight-medium"
            >
              {{ escritura.estatus }}
            </v-chip>
          </footer>
        </v-card>
      </li>
    </ul>

    <v-card v-else variant="outlined" class="mt-4">
      <v-list v-if="!loading && escrituras.length > 0" lines="two">
        <v-list-item
          v-for="escritura in escrituras"
          :key="escritura.id"
          :to="`/escrituras/${escritura.id}`"
          class="px-4 py-3 border-b"
        >
          <template #prepend>
            <v-avatar color="primary" variant="tonal" class="font-weight-bold mr-3" rounded="lg">
              <v-icon icon="mdi-file-document-outline" size="22" />
            </v-avatar>
          </template>

          <template #title>
            <div class="d-flex align-center flex-wrap ga-2 font-weight-bold text-primary mb-1">
              <span class="notaria-card-title">Instrumento: {{ escritura.instrumento }} — Volumen: {{ escritura.volumen ?? '—' }}</span>
              <span class="text-medium-emphasis font-weight-regular">— {{ escritura.objeto }}</span>
            </div>
          </template>

          <template #subtitle>
            <div class="d-flex align-center flex-wrap ga-2 text-caption text-medium-emphasis">
              <span class="d-flex align-center">
                <v-icon icon="mdi-calendar-blank-outline" size="14" class="mr-1 text-secondary" />
                Fecha de celebración: <strong class="ml-1 text-high-emphasis">{{ formatFecha(escritura.fecha_celebracion) }}</strong>
              </span>
              <span>•</span>
              <span class="d-flex align-center">
                <v-icon icon="mdi-gavel" size="14" class="mr-1 text-secondary" />
                Acto jurídico: <strong class="ml-1 text-high-emphasis">{{ escritura.acto_juridico_nombre }}</strong>
              </span>
              <v-chip size="x-small" variant="tonal" :color="escritura.acto_juridico_tipo === 'traslativo' ? 'secondary' : 'default'">
                {{ escritura.acto_juridico_tipo === 'traslativo' ? 'Traslativo' : 'No traslativo' }}
              </v-chip>
            </div>
          </template>

          <template #append>
            <div class="d-flex align-center ga-3">
              <v-chip :color="estatusColor[escritura.estatus]" size="small" variant="flat" class="text-capitalize font-weight-medium">
                {{ escritura.estatus }}
              </v-chip>
              <v-btn icon="mdi-chevron-right" variant="text" size="small" density="comfortable" />
            </div>
          </template>
        </v-list-item>
      </v-list>

      <div v-else-if="!loading" class="text-body-2 text-medium-emphasis text-center py-12">
        <v-icon icon="mdi-file-search-outline" size="48" class="mb-2 text-disabled" /><br />
        No se encontraron escrituras con los filtros seleccionados.
      </div>

      <div v-else class="d-flex justify-center py-8">
        <v-progress-circular indeterminate color="primary" />
      </div>
    </v-card>

    <v-dialog v-model="showCreateDialog" max-width="680" persistent scrollable aria-labelledby="registrar-escritura-titulo">
      <v-card color="surface" elevation="8" rounded="lg">
        <NotariaModalHeader
          title="Registrar escritura"
          icon="mdi-file-document-plus-outline"
          title-id="registrar-escritura-titulo"
          closable
          @close="showCreateDialog = false"
        />
        <v-card-text class="pa-6">
          <EscrituraForm :actos-juridicos="actosJuridicos" @submit="crearEscritura">
            <template #actions>
              <v-alert v-if="errorRegistro" type="error" variant="tonal" density="compact" class="mt-4">
                {{ errorRegistro.mensaje }}
                <div v-if="errorRegistro.escrituraId" class="mt-2">
                  <v-btn
                    :to="`/escrituras/${errorRegistro.escrituraId}`"
                    variant="outlined"
                    size="small"
                    append-icon="mdi-arrow-right"
                  >
                    Abrir escritura existente
                  </v-btn>
                </div>
              </v-alert>
              <div class="d-flex justify-end ga-2 mt-4 pt-3 border-t">
                <v-btn variant="text" @click="showCreateDialog = false">
                  Cancelar
                </v-btn>
                <v-btn type="submit" color="primary" prepend-icon="mdi-content-save">
                  Guardar
                </v-btn>
              </div>
            </template>
          </EscrituraForm>
        </v-card-text>
      </v-card>
    </v-dialog>
  </div>
</template>

<style scoped>
.escrituras-fichas {
  list-style: none;
}

.escritura-ficha {
  overflow-wrap: anywhere;
}

.escritura-ficha__encabezado {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
}

.escritura-ficha__acto-texto {
  min-width: 0;
}
</style>

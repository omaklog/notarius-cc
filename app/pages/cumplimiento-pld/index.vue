<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useSupabaseClient } from '#imports'
import { vTablaDesplazable } from '~/directives/tablaDesplazable'
import { mensajesAccesoCumplimiento, useAccesoModuloCumplimiento } from '~/composables/useAccesoModuloCumplimiento'

definePageMeta({ middleware: 'require-modulo-cumplimiento', moduloCumplimiento: 'pld' })

interface EscrituraPld {
  id: string
  instrumento: number
  objeto: string
  estatus: string
}

const headers = [
  { title: 'Instrumento', key: 'instrumento', sortable: false },
  { title: 'Objeto de la escritura', key: 'objeto', sortable: false },
  { title: 'Estado', key: 'estatus', sortable: false },
  { title: 'Acciones', key: 'acciones', sortable: false, align: 'end' as const },
]

const supabase = useSupabaseClient()
const { estadoAcceso, alcanceConsulta, auth } = useAccesoModuloCumplimiento()
const acceso = computed(() => estadoAcceso('pld'))
const alcance = computed(() => alcanceConsulta('pld'))
const usuarioId = computed(() => auth.profile?.id)
const escrituras = ref<EscrituraPld[]>([])
const cantidad = ref(0)
const pagina = ref(1)
const porPagina = 15
const cargando = ref(false)
const error = ref(false)

watch([acceso, alcance, usuarioId, pagina], async ([estado, alcanceActual, usuario, numeroPagina], _, onCleanup) => {
  escrituras.value = []
  error.value = false
  if (estado !== 'disponible' || (alcanceActual === 'propias' && !usuario)) {
    cargando.value = false
    cantidad.value = 0
    return
  }

  let vigente = true
  onCleanup(() => { vigente = false })
  cargando.value = true
  const desde = (numeroPagina - 1) * porPagina
  let consulta = supabase.from('escrituras')
    .select('id, instrumento, objeto, estatus', { count: 'exact' })
    .order('instrumento', { ascending: false })
  if (alcanceActual === 'propias' && usuario) consulta = consulta.eq('responsable_id', usuario)

  const resultado = await consulta.range(desde, desde + porPagina - 1)
  if (!vigente) return

  escrituras.value = resultado.data ?? []
  cantidad.value = resultado.count ?? 0
  error.value = Boolean(resultado.error)
  cargando.value = false
}, { immediate: true })
</script>

<template>
  <v-container fluid class="pa-0 notaria-content--compliance">
    <h1 class="notaria-page-title mb-6">Cumplimiento PLD/UIF</h1>

    <v-progress-linear v-if="acceso === 'pendiente'" color="primary" indeterminate />
    <v-alert v-else-if="acceso !== 'disponible'" type="info" variant="tonal">
      {{ mensajesAccesoCumplimiento[acceso] }}
    </v-alert>
    <v-alert v-else-if="error" type="error" variant="tonal">
      No se pudieron consultar las escrituras de cumplimiento.
    </v-alert>
    <v-card v-else variant="outlined" class="notaria-table-card">
      <v-data-table-server
        v-tabla-desplazable="'Escrituras de cumplimiento PLD/UIF'"
        class="notaria-table"
        density="comfortable"
        hover
        v-model:page="pagina"
        :headers="headers"
        :header-props="{ class: 'text-no-wrap' }"
        :items="escrituras"
        :items-length="cantidad"
        :items-per-page="porPagina"
        :items-per-page-options="[porPagina]"
        :loading="cargando"
        no-data-text="No hay escrituras disponibles para consultar."
        items-per-page-text="Escrituras por página"
      >
        <template #item.acciones="{ item }">
          <v-btn
            variant="text"
            color="primary"
            size="small"
            :to="{ path: `/escrituras/${item.id}`, query: { tab: 'pld' } }"
            :aria-label="`Abrir PLD del instrumento ${item.instrumento}`"
          >
            Abrir PLD
          </v-btn>
        </template>
      </v-data-table-server>
    </v-card>
  </v-container>
</template>

<script setup lang="ts">
import { useSupabaseClient } from '#imports'
import NotariaSwitch from '~/components/layout/NotariaSwitch.vue'
import { computed, onMounted, ref, watch } from 'vue'
import {
  useModulosCumplimiento,
  type EstadoModuloCumplimiento,
  type ModuloCumplimiento,
} from '~/composables/useModulosCumplimiento'

definePageMeta({ middleware: 'require-admin' })

const modulos = [
  {
    clave: 'pld',
    titulo: 'Cumplimiento PLD/UIF',
    descripcion: 'Cotejos de comparecientes, evaluación de riesgo y evidencias de cumplimiento.',
    icono: 'mdi-shield-check-outline',
  },
  {
    clave: 'avisos_sat',
    titulo: 'Avisos SAT/UIF',
    descripcion: 'Preparación de avisos, informes en ceros y registro de acuses.',
    icono: 'mdi-file-alert-outline',
  },
] as const

interface CambioAuditoria {
  id: string
  datos_anteriores: EstadoModuloCumplimiento
  datos_nuevos: EstadoModuloCumplimiento
  changed_at: string
  changed_by: string | null
}

const supabase = useSupabaseClient()
const { estados, cargando, error, cargar, guardar } = useModulosCumplimiento()
const borrador = ref<Record<ModuloCumplimiento, boolean>>({ pld: false, avisos_sat: false })
const base = ref<EstadoModuloCumplimiento[]>([])
const historial = ref<CambioAuditoria[]>([])
const actores = ref<Record<string, string>>({})
const errorHistorial = ref(false)
const guardando = ref(false)
const aviso = ref<{ texto: string; tipo: 'success' | 'error' | 'warning' } | null>(null)
const formatoFecha = new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeStyle: 'short' })

const cambios = computed(() => base.value
  .filter(estado => borrador.value[estado.modulo] !== estado.activo)
  .map(estado => ({ ...estado, activo: borrador.value[estado.modulo] })))

function sincronizar(): void {
  base.value = estados.value.map(estado => ({ ...estado }))
  for (const estado of base.value) borrador.value[estado.modulo] = estado.activo
}

watch(estados, () => {
  if (!cambios.value.length && !guardando.value) sincronizar()
}, { immediate: true })

function tituloModulo(clave: ModuloCumplimiento): string {
  return modulos.find(modulo => modulo.clave === clave)?.titulo ?? clave
}

function textoEstado(activo: boolean): string {
  return activo ? 'Activado' : 'Desactivado'
}

async function cargarHistorial(): Promise<void> {
  try {
    const { data, error: fallo } = await supabase.from('audit_log')
      .select('id, datos_anteriores, datos_nuevos, changed_at, changed_by')
      .eq('entidad', 'configuracion_modulos_cumplimiento')
      .order('changed_at', { ascending: false })
      .limit(30)
    if (fallo) throw fallo
    historial.value = (data ?? []) as CambioAuditoria[]
    errorHistorial.value = false
  } catch {
    errorHistorial.value = true
    return
  }

  const ids = [...new Set(historial.value.flatMap(cambio => cambio.changed_by ? [cambio.changed_by] : []))]
  if (!ids.length) return
  try {
    const { data: perfiles } = await supabase.from('profiles').select('id, nombre_completo').in('id', ids)
    actores.value = Object.fromEntries((perfiles ?? []).map(perfil => [perfil.id, perfil.nombre_completo]))
  } catch {
    actores.value = {}
  }
}

async function guardarCambios(): Promise<void> {
  if (guardando.value || !cambios.value.length || error.value) return
  guardando.value = true
  aviso.value = null
  try {
    if (await guardar(cambios.value)) {
      sincronizar()
      aviso.value = { texto: 'Configuración guardada.', tipo: 'success' }
      await cargarHistorial()
    }
  } catch (fallo) {
    const { message, code } = fallo as { message?: string; code?: string }
    aviso.value = { texto: message ?? 'No se pudo guardar la configuración.', tipo: code === 'PT409' ? 'warning' : 'error' }
    await cargar({ forzar: true })
    sincronizar()
  } finally {
    guardando.value = false
  }
}

onMounted(() => {
  void cargar()
  void cargarHistorial()
})
</script>

<template>
  <v-container fluid class="pa-0 notaria-content--compliance">
    <div class="mb-5">
      <h1 class="notaria-page-title">Módulos de cumplimiento</h1>
      <p class="notaria-lead mt-2">Elige los módulos disponibles para el equipo de la notaría.</p>
    </div>

    <v-alert v-if="error" type="error" variant="tonal" class="mb-4">
      {{ error }}
      <template #append>
        <v-btn variant="text" :loading="cargando" @click="cargar({ forzar: true })">Reintentar</v-btn>
      </template>
    </v-alert>
    <v-progress-linear v-else-if="cargando && !base.length" indeterminate color="primary" aria-label="Cargando módulos" />

    <form v-if="base.length === 2 && !error" @submit.prevent="guardarCambios">
      <v-row>
        <v-col v-for="modulo in modulos" :key="modulo.clave" cols="12" md="6">
          <v-card variant="outlined" class="h-100">
            <v-card-text class="pa-5">
              <div class="d-flex align-start ga-4">
                <v-avatar color="primary" variant="tonal" rounded="lg" :icon="modulo.icono" />
                <div class="flex-grow-1">
                  <h2 class="notaria-card-title">{{ modulo.titulo }}</h2>
                  <p class="notaria-lead mt-1">{{ modulo.descripcion }}</p>
                </div>
                <NotariaSwitch
                  v-model="borrador[modulo.clave]"
                  :aria-label="modulo.titulo"
                  :disabled="guardando"
                  class="flex-grow-0 flex-shrink-0"
                />
              </div>
              <div class="mt-4 text-caption text-medium-emphasis">
                Estado guardado
                <v-chip size="small" variant="tonal" class="ml-2">
                  {{ textoEstado(estados.some(estado => estado.modulo === modulo.clave && estado.activo)) }}
                </v-chip>
              </div>
            </v-card-text>
          </v-card>
        </v-col>
      </v-row>

      <v-alert v-if="aviso" :type="aviso.tipo" variant="tonal" density="compact" class="mt-4">
        {{ aviso.texto }}
      </v-alert>
      <div class="d-flex justify-end mt-4">
        <v-btn type="submit" color="primary" :loading="guardando" :disabled="!cambios.length">Guardar cambios</v-btn>
      </div>
    </form>

    <v-card variant="outlined" class="notaria-table-card mt-6">
      <v-card-title tag="h2" class="notaria-card-title">Historial de cambios</v-card-title>
      <v-divider />
      <p v-if="errorHistorial" class="pa-4 text-body-2" role="status">No se pudo consultar el historial.</p>
      <v-table v-else-if="historial.length" class="notaria-table" hover density="comfortable">
        <thead>
          <tr><th scope="col">Fecha</th><th scope="col">Módulo</th><th scope="col">Cambio</th><th scope="col">Usuario</th></tr>
        </thead>
        <tbody>
          <tr v-for="cambio in historial" :key="cambio.id">
            <td>{{ formatoFecha.format(new Date(cambio.changed_at)) }}</td>
            <td>{{ tituloModulo(cambio.datos_nuevos.modulo) }}</td>
            <td>{{ textoEstado(cambio.datos_anteriores.activo) }} → {{ textoEstado(cambio.datos_nuevos.activo) }}</td>
            <td>{{ cambio.changed_by ? (actores[cambio.changed_by] ?? cambio.changed_by) : 'Sistema' }}</td>
          </tr>
        </tbody>
      </v-table>
      <p v-else class="pa-4 text-body-2 text-medium-emphasis">Aún no hay cambios registrados.</p>
    </v-card>
  </v-container>
</template>

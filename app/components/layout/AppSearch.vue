<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useRouter } from 'vue-router'
import type { VAutocomplete } from 'vuetify/components'
import { useSupabaseClient } from '#imports'

interface Resultado {
  titulo: string
  detalle: string
  ruta: string
  icono: string
}

const props = defineProps<{ escrituras: boolean; comparecientes: boolean; mostrarAtajo?: boolean }>()
const supabase = useSupabaseClient()
const router = useRouter()
const busqueda = ref<string | null>('')
const resultados = ref<Resultado[]>([])
const cargando = ref(false)
const errorBusqueda = ref(false)
const campo = useTemplateRef<VAutocomplete>('campo')
const usaComando = ref(false)
const termino = computed(() => busqueda.value?.trim() ?? '')
const etiqueta = computed(() => {
  if (props.escrituras && props.comparecientes) return 'Buscar por número de instrumento o compareciente'
  return props.escrituras ? 'Buscar por número de instrumento' : 'Buscar compareciente'
})

function enfocarBusqueda(event: KeyboardEvent): void {
  if (event.defaultPrevented || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'k') return
  if (usaComando.value ? !event.metaKey : !event.ctrlKey) return

  event.preventDefault()
  campo.value?.focus()
}

onMounted(() => {
  usaComando.value = /Mac|iPhone|iPad/.test(navigator.platform)
  window.addEventListener('keydown', enfocarBusqueda)
})

onBeforeUnmount(() => window.removeEventListener('keydown', enfocarBusqueda))

async function buscar(consulta: string, signal: AbortSignal): Promise<Resultado[]> {
  if (props.escrituras && /^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(consulta)) {
    const instrumento = Number(consulta.replaceAll(',', ''))
    if (instrumento < 1 || instrumento > 2147483647) return []

    const { data, error } = await supabase.from('escrituras')
      .select('id, instrumento, objeto')
      .eq('instrumento', instrumento)
      .limit(1)
      .abortSignal(signal)
    if (error) throw error

    return (data ?? []).map((escritura) => ({
      titulo: `Escritura ${escritura.instrumento}`,
      detalle: escritura.objeto,
      ruta: `/escrituras/${escritura.id}`,
      icono: 'mdi-file-document-outline',
    }))
  }

  if (!props.comparecientes || consulta.length < 2) return []
  const nombre = consulta.replace(/\s+/g, ' ').replace(/[\\%_*]/g, '\\$&')
  const { data, error } = await supabase.from('comparecientes')
    .select('id, nombre')
    .ilike('nombre', `%${nombre}%`)
    .order('nombre')
    .limit(8)
    .abortSignal(signal)
  if (error) throw error

  return (data ?? []).map((compareciente) => ({
    titulo: compareciente.nombre,
    detalle: 'Compareciente',
    ruta: `/comparecientes/${compareciente.id}`,
    icono: 'mdi-account-outline',
  }))
}

watch([termino, () => props.escrituras, () => props.comparecientes], ([consulta], _, onCleanup) => {
  resultados.value = []
  errorBusqueda.value = false
  cargando.value = Boolean(consulta)
  if (!consulta) return

  const controller = new AbortController()
  const temporizador = setTimeout(async () => {
    try {
      const encontrados = await buscar(consulta, controller.signal)
      if (!controller.signal.aborted) resultados.value = encontrados
    } catch {
      if (!controller.signal.aborted) errorBusqueda.value = true
    } finally {
      if (!controller.signal.aborted) cargando.value = false
    }
  }, 250)

  onCleanup(() => {
    clearTimeout(temporizador)
    controller.abort()
  })
})

async function abrirResultado(ruta: string | null): Promise<void> {
  if (!ruta) return
  await nextTick()
  busqueda.value = ''
  await router.push(ruta)
}
</script>

<template>
  <v-autocomplete
    ref="campo"
    class="app-search"
    v-model:search="busqueda"
    :model-value="null"
    :items="resultados"
    :placeholder="etiqueta"
    :aria-label="etiqueta"
    :aria-keyshortcuts="usaComando ? 'Meta+K' : 'Control+K'"
    :loading="cargando"
    :hide-no-data="!termino"
    item-title="titulo"
    item-value="ruta"
    prepend-inner-icon="mdi-magnify"
    variant="solo"
    :menu-icon="''"
    density="compact"
    autocomplete="off"
    auto-select-first
    flat
    single-line
    persistent-placeholder
    maxlength="120"
    clearable
    hide-details
    no-filter
    @update:model-value="abrirResultado"
  >
    <template v-if="mostrarAtajo" #append-inner>
      <kbd v-if="!termino" class="search-shortcut" aria-hidden="true">{{ usaComando ? '⌘K' : 'Ctrl K' }}</kbd>
    </template>
    <template #item="{ item, props: itemProps }">
      <v-list-item v-bind="itemProps" role="option" :subtitle="item.detalle" :prepend-icon="item.icono" />
    </template>
    <template #no-data>
      <v-list-item role="status">
        {{ cargando ? 'Buscando…' : errorBusqueda ? 'No se pudo completar la búsqueda.' : 'Sin resultados.' }}
      </v-list-item>
    </template>
  </v-autocomplete>
</template>

<style scoped>
.app-search :deep(.v-field) {
  --v-input-control-height: 40px;
  border-radius: 8px;
  background: var(--notaria-shell-fill);
  color: rgb(var(--v-theme-on-surface));
}

.app-search :deep(.v-field--focused) {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 1px;
}

.app-search :deep(input) {
  min-width: 0;
  font: 400 14px/20px var(--notaria-shell-body);
}

.app-search :deep(input::placeholder),
.app-search :deep(.v-field__prepend-inner > .v-icon) {
  opacity: 1;
  color: var(--notaria-shell-muted);
}

.app-search :deep(.v-field__prepend-inner > .v-icon) {
  font-size: 20px;
}

.search-shortcut {
  flex: none;
  padding: 2px 6px;
  border-radius: 4px;
  background: var(--notaria-shell-hover);
  color: var(--notaria-shell-muted);
  font: 500 11px/15px var(--notaria-shell-label);
}
</style>

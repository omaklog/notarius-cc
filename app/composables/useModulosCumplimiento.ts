import { useSupabaseClient, useSupabaseUser } from '#imports'
import { defineStore, storeToRefs } from 'pinia'
import { ref, watch } from 'vue'

export type ModuloCumplimiento = 'pld' | 'avisos_sat'

export interface EstadoModuloCumplimiento {
  modulo: ModuloCumplimiento
  activo: boolean
  revision: number
}

const useModulosCumplimientoStore = defineStore('modulos-cumplimiento', () => {
  const supabase = useSupabaseClient()
  const usuario = useSupabaseUser()
  const estados = ref<EstadoModuloCumplimiento[]>([])
  const cargando = ref(false)
  const error = ref<string | null>(null)
  let generacion = 0
  let pendiente: Promise<boolean> | undefined

  function invalidarLectura(): void {
    generacion++
    pendiente = undefined
    cargando.value = false
  }

  watch(() => usuario.value?.sub, () => {
    invalidarLectura()
    estados.value = []
    error.value = null
  }, { flush: 'sync' })

  function cargar({ forzar = false }: { forzar?: boolean } = {}): Promise<boolean> {
    if (!usuario.value?.sub) return Promise.resolve(false)
    if (pendiente) return pendiente
    if (!forzar && estados.value.length === 2 && !error.value) return Promise.resolve(true)

    const lectura = ++generacion
    cargando.value = true
    pendiente = (async () => {
      try {
        const { data, error: fallo } = await supabase.rpc('fn_mis_modulos_cumplimiento')
        if (lectura !== generacion) return false
        if (fallo) throw fallo
        estados.value = data
        error.value = null
        return true
      } catch (fallo) {
        if (lectura !== generacion) return false
        estados.value = []
        error.value = (fallo as { message?: string })?.message ?? 'No se pudo consultar la configuración de cumplimiento.'
        return false
      } finally {
        if (lectura === generacion) {
          pendiente = undefined
          cargando.value = false
        }
      }
    })()
    return pendiente
  }

  async function guardar(cambios: EstadoModuloCumplimiento[]): Promise<boolean> {
    const usuarioId = usuario.value?.sub
    const { data, error: fallo } = await supabase.rpc('fn_guardar_modulos_cumplimiento', { p_cambios: cambios })
    if (usuarioId !== usuario.value?.sub) return false
    if (fallo) throw fallo
    invalidarLectura()
    estados.value = data
    error.value = null
    return true
  }

  function estaActivo(modulo: ModuloCumplimiento): boolean {
    return estados.value.some(estado => estado.modulo === modulo && estado.activo)
  }

  return { estados, cargando, error, cargar, guardar, estaActivo }
})

export function useModulosCumplimiento() {
  const store = useModulosCumplimientoStore()
  return {
    ...storeToRefs(store),
    cargar: store.cargar,
    guardar: store.guardar,
    estaActivo: store.estaActivo,
  }
}

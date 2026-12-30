import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { useAuthStore } from '@/stores/auth.store'
import { createTestPinia, createTestVuetify } from '../../test-utils'

const activo = ref(false)
const cargarAvisosPeriodo = vi.fn()
const cargarModulos = vi.fn(async () => true)

vi.mock('~/composables/useModulosCumplimiento', () => ({
  useModulosCumplimiento: () => ({
    estados: ref([{ modulo: 'pld' }, { modulo: 'avisos_sat' }]),
    error: ref(null),
    cargar: cargarModulos,
    estaActivo: () => activo.value,
  }),
}))

vi.mock('~/composables/useAvisosSat', () => ({
  useAvisosSat: () => ({
    avisosPeriodo: ref([]),
    kpisPeriodo: ref({}),
    cargando: ref(false),
    guardando: ref(false),
    error: ref(null),
    cargarAvisosPeriodo,
  }),
}))

vi.stubGlobal('definePageMeta', vi.fn())
const PaginaAvisos = (await import('@/pages/avisos-sat/index.vue')).default
enableAutoUnmount(afterEach)

async function montarPagina(conPermiso = true) {
  const pinia = createTestPinia()
  const auth = useAuthStore(pinia)
  auth.setPermisos(conPermiso ? [{ modulo: 'avisos_sat', accion: 'ver', alcance: 'todas' }] : [])
  const wrapper = mount(PaginaAvisos, {
    global: {
      plugins: [pinia, createTestVuetify()],
      stubs: {
        AvisosSatAlerta24hCard: true,
        AvisosSatPeriodoBanner: true,
        AvisosSatKpisBar: true,
        AvisosSatOperacionesTable: true,
      },
    },
  })
  await flushPromises()
  return wrapper
}

describe('Página de Avisos SAT/UIF', () => {
  beforeEach(() => {
    activo.value = false
    vi.clearAllMocks()
  })

  it('impide cargar el periodo cuando se ingresa con el módulo desactivado', async () => {
    const wrapper = await montarPagina()

    expect(wrapper.text()).toContain('El módulo está desactivado para esta notaría')
    expect(cargarAvisosPeriodo).not.toHaveBeenCalled()
  })

  it('permite el acceso con Avisos activo y lo retira al desactivar el módulo', async () => {
    activo.value = true
    const wrapper = await montarPagina()
    expect(cargarAvisosPeriodo).toHaveBeenCalledOnce()

    activo.value = false
    await flushPromises()

    expect(wrapper.text()).toContain('El módulo está desactivado para esta notaría')
    expect(cargarAvisosPeriodo).toHaveBeenCalledOnce()
  })

  it('impide cargar el periodo con el módulo activo cuando no hay permiso', async () => {
    activo.value = true
    const wrapper = await montarPagina(false)

    expect(wrapper.text()).toContain('Tu cuenta no tiene permiso para consultar este módulo')
    expect(cargarAvisosPeriodo).not.toHaveBeenCalled()
  })
})

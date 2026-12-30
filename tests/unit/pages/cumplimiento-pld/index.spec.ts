import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { useAuthStore } from '@/stores/auth.store'
import { createTestPinia, createTestRouter, createTestVuetify } from '../../test-utils'

const activo = ref(true)
const filtrarResponsable = vi.fn()
const cargarModulos = vi.fn(async () => true)
const rango = vi.fn(async () => ({
  data: [{ id: 'escritura-1', instrumento: 48, objeto: 'Compraventa', estatus: 'borrador' }],
  count: 1,
  error: null,
}))

vi.mock('~/composables/useModulosCumplimiento', () => ({
  useModulosCumplimiento: () => ({
    estados: ref([{ modulo: 'pld' }, { modulo: 'avisos_sat' }]),
    error: ref(null),
    cargar: cargarModulos,
    estaActivo: () => activo.value,
  }),
}))

vi.mock('#imports', () => ({
  useSupabaseClient: () => ({
    from: () => ({
      select: () => ({
        order: () => ({
          range: rango,
          eq: (...args: unknown[]) => {
            filtrarResponsable(...args)
            return { range: rango }
          },
        }),
      }),
    }),
  }),
}))

vi.stubGlobal('definePageMeta', vi.fn())
const PaginaPld = (await import('@/pages/cumplimiento-pld/index.vue')).default
enableAutoUnmount(afterEach)

async function montarPagina(alcance: 'propias' | 'todas' | null) {
  const pinia = createTestPinia()
  const auth = useAuthStore(pinia)
  auth.setProfile({ id: 'usuario-1', nombreCompleto: 'Usuario', rolId: 'rol-1', rolNombre: 'Auxiliar', activo: true })
  auth.setPermisos(alcance ? [{ modulo: 'pld', accion: 'ver', alcance }] : [])
  const router = await createTestRouter('/cumplimiento-pld')
  const wrapper = mount(PaginaPld, { global: { plugins: [pinia, router, createTestVuetify()] } })
  await flushPromises()
  return wrapper
}

describe('Índice de Cumplimiento PLD/UIF', () => {
  beforeEach(() => {
    activo.value = true
    vi.clearAllMocks()
  })

  it('abre la pestaña de PLD de una escritura y filtra por responsable con alcance propio', async () => {
    const wrapper = await montarPagina('propias')

    expect(filtrarResponsable).toHaveBeenCalledWith('responsable_id', 'usuario-1')
    expect(wrapper.get('a[href="/escrituras/escritura-1?tab=pld"]').text()).toContain('Abrir PLD')
  })

  it('muestra el estado desactivado y no consulta escrituras', async () => {
    activo.value = false
    const wrapper = await montarPagina('todas')

    expect(wrapper.text()).toContain('El módulo está desactivado para esta notaría')
    expect(rango).not.toHaveBeenCalled()
  })

  it('no consulta escrituras sin permiso PLD', async () => {
    const wrapper = await montarPagina(null)

    expect(wrapper.text()).toContain('Tu cuenta no tiene permiso para consultar este módulo')
    expect(rango).not.toHaveBeenCalled()
  })
})

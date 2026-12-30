import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { useAuthStore } from '@/stores/auth.store'
import { createTestPinia, createTestVuetify } from '../../test-utils'

interface EscrituraFixture {
  instrumento: number
  anio: number
  objeto: string
  estatus: string
  responsable_id?: string
  actos_juridicos: { nombre: string; tipo: string; es_actividad_vulnerable?: boolean }
}

const { escrituraFixture, comparecientesFixture } = vi.hoisted(() => {
  return {
    escrituraFixture: {
      value: null as EscrituraFixture | null,
    },
    comparecientesFixture: {
      value: [] as Array<{ id: string; compareciente_id: string; rol_id: string }>,
    },
  }
})

function mockSupabaseClient() {
  return {
    from: (table: string) => {
      if (table === 'escrituras') {
        return {
          select: () => ({
            eq: () => ({
              single: () => Promise.resolve({ data: escrituraFixture.value, error: null }),
            }),
          }),
        }
      }
      if (
        table === 'escritura_comparecientes' ||
        table === 'acto_juridico_roles' ||
        table === 'tipos_identificacion_oficial' ||
        table === 'regimenes_patrimoniales'
      ) {
        return {
          select: () => {
            const res = Promise.resolve({
              data: table === 'escritura_comparecientes' ? comparecientesFixture.value : [],
              error: null,
            })
            return {
              eq: () => ({
                order: () => res,
                then: res.then.bind(res),
                catch: res.catch.bind(res),
              }),
              order: () => res,
              then: res.then.bind(res),
              catch: res.catch.bind(res),
            }
          },
        }
      }
      throw new Error(`Tabla no mockeada en este test: ${table}`)
    },
    rpc: () => Promise.resolve({ data: [], error: null }),
  }
}

vi.mock('#imports', () => ({
  useSupabaseClient: () => mockSupabaseClient(),
}))

const modulosActivos = ref({ pld: false, avisos_sat: false })
const estadoModulos = ref([
  { modulo: 'pld', activo: false, revision: 1 },
  { modulo: 'avisos_sat', activo: false, revision: 1 },
])

vi.mock('~/composables/useModulosCumplimiento', () => ({
  useModulosCumplimiento: () => ({
    estados: estadoModulos,
    cargando: ref(false),
    error: ref(null),
    cargar: async () => true,
    estaActivo: (modulo: keyof typeof modulosActivos.value) => modulosActivos.value[modulo],
  }),
}))

const EscrituraDetalle = (await import('@/pages/escrituras/[id].vue')).default
const ComparecientesTab = (await import('@/components/escrituras/tabs/ComparecientesTab.vue')).default
enableAutoUnmount(afterEach)

async function mountDetalle(query = '') {
  const vuetify = createTestVuetify()
  const pinia = createTestPinia()
  const auth = useAuthStore(pinia)
  auth.setProfile({ id: 'usuario-1', nombreCompleto: 'Usuario', rolId: 'rol-1', rolNombre: 'Auxiliar', activo: true })
  auth.setPermisos([
    { modulo: 'pld', accion: 'ver', alcance: 'todas' },
    { modulo: 'avisos_sat', accion: 'ver', alcance: 'todas' },
  ])
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/escrituras/:id', component: EscrituraDetalle }],
  })
  await router.push(`/escrituras/escritura-1${query}`)
  await router.isReady()

  const wrapper = mount(EscrituraDetalle, {
    global: { plugins: [vuetify, router, pinia], stubs: { PldCotejos: true, PldTab: true, AvisosTab: true } },
  })
  await flushPromises()
  return { wrapper, auth }
}

it('cuenta personas vinculadas y actualiza la barra al recargar los vínculos', async () => {
  escrituraFixture.value = {
    instrumento: 10,
    anio: 2026,
    objeto: 'Compraventa de prueba',
    estatus: 'protocolizada',
    actos_juridicos: { nombre: 'Compraventa', tipo: 'traslativo' },
  }
  comparecientesFixture.value = [
    { id: 'vinculo-1', compareciente_id: 'persona-1', rol_id: 'rol-1' },
    { id: 'vinculo-2', compareciente_id: 'persona-1', rol_id: 'rol-2' },
    { id: 'vinculo-3', compareciente_id: 'persona-2', rol_id: 'rol-1' },
  ]
  try {
    const { wrapper } = await mountDetalle()
    const datos = wrapper.get('section dl')
    expect(datos.text()).toContain('2 vinculados')

    comparecientesFixture.value = comparecientesFixture.value.slice(0, 2)
    await wrapper.getComponent(ComparecientesTab).vm.cargar()
    expect(datos.text()).toContain('1 vinculado')
  } finally {
    comparecientesFixture.value = []
  }
})

// La escritura se deja en estatus 'protocolizada' en ambos casos para que
// ProtocolizarButton no se renderice y no requiera mockear su propia
// llamada RPC — este test solo cubre la visibilidad condicional de la
// pestaña de Georreferenciación (FR-017).
describe('Escrituras - detalle (pestaña Georreferenciación)', () => {
  beforeEach(() => {
    escrituraFixture.value = null
  })

  it('muestra la pestaña de Georreferenciación cuando el acto es traslativo', async () => {
    escrituraFixture.value = {
      instrumento: 1,
      anio: 2026,
      objeto: 'Compraventa de prueba',
      estatus: 'protocolizada',
      actos_juridicos: { nombre: 'Compraventa', tipo: 'traslativo' },
    }

    const { wrapper } = await mountDetalle()

    expect(wrapper.text()).toContain('Georreferenciación')
  })

  it('oculta la pestaña de Georreferenciación cuando el acto no es traslativo', async () => {
    escrituraFixture.value = {
      instrumento: 2,
      anio: 2026,
      objeto: 'Testamento de prueba',
      estatus: 'protocolizada',
      actos_juridicos: { nombre: 'Testamento', tipo: 'no_traslativo' },
    }

    const { wrapper } = await mountDetalle()

    expect(wrapper.text()).not.toContain('Georreferenciación')
  })
})

describe('Escrituras - módulos de cumplimiento', () => {
  beforeEach(() => {
    modulosActivos.value = { pld: false, avisos_sat: false }
    escrituraFixture.value = {
      instrumento: 3,
      anio: 2026,
      objeto: 'Compraventa de prueba',
      estatus: 'protocolizada',
      responsable_id: 'usuario-2',
      actos_juridicos: { nombre: 'Compraventa', tipo: 'traslativo', es_actividad_vulnerable: true },
    }
  })

  it.each([false, undefined])('mantiene solo los cotejos con actividad vulnerable %s', async vulnerable => {
    modulosActivos.value.pld = true
    escrituraFixture.value!.actos_juridicos.es_actividad_vulnerable = vulnerable
    const { wrapper } = await mountDetalle('?tab=pld')
    expect(wrapper.find('#escritura-tab-pld').exists()).toBe(false)
    expect(wrapper.find('#escritura-panel-pld').exists()).toBe(false)
    expect(wrapper.getComponent({ name: 'VTabs' }).props('modelValue')).toBe('comparecientes')
    expect(wrapper.find('pld-cotejos-stub').exists()).toBe(true)
  })

  it.each([
    [false, false], [true, false], [false, true], [true, true],
  ])('refleja en las pestañas PLD %s y Avisos %s', async (pld, avisos) => {
    modulosActivos.value = { pld, avisos_sat: avisos }
    const { wrapper } = await mountDetalle()

    expect(wrapper.find('pld-cotejos-stub').exists()).toBe(pld)
    expect(wrapper.text().includes('Cumplimiento PLD')).toBe(pld)
    expect(wrapper.text().includes('Avisos SAT/UIF')).toBe(avisos)
    expect(wrapper.text()).toContain('Comparecientes')
  })

  it('no presenta un módulo con alcance propio al abrir una escritura ajena', async () => {
    modulosActivos.value = { pld: true, avisos_sat: true }
    const { wrapper, auth } = await mountDetalle()
    auth.setPermisos([{ modulo: 'pld', accion: 'ver', alcance: 'propias' }])
    await wrapper.vm.$nextTick()

    expect(wrapper.find('pld-cotejos-stub').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('Cumplimiento PLD')
    expect(wrapper.text()).not.toContain('Avisos SAT/UIF')
  })

  it('abre PLD desde un enlace y vuelve a Comparecientes cuando se desactiva', async () => {
    modulosActivos.value = { pld: true, avisos_sat: true }
    const { wrapper } = await mountDetalle('?tab=pld')
    const tabs = wrapper.getComponent({ name: 'VTabs' })
    expect(tabs.props('modelValue')).toBe('pld')

    modulosActivos.value.pld = false
    await flushPromises()

    expect(tabs.props('modelValue')).toBe('comparecientes')
    expect(wrapper.text()).toContain('El módulo está desactivado para esta notaría')
    expect(wrapper.findComponent({ name: 'PldTab' }).exists()).toBe(false)
  })

  it('mantiene Comparecientes al entrar por un enlace de PLD desactivado', async () => {
    const { wrapper } = await mountDetalle('?tab=pld')

    expect(wrapper.getComponent({ name: 'VTabs' }).props('modelValue')).toBe('comparecientes')
    expect(wrapper.text()).toContain('El módulo está desactivado para esta notaría')
  })
})

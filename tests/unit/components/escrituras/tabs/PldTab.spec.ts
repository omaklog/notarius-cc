import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createTestVuetify } from '../../../test-utils'
import PldTab from '@/components/escrituras/tabs/PldTab.vue'
import { usePldStore } from '@/stores/pld'
import { useAuthStore } from '@/stores/auth.store'

import PldCotejos from '@/components/pld/PldCotejos.vue'

const mockEvaluacion = {
  escritura_id: 'esc-123',
  estatus_global: 'aprobado',
  motivos_bloqueo: [],
  monto_operacion: 4500000,
  monto_efectivo: 500000,
  uma_valor_aplicado: 113.14,
  uma_fecha_aplicada: '2026-09-15',
  requiere_aviso: true,
  excede_limite_efectivo: false,
  evaluado_at: '2026-09-15T11:35:18Z'
}

const mockSupabase = {
  from: (table: string) => ({
    select: () => ({
      eq: () => {
        if (table === 'pld_evaluaciones_escritura') return { maybeSingle: () => ({ data: mockEvaluacion }) }
        if (table === 'pld_listas_catalogo') return { order: () => ({ data: [] }) }
        return { data: [] }
      }
    })
  }),
  rpc: vi.fn().mockResolvedValue({ data: mockEvaluacion, error: null })
}

vi.mock('#imports', () => ({
  useSupabaseClient: () => mockSupabase
}))

describe('PldTab.vue', () => {
  let vuetify: ReturnType<typeof createTestVuetify>

  beforeEach(() => {
    setActivePinia(createPinia())
    useAuthStore().setPermisos([{ modulo: 'pld', accion: 'crear', alcance: 'todas' }])
    vuetify = createTestVuetify()
    vi.clearAllMocks()
  })

  it('ensambla el semáforo global, tarjetas de umbrales y resumen de cotejos', async () => {

    const wrapper = mount(PldTab, {
      props: {
        escrituraId: 'esc-123',
        responsableId: null,
        fechaCelebracion: null,
        totalComparecientes: 2,
        verificados: 1
      },
      global: {
        plugins: [vuetify]
      }
    })

    await flushPromises()

    // 1. Semáforo Global
    expect(wrapper.text()).toContain('ESTADO GLOBAL: VERIFICADO — CUMPLIMIENTO SATISFECHO')
    // 2. Tarjetas de Umbrales
    expect(wrapper.text()).toContain('Cálculo Económico LFPIORPI')
    expect(wrapper.text()).toContain('Dictamen de Avisos SAT / UIF')
    expect(wrapper.text()).toContain('Control de Efectivo (Restricción)')
    expect(wrapper.text()).toContain('1 de 2 comparecientes verificados')
    expect(wrapper.text()).not.toContain('Cotejo PLD de comparecientes')
    await wrapper.findAll('button').find(btn => btn.text().includes('Ver cotejos'))!.trigger('click')
    expect(wrapper.emitted('ver-cotejos')).toHaveLength(1)
  })

  it('cuenta una sola vez al compareciente con dos roles y no inicia el análisis económico', async () => {
    const persona = { id: '1', compareciente_id: 'a', nombre: 'Juan', tipo_persona: 'fisica', rol: 'Comprador' }
    const wrapper = mount(PldCotejos, {
      props: {
        escrituraId: 'esc-123', responsableId: null,
        comparecientes: [persona, { ...persona, id: '2', rol: 'Representante' }],
      },
      global: { plugins: [vuetify] },
    })
    await flushPromises()
    expect(wrapper.text()).toContain('Cotejo PLD de comparecientes')
    expect(wrapper.emitted('verificados')?.at(-1)).toEqual([0])
    const store = usePldStore()
    store.consultasMap.a = Object.fromEntries(
      ['lpb_uif', 'ofac_sdn', 'onu_consolidada', 'sat_69b'].map(codigo => [codigo, { resultado: 'limpio' }]),
    ) as typeof store.consultasMap.a
    await flushPromises()
    expect(wrapper.emitted('verificados')?.at(-1)).toEqual([1])
    expect(mockSupabase.rpc).not.toHaveBeenCalled()
  })
})

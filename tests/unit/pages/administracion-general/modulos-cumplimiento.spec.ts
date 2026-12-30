import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { createTestVuetify } from '../../test-utils'

const { actualizar, cargar } = vi.hoisted(() => ({ actualizar: vi.fn(), cargar: vi.fn() }))
const estados = ref([
  { modulo: 'avisos_sat', activo: false, revision: 1 },
  { modulo: 'pld', activo: false, revision: 1 },
])

vi.mock('~/composables/useModulosCumplimiento', () => ({
  useModulosCumplimiento: () => ({ estados, cargando: ref(false), error: ref(null), cargar, guardar: actualizar }),
}))
vi.mock('#imports', () => ({
  useSupabaseClient: () => ({
    from: () => ({ select: () => ({ eq: () => ({ order: () => ({ limit: async () => ({ data: [] }) }) }) }) }),
  }),
}))

vi.stubGlobal('definePageMeta', vi.fn())
const { default: Panel } = await import('~/pages/administracion-general/modulos-cumplimiento.vue')

beforeEach(() => {
  vi.clearAllMocks()
  estados.value = [
    { modulo: 'avisos_sat', activo: false, revision: 1 },
    { modulo: 'pld', activo: false, revision: 1 },
  ]
  cargar.mockResolvedValue(true)
})

it('guarda únicamente el módulo modificado con su revisión y confirma el resultado', async () => {
  actualizar.mockImplementationOnce(async () => {
    estados.value = [{ modulo: 'avisos_sat', activo: false, revision: 1 }, { modulo: 'pld', activo: true, revision: 2 }]
    return true
  })
  const wrapper = mount(Panel, { global: { plugins: [createTestVuetify()] } })
  await flushPromises()
  await wrapper.get('input[aria-label="Cumplimiento PLD/UIF"]').setValue(true)
  await wrapper.get('form').trigger('submit')
  await flushPromises()

  expect(actualizar).toHaveBeenCalledWith([{ modulo: 'pld', activo: true, revision: 1 }])
  expect(wrapper.get('input[aria-label="Avisos SAT/UIF"]').element).toHaveProperty('checked', false)
  expect(wrapper.text()).toContain('Configuración guardada')
  wrapper.unmount()
})

it('informa un conflicto y vuelve a mostrar los estados confirmados', async () => {
  actualizar.mockRejectedValueOnce({ code: 'PT409', message: 'Otro usuario cambió la configuración.' })
  const wrapper = mount(Panel, { global: { plugins: [createTestVuetify()] } })
  await flushPromises()
  await wrapper.get('input[aria-label="Avisos SAT/UIF"]').setValue(true)
  await wrapper.get('form').trigger('submit')
  await flushPromises()

  expect(cargar).toHaveBeenCalledWith({ forzar: true })
  expect(wrapper.text()).toContain('Otro usuario cambió la configuración.')
  expect(wrapper.get('input[aria-label="Avisos SAT/UIF"]').element).toHaveProperty('checked', false)
  wrapper.unmount()
})

import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import EscrituraForm from '~/components/escrituras/EscrituraForm.vue'
import EscriturasPage from '~/pages/escrituras/index.vue'
import { createTestRouter, createTestVuetify } from '../../test-utils'

const { buscarEscritura, insertarEscritura } = vi.hoisted(() => ({
  buscarEscritura: vi.fn(),
  insertarEscritura: vi.fn(),
}))

vi.mock('#imports', () => ({
  useSupabaseClient: () => ({
    from: () => ({
      select: () => {
        const query = {
          order: () => Promise.resolve({ data: [] }),
          eq: () => query,
          maybeSingle: buscarEscritura,
        }
        return query
      },
      insert: insertarEscritura,
    }),
  }),
}))

vi.mock('~/composables/useAuth', () => ({
  useAuth: () => ({ user: { value: { id: 'usuario-1' } } }),
}))

async function enviarEscritura() {
  const router = await createTestRouter('/escrituras')
  const wrapper = mount(EscriturasPage, {
    global: {
      plugins: [createTestVuetify(), router],
      stubs: {
        VDialog: { props: ['modelValue'], template: '<div v-if="modelValue" role="dialog"><slot /></div>' },
        EscrituraForm: { template: '<div><slot name="actions" /></div>' },
        EscriturasFiltros: true,
      },
    },
  })

  await wrapper.get('button').trigger('click')
  wrapper.getComponent(EscrituraForm).vm.$emit('submit', {
    instrumento: 1,
    volumen: 1,
    actoJuridicoId: 'acto-1',
    objeto: 'Predio Principal',
    paginaInicial: null,
    paginaFinal: null,
    fechaCelebracion: null,
    montoOperacion: null,
    observaciones: null,
  })
  await flushPromises()
  return { wrapper, router }
}

describe('Registro de escrituras duplicadas', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    buscarEscritura.mockResolvedValue({ data: null })
    insertarEscritura.mockResolvedValue({ error: {
      code: '23505',
      message: 'duplicate key value violates unique constraint "escrituras_instrumento_key"',
    } })
  })

  it('muestra el número duplicado dentro del formulario y permite abrir el registro', async () => {
    buscarEscritura.mockResolvedValueOnce({ data: { id: 'escritura-1' } })

    const { wrapper, router } = await enviarEscritura()

    expect(wrapper.get('[role="dialog"]').text()).toContain('El número de escritura 1 ya está registrado')
    const enlace = wrapper.get('a[href="/escrituras/escritura-1"]')
    expect(enlace.text()).toBe('Abrir escritura existente')
    expect(insertarEscritura).not.toHaveBeenCalled()
    await enlace.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/escrituras/escritura-1')
    wrapper.unmount()
  })

  it('recupera el enlace si el número se ocupa antes de completar el guardado', async () => {
    buscarEscritura.mockResolvedValueOnce({ data: null })
      .mockResolvedValueOnce({ data: { id: 'escritura-1' } })

    const { wrapper } = await enviarEscritura()

    expect(insertarEscritura).toHaveBeenCalledOnce()
    expect(wrapper.get('a[href="/escrituras/escritura-1"]').text()).toBe('Abrir escritura existente')
    wrapper.unmount()
  })

  it('muestra el aviso sin enlace si la sesión no tiene acceso a la escritura', async () => {
    const { wrapper } = await enviarEscritura()

    expect(wrapper.get('[role="dialog"]').text()).toContain('El número de escritura 1 ya está registrado')
    expect(wrapper.find('[role="dialog"] a').exists()).toBe(false)
    wrapper.unmount()
  })
})

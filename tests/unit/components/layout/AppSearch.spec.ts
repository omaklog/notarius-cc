import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { VAutocomplete } from 'vuetify/components'
import AppSearch from '@/components/layout/AppSearch.vue'
import { createTestRouter, createTestVuetify } from '../../test-utils'

const { tabla, filtrarNumero, filtrarNombre, ejecutar } = vi.hoisted(() => ({
  tabla: vi.fn(),
  filtrarNumero: vi.fn(),
  filtrarNombre: vi.fn(),
  ejecutar: vi.fn(),
}))

vi.mock('#imports', () => ({
  useSupabaseClient: () => ({
    from: tabla.mockImplementation(() => {
      const consulta = {
        select: () => consulta,
        eq: (columna: string, numero: number) => {
          filtrarNumero(columna, numero)
          return consulta
        },
        ilike: (columna: string, patron: string) => {
          filtrarNombre(columna, patron)
          return consulta
        },
        order: () => consulta,
        limit: () => consulta,
        abortSignal: ejecutar,
      }
      return consulta
    }),
  }),
}))

async function montarBusqueda(escrituras = true, comparecientes = true) {
  const router = await createTestRouter('/')
  const wrapper = mount(AppSearch, {
    attachTo: document.body,
    props: { escrituras, comparecientes },
    global: { plugins: [createTestVuetify(), router] },
  })
  const campo = wrapper.getComponent(VAutocomplete)
  return { wrapper, campo, router }
}

describe('Búsqueda de la barra de navegación', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  })

  afterEach(() => vi.useRealTimers())

  it.each(['00100', '00,100'])('busca un número exacto (%s) y abre su detalle', async (termino) => {
    ejecutar.mockResolvedValueOnce({ data: [{ id: 'e1', instrumento: 100, objeto: 'Predio' }] })
    const { wrapper, campo, router } = await montarBusqueda()

    const input = campo.get<HTMLInputElement>('input')
    input.element.focus()
    await wrapper.vm.$nextTick()
    await input.setValue(termino)
    await vi.advanceTimersByTimeAsync(250)
    expect(tabla).toHaveBeenCalledWith('escrituras')
    expect(filtrarNumero).toHaveBeenCalledWith('instrumento', 100)
    expect(campo.props('items')).toEqual([expect.objectContaining({ titulo: 'Escritura 100', ruta: '/escrituras/e1' })])

    const opcion = document.querySelector<HTMLElement>('[role="option"]')
    expect(opcion?.textContent).toContain('Escritura 100')
    opcion?.click()
    await vi.advanceTimersByTimeAsync(100)
    expect(router.currentRoute.value.path).toBe('/escrituras/e1')
    expect(campo.props('search')).toBe('')
    wrapper.unmount()
  })

  it('enfoca el buscador con el atajo de teclado', async () => {
    const { wrapper, campo } = await montarBusqueda()
    const input = campo.get<HTMLInputElement>('input')
    const comando = /Mac|iPhone|iPad/.test(navigator.platform)
    const atajo = new KeyboardEvent('keydown', {
      key: 'k',
      metaKey: comando,
      ctrlKey: !comando,
      cancelable: true,
    })

    window.dispatchEvent(atajo)

    expect(atajo.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(input.element)
    wrapper.unmount()
  })

  it('busca por nombre parcial y genera el enlace al compareciente', async () => {
    ejecutar.mockResolvedValueOnce({ data: [{ id: 'c1', nombre: 'María García' }] })
    const { wrapper, campo } = await montarBusqueda()

    await campo.get('input').setValue(' García ')
    await vi.advanceTimersByTimeAsync(250)

    expect(tabla).toHaveBeenCalledWith('comparecientes')
    expect(filtrarNombre).toHaveBeenCalledWith('nombre', '%García%')
    expect(campo.props('items')).toEqual([expect.objectContaining({ titulo: 'María García', ruta: '/comparecientes/c1' })])
    wrapper.unmount()
  })

  it('omite la consulta de comparecientes cuando no está disponible', async () => {
    const { wrapper, campo } = await montarBusqueda(true, false)

    await campo.get('input').setValue('García')
    await vi.advanceTimersByTimeAsync(250)

    expect(tabla).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})

import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import PredioMapaLeaflet from '~/components/georreferenciacion/PredioMapaLeaflet.vue'
import { createTestVuetify } from '../../test-utils'

const { mapa, obtenerPosicion, crearMarcador, crearPoligono, actualizarPoligono, crearLinea, crearEtiqueta, centroPredio } = vi.hoisted(() => {
  const actualizarPoligono = vi.fn()
  return {
    mapa: {
      setView: vi.fn(), on: vi.fn(), remove: vi.fn(), removeLayer: vi.fn(), invalidateSize: vi.fn(),
      fitBounds: vi.fn(), stop: vi.fn(), addLayer: vi.fn(),
      getBoundsZoom: vi.fn(), getMinZoom: () => 0, getMaxZoom: () => 19,
      getCenter: vi.fn(), getZoom: vi.fn(),
      mouseEventToLatLng: (e: PointerEvent) => ({ lat: 17.06 + e.clientY / 10000, lng: -96.72 }),
      dragging: { disable: vi.fn(), enable: vi.fn() },
    },
    centroPredio: { lat: 17.06, lng: -96.72, equals: (otro: { lat: number; lng: number }) => otro.lat === 17.06 && otro.lng === -96.72 },
    obtenerPosicion: vi.fn(),
    actualizarPoligono,
    crearPoligono: vi.fn((coords, _opciones) => ({ addTo: () => ({ getBounds: () => coords, setLatLngs: actualizarPoligono }) })),
    crearLinea: vi.fn((_coords, _opciones) => ({ addTo: () => ({ remove: vi.fn(), setLatLngs: vi.fn() }) })),
    crearEtiqueta: vi.fn(() => {
      const etiqueta = { setLatLng: vi.fn(), setContent: vi.fn(), addTo: vi.fn(), remove: vi.fn() }
      etiqueta.setLatLng.mockReturnValue(etiqueta)
      etiqueta.setContent.mockReturnValue(etiqueta)
      return etiqueta
    }),
    crearMarcador: vi.fn((_coords, _opciones) => {
      const marcador = { addTo: () => marcador, on: vi.fn(), dragging: { enable: vi.fn(), disable: vi.fn() } }
      return marcador
    }),
  }
})

vi.mock('leaflet', () => ({
  Icon: { Default: { prototype: {}, mergeOptions: vi.fn() } },
  map: () => mapa,
  tileLayer: () => ({ isLoading: () => false }),
  control: { zoom: () => ({ addTo: vi.fn() }) },
  DomEvent: { stopPropagation: vi.fn() },
  divIcon: (opciones: unknown) => opciones,
  marker: crearMarcador,
  polygon: crearPoligono,
  polyline: crearLinea,
  tooltip: crearEtiqueta,
}))

enableAutoUnmount(afterEach)

describe('Ubicación inicial del mapa del predio', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition: obtenerPosicion },
    })
  })

  afterEach(() => Reflect.deleteProperty(navigator, 'geolocation'))

  it('aplica el cambio de capa y distingue la opción activa en pantalla completa', async () => {
    const wrapper = mount(PredioMapaLeaflet, {
      props: { fullscreen: true }, global: { plugins: [createTestVuetify()] },
    })
    await vi.waitFor(() => expect(mapa.on).toHaveBeenCalledWith('click', expect.any(Function)))
    const calles = wrapper.get('button[aria-label="Calles"]')
    const satelite = wrapper.get('button[aria-label="Satélite"]')
    expect(calles.attributes('aria-pressed')).toBe('true')
    await satelite.trigger('click')
    expect(satelite.attributes('aria-pressed')).toBe('true')
    expect(calles.attributes('aria-pressed')).toBe('false')
    expect(mapa.removeLayer).toHaveBeenCalledOnce()
    expect(mapa.addLayer).toHaveBeenCalledOnce()
  })

  it('calcula el zoom máximo para el recorte del croquis y restaura la vista si falla la captura', async () => {
    const anillo: [number, number][] = [[-96.72, 17.06], [-96.721, 17.06], [-96.72, 17.061], [-96.72, 17.06]]
    const limites = Object.assign([], { isValid: () => true, getCenter: () => centroPredio })
    crearPoligono.mockReturnValueOnce({ addTo: () => ({ getBounds: () => limites, setLatLngs: vi.fn() }) })
    mapa.getBoundsZoom.mockReturnValue(16)
    const centroAnterior = { lat: 17.1, lng: -96.7 }
    mapa.getCenter.mockReturnValueOnce(centroAnterior).mockReturnValueOnce(centroPredio)
    mapa.getZoom.mockReturnValueOnce(13).mockReturnValueOnce(16)
    const contexto = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const wrapper = mount(PredioMapaLeaflet, {
      props: { modelValue: anillo, predioActivoId: 'predio-1' },
      global: { plugins: [createTestVuetify()] },
    })

    try {
      await vi.waitFor(() => expect(mapa.fitBounds).toHaveBeenCalledOnce())
      const canvas = wrapper.get('.mapa-leaflet-canvas').element
      Object.defineProperties(canvas, { clientWidth: { value: 1200 }, clientHeight: { value: 400 } })
      expect(wrapper.vm.obtenerZoomCroquis()).toEqual({ minimo: 0, maximo: 16, inicial: 16 })
      expect(mapa.getBoundsZoom).toHaveBeenCalledWith(limites, false, [648, 48])
      expect(await wrapper.vm.capturarMapaBase64(19)).toBeNull()
      expect(mapa.setView.mock.calls).toEqual([
        [centroPredio, 16, { animate: false }],
        [centroAnterior, 13, { animate: false }],
      ])
    } finally {
      contexto.mockRestore()
    }
  })

  it('dibuja y encuadra el polígono de cada predio al cambiar la selección', async () => {
    const primero: [number, number][] = [[-96.72, 17.06], [-96.721, 17.06], [-96.72, 17.061], [-96.72, 17.06]]
    const segundo: [number, number][] = [[-96.71, 17.07], [-96.711, 17.07], [-96.71, 17.071], [-96.71, 17.07]]
    const wrapper = mount(PredioMapaLeaflet, {
      props: { modelValue: primero, predioActivoId: 'predio-1' },
      global: { plugins: [createTestVuetify()] },
    })
    await vi.waitFor(() => expect(mapa.fitBounds).toHaveBeenCalledOnce())

    await wrapper.setProps({ modelValue: segundo, predioActivoId: 'predio-2' })
    const anilloMapa = segundo.map(([lng, lat]) => [lat, lng])
    expect(crearPoligono).toHaveBeenLastCalledWith(anilloMapa, expect.objectContaining({ color: '#1B3A5F' }))
    expect(mapa.fitBounds).toHaveBeenLastCalledWith(anilloMapa, expect.objectContaining({ maxZoom: 17 }))

    await wrapper.setProps({ predioActivoId: 'predio-3' })
    expect(mapa.fitBounds).toHaveBeenCalledTimes(3)
    expect(obtenerPosicion).not.toHaveBeenCalled()
  })

  it('habilita el dibujo en un lote vacío aunque el lote anterior tuviera un polígono o un trazo pendiente', async () => {
    const anillo: [number, number][] = [[-96.72, 17.06], [-96.721, 17.06], [-96.72, 17.061], [-96.72, 17.06]]
    const wrapper = mount(PredioMapaLeaflet, {
      props: { modelValue: anillo, predioActivoId: 'predio-1' },
      global: { plugins: [createTestVuetify()] },
    })
    await vi.waitFor(() => expect(mapa.fitBounds).toHaveBeenCalledOnce())

    const dibujar = () => wrapper.get('button[aria-label="Dibujar polígono"]')
    expect(dibujar().element.disabled).toBe(true)
    await wrapper.setProps({ predioActivoId: '', modelValue: [], seleccionMapa: 1 })
    expect(dibujar().element.disabled).toBe(false)

    await dibujar().trigger('click')
    const pulsarMapa = mapa.on.mock.calls.find(([evento]) => evento === 'click')![1]
    pulsarMapa({ latlng: { lat: 17.06, lng: -96.72 } })
    await wrapper.setProps({ seleccionMapa: 2 })
    expect(dibujar().element.disabled).toBe(false)
    expect(wrapper.get('.mapa-leaflet-canvas').classes()).not.toContain('mapa-leaflet-canvas--dibujando')
    expect(mapa.fitBounds).toHaveBeenCalledOnce()
  })

  it('centra un mapa sin polígono en las coordenadas del dispositivo', async () => {
    mount(PredioMapaLeaflet, { global: { plugins: [createTestVuetify()] } })
    await vi.waitFor(() => expect(obtenerPosicion).toHaveBeenCalledOnce())
    obtenerPosicion.mock.calls[0]![0]({ coords: { latitude: 17.06, longitude: -96.72 } })
    expect(mapa.setView).toHaveBeenCalledWith([17.06, -96.72], 16)
  })

  it('respeta el encuadre si el usuario mueve el mapa antes de recibir las coordenadas', async () => {
    mount(PredioMapaLeaflet, { global: { plugins: [createTestVuetify()] } })
    await vi.waitFor(() => expect(obtenerPosicion).toHaveBeenCalledOnce())

    const moverMapa = mapa.on.mock.calls.find(([evento]) => evento === 'dragstart zoomstart')
    moverMapa?.[1]()
    obtenerPosicion.mock.calls[0]![0]({ coords: { latitude: 17.06, longitude: -96.72 } })
    expect(mapa.setView).not.toHaveBeenCalled()
  })

  it.each([true, false])('previsualiza la distancia y fija el punto final sin modificar el polígono (arrastre: %s)', async (arrastrar) => {
    const wrapper = mount(PredioMapaLeaflet, { global: { plugins: [createTestVuetify()] } })
    await vi.waitFor(() => expect(mapa.on).toHaveBeenCalledWith('click', expect.any(Function)))

    const medir = wrapper.get('button[aria-label="Medir distancia"]')
    await medir.trigger('click')
    expect(mapa.dragging.disable).toHaveBeenCalledOnce()
    const canvas = wrapper.get('.mapa-leaflet-canvas')
    const puntero = (evento: string, clientY: number) => canvas.trigger(evento, {
      pointerId: 1, isPrimary: true, button: 0, clientX: 0, clientY,
    })
    await puntero('pointerdown', 0)
    if (!arrastrar) await puntero('pointerup', 0)
    await puntero('pointermove', 10)

    expect(wrapper.get('[role="status"]').text()).toMatch(/Distancia: 111[.,]/)
    expect(crearLinea).toHaveBeenCalledOnce()
    const etiqueta = crearEtiqueta.mock.results[0]!.value
    expect(etiqueta.setContent).toHaveBeenLastCalledWith(expect.stringMatching(/^111[.,].+ m$/))

    await puntero('pointermove', 20)
    expect(wrapper.get('[role="status"]').text()).toMatch(/Distancia: 222[.,]/)
    expect(crearLinea).toHaveBeenCalledOnce()
    if (!arrastrar) await puntero('pointerdown', 20)
    await puntero('pointerup', 20)
    await puntero('pointermove', 30)
    expect(wrapper.get('[role="status"]').text()).toMatch(/Distancia: 222[.,]/)
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()

    await medir.trigger('click')
    expect(etiqueta.remove).toHaveBeenCalledOnce()
    expect(mapa.dragging.enable).toHaveBeenCalledOnce()
  })

  it.each([false, true])('cierra el anillo y conserva el encuadre en pantalla completa (%s)', async (fullscreen) => {
    const wrapper = mount(PredioMapaLeaflet, {
      props: { fullscreen }, global: { plugins: [createTestVuetify()] },
    })
    await vi.waitFor(() => expect(mapa.on).toHaveBeenCalledWith('click', expect.any(Function)))

    await wrapper.get('button[aria-label="Dibujar polígono"]').trigger('click')
    const canvas = wrapper.get('.mapa-leaflet-canvas')
    expect(canvas.classes()).toContain('mapa-leaflet-canvas--dibujando')
    const pulsarMapa = mapa.on.mock.calls.find(([evento]) => evento === 'click')![1]
    const pulsarVertice = (indice: number) => {
      const marcador = crearMarcador.mock.results.at(indice)!.value
      marcador.on.mock.calls.find(([evento]) => evento === 'click')![1]({})
    }

    pulsarMapa({ latlng: { lat: 17.06, lng: -96.72 } })
    pulsarMapa({ latlng: { lat: 17.06, lng: -96.721 } })
    pulsarVertice(-2)
    expect(wrapper.emitted('change')).toBeUndefined()

    pulsarMapa({ latlng: { lat: 17.061, lng: -96.72 } })
    pulsarVertice(-2)
    expect(wrapper.emitted('change')).toBeUndefined()
    expect(crearMarcador.mock.calls.at(-3)?.[1]).toMatchObject({ title: 'Cerrar polígono' })
    pulsarVertice(-3)
    await wrapper.vm.$nextTick()

    const original = [[-96.72, 17.06], [-96.721, 17.06], [-96.72, 17.061], [-96.72, 17.06]]
    expect(wrapper.emitted('change')).toEqual([[original]])
    expect(wrapper.text()).toContain('3 vértices delimitados')
    expect(canvas.classes()).not.toContain('mapa-leaflet-canvas--dibujando')
    expect(wrapper.find('button[aria-label="Editar vértices"]').exists()).toBe(false)
    expect(crearMarcador.mock.calls.slice(-3).map(([, opciones]) => opciones.draggable)).toEqual([true, true, true])

    const primerVertice = crearMarcador.mock.results.at(-3)!.value
    const moverVertice = primerVertice.on.mock.calls.find(([evento]) => evento === 'drag')![1]
    const soltarVertice = primerVertice.on.mock.calls.find(([evento]) => evento === 'dragend')![1]
    const anilloAjustado = [[-96.722, 17.062], original[1], original[2], [-96.722, 17.062]]
    moverVertice({ latlng: { lat: 17.062, lng: -96.722 } })
    expect(actualizarPoligono).toHaveBeenCalledWith(anilloAjustado.map(([lng, lat]) => [lat, lng]))
    expect(wrapper.emitted('change')).toEqual([[original]])
    soltarVertice()
    expect(wrapper.emitted('update:modelValue')).toEqual([[original], [anilloAjustado]])
    expect(wrapper.emitted('change')).toEqual([[original], [anilloAjustado]])
    expect(mapa.fitBounds).toHaveBeenCalledTimes(fullscreen ? 0 : 1)
  })

  it('suspende y recupera el arrastre al medir y respeta el modo de solo lectura', async () => {
    const anillo: [number, number][] = [[-96.72, 17.06], [-96.721, 17.06], [-96.72, 17.061], [-96.72, 17.06]]
    const wrapper = mount(PredioMapaLeaflet, {
      props: { modelValue: anillo, editable: false },
      global: { plugins: [createTestVuetify()] },
    })
    await vi.waitFor(() => expect(mapa.fitBounds).toHaveBeenCalledOnce())
    expect(crearMarcador.mock.calls.map(([, opciones]) => opciones.draggable)).toEqual([false, false, false])
    const vertice = crearMarcador.mock.results[0]!.value
    await wrapper.setProps({ editable: true })
    expect(vertice.dragging.enable).toHaveBeenCalledOnce()

    const medir = wrapper.get('button[aria-label="Medir distancia"]')
    await medir.trigger('click')
    expect(vertice.dragging.disable).toHaveBeenCalledOnce()

    await medir.trigger('click')
    expect(vertice.dragging.enable).toHaveBeenCalledTimes(2)
  })

  it('cancela los vértices temporales y restablece las herramientas sin modificar el predio', async () => {
    const wrapper = mount(PredioMapaLeaflet, { global: { plugins: [createTestVuetify()] } })
    await vi.waitFor(() => expect(mapa.on).toHaveBeenCalledWith('click', expect.any(Function)))

    await wrapper.get('button[aria-label="Dibujar polígono"]').trigger('click')
    const pulsarMapa = mapa.on.mock.calls.find(([evento]) => evento === 'click')![1]
    pulsarMapa({ latlng: { lat: 17.06, lng: -96.72 } })
    expect(wrapper.find('button[aria-label="Medir distancia"]').exists()).toBe(false)
    await wrapper.get('button[aria-label="Cancelar trazado"]').trigger('click')

    expect(mapa.removeLayer).toHaveBeenCalledWith(crearMarcador.mock.results[0]?.value)
    expect(wrapper.emitted('cancelar-dibujo')).toHaveLength(1)
    expect(wrapper.emitted('change')).toBeUndefined()
    expect(wrapper.get('button[aria-label="Dibujar polígono"]').element.disabled).toBe(false)
    expect(wrapper.get('button[aria-label="Medir distancia"]').element.disabled).toBe(false)
  })
})

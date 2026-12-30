import { DOMWrapper, flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { ref } from 'vue'
import TramitesTab from '~/components/escrituras/tabs/TramitesTab.vue'
import { createTestVuetify } from '../../test-utils'
import type { TramiteResumen, PasoEscrituraItem } from '~/types/tramites'

vi.mock('#imports', () => ({
  useSupabaseClient: () => ({
    from: vi.fn(),
    storage: { from: vi.fn() }
  })
}))

const mockTramites = ref<TramiteResumen[]>([])
const mockPasosEscritura = ref<PasoEscrituraItem[]>([])
const mockCargarTramitesEscritura = vi.fn().mockImplementation(() => Promise.resolve(mockTramites.value))
const mockCargarPasosEscritura = vi.fn().mockImplementation(() => Promise.resolve(mockPasosEscritura.value))
const mockTogglePasoEscritura = vi.fn().mockResolvedValue(undefined)
const mockCambiarEstadoTramite = vi.fn().mockResolvedValue({})
const mockEliminarTramite = vi.fn().mockResolvedValue({})
const mockGenerarPlantillaTramites = vi.fn().mockResolvedValue(5)
const mockCrearTramite = vi.fn()
const mockTiposTramite = ref([
  { id: 'tip-1', dependencia_id: 'dep-0', nombre: 'Gestión interna', fase_default: 'previo' }
])

const mockDependenciasCards = ref<any[]>([])
const mockCargarTarjetasDependencias = vi.fn().mockImplementation(() => Promise.resolve(mockDependenciasCards.value))

vi.mock('~/composables/useTramites', async (importOriginal) => {
  const actual = await importOriginal<any>()
  return {
    ...actual,
    useTramites: () => ({
      tramites: mockTramites,
      pasosEscritura: mockPasosEscritura,
      dependenciasCards: mockDependenciasCards,
      pasosCatalogo: ref([...actual.PASOS_CATALOGO_DEFAULT]),
      dependencias: ref([...actual.DEPENDENCIAS_OFICIALES_DEFAULT]),
      tiposTramite: mockTiposTramite,
      cargando: ref(false),
      cargarCatalogos: vi.fn().mockResolvedValue(undefined),
      cargarPasosCatalogo: vi.fn().mockResolvedValue(actual.PASOS_CATALOGO_DEFAULT),
      cargarTramitesEscritura: mockCargarTramitesEscritura,
      crearTramite: mockCrearTramite,
      cargarPasosEscritura: mockCargarPasosEscritura,
      cargarTarjetasDependencias: mockCargarTarjetasDependencias,
      cargarResumenMovimientosEscritura: vi.fn().mockResolvedValue({}),
      cargarHistorialDependencia: vi.fn().mockResolvedValue([]),
      obtenerPasosPorDependencia: (clave: number) =>
        actual.PASOS_CATALOGO_DEFAULT.filter((p: any) => p.dependencia_clave === clave),
      agregarPasoHistorial: vi.fn().mockResolvedValue({}),
      togglePasoEscritura: mockTogglePasoEscritura,
      cambiarEstadoTramite: mockCambiarEstadoTramite,
      eliminarTramite: mockEliminarTramite,
      generarPlantillaTramites: mockGenerarPlantillaTramites
    })
  }
})

vi.mock('~/composables/useOrdenesPago', () => ({
  useOrdenesPago: () => ({
    dependencias: ref([]),
    cargando: ref(false),
    guardando: ref(false),
    cargarDependencias: vi.fn().mockResolvedValue([]),
    guardarOrden: vi.fn().mockResolvedValue({ id: 'op-1' })
  })
}))

describe('TramitesTab.vue Component', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    document.body.innerHTML = ''
    mockTramites.value = []
  })

  it('permite iniciar un segundo trámite en la misma dependencia y muestra ambas fichas en un grupo', async () => {
    mockTramites.value = [{
      id: 'tra-existente',
      escritura_id: 'esc-1',
      dependencia_id: 'dep-0',
      tipo_tramite_id: 'tip-1',
      tipo_tramite_nombre: 'Trámite anterior',
      fase: 'previo',
      estado: 'solicitado',
      fecha_solicitud: '2026-09-16',
    }]
    mockCrearTramite.mockImplementation(async (payload) => {
      const tramite = {
        ...payload,
        id: 'tra-nuevo',
        tipo_tramite_nombre: 'Gestión interna',
        fecha_solicitud: '2026-09-16'
      }
      mockTramites.value = [...mockTramites.value, tramite]
      return tramite
    })
    const wrapper = mount(TramitesTab, {
      attachTo: document.body,
      props: { escrituraId: 'esc-1' },
      global: { plugins: [createTestVuetify()] }
    })
    await flushPromises()

    await wrapper.findAll('button').find(boton => boton.text() === 'Iniciar gestión en dependencia')!.trigger('click')
    await flushPromises()
    const dependencia = [...document.querySelectorAll('.v-card[role="button"], .v-card--link')]
      .find(fila => fila.textContent?.includes('Notaría / Gestión Interna'))
    expect(dependencia).toBeDefined()
    await new DOMWrapper(dependencia!).trigger('click')
    await flushPromises()

    const guardar = [...document.querySelectorAll('button')]
      .find(boton => boton.textContent?.trim() === 'Guardar Trámite')
    expect(guardar).toBeDefined()
    guardar!.click()
    await flushPromises()

    expect(mockCrearTramite).toHaveBeenCalledWith(expect.objectContaining({
      escritura_id: 'esc-1',
      tipo_tramite_id: 'tip-1',
      dependencia_id: 'dep-0',
      fecha_ingreso: null,
      fecha_limite_estimada: null,
      fecha_conclusion: null,
      orden_pago_id: null
    }))
    expect(mockCargarTramitesEscritura).toHaveBeenCalledTimes(2)
    const grupos = wrapper.findAll('.grupo-tramites')
    expect(grupos).toHaveLength(1)
    expect(grupos[0]!.findAll('.fila-tramite')).toHaveLength(2)
    expect(grupos[0]!.text()).toContain('Gestión interna')
    expect(grupos[0]!.text()).toContain('Trámite anterior')
    wrapper.unmount()
  })

  it('mantiene la gestoría visible y permite mostrar y ocultar los totales', async () => {
    const vuetify = createTestVuetify()
    const wrapper = mount(TramitesTab, {
      attachTo: document.body,
      props: {
        escrituraId: 'esc-1',
        actoJuridicoId: 'acto-1'
      },
      global: { plugins: [vuetify] }
    })
    await flushPromises()

    const encabezado = wrapper.get('header')
    const boton = encabezado.get('button[aria-controls]')
    const totales = wrapper.get(`[id="${boton.attributes('aria-controls')}"]`)

    expect(encabezado.get('h2').text()).toBe('Trámites del instrumento')
    expect(wrapper.text()).not.toContain('Ciclo Procesal del Instrumento Notarial')
    expect(wrapper.text()).toContain('Gestoría y trámites por dependencia')
    expect(mockCargarTramitesEscritura).toHaveBeenCalledWith('esc-1')
    expect(boton.text()).toBe('Ver totales')
    expect(boton.attributes('aria-expanded')).toBe('false')
    expect(totales.isVisible()).toBe(false)

    await boton.trigger('click')

    expect(totales.isVisible()).toBe(true)
    expect(totales.findAll('.notaria-metric-label').map(etiqueta => etiqueta.text())).toEqual([
      'Total Trámites',
      'En Trámite',
      'Concluidos',
      'Prevenidos / Urgentes'
    ])
    expect(boton.text()).toBe('Ocultar totales')
    expect(boton.attributes('aria-expanded')).toBe('true')

    await boton.trigger('click')

    expect(totales.isVisible()).toBe(false)
    expect(boton.text()).toBe('Ver totales')
    expect(boton.attributes('aria-expanded')).toBe('false')
    wrapper.unmount()
  })

  it('renderiza la lista de trámites con sus folios y dependencias', async () => {
    mockTramites.value = [
      {
        id: 'tra-1',
        escritura_id: 'esc-1',
        tipo_tramite_id: 'tip-1',
        dependencia_id: 'dep-1',
        tipo_tramite_nombre: 'Certificado de Libertad de Gravámenes con 1er Aviso',
        dependencia_sigla: 'RPP',
        fase: 'previo',
        estado: 'ingresado_dependencia',
        folio_dependencia: 'VOL-2026-98124',
        fecha_solicitud: '2026-09-16',
        fecha_ingreso: '2026-09-16',
        fecha_limite_estimada: '2026-10-05',
        created_at: '2026-09-16T10:00:00Z',
        updated_at: '2026-09-16T10:00:00Z'
      }
    ]

    const vuetify = createTestVuetify()
    const wrapper = mount(TramitesTab, {
      attachTo: document.body,
      props: {
        escrituraId: 'esc-1',
        actoJuridicoId: 'acto-1'
      },
      global: { plugins: [vuetify] }
    })
    await flushPromises()

    expect(wrapper.text()).toContain('Certificado de Libertad de Gravámenes con 1er Aviso')
    expect(wrapper.text()).toContain('VOL-2026-98124')
    expect(wrapper.text()).toContain('RPP')
    expect(wrapper.findAll('.grupos-tramites')).toHaveLength(1)

    expect(wrapper.text()).toContain('Previo')
    expect(wrapper.text()).toContain('Ingresado')
    expect(wrapper.text()).not.toContain('Ver ciclo procesal')
    wrapper.unmount()
  })

  it('permite generar plantilla de trámites sugeridos si la lista está vacía', async () => {
    mockTramites.value = []

    const vuetify = createTestVuetify()
    const wrapper = mount(TramitesTab, {
      props: {
        escrituraId: 'esc-1',
        actoJuridicoId: 'acto-1'
      },
      global: { plugins: [vuetify] }
    })
    await flushPromises()

    const sugerirBtn = wrapper.findAll('button').find((b) => b.text().includes('Sugerir trámites por acto'))
    expect(sugerirBtn).toBeDefined()
    if (sugerirBtn) {
      await sugerirBtn.trigger('click')
      await flushPromises()
      expect(mockGenerarPlantillaTramites).toHaveBeenCalledWith('esc-1')
    }
  })
})

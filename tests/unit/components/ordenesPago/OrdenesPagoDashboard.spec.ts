import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { ref, computed } from 'vue'
import OrdenesPagoFiltros from '~/components/ordenesPago/OrdenesPagoFiltros.vue'
import OrdenesPagoDashboard from '~/pages/ordenes-pago/index.vue'
import { createTestVuetify, setViewportWidth } from '../../test-utils'
import type { OrdenPago, DependenciaOficialLite } from '~/types/ordenesPago'

const mockPush = vi.fn()
vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}))

const mockOrdenes = ref<OrdenPago[]>([
  {
    id: 'ord-1',
    folio: 'ORD-2026-0001',
    escritura_id: 'esc-123',
    dependencia_id: 'dep-1',
    concepto: 'Derechos de Testimonio RPP',
    monto: 12500,
    estado: 'pendiente',
    linea_captura: 'LC-12345',
    tramite_folio: 'VOL-12345',
    fecha_emision_linea: '2026-09-16',
    fecha_vencimiento_linea: '2026-09-25',
    semaforo: 'verde',
    dias_restantes: 9,
    created_at: '2026-09-16T10:00:00Z',
    updated_at: '2026-09-16T10:00:00Z',
    dependencia: { id: 'dep-1', sigla: 'RPP', nombre: 'Registro Público' },
    escritura_instrumento: '45021',
  },
  {
    id: 'ord-2',
    folio: 'ORD-2026-0002',
    escritura_id: 'esc-124',
    dependencia_id: 'dep-2',
    concepto: 'Impuesto ISAI',
    monto: 45000,
    estado: 'pagado',
    linea_captura: 'LC-67890',
    fecha_emision_linea: '2026-09-10',
    fecha_vencimiento_linea: '2026-09-20',
    semaforo: 'azul',
    created_at: '2026-09-10T10:00:00Z',
    updated_at: '2026-09-12T10:00:00Z',
    dependencia: { id: 'dep-2', sigla: 'TESORERIA', nombre: 'Tesorería CDMX' },
    escritura_instrumento: '45022',
  },
])

const mockDependencias = ref<DependenciaOficialLite[]>([
  { id: 'dep-1', sigla: 'RPP', nombre: 'Registro Público' },
  { id: 'dep-2', sigla: 'TESORERIA', nombre: 'Tesorería CDMX' },
])

const mockCargando = ref(false)
const mockCargarDependencias = vi.fn().mockResolvedValue(undefined)
const mockCargarOrdenes = vi.fn().mockResolvedValue(undefined)
const mockLiquidarOrden = vi.fn().mockResolvedValue(undefined)

const mockResumenFinanciero = computed(() => ({
  total_ordenes: 2,
  total_monto: 57500,
  monto_pagado: 45000,
  monto_pendiente: 12500,
  ordenes_por_vencer: 0,
  ordenes_vencidas: 0,
}))

vi.mock('~/composables/useOrdenesPago', () => ({
  useOrdenesPago: () => ({
    ordenes: mockOrdenes,
    dependencias: mockDependencias,
    cargando: mockCargando,
    resumenFinanciero: mockResumenFinanciero,
    cargarDependencias: mockCargarDependencias,
    cargarOrdenes: mockCargarOrdenes,
    liquidarOrden: mockLiquidarOrden,
  }),
}))

vi.mock('#imports', () => ({
  useSupabaseClient: () => ({
    from: vi.fn(),
    storage: { from: vi.fn() },
  }),
}))

describe('OrdenesPagoFiltros.vue', () => {
  it('renderiza inputs de filtro y emite cambios', async () => {
    const vuetify = createTestVuetify()
    const wrapper = mount(OrdenesPagoFiltros, {
      props: {
        modelValue: {
          busqueda: '',
          dependencia_id: 'todas',
          estado: 'todos',
          vencimiento: 'todas',
        },
        dependencias: mockDependencias.value,
      },
      global: { plugins: [vuetify] },
    })
    await flushPromises()

    expect(wrapper.text()).toContain('Buscar orden de pago...')
    expect(wrapper.text()).toContain('Dependencia')
    expect(wrapper.text()).toContain('Estado')
    expect(wrapper.text()).not.toContain('Quién Cubre')
    await wrapper.get('button[aria-label="Limpiar Filtros"]').trigger('click')
    expect(wrapper.emitted('reset')).toHaveLength(1)
  })
})

describe('OrdenesPagoDashboard (/ordenes-pago/index.vue)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    document.body.innerHTML = ''
  })

  it('renderiza encabezado, tarjetas KPI y tabla de órdenes', async () => {
    const vuetify = createTestVuetify()
    const wrapper = mount(OrdenesPagoDashboard, {
      global: { plugins: [vuetify] },
    })
    await flushPromises()

    expect(wrapper.text()).toContain('Órdenes de Pago y Tesorería Notarial')
    expect(wrapper.text()).toContain('Total Derechos Oficiales')
    expect(wrapper.text()).toContain('57,500.00')
    expect(wrapper.text()).toContain('45,000.00')
    expect(wrapper.text()).toContain('12,500.00')

    expect(wrapper.text()).not.toContain('ORD-2026-0001')
    expect(wrapper.findAll('tbody button').some(button => button.text() === '45021')).toBe(true)
    expect(wrapper.text()).toContain('Derechos de Testimonio RPP')
    expect(wrapper.text()).not.toContain('ORD-2026-0002')
    expect(wrapper.findAll('tbody button').some(button => button.text() === '45022')).toBe(true)
    expect(wrapper.text()).toContain('Impuesto ISAI')
  })

  it.each([390, 768, 1440])('mantiene juntas dependencia y línea a %i px', async (ancho) => {
    const anchoOriginal = window.innerWidth
    const ordenesOriginales = mockOrdenes.value
    setViewportWidth(ancho)
    const wrapper = mount(OrdenesPagoDashboard, { global: { plugins: [createTestVuetify()] } })
    try {
      await flushPromises()
      const encabezados = wrapper.findAll('thead th').map(celda => celda.text())
      expect(encabezados).toHaveLength(7)
      expect(encabezados.slice(1, 3)).toEqual(['Dependencia', 'Línea y vigencia'])
      expect(encabezados).not.toContain('Quién Cubre')
      expect(encabezados).not.toContain('Folio')

      const celdas = wrapper.get('tbody tr').findAll('td')
      expect(celdas).toHaveLength(7)
      expect(celdas[1]?.text()).toBe('RPP')
      expect(celdas[2]?.text()).toContain('LC-12345')
      expect(celdas[3]?.text()).toContain('Volante: VOL-12345')

      mockCargando.value = true
      await flushPromises()
      expect(wrapper.get('tbody td[colspan]').attributes('colspan')).toBe('7')
      expect(wrapper.get('tbody td[colspan]').text()).toContain('Cargando órdenes')

      mockCargando.value = false
      mockOrdenes.value = []
      await flushPromises()
      expect(wrapper.get('tbody td[colspan]').attributes('colspan')).toBe('7')
      expect(wrapper.get('tbody td[colspan]').text()).toContain('No se encontraron órdenes')
    } finally {
      wrapper.unmount()
      mockCargando.value = false
      mockOrdenes.value = ordenesOriginales
      setViewportWidth(anchoOriginal)
    }
  })

  it('navega a la escritura al presionar el enlace de instrumento', async () => {
    const vuetify = createTestVuetify()
    const wrapper = mount(OrdenesPagoDashboard, {
      global: { plugins: [vuetify] },
    })
    await flushPromises()

    const linkEscritura = wrapper.findAll('button').find((b) => b.text() === '45021')
    expect(linkEscritura).toBeDefined()
    await linkEscritura!.trigger('click')

    expect(mockPush).toHaveBeenCalledWith('/escrituras/esc-123')
  })

  it('abre la escritura desde la acción con nombre accesible', async () => {
    const wrapper = mount(OrdenesPagoDashboard, {
      global: { plugins: [createTestVuetify()] },
    })

    try {
      await flushPromises()
      await wrapper.get('tbody button[aria-label="Abrir en Escritura"]').trigger('click')
      expect(mockPush).toHaveBeenCalledWith('/escrituras/esc-123')
    } finally {
      wrapper.unmount()
    }
  })
})

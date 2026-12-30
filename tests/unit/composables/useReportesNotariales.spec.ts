import { describe, it, expect, vi, beforeEach } from 'vitest'
import { useReportesNotariales } from '~/composables/useReportesNotariales'
import type { VolumenIndiceCard } from '~/types/reportes'

const mockEscrituras = [
  {
    id: 'esc-1',
    instrumento: 101,
    anio: 2026,
    volumen: 5,
    estatus: 'protocolizada',
    created_at: '2026-09-02T10:00:00Z',
    fecha_celebracion: '2026-09-15',
    responsable_id: 'user-redactor-1',
    acto_juridico_id: 'acto-compraventa',
    redactor: { nombre_completo: 'Lic. Fernando García' },
    actos_juridicos: { id: 'acto-compraventa', nombre: 'COMPRAVENTA' },
    tramites_escritura: [
      { id: 't-1', estado: 'concluido_favorable' },
      { id: 't-2', estado: 'en_proceso' },
    ],
  },
  {
    id: 'esc-2',
    instrumento: 102,
    anio: 2026,
    volumen: 5,
    estatus: 'borrador',
    created_at: '2026-09-05T12:00:00Z',
    fecha_celebracion: null,
    responsable_id: 'user-redactor-1',
    acto_juridico_id: 'acto-compraventa',
    redactor: { nombre_completo: 'Lic. Fernando García' },
    actos_juridicos: { id: 'acto-compraventa', nombre: 'COMPRAVENTA' },
    tramites_escritura: [
      { id: 't-3', estado: 'en_proceso' },
    ],
  },
  {
    id: 'esc-3',
    instrumento: 103,
    anio: 2026,
    volumen: 6,
    estatus: 'anulada',
    created_at: '2026-09-10T15:00:00Z',
    fecha_celebracion: null,
    responsable_id: 'user-redactor-2',
    acto_juridico_id: 'acto-donacion',
    redactor: { nombre_completo: 'Lic. Sofía Morales' },
    actos_juridicos: { id: 'acto-donacion', nombre: 'DONACION' },
    tramites_escritura: [],
  },
]

const mockFrom = vi.fn()
const mockRpc = vi.fn()

function simularConsultas(escrituras: typeof mockEscrituras, volumenes: VolumenIndiceCard[]) {
  const range = vi.fn((desde: number, hasta: number) => ({
    data: volumenes.slice(desde, hasta + 1), error: null,
  }))
  mockFrom.mockImplementation((tabla: string) => {
    if (tabla === 'escrituras') {
      return { select: () => ({ order: () => ({ data: escrituras, error: null }) }) }
    }
    if (tabla === 'v_volumenes_indices') {
      return { select: () => ({ order: () => ({ range }) }) }
    }
    throw new Error(`Consulta inesperada a ${tabla}`)
  })
  return range
}

vi.mock('#imports', () => ({
  useSupabaseClient: () => ({ from: mockFrom, rpc: mockRpc }),
}))

describe('useReportesNotariales', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockRpc.mockResolvedValue({ data: false, error: null })
    simularConsultas(mockEscrituras, [])
  })

  it('inicializa con el periodo del mes actual', () => {
    const { periodo, kpisMes } = useReportesNotariales()
    const hoy = new Date()
    expect(periodo.value.mes).toBe(hoy.getMonth() + 1)
    expect(periodo.value.anio).toBe(hoy.getFullYear())
    expect(kpisMes.value.total_abiertas_mes).toBe(0)
  })

  it('calcula KPIs del mes, distribución de redactores y Top 5 de actos al cargar dashboard', async () => {
    const { periodo, cargarDashboard, kpisMes, cargaRedactores, topActos } = useReportesNotariales()

    periodo.value = { mes: 9, anio: 2026 }
    await cargarDashboard()

    // En septiembre 2026 hay 3 abiertas, 1 firmada en el mes, 1 en trámite (borrador), 1 cancelada
    expect(kpisMes.value.total_abiertas_mes).toBe(3)
    expect(kpisMes.value.total_firmadas_mes).toBe(1)
    expect(kpisMes.value.total_en_tramite).toBe(1)
    expect(kpisMes.value.total_canceladas).toBe(1)

    // Redactor 1 tiene 2 escrituras, Redactor 2 tiene 1
    expect(cargaRedactores.value.length).toBe(2)
    expect(cargaRedactores.value[0].nombre).toBe('Lic. Fernando García')
    expect(cargaRedactores.value[0].cantidad_escrituras).toBe(2)
    expect(cargaRedactores.value[1].nombre).toBe('Lic. Sofía Morales')
    expect(cargaRedactores.value[1].cantidad_escrituras).toBe(1)

    // Top actos: COMPRAVENTA (2), DONACION (1)
    expect(topActos.value.length).toBe(2)
    expect(topActos.value[0].nombre).toBe('COMPRAVENTA')
    expect(topActos.value[0].cantidad).toBe(2)
    expect(topActos.value[1].nombre).toBe('DONACION')
    expect(topActos.value[1].cantidad).toBe(1)
  })

  it('procesa reporte general de escrituras con métricas de trámites de gestoría', async () => {
    const { cargarReporteGeneral, escriturasGeneral, escriturasFiltradasGeneral, filtroEstatusGeneral } = useReportesNotariales()

    await cargarReporteGeneral()

    expect(escriturasGeneral.value.length).toBe(3)
    // esc-1 tiene 1 liberado (concluido_favorable) y 1 asignado (en_proceso)
    const esc1 = escriturasGeneral.value.find((e) => e.instrumento === 101)
    expect(esc1).toBeDefined()
    expect(esc1?.tramites_liberados).toBe(1)
    expect(esc1?.tramites_asignados).toBe(1)

    // Filtrar por estatus 'protocolizada'
    filtroEstatusGeneral.value = 'protocolizada'
    expect(escriturasFiltradasGeneral.value.length).toBe(1)
    expect(escriturasFiltradasGeneral.value[0].instrumento).toBe(101)
  })

  it('carga todas las páginas de índices con los totales de foliado de la vista', async () => {
    const indices = Array.from({ length: 501 }, (_, i) => ({
      volumen: 501 - i,
      anios: [2026],
      instrumento_desde: 1001 - i * 2,
      instrumento_hasta: 1002 - i * 2,
      total_escrituras: 2,
      escrituras_foliadas: i === 0 ? 1 : 2,
      cerrado: i !== 0,
      version: 1,
    }))
    const range = simularConsultas([], indices)
    mockRpc.mockResolvedValueOnce({ data: true, error: null })
    const { cargarVolumenes, volumenes, errorVolumenes, puedeGestionarVolumenes } = useReportesNotariales()

    await cargarVolumenes()

    expect(errorVolumenes.value).toBe('')
    expect(mockRpc).toHaveBeenCalledWith('fn_puede_gestionar_estado_volumen')
    expect(puedeGestionarVolumenes.value).toBe(true)
    expect(range.mock.calls).toEqual([[0, 499], [500, 999]])
    expect(volumenes.value).toEqual(indices)
  })

  it('muestra indicadores en cero y listas vacías sin escrituras ni volúmenes', async () => {
    simularConsultas([], [])
    const reporte = useReportesNotariales()
    await reporte.cargarDashboard()
    await reporte.cargarReporteGeneral()
    await reporte.cargarVolumenes()

    expect(mockFrom.mock.calls).toEqual([['escrituras'], ['escrituras'], ['v_volumenes_indices']])
    expect(reporte.error.value).toBeNull()
    expect(reporte.errorVolumenes.value).toBe('')
    expect(reporte.puedeGestionarVolumenes.value).toBe(false)
    expect(reporte.kpisMes.value).toEqual({
      total_abiertas_mes: 0, total_firmadas_mes: 0, total_en_tramite: 0, total_canceladas: 0,
    })
    expect(reporte.cargaRedactores.value).toEqual([])
    expect(reporte.topActos.value).toEqual([])
    expect(reporte.escriturasGeneral.value).toEqual([])
    expect(reporte.volumenes.value).toEqual([])
  })

  it('valida que la página final no sea menor a la página inicial al actualizar foliado', async () => {
    const { actualizarFoliadoEscritura } = useReportesNotariales()

    await expect(actualizarFoliadoEscritura('esc-1', 20, 15)).rejects.toThrow(
      'La página final no puede ser menor a la página inicial'
    )
  })
})

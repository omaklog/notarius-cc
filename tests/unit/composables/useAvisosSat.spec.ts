import { describe, expect, it, vi, beforeEach } from 'vitest';
import { useAvisosSat } from '../../../app/composables/useAvisosSat';

const mockFrom = vi.fn();
const mockRpc = vi.fn();
const mockStorageFrom = vi.fn();
const mockRefrescarModulos = vi.fn();

vi.mock('~/composables/useModulosCumplimiento', () => ({
  useModulosCumplimiento: () => ({ cargar: mockRefrescarModulos }),
}));

vi.mock('~/utils/xmlGeneradorAvisosSat', async (importOriginal) => ({
  ...await importOriginal<typeof import('~/utils/xmlGeneradorAvisosSat')>(),
  descargarArchivoXmlEnNavegador: vi.fn(),
}));

import { descargarArchivoXmlEnNavegador } from '~/utils/xmlGeneradorAvisosSat';

vi.mock('#imports', () => ({
  useSupabaseClient: () => ({
    from: mockFrom,
    rpc: mockRpc,
    storage: {
      from: mockStorageFrom,
    },
  }),
}));

describe('useAvisosSat', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each([
    ['evaluada_sin_coincidencia', 'ordinario'],
    ['pendiente_evaluacion', 'ordinario'],
    ['coincidencia_confirmada', '24_horas'],
  ])('cargarAvisoEscritura conserva la señal %s al evaluar el aviso', async (senal, tipo) => {
    mockRpc.mockImplementation(async (nombre) => ({
      data: nombre === 'fn_senal_lpb_aviso_sat' ? senal : null,
      error: null,
    }));
    const mockEscritura = {
      id: 'esc-1',
      instrumento: 48102,
      numero_instrumento: 48102,
      fecha_celebracion: '2026-08-12',
      fecha_firma: '2026-08-12',
      monto_operacion: 3500000,
      valor_operacion: 3500000,
      acto_juridico_id: 'acto-1',
      actos_juridicos: {
        nombre: 'Compraventa de Inmueble',
        es_actividad_vulnerable: true,
      },
    };

    mockFrom.mockImplementation((table: string) => {
      if (table === 'avisos_sat') {
        return {
          select: () => ({
            eq: () => ({
              order: () => ({
                limit: () => ({
                  maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
                }),
              }),
            }),
          }),
        };
      }
      if (table === 'escrituras') {
        return {
          select: () => ({
            eq: () => ({
              single: vi.fn().mockResolvedValue({ data: mockEscritura, error: null }),
            }),
          }),
        };
      }
      if (table === 'uma_historico') {
        return {
          select: () => ({
            lte: () => ({
              order: () => ({
                limit: () => ({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: { valor: 108.57, valor_diario: 108.57 },
                    error: null,
                  }),
                }),
              }),
            }),
          }),
        };
      }
      return { select: vi.fn() };
    });

    const { cargarAvisoEscritura, avisoActual, dictamenActual, senalLpb } = useAvisosSat('esc-1');
    const resultado = await cargarAvisoEscritura('esc-1');

    expect(resultado).toBeTruthy();
    expect(avisoActual.value?.numero_instrumento).toBe('48102');
    expect(dictamenActual.value?.requiere_aviso).toBe(true);
    expect(dictamenActual.value?.tipo_aviso).toBe(tipo);
    expect(senalLpb.value).toBe(senal);
    expect(mockFrom).not.toHaveBeenCalledWith('pld_consultas');
  });

  it('registrarAcuseSat actualiza el folio oficial y el estatus a presentado', async () => {
    const mockAvisoActualizado = {
      id: 'aviso-1',
      folio_acuse_sat: 'SAT-SPPLD-2026-98124',
      fecha_presentacion_sat: '2026-08-20',
      estatus: 'presentado',
    };

    mockRpc.mockResolvedValueOnce({ data: mockAvisoActualizado, error: null });

    const { registrarAcuseSat } = useAvisosSat('esc-1');
    const resultado = await registrarAcuseSat(
      'aviso-1',
      'SAT-SPPLD-2026-98124',
      '2026-08-20'
    );

    expect(resultado.folio_acuse_sat).toBe('SAT-SPPLD-2026-98124');
    expect(resultado.estatus).toBe('presentado');
    expect(mockRpc).toHaveBeenCalledWith('fn_registrar_acuse_aviso_sat', {
      p_aviso_id: 'aviso-1', p_folio: 'SAT-SPPLD-2026-98124', p_fecha: '2026-08-20', p_archivo: null,
    });
  });

  it('impide la descarga individual si el servidor rechaza el guardado', async () => {
    const error = { message: 'No se pudo guardar el aviso' };
    mockRpc.mockResolvedValueOnce({ data: null, error: null });
    mockRpc.mockResolvedValueOnce({ data: [], error: null });
    mockRpc.mockResolvedValueOnce({ data: null, error });
    mockFrom.mockImplementation((tabla: string) => ({
      select: () => ({
        eq: () => tabla === 'escrituras'
          ? { single: async () => ({ data: { instrumento: 5, fecha_celebracion: '2026-08-12', monto_operacion: 3500000 }, error: null }) }
          : Promise.resolve({ data: [], error: null }),
      }),
    }));

    const { generarXmlIndividualPorEscritura } = useAvisosSat('esc-1');
    await expect(generarXmlIndividualPorEscritura('esc-1')).rejects.toEqual(error);
    expect(mockRpc.mock.calls.map(([nombre]) => nombre)).toEqual([
      'fn_autorizar_aviso_sat', 'fn_comparecientes_aviso_sat_para_xml', 'fn_guardar_xml_aviso_sat',
    ]);
    expect(descargarArchivoXmlEnNavegador).not.toHaveBeenCalled();
  });

  it('rechaza la exportación mensual y refresca la configuración si desactivan el módulo', async () => {
    const error = { message: 'El módulo está desactivado para esta notaría' };
    mockRpc.mockResolvedValueOnce({ data: null, error });

    const { generarPaqueteMensualConsolidado } = useAvisosSat();
    await expect(generarPaqueteMensualConsolidado(2026, 8)).rejects.toEqual(error);
    expect(mockRpc).toHaveBeenCalledWith('fn_avisos_sat_para_xml_mensual', { p_anio: 2026, p_mes: 8 });
    expect(mockRefrescarModulos).toHaveBeenCalledWith({ forzar: true });
    expect(descargarArchivoXmlEnNavegador).not.toHaveBeenCalled();
  });

  it('revalida un XML ya generado antes de volver a descargarlo', async () => {
    mockRpc.mockResolvedValueOnce({ data: null, error: { message: 'No tienes permiso para exportar' } });

    const { descargarXmlGuardado, error } = useAvisosSat('esc-1');
    await descargarXmlGuardado('aviso.xml', '<aviso/>', 'esc-1');
    expect(mockRpc).toHaveBeenCalledWith('fn_autorizar_aviso_sat', { p_accion: 'generar_xml', p_escritura_id: 'esc-1' });
    expect(error.value).toBe('No tienes permiso para exportar');
    expect(descargarArchivoXmlEnNavegador).not.toHaveBeenCalled();
  });
});

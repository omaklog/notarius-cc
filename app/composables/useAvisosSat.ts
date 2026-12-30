// ============================================================================
// app/composables/useAvisosSat.ts
// Composable principal de integración con Supabase y lógica de negocio para Avisos SAT / UIF
// ============================================================================

import { ref, unref, type MaybeRef } from 'vue';
import { useSupabaseClient } from '#imports';
import type {
  AvisoSatItem,
  KpisAvisosSatPeriodo,
  DictamenAvisoSat,
  DatosAvisoNotariaXml,
  DatosOperacionAvisoXml,
} from '~/types/avisosSat';
import { useAvisosSatCalculos } from '~/composables/useAvisosSatCalculos';
import { useModulosCumplimiento } from '~/composables/useModulosCumplimiento';
import {
  generarXmlAvisoIndividual,
  generarXmlPaqueteConsolidado,
  descargarArchivoXmlEnNavegador,
} from '~/utils/xmlGeneradorAvisosSat';
import {
  imprimirCedulaAvisoSat,
  type DatosCedulaAvisoSat,
} from '~/utils/pdfCedulaAvisoSat';

type SenalLpb = 'coincidencia_confirmada' | 'evaluada_sin_coincidencia' | 'pendiente_evaluacion';

type ComparecienteXml = {
  rol: string | null;
  tipo_persona: 'fisica' | 'moral';
  nombre: string;
  primer_apellido: string | null;
  segundo_apellido: string | null;
  rfc: string | null;
  curp: string | null;
};

function nombreAcusePdf(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return `${Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')}.pdf`;
}

export function useAvisosSat(escrituraIdParam?: MaybeRef<string | undefined>) {
  const supabase = useSupabaseClient();
  const { cargar: refrescarModulos } = useModulosCumplimiento();
  const { evaluarObligacionAviso, calcularFechaLimiteSat } = useAvisosSatCalculos();

  const avisoActual = ref<AvisoSatItem | null>(null);
  const dictamenActual = ref<DictamenAvisoSat | null>(null);
  const senalLpb = ref<SenalLpb>('pendiente_evaluacion');
  const avisosPeriodo = ref<AvisoSatItem[]>([]);
  const kpisPeriodo = ref<KpisAvisosSatPeriodo | null>(null);
  const cargando = ref(false);
  const guardando = ref(false);
  const error = ref<string | null>(null);

  const notariaDefecto: DatosAvisoNotariaXml = {
    claveSujetoObligado: 'FED-09-0042',
    rfcNotario: 'MER750812AB1',
    numeroNotaria: '42',
    entidadFederativa: '09',
    nombreNotario: 'Lic. Roberto Méndez',
  };

  async function autorizar(accion: string, escrituraId?: string | null): Promise<void> {
    const { error: err } = await supabase.rpc('fn_autorizar_aviso_sat', {
      p_accion: accion,
      p_escritura_id: escrituraId ?? null,
    });
    if (err) throw err;
  }

  function informarError(err: unknown, mensaje: string): void {
    const detalle = (err as { message?: string } | null)?.message;
    error.value = detalle || mensaje;
    if (detalle === 'El módulo está desactivado para esta notaría') {
      void refrescarModulos({ forzar: true });
    }
  }

  /**
   * Carga el aviso SAT y dictamina la obligación para una escritura específica
   */
  async function cargarAvisoEscritura(idParam?: string): Promise<AvisoSatItem | null> {
    const id = idParam || unref(escrituraIdParam);
    if (!id) return null;

    cargando.value = true;
    error.value = null;

    try {
      await autorizar('ver', id);

      // 1. Consultar si ya existe un registro de aviso en avisos_sat
      const { data: avisoExistente, error: errAviso } = await supabase
        .from('avisos_sat')
        .select('*')
        .eq('escritura_id', id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (errAviso) throw errAviso;

      // 2. Obtener datos de la escritura, comparecientes y screening PLD
      const { data: esc, error: errEsc } = await supabase
        .from('escrituras')
        .select(`
          id,
          instrumento,
          fecha_celebracion,
          monto_operacion,
          acto_juridico_id,
          actos_juridicos (
            nombre,
            es_actividad_vulnerable
          )
        `)
        .eq('id', id)
        .single();

      if (errEsc) throw errEsc;

      const { data: senal, error: errSenal } = await supabase.rpc('fn_senal_lpb_aviso_sat', {
        p_escritura_id: id,
      });
      if (errSenal?.code === '42501') throw errSenal;
      senalLpb.value = !errSenal && (senal === 'coincidencia_confirmada' || senal === 'evaluada_sin_coincidencia')
        ? senal
        : 'pendiente_evaluacion';

      // 4. Obtener UMA vigente a la fecha del acto
      const fechaActo = esc.fecha_celebracion || (esc as any).fecha_firma || new Date().toISOString().slice(0, 10);
      const anioActo = parseInt(fechaActo.slice(0, 4), 10);
      const mesActo = parseInt(fechaActo.slice(5, 7), 10);
      const numeroInstrumentoStr = esc.instrumento ? String(esc.instrumento) : ((esc as any).numero_instrumento ? String((esc as any).numero_instrumento) : undefined);

      const { data: umaData } = await supabase
        .from('uma_historico')
        .select('valor')
        .lte('fecha_inicio_vigencia', fechaActo)
        .order('fecha_inicio_vigencia', { ascending: false })
        .limit(1)
        .maybeSingle();

      const umaVigente = Number(umaData?.valor || (umaData as any)?.valor_diario || 108.57);
      const esVulnerable = esc.actos_juridicos?.es_actividad_vulnerable ?? true;
      const montoMxn = Number(esc.monto_operacion ?? (esc as any).valor_operacion ?? 0);

      // 5. Dictaminar obligación
      const dictamen = evaluarObligacionAviso({
        esVulnerable,
        montoMxn,
        umaVigente,
        tieneCoincidenciaLpb: senalLpb.value === 'coincidencia_confirmada',
      });

      dictamenActual.value = dictamen;

      if (avisoExistente) {
        avisoActual.value = {
          ...avisoExistente,
          numero_instrumento: numeroInstrumentoStr,
          fecha_acto: fechaActo,
          acto_juridico_nombre: esc.actos_juridicos?.nombre,
          es_actividad_vulnerable: esVulnerable,
        };
      } else {
        // Objeto reactivo en memoria listo para registrar
        avisoActual.value = {
          id: '',
          escritura_id: id,
          periodo_anio: anioActo,
          periodo_mes: mesActo,
          tipo_aviso: dictamen.tipo_aviso === 'exento' ? 'ordinario' : dictamen.tipo_aviso,
          estatus: 'pendiente',
          monto_operacion_mxn: montoMxn,
          monto_operacion_uma: dictamen.monto_uma,
          detalles_json: {},
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          numero_instrumento: numeroInstrumentoStr,
          fecha_acto: fechaActo,
          acto_juridico_nombre: esc.actos_juridicos?.nombre,
          es_actividad_vulnerable: esVulnerable,
        };
      }

      return avisoActual.value;
    } catch (e) {
      avisoActual.value = null;
      dictamenActual.value = null;
      senalLpb.value = 'pendiente_evaluacion';
      informarError(e, 'Error al cargar aviso de la escritura');
      return null;
    } finally {
      cargando.value = false;
    }
  }

  /**
   * Carga los avisos y KPIs del periodo fiscal mensual seleccionado
   */
  async function cargarAvisosPeriodo(anio: number, mes: number, rfcNotario: string = 'MER750812AB1'): Promise<void> {
    cargando.value = true;
    error.value = null;

    try {
      await autorizar('ver');

      // 1. Consultar avisos existentes del periodo
      const { data: avisosData, error: errAvisos } = await supabase
        .from('v_avisos_sat_detalle')
        .select('*')
        .eq('periodo_anio', anio)
        .eq('periodo_mes', mes)
        .order('created_at', { ascending: false });

      if (errAvisos) throw errAvisos;

      avisosPeriodo.value = avisosData || [];

      // 2. Calcular KPIs del periodo
      const totalOperaciones = avisosPeriodo.value.length;
      const sujetasAviso = avisosPeriodo.value.filter(a => a.tipo_aviso === 'ordinario' || a.tipo_aviso === '24_horas').length;
      const presentados = avisosPeriodo.value.filter(a => a.estatus === 'presentado').length;
      const pendientes = avisosPeriodo.value.filter(a => a.estatus === 'pendiente' || a.estatus === 'xml_generado').length;
      const total24h = avisosPeriodo.value.filter(a => a.tipo_aviso === '24_horas').length;
      const montoTotalMxn = avisosPeriodo.value.reduce((sum, a) => sum + Number(a.monto_operacion_mxn || 0), 0);
      const montoTotalUma = avisosPeriodo.value.reduce((sum, a) => sum + Number(a.monto_operacion_uma || 0), 0);

      // Fecha representativa del acto en el mes para calcular la fecha límite
      const fechaRefActo = `${anio}-${String(mes).padStart(2, '0')}-15`;
      const limites = calcularFechaLimiteSat(fechaRefActo, rfcNotario);

      const tieneInformeCeros = avisosPeriodo.value.some(a => a.tipo_aviso === 'ceros' && a.estatus === 'presentado');

      kpisPeriodo.value = {
        periodo_anio: anio,
        periodo_mes: mes,
        total_operaciones_vulnerables: totalOperaciones,
        total_sujetas_aviso: sujetasAviso,
        total_presentados: presentados,
        total_pendientes: pendientes,
        total_avisos_24h: total24h,
        monto_total_reportable_mxn: montoTotalMxn,
        monto_total_reportable_uma: montoTotalUma,
        fecha_limite_base: limites.fecha_limite_base,
        dias_prorroga_rfc: limites.dias_prorroga_rfc,
        fecha_limite_efectiva: limites.fecha_limite_efectiva,
        dias_habiles_restantes: limites.dias_habiles_restantes,
        semaforo_urgencia: limites.semaforo_urgencia,
        requiere_informe_ceros: sujetasAviso === 0,
        informe_ceros_presentado: tieneInformeCeros,
      };
    } catch (e) {
      avisosPeriodo.value = [];
      kpisPeriodo.value = null;
      informarError(e, 'Error al consultar avisos del periodo');
    } finally {
      cargando.value = false;
    }
  }

  /**
   * Genera y descarga el layout XML individual para una escritura
   */
  async function generarXmlIndividualPorEscritura(escrituraId: string): Promise<{ nombreArchivo: string; contenidoXml: string }> {
    guardando.value = true;
    error.value = null;

    try {
      await autorizar('generar_xml', escrituraId);

      // Obtener datos detallados de escritura, comparecientes e inmuebles
      const { data: esc, error: errEsc } = await supabase
        .from('escrituras')
        .select(`
          id,
          instrumento,
          fecha_celebracion,
          monto_operacion,
          actos_juridicos ( nombre )
        `)
        .eq('id', escrituraId)
        .single();

      if (errEsc) throw errEsc;

      // Obtener comparecientes
      const { data: compData, error: errComp } = await supabase.rpc('fn_comparecientes_aviso_sat_para_xml', {
        p_escritura_id: escrituraId,
      });
      if (errComp) throw errComp;

      const personasXml: DatosOperacionAvisoXml['personas'] = ((compData ?? []) as ComparecienteXml[]).map(comp => ({
        rol: comp.rol === 'enajenante' || comp.rol === 'vendedor' ? '1' : '2',
        tipoPersona: comp.tipo_persona === 'moral' ? 'M' : 'F',
        nombreRazonSocial: comp.nombre,
        apellidoPaterno: comp.primer_apellido ?? undefined,
        apellidoMaterno: comp.segundo_apellido ?? undefined,
        rfc: comp.rfc ?? undefined,
        curp: comp.curp ?? undefined,
      }));

      const fechaActo = esc.fecha_celebracion || (esc as any).fecha_firma || new Date().toISOString().slice(0, 10);
      const numeroInstrumentoVal = esc.instrumento ? String(esc.instrumento) : ((esc as any).numero_instrumento ? String((esc as any).numero_instrumento) : 'S/N');
      const montoOperacionVal = Number(esc.monto_operacion ?? (esc as any).valor_operacion ?? 0);

      const operacion: DatosOperacionAvisoXml = {
        escrituraId,
        numeroInstrumento: numeroInstrumentoVal,
        fechaOperacion: fechaActo,
        tipoActoSat: '1201',
        descripcionActo: esc.actos_juridicos?.nombre || 'Acto Notarial',
        montoOperacionMxn: montoOperacionVal,
        formaPagoSat: '03',
        personas: personasXml,
      };

      const enEscrituraActual = avisoActual.value?.escritura_id === escrituraId;
      const avisoRegistrado = avisosPeriodo.value.find(aviso => aviso.escritura_id === escrituraId);
      const esUrgente = enEscrituraActual
        ? avisoActual.value?.tipo_aviso === '24_horas' || dictamenActual.value?.tipo_aviso === '24_horas'
        : avisoRegistrado?.tipo_aviso === '24_horas';
      const resultado = generarXmlAvisoIndividual(notariaDefecto, operacion, esUrgente ? '3' : '1');
      const { data: avisoGuardado, error: errGuardado } = await supabase.rpc('fn_guardar_xml_aviso_sat', {
        p_escritura_id: escrituraId,
        p_archivo: resultado.nombreArchivo,
        p_monto_uma: enEscrituraActual ? (dictamenActual.value?.monto_uma ?? 0) : (avisoRegistrado?.monto_operacion_uma ?? 0),
        p_tipo_aviso: esUrgente ? '24_horas' : 'ordinario',
      });
      if (errGuardado) throw errGuardado;
      if (!avisoGuardado) throw new Error('No se pudo guardar el aviso');
      if (enEscrituraActual) avisoActual.value = { ...avisoActual.value, ...avisoGuardado };
      descargarArchivoXmlEnNavegador(resultado.nombreArchivo, resultado.contenidoXml);

      return resultado;
    } catch (e) {
      informarError(e, 'Error al generar layout XML');
      throw e;
    } finally {
      guardando.value = false;
    }
  }

  /**
   * Genera y descarga el paquete mensual consolidado XML
   */
  async function generarPaqueteMensualConsolidado(anio: number, mes: number): Promise<{ nombreArchivo: string; contenidoXml: string }> {
    guardando.value = true;
    error.value = null;

    try {
      const { data: avisos, error: errAvisos } = await supabase.rpc('fn_avisos_sat_para_xml_mensual', {
        p_anio: anio,
        p_mes: mes,
      });

      if (errAvisos) throw errAvisos;

      const operaciones: DatosOperacionAvisoXml[] = (avisos || []).map((a: any) => ({
        escrituraId: a.escritura_id || a.id,
        numeroInstrumento: a.numero_instrumento || 'S/N',
        fechaOperacion: a.fecha_acto || `${anio}-${String(mes).padStart(2, '0')}-15`,
        tipoActoSat: '1201',
        descripcionActo: a.acto_juridico_nombre || 'Operación Notarial',
        montoOperacionMxn: Number(a.monto_operacion_mxn || 0),
        formaPagoSat: '03',
        personas: [],
      }));

      const resultado = generarXmlPaqueteConsolidado(notariaDefecto, operaciones, anio, mes);
      descargarArchivoXmlEnNavegador(resultado.nombreArchivo, resultado.contenidoXml);

      return resultado;
    } catch (e) {
      informarError(e, 'Error al compilar paquete consolidado XML');
      throw e;
    } finally {
      guardando.value = false;
    }
  }

  /**
   * Registra el acuse de aceptación oficial emitido por el portal SPPLD del SAT
   */
  async function registrarAcuseSat(
    avisoId: string,
    folioAcuse: string,
    fechaPresentacion: string,
    archivoPdf?: File
  ): Promise<AvisoSatItem> {
    guardando.value = true;
    error.value = null;

    try {
      let archivoPdfUrl: string | undefined = undefined;

      // Subir archivo PDF de acuse al bucket expedientes si se adjuntó
      if (archivoPdf) {
        const rutaStorage = `avisos_sat/acuse/${avisoId}/${nombreAcusePdf()}`;
        const { error: errUpload } = await supabase.storage
          .from('expedientes')
          .upload(rutaStorage, archivoPdf, { contentType: 'application/pdf' });
        if (errUpload) {
          await autorizar('ver');
          throw errUpload;
        }
        archivoPdfUrl = rutaStorage;
      }

      const { data, error: errUpdate } = await supabase.rpc('fn_registrar_acuse_aviso_sat', {
        p_aviso_id: avisoId,
        p_folio: folioAcuse,
        p_fecha: fechaPresentacion,
        p_archivo: archivoPdfUrl ?? null,
      });

      if (errUpdate) throw errUpdate;

      if (avisoActual.value && avisoActual.value.id === avisoId) {
        avisoActual.value = {
          ...avisoActual.value,
          ...data,
        };
      }

      return data;
    } catch (e) {
      informarError(e, 'Error al registrar acuse SAT');
      throw e;
    } finally {
      guardando.value = false;
    }
  }

  /**
   * Declara formalmente el Informe en Ceros para un periodo mensual sin operaciones
   */
  async function declararInformeCeros(
    anio: number,
    mes: number,
    folioAcuse: string,
    fechaPresentacion: string,
    archivoPdf?: File
  ): Promise<AvisoSatItem> {
    guardando.value = true;
    error.value = null;

    try {
      await autorizar('ceros');
      let archivoPdfUrl: string | undefined = undefined;

      if (archivoPdf) {
        const rutaStorage = `avisos_sat/ceros/${anio}/${String(mes).padStart(2, '0')}/${nombreAcusePdf()}`;
        const { error: errUpload } = await supabase.storage
          .from('expedientes')
          .upload(rutaStorage, archivoPdf, { contentType: 'application/pdf' });
        if (errUpload) {
          await autorizar('ceros');
          throw errUpload;
        }
        archivoPdfUrl = rutaStorage;
      }

      const { data, error: errInsert } = await supabase.rpc('fn_declarar_ceros_sat', {
        p_anio: anio,
        p_mes: mes,
        p_folio: folioAcuse,
        p_fecha: fechaPresentacion,
        p_archivo: archivoPdfUrl ?? null,
      });

      if (errInsert) throw errInsert;

      // Recargar KPIs y lista del periodo
      await cargarAvisosPeriodo(anio, mes);

      return data;
    } catch (e) {
      informarError(e, 'Error al declarar informe en ceros');
      throw e;
    } finally {
      guardando.value = false;
    }
  }

  /**
   * Abre la Cédula Institucional en PDF para imprimir o guardar
   */
  async function emitirCedulaPdf(datos: DatosCedulaAvisoSat, escrituraId = unref(escrituraIdParam)): Promise<void> {
    try {
      await autorizar('ver', escrituraId);
      imprimirCedulaAvisoSat(datos, notariaDefecto);
    } catch (e) {
      informarError(e, 'Error al emitir la cédula');
    }
  }

  async function descargarXmlGuardado(nombre: string, contenido: string, escrituraId: string): Promise<void> {
    try {
      await autorizar('generar_xml', escrituraId);
      descargarArchivoXmlEnNavegador(nombre, contenido);
    } catch (e) {
      informarError(e, 'Error al descargar el XML');
    }
  }

  async function descargarAcusePdf(ruta: string, escrituraId: string): Promise<void> {
    try {
      await autorizar('ver', escrituraId);
      const { data, error: err } = await supabase.storage.from('expedientes').download(ruta);
      if (err) throw err;
      if (!data) throw new Error('El archivo de acuse no está disponible');
      const url = URL.createObjectURL(data);
      const enlace = document.createElement('a');
      enlace.href = url;
      enlace.download = 'Acuse SAT.pdf';
      enlace.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      informarError(e, 'Error al descargar el acuse');
    }
  }

  return {
    avisoActual,
    dictamenActual,
    senalLpb,
    avisosPeriodo,
    kpisPeriodo,
    cargando,
    guardando,
    error,
    cargarAvisoEscritura,
    cargarAvisosPeriodo,
    generarXmlIndividualPorEscritura,
    generarPaqueteMensualConsolidado,
    registrarAcuseSat,
    declararInformeCeros,
    emitirCedulaPdf,
    descargarXmlGuardado,
    descargarAcusePdf,
  };
}

export const iconosPasosTramite = [
  { title: 'Documento', value: 'mdi-file-document-outline', color: 'primary' },
  { title: 'Apertura', value: 'mdi-flag-outline', color: 'primary' },
  { title: 'Ingreso o reingreso', value: 'mdi-tray-arrow-down', color: 'info' },
  { title: 'Observación o rechazo', value: 'mdi-alert-circle-outline', color: 'error' },
  { title: 'Corrección', value: 'mdi-pencil-outline', color: 'warning' },
  { title: 'Orden de pago', value: 'mdi-receipt-text-outline', color: 'primary' },
  { title: 'Cierre o aprobación', value: 'mdi-check-circle-outline', color: 'success' },
  { title: 'Certificado o inscripción', value: 'mdi-file-certificate-outline', color: 'primary' },
  { title: 'Salida o entrega', value: 'mdi-tray-arrow-up', color: 'primary' },
  { title: 'Firma', value: 'mdi-draw-pen', color: 'primary' },
] as const

export function obtenerIconoPasoTramite(valor?: string | null) {
  return iconosPasosTramite.find(icono => icono.value === valor) ?? iconosPasosTramite[0]
}

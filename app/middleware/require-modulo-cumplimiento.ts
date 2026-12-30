import { mensajesAccesoCumplimiento, useAccesoModuloCumplimiento } from '~/composables/useAccesoModuloCumplimiento'

export default defineNuxtRouteMiddleware(async (to) => {
  const modulo = to.meta.moduloCumplimiento
  if (modulo !== 'pld' && modulo !== 'avisos_sat') return

  const { cargarModulos, estadoAcceso } = useAccesoModuloCumplimiento()
  await cargarModulos({ forzar: true })
  const acceso = estadoAcceso(modulo)
  if (acceso === 'disponible') return

  const noDisponible = acceso === 'pendiente' ? 'sin_configuracion' : acceso
  return abortNavigation(createError({
    statusCode: noDisponible === 'sin_configuracion' ? 503 : 403,
    statusMessage: noDisponible === 'sin_configuracion' ? 'Servicio no disponible' : 'Acceso restringido',
    message: mensajesAccesoCumplimiento[noDisponible],
  }))
})

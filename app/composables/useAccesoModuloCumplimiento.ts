import { useModulosCumplimiento, type ModuloCumplimiento } from '~/composables/useModulosCumplimiento'
import { useAuthStore } from '~/stores/auth.store'

export type EstadoAccesoCumplimiento = 'disponible' | 'pendiente' | 'desactivado' | 'sin_permiso' | 'sin_configuracion'

export const mensajesAccesoCumplimiento = {
  desactivado: 'El módulo está desactivado para esta notaría.',
  sin_permiso: 'Tu cuenta no tiene permiso para consultar este módulo.',
  sin_configuracion: 'No se pudo consultar la configuración de cumplimiento.',
}

export function useAccesoModuloCumplimiento() {
  const modulos = useModulosCumplimiento()
  const auth = useAuthStore()

  function alcanceConsulta(modulo: ModuloCumplimiento) {
    return auth.permisos.find(permiso => permiso.modulo === modulo && permiso.accion === 'ver')?.alcance
  }

  function estadoAcceso(modulo: ModuloCumplimiento, responsableId?: string | null): EstadoAccesoCumplimiento {
    if (modulos.error.value) return 'sin_configuracion'
    if (modulos.estados.value.length !== 2) return 'pendiente'
    if (!modulos.estaActivo(modulo)) return 'desactivado'

    const alcance = alcanceConsulta(modulo)
    if (alcance === 'todas') return 'disponible'
    if (alcance === 'propias' && (responsableId === undefined || (responsableId && responsableId === auth.profile?.id))) {
      return 'disponible'
    }
    return 'sin_permiso'
  }

  return { cargarModulos: modulos.cargar, estadoAcceso, alcanceConsulta, auth }
}

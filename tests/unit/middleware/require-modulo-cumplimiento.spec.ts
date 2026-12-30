import { beforeEach, describe, expect, it, vi } from 'vitest'

const { cargarModulos, estadoAcceso } = vi.hoisted(() => ({
  cargarModulos: vi.fn(async () => true),
  estadoAcceso: vi.fn(),
}))

vi.mock('~/composables/useAccesoModuloCumplimiento', async (importOriginal) => {
  const original = await importOriginal<typeof import('~/composables/useAccesoModuloCumplimiento')>()
  return { ...original, useAccesoModuloCumplimiento: () => ({ cargarModulos, estadoAcceso }) }
})

vi.stubGlobal('defineNuxtRouteMiddleware', (middleware: unknown) => middleware)
vi.stubGlobal('createError', (error: unknown) => error)
vi.stubGlobal('abortNavigation', (error: unknown) => { throw error })

const middleware = (await import('@/middleware/require-modulo-cumplimiento')).default
const destinoPld = { meta: { moduloCumplimiento: 'pld' } } as Parameters<typeof middleware>[0]
const destinoAvisos = { meta: { moduloCumplimiento: 'avisos_sat' } } as Parameters<typeof middleware>[0]

describe('Acceso directo a módulos de cumplimiento', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('verifica el estado actual antes de permitir la navegación', async () => {
    estadoAcceso.mockReturnValue('disponible')
    await expect(middleware(destinoPld, destinoAvisos)).resolves.toBeUndefined()
    expect(cargarModulos).toHaveBeenCalledWith({ forzar: true })
    expect(estadoAcceso).toHaveBeenCalledWith('pld')
  })

  it.each([
    ['desactivado', 'El módulo está desactivado para esta notaría.'],
    ['sin_permiso', 'Tu cuenta no tiene permiso para consultar este módulo.'],
  ])('rechaza el acceso directo cuando el módulo está %s', async (estado, mensaje) => {
    estadoAcceso.mockReturnValue(estado)
    await expect(middleware(destinoAvisos, destinoPld)).rejects.toMatchObject({ statusCode: 403, message: mensaje })
  })

  it('distingue una configuración sin inicializar de un módulo desactivado', async () => {
    estadoAcceso.mockReturnValue('pendiente')
    await expect(middleware(destinoPld, destinoAvisos)).rejects.toMatchObject({ statusCode: 503 })
  })
})

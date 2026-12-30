import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { ref } from 'vue'
import { useModulosCumplimiento } from '~/composables/useModulosCumplimiento'

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }))
const usuario = ref<{ sub: string } | null>(null)

vi.mock('#imports', () => ({
  useSupabaseClient: () => ({ rpc }),
  useSupabaseUser: () => usuario,
}))

const apagados = [
  { modulo: 'avisos_sat', activo: false, revision: 1 },
  { modulo: 'pld', activo: false, revision: 1 },
]

const pldActivo = [
  apagados[0],
  { modulo: 'pld', activo: true, revision: 2 },
]

describe('Configuración compartida de cumplimiento', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    rpc.mockReset()
    usuario.value = { sub: 'notario-1' }
  })

  it('comparte la lectura y descarta una respuesta anterior al guardado', async () => {
    let resolverLectura!: (value: unknown) => void
    rpc.mockImplementationOnce(() => new Promise(resolve => { resolverLectura = resolve }))
      .mockResolvedValueOnce({ data: pldActivo, error: null })
    const panel = useModulosCumplimiento()
    const menu = useModulosCumplimiento()
    const lecturaPanel = panel.cargar()
    const lecturaMenu = menu.cargar()
    expect(rpc).toHaveBeenCalledTimes(1)

    await panel.guardar([{ modulo: 'pld', activo: true, revision: 1 }])
    resolverLectura({ data: apagados, error: null })
    await Promise.all([lecturaPanel, lecturaMenu])

    expect(panel.estados.value).toEqual(pldActivo)
    expect(menu.estaActivo('pld')).toBe(true)
    expect(menu.estaActivo('avisos_sat')).toBe(false)
  })

  it('retira del menú el estado de una sesión anterior al cambiar de usuario', async () => {
    rpc.mockResolvedValueOnce({ data: pldActivo, error: null })
    const { cargar, estados, estaActivo } = useModulosCumplimiento()
    await cargar()
    expect(estaActivo('pld')).toBe(true)

    usuario.value = null
    expect(estados.value).toEqual([])
    expect(estaActivo('pld')).toBe(false)
    await expect(cargar()).resolves.toBe(false)
    expect(rpc).toHaveBeenCalledTimes(1)
  })
})

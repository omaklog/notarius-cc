import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import { computed } from 'vue'
import Usuarios from '~/pages/administracion-general/usuarios/index.vue'
import { createTestVuetify } from '../../test-utils'

afterEach(() => vi.unstubAllGlobals())

function montarUsuarios(cargar: () => Promise<unknown>, client = {}) {
  vi.stubGlobal('definePageMeta', vi.fn())
  vi.stubGlobal('computed', computed)
  vi.stubGlobal('useSupabaseClient', () => client)
  vi.stubGlobal('$fetch', cargar)
  return mount(Usuarios, {
    global: { plugins: [createTestVuetify()], stubs: { UserRoleAssign: true } },
  })
}

it('muestra el estado de la cuenta y guarda los cambios del switch', async () => {
  const usuario = {
    id: 'usuario-1', nombre_completo: 'Usuario de prueba', email: 'prueba@example.test', activo: false, rol_id: 'rol-1',
  }
  const guardar = vi.fn(async (_columna: string, _id: string) => ({ error: null }))
  const update = vi.fn((cambio: { activo: boolean }) => {
    usuario.activo = cambio.activo
    return { eq: guardar }
  })
  const wrapper = montarUsuarios(async () => [{ ...usuario }], { from: () => ({ update }) })

  try {
    await flushPromises()
    const selector = 'input[aria-label="Cuenta activa de Usuario de prueba"]'
    expect(wrapper.findAll('thead th').map(header => header.text())).toEqual(['Usuario', 'Rol', 'Estado', 'Acciones'])
    expect(wrapper.get('tbody tr').text()).toContain(usuario.email)
    expect(wrapper.get('.v-switch').text()).toBe('Inactivo')
    expect(wrapper.get(selector).element).toHaveProperty('checked', false)
    expect(wrapper.get('.v-switch__track').classes()).not.toContain('bg-success')

    await wrapper.get(selector).setValue(true)
    await flushPromises()

    expect(update).toHaveBeenCalledWith({ activo: true })
    expect(guardar).toHaveBeenCalledWith('id', usuario.id)
    expect(wrapper.get('.v-switch').text()).toBe('Activo')
    expect(wrapper.get(selector).element).toHaveProperty('checked', true)
    expect(wrapper.get('.v-switch__track').classes()).toContain('bg-success')
  } finally {
    wrapper.unmount()
  }
})

it('distingue la carga inicial de un directorio vacío', async () => {
  const wrapper = montarUsuarios(async () => [])
  try {
    expect(wrapper.text()).toContain('Cargando usuarios...')
    await flushPromises()
    expect(wrapper.text()).toContain('No hay usuarios registrados.')
  } finally {
    wrapper.unmount()
  }
})

it('muestra el error de carga sin presentar el directorio como vacío', async () => {
  const wrapper = montarUsuarios(async () => { throw new Error('Error de red') })
  try {
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toBe('No se pudo cargar la lista de usuarios.')
    expect(wrapper.text()).not.toContain('No hay usuarios registrados.')
  } finally {
    wrapper.unmount()
  }
})

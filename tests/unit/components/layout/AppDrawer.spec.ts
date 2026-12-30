import { enableAutoUnmount, mount } from '@vue/test-utils'
import { setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { VApp } from 'vuetify/components'
import { ref } from 'vue'
import AppDrawer from '@/components/layout/AppDrawer.vue'
import { useLayoutPreferencesStore } from '@/stores/layoutPreferences.store'
import { useAuthStore } from '@/stores/auth.store'
import { createTestPinia, createTestRouter, createTestVuetify, setViewportWidth } from '../../test-utils'

enableAutoUnmount(afterEach)

vi.mock('#imports', () => ({
  useSupabaseClient: () => ({}),
  useSupabaseUser: () => ({ value: null }),
}))

const modulosActivos = ref({ pld: true, avisos_sat: true })

vi.mock('~/composables/useModulosCumplimiento', () => ({
  useModulosCumplimiento: () => ({
    estaActivo: (modulo: keyof typeof modulosActivos.value) => modulosActivos.value[modulo],
  }),
}))

function mockMatchMedia(isDesktop: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query === '(min-width: 1280px)' && isDesktop,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia
}

const ALL_NAV_PERMISOS = [
  { modulo: 'escrituras', accion: 'ver', alcance: 'todas' },
  { modulo: 'comparecientes', accion: 'ver', alcance: 'todas' },
  { modulo: 'expedientes', accion: 'ver', alcance: 'todas' },
  { modulo: 'tramites', accion: 'ver', alcance: 'todas' },
  { modulo: 'pld', accion: 'ver', alcance: 'todas' },
  { modulo: 'avisos_sat', accion: 'ver', alcance: 'todas' },
  { modulo: 'ordenes_pago', accion: 'ver', alcance: 'todas' },
  { modulo: 'honorarios', accion: 'ver', alcance: 'todas' },
  { modulo: 'georreferenciacion', accion: 'ver', alcance: 'todas' },
  { modulo: 'notificaciones', accion: 'ver', alcance: null },
  { modulo: 'reportes', accion: 'ver_operativos', alcance: null },
  { modulo: 'administracion', accion: 'acceso', alcance: null },
]

async function mountDrawer(
  initialPath: string,
  { desktop = true, permisos = ALL_NAV_PERMISOS }: { desktop?: boolean; permisos?: typeof ALL_NAV_PERMISOS } = {},
) {
  localStorage.clear()
  mockMatchMedia(desktop)
  setViewportWidth(desktop ? 1400 : 375)

  const vuetify = createTestVuetify()
  const pinia = createTestPinia()
  setActivePinia(pinia)
  const router = await createTestRouter(initialPath)
  const store = useLayoutPreferencesStore()
  useAuthStore().setPermisos(permisos)

  // AppDrawer relies on Vuetify's layout injection, only available under <v-app>.
  const appWrapper = mount(
    {
      components: { VApp, AppDrawer },
      template: '<v-app><AppDrawer /></v-app>',
    },
    {
      global: {
        plugins: [vuetify, pinia, router],
      },
    },
  )

  return { wrapper: appWrapper.findComponent(AppDrawer), store }
}

describe('AppDrawer', () => {
  beforeEach(() => {
    modulosActivos.value = { pld: true, avisos_sat: true }
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('shows permitted modules as direct links', async () => {
    const { wrapper } = await mountDrawer('/escrituras')

    const navegacion = wrapper.get('nav[aria-label="Navegación principal"]')
    expect(wrapper.get('.v-navigation-drawer__content').element.firstElementChild).toBe(navegacion.element)
    expect(navegacion.get('a[href="/escrituras"]').text()).toBe('Escrituras')
    expect(navegacion.get('a[href="/honorarios"]').text()).toBe('Honorarios')
    expect(wrapper.findComponent({ name: 'VListGroup' }).exists()).toBe(false)
  })

  it('keeps the parent module highlighted on detail pages', async () => {
    const { wrapper } = await mountDrawer('/escrituras/instrumento-42')
    const activo = wrapper.get('a[href="/escrituras"]')
    expect(activo.classes()).toContain('v-list-item--active')
    expect(activo.attributes('aria-current')).toBe('location')
  })

  it('does not mark an inactive item as active', async () => {
    const { wrapper } = await mountDrawer('/escrituras')

    const inactiveItem = wrapper
      .findAllComponents({ name: 'VListItem' })
      .find((item) => item.props('title') === 'Honorarios')

    expect(inactiveItem?.props('active')).toBe(false)
  })

  it('behaves as permanent + rail on desktop when drawerMode is rail', async () => {
    const { wrapper, store } = await mountDrawer('/escrituras', { desktop: true })
    store.setDrawerMode('rail')
    await wrapper.vm.$nextTick()

    const drawer = wrapper.findComponent({ name: 'VNavigationDrawer' })

    expect(drawer.props('permanent')).toBe(true)
    expect(drawer.props('temporary')).toBe(false)
    expect(drawer.props('rail')).toBe(true)
    expect(wrapper.get('a[href="/escrituras"]').attributes('aria-label')).toBe('Escrituras')
  })

  it('behaves as temporary overlay on mobile, closed by default', async () => {
    const { wrapper } = await mountDrawer('/escrituras', { desktop: false })

    const drawer = wrapper.findComponent({ name: 'VNavigationDrawer' })

    expect(drawer.props('temporary')).toBe(true)
    expect(drawer.props('permanent')).toBe(false)
    expect(drawer.props('modelValue')).toBe(false)
  })

  it('opens the mobile overlay when drawerMode is expanded', async () => {
    const { wrapper, store } = await mountDrawer('/escrituras', { desktop: false })
    store.setDrawerMode('expanded')
    await wrapper.vm.$nextTick()

    const drawer = wrapper.findComponent({ name: 'VNavigationDrawer' })

    expect(drawer.props('modelValue')).toBe(true)
    expect(drawer.props('temporary')).toBe(true)
  })

  it('hides items the user has no permission for', async () => {
    const { wrapper } = await mountDrawer('/escrituras', {
      permisos: [{ modulo: 'escrituras', accion: 'ver', alcance: 'propias' }],
    })

    expect(wrapper.text()).toContain('Escrituras')
    expect(wrapper.text()).not.toContain('Honorarios')
    expect(wrapper.text()).not.toContain('Administración general')
  })

  it('shows only the links that the user has permission for', async () => {
    const { wrapper } = await mountDrawer('/', {
      permisos: [{ modulo: 'escrituras', accion: 'ver', alcance: 'todas' }],
    })

    expect(wrapper.findAll('nav a').map((link) => link.text())).toEqual(['Escrituras'])
  })

  it('shows no module links when the user has no permissions', async () => {
    const { wrapper } = await mountDrawer('/', { permisos: [] })

    expect(wrapper.find('nav[aria-label="Navegación principal"]').exists()).toBe(false)
  })

  it.each([
    [false, false], [true, false], [false, true], [true, true],
  ])('refleja PLD %s y Avisos %s independientemente', async (pld, avisos) => {
    modulosActivos.value = { pld, avisos_sat: avisos }
    const { wrapper } = await mountDrawer('/')
    const etiquetas = wrapper.findAllComponents({ name: 'VListItem' }).map(item => item.props('title'))

    expect(etiquetas.includes('Cumplimiento PLD/UIF')).toBe(pld)
    expect(etiquetas.includes('Avisos SAT/UIF')).toBe(avisos)
    expect(etiquetas).toContain('Escrituras')
  })

  it('oculta un módulo activo que el usuario no puede consultar', async () => {
    const { wrapper } = await mountDrawer('/avisos-sat', {
      permisos: [{ modulo: 'avisos_sat', accion: 'ver', alcance: 'propias' }],
    })

    expect(wrapper.text()).toContain('Avisos SAT/UIF')
    expect(wrapper.text()).not.toContain('Cumplimiento PLD/UIF')
  })
})

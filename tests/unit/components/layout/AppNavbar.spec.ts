import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { VApp, VMain } from 'vuetify/components'
import AppDrawer from '@/components/layout/AppDrawer.vue'
import AppNavbar from '@/components/layout/AppNavbar.vue'
import { useAuthStore } from '@/stores/auth.store'
import { useLayoutPreferencesStore } from '@/stores/layoutPreferences.store'
import { createTestPinia, createTestRouter, createTestVuetify, setViewportWidth } from '../../test-utils'

vi.mock('#imports', () => ({
  useSupabaseClient: () => ({ rpc: vi.fn().mockResolvedValue({ data: [], error: null }) }),
  useSupabaseUser: () => ({ value: null }),
}))

async function mountNavbar(ancho = 1440) {
  localStorage.clear()
  setViewportWidth(ancho)
  const vuetify = createTestVuetify()
  const pinia = createTestPinia()
  const router = await createTestRouter('/')
  useLayoutPreferencesStore(pinia).setDrawerMode(ancho >= 1280 ? 'expanded' : 'hidden')

  const appWrapper = mount(
    {
      components: { VApp, VMain, AppNavbar, AppDrawer },
      template: '<v-app><AppNavbar /><AppDrawer /><v-main>Contenido</v-main></v-app>',
    },
    {
      global: {
        plugins: [vuetify, pinia, router],
      },
    },
  )

  return { appWrapper, wrapper: appWrapper.findComponent(AppNavbar), pinia }
}

describe('AppNavbar', () => {
  it('shows the fallback logo only in the navbar when branding is null', async () => {
    const { appWrapper, wrapper } = await mountNavbar()

    const brandingLogo = wrapper
      .findAllComponents({ name: 'VAvatar' })
      .find((avatar) => avatar.props('image'))
    expect(brandingLogo).toBeUndefined()
    expect(wrapper.find('.mdi-bank').exists()).toBe(true)
    expect(appWrapper.getComponent(AppDrawer).find('.notaria-logo').exists()).toBe(false)
    expect(wrapper.text()).toContain('Sistema Notarial')
    appWrapper.unmount()
  })

  it('emits toggle-menu when the hamburger button is clicked', async () => {
    const { appWrapper, wrapper } = await mountNavbar()

    await wrapper.findComponent({ name: 'VAppBarNavIcon' }).trigger('click')

    expect(wrapper.emitted('toggle-menu')).toBeTruthy()
    appWrapper.unmount()
  })

  it('keeps the full-width bar above the drawer and content in both desktop modes', async () => {
    const { appWrapper, wrapper } = await mountNavbar()
    const barra = wrapper.get<HTMLElement>('header').element.style
    const menu = appWrapper.get<HTMLElement>('#navegacion-principal').element.style
    const contenido = appWrapper.get<HTMLElement>('main').element.style

    expect(barra.left).toBe('0px')
    expect(barra.width).toBe('calc(100% - 0px - 0px)')
    expect(menu.top).toBe('64px')
    expect(contenido.getPropertyValue('--v-layout-top')).toBe('64px')
    expect(contenido.getPropertyValue('--v-layout-left')).toBe('288px')

    await wrapper.findComponent({ name: 'VAppBarNavIcon' }).trigger('click')

    expect(barra.left).toBe('0px')
    expect(barra.width).toBe('calc(100% - 0px - 0px)')
    expect(menu.top).toBe('64px')
    expect(contenido.getPropertyValue('--v-layout-top')).toBe('64px')
    expect(contenido.getPropertyValue('--v-layout-left')).toBe('72px')
    appWrapper.unmount()
  })

  it('keeps a full-width mobile bar with a search field below the main row', async () => {
    const { appWrapper, wrapper, pinia } = await mountNavbar(375)
    useAuthStore(pinia).setPermisos([{ modulo: 'escrituras', accion: 'ver', alcance: 'propias' }])
    await wrapper.vm.$nextTick()

    expect(wrapper.get<HTMLElement>('header').element.style.left).toBe('0px')
    expect(wrapper.find('.v-toolbar__extension input').exists()).toBe(true)

    await wrapper.findComponent({ name: 'VAppBarNavIcon' }).trigger('click')

    const menu = appWrapper.get<HTMLElement>('#navegacion-principal').element.style
    const contenido = appWrapper.get<HTMLElement>('main').element.style
    expect(menu.top).toBe('116px')
    expect(contenido.getPropertyValue('--v-layout-top')).toBe('116px')
    expect(contenido.getPropertyValue('--v-layout-left')).toBe('0px')
    appWrapper.unmount()
  })
})

import { defineNuxtPlugin, useRuntimeConfig } from '#imports'

export default defineNuxtPlugin({
  name: 'supabase-tunnel',
  // Debe configurar la URL antes de que el módulo cree el cliente de Supabase.
  order: -30,
  setup() {
    const { devTunnelHost, supabase } = useRuntimeConfig().public
    if (!import.meta.dev || window.location.hostname !== devTunnelHost || !supabase.url) return

    const { hostname } = new URL(supabase.url)
    if (hostname === '127.0.0.1' || hostname === 'localhost' || hostname === '[::1]') {
      supabase.url = `${window.location.origin}/api/supabase`
    }
  },
})

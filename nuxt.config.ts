// https://nuxt.com/docs/api/configuration/nuxt-config
import { fileURLToPath } from 'node:url'
import {
  NOTARIA_FONTS,
  NOTARIA_GOOGLE_FONTS_URL,
  notariaVuetifyOptions,
} from './app/theme/notaria.theme'

const devTunnelHost = 'unmocked-uncoinciding-iliana.ngrok-free.dev'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },

  css: ['~/assets/css/notaria-theme.css'],

  modules: ['vuetify-nuxt-module', '@pinia/nuxt', '@nuxtjs/supabase', '@nuxt/fonts'],

  runtimeConfig: {
    geminiApiKey: process.env.GEMINI_API_KEY || '',
    public: {
      devTunnelHost: '',
    },
  },

  supabase: {
    redirectOptions: {
      login: '/login',
      callback: '/confirm',
      exclude: [],
    },
    cookieOptions: {
      secure:
        process.env.SUPABASE_COOKIE_SECURE !== undefined
          ? process.env.SUPABASE_COOKIE_SECURE === 'true'
          : process.env.NODE_ENV === 'production',
    },
    types: false,
  },

  // @supabase/ssr imports named exports (`parse`/`serialize`) from `cookie`
  // that esbuild's CJS→ESM named-export detection fails to pick up in this
  // toolchain, breaking client-side hydration entirely (SyntaxError: does
  // not provide an export named 'parse'). optimizeDeps.include/needsInterop
  // (Vite's usual escape hatches) did not fix it — the import never reached
  // Vite's dependency pre-bundler at all. Aliased to a minimal genuine-ESM
  // reimplementation instead (see app/shims/cookie-esm-shim.mjs).
  vite: {
    server: {
      allowedHosts: [devTunnelHost],
    },
    resolve: {
      alias: {
        cookie: fileURLToPath(new URL('./app/shims/cookie-esm-shim.mjs', import.meta.url)),
      },
    },
  },

  $development: {
    runtimeConfig: {
      public: { devTunnelHost },
    },
  },

  app: {
    head: {
      link: [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: NOTARIA_GOOGLE_FONTS_URL,
        },
      ],
    },
  },

  fonts: {
    families: [...NOTARIA_FONTS.families],
  },

  vuetify: {
    moduleOptions: {},
    vuetifyOptions: notariaVuetifyOptions,
  },
})

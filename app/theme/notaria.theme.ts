/**
 * Theme Centralizado — Sistema de Administración Notarial
 * Fuente única de verdad para tokens de diseño (design-system.md):
 * - Paleta de colores (Light & Dark)
 * - Familias tipográficas de alta legibilidad en pantalla (Plus Jakarta Sans + Inter + JetBrains Mono)
 * - Escala tipográfica clara (12 · 14 · 16 · 18 · 20 · 24 · 30 · 36 px)
 * - Escala de espaciado base 8px (4 · 8 · 16 · 24 · 32 · 48 px) y radios (6px)
 * - Configuración de tema y defaults de Vuetify
 */

export const NOTARIA_GOOGLE_FONTS_URL =
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@500;600;700&display=swap'

export const NOTARIA_FONTS = {
  families: [
    { name: 'Plus Jakarta Sans', provider: 'google' as const, weights: [500, 600, 700] },
    { name: 'Inter', provider: 'google' as const, weights: [400, 500, 600, 700] },
    { name: 'JetBrains Mono', provider: 'google' as const, weights: [400, 500, 600] },
  ],
  stacks: {
    display: "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    sans: "'Inter', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    mono: "'JetBrains Mono', 'IBM Plex Mono', monospace",
  },
} as const

/**
 * Escala tipográfica del Design System (§3) — Optimizada para lectura en pantalla
 */
export const NOTARIA_TYPOGRAPHY_SCALE = {
  xs: '0.75rem',     // 12px — Notas secundarias, badges
  sm: '0.875rem',    // 14px — Instrucciones, labels de formulario, tablas
  base: '1rem',      // 16px — Cuerpo principal, inputs, navegación
  lg: '1.25rem',     // 20px — Encabezados de tarjeta / sección (h5)
  xl: '1.5rem',      // 24px — Títulos de módulo / diálogo (h4)
  '2xl': '1.875rem', // 30px — Títulos de vista principal (h2/h3)
  '3xl': '2.25rem',  // 36px — Encabezado principal / Hero (h1)
} as const

/**
 * Grid de espaciado base 8px del Design System (§4)
 * 4 / 8 / 16 / 24 / 32 / 48 px
 */
export const NOTARIA_SPACING_SCALE = {
  xs: '0.25rem',  // 4px  (--space-1)
  sm: '0.5rem',   // 8px  (--space-2)
  md: '1rem',     // 16px (--space-4)
  lg: '1.5rem',   // 24px (--space-6)
  xl: '2rem',     // 32px (--space-8)
  '2xl': '3rem',  // 48px (--space-12)
} as const

/**
 * Radios y bordes del Design System (§4)
 */
export const NOTARIA_RADII = {
  sm: '4px',
  md: '6px',      // Radio estándar del sistema (botones, inputs, tarjetas)
  lg: '8px',
  pill: '9999px', // Sello e insignias circulares
} as const

/**
 * Paleta de color institucional (§2 y §2.1)
 */
export const NOTARIA_COLORS = {
  light: {
    primary: '#1B3A5F',           // --color-ink
    'primary-darken-1': '#12283F', // --color-ink-dark
    secondary: '#A9762E',         // --color-bronze (uso exclusivo sello)
    background: '#F0F2F4',        // --color-paper
    surface: '#FFFFFF',           // --color-surface
    'on-background': '#1C222B',   // --color-ink-text
    'on-surface': '#1C222B',      // --color-ink-text
    muted: '#5B6472',             // --color-text-muted
    border: '#DCE1E7',            // --color-border
    success: '#2F6F4E',           // --color-success
    warning: '#C98A2C',           // --color-warning
    error: '#B23A34',             // --color-danger
    info: '#2F6690',              // --color-info
  },
  dark: {
    primary: '#5B8DC9',           // --color-ink (dark)
    'primary-darken-1': '#7BA5D6', // --color-ink-dark (dark)
    secondary: '#C99A4A',         // --color-bronze (dark)
    background: '#10161F',        // --color-paper (dark)
    surface: '#1A2230',           // --color-surface (dark)
    'on-background': '#E7E9EC',   // --color-ink-text (dark)
    'on-surface': '#E7E9EC',      // --color-ink-text (dark)
    muted: '#9AA3AF',             // --color-text-muted (dark)
    border: '#2A3444',            // --color-border (dark)
    success: '#4F9C74',           // --color-success (dark)
    warning: '#D9A44B',           // --color-warning (dark)
    error: '#D9615B',             // --color-danger (dark)
    info: '#5B94BE',              // --color-info (dark)
  },
} as const

/**
 * Opciones centralizadas de Vuetify (consumidas en nuxt.config.ts)
 */
export const notariaVuetifyOptions = {
  theme: {
    defaultTheme: 'notariaLight',
    themes: {
      notariaLight: {
        dark: false,
        colors: {
          primary: NOTARIA_COLORS.light.primary,
          'primary-darken-1': NOTARIA_COLORS.light['primary-darken-1'],
          secondary: NOTARIA_COLORS.light.secondary,
          background: NOTARIA_COLORS.light.background,
          surface: NOTARIA_COLORS.light.surface,
          'surface-variant': '#F4F6F9',
          'on-surface-variant': '#1C222B',
          'surface-light': '#F8FAFC',
          'surface-bright': '#FFFFFF',
          'on-background': NOTARIA_COLORS.light['on-background'],
          'on-surface': NOTARIA_COLORS.light['on-surface'],
          success: NOTARIA_COLORS.light.success,
          warning: NOTARIA_COLORS.light.warning,
          error: NOTARIA_COLORS.light.error,
          info: NOTARIA_COLORS.light.info,
        },
      },
      notariaDark: {
        dark: true,
        colors: {
          primary: NOTARIA_COLORS.dark.primary,
          'primary-darken-1': NOTARIA_COLORS.dark['primary-darken-1'],
          secondary: NOTARIA_COLORS.dark.secondary,
          background: NOTARIA_COLORS.dark.background,
          surface: NOTARIA_COLORS.dark.surface,
          'surface-variant': '#222D3D',
          'on-surface-variant': '#E7E9EC',
          'surface-light': '#253142',
          'surface-bright': '#2C3A4E',
          'on-background': NOTARIA_COLORS.dark['on-background'],
          'on-surface': NOTARIA_COLORS.dark['on-surface'],
          success: NOTARIA_COLORS.dark.success,
          warning: NOTARIA_COLORS.dark.warning,
          error: NOTARIA_COLORS.dark.error,
          info: NOTARIA_COLORS.dark.info,
        },
      },
    },
  },
  defaults: {
    VBtn: { rounded: 'md' },
    VCard: { variant: 'outlined', rounded: 'md' },
    VDialog: {
      VCard: { color: 'surface', elevation: 8, rounded: 'lg' },
    },
    VTextField: { variant: 'outlined', density: 'comfortable' },
    VSelect: { variant: 'outlined', density: 'comfortable' },
    VAutocomplete: { variant: 'outlined', density: 'comfortable' },
    VTextarea: { variant: 'outlined', density: 'comfortable' },
    VDataTable: { density: 'compact' },
  },
}

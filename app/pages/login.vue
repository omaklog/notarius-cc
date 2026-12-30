<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useTheme } from 'vuetify'
import { useForm } from 'vee-validate'
import { toTypedSchema } from '@vee-validate/yup'
import * as yup from 'yup'
import { navigateTo } from '#imports'
import { useAuth } from '~/composables/useAuth'
import { useLayoutPreferencesStore } from '~/stores/layoutPreferences.store'

// Página previa a la autenticación: no usa el shell de 00-layout-shell
// (navbar/drawer), que asume un usuario ya autenticado.
definePageMeta({ layout: false })

const { login } = useAuth()
const vuetifyTheme = useTheme()

// Sincronización resiliente con preferencias de tema (compatible con tests sin Pinia activo)
let layoutPreferences: ReturnType<typeof useLayoutPreferencesStore> | null = null
try {
  layoutPreferences = useLayoutPreferencesStore()
} catch {
  layoutPreferences = null
}

const localTheme = ref<'notariaLight' | 'notariaDark'>(
  layoutPreferences?.theme ?? 'notariaLight',
)

function applyTheme(themeName: 'notariaLight' | 'notariaDark') {
  try {
    vuetifyTheme.change(themeName)
  } catch {
    // Ignorar si el entorno de test no registra los temas personalizados
  }
}

if (layoutPreferences) {
  applyTheme(layoutPreferences.theme)
  watch(
    () => layoutPreferences!.theme,
    (value) => {
      localTheme.value = value
      applyTheme(value)
    },
  )
}

onMounted(() => {
  if (layoutPreferences) {
    layoutPreferences.initFromBrowser()
    localTheme.value = layoutPreferences.theme
    applyTheme(layoutPreferences.theme)
  }
})

const isDark = computed(() => localTheme.value === 'notariaDark')

function handleToggleTheme() {
  if (layoutPreferences) {
    layoutPreferences.toggleTheme()
  } else {
    localTheme.value = localTheme.value === 'notariaLight' ? 'notariaDark' : 'notariaLight'
    applyTheme(localTheme.value)
  }
}

const schema = toTypedSchema(
  yup.object({
    email: yup.string().required('El correo es obligatorio').email('Correo inválido'),
    password: yup.string().required('La contraseña es obligatoria'),
  }),
)

const { handleSubmit, defineField, errors } = useForm({
  validationSchema: schema,
})

const [email, emailAttrs] = defineField('email')
const [password, passwordAttrs] = defineField('password')

const submitting = ref(false)
const authError = ref<string | null>(null)
const showPassword = ref(false)
const capsLockActive = ref(false)
const showAccessHelp = ref(false)

function checkCapsLock(event: KeyboardEvent) {
  if (typeof event?.getModifierState === 'function') {
    capsLockActive.value = event.getModifierState('CapsLock')
  }
}

const pilaresInstitucionales = [
  {
    numeral: 'I',
    icon: 'mdi-book-open-page-variant-outline',
    title: 'Protocolo y Fe Pública Digital',
    description:
      'Control integral de escrituras públicas, folios, apéndices, cotejos y expedientes con trazabilidad documental.',
  },
  {
    numeral: 'II',
    icon: 'mdi-shield-check-outline',
    title: 'Cumplimiento Normativo PLD / UIF',
    description:
      'Cotejo en listas oficiales de restricción, semáforo de riesgo, beneficiario controlador y control de avisos.',
  },
  {
    numeral: 'III',
    icon: 'mdi-lock-check-outline',
    title: 'Seguridad y Autorización Granular RLS',
    description:
      'Permisos dinámicos por rol y alcance con validación en base de datos y bitácora de auditoría inmutable.',
  },
]

const currentYear = new Date().getFullYear()

const onSubmit = handleSubmit(async (values) => {
  submitting.value = true
  authError.value = null
  try {
    await login(values.email, values.password)
  } catch (err: any) {
    console.error('Error al iniciar sesión:', err)
    if (
      err?.code === 'invalid_credentials' ||
      err?.message === 'Invalid login credentials' ||
      err?.status === 400
    ) {
      authError.value = 'Correo o contraseña incorrectos.'
    } else if (err?.message) {
      authError.value = err.message
    } else {
      authError.value = 'Error al iniciar sesión. Inténtalo de nuevo.'
    }
    return
  } finally {
    submitting.value = false
  }

  try {
    await navigateTo('/')
  } catch (navError) {
    console.error('Error de navegación tras login:', navError)
    window.location.href = '/'
  }
})

defineExpose({ onSubmit })
</script>

<template>
  <v-app>
    <v-main class="login-main">
      <v-container fluid class="pa-0 fill-height">
        <v-row no-gutters class="fill-height">
          <!-- Panel Izquierdo Institucional (visible en escritorio md y superior) -->
          <v-col
            cols="12"
            md="5"
            lg="5"
            class="login-brand-panel d-none d-md-flex flex-column justify-space-between pa-8 pa-lg-12"
          >
            <!-- Encabezado de Identidad y Sello Oficial -->
            <div class="login-brand-content">
              <div class="d-flex align-center mb-8">
                <!-- Elemento distintivo: el "sello" (Design System §6, único uso de --color-bronze #A9762E) -->
                <div class="notarial-seal-badge mr-3" aria-hidden="true">
                  <v-icon icon="mdi-scale-balance" size="18" color="#A9762E" />
                </div>
                <div>
                  <div class="font-mono login-brand-kicker">
                    PLATAFORMA INSTITUCIONAL · FE PÚBLICA
                  </div>
                  <div class="font-display login-brand-system-name">
                    Sistema de Administración Notarial
                  </div>
                </div>
              </div>

              <h1 class="font-display login-brand-title mb-4">
                Certeza jurídica, control protocolar y cumplimiento normativo.
              </h1>

              <div class="login-editorial-rule mb-5" aria-hidden="true" />

              <p class="login-brand-subtitle mb-8">
                Solución integral adaptable a cualquier notaría pública para la administración de
                instrumentos, expedientes digitales, trámites registrales y cumplimiento normativo.
              </p>

              <!-- Pilares de operación notarial -->
              <div class="d-flex flex-column ga-3">
                <div
                  v-for="pilar in pilaresInstitucionales"
                  :key="pilar.title"
                  class="login-pillar-card pa-4 rounded-md"
                >
                  <div class="d-flex align-start">
                    <v-avatar
                      size="38"
                      rounded="md"
                      class="login-pillar-icon mr-3 flex-shrink-0"
                    >
                      <v-icon :icon="pilar.icon" size="20" color="white" />
                    </v-avatar>
                    <div class="flex-grow-1">
                      <div class="login-pillar-title mb-1">
                        {{ pilar.title }}
                      </div>
                      <div class="login-pillar-text">
                        {{ pilar.description }}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Pie del panel institucional -->
            <div class="login-brand-footer pt-6 mt-6">
              <div class="d-flex align-center justify-space-between flex-wrap ga-2">
                <div class="d-flex align-center">
                  <span class="status-dot mr-2" aria-hidden="true" />
                  <span class="font-mono text-caption text-white">
                    Servicio de Autenticación y RLS Activo
                  </span>
                </div>
                <span class="font-mono text-caption login-brand-muted">
                  Trazabilidad y Auditoría Inmutable
                </span>
              </div>
            </div>
          </v-col>

          <!-- Panel Derecho de Autenticación (Responsivo) -->
          <v-col
            cols="12"
            md="7"
            lg="7"
            class="login-form-panel d-flex flex-column justify-space-between"
          >
            <!-- Barra superior de utilidades -->
            <div class="d-flex align-center justify-space-between px-4 px-sm-8 pt-4 pt-sm-6">
              <!-- Identidad compacta visible únicamente en móvil/tablet (< md) -->
              <div class="d-flex d-md-none align-center">
                <div class="notarial-seal-badge mr-2" aria-hidden="true">
                  <v-icon icon="mdi-scale-balance" size="16" color="#A9762E" />
                </div>
                <div>
                  <div class="font-display login-mobile-brand-title leading-tight">
                    Sistema Notarial
                  </div>
                  <div class="font-mono text-caption text-medium-emphasis" style="font-size: 10px !important; letter-spacing: 0.12em !important">
                    GESTIÓN DE FE PÚBLICA
                  </div>
                </div>
              </div>

              <!-- Indicador de canal seguro en escritorio -->
              <div class="d-none d-md-flex align-center text-caption text-medium-emphasis font-mono">
                <v-icon icon="mdi-shield-lock-outline" size="16" class="mr-1" color="primary" />
                <span>Canal cifrado · Acceso exclusivo por invitación</span>
              </div>

              <!-- Botón de cambio de tema claro/oscuro -->
              <v-btn
                variant="outlined"
                size="small"
                rounded="md"
                class="text-none font-mono"
                :prepend-icon="isDark ? 'mdi-white-balance-sunny' : 'mdi-moon-waning-crescent'"
                :aria-label="isDark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'"
                @click="handleToggleTheme"
              >
                <span class="text-caption font-mono">{{ isDark ? 'Tema claro' : 'Tema oscuro' }}</span>
              </v-btn>
            </div>

            <!-- Contenedor central del formulario -->
            <div class="d-flex align-center justify-center flex-grow-1 px-4 py-6 pa-sm-8">
              <div class="login-card-wrapper w-100">
                <v-card
                  variant="outlined"
                  rounded="md"
                  class="login-auth-card pa-6 pa-sm-8"
                >
                  <!-- Cabecera del formulario -->
                  <div class="mb-6">
                    <div class="d-flex align-center justify-space-between mb-3">
                      <v-chip
                        size="small"
                        variant="tonal"
                        color="primary"
                        prepend-icon="mdi-domain"
                        class="font-mono font-weight-medium login-badge-chip"
                      >
                        PORTAL NOTARIAL
                      </v-chip>
                      <span class="font-mono login-protocol-tag text-medium-emphasis">
                        PROTOCOLO · SEC-RLS
                      </span>
                    </div>

                    <h2 class="font-display login-heading mb-2">
                      Iniciar sesión
                    </h2>
                    <p class="login-subheading text-medium-emphasis mb-0">
                      Ingresa tus credenciales institucionales para acceder a los módulos asignados a tu rol.
                    </p>
                  </div>

                  <!-- Formulario de credenciales -->
                  <v-form @submit.prevent="onSubmit">
                    <div class="mb-4">
                      <label class="d-block mb-1 login-field-label">
                        Correo electrónico institucional
                      </label>
                      <v-text-field
                        v-model="email"
                        v-bind="emailAttrs"
                        label="Correo"
                        placeholder="usuario@notaria.mx"
                        type="email"
                        prepend-inner-icon="mdi-email-outline"
                        :error-messages="errors.email ? [errors.email] : []"
                        variant="outlined"
                        density="comfortable"
                        autocomplete="email"
                        hide-details="auto"
                      />
                    </div>

                    <div class="mb-2">
                      <div class="d-flex align-center justify-space-between mb-1">
                        <label class="login-field-label">
                          Contraseña
                        </label>
                        <button
                          type="button"
                          class="login-help-link text-caption font-weight-medium"
                          @click="showAccessHelp = !showAccessHelp"
                        >
                          {{ showAccessHelp ? 'Ocultar ayuda' : '¿Problemas para ingresar?' }}
                        </button>
                      </div>

                      <v-text-field
                        v-model="password"
                        v-bind="passwordAttrs"
                        label="Contraseña"
                        placeholder="Ingresa tu contraseña"
                        :type="showPassword ? 'text' : 'password'"
                        prepend-inner-icon="mdi-lock-outline"
                        :append-inner-icon="showPassword ? 'mdi-eye-off-outline' : 'mdi-eye-outline'"
                        :error-messages="errors.password ? [errors.password] : []"
                        variant="outlined"
                        density="comfortable"
                        autocomplete="current-password"
                        hide-details="auto"
                        @click:append-inner="showPassword = !showPassword"
                        @keyup="checkCapsLock"
                        @keydown="checkCapsLock"
                      />
                    </div>

                    <!-- Aviso de Bloqueo de Mayúsculas (Caps Lock) -->
                    <v-expand-transition>
                      <div
                        v-if="capsLockActive"
                        class="d-flex align-center text-caption mt-2 px-3 py-1 rounded-md login-capslock-banner"
                        role="status"
                      >
                        <v-icon icon="mdi-keyboard-caps" size="16" class="mr-2" color="warning" />
                        <span>El bloqueo de mayúsculas (Caps Lock) está activado.</span>
                      </div>
                    </v-expand-transition>

                    <!-- Panel informativo de ayuda de acceso (FR-002: sin autoregistro) -->
                    <v-expand-transition>
                      <v-alert
                        v-if="showAccessHelp"
                        type="info"
                        variant="tonal"
                        density="compact"
                        class="mt-3 text-caption"
                        icon="mdi-information-outline"
                      >
                        <div class="font-weight-medium mb-1">
                          Acceso gestionado por Administración General
                        </div>
                        <div>
                          Por políticas de seguridad notarial no existe autoregistro público. Si olvidaste
                          tu contraseña o requieres habilitar tu cuenta, solicita asistencia al
                          <strong>Administrador General</strong> de la notaría.
                        </div>
                      </v-alert>
                    </v-expand-transition>

                    <!-- Alerta de error de autenticación -->
                    <v-expand-transition>
                      <v-alert
                        v-if="authError"
                        type="error"
                        density="compact"
                        class="mt-4"
                        variant="tonal"
                        icon="mdi-alert-circle-outline"
                      >
                        {{ authError }}
                      </v-alert>
                    </v-expand-transition>

                    <!-- Botón primario de envío -->
                    <v-btn
                      type="submit"
                      color="primary"
                      size="large"
                      block
                      class="mt-6 text-none font-weight-medium login-submit-btn"
                      prepend-icon="mdi-login-variant"
                      :loading="submitting"
                    >
                      Entrar al Sistema
                    </v-btn>
                  </v-form>

                  <v-divider class="my-6" />

                  <!-- Nota de auditoría y control de acceso -->
                  <div class="d-flex align-start ga-3">
                    <v-icon
                      icon="mdi-file-certificate-outline"
                      size="20"
                      color="primary"
                      class="mt-1 flex-shrink-0"
                    />
                    <div class="text-caption text-medium-emphasis">
                      El acceso a este sistema está restringido a personal autorizado. Todas las sesiones y
                      operaciones quedan registradas en la <strong>bitácora de auditoría inmutable</strong>.
                    </div>
                  </div>
                </v-card>

                <!-- Tarjeta compacta de características visible solo en móvil (< md) -->
                <div class="d-flex d-md-none flex-wrap justify-center ga-2 mt-4">
                  <v-chip size="x-small" variant="outlined" prepend-icon="mdi-book-open-variant">
                    Protocolo Digital
                  </v-chip>
                  <v-chip size="x-small" variant="outlined" prepend-icon="mdi-shield-check-outline">
                    Cumplimiento PLD/UIF
                  </v-chip>
                  <v-chip size="x-small" variant="outlined" prepend-icon="mdi-lock-check-outline">
                    Seguridad RLS
                  </v-chip>
                </div>
              </div>
            </div>

            <!-- Pie de página del panel de formulario -->
            <div class="px-4 px-sm-8 pb-4 pb-sm-6 text-center text-sm-left d-flex flex-column flex-sm-row align-center justify-space-between ga-2">
              <span class="text-caption text-medium-emphasis">
                © {{ currentYear }} Sistema de Administración Notarial · Fe Pública
              </span>
              <span class="font-mono text-caption text-medium-emphasis">
                Seguridad Supabase Auth + RLS
              </span>
            </div>
          </v-col>
        </v-row>
      </v-container>
    </v-main>
  </v-app>
</template>

<style scoped>
.login-main {
  min-height: 100vh;
  background-color: rgb(var(--v-theme-background));
}

/* Panel Institucional Izquierdo — Tinta Notarial (Tokens de Color Centralizados) */
.login-brand-panel {
  position: relative;
  overflow: hidden;
  background: linear-gradient(
    160deg,
    #1B3A5F 0%,
    #12283F 65%,
    var(--color-ink-deep, #0D1E30) 100%
  );
  color: #FFFFFF;
  border-right: 1px solid rgba(255, 255, 255, 0.08);
}

/* Micro-patrón arquitectónico sutil (Grid base 32px = --space-8) */
.login-brand-panel::before {
  content: '';
  position: absolute;
  inset: 0;
  background-image:
    radial-gradient(circle at 15% 20%, rgba(169, 118, 46, 0.10) 0%, transparent 45%),
    radial-gradient(circle at 85% 85%, rgba(91, 141, 201, 0.14) 0%, transparent 50%),
    linear-gradient(rgba(255, 255, 255, 0.03) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.03) 1px, transparent 1px);
  background-size: 100% 100%, 100% 100%, var(--space-8) var(--space-8), var(--space-8) var(--space-8);
  pointer-events: none;
}

.login-brand-content,
.login-brand-footer {
  position: relative;
  z-index: 1;
}

.login-brand-kicker {
  font-family: var(--font-mono) !important;
  font-size: var(--text-2xs);
  font-weight: 500;
  color: rgba(255, 255, 255, 0.85);
  letter-spacing: var(--tracking-widest);
  text-transform: uppercase;
  margin-bottom: 2px;
}

.login-brand-system-name {
  font-family: var(--font-display) !important;
  font-size: var(--text-base);
  font-weight: 700;
  color: #FFFFFF;
  letter-spacing: -0.005em;
  line-height: var(--leading-snug);
}

.login-brand-title {
  font-family: var(--font-display) !important;
  font-size: clamp(1.75rem, 2.3vw, var(--text-3xl));
  line-height: var(--leading-tight);
  font-weight: 700;
  color: #FFFFFF;
  letter-spacing: var(--tracking-tight);
}

.login-editorial-rule {
  width: var(--space-12);
  height: 3px;
  background: linear-gradient(90deg, rgba(255, 255, 255, 0.75) 0%, rgba(255, 255, 255, 0.15) 100%);
  border-radius: var(--radius-sm);
}

.login-brand-subtitle {
  font-family: var(--font-sans) !important;
  font-size: var(--text-base);
  font-weight: 400;
  color: rgba(255, 255, 255, 0.90);
  line-height: var(--leading-normal);
  max-width: 48ch;
}

.login-pillar-card {
  background-color: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: var(--radius-md);
  transition: background-color 0.2s ease, border-color 0.2s ease;
}

.login-pillar-card:hover {
  background-color: rgba(255, 255, 255, 0.11);
  border-color: rgba(255, 255, 255, 0.24);
}

.login-pillar-icon {
  background-color: rgba(255, 255, 255, 0.12) !important;
  border: 1px solid rgba(255, 255, 255, 0.18);
}

.login-pillar-title {
  font-family: var(--font-display) !important;
  font-size: var(--text-base);
  font-weight: 600;
  color: #FFFFFF;
  letter-spacing: -0.005em;
  line-height: var(--leading-snug);
}

.login-pillar-text {
  font-family: var(--font-sans) !important;
  font-size: var(--text-sm);
  font-weight: 400;
  color: rgba(255, 255, 255, 0.86);
  line-height: var(--leading-normal);
}

.login-brand-footer {
  border-top: 1px solid rgba(255, 255, 255, 0.14);
}

.login-brand-muted {
  color: rgba(255, 255, 255, 0.78);
}

.status-dot {
  width: var(--space-2);
  height: var(--space-2);
  border-radius: 50%;
  background-color: #4F9C74;
  box-shadow: 0 0 0 3px rgba(79, 156, 116, 0.25);
  display: inline-block;
}

/* Panel Derecho de Formulario */
.login-form-panel {
  min-height: 100vh;
  background-color: rgb(var(--v-theme-background));
}

.login-mobile-brand-title {
  font-family: var(--font-display) !important;
  font-size: var(--text-lg);
  font-weight: 700;
  letter-spacing: var(--tracking-tight);
}

.login-card-wrapper {
  max-width: 460px;
}

.login-auth-card {
  border-top: var(--space-1) solid rgb(var(--v-theme-primary)) !important;
  border-radius: var(--radius-md) !important;
  box-shadow: 0 4px 20px rgba(18, 40, 63, 0.06);
}

.login-badge-chip {
  letter-spacing: var(--tracking-wider);
  font-size: var(--text-2xs) !important;
}

.login-protocol-tag {
  font-family: var(--font-mono) !important;
  font-size: var(--text-2xs);
  font-weight: 500;
  letter-spacing: var(--tracking-wider);
  text-transform: uppercase;
}

.login-heading {
  font-family: var(--font-display) !important;
  font-size: var(--text-2xl);
  font-weight: 700;
  letter-spacing: var(--tracking-tighter);
  color: rgb(var(--v-theme-on-surface));
  line-height: var(--leading-tight);
}

.login-subheading {
  font-family: var(--font-sans) !important;
  font-size: var(--text-sm);
  font-weight: 400;
  line-height: var(--leading-normal);
}

.login-field-label {
  font-family: var(--font-sans) !important;
  font-size: var(--text-sm);
  font-weight: 600;
  letter-spacing: var(--tracking-normal);
  color: rgb(var(--v-theme-on-surface));
}

.login-help-link {
  font-family: var(--font-sans) !important;
  background: none;
  border: none;
  padding: 0;
  color: rgb(var(--v-theme-primary));
  cursor: pointer;
  text-decoration: none;
}

.login-help-link:hover {
  text-decoration: underline;
}

.login-capslock-banner {
  background-color: rgba(201, 138, 44, 0.12);
  border: 1px solid rgba(201, 138, 44, 0.35);
  border-radius: var(--radius-md);
  color: rgb(var(--v-theme-on-surface));
}

.login-submit-btn {
  font-family: var(--font-sans) !important;
  font-weight: 600 !important;
  letter-spacing: var(--tracking-wide);
  min-height: 46px;
}

.leading-tight {
  line-height: var(--leading-tight);
}
</style>


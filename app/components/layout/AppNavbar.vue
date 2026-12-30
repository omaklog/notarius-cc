<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useDisplay } from 'vuetify'
import { useAppShell } from '~/composables/useAppShell'
import { useLayoutPreferencesStore } from '~/stores/layoutPreferences.store'
import { useConfiguracionNotarial } from '~/composables/useConfiguracionNotarial'
import { useAuth } from '~/composables/useAuth'
import AppNotariaLogo from '~/components/layout/AppNotariaLogo.vue'
import AppSearch from '~/components/layout/AppSearch.vue'
import UserMenu from '~/components/layout/UserMenu.vue'
import ThemeToggle from '~/components/layout/ThemeToggle.vue'

const { branding } = useAppShell()
const { configuracion, nombreNotariaCompleto, logotipoUrl, cargarConfiguracion } = useConfiguracionNotarial()
const layoutPreferences = useLayoutPreferencesStore()
const display = useDisplay()
const { hasPermiso } = useAuth()
const puedeBuscarEscrituras = computed(() => hasPermiso('escrituras', 'ver'))
const puedeBuscarComparecientes = computed(() => hasPermiso('comparecientes', 'ver'))
const mostrarBusqueda = computed(() => puedeBuscarEscrituras.value || puedeBuscarComparecientes.value)
const busquedaEnSegundaFila = computed(() => !display.mdAndUp.value)

onMounted(() => {
  cargarConfiguracion()
})

const displayLogo = computed(() => logotipoUrl.value || branding.value.logoUrl)
const displayTitle = computed(() => {
  const notaria = configuracion.value
  if (!notaria) return branding.value.shortName ?? 'Sistema Notarial'

  const lugar = notaria.entidad_federativa === 'Ciudad de México' ? 'CDMX' : notaria.entidad_federativa
  const nombre = `Notaría ${notaria.numero_notaria}`
  return lugar ? `${nombre} · ${lugar}` : nombre
})

const emit = defineEmits<{
  'toggle-menu': []
}>()

function handleToggleMenu(): void {
  layoutPreferences.toggleDrawer(display.lgAndUp.value)
  emit('toggle-menu')
}
</script>

<template>
  <v-app-bar class="app-navbar" :order="-1" flat :height="64" :extension-height="52">
    <div class="navbar-brand">
      <v-app-bar-nav-icon
        class="navbar-toggle"
        size="small"
        aria-label="Abrir/cerrar menú"
        aria-controls="navegacion-principal"
        :aria-expanded="display.lgAndUp.value ? layoutPreferences.drawerMode !== 'rail' : layoutPreferences.drawerMode !== 'hidden'"
        @click="handleToggleMenu"
      />

      <AppNotariaLogo :url="displayLogo" />
      <span class="navbar-brand__name" :title="configuracion ? nombreNotariaCompleto : displayTitle">
        {{ displayTitle }}
      </span>
    </div>

    <AppSearch
      v-if="mostrarBusqueda && !busquedaEnSegundaFila"
      class="navbar-search"
      mostrar-atajo
      :escrituras="puedeBuscarEscrituras"
      :comparecientes="puedeBuscarComparecientes"
    />

    <div class="navbar-actions">
      <slot name="actions" />
      <ThemeToggle />
      <v-btn v-if="hasPermiso('notificaciones', 'ver')" icon to="/notificaciones" aria-label="Notificaciones">
        <v-icon icon="mdi-bell-outline" />
      </v-btn>
      <UserMenu />
    </div>

    <template v-if="mostrarBusqueda && busquedaEnSegundaFila" #extension>
      <AppSearch
        class="navbar-search navbar-search--extension"
        :escrituras="puedeBuscarEscrituras"
        :comparecientes="puedeBuscarComparecientes"
      />
    </template>
  </v-app-bar>
</template>

<style scoped>
.app-navbar.v-toolbar {
  background: rgba(var(--v-theme-surface), 0.9);
  backdrop-filter: blur(16px);
  box-shadow: var(--notaria-shell-shadow) !important;
}

.app-navbar :deep(.v-toolbar__content) {
  justify-content: space-between;
  gap: clamp(12px, 2vw, 32px);
  padding-inline: 16px;
}

.navbar-brand,
.navbar-actions {
  display: flex;
  align-items: center;
  min-width: 0;
}

.navbar-brand {
  gap: 12px;
}

.navbar-brand__name {
  overflow: hidden;
  color: var(--notaria-shell-ink);
  font: 500 16px/24px var(--notaria-shell-body);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.navbar-actions {
  flex: none;
  gap: 4px;
  margin-inline-start: auto;
  color: var(--notaria-shell-muted);
}

.navbar-toggle.v-btn,
.navbar-actions :deep(.v-btn--icon) {
  width: 40px;
  height: 40px;
  margin: 0;
  border-radius: 8px;
}

.navbar-actions :deep(.v-btn--icon .v-icon) {
  font-size: 22px;
}

.navbar-search {
  flex: 1 1 20rem;
  max-width: 36rem;
  min-width: 12rem;
}

.navbar-search + .navbar-actions {
  margin-inline-start: 0;
}

.navbar-search--extension {
  flex: 1;
  max-width: none;
  min-width: 0;
  margin-inline: 16px;
  align-self: start;
}

@media (max-width: 599px) {
  .app-navbar :deep(.v-toolbar__content) {
    gap: 8px;
    padding-inline: 8px;
  }

  .navbar-brand {
    gap: 6px;
  }

  .navbar-brand__name {
    font-size: 14px;
  }
}
</style>

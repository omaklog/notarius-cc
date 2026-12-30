<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useDisplay } from 'vuetify'
import { useNavItems } from '~/composables/useNavItems'
import { useLayoutPreferencesStore } from '~/stores/layoutPreferences.store'
import { useAuth } from '~/composables/useAuth'
import { useModulosCumplimiento } from '~/composables/useModulosCumplimiento'

const { groups: allGroups } = useNavItems()
const { hasPermiso } = useAuth()
const { estaActivo } = useModulosCumplimiento()
const route = useRoute()
const layoutPreferences = useLayoutPreferencesStore()
const display = useDisplay()

const items = computed(() =>
  allGroups.flatMap((group) => group.items.filter((item) =>
    hasPermiso(item.permiso.modulo, item.permiso.accion)
    && (!item.moduloCumplimiento || estaActivo(item.moduloCumplimiento)),
  )),
)
const isDesktop = computed(() => display.lgAndUp.value)
const isRail = computed(() => isDesktop.value && layoutPreferences.drawerMode === 'rail')
const isOpen = computed(() =>
  isDesktop.value ? true : layoutPreferences.drawerMode !== 'hidden',
)

function handleModelValueUpdate(value: boolean): void {
  // Solo el modo overlay de mobile/tablet puede cerrarse tocando fuera del drawer.
  if (!isDesktop.value) {
    layoutPreferences.setDrawerMode(value ? 'expanded' : 'hidden')
  }
}

function isActive(path: string): boolean {
  return route.path === path || route.path.startsWith(`${path}/`)
}
</script>

<template>
  <v-navigation-drawer
    id="navegacion-principal"
    class="app-drawer"
    :model-value="isOpen"
    :rail="isRail"
    :permanent="isDesktop"
    :temporary="!isDesktop"
    rail-width="72"
    width="288"
    @update:model-value="handleModelValueUpdate"
  >
    <v-list v-if="items.length" tag="nav" aria-label="Navegación principal" class="drawer-links">
      <v-list-item
        v-for="item in items"
        :key="item.to"
        :to="item.to"
        :prepend-icon="item.icon"
        :title="item.label"
        :aria-label="isRail ? item.label : undefined"
        :aria-current="isActive(item.to) ? (route.path === item.to ? 'page' : 'location') : undefined"
        :active="isActive(item.to)"
        :ripple="false"
        class="drawer-link"
      >
        <v-tooltip v-if="isRail" activator="parent" location="end" :text="item.label" />
      </v-list-item>
    </v-list>
  </v-navigation-drawer>
</template>

<style scoped>
.app-drawer {
  --drawer-link-selected: #eeedf1;
  --drawer-link-pressed: #e3e2e6;

  background: rgb(var(--v-theme-surface));
  border: 0;
  box-shadow: var(--notaria-shell-shadow);
}

.app-drawer.v-theme--notariaDark {
  --drawer-link-selected: #2c3a4e;
  --drawer-link-pressed: #354760;
}

.drawer-links {
  display: grid;
  gap: 4px;
  padding: 16px 16px 24px;
  background: transparent;
}

.drawer-links .drawer-link {
  min-height: 44px;
  padding-block: 0;
  padding-inline: 8px 12px;
  border-inline-start: 4px solid transparent;
  border-radius: 4px;
  color: var(--notaria-shell-muted);
}

@media (prefers-reduced-motion: no-preference) {
  .drawer-links .drawer-link {
    transition: background-color 150ms, color 150ms, border-color 150ms;
  }
}

@media (hover: hover) {
  .drawer-links .drawer-link:not(.v-list-item--active):hover {
    background-color: var(--notaria-shell-hover);
  }
}

.drawer-links .drawer-link:not(.v-list-item--active):active {
  background-color: var(--drawer-link-pressed);
}

.drawer-links .drawer-link.v-list-item--active {
  background-color: var(--drawer-link-selected);
  border-inline-start-color: currentColor;
  border-start-start-radius: 0;
  border-end-start-radius: 0;
  border-start-end-radius: 6px;
  border-end-end-radius: 6px;
  color: var(--notaria-shell-ink);
}

.drawer-links .drawer-link:focus-visible {
  outline: 2px solid var(--notaria-shell-ink);
  outline-offset: 2px;
}

.drawer-link::after,
.drawer-link :deep(.v-list-item__overlay) {
  display: none;
}

.drawer-link :deep(.v-list-item__prepend > .v-icon) {
  font-size: 20px;
  opacity: 1;
}

.drawer-link :deep(.v-list-item__spacer) {
  width: 12px;
}

.drawer-link :deep(.v-list-item-title) {
  font: 400 14px/20px var(--notaria-shell-body);
}

.drawer-link.v-list-item--active :deep(.v-list-item-title) {
  font-weight: 600;
}

.app-drawer.v-navigation-drawer--rail .drawer-links {
  padding-inline: 14px;
}
</style>

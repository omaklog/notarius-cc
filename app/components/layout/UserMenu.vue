<script setup lang="ts">
import { computed } from 'vue'
import { useAuth } from '~/composables/useAuth'

const { user, logout } = useAuth()

const displayName = computed(() => user.value?.nombreCompleto || 'Usuario')
const displayRole = computed(() => user.value?.rolNombre ?? '')

const initials = computed(() =>
  displayName.value
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join(''),
)

async function handleLogout() {
  await logout()
  await navigateTo('/login')
}
</script>

<template>
  <v-menu>
    <template #activator="{ props: activatorProps }">
      <button
        v-bind="activatorProps"
        type="button"
        class="user-menu-activator"
        :aria-label="`Menú de usuario: ${displayName}`"
      >
        <v-avatar size="32" class="user-menu-avatar">
          <span>{{ initials }}</span>
        </v-avatar>
        <span class="user-menu-identity">
          <span class="user-menu-name">{{ displayName }}</span>
          <span v-if="displayRole" class="user-menu-role">{{ displayRole }}</span>
        </span>
        <v-icon icon="mdi-chevron-down" size="18" aria-hidden="true" class="user-menu-chevron" />
      </button>
    </template>

    <v-list>
      <v-list-item :title="displayName" :subtitle="displayRole" />
      <v-divider />
      <v-list-item title="Mi cuenta" prepend-icon="mdi-account-outline" to="/mi-cuenta" />
      <v-list-item title="Cerrar sesión" prepend-icon="mdi-logout" @click="handleLogout" />
    </v-list>
  </v-menu>
</template>

<style scoped>
.user-menu-activator {
  display: flex;
  align-items: center;
  gap: 12px;
  border: none;
  background: transparent;
  padding: 4px;
  cursor: pointer;
  border-radius: 8px;
  color: inherit;
}

.user-menu-activator:hover {
  background: var(--notaria-shell-hover);
}

.user-menu-avatar {
  background: var(--notaria-shell-ink);
  color: var(--notaria-shell-on-ink);
  font: 500 13px/18px var(--notaria-shell-body);
}

.user-menu-identity {
  display: grid;
  min-width: 0;
  max-width: 11rem;
  text-align: start;
}

.user-menu-name,
.user-menu-role {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-menu-name {
  color: rgb(var(--v-theme-on-surface));
  font: 500 13px/16px var(--notaria-shell-body);
}

.user-menu-role {
  color: var(--notaria-shell-accent);
  font: 500 11px/15px var(--notaria-shell-label);
}

.user-menu-activator:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}

@media (max-width: 959px) {
  .user-menu-identity,
  .user-menu-chevron {
    display: none;
  }
}
</style>

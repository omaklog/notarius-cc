<script setup lang="ts">
import AccountPasswordFields from '~/components/account/AccountPasswordFields.vue'

const currentPassword = ref('')
const password = ref('')
const confirmation = ref('')
const saving = ref(false)
const errorMessage = ref('')
const changed = ref(false)

async function changePassword() {
  if (saving.value) return
  saving.value = true
  errorMessage.value = ''
  changed.value = false
  try {
    await $fetch('/api/account/password', {
      method: 'PUT',
      body: {
        currentPassword: currentPassword.value,
        password: password.value,
        confirmation: confirmation.value,
      },
    })
    currentPassword.value = ''
    password.value = ''
    confirmation.value = ''
    changed.value = true
  } catch (error) {
    errorMessage.value = (error as { data?: { message?: string } }).data?.message
      ?? 'No se pudo cambiar la contraseña.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div>
    <h1 class="notaria-page-title mb-4">Mi cuenta</h1>
    <v-card max-width="520">
      <v-card-title>Cambiar contraseña</v-card-title>
      <v-form :disabled="saving" @submit.prevent="changePassword">
        <v-card-text>
          <v-alert v-if="errorMessage" type="error" variant="tonal" class="mb-4" role="alert">
            {{ errorMessage }}
          </v-alert>
          <v-alert v-if="changed" type="success" variant="tonal" class="mb-4" role="status">
            Contraseña actualizada.
          </v-alert>
          <v-text-field
            v-model="currentPassword"
            label="Contraseña actual"
            type="password"
            autocomplete="current-password"
            variant="outlined"
            required
          />
          <AccountPasswordFields v-model:password="password" v-model:confirmation="confirmation" />
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn color="primary" type="submit" :loading="saving">Cambiar contraseña</v-btn>
        </v-card-actions>
      </v-form>
    </v-card>
  </div>
</template>

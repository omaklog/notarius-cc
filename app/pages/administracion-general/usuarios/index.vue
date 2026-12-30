<script setup lang="ts">
import NotariaModalHeader from '~/components/layout/NotariaModalHeader.vue'
import NotariaSwitch from '~/components/layout/NotariaSwitch.vue'
import { onMounted, ref } from 'vue'
import AccountPasswordFields from '~/components/account/AccountPasswordFields.vue'
import UserRoleAssign from '~/components/admin/UserRoleAssign.vue'

definePageMeta({ middleware: 'require-admin' })

interface UsuarioRow {
  id: string
  nombre_completo: string
  email: string | null
  activo: boolean
  rol_id: string
}

const supabase = useSupabaseClient()
const usuarios = ref<UsuarioRow[]>([])
const loading = ref(true)
const loadError = ref('')
const errorMessage = ref<string | null>(null)

const headers = [
  { title: 'Usuario', key: 'usuario' },
  { title: 'Rol', key: 'rol_id', width: 220 },
  { title: 'Estado', key: 'activo', width: 150 },
  { title: 'Acciones', key: 'acciones', align: 'end', width: 96 },
] as const

const showInviteDialog = ref(false)
const inviteEmail = ref('')
const inviteNombre = ref('')
const invitePassword = ref('Password123!')
const inviting = ref(false)
const inviteError = ref('')

const successMessage = ref('')
const action = ref<'edit' | 'password' | null>(null)
const selectedUser = ref<UsuarioRow | null>(null)
const editName = ref('')
const editEmail = ref('')
const password = ref('')
const confirmation = ref('')
const saving = ref(false)
const dialogError = ref('')

const showActionDialog = computed({
  get: () => action.value !== null,
  set: (open) => { if (!open) closeAction() },
})

async function cargarUsuarios(): Promise<void> {
  loading.value = true
  loadError.value = ''
  try {
    usuarios.value = await $fetch<UsuarioRow[]>('/api/admin/users')
  } catch {
    loadError.value = 'No se pudo cargar la lista de usuarios.'
  } finally {
    loading.value = false
  }
}

function abrirInvitacion() {
  inviteError.value = ''
  showInviteDialog.value = true
}

function openAction(usuario: UsuarioRow, nextAction: 'edit' | 'password') {
  selectedUser.value = usuario
  editName.value = usuario.nombre_completo
  editEmail.value = usuario.email ?? ''
  dialogError.value = ''
  successMessage.value = ''
  action.value = nextAction
}

function closeAction() {
  action.value = null
  selectedUser.value = null
  password.value = ''
  confirmation.value = ''
}

async function saveAction() {
  const usuario = selectedUser.value
  if (!usuario || !action.value || saving.value) return
  const editing = action.value === 'edit'
  saving.value = true
  dialogError.value = ''
  try {
    if (editing) {
      await $fetch(`/api/admin/users/${usuario.id}`, {
        method: 'PUT',
        body: { email: editEmail.value, nombreCompleto: editName.value },
      })
    } else {
      await $fetch(`/api/admin/users/${usuario.id}/password`, {
        method: 'PUT',
        body: { password: password.value, confirmation: confirmation.value },
      })
    }
    closeAction()
    successMessage.value = editing ? 'Usuario actualizado.' : 'Contraseña restablecida.'
    if (editing) await cargarUsuarios()
  } catch (error) {
    dialogError.value = (error as { data?: { message?: string } }).data?.message
      ?? 'No se pudieron guardar los cambios.'
  } finally {
    saving.value = false
  }
}

onMounted(cargarUsuarios)

async function invitar(): Promise<void> {
  if (inviting.value) return
  inviting.value = true
  inviteError.value = ''
  try {
    await $fetch('/api/admin/invite-user', {
      method: 'POST',
      body: {
        email: inviteEmail.value,
        password: invitePassword.value || undefined,
        nombreCompleto: inviteNombre.value || undefined,
      },
    })
    showInviteDialog.value = false
    inviteEmail.value = ''
    inviteNombre.value = ''
    invitePassword.value = 'Password123!'
    await cargarUsuarios()
  } catch (e) {
    const err = e as { data?: { statusMessage?: string } }
    inviteError.value = err?.data?.statusMessage ?? 'No se pudo crear el usuario.'
  } finally {
    inviting.value = false
  }
}

async function cambiarRol(usuario: UsuarioRow, rolId: string): Promise<void> {
  errorMessage.value = null
  const { error } = await supabase.from('profiles').update({ rol_id: rolId }).eq('id', usuario.id)
  if (error) {
    errorMessage.value = error.message
    return
  }
  await cargarUsuarios()
}

async function cambiarActivo(usuario: UsuarioRow, activo: boolean): Promise<void> {
  errorMessage.value = null
  const { error } = await supabase.from('profiles').update({ activo }).eq('id', usuario.id)
  if (error) {
    errorMessage.value = error.message
    return
  }
  await cargarUsuarios()
}
</script>

<template>
  <v-container fluid class="pa-0">
    <div class="d-flex flex-wrap align-center justify-space-between ga-2 mb-4">
      <h1 class="notaria-page-title notaria-weight-bold">Usuarios</h1>
      <v-btn
        color="primary"
        class="font-weight-medium"
        prepend-icon="mdi-plus"
        elevation="1"
        @click="abrirInvitacion"
      >
        Invitar usuario
      </v-btn>
    </div>

    <v-alert
      v-if="loadError"
      type="error"
      variant="tonal"
      density="compact"
      class="mb-4"
      role="alert"
    >
      {{ loadError }}
    </v-alert>
    <v-alert
      v-if="errorMessage"
      type="error"
      variant="tonal"
      density="compact"
      class="mb-4"
      closable
      @click:close="errorMessage = null"
    >
      {{ errorMessage }}
    </v-alert>
    <v-alert v-if="successMessage" type="success" variant="tonal" density="compact" class="mb-4" role="status">
      {{ successMessage }}
    </v-alert>

    <v-card v-if="!loadError || usuarios.length" variant="outlined" class="notaria-table-card">
      <v-data-table
        class="notaria-table"
        hover
        aria-label="Directorio de usuarios"
        :headers="headers"
        :items="usuarios"
        :loading="loading"
        :items-per-page="-1"
        density="comfortable"
        mobile-breakpoint="md"
        hide-default-footer
        disable-sort
        no-data-text="No hay usuarios registrados."
        loading-text="Cargando usuarios..."
      >
        <template #item.usuario="{ item }">
          <div class="py-2 text-break">
            <div class="font-weight-medium">{{ item.nombre_completo || item.email || 'Usuario sin nombre' }}</div>
            <div v-if="item.nombre_completo && item.email" class="text-caption text-medium-emphasis">
              {{ item.email }}
            </div>
          </div>
        </template>

        <template #item.rol_id="{ item }">
          <UserRoleAssign
            :model-value="item.rol_id"
            density="compact"
            hide-details
            @update:model-value="(rolId) => cambiarRol(item, rolId)"
          />
        </template>

        <template #item.activo="{ item }">
          <NotariaSwitch
            :model-value="item.activo"
            :aria-label="`Cuenta activa de ${item.nombre_completo || item.email || 'usuario'}`"
            @update:model-value="(activo) => cambiarActivo(item, activo)"
          >
            <template #label>
              <span class="text-caption font-weight-medium">{{ item.activo ? 'Activo' : 'Inactivo' }}</span>
            </template>
          </NotariaSwitch>
        </template>

        <template #item.acciones="{ item }">
          <v-menu location="bottom end">
            <template #activator="{ props }">
              <v-btn
                v-bind="props"
                icon="mdi-dots-vertical"
                variant="text"
                color="primary"
                size="small"
                :aria-label="`Acciones de ${item.nombre_completo || item.email || 'usuario'}`"
              />
            </template>
            <v-list density="compact">
              <v-list-item title="Editar usuario" prepend-icon="mdi-pencil-outline" @click="openAction(item, 'edit')" />
              <v-list-item title="Restablecer contraseña" prepend-icon="mdi-lock-reset" @click="openAction(item, 'password')" />
            </v-list>
          </v-menu>
        </template>
      </v-data-table>
    </v-card>

    <v-dialog v-model="showActionDialog" :persistent="saving" max-width="480" aria-labelledby="usuario-accion-titulo">
      <v-card v-if="action" rounded="lg">
        <NotariaModalHeader
          :title="action === 'edit' ? 'Editar usuario' : 'Restablecer contraseña'"
          title-id="usuario-accion-titulo"
          closable
          :close-disabled="saving"
          @close="closeAction"
        />
        <v-divider />

        <v-form :disabled="saving" @submit.prevent="saveAction">
          <v-card-text class="pa-4">
            <v-alert v-if="dialogError" type="error" variant="tonal" density="compact" class="mb-4" role="alert">
              {{ dialogError }}
            </v-alert>
            <template v-if="action === 'edit'">
              <v-text-field v-model="editName" label="Nombre completo (opcional)" />
              <v-text-field
                v-model="editEmail"
                label="Correo"
                type="email"
                required
                maxlength="254"
                hint="Esta dirección se usará en el próximo inicio de sesión."
                persistent-hint
              />
            </template>
            <template v-else>
              <p class="text-body-2 text-medium-emphasis text-break mb-4">
                {{ selectedUser?.nombre_completo || selectedUser?.email }}
              </p>
              <AccountPasswordFields v-model:password="password" v-model:confirmation="confirmation" />
            </template>
          </v-card-text>
          <v-card-actions class="pa-4 justify-end">
            <v-btn variant="text" :disabled="saving" @click="closeAction">Cancelar</v-btn>
            <v-btn color="primary" variant="flat" type="submit" :loading="saving">
              {{ action === 'edit' ? 'Guardar' : 'Restablecer' }}
            </v-btn>
          </v-card-actions>
        </v-form>
      </v-card>
    </v-dialog>

    <v-dialog v-model="showInviteDialog" :persistent="inviting" max-width="480" aria-labelledby="usuario-invitar-titulo">
      <v-card rounded="lg">
        <NotariaModalHeader
          title="Invitar usuario"
          title-id="usuario-invitar-titulo"
          closable
          :close-disabled="inviting"
          @close="showInviteDialog = false"
        />
        <v-divider />

        <v-form :disabled="inviting" @submit.prevent="invitar">
          <v-card-text class="pa-4">
            <v-alert v-if="inviteError" type="error" variant="tonal" density="compact" class="mb-4" role="alert">
              {{ inviteError }}
            </v-alert>
            <v-text-field v-model="inviteEmail" label="Correo" type="email" />
            <v-text-field v-model="inviteNombre" label="Nombre completo (opcional)" />
            <v-text-field
              v-model="invitePassword"
              label="Contraseña inicial"
              hint="El usuario podrá iniciar sesión de inmediato sin correo de confirmación."
              persistent-hint
            />
          </v-card-text>
          <v-card-actions class="pa-4 justify-end">
            <v-btn variant="text" :disabled="inviting" @click="showInviteDialog = false">Cancelar</v-btn>
            <v-btn color="primary" variant="flat" type="submit" :loading="inviting">Crear usuario</v-btn>
          </v-card-actions>
        </v-form>
      </v-card>
    </v-dialog>
  </v-container>
</template>

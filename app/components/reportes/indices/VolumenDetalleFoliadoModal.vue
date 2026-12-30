<template>
  <v-dialog
    :model-value="modelValue"
    :fullscreen="xs"
    aria-label="Foliado del Protocolo"
    max-width="1200"
    scrollable
    persistent
    @update:model-value="emit('update:modelValue', $event)"
  >
    <v-card class="rounded-lg bg-surface">
      <NotariaModalHeader
        :title="`Foliado del Protocolo — Volumen ${volumen}`"
        icon="mdi-book-open-page-variant"
        closable
        close-label="Cerrar detalle de foliado"
        @close="cerrar"
      />

      <v-card-actions class="px-4 px-sm-6 pb-4 flex-wrap ga-2 justify-start justify-sm-end">
        <v-btn
          color="primary"
          variant="flat"
          density="compact"
          height="36"
          prepend-icon="mdi-printer"
          class="text-none text-body-2 font-weight-medium flex-grow-1 flex-sm-grow-0"
          :disabled="cargando || escrituras.length === 0"
          @click="emit('imprimir-indice')"
        >
          Imprimir Índice Oficial
        </v-btn>

        <v-btn
          color="primary"
          variant="outlined"
          density="compact"
          height="36"
          prepend-icon="mdi-file-excel-outline"
          class="text-none text-body-2 font-weight-medium flex-grow-1 flex-sm-grow-0"
          :disabled="cargando || escrituras.length === 0"
          @click="emit('exportar-csv')"
        >
          Exportar CSV
        </v-btn>

      </v-card-actions>
      <v-divider />

      <v-card-text class="pa-4 pa-sm-6">
        <!-- Banner Informativo -->
        <v-alert
          type="info"
          variant="tonal"
          density="compact"
          class="mb-4"
          icon="mdi-information-outline"
        >
          <div class="text-caption">
            Capture o actualice las páginas de inicio y fin para cada instrumento del volumen.
            Recuerde que las escrituras canceladas (No Pasó) conservan su foliado en el libro según la Ley del Notariado.
          </div>
        </v-alert>

        <!-- Mensaje de Error General si existe -->
        <v-alert
          v-if="errorEdicion"
          type="error"
          variant="tonal"
          density="compact"
          class="mb-4"
          closable
          @click:close="errorEdicion = null"
        >
          {{ errorEdicion }}
        </v-alert>

        <!-- Estado Cargando -->
        <div v-if="cargando" role="status" class="d-flex justify-center align-center py-10">
          <v-progress-circular indeterminate color="primary" size="36" class="mr-3" />
          <span class="text-caption text-medium-emphasis">Cargando instrumentos del volumen {{ volumen }}...</span>
        </div>

        <v-sheet v-else-if="!escriturasLocal.length" border rounded="lg" class="pa-8 text-center">
          <v-icon icon="mdi-book-open-blank-variant" color="primary" size="32" class="mb-2" />
          <div class="text-subtitle-2 font-weight-bold">No hay instrumentos para mostrar</div>
        </v-sheet>

        <v-table
          v-else
          hover
          density="comfortable"
          aria-label="Instrumentos del volumen"
          class="notaria-table notaria-table-card foliado-table"
        >
          <thead>
            <tr>
              <th scope="col" class="text-left" style="width: 100px;">
                Instrumento
              </th>
              <th scope="col" class="text-left" style="width: 130px;">
                Fecha Firma
              </th>
              <th scope="col" class="text-left">
                Acto Jurídico
              </th>
              <th scope="col" class="text-left" style="min-width: 220px;">
                Comparecientes y Rol
              </th>
              <th scope="col" class="text-center" style="width: 110px;">
                Estatus
              </th>
              <th scope="col" class="text-center" style="width: 130px;">
                Pág. Inicial
              </th>
              <th scope="col" class="text-center" style="width: 130px;">
                Pág. Final
              </th>
              <th scope="col" class="text-center" style="width: 100px;">
                Acción
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="esc in escriturasLocal"
              :key="esc.id"
              :class="{ 'foliado-row-error': esc.errorFoliado }"
            >
              <!-- Instrumento -->
              <td class="font-mono font-weight-bold text-primary">
                {{ esc.instrumento }}
              </td>

              <!-- Fecha Celebración -->
              <td>
                <span v-if="esc.fecha_celebracion" class="text-body-2">
                  {{ formatearFecha(esc.fecha_celebracion) }}
                </span>
                <span v-else class="text-caption text-medium-emphasis">
                  Pendiente
                </span>
              </td>

              <!-- Acto Jurídico -->
              <td>
                <div class="font-weight-medium">
                  {{ esc.acto_nombre }}
                </div>
              </td>

              <!-- Comparecientes -->
              <td>
                <div v-if="esc.comparecientes_resumen && esc.comparecientes_resumen.length > 0" class="text-caption">
                  <div
                    v-for="(comp, cIdx) in esc.comparecientes_resumen"
                    :key="cIdx"
                    class="mb-1"
                  >
                    <span class="font-weight-medium mr-1">{{ comp.rol }}:</span>
                    <span class="text-medium-emphasis">{{ comp.nombre }}</span>
                  </div>
                </div>
                <div v-else class="text-caption text-medium-emphasis">
                  Sin comparecientes registrados
                </div>
              </td>

              <!-- Estatus -->
              <td class="text-center">
                <v-chip
                  size="x-small"
                  :color="getColorEstatus(esc.estatus)"
                  variant="tonal"
                  label
                >
                  {{ esc.estatus === 'anulada' ? 'Cancelada' : esc.estatus === 'protocolizada' ? 'Firmada' : 'Trámite' }}
                </v-chip>
              </td>

              <!-- Input Página Inicial -->
              <td>
                <v-text-field
                  v-model.number="esc.pagina_inicial"
                  type="number"
                  min="1"
                  density="compact"
                  variant="outlined"
                  hide-details
                  class="foliado-input mx-auto"
                  :error="esc.errorFoliado"
                  :disabled="guardando"
                  placeholder="Inicio"
                  :aria-label="`Página inicial del instrumento ${esc.instrumento}`"
                  @update:model-value="validarFila(esc)"
                />
              </td>

              <!-- Input Página Final -->
              <td>
                <v-text-field
                  v-model.number="esc.pagina_final"
                  type="number"
                  min="1"
                  density="compact"
                  variant="outlined"
                  hide-details
                  class="foliado-input mx-auto"
                  :error="esc.errorFoliado"
                  :disabled="guardando"
                  placeholder="Fin"
                  :aria-label="`Página final del instrumento ${esc.instrumento}`"
                  @update:model-value="validarFila(esc)"
                />
              </td>

              <!-- Acción Guardar -->
              <td class="text-center">
                <v-btn
                  icon="mdi-content-save-outline"
                  variant="tonal"
                  size="small"
                  color="primary"
                  :loading="guardando && guardandoId === esc.id"
                  :disabled="esc.errorFoliado || guardando"
                  title="Guardar foliado"
                  :aria-label="`Guardar foliado del instrumento ${esc.instrumento}`"
                  @click="onGuardarFoliado(esc)"
                />
              </td>
            </tr>
          </tbody>
        </v-table>
      </v-card-text>

      <v-divider />

      <v-card-actions class="px-4 px-sm-6 py-3 flex-wrap ga-2 justify-space-between">
        <div class="d-flex flex-wrap ga-2 text-caption text-medium-emphasis">
          <span>Total escrituras: <strong>{{ escrituras.length }}</strong></span>
          <span>Escrituras con foliado: <strong>{{ foliadasContador }}</strong></span>
        </div>
        <v-btn
          variant="outlined"
          color="primary"
          class="text-none font-weight-medium"
          @click="cerrar"
        >
          Cerrar
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import NotariaModalHeader from '~/components/layout/NotariaModalHeader.vue'
import { ref, computed, watch } from 'vue'
import { useDisplay } from 'vuetify'
import type { EscrituraIndiceItem } from '~/types/reportes'

interface EscrituraEdicion extends EscrituraIndiceItem {
  errorFoliado?: boolean
}

const { xs } = useDisplay()

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    volumen: number | null
    escrituras: EscrituraIndiceItem[]
    cargando?: boolean
    guardando?: boolean
  }>(),
  {
    cargando: false,
    guardando: false,
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'guardar-foliado', payload: { escrituraId: string; paginaInicial: number | null; paginaFinal: number | null }): void
  (e: 'imprimir-indice'): void
  (e: 'exportar-csv'): void
}>()

const escriturasLocal = ref<EscrituraEdicion[]>([])
const guardandoId = ref<string | null>(null)
const errorEdicion = ref<string | null>(null)

watch(
  () => props.escrituras,
  (nuevas) => {
    escriturasLocal.value = nuevas.map((e) => ({
      ...e,
      errorFoliado: false,
    }))
  },
  { immediate: true, deep: true }
)

const foliadasContador = computed(() => {
  return escriturasLocal.value.filter(
    (e) => e.pagina_inicial != null && e.pagina_final != null && !e.errorFoliado
  ).length
})

function validarFila(esc: EscrituraEdicion) {
  if (esc.pagina_inicial != null && esc.pagina_final != null) {
    if (esc.pagina_final < esc.pagina_inicial) {
      esc.errorFoliado = true
      errorEdicion.value = `En la escritura № ${esc.instrumento}, la página final (${esc.pagina_final}) no puede ser menor a la inicial (${esc.pagina_inicial}).`
      return
    }
  }
  esc.errorFoliado = false
  errorEdicion.value = null
}

function onGuardarFoliado(esc: EscrituraEdicion) {
  validarFila(esc)
  if (esc.errorFoliado) return

  guardandoId.value = esc.id
  emit('guardar-foliado', {
    escrituraId: esc.id,
    paginaInicial: esc.pagina_inicial ?? null,
    paginaFinal: esc.pagina_final ?? null,
  })
}

function cerrar() {
  emit('update:modelValue', false)
}

function getColorEstatus(estatus: string): string {
  switch (estatus) {
    case 'protocolizada':
      return 'success'
    case 'borrador':
      return 'warning'
    case 'anulada':
      return 'error'
    default:
      return 'muted'
  }
}

function formatearFecha(fechaStr?: string): string {
  if (!fechaStr) return ''
  const partes = fechaStr.split('-')
  if (partes.length === 3) {
    return `${partes[2]}/${partes[1]}/${partes[0]}`
  }
  return fechaStr
}
</script>

<style scoped>
.foliado-table :deep(table) {
  min-width: 54rem;
}

.foliado-row-error {
  background-color: rgba(var(--v-theme-error), 0.08);
}

.foliado-input {
  width: 6rem;
}
</style>

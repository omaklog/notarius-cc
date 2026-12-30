<script setup lang="ts">
import { computed, ref } from "vue";
import type { ExpedienteItemConsolidado } from "~/types/expedientes";
import { identificarFormatoExpediente } from "~/utils/formatosExpediente";

const props = defineProps<{
  documentos: ExpedienteItemConsolidado[];
  descargasEnCurso?: ReadonlySet<string>;
  loading?: boolean;
  modelValue?: string[]; // IDs seleccionados
}>();

const emit = defineEmits<{
  (e: "update:modelValue", value: string[]): void;
  (e: "ver-documento", doc: ExpedienteItemConsolidado): void;
  (e: "descargar-documento", doc: ExpedienteItemConsolidado): void;
  (e: "eliminar-documento", doc: ExpedienteItemConsolidado): void;
}>();

const busqueda = ref("");
const filtroOrigen = ref<"todos" | "escritura" | "compareciente">("todos");
const opcionesOrigen = [
  { valor: "todos", etiqueta: "Todos" },
  { valor: "escritura", etiqueta: "Instrumento" },
  { valor: "compareciente", etiqueta: "Compareciente" },
] as const;

const documentosFiltrados = computed(() => {
  return props.documentos.filter((doc) => {
    if (filtroOrigen.value !== "todos" && doc.origen_documento !== filtroOrigen.value) {
      return false;
    }
    if (busqueda.value.trim()) {
      const q = busqueda.value.toLowerCase().trim();
      const matchNombre = (doc.archivo_nombre || "").toLowerCase().includes(q);
      const matchComp = (doc.compareciente_nombre || "").toLowerCase().includes(q);
      const matchCat = (doc.categoria || "").toLowerCase().includes(q);
      if (!matchNombre && !matchComp && !matchCat) return false;
    }
    return true;
  });
});

const seleccionados = computed({
  get: () => props.modelValue || [],
  set: (val: string[]) => emit("update:modelValue", val),
});

const todosSeleccionados = computed(() => {
  if (documentosFiltrados.value.length === 0) return false;
  return documentosFiltrados.value.every((d) => seleccionados.value.includes(d.documento_id));
});

function toggleSeleccionarTodos(): void {
  if (todosSeleccionados.value) {
    const idsVisibles = new Set(documentosFiltrados.value.map((d) => d.documento_id));
    seleccionados.value = seleccionados.value.filter((id) => !idsVisibles.has(id));
  } else {
    const nuevos = new Set([...seleccionados.value, ...documentosFiltrados.value.map((d) => d.documento_id)]);
    seleccionados.value = Array.from(nuevos);
  }
}

function formatBytes(bytes?: number | null): string {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(dateStr: string): string {
  if (!dateStr) return "—";
  try {
    return new Date(dateStr).toLocaleDateString("es-MX", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return dateStr;
  }
}
</script>

<template>
  <v-card variant="outlined" class="escritura-tab-card">
    <!-- Barra de búsqueda y filtros -->
    <div v-if="documentos.length" class="pa-3 border-b d-flex flex-wrap align-center justify-space-between ga-3">
      <div class="d-flex flex-wrap align-center ga-3 flex-grow-1">
        <v-text-field
          v-model="busqueda"
          density="compact"
          variant="outlined"
          label="Buscar archivos"
          prepend-inner-icon="mdi-magnify"
          hide-details
          clearable
          style="max-width: 380px;"
        />

        <div class="filtros-origen" role="group" aria-label="Origen">
          <span class="filtros-origen__titulo" aria-hidden="true">Origen</span>
          <button
            v-for="opcion in opcionesOrigen"
            :key="opcion.valor"
            type="button"
            class="filtros-origen__opcion"
            :aria-pressed="filtroOrigen === opcion.valor"
            @click="filtroOrigen = opcion.valor"
          >
            {{ opcion.etiqueta }}
          </button>
        </div>
      </div>

      <div v-if="seleccionados.length > 0" class="d-flex align-center ga-2">
        <v-chip size="small" color="#1B3A5F" variant="flat" class="text-white">
          {{ seleccionados.length }} en selección
        </v-chip>
        <v-btn
          variant="text"
          size="small"
          color="grey"
          @click="seleccionados = []"
        >
          Limpiar selección
        </v-btn>
      </div>
    </div>

    <!-- Progreso -->
    <v-progress-linear v-if="loading" indeterminate color="#1B3A5F" />

    <!-- Estado vacío -->
    <div v-else-if="documentosFiltrados.length === 0" class="pa-8 text-center text-medium-emphasis">
      <v-icon size="48" color="grey-lighten-1" class="mb-2">{{ documentos.length ? 'mdi-magnify' : 'mdi-folder-open-outline' }}</v-icon>
      <div class="text-subtitle-1 font-weight-medium">
        {{ documentos.length ? "No se encontraron archivos" : "No hay documentos en el expediente" }}
      </div>
      <div class="text-caption">
        {{ documentos.length ? "Prueba otra búsqueda o cambia el filtro." : "Adjunta los PDF o imágenes que correspondan a esta escritura." }}
      </div>
    </div>

    <!-- Tabla -->
    <v-table v-else hover density="comfortable">
      <thead>
        <tr>
          <th style="width: 48px;" class="text-center">
            <v-checkbox-btn
              :model-value="todosSeleccionados"
              aria-label="Seleccionar todos los archivos visibles"
              density="compact"
              @update:model-value="toggleSeleccionarTodos"
            />
          </th>
          <th class="text-left">Archivo</th>
          <th class="text-left">Origen / Titular</th>
          <th class="text-left">Tamaño</th>
          <th class="text-left">Fecha</th>
          <th class="text-end">Acciones</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="doc in documentosFiltrados" :key="doc.documento_id">
          <!-- Checkbox selección individual -->
          <td class="text-center">
            <v-checkbox
              v-model="seleccionados"
              :value="doc.documento_id"
              :aria-label="`Seleccionar ${doc.archivo_nombre}`"
              density="compact"
              hide-details
            />
          </td>

          <!-- Nombre de archivo e icono -->
          <td>
            <div class="d-flex align-center">
              <v-icon
                :color="doc.origen_documento === 'compareciente' ? '#A9762E' : '#1B3A5F'"
                class="mr-2"
                size="22"
              >
                {{ identificarFormatoExpediente(doc.archivo_nombre, doc.mime_type).icono }}
              </v-icon>
              <div>
                <div class="font-weight-medium text-body-2">{{ doc.archivo_nombre }}</div>
                <div v-if="doc.lado" class="text-caption text-medium-emphasis">
                  Cara: <span class="text-capitalize">{{ doc.lado }}</span>
                </div>
              </div>
            </div>
          </td>

          <!-- Origen -->
          <td>
            <v-chip
              v-if="doc.origen_documento === 'compareciente'"
              size="small"
              color="#A9762E"
              variant="flat"
              class="text-white font-weight-medium"
            >
              <v-icon start size="14">mdi-badge-account-horizontal</v-icon>
              {{ doc.compareciente_nombre || 'Compareciente KYC' }}
            </v-chip>
            <v-chip v-else size="small" color="#1B3A5F" variant="tonal">
              <v-icon start size="14">mdi-file-cabinet</v-icon>
              Instrumento Notarial
            </v-chip>
          </td>

          <!-- Tamaño -->
          <td class="text-caption text-medium-emphasis">
            {{ formatBytes(doc.size_bytes) }}
          </td>

          <!-- Fecha -->
          <td class="text-caption text-medium-emphasis">
            {{ formatDate(doc.created_at) }}
          </td>

          <!-- Acciones -->
          <td class="text-end">
            <div class="expediente-acciones">
              <v-btn
                variant="text"
                size="small"
                color="#1B3A5F"
                icon="mdi-eye-outline"
                title="Ver en visor"
                @click="emit('ver-documento', doc)"
              />
              <v-btn
                variant="text"
                size="small"
                color="#1B3A5F"
                icon="mdi-download-outline"
                title="Descargar"
                :aria-label="`Descargar ${doc.archivo_nombre}`"
                :loading="descargasEnCurso?.has(doc.documento_id)"
                @click="emit('descargar-documento', doc)"
              />
              <v-btn
                v-if="doc.puede_eliminar"
                class="expediente-papelera"
                variant="text"
                size="small"
                icon="mdi-trash-can-outline"
                title="Eliminar"
                :aria-label="`Eliminar ${doc.archivo_nombre}`"
                @click="emit('eliminar-documento', doc)"
              />
            </div>
          </td>
        </tr>
      </tbody>
    </v-table>
  </v-card>
</template>

<style scoped>
.filtros-origen {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.filtros-origen__titulo {
  margin-inline-end: 4px;
  color: #64748b;
  font: 600 11px/16px var(--font-sans);
}

.filtros-origen__opcion {
  padding: 3px 9px;
  border: 1px solid #e2e8f0;
  border-radius: 999px;
  background: rgb(var(--v-theme-surface));
  color: #475569;
  font: 500 12px/16px var(--font-sans);
  transition: background-color 150ms, color 150ms;
}

.filtros-origen__opcion:hover {
  background: #f1f5f9;
}

.filtros-origen__opcion[aria-pressed="true"] {
  border-color: #1b3a5f;
  background: #1b3a5f;
  color: #fff;
  font-weight: 600;
}

.filtros-origen__opcion:focus-visible {
  outline: 2px solid #1b3a5f;
  outline-offset: 2px;
}

.expediente-papelera.v-btn {
  color: #64748b;
}

.expediente-acciones {
  display: grid;
  grid-template-columns: repeat(3, 40px);
  align-items: center;
  justify-content: end;
  justify-items: center;
  gap: 4px;
}

.expediente-papelera.v-btn:hover,
.expediente-papelera.v-btn:focus-visible {
  color: rgb(var(--v-theme-error));
}
</style>

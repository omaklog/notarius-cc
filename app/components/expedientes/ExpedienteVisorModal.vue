<script setup lang="ts">
import NotariaModalHeader from '~/components/layout/NotariaModalHeader.vue'
import { computed, ref, useId, watch } from "vue";
import type { ExpedienteItemConsolidado } from "~/types/expedientes";
import { useExpedienteDocumentos } from "~/composables/useExpedienteDocumentos";
import { identificarFormatoExpediente } from "~/utils/formatosExpediente";

const props = defineProps<{
  modelValue: boolean;
  documento: ExpedienteItemConsolidado | null;
  descargando?: boolean;
  errorDescarga?: string;
}>();

const emit = defineEmits<{
  (e: "update:modelValue", value: boolean): void;
  (e: "descargar-documento", documento: ExpedienteItemConsolidado): void;
}>();

const { obtenerUrlFirmada } = useExpedienteDocumentos();

const tituloId = useId();
const urlFirmada = ref<string>("");
const loading = ref(false);
const zoomLevel = ref(100);

const formato = computed(() => {
  const doc = props.documento;
  return doc ? identificarFormatoExpediente(doc.archivo_nombre, doc.mime_type) : null;
});

watch(
  [() => props.modelValue, () => props.documento],
  async ([abierto, documento], _, onCleanup) => {
    zoomLevel.value = 100;
    urlFirmada.value = "";
    loading.value = false;
    if (!abierto || !documento || !formato.value?.vista) return;

    let vigente = true;
    onCleanup(() => { vigente = false; });
    loading.value = true;
    try {
      const url = await obtenerUrlFirmada(documento.archivo_path, 60);
      if (vigente) urlFirmada.value = url;
    } catch (err) {
      if (vigente) console.error("No se pudo obtener URL firmada para visor:", err);
    } finally {
      if (vigente) loading.value = false;
    }
  },
  { immediate: true }
);

function zoomIn(): void {
  if (zoomLevel.value < 200) zoomLevel.value += 25;
}

function zoomOut(): void {
  if (zoomLevel.value > 50) zoomLevel.value -= 25;
}

function zoomReset(): void {
  zoomLevel.value = 100;
}

const origen = computed(() => {
  const documento = props.documento;
  if (!documento) return "";
  return documento.origen_documento === "compareciente"
    ? documento.compareciente_nombre || "Compareciente"
    : "Instrumento notarial";
});
</script>

<template>
  <v-dialog
    :model-value="modelValue"
    :aria-labelledby="tituloId"
    max-width="900px"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <v-card class="visor">
      <NotariaModalHeader
        :title="documento?.archivo_nombre || 'Vista previa'"
        :icon="formato?.icono || 'mdi-file-outline'"
        :description="origen"
        :title-id="tituloId"
        class="visor-header"
        closable
        close-label="Cerrar visor"
        @close="emit('update:modelValue', false)"
      >
        <template #actions>
          <v-btn
            class="visor-descarga"
            variant="text"
            size="small"
            aria-label="Descargar"
            title="Descargar"
            :loading="descargando"
            :disabled="!documento"
            @click="documento && emit('descargar-documento', documento)"
          >
            <v-icon size="18" aria-hidden="true">mdi-download-outline</v-icon>
            <span class="visor-descarga__texto">Descargar</span>
          </v-btn>
        </template>
      </NotariaModalHeader>

      <v-alert v-if="errorDescarga" type="error" variant="tonal" density="compact" class="mx-4 mt-3">
        {{ errorDescarga }}
      </v-alert>

      <div class="visor-contenido">
        <div v-if="loading" class="visor-mensaje" role="status" aria-label="Cargando vista previa">
          <v-progress-circular indeterminate color="primary" />
        </div>

        <div v-else-if="!urlFirmada" class="visor-mensaje text-center text-medium-emphasis" role="status">
          <v-icon size="36" class="mb-2" aria-hidden="true">mdi-file-alert-outline</v-icon>
          <p class="text-body-2">Vista previa no disponible</p>
          <p class="text-caption">Puedes descargar el archivo para abrirlo en tu equipo.</p>
        </div>

        <iframe v-else-if="formato?.vista === 'pdf'" class="visor-pdf" :src="urlFirmada" :title="documento?.archivo_nombre" />

        <template v-else>
          <div class="visor-lienzo">
            <div class="visor-escala" :style="{ width: zoomLevel + '%', height: zoomLevel + '%' }">
              <img
                class="visor-imagen"
                :src="urlFirmada"
                :alt="documento?.archivo_nombre"
                @error="urlFirmada = ''"
              />
            </div>
          </div>
          <div class="visor-zoom" role="group" aria-label="Zoom de la imagen">
            <v-btn
              icon="mdi-minus"
              aria-label="Reducir zoom"
              variant="text"
              size="small"
              :disabled="zoomLevel <= 50"
              @click="zoomOut"
            />
            <v-btn
              class="visor-zoom__nivel"
              variant="text"
              size="small"
              :aria-label="`Zoom al ${zoomLevel}%. Restablecer al 100%`"
              title="Restablecer zoom"
              @click="zoomReset"
            >
              {{ zoomLevel }}%
            </v-btn>
            <v-btn
              icon="mdi-plus"
              aria-label="Ampliar zoom"
              variant="text"
              size="small"
              :disabled="zoomLevel >= 200"
              @click="zoomIn"
            />
          </div>
        </template>
      </div>

      <footer v-if="documento?.cotejado_contra_original" class="visor-historico text-caption text-medium-emphasis">
        <v-icon size="16" color="secondary" aria-hidden="true">mdi-seal</v-icon>
        <span>
          Cotejo registrado · {{ documento.tipo_documento_exhibido?.replace(/_/g, " ") || "original" }}
          <template v-if="documento.cotejador_nombre"> · {{ documento.cotejador_nombre }}</template>
          <template v-if="documento.fecha_cotejo"> · {{ new Date(documento.fecha_cotejo).toLocaleDateString("es-MX") }}</template>
        </span>
      </footer>
    </v-card>
  </v-dialog>
</template>

<style scoped>
.visor {
  --visor-borde: rgba(var(--v-border-color), var(--v-border-opacity));
  --visor-superficie: rgb(var(--v-theme-surface));
  border-radius: 10px;
}

.visor-descarga__texto {
  margin-inline-start: 6px;
}

.visor-contenido {
  overflow: hidden;
  background: rgb(var(--v-theme-surface-light));
}

.visor-mensaje {
  min-height: 220px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  padding: 16px;
}

.visor-pdf {
  display: block;
  width: 100%;
  height: clamp(160px, 72dvh, 680px);
  border: 0;
}

.visor-lienzo {
  display: flex;
  height: clamp(140px, 60dvh, 600px);
  overflow: auto;
  padding: 16px;
}

.visor-escala {
  flex: none;
  margin: auto;
}

.visor-imagen {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.visor-zoom {
  display: flex;
  align-items: center;
  width: fit-content;
  margin: 0 auto 12px;
  padding: 2px;
  border: 1px solid var(--visor-borde);
  border-radius: 8px;
  background: var(--visor-superficie);
}

.visor-zoom__nivel {
  font-variant-numeric: tabular-nums;
}

.visor-historico {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 16px;
  border-top: 1px solid var(--visor-borde);
}

@media (max-width: 560px) {
  .visor-header .visor-descarga {
    min-width: 36px;
    padding-inline: 0;
  }

  .visor-descarga__texto {
    display: none;
  }
}
</style>

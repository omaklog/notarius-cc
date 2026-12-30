<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from "vue";
import { useExpedienteDocumentos } from "~/composables/useExpedienteDocumentos";
import {
  formatosAceptadosExpediente,
  identificarFormatoExpediente,
  separarNombreArchivo,
} from "~/utils/formatosExpediente";

const props = defineProps<{ escrituraId: string; vacio: boolean }>();
const emit = defineEmits<{ (e: "archivos-guardados"): void }>();
const { subirDocumento } = useExpedienteDocumentos();

interface ArchivoEnCola {
  id: number;
  archivo: File;
  nombre: string;
  extension: string;
  formato: ReturnType<typeof identificarFormatoExpediente>;
  miniatura: string;
  estado: "pendiente" | "subiendo" | "error";
  error?: string;
}

const inputArchivos = ref<HTMLInputElement | null>(null);
const inputCamara = ref<HTMLInputElement | null>(null);
const cola = ref<ArchivoEnCola[]>([]);
const rechazados = ref<string[]>([]);
const nivelArrastre = ref(0);
const progreso = ref<{ procesados: number; total: number } | null>(null);
const pendientes = computed(() => cola.value.filter(({ estado }) => estado === "pendiente"));
let siguienteId = 0;

function encolar(archivos: ArrayLike<File>): void {
  if (progreso.value) return;
  rechazados.value = [];

  for (const archivo of Array.from(archivos)) {
    const formato = identificarFormatoExpediente(archivo.name, archivo.type);
    if (formato.etiqueta === "Archivo") {
      rechazados.value.push(archivo.name);
      continue;
    }

    const { base, extension } = separarNombreArchivo(archivo.name);
    const archivoConTipo = archivo.type === formato.mime ? archivo : new File([archivo], archivo.name, {
      type: formato.mime,
      lastModified: archivo.lastModified,
    });
    cola.value.push({
      id: siguienteId++,
      archivo: archivoConTipo,
      nombre: base,
      extension,
      formato,
      miniatura: formato.vista === "imagen" ? URL.createObjectURL(archivoConTipo) : "",
      estado: "pendiente",
    });
  }
}

function seleccionar(event: Event): void {
  const input = event.currentTarget as HTMLInputElement;
  if (input.files) encolar(input.files);
  input.value = "";
}

function entrarArrastre(event: DragEvent): void {
  if (event.dataTransfer?.types.includes("Files")) nivelArrastre.value++;
}

function permitirSoltar(event: DragEvent): void {
  if (event.dataTransfer) event.dataTransfer.dropEffect = progreso.value ? "none" : "copy";
}

function salirArrastre(): void {
  nivelArrastre.value = Math.max(0, nivelArrastre.value - 1);
}

function soltar(event: DragEvent): void {
  nivelArrastre.value = 0;
  if (event.dataTransfer?.files.length) encolar(event.dataTransfer.files);
}

function liberarMiniatura(item: ArchivoEnCola): void {
  if (!item.miniatura) return;
  URL.revokeObjectURL(item.miniatura);
  item.miniatura = "";
}

onBeforeUnmount(() => cola.value.forEach(liberarMiniatura));

function quitar(item: ArchivoEnCola): void {
  liberarMiniatura(item);
  cola.value = cola.value.filter(({ id }) => id !== item.id);
}

function nombreBase(item: ArchivoEnCola): string {
  const nombre = item.nombre.trim();
  return item.extension && nombre.toLowerCase().endsWith(item.extension.toLowerCase())
    ? nombre.slice(0, -item.extension.length).trimEnd()
    : nombre;
}

function errorNombre(item: ArchivoEnCola): string {
  const nombre = nombreBase(item);
  if (!nombre) return "Nombre requerido";
  if (/[<>:"/\\|?*\p{Cc}]/u.test(nombre) || nombre.endsWith(".")) {
    return "Usa un nombre válido, sin símbolos reservados ni punto final.";
  }
  return "";
}

function detalleErrorSubida(error: unknown): string {
  const mensaje = (error as { message?: string } | null)?.message;
  if (!mensaje) return "Error al subir";
  if (/failed to fetch|load failed|networkerror/i.test(mensaje)) {
    return "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo.";
  }
  return mensaje;
}

async function subir(lote: ArchivoEnCola[]): Promise<void> {
  if (progreso.value || lote.length === 0 || lote.some(errorNombre)) return;

  const entidadId = props.escrituraId;
  progreso.value = { procesados: 0, total: lote.length };
  let huboArchivosGuardados = false;
  try {
    for (const item of lote) {
      item.estado = "subiendo";
      try {
        await subirDocumento({
          entidadTipo: "escritura",
          entidadId,
          categoria: "otro",
          archivo: item.archivo,
          nombreArchivo: nombreBase(item) + item.extension,
        });
        quitar(item);
        huboArchivosGuardados = true;
      } catch (error) {
        item.error = detalleErrorSubida(error);
        item.estado = "error";
      }
      progreso.value.procesados++;
    }
  } finally {
    progreso.value = null;
    if (huboArchivosGuardados) emit("archivos-guardados");
  }
}

function subirPendientes(): void {
  void subir(pendientes.value);
}
</script>

<template>
  <section class="mb-4" aria-label="Carga de archivos">
    <div
      class="expediente-carga"
      :class="{ 'expediente-carga--vacia': vacio && !cola.length, 'expediente-carga--arrastre': nivelArrastre > 0 && !progreso }"
      @dragenter.prevent="entrarArrastre"
      @dragover.prevent="permitirSoltar"
      @dragleave="salirArrastre"
      @drop.prevent="soltar"
    >
      <v-icon color="primary" size="26" aria-hidden="true">mdi-cloud-upload-outline</v-icon>
      <div class="expediente-carga__texto">
        <div class="font-weight-medium">
          {{ nivelArrastre > 0 && !progreso ? "Suelta los archivos aquí" : "Arrastra archivos aquí" }}
        </div>
        <div class="text-caption text-medium-emphasis">
          {{ vacio ? "El expediente está vacío." : "" }} PDF, imágenes, Word, Excel o PowerPoint.
        </div>
      </div>
      <input
        ref="inputArchivos"
        type="file"
        :accept="formatosAceptadosExpediente"
        multiple
        hidden
        :disabled="!!progreso"
        @change="seleccionar"
      />
      <input
        ref="inputCamara"
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        :disabled="!!progreso"
        @change="seleccionar"
      />
      <v-menu>
        <template #activator="{ props: menuProps }">
          <v-btn
            v-bind="menuProps"
            class="expediente-carga__selector"
            :class="{ 'expediente-carga__selector--vacio': vacio && !cola.length }"
            variant="outlined"
            :disabled="!!progreso"
          >
            Seleccionar archivos
          </v-btn>
        </template>
        <v-list density="compact" aria-label="Origen del archivo">
          <v-list-item
            title="Cámara"
            prepend-icon="mdi-camera-outline"
            @click="inputCamara?.click()"
          />
          <v-list-item
            title="Archivos del dispositivo"
            prepend-icon="mdi-folder-open-outline"
            @click="inputArchivos?.click()"
          />
        </v-list>
      </v-menu>
    </div>

    <v-alert v-if="rechazados.length" type="warning" variant="tonal" density="compact" class="mt-2">
      Archivos omitidos: {{ rechazados.join(", ") }}. Selecciona PDF, imágenes, Word, Excel o PowerPoint.
    </v-alert>

    <div v-if="cola.length" class="expediente-carga__cola">
      <ul class="expediente-carga__archivos" aria-label="Archivos por subir">
        <li v-for="item in cola" :key="item.id" class="expediente-carga__archivo">
          <div
            class="expediente-carga__miniatura"
            role="img"
            :aria-label="item.formato.etiqueta"
            :title="item.formato.etiqueta"
          >
            <img v-if="item.miniatura" :src="item.miniatura" alt="" @error="liberarMiniatura(item)" />
            <v-icon v-else size="20" :color="item.formato.color" aria-hidden="true">
              {{ item.formato.icono }}
            </v-icon>
          </div>
          <div class="expediente-carga__nombre text-body-2">
            <v-text-field
              v-model="item.nombre"
              :aria-label="`Nombre del archivo ${item.archivo.name}`"
              :suffix="item.extension"
              :error-messages="errorNombre(item)"
              :disabled="!!progreso"
              variant="outlined"
              density="compact"
              hide-details="auto"
            />
            <div v-if="item.estado === 'error'" class="text-caption text-error" role="status">{{ item.error }}</div>
            <div v-else-if="item.estado === 'subiendo'" class="text-caption text-medium-emphasis">Subiendo…</div>
          </div>
          <v-btn
            v-if="item.estado === 'error'"
            variant="text"
            size="small"
            color="primary"
            :aria-label="`Reintentar ${item.archivo.name}`"
            :disabled="!!progreso || !!errorNombre(item)"
            @click="subir([item])"
          >
            Reintentar
          </v-btn>
          <v-btn
            :aria-label="`Quitar ${item.archivo.name}`"
            :disabled="!!progreso"
            icon="mdi-close"
            size="x-small"
            variant="text"
            @click="quitar(item)"
          />
        </li>
      </ul>
      <div v-if="progreso || pendientes.length" class="expediente-carga__acciones">
        <span v-if="progreso" role="status" class="text-caption text-medium-emphasis">
          Procesados {{ progreso.procesados }} de {{ progreso.total }}
        </span>
        <v-btn
          size="small"
          color="primary"
          variant="flat"
          :loading="!!progreso"
          :disabled="pendientes.some(errorNombre)"
          @click="subirPendientes"
        >
          Subir archivos
        </v-btn>
      </div>
    </div>
  </section>
</template>

<style scoped>
.expediente-carga {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border: 1px dashed rgba(var(--v-theme-primary), 0.38);
  border-radius: 8px;
  background: rgb(var(--v-theme-surface));
}

.expediente-carga--vacia {
  flex-direction: column;
  padding: 28px 16px;
  text-align: center;
}

.expediente-carga--arrastre {
  border-color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), 0.08);
}

.expediente-carga__texto {
  flex: 1;
  min-width: 12rem;
}

.expediente-carga__selector.v-btn {
  height: 30px;
  padding-inline: 12px;
  border: 1px solid rgb(27 58 95 / 40%);
  border-radius: 6px;
  background: rgb(var(--v-theme-surface));
  color: #1b3a5f;
  font: 600 12px/16px var(--font-sans);
  letter-spacing: normal;
  text-transform: none;
}

.expediente-carga__selector--vacio.v-btn {
  height: 34px;
  padding-inline: 16px;
  border-color: #1b3a5f;
}

.expediente-carga :deep(button:focus-visible),
.expediente-carga__cola :deep(button:focus-visible) {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}

.expediente-carga__cola {
  margin-top: 8px;
  padding: 0 12px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 8px;
  background: rgb(var(--v-theme-surface));
}

.expediente-carga__archivos {
  list-style: none;
  padding: 0;
  margin: 0;
}

.expediente-carga__archivo,
.expediente-carga__acciones {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 40px;
}

.expediente-carga__archivo + .expediente-carga__archivo,
.expediente-carga__acciones {
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.expediente-carga__nombre {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
  padding-block: 6px;
}

.expediente-carga__miniatura {
  display: grid;
  flex: none;
  place-items: center;
  width: 36px;
  height: 36px;
  overflow: hidden;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 6px;
  background: rgb(var(--v-theme-surface-light));
}

.expediente-carga__miniatura img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.expediente-carga__acciones {
  justify-content: flex-end;
  padding-block: 8px;
}
</style>

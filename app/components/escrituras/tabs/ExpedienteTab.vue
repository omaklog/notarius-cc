<script setup lang="ts">
import NotariaModalHeader from '~/components/layout/NotariaModalHeader.vue'
import EscrituraTabHeader from '~/components/escrituras/EscrituraTabHeader.vue'
import { onMounted, reactive, ref, useId } from "vue";
import {
  useExpedienteDocumentos,
  type ExpedienteEscrituraVistaItem,
} from "~/composables/useExpedienteDocumentos";
import { useExpedientes } from "~/composables/useExpedientes";
import type { ExpedienteItemConsolidado } from "~/types/expedientes";
import { estructurarExpedienteParaZip } from "~/utils/zipExpediente";

import ExpedienteCargaArchivos from "~/components/expedientes/ExpedienteCargaArchivos.vue";
import ExpedienteDocumentosTable from "~/components/expedientes/ExpedienteDocumentosTable.vue";
import ExpedienteVisorModal from "~/components/expedientes/ExpedienteVisorModal.vue";

const props = defineProps<{
  escrituraId: string;
  escrituraNumero?: string | number;
}>();

const { listarExpedienteEscritura, obtenerUrlFirmada, retirarDocumentoEscritura } = useExpedienteDocumentos();
const { registrarDescarga } = useExpedientes();

const documentos = ref<ExpedienteEscrituraVistaItem[]>([]);
const seleccionadosIds = ref<string[]>([]);
const loading = ref(true);
const descargandoZip = ref(false);
const errorMsg = ref<string | null>(null);
const descargasEnCurso = reactive(new Set<string>());
const errorDescarga = ref<{ documentoId: string; mensaje: string } | null>(null);
let ultimaConsulta = 0;

const showVisorDialog = ref(false);
const docParaVisor = ref<ExpedienteItemConsolidado | null>(null);

const tituloEliminarId = useId();
const docParaEliminar = ref<ExpedienteItemConsolidado | null>(null);
const eliminando = ref(false);
const errorEliminar = ref<string | null>(null);

function pedirConfirmacion(doc: ExpedienteItemConsolidado): void {
  if (!doc.puede_eliminar) return;
  errorEliminar.value = null;
  docParaEliminar.value = doc;
}

function cancelarEliminacion(): void {
  if (!eliminando.value) docParaEliminar.value = null;
}

async function confirmarEliminacion(): Promise<void> {
  const doc = docParaEliminar.value;
  if (!doc || eliminando.value) return;

  eliminando.value = true;
  errorEliminar.value = null;
  try {
    await retirarDocumentoEscritura(doc.escritura_id, doc.documento_id);
    documentos.value = documentos.value.filter((archivo) => archivo.documento_id !== doc.documento_id);
    seleccionadosIds.value = seleccionadosIds.value.filter((id) => id !== doc.documento_id);
    docParaEliminar.value = null;
    await cargarExpediente();
  } catch (err) {
    errorEliminar.value = (err as { message?: string })?.message || "No se pudo eliminar el archivo.";
  } finally {
    eliminando.value = false;
  }
}

async function cargarExpediente(): Promise<void> {
  const consulta = ++ultimaConsulta;
  loading.value = true;
  errorMsg.value = null;

  try {
    const archivos = await listarExpedienteEscritura(props.escrituraId);
    if (consulta !== ultimaConsulta) return;
    documentos.value = archivos;
    const ids = new Set(archivos.map((doc) => doc.documento_id));
    seleccionadosIds.value = seleccionadosIds.value.filter((id) => ids.has(id));
  } catch (err: any) {
    if (consulta === ultimaConsulta) errorMsg.value = err.message || "No se pudo cargar el expediente.";
  } finally {
    if (consulta === ultimaConsulta) loading.value = false;
  }
}

onMounted(cargarExpediente);

function abrirVisor(doc: ExpedienteItemConsolidado): void {
  docParaVisor.value = doc;
  showVisorDialog.value = true;
}

function guardarArchivo(blob: Blob, nombre: string): void {
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombre;
  document.body.appendChild(enlace);
  try {
    enlace.click();
  } finally {
    enlace.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

async function descargarDocumento(doc: ExpedienteItemConsolidado): Promise<void> {
  if (descargasEnCurso.has(doc.documento_id)) return;
  descargasEnCurso.add(doc.documento_id);
  if (errorDescarga.value?.documentoId === doc.documento_id) errorDescarga.value = null;

  try {
    const url = await obtenerUrlFirmada(doc.archivo_path, 60);
    if (!url) throw new Error("Archivo sin URL");
    const respuesta = await fetch(url);
    if (!respuesta.ok) throw new Error(`Error de descarga (${respuesta.status})`);

    const archivo = await respuesta.blob();
    guardarArchivo(archivo, doc.archivo_nombre);
    await registrarDescarga(doc.escritura_id, "individual", [doc.documento_id], archivo.size);
  } catch {
    errorDescarga.value = {
      documentoId: doc.documento_id,
      mensaje: `No se pudo descargar «${doc.archivo_nombre}». Vuelve a intentarlo.`,
    };
  } finally {
    descargasEnCurso.delete(doc.documento_id);
  }
}

async function handleDescargarZip(): Promise<void> {
  const docsADescargar = seleccionadosIds.value.length > 0
    ? documentos.value.filter((d) => seleccionadosIds.value.includes(d.documento_id))
    : documentos.value;

  if (docsADescargar.length === 0) return;

  descargandoZip.value = true;
  try {
    const archivosConDatos = await Promise.all(
      docsADescargar.map(async (doc) => {
        const url = await obtenerUrlFirmada(doc.archivo_path, 60);
        const respuesta = await fetch(url);
        if (!respuesta.ok) throw new Error(`No se pudo descargar ${doc.archivo_nombre}.`);

        return {
          nombre: doc.archivo_nombre,
          categoria: doc.categoria,
          data: new Uint8Array(await respuesta.arrayBuffer()),
        };
      })
    );

    const zipBytes = estructurarExpedienteParaZip(archivosConDatos);

    const blob = new Blob([zipBytes as any], { type: "application/zip" });
    guardarArchivo(blob, `Expediente_Escritura_${props.escrituraNumero || props.escrituraId.slice(0, 8)}.zip`);

    // Registro de auditoría
    await registrarDescarga(
      props.escrituraId,
      "zip_seleccion",
      docsADescargar.map((d) => d.documento_id),
      zipBytes.length
    );
  } catch (err: any) {
    alert(`Error al generar paquete ZIP: ${err.message || "Error desconocido"}`);
  } finally {
    descargandoZip.value = false;
  }
}
</script>

<template>
  <div class="expediente-tab-container">
    <EscrituraTabHeader title="Expediente digital">
      <template v-if="documentos.length > 0" #actions>
        <v-btn
          class="expediente-zip"
          variant="outlined"
          prepend-icon="mdi-download-outline"
          :loading="descargandoZip"
          @click="handleDescargarZip"
        >
          {{ seleccionadosIds.length ? `Descargar ZIP (${seleccionadosIds.length})` : "Descargar ZIP" }}
        </v-btn>
      </template>
    </EscrituraTabHeader>

    <v-alert v-if="errorMsg" type="error" variant="tonal" density="compact" class="mb-4">
      {{ errorMsg }}
      <template #append>
        <v-btn variant="text" size="small" @click="cargarExpediente">Reintentar</v-btn>
      </template>
    </v-alert>

    <v-alert
      v-if="errorDescarga && !showVisorDialog"
      type="error"
      variant="tonal"
      density="compact"
      class="mb-4"
      closable
      @click:close="errorDescarga = null"
    >
      {{ errorDescarga.mensaje }}
    </v-alert>

    <ExpedienteCargaArchivos
      :key="escrituraId"
      :escritura-id="escrituraId"
      :vacio="!loading && !errorMsg && documentos.length === 0"
      @archivos-guardados="cargarExpediente"
    />

    <ExpedienteDocumentosTable
      v-if="documentos.length > 0"
      v-model="seleccionadosIds"
      :documentos="documentos"
      :descargas-en-curso="descargasEnCurso"
      @ver-documento="abrirVisor"
      @descargar-documento="descargarDocumento"
      @eliminar-documento="pedirConfirmacion"
    />

    <v-progress-linear
      v-else-if="loading"
      aria-label="Cargando archivos del expediente"
      color="primary"
      indeterminate
    />

    <v-dialog
      :model-value="!!docParaEliminar"
      :aria-labelledby="tituloEliminarId"
      :persistent="eliminando"
      max-width="420px"
      @update:model-value="!$event && cancelarEliminacion()"
    >
      <v-card class="expediente-eliminar">
        <NotariaModalHeader
          title="Eliminar archivo"
          :title-id="tituloEliminarId"
          closable
          close-label="Cerrar confirmación"
          :close-disabled="eliminando"
          @close="cancelarEliminacion"
        />
        <v-card-text class="px-5 py-4">
          <p class="expediente-eliminar__nombre font-weight-medium">{{ docParaEliminar?.archivo_nombre }}</p>
          <p class="mt-2 text-medium-emphasis">El archivo dejará de aparecer en este expediente.</p>
          <v-alert v-if="errorEliminar" type="error" density="compact" variant="tonal" class="mt-3">
            {{ errorEliminar }}
          </v-alert>
        </v-card-text>
        <v-card-actions class="px-5 pb-4 pt-0">
          <v-spacer />
          <v-btn variant="outlined" :disabled="eliminando" @click="cancelarEliminacion">Cancelar</v-btn>
          <v-btn color="error" variant="flat" :loading="eliminando" @click="confirmarEliminacion">
            {{ errorEliminar ? "Reintentar" : "Eliminar" }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <ExpedienteVisorModal
      v-model="showVisorDialog"
      :documento="docParaVisor"
      :descargando="docParaVisor ? descargasEnCurso.has(docParaVisor.documento_id) : false"
      :error-descarga="errorDescarga?.documentoId === docParaVisor?.documento_id ? errorDescarga?.mensaje : undefined"
      @descargar-documento="descargarDocumento"
    />
  </div>
</template>

<style scoped>
.expediente-zip.v-btn {
  height: 30px;
  padding-inline: 12px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  background: rgb(var(--v-theme-surface));
  color: #475569;
  font: 600 12px/16px var(--font-sans);
  letter-spacing: normal;
  text-transform: none;
}

.expediente-zip.v-btn:hover {
  border-color: rgb(27 58 95 / 40%);
  color: #1b3a5f;
}

.expediente-zip :deep(.v-btn__prepend) {
  margin-inline: 0 6px;
}

.expediente-zip :deep(.v-icon) {
  font-size: 14px;
}

.expediente-eliminar__nombre {
  overflow-wrap: anywhere;
}

.expediente-eliminar.v-card {
  border: 1px solid #e2e6ec;
  border-radius: 8px;
}

</style>

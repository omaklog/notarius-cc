<template>
  <section class="geo-colindancias" aria-label="Medidas y colindancias">
    <header class="geo-colindancias__header">
      <h3><v-icon icon="mdi-compass-outline" size="16" /> <span>Medidas y </span>colindancias</h3>
      <v-btn
        v-if="editable" variant="flat" color="primary" size="small" prepend-icon="mdi-plus" class="text-none geo-colindancias__agregar"
        aria-label="Agregar colindancia"
        @click="abrirEditor(null, $event)"
      ><span>Agregar colindancia</span><span aria-hidden="true">Agregar</span></v-btn>
    </header>

    <ul v-if="modelValue.length" class="geo-colindancias__lista" aria-label="Colindancias del predio">
      <li v-for="(item, indice) in visibles" :key="inicio + indice" class="geo-colindancias__fila">
        <div class="geo-colindancias__medida geo-colindancias__orientacion">
          <span>Orientación</span>
          <strong>{{ item.orientacion }}</strong>
        </div>
        <div class="geo-colindancias__medida">
          <span>Medida</span>
          <strong>{{ item.distancia_m == null ? 'Pendiente' : `${formatoMedida.format(item.distancia_m)} m` }}</strong>
        </div>
        <div v-if="editable" class="geo-colindancias__acciones">
          <v-btn
            icon="mdi-pencil-outline" size="x-small" variant="text" color="primary"
            :aria-label="`Editar colindancia ${inicio + indice + 1}`" title="Editar colindancia"
            @click="abrirEditor(inicio + indice, $event)"
          />
          <v-btn
            icon="mdi-trash-can-outline" size="x-small" variant="text" color="error"
            :aria-label="`Eliminar colindancia ${inicio + indice + 1}`" title="Eliminar colindancia"
            @click="notificarCambio(modelValue.filter((_, posicion) => posicion !== inicio + indice))"
          />
        </div>
        <div class="geo-colindancias__referencia" :title="item.colinda_con">
          <span>Colinda con</span>
          <strong>{{ item.colinda_con || 'Pendiente' }}</strong>
        </div>
      </li>
    </ul>
    <div v-else class="geo-colindancias__vacio text-caption">
      <p class="ma-0">No se han registrado colindancias para este predio.</p>
      <v-btn
        v-if="editable && coordenadasPoligono.length >= 3"
        variant="outlined" color="primary" size="small" prepend-icon="mdi-auto-fix" class="text-none mt-2"
        @click="generarDesdePoligono"
      >Generar desde polígono</v-btn>
    </div>

    <nav v-if="totalPaginas > 1" class="geo-colindancias__paginas" aria-label="Páginas de colindancias">
      <v-btn icon="mdi-chevron-left" size="x-small" variant="text" aria-label="Página anterior" :disabled="pagina === 0" @click="pagina--" />
      <span class="text-caption" aria-live="polite">{{ inicio + 1 }}–{{ inicio + visibles.length }} de {{ modelValue.length }}</span>
      <v-btn icon="mdi-chevron-right" size="x-small" variant="text" aria-label="Página siguiente" :disabled="pagina >= totalPaginas - 1" @click="pagina++" />
    </nav>

    <v-dialog v-model="editorAbierto" :aria-label="tituloEditor" max-width="440" class="geo-colindancia-dialogo" @after-leave="enfocarBotonEditor">
      <v-card>
        <form @submit.prevent="guardarColindancia">
          <NotariaModalHeader :title="tituloEditor" closable close-label="Cerrar modal" @close="editorAbierto = false" />
          <div class="geo-colindancia-dialogo__campos">
            <label>
              Orientación <span aria-hidden="true">*</span>
              <select v-model="borrador.orientacion" required>
                <option value="" disabled>Selecciona la orientación</option>
                <option v-for="orientacion in ORIENTACIONES" :key="orientacion" :value="orientacion">{{ orientacion }}</option>
              </select>
            </label>
            <label>
              Medida (m) <span aria-hidden="true">*</span>
              <input v-model="borrador.medida" type="number" min="0" step="any" placeholder="0.00" required />
            </label>
            <label class="geo-colindancia-dialogo__referencia">
              Colinda con <span aria-hidden="true">*</span>
              <textarea
                v-model="borrador.colindaCon" rows="2" placeholder="Ej. Av. Paseo de las Palmas o Lote 14"
                enterkeyhint="done" required @keydown.enter="guardarConEnter"
              />
            </label>
          </div>
          <footer class="geo-colindancia-dialogo__footer">
            <v-btn type="button" variant="outlined" size="small" class="text-none" @click="editorAbierto = false">Cancelar</v-btn>
            <v-btn type="submit" color="primary" variant="flat" size="small" class="text-none" :disabled="!puedeGuardar">Guardar colindancia</v-btn>
          </footer>
        </form>
      </v-card>
    </v-dialog>
  </section>
</template>

<script setup lang="ts">
import NotariaModalHeader from '~/components/layout/NotariaModalHeader.vue'
import { computed, ref, watch } from 'vue'
import type { ColindanciaItem, OrientacionColindancia } from '~/types/predios'
import { calcularDistanciaMetros, determinarOrientacionAproximada, obtenerLadosPoligono } from '~/utils/geometriaUtils'

const ORIENTACIONES: OrientacionColindancia[] = [
  'Norte',
  'Sur',
  'Este',
  'Oeste',
  'Oriente',
  'Poniente',
  'Noreste',
  'Noroeste',
  'Sureste',
  'Suroeste'
]

const props = withDefaults(
  defineProps<{
    modelValue?: ColindanciaItem[]
    coordenadasPoligono?: [number, number][]
    editable?: boolean
  }>(),
  {
    modelValue: () => [],
    coordenadasPoligono: () => [],
    editable: true
  }
)

const emit = defineEmits<{
  'update:modelValue': [val: ColindanciaItem[]]
  change: [val: ColindanciaItem[]]
}>()

const formatoMedida = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 2 })
const FILAS_POR_PAGINA = 4
const pagina = ref(0)
const totalPaginas = computed(() => Math.ceil(props.modelValue.length / FILAS_POR_PAGINA))
const inicio = computed(() => pagina.value * FILAS_POR_PAGINA)
const visibles = computed(() => props.modelValue.slice(inicio.value, inicio.value + FILAS_POR_PAGINA))

watch(totalPaginas, total => {
  pagina.value = Math.min(pagina.value, Math.max(0, total - 1))
})

const editorAbierto = ref(false)
const indiceEdicion = ref<number | null>(null)
const tituloEditor = computed(() => indiceEdicion.value === null ? 'Agregar colindancia' : 'Editar colindancia')
const borrador = ref<{ orientacion: OrientacionColindancia | ''; medida: string | number; colindaCon: string }>({
  orientacion: '', medida: '', colindaCon: '',
})
const puedeGuardar = computed(() => {
  const { orientacion, medida, colindaCon } = borrador.value
  return props.editable && orientacion && Number.isFinite(Number(medida)) && Number(medida) > 0 && colindaCon.trim()
})
let botonEditor: HTMLElement | null = null

function abrirEditor(indice: number | null, evento: MouseEvent) {
  const original = indice === null ? undefined : props.modelValue[indice]
  borrador.value = {
    orientacion: original?.orientacion ?? '',
    medida: original?.distancia_m ?? '',
    colindaCon: original?.colinda_con ?? '',
  }
  indiceEdicion.value = indice
  botonEditor = evento.currentTarget as HTMLElement | null
  editorAbierto.value = true
}

function enfocarBotonEditor() {
  botonEditor?.focus({ preventScroll: true })
  botonEditor = null
}

function notificarCambio(colindancias: ColindanciaItem[]) {
  emit('update:modelValue', colindancias)
  emit('change', colindancias)
}

function guardarConEnter(evento: KeyboardEvent) {
  if (evento.shiftKey || evento.isComposing) return

  evento.preventDefault()
  if (puedeGuardar.value) (evento.currentTarget as HTMLTextAreaElement).form?.requestSubmit()
}

function guardarColindancia() {
  const { orientacion, medida, colindaCon } = borrador.value
  if (!editorAbierto.value || !puedeGuardar.value || !orientacion) return

  const colindancias = [...props.modelValue]
  const indice = indiceEdicion.value ?? colindancias.length
  colindancias[indice] = {
    ...colindancias[indice],
    orientacion,
    distancia_m: Number(medida),
    colinda_con: colindaCon.trim(),
  }
  pagina.value = Math.floor(indice / FILAS_POR_PAGINA)
  editorAbierto.value = false
  notificarCambio(colindancias)
}

/**
 * Calcula automáticamente una colindancia por cada lado del polígono
 */
function generarDesdePoligono() {
  if (props.coordenadasPoligono.length < 3 || props.modelValue.length) return

  const generadas = obtenerLadosPoligono(props.coordenadasPoligono).map(([inicio, fin]) => ({
    orientacion: determinarOrientacionAproximada(inicio, fin),
    distancia_m: calcularDistanciaMetros(inicio, fin),
    colinda_con: '',
  }))

  pagina.value = 0
  notificarCambio(generadas)
}
</script>

<style scoped>
.geo-colindancias__header,
.geo-colindancias__acciones,
.geo-colindancias__paginas,
.geo-colindancia-dialogo__footer {
  display: flex;
  align-items: center;
  gap: 4px;
}

.geo-colindancias__header,
.geo-colindancias__paginas {
  justify-content: space-between;
}

.geo-colindancias__header {
  flex-wrap: wrap;
  margin-block-end: 6px;
}

.geo-colindancias__header h3 {
  margin: 0;
  color: rgb(var(--v-theme-primary));
  font-size: 0.875rem;
  font-weight: 600;
}

.geo-colindancias__agregar :deep(.v-btn__content > span[aria-hidden]) {
  display: none;
}

@media (max-width: 420px) {
  .geo-colindancias__agregar :deep(.v-btn__content > span:not([aria-hidden])) {
    display: none;
  }

  .geo-colindancias__agregar :deep(.v-btn__content > span[aria-hidden]) {
    display: inline;
  }
}

.geo-colindancias__lista {
  display: grid;
  gap: 5px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.geo-colindancias__fila {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto;
  align-items: center;
  gap: 2px 8px;
  min-height: 66px;
  padding: 4px 8px;
  border: 1px solid var(--color-border);
  border-radius: 6px;
  background: rgba(var(--v-theme-primary), 0.035);
  font-size: 0.75rem;
  line-height: 1.3;
}

.geo-colindancias__medida span,
.geo-colindancias__referencia span {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: 0.6875rem;
}

.geo-colindancias__medida span {
  display: block;
}

.geo-colindancias__referencia {
  grid-column: 1 / -1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.geo-colindancias__referencia span {
  margin-inline-end: 4px;
}

.geo-colindancias__referencia strong {
  font-weight: inherit;
}

@container geo-panel (max-height: 410px) {
  .geo-colindancias__header {
    flex-wrap: nowrap;
    margin-block-end: 4px;
  }

  .geo-colindancias__header h3 {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    text-transform: capitalize;
    white-space: nowrap;
  }

  .geo-colindancias__header h3 > span,
  .geo-colindancias__agregar :deep(.v-btn__content > span:not([aria-hidden])) {
    display: none;
  }

  .geo-colindancias__agregar :deep(.v-btn__content > span[aria-hidden]) {
    display: inline;
  }

  .geo-colindancias__agregar.v-btn {
    flex: none;
  }

  .geo-colindancias__paginas {
    margin-block-start: 2px;
  }

  .geo-colindancias__lista {
    gap: 3px;
  }

  .geo-colindancias__fila {
    grid-template-columns: minmax(0, 3.5rem) minmax(0, 3rem) minmax(0, 1fr) auto;
    grid-template-areas: 'orientacion medida referencia acciones';
    min-height: 30px;
    gap: 4px;
    padding: 1px 4px 1px 6px;
  }

  .geo-colindancias__medida {
    grid-area: medida;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .geo-colindancias__orientacion {
    grid-area: orientacion;
  }

  .geo-colindancias__referencia {
    grid-area: referencia;
  }

  .geo-colindancias__acciones {
    grid-area: acciones;
    gap: 0;
  }

  .geo-colindancias__medida span,
  .geo-colindancias__referencia span {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  .geo-colindancias__acciones .v-btn,
  .geo-colindancias__paginas .v-btn {
    width: 26px;
    height: 26px;
  }
}

.geo-colindancias__vacio {
  padding: 8px;
  border: 1px dashed var(--color-border);
  border-radius: 6px;
}

.geo-colindancia-dialogo__header,
.geo-colindancia-dialogo__footer {
  padding: 6px 14px;
  background: rgba(var(--v-theme-primary), 0.04);
}

.geo-colindancia-dialogo__footer {
  justify-content: flex-end;
  border-block-start: 1px solid var(--color-border);
}

.geo-colindancia-dialogo__campos {
  display: grid;
  gap: 10px;
  padding: 12px 14px;
}

.geo-colindancia-dialogo__campos label {
  min-width: 0;
  font-size: 0.8125rem;
  font-weight: 500;
}

.geo-colindancia-dialogo__campos label span {
  color: rgb(var(--v-theme-error));
}

.geo-colindancia-dialogo__campos :is(select, input, textarea) {
  display: block;
  width: 100%;
  min-height: 32px;
  margin-top: 3px;
  padding: 4px 8px;
  border: 1px solid var(--color-border);
  border-radius: 6px;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  font: inherit;
}

.geo-colindancia-dialogo__campos textarea {
  max-height: 60px;
  resize: none;
}

@media (max-height: 480px) {
  .geo-colindancia-dialogo__campos {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .geo-colindancia-dialogo__referencia {
    grid-column: 1 / -1;
  }
}
</style>

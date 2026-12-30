<template>
  <v-dialog
    :model-value="modelValue"
    max-width="640"
    persistent
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <v-card class="rounded-lg shadow-xl">
      <!-- Encabezado Modal -->
      <NotariaModalHeader
        title="Registrar Movimiento de Gestoría"
        icon="mdi-file-document-edit-outline"
        :description="tramiteNombre || dependencia?.nombre || 'Dependencia Oficial'"
        closable
        :close-disabled="guardando"
        @close="cerrar"
      />

      <v-card-text class="pa-6">
        <v-form ref="formRef" @submit.prevent="guardar">
          <!-- Selector de Paso exclusivo de la Dependencia -->
          <div class="mb-4">
            <label class="text-caption font-weight-bold text-grey-darken-2 d-block mb-1">
              Paso de Gestoría Oficial *
            </label>
            <v-select
              v-model="pasoSeleccionadoId"
              :items="pasosDisponibles"
              item-title="nombre"
              item-value="id"
              placeholder="Seleccionar paso de esta autoridad..."
              variant="outlined"
              density="comfortable"
              :prepend-inner-icon="pasoActualObj ? obtenerIconoPasoTramite(pasoActualObj.icono).value : undefined"
              :rules="[v => !!v || 'Debe seleccionar un paso']"
              :disabled="!!ordenRegistradaId"
            >
              <template #item="{ props: itemProps, item }">
                <v-list-item v-bind="itemProps" role="option" :prepend-icon="obtenerIconoPasoTramite(item.icono).value">
                  <template #append>
                    <div class="d-flex flex-wrap ga-1">
                      <v-chip v-if="item.genera_orden_pago" size="x-small" color="warning" variant="tonal">
                        Genera O.P.
                      </v-chip>
                      <v-chip v-if="item.concluye_tramite" size="x-small" color="success" variant="tonal">
                        Concluye trámite
                      </v-chip>
                    </div>
                  </template>
                </v-list-item>
              </template>
            </v-select>
            <p v-if="pasoActualObj?.concluye_tramite" class="text-caption text-success ma-0">
              Guardar este paso concluye el trámite.
            </p>
          </div>

          <div class="mb-3">
            <v-text-field
              v-model="fechaRegistro"
              type="date"
              label="Fecha del movimiento *"
              variant="outlined"
              density="comfortable"
              :rules="[v => !!v || 'Fecha requerida']"
            />
          </div>

          <!-- Notas u Observaciones -->
          <div class="mb-4">
            <label class="text-caption font-weight-bold text-grey-darken-2 d-block mb-1">
              Notas u Observaciones Notariales
            </label>
            <v-textarea
              v-model="notas"
              placeholder="Indica causas de rechazo, requisitos solventados o detalles de entrega."
              variant="outlined"
              rows="3"
              density="comfortable"
              counter="500"
              maxlength="500"
            />
          </div>

          <!-- Banner de Orden de Pago si el paso lo amerita -->
          <v-slide-y-transition>
            <div
              v-if="pasoActualObj?.genera_orden_pago"
              class="mb-4 pa-3 rounded-lg border bg-amber-lighten-5 border-amber-lighten-2 d-flex align-center justify-space-between"
            >
              <div class="d-flex align-center mr-3">
                <v-icon icon="mdi-cash-register" color="amber-darken-3" class="mr-2" size="24" />
                <div>
                  <div class="text-subtitle-2 font-weight-bold text-amber-darken-4">
                    Paso Financiero de Derechos Oficiales
                  </div>
                  <div class="text-caption text-amber-darken-3">
                    {{ ordenRegistradaId
                      ? 'La orden ya se guardó. Guarda el paso para vincularla.'
                      : 'Este paso permite generar una orden de pago de derechos.' }}
                  </div>
                </div>
              </div>
              <v-btn
                v-if="!ordenRegistradaId"
                type="button"
                color="amber-darken-3"
                variant="elevated"
                size="small"
                class="text-capitalize"
                prepend-icon="mdi-plus"
                :disabled="guardando"
                @click="dispararOrdenPago"
              >
                Generar O.P.
              </v-btn>
            </div>
          </v-slide-y-transition>
        </v-form>
        <v-alert v-if="errorGuardado" type="error" variant="tonal" class="mt-3">
          {{ errorGuardado }}
        </v-alert>
      </v-card-text>

      <v-divider />

      <v-card-actions class="pa-4 bg-grey-lighten-5 justify-end">
        <v-btn
          variant="text"
          color="grey-darken-1"
          class="text-capitalize px-4"
          :disabled="guardando"
          @click="cerrar"
        >
          Cancelar
        </v-btn>
        <v-btn
          color="primary"
          variant="elevated"
          class="text-capitalize px-5"
          prepend-icon="mdi-check"
          :loading="guardando"
          :disabled="!pasoSeleccionadoId"
          @click="guardar"
        >
          Guardar Paso
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
  <OrdenPagoFormModal
    v-model="mostrarOrdenPago"
    :escritura-id="escrituraId"
    :dependencias="dependenciasParaOrden"
    :dependencia-id-preseleccionada="dependenciasParaOrden[0]?.id"
    :concepto-preseleccionado="conceptoOrden"
    :guardar-operacion="guardarOrdenDelPaso"
  />
</template>

<script setup lang="ts">
import NotariaModalHeader from '~/components/layout/NotariaModalHeader.vue'
import { ref, computed, watch, onMounted } from 'vue'
import type { PasoTramite, HistorialPasoEscritura } from '~/types/tramites'
import type { OrdenPagoFormData } from '~/types/ordenesPago'
import { useTramites } from '~/composables/useTramites'
import { useOrdenesPago } from '~/composables/useOrdenesPago'
import { obtenerIconoPasoTramite } from '~/utils/iconosPasosTramite'
import OrdenPagoFormModal from '~/components/ordenesPago/OrdenPagoFormModal.vue'

const props = defineProps<{
  modelValue: boolean
  escrituraId: string
  tramiteId?: string
  tramiteNombre?: string
  dependencia?: {
    clave_numerica: number
    nombre: string
    sigla?: string
    id?: string | null
  } | null
  pasoPreseleccionado?: PasoTramite | null
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'guardado', paso: HistorialPasoEscritura): void
}>()

const { obtenerPasosPorDependencia, agregarPasoHistorial, cargarPasosCatalogo, pasosCatalogo, dependencias } = useTramites()
const { guardarOrden } = useOrdenesPago()

const formRef = ref<any>(null)
const pasoSeleccionadoId = ref<number | null>(null)
const fechaRegistro = ref<string>(new Date().toISOString().split('T')[0])
const notas = ref<string>('')
const guardando = ref<boolean>(false)
const errorGuardado = ref<string | null>(null)
const mostrarOrdenPago = ref(false)
const ordenRegistradaId = ref<string | null>(null)

onMounted(async () => {
  if (pasosCatalogo.value.length === 0) {
    await cargarPasosCatalogo().catch(() => {})
  }
})

// Pasos filtrados exclusivamente para la dependencia de esta tarjeta
const pasosDisponibles = computed<PasoTramite[]>(() => {
  if (!props.dependencia) return []
  return obtenerPasosPorDependencia(props.dependencia.clave_numerica)
})

const pasoActualObj = computed<PasoTramite | undefined>(() => {
  return pasosDisponibles.value.find((p) => p.id === pasoSeleccionadoId.value)
})

const dependenciasParaOrden = computed(() => {
  const id = obtenerDependenciaUuid()
  return dependencias.value.filter(dependencia => dependencia.id === id)
})

const conceptoOrden = computed(() =>
  `Pago de derechos: ${pasoActualObj.value?.nombre ?? ''} (${props.dependencia?.nombre ?? ''})`
)

watch(
  () => props.modelValue,
  async (val) => {
    if (val) {
      fechaRegistro.value = new Date().toISOString().split('T')[0]
      notas.value = ''
      errorGuardado.value = null
      ordenRegistradaId.value = null
      if (pasosCatalogo.value.length === 0) {
        await cargarPasosCatalogo().catch(() => {})
      }
      if (props.pasoPreseleccionado) {
        pasoSeleccionadoId.value = props.pasoPreseleccionado.id
      } else if (pasosDisponibles.value.length > 0) {
        pasoSeleccionadoId.value = pasosDisponibles.value[0].id
      } else {
        pasoSeleccionadoId.value = null
      }
    }
  },
  { immediate: true }
)

function cerrar() {
  emit('update:modelValue', false)
}

function obtenerDependenciaUuid(): string | null {
  if (props.dependencia?.id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(props.dependencia.id)) {
    return props.dependencia.id
  }
  const match = dependencias.value.find(
    (d) => d.clave_numerica === props.dependencia?.clave_numerica || d.nombre === props.dependencia?.nombre
  )
  if (match?.id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(match.id)) {
    return match.id
  }
  return null
}

async function dispararOrdenPago() {
  if (guardando.value || mostrarOrdenPago.value || !pasoActualObj.value?.genera_orden_pago) return
  errorGuardado.value = null
  const { valid } = await formRef.value.validate()
  if (!valid) return
  if (!dependenciasParaOrden.value.length) {
    errorGuardado.value = 'No se encontró la dependencia oficial para registrar la orden.'
    return
  }
  mostrarOrdenPago.value = true
}

async function registrarPaso(pasoId: number) {
  const paso = await agregarPasoHistorial({
    escritura_id: props.escrituraId,
    tramite_id: props.tramiteId,
    paso_id: pasoId,
    dependencia_clave: props.dependencia?.clave_numerica ?? 0,
    dependencia_id: obtenerDependenciaUuid(),
    notas: notas.value.trim() || null,
    fecha_registro: new Date(fechaRegistro.value).toISOString(),
    orden_pago_id: ordenRegistradaId.value
  })
  emit('guardado', paso)
  cerrar()
}

async function guardarOrdenDelPaso(datos: OrdenPagoFormData) {
  const pasoId = pasoSeleccionadoId.value
  if (!pasoId || datos.dependencia_id !== obtenerDependenciaUuid()) {
    throw new Error('Selecciona un paso y su dependencia antes de guardar la orden.')
  }
  const orden = await guardarOrden({ ...datos, tramite_id: props.tramiteId ?? null })
  ordenRegistradaId.value = orden.id
  try {
    await registrarPaso(pasoId)
  } catch {
    errorGuardado.value = 'La orden se guardó, pero no se pudo vincular al movimiento. Vuelve a guardar el paso.'
  }
}

async function guardar() {
  const pasoId = pasoSeleccionadoId.value
  if (!pasoId || guardando.value || mostrarOrdenPago.value) return
  guardando.value = true
  errorGuardado.value = null
  try {
    const { valid } = await formRef.value.validate()
    if (valid) await registrarPaso(pasoId)
  } catch (error: unknown) {
    errorGuardado.value = (error as { message?: string })?.message || 'No se pudo guardar el paso de gestoría.'
  } finally {
    guardando.value = false
  }
}
</script>

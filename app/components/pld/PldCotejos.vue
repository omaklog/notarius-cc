<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { usePldStore } from '~/stores/pld'
import { useAuthStore } from '~/stores/auth.store'
import PldComparecientesTable, { type ComparecienteItem } from '~/components/pld/PldComparecientesTable.vue'
import PldScreeningModal from '~/components/pld/PldScreeningModal.vue'
import PldPepApprovalModal from '~/components/pld/PldPepApprovalModal.vue'

const props = defineProps<{
  escrituraId: string
  responsableId: string | null
  comparecientes: ComparecienteItem[]
}>()

const emit = defineEmits<{
  'cambio-cumplimiento': []
  'restriccion-cumplimiento': []
  verificados: [total: number]
}>()

const pldStore = usePldStore()
const authStore = useAuthStore()
const esNotarioTitularOAdmin = computed(() => authStore.permisos.some(permiso =>
  permiso.modulo === 'pld' && permiso.accion === 'levantar_bloqueo'
  && (permiso.alcance === 'todas' || (permiso.alcance === 'propias' && !!props.responsableId && props.responsableId === authStore.profile?.id)),
))

// Modales
const showScreeningModal = ref(false)
const showPepModal = ref(false)
const selectedCompareciente = ref<ComparecienteItem | null>(null)

watch(() => pldStore.error, (error) => {
  if (error) emit('restriccion-cumplimiento')
})

// Abrir modal de screening
function abrirScreening(c: ComparecienteItem): void {
  selectedCompareciente.value = c
  showScreeningModal.value = true
}

// Abrir modal de aprobación PEP
function abrirPep(c: ComparecienteItem): void {
  selectedCompareciente.value = c
  showPepModal.value = true
}

// Handler post guardado en cualquiera de los modales
async function onActualizado(): Promise<void> {
  await pldStore.cargarConsultasEscritura(props.escrituraId)
  await pldStore.cargarDiligenciasPep(props.escrituraId)
  emit('cambio-cumplimiento')
}
</script>

<template>
  <div class="notaria-content--compliance">
    <v-alert v-if="pldStore.error" type="error" variant="tonal">{{ pldStore.error }}</v-alert>
    <PldComparecientesTable
      :escritura-id="escrituraId"
      :comparecientes="comparecientes"
      :es-notario-titular-o-admin="esNotarioTitularOAdmin"
      @abrir-screening="abrirScreening"
      @abrir-pep="abrirPep"
      @refrescar="emit('cambio-cumplimiento')"
      @verificados="emit('verificados', $event)"
    />

    <!-- Modales Auxiliares -->
    <PldScreeningModal
      v-if="selectedCompareciente"
      v-model="showScreeningModal"
      :escritura-id="escrituraId"
      :compareciente-id="selectedCompareciente.compareciente_id"
      :compareciente-nombre="selectedCompareciente.nombre"
      :compareciente-rfc="selectedCompareciente.rfc"
      :compareciente-rol="selectedCompareciente.rol"
      :compareciente-tipo-persona="selectedCompareciente.tipo_persona"
      @guardado="onActualizado"
    />

    <PldPepApprovalModal
      v-if="selectedCompareciente"
      v-model="showPepModal"
      :escritura-id="escrituraId"
      :compareciente-id="selectedCompareciente.compareciente_id"
      :compareciente-nombre="selectedCompareciente.nombre"
      :compareciente-rfc="selectedCompareciente.rfc"
      :es-notario-titular-o-admin="esNotarioTitularOAdmin"
      @guardado="onActualizado"
      @aprobado="onActualizado"
    />
  </div>
</template>

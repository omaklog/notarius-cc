<script setup lang="ts">
import EscrituraTabHeader from '~/components/escrituras/EscrituraTabHeader.vue'
import { onMounted, ref, watch } from 'vue'
import { usePldStore } from '~/stores/pld'
import { useAuthStore } from '~/stores/auth.store'
import PldSemaforoBanner from '~/components/pld/PldSemaforoBanner.vue'
import PldUmbralesCard from '~/components/pld/PldUmbralesCard.vue'

const props = defineProps<{
  escrituraId: string
  responsableId: string | null
  fechaCelebracion: string | null
  totalComparecientes: number | null
  verificados: number
}>()

const emit = defineEmits<{
  'ver-cotejos': []
  'cambio-cumplimiento': []
  'restriccion-cumplimiento': []
}>()

const pldStore = usePldStore()
const authStore = useAuthStore()

const loading = ref(true)
const montoOperacion = ref<number>(0)
const montoEfectivo = ref<number>(0)

function permiteAccion(accion: string): boolean {
  return authStore.permisos.some((permiso) =>
    permiso.modulo === 'pld' && permiso.accion === accion
    && (permiso.alcance === 'todas' || (permiso.alcance === 'propias' && Boolean(props.responsableId && props.responsableId === authStore.profile?.id))),
  )
}

async function cargarDatos(): Promise<void> {
  loading.value = true
  try {
    const evaluacion = await pldStore.cargarEvaluacionEscritura(props.escrituraId)

    if (evaluacion) {
      montoOperacion.value = Number(evaluacion.monto_operacion) || 0
      montoEfectivo.value = Number(evaluacion.monto_efectivo) || 0
    } else if (permiteAccion('crear') || permiteAccion('editar')) {
      // Si no existe evaluación, disparar cálculo inicial
      const nuevaEval = await pldStore.evaluarEscritura(props.escrituraId)
      if (nuevaEval) {
        montoOperacion.value = Number(nuevaEval.monto_operacion) || 0
        montoEfectivo.value = Number(nuevaEval.monto_efectivo) || 0
      }
    }
  } finally {
    loading.value = false
  }
}

onMounted(cargarDatos)

watch(() => props.escrituraId, () => {
  cargarDatos()
})

watch(() => pldStore.error, (error) => {
  if (error) emit('restriccion-cumplimiento')
})

async function onActualizado(): Promise<void> {
  if (permiteAccion('crear') || permiteAccion('editar')) {
    await pldStore.evaluarEscritura(props.escrituraId)
  }
  emit('cambio-cumplimiento')
}

// Descargar ficha resumen notarial
function descargarFicha(): void {
  window.print()
}
</script>

<template>
  <div class="notaria-content--compliance">
    <EscrituraTabHeader title="Cumplimiento PLD / UIF" description="Consulta el dictamen, los umbrales y el cotejo de comparecientes." />
    <div v-if="loading" class="py-12 text-center text-medium-emphasis">
      <v-progress-circular indeterminate color="primary" class="mb-2" />
      <div class="notaria-metric-label">Cargando expediente de cumplimiento PLD...</div>
    </div>

    <div v-else class="d-flex flex-column ga-4">
      <v-alert v-if="pldStore.error" type="error" variant="tonal">
        {{ pldStore.error }}
      </v-alert>

      <!-- 1. Banner Superior de Semáforo Global -->
      <PldSemaforoBanner
        :estatus-global="pldStore.evaluacionActual?.estatus_global || 'pendiente'"
        :motivos-bloqueo="pldStore.evaluacionActual?.motivos_bloqueo || []"
        :fecha-dictamen="pldStore.evaluacionActual?.evaluado_at"
        @descargar-ficha="descargarFicha"
      />

      <!-- 2. Tarjetas de Análisis de Umbrales y Restricción de Efectivo -->
      <PldUmbralesCard
        :escritura-id="escrituraId"
        :monto-operacion="montoOperacion"
        :monto-efectivo="montoEfectivo"
        :es-actividad-vulnerable="true"
        fraccion-art17=""
        :valor-uma="pldStore.evaluacionActual?.uma_valor_aplicado || 113.14"
        :fecha-celebracion="fechaCelebracion"
        @update:monto-efectivo="montoEfectivo = $event; onActualizado()"
        @guardado="onActualizado"
      />

      <v-card variant="outlined" class="escritura-tab-card pa-4 d-flex flex-wrap align-center justify-space-between ga-2">
        <span v-if="totalComparecientes != null && !pldStore.error">
          {{ verificados }} de {{ totalComparecientes }} comparecientes verificados
        </span>
        <v-btn variant="text" color="primary" @click="emit('ver-cotejos')">Ver cotejos en Comparecientes</v-btn>
      </v-card>

      <!-- 4. Banner Institucional de Conservación Legal -->
      <v-card variant="outlined" class="escritura-tab-card pa-4">
        <div class="d-flex align-start ga-2">
          <v-icon icon="mdi-scale-balance" color="primary" size="20" />
          <div class="notaria-lead">
            <strong>Marco de Fe Pública y Cumplimiento Normativo:</strong>
            Todas las consultas en listas de restricción, comprobantes y resoluciones de debida diligencia se integran al apéndice digital del instrumento y gozan de presunción de autenticidad bajo la Ley del Notariado y el Art. 18 de la LFPIORPI.
          </div>
        </div>
      </v-card>
    </div>
  </div>
</template>

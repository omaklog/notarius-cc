<script setup lang="ts">
import { vTablaDesplazable } from '~/directives/tablaDesplazable'
import { computed, onMounted, ref, watch } from 'vue'
import { usePldStore } from '~/stores/pld'
import { useSupabaseClient } from '#imports'
import type { PldResultadoConsulta } from '~/types/pld'

export interface ComparecienteItem {
  id: string
  compareciente_id: string
  nombre: string
  tipo_persona: 'fisica' | 'moral' | string
  rfc?: string | null
  rol: string
  porcentaje_participacion?: number | null
}

const props = withDefaults(
  defineProps<{
    escrituraId: string
    comparecientes: ComparecienteItem[]
    esNotarioTitularOAdmin?: boolean
  }>(),
  {
    esNotarioTitularOAdmin: false
  }
)

const emit = defineEmits<{
  'abrir-screening': [compareciente: ComparecienteItem]
  'abrir-pep': [compareciente: ComparecienteItem]
  verificados: [total: number]
  'refrescar': []
}>()

const pldStore = usePldStore()
const supabase = useSupabaseClient()

// Mapa de beneficiarios controladores por persona moral ID
const beneficiariosControladoresMap = ref<Record<string, any[]>>({})
const loadingBeneficiarios = ref(false)

async function cargarBeneficiariosControladores(): Promise<void> {
  const morales = props.comparecientes.filter(c => c.tipo_persona === 'moral')
  if (morales.length === 0) return

  loadingBeneficiarios.value = true
  try {
    const moralIds = morales.map(m => m.compareciente_id)
    const { data } = await supabase
      .from('compareciente_beneficiarios_controladores')
      .select('*')
      .in('persona_moral_id', moralIds)

    const mapa: Record<string, any[]> = {}
    for (const b of (data || [])) {
      if (!mapa[b.persona_moral_id]) {
        mapa[b.persona_moral_id] = []
      }
      mapa[b.persona_moral_id].push(b)
    }
    beneficiariosControladoresMap.value = mapa
  } catch (e) {
    // Si la tabla no existe o error, continuar
  } finally {
    loadingBeneficiarios.value = false
  }
}

onMounted(async () => {
  if (props.escrituraId) {
    await pldStore.cargarListasCatalogo()
    await pldStore.cargarConsultasEscritura(props.escrituraId)
    await pldStore.cargarDiligenciasPep(props.escrituraId)
    await cargarBeneficiariosControladores()
  }
})

watch(() => props.escrituraId, async (id) => {
  if (id) {
    await pldStore.cargarConsultasEscritura(id)
    await pldStore.cargarDiligenciasPep(id)
    await cargarBeneficiariosControladores()
  }
})

watch(() => props.comparecientes, () => {
  cargarBeneficiariosControladores()
}, { deep: true })

const listasCotejo = [
  { codigo: 'lpb_uif', etiqueta: 'LPB (UIF)' },
  { codigo: 'ofac_sdn', etiqueta: 'OFAC (SDN)' },
  { codigo: 'onu_consolidada', etiqueta: 'ONU' },
  { codigo: 'sat_69b', etiqueta: 'SAT 69-B' },
]

// Helper para obtener dictamen de una lista para un compareciente
function getResultadoLista(comparecienteId: string, listaCodigo: string): PldResultadoConsulta | 'pendiente' {
  const compConsultas = pldStore.consultasMap[comparecienteId]
  if (!compConsultas) return 'pendiente'
  if (compConsultas[listaCodigo]) return compConsultas[listaCodigo].resultado
  if (listaCodigo === 'onu_consolidada' && compConsultas['onu_cs']) return compConsultas['onu_cs'].resultado
  if (listaCodigo === 'onu_cs' && compConsultas['onu_consolidada']) return compConsultas['onu_consolidada'].resultado
  return 'pendiente'
}

// Helper para identificar resultado coincidencia
function isCoincidencia(res: string | null | undefined): boolean {
  return res === 'coincidencia_bloqueante' || res === 'coincidencia'
}

// Determinar el estatus global del compareciente
function getEstatusCompareciente(c: ComparecienteItem): {
  verificado: boolean
  label: string
  color: string
  icon: string
} {
  // 1. Revisar si hay coincidencia bloqueante
  const hayBloqueo = listasCotejo.some(({ codigo }) => isCoincidencia(getResultadoLista(c.compareciente_id, codigo)))
  if (hayBloqueo) {
    return {
      verificado: false,
      label: 'Bloqueado',
      color: 'error',
      icon: 'mdi-alert-octagon'
    }
  }

  // 2. Revisar si faltan consultas
  const faltanConsultas = listasCotejo.some(({ codigo }) => getResultadoLista(c.compareciente_id, codigo) === 'pendiente')
  if (faltanConsultas) {
    return {
      verificado: false,
      label: 'Pendiente',
      color: 'default',
      icon: 'mdi-clock-outline'
    }
  }

  // 3. Revisar condición PEP
  const diligencia = pldStore.diligenciasPepMap[c.compareciente_id]
  if (diligencia && (diligencia.condicion_pep === 'pep_directo' || diligencia.condicion_pep === 'pep_asimilado')) {
    if (diligencia.aprobado) {
      return {
        verificado: true,
        label: 'PEP Aprobado',
        color: 'primary',
        icon: 'mdi-shield-check'
      }
    } else {
      return {
        verificado: false,
        label: 'PEP Pendiente',
        color: 'warning',
        icon: 'mdi-alert-circle'
      }
    }
  }

  // 4. Todo completo y limpio
  return {
    verificado: true,
    label: 'Verificado',
    color: 'success',
    icon: 'mdi-check-circle'
  }
}

function presentarResultado(resultado: PldResultadoConsulta | 'pendiente') {
  if (resultado === 'limpio') return { etiqueta: 'Limpio', color: 'success' }
  if (resultado === 'falso_positivo') return { etiqueta: 'Homonimia', color: 'warning' }
  if (isCoincidencia(resultado)) return { etiqueta: 'Bloqueo', color: 'error' }
  return { etiqueta: 'Pendiente', color: 'default' }
}

const filasCotejo = computed(() => props.comparecientes.map((compareciente) => ({
  compareciente,
  estatus: getEstatusCompareciente(compareciente),
  resultados: listasCotejo.map(({ codigo }) => ({
    codigo,
    ...presentarResultado(getResultadoLista(compareciente.compareciente_id, codigo)),
  })),
})))

watch(filasCotejo, filas => {
  const ids = new Set(filas
    .filter(({ estatus }) => estatus.verificado)
    .map(({ compareciente }) => compareciente.compareciente_id))
  emit('verificados', ids.size)
}, { immediate: true })

function getIniciales(nombre: string): string {
  if (!nombre) return 'C'
  const partes = nombre.trim().split(/\s+/)
  if (partes.length >= 2) {
    return `${partes[0][0]}${partes[1][0]}`.toUpperCase()
  }
  return nombre.substring(0, 2).toUpperCase()
}

async function refrescar(): Promise<void> {
  await pldStore.cargarConsultasEscritura(props.escrituraId)
  await pldStore.cargarDiligenciasPep(props.escrituraId)
  await cargarBeneficiariosControladores()
  emit('refrescar')
}
</script>

<template>
  <v-card variant="outlined" class="notaria-table-card">
    <!-- Cabecera de la Sección -->
    <div class="pa-4 border-b d-flex flex-wrap align-center justify-space-between ga-3">
      <div>
        <div class="d-flex flex-wrap align-center ga-2">
          <h3 class="notaria-card-title notaria-weight-bold text-primary ma-0">
            Cotejo PLD de comparecientes
          </h3>
          <v-chip size="small" variant="tonal">
            {{ comparecientes.length }} comparecientes
          </v-chip>
        </div>
        <p class="notaria-lead mt-1 mb-0">
          Cotejo cruzado automatizado contra listas negras internacionales, SAT 69-B y padrón de Personas Políticamente Expuestas (PEP).
        </p>
      </div>

      <div class="d-flex align-center ga-2">
        <v-btn
          variant="outlined"
          color="primary"
          size="small"
          prepend-icon="mdi-refresh"
          class="text-none"
          @click="refrescar"
        >
          Re-ejecutar Cotejo
        </v-btn>
      </div>
    </div>

    <!-- Tabla Notarial -->
    <v-table
      v-tabla-desplazable="'Cotejo PLD de comparecientes'"
      density="comfortable"
      hover
      class="notaria-table pld-cotejos"
    >
        <thead>
          <tr>
            <th scope="col" class="text-left">Compareciente / Razón Social</th>
            <th scope="col" class="text-left">Estatus PLD</th>
            <th v-for="lista in listasCotejo" scope="col" :key="lista.codigo" class="text-center">{{ lista.etiqueta }}</th>
            <th scope="col" class="text-left">Condición PEP / Beneficiario</th>
            <th scope="col" class="text-right">Acciones</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="comparecientes.length === 0">
            <td colspan="8">
              <div class="escritura-tab-empty">
                <p>No hay comparecientes vinculados a esta escritura.</p>
              </div>
            </td>
          </tr>

          <tr
            v-for="{ compareciente: c, estatus, resultados } in filasCotejo"
            :key="c.id"
            :class="{ 'bg-surface-variant': pldStore.diligenciasPepMap[c.compareciente_id] }"
          >
            <!-- 1. Compareciente / Razón Social -->
            <td>
              <div class="flex items-start gap-3">
                <div
                  class="w-7 h-7 rounded-full flex items-center justify-center font-semibold text-xs shrink-0 mt-0.5 border"
                  :class="c.tipo_persona === 'moral' ? 'bg-surface-variant text-primary' : 'bg-surface-variant text-medium-emphasis'"
                >
                  <v-icon v-if="c.tipo_persona === 'moral'" icon="mdi-domain" size="14" />
                  <span v-else>{{ getIniciales(c.nombre) }}</span>
                </div>
                <div>
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="font-semibold text-high-emphasis text-xs">{{ c.nombre }}</span>
                    <span
                      v-if="pldStore.diligenciasPepMap[c.compareciente_id]"
                      class="px-1.5 py-0.2 rounded text-[10px] font-bold bg-surface-variant text-warning border font-mono"
                    >
                      PEP
                    </span>
                  </div>
                  <div class="text-[11px] font-mono text-medium-emphasis mt-0.5 flex items-center gap-1.5">
                    <span>RFC: <strong class="text-high-emphasis">{{ c.rfc || 'Sin RFC' }}</strong></span>
                    <span>•</span>
                    <span>{{ c.tipo_persona === 'moral' ? 'Persona Moral' : 'Persona Física' }}</span>
                  </div>
                  <div class="text-[10px] text-medium-emphasis mt-0.5">
                    Rol: <span class="font-semibold text-high-emphasis">{{ c.rol }}</span>
                    <span v-if="c.porcentaje_participacion"> ({{ c.porcentaje_participacion }}%)</span>
                  </div>
                </div>
              </div>
            </td>

            <td>
              <v-chip size="x-small" variant="tonal" :color="estatus.color" :prepend-icon="estatus.icon">
                {{ estatus.label }}
              </v-chip>
            </td>
            <td v-for="resultado in resultados" :key="resultado.codigo" class="text-center">
              <v-chip size="x-small" variant="tonal" :color="resultado.color">{{ resultado.etiqueta }}</v-chip>
            </td>

            <!-- 7. Condición PEP / Beneficiario Controlador -->
            <td>
              <!-- Caso Persona Moral: Beneficiario Controlador -->
              <div v-if="c.tipo_persona === 'moral'">
                <div v-if="beneficiariosControladoresMap[c.compareciente_id]?.length > 0" class="space-y-0.5">
                  <div class="text-[10px] uppercase font-mono text-medium-emphasis font-semibold">Beneficiario Controlador:</div>
                  <div class="font-medium text-high-emphasis flex items-center gap-1">
                    <v-icon icon="mdi-account-check" color="success" size="14" />
                    {{ beneficiariosControladoresMap[c.compareciente_id][0].nombres }} {{ beneficiariosControladoresMap[c.compareciente_id][0].primer_apellido }}
                  </div>
                  <div class="text-[10px] text-success font-mono">Acreditado al 100% de acciones</div>
                </div>
                <div v-else class="text-[11px] text-warning bg-surface-variant p-1.5 rounded border leading-tight">
                  <div class="font-semibold flex items-center gap-1">
                    <v-icon icon="mdi-alert" color="warning" size="13" />
                    Sin Beneficiario Controlador
                  </div>
                  <div class="text-[10px] text-medium-emphasis mt-0.5">CFF Art. 32-B Quáter</div>
                </div>
              </div>

              <!-- Caso Persona Física: PEP -->
              <div v-else>
                <div v-if="pldStore.diligenciasPepMap[c.compareciente_id]" class="space-y-1">
                  <div class="text-xs font-semibold text-warning flex items-center gap-1">
                    <v-icon icon="mdi-shield-account" color="warning" size="15" />
                    {{ pldStore.diligenciasPepMap[c.compareciente_id].condicion_pep === 'pep_directo' ? 'PEP Directo' : 'PEP Asimilado' }}
                  </div>
                  <div
                    v-if="pldStore.diligenciasPepMap[c.compareciente_id].aprobado"
                    class="text-[11px] text-high-emphasis bg-surface border rounded px-2 py-0.5 leading-tight"
                  >
                    Diligencia Reforzada Autorizada
                    <div class="text-[10px] text-medium-emphasis font-mono mt-0.5 flex items-center gap-1">
                      <v-icon icon="mdi-lock" color="success" size="12" />
                      Notario Titular
                    </div>
                  </div>
                  <div
                    v-else
                    class="text-[10px] text-warning bg-surface-variant rounded px-1.5 py-0.5 font-medium flex items-center gap-1"
                  >
                    <v-icon icon="mdi-clock-outline" size="12" />
                    Pendiente de Autorización
                  </div>
                </div>
                <div v-else class="text-medium-emphasis">
                  <div class="flex items-center gap-1.5">
                    <span class="w-2 h-2 rounded-full bg-slate-300"></span>
                    <span class="font-medium text-xs">No PEP</span>
                  </div>
                  <div class="text-[10px] text-medium-emphasis mt-0.5">Diligencia Ordinaria</div>
                </div>
              </div>
            </td>

            <!-- 8. Acciones -->
            <td class="text-right text-no-wrap">
              <div class="flex items-center justify-end gap-1.5">
                <v-btn
                  variant="outlined"
                  size="small"
                  density="comfortable"
                  color="primary"
                  class="text-xs font-medium"
                  prepend-icon="mdi-folder-open-outline"
                  @click="emit('abrir-screening', c)"
                >
                  Expediente PLD
                </v-btn>

                <v-btn
                  v-if="pldStore.diligenciasPepMap[c.compareciente_id] && !pldStore.diligenciasPepMap[c.compareciente_id].aprobado"
                  variant="flat"
                  size="small"
                  density="comfortable"
                  color="secondary"
                  class="text-xs font-medium"
                  prepend-icon="mdi-shield-check"
                  @click="emit('abrir-pep', c)"
                >
                  Autorizar PEP
                </v-btn>
              </div>
            </td>
          </tr>
        </tbody>
    </v-table>

    <!-- Pie de Tabla -->
    <div class="px-4 py-3 bg-surface-variant border-t d-flex flex-wrap align-center justify-space-between text-caption ga-2">
      <div class="d-flex align-center ga-2">
        <v-icon icon="mdi-database-check" color="success" size="15" />
        <span>Listas confrontadas con servidor de cotejo en tiempo real (Base de datos UIF / DOF / OFAC / ONU)</span>
      </div>
      <div class="font-mono text-caption">
        Conservación mínima de 10 años • LFPIORPI
      </div>
    </div>
  </v-card>
</template>

<style scoped>
.pld-cotejos :deep(th) {
  white-space: nowrap;
}
</style>

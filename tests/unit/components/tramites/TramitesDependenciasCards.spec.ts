import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import TramitesDependenciasCards from '~/components/tramites/TramitesDependenciasCards.vue'
import TramitePasoModal from '~/components/tramites/TramitePasoModal.vue'
import type { HistorialPasoEscritura, TramiteResumen } from '~/types/tramites'
import { createTestVuetify } from '../../test-utils'

const mocks = vi.hoisted(() => ({
  cargarHistorial: vi.fn(),
}))

vi.mock('~/composables/useTramites', () => ({
  useTramites: () => ({
    cargando: ref(false),
    pasosCatalogo: ref([{ id: 2, concluye_tramite: false }, { id: 3, concluye_tramite: true }]),
    dependencias: ref([{ id: 'dep-1', nombre: 'Catastro Estatal', clave_numerica: 1 }]),
    dependenciasCards: ref([{
      dependencia_id: 'dep-1',
      dependencia_clave: 1,
      dependencia_nombre: 'Catastro Estatal',
      movimientos_sin_tramite: 1,
    }]),
    cargarHistorialDependencia: mocks.cargarHistorial,
    obtenerPasosPorDependencia: () => [{ id: 2, nombre: 'Ingreso en Catastro' }],
  }),
}))

const base: TramiteResumen = {
  id: 'tra-1',
  escritura_id: 'esc-1',
  dependencia_id: 'dep-1',
  tipo_tramite_id: 'tipo-1',
  tipo_tramite_nombre: 'Avalúo',
  fase: 'previo',
  estado: 'solicitado',
  fecha_solicitud: '2026-12-12',
}

function movimiento(id: string, tramiteId: string | null, nombre: string): HistorialPasoEscritura {
  return {
    registro_id: id, tramite_id: tramiteId, escritura_id: 'esc-1', paso_id: 2,
    paso_nombre: nombre, paso_orden: 1, genera_orden_pago: false, dependencia_clave: 1,
    fecha_registro: '2026-12-12T17:00:00Z',
  }
}

describe('Lista de trámites por dependencia', () => {
  afterEach(() => vi.clearAllMocks())

  it('muestra una sola dependencia y su historial anterior aparte de los dos trámites', async () => {
    const registrados = [
      {
        ...movimiento('mov-4', 'tra-1', 'Rechazo del avalúo'),
        paso_id: 3,
        fecha_registro: '2026-12-13T17:00:00Z',
        paso_icono: 'mdi-pencil-outline'
      },
      movimiento('mov-1', 'tra-1', 'Ingreso del avalúo'),
      movimiento('mov-2', 'tra-2', 'Entrega de la cédula'),
      movimiento('mov-3', null, 'Movimiento anterior'),
    ]
    mocks.cargarHistorial.mockImplementation(async (_escritura, _clave, tramiteId) =>
      registrados.filter(paso => paso.tramite_id === tramiteId)
    )
    const wrapper = mount(TramitesDependenciasCards, {
      props: {
        escrituraId: 'esc-1',
        tramites: [base, { ...base, id: 'tra-2', tipo_tramite_nombre: 'Cédula' }],
        resumenMovimientos: { 'tra-1': { total: 2, ultimoPaso: 'Rechazo del avalúo', fecha: '2026-12-13' } },
      },
      global: { plugins: [createTestVuetify()] },
      slots: { default: '{{ params.tramite.tipo_tramite_nombre }}' },
    })

    expect(wrapper.findAll('.grupo-tramites')).toHaveLength(1)
    const filas = wrapper.findAll('.fila-tramite')
    expect(filas).toHaveLength(3)
    await filas[0]!.findAll('button').find(boton => boton.text() === 'Historial (2)')!.trigger('click')
    await flushPromises()
    const linea = filas[0]!.get('[aria-label="Movimientos del más reciente al más antiguo"]')
    const pasos = linea.findAll('li')
    expect(pasos).toHaveLength(2)
    expect(pasos[0]!.text()).toContain('Último movimiento')
    expect(pasos[0]!.text()).toContain('Rechazo del avalúo')
    expect(pasos[0]!.find('.mdi-pencil-outline').exists()).toBe(true)
    expect(pasos[0]!.find('.mdi-alert-circle-outline').exists()).toBe(false)
    expect(pasos[0]!.get('.historial-marcador').classes()).toEqual(expect.arrayContaining(['bg-success', 'v-avatar--variant-flat']))
    expect(pasos[0]!.get('.mdi-pencil-outline').classes()).toContain('text-white')
    expect(pasos[0]!.text()).toContain('Paso de cierre')
    expect(pasos[1]!.text()).toContain('Ingreso del avalúo')
    expect(pasos[1]!.text()).not.toContain('Último movimiento')
    expect(pasos[1]!.get('.historial-marcador').classes()).toContain('v-avatar--variant-tonal')
    expect(filas[0]!.text()).toContain('Ingreso del avalúo')
    expect(filas[0]!.text()).not.toContain('Entrega de la cédula')
    expect(filas[0]!.text()).not.toContain('Movimiento anterior')

    await filas[1]!.findAll('button').find(boton => boton.text() === 'Historial')!.trigger('click')
    await flushPromises()
    expect(filas[1]!.text()).toContain('Entrega de la cédula')
    await filas[2]!.get('button').trigger('click')
    await flushPromises()
    expect(filas[2]!.text()).toContain('Movimiento anterior')
    expect(filas[2]!.text()).not.toContain('Ingreso del avalúo')
    expect(mocks.cargarHistorial.mock.calls).toEqual([
      ['esc-1', 1, 'tra-1'], ['esc-1', 1, 'tra-2'], ['esc-1', 1, null]
    ])
    wrapper.unmount()
  })

  it('abre el formulario de pasos para el segundo trámite del mismo grupo', async () => {
    const wrapper = mount(TramitesDependenciasCards, {
      props: {
        escrituraId: 'esc-1',
        tramites: [base, { ...base, id: 'tra-2', tipo_tramite_nombre: 'Cédula' }],
      },
      global: { plugins: [createTestVuetify()], stubs: { TramitePasoModal: true } },
    })
    const fila = wrapper.findAll('.fila-tramite')[1]!
    await fila.findAll('button').find(boton => boton.text() === 'Agregar paso')!.trigger('click')

    expect(wrapper.getComponent(TramitePasoModal).props('tramiteId')).toBe('tra-2')
    expect(wrapper.getComponent(TramitePasoModal).props('tramiteNombre')).toBe('Cédula')
    wrapper.unmount()
  })

  it('conserva el historial anterior aunque no haya fichas de trámite', () => {
    const wrapper = mount(TramitesDependenciasCards, {
      props: { escrituraId: 'esc-1', tramites: [] },
      global: { plugins: [createTestVuetify()] },
    })
    expect(wrapper.text()).toContain('Movimientos sin trámite asignado')
    expect(wrapper.find('.grupos-tramites').exists()).toBe(true)
    wrapper.unmount()
  })
})

import { DOMWrapper, flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import TramitePasoModal from '~/components/tramites/TramitePasoModal.vue'
import { createTestVuetify } from '../../test-utils'

const { guardarOrden, agregarPasoHistorial } = vi.hoisted(() => ({
  guardarOrden: vi.fn(),
  agregarPasoHistorial: vi.fn(),
}))

const dependencia = {
  id: 'f263e170-6f87-479e-a74c-e8c2b1e1ea91',
  nombre: 'Catastro Estatal',
  clave_numerica: 1,
}
const pasoPago = { id: 3, nombre: 'O.P. CAT. EST.', genera_orden_pago: true }

vi.mock('~/composables/useTramites', () => ({
  useTramites: () => ({
    dependencias: ref([dependencia]),
    pasosCatalogo: ref([pasoPago]),
    obtenerPasosPorDependencia: () => [pasoPago],
    agregarPasoHistorial,
  }),
}))

vi.mock('~/composables/useOrdenesPago', () => ({
  useOrdenesPago: () => ({ guardarOrden }),
}))

function abrirMovimiento() {
  return mount(TramitePasoModal, {
    attachTo: document.body,
    props: { modelValue: true, escrituraId: 'esc-1', dependencia },
    global: { plugins: [createTestVuetify()] },
  })
}

function boton(texto: string) {
  const element = [...document.querySelectorAll('button')]
    .find(button => button.textContent?.trim() === texto)
  if (!element) throw new Error(`Botón no encontrado: ${texto}`)
  return new DOMWrapper(element)
}

async function guardarPago() {
  await boton('Generar O.P.').trigger('click')
  await flushPromises()
  const monto = document.querySelector<HTMLInputElement>('input[type="number"]')
  if (!monto) throw new Error('No se abrió la orden de pago')
  await new DOMWrapper(monto).setValue('250')
  await flushPromises()
  await boton('Guardar Orden').trigger('click')
  await flushPromises()
}

describe('TramitePasoModal', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
    guardarOrden.mockReset().mockResolvedValue({ id: 'orden-1' })
    agregarPasoHistorial.mockReset().mockResolvedValue({ registro_id: 'paso-1' })
  })

  it('guarda la orden y el movimiento sin pedir folio ni línea de captura', async () => {
    const wrapper = abrirMovimiento()
    await flushPromises()
    expect(document.querySelector('input[placeholder="Ej. VOL-4412 o ENT-2026"]')).toBeNull()
    await guardarPago()

    expect(guardarOrden).toHaveBeenCalledWith(expect.objectContaining({
      dependencia_id: dependencia.id,
      linea_captura: null,
      monto: 250,
    }))
    expect(agregarPasoHistorial).toHaveBeenCalledOnce()
    expect(agregarPasoHistorial).toHaveBeenCalledWith(expect.objectContaining({
      paso_id: pasoPago.id,
      orden_pago_id: 'orden-1',
    }))
    expect(agregarPasoHistorial.mock.calls[0]?.[0]).not.toHaveProperty('folio_volante')
    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
    wrapper.unmount()
  })

  it('conserva las notas y permite reintentar el vínculo sin duplicar la orden', async () => {
    agregarPasoHistorial.mockRejectedValueOnce(new Error('No se pudo registrar'))
    const wrapper = abrirMovimiento()
    await flushPromises()
    const notas = document.querySelector('textarea')
    if (!notas) throw new Error('No se encontró el campo de notas')
    await new DOMWrapper(notas).setValue('Ingreso a ventanilla')
    await guardarPago()

    expect(document.body.textContent).toContain('La orden se guardó, pero no se pudo vincular')
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()

    await boton('Guardar Paso').trigger('click')
    await flushPromises()

    expect(guardarOrden).toHaveBeenCalledOnce()
    expect(agregarPasoHistorial).toHaveBeenCalledTimes(2)
    expect(agregarPasoHistorial).toHaveBeenLastCalledWith(expect.objectContaining({
      notas: 'Ingreso a ventanilla',
      orden_pago_id: 'orden-1',
    }))
    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
    wrapper.unmount()
  })
})

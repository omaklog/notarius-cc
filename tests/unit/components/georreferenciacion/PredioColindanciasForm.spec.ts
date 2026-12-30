import { mount } from '@vue/test-utils'
import { describe, it, expect } from 'vitest'
import PredioColindanciasForm from '~/components/georreferenciacion/PredioColindanciasForm.vue'
import type { ColindanciaItem } from '~/types/predios'
import { createTestVuetify } from '../../test-utils'

describe('PredioColindanciasForm Component', () => {
  const vuetify = createTestVuetify()
  const dialogo = { props: ['modelValue'], template: '<div v-if="modelValue"><slot /></div>' }

  it('muestra mensaje cuando no hay colindancias registrados', () => {
    const wrapper = mount(PredioColindanciasForm, {
      props: {
        modelValue: [],
        editable: true
      },
      global: { plugins: [vuetify], stubs: { VDialog: dialogo } }
    })

    expect(wrapper.text()).toContain('No se han registrado colindancias')
  })

  it('guarda con Enter desde Colinda con cuando el formulario está completo', async () => {
    const wrapper = mount(PredioColindanciasForm, {
      props: {
        modelValue: [],
        editable: true
      },
      global: { plugins: [vuetify], stubs: { VDialog: dialogo } }
    })

    const btnAgregar = wrapper.findAll('button').find((b) => b.text().includes('Agregar colindancia'))
    expect(btnAgregar).toBeDefined()
    await btnAgregar!.trigger('click')

    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    await wrapper.get('select').setValue('Norte')
    await wrapper.get('input[type="number"]').setValue('12.5')
    const colindaCon = wrapper.get('textarea')
    await colindaCon.setValue('   ')
    await colindaCon.trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()

    await colindaCon.setValue('Calle Juárez')
    await colindaCon.trigger('keydown', { key: 'Enter', shiftKey: true })
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    await colindaCon.trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('update:modelValue')?.[0]?.[0]).toEqual([
      { orientacion: 'Norte', distancia_m: 12.5, colinda_con: 'Calle Juárez' },
    ])
  })

  it('calcula y genera colindancias a partir de las coordenadas del polígono', async () => {
    // Polígono de 4 esquinas en CDMX
    const coords: [number, number][] = [
      [-99.1332, 19.4326],
      [-99.1330, 19.4326],
      [-99.1330, 19.4328],
      [-99.1330, 19.4328],
      [-99.1332, 19.4328],
      [-99.1332, 19.4326]
    ]

    const wrapper = mount(PredioColindanciasForm, {
      props: {
        modelValue: [],
        coordenadasPoligono: coords,
        editable: true
      },
      global: { plugins: [vuetify] }
    })

    const btnGenerar = wrapper.findAll('button').find((b) => b.text().includes('Generar desde polígono'))
    expect(btnGenerar).toBeDefined()
    await btnGenerar!.trigger('click')

    expect(wrapper.emitted('update:modelValue')).toBeTruthy()
    const emitted = wrapper.emitted('update:modelValue')![0][0] as any[]
    expect(emitted).toHaveLength(4)
    expect(emitted[0].distancia_m).toBeGreaterThan(0)
  })

  it('pagina de cuatro en cuatro y aplica las acciones a la colindancia de la página activa', async () => {
    const colindancias: ColindanciaItem[] = [
      { orientacion: 'Norte', distancia_m: 20, colinda_con: 'Lote Norte' },
      { orientacion: 'Sur', distancia_m: 30, colinda_con: 'Lote Sur' },
      { orientacion: 'Este', distancia_m: 18, colinda_con: 'Lote Este' },
      { orientacion: 'Oeste', distancia_m: 24, colinda_con: 'Lote Oeste' },
      { orientacion: 'Noreste', distancia_m: 12, colinda_con: 'Lote Noreste' },
    ]
    const wrapper = mount(PredioColindanciasForm, {
      props: { modelValue: colindancias },
      global: { plugins: [vuetify], stubs: { VDialog: dialogo } }
    })

    expect(wrapper.findAll('li')).toHaveLength(4)
    expect(wrapper.get('nav').text()).toContain('1–4 de 5')
    await wrapper.get('button[aria-label="Página siguiente"]').trigger('click')
    expect(wrapper.get('nav').text()).toContain('5–5 de 5')
    expect(wrapper.get('li').text()).toContain('Lote Noreste')
    await wrapper.get('button[aria-label="Editar colindancia 5"]').trigger('click')
    await wrapper.get('textarea').setValue('Lote Noreste actualizado')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('update:modelValue')?.[0]?.[0]).toMatchObject([
      ...colindancias.slice(0, 4), { colinda_con: 'Lote Noreste actualizado' },
    ])
    await wrapper.get('button[aria-label="Eliminar colindancia 5"]').trigger('click')
    const restantes = wrapper.emitted('update:modelValue')?.[1]?.[0]
    expect(restantes).toEqual(colindancias.slice(0, 4))
    await wrapper.setProps({ modelValue: restantes as ColindanciaItem[] })
    expect(wrapper.findAll('li')).toHaveLength(4)
    expect(wrapper.find('nav').exists()).toBe(false)
  })
})

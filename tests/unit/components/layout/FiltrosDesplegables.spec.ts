import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import FiltrosDesplegables from '~/components/layout/FiltrosDesplegables.vue'
import { createTestVuetify } from '../../test-utils'

describe('FiltrosDesplegables', () => {
  it('mantiene montados los campos al cerrar y vincula el botón con el panel', async () => {
    const wrapper = mount(FiltrosDesplegables, {
      slots: { default: '<input aria-label="Filtro de prueba" />' },
      global: { plugins: [createTestVuetify()] },
    })
    const boton = wrapper.get('button[aria-controls]')
    const panel = wrapper.get(`[id="${boton.attributes('aria-controls')}"]`)
    const filtro = panel.get('input')

    expect(boton.attributes('aria-expanded')).toBe('false')
    expect(panel.classes()).toEqual(expect.arrayContaining(['d-none', 'd-lg-block']))

    await boton.trigger('click')
    expect(boton.attributes('aria-expanded')).toBe('true')
    expect(panel.classes()).not.toContain('d-none')
    await filtro.setValue('Registro Público')

    await boton.trigger('click')
    expect(boton.attributes('aria-expanded')).toBe('false')
    expect(panel.classes()).toContain('d-none')
    await boton.trigger('click')

    expect(panel.get('input').element).toBe(filtro.element)
    expect(filtro.element.value).toBe('Registro Público')
    wrapper.unmount()
  })
})

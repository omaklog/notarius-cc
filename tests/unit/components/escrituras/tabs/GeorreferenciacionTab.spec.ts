import { mount, flushPromises } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import GeorreferenciacionTab from '~/components/escrituras/tabs/GeorreferenciacionTab.vue'
import PredioMapaLeaflet from '~/components/georreferenciacion/PredioMapaLeaflet.vue'
import PredioColindanciasForm from '~/components/georreferenciacion/PredioColindanciasForm.vue'
import { createTestVuetify } from '../../../test-utils'

const mockPrediosData = [
  {
    id: 'pred-1',
    escritura_id: 'esc-123',
    etiqueta: 'Predio Principal',
    descripcion: 'Casa habitación de dos niveles',
    superficie_terreno_m2: 350.5,
    superficie_declarada_m2: 350.0,
    geometria: {
      type: 'Polygon',
      coordinates: [
        [
          [-99.1332, 19.4326],
          [-99.133, 19.4326],
          [-99.133, 19.4328],
          [-99.1332, 19.4328],
          [-99.1332, 19.4326]
        ]
      ]
    },
    centroide: {
      type: 'Point',
      coordinates: [-99.1331, 19.4327]
    },
    colindancias: [
      { orientacion: 'Norte', distancia_m: 20, colinda_con: 'Calle Juárez' },
      { orientacion: 'Sur', distancia_m: 20, colinda_con: 'Lote 2' },
      { orientacion: 'Este', distancia_m: 18, colinda_con: 'Lote 3' },
      { orientacion: 'Oeste', distancia_m: 18, colinda_con: 'Lote 4' }
    ],
    foto_fachada_url: 'https://storage.example.com/fachada1.jpg',
    foto_fachada_storage_path: 'escrituras/esc-123/fachada1.jpg',
    created_at: '2026-09-17T10:00:00Z',
    updated_at: '2026-09-17T10:00:00Z'
  },
  {
    id: 'pred-2',
    escritura_id: 'esc-123',
    etiqueta: 'Lote B (Subdivisión)',
    descripcion: 'Fracción segregada para acceso',
    superficie_terreno_m2: 120.0,
    superficie_declarada_m2: 120.0,
    geometria: {
      type: 'Polygon',
      coordinates: [
        [
          [-99.1335, 19.4326],
          [-99.1333, 19.4326],
          [-99.1333, 19.4328],
          [-99.1335, 19.4328],
          [-99.1335, 19.4326]
        ]
      ]
    },
    centroide: null,
    colindancias: [],
    foto_fachada_url: null,
    foto_fachada_storage_path: null,
    created_at: '2026-09-17T10:05:00Z',
    updated_at: '2026-09-17T10:05:00Z'
  }
]

const mockFrom = vi.fn()
const mockStorageFrom = vi.fn()
const mockCapturarMapa = vi.fn().mockResolvedValue('data:image/jpeg;base64,croquis')

vi.mock('~/composables/useConfiguracionNotarial', () => ({
  useConfiguracionNotarial: () => ({
    cargarConfiguracion: async () => ({ numero_notaria: 128, entidad_federativa: 'Oaxaca' }),
    titularCompleto: { value: 'Lic. Helena García' },
  }),
}))

vi.mock('#imports', () => ({
  useSupabaseClient: () => ({
    from: mockFrom,
    storage: {
      from: mockStorageFrom
    }
  })
}))

describe('GeorreferenciacionTab.vue', () => {
  let vuetify: ReturnType<typeof createTestVuetify>

  beforeEach(() => {
    vuetify = createTestVuetify()
    vi.clearAllMocks()

    mockFrom.mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          order: vi.fn().mockResolvedValue({ data: mockPrediosData, error: null }),
          maybeSingle: vi.fn().mockResolvedValue({
            data: {
              instrumento: 1234,
              anio: 2026,
              volumen: 1,
              fecha_celebracion: '2026-09-17',
              objeto: 'Compraventa',
              actos_juridicos: { nombre: 'Compraventa de Inmueble' }
            },
            error: null
          }),
          single: vi.fn().mockResolvedValue({
            data: {
              instrumento: 1234,
              anio: 2026,
              volumen: 1,
              fecha_celebracion: '2026-09-17',
              objeto: 'Compraventa',
              actos_juridicos: { nombre: 'Compraventa de Inmueble' }
            },
            error: null
          }),
          limit: vi.fn().mockResolvedValue({
            data: [
              {
                compareciente_id: 'comp-1',
                comparecientes: {
                  id: 'comp-1',
                  nombre: 'Juan Pérez García',
                  email: 'juan@notaria.com',
                  telefono: '5512345678'
                }
              }
            ],
            error: null
          })
        })
      }),
      insert: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({
            data: { ...mockPrediosData[0], id: 'pred-new' },
            error: null
          })
        })
      }),
      update: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({
              data: mockPrediosData[0],
              error: null
            })
          })
        })
      }),
      delete: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ error: null })
      })
    })
  })

  it('muestra banner de éxito de protocolización cuando existen predios con geometría válida', async () => {
    const wrapper = mount(GeorreferenciacionTab, {
      props: {
        escrituraId: 'esc-123'
      },
      global: {
        plugins: [vuetify],
        stubs: {
          ClientOnly: { template: '<div><slot /></div>' },
          PredioMapaLeaflet: {
            template: '<div class="stub-mapa" />',
            props: ['modelValue', 'predios', 'predioActivoId', 'editable']
          }
        }
      }
    })

    await flushPromises()

    expect(wrapper.text()).toContain('Requisito de Protocolización Cumplido')
    expect(wrapper.text()).toContain('2 predios registrados')
    expect(wrapper.text()).toContain('Predio Principal')
    expect(wrapper.text()).toContain('Lote B (Subdivisión)')
  })

  it('muestra advertencia cuando no hay predios delimitados', async () => {
    mockFrom.mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          order: vi.fn().mockResolvedValue({ data: [], error: null }),
          maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null })
        })
      })
    })

    const wrapper = mount(GeorreferenciacionTab, {
      props: {
        escrituraId: 'esc-123'
      },
      global: {
        plugins: [vuetify],
        stubs: {
          ClientOnly: { template: '<div><slot /></div>' },
          PredioMapaLeaflet: {
            template: '<div class="stub-mapa" />',
            props: ['modelValue', 'predios', 'predioActivoId', 'editable']
          }
        }
      }
    })

    await flushPromises()

    expect(wrapper.text()).toContain('Delimita un predio para protocolizar')
    expect(wrapper.text()).toContain('Pendiente de Delimitar')
  })

  it('permite cambiar entre lotes seleccionados mediante los chips', async () => {
    const wrapper = mount(GeorreferenciacionTab, {
      props: {
        escrituraId: 'esc-123'
      },
      global: {
        plugins: [vuetify],
        stubs: {
          ClientOnly: { template: '<div><slot /></div>' },
          PredioMapaLeaflet: {
            template: '<div class="stub-mapa" />',
            props: ['modelValue', 'predios', 'predioActivoId', 'editable']
          }
        }
      }
    })

    await flushPromises()

    const chipLoteB = wrapper.findAll('button.v-chip').find((c) => c.text().includes('Lote B'))
    expect(chipLoteB).toBeDefined()

    await chipLoteB!.trigger('click')
    await flushPromises()

    expect(chipLoteB!.attributes('aria-pressed')).toBe('true')
    const mapa = wrapper.getComponent(PredioMapaLeaflet)
    expect(mapa.props('predioActivoId')).toBe('pred-2')
    expect(mapa.props('modelValue')).toEqual(mockPrediosData[1]!.geometria.coordinates[0])
  })

  it('guarda el predio activo y emite status-change y cambio-cumplimiento', async () => {
    const wrapper = mount(GeorreferenciacionTab, {
      props: {
        escrituraId: 'esc-123'
      },
      global: {
        plugins: [vuetify],
        stubs: {
          ClientOnly: { template: '<div><slot /></div>' },
          PredioMapaLeaflet: {
            template: '<div class="stub-mapa" />',
            props: ['modelValue', 'predios', 'predioActivoId', 'editable']
          }
        }
      }
    })

    await flushPromises()

    const btnGuardar = wrapper.findAll('button').find((b) => b.text().includes('Guardar Predio'))
    expect(btnGuardar).toBeDefined()

    await btnGuardar!.trigger('click')
    await flushPromises()

    expect(wrapper.emitted('status-change')).toBeTruthy()
    expect(wrapper.emitted('cambio-cumplimiento')).toBeTruthy()
  })

  it.each([false, true])('advierte la diferencia antes de guardar y permite confirmar (pantalla completa: %s)', async (isFullscreen) => {
    const wrapper = mount(GeorreferenciacionTab, {
      props: { escrituraId: 'esc-123', isFullscreen },
      global: {
        plugins: [vuetify],
        stubs: {
          ClientOnly: { template: '<div><slot /></div>' },
          PredioMapaLeaflet: { template: '<div><slot name="overlay" /></div>' },
          VDialog: { props: ['modelValue'], template: '<div v-if="modelValue"><slot /></div>' },
        },
      },
    })
    await flushPromises()
    const colindancias = wrapper.getComponent(PredioColindanciasForm)
    colindancias.vm.$emit('change', mockPrediosData[0]!.colindancias.slice(0, 3))
    await wrapper.vm.$nextTick()
    const boton = (texto: string) => wrapper.findAll('button').find(item => item.text() === texto)!
    const update = mockFrom.mock.results[0]!.value.update

    await boton('Guardar Predio').trigger('click')
    expect(wrapper.text()).toContain('El polígono tiene 4 lados y en la lista hay 3 colindancias.')
    expect(update).not.toHaveBeenCalled()
    await boton('Revisar colindancias').trigger('click')
    expect(wrapper.text()).not.toContain('Guardar de todos modos')
    expect(update).not.toHaveBeenCalled()

    await boton('Guardar Predio').trigger('click')
    await boton('Guardar de todos modos').trigger('click')
    await flushPromises()
    expect(update).toHaveBeenCalledTimes(1)
    expect(wrapper.emitted('status-change')).toBeTruthy()
  })

  it.each([false, true])('bloquea el guardado si falta el polígono o las colindancias (pantalla completa: %s)', async (isFullscreen) => {
    const wrapper = mount(GeorreferenciacionTab, {
      props: { escrituraId: 'esc-123', isFullscreen },
      global: {
        plugins: [vuetify],
        stubs: {
          ClientOnly: { template: '<div><slot /></div>' },
          PredioMapaLeaflet: { template: '<div><slot name="overlay" /></div>' },
        },
      },
    })
    await flushPromises()

    const btnGuardar = () => wrapper.findAll('button').find(button => button.text() === 'Guardar Predio')!
    expect(btnGuardar().element.disabled).toBe(false)

    const mapa = wrapper.getComponent(PredioMapaLeaflet)
    mapa.vm.$emit('change', [])
    await wrapper.vm.$nextTick()
    expect(btnGuardar().element.disabled).toBe(true)
    expect(wrapper.text()).toContain('Dibuja y cierra el polígono del predio')

    mapa.vm.$emit('change', mockPrediosData[0]!.geometria.coordinates[0])
    const colindancias = wrapper.getComponent(PredioColindanciasForm)
    colindancias.vm.$emit('change', [
      ...mockPrediosData[0]!.colindancias.slice(0, 2),
      { orientacion: 'Este', distancia_m: 18, colinda_con: '  ' },
    ])
    await wrapper.vm.$nextTick()
    expect(btnGuardar().element.disabled).toBe(true)
    expect(wrapper.text()).toContain('en al menos 3 colindancias')

    colindancias.vm.$emit('change', mockPrediosData[0]!.colindancias)
    await wrapper.vm.$nextTick()
    expect(btnGuardar().element.disabled).toBe(false)
  })

  it('comparte las pestañas y el borrador al alternar con pantalla completa', async () => {
    const wrapper = mount(GeorreferenciacionTab, {
      props: {
        escrituraId: 'esc-123',
        instrumento: 100,
        isFullscreen: false
      },
      global: {
        plugins: [vuetify],
        stubs: {
          ClientOnly: { template: '<div><slot /></div>' },
          PredioMapaLeaflet: {
            template: '<div class="stub-mapa"><slot name="overlay" /></div>',
            props: ['modelValue', 'predios', 'predioActivoId', 'editable']
          }
        }
      }
    })

    await flushPromises()
    const panel = wrapper.get('.geo-details-panel')
    const accionesNormal = panel.get('[aria-label="Acciones del predio"]')
    expect(accionesNormal.text()).toContain('Guardar Predio')
    expect(accionesNormal.text()).not.toContain('Cédula PDF')
    const encabezadoPredio = panel.get('.geo-details-panel__header')
    const accionesCabecera = encabezadoPredio.findAll('button')
    expect(accionesCabecera.map(boton => boton.attributes('aria-label'))).toEqual(['Cédula PDF', 'Eliminar Lote'])
    for (const boton of accionesCabecera) expect(boton.classes()).toContain('v-btn--variant-outlined')
    expect(wrapper.get('.geo-titulo button[aria-label="Citar para Ubicación"]').classes()).toContain('v-btn--variant-outlined')
    expect(panel.text()).toContain('Superficie calculada del polígono')
    const pestana = (texto: string) => panel.findAll('[role="tab"]').find(item => item.text() === texto)!
    const seccion = (texto: string) => panel.get(`[id="${pestana(texto).attributes('aria-controls')}"]`)
    expect(seccion('Datos').element.style.display).not.toBe('none')
    expect(seccion('Colindancias').element.style.display).toBe('none')
    expect(seccion('Fachada').element.style.display).toBe('none')

    const referencia = seccion('Datos').get('textarea')
    await referencia.setValue('Borrador de la descripción del predio')
    await pestana('Colindancias').trigger('click')
    expect(seccion('Datos').element.style.display).toBe('none')
    expect(seccion('Colindancias').element.style.display).not.toBe('none')

    await wrapper.get('button[aria-label="Pantalla completa"]').trigger('click')
    expect(wrapper.emitted('abrir-fullscreen')).toBeTruthy()
    expect(wrapper.emitted('toggle-fullscreen')).toBeTruthy()

    const mapa = wrapper.get('.stub-mapa').element
    await wrapper.setProps({ isFullscreen: true })

    const pie = wrapper.get('footer')
    const detalles = pie.get('button[aria-controls]')
    expect(detalles.attributes('aria-controls')).toBe(panel.attributes('id'))
    expect(pestana('Colindancias').attributes('aria-selected')).toBe('true')

    expect(pie.text()).toContain('Guardar Predio')
    expect(detalles.text()).toBe('Editar datos del predio')
    expect(detalles.element.style.visibility).toBe('hidden')
    expect(panel.attributes('hidden')).toBeUndefined()
    expect(mapa.contains(panel.element)).toBe(true)
    expect(wrapper.get('.stub-mapa').element).toBe(mapa)
    expect(wrapper.find('button[aria-label="Cédula PDF"]').exists()).toBe(false)
    expect(wrapper.find('button[aria-label="Citar para Ubicación"]').exists()).toBe(false)

    const barraCompleta = wrapper.get('.geo-screen-header')
    expect(barraCompleta.text()).toContain('Instrumento 100')
    expect(barraCompleta.get('select[aria-label="Lote"]').element.value).toBe('pred-1')
    expect(barraCompleta.get('button[aria-label="Agregar lote"]').isVisible()).toBe(true)
    expect(wrapper.find('button[aria-label="Eliminar Lote"]').exists()).toBe(false)

    wrapper.getComponent(PredioMapaLeaflet).vm.$emit('inicio-dibujo')
    await wrapper.vm.$nextTick()
    expect(detalles.attributes('aria-expanded')).toBe('false')
    expect(detalles.element.style.visibility).toBe('')
    expect(panel.attributes('hidden')).toBeDefined()
    wrapper.getComponent(PredioMapaLeaflet).vm.$emit('cancelar-dibujo')
    await wrapper.vm.$nextTick()
    expect(detalles.element.style.visibility).toBe('hidden')
    expect(panel.attributes('hidden')).toBeUndefined()

    await panel.get('button[aria-label="Cerrar datos del predio"]').trigger('click')
    expect(detalles.attributes('aria-expanded')).toBe('false')
    expect(detalles.element.style.visibility).toBe('')
    expect(panel.attributes('hidden')).toBeDefined()

    await detalles.trigger('click')
    expect(detalles.element.style.visibility).toBe('hidden')
    expect(panel.attributes('hidden')).toBeUndefined()

    await pestana('Fachada').trigger('click')
    await barraCompleta.get('button[aria-label="Cerrar pantalla completa"]').trigger('click')
    expect(wrapper.emitted('cerrar-fullscreen')).toHaveLength(1)
    await wrapper.setProps({ isFullscreen: false })
    expect(wrapper.find('footer').exists()).toBe(false)
    expect(panel.attributes('hidden')).toBeUndefined()
    expect(wrapper.get('.stub-mapa').element).toBe(mapa)
    expect(pestana('Fachada').attributes('aria-selected')).toBe('true')
    expect(panel.get('.geo-details-panel__header button[aria-label="Cédula PDF"]').exists()).toBe(true)
    expect(panel.get('.geo-details-panel__header button[aria-label="Eliminar Lote"]').exists()).toBe(true)
    expect(wrapper.findAll('button[aria-label="Citar para Ubicación"]')).toHaveLength(1)
    expect(seccion('Fachada').element.style.display).not.toBe('none')
    await pestana('Datos').trigger('click')
    expect(seccion('Datos').get('textarea').element.value).toBe('Borrador de la descripción del predio')
  })

  it('abre el diálogo de previsualización de Cédula PDF al pulsar Cédula PDF', async () => {
    const wrapper = mount(GeorreferenciacionTab, {
      props: {
        escrituraId: 'esc-123'
      },
      global: {
        plugins: [vuetify],
        stubs: {
          ClientOnly: { template: '<div><slot /></div>' },
          PredioMapaLeaflet: {
            template: '<div class="stub-mapa" />',
            props: ['modelValue', 'predios', 'predioActivoId', 'editable']
          }
        }
      }
    })

    await flushPromises()

    const btnPdf = wrapper.findAll('button').find((b) => b.text().includes('Cédula PDF'))
    expect(btnPdf).toBeDefined()

    await btnPdf!.trigger('click')
    await flushPromises()

    // Verifica que el diálogo se abrió y tiene el título correspondiente
    expect(document.body.textContent).toContain('Cédula Técnica Notarial de Georreferenciación')
    expect(wrapper.vm.htmlReportePdf.match(/Notaría Pública No\. 128/g)).toHaveLength(1)
    expect(wrapper.vm.htmlReportePdf).toContain('Lic. Helena García · Oaxaca')
    expect(wrapper.vm.htmlReportePdf).not.toContain('sello-recuadro')
  })

  it('permite ajustar el zoom del croquis con los botones + y - en el modal PDF', async () => {
    const wrapper = mount(GeorreferenciacionTab, {
      props: {
        escrituraId: 'esc-123'
      },
      global: {
        plugins: [vuetify],
        stubs: {
          ClientOnly: { template: '<div><slot /></div>' },
          PredioMapaLeaflet: {
            template: '<div class="stub-mapa" />',
            props: ['modelValue', 'predios', 'predioActivoId', 'editable'],
            methods: {
              capturarMapaBase64: mockCapturarMapa,
              obtenerZoomCroquis: () => ({ minimo: 0, maximo: 19, inicial: 19 }),
            },
          }
        }
      }
    })

    await flushPromises()

    // Abrir modal PDF
    const btnPdf = wrapper.findAll('button').find((b) => b.text().includes('Cédula PDF'))
    await btnPdf!.trigger('click')
    await flushPromises()

    // Botones de zoom en el toolbar
    const dialogos = document.querySelectorAll('.v-dialog--active, .v-overlay--active.v-dialog')
    const dialogo = dialogos[dialogos.length - 1]
    const btnMinus = dialogo?.querySelector('button[title*="Alejar mapa"]') as HTMLButtonElement
    const btnPlus = dialogo?.querySelector('button[title*="Acercar mapa"]') as HTMLButtonElement

    expect(btnMinus).not.toBeNull()
    expect(btnPlus).not.toBeNull()
    expect(btnMinus.disabled).toBe(false)
    expect(btnPlus.disabled).toBe(true)
    expect(mockCapturarMapa).toHaveBeenLastCalledWith(19)

    btnMinus.click()
    await flushPromises()
    expect(mockCapturarMapa).toHaveBeenLastCalledWith(18)
    expect(btnPlus.disabled).toBe(false)
    btnPlus.click()
    await flushPromises()
    expect(mockCapturarMapa).toHaveBeenLastCalledWith(19)
  })

  it('abre el modal de notificaciones para citar al compareciente a ubicar el predio al pulsar Citar para Ubicación', async () => {
    const wrapper = mount(GeorreferenciacionTab, {
      props: {
        escrituraId: 'esc-123'
      },
      global: {
        plugins: [vuetify],
        stubs: {
          ClientOnly: { template: '<div><slot /></div>' },
          PredioMapaLeaflet: {
            template: '<div class="stub-mapa" />',
            props: ['modelValue', 'predios', 'predioActivoId', 'editable']
          }
        }
      }
    })

    await flushPromises()

    expect(wrapper.vm.modalNotificarVisible).toBe(false)

    const btnCitar = wrapper.findAll('button').find((b) => b.text().includes('Citar para Ubicación'))
    expect(btnCitar).toBeDefined()

    await btnCitar!.trigger('click')
    await flushPromises()

    expect(wrapper.vm.modalNotificarVisible).toBe(true)
    expect(wrapper.vm.plantillaCodigoANotificar).toBe('CITA_FIRMA_WHATSAPP')
    expect(wrapper.vm.variablesNotificar.etiqueta_predio).toBe('Predio Principal')
    expect(wrapper.vm.variablesNotificar.numero_instrumento).toBe(1234)
    expect(wrapper.vm.comparecienteANotificar?.nombre).toBe('Juan Pérez García')
    expect(wrapper.vm.comparecienteANotificar?.contacto).toBe('5512345678')
    expect(wrapper.vm.comparecienteANotificar?.canal).toBe('whatsapp')
  })

  it('permite abrir el modal de notificación desde la advertencia de pendiente de delimitar', async () => {
    mockFrom.mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          order: vi.fn().mockResolvedValue({ data: [], error: null }),
          maybeSingle: vi.fn().mockResolvedValue({
            data: {
              instrumento: 5678,
              anio: 2026,
              volumen: 2,
              fecha_celebracion: '2026-09-17',
              objeto: 'Donación',
              actos_juridicos: { nombre: 'Donación de Inmueble' }
            },
            error: null
          }),
          limit: vi.fn().mockResolvedValue({
            data: [
              {
                compareciente_id: 'comp-9',
                comparecientes: {
                  id: 'comp-9',
                  nombre: 'María López',
                  email: 'maria@example.com',
                  telefono: ''
                }
              }
            ],
            error: null
          })
        })
      })
    })

    const wrapper = mount(GeorreferenciacionTab, {
      props: {
        escrituraId: 'esc-5678'
      },
      global: {
        plugins: [vuetify],
        stubs: {
          ClientOnly: { template: '<div><slot /></div>' },
          PredioMapaLeaflet: {
            template: '<div class="stub-mapa" />',
            props: ['modelValue', 'predios', 'predioActivoId', 'editable']
          }
        }
      }
    })

    await flushPromises()

    const accionesCita = wrapper.findAll('button').filter((b) => b.text().includes('Citar para Ubicación'))
    expect(accionesCita).toHaveLength(1)

    await accionesCita[0]!.trigger('click')
    await flushPromises()

    expect(wrapper.vm.modalNotificarVisible).toBe(true)
    expect(wrapper.vm.variablesNotificar.numero_instrumento).toBe(5678)
    expect(wrapper.vm.comparecienteANotificar?.nombre).toBe('María López')
    expect(wrapper.vm.comparecienteANotificar?.contacto).toBe('maria@example.com')
    expect(wrapper.vm.comparecienteANotificar?.canal).toBe('correo')
  })
})

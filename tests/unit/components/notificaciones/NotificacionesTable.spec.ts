import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import NotificacionesTable from '../../../../app/components/notificaciones/NotificacionesTable.vue'
import { createTestVuetify } from '../../test-utils'
import type { NotificacionBitacoraItem } from '~/types/notificaciones'

describe('NotificacionesTable', () => {
  const vuetify = createTestVuetify()

  const mockItems: NotificacionBitacoraItem[] = [
    {
      id: 'notif-1',
      canal: 'whatsapp',
      destinatario_nombre: 'Dr. Mauricio Gómez',
      destinatario_contacto: '5541209912',
      asunto: 'Citatorio para Firma',
      cuerpo_renderizado: 'Su cita para la firma está lista.',
      estatus: 'leido',
      tipo_evento: 'cita_firma',
      intentos_envio: 1,
      archivos_adjuntos: [],
      metadata: {},
      created_at: '2026-09-22T10:45:00Z',
      updated_at: '2026-09-22T10:45:00Z',
      escrituras: { instrumento: 48102, anio: 2026 },
    },
    {
      id: 'notif-2',
      canal: 'correo',
      destinatario_nombre: 'Ing. Fernando Tapia',
      destinatario_contacto: 'ftapia@example.com',
      asunto: 'Prevención Documental',
      cuerpo_renderizado: 'Falta constancia de situación fiscal.',
      estatus: 'fallido',
      tipo_evento: 'manual',
      intentos_envio: 1,
      archivos_adjuntos: [],
      metadata: {},
      created_at: '2026-09-21T18:15:00Z',
      updated_at: '2026-09-21T18:15:00Z',
      escrituras: { instrumento: 48098, anio: 2026 },
    },
  ]

  it('renderiza la lista de notificaciones con sus comparecientes e instrumentos', () => {
    const wrapper = mount(NotificacionesTable, {
      global: { plugins: [vuetify] },
      props: {
        items: [
          ...mockItems,
          { ...mockItems[1], id: 'notif-3', escrituras: null, compareciente_id: 'compareciente-3' },
        ],
        cargando: false,
      },
    })

    const text = wrapper.text()
    expect(text).toContain('Dr. Mauricio Gómez')
    expect(text).toContain('Ing. Fernando Tapia')
    expect(wrapper.get('thead th:first-child').text()).toBe('Instrumento')
    expect(wrapper.findAll('tbody td:first-child').map(cell => cell.text())).toEqual(['48102', '48098', 'S/I'])
  })

  it('muestra la fecha y la hora de envío en líneas separadas y deja vacía la fecha ausente', () => {
    const [enviada, otra] = mockItems
    const wrapper = mount(NotificacionesTable, {
      global: { plugins: [vuetify] },
      props: { items: [enviada, { ...otra, created_at: '' }], cargando: false },
    })
    const [envio, sinFecha] = wrapper.findAll('tbody td:nth-child(4)')
    const fecha = new Date(enviada.created_at)

    expect(envio.findAll('.d-block.text-no-wrap').map(linea => linea.text())).toEqual([
      fecha.toLocaleDateString('es-MX', { day: '2-digit', month: 'short' }),
      fecha.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }),
    ])
    expect(sinFecha.text()).toBe('')
    wrapper.unmount()
  })

  it('permite consultar un SMS histórico desde Todos y oculta el reenvío', async () => {
    const sms: NotificacionBitacoraItem = { ...mockItems[0], id: 'historico', canal: 'sms' }
    const wrapper = mount(NotificacionesTable, {
      global: { plugins: [vuetify] },
      props: { items: [sms], cargando: false },
    })

    expect(wrapper.text()).toContain('SMS histórico')
    expect(wrapper.find('[aria-label="Filtrar por canal"]').text()).not.toContain('SMS')
    expect(wrapper.find('[data-testid="btn-reenviar-historico"]').exists()).toBe(false)
    await wrapper.get('tbody tr').trigger('click')
    expect(wrapper.emitted('select')?.[0]).toEqual([sms])
  })

  it('emite evento select al hacer clic en un renglón', async () => {
    const wrapper = mount(NotificacionesTable, {
      global: { plugins: [vuetify] },
      props: {
        items: mockItems,
        cargando: false,
      },
    })

    const rows = wrapper.findAll('tbody tr')
    expect(rows.length).toBe(2)

    await rows[0].trigger('click')
    expect(wrapper.emitted('select')).toBeTruthy()
    expect(wrapper.emitted('select')![0][0]).toEqual(mockItems[0])
  })

  it('emite evento reenviar al accionar el botón de reenvío', async () => {
    const wrapper = mount(NotificacionesTable, {
      global: { plugins: [vuetify] },
      props: {
        items: mockItems,
        cargando: false,
      },
    })

    const btnReenviar = wrapper.find('[data-testid="btn-reenviar-notif-2"]')
    expect(btnReenviar.exists()).toBe(true)

    await btnReenviar.trigger('click')
    expect(wrapper.emitted('reenviar')).toBeTruthy()
    expect(wrapper.emitted('reenviar')![0][0]).toEqual(mockItems[1])
  })
})

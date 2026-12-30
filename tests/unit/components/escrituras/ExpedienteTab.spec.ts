import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ExpedienteTab from '@/components/escrituras/tabs/ExpedienteTab.vue'
import { createTestVuetify } from '../../test-utils'

const mockDocumentosVista = [
  {
    documento_id: 'doc-1',
    entidad_tipo: 'escritura',
    entidad_id: 'esc-100',
    categoria: 'acta_constitutiva',
    lado: null,
    archivo_nombre: 'acta_constitutiva_matriz.pdf',
    archivo_path: 'escrituras/esc-100/acta_constitutiva/1.pdf',
    mime_type: 'application/pdf',
    size_bytes: 1048576,
    created_at: '2026-09-10T10:00:00Z',
    escritura_id: 'esc-100',
    origen_documento: 'escritura',
    puede_eliminar: true,
    compareciente_id: null,
    compareciente_nombre: null,
  },
  {
    documento_id: 'doc-2',
    entidad_tipo: 'compareciente',
    entidad_id: 'comp-200',
    categoria: 'identificacion_oficial',
    lado: 'anverso',
    archivo_nombre: 'ine_anverso.jpg',
    archivo_path: 'comparecientes/comp-200/identificacion_oficial/2.jpg',
    mime_type: 'image/jpeg',
    size_bytes: 204800,
    created_at: '2026-09-11T12:00:00Z',
    escritura_id: 'esc-100',
    origen_documento: 'compareciente',
    compareciente_id: 'comp-200',
    compareciente_nombre: 'Roberto Méndez Silva',
  },
]

const mockListarExpedienteEscritura = vi.fn()
const mockSubirDocumento = vi.fn()
const mockObtenerUrlFirmada = vi.fn()
const mockRetirarDocumento = vi.fn()
const mockRpc = vi.fn()

vi.mock('~/composables/useExpedienteDocumentos', () => ({
  useExpedienteDocumentos: () => ({
    listarExpedienteEscritura: mockListarExpedienteEscritura,
    subirDocumento: mockSubirDocumento,
    obtenerUrlFirmada: mockObtenerUrlFirmada,
    retirarDocumentoEscritura: mockRetirarDocumento,
    subiendo: { value: false },
  }),
}))

vi.mock('#imports', () => ({
  useSupabaseClient: () => ({
    rpc: mockRpc,
    storage: {
      from: vi.fn(() => ({
        createSignedUrl: vi.fn().mockResolvedValue({ data: { signedUrl: 'https://test.com/signed' } }),
      })),
    },
  }),
}))

function mountTab(props = {}) {
  const vuetify = createTestVuetify()
  return mount(ExpedienteTab, {
    props: {
      escrituraId: 'esc-100',
      ...props,
    },
    global: { plugins: [vuetify] },
  })
}

function cargarSeleccion(wrapper: VueWrapper, archivos: File[]) {
  const input = wrapper.get<HTMLInputElement>('input[type="file"]')
  const lista = Object.assign({ length: archivos.length }, archivos)
  Object.defineProperty(input.element, 'files', { configurable: true, value: lista })
  return input.trigger('change')
}

function boton(wrapper: VueWrapper, texto: string) {
  const resultado = wrapper.findAll('button').find((boton) => boton.text() === texto)
  if (!resultado) throw new Error(`No aparece el botón ${texto}`)
  return resultado
}

async function abrirOrigen(wrapper: VueWrapper, titulo: string) {
  await boton(wrapper, 'Seleccionar archivos').trigger('click')
  await flushPromises()
  const menu = document.querySelector('[aria-label="Origen del archivo"]')
  const opcion = Array.from(menu?.querySelectorAll<HTMLElement>('.v-list-item') ?? [])
    .find((item) => item.textContent?.trim() === titulo)
  expect(opcion).toBeDefined()
  opcion?.click()
}

describe('ExpedienteTab.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockSubirDocumento.mockReset()
    mockListarExpedienteEscritura.mockResolvedValue([...mockDocumentosVista])
  })

  it('consulta los archivos y habilita las opciones de exportación', async () => {
    const wrapper = mountTab()
    await flushPromises()

    expect(mockListarExpedienteEscritura).toHaveBeenCalledWith('esc-100')
    expect(wrapper.text()).toContain('Descargar ZIP')
    expect(wrapper.text()).not.toContain('Carátula PDF')
    expect(wrapper.text()).not.toMatch(/Expediente Completo|Requisitos Cumplidos|Dispensa Notarial/)
  })

  it('muestra la distinción de origen entre el instrumento y los comparecientes', async () => {
    const wrapper = mountTab()
    await flushPromises()

    // Documento del instrumento
    expect(wrapper.text()).toContain('acta_constitutiva_matriz.pdf')
    expect(wrapper.text()).toContain('Instrumento Notarial')

    // Documento aportado por compareciente
    expect(wrapper.text()).toContain('ine_anverso.jpg')
    expect(wrapper.text()).toContain('Roberto Méndez Silva')
    expect(wrapper.text().toLowerCase()).toContain('cara: anverso')
  })

  it('descarga el archivo de la lista con su nombre original y registra la descarga', async () => {
    const wrapper = mountTab()
    const documento = mockDocumentosVista[0]
    const url = 'https://test.com/archivo-firmado'
    const archivo = new Blob(['PDF'], { type: 'application/pdf' })
    mockObtenerUrlFirmada.mockResolvedValueOnce(url)
    mockRpc.mockResolvedValueOnce({ data: 'log-1', error: null })
    const fetchArchivo = vi.spyOn(window, 'fetch').mockResolvedValueOnce(new Response(archivo))
    const abrirVentana = vi.spyOn(window, 'open')
    const crearUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValueOnce('blob:archivo')
    const descargar = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    try {
      await flushPromises()
      await wrapper.get(`button[aria-label="Descargar ${documento.archivo_nombre}"]`).trigger('click')
      await flushPromises()

      expect(mockObtenerUrlFirmada).toHaveBeenCalledWith(documento.archivo_path, 60)
      expect(fetchArchivo).toHaveBeenCalledWith(url)
      expect(crearUrl).toHaveBeenCalledOnce()
      expect(descargar.mock.contexts[0]).toMatchObject({ download: documento.archivo_nombre, href: 'blob:archivo' })
      expect(abrirVentana).not.toHaveBeenCalled()
      expect(mockRpc).toHaveBeenCalledWith('fn_registrar_descarga_expediente', expect.objectContaining({
        p_escritura_id: documento.escritura_id,
        p_tipo_descarga: 'individual',
        p_documentos_ids: [documento.documento_id],
        p_bytes: archivo.size,
      }))
    } finally {
      wrapper.unmount()
      vi.restoreAllMocks()
    }
  })

  it('filtra por origen sin mostrar totales en los filtros', async () => {
    const wrapper = mountTab()
    await flushPromises()

    expect(boton(wrapper, 'Todos').attributes('aria-pressed')).toBe('true')
    await boton(wrapper, 'Compareciente').trigger('click')

    expect(boton(wrapper, 'Compareciente').attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('table').text()).toContain('ine_anverso.jpg')
    expect(wrapper.get('table').text()).not.toContain('acta_constitutiva_matriz.pdf')
    wrapper.unmount()
  })

  it('pide confirmación antes de retirar únicamente un adjunto eliminable', async () => {
    const wrapper = mountTab()
    mockRetirarDocumento.mockResolvedValueOnce(undefined)
    await flushPromises()

    expect(wrapper.find('button[aria-label="Eliminar ine_anverso.jpg"]').exists()).toBe(false)
    const eliminar = wrapper.get('button[aria-label="Eliminar acta_constitutiva_matriz.pdf"]')
    await eliminar.trigger('click')
    await flushPromises()

    function accionConfirmacion(texto: string) {
      const dialogo = [...document.body.querySelectorAll('[role="dialog"]')]
        .find((elemento) => elemento.textContent?.includes('Eliminar archivo'))
      expect(dialogo?.textContent).toContain('acta_constitutiva_matriz.pdf')
      return [...dialogo!.querySelectorAll('button')].find((btn) => btn.textContent?.trim() === texto)!
    }

    expect(mockRetirarDocumento).not.toHaveBeenCalled()
    accionConfirmacion('Cancelar').click()
    await flushPromises()
    expect(mockRetirarDocumento).not.toHaveBeenCalled()

    await eliminar.trigger('click')
    await flushPromises()
    mockListarExpedienteEscritura.mockResolvedValueOnce([mockDocumentosVista[1]])
    accionConfirmacion('Eliminar').click()
    await flushPromises()

    expect(mockRetirarDocumento).toHaveBeenCalledExactlyOnceWith('esc-100', 'doc-1')
    expect(wrapper.get('table').text()).not.toContain('acta_constitutiva_matriz.pdf')
    expect(wrapper.get('table').text()).toContain('ine_anverso.jpg')
    wrapper.unmount()
  })

  it('muestra estado vacío si la vista no devuelve documentos', async () => {
    mockListarExpedienteEscritura.mockResolvedValueOnce([])
    const wrapper = mountTab()
    await flushPromises()

    expect(wrapper.text()).toContain('El expediente está vacío')
    expect(wrapper.text()).toContain('Seleccionar archivos')
    expect(wrapper.find('table').exists()).toBe(false)
    expect(wrapper.text()).not.toMatch(/Expediente Completo|Descargar ZIP|Carátula PDF/)
  })

  it('abre el selector nativo y permite quitar un archivo antes de subirlo', async () => {
    const wrapper = mountTab()
    await flushPromises()

    const input = wrapper.get<HTMLInputElement>('input[type="file"]')
    const abrirSelector = vi.spyOn(input.element, 'click').mockImplementation(() => {})
    await abrirOrigen(wrapper, 'Archivos del dispositivo')
    expect(abrirSelector).toHaveBeenCalledOnce()
    expect(wrapper.text()).not.toContain('Subir archivos')

    const archivo = new File(['uno'], 'acta.pdf', { type: 'application/pdf' })
    await cargarSeleccion(wrapper, [archivo])
    expect(wrapper.get<HTMLInputElement>('input[aria-label="Nombre del archivo acta.pdf"]').element.value).toBe('acta')
    expect(mockSubirDocumento).not.toHaveBeenCalled()
    await wrapper.get('button[aria-label="Quitar acta.pdf"]').trigger('click')

    expect(wrapper.find('input[aria-label="Nombre del archivo acta.pdf"]').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('Subir archivos')
    wrapper.unmount()
  })

  it('captura y carga una foto sin tipo MIME desde el menú de archivos', async () => {
    mockListarExpedienteEscritura.mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ ...mockDocumentosVista[0], archivo_nombre: 'foto.HEIC' }])
    mockSubirDocumento.mockResolvedValueOnce({})
    const wrapper = mountTab()
    await flushPromises()

    const camara = wrapper.get<HTMLInputElement>('input[capture="environment"]')
    const abrirCamara = vi.spyOn(camara.element, 'click').mockImplementation(() => {})
    expect(wrapper.findAll('button').some((button) => button.text() === 'Tomar foto')).toBe(false)
    await abrirOrigen(wrapper, 'Cámara')
    expect(abrirCamara).toHaveBeenCalledOnce()

    const foto = new File(['foto'], 'foto.HEIC')
    Object.defineProperty(camara.element, 'files', { value: [foto] })
    await camara.trigger('change')
    expect(wrapper.get('input[aria-label="Nombre del archivo foto.HEIC"]').exists()).toBe(true)

    await boton(wrapper, 'Subir archivos').trigger('click')
    await flushPromises()
    expect(mockSubirDocumento).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      entidadId: 'esc-100',
      nombreArchivo: 'foto.HEIC',
      archivo: expect.objectContaining({ type: 'image/heic', size: foto.size }),
    }))
    expect(wrapper.get('table').text()).toContain('foto.HEIC')
    wrapper.unmount()
  })

  it('encola archivos arrastrados y avisa si alguno tiene un formato incompatible', async () => {
    const wrapper = mountTab()
    await flushPromises()

    const zona = wrapper.get('.expediente-carga')
    const archivos = [
      new File(['bytes'], 'foto.jpg', { type: 'image/jpeg' }),
      new File(['texto'], 'notas.txt', { type: 'text/plain' }),
    ]
    await zona.trigger('dragenter', { dataTransfer: { types: ['Files'] } })
    expect(zona.text()).toContain('Suelta los archivos aquí')
    await zona.trigger('drop', { dataTransfer: { files: archivos } })

    expect(zona.text()).toContain('Arrastra archivos aquí')
    expect(wrapper.get<HTMLInputElement>('input[aria-label="Nombre del archivo foto.jpg"]').element.value).toBe('foto')
    expect(wrapper.get('[aria-label="Archivos por subir"] img').attributes('src')).toMatch(/^blob:/)
    expect(wrapper.text()).toContain('Archivos omitidos: notas.txt')
    expect(mockSubirDocumento).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('permite renombrar un archivo de Word y conserva su extensión y su tipo', async () => {
    mockSubirDocumento.mockResolvedValueOnce({})
    const wrapper = mountTab()
    await flushPromises()

    await cargarSeleccion(wrapper, [new File(['borrador'], 'Borrador.docx')])
    const cola = wrapper.get('[aria-label="Archivos por subir"]')
    const nombre = cola.get<HTMLInputElement>('input[aria-label="Nombre del archivo Borrador.docx"]')
    expect(cola.get('[role="img"]').attributes('aria-label')).toBe('Word')
    expect(nombre.element.value).toBe('Borrador')
    expect(cola.text()).toContain('.docx')

    await nombre.setValue('   ')
    expect(cola.text()).toContain('Nombre requerido')
    expect(boton(wrapper, 'Subir archivos').attributes()).toHaveProperty('disabled')
    expect(mockSubirDocumento).not.toHaveBeenCalled()

    await nombre.setValue('Contrato de compraventa.docx')
    await boton(wrapper, 'Subir archivos').trigger('click')
    await flushPromises()

    expect(mockSubirDocumento).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      nombreArchivo: 'Contrato de compraventa.docx',
      archivo: expect.objectContaining({
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }),
    }))
    wrapper.unmount()
  })

  it('muestra el progreso, lista los guardados y permite reintentar cada error', async () => {
    mockListarExpedienteEscritura.mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ ...mockDocumentosVista[0], archivo_nombre: 'escritura.pdf' }])
      .mockResolvedValueOnce([
        { ...mockDocumentosVista[0], archivo_nombre: 'escritura.pdf' },
        { ...mockDocumentosVista[1], archivo_nombre: 'foto.jpg' },
      ])
    let terminarPrimeraCarga!: () => void
    mockSubirDocumento.mockImplementationOnce(() => new Promise<void>((resolve) => { terminarPrimeraCarga = resolve }))
      .mockRejectedValueOnce(new TypeError('Load failed'))
      .mockResolvedValueOnce({})
    const wrapper = mountTab()
    await flushPromises()

    await cargarSeleccion(wrapper, [
      new File(['uno'], 'escritura.pdf', { type: 'application/pdf' }),
      new File(['dos'], 'foto.jpg', { type: 'image/jpeg' }),
    ])
    await boton(wrapper, 'Subir archivos').trigger('click')
    expect(wrapper.text()).toContain('Subiendo…')
    expect(wrapper.text()).toContain('Procesados 0 de 2')
    terminarPrimeraCarga()
    await flushPromises()

    expect(mockSubirDocumento.mock.calls.map(([params]) => params.nombreArchivo)).toEqual(['escritura.pdf', 'foto.jpg'])
    expect(mockSubirDocumento).toHaveBeenCalledWith(expect.objectContaining({
      entidadTipo: 'escritura',
      entidadId: 'esc-100',
      categoria: 'otro',
    }))
    expect(wrapper.get('table').text()).toContain('escritura.pdf')
    expect(wrapper.get('[aria-label="Archivos por subir"]').text()).toContain('No se pudo conectar')

    await wrapper.get('button[aria-label="Reintentar foto.jpg"]').trigger('click')
    await flushPromises()
    expect(mockSubirDocumento.mock.calls.map(([params]) => params.nombreArchivo)).toEqual(['escritura.pdf', 'foto.jpg', 'foto.jpg'])
    expect(wrapper.get('table').text()).toContain('foto.jpg')
    expect(wrapper.find('[aria-label="Archivos por subir"]').exists()).toBe(false)
    wrapper.unmount()
  })
})

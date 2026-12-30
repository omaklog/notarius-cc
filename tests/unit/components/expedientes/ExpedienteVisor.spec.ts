import { flushPromises, mount } from "@vue/test-utils";
import { describe, expect, it, vi, beforeEach } from "vitest";
import ExpedienteVisorModal from "@/components/expedientes/ExpedienteVisorModal.vue";
import ExpedienteDocumentosTable from "@/components/expedientes/ExpedienteDocumentosTable.vue";
import { createTestVuetify } from "../../test-utils";
import type { ExpedienteItemConsolidado } from "~/types/expedientes";

const mockDocCotejado: ExpedienteItemConsolidado = {
  documento_id: "doc-1",
  entidad_tipo: "escritura",
  entidad_id: "esc-1",
  categoria: "inmueble",
  archivo_nombre: "titulo_propiedad_123.pdf",
  archivo_path: "escrituras/esc-1/inmueble/titulo.pdf",
  mime_type: "application/pdf",
  size_bytes: 2048000,
  cotejado_contra_original: true,
  tipo_documento_exhibido: "original",
  cotejador_nombre: "Lic. Carlos Trejo",
  fecha_cotejo: "2026-09-10T12:00:00Z",
  created_at: "2026-09-08T10:00:00Z",
  escritura_id: "esc-1",
  origen_documento: "escritura",
};

const mockDocSimple: ExpedienteItemConsolidado = {
  documento_id: "doc-2",
  entidad_tipo: "compareciente",
  entidad_id: "comp-1",
  categoria: "compareciente",
  archivo_nombre: "ine_anverso.jpg",
  archivo_path: "comparecientes/comp-1/ine.jpg",
  mime_type: "image/jpeg",
  size_bytes: 512000,
  cotejado_contra_original: false,
  created_at: "2026-09-09T10:00:00Z",
  escritura_id: "esc-1",
  origen_documento: "compareciente",
  compareciente_id: "comp-1",
  compareciente_nombre: "María Morales Gómez",
};

const mockObtenerUrlFirmada = vi.fn().mockResolvedValue("about:blank");

vi.mock("~/composables/useExpedienteDocumentos", () => ({
  useExpedienteDocumentos: () => ({
    obtenerUrlFirmada: mockObtenerUrlFirmada,
  }),
}));

describe("ExpedienteVisorModal.vue", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("muestra el nombre y el cotejo histórico cuando existe", async () => {
    const vuetify = createTestVuetify();
    const wrapper = mount(ExpedienteVisorModal, {
      props: {
        modelValue: true,
        documento: mockDocCotejado,
      },
      global: { plugins: [vuetify] },
    });
    await flushPromises();

    expect(document.body.textContent).toContain("titulo_propiedad_123.pdf");
    expect(document.body.textContent).toContain("Cotejo registrado · original");
    expect(document.body.textContent).toContain("Lic. Carlos Trejo");
    wrapper.unmount();
  });

  it("renderiza iframe para documentos PDF", async () => {
    const vuetify = createTestVuetify();
    const wrapper = mount(ExpedienteVisorModal, {
      props: {
        modelValue: true,
        documento: mockDocCotejado,
      },
      global: { plugins: [vuetify] },
    });
    await flushPromises();

    const iframe = document.body.querySelector("iframe");
    expect(iframe).not.toBeNull();
    expect(iframe?.getAttribute("src")).toBe("about:blank");
    expect(document.body.querySelector('[aria-label="Zoom de la imagen"]')).toBeNull();
    wrapper.unmount();
  });

  it("muestra un grupo de zoom para la imagen y permite volver al ajuste inicial", async () => {
    const wrapper = mount(ExpedienteVisorModal, {
      props: { modelValue: true, documento: mockDocSimple },
      global: { plugins: [createTestVuetify()] },
    });
    await flushPromises();

    const zoom = document.body.querySelector('[aria-label="Zoom de la imagen"]')!;
    zoom.querySelector<HTMLButtonElement>('[aria-label="Ampliar zoom"]')!.click();
    await flushPromises();
    expect(zoom.textContent).toContain("125%");

    zoom.querySelector<HTMLButtonElement>('[title="Restablecer zoom"]')!.click();
    await flushPromises();
    expect(zoom.textContent).toContain("100%");
    wrapper.unmount();
  });

  it("permite descargar aunque la vista previa no esté disponible", async () => {
    mockObtenerUrlFirmada.mockResolvedValueOnce("");
    const wrapper = mount(ExpedienteVisorModal, {
      props: { modelValue: true, documento: mockDocSimple },
      global: { plugins: [createTestVuetify()] },
    });
    await flushPromises();

    const dialogo = [...document.body.querySelectorAll('[role="dialog"]')]
      .find((dialog) => dialog.textContent?.includes(mockDocSimple.archivo_nombre))!;
    expect(dialogo.textContent).toContain("Vista previa no disponible");
    const descarga = [...dialogo.querySelectorAll("button")].find((button) => button.textContent?.trim() === "Descargar")!;
    expect(descarga.disabled).toBe(false);
    descarga.click();
    expect(wrapper.emitted("descargar-documento")).toEqual([[mockDocSimple]]);
    expect(wrapper.emitted("update:modelValue")).toBeUndefined();
    wrapper.unmount();
  });

  it("ofrece la descarga de un documento de Word sin tratarlo como imagen", async () => {
    const documento = {
      ...mockDocSimple,
      archivo_nombre: "Contrato.docx",
      mime_type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    };
    const wrapper = mount(ExpedienteVisorModal, {
      props: { modelValue: true, documento },
      global: { plugins: [createTestVuetify()] },
    });
    await flushPromises();

    const dialogo = document.body.querySelector('[role="dialog"]')!;
    expect(dialogo.textContent).toContain("Contrato.docx");
    expect(dialogo.querySelector("img")).toBeNull();
    expect(dialogo.querySelector('button[aria-label="Descargar"]')).not.toBeNull();
    expect(mockObtenerUrlFirmada).not.toHaveBeenCalled();
    wrapper.unmount();
  });
});

describe("ExpedienteDocumentosTable.vue", () => {
  it("renderiza los archivos y su origen sin mostrar una columna de cotejo", () => {
    const vuetify = createTestVuetify();
    const wrapper = mount(ExpedienteDocumentosTable, {
      props: {
        documentos: [mockDocCotejado, mockDocSimple],
      },
      global: { plugins: [vuetify] },
    });

    expect(wrapper.text()).toContain("titulo_propiedad_123.pdf");
    expect(wrapper.text()).toContain("Instrumento Notarial");

    expect(wrapper.text()).toContain("ine_anverso.jpg");
    expect(wrapper.text()).toContain("María Morales Gómez");
    expect(wrapper.text()).not.toMatch(/Cotejo|Copia simple/);
  });

  it("permite selección múltiple de documentos", async () => {
    const vuetify = createTestVuetify();
    const wrapper = mount(ExpedienteDocumentosTable, {
      props: {
        documentos: [mockDocCotejado, mockDocSimple],
        modelValue: ["doc-1"],
      },
      global: { plugins: [vuetify] },
    });

    expect(wrapper.text()).toContain("1 en selección");
  });
});

const tiposOffice = {
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

const tiposPorExtension: Record<string, string> = {
  ...tiposOffice,
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
  avif: "image/avif",
  heic: "image/heic",
  heif: "image/heif",
  bmp: "image/bmp",
  tif: "image/tiff",
  tiff: "image/tiff",
  svg: "image/svg+xml",
};

const formatosDocumentos: Record<string, { etiqueta: string; icono: string; color: string }> = {
  "application/pdf": { etiqueta: "PDF", icono: "mdi-file-pdf-box", color: "error" },
  [tiposOffice.doc]: { etiqueta: "Word", icono: "mdi-file-word-outline", color: "primary" },
  [tiposOffice.docx]: { etiqueta: "Word", icono: "mdi-file-word-outline", color: "primary" },
  [tiposOffice.xls]: { etiqueta: "Excel", icono: "mdi-file-excel-outline", color: "success" },
  [tiposOffice.xlsx]: { etiqueta: "Excel", icono: "mdi-file-excel-outline", color: "success" },
  [tiposOffice.ppt]: { etiqueta: "PowerPoint", icono: "mdi-file-powerpoint-outline", color: "warning" },
  [tiposOffice.pptx]: { etiqueta: "PowerPoint", icono: "mdi-file-powerpoint-outline", color: "warning" },
};

export const formatosAceptadosExpediente = [
  "image/*",
  "application/pdf",
  ".pdf",
  ...Object.keys(tiposOffice).map((extension) => `.${extension}`),
].join(",");

export function separarNombreArchivo(nombre: string): { base: string; extension: string } {
  const extension = /\.[a-z0-9]{1,16}$/i.exec(nombre)?.[0] ?? "";
  return { base: extension ? nombre.slice(0, -extension.length) : nombre, extension };
}

export function identificarFormatoExpediente(nombre: string, tipo: string) {
  const extension = separarNombreArchivo(nombre).extension.slice(1).toLowerCase();
  const mime = tipo.startsWith("image/") || Object.hasOwn(formatosDocumentos, tipo)
    ? tipo
    : Object.hasOwn(tiposPorExtension, extension) ? tiposPorExtension[extension] : tipo;

  if (mime.startsWith("image/")) {
    return { mime, etiqueta: "Imagen", icono: "mdi-file-image-outline", color: "primary", vista: "imagen" };
  }
  if (Object.hasOwn(formatosDocumentos, mime)) {
    return { mime, ...formatosDocumentos[mime], vista: mime === "application/pdf" ? "pdf" : null };
  }
  return { mime, etiqueta: "Archivo", icono: "mdi-file-outline", color: "primary", vista: null };
}

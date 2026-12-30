# 06 — Expediente digital de la escritura

## Alcance

La pestaña Expediente reúne los archivos del instrumento y los documentos vinculados de sus comparecientes. El personal adjunta los archivos que considera necesarios para cada escritura.

Esta decisión sustituye la matriz de requisitos por acto jurídico, el semáforo de integración y las reglas de cotejo y dispensa del expediente. Los archivos adjuntos, los cotejos y las dispensas ya registrados se conservan como datos históricos. El Libro de Cotejos se rige por su propia especificación (16).

## Escenarios de aceptación

1. **Expediente vacío.** La zona de carga de la pestaña indica que el expediente está vacío y permite arrastrar archivos o abrir el selector con «Seleccionar archivos». Con documentos guardados, la zona se presenta en formato compacto encima del listado.
2. **Carga libre.** El personal puede seleccionar PDF, imágenes y documentos de Word, Excel o PowerPoint. La cola muestra una miniatura de cada imagen o un icono según el formato. El nombre se puede editar conservando la extensión, y cada archivo puede quitarse de la cola antes de confirmar con «Subir archivos». El sistema muestra el avance del lote. Los archivos guardados en la categoría general aparecen en el listado y los que fallen se pueden reintentar individualmente.
3. **Consulta.** Los archivos adjuntos al instrumento y los vinculados a sus comparecientes se muestran con su origen. Es posible buscarlos, filtrarlos, previsualizarlos y descargarlos mediante URLs firmadas. El visor puede mostrar un cotejo histórico ya registrado.
4. **Exportación.** Con archivos disponibles, el personal puede descargar en ZIP todos los documentos o solo los seleccionados, y el ZIP contiene únicamente los archivos originales. Las descargas registran los eventos de auditoría existentes.
5. **Eliminar adjunto.** El personal con permiso de edición puede confirmar la eliminación de un archivo propio del instrumento sin cotejo histórico. El archivo sale del listado y las descargas del expediente. El original y sus referencias de otros módulos se conservan.
6. **Protocolización.** La presencia, cantidad, tipo y cotejo de los archivos del expediente quedan fuera de `fn_validar_protocolizacion`, aun cuando exista configuración histórica para el acto jurídico. El estado de la escritura sigue sujeto a las reglas de protocolización de los demás módulos.

## Requisitos de consulta y exportación

- El visor permite abrir PDFs e imágenes y usa URLs firmadas de hasta 60 segundos. El objetivo de tiempo de previsualización es de menos de dos segundos. Los documentos de Office se pueden descargar desde el visor.
- El ZIP conserva los archivos originales en sus carpetas por categoría.
- Los documentos previamente cotejados conservan la protección contra modificación o eliminación arbitraria. La revocación de un cotejo histórico requiere autorización y registro de auditoría.

## Datos e integraciones

- `expediente_documentos` registra los archivos cargados y `v_expediente_escritura` reúne el expediente del instrumento y de sus comparecientes sin duplicar el almacenamiento.
- El bucket privado `expedientes` conserva los archivos con las políticas de acceso existentes.
- `expediente_documentos_retirados` registra el usuario y la fecha de eliminación del adjunto del listado.
- `expediente_descargas_log` conserva la trazabilidad de las descargas que registra el expediente, con escritura, usuario, tipo de descarga, archivos incluidos y fecha.

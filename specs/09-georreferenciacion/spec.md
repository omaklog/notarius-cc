# Especificación: Feature 09 — Georreferenciación de Predios e Inmuebles Notariales

## 1. Contexto y Justificación de Negocio

En el ejercicio de la función notarial mexicana, los actos jurídicos traslativos de dominio (compraventas, donaciones, adjudicaciones por herencia, permutas, daciones en pago, fideicomisos traslativos) versan sobre bienes inmuebles.
Para dar certeza jurídica sobre la identidad material del inmueble y cumplir con la Regla G de protocolización, el sistema notarial debe permitir:
1. Localizar y delimitar espacialmente el predio o terreno mediante un polígono trazado interactivamente sobre mapas de calles y satelitales.
2. Estimar de forma inmediata y automática la superficie del terreno en metros cuadrados ($m^2$), rotulándola explícitamente como aproximada.
3. Asistir en la formulación de las medidas y colindancias notariales (longitudes de cada segmento y orientación: Norte, Sur, Este, Oeste, etc.).
4. Capturar el testigo fotográfico de la fachada del inmueble e integrarlo en el Expediente Digital.
5. Soportar múltiples predios por instrumento notarial en actos de subdivisión, fusión o venta de lotes múltiples.
6. Levantar la causal de bloqueo de protocolización para escrituras traslativas una vez cumplida la georreferenciación.

---

## 2. Historias de Usuario

### US-GEO-01: Visualización y Búsqueda en Mapa Interactivo (Leaflet)
* **Como** abogado o notario encargado de la escritura,
* **Quiero** contar con un mapa interactivo con buscador de direcciones/colonias y capas cartográficas (OpenStreetMap y Satelital),
* **Para** situar rápidamente el área geográfica donde se ubica el inmueble sin navegar manualmente desde la vista general del país.

### US-GEO-02: Delimitación Poligonal y Cálculo Automático de Superficie
* **Como** proyectista notarial,
* **Quiero** trazar los vértices del polígono del predio con clics en el mapa y ajustar sus esquinas,
* **Para** que el sistema calcule automáticamente el área en metros cuadrados ($m^2$), mostrando claramente que se trata de una superficie aproximada estimada.

### US-GEO-03: Cuadro de Medidas y Colindancias Orientadas
* **Como** notario,
* **Quiero** que el sistema sugiera las medidas en metros de cada tramo del polígono y me permita seleccionar su orientación (Norte, Sur, Este, Oeste, etc.) con texto libre de colindancia,
* **Para** redactar con precisión los linderos en el instrumento notarial o editarlos libremente.

### US-GEO-04: Testigo Fotográfico de Fachada para el Expediente Digital
* **Como** oficial de cumplimiento o notario,
* **Quiero** subir la fotografía de la fachada del inmueble,
* **Para** anexarla como testigo de ubicación y vincularla automáticamente al expediente digital de la escritura.

### US-GEO-05: Gestión de Múltiples Predios (Subdivisiones y Lotes Múltiples)
* **Como** notario gestionando una escritura de subdivisión,
* **Quiero** agregar múltiples lotes o predios en la misma escritura y ver sus polígonos diferenciados en el mapa,
* **Para** asociar la georreferenciación de cada fracción resultante del acto notarial.

### US-GEO-06: Gate de Protocolización Condicional (Regla G)
* **Como** sistema de control de calidad notarial,
* **Quiero** verificar si la escritura es de acto traslativo y tiene al menos un predio georreferenciado con geometría válida,
* **Para** levantar el bloqueo normativo en el botón de protocolización.

### US-GEO-07: Cédula Técnica de Georreferenciación

Como usuario de la escritura, quiero revisar el croquis del predio y generar una cédula imprimible con la identidad vigente de la notaría.

---

## 3. Requerimientos Funcionales (FR)

* **FR-GEO-01**: Proveer la tabla `public.predios` vinculada a `escrituras.id` con campos para etiqueta, descripción, superficie aproximada, superficie declarada, geometría GeoJSON, centroide, colindancias JSON y foto de fachada.
* **FR-GEO-02**: En el cliente (Vue 3/Nuxt), inicializar Leaflet bajo `<ClientOnly>` con control de capas OSM estándar y ESRI World Imagery (satélite).
* **FR-GEO-03**: Proveer buscador de geocodificación mediante Nominatim / OpenStreetMap con `countrycodes=mx`.
* **FR-GEO-04**: Mostrar un cursor de lápiz durante el trazado. A partir de tres vértices, resaltar el punto inicial y permitir cerrar el polígono al pulsarlo o con **Cerrar polígono**. En pantalla completa, conservar el centro y el zoom al cerrar el polígono. **Cancelar** descarta los vértices temporales, devuelve las herramientas habituales y recupera el panel si se minimizó al iniciar el trazado. Al cerrar el polígono o abrir un predio delimitado, habilitar el arrastre directo de sus vértices en ambas vistas cuando se permite editar. Actualizar el contorno durante el arrastre y recalcular la superficie y el centroide al soltar, conservando el cierre del anillo y el encuadre del mapa. Suspender el arrastre de vértices mientras esté activa la medición de distancia. Permitir limpiar el trazo.
* **FR-GEO-05**: Implementar algoritmo geodésico para cálculo de superficie en $m^2$ y cálculo de distancias por segmento en metros.
* **FR-GEO-06**: Mostrar las **Colindancias** en una lista con **Agregar colindancia** en la parte superior y acciones de edición y eliminación por registro. El modal de alta y edición requiere una orientación del selector, una medida positiva en metros y texto en **Colinda con**. **Enter** en ese campo envía el formulario si los tres valores son válidos. **Shift + Enter** inserta un salto de línea. Los cambios en la lista se aplican al borrador y se persisten mediante **Guardar predio**.
* **FR-GEO-07**: Subir la fotografía de fachada a Supabase Storage en el bucket `expedientes`, guardando su referencia en el predio y creando el registro en `expediente_documentos`.
* **FR-GEO-08**: Al seleccionar un lote desde los chips o el selector de pantalla completa, dibujar y encuadrar su polígono cuando exista. Los demás polígonos de la escritura se muestran como referencia. Pulsar el chip activo vuelve a centrar el mapa y conserva el borrador del predio. **Agregar lote** inicia un borrador vacío y deja disponible **Dibujar polígono**, incluso si el lote anterior estaba en edición o trazado.
* **FR-GEO-09**: Actualizar `fn_validar_protocolizacion` para confirmar que en actos traslativos exista al menos un predio con geometría válida, emitiendo el cambio al Hub para refrescar el gate.
* **FR-GEO-10**: Al abrir el mapa con un polígono guardado, encuadrar el predio. Cuando no haya un polígono y el navegador permita la geolocalización, centrar inicialmente el mapa en la ubicación del dispositivo. Una respuesta tardía de geolocalización debe respetar los desplazamientos, búsquedas y trazos iniciados por el usuario. El control de ubicación permite centrar el mapa manualmente.
* **FR-GEO-11**: En pantalla completa, distribuir el espacio entre el encabezado, las herramientas, el mapa y el pie. En la barra institucional, mostrar **Ubicación del predio** y el instrumento a la izquierda. A la derecha aparecen el selector de lote con fondo diferenciado y flecha, **Agregar lote** y el botón de salida tras un separador. Mantener los controles accesibles en móvil. El pie muestra el estado del polígono y **Guardar predio** según los permisos y el estado del lote. **Eliminar lote**, **Cédula PDF** y **Citar para ubicación** se ofrecen solo en la vista principal. El mapa ocupa el alto restante y la vista opera sin desplazamiento de página. Sobre el mapa, colocar **Calles / Satélite** arriba a la derecha y resaltar la capa activa. Centrar la barra de dibujo en la parte inferior del área libre, con **Dibujar polígono** como acción primaria, **Medir distancia** como acción secundaria, y un separador antes de **Limpiar trazo**, en color de eliminación. Los controles deben quedar accesibles con el panel flotante abierto.
* **FR-GEO-12**: Organizar el panel del predio en las pestañas **Datos**, **Colindancias** y **Fachada** tanto en la vista normal como en pantalla completa. Mostrar solo la sección activa y conservar la pestaña y los datos del borrador al alternar entre vistas. En pantalla completa, el panel flota sobre el mapa y abre al entrar. Cerrarlo con la **X** del panel o con **Escape** cuando el foco esté dentro. Al cerrarlo, reducirlo hacia la posición de **Editar datos del predio** si el usuario permite animaciones. Mostrar este botón en el pie solo con el panel cerrado y ocultarlo al reabrir el panel. En modo de solo lectura, usar **Ver datos del predio** en el mismo lugar. Iniciar un trazo también despeja el mapa. Mostrar las colindancias en páginas de cuatro y compactar las filas cuando haya poco alto disponible para que la navegación siga accesible.
* **FR-GEO-13**: Habilitar **Guardar predio** solo con un polígono de área positiva y al menos tres colindancias con texto distinto de espacios en **Colinda con**. Indicar en la vista el requisito pendiente y aplicar la misma validación en la operación de persistencia.
* **FR-GEO-14**: Usar el mismo conteo de lados para sugerir colindancias y comprobar el guardado. Contar el segmento de cierre una sola vez y excluir segmentos entre vértices consecutivos idénticos. **Generar desde polígono** está disponible con la lista vacía y estima orientación y medida por lado. Cuando la cantidad de lados difiera del total registrado o queden referencias pendientes, mostrar un diálogo de advertencia con los conteos. **Revisar colindancias** vuelve a la lista. **Guardar de todos modos** confirma la excepción siempre que se cumplan los requisitos de **FR-GEO-13**.
* **FR-GEO-15**: Al abrir la cédula PDF, centrar el croquis en el predio y usar el mayor acercamiento que mantenga el polígono completo y un margen para sus vértices. Permitir alejarlo desde la vista previa y volver al máximo encuadre. La captura debe conservar la vista de trabajo del mapa una vez terminada.
* **FR-GEO-16**: El encabezado y el sello de la cédula deben mostrar el número de la notaría configurada en **Administración General → Identidad Notarial**. El encabezado incluye el nombre y título del titular y la entidad federativa cuando están disponibles. Si la identidad no puede cargarse, usar un membrete genérico sin número ni datos de otra notaría. Véase [Identidad Notarial](../15-identidad-notarial/spec.md).
* **FR-GEO-17**: En la vista principal, colocar **Citar para ubicación** al extremo derecho del encabezado de Georreferenciación. Colocar los lotes, **Agregar lote** y **Pantalla completa** en la barra de lotes. Ubicar el mapa a la izquierda del panel en escritorio y apilar ambos en pantallas estrechas. Sobre el mapa, poner la búsqueda y los controles de ubicación y capa arriba, con las herramientas de trazado abajo. Mostrar la superficie calculada al inicio de **Datos**, **Cédula PDF** a la izquierda de **Eliminar lote** en la cabecera del panel y **Guardar predio** en su pie. Los botones secundarios usan la misma variante de contorno y el mismo tamaño. **Eliminar lote** conserva el color de eliminación.
* **FR-GEO-18**: **Medir distancia** muestra una línea y una etiqueta con la distancia en metros junto al extremo móvil. La vista previa se actualiza al arrastrar desde el punto inicial o al mover el puntero tras marcarlo con un clic. Soltar después de un arrastre o marcar el punto final fija la medida. Desactivar la herramienta borra la línea y la etiqueta, recupera el desplazamiento habitual del mapa y vuelve a habilitar el arrastre de los vértices si el predio permite edición. La medición no modifica el polígono.

## 4. Escenarios de aceptación

| Escenario | Resultado esperado |
|---|---|
| Seleccionar otro lote con geometría guardada y luego agregar uno nuevo | El primero se dibuja y encuadra. El nuevo se abre vacío con **Dibujar polígono** disponible. |
| Trazar cuatro lados en pantalla completa y pulsar el primer punto | El trazo se cierra, se muestran cuatro vértices y el mapa conserva el centro y el zoom. |
| Arrastrar el primer vértice de un polígono recién cerrado o ya guardado en cualquiera de las dos vistas | El vértice está listo para arrastrar. El contorno sigue el movimiento, conserva el cierre y recalcula superficie y centroide al soltar sin cambiar el encuadre. |
| Iniciar un trazo desde pantalla completa con el panel de datos abierto y pulsar **Cancelar** | Se retiran los vértices temporales y vuelven la barra de herramientas habitual y el panel de datos. |
| Medir distancia sobre un predio trazado, por arrastre o con dos clics | La línea y los metros se actualizan durante el movimiento y quedan fijos al terminar. El polígono conserva su forma y sus vértices vuelven a ser arrastrables al salir de la herramienta si se permite editar. |
| Guardar cuatro lados con tres colindancias completas | Se abre el diálogo con ambos conteos. **Revisar colindancias** regresa a la lista sin guardar. La confirmación explícita permite persistir. |
| Guardar un polígono válido con dos colindancias completas | El botón permanece deshabilitado y la vista indica el requisito pendiente. |
| Pulsar **Enter** con el campo vacío o con solo espacios | El editor de colindancia sigue abierto y la lista conserva sus registros. |
| Abrir la cédula con un predio delimitado y una notaría configurada | El croquis incluye todos los vértices y el número del administrador coincide entre el encabezado y el sello. |
| Usar pantalla completa en escritorio de 1915 × 930 y móvil de 320 × 568 | El encabezado, mapa y pie caben en la vista. Los controles del panel flotante permanecen accesibles al paginar las colindancias. |
| Comparar las acciones en ambas vistas con un predio guardado y permisos de edición | **Citar para ubicación** está en el encabezado de la vista normal. **Cédula PDF** y **Eliminar lote** están juntas en la cabecera del panel de esa misma vista. En pantalla completa, el pie muestra el estado del polígono y **Guardar predio**, con **Editar datos del predio** disponible al cerrar el panel. |
| Entrar a pantalla completa, cerrar el formulario y reabrirlo | El panel abre al entrar. Al cerrarlo aparece **Editar datos del predio** en el pie. Al pulsar el botón se recuperan la pestaña y el borrador, y el botón se oculta. En solo lectura, el botón de reapertura se llama **Ver datos del predio**. |
| Seleccionar **Colindancias** o **Fachada** en la vista normal y alternar con pantalla completa | Se conserva la pestaña activa y el borrador del predio. |

---

## 5. Requerimientos No Funcionales (NFR)

* **NFR-GEO-01**: Cero errores de hidratación SSR en Nuxt (Leaflet cargado estrictamente del lado del cliente).
* **NFR-GEO-02**: Tiempos de cálculo de área y distancias menores a 50ms en cliente.
* **NFR-GEO-03**: Cobertura de pruebas unitarias para utilidades geométricas, composables y componentes.

## 6. Referencias de diseño

Las referencias vigentes para pantalla completa son **Georreferenciación Pantalla Completa — Propuesta Mejorada** (`874b03e20f68419088b763a8dd669ff1`), **Georreferenciación Pantalla Completa — Tab Colindancias** (`73e727d1e0bd4a09aeeeddf79055c04b`) y **Modal Agregar Colindancia — Georreferenciación** (`f16cb5cc365947fb84e5e8e4296c919b`). Se conserva el panel flotante al adaptar estas referencias al mapa interactivo. [Proyecto en Stitch](https://stitch.withgoogle.com/projects/2333330112401314472)

La vista principal toma como referencia **Georreferenciación — Propuesta Mejorada de Mapa y Panel** (`c34952ec60e64596975dca6832570147`). [Pantalla en Stitch](https://stitch.withgoogle.com/projects/2333330112401314472?screen=c34952ec60e64596975dca6832570147)

La distribución de las acciones y su visibilidad en cada vista se rigen por **FR-GEO-11**, **FR-GEO-12** y **FR-GEO-17**.

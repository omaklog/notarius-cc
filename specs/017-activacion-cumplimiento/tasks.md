---
description: "Tareas de implementación para la activación independiente de Cumplimiento PLD/UIF y Avisos SAT/UIF"
---

# Tareas — Activación de módulos de cumplimiento

**Entrada** [Especificación](spec.md), [plan](plan.md), [investigación](research.md), [modelo de datos](data-model.md), [contrato](contracts/modulos-cumplimiento.md) y [guía de validación](quickstart.md).

**Formato** `Tnnn [P] [USn]`. `[P]` identifica tareas que pueden avanzar en paralelo una vez cumplidas sus dependencias. Las rutas se indican desde la raíz del repositorio. Las pruebas cubren los recorridos de aceptación y los puntos donde cambian permisos o validaciones.

## Fase 1 — Preparación

- [X] T001 Solicitar en Stitch el diseño de Administración General, los controles de módulos y su guardado, los estados de acceso desactivado y el recorrido del menú a la pestaña de escritura. Incluir roles destinatarios y paleta institucional según `.specify/memory/constitution.md`. Registrar la referencia y los estados en `specs/017-activacion-cumplimiento/plan.md` antes de modificar las pantallas.
- [X] T002 [P] Preparar datos de prueba reutilizables para cuentas con acceso administrativo, alcance global, alcance propio y sin permisos, dos escrituras con responsables diferentes y registros PLD/SAT existentes en `supabase/tests/fixtures/modulos_cumplimiento.sql`. Usarlos solo en pruebas y separar la instalación nueva de la actualización según `specs/017-activacion-cumplimiento/quickstart.md`.

## Fase 2 — Base compartida

- [X] T003 Crear `configuracion_modulos_cumplimiento` con dos claves permitidas, revisión, identidad estable y metadatos. Restringir escrituras directas, exponer `fn_mis_modulos_cumplimiento` para autenticados y crear una comprobación de estado reutilizable para operaciones protegidas. Distinguir configuración pendiente de un módulo explícitamente desactivado en `supabase/migrations/20260818000000_configuracion_modulos_cumplimiento.sql`. Cubre FR-001, FR-004 y FR-009.
- [X] T004 [P] Implementar el aprovisionamiento explícito, idempotente y restringido al despliegue. Sembrar ambos módulos desactivados en instalaciones locales nuevas mediante `supabase/seed.sql`. En `scripts/deploy-vm.sh`, exigir y verificar el modo de instalación nueva o actualización al inicializar, conservar filas personalizadas y completar la inicialización antes de habilitar la aplicación. La actualización conserva los módulos activos sin reiniciar la base. Depende de T003. Cubre FR-003.
- [X] T005 [P] Implementar en `app/composables/useModulosCumplimiento.ts` una lectura compartida por sesión, separación entre carga, error y estado efectivo, y actualización al navegar, recuperar el foco, guardar o recibir un rechazo por desactivación. Evitar que respuestas antiguas sustituyan una configuración recién guardada y descartar el estado al cambiar de sesión. Depende de T003. Cubre FR-004 y FR-009.
- [X] T006 Verificar ambos modos de aprovisionamiento, una segunda ejecución sobre una elección guardada, la lectura autenticada y el fallo de configuración incompleta en `supabase/tests/modulos_cumplimiento_inicializacion.sql`. Depende de T002, T003 y T004.

**Punto de control.** El servidor dispone de dos estados inicializados y la interfaz puede consultarlos. Ninguna historia requiere crear otra fuente de configuración.

## Fase 3 — US1 · Configurar los módulos de la notaría (P1)

**Objetivo.** Un usuario autorizado puede activar o desactivar uno o ambos módulos, guardar la decisión y consultar el historial.

**Prueba independiente.** Activar solo PLD/UIF, volver a iniciar sesión y verificar que Avisos SAT/UIF sigue desactivado. Revisar el registro de auditoría y comprobar que una cuenta sin acceso administrativo o un guardado en conflicto no cambia la configuración.

- [X] T007 [P] [US1] Preparar pruebas del contrato administrativo para permisos, valores inválidos, duplicados, revisiones, cambios concurrentes en módulos distintos, reintentos sin duplicar auditoría y reversión de lotes fallidos en `supabase/tests/modulos_cumplimiento_configuracion.sql`. Usar T002 y el contrato de guardado. Cubre FR-001, FR-002 y FR-009.
- [X] T008 [P] [US1] Preparar pruebas de los controles independientes, persistencia confirmada, error de guardado, conflicto y recarga del estado en `tests/unit/pages/administracion-general/modulos-cumplimiento.spec.ts`. Usar el contrato de panel y un cliente simulado. Cubre FR-001 y FR-009.
- [X] T009 [US1] Implementar `fn_guardar_modulos_cumplimiento` con `administracion.acceso`, validación de revisiones por fila y guardado atómico. En la misma transacción, registrar cada cambio efectivo de módulo, actor, fecha, estado anterior y nuevo en `audit_log`. Habilitar la lectura administrativa del historial en `supabase/migrations/20260819000000_guardado_modulos_cumplimiento.sql`. Depende de T003 y T007. Cubre FR-002 y FR-009.
- [X] T010 [US1] Añadir la entrada en `app/pages/administracion-general/index.vue` e implementar `app/pages/administracion-general/modulos-cumplimiento.vue` con acceso administrativo, dos controles, guardado en lote e historial de cambios. Mostrar el resultado confirmado y recargar ante conflicto. Usar el diseño de T001 y la fuente compartida de T005. Integrar T009 y ejecutar T008. Cubre FR-001 a FR-003 y FR-009.

**Punto de control.** El panel, el guardado independiente y la auditoría pueden demostrarse en un entorno de prueba.

## Fase 4 — US2 · Acceder a los módulos habilitados (P1)

**Objetivo.** El menú, las pestañas y los accesos directos reflejan disponibilidad y permisos. Las operaciones también se validan en el servidor.

**Prueba independiente.** Recorrer las cuatro combinaciones con una cuenta autorizada, repetir con permisos parciales y probar un enlace guardado y una sesión abierta al desactivar un módulo.

- [X] T011 [P] [US2] Ampliar `tests/unit/components/layout/AppDrawer.spec.ts` y `tests/unit/pages/escrituras/detalle.spec.ts` y preparar `tests/unit/pages/cumplimiento-pld/index.spec.ts` y `tests/unit/pages/avisos-sat/index.spec.ts`. Cubrir la matriz de visibilidad, permisos parciales, selección directa de PLD, acceso desactivado y retorno a una pestaña disponible. Cubre FR-004 y FR-005.
- [X] T012 [P] [US2] Preparar pruebas de permisos operativos para estados activo/desactivado, cuentas anónimas, escrituras propias/ajenas, exportaciones y archivos en `supabase/tests/modulos_cumplimiento_acceso.sql`. Usar transacciones y datos desechables de T002. Cubre FR-005, FR-006 y FR-008.
- [X] T013 [P] [US2] Aplicar disponibilidad, acción y alcance en tablas, funciones y archivos PLD en `supabase/migrations/20260820000000_acceso_modulo_pld.sql`. Sustituir políticas permisivas de `evidencias-pld` y `pld-evidencias` y verificar origen, destino y relación autorizada para cotejos y soportes reutilizados. Mantener la lectura interna de impedimentos del validador. Depende de T003 y T012. Cubre FR-005 y FR-006.
- [X] T014 [P] [US2] Aplicar disponibilidad, acción y alcance en avisos, bitácora, vistas y prefijo de acuses en `supabase/migrations/20260821000000_acceso_modulo_avisos_sat.sql`. Eliminar accesos anónimos incompatibles, hacer que las vistas apliquen permisos del invocador y diferenciar el alcance global de los registros de periodo y el permiso de informes en ceros. Proteger la autorización de exportación individual y mensual. Depende de T003 y T012. Cubre FR-005 y FR-008.
- [X] T015 [US2] Implementar la protección de destinos mediante `app/middleware/require-modulo-cumplimiento.ts` y filtrar el grupo Cumplimiento en `app/composables/useNavItems.ts` y `app/components/layout/AppDrawer.vue` según módulo activo y permiso `ver`. Usar T005 e integrar T013 y T014. Cubre FR-004 y FR-005.
- [X] T016 [P] [US2] Implementar el índice de escrituras autorizadas en `app/pages/cumplimiento-pld/index.vue` con enlaces a `/escrituras/{id}?tab=pld`. Conectar el control de acceso a `app/pages/avisos-sat/index.vue` y mostrar los mensajes según el contrato. Depende de T001 y T015. Cubre FR-004 y FR-005.
- [X] T017 [P] [US2] Condicionar pestañas y contenido operativo en `app/pages/escrituras/[id].vue` y conectar el refresco ante restricciones en `app/components/escrituras/tabs/PldTab.vue` y `app/components/escrituras/tabs/AvisosTab.vue`. Validar `?tab=pld` y regresar a la pestaña predeterminada cuando la elegida quede indisponible. Depende de T001, T005, T013, T014 y T015. Cubre FR-004 a FR-006.
- [X] T018 [US2] Autorizar cada exportación en `app/composables/useAvisosSat.ts` justo antes de generar el XML y cancelar la descarga si falla el guardado individual. Limitar los datos del XML mensual a registros autorizados y comprobar los flujos en `tests/unit/composables/useAvisosSat.spec.ts`. Depende de T014. Cubre FR-005 y FR-008.

**Punto de control.** El menú y la escritura muestran la misma configuración efectiva. Los accesos directos respetan los permisos y el estado.

## Fase 5 — US3 · Desactivar y reactivar conservando el historial (P2)

**Objetivo.** Los registros históricos y los bloqueos vigentes se conservan, y Avisos funciona independientemente de PLD cuando dispone de los datos necesarios.

**Prueba independiente.** Reactivar ambos módulos y comparar los registros con los datos originales. Validar una escritura con solo faltantes PLD, otra con un bloqueo vigente y un aviso sin evaluación PLD.

- [X] T019 [P] [US3] Preparar pruebas de transición real, faltantes, impedimentos registrados, beneficiario controlador, validaciones ajenas a PLD y conservación de registros al reactivar en `supabase/tests/modulos_cumplimiento_protocolizacion.sql`. Ampliar `tests/unit/components/escrituras/ProtocolizarButton.spec.ts` para el mensaje de reactivación. Depende de T002 y T003. Cubre FR-006 y FR-007.
- [X] T020 [P] [US3] Preparar los casos de señal pendiente, evaluación negativa y coincidencia confirmada, y su convivencia con avisos ordinarios, en ceros e históricos en `tests/unit/composables/useAvisosSatCalculos.spec.ts` y `tests/unit/components/escrituras/tabs/AvisosTab.spec.ts`. Depende de T017 para las pruebas del componente. Cubre FR-006 y FR-008.
- [X] T021 [US3] Actualizar `fn_validar_protocolizacion` en `supabase/migrations/20260822000000_protocolizacion_modulos_cumplimiento.sql`. Omitir exclusivamente los cotejos faltantes o vencidos cuando PLD esté desactivado. Conservar coincidencias confirmadas, diligencias PEP pendientes, excesos aplicables y las demás validaciones. Corregir la columna `tipo_persona`, preservar la autoridad del disparador y comprobar que las altas se inician en borrador. Mostrar el motivo y la instrucción de reactivación en `app/components/escrituras/ProtocolizarButton.vue`. Depende de T013 y T019. Cubre FR-007.
- [X] T022 [P] [US3] Implementar la señal LPB derivada de tres estados con permisos de Avisos y acceso a la escritura, preservando coincidencias vigentes y sin revelar el detalle de PLD, en `supabase/migrations/20260823000000_senal_lpb_avisos_sat.sql`. Depende de T013 y T014. Cubre FR-006 y FR-008.
- [X] T023 [US3] Consumir la señal de tres estados en `app/composables/useAvisosSat.ts` y mostrar «Pendiente de evaluación» en `app/components/escrituras/tabs/AvisosTab.vue`, conservando el cálculo ordinario, los informes en ceros y los avisos existentes. Ejecutar T020 y comprobar rechazos por permiso. Depende de T017, T018 y T022. Cubre FR-006 y FR-008.

**Punto de control.** La reactivación recupera el historial y el validador conserva los bloqueos registrados. Avisos sigue disponible con PLD apagado para los casos con datos suficientes.

## Fase 6 — Validación y entrega

- [X] T024 Actualizar los comandos de aprovisionamiento y ejecución en `specs/017-activacion-cumplimiento/quickstart.md` según la implementación. Ejecutar la matriz completa en Supabase local desechable, con instalación nueva y actualización, y contrastar FR-001 a FR-009 y SC-001 a SC-004. Depende de T006 y de las tres historias.
- [X] T025 [P] Ejecutar la suite completa con `npm test` según `package.json`. Corregir regresiones de permisos, navegación y operaciones antes de integrar. Depende de las tres historias y puede avanzar mientras se ejecutan las pruebas de integración de T024.
- [X] T026 Registrar el resultado de aceptación y la secuencia de puesta en servicio en `specs/017-activacion-cumplimiento/quickstart.md`. Confirmar que esquema y aprovisionamiento se aplican antes de reanudar el tráfico y que la actualización conserva los datos. Depende de T024 y T025.

## Dependencias y orden de ejecución

- **Preparación → base compartida.** Terminar T001 y T002. Completar T003 antes de T004 y T005. T006 verifica el aprovisionamiento.
- **Base → US1 y US2.** US1 prueba la edición administrativa. US2 puede usar estados preparados desde el servidor. El guardado administrativo se incorpora para la prueba conjunta.
- **US2 → US3.** La rama de protocolización necesita la protección PLD de T013. La señal LPB necesita las protecciones de T013 y T014. T023 sigue a la integración de las pestañas, la exportación de Avisos y la señal.
- **US1 + US2 + US3 → validación y entrega.** Las tres historias forman un solo cambio de producto listo para instalar. Las pruebas con bases nuevas y actualizadas son parte de la entrega.

## Ejecución en paralelo por historia

- **US1** — T007 y T008 pueden prepararse a la vez. T009 implementa el servidor y T010 integra el panel.
- **US2** — T011 y T012 prueban superficies distintas. Tras T012, T013 y T014 se ejecutan en paralelo. Tras T015, T016 y T017 desarrollan rutas y detalle en archivos distintos.
- **US3** — T019 y T020 preparan pruebas de protocolización y Avisos en paralelo una vez satisfechas sus dependencias. T021 y T022 usan migraciones distintas. T023 espera el contrato de la señal y las tareas que modifican los mismos componentes.

## Estrategia de implementación

1. **MVP demostrable en pruebas** — Preparación, base compartida y US1. Validar guardado independiente, permisos administrativos, estados iniciales y auditoría.
2. **Experiencia completa de acceso** — US2. Verificar menú y escritura con las cuatro combinaciones y probar que el servidor aplica el estado efectivo.
3. **Entrega mínima a una notaría** — Completar US3 y la validación transversal antes de habilitar los controles en una instalación operativa. Así la desactivación puede usarse junto con la protocolización, los avisos y el historial.

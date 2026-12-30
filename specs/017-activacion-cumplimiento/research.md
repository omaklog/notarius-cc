# Investigación — Activación de módulos de cumplimiento

## R1. Estado institucional y arranque

**Decisión.** Crear dos filas de configuración institucional, una por clave de módulo. La migración compartida crea el esquema. El aprovisionamiento declara explícitamente si es una instalación nueva o una actualización y completa, en una transacción, las filas que falten con ambos estados desactivados o activos, respectivamente. La inicialización es idempotente y conserva las decisiones guardadas. El arranque debe verificar que existen ambas filas antes de habilitar tráfico. Un estado sin inicializar produce un error de configuración, también en la validación de protocolización.

**Motivo.** Cada despliegue contiene una notaría. La fila de identidad se siembra durante la reproducción de migraciones, incluso en instalaciones nuevas. La presencia de perfiles, escrituras o datos PLD tampoco demuestra si la instalación es nueva. El flujo local de instalación nueva puede iniciar ambas filas en el seed. Una instalación nueva de producción usa el aprovisionamiento explícito sin cargar datos de demostración.

**Alternativas evaluadas.** Inferir el estado por el historial de migraciones durante su reproducción, por datos operativos o por la fila de identidad. Ampliar la fila de identidad acoplaría disponibilidad operativa al caché de marca y dificultaría auditar cada módulo.

Referencia — [Patrón de configuración institucional](../../supabase/migrations/20260815000000_identidad_notarial.sql).

## R2. Permisos, actualización y auditoría

**Decisión.** Reutilizar `administracion.acceso` para guardar y consultar la auditoría. Los usuarios autenticados reciben los dos estados, sin datos de auditoría. La operación de guardado valida claves, booleanos y revisiones, actualiza únicamente cambios efectivos y registra cada cambio en `audit_log` dentro de la misma transacción. La lectura del cliente se comparte entre navegación, escritura y panel, se renueva al navegar o reactivar la ventana, y se actualiza tras guardar o recibir un rechazo por estado. Todas las operaciones protegidas verifican el estado efectivo en el servidor.

**Motivo.** Coincide con Administración General y evita que una sesión abierta pueda operar con permisos o configuración antiguos. Las revisiones solo de filas modificadas preservan cambios concurrentes realizados sobre módulos distintos.

**Alternativas evaluadas.** Usar permisos por nombre de rol, una preferencia local o una suscripción en tiempo real. Los controles en cliente resuelven la presentación y el servidor decide la autorización.

Referencias — [Acceso a Administración General](../../app/middleware/require-admin.ts) y [permisos y auditoría](../../supabase/migrations/20260727010000_usuarios_roles_permisos.sql).

## R3. Superficies operativas y accesos directos

**Decisión.** Sustituir las políticas permisivas de datos operativos en el alcance de esta función. Verificar permisos, estado y alcance de escritura en tablas, vistas, funciones con privilegios elevados y objetos protegidos. Las vistas de avisos deben aplicar los permisos del invocador. Para PDF de acuses, proteger exclusivamente el prefijo de Avisos SAT/UIF dentro de `expedientes` y comprobar la escritura o el periodo mediante el registro autorizado. Revisar las políticas de ambos buckets de evidencias, `pld-evidencias` y `evidencias-pld`, y la autorización de origen y destino de `fn_obtener_screening_vigente` y `fn_importar_screening_pld`. Reautorizar la generación de XML individual y mensual, incluso si el navegador puede construir el XML con datos ya cargados. En generación individual, un fallo al guardar el aviso impide la descarga. Las copias ya descargadas quedan fuera del control de la aplicación.

**Motivo.** Las políticas permisivas se combinan y deben reemplazarse o dejar de otorgar acceso. Hoy las tablas de avisos y sus vistas admiten lecturas anónimas, mientras que las tablas operativas PLD conceden acceso amplio. Ocultar enlaces por sí solo no satisface FR-005.

**Alternativas evaluadas.** Añadir validaciones solo al menú o colocar toda la lógica detrás de un único permiso global. Se conservan los permisos por acción y el alcance por escritura. Los informes en ceros se gestionan con su permiso específico y su consulta se reserva al alcance global.

Referencias — [Políticas de PLD](../../supabase/migrations/20260730000000_cumplimiento_pld.sql), [políticas de Avisos SAT/UIF](../../supabase/migrations/20260811000000_avisos_sat.sql), [exportación y acuses](../../app/composables/useAvisosSat.ts).

## R4. Protocolización con PLD desactivado

**Decisión.** Modificar la función canónica `fn_validar_protocolizacion`, compartida por la interfaz y el disparador de la transición. Con PLD desactivado omitir el bloque B de cotejos incompletos o vencidos. Conservar las coincidencias bloqueantes, las diligencias PEP registradas pendientes y los excesos de efectivo registrados aplicables. Mantener comparecientes, beneficiario controlador, porcentajes, georreferenciación, expediente/cotejo y trámites. La función sigue leyendo internamente bloqueos aunque el módulo operativo quede cerrado. Su llamada desde la interfaz exige acceso a la escritura y responde solo con los motivos operativos. El disparador sigue validando la transición.

**Motivo.** La falta de captura y los impedimentos registrados son casos distintos en FR-007. La función vigente consulta `comparecientes.tipo` en su rama para personas morales, mientras el esquema usa `tipo_persona`. La modificación debe corregir esa referencia y probarla para no impedir la validación en actos traslativos o vulnerables.

**Alternativas evaluadas.** Omitir todo el bloque PLD o cambiar únicamente el botón. La primera alternativa elimina bloqueos registrados y la segunda deja divergencia con el disparador.

Referencias — [Validador vigente](../../supabase/migrations/20260806000000_fix_fn_validar_protocolizacion.sql), [disparador de Escrituras](../../supabase/migrations/20260728000000_escrituras.sql), [tipo de compareciente](../../supabase/migrations/20260729000000_comparecientes_fiscalizacion.sql).

## R5. Avisos SAT/UIF con PLD desactivado

**Decisión.** Entregar a Avisos SAT/UIF solo una señal autorizada por escritura con tres valores: coincidencia confirmada, evaluación sin coincidencia o pendiente de evaluación. Priorizar coincidencias registradas. Mostrar evaluación pendiente cuando no hay evidencia suficiente o cuando falla la consulta de un usuario autorizado. Rechazar el acceso a escrituras fuera del alcance del usuario. La señal usa comprobación dedicada de Avisos y de acceso a la escritura, sin entregar detalles de screening. El cálculo ordinario y los informes en ceros siguen funcionando donde exista información suficiente. Los avisos, los acuses y las fechas ya registrados se conservan.

**Motivo.** `useAvisosSat` interpreta una consulta vacía o fallida de PLD como ausencia de coincidencia. El estado pendiente evita esa equivalencia y permite que Avisos siga operando de forma independiente.

**Alternativas evaluadas.** Exigir PLD activo como prerrequisito de Avisos o exponer las consultas PLD completas a usuarios de Avisos. Ambas decisiones excederían la dependencia real.

Referencia — [Carga y dictamen de avisos](../../app/composables/useAvisosSat.ts).

## R6. Destino de la entrada Cumplimiento PLD

**Decisión.** Dar al enlace existente `/cumplimiento-pld` un índice operativo compacto de escrituras visibles, con acceso a su pestaña PLD mediante navegación interna. Reutilizar la consulta y presentación del listado de escrituras donde sea posible. Mantener la vista actual de Avisos SAT/UIF. Antes de programar los cambios visuales, solicitar a Stitch el panel, los estados desactivados y el flujo entre menú e instrumento, con las pautas visuales institucionales.

**Motivo.** El menú ya apunta a `/cumplimiento-pld`, pero el repositorio no tiene una página para esa ruta. La especificación requiere que el módulo activo sea accesible desde el menú.

**Alternativas evaluadas.** Activar el enlace existente sin destino o enviarlo al listado genérico sin una forma directa de abrir PLD. Un índice mínimo cumple el recorrido solicitado sin construir un tablero de métricas.

Referencias — [Navegación actual](../../app/composables/useNavItems.ts) y [detalle de escritura](../../app/pages/escrituras/%5Bid%5D.vue).

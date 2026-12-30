# Especificación de funcionalidad — Activación de módulos de cumplimiento

**Rama de referencia** `development`  
**Fecha** 2026-12-05  
**Estado** Borrador validado para planificación  
**Solicitud** Ofrecer los módulos de cumplimiento como opción para la notaría y permitir activarlos desde Configuración del sistema, tanto en el menú como dentro de las escrituras.

## Escenarios de usuario y pruebas

### Historia 1 — Configurar los módulos de la notaría (prioridad P1)

Como responsable autorizado de la notaría, quiero activar o desactivar **Cumplimiento PLD/UIF** y **Avisos SAT/UIF** desde Administración General, para elegir las herramientas que usará mi equipo.

**Prioridad.** Una decisión en Configuración del sistema debe aplicarse a toda la notaría.

**Prueba independiente.** Un administrador cambia un módulo, vuelve a abrir la configuración y comprueba que otro usuario ve la nueva disponibilidad según sus permisos.

1. **Dado** un usuario autorizado para administrar la configuración, **cuando** abre la sección «Módulos de cumplimiento», **entonces** ve un control y el estado guardado de cada módulo.
2. **Dados** ambos módulos desactivados, **cuando** se activa solo PLD/UIF y se guardan los cambios, **entonces** PLD/UIF queda activo y Avisos SAT/UIF conserva su estado. El resultado se mantiene al volver a iniciar sesión y el historial de cambios registra la activación.
3. **Dado** un usuario sin autorización para administrar la notaría, **cuando** intenta cambiar la configuración, incluso desde un acceso directo, **entonces** el sistema rechaza el cambio y conserva los estados guardados.
4. **Dada** una notaría sin configuración previa, **cuando** abre el panel por primera vez, **entonces** ambos módulos figuran desactivados en una instalación nueva y activos si se trata de una actualización de una instalación que ya ofrecía ambos módulos.

### Historia 2 — Acceder a los módulos habilitados (prioridad P1)

Como usuario de la notaría, quiero encontrar los mismos módulos habilitados en el menú y en el detalle de una escritura, para saber qué funciones puedo usar.

**Prioridad.** El menú y el detalle de la escritura deben reflejar una misma elección.

**Prueba independiente.** Comprobar con un mismo usuario las cuatro combinaciones de activación y repetir la revisión con un usuario que carece de permiso de consulta para uno de los módulos.

1. **Dado** un módulo activo y un usuario con el permiso de consulta correspondiente, **cuando** abre el menú lateral y una escritura accesible, **entonces** encuentra la entrada del módulo en el grupo «Cumplimiento» y la pestaña correspondiente en la escritura.
2. **Dados** ambos módulos desactivados, **cuando** el usuario abre el menú o una escritura, **entonces** se oculta el grupo «Cumplimiento» y desaparecen ambas pestañas de la escritura. Los módulos restantes siguen disponibles según sus permisos.
3. **Dado** un módulo desactivado, **cuando** un usuario entra por un enlace guardado, **entonces** el sistema le indica que el módulo está desactivado para la notaría.
4. **Dado** un módulo activo y un usuario sin permiso para consultarlo, **cuando** revisa el menú, la escritura o un enlace directo, **entonces** la entrada y la pestaña quedan ocultas y el acceso directo se rechaza.

### Historia 3 — Desactivar y volver a activar sin perder el trabajo previo (prioridad P2)

Como notario, quiero desactivar y reactivar un módulo conservando el trabajo de mi equipo, para poder retomar los registros y mantener la continuidad del protocolo.

**Prioridad.** La decisión de usar un módulo debe ser reversible y respetar los estados registrados.

**Prueba independiente.** Preparar una escritura con evidencias PLD, un aviso con acuse y un borrador sin evaluación PLD. Cambiar la configuración y comprobar el historial y los resultados de la validación de protocolización.

1. **Dados** expedientes PLD o avisos existentes, **cuando** se desactiva y luego se reactiva el módulo, **entonces** vuelven a estar disponibles para los usuarios autorizados con los mismos datos, evidencias, acuses y estados.
2. **Dado** un borrador sin evaluación PLD que cumple las demás condiciones, **cuando** PLD/UIF está desactivado y se intenta protocolizar, **entonces** la falta de capturas en ese módulo deja de ser motivo de rechazo. La escritura conserva su estado de evaluación previo.
3. **Dado** un borrador con un bloqueo PLD vigente previamente registrado, **cuando** se desactiva PLD/UIF y se intenta protocolizar, **entonces** el bloqueo se conserva y el sistema explica que el módulo debe reactivarse para revisar el impedimento.
4. **Dado** que Avisos SAT/UIF está activo y PLD/UIF está desactivado, **cuando** un usuario consulta avisos, **entonces** puede trabajar con los avisos y datos disponibles. Las nuevas señales que dependan de una evaluación PLD se muestran como no evaluadas si faltan esos datos.

### Casos límite

- Si falla el guardado de la configuración, el panel informa el error y muestra los últimos estados guardados.
- Si se desactiva un módulo mientras un usuario tiene su pestaña abierta, el siguiente intento de usarlo informa el cambio. Al volver al detalle, el usuario queda en una sección disponible.
- Un permiso de rol habilita el acceso individual dentro de un módulo activo. El estado del módulo se comparte entre usuarios de la notaría y se aplica también a sesiones abiertas en su siguiente acceso o acción relevante.

## Requisitos

### Requisitos funcionales

- **FR-001** — Administración General debe ofrecer una sección «Módulos de cumplimiento» con un control independiente y un estado visible para **Cumplimiento PLD/UIF** y **Avisos SAT/UIF**. Los cambios se aplican al guardarlos.
- **FR-002** — Solo los usuarios con acceso autorizado a la configuración de la notaría pueden modificar los estados. Cada cambio guardado registra quién lo hizo, cuándo, el módulo afectado y sus estados anterior y nuevo.
- **FR-003** — Cada módulo inicia desactivado en nuevas instalaciones. Una notaría que actualiza una instalación donde los dos módulos ya estaban disponibles conserva ambos activos inicialmente.
- **FR-004** — El menú lateral y las pestañas del detalle de la escritura deben mostrar cada módulo únicamente si está activo y el usuario tiene permiso para consultarlo. El grupo «Cumplimiento» se muestra cuando el usuario tiene al menos una entrada disponible. Las acciones de cada módulo mantienen sus permisos específicos.
- **FR-005** — Si un módulo está desactivado, sus pantallas operativas y las acciones propias del módulo quedan indisponibles incluso por acceso directo o desde una sesión previamente abierta. El sistema informa la desactivación al intentar usarlo. Si solo falta permiso, el sistema rechaza el acceso según las reglas del rol.
- **FR-006** — Cambiar la configuración debe conservar los registros, evidencias, acuses, auditoría y estados existentes. Al reactivar, los usuarios autorizados recuperan el acceso operativo a esos registros.
- **FR-007** — Con PLD/UIF activo se aplican sus validaciones de protocolización existentes. Con PLD/UIF desactivado, la falta de capturas en el módulo deja de impedir la protocolización. Se conservan los bloqueos PLD vigentes ya registrados y las validaciones ajenas al módulo. La desactivación no genera evaluaciones, autorizaciones ni estados de cumplimiento.
- **FR-008** — Con Avisos SAT/UIF desactivado, no se pueden generar, exportar ni actualizar avisos desde sus flujos operativos. Si Avisos SAT/UIF queda activo con PLD/UIF desactivado, las funciones con datos suficientes siguen disponibles. Cuando un resultado dependa de una evaluación PLD inexistente, se informa que está pendiente de evaluación.
- **FR-009** — La configuración debe reflejar los estados guardados para toda la notaría. Tras un error de guardado, el sistema informa el fallo y conserva la configuración efectiva anterior.

### Entidades principales

- **Configuración de módulos de la notaría** — Estado activo o desactivado de Cumplimiento PLD/UIF y Avisos SAT/UIF.
- **Cambio de configuración** — Módulo, estado anterior, estado nuevo, fecha y usuario responsable del cambio.
- **Registros de cumplimiento existentes** — Evaluaciones, evidencias, bloqueos, avisos y acuses vinculados a los flujos vigentes. Su ciclo de conservación es independiente del estado del módulo.

## Criterios de éxito

### Resultados medibles

- **SC-001** — Un administrador puede localizar la sección y guardar la activación de cualquiera de los dos módulos en menos de un minuto desde Administración General.
- **SC-002** — En las cuatro combinaciones de activación, el menú y el detalle de la escritura muestran las opciones correctas para usuarios con y sin permisos de consulta. El 100 % de intentos de acceso operativo por enlace directo a un módulo desactivado se rechaza.
- **SC-003** — Al desactivar y volver a activar cada módulo, se recupera el 100 % de los registros de la muestra, con los mismos estados y evidencias.
- **SC-004** — En los escenarios de prueba de protocolización, faltantes exclusivos del módulo desactivado no bloquean el borrador, los bloqueos PLD vigentes registrados siguen impidiendo el avance y las demás validaciones conservan su resultado.

## Supuestos

- La elección aplica a toda la notaría. Los módulos son opcionales e independientes, con los estados iniciales definidos en FR-003. Los permisos por rol siguen determinando qué puede consultar o hacer cada usuario.
- La activación se limita a Cumplimiento PLD/UIF y Avisos SAT/UIF. Los avisos notariales de comunicación, las notificaciones generales y los demás módulos quedan fuera del cambio. La contratación comercial y la facturación de módulos quedan fuera del alcance.
- La configuración define qué herramientas usa la notaría en el sistema. La gestión que la notaría realice fuera del sistema queda fuera del alcance.
- La funcionalidad depende de [Escrituras](../03-escrituras/spec.md), [Cumplimiento PLD/UIF](../05-cumplimiento-pld/spec.md), [Avisos SAT/UIF](../11-avisos-sat/spec.md) y los permisos de [Usuarios, roles y permisos](../02-usuarios-roles/spec.md).

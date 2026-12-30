# Contrato — Configuración y uso de módulos de cumplimiento

## Panel de Administración General

- **Destino** `/administracion-general/modulos-cumplimiento`. Disponible con `administracion.acceso`.
- **Controles** Mostrar el estado guardado de «Cumplimiento PLD/UIF» y «Avisos SAT/UIF». El usuario puede modificar uno o ambos y guardar juntos. Informar confirmación, error de guardado o conflicto de actualización.
- **Lectura** La operación `fn_mis_modulos_cumplimiento` devuelve `[{ modulo, activo, revision }]` con ambas claves para usuarios autenticados. Un estado sin inicializar muestra un error operativo.
- **Guardado** La operación `fn_guardar_modulos_cumplimiento` recibe `p_cambios` con elementos `{ modulo, activo, revision }`. Comprueba `administracion.acceso`, valida claves, valores y revisiones, y devuelve la lista completa confirmada. Los errores de validación, permiso o conflicto no dejan cambios parciales. La interfaz recupera el estado efectivo antes de continuar.
- **Auditoría** Cada diferencia real queda disponible en la bitácora administrativa con módulo, valores previo y nuevo, fecha y actor.

## Navegación y escritura

| PLD/UIF | Avisos SAT/UIF | Entradas y pestañas para un usuario con ambos permisos |
| --- | --- | --- |
| Desactivado | Desactivado | Grupo «Cumplimiento» oculto y sin pestañas PLD ni Avisos. |
| Activado | Desactivado | Entrada «Cumplimiento PLD/UIF» y pestaña «Cumplimiento PLD». |
| Desactivado | Activado | Entrada y pestaña «Avisos SAT/UIF». |
| Activado | Activado | Ambas entradas y ambas pestañas. |

La presentación aplica también `pld.ver` o `avisos_sat.ver`. La página `/cumplimiento-pld` presenta las escrituras visibles para PLD con acceso a `/escrituras/{id}?tab=pld`. El detalle valida esa selección y usa la pestaña predeterminada si PLD queda indisponible. La ruta de Avisos conserva su destino. Los accesos directos comprueban disponibilidad y permiso. Una acción rechazada por desactivación presenta «El módulo está desactivado para esta notaría» y refresca la disponibilidad. Una acción denegada por permisos informa que el usuario carece de acceso.

## Operaciones y archivos

- **PLD/UIF** Aplicar estado, permiso por acción y alcance en lecturas, evaluaciones, cotejos, reutilización, diligencias y objetos de evidencia. Para reutilización, la autorización cubre las escrituras de origen y destino. La lectura de un soporte reutilizado requiere que exista una relación autorizada con el expediente consultado.
- **Avisos SAT/UIF** Aplicar el permiso existente por acción en datos de avisos, bitácora, vistas, informes en ceros, acuses y XML individual o mensual. El alcance `propias` se resuelve por escritura. Los registros de periodo sin escritura requieren alcance global para su consulta y permiso específico para generar informes en ceros. Los acuses solo se acceden por el registro autorizado. El XML mensual incluye exclusivamente filas autorizadas.
- **Señal LPB para Avisos** La operación interna que abastece el dictamen recibe una escritura accesible y devuelve únicamente el valor de señal definido en el [modelo](../data-model.md). Requiere Avisos activo y los permisos aplicables. Una coincidencia confirmada conserva su prioridad. Una evaluación pendiente se comunica como tal y no se traduce a ausencia de coincidencia.
- **Protocolización** La vista previa y la transición real comparten el validador. Con PLD inactivo se omiten los faltantes de cotejo y se mantienen los impedimentos registrados y las validaciones ajenas a PLD. Los motivos resolubles en PLD indican que el módulo debe reactivarse para revisarlos.

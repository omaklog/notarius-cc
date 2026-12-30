# Guía de validación — Activación de módulos de cumplimiento

Esta guía se ejecuta después de implementar el [plan](plan.md). Usar bases locales desechables y datos de prueba.

## Preparación

1. Tener el repositorio, las dependencias instaladas, Docker activo y el entorno local configurado según el [README](../../README.md).
2. Preparar tres sesiones: una con acceso de administración, otra con permisos operativos globales y otra con permisos limitados a escrituras propias. Preparar también una cuenta sin permisos de cumplimiento. Pueden configurarse roles de prueba con los permisos vigentes.
3. Preparar dos escrituras de responsables distintos, evidencias PLD, una coincidencia confirmada vigente, un aviso individual con acuse, un informe en ceros y un borrador que cumpla las condiciones ajenas a PLD.

```sh
yarn install
yarn db:start
npm run dev
```

## Verificar instalaciones y actualizaciones

1. **Instalación nueva.** En una base local desechable, ejecutar `yarn db:reset`. Abrir Administración General y comprobar que ambos módulos están desactivados. Para aprovisionar una instalación nueva sin datos de demostración, ejecutar `select public.fn_inicializar_modulos_cumplimiento('nueva');` con el propietario de la base después de aplicar las migraciones.
2. **Actualización.** Aplicar las migraciones con `npx supabase migration up --local` y ejecutar `select public.fn_inicializar_modulos_cumplimiento('actualizacion');` con el propietario de la base. Ambos módulos quedan activos inicialmente y los datos se conservan. Repetir el aprovisionamiento después de desactivar uno. Debe mantenerse la elección guardada.
3. **Falta de inicialización.** En un entorno de prueba que solo recibió la migración, comprobar que la aplicación indica configuración pendiente y que el validador no interpreta ese estado como PLD explícitamente desactivado.

En la VM, `bash scripts/deploy-vm.sh --modo-cumplimiento actualizacion` aplica las migraciones, completa la configuración y comprueba ambas filas antes de volver a desplegar el frontend. Realizar la actualización con el frontend detenido durante el mantenimiento. Una vez inicializada la notaría se puede desplegar sin indicar el modo. Usar `--reset` únicamente en el entorno local desechable.

## Verificar panel, menú y escrituras

1. Abrir **Administración General → Módulos de cumplimiento**. Guardar cada combinación de los dos controles y contrastar menú y pestañas con la [matriz de disponibilidad](contracts/modulos-cumplimiento.md).
2. Con PLD activo, entrar desde el menú y abrir la pestaña de una escritura. Con PLD desactivado, abrir el mismo enlace y comprobar el mensaje. Repetir con Avisos SAT/UIF y con una cuenta sin permiso de consulta.
3. Dejar una pestaña abierta en una segunda sesión. Desactivar el módulo desde Administración General e intentar una acción en la pestaña anterior. Comprobar el rechazo y la actualización de la vista.
4. Intentar guardar la configuración con una cuenta no administrativa. Probar desde dos sesiones administrativas un conflicto sobre el mismo módulo. Comprobar que queda el último valor confirmado, que un guardado fallido no aplica cambios parciales y que la auditoría registra únicamente cambios efectivos.

## Verificar acciones, historial y protocolización

| Escenario | Resultado esperado |
| --- | --- |
| Consultar y mutar datos con un módulo desactivado | Rechazo en el servidor. Revisar también vistas, exportación mensual e individual y acceso a objetos. |
| Avisos o PLD activos con permisos limitados | La acción solo se permite sobre escrituras y recursos dentro del alcance. Una sesión anónima no accede a sus datos operativos. |
| Reactivar un módulo con trabajo previo | Evidencias, avisos, acuses, fechas y estados coinciden con la muestra original. |
| Avisos activo y PLD desactivado | Las operaciones con datos suficientes siguen disponibles. Un caso sin evaluación LPB muestra pendiente, uno con evaluación válida muestra el resultado y una coincidencia conocida conserva su prioridad. |
| PLD activo y cotejos faltantes o vencidos | La vista previa y la transición real rechazan la protocolización por cotejo. |
| PLD desactivado y faltantes exclusivos de cotejo | Desaparece ese motivo. Una escritura que cumple las demás reglas puede completar la transición sin generar una evaluación ficticia. |
| PLD desactivado con impedimento registrado | Probar coincidencia confirmada, diligencia PEP pendiente y exceso de efectivo aplicable. Se conserva el impedimento y se indica la reactivación para revisarlo. |
| Acto vulnerable o traslativo con persona moral | La validación de beneficiario controlador funciona con el tipo vigente del compareciente. Se conservan también los demás requisitos ajenos a PLD. |
| Guardado fallido antes de descargar XML individual | La descarga se cancela. Un usuario con solo lectura no puede generar XML individual ni mensual. |

```sh
npm test
```

Registrar los resultados por escenario, incluidos los casos de acceso directo al servidor y las transiciones reales. El cierre requiere que pase la suite completa.

## Ejecución de las pruebas SQL

Con el esquema y los catálogos de la aplicación en una base de prueba, ejecutar los archivos desde un cliente `psql` como propietario. Cada archivo revierte los datos que utiliza:

```sh
for prueba in supabase/tests/modulos_cumplimiento_*.sql; do
  psql "$URL_BASE_PRUEBAS" -v ON_ERROR_STOP=1 -f "$prueba" || exit 1
done
```

## Resultado de la verificación local

- Pasaron los cinco archivos SQL en una base desechable creada con el esquema anterior, los catálogos de referencia y las seis migraciones de la funcionalidad. Se comprobaron el aprovisionamiento nuevo y de actualización, los guardados por rol, la auditoría, los accesos a datos y archivos y la transición real de protocolización.
- Pasaron las 508 pruebas de la suite y la compilación de producción. La matriz del menú y las pestañas cubrió las cuatro combinaciones y el acceso por permiso.
- La aplicación compilada se abrió con la cuenta administrativa local de prueba. Se verificaron los dos controles guardados, ambas entradas del menú y ambas pestañas dentro de una escritura.
- Las seis migraciones se aplicaron a Supabase local sin reiniciar la base. La actualización dejó ambos módulos activos y conservó el conteo previo de escrituras y avisos.

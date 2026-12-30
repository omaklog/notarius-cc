# Plan de implementación — Activación de módulos de cumplimiento

**Rama de la funcionalidad** `017-activacion-cumplimiento`  
**Rama actual del espacio de trabajo** `development`  
**Fecha** 2026-12-05  
**Entrada** [Especificación](spec.md)  
**Diseño** [Panel y estados de módulos en Stitch](https://stitch.withgoogle.com/projects/18312937290856176958), pantalla `c3b0f1b4794445b7af7458391374bea0`.

## Resumen

Añadir a Administración General dos controles independientes para Cumplimiento PLD/UIF y Avisos SAT/UIF. Una configuración institucional persistente define la disponibilidad en el menú, las escrituras y las operaciones del servidor. Separar el estado del módulo de los permisos por rol. Mantener los datos históricos y los bloqueos vigentes, y permitir que Avisos siga operando con los datos disponibles cuando PLD esté desactivado.

## Contexto técnico

- **Lenguaje y plataforma** TypeScript y SQL, aplicación web Nuxt 4, Vue 3 y Vuetify 4, según las versiones declaradas en el repositorio.
- **Datos y acceso** PostgreSQL y Supabase Auth, RLS y Storage. Reutilizar `fn_has_permiso`, la bitácora de auditoría y los permisos operativos actuales. Usar estado compartido del cliente mediante Pinia o el mecanismo equivalente ya instalado en Nuxt. Persistir la configuración exclusivamente en el servidor.
- **Pruebas** Vitest y Vue Test Utils para interfaz y consumo. Supabase local para RLS, funciones, archivos, estados iniciales y transición real de escrituras.
- **Objetivo operativo** Acceso a configuración y guardado en menos de un minuto. Una carga compartida para menú y pestañas en lugar de comprobar cada entrada mediante solicitudes individuales. Revalidación del estado al entrar en una superficie protegida y en operaciones sensibles.
- **Alcance** Dos módulos, una notaría por despliegue y cambios en Administración General, navegación, escrituras y controles de acceso de los flujos afectados.

## Verificación de la constitución

| Regla | Revisión antes de investigación | Resultado después del diseño |
| --- | --- | --- |
| Escrituras como entidad raíz | Se mantienen identificadores y relaciones. | La configuración es institucional. Los permisos operativos con alcance se resuelven por escritura. |
| Permisos dinámicos y auditoría | Reutilizar permisos y registrar cada cambio. | Administración usa `administracion.acceso`. Datos operativos conservan permisos por acción y alcance. Se reutiliza `audit_log`. |
| PLD, UMA y conservación | La elección controla la disponibilidad en el sistema. Se preservan bloqueos y evidencias. | Se hace condicional el requisito de cotejo dentro de la aplicación conforme a FR-007. Se mantienen la interpretación de impedimentos, las reglas UMA vigentes y las evidencias. La decisión operativa de la notaría fuera del sistema queda fuera del alcance. |
| Diseño previo con Stitch | Preparar el diseño antes del código de interfaz. | La implementación de pantallas empieza tras solicitar en Stitch el panel, navegación y estados desactivados. Usar la paleta institucional y roles destinatarios de la constitución. |
| Git-Flow y calidad | Los documentos preparan el desarrollo desde `development`. | Desarrollar en la rama de la funcionalidad y ejecutar la suite completa antes de integrar. |
| Documentación e interfaz en español | Aplicable. | Artefactos, etiquetas y mensajes redactados en español. |

## Estructura del proyecto

### Documentación

- [Investigación y decisiones](research.md)
- [Modelo de datos](data-model.md)
- [Contrato de configuración y operaciones](contracts/modulos-cumplimiento.md)
- [Guía de validación](quickstart.md)

### Código previsto

- `supabase/migrations/` y flujo de aprovisionamiento para estado, permisos, auditoría y validación. `supabase/seed.sql` para el arranque local nuevo.
- `app/pages/administracion-general/` para panel y entrada. `app/composables/` o `app/stores/` para lectura compartida de configuración.
- `app/components/layout/AppDrawer.vue`, `app/composables/useNavItems.ts`, `app/pages/cumplimiento-pld/`, `app/pages/avisos-sat/` y `app/pages/escrituras/[id].vue` para menú, rutas y pestañas.
- `app/composables/useAvisosSat.ts`, `app/stores/pld.ts` y `app/components/escrituras/` para dependencias operativas, actualización de estado y mensajes.
- `tests/unit/` y pruebas con Supabase local para verificar cada combinación y las restricciones del servidor.

## Secuencia de implementación

1. Definir el aprovisionamiento nuevo y de actualización. Agregar configuración, lectura, guardado con revisiones y auditoría. Verificar los estados iniciales, la idempotencia y la conservación de configuraciones personalizadas.
2. Aplicar disponibilidad y permisos en los accesos operativos de PLD y Avisos. Sustituir las políticas antiguas que otorgan acceso amplio. Proteger vistas, funciones, archivos y exportaciones. Mantener operativos los consumidores autorizados y probar acciones directas.
3. Adaptar **protocolización** para omitir solo los cotejos no capturados o vencidos con PLD desactivado y conservar impedimentos registrados. Corregir el nombre de columna usado por la comprobación de personas morales. Verificar la vista previa y la transición real. Revisar que el alta directa de una escritura no permita establecerla protocolizada fuera de la transición.
4. Adaptar **Avisos SAT/UIF** para recibir una señal de coincidencia, evaluación negativa o evaluación pendiente. Mantener operativos cálculo ordinario, avisos históricos e informes en ceros según los datos y permisos disponibles.
5. Con el diseño de Stitch, integrar panel, navegación, destino de PLD, pestañas y estados no disponibles. Cargar el estado antes de montar contenido operativo y renovar la vista después de un cambio, al retomar la sesión y ante un rechazo del servidor.
6. Ejecutar la [guía de validación](quickstart.md) y la suite completa. Comprobar que la actualización aplica el esquema y el aprovisionamiento antes de reanudar el tráfico, sin reiniciar datos de la notaría.

## Dependencias y entrega

La configuración y su aprovisionamiento preceden a las restricciones operativas. La definición de estados y reglas del servidor precede a conectar menú y pestañas. La preparación del diseño visual puede avanzar en paralelo. Publicar ambos aspectos en la misma entrega. La fase siguiente desglosa el plan en tareas y prepara las pruebas de aceptación.

# Modelo de datos — Activación de módulos de cumplimiento

## Configuración institucional por módulo

Tabla propuesta `public.configuracion_modulos_cumplimiento`. El despliegue actual tiene una notaría. Se almacenan exactamente dos filas, una por módulo.

| Campo | Tipo | Regla |
| --- | --- | --- |
| `id` | UUID | Identidad estable, clave primaria y referencia de auditoría. |
| `modulo` | Texto | Único. Valores `pld` y `avisos_sat`. |
| `activo` | Booleano | Obligatorio. Se inicializa explícitamente según el tipo de instalación. |
| `revision` | Entero positivo | Inicia en 1 y aumenta solo en un cambio de estado. |
| `updated_at` | Fecha y hora | Asignada por el servidor. |
| `updated_by` | UUID opcional | Perfil autenticado en cambios desde el panel. Vacío en el aprovisionamiento. |

- El aprovisionamiento crea ambas filas juntas. Una instalación nueva usa ambos valores en falso. Una actualización usa ambos en verdadero para las filas que falten. La operación puede reintentarse sin modificar configuraciones anteriores.
- Transiciones permitidas `activo → desactivado` y `desactivado → activo`. Repetir el estado vigente no incrementa la revisión ni genera eventos adicionales.
- Los usuarios autenticados consultan clave, estado y revisión. El guardado pasa por la operación administrativa documentada. Se restringen las escrituras directas y la eliminación de filas. La configuración se aplica al siguiente acceso relevante incluso si una sesión conserva temporalmente una vista anterior.
- El guardado atómico recibe las revisiones de los módulos modificados. Si la revisión difiere y el valor deseado aún no se aplicó, rechaza el lote y devuelve el estado efectivo para recargar.

## Auditoría del cambio

Reutilizar `audit_log` y ampliar el catálogo de entidades permitido para `configuracion_modulos_cumplimiento`. Por cada cambio efectivo, conservar el UUID de la fila, la clave del módulo, valores anterior y nuevo, actor autenticado y sello de tiempo. La escritura del cambio y su evento forman una transacción. La auditoría se consulta con el permiso administrativo. El aprovisionamiento deja constancia en el flujo de despliegue y no simula el cambio de un usuario.

## Registros operativos y señal LPB

Las consultas, evaluaciones, diligencias PEP, evidencias, avisos, bitácoras y acuses conservan sus relaciones y sus estados al cambiar la configuración. Su visibilidad y mutación quedan sujetas al módulo, acción y alcance.

La señal LPB consumida por Avisos es una proyección por escritura con valores `coincidencia_confirmada`, `evaluada_sin_coincidencia` y `pendiente_evaluacion`. Se deriva de cotejos válidos y de impedimentos confirmados que siguen vigentes. No se persiste como evaluación nueva ni como cambio de estado de un aviso. La lectura interna de bloqueos durante la protocolización permanece disponible para el validador. Los informes de periodo sin escritura tienen un alcance administrativo propio, separado del alcance por escritura.

Ver [contrato de interfaces](contracts/modulos-cumplimiento.md).

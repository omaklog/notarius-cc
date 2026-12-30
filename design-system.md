# Design System — Sistema de Administración Notarial

Este documento fija los lineamientos visuales del proyecto (color, tipografía,
espaciado, componentes) **antes** de construir interfaces. Ninguna pantalla
debe desviarse de estos tokens sin actualizar primero este documento.

## 1. Dirección de diseño

La identidad se basa en el lenguaje real de la fe pública: tinta azul de
sello notarial, papel oficial, precisión tipográfica de documentos legales.
Se evita deliberadamente el "café + terracota" u otros defaults genéricos de
diseño asistido por IA.

## 2. Paleta de color

| Token CSS | Hex | Uso |
|---|---|---|
| `--color-ink` | `#1B3A5F` | Primario: navbar, botones primarios, encabezados de marca |
| `--color-ink-dark` | `#12283F` | Hover/active del primario |
| `--color-bronze` | `#A9762E` | Acento — **uso exclusivo** para el elemento "sello" (verificación/protocolización). No usar como color decorativo general |
| `--color-paper` | `#F0F2F4` | Fondo general de la aplicación |
| `--color-surface` | `#FFFFFF` | Tarjetas, formularios, tablas |
| `--color-ink-text` | `#1C222B` | Texto principal |
| `--color-text-muted` | `#5B6472` | Texto secundario / metadatos |
| `--color-success` | `#2F6F4E` | Verificado, al corriente, bajo riesgo PLD |
| `--color-warning` | `#C98A2C` | Alto riesgo, PEP, pendiente de revisión |
| `--color-danger` | `#B23A34` | Bloqueado (match LPB), vencido, error |
| `--color-info` | `#2F6690` | Notificaciones informativas |

**Regla de uso del bronce:** solo aparece en el badge/insignia de "sello"
(estatus oficial validado). Si se usa en más lugares pierde su significado
distintivo.

### 2.1 Tema oscuro

El tono azul-tinta del tema claro pierde contraste sobre fondo oscuro, así
que en modo oscuro se aclara para uso interactivo; el bronce se calienta
ligeramente para mantener visibilidad.

| Token CSS | Hex | Uso |
|---|---|---|
| `--color-ink` (dark) | `#5B8DC9` | Primario en modo oscuro: botones, links, elementos interactivos |
| `--color-ink-dark` (dark) | `#7BA5D6` | Hover/active del primario |
| `--color-bronze` (dark) | `#C99A4A` | Acento — mismo uso exclusivo que en modo claro (sello) |
| `--color-paper` (dark) | `#10161F` | Fondo general |
| `--color-surface` (dark) | `#1A2230` | Tarjetas, formularios, tablas |
| `--color-ink-text` (dark) | `#E7E9EC` | Texto principal |
| `--color-text-muted` (dark) | `#9AA3AF` | Texto secundario / metadatos |
| `--color-success` (dark) | `#4F9C74` | Verificado, al corriente, bajo riesgo PLD |
| `--color-warning` (dark) | `#D9A44B` | Alto riesgo, PEP, pendiente de revisión |
| `--color-danger` (dark) | `#D9615B` | Bloqueado, vencido, error |
| `--color-info` (dark) | `#5B94BE` | Notificaciones informativas |
| `--color-border` (dark) | `#2A3444` | Bordes y divisores |

**Regla:** el modo oscuro no es "invertir colores" — cada rol se reevalúa
para mantener contraste AA mínimo contra su fondo. El bronce y los colores
de estado se aclaran/calientan; el primario cambia de rol (de superficie
sólida oscura a color interactivo claro).

## 3. Tipografía (Alta Legibilidad en Pantalla)

| Rol | Fuente | Peso | Uso |
|---|---|---|---|
| Encabezados / Títulos (`--font-display`) | Plus Jakarta Sans | 600 / 700 | Nombre del sistema, títulos de vistas, tarjetas y encabezados de módulo |
| Interfaz e Instrucciones (`--font-sans`) | Inter | 400 / 500 / 600 | Navegación, botones, etiquetas de formulario, instrucciones, tablas y cuerpo de texto |
| Datos / Identificadores (`--font-mono`) | JetBrains Mono | 400 / 500 / 600 | Folios, RFC, CURP, montos, fechas en tablas — alineación tabular y distinción 0/O y 1/I/l |

Escala tipográfica (base 16px, optimizada para monitores):
`12 · 13 · 14 · 16 · 17 · 20 · 24 · 30 · 34 px`

Google Fonts (configurado automáticamente desde `app/theme/notaria.theme.ts`):
```
https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@500;600;700&display=swap
```

### 3.1 Tipografía del contenido de Stitch

Las vistas operativas usan esta escala para recuperar la jerarquía de las
pantallas de referencia. Los estilos se aplican por función en
`app/assets/css/notaria-theme.css`.

| Elemento | Fuente | Tamaño / interlínea | Referencia |
|---|---|---|---|
| Título de módulo | Sora | 24 / 32 px | Directorio de Comparecientes, Cotejos, Notificaciones y Roles |
| Título destacado | Sora | 32 / 40 px | Ficha de compareciente, Honorarios y tablero de Avisos SAT |
| Título del listado de Escrituras | Domine | 28 / 35 px | Protocolo Notarial — Escrituras |
| Título de Módulos de cumplimiento | IBM Plex Sans | 28 / 36 px | Administración General — Módulos de cumplimiento |
| Título de la cabecera de escritura | Inter | 22 px en escritorio, 20 px en móvil | Variante 2 — Card de Cabecera Ultra-Compacto con Barra de Datos |
| Encabezado de sección, título de tarjeta y descripción | Chivo | 20 / 28, 16 / 24 y 14 / 20 px | Gestoría, Hoja de Liquidación y Directorio. Cumplimiento usa IBM Plex Sans en estas funciones |
| Indicadores del listado de Escrituras | Sora y Chivo | 26 / 32 px para el valor, 13 / 18 px para la etiqueta | Tarjetas del Protocolo Notarial |

| Área revisada | Diferencias encontradas y ajuste |
|---|---|
| Protocolo y detalle de escrituras | El listado recuperó Domine y los contadores recuperaron el contraste de tamaño, las etiquetas y los iconos de la maqueta. El detalle usa una cabecera en Inter y una barra con fecha de celebración, acto jurídico y comparecientes vinculados. |
| Comparecientes | El listado, la ficha y el formulario perdían su jerarquía al usar tamaños cercanos. El directorio usa 24 px, la ficha 32 px y los encabezados de formularios, vinculación y OCR siguen sus variantes de Stitch. |
| Trámites, Tesorería, Honorarios, Avisos, Notificaciones y Cotejos | Se recuperaron las escalas de los títulos, los encabezados de tarjetas y diálogos con referencia directa y las descripciones introductorias. Las pestañas de los expedientes recuperaron el texto en caja mixta. |
| Administración y cumplimiento | Roles, catálogos y configuración comparten la escala base. Módulos de cumplimiento usa su escala propia con IBM Plex Sans y sus encabezados de tarjeta de 16 px. Los textos informativos usan colores de tema para sostener el contraste. |
| Alineación y vista móvil | Los contenedores de varias páginas aplicaban un margen adicional al del área de contenido. Las vistas comparten el espaciado exterior y los títulos admiten saltos de línea en pantallas estrechas. |

La maqueta del Panel Operativo incluye indicadores por turno y una tabla de
actividad reciente. La ruta Inicio ofrece una entrada a los módulos. El
Protocolo conserva su listado interactivo, mientras Stitch muestra una
tabla por columnas con filtros de estado. Estas diferencias corresponden a
la estructura de las vistas.

### 3.2 Pestañas del detalle de escritura

La pantalla «Detalle de Escritura — Cabecera Ultra-Compacta (Variante 2)»
define la navegación textual con subrayado activo y desplazamiento horizontal.
Cada panel empieza con un título de 16 px en Inter y una descripción de 12 px.
Las tarjetas, tablas y estados vacíos usan las superficies y bordes del tema.

| Panel | Referencia y tratamiento |
|---|---|
| Comparecientes | Variante 2. Encabezado con acción de vincular, tabla y estado vacío con acceso al buscador. |
| Expediente | Integración y Visor. Indicadores, checklist y acciones de documentos bajo el mismo encabezado. |
| Trámites | Trámites en Detalle de Escritura Pública. Indicadores y fases de gestoría antes del listado. |
| Cumplimiento PLD | Detalle de Instrumento — Cumplimiento PLD. Dictamen, tarjetas de umbrales y cotejos con estados visibles. |
| Avisos SAT / UIF | Avisos SAT / UIF — Instrumento. Dictamen, vencimiento y acuse en tarjetas afines al tema. |
| Honorarios | Honorarios Notariales y Hoja de Liquidación. Resumen, partidas, pagos y CFDI separados en tarjetas. |
| Órdenes de pago | Variante 2 complementaria. Resumen del instrumento, filtros de búsqueda, estado y dependencia, y acción Nueva orden. |
| Georreferenciación | El panel usa las pestañas Datos, Colindancias y Fachada en ambas vistas. En pantalla completa, el mapa ocupa el espacio entre el encabezado y el pie, y el mismo panel flota sobre el mapa. Las [referencias de Stitch y los escenarios de aceptación](specs/09-georreferenciacion/spec.md#6-referencias-de-diseño) se mantienen en la especificación del módulo. |

## 4. Layout, espaciado y componentes

- **Grid de espaciado:** base 8px → `4 / 8 / 16 / 24 / 32 / 48 px`.
- **Radio de bordes:** `6px` en botones, inputs, tarjetas. Deliberadamente
  moderado — transmite seriedad, no "app lúdica".
- **Elevación:** mínima. Preferir `border: 1px solid` sobre sombras
  marcadas. En Vuetify, priorizar variante `outlined` sobre `elevated`.
- **Densidad:** `compact` en tablas/listados (alto volumen de datos),
  `comfortable` en formularios de captura.
- **Iconografía:** Material Design Icons (nativo de Vuetify), estilo
  *outline*; relleno (*filled*) reservado para estado activo/seleccionado.

## 5. Estados semánticos (reutilizados en todo el sistema)

Estos colores deben ser consistentes en cualquier módulo que muestre estatus
— especialmente en Cumplimiento PLD, Trámites y Órdenes de pago/Honorarios:

| Estado | Color | Ejemplos de uso |
|---|---|---|
| Éxito / verificado | `--color-success` | PLD verificado, honorarios liquidados, trámite concluido |
| Atención / riesgo medio | `--color-warning` | PEP identificado, pago parcial, trámite por vencer |
| Crítico / bloqueo | `--color-danger` | Match en Lista de Personas Bloqueadas, aviso vencido sin presentar |
| Informativo | `--color-info` | Notificación enviada, recordatorio |

## 6. Elemento distintivo: el "sello"

Insignia circular (28px), anillo de 2px en `--color-bronze`, ícono al
centro. Único uso: marcar validación oficial (compareciente con PLD
verificado, escritura protocolizada, aviso presentado ante SAT/SPPLD).

## 7. Archivos centralizados del Theme en el proyecto

Toda la configuración de fuentes, tamaños tipográficos, espaciados, radios y paleta de colores está centralizada en dos archivos fuente:

1. **`app/theme/notaria.theme.ts`**: Fuente de verdad en TypeScript para `nuxt.config.ts` y Vuetify (`NOTARIA_FONTS`, `NOTARIA_TYPOGRAPHY_SCALE`, `NOTARIA_SPACING_SCALE`, `NOTARIA_RADII`, `NOTARIA_COLORS` y `notariaVuetifyOptions`).
2. **`app/assets/css/notaria-theme.css`**: Hoja de estilos global con todos los tokens CSS Custom Properties (`--font-display`, `--font-sans`, `--font-mono`, `--text-2xs`..`--text-3xl`, `--space-1`..`--space-16`, `--radius-sm`..`--radius-pill`, `--color-*`) y clases tipográficas (`.text-h1`..`.text-h6`, `.font-display`, `.font-mono`, `.notarial-seal-badge`).

```ts
// app/theme/notaria.theme.ts (importado por nuxt.config.ts)
export const notariaVuetifyOptions = {
  theme: {
    defaultTheme: 'notariaLight',
    themes: {
      notariaLight: {
        dark: false,
        colors: {
          primary: '#1B3A5F',
          'primary-darken-1': '#12283F',
          secondary: '#A9762E',
          background: '#F0F2F4',
          surface: '#FFFFFF',
          success: '#2F6F4E',
          warning: '#C98A2C',
          error: '#B23A34',
          info: '#2F6690',
        },
      },
      notariaDark: {
        dark: true,
        colors: {
          primary: '#5B8DC9',
          'primary-darken-1': '#7BA5D6',
          secondary: '#C99A4A',
          background: '#10161F',
          surface: '#1A2230',
          success: '#4F9C74',
          warning: '#D9A44B',
          error: '#D9615B',
          info: '#5B94BE',
        },
      },
    },
  },
  defaults: {
    VBtn: { rounded: 'md' },
    VCard: { variant: 'outlined', rounded: 'md' },
    VTextField: { variant: 'outlined', density: 'comfortable' },
    VDataTable: { density: 'compact' },
  },
}
```

## 8. Pendiente de definir en avance del proyecto

- Iconografía específica por módulo (mapa de íconos MDI por tipo de acto,
  estatus de trámite, etc.).
- Tokens de impresión (para generación de reportes/PDF con el mismo
  lenguaje visual — probablemente requiera su propia hoja de estilos).

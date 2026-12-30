<script setup lang="ts">
definePageMeta({ middleware: 'require-admin' })

const modulos = [
  {
    titulo: 'Módulos de cumplimiento',
    descripcion: 'Activa Cumplimiento PLD/UIF y Avisos SAT/UIF.',
    icono: 'mdi-shield-check-outline',
    ruta: '/administracion-general/modulos-cumplimiento',
  },
  {
    titulo: 'Identidad Notarial y Fe Pública',
    descripcion: 'Ficha notarial, titularidad, identidad gráfica, sellos y leyendas.',
    icono: 'mdi-stamper',
    ruta: '/administracion-general/identidad-notarial',
  },
  {
    titulo: 'Tipos de Identificación Oficial',
    descripcion: 'Documentos de identidad y reglas de OCR y reverso.',
    icono: 'mdi-badge-account-horizontal-outline',
    ruta: '/administracion-general/tipos-identificacion',
  },
  {
    titulo: 'Actos Jurídicos y Roles',
    descripcion: 'Catálogo de actos, actividades vulnerables y roles de comparecientes.',
    icono: 'mdi-gavel',
    ruta: '/administracion-general/actos-juridicos',
  },
  {
    titulo: 'Roles y Permisos del Sistema',
    descripcion: 'Roles de usuario y permisos por módulo y alcance.',
    icono: 'mdi-shield-account-outline',
    ruta: '/administracion-general/roles',
  },
  {
    titulo: 'Directorio de Usuarios',
    descripcion: 'Cuentas, roles y control de accesos.',
    icono: 'mdi-account-multiple-outline',
    ruta: '/administracion-general/usuarios',
  },
  {
    titulo: 'Dependencias y Pasos de Gestoría',
    descripcion: 'Dependencias, pasos de gestoría y vínculo con órdenes de pago.',
    icono: 'mdi-bank-outline',
    ruta: '/administracion-general/tramites-pasos',
  },
  {
    titulo: 'Valores y Vigencias de la UMA',
    descripcion: 'Histórico y actualización de la UMA para PLD y avisos SAT.',
    icono: 'mdi-calculator-variant-outline',
    ruta: '/administracion-general/uma',
  },
]
</script>

<template>
  <v-container fluid class="pa-0">
    <header class="mb-8">
      <h1 class="notaria-page-title notaria-weight-regular mb-1">
        Panel de Administración General
      </h1>
      <p class="notaria-lead mb-0">
        Configuración institucional, catálogos operativos y control de acceso del sistema.
      </p>
    </header>

    <div class="administracion-grid">
      <v-card
        v-for="mod in modulos"
        :key="mod.ruta"
        :to="mod.ruta"
        variant="outlined"
        class="administracion-tarjeta pa-5"
      >
        <div class="d-flex align-start justify-space-between mb-4">
          <v-avatar color="primary" variant="tonal" rounded="md" size="40" aria-hidden="true">
            <v-icon :icon="mod.icono" size="22" />
          </v-avatar>
          <v-icon icon="mdi-chevron-right" size="20" class="text-medium-emphasis" aria-hidden="true" />
        </div>
        <h2 class="notaria-card-title mb-1">{{ mod.titulo }}</h2>
        <p class="notaria-lead mb-0">{{ mod.descripcion }}</p>
      </v-card>
    </div>
  </v-container>
</template>

<style scoped>
.administracion-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-4);
}

@media (min-width: 600px) {
  .administracion-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 1200px) {
  .administracion-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

.administracion-tarjeta {
  border-color: var(--color-border);
}

.administracion-tarjeta:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: -2px;
}
</style>

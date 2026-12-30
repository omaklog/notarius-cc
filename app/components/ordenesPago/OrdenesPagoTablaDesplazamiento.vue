<script setup lang="ts">
import { vTablaDesplazable } from '~/directives/tablaDesplazable'
</script>

<template>
  <div v-tabla-desplazable="'Listado de órdenes de pago'" class="v-table__wrapper">
    <table>
      <slot />
    </table>
  </div>
</template>

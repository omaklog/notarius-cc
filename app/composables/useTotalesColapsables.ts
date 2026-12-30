import { ref, useId } from 'vue'

export function useTotalesColapsables() {
  const mostrarTotales = ref(false)
  const totalesId = useId()

  return { mostrarTotales, totalesId }
}

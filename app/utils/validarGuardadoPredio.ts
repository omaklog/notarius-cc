import type { ColindanciaItem, GeoJSONPolygon } from '~/types/predios'
import { calcularAreaPoligonoM2 } from '~/utils/geometriaUtils'

export function contarColindanciasCapturadas(colindancias: ColindanciaItem[]): number {
  return colindancias.filter(colindancia => colindancia.colinda_con?.trim()).length
}

export function validarGuardadoPredio(
  anillo: GeoJSONPolygon['coordinates'][number],
  colindancias: ColindanciaItem[],
): string {
  const area = calcularAreaPoligonoM2(anillo)
  if (!Number.isFinite(area) || area <= 0) {
    return 'Dibuja y cierra el polígono del predio para guardar.'
  }

  if (contarColindanciasCapturadas(colindancias) < 3) {
    return 'Completa «Colinda con» en al menos 3 colindancias para guardar.'
  }

  return ''
}

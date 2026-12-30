import type { ObjectDirective } from 'vue'

const CLASE_ARRASTRE = 'tabla-desplazable--arrastrando'
const UMBRAL_ARRASTRE = 6
const CONTROLES = 'a, button, input, select, textarea, label, [contenteditable], [role="button"], [role="link"], [tabindex]'

function apuntaATexto(elemento: Element, x: number, y: number): boolean {
  const celda = elemento.closest('td')
  if (!celda) return false

  const textos = document.createTreeWalker(celda, NodeFilter.SHOW_TEXT)
  const rango = document.createRange()

  for (let texto = textos.nextNode(); texto; texto = textos.nextNode()) {
    if (!texto.textContent?.trim()) continue
    rango.selectNodeContents(texto)
    if (Array.from(rango.getClientRects()).some(rect => x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom)) {
      return true
    }
  }

  return false
}

function escucharArrastre(contenedor: HTMLElement) {
  const eventos = new AbortController()
  const opciones = { signal: eventos.signal }
  let inicio: { puntero: number; x: number; y: number; scroll: number } | null = null
  let omitirClic = false

  function iniciar(evento: PointerEvent) {
    omitirClic = false
    if (evento.pointerType !== 'mouse' || evento.button !== 0 || evento.altKey || evento.ctrlKey || evento.metaKey || evento.shiftKey) return

    const objetivo = evento.target
    if (contenedor.scrollWidth <= contenedor.clientWidth || !(objetivo instanceof Element)) return

    // El arrastre empieza en el espacio de la tabla, dejando los controles y el texto disponibles.
    const tabla = objetivo.closest('table')
    if (!tabla || tabla.contains(objetivo.closest(CONTROLES)) ||
        apuntaATexto(objetivo, evento.clientX, evento.clientY)) return

    inicio = { puntero: evento.pointerId, x: evento.clientX, y: evento.clientY, scroll: contenedor.scrollLeft }
  }

  function mover(evento: PointerEvent) {
    if (!inicio || evento.pointerId !== inicio.puntero) return
    if (!(evento.buttons & 1)) {
      terminar(evento)
      return
    }

    const distanciaX = evento.clientX - inicio.x
    if (!contenedor.classList.contains(CLASE_ARRASTRE)) {
      const distanciaY = Math.abs(evento.clientY - inicio.y)
      if (distanciaY >= UMBRAL_ARRASTRE && distanciaY > Math.abs(distanciaX)) {
        inicio = null
        return
      }
      if (Math.abs(distanciaX) < UMBRAL_ARRASTRE) return

      contenedor.setPointerCapture(evento.pointerId)
      contenedor.classList.add(CLASE_ARRASTRE)
      const seleccion = window.getSelection()
      if (seleccion?.anchorNode && contenedor.contains(seleccion.anchorNode)) seleccion.removeAllRanges()
    }

    evento.preventDefault()
    contenedor.scrollLeft = inicio.scroll - distanciaX
  }

  function terminar(evento: PointerEvent) {
    if (evento.pointerId !== inicio?.puntero) return

    omitirClic = contenedor.classList.contains(CLASE_ARRASTRE)
    inicio = null
    contenedor.classList.remove(CLASE_ARRASTRE)
  }

  function salir(evento: PointerEvent) {
    if (!contenedor.classList.contains(CLASE_ARRASTRE)) terminar(evento)
  }

  function evitarClic(evento: MouseEvent) {
    if (!omitirClic || evento.detail === 0) return

    omitirClic = false
    evento.preventDefault()
    evento.stopPropagation()
  }

  contenedor.addEventListener('pointerdown', iniciar, opciones)
  contenedor.addEventListener('pointermove', mover, opciones)
  contenedor.addEventListener('pointerup', terminar, opciones)
  contenedor.addEventListener('pointercancel', terminar, opciones)
  contenedor.addEventListener('pointerleave', salir, opciones)
  contenedor.addEventListener('lostpointercapture', terminar, opciones)
  contenedor.addEventListener('click', evitarClic, { ...opciones, capture: true })
  return eventos
}

const escuchas = new WeakMap<HTMLElement, AbortController>()

export const vTablaDesplazable: ObjectDirective<HTMLElement, string> = {
  mounted(elemento, { value: etiqueta }) {
    // VDataTable genera su propio contenedor de scroll y mantiene el paginador fuera de él.
    const contenedor = elemento.matches('.v-table__wrapper')
      ? elemento
      : elemento.querySelector<HTMLElement>(':scope > .v-table__wrapper')
    if (!contenedor) return

    contenedor.classList.add('tabla-desplazable')
    contenedor.setAttribute('role', 'region')
    contenedor.setAttribute('aria-label', etiqueta)
    contenedor.tabIndex = 0
    escuchas.set(elemento, escucharArrastre(contenedor))
  },
  beforeUnmount(elemento) {
    escuchas.get(elemento)?.abort()
    escuchas.delete(elemento)
  },
}

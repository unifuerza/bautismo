"use client"

import { useEffect } from "react"

/**
 * El panel es oscuro. Los menús, desplegables y el menú lateral del móvil se dibujan fuera del
 * contenedor del panel (directamente en <body>), así que el tema oscuro se aplica a toda la página
 * mientras el panel está abierto.
 */
export function TemaOscuro() {
  useEffect(() => {
    const html = document.documentElement
    html.classList.add("dark")
    return () => html.classList.remove("dark")
  }, [])
  return null
}

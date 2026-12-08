import { Navbar } from "@/components/bautismo/navbar"
import { Hero } from "@/components/bautismo/hero"
import {
  Pasos,
  Preguntas,
  ProximoBautismo,
  Significado,
} from "@/components/bautismo/sections"
import { Inscripcion } from "@/components/bautismo/inscripcion"
import { Footer } from "@/components/bautismo/footer"
import { getProximoBautismo } from "@/lib/bautismo"
import { AccesoEquipo } from "@/components/bautismo/acceso-equipo"

// La próxima fecha se lee de Supabase. La página se regenera al cambiarla en el panel
// (/api/revalidar) y, por si acaso, cada 5 minutos.
export const revalidate = 300

export default async function BautismoPage() {
  const proximo = await getProximoBautismo()
  return (
    <>
      <Navbar />
      <main>
        <Hero proximo={proximo} />
        <Significado />
        <Pasos />
        <ProximoBautismo proximo={proximo} />
        <Preguntas />
        <Inscripcion />
        <AccesoEquipo />
      </main>
      <Footer />
    </>
  )
}

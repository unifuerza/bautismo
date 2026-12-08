import Link from "next/link"
import { ArrowRight, LockKeyhole } from "lucide-react"

/** Acceso al portal interno para el grupo de bautismo (coordinadores, staff y voluntarios). */
export function AccesoEquipo() {
  return (
    <section id="equipo" aria-labelledby="equipo-titulo" className="scroll-mt-16 bg-secondary/60 py-16 sm:py-20">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-5 sm:px-8 md:flex-row md:items-center md:justify-between">
        <div className="max-w-2xl">
          <h2
            id="equipo-titulo"
            className="text-balance font-display text-3xl uppercase leading-[1.05] tracking-wide text-foreground sm:text-4xl"
          >
            ¿Eres del grupo de bautismo?
          </h2>
          <p className="mt-3 text-lg leading-relaxed text-muted-foreground">
            Entra al portal del equipo para ver las inscripciones, preparar las batas y leer el libro del bautismo.
          </p>
          <p className="mt-2 flex items-center gap-2 text-base text-muted-foreground">
            <LockKeyhole className="size-4 shrink-0 text-primary" aria-hidden />
            Acceso solo para el equipo, con la invitación que recibiste por correo.
          </p>
        </div>
        <Link
          href="/panel"
          className="group inline-flex min-h-12 shrink-0 items-center justify-center gap-2 self-start rounded-full border-2 border-foreground px-7 font-label text-xl tracking-wide text-foreground transition hover:bg-foreground hover:text-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 md:self-auto"
        >
          Entrar al portal
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </Link>
      </div>
    </section>
  )
}

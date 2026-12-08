"use client"

// Selectores de fecha y hora propios del panel (sustituyen al calendario y al reloj nativos del navegador).
// Guardan su valor en un <input type="hidden">, así que funcionan dentro de un <form> con FormData.

import * as React from "react"
import { CalendarDays, ChevronLeft, ChevronRight, Clock, Minus, Plus } from "lucide-react"
import { cx } from "@/components/ui/bento"
import { formatoFecha, hoy as hoyMadrid } from "@/lib/bautismo"

/* ---------------- utilidades (fechas como AAAA-MM-DD, sin zonas horarias) ---------------- */

const aIso = (a: number, m: number, d: number) =>
  `${a}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`

function desdeIso(iso: string) {
  const [a, m, d] = iso.split("-").map(Number)
  return { a, m: m - 1, d }
}

function sumarDias(iso: string, n: number) {
  const { a, m, d } = desdeIso(iso)
  const t = new Date(Date.UTC(a, m, d + n))
  return aIso(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate())
}

/** 0 = lunes … 6 = domingo */
function diaSemana(iso: string) {
  const { a, m, d } = desdeIso(iso)
  return (new Date(Date.UTC(a, m, d)).getUTCDay() + 6) % 7
}

function proximoDomingo(desde: string) {
  const dif = 6 - diaSemana(desde)
  return sumarDias(desde, dif === 0 ? 7 : dif)
}

const SEMANA = ["L", "M", "X", "J", "V", "S", "D"]
const SEMANA_LARGA = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"]

/* ---------------- Fecha ---------------- */

export function SelectorFecha({
  name,
  defaultValue = "",
  id,
  permitirPasadas = false,
}: {
  name: string
  defaultValue?: string
  id?: string
  /** Si es false (por defecto), los días anteriores a hoy no se pueden elegir */
  permitirPasadas?: boolean
}) {
  const hoy = hoyMadrid()
  const [valor, setValor] = React.useState(defaultValue)
  const [abierto, setAbierto] = React.useState(!defaultValue)
  const inicial = desdeIso(defaultValue || hoy)
  const [mes, setMes] = React.useState({ a: inicial.a, m: inicial.m })
  const [foco, setFoco] = React.useState(defaultValue || hoy)
  const rejilla = React.useRef<HTMLDivElement>(null)
  const panelId = React.useId()

  const deshabilitado = (iso: string) => !permitirPasadas && iso < hoy && iso !== defaultValue

  const elegir = (iso: string) => {
    if (deshabilitado(iso)) return
    setValor(iso)
    setFoco(iso)
    const { a, m } = desdeIso(iso)
    setMes({ a, m })
    setAbierto(false)
  }

  const cambiarMes = (n: number) =>
    setMes(({ a, m }) => {
      const t = new Date(Date.UTC(a, m + n, 1))
      return { a: t.getUTCFullYear(), m: t.getUTCMonth() }
    })

  // Teclado: flechas por días/semanas, Inicio/Fin de la semana, Re Pág/Av Pág por meses
  const onKeyDown = (e: React.KeyboardEvent) => {
    const pasos: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }
    let nuevo: string | null = null
    if (e.key in pasos) nuevo = sumarDias(foco, pasos[e.key])
    else if (e.key === "Home") nuevo = sumarDias(foco, -diaSemana(foco))
    else if (e.key === "End") nuevo = sumarDias(foco, 6 - diaSemana(foco))
    else if (e.key === "PageUp" || e.key === "PageDown") {
      const { a, m, d } = desdeIso(foco)
      const t = new Date(Date.UTC(a, m + (e.key === "PageUp" ? -1 : 1), 1))
      const ultimo = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate()
      nuevo = aIso(t.getUTCFullYear(), t.getUTCMonth(), Math.min(d, ultimo))
    } else if (e.key === "Escape") {
      setAbierto(false)
      e.stopPropagation()
      e.preventDefault()
      return
    } else return
    e.preventDefault()
    setFoco(nuevo)
    const { a, m } = desdeIso(nuevo)
    setMes({ a, m })
  }

  // Lleva el foco del teclado al día activo cuando cambia
  const navegandoConTeclado = React.useRef(false)
  React.useEffect(() => {
    if (!navegandoConTeclado.current) return
    rejilla.current?.querySelector<HTMLButtonElement>(`[data-fecha="${foco}"]`)?.focus()
  }, [foco, mes])

  const ultimoDia = new Date(Date.UTC(mes.a, mes.m + 1, 0)).getUTCDate()
  const primero = aIso(mes.a, mes.m, 1)
  const huecos = diaSemana(primero)
  const dias = Array.from({ length: ultimoDia }, (_, i) => aIso(mes.a, mes.m, i + 1))
  const titulo = formatoFecha(primero, { month: "long", year: "numeric" })
  const sugerido = proximoDomingo(hoy)

  return (
    <div>
      <input type="hidden" name={name} value={valor} />
      <button
        id={id}
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-expanded={abierto}
        aria-controls={panelId}
        className={cx(
          "flex min-h-11 w-full items-center gap-3 rounded-xl border bg-background px-3.5 py-2.5 text-left text-base transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/20",
          abierto ? "border-primary" : "border-input hover:border-primary/60",
        )}
      >
        <CalendarDays className="size-5 shrink-0 text-accent" aria-hidden />
        <span className={cx("flex-1 first-letter:uppercase", !valor && "text-muted-foreground")}>
          {valor
            ? formatoFecha(valor, { weekday: "long", day: "numeric", month: "long", year: "numeric" })
            : "Elige una fecha"}
        </span>
      </button>

      {abierto && (
        <div id={panelId} className="mt-2 rounded-xl border border-border bg-background p-3 sm:p-4">
          <div className="mb-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => elegir(sugerido)}
              className="rounded-full border border-accent/40 bg-accent/10 px-3 py-1.5 text-sm font-semibold text-accent transition hover:bg-accent/20"
            >
              Próximo domingo · {formatoFecha(sugerido, { day: "numeric", month: "short" })}
            </button>
            <button
              type="button"
              onClick={() => elegir(hoy)}
              className="rounded-full border border-border px-3 py-1.5 text-sm transition hover:bg-muted"
            >
              Hoy
            </button>
          </div>

          <div className="mb-2 flex items-center justify-between">
            <p className="font-label text-xl capitalize tracking-[0.06em]" aria-live="polite">
              {titulo}
            </p>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => cambiarMes(-1)}
                className="grid size-10 place-items-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
                aria-label="Mes anterior"
              >
                <ChevronLeft className="size-5" />
              </button>
              <button
                type="button"
                onClick={() => cambiarMes(1)}
                className="grid size-10 place-items-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
                aria-label="Mes siguiente"
              >
                <ChevronRight className="size-5" />
              </button>
            </div>
          </div>

          <div
            ref={rejilla}
            role="grid"
            aria-label={titulo}
            onKeyDown={(e) => {
              navegandoConTeclado.current = true
              onKeyDown(e)
            }}
            onPointerDown={() => (navegandoConTeclado.current = false)}
            className="grid grid-cols-7 gap-1 text-center"
          >
            {SEMANA.map((s, i) => (
              <span
                key={s}
                role="columnheader"
                aria-label={SEMANA_LARGA[i]}
                className={cx("pb-1 font-label text-base tracking-wide", i === 6 ? "text-accent" : "text-muted-foreground")}
              >
                {s}
              </span>
            ))}
            {Array.from({ length: huecos }, (_, i) => (
              <span key={`h${i}`} aria-hidden />
            ))}
            {dias.map((iso) => {
              const n = desdeIso(iso).d
              const sel = iso === valor
              const esHoy = iso === hoy
              const domingo = diaSemana(iso) === 6
              const off = deshabilitado(iso)
              return (
                <button
                  key={iso}
                  type="button"
                  role="gridcell"
                  data-fecha={iso}
                  tabIndex={iso === foco ? 0 : -1}
                  aria-selected={sel}
                  aria-disabled={off}
                  aria-label={formatoFecha(iso, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                  onClick={() => elegir(iso)}
                  onFocus={() => setFoco(iso)}
                  className={cx(
                    "relative mx-auto grid size-10 place-items-center rounded-full text-base tabular-nums transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                    sel
                      ? "bg-accent font-bold text-accent-foreground"
                      : off
                        ? "cursor-not-allowed text-muted-foreground/40"
                        : cx("hover:bg-muted", domingo ? "font-bold text-accent" : "text-foreground"),
                    esHoy && !sel && "ring-1 ring-border",
                  )}
                >
                  {n}
                </button>
              )
            })}
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            Los domingos aparecen resaltados. También puedes moverte con las flechas del teclado.
          </p>
        </div>
      )}
    </div>
  )
}

/* ---------------- Hora ---------------- */

const HORAS_HABITUALES = ["10:00", "11:00", "12:00", "13:00", "17:00", "18:00", "19:00"]

export function SelectorHora({ name, defaultValue = "12:00", id }: { name: string; defaultValue?: string; id?: string }) {
  const [valor, setValor] = React.useState(defaultValue.slice(0, 5))
  const [otra, setOtra] = React.useState(!HORAS_HABITUALES.includes(defaultValue.slice(0, 5)))
  const [h, m] = valor.split(":").map(Number)
  const fijar = (hh: number, mm: number) =>
    setValor(`${String((hh + 24) % 24).padStart(2, "0")}:${String((mm + 60) % 60).padStart(2, "0")}`)

  const stepper = (etiqueta: string, menos: () => void, mas: () => void, texto: string) => (
    <div className="flex items-center gap-1" role="group" aria-label={etiqueta}>
      <button
        type="button"
        onClick={menos}
        className="grid size-10 place-items-center rounded-full border border-border transition hover:bg-muted"
        aria-label={`Menos ${etiqueta}`}
      >
        <Minus className="size-4" />
      </button>
      <span className="w-12 text-center font-display text-3xl tabular-nums" aria-live="polite">
        {texto}
      </span>
      <button
        type="button"
        onClick={mas}
        className="grid size-10 place-items-center rounded-full border border-border transition hover:bg-muted"
        aria-label={`Más ${etiqueta}`}
      >
        <Plus className="size-4" />
      </button>
    </div>
  )

  return (
    <div id={id}>
      <input type="hidden" name={name} value={valor} />
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Hora habitual">
        {HORAS_HABITUALES.map((t) => (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={!otra && valor === t}
            onClick={() => {
              setOtra(false)
              setValor(t)
            }}
            className={cx(
              "min-h-11 rounded-full border px-3.5 text-base tabular-nums transition",
              !otra && valor === t
                ? "border-accent bg-accent font-bold text-accent-foreground"
                : "border-border hover:bg-muted",
            )}
          >
            {t}
          </button>
        ))}
        <button
          type="button"
          role="radio"
          aria-checked={otra}
          onClick={() => setOtra(true)}
          className={cx(
            "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-base transition",
            otra ? "border-accent bg-accent font-bold text-accent-foreground" : "border-border hover:bg-muted",
          )}
        >
          <Clock className="size-4" aria-hidden /> Otra hora
        </button>
      </div>
      {otra && (
        <div className="mt-3 flex flex-wrap items-center gap-4 rounded-xl border border-border bg-background p-3">
          {stepper("hora", () => fijar(h - 1, m), () => fijar(h + 1, m), String(h).padStart(2, "0"))}
          <span className="font-display text-3xl" aria-hidden>
            :
          </span>
          {stepper(
            "minutos",
            () => fijar(m - 5 < 0 ? h - 1 : h, m - 5),
            () => fijar(m + 5 >= 60 ? h + 1 : h, m + 5),
            String(m).padStart(2, "0"),
          )}
          <span className="text-sm text-muted-foreground">de 5 en 5 minutos</span>
        </div>
      )}
    </div>
  )
}

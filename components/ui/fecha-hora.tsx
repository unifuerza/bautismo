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

type Vista = "dias" | "meses" | "anios"
const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"]

export function SelectorFecha({
  name,
  defaultValue = "",
  id,
  min,
  max,
  atajos = "ninguno",
  opcional = false,
  abiertoInicial,
  mesInicial,
  onChange,
}: {
  name: string
  defaultValue?: string
  id?: string
  /** Primer día que se puede elegir (AAAA-MM-DD). El valor inicial siempre se puede mantener. */
  min?: string
  /** Último día que se puede elegir (AAAA-MM-DD) */
  max?: string
  /** "domingo": botones Próximo domingo + Hoy · "hoy": solo Hoy · "ninguno" */
  atajos?: "domingo" | "hoy" | "ninguno"
  /** Muestra "Quitar fecha" para dejar el campo vacío */
  opcional?: boolean
  /** Abre el calendario al montar (por defecto: solo si no hay valor) */
  abiertoInicial?: boolean
  /** Mes que se enseña si no hay valor (AAAA-MM-DD); por defecto, hoy */
  mesInicial?: string
  onChange?: (valor: string) => void
}) {
  const hoy = hoyMadrid()
  const [valor, setValor] = React.useState(defaultValue)
  const [abierto, setAbierto] = React.useState(abiertoInicial ?? !defaultValue)
  const base = desdeIso(defaultValue || mesInicial || hoy)
  const [mes, setMes] = React.useState({ a: base.a, m: base.m })
  const [vista, setVista] = React.useState<Vista>("dias")
  const [foco, setFoco] = React.useState(defaultValue || mesInicial || hoy)
  const rejilla = React.useRef<HTMLDivElement>(null)
  const panelId = React.useId()

  const fuera = (iso: string) => iso !== defaultValue && ((!!min && iso < min) || (!!max && iso > max))
  const anioMin = min ? desdeIso(min).a : 1900
  const anioMax = max ? desdeIso(max).a : desdeIso(hoy).a + 5

  const fijar = (v: string) => {
    setValor(v)
    onChange?.(v)
  }

  const elegir = (iso: string) => {
    if (fuera(iso)) return
    fijar(iso)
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
  const sugerido = proximoDomingo(hoy)
  const decada = Math.floor(mes.a / 12) * 12
  const anios = Array.from({ length: 12 }, (_, i) => decada + i)

  const botonNav = (label: string, onClick: () => void, icono: React.ReactNode, off = false) => (
    <button
      type="button"
      onClick={onClick}
      disabled={off}
      className="grid size-10 place-items-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-30"
      aria-label={label}
    >
      {icono}
    </button>
  )

  const celda = (activo: boolean, off: boolean) =>
    cx(
      "grid min-h-11 place-items-center rounded-full text-base tabular-nums transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
      activo
        ? "bg-accent font-bold text-accent-foreground"
        : off
          ? "cursor-not-allowed text-muted-foreground/40"
          : "hover:bg-muted",
    )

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
          "flex min-h-11 w-full items-center gap-3 rounded-xl border bg-background px-3.5 py-2.5 text-left text-base transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/20 disabled:cursor-default disabled:opacity-90",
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
          {(atajos !== "ninguno" || (opcional && valor)) && (
            <div className="mb-3 flex flex-wrap gap-2">
              {atajos === "domingo" && (
                <button
                  type="button"
                  onClick={() => elegir(sugerido)}
                  className="rounded-full border border-accent/40 bg-accent/10 px-3 py-1.5 text-sm font-semibold text-accent transition hover:bg-accent/20"
                >
                  Próximo domingo · {formatoFecha(sugerido, { day: "numeric", month: "short" })}
                </button>
              )}
              {atajos !== "ninguno" && !fuera(hoy) && (
                <button
                  type="button"
                  onClick={() => elegir(hoy)}
                  className="rounded-full border border-border px-3 py-1.5 text-sm transition hover:bg-muted"
                >
                  Hoy
                </button>
              )}
              {opcional && valor && (
                <button
                  type="button"
                  onClick={() => {
                    fijar("")
                    setAbierto(false)
                  }}
                  className="rounded-full border border-border px-3 py-1.5 text-sm text-muted-foreground transition hover:bg-muted hover:text-foreground"
                >
                  Quitar fecha
                </button>
              )}
            </div>
          )}

          {/* Cabecera: el título cambia entre días → meses → años */}
          <div className="mb-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setVista(vista === "dias" ? "meses" : vista === "meses" ? "anios" : "dias")}
              className="rounded-lg px-1.5 py-1 font-label text-xl capitalize tracking-[0.06em] transition hover:bg-muted"
              aria-label={vista === "dias" ? "Elegir mes y año" : vista === "meses" ? "Elegir año" : "Volver a los días"}
              aria-live="polite"
            >
              {vista === "dias"
                ? formatoFecha(primero, { month: "long", year: "numeric" })
                : vista === "meses"
                  ? mes.a
                  : `${anios[0]} – ${anios[11]}`}
              <ChevronRight
                className={cx("ml-1 inline size-4 align-[-1px] transition", vista !== "dias" && "rotate-90")}
                aria-hidden
              />
            </button>
            <div className="flex gap-1">
              {vista === "dias" && (
                <>
                  {botonNav("Mes anterior", () => cambiarMes(-1), <ChevronLeft className="size-5" />)}
                  {botonNav("Mes siguiente", () => cambiarMes(1), <ChevronRight className="size-5" />)}
                </>
              )}
              {vista === "meses" && (
                <>
                  {botonNav("Año anterior", () => setMes((x) => ({ ...x, a: x.a - 1 })), <ChevronLeft className="size-5" />, mes.a <= anioMin)}
                  {botonNav("Año siguiente", () => setMes((x) => ({ ...x, a: x.a + 1 })), <ChevronRight className="size-5" />, mes.a >= anioMax)}
                </>
              )}
              {vista === "anios" && (
                <>
                  {botonNav("Años anteriores", () => setMes((x) => ({ ...x, a: x.a - 12 })), <ChevronLeft className="size-5" />, anios[0] <= anioMin)}
                  {botonNav("Años siguientes", () => setMes((x) => ({ ...x, a: x.a + 12 })), <ChevronRight className="size-5" />, anios[11] >= anioMax)}
                </>
              )}
            </div>
          </div>

          {vista === "anios" && (
            <div className="grid grid-cols-3 gap-1 sm:grid-cols-4" role="group" aria-label="Años">
              {anios.map((a) => {
                const off = a < anioMin || a > anioMax
                return (
                  <button
                    key={a}
                    type="button"
                    disabled={off}
                    onClick={() => {
                      setMes((x) => ({ ...x, a }))
                      setVista("meses")
                    }}
                    className={celda(a === mes.a, off)}
                  >
                    {a}
                  </button>
                )
              })}
            </div>
          )}

          {vista === "meses" && (
            <div className="grid grid-cols-3 gap-1 sm:grid-cols-4" role="group" aria-label={`Meses de ${mes.a}`}>
              {MESES_CORTOS.map((nombre, m) => {
                const ultimo = new Date(Date.UTC(mes.a, m + 1, 0)).getUTCDate()
                const off =
                  (!!min && aIso(mes.a, m, ultimo) < min) || (!!max && aIso(mes.a, m, 1) > max)
                return (
                  <button
                    key={nombre}
                    type="button"
                    disabled={off}
                    onClick={() => {
                      setMes((x) => ({ ...x, m }))
                      setVista("dias")
                    }}
                    className={cx(celda(m === mes.m, off), "capitalize")}
                  >
                    {nombre}
                  </button>
                )
              })}
            </div>
          )}

          {vista === "dias" && (
            <div
              ref={rejilla}
              role="grid"
              aria-label={formatoFecha(primero, { month: "long", year: "numeric" })}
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
                const sel = iso === valor
                const off = fuera(iso)
                const domingo = diaSemana(iso) === 6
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
                      iso === hoy && !sel && "ring-1 ring-border",
                    )}
                  >
                    {desdeIso(iso).d}
                  </button>
                )
              })}
            </div>
          )}

          <p className="mt-3 text-sm text-muted-foreground">
            {vista === "dias"
              ? "Toca el mes de arriba para saltar a otro mes o año. Los domingos van resaltados."
              : vista === "meses"
                ? "Elige el mes."
                : "Elige el año."}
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

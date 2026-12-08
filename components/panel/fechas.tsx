"use client"

import * as React from "react"
import { CalendarDays, Globe, Loader2, MapPin, Pencil, Plus, Trash2 } from "lucide-react"
import { btnPrimary, cx, inputCls, Modal, Tile } from "@/components/ui/bento"
import { db } from "@/lib/panel"
import { diasHasta, formatoFecha, horaCorta, hoy, proximo, type Bautismo } from "@/lib/bautismo"
import { site } from "@/lib/site"

/** Pide a la web pública que se regenere ya con la fecha nueva (si falla, se actualiza sola en 5 min). */
async function actualizarWeb() {
  try {
    const { data } = await db().auth.getSession()
    const token = data.session?.access_token
    if (!token) return false
    const r = await fetch("/api/revalidar", { method: "POST", headers: { Authorization: `Bearer ${token}` } })
    return r.ok
  } catch {
    return false
  }
}

function Fila({
  b,
  esProximo,
  admin,
  onEditar,
  onBorrar,
}: {
  b: Bautismo
  esProximo: boolean
  admin: boolean
  onEditar: () => void
  onBorrar: () => void
}) {
  const dias = diasHasta(b.fecha)
  return (
    <li
      className={cx(
        "flex flex-wrap items-center gap-4 rounded-xl border px-4 py-3",
        esProximo ? "border-accent/50 bg-accent/5" : "border-border",
      )}
    >
      <div className="grid w-14 shrink-0 place-items-center rounded-lg bg-muted py-1.5 text-center">
        <span className="font-display text-2xl leading-none">{formatoFecha(b.fecha, { day: "numeric" })}</span>
        <span className="font-label text-sm tracking-wide">{formatoFecha(b.fecha, { month: "short" })}</span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-semibold first-letter:uppercase">
          {formatoFecha(b.fecha, { weekday: "long", day: "numeric", month: "long", year: "numeric" })} ·{" "}
          {horaCorta(b.hora)}
        </p>
        <p className="mt-0.5 flex items-center gap-1.5 truncate text-sm text-muted-foreground">
          <MapPin className="size-3.5 shrink-0" aria-hidden /> {b.lugar}
        </p>
        {esProximo && (
          <p className="mt-1.5 flex items-center gap-1.5 text-sm font-semibold text-accent">
            <Globe className="size-3.5" aria-hidden />
            Se muestra en la web · {dias === 0 ? "es hoy" : `faltan ${dias} ${dias === 1 ? "día" : "días"}`}
          </p>
        )}
      </div>
      {admin && (
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onEditar}
            className="grid size-10 place-items-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground"
            aria-label="Cambiar esta fecha"
          >
            <Pencil className="size-4" />
          </button>
          <button
            type="button"
            onClick={onBorrar}
            className="grid size-10 place-items-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-red-300"
            aria-label="Borrar esta fecha"
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      )}
    </li>
  )
}

export function FechasTile({
  bautismos,
  admin,
  onCambio,
  abrirNuevo = 0,
}: {
  bautismos: Bautismo[]
  admin: boolean
  onCambio: () => void
  /** Cambia cada vez que una acción rápida pide añadir una fecha */
  abrirNuevo?: number
}) {
  const [editando, setEditando] = React.useState<Bautismo | "nueva" | null>(null)
  const [aviso, setAviso] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [verPasadas, setVerPasadas] = React.useState(false)

  React.useEffect(() => {
    if (abrirNuevo && admin) setEditando("nueva")
  }, [abrirNuevo, admin])

  const hoyStr = hoy()
  const siguiente = proximo(bautismos, hoyStr)
  const futuras = bautismos
    .filter((b) => b.fecha >= hoyStr)
    .sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora))
  const pasadas = bautismos
    .filter((b) => b.fecha < hoyStr)
    .sort((a, b) => (b.fecha + b.hora).localeCompare(a.fecha + a.hora))

  async function trasCambio(mensaje: string) {
    onCambio()
    const ok = await actualizarWeb()
    setAviso(ok ? `${mensaje} La web ya muestra la fecha actualizada.` : `${mensaje} La web se actualizará en unos minutos.`)
  }

  async function borrar(b: Bautismo) {
    const texto = formatoFecha(b.fecha, { day: "numeric", month: "long", year: "numeric" })
    if (!window.confirm(`¿Borrar el bautismo del ${texto}?`)) return
    setError(null)
    const { error } = await db().from("bautismos").delete().eq("id", b.id)
    if (error) return setError("No se pudo borrar la fecha.")
    await trasCambio("Fecha borrada.")
  }

  return (
    <Tile
      title="Fechas de bautismo"
      action={
        admin && (
          <button type="button" onClick={() => setEditando("nueva")} className={btnPrimary}>
            <Plus className="size-4" /> Añadir fecha
          </button>
        )
      }
    >
      <p className="-mt-2 mb-4 text-sm text-muted-foreground">
        La web pública muestra siempre la próxima fecha de esta lista. Al guardar un cambio, la web se actualiza
        sola.
        {!admin && " Solo coordinadores y staff pueden cambiar las fechas."}
      </p>

      {aviso && (
        <p role="status" className="mb-3 rounded-xl bg-emerald-400/10 px-3 py-2 text-sm text-emerald-300">
          {aviso}
        </p>
      )}
      {error && (
        <p role="alert" className="mb-3 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-300">
          {error}
        </p>
      )}

      {futuras.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center">
          <CalendarDays className="mx-auto size-6 text-muted-foreground" />
          <p className="mt-2 font-semibold">No hay ningún bautismo programado</p>
          <p className="mt-1 text-sm text-muted-foreground">La web muestra «Próxima fecha por confirmar».</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {futuras.map((b) => (
            <Fila
              key={b.id}
              b={b}
              esProximo={b.id === siguiente?.id}
              admin={admin}
              onEditar={() => setEditando(b)}
              onBorrar={() => borrar(b)}
            />
          ))}
        </ul>
      )}

      {pasadas.length > 0 && (
        <div className="mt-6">
          <button
            type="button"
            onClick={() => setVerPasadas((v) => !v)}
            className="text-sm font-semibold text-accent hover:underline"
          >
            {verPasadas ? "Ocultar" : "Ver"} fechas anteriores ({pasadas.length})
          </button>
          {verPasadas && (
            <ul className="mt-3 space-y-2 opacity-80">
              {pasadas.map((b) => (
                <Fila
                  key={b.id}
                  b={b}
                  esProximo={false}
                  admin={admin}
                  onEditar={() => setEditando(b)}
                  onBorrar={() => borrar(b)}
                />
              ))}
            </ul>
          )}
        </div>
      )}

      <Modal
        open={editando !== null}
        onClose={() => setEditando(null)}
        title={editando === "nueva" ? "Añadir fecha de bautismo" : "Cambiar fecha de bautismo"}
      >
        {editando !== null && (
          <FormFecha
            key={editando === "nueva" ? "nueva" : editando.id}
            actual={editando === "nueva" ? null : editando}
            onHecho={async (mensaje) => {
              setEditando(null)
              setError(null)
              await trasCambio(mensaje)
            }}
          />
        )}
      </Modal>
    </Tile>
  )
}

function FormFecha({ actual, onHecho }: { actual: Bautismo | null; onHecho: (mensaje: string) => void }) {
  const [guardando, setGuardando] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  async function guardar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const d = new FormData(e.currentTarget)
    const fecha = String(d.get("fecha") ?? "")
    const hora = String(d.get("hora") ?? "")
    const lugar = String(d.get("lugar") ?? "").trim()
    if (!fecha) return setError("Indica la fecha.")
    if (!hora) return setError("Indica la hora.")
    if (lugar.length < 2) return setError("Indica el lugar.")
    setGuardando(true)
    setError(null)
    const datos = { fecha, hora, lugar, actualizado_at: new Date().toISOString() }
    const res = actual
      ? await db().from("bautismos").update(datos).eq("id", actual.id)
      : await db().from("bautismos").insert(datos)
    setGuardando(false)
    if (res.error) return setError("No se pudo guardar. Inténtalo de nuevo.")
    onHecho(actual ? "Fecha cambiada." : "Fecha añadida.")
  }

  return (
    <form onSubmit={guardar} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="b-fecha" className="mb-1.5 block text-sm font-medium">
            Fecha
          </label>
          <input
            id="b-fecha"
            name="fecha"
            type="date"
            required
            defaultValue={actual?.fecha ?? ""}
            className={inputCls}
          />
        </div>
        <div>
          <label htmlFor="b-hora" className="mb-1.5 block text-sm font-medium">
            Hora
          </label>
          <input
            id="b-hora"
            name="hora"
            type="time"
            required
            defaultValue={actual?.hora.slice(0, 5) ?? "12:00"}
            className={inputCls}
          />
        </div>
      </div>
      <div>
        <label htmlFor="b-lugar" className="mb-1.5 block text-sm font-medium">
          Lugar
        </label>
        <input
          id="b-lugar"
          name="lugar"
          required
          maxLength={200}
          defaultValue={actual?.lugar ?? site.contacto.direccion}
          className={inputCls}
        />
      </div>
      {error && <p className="text-sm text-red-300">{error}</p>}
      <button type="submit" disabled={guardando} className={`${btnPrimary} w-full py-2.5`}>
        {guardando && <Loader2 className="size-4 animate-spin" />}
        {actual ? "Guardar cambios" : "Añadir fecha"}
      </button>
      <p className="text-center text-sm text-muted-foreground">
        Si es la fecha más próxima, aparecerá en la web en cuanto guardes.
      </p>
    </form>
  )
}

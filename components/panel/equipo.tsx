"use client"

import * as React from "react"
import { Clock, Loader2, MailCheck, RotateCw, Send, ShieldCheck, Trash2, UserPlus } from "lucide-react"
import { btnPrimary, cx, inputCls, Modal, Pills, Tile } from "@/components/ui/bento"
import { db, hace, invitarMiembro, NIVEL, puedeGestionar, ROL_LABEL, rolesAsignables, type Miembro, type Rol } from "@/lib/panel"

export const rolBadge: Record<Rol, string> = {
  voluntario: "bg-sky-400/15 text-sky-300",
  coordinador: "bg-violet-400/15 text-violet-300",
  staff: "bg-amber-400/15 text-amber-300",
}

function mensajeError(msg: string) {
  if (msg.includes("No existe ninguna cuenta"))
    return "No existe ninguna cuenta con ese correo. Créala primero en Supabase."
  if (msg.includes("propio")) return "No puedes cambiar tu propio acceso."
  if (msg.includes("Sin permiso")) return "No tienes permiso para hacer esto."
  return "No se pudo guardar. Inténtalo de nuevo."
}

/** Gestión del equipo: coordinador (todos) y staff (solo voluntarios). */
export function EquipoTile({
  miembros,
  yo,
  miRol,
  onCambio,
  abrirNuevo = 0,
}: {
  miembros: Miembro[]
  yo: string
  miRol: Rol
  onCambio: () => void
  /** Cambia cada vez que una acción rápida pide dar acceso a alguien */
  abrirNuevo?: number
}) {
  const [agregando, setAgregando] = React.useState(false)
  React.useEffect(() => {
    if (abrirNuevo) setAgregando(true)
  }, [abrirNuevo])
  const [ocupado, setOcupado] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [aviso, setAviso] = React.useState<string | null>(null)

  async function reenviar(m: Miembro) {
    if (!m.email) return
    setOcupado(m.user_id)
    setError(null)
    setAviso(null)
    const r = await invitarMiembro({ email: m.email, accion: "reenviar" })
    setOcupado(null)
    if (!r.ok) return setError(r.error)
    setAviso(r.mensaje)
  }

  async function cambiarRol(m: Miembro, rol: Rol) {
    if (rol === m.rol) return
    setOcupado(m.user_id)
    setError(null)
    const { error } = await db().rpc("cambiar_rol", { p_user: m.user_id, p_rol: rol })
    setOcupado(null)
    if (error) return setError(mensajeError(error.message))
    onCambio()
  }

  async function quitar(m: Miembro) {
    if (
      !window.confirm(
        `¿Quitar el acceso al panel a ${m.nombre}? Su cuenta seguirá existiendo, pero no podrá entrar.`,
      )
    )
      return
    setOcupado(m.user_id)
    setError(null)
    const { error } = await db().rpc("quitar_miembro", { p_user: m.user_id })
    setOcupado(null)
    if (error) return setError(mensajeError(error.message))
    onCambio()
  }

  const lista = [...miembros].sort((a, b) => NIVEL[b.rol] - NIVEL[a.rol] || a.nombre.localeCompare(b.nombre))
  const asignables = rolesAsignables(miRol)

  return (
    <Tile
      title={
        <span>
          Equipo <sup className="text-[11px]">{miembros.length}</sup>
        </span>
      }
      className="sm:col-span-2 lg:col-span-4"
      action={
        <button type="button" onClick={() => setAgregando(true)} className={btnPrimary}>
          <UserPlus className="size-4" /> Dar acceso
        </button>
      }
    >
      <p className="-mt-2 mb-4 flex items-center gap-2 text-[12px] text-muted-foreground">
        <ShieldCheck className="size-3.5" />
        {miRol === "coordinador"
          ? "Coordinador: gestiona todo y a todo el equipo. Staff: edita los datos y gestiona voluntarios. Voluntario: consulta candidatos, registra batas y lee el libro."
          : "Como staff puedes editar los datos e invitar o quitar voluntarios. Los cambios de staff y coordinadores los hace un coordinador."}
      </p>
      {error && (
        <p role="alert" className="mb-3 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-300">
          {error}
        </p>
      )}
      {aviso && (
        <p role="status" className="mb-3 rounded-xl bg-emerald-400/10 px-3 py-2 text-sm text-emerald-300">
          {aviso}
        </p>
      )}
      <ul className="grid gap-2 md:grid-cols-2">
        {lista.map((m) => {
          const soyYo = m.user_id === yo
          const gestionable = !soyYo && puedeGestionar(miRol, m.rol)
          return (
            <li
              key={m.user_id}
              className="flex flex-wrap items-center gap-3 rounded-2xl border border-border px-3 py-2.5"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-medium">
                  {m.nombre} {soyYo && <span className="text-[12px] text-muted-foreground">(tú)</span>}
                </p>
                <p className="truncate text-[12px] text-muted-foreground">{m.email ?? "—"}</p>
                {m.verificado ? (
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {m.ultimo_acceso ? `Último acceso ${hace(m.ultimo_acceso)}` : "Aún no ha entrado"}
                  </p>
                ) : (
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/15 px-2 py-0.5 font-semibold text-amber-300">
                      <Clock className="size-3" /> Pendiente de verificar
                    </span>
                    {gestionable && (
                      <button
                        type="button"
                        onClick={() => reenviar(m)}
                        disabled={ocupado === m.user_id}
                        className="inline-flex items-center gap-1 font-semibold text-accent hover:underline disabled:opacity-60 max-md:min-h-11 max-md:text-sm"
                      >
                        <RotateCw className="size-3" /> Reenviar correo
                      </button>
                    )}
                  </p>
                )}
              </div>
              {!gestionable ? (
                <span className={cx("rounded-full px-2.5 py-0.5 text-[11px] font-semibold", rolBadge[m.rol])}>
                  {ROL_LABEL[m.rol]}
                </span>
              ) : (
                <div className="flex items-center gap-1.5">
                  {ocupado === m.user_id && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
                  {asignables.length > 1 ? (
                    <Pills
                      label={`Rol de ${m.nombre}`}
                      value={m.rol}
                      options={asignables}
                      onChange={(r) => cambiarRol(m, r)}
                      render={(r) => ROL_LABEL[r]}
                    />
                  ) : (
                    <span className={cx("rounded-full px-2.5 py-0.5 text-[11px] font-semibold", rolBadge[m.rol])}>
                      {ROL_LABEL[m.rol]}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => quitar(m)}
                    className="grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-red-300 md:size-8"
                    aria-label={`Quitar acceso a ${m.nombre}`}
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              )}
            </li>
          )
        })}
      </ul>

      <Modal open={agregando} onClose={() => setAgregando(false)} title="Dar acceso al panel">
        <FormMiembro
          asignables={asignables}
          onHecho={() => {
            setAgregando(false)
            onCambio()
          }}
        />
      </Modal>
    </Tile>
  )
}

function FormMiembro({ onHecho, asignables }: { onHecho: () => void; asignables: Rol[] }) {
  const [rol, setRol] = React.useState<Rol>("voluntario")
  const [guardando, setGuardando] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [hecho, setHecho] = React.useState<string | null>(null)

  async function guardar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const d = new FormData(e.currentTarget)
    setGuardando(true)
    setError(null)
    const r = await invitarMiembro({
      email: String(d.get("email")).trim(),
      nombre: String(d.get("nombre")).trim(),
      rol,
      accion: "invitar",
    })
    setGuardando(false)
    if (!r.ok) return setError(r.error)
    setHecho(r.mensaje)
  }

  if (hecho)
    return (
      <div className="py-4 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-muted text-accent">
          <MailCheck className="size-7" />
        </span>
        <p className="mx-auto mt-4 max-w-sm text-sm">{hecho}</p>
        <p className="mx-auto mt-2 max-w-sm text-[12px] text-muted-foreground">
          Hasta que confirme su correo aparecerá como «Pendiente de verificar».
        </p>
        <button type="button" onClick={onHecho} className={`${btnPrimary} mt-5 px-6`}>
          Entendido
        </button>
      </div>
    )

  return (
    <form onSubmit={guardar} className="space-y-4">
      <p className="rounded-xl bg-muted/60 px-3.5 py-3 text-[13px] text-muted-foreground">
        Le enviaremos un <strong className="text-foreground">correo de confirmación</strong>. Cuando lo abra,
        verificará su correo y creará su contraseña para entrar al panel.
      </p>
      <div>
        <label htmlFor="m-nombre" className="mb-1.5 block text-sm font-medium">
          Nombre
        </label>
        <input id="m-nombre" name="nombre" required maxLength={80} className={inputCls} />
      </div>
      <div>
        <label htmlFor="m-email" className="mb-1.5 block text-sm font-medium">
          Correo
        </label>
        <input id="m-email" name="email" type="email" required maxLength={160} className={inputCls} />
      </div>
      <div>
        <p className="mb-1.5 text-sm font-medium">Rol</p>
        {asignables.length > 1 ? (
          <Pills label="Rol" value={rol} options={asignables} onChange={setRol} render={(r) => ROL_LABEL[r]} />
        ) : (
          <p className="text-[13px] text-muted-foreground">
            Voluntario. Solo un coordinador puede dar acceso como staff o coordinador.
          </p>
        )}
      </div>
      {error && (
        <p role="alert" className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-300">
          {error}
        </p>
      )}
      <button type="submit" disabled={guardando} className={`${btnPrimary} w-full py-2.5`}>
        {guardando ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
        Enviar invitación
      </button>
      <p className="text-[12px] text-muted-foreground">
        Si la persona ya tenía una cuenta verificada, solo se le da acceso con el rol elegido.
      </p>
    </form>
  )
}

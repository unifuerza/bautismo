import { supabase } from "@/lib/supabase"

export type Estado = "nuevo" | "contactado" | "bautizado"
export const ESTADOS: readonly Estado[] = ["nuevo", "contactado", "bautizado"] as const
export const ESTADO_LABEL: Record<Estado, string> = {
  nuevo: "Nuevo",
  contactado: "Contactado",
  bautizado: "Bautizado",
}

export type Rol = "voluntario" | "coordinador" | "staff"
export const ROLES: readonly Rol[] = ["voluntario", "staff", "coordinador"] as const
export const ROL_LABEL: Record<Rol, string> = {
  voluntario: "Voluntario",
  coordinador: "Coordinador",
  staff: "Staff",
}
/** Coordinador y staff editan los datos; el voluntario solo consulta y registra batas. */
export const esAdmin = (rol: Rol) => rol === "coordinador" || rol === "staff"

/** Jerarquía: coordinador > staff > voluntario (la base de datos aplica la misma regla). */
export const NIVEL: Record<Rol, number> = { voluntario: 1, staff: 2, coordinador: 3 }
/** Roles que `yo` puede asignar: el coordinador, todos; el staff, solo los inferiores al suyo. */
export const rolesAsignables = (yo: Rol): Rol[] =>
  yo === "coordinador" ? [...ROLES] : ROLES.filter((r) => NIVEL[r] < NIVEL[yo])
/** ¿Puede `yo` cambiar el rol o quitar el acceso a alguien con rol `otro`? */
export const puedeGestionar = (yo: Rol, otro: Rol) =>
  esAdmin(yo) && (yo === "coordinador" || NIVEL[otro] < NIVEL[yo])

export interface Miembro {
  user_id: string
  nombre: string
  rol: Rol
  email: string | null
  created_at: string
  verificado: boolean
  ultimo_acceso: string | null
}

/** Llama a la función del servidor que invita a una persona (o reenvía su invitación). */
export async function invitarMiembro(datos: {
  email: string
  nombre?: string
  rol?: Rol
  accion?: "invitar" | "reenviar"
}): Promise<{ ok: true; mensaje: string } | { ok: false; error: string }> {
  const { data, error } = await db().functions.invoke("invitar-miembro", { body: datos })
  if (error) {
    let msg = "No se pudo enviar la invitación. Inténtalo de nuevo."
    const ctx = (error as { context?: Response }).context
    if (ctx && typeof ctx.json === "function") {
      try {
        const j = await ctx.json()
        if (j?.error) msg = j.error
      } catch {
        /* mensaje genérico */
      }
    }
    return { ok: false, error: msg }
  }
  return { ok: true, mensaje: (data as { mensaje: string }).mensaje }
}

export type Sexo = "hombre" | "mujer"
export const SEXO_LABEL: Record<Sexo, string> = { hombre: "Hombre", mujer: "Mujer" }

export interface Candidato {
  id: string
  created_at: string
  nombre: string
  telefono: string
  email: string | null
  fe: string
  mensaje: string | null
  estado: Estado
  fecha_nacimiento: string | null
  sexo: Sexo | null
  fecha_bautismo: string | null
  foto_path: string | null
  libro_leido: boolean
  actualizado_at: string | null
}

export interface RegistroBata {
  id: string
  created_at: string
  tipo: "planchado" | "usado"
  cantidad: number
  persona: string
  nota: string | null
}

export const FOTOS = "fotos-bautismo"
export const LIBRO = "libro-bautismo"
export const LIBRO_PATH = "libro-del-bautismo.pdf"

export function db() {
  if (!supabase) throw new Error("Supabase no está configurado (faltan las variables de entorno).")
  return supabase
}

export function edad(fecha: string | null) {
  if (!fecha) return null
  const n = new Date(fecha + "T00:00:00")
  const h = new Date()
  let e = h.getFullYear() - n.getFullYear()
  if (h.getMonth() < n.getMonth() || (h.getMonth() === n.getMonth() && h.getDate() < n.getDate())) e--
  return e
}

export function fechaCorta(fecha: string | null) {
  if (!fecha) return "—"
  const d = fecha.length === 10 ? new Date(fecha + "T00:00:00") : new Date(fecha)
  return d.toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" })
}

const rtf = new Intl.RelativeTimeFormat("es", { numeric: "auto" })
export function hace(iso: string) {
  const s = (new Date(iso).getTime() - Date.now()) / 1000
  const abs = Math.abs(s)
  if (abs < 60) return "ahora"
  if (abs < 3600) return rtf.format(Math.round(s / 60), "minute")
  if (abs < 86400) return rtf.format(Math.round(s / 3600), "hour")
  if (abs < 86400 * 30) return rtf.format(Math.round(s / 86400), "day")
  return fechaCorta(iso)
}

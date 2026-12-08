import { createClient, type SupportedStorage } from "@supabase/supabase-js"

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

const RECORDAR = "panel-recordar"
const ULTIMO_CORREO = "panel-ultimo-correo"

function seguro<T>(fn: () => T, porDefecto: T): T {
  try {
    return fn()
  } catch {
    return porDefecto
  }
}

/** ¿Mantener la sesión abierta al cerrar el navegador? (por defecto, sí) */
export function recordarSesion(): boolean {
  return seguro(() => localStorage.getItem(RECORDAR) !== "no", true)
}

/** Guarda la preferencia antes de iniciar sesión; con "no" la sesión vive solo en esta pestaña. */
export function setRecordarSesion(recordar: boolean, correo?: string) {
  seguro(() => {
    localStorage.setItem(RECORDAR, recordar ? "si" : "no")
    if (recordar && correo) localStorage.setItem(ULTIMO_CORREO, correo)
    else localStorage.removeItem(ULTIMO_CORREO)
  }, undefined)
}

/** Correo con el que se entró la última vez (solo si se marcó «Recordarme»). */
export function ultimoCorreo(): string {
  return seguro(() => localStorage.getItem(ULTIMO_CORREO) ?? "", "")
}

/**
 * Almacén de la sesión: localStorage si la persona marcó «Recordarme» (sigue dentro al volver),
 * sessionStorage si no (se cierra al cerrar el navegador).
 */
const almacen: SupportedStorage = {
  getItem: (k) => seguro(() => localStorage.getItem(k) ?? sessionStorage.getItem(k), null),
  setItem: (k, v) =>
    seguro(() => {
      if (recordarSesion()) {
        localStorage.setItem(k, v)
        sessionStorage.removeItem(k)
      } else {
        sessionStorage.setItem(k, v)
        localStorage.removeItem(k)
      }
    }, undefined),
  removeItem: (k) =>
    seguro(() => {
      localStorage.removeItem(k)
      sessionStorage.removeItem(k)
    }, undefined),
}

/** Cliente público de Supabase (clave publishable; los permisos los controla RLS). */
export const supabase =
  url && key
    ? createClient(url, key, typeof window === "undefined" ? undefined : { auth: { storage: almacen } })
    : null

import { createClient } from "@supabase/supabase-js"

/** Una fecha de bautismo (tabla public.bautismos). fecha: AAAA-MM-DD · hora: HH:MM[:SS] */
export interface Bautismo {
  id: string
  fecha: string
  hora: string
  lugar: string
}

const ZONA = "Europe/Madrid"

/** Hoy en Madrid, como AAAA-MM-DD. */
export function hoy() {
  return new Date().toLocaleDateString("en-CA", { timeZone: ZONA })
}

/** La próxima fecha (hoy incluido), o null si no hay ninguna programada. */
export function proximo(bautismos: Bautismo[], desde = hoy()) {
  return (
    [...bautismos]
      .filter((b) => b.fecha >= desde)
      .sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora))[0] ?? null
  )
}

/** Formatea una fecha AAAA-MM-DD sin que la zona horaria la mueva de día. */
export function formatoFecha(fecha: string, opciones: Intl.DateTimeFormatOptions) {
  const [a, m, d] = fecha.split("-").map(Number)
  return new Date(Date.UTC(a, m - 1, d, 12)).toLocaleDateString("es-ES", { ...opciones, timeZone: "UTC" })
}

/** "12:00 h" (con espacio que no se separa de la hora). */
export function horaCorta(hora: string) {
  return `${hora.slice(0, 5)} h`
}

/** Días que faltan desde hoy (Madrid) hasta la fecha. */
export function diasHasta(fecha: string) {
  const [a, m, d] = fecha.split("-").map(Number)
  const [ha, hm, hd] = hoy().split("-").map(Number)
  return Math.round((Date.UTC(a, m - 1, d) - Date.UTC(ha, hm - 1, hd)) / 86400000)
}

/**
 * Lee la próxima fecha desde Supabase en el servidor (para la web pública).
 * Si Supabase no responde, devuelve null y la web muestra "por confirmar" en vez de fallar.
 */
export async function getProximoBautismo(): Promise<Bautismo | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) return null
  try {
    const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
    const { data, error } = await sb
      .from("bautismos")
      .select("id, fecha, hora, lugar")
      .gte("fecha", hoy())
      .order("fecha")
      .order("hora")
      .limit(1)
      .abortSignal(AbortSignal.timeout(5000))
    if (error) return null
    return (data?.[0] as Bautismo | undefined) ?? null
  } catch {
    return null
  }
}

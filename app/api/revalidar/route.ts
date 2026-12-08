import { revalidatePath } from "next/cache"
import { createClient } from "@supabase/supabase-js"

/**
 * Regenera la página pública al momento cuando el equipo cambia una fecha de bautismo.
 * Solo coordinadores y staff: se comprueba con su sesión de Supabase (public.es_admin()).
 */
export async function POST(req: Request) {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "")
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!token || !url || !key) return Response.json({ ok: false }, { status: 401 })

  const sb = createClient(url, key, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: esAdmin, error } = await sb.rpc("es_admin")
  if (error || !esAdmin) return Response.json({ ok: false }, { status: 403 })

  revalidatePath("/")
  return Response.json({ ok: true })
}

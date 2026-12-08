"use client"

import * as React from "react"
import {
  db,
  esAdmin,
  FOTOS,
  type Candidato,
  type Miembro,
  type RegistroBata,
  type Rol,
} from "@/lib/panel"
import { Cargando, Login, SinPermiso, useAcceso } from "./acceso"
import dynamic from "next/dynamic"

// Los gráficos (Recharts) solo se descargan al abrir el Resumen
const DashboardResumen = dynamic(() => import("./dashboard-resumen").then((m) => m.DashboardResumen), {
  ssr: false,
  loading: () => (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4" aria-busy="true" aria-label="Cargando resumen">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="h-36 animate-pulse rounded-xl border border-border bg-card" />
      ))}
      <div className="h-80 animate-pulse rounded-xl border border-border bg-card md:col-span-2 lg:col-span-4" />
    </div>
  ),
})
import { PanelShell, useRuta } from "./shell"
import { BatasTile, calcularPlanchadas, RegistroBatasTile } from "./batas"
import { BautizadosTile, CandidatosTile } from "./candidatos"
import { LibroTile } from "./libro"
import { EquipoTile } from "./equipo"
import { FechasTile } from "./fechas"
import { proximo, type Bautismo } from "@/lib/bautismo"

interface Datos {
  candidatos: Candidato[]
  registro: RegistroBata[]
  total: number
  fotos: Record<string, string>
  equipo: Miembro[]
  bautismos: Bautismo[]
}

async function cargarDatos(admin: boolean): Promise<Datos> {
  const sb = db()
  const [c, r, a, e, b] = await Promise.all([
    sb.from("inscripciones_bautismo").select("*").order("created_at", { ascending: false }),
    sb.from("batas_registro").select("*").order("created_at", { ascending: false }),
    sb.from("ajustes").select("valor").eq("clave", "batas_total").maybeSingle(),
    admin ? sb.rpc("listar_equipo") : Promise.resolve({ data: [] as Miembro[], error: null }),
    sb.from("bautismos").select("id, fecha, hora, lugar").order("fecha", { ascending: false }),
  ])
  if (c.error || r.error) throw new Error("No se pudieron cargar los datos.")
  const candidatos = (c.data ?? []) as Candidato[]
  const paths = candidatos.map((x) => x.foto_path).filter((p): p is string => !!p)
  const fotos: Record<string, string> = {}
  if (paths.length) {
    const { data } = await sb.storage.from(FOTOS).createSignedUrls(paths, 60 * 60)
    for (const f of data ?? []) if (f.path && f.signedUrl) fotos[f.path] = f.signedUrl
  }
  return {
    candidatos,
    registro: (r.data ?? []) as RegistroBata[],
    total: Number(a.data?.valor ?? 0),
    fotos,
    equipo: (e.data ?? []) as Miembro[],
    bautismos: (b.data ?? []) as Bautismo[],
  }
}

export function PanelApp() {
  const acceso = useAcceso()
  if (acceso.estado === "cargando") return <Cargando />
  if (acceso.estado === "fuera") return <Login />
  if (acceso.estado === "sin-permiso") return <SinPermiso email={acceso.session.user.email} />
  return (
    <Dashboard
      nombre={acceso.nombre}
      rol={acceso.rol}
      userId={acceso.session.user.id}
      email={acceso.session.user.email}
    />
  )
}

function Dashboard({
  nombre,
  rol,
  userId,
  email,
}: {
  nombre: string
  rol: Rol
  userId: string
  email?: string
}) {
  const admin = esAdmin(rol)
  const ruta = useRuta()
  const [datos, setDatos] = React.useState<Datos | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [recargando, setRecargando] = React.useState(false)

  const recargar = React.useCallback(async () => {
    setRecargando(true)
    try {
      setDatos(await cargarDatos(admin))
      setError(null)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setRecargando(false)
    }
  }, [admin])

  React.useEffect(() => {
    recargar()
  }, [recargar])

  if (!datos) return error ? <ErrorCarga mensaje={error} onRetry={recargar} /> : <Cargando />

  const planchadas = calcularPlanchadas(datos.registro, datos.total)
  const pendientes = datos.candidatos.filter((c) => c.estado !== "bautizado").length
  // Un voluntario que entra en #/equipo ve el resumen
  const vista = ruta.vista === "equipo" && !admin ? "resumen" : ruta.vista
  const senal = (accion: typeof ruta.accion) => (ruta.accion === accion ? ruta.n : 0)

  return (
    <PanelShell
      vista={vista}
      nombre={nombre}
      rol={rol}
      email={email}
      admin={admin}
      pendientes={pendientes}
      proximo={proximo(datos.bautismos)}
      recargando={recargando}
      onRecargar={recargar}
    >
      {error && (
        <p role="alert" className="rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300">
          {error}
        </p>
      )}

      {vista === "resumen" && (
        <DashboardResumen
          candidatos={datos.candidatos}
          registro={datos.registro}
          totalBatas={datos.total}
          planchadas={planchadas}
          admin={admin}
        />
      )}

      {vista === "candidatos" && (
        <CandidatosTile
          candidatos={datos.candidatos}
          fotos={datos.fotos}
          admin={admin}
          onCambio={recargar}
          abrirNuevo={senal("nuevo")}
        />
      )}

      {vista === "fechas" && (
        <div className="max-w-3xl">
          <FechasTile bautismos={datos.bautismos} admin={admin} onCambio={recargar} abrirNuevo={senal("nuevo")} />
        </div>
      )}

      {vista === "bautizados" && <BautizadosTile candidatos={datos.candidatos} fotos={datos.fotos} />}

      {vista === "libro" && (
        <div className="max-w-xl">
          <LibroTile candidatos={datos.candidatos} admin={admin} />
        </div>
      )}

      {vista === "batas" && (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          {/* envoltorios: los bloques traen posiciones de rejilla del diseño anterior */}
          <div className="min-w-0">
            <BatasTile
              total={datos.total}
              planchadas={planchadas}
              persona={nombre}
              admin={admin}
              onCambio={recargar}
              abrirPlanchado={senal("planchado")}
            />
          </div>
          <div className="min-w-0">
            <RegistroBatasTile registro={datos.registro} admin={admin} onCambio={recargar} />
          </div>
        </div>
      )}

      {vista === "equipo" && admin && (
        <EquipoTile miembros={datos.equipo} yo={userId} miRol={rol} onCambio={recargar} abrirNuevo={senal("nuevo")} />
      )}
    </PanelShell>
  )
}

function ErrorCarga({ mensaje, onRetry }: { mensaje: string; onRetry: () => void }) {
  return (
    <div className="grid min-h-[100svh] place-items-center bg-background px-4 text-center text-foreground">
      <div>
        <p className="text-muted-foreground">{mensaje}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 rounded-full border border-border px-4 py-2 text-sm font-semibold"
        >
          Reintentar
        </button>
      </div>
    </div>
  )
}

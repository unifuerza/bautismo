"use client"

// Página "Resumen" del panel, adaptada del bloque Efferd "dashboard-4":
// tarjetas de resumen, gráfico de inscripciones, gráfico de batas, candidatos por estado y acciones rápidas.
// Todos los números salen de los datos reales de Supabase.

import * as React from "react"
import { Area, AreaChart, CartesianGrid, Label, Line, LineChart, Pie, PieChart, XAxis, YAxis } from "recharts"
import {
  ArrowRightIcon,
  BookOpenIcon,
  CalendarDaysIcon,
  ChevronRightIcon,
  ExternalLinkIcon,
  ShirtIcon,
  UserPlusIcon,
  UsersIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from "@/components/ui/item"
import { Delta, DeltaIcon, DeltaValue } from "@/components/ui/delta"
import { ESTADO_LABEL, type Candidato, type Estado, type RegistroBata } from "@/lib/panel"

const DIA = 86400000

/* ---------------- utilidades de fechas ---------------- */

function inicioDia(t: number) {
  const d = new Date(t)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

function etiquetaDia(t: number) {
  return new Date(t).toLocaleDateString("es-ES", { day: "numeric", month: "short" })
}

function variacion(actual: number, anterior: number) {
  if (anterior === 0) return actual === 0 ? 0 : undefined // sin base no hay porcentaje honesto
  return ((actual - anterior) / anterior) * 100
}

/* ---------------- Tarjetas de resumen ---------------- */

type Stat = { label: string; value: string; hint: string; delta?: number }

function StatCard({ stat }: { stat: Stat }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-normal text-muted-foreground">{stat.label}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-3xl font-bold tabular-nums tracking-tight">{stat.value}</p>
      </CardContent>
      <CardFooter className="gap-1.5 text-sm">
        {stat.delta !== undefined && (
          <Delta value={stat.delta}>
            <DeltaIcon />
            <DeltaValue precision={0} />
          </Delta>
        )}
        <span className="text-pretty text-muted-foreground">{stat.hint}</span>
      </CardFooter>
    </Card>
  )
}

function Resumenes({
  candidatos,
  planchadas,
  totalBatas,
}: {
  candidatos: Candidato[]
  planchadas: number
  totalBatas: number
}) {
  const ahora = Date.now()
  const pendientes = candidatos.filter((c) => c.estado !== "bautizado")
  const contactados = pendientes.filter((c) => c.estado === "contactado").length
  const bautizados = candidatos.filter((c) => c.estado === "bautizado")
  const anio = new Date().getFullYear()
  const bautizadosAnio = bautizados.filter(
    (c) => (c.fecha_bautismo ?? c.actualizado_at ?? c.created_at).slice(0, 4) === String(anio),
  ).length
  const nuevas30 = candidatos.filter((c) => ahora - new Date(c.created_at).getTime() < 30 * DIA).length
  const nuevas60 = candidatos.filter((c) => {
    const d = ahora - new Date(c.created_at).getTime()
    return d >= 30 * DIA && d < 60 * DIA
  }).length
  const faltan = Math.max(0, pendientes.length - planchadas)

  const stats: Stat[] = [
    {
      label: "Por bautizar",
      value: String(pendientes.length),
      delta: variacion(nuevas30, nuevas60),
      hint: `${nuevas30} inscripciones en 30 días`,
    },
    {
      label: "Contactados",
      value: `${contactados} de ${pendientes.length}`,
      hint: pendientes.length
        ? `${Math.round((contactados / pendientes.length) * 100)} % ya tienen una conversación`
        : "No hay candidatos pendientes",
    },
    {
      label: "Bautizados",
      value: String(bautizados.length),
      hint: `${bautizadosAnio} en ${anio}`,
    },
    {
      label: "Batas planchadas",
      value: totalBatas ? `${planchadas} / ${totalBatas}` : "—",
      hint: !totalBatas
        ? "Falta indicar el total de batas"
        : faltan
          ? `Faltan ${faltan} para los candidatos`
          : "Hay batas para todos",
    },
  ]
  return (
    <>
      {stats.map((s) => (
        <StatCard key={s.label} stat={s} />
      ))}
    </>
  )
}

/* ---------------- Inscripciones (gráfico de área) ---------------- */

type Periodo = 30 | 90 | 180 | 365
const PERIODOS: { v: Periodo; label: string }[] = [
  { v: 30, label: "Últimos 30 días" },
  { v: 90, label: "Últimos 3 meses" },
  { v: 180, label: "Últimos 6 meses" },
  { v: 365, label: "Último año" },
]

const configInscripciones = {
  inscripciones: { label: "Inscripciones", color: "var(--chart-1)" },
} satisfies ChartConfig

function serieInscripciones(candidatos: Candidato[], dias: Periodo) {
  // 30 días: un punto por día; periodos largos: un punto por semana
  const paso = dias <= 30 ? 1 : 7
  const hoy = inicioDia(Date.now())
  const puntos = Math.ceil(dias / paso)
  const filas = Array.from({ length: puntos }, (_, i) => {
    const desde = hoy - (puntos - 1 - i) * paso * DIA - (paso - 1) * DIA
    return { desde, hasta: desde + paso * DIA, fecha: etiquetaDia(desde), inscripciones: 0 }
  })
  for (const c of candidatos) {
    const t = new Date(c.created_at).getTime()
    const f = filas.find((r) => t >= r.desde && t < r.hasta)
    if (f) f.inscripciones++
  }
  return { filas, paso }
}

function GraficoInscripciones({ candidatos }: { candidatos: Candidato[] }) {
  const uid = React.useId().replace(/:/g, "")
  const [periodo, setPeriodo] = React.useState<Periodo>(90)
  const { filas, paso } = React.useMemo(() => serieInscripciones(candidatos, periodo), [candidatos, periodo])
  const total = filas.reduce((s, f) => s + f.inscripciones, 0)
  const ahora = Date.now()
  const anterior = candidatos.filter((c) => {
    const d = ahora - new Date(c.created_at).getTime()
    return d >= periodo * DIA && d < 2 * periodo * DIA
  }).length
  const delta = variacion(total, anterior)

  return (
    <Card className="md:col-span-2 lg:col-span-4">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <CardTitle className="text-base">Inscripciones</CardTitle>
          <CardDescription>{paso === 1 ? "Por día" : "Por semana"}</CardDescription>
        </div>
        <Select onValueChange={(v) => setPeriodo(Number(v) as Periodo)} value={String(periodo)}>
          <SelectTrigger aria-label="Periodo del gráfico" className="w-full min-w-40 max-md:data-[size=default]:h-11 sm:w-fit">
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="end">
            {PERIODOS.map((p) => (
              <SelectItem key={p.v} value={String(p.v)} className="max-md:min-h-11 max-md:text-base">
                {p.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </CardHeader>
      <CardContent>
        <ChartContainer className="aspect-auto h-60 w-full" config={configInscripciones}>
          <AreaChart accessibilityLayer data={filas} margin={{ left: 4, right: 8, top: 8, bottom: 0 }}>
            <defs>
              <linearGradient id={`grad-${uid}`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="var(--color-inscripciones)" stopOpacity={0.35} />
                <stop offset="100%" stopColor="var(--color-inscripciones)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid horizontal={false} strokeDasharray="2 2" />
            <XAxis axisLine={false} dataKey="fecha" minTickGap={24} tickLine={false} tickMargin={8} />
            <YAxis allowDecimals={false} axisLine={false} tickLine={false} width={24} />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  className="min-w-40"
                  indicator="line"
                  labelFormatter={(_, payload) => {
                    const row = payload?.[0]?.payload as { desde: number } | undefined
                    if (!row) return ""
                    return paso === 1 ? etiquetaDia(row.desde) : `Semana del ${etiquetaDia(row.desde)}`
                  }}
                />
              }
            />
            <Area
              dataKey="inscripciones"
              dot={false}
              fill={`url(#grad-${uid})`}
              stroke="var(--color-inscripciones)"
              strokeWidth={2}
              type="monotone"
            />
          </AreaChart>
        </ChartContainer>
      </CardContent>
      <CardFooter className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
          {delta !== undefined && (
            <Delta value={delta}>
              <DeltaIcon />
              <DeltaValue precision={0} />
            </Delta>
          )}
          <span>
            {total} {total === 1 ? "inscripción" : "inscripciones"} en el periodo
            {delta !== undefined ? " · frente al periodo anterior" : ""}
          </span>
        </div>
        <Button asChild className="text-muted-foreground max-md:h-11" size="sm" variant="ghost">
          <a href="#/candidatos">
            Ver candidatos
            <ArrowRightIcon aria-hidden="true" data-icon="inline-end" />
          </a>
        </Button>
      </CardFooter>
    </Card>
  )
}

/* ---------------- Batas planchadas (gráfico de línea) ---------------- */

const configBatas = {
  planchadas: { label: "Planchadas", color: "var(--chart-2)" },
} satisfies ChartConfig

function serieBatas(registro: RegistroBata[], total: number) {
  const hoy = inicioDia(Date.now())
  const desde = hoy - 29 * DIA
  const signo = (r: RegistroBata) => (r.tipo === "planchado" ? r.cantidad : -r.cantidad)
  let neto = registro.filter((r) => new Date(r.created_at).getTime() < desde).reduce((s, r) => s + signo(r), 0)
  const filas = []
  for (let i = 0; i < 30; i++) {
    const ini = desde + i * DIA
    const fin = ini + DIA
    neto += registro
      .filter((r) => {
        const t = new Date(r.created_at).getTime()
        return t >= ini && t < fin
      })
      .reduce((s, r) => s + signo(r), 0)
    filas.push({ fecha: etiquetaDia(ini), planchadas: Math.max(0, Math.min(total || Infinity, neto)) })
  }
  return filas
}

function GraficoBatas({
  registro,
  total,
  planchadas,
  pendientes,
}: {
  registro: RegistroBata[]
  total: number
  planchadas: number
  pendientes: number
}) {
  const filas = React.useMemo(() => serieBatas(registro, total), [registro, total])
  const primero = filas[0]?.planchadas ?? 0
  const delta = variacion(planchadas, primero)

  return (
    <Card className="md:col-span-2">
      <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <CardTitle className="text-base">Batas planchadas</CardTitle>
          <CardDescription>Últimos 30 días</CardDescription>
        </div>
        <div className="space-y-1 sm:text-right">
          <CardTitle className="text-2xl tabular-nums">
            {planchadas}
            <span className="text-base font-normal text-muted-foreground"> / {total || "—"}</span>
          </CardTitle>
          <CardDescription>
            {pendientes} {pendientes === 1 ? "candidato necesita" : "candidatos necesitan"} bata
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent className="mt-auto">
        <ChartContainer className="aspect-auto h-56 w-full" config={configBatas}>
          <LineChart accessibilityLayer data={filas} margin={{ left: 4, right: 12, top: 12, bottom: 0 }}>
            <CartesianGrid horizontal={false} strokeDasharray="3 3" />
            <XAxis axisLine={false} dataKey="fecha" minTickGap={28} tickLine={false} tickMargin={8} />
            <YAxis allowDecimals={false} axisLine={false} tickLine={false} width={24} />
            <ChartTooltip content={<ChartTooltipContent indicator="line" />} />
            <Line
              dataKey="planchadas"
              dot={false}
              stroke="var(--color-planchadas)"
              strokeWidth={2.5}
              type="stepAfter"
            />
          </LineChart>
        </ChartContainer>
      </CardContent>
      <CardFooter className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
          {delta !== undefined && delta !== 0 && (
            <Delta value={delta}>
              <DeltaIcon />
              <DeltaValue precision={0} />
            </Delta>
          )}
          <span>{total ? `${Math.max(0, total - planchadas)} sin planchar` : "Indica el total de batas"}</span>
        </div>
        <Button asChild className="text-muted-foreground max-md:h-11" size="sm" variant="ghost">
          <a href="#/batas">
            Ir a batas
            <ArrowRightIcon aria-hidden="true" data-icon="inline-end" />
          </a>
        </Button>
      </CardFooter>
    </Card>
  )
}

/* ---------------- Candidatos por estado (gráfico circular) ---------------- */

const COLOR_ESTADO: Record<Estado, string> = {
  nuevo: "var(--chart-1)",
  contactado: "var(--chart-3)",
  bautizado: "var(--chart-4)",
}

function GraficoEstados({ candidatos }: { candidatos: Candidato[] }) {
  const { config, datos } = React.useMemo(() => {
    const config: ChartConfig = { cantidad: { label: "Personas" } }
    const datos = (Object.keys(COLOR_ESTADO) as Estado[])
      .map((e) => {
        config[e] = { label: ESTADO_LABEL[e], color: COLOR_ESTADO[e] }
        return { estado: e, cantidad: candidatos.filter((c) => c.estado === e).length, fill: `var(--color-${e})` }
      })
      .filter((d) => d.cantidad > 0)
    return { config, datos }
  }, [candidatos])
  const total = candidatos.length

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Candidatos por estado</CardTitle>
        <CardDescription>Todas las inscripciones</CardDescription>
      </CardHeader>
      <CardContent className="my-auto p-0">
        {total === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-muted-foreground">Todavía no hay inscripciones.</p>
        ) : (
          <ChartContainer className="aspect-auto h-72 w-full" config={config}>
            <PieChart accessibilityLayer>
              <ChartTooltip content={<ChartTooltipContent hideLabel nameKey="estado" />} />
              <Pie
                cornerRadius={4}
                data={datos}
                dataKey="cantidad"
                innerRadius={58}
                nameKey="estado"
                outerRadius="80%"
                stroke="var(--card)"
                strokeWidth={4}
              >
                <Label
                  content={({ viewBox }) => {
                    if (!viewBox || !("cx" in viewBox)) return null
                    return (
                      <text dominantBaseline="middle" textAnchor="middle" x={viewBox.cx} y={viewBox.cy}>
                        <tspan className="fill-foreground text-3xl font-bold" x={viewBox.cx} y={viewBox.cy}>
                          {total}
                        </tspan>
                        <tspan className="fill-muted-foreground text-sm" x={viewBox.cx} y={(viewBox.cy ?? 0) + 22}>
                          personas
                        </tspan>
                      </text>
                    )
                  }}
                />
              </Pie>
              <ChartLegend content={<ChartLegendContent className="flex flex-wrap gap-3 pt-2" nameKey="estado" />} />
            </PieChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  )
}

/* ---------------- Acciones rápidas ---------------- */

function AccionesRapidas({ admin }: { admin: boolean }) {
  const acciones = [
    admin && {
      title: "Añadir candidato",
      description: "Registrar a alguien a mano.",
      href: "#/candidatos/nuevo",
      icon: <UserPlusIcon aria-hidden="true" />,
    },
    admin && {
      title: "Cambiar la fecha del bautismo",
      description: "Se actualiza sola en la web.",
      href: "#/fechas",
      icon: <CalendarDaysIcon aria-hidden="true" />,
    },
    {
      title: "Registrar batas planchadas",
      description: "Anotar quién planchó y cuántas.",
      href: "#/batas/planchado",
      icon: <ShirtIcon aria-hidden="true" />,
    },
    {
      title: "Leer el libro del bautismo",
      description: "Abrir el PDF del libro.",
      href: "#/libro",
      icon: <BookOpenIcon aria-hidden="true" />,
    },
    admin && {
      title: "Dar acceso a alguien",
      description: "Enviar una invitación al equipo.",
      href: "#/equipo/nuevo",
      icon: <UsersIcon aria-hidden="true" />,
    },
    {
      title: "Ver la web pública",
      description: "Lo que ven los visitantes.",
      href: "/",
      externo: true,
      icon: <ExternalLinkIcon aria-hidden="true" />,
    },
  ].filter(Boolean) as { title: string; description: string; href: string; externo?: boolean; icon: React.ReactNode }[]

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Acciones rápidas</CardTitle>
        <CardDescription>Lo que más se hace en el panel.</CardDescription>
      </CardHeader>
      <CardContent>
        <ItemGroup className="gap-0">
          {acciones.map((a) => (
            <Item asChild key={a.title} size="sm">
              <a href={a.href} {...(a.externo ? { target: "_blank", rel: "noreferrer" } : {})}>
                <ItemMedia variant="icon">{a.icon}</ItemMedia>
                <ItemContent>
                  <ItemTitle>{a.title}</ItemTitle>
                  <ItemDescription className="line-clamp-1">{a.description}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <ChevronRightIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                </ItemActions>
              </a>
            </Item>
          ))}
        </ItemGroup>
      </CardContent>
    </Card>
  )
}

/* ---------------- Página ---------------- */

export function DashboardResumen({
  candidatos,
  registro,
  totalBatas,
  planchadas,
  admin,
}: {
  candidatos: Candidato[]
  registro: RegistroBata[]
  totalBatas: number
  planchadas: number
  admin: boolean
}) {
  const pendientes = candidatos.filter((c) => c.estado !== "bautizado").length
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
      <Resumenes candidatos={candidatos} planchadas={planchadas} totalBatas={totalBatas} />
      <GraficoInscripciones candidatos={candidatos} />
      <GraficoBatas registro={registro} total={totalBatas} planchadas={planchadas} pendientes={pendientes} />
      <GraficoEstados candidatos={candidatos} />
      <AccionesRapidas admin={admin} />
    </div>
  )
}

"use client"

// Estructura del panel adaptada de Efferd "app-shell-4": barra lateral (en el móvil, un menú deslizable),
// cabecera con migas y menú de usuario.

import * as React from "react"
import {
  BookOpenIcon,
  CalendarDaysIcon,
  CameraIcon,
  Droplets,
  ExternalLinkIcon,
  LayoutGridIcon,
  LogOutIcon,
  MenuIcon,
  PlusIcon,
  RefreshCwIcon,
  ShieldCheckIcon,
  ShirtIcon,
  UsersIcon,
} from "lucide-react"
import { supabase } from "@/lib/supabase"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"
import { ROL_LABEL, type Rol } from "@/lib/panel"
import { cx } from "@/components/ui/bento"
import { site } from "@/lib/site"
import { diasHasta, formatoFecha, horaCorta, type Bautismo } from "@/lib/bautismo"

export type Vista = "resumen" | "candidatos" | "fechas" | "bautizados" | "libro" | "batas" | "equipo"
export type Accion = "nuevo" | "planchado" | null

type ItemNav = { vista: Vista; titulo: string; icon: React.ReactNode; badge?: number; soloAdmin?: boolean }

const VISTAS: Vista[] = ["resumen", "candidatos", "fechas", "bautizados", "libro", "batas", "equipo"]

/** Navegación por el hash (#/candidatos, #/batas/planchado…) para que funcione el botón Atrás. */
export function useRuta() {
  const [ruta, setRuta] = React.useState<{ vista: Vista; accion: Accion; n: number }>({
    vista: "resumen",
    accion: null,
    n: 0,
  })
  React.useEffect(() => {
    const leer = () => {
      const [v, a] = window.location.hash.replace(/^#\/?/, "").split("/")
      const vista = (VISTAS as string[]).includes(v) ? (v as Vista) : "resumen"
      const accion: Accion = a === "nuevo" || a === "planchado" ? a : null
      setRuta((r) => ({ vista, accion, n: accion ? r.n + 1 : r.n }))
      // la acción se ejecuta una vez: se quita del hash para que Atrás no la repita
      if (accion) window.history.replaceState(null, "", `#/${vista}`)
      window.scrollTo({ top: 0 })
    }
    leer()
    window.addEventListener("hashchange", leer)
    return () => window.removeEventListener("hashchange", leer)
  }, [])
  return ruta
}

function iniciales(nombre: string) {
  return nombre
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("")
}

function NavLink({ item, activo }: { item: ItemNav; activo: boolean }) {
  const { setOpenMobile } = useSidebar()
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={activo} tooltip={item.titulo} className="max-md:h-11 max-md:text-base">
        <a href={`#/${item.vista}`} onClick={() => setOpenMobile(false)} aria-current={activo ? "page" : undefined}>
          {item.icon}
          <span>{item.titulo}</span>
        </a>
      </SidebarMenuButton>
      {!!item.badge && <SidebarMenuBadge>{item.badge}</SidebarMenuBadge>}
    </SidebarMenuItem>
  )
}

function ProximoBautismoCard({ proximo }: { proximo: Bautismo | null }) {
  const { setOpenMobile } = useSidebar()
  const [dias, setDias] = React.useState<number | null>(null)
  React.useEffect(() => {
    setDias(proximo ? diasHasta(proximo.fecha) : null)
  }, [proximo])
  return (
    <a
      href="#/fechas"
      onClick={() => setOpenMobile(false)}
      className="flex flex-col gap-1 rounded-lg border bg-background px-4 py-3 transition-opacity hover:bg-sidebar-accent group-data-[collapsible=icon]:pointer-events-none group-data-[collapsible=icon]:opacity-0"
    >
      <span className="font-label text-sm tracking-[0.12em] text-accent">Próximo bautismo</span>
      {proximo ? (
        <>
          <span className="text-sm font-bold first-letter:uppercase">
            {formatoFecha(proximo.fecha, { weekday: "long", day: "numeric", month: "long" })}
          </span>
          <span className="text-sm text-muted-foreground">
            {horaCorta(proximo.hora)}
            {dias !== null && dias >= 0 ? ` · ${dias === 0 ? "es hoy" : `faltan ${dias} ${dias === 1 ? "día" : "días"}`}` : ""}
          </span>
        </>
      ) : (
        <span className="text-sm text-muted-foreground">Sin fecha programada</span>
      )}
    </a>
  )
}

function PanelSidebar({
  vista,
  admin,
  pendientes,
  proximo,
}: {
  vista: Vista
  admin: boolean
  pendientes: number
  proximo: Bautismo | null
}) {
  const { setOpenMobile } = useSidebar()

  const grupos: { label: string; items: ItemNav[] }[] = [
    { label: "General", items: [{ vista: "resumen", titulo: "Resumen", icon: <LayoutGridIcon /> }] },
    {
      label: "Bautismo",
      items: [
        { vista: "candidatos", titulo: "Candidatos", icon: <UsersIcon />, badge: pendientes },
        { vista: "fechas", titulo: "Fechas de bautismo", icon: <CalendarDaysIcon /> },
        { vista: "bautizados", titulo: "Bautizados", icon: <CameraIcon /> },
        { vista: "libro", titulo: "Libro del bautismo", icon: <BookOpenIcon /> },
      ],
    },
    { label: "Preparación", items: [{ vista: "batas", titulo: "Batas", icon: <ShirtIcon /> }] },
    ...(admin
      ? [{ label: "Administración", items: [{ vista: "equipo" as Vista, titulo: "Equipo", icon: <ShieldCheckIcon /> }] }]
      : []),
  ]

  const principal = admin
    ? { href: "#/candidatos/nuevo", titulo: "Añadir candidato" }
    : { href: "#/batas/planchado", titulo: "Registrar batas" }

  return (
    <Sidebar collapsible="icon" variant="floating">
      <SidebarHeader className="h-14 justify-center">
        <SidebarMenuButton asChild size="lg" className="max-md:h-12">
          <a href="#/resumen" onClick={() => setOpenMobile(false)}>
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted ring-1 ring-border">
              <Droplets className="size-4 text-accent" />
            </span>
            <span className="font-brand text-base leading-tight tracking-[0.04em]">{site.nombre}</span>
          </a>
        </SidebarMenuButton>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                className="max-md:h-11 max-md:text-base bg-sidebar-primary font-semibold text-sidebar-primary-foreground hover:bg-sidebar-primary/90 hover:text-sidebar-primary-foreground active:bg-sidebar-primary/90 active:text-sidebar-primary-foreground"
                tooltip={principal.titulo}
              >
                <a href={principal.href} onClick={() => setOpenMobile(false)}>
                  <PlusIcon />
                  <span>{principal.titulo}</span>
                </a>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroup>
        {grupos.map((g) => (
          <SidebarGroup key={g.label}>
            <SidebarGroupLabel>{g.label}</SidebarGroupLabel>
            <SidebarMenu>
              {g.items.map((item) => (
                <NavLink key={item.vista} item={item} activo={item.vista === vista} />
              ))}
            </SidebarMenu>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter>
        <ProximoBautismoCard proximo={proximo} />
        <SidebarMenu className="mt-2">
          <SidebarMenuItem>
            <SidebarMenuButton asChild className="text-muted-foreground max-md:h-11 max-md:text-base" size="sm" tooltip="Ver la web">
              <a href="/" target="_blank" rel="noreferrer">
                <ExternalLinkIcon />
                <span>Ver la web</span>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              className="text-muted-foreground max-md:h-11 max-md:text-base"
              size="sm"
              tooltip="Cerrar sesión"
              onClick={() => supabase?.auth.signOut()}
            >
              <LogOutIcon />
              <span>Cerrar sesión</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}

const TITULOS: Record<Vista, string> = {
  resumen: "Resumen",
  candidatos: "Candidatos",
  fechas: "Fechas de bautismo",
  bautizados: "Bautizados",
  libro: "Libro del bautismo",
  batas: "Batas",
  equipo: "Equipo",
}

function UsuarioMenu({ nombre, rol, email }: { nombre: string; rol: Rol; email?: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Cuenta de ${nombre}`}
          className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Avatar className="size-11 md:size-9">
            <AvatarFallback className="bg-muted font-label text-base tracking-wide">{iniciales(nombre)}</AvatarFallback>
          </Avatar>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex flex-col gap-0.5">
            <span className="font-semibold text-foreground">{nombre}</span>
            {email && <span className="truncate text-xs font-normal text-muted-foreground">{email}</span>}
            <span className="mt-1 w-fit rounded-full bg-muted px-2 py-0.5 text-xs font-normal">{ROL_LABEL[rol]}</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <a href="/" target="_blank" rel="noreferrer">
            <ExternalLinkIcon />
            Ver la web
          </a>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => supabase?.auth.signOut()}>
          <LogOutIcon />
          Cerrar sesión
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Navegación inferior en el móvil: las secciones más usadas al alcance del pulgar. */
function BarraInferior({ vista, pendientes }: { vista: Vista; pendientes: number }) {
  const { setOpenMobile } = useSidebar()
  const items: { vista: Vista; titulo: string; icon: React.ReactNode; badge?: number }[] = [
    { vista: "resumen", titulo: "Resumen", icon: <LayoutGridIcon /> },
    { vista: "candidatos", titulo: "Candidatos", icon: <UsersIcon />, badge: pendientes },
    { vista: "fechas", titulo: "Fechas", icon: <CalendarDaysIcon /> },
    { vista: "batas", titulo: "Batas", icon: <ShirtIcon /> },
  ]
  const enMenu = !items.some((i) => i.vista === vista)
  return (
    <nav
      aria-label="Secciones"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-sidebar-border bg-sidebar/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      <ul className="grid grid-cols-5">
        {items.map((i) => {
          const activo = i.vista === vista
          return (
            <li key={i.vista}>
              <a
                href={`#/${i.vista}`}
                aria-current={activo ? "page" : undefined}
                className={cx(
                  "relative flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-medium transition-colors [&_svg]:size-5",
                  activo ? "text-accent" : "text-muted-foreground",
                )}
              >
                {i.icon}
                {i.titulo}
                {!!i.badge && (
                  <span className="absolute left-1/2 top-2 ml-2 min-w-5 rounded-full bg-accent px-1 text-center text-[11px] font-bold leading-5 text-accent-foreground">
                    {i.badge}
                  </span>
                )}
              </a>
            </li>
          )
        })}
        <li>
          <button
            type="button"
            onClick={() => setOpenMobile(true)}
            className={cx(
              "flex min-h-16 w-full flex-col items-center justify-center gap-1 text-xs font-medium [&_svg]:size-5",
              enMenu ? "text-accent" : "text-muted-foreground",
            )}
          >
            <MenuIcon />
            Más
          </button>
        </li>
      </ul>
    </nav>
  )
}

export function PanelShell({
  vista,
  nombre,
  rol,
  email,
  admin,
  pendientes,
  proximo,
  recargando,
  onRecargar,
  children,
}: {
  vista: Vista
  nombre: string
  rol: Rol
  email?: string
  admin: boolean
  pendientes: number
  proximo: Bautismo | null
  recargando: boolean
  onRecargar: () => void
  children: React.ReactNode
}) {
  return (
    <TooltipProvider>
      <SidebarProvider>
        <PanelSidebar vista={vista} admin={admin} pendientes={pendientes} proximo={proximo} />
        <SidebarInset className="min-w-0 p-4 pb-28 md:p-6">
          <header className="mb-6 flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-3">
              <SidebarTrigger className="size-11 md:size-9" aria-label="Abrir o cerrar el menú" />
              <Separator className="h-4 data-[orientation=vertical]:self-center" orientation="vertical" />
              <h1 className="truncate font-label text-2xl tracking-[0.06em]">{TITULOS[vista]}</h1>
            </div>
            <div className="flex items-center gap-2">
              <Button
                aria-label="Actualizar datos"
                size="icon"
                variant="ghost"
                className="size-11 md:size-9"
                onClick={onRecargar}
              >
                <RefreshCwIcon className={recargando ? "animate-spin" : ""} />
              </Button>
              <Separator className="h-4 data-[orientation=vertical]:self-center" orientation="vertical" />
              <UsuarioMenu nombre={nombre} rol={rol} email={email} />
            </div>
          </header>
          <div className="flex flex-1 flex-col gap-4">{children}</div>
        </SidebarInset>
        <BarraInferior vista={vista} pendientes={pendientes} />
      </SidebarProvider>
    </TooltipProvider>
  )
}

import type { Metadata } from "next"
import { TemaOscuro } from "./tema-oscuro"

export const metadata: Metadata = {
  title: "Panel interno | Centro de Ayuda Cristiano",
  robots: { index: false, follow: false },
}

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="dark min-h-svh bg-background text-foreground">
      <TemaOscuro />
      {children}
    </div>
  )
}

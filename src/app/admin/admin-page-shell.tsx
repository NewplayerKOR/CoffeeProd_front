import type { ReactNode } from "react"
import Link from "next/link"
import { ArrowLeft, LayoutDashboard } from "lucide-react"

import { Button } from "@/components/ui/button"
import { ThemeToggle } from "@/components/theme-toggle"

type AdminPageShellProps = {
  eyebrow?: string
  title: string
  description: string
  actions?: ReactNode
  children: ReactNode
}

export function AdminPageShell({
  eyebrow = "관리자",
  title,
  description,
  actions,
  children,
}: AdminPageShellProps) {
  return (
    <main className="admin-shell flex min-h-screen flex-col bg-neutral-50 text-neutral-950">
      <div className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 sm:px-6 sm:py-10">
        <header className="admin-header mb-8 flex flex-col gap-4 border-b border-border pb-5 md:flex-row md:items-center md:justify-between">
          <Link href="/" className="site-wordmark flex items-baseline gap-3">
            <span translate="no">CoffeeProd</span>
            <span className="font-sans text-xs font-semibold text-muted-foreground">
              관리자
            </span>
          </Link>

          <nav className="flex flex-wrap gap-2" aria-label="관리자 홈 및 사이트">
            <ThemeToggle />
            <Button variant="outline" size="sm" asChild>
              <Link href="/admin">
                <LayoutDashboard data-icon="inline-start" />
                관리자 홈
              </Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href="/">
                <ArrowLeft data-icon="inline-start" />
                메인으로
              </Link>
            </Button>
          </nav>
        </header>

        <section className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="editorial-kicker">{eyebrow}</p>
            <h1 className="mt-2 text-2xl font-bold break-keep text-balance sm:text-3xl">{title}</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground break-keep">
              {description}
            </p>
          </div>
          {actions}
        </section>

        {children}
      </div>
      <footer className="border-t border-border px-4 py-5 text-center text-xs text-muted-foreground sm:px-6">
        © <span translate="no">CoffeeProd</span>
      </footer>
    </main>
  )
}

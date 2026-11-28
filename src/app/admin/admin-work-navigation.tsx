"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ChevronDown } from "lucide-react"

import { cn } from "@/lib/utils"

const workGroups = [
  {
    title: "상품·카탈로그",
    links: [
      { href: "/admin/products", label: "상품 관리" },
      { href: "/admin/products/new", label: "상품 등록" },
      { href: "/admin/categories", label: "카테고리 관리" },
      { href: "/admin/coffee-catalog", label: "커피 카탈로그" },
    ],
  },
  {
    title: "주문·문의",
    links: [
      { href: "/admin/orders", label: "주문 관리" },
      { href: "/admin/qnas", label: "상품 문의 관리" },
    ],
  },
  {
    title: "회원·통계",
    links: [
      { href: "/admin/members", label: "회원 관리" },
      { href: "/admin/statistics", label: "매출 통계" },
    ],
  },
] satisfies { title: string; links: { href: string; label: string }[] }[]

const workLinks = workGroups.flatMap(({ links }) => links)

export function AdminWorkNavigation() {
  const pathname = usePathname()
  const current = workLinks.find(({ href }) => pathname === href)
    ?? workLinks.find(({ href }) => pathname.startsWith(`${href}/`))
  const home = pathname === "/admin"
  const menu = (
    <nav aria-label="관리 업무" className="grid gap-3 md:grid-cols-3">
      {workGroups.map(({ title, links }) => (
        <div key={title} className="min-w-0 rounded-lg border border-border bg-card p-3">
          <h2 className="px-1 text-sm font-bold">{title}</h2>
          <ul className="mt-2 grid gap-2">
            {links.map(({ href, label }) => (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={current?.href === href ? (pathname === href ? "page" : "location") : undefined}
                  className={cn(
                    "flex min-h-11 items-center rounded-md border border-transparent px-2 text-sm hover:bg-muted",
                    current?.href === href && "border-input bg-muted font-semibold underline"
                  )}
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )

  return home ? menu : (
    <details className="group mb-6 min-w-0 rounded-lg border border-border bg-card p-2">
      <summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center gap-x-2 gap-y-1 rounded-md px-2 text-sm font-semibold [&::-webkit-details-marker]:hidden">
        업무 메뉴
        {current && <span className="text-muted-foreground">· {current.label}</span>}
        <ChevronDown className="ml-auto size-4 shrink-0 group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="mt-2">{menu}</div>
    </details>
  )
}

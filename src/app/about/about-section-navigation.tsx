"use client"

import { useEffect, useState } from "react"

const sections = [
  { id: "intro", label: "소개" },
  { id: "state", label: "약속" },
  { id: "flow", label: "여정" },
  { id: "detail", label: "주문 이후" },
  { id: "end", label: "CoffeeProd" },
]

export function AboutSectionNavigation() {
  const [activeId, setActiveId] = useState<string | null>(null)

  useEffect(() => {
    const targets = sections.map(({ id }) => document.getElementById(id))
    let frame = 0

    function updateActiveSection() {
      frame = 0
      const marker = Math.max(140, window.innerHeight / 3)
      const active = targets.findLast((target) => target && target.getBoundingClientRect().top <= marker)
      setActiveId(active?.id ?? sections[0].id)
    }

    function scheduleUpdate() {
      if (!frame) frame = window.requestAnimationFrame(updateActiveSection)
    }

    scheduleUpdate()
    window.addEventListener("scroll", scheduleUpdate, { passive: true })
    window.addEventListener("hashchange", scheduleUpdate)
    window.addEventListener("resize", scheduleUpdate)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener("scroll", scheduleUpdate)
      window.removeEventListener("hashchange", scheduleUpdate)
      window.removeEventListener("resize", scheduleUpdate)
    }
  }, [])

  return (
    <nav className="about-section-nav" aria-label="소개 페이지 섹션">
      <ul className="mx-auto flex max-w-[1320px] flex-wrap gap-2 px-4 py-2 md:px-6">
        {sections.map(({ id, label }) => (
          <li key={id}>
            <a
              href={`#${id}`}
              aria-current={activeId === id ? "location" : undefined}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md px-2 text-sm font-semibold hover:bg-muted md:px-3"
            >
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}

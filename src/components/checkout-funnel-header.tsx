import Link from "next/link"
import { AlertCircle, Check, ChevronRight } from "lucide-react"
import type { ReactNode } from "react"

import { ThemeToggle } from "@/components/theme-toggle"
import { cn } from "@/lib/utils"

export type CheckoutFunnelStep = "checkout" | "payment" | "complete" | "fail"

type StepItem = {
  id: "cart" | "checkout" | "payment" | "complete"
  label: string
  href?: string
}

const funnelSteps: StepItem[] = [
  { id: "cart", label: "장바구니", href: "/cart" },
  { id: "checkout", label: "주문서 작성" },
  { id: "payment", label: "결제하기" },
  { id: "complete", label: "주문 완료" },
]

const stepOrder: Record<CheckoutFunnelStep, number> = {
  checkout: 1,
  payment: 2,
  fail: 2,
  complete: 3,
}

export function CheckoutFunnelHeader({
  step,
  action,
}: {
  step: CheckoutFunnelStep
  action?: ReactNode
}) {
  const currentIndex = stepOrder[step]
  const isAttention = step === "fail"

  return (
    <header className="site-header">
      <div className="mx-auto flex min-h-[62px] w-full max-w-[1320px] items-center justify-between gap-3 px-4 py-2 sm:min-h-[70px] sm:px-8">
        <Link
          href="/"
          className="site-wordmark"
          translate="no"
          aria-label="CoffeeProd 메인"
        >
          CoffeeProd
        </Link>

        <div className="flex items-center gap-1 sm:gap-2">
          <ThemeToggle />
          {action}
        </div>
      </div>

      <nav
        aria-label="주문 진행 단계"
        className="border-t border-border/75 bg-background/85"
      >
        <ol className="mx-auto flex w-full max-w-[1320px] flex-wrap items-center gap-x-2 gap-y-1.5 px-4 py-2.5 text-xs sm:gap-x-3 sm:px-8 sm:text-sm">
          {funnelSteps.map((item, index) => {
            const isCompleted = index < currentIndex
            const isCurrent = index === currentIndex
            const label =
              isCurrent && isAttention ? "결제 상태 확인" : item.label
            const canReturnToCart = step === "checkout" && item.id === "cart"

            const badge = (
              <span
                className={cn(
                  "inline-grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-bold tabular-nums",
                  isCompleted && "bg-primary/15 text-primary",
                  isCurrent &&
                    !isAttention &&
                    "bg-primary text-primary-foreground",
                  isCurrent &&
                    isAttention &&
                    "border border-amber-500 bg-amber-100 text-amber-900",
                  !isCompleted &&
                    !isCurrent &&
                    "border border-border bg-muted text-muted-foreground"
                )}
                aria-hidden="true"
              >
                {isCompleted ? (
                  <Check className="size-3" />
                ) : isCurrent && isAttention ? (
                  <AlertCircle className="size-3" />
                ) : (
                  index + 1
                )}
              </span>
            )

            return (
              <li
                key={item.id}
                className="flex items-center gap-1.5 sm:gap-2"
                aria-current={isCurrent ? "step" : undefined}
              >
                {index > 0 && (
                  <ChevronRight
                    className="size-3.5 shrink-0 text-muted-foreground/70"
                    aria-hidden="true"
                  />
                )}
                {canReturnToCart && item.href ? (
                  <Link
                    href={item.href}
                    className="inline-flex items-center gap-1.5 font-medium text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {badge}
                    <span>{label}</span>
                  </Link>
                ) : (
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5",
                      isCurrent && "font-bold text-foreground",
                      isCompleted && "font-medium text-secondary-foreground",
                      !isCurrent && !isCompleted && "text-muted-foreground"
                    )}
                  >
                    {badge}
                    <span>{label}</span>
                    {isCompleted && <span className="sr-only"> (완료)</span>}
                  </span>
                )}
              </li>
            )
          })}
        </ol>
      </nav>
    </header>
  )
}

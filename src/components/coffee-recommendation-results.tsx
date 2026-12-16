import Link from "next/link"
import { ArrowRight, Sparkles } from "lucide-react"
import type { ReactNode } from "react"

import { ProductImage } from "@/app/products/product-image"
import type { CoffeeRecommendation } from "@/lib/api/coffee"

export function CoffeeRecommendationResults({
  recommendations,
  emptyAction,
}: {
  recommendations: CoffeeRecommendation[]
  emptyAction?: ReactNode
}) {
  if (recommendations.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-card p-8 text-center">
        <p className="text-sm text-muted-foreground">
          현재 조건에 맞는 판매 가능 상품이 없습니다.
        </p>
        {emptyAction}
      </div>
    )
  }

  return (
    <section className="recommendation-results grid gap-4 md:grid-cols-2">
      {recommendations.map((item) => (
        <Link
          key={item.productId}
          href={`/products/${item.productId}`}
          className="recommendation-card group min-w-0 overflow-hidden rounded-lg border border-border bg-card transition-colors hover:border-foreground/30"
        >
          <ProductImage
            src={item.imageUrl}
            alt={item.name}
            className="aspect-[16/9] h-auto w-full object-cover"
            sizes="(max-width: 767px) 100vw, 50vw"
          />
          <div className="break-keep [overflow-wrap:anywhere] p-5">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-medium text-muted-foreground tabular-nums">
                  {item.categoryName} · {item.weightGrams}g
                </p>
                <h3 className="mt-2 text-lg font-bold break-keep">{item.name}</h3>
              </div>
              <span className="flex shrink-0 items-center gap-1 rounded-full border border-accent/35 bg-accent/15 px-2.5 py-1 text-xs font-bold text-foreground tabular-nums">
                <Sparkles className="size-3.5 text-accent" aria-hidden="true" />
                {item.recommendationScore}점
              </span>
            </div>

            <p className="mt-3 text-sm text-muted-foreground">
              {item.coffeeProfileName}
              {item.processingMethodName
                ? ` · ${item.processingMethodName}`
                : ""}
            </p>

            {item.flavorNotes.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {item.flavorNotes.slice(0, 4).map((note) => (
                  <span
                    key={note.flavorNoteId}
                    className="rounded-full border border-border px-2 py-1 text-xs text-muted-foreground"
                  >
                    {note.name}
                  </span>
                ))}
              </div>
            )}

            <ul className="mt-4 space-y-1 text-sm leading-6 text-secondary-foreground">
              {item.reasons.slice(0, 3).map((reason) => (
                <li key={reason}>· {reason}</li>
              ))}
            </ul>

            <div className="mt-5 flex items-center justify-between border-t border-border pt-4">
              <strong className="tabular-nums">{item.price.toLocaleString()}원</strong>
              <span className="flex items-center gap-1 text-sm font-medium text-muted-foreground group-hover:text-foreground">
                상품 보기
                <ArrowRight className="size-4" aria-hidden="true" />
              </span>
            </div>
          </div>
        </Link>
      ))}
    </section>
  )
}

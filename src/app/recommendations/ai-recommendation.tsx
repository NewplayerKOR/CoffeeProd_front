"use client"

import Link from "next/link"
import { type FormEvent, useEffect, useRef, useState } from "react"
import { useAiRecommendationState, type AiRecommendationState } from "@/components/ai-recommendation-state"
import { Button } from "@/components/ui/button"
import { useSessionState } from "@/components/session-state-provider"

export function AiRecommendation() {
  const recommendation = useAiRecommendationState()
  return <AiRecommendationSection key={recommendation.sessionVersion} recommendation={recommendation} />
}

function AiRecommendationSection({ recommendation }: { recommendation: AiRecommendationState }) {
  const { status, refreshSession } = useSessionState()
  const { result, busy, error, clearError, submit, rememberProduct, takeReturnFocus, returnFocusVersion } = recommendation
  const [preference, setPreference] = useState(() => result?.preference ?? "")
  const focusNewResult = useRef(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const resultList = useRef<HTMLUListElement>(null)
  const authenticated = status === "authenticated"
  const visible = authenticated ? result?.items ?? null : null

  useEffect(() => {
    if (!visible) return
    const returnProductId = takeReturnFocus()
    if (returnProductId !== null) {
      resultList.current?.querySelector<HTMLAnchorElement>(`[data-ai-product="${returnProductId}"]`)?.focus()
    } else if (focusNewResult.current) {
      heading.current?.focus()
    }
    focusNewResult.current = false
  }, [returnFocusVersion, takeReturnFocus, visible])

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!authenticated) return
    void submit(preference, () => { focusNewResult.current = true }, refreshSession)
  }

  return (
    <section aria-labelledby="ai-title" className="mb-8 min-w-0 rounded-lg border border-border bg-card p-5 text-card-foreground sm:p-6">
      <h2 id="ai-title" className="text-xl font-bold break-keep text-balance">말로 찾는 AI 커피 추천</h2>
      <p className="mt-2 text-sm leading-6 text-muted-foreground break-keep">“산미는 적고 고소한 커피, 우유와 함께 마시고 싶어요”처럼 취향을 적어 주세요. 현재 판매 중인 원두를 최대 5개 추천합니다.</p>
      {authenticated ? (
        <form onSubmit={handleSubmit} aria-labelledby="ai-title" className="mt-5 space-y-3">
          <label htmlFor="ai-preference" className="block text-sm font-semibold">원하는 커피 취향 (필수)</label>
          <textarea id="ai-preference" name="preference" required maxLength={1000} rows={3} value={preference}
            onChange={(event) => { setPreference(event.target.value); clearError() }}
            aria-describedby="ai-help" disabled={busy}
            className="block w-full resize-y rounded-lg border border-input bg-background p-3 text-base leading-6 text-foreground" />
          <p id="ai-help" className="text-xs leading-5 text-neutral-600">1,000자 이내 · 분당 2회, 하루 20회. 취향 문장과 상품 속성을 외부 AI에 전달합니다. 이름·이메일 등 개인정보는 입력하지 마세요.</p>
          <Button type="submit" disabled={busy} className="min-h-12">{busy ? "AI가 원두를 고르고 있습니다…" : "AI 추천 받기"}</Button>
        </form>
      ) : (
        <p className="mt-4 text-sm leading-6">{status === "checking" ? "로그인 상태를 확인하고 있습니다." : <>AI 추천은 로그인한 회원이 이용할 수 있습니다. <Link className="font-semibold underline underline-offset-4" href="/login?redirect=/recommendations">로그인하기</Link>. 아래 취향 조건 추천은 누구나 이용할 수 있습니다.</>}</p>
      )}
      <p role="status" className="mt-3 text-sm text-neutral-600">{busy ? "잠시만 기다려 주세요. 취향 조건 추천도 계속 이용할 수 있습니다." : visible ? `${visible.length}개의 추천을 찾았습니다. 추천 속성과 현재 상품 정보를 확인해 주세요.` : ""}</p>
      {error && authenticated ? <p role="alert" className="status-error mt-3 rounded-lg border p-3 text-sm font-medium">{error} <a href="#preference-form" className="underline underline-offset-4">취향 조건으로 추천받기</a></p> : null}
      {visible ? <div className="mt-5">
        <h3 ref={heading} tabIndex={-1} className="text-lg font-bold focus-visible:outline-2">AI 추천 결과</h3>
        {visible.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            추천할 원두를 찾지 못했습니다. 취향을 다시 적거나 <a href="#preference-form" className="font-semibold underline">조건으로 찾아보세요.</a>
          </p>
        ) : <>
          <p className="mt-1 text-xs leading-5 text-neutral-600">AI가 고른 추천 속성입니다. 상품 등록 정보를 바탕으로 표시하며 구매 시 가격과 재고를 다시 확인합니다.</p>
          <ul ref={resultList} className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((item) => <li key={item.productId} className="min-w-0 rounded-lg border border-border bg-background p-5 [overflow-wrap:anywhere]">
            <Link
              href={`/products/${item.productId}`}
              data-ai-product={item.productId}
              onNavigate={() => rememberProduct(item.productId)}
              className="text-base font-bold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {item.name}
            </Link>
            <p className="mt-2 text-sm tabular-nums">{item.weightGrams}g · {item.price.toLocaleString()}원</p>
            <ul className="mt-3 space-y-1 text-sm text-neutral-700">{item.reasons.map((reason) => <li key={reason}>· {reason}</li>)}</ul>
          </li>)}
          </ul>
        </>}
      </div> : null}
    </section>
  )
}

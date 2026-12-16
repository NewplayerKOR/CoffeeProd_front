"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { AiRecommendation } from "./ai-recommendation"
import { RotateCcw, Save, Sparkles } from "lucide-react"
import { type FormEvent, useCallback, useEffect, useRef, useState } from "react"

import {
  CoffeePreferenceFields,
  emptyCoffeePreferenceForm,
  type CoffeePreferenceFormState,
} from "@/components/coffee-preference-fields"
import { CoffeeRecommendationResults } from "@/components/coffee-recommendation-results"
import { RetryRouteButton } from "@/components/retry-route-button"
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { useSessionState } from "@/components/session-state-provider"
import { Button } from "@/components/ui/button"
import {
  getMyCoffeeRecommendations,
  recommendCoffee,
  type CoffeeRecommendation,
  type CoffeeReference,
} from "@/lib/api/coffee"
import { ApiError } from "@/lib/api/types"
import {
  hasCoffeePreference,
  toCoffeePreferencePayload,
} from "@/lib/coffee-preference"

export function RecommendationsView({
  initialProcessingMethods,
  initialReferenceError,
  initialForm = emptyCoffeePreferenceForm,
  hasInitialQuery = false,
}: {
  initialProcessingMethods: CoffeeReference[]
  initialReferenceError: string | null
  initialForm?: CoffeePreferenceFormState
  hasInitialQuery?: boolean
}) {
  const router = useRouter()
  const { status } = useSessionState()
  const [form, setForm] = useState<CoffeePreferenceFormState>(initialForm)
  const [isPrefilledFromQuery, setIsPrefilledFromQuery] =
    useState(hasInitialQuery)
  const [recommendations, setRecommendations] = useState<
    CoffeeRecommendation[] | null
  >(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [requestError, setRequestError] = useState<string | null>(null)
  const [resultStatus, setResultStatus] = useState("")
  const formRef = useRef<HTMLFormElement>(null)
  const resultHeadingRef = useRef<HTMLHeadingElement>(null)
  const requestPendingRef = useRef(false)
  const focusResultsRef = useRef(false)
  const autoRequestedRef = useRef(false)
  const lastRequest = useRef<(() => Promise<CoffeeRecommendation[]>) | null>(null)
  const isAuthenticated = status === "authenticated"

  useEffect(() => {
    if (!focusResultsRef.current || recommendations === null) return
    focusResultsRef.current = false
    resultHeadingRef.current?.focus({ preventScroll: true })
    resultHeadingRef.current?.scrollIntoView({ block: "start" })
  }, [recommendations])

  const requestRecommendations = useCallback(
    async (
      request: () => Promise<CoffeeRecommendation[]>,
      options: { focusResults?: boolean } = {}
    ) => {
      const { focusResults = true } = options
      if (requestPendingRef.current) return
      requestPendingRef.current = true
      lastRequest.current = request
      setIsSubmitting(true)
      setMessage(null)
      setRequestError(null)
      setResultStatus("취향에 맞는 커피를 추천하고 있습니다.")
      const trigger = document.activeElement
      let shouldFocusResults = focusResults
      function trackInteraction(event: Event) {
        if (
          event.target instanceof Node &&
          !formRef.current?.contains(event.target)
        ) {
          shouldFocusResults = false
        }
      }
      document.addEventListener("focusin", trackInteraction)
      document.addEventListener("pointerdown", trackInteraction)

      try {
        const results = await request()
        focusResultsRef.current = shouldFocusResults
        setRecommendations(results)
        setResultStatus(
          results.length > 0
            ? `${results.length}개의 추천을 찾았습니다. 아래 추천 결과를 확인해 주세요.`
            : "현재 조건에 맞는 판매 가능 상품이 없습니다. 조건을 바꿔 다시 추천받아 보세요."
        )
      } catch (error) {
        setRequestError(getCoffeeErrorMessage(error))
        setResultStatus("")
        if (
          shouldFocusResults &&
          document.activeElement === document.body &&
          trigger instanceof HTMLElement
        ) {
          // disabled 버튼이 다시 활성화된 뒤 원래 요청 위치로 복귀한다.
          requestAnimationFrame(() => {
            if (document.activeElement === document.body && trigger.isConnected)
              trigger.focus()
          })
        }
      } finally {
        document.removeEventListener("focusin", trackInteraction)
        document.removeEventListener("pointerdown", trackInteraction)
        requestPendingRef.current = false
        setIsSubmitting(false)
      }
    },
    []
  )

  useEffect(() => {
    if (!hasInitialQuery || autoRequestedRef.current) return
    const payload = toCoffeePreferencePayload(initialForm)
    if (!hasCoffeePreference(payload)) return

    let active = true
    queueMicrotask(() => {
      if (!active || autoRequestedRef.current) return
      autoRequestedRef.current = true
      void requestRecommendations(
        () => recommendCoffee({ ...payload, limit: 6 }),
        { focusResults: false }
      )
    })

    return () => {
      active = false
    }
  }, [hasInitialQuery, initialForm, requestRecommendations])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (requestPendingRef.current) return
    const payload = toCoffeePreferencePayload(form)

    if (!hasCoffeePreference(payload)) {
      setMessage("한 가지 이상의 취향을 선택해 주세요.")
      return
    }

    await requestRecommendations(() => recommendCoffee({ ...payload, limit: 6 }))
  }

  async function handleMyRecommendation() {
    await requestRecommendations(() => getMyCoffeeRecommendations(6))
  }

  function resetForm() {
    if (requestPendingRef.current) return
    setForm(emptyCoffeePreferenceForm)
    setIsPrefilledFromQuery(false)
    setRecommendations(null)
    setMessage(null)
    setRequestError(null)
    setResultStatus("")
    lastRequest.current = null
    router.replace("/recommendations", { scroll: false })
  }

  return (
    <main className="recommendations-page min-h-screen bg-neutral-50 text-neutral-950">
      <SiteHeader />
      <div className="mx-auto w-full max-w-[1320px] px-6 py-12">
        <section className="mb-10">
          <h1 className="text-4xl font-bold break-keep text-balance">내 취향에 맞는 커피 찾기</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-neutral-600">
            원하는 로스팅과 향미 강도를 선택하면 현재 판매 가능한 원두 중
            가까운 상품을 추천합니다.
          </p>
        </section>

        <AiRecommendation />

        <section className="recommendation-layout grid gap-8 lg:grid-cols-[390px_minmax(0,1fr)]">
          <form
            ref={formRef}
            id="preference-form"
            tabIndex={-1}
            aria-busy={isSubmitting}
            className="recommendation-form h-fit min-w-0 scroll-mt-24 border-y border-neutral-200 bg-white py-6"
            onSubmit={handleSubmit}
          >
            <div className="flex items-center gap-2">
              <Sparkles className="size-5 text-amber-600" />
              <h2 className="text-lg font-bold">취향 조건</h2>
            </div>
            <p className="mt-2 text-sm leading-6 text-neutral-500">
              비워 둔 항목은 추천 조건에 포함하지 않습니다.
            </p>
            {isPrefilledFromQuery && (
              <p className="mt-2 rounded-md border border-primary/25 bg-primary/10 px-3 py-2 text-xs font-medium text-primary">
                홈에서 선택한 취향 조건을 이어받아 적용했습니다.
              </p>
            )}

            {initialReferenceError && (
              <div className="status-error mt-4 rounded-lg border p-3">
                <p className="mb-3 text-sm" role="alert">가공 방식 옵션을 불러오지 못했습니다.</p>
                <RetryRouteButton />
              </div>
            )}

            <div className="mt-5">
              <CoffeePreferenceFields
                value={form}
                processingMethods={initialProcessingMethods}
                disabled={isSubmitting}
                onChange={(nextForm) => {
                  setForm(nextForm)
                  setMessage(null)
                }}
              />
            </div>

            {message && (
              <p
                className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700"
                role="alert"
              >
                {message}
              </p>
            )}

            <div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
              <Button type="submit" disabled={isSubmitting}>
                <Sparkles data-icon="inline-start" />
                {isSubmitting ? "추천 중" : "추천 받기"}
              </Button>
              <Button type="button" variant="outline" disabled={isSubmitting} onClick={resetForm}>
                <RotateCcw data-icon="inline-start" />
                초기화
              </Button>
              {isAuthenticated && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSubmitting}
                  onClick={handleMyRecommendation}
                >
                  <Save data-icon="inline-start" />
                  저장한 취향으로 추천
                </Button>
              )}
              <Button type="button" variant="ghost" asChild>
                <Link href={isAuthenticated ? "/me/coffee-preference" : "/login?redirect=/me/coffee-preference"}>
                  내 취향 관리
                </Link>
              </Button>
            </div>
          </form>

          <div className="min-w-0">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-neutral-500">Results</p>
                <h2
                  ref={resultHeadingRef}
                  tabIndex={-1}
                  className="mt-1 scroll-mt-24 text-xl font-bold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                >
                  추천 결과{recommendations !== null ? ` ${recommendations.length}개` : ""}
                </h2>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link href="/coffee-profiles">커피 프로필 보기</Link>
              </Button>
            </div>

            <p role="status" aria-atomic="true" className="mb-4 text-sm text-muted-foreground">
              {resultStatus}
            </p>

            {requestError && (
              <div className="status-error mb-4 rounded-lg border p-4">
                <p className="mb-3 text-sm" role="alert">{requestError}</p>
                <Button type="button" variant="outline" onClick={() => lastRequest.current && void requestRecommendations(lastRequest.current)}>
                  같은 조건으로 다시 시도
                </Button>
              </div>
            )}
            <div aria-busy={isSubmitting}>
              {isSubmitting && !recommendations?.length ? (
                <div className="loading-placeholder grid gap-2 md:grid-cols-2" aria-hidden="true">
                    {[0, 1].map((index) => (
                      <div key={index} className="overflow-hidden rounded-lg border bg-card">
                        <div className="aspect-video bg-muted" />
                        <div className="space-y-3 p-5">
                          <div className="h-5 w-4/5 rounded bg-muted" />
                          <div className="h-4 w-1/2 rounded bg-muted" />
                        </div>
                      </div>
                    ))}
                </div>
              ) : recommendations === null ? !requestError && (
                <div className="rounded-lg border border-dashed border-neutral-300 bg-white p-10 text-center text-sm leading-6 text-neutral-500">
                  취향 조건을 선택하면 추천 이유와 함께 상품을 보여드립니다.
                </div>
              ) : (
                <CoffeeRecommendationResults
                  recommendations={recommendations}
                  emptyAction={<Link href="#preference-form" className="mt-3 inline-block text-sm font-semibold underline">취향 조건 바꾸기</Link>}
                />
              )}
            </div>
          </div>
        </section>
      </div>
      <SiteFooter />
    </main>
  )
}

function getCoffeeErrorMessage(error: unknown) {
  if (error instanceof ApiError) {
    if (error.httpStatus === 404) {
      return "저장된 취향이 없거나 추천 가능한 상품이 없습니다."
    }

    return error.message
  }

  return "커피 추천 요청을 처리하지 못했습니다."
}

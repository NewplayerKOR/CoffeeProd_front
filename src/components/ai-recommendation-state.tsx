"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"

import { apiRequest } from "@/lib/api/client"
import { ApiError } from "@/lib/api/types"

type Recommendation = {
  productId: number
  name: string
  price: number
  weightGrams: number
  reasons: string[]
}

type RecommendationResult = { preference: string; items: Recommendation[] }

export type AiRecommendationState = {
  sessionVersion: number
  returnFocusVersion: number
  result: RecommendationResult | null
  busy: boolean
  error: string | null
  clearError: () => void
  submit: (preference: string, onSuccess: () => void, refreshSession: () => Promise<void>) => Promise<void>
  rememberProduct: (productId: number) => void
  takeReturnFocus: () => number | null
}

export const AiRecommendationContext = createContext<AiRecommendationState | null>(null)

const recommendationsPath = "/recommendations"

export function useAiRecommendationStore(pathname: string) {
  const [sessionVersion, setSessionVersion] = useState(0)
  const [returnFocusVersion, setReturnFocusVersion] = useState(0)
  const [result, setResult] = useState<RecommendationResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const pending = useRef<AbortController | null>(null)
  const openedProduct = useRef<number | null>(null)
  const returnProduct = useRef<number | null>(null)

  const cancelRequest = useCallback(() => {
    pending.current?.abort()
    pending.current = null
    setBusy(false)
  }, [])

  const reset = useCallback(() => {
    cancelRequest()
    openedProduct.current = null
    returnProduct.current = null
    setSessionVersion((version) => version + 1)
    setResult(null)
    setError(null)
  }, [cancelRequest])

  useEffect(() => {
    const productId = openedProduct.current
    if (productId !== null && pathname === `/products/${productId}`) return
    openedProduct.current = null
    if (pathname !== recommendationsPath) returnProduct.current = null
  }, [pathname])

  useEffect(() => {
    function handlePopState() {
      if (window.location.pathname === recommendationsPath) {
        returnProduct.current = openedProduct.current
        if (returnProduct.current !== null) setReturnFocusVersion((version) => version + 1)
      }
    }

    // 상세 화면의 Effect가 정리되기 전에 Back의 복귀 대상을 기록한다.
    window.addEventListener("popstate", handlePopState, true)
    return () => window.removeEventListener("popstate", handlePopState, true)
  }, [])

  const rememberProduct = useCallback((productId: number) => {
    openedProduct.current = productId
    returnProduct.current = null
  }, [])

  const takeReturnFocus = useCallback(() => {
    const productId = returnProduct.current
    returnProduct.current = null
    return productId
  }, [])

  const clearError = useCallback(() => setError(null), [])

  const submit = useCallback(async (
    preference: string,
    onSuccess: () => void,
    refreshSession: () => Promise<void>,
  ) => {
    if (pending.current) return
    if (!preference.trim()) {
      setError("원하는 커피 취향을 입력해 주세요.")
      return
    }

    const request = new AbortController()
    pending.current = request
    setBusy(true)
    setError(null)

    try {
      const items = await apiRequest<Recommendation[]>("/api/v1/coffee-recommendations/ai", {
        method: "POST",
        body: { preference: preference.trim() },
        cache: "no-store",
        retryOnUnauthorized: false,
        signal: request.signal,
      })
      if (pending.current !== request) return
      onSuccess()
      setResult({ preference, items })
    } catch (failure) {
      if (pending.current !== request) return
      setError(failure instanceof ApiError ? failure.message : "AI 추천을 받지 못했습니다. 아래 취향 조건을 이용해 주세요.")
      if (failure instanceof ApiError && failure.kind === "UNAUTHORIZED") {
        await refreshSession()
      }
    } finally {
      if (pending.current === request) {
        pending.current = null
        setBusy(false)
      }
    }
  }, [])

  const value = useMemo<AiRecommendationState>(() => ({
    sessionVersion, returnFocusVersion, result, busy, error, clearError, submit, rememberProduct, takeReturnFocus,
  }), [sessionVersion, returnFocusVersion, result, busy, error, clearError, submit, rememberProduct, takeReturnFocus])

  return { value, reset, cancelRequest }
}

export function useAiRecommendationState() {
  const value = useContext(AiRecommendationContext)
  if (!value) throw new Error("AI recommendations require SessionStateProvider")
  return value
}

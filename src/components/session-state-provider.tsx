"use client"

import { usePathname } from "next/navigation"
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"

import { AiRecommendationContext, useAiRecommendationStore } from "@/components/ai-recommendation-state"
import { getMe, type Member } from "@/lib/api/auth"
import {
  AUTH_TOKENS_STORAGE_KEY,
  AUTH_TOKENS_CHANGED_EVENT,
  clearStoredAuthTokens,
  getStoredAuthTokens,
} from "@/lib/api/auth-token-storage"
import { getCart, type Cart } from "@/lib/api/cart"
import { AUTH_EXPIRED_EVENT } from "@/lib/api/client"
import { ApiError } from "@/lib/api/types"

type SessionStatus = "checking" | "guest" | "error" | "authenticated"
type CartStatus = "idle" | "checking" | "ready" | "error"
type CartWriteKey = number | "clear" | `product:${number}`

function newCartQueue() {
  return {
    tail: Promise.resolve(),
    keys: new Set<CartWriteKey>(),
    confirmed: null as Cart | null,
    needsRefresh: false,
    controller: new AbortController(),
  }
}

type SessionState = {
  status: SessionStatus
  accountRevision: number
  member: Member | null
  cart: Cart | null
  cartStatus: CartStatus
  cartError: string | null
  pendingCartKeys: readonly CartWriteKey[]
  refreshSession: () => Promise<void>
  readLatestCart: () => Promise<Cart>
  enqueueCartWrite: (key: CartWriteKey, write: (cart: Cart | null, signal: AbortSignal) => Promise<Cart>) => Promise<boolean>
}

const SessionStateContext = createContext<SessionState | null>(null)

export function SessionStateProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const shouldSyncSession = needsSharedSession(pathname)
  const [accountRevision, setAccountRevision] = useState(0)
  const [status, setStatus] = useState<SessionStatus>("checking")
  const [member, setMember] = useState<Member | null>(null)
  const [cart, setCart] = useState<Cart | null>(null)
  const [cartStatus, setCartStatus] = useState<CartStatus>("idle")
  const [cartError, setCartError] = useState<string | null>(null)
  const [pendingCartKeys, setPendingCartKeys] = useState<CartWriteKey[]>([])
  const cartQueue = useRef(newCartQueue())
  const requestVersion = useRef(0)
  const verifiedMemberId = useRef<number | null>(null)
  const {
    value: recommendations,
    reset: resetRecommendations,
    cancelRequest: cancelRecommendationRequest,
  } = useAiRecommendationStore(pathname)

  const resetCart = useCallback(() => {
    cartQueue.current.controller.abort()
    cartQueue.current = newCartQueue()
    setPendingCartKeys([])
    setCart(null)
    setCartStatus("idle")
    setCartError(null)
  }, [])

  const resetSession = useCallback(() => {
    requestVersion.current += 1
    setAccountRevision((revision) => revision + 1)
    verifiedMemberId.current = null
    resetRecommendations()
    resetCart()
    setStatus("guest")
    setMember(null)
  }, [resetCart, resetRecommendations])

  const replaceCart = useCallback((nextCart: Cart) => {
    cartQueue.current.confirmed = nextCart
    cartQueue.current.needsRefresh = false
    setCart(nextCart)
    setCartStatus("ready")
    setCartError(null)
  }, [])

  const readCartAfterWrites = useCallback(async () => {
    const queue = cartQueue.current
    while (queue === cartQueue.current) {
      const tail = queue.tail
      await tail
      if (queue !== cartQueue.current) break
      if (tail !== queue.tail) continue
      try {
        const currentCart = await getCart(queue.controller.signal)
        if (queue === cartQueue.current && tail === queue.tail) {
          return { cart: currentCart, queue, tail, error: null } as const
        }
      } catch (error) {
        if (queue === cartQueue.current && tail === queue.tail) {
          return { cart: null, queue, tail, error } as const
        }
      }
    }
    throw new DOMException("장바구니 세션이 변경되었습니다.", "AbortError")
  }, [])

  const readLatestCart = useCallback(async () => {
    const result = await readCartAfterWrites()
    if (!result.cart) throw result.error
    return result.cart
  }, [readCartAfterWrites])

  const enqueueCartWrite = useCallback((key: CartWriteKey, write: (cart: Cart | null, signal: AbortSignal) => Promise<Cart>) => {
    const queue = cartQueue.current
    if (queue.keys.has(key) || queue.keys.has("clear") || (key === "clear" && queue.keys.size > 0)) {
      return Promise.resolve(false)
    }

    queue.keys.add(key)
    setPendingCartKeys([...queue.keys])
    const task = queue.tail.then(async () => {
      if (queue !== cartQueue.current) return false
      if (queue.needsRefresh) throw new Error("장바구니를 다시 조회해 주세요.")

      try {
        const nextCart = await write(queue.confirmed, queue.controller.signal)
        if (queue !== cartQueue.current) return false
        replaceCart(nextCart)
        return true
      } catch (error) {
        if (queue !== cartQueue.current) return false
        if (!(error instanceof ApiError) || error.httpStatus === 0 ||
          error.httpStatus >= 500 || error.kind === "PROTOCOL_ERROR") {
          // 응답 유실로 쓰기가 끝났는지 알 수 없으면 서버 상태를 먼저 확인한다.
          queue.needsRefresh = true
          try {
            const currentCart = await getCart(queue.controller.signal)
            if (queue === cartQueue.current) replaceCart(currentCart)
          } catch {
            if (queue === cartQueue.current) {
              setCartStatus("error")
              setCartError("장바구니 변경 결과를 확인하지 못했습니다. 다시 조회해 주세요.")
            }
          }
        }
        if (queue !== cartQueue.current) return false
        throw error
      }
    }).finally(() => {
      queue.keys.delete(key)
      if (queue === cartQueue.current) setPendingCartKeys([...queue.keys])
    })
    queue.tail = task.then(() => undefined, () => undefined)
    return task
  }, [replaceCart])

  const refreshSession = useCallback(async () => {
    if (!getStoredAuthTokens()) {
      resetSession()
      return
    }

    const version = ++requestVersion.current
    setStatus("checking")
    setCartStatus("checking")
    setCartError(null)

    const [memberResult, cartResult] = await Promise.allSettled([
      getMe(),
      readCartAfterWrites(),
    ])
    if (version !== requestVersion.current) return

    if (memberResult.status === "rejected") {
      if (memberResult.reason instanceof ApiError && memberResult.reason.kind === "UNAUTHORIZED") {
        clearStoredAuthTokens()
        resetSession()
      } else {
        setStatus("error")
        setMember(null)
        setCartStatus("error")
        setCartError("로그인 상태를 확인하지 못했습니다. 연결을 확인한 뒤 다시 시도해 주세요.")
      }
      return
    }

    if (verifiedMemberId.current !== null && verifiedMemberId.current !== memberResult.value.id) {
      resetRecommendations()
    }
    verifiedMemberId.current = memberResult.value.id
    setMember(memberResult.value)
    setStatus("authenticated")

    if (cartResult.status === "fulfilled") {
      const { cart: currentCart, queue, tail } = cartResult.value
      if (queue !== cartQueue.current || tail !== queue.tail) return
      if (currentCart) {
        replaceCart(currentCart)
        return
      }
    }

    setCart(null)
    setCartStatus("error")
    setCartError("장바구니를 불러오지 못했습니다.")
  }, [readCartAfterWrites, replaceCart, resetRecommendations, resetSession])

  useEffect(() => {
    function handleAuthExpired() {
      resetSession()
    }

    function syncNewSession() {
      resetSession()
      if (shouldSyncSession) {
        void refreshSession()
      }
    }

    function handleAuthTokensChanged(event: Event) {
      if ((event as CustomEvent<{ reissued?: boolean }>).detail?.reissued) return
      syncNewSession()
    }

    function handleStorageChange(event: StorageEvent) {
      if (event.storageArea !== window.localStorage ||
        (event.key !== AUTH_TOKENS_STORAGE_KEY && event.key !== null)) return

      if (event.newValue === null) {
        syncNewSession()
        return
      }

      // 다른 탭의 토큰이 바뀌면 회원을 확인할 때까지 이전 요청을 중단한다.
      cancelRecommendationRequest()
      setAccountRevision((revision) => revision + 1)
      resetCart()
      requestVersion.current += 1
      setStatus("checking")
      if (shouldSyncSession) void refreshSession()
    }

    const initialSyncId = window.setTimeout(() => {
      if (shouldSyncSession) {
        void refreshSession()
      }
    }, 0)
    window.addEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired)
    window.addEventListener(AUTH_TOKENS_CHANGED_EVENT, handleAuthTokensChanged)
    window.addEventListener("storage", handleStorageChange)

    return () => {
      requestVersion.current += 1
      window.clearTimeout(initialSyncId)
      window.removeEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired)
      window.removeEventListener("storage", handleStorageChange)
      window.removeEventListener(
        AUTH_TOKENS_CHANGED_EVENT,
        handleAuthTokensChanged
      )
    }
  }, [cancelRecommendationRequest, refreshSession, resetCart, resetSession, shouldSyncSession])

  const value = useMemo<SessionState>(
    () => ({
      status,
      accountRevision,
      member,
      cart,
      cartStatus,
      cartError,
      pendingCartKeys,
      refreshSession,
      readLatestCart,
      enqueueCartWrite,
    }),
    [
      status,
      accountRevision,
      member,
      cart,
      cartStatus,
      cartError,
      pendingCartKeys,
      refreshSession,
      readLatestCart,
      enqueueCartWrite,
    ]
  )

  return (
    <SessionStateContext.Provider value={value}>
      <AiRecommendationContext.Provider value={recommendations}>
        {children}
      </AiRecommendationContext.Provider>
    </SessionStateContext.Provider>
  )
}

export function useSessionState() {
  const value = useContext(SessionStateContext)

  if (!value) {
    throw new Error("useSessionState must be used within SessionStateProvider")
  }

  return value
}

function needsSharedSession(pathname: string) {
  return ![
    "/admin",
    "/checkout",
    "/login",
    "/orders",
    "/password-changed",
    "/signup",
  ].some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
}

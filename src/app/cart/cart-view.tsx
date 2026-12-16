"use client"
import { confirmAction } from "@/components/confirm-action"

import Link from "next/link"
import {
  Minus,
  Plus,
  RotateCw,
  Trash2,
} from "lucide-react"
import { useState } from "react"

import { ProductImage } from "@/app/products/product-image"
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { useSessionState } from "@/components/session-state-provider"
import { Button } from "@/components/ui/button"
import {
  clearCart,
  deleteCartItem,
  updateCartItem,
  type Cart,
  type CartItem,
  type GrindType,
} from "@/lib/api/cart"
import { ApiError } from "@/lib/api/types"
import { calculateEstimatedDeliveryFee } from "@/lib/order-pricing"

const emptyCart: Cart = {
  items: [],
  totalPrice: 0,
  totalQuantity: 0,
}

const grindOptions = [
  { value: "WHOLE_BEAN", label: "홀빈" },
  { value: "ESPRESSO", label: "에스프레소" },
  { value: "DRIP", label: "드립" },
  { value: "FRENCH_PRESS", label: "프렌치프레스" },
] satisfies Array<{ value: GrindType; label: string }>

type CartStatus = "checking" | "guest" | "error" | "ready"

export function CartView() {
  const {
    status: sessionStatus,
    cart,
    cartStatus,
    cartError,
    pendingCartKeys,
    enqueueCartWrite,
    refreshSession,
  } = useSessionState()
  const [message, setMessage] = useState<string | null>(null)
  const isClearing = pendingCartKeys.includes("clear")
  const hasPendingChanges = pendingCartKeys.length > 0

  const status: CartStatus =
    sessionStatus === "checking" || cartStatus === "checking"
      ? "checking"
      : sessionStatus === "guest"
        ? "guest"
        : sessionStatus === "error" || cartStatus === "error"
          ? "error"
          : "ready"
  const currentCart = cart ?? emptyCart
  const hasItems = currentCart.items.length > 0
  const shippingFee = calculateEstimatedDeliveryFee(currentCart.totalPrice)
  const orderTotal = currentCart.totalPrice + shippingFee

  async function writeCart(key: number | "clear", write: (cart: Cart | null, signal: AbortSignal) => Promise<Cart>) {
    setMessage(null)
    try {
      await enqueueCartWrite(key, write)
    } catch (error) {
      setMessage(getCartErrorMessage(error))
    }
  }

  function handleUpdateItem(cartItemId: number, change: { quantityDelta: number } | { grindType: GrindType }) {
    return writeCart(cartItemId, (confirmed, signal) => {
      const item = confirmed?.items.find((candidate) => candidate.cartItemId === cartItemId)
      if (!item) {
        throw new ApiError({
          kind: "HTTP_ERROR",
          httpStatus: 404,
          message: "장바구니에서 변경할 상품을 다시 선택해 주세요.",
        })
      }
      const updated = "quantityDelta" in change
        ? { quantity: Math.max(1, item.quantity + change.quantityDelta), grindType: item.grindType }
        : { quantity: item.quantity, grindType: change.grindType }
      return updateCartItem(cartItemId, updated, signal)
    })
  }

  async function handleDeleteItem(item: CartItem) {
    if (!(await confirmAction({
      title: `${item.productName} 삭제`,
      description: "장바구니에서 삭제합니다. 삭제 후 상품을 다시 담을 수 있습니다.",
      confirmLabel: "장바구니에서 삭제",
    }))) return
    await writeCart(item.cartItemId, (_, signal) => deleteCartItem(item.cartItemId, signal))
  }

  async function handleClearCart() {
    if (hasPendingChanges) return
    if (!(await confirmAction({
      title: "장바구니 전체 삭제",
      description: `장바구니의 모든 상품 ${currentCart.totalQuantity}개를 삭제합니다. 현재 수량과 분쇄 옵션은 복구되지 않습니다.`,
      confirmLabel: "장바구니 비우기",
    }))) return
    await writeCart("clear", async (_, signal) => {
      await clearCart(signal)
      return emptyCart
    })
  }

  return (
    <main className="cart-page flex min-h-screen flex-col bg-neutral-50 text-neutral-950">
      <SiteHeader />
      <div className="cart-page-content mx-auto w-full max-w-[1320px] flex-1 px-4 py-8 sm:px-6 sm:py-12">

        <section className="mb-8">
          <h1 className="text-3xl font-bold break-keep sm:text-4xl">장바구니</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-neutral-600">
            담은 상품의 수량과 분쇄 옵션을 확인하고 주문으로 이어갑니다.
          </p>
          {status === "ready" && hasItems && (
            <a href="#cart-summary" className="mt-2 inline-flex min-h-11 items-center rounded text-sm font-semibold underline lg:hidden">
              주문 요약 보기
            </a>
          )}
        </section>

        {status === "checking" && (
          <section className="max-w-xl border-t border-neutral-200 pt-6 text-sm text-neutral-600" aria-live="polite">
            장바구니를 확인하고 있습니다.
          </section>
        )}

        {status === "guest" && (
          <section className="max-w-xl border-t border-neutral-200 pt-6">
            <h2 className="text-2xl font-bold">로그인이 필요합니다.</h2>
            <p className="mt-3 text-sm text-neutral-600">
              장바구니는 로그인 후 이용할 수 있습니다.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Button asChild><Link href="/login?redirect=/cart">로그인하기</Link></Button>
              <Button variant="outline" asChild><Link href="/products">상품 둘러보기</Link></Button>
            </div>
          </section>
        )}

        {status === "error" && (
          <section className="max-w-xl border-t border-red-300 pt-6" role="alert">
            <h2 className="text-2xl font-bold">장바구니를 불러오지 못했습니다.</h2>
            <p className="mt-3 text-sm text-neutral-600">{cartError || "연결을 확인한 뒤 다시 시도해 주세요."}</p>
            <Button type="button" variant="outline" className="mt-6" onClick={() => void refreshSession()}>
              <RotateCw data-icon="inline-start" /> 다시 시도
            </Button>
          </section>
        )}

        {status === "ready" && (
          <section className={hasItems ? "grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]" : "flex flex-col gap-4"}>
            <div className="flex min-w-0 flex-col gap-4">
              {(message || cartError) && (
                <p
                  className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700"
                  role="alert"
                >
                  {message || cartError}
                </p>
              )}

              {!hasItems && (
                <div className="max-w-xl border-t border-neutral-200 pt-6">
                  <h2 className="text-xl font-bold">
                    장바구니가 비어 있습니다.
                  </h2>
                  <p className="mt-3 text-sm text-neutral-600">
                    원하는 커피를 골라 장바구니에 담아보세요.
                  </p>
                  <Button className="mt-6" asChild>
                    <Link href="/products">상품 보러가기</Link>
                  </Button>
                </div>
              )}

              {currentCart.items.map((item) => {
                const isPending = pendingCartKeys.includes(item.cartItemId)
                const itemLocked = isPending || isClearing
                const itemLabel = `${item.productName} (${grindOptions.find((option) => option.value === item.grindType)?.label ?? item.grindType})`

                return (
                  <article
                    key={item.cartItemId}
                    className="grid min-w-0 grid-cols-[72px_minmax(0,1fr)] items-start gap-3 rounded-lg border border-neutral-200 bg-white p-4 shadow-sm md:grid-cols-[112px_minmax(0,1fr)] md:gap-4"
                  >
                    <Link
                      href={`/products/${item.productId}`}
                      className="block overflow-hidden rounded-lg bg-neutral-100 md:row-span-2"
                      tabIndex={-1}
                      aria-label={item.productName}
                    >
                      <div className="aspect-square">
                        <ProductImage
                          src={item.imageUrl}
                          alt=""
                          sizes="(max-width: 767px) 72px, 112px"
                        />
                      </div>
                    </Link>

                    <div className="min-w-0">
                      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                        <div className="min-w-0">
                          <Link
                            href={`/products/${item.productId}`}
                            className="text-lg font-semibold [overflow-wrap:anywhere] hover:underline"
                          >
                            {item.productName}
                          </Link>
                          <p className="mt-1 text-sm text-neutral-500">
                            {item.price.toLocaleString()}원
                          </p>
                        </div>

                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="touch-control self-start"
                          disabled={itemLocked}
                          aria-label={`${itemLabel} 삭제`}
                          aria-busy={isPending}
                          onClick={() => void handleDeleteItem(item)}
                        >
                          <Trash2 data-icon="inline-start" />
                          삭제
                        </Button>
                      </div>

                    </div>

                    <div className="col-span-2 min-w-0 md:col-span-1 md:col-start-2">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="flex min-w-0 flex-col gap-2">
                          <label
                            className="text-sm font-semibold"
                            htmlFor={`grindType-${item.cartItemId}`}
                          >
                            <span className="sr-only">{item.productName} </span>분쇄 옵션
                          </label>
                          <select
                            id={`grindType-${item.cartItemId}`}
                            value={item.grindType}
                            disabled={itemLocked}
                            onChange={(event) =>
                              handleUpdateItem(item.cartItemId, { grindType: event.target.value as GrindType })
                            }
                            className="h-10 rounded-lg border border-input bg-card px-3 text-sm outline-none transition-colors focus:border-ring disabled:bg-muted disabled:text-muted-foreground/70"
                          >
                            {grindOptions.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex flex-col gap-2">
                          <span className="text-sm font-semibold">수량</span>
                          {isPending && <span role="status" className="text-xs text-muted-foreground">변경 중</span>}
                          <div className="flex w-fit max-w-full items-center gap-2 rounded-lg border border-neutral-300 bg-white">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="touch-control"
                              disabled={itemLocked || item.quantity <= 1}
                              onClick={() =>
                                handleUpdateItem(item.cartItemId, { quantityDelta: -1 })
                              }
                              aria-label={`${itemLabel} 수량 감소`}
                            >
                              <Minus />
                            </Button>
                            <span className="inline-flex h-8 w-14 items-center justify-center text-sm font-semibold">
                              {item.quantity}
                            </span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="touch-control"
                              disabled={itemLocked}
                              onClick={() =>
                                handleUpdateItem(item.cartItemId, { quantityDelta: 1 })
                              }
                              aria-label={`${itemLabel} 수량 증가`}
                            >
                              <Plus />
                            </Button>
                          </div>
                        </div>
                      </div>

                      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-200 pt-4">
                        <span className="text-sm text-neutral-500">상품 금액</span>
                        <span className="font-bold">
                          {item.totalPrice.toLocaleString()}원
                        </span>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>

            {hasItems && <aside id="cart-summary" tabIndex={-1} className="h-fit min-w-0 scroll-mt-24 rounded-lg border border-neutral-200 bg-white p-5 shadow-sm">
              <h2 className="text-lg font-bold">주문 요약</h2>
              <div className="mt-5 flex flex-col gap-3 border-y border-neutral-200 py-4 text-sm">
                <SummaryRow
                  label="상품 수량"
                  value={`${currentCart.totalQuantity.toLocaleString()}개`}
                />
                <SummaryRow
                  label="상품 금액"
                  value={`${currentCart.totalPrice.toLocaleString()}원`}
                />
                <SummaryRow
                  label="배송비"
                  value={shippingFee === 0 ? "무료" : `${shippingFee.toLocaleString()}원`}
                />
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">결제 예정 금액</span>
                <span className="text-xl font-bold">
                  {orderTotal.toLocaleString()}원
                </span>
              </div>

              {hasPendingChanges ? (
                <Button type="button" className="touch-control mt-6 w-full" disabled>주문하기</Button>
              ) : (
                <Button className="touch-control mt-6 w-full" asChild>
                  <Link href="/checkout">주문하기</Link>
                </Button>
              )}
              <p role="status" className={hasPendingChanges ? "mt-2 text-sm text-muted-foreground" : "sr-only"}>
                {hasPendingChanges ? "장바구니 변경을 확인한 뒤 주문할 수 있습니다." : ""}
              </p>

              <Button
                type="button"
                variant="outline"
                className="touch-control mt-2 w-full"
                disabled={hasPendingChanges}
                onClick={handleClearCart}
              >
                <Trash2 data-icon="inline-start" />
                {isClearing ? "비우는 중…" : "장바구니 비우기"}
              </Button>
            </aside>}
          </section>
        )}
      </div>
      <SiteFooter />
    </main>
  )
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <span className="text-neutral-500">{label}</span>
      <span className="font-semibold text-neutral-900">{value}</span>
    </div>
  )
}

function getCartErrorMessage(error: unknown) {
  if (error instanceof ApiError) {
    return error.message
  }

  return "장바구니 요청을 처리하지 못했습니다."
}

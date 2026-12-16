"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { Home, LoaderCircle, ReceiptText } from "lucide-react"
import { useEffect, useRef, useState } from "react"

import { CheckoutFunnelHeader } from "@/components/checkout-funnel-header"
import { Button } from "@/components/ui/button"
import { getStoredAuthTokens } from "@/lib/api/auth-token-storage"
import { confirmPayment } from "@/lib/api/payment"

type PaymentSuccessViewProps = {
  paymentKey: string | null
  tossOrderId: string | null
  amount: number | null
}

const delayMessage = "결제 승인 확인이 지연되고 있습니다. 잠시만 기다려 주세요."

export function PaymentSuccessView({
  paymentKey,
  tossOrderId,
  amount,
}: PaymentSuccessViewProps) {
  const router = useRouter()
  const submittedRef = useRef(false)
  const [message, setMessage] = useState<string | null>(null)
  const [isDelayed, setIsDelayed] = useState(false)
  const [isConfirmed, setIsConfirmed] = useState(false)

  useEffect(() => {
    if (message || isConfirmed) return
    const timer = window.setTimeout(() => setIsDelayed(true), 600)
    return () => window.clearTimeout(timer)
  }, [isConfirmed, message])

  useEffect(() => {
    if (submittedRef.current) {
      return
    }

    submittedRef.current = true

    async function approvePayment() {
      if (!paymentKey || !tossOrderId || amount === null) {
        setMessage("결제 정보를 확인할 수 없습니다. 주문 내역에서 결제 상태를 확인해 주세요.")
        return
      }

      if (!getStoredAuthTokens()) {
        router.replace("/login?redirect=/orders")
        return
      }

      try {
        const payment = await confirmPayment({
          paymentKey,
          tossOrderId,
          amount,
        })

        if (payment.status !== "SUCCESS") {
          setMessage("결제 완료 여부를 확인할 수 없습니다. 주문 내역에서 상태를 확인해 주세요.")
          return
        }

        setIsConfirmed(true)
        router.replace(`/checkout/complete?orderId=${payment.orderId}`)
      } catch {
        setMessage("결제 완료 여부를 확인할 수 없습니다. 다시 결제하기 전에 주문 내역에서 상태를 확인해 주세요.")
      }
    }

    void approvePayment()
  }, [amount, paymentKey, router, tossOrderId])

  return (
    <main className="order-page payment-result-page min-h-screen bg-neutral-50 text-neutral-950">
      <CheckoutFunnelHeader
        step={message ? "fail" : "payment"}
        action={
          <Button variant="outline" size="sm" asChild>
            <Link href="/orders">주문 내역</Link>
          </Button>
        }
      />
      <div className="mx-auto w-full max-w-2xl px-4 py-6 sm:px-6 sm:py-10">
        <section className="flex flex-col gap-5 rounded-lg border border-border bg-card p-6 sm:p-8">
          <div className="flex items-center gap-3">
            {message ? (
              <ReceiptText className="size-8 shrink-0 text-red-600" aria-hidden="true" />
            ) : (
              <LoaderCircle className="size-8 motion-safe:animate-spin text-muted-foreground" aria-hidden="true" />
            )}
            <div>
              <h1 className="text-2xl font-bold">
                {message ? "결제 상태 확인이 필요합니다" : "결제 결과 확인 중…"}
              </h1>
            </div>
          </div>

          <p className="sr-only" role="status" aria-atomic="true">
            {message ?? (isDelayed && !isConfirmed ? delayMessage : "")}
          </p>
          <p className={message
            ? "status-error rounded-lg border p-4 text-sm font-medium leading-6"
            : "rounded-lg border border-border bg-muted p-4 text-sm font-medium text-muted-foreground"}>
            {message ?? (isConfirmed ? "결제 승인을 확인했습니다."
              : isDelayed ? delayMessage : "결제 결과를 확인하고 있습니다.")}
          </p>

          {message && (
            <div className="grid gap-2 sm:grid-cols-2">
              <Button asChild>
                <Link href="/orders">주문 상태 확인</Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href="/">
                  <Home data-icon="inline-start" />
                  홈
                </Link>
              </Button>
            </div>
          )}
        </section>
      </div>
    </main>
  )
}

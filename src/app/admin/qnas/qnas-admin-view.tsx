"use client"

import Link from "next/link"
import { MessageCircle, RefreshCw, Send } from "lucide-react"
import { type FormEvent, type ReactNode, useCallback, useRef, useState } from "react"

import { LoadError } from "@/components/load-error"
import { useRemoteQuery } from "@/lib/use-remote-query"
import { Button } from "@/components/ui/button"
import {
  answerAdminQna,
  getAdminQnas,
  type Qna,
  type QnaStatus,
} from "@/lib/api/qna"
import { ApiError } from "@/lib/api/types"
import { useFormErrorFocus } from "@/lib/form-feedback"
import { cn } from "@/lib/utils"

type StatusFilter = QnaStatus | "ALL"
type AnswerEdit = { draft: string; error?: string; saved?: Qna }

export function QnasAdminView() {
  const [status, setStatus] = useState<StatusFilter>("WAITING")
  const [page, setPage] = useState(0)
  const [answers, setAnswers] = useState<Partial<Record<number, AnswerEdit>>>({})
  const [pendingIds, setPendingIds] = useState<number[]>([])
  const [lastSaved, setLastSaved] = useState<Qna | null>(null)
  const pending = useRef(new Set<number>())
  const refreshAfterSaving = useRef(false)
  const focusFormError = useFormErrorFocus()

  const query = useRemoteQuery(
    `admin-qnas:${status}:${page}`,
    useCallback(() => getAdminQnas({ status: status === "ALL" ? undefined : status, page, size: 20, sort: "createdAt,desc" }), [page, status])
  )
  const { data: qnas, error: loadError, isLoading, reload: loadQnas } = query
  const currentPage = qnas ?? query.dataForCurrentQuery
  const totalPages = currentPage?.totalPages ?? query.previousData?.totalPages ?? 0

  async function handleAnswer(event: FormEvent<HTMLFormElement>, qnaId: number) {
    event.preventDefault()
    const edit = answers[qnaId]
    if (pending.current.has(qnaId) || edit?.saved) return
    const form = event.currentTarget
    const draft = edit?.draft ?? ""
    const answer = draft.trim()

    if (!answer) {
      setAnswers((current) => ({ ...current, [qnaId]: { draft, error: "답변 내용을 입력해 주세요." } }))
      focusFormError(form)
      return
    }

    pending.current.add(qnaId)
    setPendingIds([...pending.current])
    setAnswers((current) => ({ ...current, [qnaId]: { draft } }))

    try {
      const saved = await answerAdminQna(qnaId, answer)
      setAnswers((current) => ({ ...current, [qnaId]: { draft: "", saved } }))
      setLastSaved(saved)
      refreshAfterSaving.current = true
    } catch (error) {
      setAnswers((current) => ({ ...current, [qnaId]: { draft, error: getQnaErrorMessage(error) } }))
      if (form.contains(document.activeElement) || document.activeElement === document.body) focusFormError(form)
    } finally {
      pending.current.delete(qnaId)
      setPendingIds([...pending.current])
      if (pending.current.size === 0 && refreshAfterSaving.current) {
        refreshAfterSaving.current = false
        loadQnas()
      }
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-3 rounded-lg border border-neutral-200 bg-white p-4 shadow-sm sm:flex-row sm:items-end sm:justify-between">
        <label className="w-full sm:max-w-48">
          <span className="mb-2 block text-sm font-semibold">문의 상태</span>
          <select
            value={status}
            className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm outline-none focus:border-ring"
            onChange={(event) => {
              setStatus(event.currentTarget.value as StatusFilter)
              setPage(0)
            }}
          >
            <option value="WAITING">답변 대기</option>
            <option value="ANSWERED">답변 완료</option>
            <option value="ALL">전체</option>
          </select>
        </label>
        <Button type="button" variant="outline" disabled={isLoading} onClick={loadQnas}>
          <RefreshCw data-icon="inline-start" />
          {isLoading ? "조회 중…" : "새로고침"}
        </Button>
      </section>

      <p
        className={lastSaved && !currentPage?.content.some(({ id }) => id === lastSaved.id)
          ? "rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-sm font-medium [overflow-wrap:anywhere]"
          : "sr-only"}
        role="status"
      >
        {lastSaved ? `‘${lastSaved.title}’ 문의에 답변을 등록했습니다.` : ""}
      </p>

      {isLoading && !currentPage ? (
        <EmptyState>상품 문의를 불러오고 있습니다.</EmptyState>
      ) : loadError ? (
        <LoadError title="상품 문의를 불러오지 못했습니다." error={loadError} onRetry={loadQnas} loginHref="/login?redirect=/admin/qnas" />
      ) : currentPage?.content.length ? (
        <section className="flex flex-col gap-4">
          {currentPage.content.map((row) => {
            const edit = answers[row.id]
            const qna = edit?.saved ?? row
            const isPending = pendingIds.includes(qna.id)
            const errorId = `answer-${qna.id}-error`

            return (
              <article key={qna.id} className="min-w-0 rounded-lg border border-neutral-200 bg-white p-5 shadow-sm [overflow-wrap:anywhere]">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={cn(
                        "rounded-full px-2.5 py-1 text-xs font-medium",
                        qna.status === "ANSWERED"
                          ? "bg-primary text-primary-foreground"
                          : "bg-amber-100 text-amber-900"
                      )}>
                        {qna.status === "ANSWERED" ? "답변 완료" : "답변 대기"}
                      </span>
                      <h2 className="font-bold">{qna.title}</h2>
                    </div>
                    <p className="mt-2 text-xs text-neutral-500">
                      {qna.nickname} · {formatDateTime(qna.createdAt)} · 상품 #{qna.productId}
                    </p>
                  </div>
                  <Button variant="outline" size="sm" asChild>
                    <Link href={`/products/${qna.productId}?tab=qna`}>상품 문의 보기</Link>
                  </Button>
                </div>

                <div className="mt-4 rounded-lg bg-neutral-50 p-4 text-sm leading-6 text-neutral-700">
                  {qna.question}
                </div>

                {qna.status === "WAITING" ? (
                  <form className="mt-4" noValidate onSubmit={(event) => void handleAnswer(event, qna.id)}>
                    <label htmlFor={`answer-${qna.id}`} className="mb-2 block text-sm font-semibold">
                      답변 내용
                    </label>
                    <textarea
                      id={`answer-${qna.id}`}
                      value={edit?.draft ?? ""}
                      required
                      maxLength={2000}
                      className="min-h-28 w-full rounded-lg border border-input bg-card px-3 py-2 text-sm outline-none focus:border-ring"
                      placeholder="고객에게 전달할 답변을 입력하세요."
                      disabled={isPending}
                      aria-invalid={Boolean(edit?.error)}
                      aria-describedby={edit?.error ? errorId : undefined}
                      onChange={(event) => {
                        const value = event.currentTarget.value
                        setAnswers((current) => ({ ...current, [qna.id]: { draft: value } }))
                      }}
                    />
                    {edit?.error && (
                      <p id={errorId} className="status-error mt-2 rounded-md p-2 text-sm" role="alert">{edit.error}</p>
                    )}
                    <Button type="submit" className="touch-control mt-3" disabled={isPending} aria-busy={isPending}>
                      <Send data-icon="inline-start" />
                      {isPending ? "등록 중…" : "답변 등록"}
                    </Button>
                    <span role="status" className="sr-only">{isPending ? "이 문의에 답변을 등록하고 있습니다." : ""}</span>
                  </form>
                ) : (
                  <div className="mt-4 rounded-lg border border-neutral-200 p-4">
                    <p className="text-sm font-semibold">{edit?.saved ? "답변을 등록했습니다." : "등록된 답변"}</p>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-neutral-700">{qna.answer}</p>
                    <p className="mt-2 text-xs text-neutral-500">
                      {qna.answererNickname ?? "관리자"}
                      {qna.answeredAt ? ` · ${formatDateTime(qna.answeredAt)}` : ""}
                    </p>
                  </div>
                )}
              </article>
            )
          })}
        </section>
      ) : (
        <EmptyState>조건에 맞는 상품 문의가 없습니다.</EmptyState>
      )}

      {(totalPages > 1 || page > 0) && (
        <div className="flex items-center justify-center gap-3">
          <Button variant="outline" size="sm" disabled={page <= 0} onClick={() => setPage((current) => current - 1)}>
            이전
          </Button>
          <span className="text-sm text-muted-foreground tabular-nums">{isLoading ? "조회 중…" : loadError ? `${page + 1}페이지 조회 실패` : page >= totalPages ? `${page + 1}페이지` : `${page + 1} / ${totalPages}`}</span>
          <Button variant="outline" size="sm" disabled={page + 1 >= totalPages} onClick={() => setPage((current) => current + 1)}>
            다음
          </Button>
        </div>
      )}
    </div>
  )
}

function EmptyState({ children }: { children: ReactNode }) {
  return (
    <section className="rounded-lg border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-500 shadow-sm">
      <MessageCircle className="mx-auto mb-3 size-6" />
      {children}
    </section>
  )
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value))
}

function getQnaErrorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : "상품 문의 요청을 처리하지 못했습니다."
}

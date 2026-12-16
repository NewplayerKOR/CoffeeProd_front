"use client"
import { confirmAction } from "@/components/confirm-action"

import Image from "next/image"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { ImageOff, MessageCircle, Pencil, Send, Star, Trash2, UserRound } from "lucide-react"
import {
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react"

import { LoadError } from "@/components/load-error"
import { PhotoFileInput } from "@/components/photo-file-input"
import { PhotoPreview } from "@/components/photo-preview"
import {
  ReviewPhotoLightbox,
  type LightboxImageItem,
  type ReviewPhotoLightboxState,
} from "@/components/review-photo-lightbox"
import { useSessionState } from "@/components/session-state-provider"
import { sameFormValues, useUnsavedChanges } from "@/components/unsaved-changes-provider"
import { useRemoteQuery } from "@/lib/use-remote-query"
import { Button } from "@/components/ui/button"
import {
  createQna,
  deleteQna,
  getProductQnas,
  updateQna,
} from "@/lib/api/qna"
import {
  createReview,
  deleteReview,
  getProductReviews,
  resolveReviewPhotoUrl,
  updateReview,
  type Review,
  type ReviewImage,
} from "@/lib/api/review"
import { AUTH_TOKENS_CHANGED_EVENT, AUTH_TOKENS_STORAGE_KEY } from "@/lib/api/auth-token-storage"
import { ApiError } from "@/lib/api/types"
import { getPhotoFileError, MAX_REVIEW_PHOTOS } from "@/lib/photo-upload"
import { formatPageParam } from "@/lib/url-state"
import { cn } from "@/lib/utils"

const textareaClassName =
  "min-h-28 w-full rounded-lg border border-input bg-card px-3 py-2 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-ring"
const inputClassName =
  "h-10 w-full rounded-lg border border-input bg-card px-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-ring"

type ProductCommunityProps = {
  productId: number
  initialPage?: number
}

const REVIEW_PAGE_SIZE = 10
const REVIEW_SORT = "createdAt,desc"

type ReviewDraftPhoto = { id: number; file: File }

export function ProductReviews({ productId, initialPage = 0 }: ProductCommunityProps) {
  const session = useSessionState()
  return (
    <ProductReviewSection
      key={`${productId}:${session.accountRevision}:${session.member?.id ?? "guest"}`}
      productId={productId}
      initialPage={initialPage}
    />
  )
}

function ProductReviewSection({ productId, initialPage = 0 }: ProductCommunityProps) {
  const router = useRouter()
  const pathname = usePathname()
  const session = useSessionState()
  const nickname = session.status === "authenticated" ? session.member?.nickname ?? null : null
  const photoFieldId = useId()
  const [page, setPage] = useState(initialPage)
  const [lightboxState, setLightboxState] = useState<ReviewPhotoLightboxState>(null)
  const [rating, setRating] = useState(5)
  const [content, setContent] = useState("")
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editingPage, setEditingPage] = useState(0)
  const [savedImages, setSavedImages] = useState<ReviewImage[]>([])
  const [removedIds, setRemovedIds] = useState<number[]>([])
  const [newPhotos, setNewPhotos] = useState<ReviewDraftPhoto[]>([])
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [offerPhotoRefresh, setOfferPhotoRefresh] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [savedDraft, setSavedDraft] = useState({ rating: 5, content: "" })
  const lifetime = useRef<AbortController | null>(null)
  const busy = useRef(false)
  const nextPhotoId = useRef(0)
  const photoInput = useRef<HTMLInputElement>(null)
  const reviewContent = useRef<HTMLTextAreaElement>(null)

  const hasPhotoChanges = removedIds.length > 0 || newPhotos.length > 0
  const photoCount = savedImages.length - removedIds.length + newPhotos.length
  const overLimit = photoCount > MAX_REVIEW_PHOTOS
  const guard = useUnsavedChanges(
    `review:${productId}`, "구매 후기",
    hasPhotoChanges || !sameFormValues({ rating, content }, savedDraft),
    isSubmitting
  )

  useEffect(() => {
    const controller = new AbortController()
    lifetime.current = controller

    function onTokensChanged(event: Event) {
      if (!(event as CustomEvent<{ reissued?: boolean }>).detail?.reissued) controller.abort()
    }
    function onStorage(event: StorageEvent) {
      if (event.storageArea === window.localStorage &&
        (event.key === AUTH_TOKENS_STORAGE_KEY || event.key === null)) controller.abort()
    }
    window.addEventListener(AUTH_TOKENS_CHANGED_EVENT, onTokensChanged)
    window.addEventListener("storage", onStorage)

    return () => {
      controller.abort()
      window.removeEventListener(AUTH_TOKENS_CHANGED_EVENT, onTokensChanged)
      window.removeEventListener("storage", onStorage)
    }
  }, [])

  function resetPhotoDraft(images: ReviewImage[] = []) {
    setSavedImages(images)
    setRemovedIds([])
    setNewPhotos([])
    setPhotoError(null)
    setOfferPhotoRefresh(false)
  }

  function resetReviewForm() {
    setEditingId(null)
    setRating(5)
    setContent("")
    setSavedDraft({ rating: 5, content: "" })
    resetPhotoDraft()
  }

  const updateReviewPage = useCallback(
    (nextPage: number) => {
      setPage(nextPage)
      syncCommunityPageParam(router, pathname, "reviewPage", nextPage)
    },
    [pathname, router]
  )

  const query = useRemoteQuery(
    `reviews:${productId}:${page}`,
    useCallback(() => getProductReviews(productId, { page, size: REVIEW_PAGE_SIZE, sort: REVIEW_SORT }), [page, productId])
  )
  const { data: reviews, error: loadError, isLoading, reload: loadReviews } = query

  const myReview = reviews?.content.find((review) => review.nickname === nickname)

  async function startEditing(review: Review) {
    const signal = lifetime.current?.signal
    if (!signal || signal.aborted || busy.current || editingId === review.id ||
      !(await guard.confirmDiscard()) || signal.aborted) return
    setMessage(null)
    setEditingId(review.id)
    setEditingPage(page)
    setRating(review.rating)
    setContent(review.content)
    setSavedDraft({ rating: review.rating, content: review.content })
    resetPhotoDraft(review.images ?? [])
    window.requestAnimationFrame(() => reviewContent.current?.focus())
  }

  function addPhotos(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? [])
    event.currentTarget.value = ""
    if (!files.length) return
    const invalid = files.map(getPhotoFileError).find(Boolean)
    if (invalid || photoCount + files.length > MAX_REVIEW_PHOTOS) {
      setPhotoError(invalid ?? "리뷰에는 사진을 최대 3장까지 첨부할 수 있습니다.")
      return
    }
    const added = files.map((file) => ({ file, id: ++nextPhotoId.current }))
    setNewPhotos((current) => [...current, ...added])
    setPhotoError(null)
  }

  async function refreshEditingPhotos() {
    const signal = lifetime.current?.signal
    if (!editingId || !signal || signal.aborted || busy.current) return
    busy.current = true
    setIsSubmitting(true)
    setPhotoError(null)
    try {
      const current = await findReviewForEditing(productId, editingId, editingPage, signal)
      if (signal.aborted) return
      if (!current) {
        setPhotoError("최신 목록에서 이 리뷰를 찾지 못했습니다. 편집 내용은 유지했습니다.")
        return
      }
      const images = current.review.images ?? []
      setEditingPage(current.page)
      setSavedImages(images)
      setRemovedIds((ids) => ids.filter((id) => images.some((image) => image.id === id)))
      setOfferPhotoRefresh(false)
      setMessage("최신 첨부 상태를 불러왔습니다. 사진을 확인하고 다시 저장해 주세요.")
    } catch {
      if (!signal.aborted) setPhotoError("최신 리뷰 사진을 가져오지 못했습니다. 다시 시도해 주세요.")
    } finally {
      busy.current = false
      if (!signal.aborted) setIsSubmitting(false)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const signal = lifetime.current?.signal
    if (!signal || signal.aborted || busy.current) return

    if (!nickname) {
      setMessage("로그인 후 리뷰를 작성할 수 있습니다.")
      return
    }

    const normalizedContent = content.trim()
    if (!normalizedContent) {
      setMessage("리뷰 내용을 입력해 주세요.")
      return
    }
    if (overLimit) {
      setPhotoError("사진을 3장 이하로 줄인 뒤 저장해 주세요.")
      photoInput.current?.focus()
      return
    }

    busy.current = true
    setIsSubmitting(true)
    setMessage(null)
    setPhotoError(null)
    const payload = { rating, content: normalizedContent }
    const options = { files: newPhotos.map((photo) => photo.file), signal }

    try {
      if (editingId) {
        await updateReview(editingId, payload, { ...options, removedImageIds: removedIds })
      } else {
        await createReview(productId, payload, options)
      }
      if (signal.aborted) return
      setMessage(editingId ? "리뷰를 수정했습니다." : "리뷰를 등록했습니다.")
      resetReviewForm()
      if (!editingId && page !== 0) updateReviewPage(0)
      else loadReviews()
    } catch (error) {
      if (signal.aborted) return
      if (hasPhotoChanges && error instanceof ApiError && [400, 413, 415, 503].includes(error.httpStatus)) {
        setPhotoError(error.errors?.[0]?.message ?? error.message)
        if (editingId && error.httpStatus === 400) setOfferPhotoRefresh(true)
        window.requestAnimationFrame(() => photoInput.current?.focus())
      } else {
        setMessage(getCommunityErrorMessage(error, "리뷰 요청을 처리하지 못했습니다."))
      }
    } finally {
      busy.current = false
      if (!signal.aborted) setIsSubmitting(false)
    }
  }

  async function handleDelete(reviewId: number) {
    const signal = lifetime.current?.signal
    if (!signal || signal.aborted || busy.current) return
    if (!(await confirmAction({
      title: "리뷰 삭제",
      description: `“${reviews?.content.find((review) => review.id === reviewId)?.content.slice(0, 60) ?? "선택한 리뷰"}” 리뷰와 첨부 사진을 삭제합니다. 이 작업은 되돌릴 수 없습니다.${editingId === reviewId ? " 현재 편집 중인 내용도 함께 버립니다." : ""}`,
      confirmLabel: "리뷰 삭제",
    })) || signal.aborted || busy.current) return

    busy.current = true
    setIsSubmitting(true)
    setMessage(null)
    try {
      await deleteReview(reviewId, signal)
      if (signal.aborted) return
      if (editingId === reviewId) resetReviewForm()
      setMessage("리뷰를 삭제했습니다.")
      if (page > 0 && reviews?.content.length === 1) updateReviewPage(page - 1)
      else loadReviews()
    } catch (error) {
      if (!signal.aborted) setMessage(getCommunityErrorMessage(error, "리뷰를 삭제하지 못했습니다."))
    } finally {
      busy.current = false
      if (!signal.aborted) setIsSubmitting(false)
    }
  }

  return (
    <section>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-bold">구매 후기</h2>
          <p className="mt-1 text-sm text-neutral-500">
            실제 구매를 완료한 회원만 리뷰를 작성할 수 있습니다.
          </p>
        </div>
        <span className="text-sm font-medium text-muted-foreground tabular-nums">
          {reviews ? `총 ${reviews.totalElements.toLocaleString()}개` : "개수 확인 전"}
        </span>
      </div>

      {message && (
        <p className="mt-5 rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-sm font-medium" role="status">
          {message}
        </p>
      )}

      {session.status === "checking" ? (
        <p className="mt-5 text-sm text-neutral-500">로그인 상태를 확인하고 있습니다.</p>
      ) : session.status === "error" ? (
        <LoadError title="로그인 상태를 확인하지 못했습니다." error={null} onRetry={() => void session.refreshSession()} />
      ) : nickname && (editingId || (!myReview && !isLoading && !loadError)) ? (
        <form className="mt-5 rounded-lg border border-neutral-200 bg-neutral-50 p-4" onSubmit={handleSubmit}>
          <div className="flex flex-col gap-4 sm:flex-row">
            <div className="sm:w-36">
              <label htmlFor={photoFieldId + "-rating"} className="mb-2 block text-sm font-semibold">평점</label>
              <select
                id={photoFieldId + "-rating"}
                name="rating"
                value={rating}
                className={inputClassName}
                disabled={isSubmitting}
                onChange={(event) => setRating(Number(event.currentTarget.value))}
              >
                {[5, 4, 3, 2, 1].map((value) => (
                  <option key={value} value={value}>
                    {value}점
                  </option>
                ))}
              </select>
            </div>
            <div className="min-w-0 flex-1">
              <label htmlFor={photoFieldId + "-content"} className="mb-2 block text-sm font-semibold">리뷰 내용</label>
              <textarea
                id={photoFieldId + "-content"}
                name="reviewContent"
                ref={reviewContent}
                value={content}
                maxLength={1000}
                required
                className={textareaClassName}
                placeholder="원두의 향과 맛, 배송 경험을 남겨주세요."
                disabled={isSubmitting}
                onChange={(event) => setContent(event.currentTarget.value)}
              />
            </div>
          </div>
          <fieldset className="mt-4 min-w-0 border-t border-neutral-200 pt-4" disabled={isSubmitting}>
            <legend className="pr-2 text-sm font-semibold">리뷰 사진 <span className="font-normal text-neutral-600">({photoCount}/3장)</span></legend>
            <p id={photoFieldId + "-policy"} className="text-sm leading-6 text-neutral-600">
              사진은 비회원에게도 공개됩니다. 탈퇴해도 리뷰와 이미 공유한 사진 직접 URL은 유지됩니다.
            </p>

            {(savedImages.length > 0 || newPhotos.length > 0) && (
              <ul className="mt-3 grid max-w-xl grid-cols-2 gap-3 sm:grid-cols-3">
                {savedImages.map((image, index) => {
                  const removed = removedIds.includes(image.id)
                  return (
                    <li key={image.id} className="min-w-0">
                      <div className={cn("aspect-square overflow-hidden rounded-md bg-neutral-100", removed && "opacity-50")}>
                        <PublicReviewPhoto url={image.url} alt={`기존 리뷰 사진 ${index + 1}`} />
                      </div>
                      <Button type="button" variant="outline" className="mt-2 min-h-11 w-full px-2"
                        aria-label={`기존 사진 ${index + 1} ${removed ? "제거 취소" : "제거"}`}
                        onClick={() => {
                          setRemovedIds((ids) => removed ? ids.filter((id) => id !== image.id) : [...ids, image.id])
                          setPhotoError(null)
                        }}>
                        {removed ? "제거 취소" : "제거"}
                      </Button>
                    </li>
                  )
                })}
                {newPhotos.map((photo, index) => (
                  <li key={`new:${photo.id}`} className="min-w-0">
                    <div className="aspect-square overflow-hidden rounded-md bg-neutral-100">
                      <PhotoPreview photo={photo.file} alt={`새 리뷰 사진 ${index + 1} 미리보기`}
                        width={256} height={256}
                        className="size-full object-cover" />
                    </div>
                    <p className="mt-1 break-all text-xs text-neutral-600">{photo.file.name}</p>
                    <Button type="button" variant="outline" className="mt-2 min-h-11 w-full px-2"
                      aria-label={`새 사진 ${index + 1} 제거`}
                      onClick={() => {
                        setNewPhotos((photos) => photos.filter((item) => item.id !== photo.id))
                        setPhotoError(null)
                        photoInput.current?.focus()
                      }}>
                      제거
                    </Button>
                  </li>
                ))}
              </ul>
            )}

            <PhotoFileInput inputRef={photoInput} id={photoFieldId} label="리뷰 사진 선택" disabled={isSubmitting} multiple
              invalid={Boolean(photoError || overLimit)}
              describedBy={photoFieldId + "-policy " + photoFieldId + "-hint" + (photoError || overLimit ? " " + photoFieldId + "-error" : "")}
              onChange={addPhotos} />
            <p id={photoFieldId + "-hint"} className="mt-1 text-xs text-muted-foreground">JPEG 또는 PNG · 한 장에 최대 5 MB</p>
            {(photoError || overLimit) && (
              <p id={photoFieldId + "-error"} className="mt-2 text-sm text-red-700" role="alert">
                {photoError ?? "사진을 3장 이하로 줄인 뒤 저장해 주세요."}
              </p>
            )}
            {offerPhotoRefresh && (
              <Button className="mt-3 min-h-11" type="button" variant="outline" onClick={refreshEditingPhotos}>
                최신 첨부 상태 확인
              </Button>
            )}
          </fieldset>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="submit" disabled={isSubmitting}>
              <Send data-icon="inline-start" />
              {isSubmitting ? "저장 중…" : editingId ? "수정 완료" : "리뷰 등록"}
            </Button>
            {editingId && (
              <Button
                type="button"
                variant="outline"
                disabled={isSubmitting}
                onClick={async () => { if (await guard.confirmDiscard()) resetReviewForm() }}
              >
                취소
              </Button>
            )}
          </div>
        </form>
      ) : !nickname ? (
        <p className="mt-5 rounded-lg border border-border bg-background p-4 text-sm text-muted-foreground">
          리뷰를 작성하려면{" "}
          <Link
            href={`/login?redirect=${encodeURIComponent(`/products/${productId}?tab=reviews`)}`}
            className="font-semibold text-foreground underline"
          >
            로그인
          </Link>
          해 주세요.
        </p>
      ) : null}

      <div className="mt-6 flex flex-col gap-3">
        {isLoading ? (
          <EmptyCommunityState>리뷰를 불러오고 있습니다.</EmptyCommunityState>
        ) : loadError ? (
          <LoadError title="리뷰를 불러오지 못했습니다." error={loadError} onRetry={loadReviews} />
        ) : reviews?.content.length ? (
          reviews.content.map((review) => {
            const isOwner = review.nickname === nickname

            return (
              <article key={review.id} className="rounded-lg border border-neutral-200 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <div className="size-9 shrink-0 overflow-hidden rounded-full bg-neutral-100">
                        <PublicReviewPhoto url={review.authorAvatarUrl} alt="" avatar />
                      </div>
                      <p className="font-semibold">{review.nickname}</p>
                    </div>
                    <div
                      className="mt-1 flex items-center gap-1"
                      role="img"
                      aria-label={`평점 ${review.rating}점`}
                    >
                      {Array.from({ length: 5 }, (_, index) => (
                        <Star
                          key={index}
                          className={cn(
                            "size-4",
                            index < review.rating
                              ? "fill-amber-400 text-amber-400"
                              : "text-neutral-300"
                          )}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <time className="text-xs text-neutral-500">{formatDate(review.createdAt)}</time>
                    {isOwner && (
                      <>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label="리뷰 수정"
                          disabled={isSubmitting}
                          onClick={() => void startEditing(review)}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label="리뷰 삭제"
                          disabled={isSubmitting}
                          onClick={() => void handleDelete(review.id)}
                        >
                          <Trash2 />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
                <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-neutral-700">{review.content}</p>
                {Boolean(review.images?.length) && (() => {
                  const galleryImages: LightboxImageItem[] = []
                  const indexByImageId = new Map<number, number>()
                  for (const [imgIdx, image] of (review.images ?? []).entries()) {
                    const resolved = resolveReviewPhotoUrl(image.url)
                    if (resolved) {
                      indexByImageId.set(image.id, galleryImages.length)
                      galleryImages.push({
                        id: image.id,
                        src: resolved,
                        alt: `${review.nickname}님의 리뷰 첨부 사진 ${imgIdx + 1}`,
                      })
                    }
                  }

                  return (
                    <ul className="mt-4 grid max-w-xl grid-cols-2 gap-2 sm:grid-cols-3" aria-label="첨부 사진">
                      {review.images?.map((image, index) => {
                        const galleryIndex = indexByImageId.get(image.id)
                        return (
                          <li key={image.id} className="aspect-square overflow-hidden rounded-md bg-muted">
                            {galleryIndex !== undefined ? (
                              <button
                                type="button"
                                className="block size-full cursor-zoom-in overflow-hidden rounded-md transition-opacity hover:opacity-90"
                                aria-label={`리뷰 첨부 사진 ${index + 1} 크게 보기`}
                                onClick={() =>
                                  setLightboxState({
                                    images: galleryImages,
                                    index: galleryIndex,
                                  })
                                }
                              >
                                <PublicReviewPhoto url={image.url} alt={`리뷰 첨부 사진 ${index + 1}`} />
                              </button>
                            ) : (
                              <PublicReviewPhoto url={image.url} alt={`리뷰 첨부 사진 ${index + 1}`} />
                            )}
                          </li>
                        )
                      })}
                    </ul>
                  )
                })()}
              </article>
            )
          })
        ) : (
          <EmptyCommunityState>첫 번째 구매 후기를 남겨보세요.</EmptyCommunityState>
        )}
      </div>

      <Pagination
        page={page}
        totalPages={reviews?.totalPages ?? query.previousData?.totalPages ?? 0}
        isLoading={isLoading}
        failed={Boolean(loadError)}
        disabled={isSubmitting}
        onPageChange={updateReviewPage}
      />

      <ReviewPhotoLightbox
        state={lightboxState}
        onChangeIndex={(nextIndex) =>
          setLightboxState((current) =>
            current ? { ...current, index: nextIndex } : null
          )
        }
        onClose={() => setLightboxState(null)}
      />
    </section>
  )
}

async function findReviewForEditing(productId: number, reviewId: number, initialPage: number, signal: AbortSignal) {
  const load = (page: number) => getProductReviews(productId, { page, size: REVIEW_PAGE_SIZE, sort: REVIEW_SORT }, signal)
  const original = await load(initialPage)
  const match = original.content.find((review) => review.id === reviewId)
  if (match) return { review: match, page: initialPage }

  // 새 리뷰가 추가되면 편집 대상이 다른 페이지로 밀릴 수 있다.
  for (let page = 0; page < original.totalPages; page += 1) {
    if (page === initialPage) continue
    const result = await load(page)
    const review = result.content.find((item) => item.id === reviewId)
    if (review) return { review, page }
  }
  return null
}

function PublicReviewPhoto({ url, alt, avatar = false }: { url?: string | null; alt: string; avatar?: boolean }) {
  const src = resolveReviewPhotoUrl(url)
  return <ReviewPhotoImage key={src} src={src} alt={alt} avatar={avatar} />
}

function ReviewPhotoImage({ src, alt, avatar }: { src: string | null; alt: string; avatar: boolean }) {
  const [failed, setFailed] = useState(false)
  if (!src || failed) {
    return avatar ? (
      <span className="grid size-full place-items-center" aria-hidden="true">
        <UserRound className="size-5 text-neutral-500" />
      </span>
    ) : (
      <span className="flex size-full flex-col items-center justify-center gap-1 p-2 text-center text-xs text-neutral-600">
        <ImageOff className="size-5" aria-hidden="true" />
        사진을 불러오지 못했습니다.
      </span>
    )
  }
  return (
    <Image src={src} alt={alt} unoptimized loading="lazy" width={avatar ? 36 : 256}
      height={avatar ? 36 : 256} className="size-full object-cover" onError={() => setFailed(true)} />
  )
}

export function ProductQnas({ productId, initialPage = 0 }: ProductCommunityProps) {
  const router = useRouter()
  const pathname = usePathname()
  const session = useSessionState()
  const nickname = session.status === "authenticated" ? session.member?.nickname ?? null : null
  const [page, setPage] = useState(initialPage)
  const [title, setTitle] = useState("")
  const [question, setQuestion] = useState("")
  const [editingId, setEditingId] = useState<number | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [savedDraft, setSavedDraft] = useState({ title: "", question: "" })
  const guard = useUnsavedChanges(`qna:${productId}`, "상품 문의", !sameFormValues({ title, question }, savedDraft), isSubmitting)

  const updateQnaPage = useCallback(
    (nextPage: number) => {
      setPage(nextPage)
      syncCommunityPageParam(router, pathname, "qnaPage", nextPage)
    },
    [pathname, router]
  )

  const query = useRemoteQuery(
    `qnas:${productId}:${page}`,
    useCallback(() => getProductQnas(productId, { page, size: 10, sort: "createdAt,desc" }), [page, productId])
  )
  const { data: qnas, error: loadError, isLoading, reload: loadQnas } = query

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSubmitting) return

    if (!nickname) {
      setMessage("로그인 후 상품 문의를 작성할 수 있습니다.")
      return
    }

    const payload = { title: title.trim(), question: question.trim() }

    if (!payload.title || !payload.question) {
      setMessage("문의 제목과 내용을 모두 입력해 주세요.")
      return
    }

    setIsSubmitting(true)
    setMessage(null)

    try {
      if (editingId) {
        await updateQna(editingId, payload)
        setMessage("상품 문의를 수정했습니다.")
      } else {
        await createQna(productId, payload)
        setMessage("상품 문의를 등록했습니다.")
      }

      resetQnaForm()
      loadQnas()
    } catch (error) {
      setMessage(getCommunityErrorMessage(error, "상품 문의 요청을 처리하지 못했습니다."))
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleDelete(qnaId: number) {
    if (isSubmitting) return
    if (!(await confirmAction({
      title: "상품 문의 삭제",
      description: `“${qnas?.content.find((qna) => qna.id === qnaId)?.title ?? "선택한 문의"}” 문의를 삭제합니다. 삭제한 내용은 복구할 수 없습니다.${editingId === qnaId ? " 현재 편집 중인 내용도 함께 버립니다." : ""}`,
      confirmLabel: "상품 문의 삭제",
    }))) return
    setIsSubmitting(true)
    setMessage(null)

    try {
      await deleteQna(qnaId)
      if (editingId === qnaId) resetQnaForm()
      setMessage("상품 문의를 삭제했습니다.")
      loadQnas()
    } catch (error) {
      setMessage(getCommunityErrorMessage(error, "상품 문의를 삭제하지 못했습니다."))
    } finally {
      setIsSubmitting(false)
    }
  }

  function resetQnaForm() {
    setEditingId(null)
    setTitle("")
    setQuestion("")
    setSavedDraft({ title: "", question: "" })
  }

  return (
    <section>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-bold">상품 Q&A</h2>
          <p className="mt-1 text-sm text-neutral-500">상품과 배송에 대해 궁금한 내용을 남겨주세요.</p>
        </div>
        <span className="text-sm font-medium text-muted-foreground tabular-nums">{qnas ? `총 ${qnas.totalElements.toLocaleString()}개` : "개수 확인 전"}</span>
      </div>

      {message && (
        <p className="mt-5 rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-sm font-medium" role="status">
          {message}
        </p>
      )}

      {session.status === "checking" ? (
        <p className="mt-5 text-sm text-neutral-500">로그인 상태를 확인하고 있습니다.</p>
      ) : session.status === "error" ? (
        <LoadError title="로그인 상태를 확인하지 못했습니다." error={null} onRetry={() => void session.refreshSession()} />
      ) : (nickname) && !isLoading && !loadError ? (
        <form className="mt-5 rounded-lg border border-neutral-200 bg-neutral-50 p-4" onSubmit={handleSubmit}>
          <label>
            <span className="mb-2 block text-sm font-semibold">문의 제목</span>
            <input
              name="qnaTitle"
              value={title}
              maxLength={200}
              required
              className={inputClassName}
              placeholder="문의 제목을 입력하세요."
              disabled={isSubmitting}
              onChange={(event) => setTitle(event.currentTarget.value)}
            />
          </label>
          <label className="mt-4 block">
            <span className="mb-2 block text-sm font-semibold">문의 내용</span>
            <textarea
              name="qnaQuestion"
              value={question}
              maxLength={2000}
              required
              className={textareaClassName}
              placeholder="상품에 대해 궁금한 내용을 입력하세요."
              disabled={isSubmitting}
              onChange={(event) => setQuestion(event.currentTarget.value)}
            />
          </label>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="submit" disabled={isSubmitting}>
              <MessageCircle data-icon="inline-start" />
              {isSubmitting ? "저장 중…" : editingId ? "수정 완료" : "문의 등록"}
            </Button>
            {editingId && (
              <Button type="button" variant="outline" disabled={isSubmitting} onClick={async () => { if (await guard.confirmDiscard()) resetQnaForm() }}>취소</Button>
            )}
          </div>
        </form>
      ) : !nickname ? (
        <p className="mt-5 rounded-lg border border-border bg-background p-4 text-sm text-muted-foreground">
          문의를 작성하려면{" "}
          <Link
            href={`/login?redirect=${encodeURIComponent(`/products/${productId}?tab=qna`)}`}
            className="font-semibold text-foreground underline"
          >
            로그인
          </Link>
          해 주세요.
        </p>
      ) : null}

      <div className="mt-6 flex flex-col gap-3">
        {isLoading ? (
          <EmptyCommunityState>상품 문의를 불러오고 있습니다.</EmptyCommunityState>
        ) : loadError ? (
          <LoadError title="상품 문의를 불러오지 못했습니다." error={loadError} onRetry={loadQnas} />
        ) : qnas?.content.length ? (
          qnas.content.map((qna) => {
            const canEdit = qna.nickname === nickname && qna.status === "WAITING"

            return (
              <article key={qna.id} className="rounded-lg border border-neutral-200 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={cn(
                        "rounded-full px-2.5 py-1 text-xs font-medium",
                        qna.status === "ANSWERED"
                          ? "bg-primary text-primary-foreground"
                          : "bg-neutral-100 text-neutral-600"
                      )}>
                        {qna.status === "ANSWERED" ? "답변 완료" : "답변 대기"}
                      </span>
                      <h3 className="font-bold">{qna.title}</h3>
                    </div>
                    <p className="mt-2 text-xs text-neutral-500">
                      {qna.nickname} · {formatDate(qna.createdAt)}
                    </p>
                  </div>
                  {canEdit && (
                    <div className="flex gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label="문의 수정"
                        disabled={isSubmitting}
                        onClick={async () => {
                          if (editingId === qna.id || !(await guard.confirmDiscard())) return
                          setEditingId(qna.id)
                          setTitle(qna.title)
                          setQuestion(qna.question)
                          setSavedDraft({ title: qna.title, question: qna.question })
                        }}
                      >
                        <Pencil />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label="문의 삭제"
                        disabled={isSubmitting}
                        onClick={() => void handleDelete(qna.id)}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  )}
                </div>
                <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-neutral-700">{qna.question}</p>
                {qna.answer && (
                  <div className="mt-4 rounded-lg bg-neutral-100 p-4">
                    <p className="text-sm font-semibold">CoffeeProd 답변</p>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-neutral-700">{qna.answer}</p>
                    <p className="mt-2 text-xs text-neutral-500">
                      {qna.answererNickname ?? "관리자"}
                      {qna.answeredAt ? ` · ${formatDate(qna.answeredAt)}` : ""}
                    </p>
                  </div>
                )}
              </article>
            )
          })
        ) : (
          <EmptyCommunityState>등록된 상품 문의가 없습니다.</EmptyCommunityState>
        )}
      </div>

      <Pagination page={page} totalPages={qnas?.totalPages ?? query.previousData?.totalPages ?? 0} isLoading={isLoading} failed={Boolean(loadError)} disabled={isSubmitting} onPageChange={updateQnaPage} />
    </section>
  )
}

function Pagination({
  page,
  totalPages,
  onPageChange,
  isLoading,
  failed,
  disabled,
}: {
  page: number
  totalPages: number
  isLoading: boolean
  failed: boolean
  disabled: boolean
  onPageChange: (page: number) => void
}) {
  if (totalPages <= 1) {
    return null
  }

  return (
    <div className="mt-6 flex items-center justify-center gap-3">
      <Button type="button" variant="outline" size="sm" disabled={disabled || page <= 0} onClick={() => onPageChange(page - 1)}>
        이전
      </Button>
      <span className="text-sm text-muted-foreground tabular-nums">{isLoading ? "조회 중…" : failed ? `${page + 1}페이지 조회 실패` : `${page + 1} / ${totalPages}`}</span>
      <Button type="button" variant="outline" size="sm" disabled={disabled || page + 1 >= totalPages} onClick={() => onPageChange(page + 1)}>
        다음
      </Button>
    </div>
  )
}

function EmptyCommunityState({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-neutral-300 p-8 text-center text-sm text-neutral-500">
      {children}
    </div>
  )
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value))
}

function getCommunityErrorMessage(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback
}

function syncCommunityPageParam(
  router: ReturnType<typeof useRouter>,
  pathname: string,
  paramKey: "reviewPage" | "qnaPage",
  nextPage: number
) {
  if (typeof window === "undefined") return
  const params = new URLSearchParams(window.location.search)
  const serialized = formatPageParam(nextPage)
  if (serialized) {
    params.set(paramKey, serialized)
  } else {
    params.delete(paramKey)
  }
  const query = params.toString()
  const hash = window.location.hash
  router.replace(query ? `${pathname}?${query}${hash}` : `${pathname}${hash}`, {
    scroll: false,
  })
}

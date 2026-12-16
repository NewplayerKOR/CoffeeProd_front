"use client"

import Image from "next/image"
import { ArrowLeft, ArrowRight, X } from "lucide-react"
import { type KeyboardEvent, useEffect, useId, useRef } from "react"

import { Button } from "@/components/ui/button"

export type LightboxImageItem = {
  id: number
  src: string
  alt: string
}

export type ReviewPhotoLightboxState = {
  images: LightboxImageItem[]
  index: number
} | null

type ReviewPhotoLightboxProps = {
  state: ReviewPhotoLightboxState
  onChangeIndex: (nextIndex: number) => void
  onClose: () => void
}

export function ReviewPhotoLightbox({
  state,
  onChangeIndex,
  onClose,
}: ReviewPhotoLightboxProps) {
  const titleId = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const isOpen = Boolean(state && state.images.length > 0)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal()
      }
    } else if (dialog.open) {
      dialog.close()
    }
  }, [isOpen])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || "closedBy" in HTMLDialogElement.prototype) return

    // closedby="any" 미지원 브라우저(Safari 등)용 바깥 포인터 클릭 닫기 fallback
    let pressedOutside = false
    const isOutside = (event: PointerEvent) => {
      const rect = dialog.getBoundingClientRect()
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      )
    }

    const handlePointerDown = (event: PointerEvent) => {
      pressedOutside = isOutside(event)
    }
    const handlePointerUp = (event: PointerEvent) => {
      if (pressedOutside && isOutside(event)) {
        dialog.close()
      }
      pressedOutside = false
    }

    dialog.addEventListener("pointerdown", handlePointerDown)
    dialog.addEventListener("pointerup", handlePointerUp)
    return () => {
      dialog.removeEventListener("pointerdown", handlePointerDown)
      dialog.removeEventListener("pointerup", handlePointerUp)
    }
  }, [])

  const currentImage =
    state && state.images.length > 0
      ? state.images[state.index] ?? state.images[0]
      : null
  const imageCount = state?.images.length ?? 0

  function moveBy(delta: -1 | 1) {
    if (!state || imageCount <= 1) return
    const nextIndex = (state.index + delta + imageCount) % imageCount
    onChangeIndex(nextIndex)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    if (imageCount <= 1) return
    if (event.key === "ArrowLeft") {
      event.preventDefault()
      moveBy(-1)
    } else if (event.key === "ArrowRight") {
      event.preventDefault()
      moveBy(1)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: "any" } as Record<string, string>)}
      aria-labelledby={titleId}
      className="review-lightbox-dialog"
      onKeyDown={handleKeyDown}
      onClose={(event) => {
        event.currentTarget.returnValue = ""
        onClose()
      }}
    >
      {currentImage && state ? (
        <>
          <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
            <h1
              id={titleId}
              className="text-sm font-semibold text-foreground tabular-nums"
            >
              리뷰 사진 크게 보기 ({state.index + 1} / {imageCount})
            </h1>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              autoFocus
              aria-label="사진 닫기"
              onClick={() => dialogRef.current?.close()}
            >
              <X />
            </Button>
          </header>

          <div className="relative flex min-h-0 flex-1 items-center justify-center bg-background p-4 sm:p-6">
            <Image
              key={currentImage.src}
              src={currentImage.src}
              alt={currentImage.alt}
              unoptimized
              width={1200}
              height={900}
              className="max-h-[70dvh] w-auto max-w-full rounded-md object-contain"
            />
          </div>

          {imageCount > 1 && (
            <footer className="flex items-center justify-between gap-3 border-t border-border px-4 py-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label="이전 사진"
                onClick={() => moveBy(-1)}
              >
                <ArrowLeft data-icon="inline-start" />
                이전 사진
              </Button>
              <span className="text-xs text-muted-foreground tabular-nums">
                {state.index + 1} / {imageCount}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label="다음 사진"
                onClick={() => moveBy(1)}
              >
                다음 사진
                <ArrowRight data-icon="inline-end" />
              </Button>
            </footer>
          )}
        </>
      ) : (
        <h1 id={titleId} className="sr-only">
          리뷰 사진 크게 보기
        </h1>
      )}
    </dialog>
  )
}

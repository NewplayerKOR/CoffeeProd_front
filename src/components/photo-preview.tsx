"use client"

import { useCallback } from "react"

export function PhotoPreview({ photo, alt, className, onError }: {
  photo: Blob
  alt: string
  className: string
  onError?: () => void
}) {
  const attach = useCallback((image: HTMLImageElement | null) => {
    if (!image) return
    const url = URL.createObjectURL(photo)
    image.src = url
    return () => URL.revokeObjectURL(url)
  }, [photo])

  // 객체 URL은 미리보기 요소의 수명에 맞춰 해제한다.
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={attach} alt={alt} className={className} onError={onError} />
}

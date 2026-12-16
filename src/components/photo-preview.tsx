"use client"

import { useCallback } from "react"

export function PhotoPreview({
  photo,
  alt,
  className,
  width = 160,
  height = 160,
  onError,
}: {
  photo: Blob
  alt: string
  className: string
  width?: number
  height?: number
  onError?: () => void
}) {
  const attach = useCallback((image: HTMLImageElement | null) => {
    if (!image) return
    const url = URL.createObjectURL(photo)
    image.src = url
    return () => URL.revokeObjectURL(url)
  }, [photo])

  // 객체 URL은 미리보기 요소의 수명에 맞춰 해제한다.
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={attach}
      alt={alt}
      width={width}
      height={height}
      className={className}
      onError={onError}
    />
  )
}

import { API_BASE_URL, apiRequest, type QueryParams } from "./client"
import type { PageResponse } from "./types"

export type ReviewImage = { id: number; url: string }

export type Review = {
  id: number
  nickname: string
  rating: number
  content: string
  createdAt: string
  authorAvatarUrl?: string | null
  images?: ReviewImage[]
}

export type ReviewRequest = {
  rating: number
  content: string
}

type ReviewWriteOptions = {
  files?: readonly File[]
  removedImageIds?: readonly number[]
  signal?: AbortSignal
}

export type ReviewListParams = {
  page?: number
  size?: number
  sort?: string
}

export function getProductReviews(
  productId: number | string,
  params: ReviewListParams = {},
  signal?: AbortSignal
) {
  return apiRequest<PageResponse<Review>>(
    `/api/v1/products/${encodeURIComponent(productId)}/reviews`,
    {
      auth: false,
      query: params as QueryParams,
      signal,
    }
  )
}

export function createReview(
  productId: number | string,
  payload: ReviewRequest,
  options: Omit<ReviewWriteOptions, "removedImageIds"> = {}
) {
  return apiRequest<Review>(
    `/api/v1/products/${encodeURIComponent(productId)}/reviews`,
    {
      method: "POST",
      body: reviewBody(payload, options),
      signal: options.signal,
    }
  )
}

export function updateReview(
  reviewId: number | string,
  payload: ReviewRequest,
  options: ReviewWriteOptions = {}
) {
  return apiRequest<Review>(`/api/v1/reviews/${encodeURIComponent(reviewId)}`, {
    method: "PUT",
    body: reviewBody(payload, options),
    signal: options.signal,
  })
}

export function deleteReview(reviewId: number | string, signal?: AbortSignal) {
  return apiRequest<null>(`/api/v1/reviews/${encodeURIComponent(reviewId)}`, {
    method: "DELETE",
    signal,
  })
}

function reviewBody(payload: ReviewRequest, { files = [], removedImageIds = [] }: ReviewWriteOptions) {
  if (!files.length && !removedImageIds.length) return payload

  const review = removedImageIds.length ? { ...payload, removedImageIds } : payload
  const form = new FormData()
  form.append("review", new Blob([JSON.stringify(review)], { type: "application/json" }))
  for (const file of files) form.append("images", file)
  return form
}

export function resolveReviewPhotoUrl(value?: string | null) {
  if (!value) return null
  if (/^\/api\/v1\/reviews\/\d+\/images\/\d+$/.test(value)) {
    return new URL(value, API_BASE_URL).href
  }
  try {
    const url = new URL(value)
    return url.protocol === "https:" ? url.href : null
  } catch {
    return null
  }
}

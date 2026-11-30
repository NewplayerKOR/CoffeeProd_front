import {
  clearStoredAuthTokens,
  getStoredAccessToken,
  getStoredRefreshToken,
  setStoredAuthTokens,
  type AuthTokens,
} from "./auth-token-storage"
import {
  ApiError,
  type ApiErrorKind,
  type CommonResponse,
  type ValidationError,
} from "./types"

const DEFAULT_API_BASE_URL = "http://localhost:8080"

export const API_BASE_URL = normalizeBaseUrl(
  process.env.NEXT_PUBLIC_API_BASE_URL ?? DEFAULT_API_BASE_URL
)

export const AUTH_EXPIRED_EVENT = "coffeeprod:auth-expired"

export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | Array<string | number | boolean>

export type QueryParams = Record<string, QueryValue>

export type ApiRequestOptions = Omit<RequestInit, "body"> & {
  body?: unknown
  query?: QueryParams
  auth?: boolean
  retryOnUnauthorized?: boolean
  next?: {
    revalidate?: number | false
    tags?: string[]
  }
}

export type ApiCacheOptions = Pick<ApiRequestOptions, "cache" | "next">

type ReadResponse<T> = (response: Response) => Promise<T>

const pendingTokenRefreshes = new Map<string, Promise<AuthTokens | null>>()
let latestTokenRefresh: { previous: AuthTokens; next: AuthTokens } | null = null

function matchesStoredTokens(tokens: { accessToken: string | null; refreshToken: string | null }) {
  return tokens.accessToken === getStoredAccessToken() && tokens.refreshToken === getStoredRefreshToken()
}

export function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  return requestWithRecovery(path, options, readEnvelope<T>)
}

export function apiJpegRequest(path: string, options: ApiRequestOptions = {}) {
  return requestWithRecovery(path, options, readJpeg)
}

async function requestWithRecovery<T>(
  path: string,
  options: ApiRequestOptions,
  readResponse: ReadResponse<T>
): Promise<T> {
  const original = {
    accessToken: options.auth !== false ? getStoredAccessToken() : null,
    refreshToken: options.auth !== false ? getStoredRefreshToken() : null,
  }

  try {
    return await requestOnce(path, options, readResponse)
  } catch (error) {
    if (!(error instanceof ApiError) || error.kind !== "UNAUTHORIZED" ||
      options.auth === false || options.retryOnUnauthorized === false || options.signal?.aborted) {
      throw error
    }

    let refreshed: AuthTokens | null = null
    if (matchesStoredTokens(original)) {
      if (original.accessToken && original.refreshToken) {
        refreshed = await refreshAccessToken({
          accessToken: original.accessToken,
          refreshToken: original.refreshToken,
        })
      }
    } else if (latestTokenRefresh &&
      latestTokenRefresh.previous.accessToken === original.accessToken &&
      latestTokenRefresh.previous.refreshToken === original.refreshToken &&
      matchesStoredTokens(latestTokenRefresh.next)) {
      refreshed = latestTokenRefresh.next
    }

    if (!refreshed) {
      if (matchesStoredTokens(original)) notifyAuthExpired()
      throw error
    }
    if (options.signal?.aborted || !matchesStoredTokens(refreshed)) throw error

    try {
      return await requestOnce(path, options, readResponse)
    } catch (retryError) {
      if (retryError instanceof ApiError && retryError.kind === "UNAUTHORIZED" &&
        matchesStoredTokens(refreshed)) {
        notifyAuthExpired()
      }
      throw retryError
    }
  }
}

async function requestOnce<T>(
  path: string,
  options: ApiRequestOptions,
  readResponse: ReadResponse<T>
): Promise<T> {
  const { auth = true, body, headers, query, ...fetchOptions } = options
  const url = buildUrl(path, query)
  const requestHeaders = new Headers(headers)
  const requestBody = serializeBody(body, requestHeaders)
  const accessToken = auth ? getStoredAccessToken() : null

  if (accessToken) {
    requestHeaders.set("Authorization", `Bearer ${accessToken}`)
  }

  const requestInit: RequestInit = {
    ...fetchOptions,
    headers: requestHeaders,
  }

  if (requestBody !== undefined) {
    requestInit.body = requestBody
  }

  let response: Response

  try {
    response = await fetch(url, requestInit)
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new ApiError({
        kind: "NETWORK_ERROR",
        message: "요청이 취소되었습니다.",
        httpStatus: 0,
      })
    }

    throw new ApiError({
      kind: "NETWORK_ERROR",
      message: "연결이 원활하지 않습니다. 잠시 후 다시 시도해 주세요.",
      httpStatus: 0,
    })
  }

  return readResponse(response)
}

async function readEnvelope<T>(response: Response): Promise<T> {
  const envelope = await readCommonResponse<T>(response)
  const effectiveStatus = envelope.status || response.status

  if (!response.ok || effectiveStatus >= 400) {
    throw new ApiError({
      kind: resolveErrorKind(response.status, effectiveStatus, envelope.errors),
      message: envelope.message || "요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.",
      httpStatus: response.status,
      bodyStatus: envelope.status,
      errors: envelope.errors,
      data: envelope.data,
    })
  }

  return envelope.data
}

async function readJpeg(response: Response) {
  if (!response.ok) {
    try {
      await readEnvelope<never>(response)
    } catch (error) {
      if (!(error instanceof ApiError) || error.kind !== "PROTOCOL_ERROR") throw error
    }
    throw new ApiError({
      kind: resolveErrorKind(response.status, response.status, null),
      message: "프로필 사진을 불러오지 못했습니다.",
      httpStatus: response.status,
    })
  }
  if (response.headers.get("Content-Type")?.split(";")[0]?.trim().toLowerCase() !== "image/jpeg") {
    throw new ApiError({
      kind: "PROTOCOL_ERROR",
      message: "프로필 사진 응답 형식이 올바르지 않습니다.",
      httpStatus: response.status,
    })
  }
  return response.blob()
}

function refreshAccessToken(previous: AuthTokens) {
  const { refreshToken } = previous
  const pending = pendingTokenRefreshes.get(refreshToken)
  if (pending) return pending

  const reissue = reissueAuthTokens(previous).finally(() => {
    pendingTokenRefreshes.delete(refreshToken)
  })
  pendingTokenRefreshes.set(refreshToken, reissue)
  return reissue
}

async function reissueAuthTokens(previous: AuthTokens) {
  try {
    const tokens = await requestOnce("/api/v1/auth/reissue", {
      method: "POST",
      auth: false,
      body: { refreshToken: previous.refreshToken },
    }, readEnvelope<AuthTokens>)

    // 요청이 끝나기 전에 로그아웃하거나 다른 계정으로 로그인할 수 있다.
    if (!matchesStoredTokens(previous)) return null
    latestTokenRefresh = { previous, next: tokens }
    setStoredAuthTokens(tokens, { reissued: true })
    return tokens
  } catch (error) {
    if (error instanceof ApiError && error.kind === "UNAUTHORIZED") return null
    throw error
  }
}

function notifyAuthExpired() {
  latestTokenRefresh = null
  clearStoredAuthTokens()

  if (typeof window === "undefined") {
    return
  }

  window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT))
}

async function readCommonResponse<T>(
  response: Response
): Promise<CommonResponse<T>> {
  const payload = await readJson(response)

  if (!isCommonResponse<T>(payload)) {
    throw new ApiError({
      kind: "PROTOCOL_ERROR",
      message: "정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.",
      httpStatus: response.status,
      data: payload,
    })
  }

  return payload
}

async function readJson(response: Response) {
  if (response.status === 204) {
    return null
  }

  const text = await response.text()

  if (!text) {
    return null
  }

  try {
    return JSON.parse(text) as unknown
  } catch {
    return null
  }
}

function isCommonResponse<T>(value: unknown): value is CommonResponse<T> {
  if (!value || typeof value !== "object") {
    return false
  }

  const candidate = value as Partial<CommonResponse<T>>

  return (
    typeof candidate.status === "number" &&
    typeof candidate.message === "string" &&
    "data" in candidate &&
    ("errors" in candidate
      ? candidate.errors === null || Array.isArray(candidate.errors)
      : true)
  )
}

function resolveErrorKind(
  httpStatus: number,
  bodyStatus: number,
  errors: ValidationError[] | null
): ApiErrorKind {
  if (httpStatus === 401 || bodyStatus === 401) {
    return "UNAUTHORIZED"
  }

  if (httpStatus === 403 || bodyStatus === 403) {
    return "FORBIDDEN"
  }

  if (errors?.length) {
    return "VALIDATION_ERROR"
  }

  return "HTTP_ERROR"
}

function buildUrl(path: string, query?: QueryParams) {
  const url = new URL(path, API_BASE_URL)

  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === null || value === undefined || value === "") {
      continue
    }

    if (Array.isArray(value)) {
      for (const item of value) {
        url.searchParams.append(key, String(item))
      }

      continue
    }

    url.searchParams.set(key, String(value))
  }

  return url
}

function serializeBody(body: unknown, headers: Headers) {
  if (body === undefined) {
    return undefined
  }

  if (isBodyInit(body)) {
    return body
  }

  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json")
  }

  return JSON.stringify(body)
}

function isBodyInit(body: unknown): body is BodyInit {
  return (
    typeof body === "string" ||
    body instanceof Blob ||
    body instanceof ArrayBuffer ||
    body instanceof URLSearchParams ||
    body instanceof FormData ||
    ArrayBuffer.isView(body)
  )
}

function normalizeBaseUrl(baseUrl: string) {
  return baseUrl.replace(/\/+$/, "")
}

import { apiRequest } from "./client"
import type { AuthTokens } from "./auth-token-storage"

export type MemberGrade = "BRONZE" | "SILVER" | "GOLD"
export type MemberStatus = "ACTIVE" | "SUSPENDED" | "WITHDRAWN"
export type MemberRole = "USER" | "ADMIN"

export type Member = {
  hasLocalPassword: boolean
  hasProfileImage?: boolean
  id: number
  email: string
  name: string
  nickname: string
  grade: MemberGrade
  mileage: number
  status: MemberStatus
  role?: MemberRole
}

export type SignupRequest = {
  email: string
  password: string
  name: string
  nickname: string
  transactionId: string
  grant: string
}

export type LoginRequest = {
  email: string
  password: string
}

export type SignupEmailVerification =
  | { available: true; grant: string }
  | { available: false }

export function signup(payload: SignupRequest, signal?: AbortSignal) {
  return apiRequest<Member>("/api/v1/auth/signup", {
    method: "POST",
    auth: false,
    body: payload,
    signal,
  })
}

export function sendSignupEmail(
  payload: { email: string; transactionId?: string },
  signal?: AbortSignal
) {
  return apiRequest<{ transactionId: string }>("/api/v1/auth/signup/email/send", {
    method: "POST",
    auth: false,
    body: payload,
    signal,
  })
}

export function verifySignupEmail(
  payload: { email: string; transactionId: string; code: string },
  signal?: AbortSignal
) {
  return apiRequest<SignupEmailVerification>("/api/v1/auth/signup/email/verify", {
    method: "POST",
    auth: false,
    body: payload,
    signal,
  })
}

export function login(payload: LoginRequest) {
  return apiRequest<AuthTokens>("/api/v1/auth/login", {
    method: "POST",
    auth: false,
    body: payload,
  })
}

export function logout() {
  return apiRequest<null>("/api/v1/auth/logout", {
    method: "POST",
  })
}

export function getMe(signal?: AbortSignal) {
  return apiRequest<Member>("/api/v1/members/me", { signal })
}

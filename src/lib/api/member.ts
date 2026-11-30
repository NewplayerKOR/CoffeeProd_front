import type { Member } from "./auth"
import { apiJpegRequest, apiRequest } from "./client"

export type UpdateMemberProfileRequest = {
  nickname: string
}

export type ChangePasswordRequest = {
  currentPassword: string
  newPassword: string
}

export type WithdrawMemberRequest = {
  currentPassword: string
}

export function updateMemberProfile(payload: UpdateMemberProfileRequest, signal?: AbortSignal) {
  return apiRequest<Member>("/api/v1/members/me", {
    method: "PATCH",
    body: payload,
    signal,
  })
}

export function changeMemberPassword(payload: ChangePasswordRequest) {
  return apiRequest<null>("/api/v1/members/me/password", {
    method: "PATCH",
    body: payload,
  })
}

export function withdrawMember(payload: WithdrawMemberRequest) {
  return apiRequest<null>("/api/v1/members/me", {
    method: "DELETE",
    body: payload,
  })
}

const PROFILE_IMAGE_PATH = "/api/v1/members/me/profile-image"

export function getProfileImage(signal: AbortSignal) {
  return apiJpegRequest(PROFILE_IMAGE_PATH, {
    headers: { Accept: "image/jpeg" },
    cache: "no-store",
    signal,
  })
}

export function putProfileImage(file: File, signal: AbortSignal) {
  const body = new FormData()
  body.append("file", file)
  return apiRequest<{ hasProfileImage: boolean }>(PROFILE_IMAGE_PATH, {
    method: "PUT",
    body,
    signal,
  })
}

export function deleteProfileImage(signal: AbortSignal) {
  return apiRequest<{ hasProfileImage: boolean }>(PROFILE_IMAGE_PATH, {
    method: "DELETE",
    signal,
  })
}

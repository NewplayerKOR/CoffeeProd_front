"use client"

import Link from "next/link"
import { UserRound } from "lucide-react"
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

import { confirmAction } from "@/components/confirm-action"
import { PhotoFileInput } from "@/components/photo-file-input"
import { PhotoPreview } from "@/components/photo-preview"
import { Button } from "@/components/ui/button"
import { AUTH_TOKENS_CHANGED_EVENT, AUTH_TOKENS_STORAGE_KEY } from "@/lib/api/auth-token-storage"
import { deleteProfileImage, getProfileImage, putProfileImage } from "@/lib/api/member"
import { ApiError } from "@/lib/api/types"
import { getPhotoFileError } from "@/lib/photo-upload"

type PhotoNotice = { text: string; error?: boolean; login?: boolean }

export function ProfileImageSettings({
  initialHasImage,
  header,
  summary,
}: {
  initialHasImage: boolean
  header?: ReactNode
  summary?: ReactNode
}) {
  const id = useId()
  const [hasImage, setHasImage] = useState(initialHasImage)
  const [storedPhoto, setStoredPhoto] = useState<Blob | null>(null)
  const [selectedPhoto, setSelectedPhoto] = useState<File | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [notice, setNotice] = useState<PhotoNotice | null>(null)
  const [isLoading, setIsLoading] = useState(initialHasImage)
  const [readFailed, setReadFailed] = useState(false)
  const [operation, setOperation] = useState<"save" | "delete" | null>(null)
  const lifetime = useRef<AbortController | null>(null)
  const readOnMount = useRef(initialHasImage)
  const busy = useRef<AbortSignal | null>(null)
  const input = useRef<HTMLInputElement>(null)

  const readStoredPhoto = useCallback(async (signal: AbortSignal) => {
    if (signal.aborted || busy.current === signal) return
    busy.current = signal
    setIsLoading(true)
    setReadFailed(false)
    try {
      const photo = await getProfileImage(signal)
      if (signal.aborted) return
      setStoredPhoto(photo)
      setHasImage(true)
    } catch (error) {
      if (signal.aborted) return
      setStoredPhoto(null)
      if (error instanceof ApiError && error.httpStatus === 404) {
        setHasImage(false)
      } else {
        setReadFailed(true)
        setNotice(photoError(error, "프로필 사진을 불러오지 못했습니다."))
      }
    } finally {
      if (busy.current === signal) busy.current = null
      if (!signal.aborted) setIsLoading(false)
    }
  }, [])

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
    const initialRead = readOnMount.current
      ? window.setTimeout(() => void readStoredPhoto(controller.signal), 0)
      : undefined

    return () => {
      window.clearTimeout(initialRead)
      controller.abort()
      window.removeEventListener(AUTH_TOKENS_CHANGED_EVENT, onTokensChanged)
      window.removeEventListener("storage", onStorage)
    }
  }, [readStoredPhoto])

  function handleSelection(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ""
    if (!file) return
    const error = getPhotoFileError(file)
    setFileError(error)
    if (error) return
    setSelectedPhoto(file)
    setNotice(null)
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const signal = lifetime.current?.signal
    if (!selectedPhoto || !signal || signal.aborted || busy.current === signal) return
    busy.current = signal
    setOperation("save")
    setFileError(null)
    setNotice(null)
    let saved = false
    try {
      await putProfileImage(selectedPhoto, signal)
      if (signal.aborted) return
      setHasImage(true)
      setStoredPhoto(null)
      setSelectedPhoto(null)
      saved = true
    } catch (error) {
      if (!signal.aborted) setNotice(photoError(error, "프로필 사진을 저장하지 못했습니다."))
    } finally {
      if (busy.current === signal) busy.current = null
      if (!signal.aborted) setOperation(null)
    }
    if (saved && !signal.aborted) {
      setNotice({ text: "프로필 사진을 저장했습니다." })
      await readStoredPhoto(signal)
    }
  }

  async function handleDelete() {
    const signal = lifetime.current?.signal
    if (!signal || signal.aborted || busy.current === signal) return
    if (!(await confirmAction({
      title: "프로필 사진 삭제",
      description: "저장한 사진을 삭제하고 기본 아바타로 바꿉니다.",
      confirmLabel: "사진 삭제",
    })) || signal.aborted || busy.current === signal) return

    busy.current = signal
    setOperation("delete")
    setNotice(null)
    try {
      await deleteProfileImage(signal)
      if (signal.aborted) return
      setHasImage(false)
      setStoredPhoto(null)
      setSelectedPhoto(null)
      setFileError(null)
      setReadFailed(false)
      setNotice({ text: "프로필 사진을 삭제했습니다." })
    } catch (error) {
      if (!signal.aborted) setNotice(photoError(error, "프로필 사진을 삭제하지 못했습니다."))
    } finally {
      if (busy.current === signal) busy.current = null
      if (!signal.aborted) setOperation(null)
    }
  }

  const isBusy = operation !== null || isLoading
  const activeAvatar = selectedPhoto ?? storedPhoto

  return (
    <section className="rounded-lg border border-border bg-card p-5">
      <div className="flex flex-wrap items-center gap-4">
        <div className="relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-muted sm:size-20">
          {activeAvatar ? (
            <PhotoPreview
              photo={activeAvatar}
              alt={selectedPhoto ? "새 프로필 사진 미리보기" : "저장한 프로필 사진"}
              width={80}
              height={80}
              className="size-full object-cover"
              onError={() => {
                if (selectedPhoto) {
                  setFileError("사진을 미리 볼 수 없습니다. 저장 시 서버에서 사진을 확인합니다.")
                } else {
                  setStoredPhoto(null)
                  setReadFailed(true)
                  setNotice({ text: "프로필 사진을 표시하지 못했습니다.", error: true })
                }
              }}
            />
          ) : (
            <span role="img" aria-label="기본 프로필 사진">
              <UserRound className="size-8 text-muted-foreground" aria-hidden="true" />
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          {header}
          {selectedPhoto && (
            <p className="mt-1.5 text-xs font-medium text-primary">
              새 프로필 사진 미리보기 적용 중 — 아래 저장 버튼을 누르면 반영됩니다.
            </p>
          )}
        </div>
      </div>

      {summary}

      <form className="mt-6 border-t border-border pt-5" aria-labelledby={id + "-title"} onSubmit={handleSave}>
        <h3 id={id + "-title"} className="text-base font-semibold">프로필 사진 관리</h3>
        <p id={id + "-policy"} className="mt-2 text-sm leading-6 text-muted-foreground">
          프로필 사진은 비회원도 볼 수 있는 공개 리뷰에 아바타로 표시됩니다.
          탈퇴해도 이미 공유한 사진 직접 URL은 유지됩니다.
        </p>

        {isLoading && <p className="mt-2 text-sm text-muted-foreground" role="status">프로필 사진을 불러오고 있습니다.</p>}
        {readFailed && !(notice?.login) && (
          <Button className="mt-3 min-h-11" type="button" variant="outline" disabled={isBusy}
            onClick={() => {
              setNotice(null)
              if (lifetime.current) void readStoredPhoto(lifetime.current.signal)
            }}>
            사진 다시 불러오기
          </Button>
        )}

        <PhotoFileInput inputRef={input} id={id + "-file"} label="프로필 사진 선택" disabled={isBusy}
          invalid={Boolean(fileError)}
          describedBy={id + "-policy " + id + "-hint" + (fileError ? " " + id + "-error" : "")}
          onChange={handleSelection} />
        <p id={id + "-hint"} className="mt-1 text-xs text-muted-foreground">JPEG 또는 PNG · 최대 5 MB</p>
        {selectedPhoto && <p className="mt-2 break-all text-sm text-secondary-foreground">{selectedPhoto.name}</p>}
        {fileError && <p id={id + "-error"} className="mt-2 text-sm text-red-700" role="alert">{fileError}</p>}

        <div className="mt-4 flex flex-wrap gap-2">
          <Button type="submit" className="min-h-11" disabled={!selectedPhoto || isBusy}>
            {operation === "save" ? "사진 저장 중…" : "사진 저장"}
          </Button>
          {selectedPhoto && <Button type="button" className="min-h-11" variant="outline" disabled={isBusy}
            onClick={() => { setSelectedPhoto(null); setFileError(null); input.current?.focus() }}>
            사진 선택 취소
          </Button>}
          {hasImage && <Button type="button" className="min-h-11" variant="outline" disabled={isBusy} onClick={handleDelete}>
            {operation === "delete" ? "사진 삭제 중…" : "저장한 사진 삭제"}
          </Button>}
        </div>
        {notice && (
          <p className={notice.error ? "mt-3 text-sm text-red-700" : "mt-3 text-sm text-green-700"}
            role={notice.error ? "alert" : "status"}>
            {notice.text}{notice.login && <> <Link className="underline" href="/login?redirect=/me">로그인하기</Link></>}
          </p>
        )}
      </form>
    </section>
  )
}

function photoError(error: unknown, fallback: string): PhotoNotice {
  if (error instanceof ApiError) {
    if (error.kind === "UNAUTHORIZED" || error.kind === "FORBIDDEN") {
      return { text: "로그인 상태를 다시 확인해 주세요.", error: true, login: true }
    }
    if (error.httpStatus === 413) return { text: "사진은 한 장에 5 MB까지 첨부할 수 있습니다.", error: true }
    if (error.httpStatus === 415) return { text: "JPEG 또는 PNG 사진을 선택해 다시 저장해 주세요.", error: true }
    if (error.httpStatus === 503) return { text: "사진 저장소에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.", error: true }
    return { text: error.errors?.[0]?.message ?? error.message, error: true }
  }
  return { text: fallback, error: true }
}

"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  AtSign,
  CheckCircle2,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from "lucide-react"
import { type ChangeEvent, type FormEvent, useEffect, useRef, useState } from "react"

import { PasswordVisibilityButton } from "@/components/password-visibility-button"
import { Button } from "@/components/ui/button"
import { sendSignupEmail, signup, verifySignupEmail } from "@/lib/api/auth"
import {
  ApiError,
  validationErrorsToFieldMap,
  type ValidationError,
} from "@/lib/api/types"
import { cn } from "@/lib/utils"

type SignupField =
  | "email"
  | "password"
  | "passwordConfirm"
  | "name"
  | "nickname"
  | "termsAccepted"

type SignupFormData = Record<SignupField, string | boolean>
type FieldErrors = Partial<Record<SignupField, string>>
type EmailVerification = {
  transactionId: string
  sentAt: number
  codeExpiresAt: number
  result?: { kind: "existing" } | { kind: "verified"; grant: string; expiresAt: number } | { kind: "renew" }
}
type PendingAction = "send" | "verify" | "signup"

const CODE_LIFETIME = 5 * 60_000
const TRANSACTION_LIFETIME = 10 * 60_000
const RESEND_DELAY = 60_000

function hasExpired(deadline: number) {
  return Date.now() >= deadline
}

function normalizeEmail(value: string) {
  return value.trim().toLowerCase()
}

const initialFormData: SignupFormData = {
  email: "",
  password: "",
  passwordConfirm: "",
  name: "",
  nickname: "",
  termsAccepted: false,
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const inputClassName =
  "h-10 w-full border-0 bg-transparent text-sm outline-none placeholder:text-muted-foreground"

const fieldErrorClassName = "mt-2 text-xs font-medium text-red-600"

export function SignupForm() {
  const router = useRouter()
  const [formData, setFormData] = useState<SignupFormData>(initialFormData)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [formMessage, setFormMessage] = useState<string | null>(null)
  const [verification, setVerification] = useState<EmailVerification | null>(null)
  const [code, setCode] = useState("")
  const [codeError, setCodeError] = useState<string | null>(null)
  const [authMessage, setAuthMessage] = useState<string | null>(null)
  const [now, setNow] = useState(0)
  const [pending, setPending] = useState<PendingAction | null>(null)
  const [uncertainSignup, setUncertainSignup] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showPasswordConfirm, setShowPasswordConfirm] = useState(false)
  const fieldRefs = useRef<Partial<Record<SignupField, HTMLInputElement | null>>>({})
  const formErrorRef = useRef<HTMLParagraphElement>(null)
  const request = useRef<AbortController | null>(null)
  const codeRef = useRef<HTMLInputElement>(null)
  const sendRef = useRef<HTMLButtonElement>(null)

  const sentAt = verification?.sentAt
  useEffect(() => {
    if (sentAt === undefined) return
    const timer = window.setInterval(() => {
      const currentTime = Date.now()
      setNow(currentTime)
      if (currentTime >= sentAt + TRANSACTION_LIFETIME) window.clearInterval(timer)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [sentAt])

  useEffect(() => () => request.current?.abort(), [])

  const email = String(formData.email)
  const password = String(formData.password)
  const passwordConfirm = String(formData.passwordConfirm)
  const name = String(formData.name)
  const nickname = String(formData.nickname)
  const termsAccepted = Boolean(formData.termsAccepted)
  const normalizedEmail = normalizeEmail(email)
  const isSubmitting = pending === "signup"
  const resendSeconds = verification
    ? Math.max(0, Math.ceil((verification.sentAt + RESEND_DELAY - now) / 1000))
    : 0
  const result = verification?.result
  const codeExpired = Boolean(verification && now >= verification.codeExpiresAt)
  const grantExpired = result?.kind === "verified" && now >= result.expiresAt

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    const { name: fieldName, type, checked, value } = event.currentTarget
    const field = fieldName as SignupField
    setFormData((current) => ({ ...current, [field]: type === "checkbox" ? checked : value }))
    setFieldErrors((current) => ({ ...current, [field]: undefined }))
    setFormMessage(null)

    if (field === "email" && normalizeEmail(value) !== normalizedEmail) {
      request.current?.abort()
      request.current = null
      setPending(null)
      setVerification(null)
      setCode("")
      setCodeError(null)
      setAuthMessage(null)
      setUncertainSignup(false)
    }
  }

  function startRequest(action: PendingAction) {
    const controller = new AbortController()
    request.current = controller
    setPending(action)
    return controller
  }

  function finishRequest(controller: AbortController) {
    if (request.current !== controller || controller.signal.aborted) return
    request.current = null
    setPending(null)
  }

  async function handleSend() {
    if (request.current) return
    const emailError = validateEmail(normalizedEmail)
    if (emailError) {
      setFieldErrors((current) => ({ ...current, email: emailError }))
      fieldRefs.current.email?.focus()
      return
    }
    const startedAt = Date.now()
    if (verification && startedAt < verification.sentAt + RESEND_DELAY) return
    const transactionId = verification && startedAt < verification.sentAt + TRANSACTION_LIFETIME
      ? verification.transactionId
      : undefined
    const controller = startRequest("send")
    setAuthMessage(null)
    setFormMessage(null)
    setFieldErrors((current) => ({ ...current, email: undefined }))
    try {
      const data = await sendSignupEmail({ email: normalizedEmail, transactionId }, controller.signal)
      if (controller.signal.aborted) return
      const sentAt = Date.now()
      setNow(sentAt)
      setVerification({ transactionId: data.transactionId, sentAt, codeExpiresAt: startedAt + CODE_LIFETIME })
      setCode("")
      setCodeError(null)
      window.requestAnimationFrame(() => codeRef.current?.focus())
    } catch (error) {
      if (controller.signal.aborted) return
      const errors = error instanceof ApiError ? validationErrorsToFieldMap(error.errors) : {}
      if (errors.email) {
        setFieldErrors((current) => ({ ...current, email: errors.email }))
        fieldRefs.current.email?.focus()
      } else if (transactionId && error instanceof ApiError && error.httpStatus === 400) {
        setVerification(null)
        setCode("")
        setCodeError(null)
        setAuthMessage("인증 거래가 만료되었습니다. 인증번호를 새로 발송해 주세요.")
      } else {
        setAuthMessage(getErrorMessage(error))
      }
    } finally {
      finishRequest(controller)
    }
  }

  async function handleVerify() {
    if (request.current || !verification || verification.result) return
    if (hasExpired(verification.codeExpiresAt)) {
      setCodeError("인증번호가 만료되었습니다. 새 번호를 발송해 주세요.")
      sendRef.current?.focus()
      return
    }
    if (!/^[0-9]{6}$/.test(code)) {
      setCodeError("6자리 인증번호를 입력해 주세요.")
      codeRef.current?.focus()
      return
    }
    const controller = startRequest("verify")
    setAuthMessage(null)
    setCodeError(null)
    try {
      const startedAt = Date.now()
      const data = await verifySignupEmail(
        { email: normalizedEmail, transactionId: verification.transactionId, code },
        controller.signal
      )
      if (controller.signal.aborted) return
      setNow(Date.now())
      setCode("")
      setVerification({
        ...verification,
        result: data.available
          ? { kind: "verified", grant: data.grant, expiresAt: Math.min(startedAt + CODE_LIFETIME, verification.sentAt + TRANSACTION_LIFETIME) }
          : { kind: "existing" },
      })
      if (data.available) window.requestAnimationFrame(() => fieldRefs.current.name?.focus())
    } catch (error) {
      if (controller.signal.aborted) return
      if (error instanceof ApiError && error.httpStatus === 400) {
        const errors = validationErrorsToFieldMap(error.errors)
        if (errors.email) {
          setFieldErrors((current) => ({ ...current, email: errors.email }))
          fieldRefs.current.email?.focus()
        } else {
          setCodeError(errors.code ?? "인증번호를 확인해 주세요. 번호가 만료되었다면 다시 발송해 주세요.")
          window.requestAnimationFrame(() => codeRef.current?.focus())
        }
      } else {
        setAuthMessage(getErrorMessage(error))
      }
    } finally {
      finishRequest(controller)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (request.current) return
    if (document.activeElement === codeRef.current && verification && !result) {
      await handleVerify()
      return
    }
    const nextErrors = validateForm({
      email: normalizedEmail,
      password,
      passwordConfirm,
      name: name.trim(),
      nickname: nickname.trim(),
      termsAccepted,
    })
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors)
      setFormMessage("입력 값을 다시 확인해 주세요.")
      focusFirstError(nextErrors)
      return
    }

    if (!verification || result?.kind !== "verified" || !result.grant || hasExpired(result.expiresAt)) {
      setFormMessage("이메일 인증을 완료한 뒤 가입해 주세요.")
      if (!verification || result || codeExpired) sendRef.current?.focus()
      else codeRef.current?.focus()
      return
    }

    const controller = startRequest("signup")
    setFormMessage(null)
    setUncertainSignup(false)
    let signedUp = false
    try {
      await signup({
        email: normalizedEmail,
        password,
        name: name.trim(),
        nickname: nickname.trim(),
        transactionId: verification.transactionId,
        grant: result.grant,
      }, controller.signal)
      if (!controller.signal.aborted) {
        signedUp = true
        router.push("/login?signup=success")
      }
    } catch (error) {
      if (controller.signal.aborted) return
      const apiError = error instanceof ApiError ? error : null
      const serverErrors = apiError?.errors
      const serverFieldErrors = serverErrors ? toSignupFieldErrors(serverErrors) : {}
      const knownFields = Object.keys(serverFieldErrors)
      const invalidForm = apiError?.httpStatus === 400 &&
        Boolean(serverErrors?.length && serverErrors.length === knownFields.length)
      const uncertain = !apiError || apiError.kind === "NETWORK_ERROR" ||
        apiError.kind === "PROTOCOL_ERROR" || apiError.httpStatus >= 500

      if (knownFields.length) setFieldErrors((current) => ({ ...current, ...serverFieldErrors }))
      if (!invalidForm && apiError?.httpStatus !== 429) {
        setVerification({ ...verification, result: { kind: "renew" } })
      }
      setUncertainSignup(uncertain)
      setFormMessage(uncertain
        ? "가입 결과를 확인하지 못했습니다. 로그인 가능 여부를 확인하거나 이메일을 다시 인증해 주세요."
        : getErrorMessage(error) + (apiError?.httpStatus === 409 ? " 정보를 수정한 뒤 이메일을 다시 인증해 주세요." : ""))
      if (knownFields.length) window.requestAnimationFrame(() => focusFirstError(serverFieldErrors))
      else window.requestAnimationFrame(() => formErrorRef.current?.focus())
    } finally {
      if (!signedUp) finishRequest(controller)
    }
  }

  function focusFirstError(errors: FieldErrors) {
    const first = (["email", "name", "nickname", "password", "passwordConfirm", "termsAccepted"] as const)
      .find((field) => Boolean(errors[field]))
    if (first) fieldRefs.current[first]?.focus()
  }

  return (
    <form method="post" className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
      <div>
        <label
          htmlFor="email"
          className="mb-2 block text-sm font-medium text-neutral-800"
        >
          이메일
        </label>

        <div className="signup-email-row flex gap-2">
          <div
            data-invalid={Boolean(fieldErrors.email) || undefined}
            className={getInputGroupClassName(Boolean(fieldErrors.email))}
          >
            <Mail className="size-4 text-muted-foreground" />
            <input
              ref={(node) => { fieldRefs.current.email = node }}
              id="email"
              name="email"
              type="email"
              required
              spellCheck={false}
              value={email}
              placeholder="coffee@example.com"
              autoComplete="email"
              className={inputClassName}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? "email-error" : undefined}
              onChange={handleInputChange}
              readOnly={isSubmitting}
            />
          </div>

          <Button
            ref={sendRef}
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={pending !== null || resendSeconds > 0}
            onClick={handleSend}
          >
            {pending === "send" ? "발송 중…" : verification ? "인증번호 재발송" : "인증번호 발송"}
          </Button>
        </div>

        {fieldErrors.email && <p id="email-error" className={fieldErrorClassName}>{fieldErrors.email}</p>}
        {verification && !result && (
          <div className="mt-3">
            <label htmlFor="signup-code" className="mb-2 block text-sm font-medium">인증번호</label>
            <div className="signup-email-row flex gap-2">
              <input
                ref={codeRef}
                id="signup-code"
                name="verificationCode"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                spellCheck={false}
                maxLength={6}
                value={code}
                className="min-h-11 min-w-0 flex-1 rounded-lg border border-input bg-card px-3 text-base tabular-nums"
                aria-invalid={Boolean(codeError)}
                aria-describedby={codeError ? "signup-code-hint signup-code-error" : "signup-code-hint"}
                onChange={(event) => {
                  setCode(event.currentTarget.value)
                  setCodeError(null)
                }}
                readOnly={pending === "verify"}
              />
              <Button type="button" variant="outline" className="min-h-11" disabled={pending !== null || codeExpired} onClick={handleVerify}>
                {pending === "verify" ? "확인 중…" : "인증번호 확인"}
              </Button>
            </div>
            <p id="signup-code-hint" className="mt-2 text-xs text-neutral-600">
              {codeExpired ? "인증번호가 만료되었습니다. 새 번호를 발송해 주세요." : "이메일로 보낸 6자리 번호는 5분 동안 유효합니다."}
            </p>
            {codeError && <p id="signup-code-error" className={fieldErrorClassName} role="alert">{codeError}</p>}
          </div>
        )}
        {resendSeconds > 0 && <p className="mt-2 text-xs text-muted-foreground tabular-nums">재발송까지 {resendSeconds}초</p>}
        <div role="status">
          {result?.kind === "existing" && (
            <p className="mt-2 text-sm">
              이미 가입한 이메일입니다.{" "}
              <Link className="underline" href="/login">로그인</Link>
              {" · "}
              <Link className="underline" href="/password-reset">비밀번호 찾기</Link>
            </p>
          )}
          {result?.kind === "verified" && !grantExpired && (
            <p className="mt-2 flex items-center gap-1 text-xs font-medium text-green-700">
              <CheckCircle2 className="size-3.5" aria-hidden="true" />
              이메일 인증을 완료했습니다.
            </p>
          )}
          {(grantExpired || result?.kind === "renew") && (
            <p className="mt-2 text-xs text-neutral-600">가입하려면 인증번호를 새로 발송해 주세요.</p>
          )}
          {verification && !result && !codeExpired && <span className="sr-only">인증번호를 발송했습니다.</span>}
          {verification && !result && codeExpired && <span className="sr-only">인증번호가 만료되었습니다.</span>}
        </div>
        {authMessage && <p className={fieldErrorClassName} role="alert">{authMessage}</p>}
      </div>

      <div>
        <label
          htmlFor="name"
          className="mb-2 block text-sm font-medium text-neutral-800"
        >
          이름
        </label>

        <div
          data-invalid={Boolean(fieldErrors.name) || undefined}
          className={getInputGroupClassName(Boolean(fieldErrors.name))}
        >
          <User className="size-4 text-muted-foreground" />
          <input
            ref={(node) => { fieldRefs.current.name = node }}
            id="name"
            name="name"
            type="text"
            required
            value={name}
            maxLength={50}
            placeholder="홍길동"
            autoComplete="name"
            className={inputClassName}
            aria-invalid={Boolean(fieldErrors.name)}
            aria-describedby={fieldErrors.name ? "name-error" : undefined}
            onChange={handleInputChange}
          />
        </div>

        {fieldErrors.name && (
          <p id="name-error" className={fieldErrorClassName}>
            {fieldErrors.name}
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor="nickname"
          className="mb-2 block text-sm font-medium text-neutral-800"
        >
          닉네임
        </label>

        <div
          data-invalid={Boolean(fieldErrors.nickname) || undefined}
          className={getInputGroupClassName(Boolean(fieldErrors.nickname))}
        >
          <AtSign className="size-4 text-muted-foreground" />
          <input
            ref={(node) => { fieldRefs.current.nickname = node }}
            id="nickname"
            name="nickname"
            type="text"
            required
            spellCheck={false}
            value={nickname}
            maxLength={50}
            placeholder="coffeeUser"
            autoComplete="nickname"
            className={inputClassName}
            aria-invalid={Boolean(fieldErrors.nickname)}
            aria-describedby={
              fieldErrors.nickname ? "nickname-error" : undefined
            }
            onChange={handleInputChange}
          />
        </div>

        {fieldErrors.nickname && (
          <p id="nickname-error" className={fieldErrorClassName}>
            {fieldErrors.nickname}
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor="password"
          className="mb-2 block text-sm font-medium text-neutral-800"
        >
          비밀번호
        </label>

        <div
          data-invalid={Boolean(fieldErrors.password) || undefined}
          className={getInputGroupClassName(Boolean(fieldErrors.password))}
        >
          <Lock className="size-4 text-muted-foreground" />
          <input
            ref={(node) => { fieldRefs.current.password = node }}
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            required
            value={password}
            minLength={8}
            maxLength={100}
            placeholder="8자 이상 입력하세요"
            autoComplete="new-password"
            className={inputClassName}
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={
              fieldErrors.password ? "password-error" : undefined
            }
            onChange={handleInputChange}
          />
          <PasswordVisibilityButton
            inputId="password"
            label="비밀번호"
            visible={showPassword}
            onToggle={() => setShowPassword((value) => !value)}
          />
        </div>

        {fieldErrors.password && (
          <p id="password-error" className={fieldErrorClassName}>
            {fieldErrors.password}
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor="passwordConfirm"
          className="mb-2 block text-sm font-medium text-neutral-800"
        >
          비밀번호 확인
        </label>

        <div
          data-invalid={Boolean(fieldErrors.passwordConfirm) || undefined}
          className={getInputGroupClassName(
            Boolean(fieldErrors.passwordConfirm)
          )}
        >
          <ShieldCheck className="size-4 text-muted-foreground" />
          <input
            ref={(node) => { fieldRefs.current.passwordConfirm = node }}
            id="passwordConfirm"
            name="passwordConfirm"
            type={showPasswordConfirm ? "text" : "password"}
            required
            value={passwordConfirm}
            minLength={8}
            maxLength={100}
            placeholder="비밀번호 재입력"
            autoComplete="new-password"
            className={inputClassName}
            aria-invalid={Boolean(fieldErrors.passwordConfirm)}
            aria-describedby={
              fieldErrors.passwordConfirm ? "password-confirm-error" : undefined
            }
            onChange={handleInputChange}
          />
          <PasswordVisibilityButton
            inputId="passwordConfirm"
            label="비밀번호 확인"
            visible={showPasswordConfirm}
            onToggle={() => setShowPasswordConfirm((value) => !value)}
          />
        </div>

        {fieldErrors.passwordConfirm && (
          <p id="password-confirm-error" className={fieldErrorClassName}>
            {fieldErrors.passwordConfirm}
          </p>
        )}
      </div>

      <div
        data-invalid={Boolean(fieldErrors.termsAccepted) || undefined}
        className={cn(
          "rounded-lg border bg-neutral-50 p-4 text-sm",
          fieldErrors.termsAccepted ? "border-red-300" : "border-neutral-200"
        )}
      >
        <label className="flex items-start gap-3" htmlFor="termsAccepted">
          <input
            ref={(node) => { fieldRefs.current.termsAccepted = node }}
            id="termsAccepted"
            name="termsAccepted"
            type="checkbox"
            required
            checked={termsAccepted}
            className="mt-0.5 size-4"
            aria-invalid={Boolean(fieldErrors.termsAccepted)}
            aria-describedby={
              fieldErrors.termsAccepted ? "terms-error" : undefined
            }
            onChange={handleInputChange}
          />
          <span className="font-medium text-neutral-950">필수 약관에 동의합니다.</span>
        </label>
        <p className="mt-2 pl-7 text-sm leading-6 text-neutral-600">
          <Link href="/terms" target="_blank" rel="noopener noreferrer" aria-label="이용약관 새 탭에서 보기" className="font-medium text-neutral-950 underline underline-offset-2">이용약관</Link>
          과{" "}
          <Link href="/privacy" target="_blank" rel="noopener noreferrer" aria-label="개인정보처리방침 새 탭에서 보기" className="font-medium text-neutral-950 underline underline-offset-2">개인정보처리방침</Link>
          을 새 탭에서 확인할 수 있습니다.
        </p>

        {fieldErrors.termsAccepted && (
          <p id="terms-error" className={fieldErrorClassName}>
            {fieldErrors.termsAccepted}
          </p>
        )}
      </div>

      {formMessage && (
        <p
          ref={formErrorRef}
          tabIndex={-1}
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700"
          role="alert"
        >
          {formMessage}
          {uncertainSignup && <> <Link className="underline" href="/login">로그인</Link></>}
        </p>
      )}

      <Button type="submit" className="mt-2 w-full" disabled={pending !== null}>
        {isSubmitting ? "가입 중…" : "회원가입"}
      </Button>
    </form>
  )
}

function validateForm(values: {
  email: string
  password: string
  passwordConfirm: string
  name: string
  nickname: string
  termsAccepted: boolean
}) {
  const errors: FieldErrors = {}
  const emailError = validateEmail(values.email)

  if (emailError) {
    errors.email = emailError
  }

  if (!values.name) {
    errors.name = "이름을 입력해 주세요."
  } else if (values.name.length > 50) {
    errors.name = "이름은 50자 이하로 입력해 주세요."
  }

  if (!values.nickname) {
    errors.nickname = "닉네임을 입력해 주세요."
  } else if (values.nickname.length > 50) {
    errors.nickname = "닉네임은 50자 이하로 입력해 주세요."
  }

  if (!values.password) {
    errors.password = "비밀번호를 입력해 주세요."
  } else if (values.password.length < 8 || values.password.length > 100) {
    errors.password = "비밀번호는 8자 이상 100자 이하로 입력해 주세요."
  }

  if (!values.passwordConfirm) {
    errors.passwordConfirm = "비밀번호 확인을 입력해 주세요."
  } else if (values.password !== values.passwordConfirm) {
    errors.passwordConfirm = "비밀번호가 일치하지 않습니다."
  }

  if (!values.termsAccepted) {
    errors.termsAccepted = "필수 약관에 동의해 주세요."
  }

  return errors
}

function validateEmail(email: string) {
  if (!email) {
    return "이메일을 입력해 주세요."
  }

  if (email.length > 100 || !emailPattern.test(email)) {
    return "이메일 형식이 올바르지 않습니다."
  }

  return null
}

function toSignupFieldErrors(errors: ValidationError[]) {
  const fieldMap = validationErrorsToFieldMap(errors)
  const signupErrors: FieldErrors = {}

  for (const [field, message] of Object.entries(fieldMap)) {
    if (isSignupField(field)) {
      signupErrors[field] = message
    }
  }

  return signupErrors
}

function isSignupField(field: string): field is SignupField {
  return (
    field === "email" ||
    field === "password" ||
    field === "passwordConfirm" ||
    field === "name" ||
    field === "nickname" ||
    field === "termsAccepted"
  )
}

function getErrorMessage(error: unknown) {
  if (error instanceof ApiError) {
    if (error.httpStatus === 429) return "인증 요청 한도를 초과했습니다. 잠시 후 다시 시도해 주세요."
    if (error.httpStatus === 503) return "현재 이메일 인증을 처리할 수 없습니다. 잠시 후 다시 시도해 주세요."
    return error.message
  }

  return "요청 처리 중 오류가 발생했습니다."
}

function getInputGroupClassName(hasError: boolean) {
  return cn(
    "flex min-w-0 flex-1 items-center gap-2 rounded-lg border bg-white px-3",
    hasError ? "border-red-300" : "border-neutral-300"
  )
}

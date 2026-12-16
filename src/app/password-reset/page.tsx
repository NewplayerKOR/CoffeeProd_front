"use client"

import Link from "next/link"
import { Lock, Mail, ShieldCheck } from "lucide-react"
import { useRef, useState, type FormEvent } from "react"

import { PasswordVisibilityButton } from "@/components/password-visibility-button"
import { ThemeToggle } from "@/components/theme-toggle"
import { Button } from "@/components/ui/button"
import { clearStoredAuthTokens } from "@/lib/api/auth-token-storage"
import { apiRequest } from "@/lib/api/client"

const notice =
  "복구 가능한 계정이면 가입 이메일로 인증번호를 보냅니다. 소셜 가입 회원은 연결된 소셜 로그인을 이용해 주세요."

const inputGroupClassName =
  "mt-2 flex items-center gap-2 rounded-lg border border-input bg-card px-3 transition-colors focus-within:border-ring"

const inputInnerClassName =
  "h-11 min-w-0 flex-1 border-0 bg-transparent text-sm outline-none placeholder:text-muted-foreground"

function request<T>(path: string, body: unknown) {
  return apiRequest<T>(`/api/v1/auth/password-reset/${path}`, {
    method: "POST",
    body,
    auth: false,
    retryOnUnauthorized: false,
    cache: "no-store",
    credentials: "omit",
  })
}

export default function PasswordResetPage() {
  const [step, setStep] = useState<"email" | "code" | "password" | "done">(
    "email"
  )
  const [email, setEmail] = useState("")
  const [transaction, setTransaction] = useState("")
  const [grant, setGrant] = useState("")
  const [code, setCode] = useState("")
  const [password, setPassword] = useState("")
  const [confirm, setConfirm] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")
  const [resendAt, setResendAt] = useState(0)
  const submitting = useRef(false)
  const codeInput = useRef<HTMLInputElement>(null)
  const passwordInput = useRef<HTMLInputElement>(null)
  const errorBox = useRef<HTMLParagraphElement>(null)
  const doneHeading = useRef<HTMLHeadingElement>(null)

  async function perform(action: () => Promise<void>) {
    if (submitting.current) return
    submitting.current = true
    setBusy(true)
    setError("")
    try {
      await action()
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "요청을 처리하지 못했습니다. 다시 시도해 주세요."
      )
      requestAnimationFrame(() => errorBox.current?.focus())
    } finally {
      submitting.current = false
      setBusy(false)
    }
  }

  async function send() {
    const result = await request<{ transaction: string }>("send", {
      email: email.trim(),
      transaction: transaction || undefined,
    })
    setTransaction(result.transaction)
    setCode("")
    setMessage(notice)
    setResendAt(Date.now() + 60000)
    setStep("code")
    requestAnimationFrame(() => codeInput.current?.focus())
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void perform(async () => {
      if (step === "email") return send()
      if (step === "code") {
        const result = await request<{ grant: string }>("verify", {
          email: email.trim(),
          transaction,
          code,
        })
        setGrant(result.grant)
        setCode("")
        setMessage("")
        setShowPassword(false)
        setShowConfirm(false)
        setStep("password")
        requestAnimationFrame(() => passwordInput.current?.focus())
      } else if (step === "password") {
        if (password !== confirm) {
          throw new Error("새 비밀번호와 확인이 일치하지 않습니다.")
        }
        if (new TextEncoder().encode(password).length > 72) {
          throw new Error(
            "비밀번호는 UTF-8 기준 72바이트 이하로 입력해 주세요."
          )
        }
        await request("reset", {
          email: email.trim(),
          transaction,
          grant,
          newPassword: password,
          confirmPassword: confirm,
        })
        clearStoredAuthTokens()
        setPassword("")
        setConfirm("")
        setGrant("")
        setTransaction("")
        setShowPassword(false)
        setShowConfirm(false)
        setStep("done")
        setMessage("")
        requestAnimationFrame(() => doneHeading.current?.focus())
      }
    })
  }

  function restart() {
    setStep("email")
    setTransaction("")
    setGrant("")
    setCode("")
    setPassword("")
    setConfirm("")
    setShowPassword(false)
    setShowConfirm(false)
    setMessage("")
    setError("")
  }

  return (
    <main className="auth-page min-h-screen bg-background text-foreground">
      <div className="auth-shell mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-4 py-6 sm:px-6 sm:py-10">
        <div className="mb-8 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <Link
            href="/"
            className="site-wordmark col-start-2"
            translate="no"
          >
            CoffeeProd
          </Link>
          <div className="justify-self-end">
            <ThemeToggle />
          </div>
        </div>

        <section className="auth-panel rounded-lg border border-border bg-card p-5 sm:p-7">
          {step === "done" ? (
            <>
              <div className="text-center">
                <h1
                  ref={doneHeading}
                  tabIndex={-1}
                  className="text-2xl font-bold"
                >
                  비밀번호 재설정 완료
                </h1>
                <p className="my-5 text-sm leading-6 text-muted-foreground">
                  기존 로그인은 종료되었습니다. 새 비밀번호로 다시 로그인해
                  주세요.
                </p>
              </div>
              <Button size="lg" className="w-full" asChild>
                <Link href="/login">로그인하기</Link>
              </Button>
            </>
          ) : (
            <>
              <div className="mb-6 text-center">
                <h1 id="reset-title" className="text-2xl font-bold">
                  비밀번호 찾기
                </h1>
                <p className="mt-2 break-keep text-sm leading-6 text-muted-foreground">
                  {step === "email"
                    ? "가입 이메일로 본인을 확인해 주세요."
                    : step === "code"
                      ? "이메일로 받은 6자리 인증번호를 5분 안에 입력해 주세요."
                      : "새 비밀번호를 입력해 주세요. 인증 후 5분 안에 완료해야 합니다."}
                </p>
                <p
                  className="mt-3 text-xs font-medium text-muted-foreground tabular-nums"
                  aria-live="polite"
                >
                  {step === "email"
                    ? "1 / 3 · 이메일 입력"
                    : step === "code"
                      ? "2 / 3 · 인증번호 확인"
                      : "3 / 3 · 새 비밀번호 설정"}
                </p>
              </div>

              <form
                onSubmit={submit}
                aria-labelledby="reset-title"
                className="space-y-4"
              >
                {step === "email" ? (
                  <div>
                    <label
                      htmlFor="reset-email"
                      className="block text-sm font-medium"
                    >
                      가입 이메일
                    </label>
                    <div className={inputGroupClassName}>
                      <Mail
                        className="size-4 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                      <input
                        id="reset-email"
                        name="email"
                        type="email"
                        autoComplete="username"
                        spellCheck={false}
                        placeholder="coffee@example.com"
                        required
                        maxLength={100}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className={inputInnerClassName}
                      />
                    </div>
                  </div>
                ) : (
                  <p className="rounded-md border border-border bg-muted/60 px-3 py-2 break-all text-sm text-secondary-foreground">
                    {email}
                  </p>
                )}

                {step === "code" ? (
                  <div>
                    <label
                      htmlFor="reset-code"
                      className="block text-sm font-medium"
                    >
                      인증번호
                    </label>
                    <div className={inputGroupClassName}>
                      <input
                        ref={codeInput}
                        id="reset-code"
                        name="code"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        spellCheck={false}
                        placeholder="6자리 숫자 입력"
                        required
                        pattern="[0-9]{6}"
                        maxLength={6}
                        value={code}
                        onChange={(e) => setCode(e.target.value)}
                        className={`${inputInnerClassName} tabular-nums`}
                      />
                    </div>
                  </div>
                ) : null}

                {step === "password" ? (
                  <>
                    <div>
                      <label
                        htmlFor="reset-password"
                        className="block text-sm font-medium"
                      >
                        새 비밀번호
                      </label>
                      <div className={inputGroupClassName}>
                        <Lock
                          className="size-4 shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                        <input
                          ref={passwordInput}
                          id="reset-password"
                          name="newPassword"
                          type={showPassword ? "text" : "password"}
                          autoComplete="new-password"
                          required
                          minLength={8}
                          maxLength={100}
                          aria-describedby="password-help"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className={inputInnerClassName}
                        />
                        <PasswordVisibilityButton
                          inputId="reset-password"
                          label="새 비밀번호"
                          visible={showPassword}
                          disabled={busy}
                          onToggle={() => setShowPassword((value) => !value)}
                        />
                      </div>
                      <p
                        id="password-help"
                        className="mt-2 text-xs text-muted-foreground"
                      >
                        8~100자, UTF-8 기준 최대 72바이트
                      </p>
                    </div>

                    <div>
                      <label
                        htmlFor="reset-confirm"
                        className="block text-sm font-medium"
                      >
                        새 비밀번호 확인
                      </label>
                      <div className={inputGroupClassName}>
                        <ShieldCheck
                          className="size-4 shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                        <input
                          id="reset-confirm"
                          name="confirmPassword"
                          type={showConfirm ? "text" : "password"}
                          autoComplete="new-password"
                          required
                          minLength={8}
                          maxLength={100}
                          value={confirm}
                          onChange={(e) => setConfirm(e.target.value)}
                          className={inputInnerClassName}
                        />
                        <PasswordVisibilityButton
                          inputId="reset-confirm"
                          label="새 비밀번호 확인"
                          visible={showConfirm}
                          disabled={busy}
                          onToggle={() => setShowConfirm((value) => !value)}
                        />
                      </div>
                    </div>
                  </>
                ) : null}

                {message ? (
                  <p
                    role="status"
                    className="rounded-lg border border-border bg-muted/60 p-3 text-sm leading-6 text-secondary-foreground"
                  >
                    {message}
                  </p>
                ) : null}

                {error ? (
                  <p
                    ref={errorBox}
                    role="alert"
                    tabIndex={-1}
                    className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                  >
                    {error}
                  </p>
                ) : null}

                <Button
                  type="submit"
                  size="lg"
                  disabled={busy}
                  className="w-full"
                >
                  {busy
                    ? "처리 중…"
                    : step === "email"
                      ? "인증번호 요청"
                      : step === "code"
                        ? "인증번호 확인"
                        : "비밀번호 재설정"}
                </Button>
              </form>

              <div className="mt-4 flex flex-col gap-2">
                {step === "code" ? (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy}
                    className="w-full"
                    onClick={() =>
                      void perform(async () => {
                        if (Date.now() < resendAt) {
                          throw new Error(
                            "인증번호는 요청 후 60초가 지나면 다시 보낼 수 있습니다."
                          )
                        }
                        await send()
                      })
                    }
                  >
                    인증번호 다시 보내기
                  </Button>
                ) : null}

                {step !== "email" ? (
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={busy}
                    className="w-full"
                    onClick={restart}
                  >
                    이메일부터 다시 시작
                  </Button>
                ) : null}

                <Button variant="link" className="w-full" asChild>
                  <Link href="/login">로그인으로 돌아가기</Link>
                </Button>
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  )
}

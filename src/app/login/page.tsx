import type { Metadata } from "next"
import Link from "next/link"
import { ThemeToggle } from "@/components/theme-toggle"

import { LoginForm } from "./login-form"
import { SocialLogin } from "@/components/social-login"

type LoginPageProps = {
  searchParams: Promise<{
    signup?: string
    redirect?: string
  }>
}

export const metadata: Metadata = { title: "로그인" }

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { signup, redirect } = await searchParams
  const redirectTo = parseRedirectPath(redirect)

  return (
    <main className="auth-page min-h-screen bg-neutral-50 text-neutral-950">
      <div className="auth-shell mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-4 py-6 sm:px-6 sm:py-10">
        <div className="mb-8 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <Link href="/" className="site-wordmark col-start-2" translate="no">
            CoffeeProd
          </Link>
          <div className="justify-self-end">
            <ThemeToggle />
          </div>
        </div>

        <section className="auth-panel rounded-lg border border-border bg-card p-5 sm:p-7">
          <div className="mb-6 text-center">
            <h1 className="text-2xl font-bold break-keep">로그인</h1>
            <p className="mt-2 text-sm text-muted-foreground break-keep text-balance">
              <span translate="no">CoffeeProd</span> 계정으로 로그인하세요.
            </p>
          </div>

          <LoginForm signupSuccess={signup === "success"} redirectTo={redirectTo} />
          <Link href="/password-reset" className="mt-4 block py-2 text-center text-sm underline">비밀번호를 잊으셨나요?</Link>
          <SocialLogin />

          <p className="mt-6 text-center text-sm text-neutral-600">
            아직 계정이 없나요?{" "}
            <Link href="/signup" className="font-semibold text-neutral-950">
              회원가입
            </Link>
          </p>
        </section>

        <p className="mt-6 text-center text-xs leading-5 text-neutral-500">
          로그인하면 CoffeeProd의{" "}
          <Link href="/terms" className="font-medium text-secondary-foreground hover:text-foreground">
            이용약관
          </Link>{" "}
          및{" "}
          <Link href="/privacy" className="font-medium text-secondary-foreground hover:text-foreground">
            개인정보처리방침
          </Link>
          에 동의한 것으로 간주됩니다.
        </p>
      </div>
    </main>
  )
}

function parseRedirectPath(value: string | undefined) {
  if (!value || !value.startsWith("/") || value.startsWith("//")) {
    return "/"
  }

  return value
}

import type { Metadata, Viewport } from "next"
import { Geist_Mono, Newsreader, Noto_Sans_KR } from "next/font/google"
import type { ReactNode } from "react"

import { SessionStateProvider } from "@/components/session-state-provider"
import { ConfirmActionDialog } from "@/components/confirm-action"
import { UnsavedChangesProvider } from "@/components/unsaved-changes-provider"
import { SkipToContent } from "@/components/navigation-link"

import "./globals.css"

const notoSansKr = Noto_Sans_KR({
  variable: "--font-korean",
  subsets: ["latin"],
  display: "swap",
})

const newsreader = Newsreader({
  variable: "--font-brand",
  subsets: ["latin"],
  display: "swap",
})

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
})

export const metadata: Metadata = {
  title: {
    default: "CoffeeProd",
    template: "%s | CoffeeProd",
  },
  description: "취향을 기록하고 오래 기억할 한 잔을 발견하는 커피 커머스",
}

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F7F5F0" },
    { media: "(prefers-color-scheme: dark)", color: "#191613" },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode
}>) {
  return (
    <html
      lang="ko"
      data-scroll-behavior="smooth"
      className={`${notoSansKr.variable} ${newsreader.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <link
          rel="preconnect"
          href="https://assets-coffeeprod.ttagyulab.com"
          crossOrigin="anonymous"
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
try {
  var storedTheme = window.localStorage.getItem("coffeeprod.theme");
  var prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  var useDark = storedTheme === "dark" || (storedTheme !== "light" && prefersDark);
  document.documentElement.classList.toggle("dark", useDark);
  var schemeMeta = document.querySelector('meta[name="color-scheme"]');
  if (schemeMeta && (storedTheme === "light" || storedTheme === "dark")) {
    schemeMeta.setAttribute("content", storedTheme);
  }
} catch (_) {}
            `.trim(),
          }}
        />
      </head>
      <body className="flex min-h-dvh flex-col">
        <SkipToContent />
        <ConfirmActionDialog />
        <UnsavedChangesProvider>
          <SessionStateProvider>
            <div className="flex flex-1 flex-col">{children}</div>
          </SessionStateProvider>
        </UnsavedChangesProvider>
      </body>
    </html>
  )
}

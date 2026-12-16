"use client"

import { Moon, Sun } from "lucide-react"
import { useSyncExternalStore } from "react"

import { Button } from "@/components/ui/button"

type ThemeMode = "light" | "dark"

export const THEME_STORAGE_KEY = "coffeeprod.theme"
export const THEME_CHANGE_EVENT = "coffeeprod:theme-change"

export function ThemeToggle() {
  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot
  )

  function toggleTheme() {
    const nextTheme: ThemeMode = theme === "dark" ? "light" : "dark"
    const systemTheme = getSystemTheme()

    document.documentElement.classList.add("theme-transition")
    document.documentElement.classList.toggle("dark", nextTheme === "dark")

    try {
      // 현재 시스템 테마와 일치하는 방향으로 전환하면 오버라이드를 해제해 시스템 추종으로 복귀한다.
      if (nextTheme === systemTheme) {
        window.localStorage.removeItem(THEME_STORAGE_KEY)
        syncColorSchemeMeta("light dark")
      } else {
        window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme)
        syncColorSchemeMeta(nextTheme)
      }
    } catch {
      syncColorSchemeMeta(nextTheme)
    }

    window.dispatchEvent(new CustomEvent(THEME_CHANGE_EVENT))

    window.setTimeout(() => {
      document.documentElement.classList.remove("theme-transition")
    }, 450)
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={toggleTheme}
      aria-label={theme === "dark" ? "라이트 테마로 전환" : "다크 테마로 전환"}
    >
      {theme === "dark" ? <Sun /> : <Moon />}
    </Button>
  )
}

export function subscribeTheme(onStoreChange: () => void) {
  const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)")

  function syncFromStorageOrSystem() {
    const stored = readStoredTheme()
    const useDark = stored === "dark" || (stored === null && mediaQuery.matches)
    document.documentElement.classList.toggle("dark", useDark)
    syncColorSchemeMeta(stored ?? "light dark")
    onStoreChange()
  }

  function handleStorage(event: StorageEvent) {
    if (event.key !== null && event.key !== THEME_STORAGE_KEY) return
    syncFromStorageOrSystem()
  }

  function handleMediaChange() {
    // 저장된 사용자 오버라이드는 시스템 테마가 같아져도 임의로 지우지 않는다.
    if (readStoredTheme() !== null) return
    document.documentElement.classList.toggle("dark", mediaQuery.matches)
    syncColorSchemeMeta("light dark")
    onStoreChange()
  }

  window.addEventListener(THEME_CHANGE_EVENT, onStoreChange)
  window.addEventListener("storage", handleStorage)
  mediaQuery.addEventListener("change", handleMediaChange)

  return () => {
    window.removeEventListener(THEME_CHANGE_EVENT, onStoreChange)
    window.removeEventListener("storage", handleStorage)
    mediaQuery.removeEventListener("change", handleMediaChange)
  }
}

export function getThemeSnapshot(): ThemeMode {
  return document.documentElement.classList.contains("dark") ? "dark" : "light"
}

function getServerThemeSnapshot(): ThemeMode {
  return "light"
}

function getSystemTheme(): ThemeMode {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
}

function readStoredTheme(): ThemeMode | null {
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY)
    return value === "light" || value === "dark" ? value : null
  } catch {
    return null
  }
}

function syncColorSchemeMeta(content: "light dark" | "light" | "dark") {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')
  if (meta) {
    meta.content = content
  }
}

"use client"

import { useSyncExternalStore } from "react"

import { getThemeSnapshot, subscribeTheme } from "@/components/theme-toggle"

type HeroTheme = "system" | "light" | "dark"

export function HomeHeroImage() {
  const theme = useSyncExternalStore<HeroTheme>(
    subscribeTheme,
    getThemeSnapshot,
    getServerHeroTheme
  )

  // <source>를 언마운트하면 하이드레이션 순간 fallback <img>(light)가 추가 요청될 수 있으므로
  // media 조건만 전환해 초기 로드에서 단일 테마 이미지 1장만 네트워크로 내려받는다.
  const darkSourceMedia =
    theme === "system"
      ? "(prefers-color-scheme: dark)"
      : theme === "dark"
        ? "all"
        : "not all"

  return (
    <picture className="home-hero-media">
      <source
        media={darkSourceMedia}
        srcSet="/images/coffeeprod-hero-dark.webp"
      />
      <img
        src="/images/coffeeprod-hero-light.webp"
        alt={
          theme === "dark"
            ? "커피 패키지와 핸드드립 도구가 놓인 어두운 로스터리"
            : "커피 패키지와 핸드드립 도구가 놓인 밝은 로스터리"
        }
        width={1600}
        height={1067}
        fetchPriority="high"
        loading="eager"
        decoding="async"
        className="home-hero-image"
      />
    </picture>
  )
}

function getServerHeroTheme(): HeroTheme {
  return "system"
}

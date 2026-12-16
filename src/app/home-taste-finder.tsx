"use client"

import Link from "next/link"
import { ArrowRight, Coffee, Sparkles } from "lucide-react"
import { type FormEvent, useRef, useState } from "react"

import { LoadingPlaceholder } from "@/components/loading-placeholder"
import { Button } from "@/components/ui/button"
import { sameFormValues } from "@/components/unsaved-changes-provider"
import type { RoastLevel } from "@/lib/api/catalog"
import {
  recommendCoffee,
  type BeanType,
  type CoffeeRecommendation,
} from "@/lib/api/coffee"
import { ApiError } from "@/lib/api/types"
import { getRoastLevelLabel } from "@/lib/coffee-display"
import { coffeePreferenceToQueryString } from "@/lib/coffee-preference"

import { ProductImage } from "./products/product-image"

type TasteState = {
  roastLevel: RoastLevel
  beanType: BeanType
  decaf: boolean
  preferredAcidity: number
  preferredBody: number
  preferredSweetness: number
  preferredAroma: number
}

const initialTaste: TasteState = {
  roastLevel: "MEDIUM",
  beanType: "SINGLE_ORIGIN",
  decaf: false,
  preferredAcidity: 4,
  preferredBody: 4,
  preferredSweetness: 3,
  preferredAroma: 4,
}

type TastePreview = {
  taste: TasteState
  result: CoffeeRecommendation | null
  error: string | null
}

export function HomeTasteFinder() {
  const [taste, setTaste] = useState(initialTaste)
  const [preview, setPreview] = useState<TastePreview | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const pending = useRef(false)
  const currentPreview = preview && sameFormValues(preview.taste, taste) ? preview : null
  const recommendationsHref = `/recommendations${coffeePreferenceToQueryString(taste)}`

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending.current) return
    pending.current = true
    setIsSubmitting(true)
    setPreview(null)

    try {
      const recommendations = await recommendCoffee({ ...taste, limit: 1 })
      setPreview({ taste, result: recommendations[0] ?? null, error: null })
    } catch (error) {
      setPreview({ taste, result: null, error: getRecommendationErrorMessage(error) })
    } finally {
      pending.current = false
      setIsSubmitting(false)
    }
  }

  function updateScore(
    field:
      | "preferredAcidity"
      | "preferredBody"
      | "preferredSweetness"
      | "preferredAroma",
    value: number
  ) {
    setTaste((current) => ({ ...current, [field]: value }))
  }

  return (
    <section id="taste-finder" tabIndex={-1} className="home-taste-section" aria-labelledby="taste-finder-title">
      <div className="home-section-heading">
        <div>
          <h2 id="taste-finder-title">오늘의 취향을 골라보세요</h2>
        </div>
        <p>
          산미와 바디, 향의 균형으로 나에게 맞는 원두를 찾습니다.
        </p>
      </div>

      <div className="home-taste-layout">
        <form className="home-taste-form" onSubmit={handleSubmit}>
          <fieldset>
            <legend>로스트 레벨</legend>
            <div className="taste-segmented-control">
              {(["LIGHT", "MEDIUM", "DARK"] as const).map((level) => (
                <button
                  key={level}
                  type="button"
                  aria-pressed={taste.roastLevel === level}
                  onClick={() =>
                    setTaste((current) => ({
                      ...current,
                      roastLevel: level,
                    }))
                  }
                >
                  {getRoastLevelLabel(level)}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="taste-choice-row">
            <fieldset>
              <legend>원두 타입</legend>
              <div className="taste-segmented-control">
                <button
                  type="button"
                  aria-pressed={taste.beanType === "SINGLE_ORIGIN"}
                  onClick={() =>
                    setTaste((current) => ({
                      ...current,
                      beanType: "SINGLE_ORIGIN",
                    }))
                  }
                >
                  싱글 오리진
                </button>
                <button
                  type="button"
                  aria-pressed={taste.beanType === "BLEND"}
                  onClick={() =>
                    setTaste((current) => ({
                      ...current,
                      beanType: "BLEND",
                    }))
                  }
                >
                  블렌드
                </button>
              </div>
            </fieldset>

            <label className="taste-toggle">
              <span>디카페인</span>
              <input
                type="checkbox"
                checked={taste.decaf}
                onChange={(event) => {
                  const { checked } = event.currentTarget
                  setTaste((current) => ({
                    ...current,
                    decaf: checked,
                  }))
                }}
              />
              <span aria-hidden="true" />
            </label>
          </div>

          <div className="taste-score-grid">
            <TasteScore
              label="산미"
              value={taste.preferredAcidity}
              onChange={(value) => updateScore("preferredAcidity", value)}
            />
            <TasteScore
              label="바디"
              value={taste.preferredBody}
              onChange={(value) => updateScore("preferredBody", value)}
            />
            <TasteScore
              label="단맛"
              value={taste.preferredSweetness}
              onChange={(value) => updateScore("preferredSweetness", value)}
            />
            <TasteScore
              label="향"
              value={taste.preferredAroma}
              onChange={(value) => updateScore("preferredAroma", value)}
            />
          </div>

          <div className="taste-form-actions">
            <Button type="submit" size="lg" disabled={isSubmitting}>
              <Sparkles data-icon="inline-start" />
              {isSubmitting ? "커피를 찾는 중…" : currentPreview?.error ? "다시 찾기" : "내 커피 찾기"}
            </Button>
            <Button variant="ghost" size="lg" asChild>
              <Link href={recommendationsHref}>
                추천 화면 열기
                <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
          </div>
        </form>

        {isSubmitting ? (
          <LoadingPlaceholder label="선택한 조건에 맞는 원두를 찾고 있습니다.">
            <div className="taste-match">
              <div className="taste-match-image bg-muted" />
              <div className="taste-match-copy space-y-3">
                <div className="h-4 w-1/2 rounded bg-muted" />
                <div className="h-6 w-3/4 rounded bg-muted" />
                <div className="h-4 w-2/3 rounded bg-muted" />
              </div>
            </div>
          </LoadingPlaceholder>
        ) : <TasteMatch preview={currentPreview} />}
        <p className="sr-only" role="status">
          {currentPreview?.result ? `선택한 조건으로 ${currentPreview.result.name} 원두를 찾았습니다.`
            : currentPreview && !currentPreview.error ? "조건에 맞는 원두가 없습니다." : ""}
        </p>
      </div>
    </section>
  )
}

function TasteScore({
  label,
  value,
  onChange,
}: {
  label: string
  value: number
  onChange: (value: number) => void
}) {
  return (
    <label className="taste-score">
      <span>
        <strong>{label}</strong>
        <output>{value}</output>
      </span>
      <input
        type="range"
        min="1"
        max="5"
        step="1"
        value={value}
        aria-label={`${label} 선호도`}
        onChange={(event) => onChange(Number(event.currentTarget.value))}
      />
      <span className="taste-score-marks" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
        <i />
      </span>
    </label>
  )
}

function TasteMatch({ preview }: { preview: TastePreview | null }) {
  if (!preview?.result) {
    return (
      <div className="taste-match-empty">
        <Coffee aria-hidden="true" />
        {preview?.error ? (
          <div role="alert">
            <h3>취향에 맞는 원두를 확인하지 못했습니다</h3>
            <p>{preview.error}</p>
          </div>
        ) : preview ? (
          <>
            <h3>조건에 맞는 원두가 없습니다</h3>
            <p>선호 강도나 원두 타입을 바꿔 다시 찾아보세요.</p>
          </>
        ) : (
          <p>조건을 선택하고 내 커피 찾기를 누르면 추천 원두를 볼 수 있습니다.</p>
        )}
      </div>
    )
  }

  const { productId, name, imageUrl, price, coffeeProfileName, weightGrams, recommendationScore, flavorNotes } = preview.result

  return (
    <Link href={`/products/${productId}`} className="taste-match" aria-label={`${name} 상품 보기`}>
      <div className="taste-match-image">
        <ProductImage
          key={imageUrl ?? "taste-match-fallback"}
          src={imageUrl}
          alt=""
          sizes="(max-width: 700px) 120px, 220px"
        />
      </div>
      <div className="taste-match-copy">
        <div className="taste-match-score">
          <strong>{Math.round(recommendationScore)}점</strong>
          <span>추천 점수</span>
        </div>
        <p className="taste-match-profile">{coffeeProfileName}</p>
        <h3>{name}</h3>
        {flavorNotes.length > 0 && (
          <p className="taste-match-notes">
            {flavorNotes
              .slice(0, 3)
              .map((note) => note.name)
              .join(" · ")}
          </p>
        )}
        <div className="taste-match-meta">
          {weightGrams ? <span>{weightGrams}g</span> : null}
          <strong>{price.toLocaleString()}원</strong>
          <ArrowRight aria-hidden="true" />
        </div>
      </div>
    </Link>
  )
}

function getRecommendationErrorMessage(error: unknown) {
  if (error instanceof ApiError) {
    return error.message
  }

  return "추천 요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요."
}

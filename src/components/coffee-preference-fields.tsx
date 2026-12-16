"use client"

import type { RoastLevel } from "@/lib/api/catalog"
import type { BeanType, CoffeeReference } from "@/lib/api/coffee"
import { cn } from "@/lib/utils"

export type CoffeePreferenceFormState = {
  roastLevel: "" | RoastLevel
  beanType: "" | BeanType
  processingMethodId: string
  decaf: "" | "true" | "false"
  preferredAcidity: string
  preferredBody: string
  preferredSweetness: string
  preferredAroma: string
}

export const emptyCoffeePreferenceForm: CoffeePreferenceFormState = {
  roastLevel: "",
  beanType: "",
  processingMethodId: "",
  decaf: "",
  preferredAcidity: "",
  preferredBody: "",
  preferredSweetness: "",
  preferredAroma: "",
}

const roastOptions: Array<{ value: "" | RoastLevel; label: string }> = [
  { value: "", label: "선호 없음" },
  { value: "LIGHT", label: "라이트" },
  { value: "MEDIUM", label: "미디엄" },
  { value: "DARK", label: "다크" },
]

const beanTypeOptions: Array<{ value: "" | BeanType; label: string }> = [
  { value: "", label: "선호 없음" },
  { value: "SINGLE_ORIGIN", label: "싱글 오리진" },
  { value: "BLEND", label: "블렌드" },
]

const decafOptions: Array<{ value: "" | "false" | "true"; label: string }> = [
  { value: "", label: "상관 없음" },
  { value: "false", label: "일반 원두" },
  { value: "true", label: "디카페인" },
]

export function CoffeePreferenceFields({
  value,
  processingMethods,
  disabled = false,
  onChange,
}: {
  value: CoffeePreferenceFormState
  processingMethods: CoffeeReference[]
  disabled?: boolean
  onChange: (nextValue: CoffeePreferenceFormState) => void
}) {
  function updateField<K extends keyof CoffeePreferenceFormState>(
    field: K,
    next: CoffeePreferenceFormState[K]
  ) {
    onChange({
      ...value,
      [field]: next,
    })
  }

  return (
    <div className="taste-preference-fields flex flex-col gap-5">
      <SegmentedChoiceGroup
        legend="로스팅"
        options={roastOptions}
        value={value.roastLevel}
        disabled={disabled}
        onSelect={(next) => updateField("roastLevel", next)}
      />

      <SegmentedChoiceGroup
        legend="원두 구성"
        options={beanTypeOptions}
        value={value.beanType}
        disabled={disabled}
        onSelect={(next) => updateField("beanType", next)}
      />

      <SegmentedChoiceGroup
        legend="디카페인"
        options={decafOptions}
        value={value.decaf}
        disabled={disabled}
        onSelect={(next) => updateField("decaf", next)}
      />

      <fieldset className="min-w-0">
        <legend className="mb-2 text-xs font-bold text-muted-foreground">
          가공 방식
        </legend>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={disabled}
            aria-pressed={value.processingMethodId === ""}
            onClick={() => updateField("processingMethodId", "")}
            className={cn(
              "min-h-10 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50",
              value.processingMethodId === ""
                ? "border-primary bg-primary text-primary-foreground"
                : "border-input bg-card text-secondary-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            선호 없음
          </button>
          {processingMethods.map((method) => {
            const methodId = String(method.id)
            const selected = value.processingMethodId === methodId
            return (
              <button
                key={method.id}
                type="button"
                disabled={disabled}
                aria-pressed={selected}
                onClick={() => updateField("processingMethodId", methodId)}
                className={cn(
                  "min-h-10 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50",
                  selected
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-input bg-card text-secondary-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                {method.name}
              </button>
            )
          })}
        </div>
      </fieldset>

      <fieldset className="min-w-0">
        <legend className="mb-3 text-xs font-bold text-muted-foreground">
          향미 강도 (1~5 · 선택 없음 가능)
        </legend>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <OptionalTasteScore
            label="산미"
            name="preferredAcidity"
            value={value.preferredAcidity}
            disabled={disabled}
            onChange={(next) => updateField("preferredAcidity", next)}
          />
          <OptionalTasteScore
            label="바디"
            name="preferredBody"
            value={value.preferredBody}
            disabled={disabled}
            onChange={(next) => updateField("preferredBody", next)}
          />
          <OptionalTasteScore
            label="단맛"
            name="preferredSweetness"
            value={value.preferredSweetness}
            disabled={disabled}
            onChange={(next) => updateField("preferredSweetness", next)}
          />
          <OptionalTasteScore
            label="향"
            name="preferredAroma"
            value={value.preferredAroma}
            disabled={disabled}
            onChange={(next) => updateField("preferredAroma", next)}
          />
        </div>
      </fieldset>
    </div>
  )
}

function SegmentedChoiceGroup<T extends string>({
  legend,
  options,
  value,
  disabled,
  onSelect,
}: {
  legend: string
  options: Array<{ value: T; label: string }>
  value: T
  disabled: boolean
  onSelect: (next: T) => void
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-xs font-bold text-muted-foreground">
        {legend}
      </legend>
      <div className="taste-segmented-control taste-segmented-compact">
        {options.map((option) => (
          <button
            key={option.label}
            type="button"
            disabled={disabled}
            aria-pressed={value === option.value}
            onClick={() => onSelect(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

function OptionalTasteScore({
  label,
  name,
  value,
  disabled,
  onChange,
}: {
  label: string
  name: string
  value: string
  disabled: boolean
  onChange: (next: string) => void
}) {
  const isSet = value !== ""
  const sliderValue = isSet ? Number(value) : 3

  return (
    <div className="rounded-md border border-border bg-background/60 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <strong className="text-xs font-bold text-foreground">{label}</strong>
          <output
            className={cn(
              "text-xs font-bold tabular-nums",
              isSet ? "text-primary" : "text-muted-foreground"
            )}
          >
            {isSet ? `${value} / 5` : "선호 없음"}
          </output>
        </div>

        <button
          type="button"
          disabled={disabled}
          aria-pressed={!isSet}
          onClick={() => onChange(isSet ? "" : "3")}
          className={cn(
            "min-h-8 rounded border px-2 py-0.5 text-[11px] font-semibold transition-colors disabled:opacity-50",
            !isSet
              ? "border-primary bg-primary/10 text-primary"
              : "border-border bg-card text-muted-foreground hover:text-foreground"
          )}
        >
          {isSet ? "선택 해제" : "선택 없음"}
        </button>
      </div>

      <input
        type="range"
        name={name}
        min={1}
        max={5}
        step={1}
        value={sliderValue}
        disabled={disabled}
        aria-label={`${label} 선호도`}
        aria-valuetext={isSet ? `${value}점 (5점 만점)` : "선호 없음"}
        className={cn(
          "w-full accent-primary",
          !isSet && "opacity-55"
        )}
        onChange={(event) => onChange(event.currentTarget.value)}
        onPointerUp={(event) => {
          if (!isSet) {
            onChange(event.currentTarget.value)
          }
        }}
        onKeyDown={(event) => {
          if (
            !isSet &&
            (event.key === "ArrowLeft" ||
              event.key === "ArrowRight" ||
              event.key === "ArrowUp" ||
              event.key === "ArrowDown")
          ) {
            onChange(String(sliderValue))
          }
        }}
      />

      <div className="mt-1 grid grid-cols-5 text-center text-[11px] tabular-nums">
        {[1, 2, 3, 4, 5].map((score) => {
          const scoreString = String(score)
          const active = value === scoreString
          return (
            <button
              key={score}
              type="button"
              disabled={disabled}
              aria-label={`${label} ${score}점`}
              aria-pressed={active}
              onClick={() => onChange(active ? "" : scoreString)}
              className={cn(
                "min-h-7 rounded text-[11px] font-medium transition-colors disabled:opacity-50",
                active
                  ? "bg-primary/15 font-bold text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              {score}
            </button>
          )
        })}
      </div>
    </div>
  )
}

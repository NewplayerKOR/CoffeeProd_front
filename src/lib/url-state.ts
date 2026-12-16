import type { SalesStatisticsParams, SalesStatisticsUnit } from "@/lib/api/statistics"

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const VALID_STATISTICS_UNITS = new Set<SalesStatisticsUnit>([
  "DAILY",
  "MONTHLY",
  "YEARLY",
])

/**
 * 상품명과 커피 프로필명이 실질적으로 중복될 때 카드 보조 줄 반복 출력을 억제한다.
 */
export function shouldDisplayCoffeeProfile(
  productName: string,
  coffeeProfileName: string | null | undefined
): boolean {
  const normalizedProfile = normalizeComparableText(coffeeProfileName)
  if (!normalizedProfile) {
    return false
  }

  const normalizedName = normalizeComparableText(productName)
  if (!normalizedName) {
    return true
  }

  return !normalizedName.includes(normalizedProfile)
}

/**
 * 1-based URL 페이지 쿼리 파라미터를 0-based API 페이지 인덱스로 파싱한다.
 */
export function parsePositivePageParam(
  value: string | string[] | null | undefined
): number {
  const single = Array.isArray(value) ? value[0] : value
  if (!single || !/^\d+$/.test(single)) {
    return 0
  }

  const parsed = Number(single)
  return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed - 1 : 0
}

/**
 * 0-based API 페이지 인덱스를 1-based URL 쿼리 문자열로 직렬화한다.
 * 첫 페이지(0)는 URL 간결성을 위해 null을 반환해 파라미터를 생략한다.
 */
export function formatPageParam(zeroBasedPage: number): string | null {
  if (!Number.isSafeInteger(zeroBasedPage) || zeroBasedPage <= 0) {
    return null
  }

  return String(zeroBasedPage + 1)
}

/**
 * 매출 통계 URL 쿼리(unit, from, to)를 검증해 안전하게 초기 조회 조건으로 복원한다.
 */
export function parseSalesStatisticsQuery(
  searchParams: { get(name: string): string | null },
  defaults: SalesStatisticsParams
): SalesStatisticsParams {
  const rawUnit = searchParams.get("unit")
  const unit: SalesStatisticsUnit =
    rawUnit && VALID_STATISTICS_UNITS.has(rawUnit as SalesStatisticsUnit)
      ? (rawUnit as SalesStatisticsUnit)
      : defaults.unit

  const rawFrom = searchParams.get("from")
  const rawTo = searchParams.get("to")
  const hasValidRange =
    isValidCalendarDate(rawFrom) &&
    isValidCalendarDate(rawTo) &&
    rawFrom <= rawTo

  return {
    unit,
    from: hasValidRange ? rawFrom : defaults.from,
    to: hasValidRange ? rawTo : defaults.to,
  }
}

export function salesStatisticsToQueryString(
  filters: SalesStatisticsParams
): string {
  const params = new URLSearchParams()
  params.set("unit", filters.unit)
  params.set("from", filters.from)
  params.set("to", filters.to)
  return params.toString()
}

function normalizeComparableText(value: string | null | undefined): string {
  return (value ?? "").replace(/\s+/g, "").toLowerCase()
}

function isValidCalendarDate(value: string | null): value is string {
  if (!value || !ISO_DATE_PATTERN.test(value)) {
    return false
  }

  const [year, month, day] = value.split("-").map(Number)
  const parsed = new Date(Date.UTC(year, month - 1, day))
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  )
}

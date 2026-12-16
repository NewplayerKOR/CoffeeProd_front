import assert from "node:assert/strict"
import test from "node:test"

import {
  formatPageParam,
  parsePositivePageParam,
  parseSalesStatisticsQuery,
  salesStatisticsToQueryString,
  shouldDisplayCoffeeProfile,
} from "../src/lib/url-state.ts"

test("shouldDisplayCoffeeProfile은 상품명에 이미 포함된 프로필명 중복을 억제한다", () => {
  assert.equal(shouldDisplayCoffeeProfile("에티오피아 예가체프 200g", "에티오피아 예가체프"), false)
  assert.equal(shouldDisplayCoffeeProfile("에티오피아예가체프 워시드", "에티오피아 예가체프"), false)
  assert.equal(shouldDisplayCoffeeProfile("하우스 블렌드 500g", "콜롬비아 수프리모"), true)
  assert.equal(shouldDisplayCoffeeProfile("하우스 블렌드", ""), false)
  assert.equal(shouldDisplayCoffeeProfile("하우스 블렌드", null), false)
})

test("parsePositivePageParam과 formatPageParam은 1-based URL 쿼리와 0-based 페이지를 안전하게 왕복한다", () => {
  assert.equal(parsePositivePageParam(undefined), 0)
  assert.equal(parsePositivePageParam("1"), 0)
  assert.equal(parsePositivePageParam("2"), 1)
  assert.equal(parsePositivePageParam(["3", "5"]), 2)
  assert.equal(parsePositivePageParam("0"), 0)
  assert.equal(parsePositivePageParam("-2"), 0)
  assert.equal(parsePositivePageParam("abc"), 0)

  assert.equal(formatPageParam(0), null)
  assert.equal(formatPageParam(-1), null)
  assert.equal(formatPageParam(1), "2")
  assert.equal(formatPageParam(4), "5")
})

test("parseSalesStatisticsQuery는 유효한 unit·날짜 범위를 복원하고 비정상 입력은 기본값으로 폴백한다", () => {
  const defaults = { unit: "DAILY", from: "2026-11-16", to: "2026-12-16" }

  const valid = parseSalesStatisticsQuery(
    new URLSearchParams("unit=MONTHLY&from=2026-01-01&to=2026-06-30"),
    defaults
  )
  assert.deepEqual(valid, {
    unit: "MONTHLY",
    from: "2026-01-01",
    to: "2026-06-30",
  })
  assert.equal(
    salesStatisticsToQueryString(valid),
    "unit=MONTHLY&from=2026-01-01&to=2026-06-30"
  )

  // 역전된 기간과 잘못된 단위는 기본값 유지
  const invalid = parseSalesStatisticsQuery(
    new URLSearchParams("unit=WEEKLY&from=2026-12-20&to=2026-12-01"),
    defaults
  )
  assert.deepEqual(invalid, defaults)

  // 존재하지 않는 달력 날짜(2월 30일)는 거부
  const badCalendar = parseSalesStatisticsQuery(
    new URLSearchParams("unit=YEARLY&from=2026-02-30&to=2026-03-01"),
    defaults
  )
  assert.deepEqual(badCalendar, {
    unit: "YEARLY",
    from: defaults.from,
    to: defaults.to,
  })
})

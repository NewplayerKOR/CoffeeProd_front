import assert from "node:assert/strict"
import test from "node:test"

import {
  coffeePreferenceToQueryString,
  parseCoffeePreferenceQuery,
} from "../src/lib/coffee-preference.ts"

test("홈 취향 상태를 쿼리스트링으로 직렬화하고 추천 폼 초기값으로 복원한다", () => {
  const query = coffeePreferenceToQueryString({
    roastLevel: "MEDIUM",
    beanType: "SINGLE_ORIGIN",
    decaf: false,
    preferredAcidity: 4,
    preferredBody: 3,
    preferredSweetness: 5,
    preferredAroma: 2,
  })

  assert.equal(
    query,
    "?roastLevel=MEDIUM&beanType=SINGLE_ORIGIN&decaf=false&acidity=4&body=3&sweetness=5&aroma=2"
  )

  const parsed = parseCoffeePreferenceQuery(
    Object.fromEntries(new URLSearchParams(query))
  )

  assert.equal(parsed.hasPrefill, true)
  assert.deepEqual(parsed.form, {
    roastLevel: "MEDIUM",
    beanType: "SINGLE_ORIGIN",
    processingMethodId: "",
    decaf: "false",
    preferredAcidity: "4",
    preferredBody: "3",
    preferredSweetness: "5",
    preferredAroma: "2",
  })
})

test("비어 있거나 허용 범위를 벗어난 쿼리 파라미터는 무시하고 안전하게 초기화한다", () => {
  assert.equal(coffeePreferenceToQueryString({}), "")

  const parsed = parseCoffeePreferenceQuery({
    roastLevel: "EXTRA_DARK",
    beanType: ["BLEND", "SINGLE_ORIGIN"],
    processingMethodId: "0",
    decaf: "maybe",
    acidity: "6",
    body: "0",
    sweetness: "3",
    preferredAroma: "5",
  })

  assert.equal(parsed.hasPrefill, true)
  assert.deepEqual(parsed.form, {
    roastLevel: "",
    beanType: "BLEND",
    processingMethodId: "",
    decaf: "",
    preferredAcidity: "",
    preferredBody: "",
    preferredSweetness: "3",
    preferredAroma: "5",
  })

  const empty = parseCoffeePreferenceQuery({ roastLevel: "INVALID", acidity: "9" })
  assert.equal(empty.hasPrefill, false)
})

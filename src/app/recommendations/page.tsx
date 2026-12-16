import type { Metadata } from "next"
import { getProcessingMethods, type CoffeeReference } from "@/lib/api/coffee"
import { ApiError } from "@/lib/api/types"
import { parseCoffeePreferenceQuery } from "@/lib/coffee-preference"

import { RecommendationsView } from "./recommendations-view"

type RecommendationsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export const metadata: Metadata = { title: "취향 추천" }

export default async function RecommendationsPage({
  searchParams,
}: RecommendationsPageProps) {
  const [references, resolvedSearchParams] = await Promise.all([
    loadProcessingMethods(),
    searchParams,
  ])
  const { form: initialForm, hasPrefill } =
    parseCoffeePreferenceQuery(resolvedSearchParams)

  return (
    <RecommendationsView
      initialProcessingMethods={references.data}
      initialReferenceError={references.error}
      initialForm={initialForm}
      hasInitialQuery={hasPrefill}
    />
  )
}

async function loadProcessingMethods(): Promise<{
  data: CoffeeReference[]
  error: string | null
}> {
  try {
    return {
      data: await getProcessingMethods({
        next: { revalidate: 300, tags: ["coffee-references"] },
      }),
      error: null,
    }
  } catch (error) {
    return {
      data: [],
      error:
        error instanceof ApiError
          ? error.message
          : "커피 기준 정보를 불러오지 못했습니다.",
    }
  }
}

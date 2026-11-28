import type { RoastLevel } from "@/lib/api/catalog"

export const profileRoastLevels = ["LIGHT", "MEDIUM", "DARK"] as const

export type ProfileSearchParams = {
  page?: string | string[]
  keyword?: string | string[]
  roastLevel?: string | string[]
}

export type ProfileSearch = { page: number; keyword: string; roastLevel?: RoastLevel }

function firstValue(value?: string | string[]) {
  return Array.isArray(value) ? value[0] : value
}

export function readProfileSearch(params: ProfileSearchParams): ProfileSearch {
  const page = Number(firstValue(params.page))
  const level = firstValue(params.roastLevel)
  return {
    page: Number.isSafeInteger(page) && page >= 0 ? page : 0,
    keyword: firstValue(params.keyword)?.trim() ?? "",
    roastLevel: profileRoastLevels.find((value) => value === level),
  }
}

export function profileHref(search: ProfileSearch, pathname = "/coffee-profiles") {
  const query = new URLSearchParams()
  if (search.keyword) query.set("keyword", search.keyword)
  if (search.roastLevel) query.set("roastLevel", search.roastLevel)
  if (search.page > 0) query.set("page", String(search.page))
  return query.size > 0 ? `${pathname}?${query}` : pathname
}

import type { CoffeePreferenceFormState } from "@/components/coffee-preference-fields"
import type { RoastLevel } from "@/lib/api/catalog"
import type {
  BeanType,
  MemberCoffeePreference,
  MemberCoffeePreferenceRequest,
} from "@/lib/api/coffee"

const validRoastLevels = new Set<RoastLevel>(["LIGHT", "MEDIUM", "DARK"])
const validBeanTypes = new Set<BeanType>(["SINGLE_ORIGIN", "BLEND"])
const validScores = new Set(["1", "2", "3", "4", "5"])

export type TasteQuerySource = {
  roastLevel?: "" | RoastLevel
  beanType?: "" | BeanType
  processingMethodId?: string | number
  decaf?: "" | "true" | "false" | boolean
  preferredAcidity?: string | number
  preferredBody?: string | number
  preferredSweetness?: string | number
  preferredAroma?: string | number
}

export function createEmptyCoffeePreferenceForm(): CoffeePreferenceFormState {
  return {
    roastLevel: "",
    beanType: "",
    processingMethodId: "",
    decaf: "",
    preferredAcidity: "",
    preferredBody: "",
    preferredSweetness: "",
    preferredAroma: "",
  }
}

export function toCoffeePreferencePayload(
  form: CoffeePreferenceFormState
): MemberCoffeePreferenceRequest {
  return {
    ...(form.roastLevel ? { roastLevel: form.roastLevel } : {}),
    ...(form.beanType ? { beanType: form.beanType } : {}),
    ...(form.processingMethodId
      ? { processingMethodId: Number(form.processingMethodId) }
      : {}),
    ...(form.decaf ? { decaf: form.decaf === "true" } : {}),
    ...(form.preferredAcidity
      ? { preferredAcidity: Number(form.preferredAcidity) }
      : {}),
    ...(form.preferredBody
      ? { preferredBody: Number(form.preferredBody) }
      : {}),
    ...(form.preferredSweetness
      ? { preferredSweetness: Number(form.preferredSweetness) }
      : {}),
    ...(form.preferredAroma
      ? { preferredAroma: Number(form.preferredAroma) }
      : {}),
  }
}

export function hasCoffeePreference(payload: MemberCoffeePreferenceRequest) {
  return Object.keys(payload).length > 0
}

export function coffeePreferenceToForm(
  preference: MemberCoffeePreference
): CoffeePreferenceFormState {
  return {
    roastLevel: preference.roastLevel ?? "",
    beanType: preference.beanType ?? "",
    processingMethodId: preference.processingMethod
      ? String(preference.processingMethod.id)
      : "",
    decaf:
      preference.decaf === null ? "" : preference.decaf ? "true" : "false",
    preferredAcidity: preference.preferredAcidity
      ? String(preference.preferredAcidity)
      : "",
    preferredBody: preference.preferredBody
      ? String(preference.preferredBody)
      : "",
    preferredSweetness: preference.preferredSweetness
      ? String(preference.preferredSweetness)
      : "",
    preferredAroma: preference.preferredAroma
      ? String(preference.preferredAroma)
      : "",
  }
}

export function coffeePreferenceToQueryString(source: TasteQuerySource) {
  const params = new URLSearchParams()

  if (source.roastLevel && validRoastLevels.has(source.roastLevel)) {
    params.set("roastLevel", source.roastLevel)
  }
  if (source.beanType && validBeanTypes.has(source.beanType)) {
    params.set("beanType", source.beanType)
  }

  const processingMethodId =
    source.processingMethodId === undefined
      ? ""
      : String(source.processingMethodId)
  if (/^[1-9]\d*$/.test(processingMethodId)) {
    params.set("processingMethodId", processingMethodId)
  }

  if (typeof source.decaf === "boolean") {
    params.set("decaf", String(source.decaf))
  } else if (source.decaf === "true" || source.decaf === "false") {
    params.set("decaf", source.decaf)
  }

  const scorePairs: Array<[string, string | number | undefined]> = [
    ["acidity", source.preferredAcidity],
    ["body", source.preferredBody],
    ["sweetness", source.preferredSweetness],
    ["aroma", source.preferredAroma],
  ]

  for (const [key, rawValue] of scorePairs) {
    if (rawValue === undefined || rawValue === "") continue
    const normalized = String(rawValue)
    if (validScores.has(normalized)) {
      params.set(key, normalized)
    }
  }

  const query = params.toString()
  return query ? `?${query}` : ""
}

export function parseCoffeePreferenceQuery(
  searchParams: Record<string, string | string[] | undefined>
): { form: CoffeePreferenceFormState; hasPrefill: boolean } {
  const form = createEmptyCoffeePreferenceForm()

  const readSingle = (key: string) => {
    const value = searchParams[key]
    return Array.isArray(value) ? value[0] : value
  }

  const roastLevel = readSingle("roastLevel")
  if (roastLevel && validRoastLevels.has(roastLevel as RoastLevel)) {
    form.roastLevel = roastLevel as RoastLevel
  }

  const beanType = readSingle("beanType")
  if (beanType && validBeanTypes.has(beanType as BeanType)) {
    form.beanType = beanType as BeanType
  }

  const processingMethodId = readSingle("processingMethodId")
  if (processingMethodId && /^[1-9]\d*$/.test(processingMethodId)) {
    form.processingMethodId = processingMethodId
  }

  const decaf = readSingle("decaf")
  if (decaf === "true" || decaf === "false") {
    form.decaf = decaf
  }

  const parseScore = (primaryKey: string, aliasKey: string) => {
    const raw = readSingle(primaryKey) ?? readSingle(aliasKey)
    return raw && validScores.has(raw) ? raw : ""
  }

  form.preferredAcidity = parseScore("acidity", "preferredAcidity")
  form.preferredBody = parseScore("body", "preferredBody")
  form.preferredSweetness = parseScore("sweetness", "preferredSweetness")
  form.preferredAroma = parseScore("aroma", "preferredAroma")

  const hasPrefill = Object.values(form).some((value) => value !== "")
  return { form, hasPrefill }
}

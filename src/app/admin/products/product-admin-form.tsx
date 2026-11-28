"use client"

import { useRouter } from "next/navigation"
import { Check, ImageIcon, PackagePlus, RotateCcw } from "lucide-react"
import {
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"

import { Button } from "@/components/ui/button"
import { sameFormValues, useUnsavedChanges } from "@/components/unsaved-changes-provider"
import {
  createAdminProduct,
  getAdminProduct,
  updateAdminProduct,
  type AdminProductRequest,
} from "@/lib/api/admin"
import {
  getAdminCoffeeProfiles,
  type CoffeeProfile,
} from "@/lib/api/coffee"
import {
  getCategories,
  type Category,
  type ProductDetail,
  type RoastLevel,
} from "@/lib/api/catalog"
import { useFormErrorFocus, getNumberInputErrors } from "@/lib/form-feedback"
import { ApiError, validationErrorsToFieldMap } from "@/lib/api/types"
import {
  getProductImageUrlError,
  isApprovedProductImageUrl,
  normalizeProductImageUrl,
  PRODUCT_IMAGE_BASE_URL,
} from "@/lib/product-image-policy"

type ProductAdminFormProps = {
  mode: "create" | "edit"
  productId?: string
}

type ProductFormState = {
  categoryId: string
  coffeeProfileId: string
  sku: string
  weightGrams: string
  name: string
  price: string
  stockQuantity: string
  roastLevel: RoastLevel
  description: string
  image_url: string
}

type ProductFormErrors = Partial<Record<keyof ProductFormState, string>>
type EditConflict =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; version: number; latest: ProductFormState }

const editFieldLabels = {
  categoryId: "카테고리",
  coffeeProfileId: "커피 프로필",
  sku: "SKU",
  weightGrams: "중량(g)",
  name: "상품명",
  price: "가격",
  roastLevel: "로스팅",
  description: "상품 설명",
  image_url: "이미지 URL",
} satisfies Record<Exclude<keyof ProductFormState, "stockQuantity">, string>
type EditField = keyof typeof editFieldLabels
const editFields = Object.keys(editFieldLabels) as EditField[]

const initialFormState: ProductFormState = {
  categoryId: "",
  coffeeProfileId: "",
  sku: "",
  weightGrams: "200",
  name: "",
  price: "",
  stockQuantity: "",
  roastLevel: "MEDIUM",
  description: "",
  image_url: "",
}

const roastLevelOptions = [
  { value: "LIGHT", label: "라이트" },
  { value: "MEDIUM", label: "미디엄" },
  { value: "DARK", label: "다크" },
] satisfies Array<{ value: RoastLevel; label: string }>

const inputClassName =
  "h-10 w-full rounded-lg border border-neutral-300 bg-white px-3 text-sm outline-none transition-colors placeholder:text-neutral-400 focus:border-neutral-950 disabled:bg-neutral-100 disabled:text-neutral-400"
const textareaClassName =
  "min-h-40 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none transition-colors placeholder:text-neutral-400 focus:border-neutral-950 disabled:bg-neutral-100 disabled:text-neutral-400"
const fieldErrorClassName = "mt-1.5 text-xs font-medium text-red-600"

export function ProductAdminForm({ mode, productId }: ProductAdminFormProps) {
  const focusFormError = useFormErrorFocus()
  const router = useRouter()
  const sectionRef = useRef<HTMLElement>(null)
  const [categories, setCategories] = useState<Category[]>([])
  const [coffeeProfiles, setCoffeeProfiles] = useState<CoffeeProfile[]>([])
  const [form, setForm] = useState<ProductFormState>(initialFormState)
  const [savedForm, setSavedForm] = useState<ProductFormState>(initialFormState)
  const [errors, setErrors] = useState<ProductFormErrors>({})
  const [message, setMessage] = useState<string | null>(null)
  const [messageTone, setMessageTone] = useState<"success" | "error">(
    "success"
  )
  const [isLoading, setIsLoading] = useState(mode === "edit")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [initialLoadAttempt, setInitialLoadAttempt] = useState(0)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [editVersion, setEditVersion] = useState<number | null>(null)
  const [conflict, setConflict] = useState<EditConflict | null>(null)
  const saving = useRef(false)
  const comparing = useRef(false)
  const guard = useUnsavedChanges(
    "product",
    "상품 편집",
    !sameFormValues(form, savedForm),
    isSubmitting || isLoading || conflict?.status === "loading"
  )

  const title = useMemo(
    () => (mode === "create" ? "상품 등록" : "상품 수정"),
    [mode]
  )

  useEffect(() => {
    let isActive = true

    async function loadFormData() {
      setIsLoading(true)
      setLoadError(null)

      try {
        const [nextCategories, profilesPage, product] = await Promise.all([
          getCategories(),
          getAdminCoffeeProfiles({ page: 0, size: 100, sort: "profileName,asc" }),
          mode === "edit" && productId
            ? getAdminProduct(productId)
            : Promise.resolve(null),
        ])

        if (!isActive) {
          return
        }

        setCategories(nextCategories)
        setCoffeeProfiles(profilesPage.content)

        if (product) {
          const version = readEditVersion(product.editVersion)
          const initial = toFormState(product)
          setEditVersion(version)
          setForm(initial)
          setSavedForm(initial)
        }
      } catch (error) {
        if (isActive) {
          setLoadError(getAdminErrorMessage(error))
        }
      } finally {
        if (isActive) {
          setIsLoading(false)
        }
      }
    }

    void loadFormData()

    return () => {
      isActive = false
    }
  }, [mode, productId, initialLoadAttempt])

  function handleInputChange(
    event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) {
    const field = event.currentTarget.name as keyof ProductFormState
    const { value } = event.currentTarget

    setForm((current) => ({
      ...current,
      [field]: value,
    }))
    setErrors((current) => ({
      ...current,
      [field]: undefined,
    }))
    setMessage(null)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving.current || isLoading || loadError || conflict) return
    if (mode === "edit" && (!productId || editVersion === null)) return

    const nextErrors = {
      ...getNumberInputErrors(event.currentTarget),
      ...validateProductForm(form),
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      setMessageTone("error")
      setMessage("상품 입력값을 다시 확인해 주세요.")
      focusFormError(sectionRef.current)
      return
    }

    const payload = toProductRequest(form)

    saving.current = true
    setIsSubmitting(true)
    setErrors({})
    setMessage(null)

    try {
      if (mode === "edit" && productId && editVersion !== null) {
        const product = await updateAdminProduct(productId, { ...payload, editVersion })
        const updated = toFormState(product)
        setEditVersion(readEditVersion(product.editVersion))
        setForm(updated)
        setSavedForm(updated)
        guard.markSaved()
        setMessageTone("success")
        setMessage("상품 정보를 수정했습니다.")
      } else {
        await createAdminProduct(payload)
        setSavedForm(form)
        guard.markSaved()
        router.replace("/admin/products")
      }
    } catch (error) {
      if (error instanceof ApiError) {
        if (productId && error.httpStatus === 409 && error.errors?.some(({ field }) => field === "editVersion")) {
          focusFormError(sectionRef.current)
          await loadLatestForComparison(productId)
          return
        }
        const fields = validationErrorsToFieldMap(error.errors)
        setErrors({ ...fields, image_url: fields.image_url ?? fields.imageUrl })
      }
      focusFormError(sectionRef.current)
      setMessageTone("error")
      setMessage(getAdminErrorMessage(error))
    } finally {
      saving.current = false
      setIsSubmitting(false)
    }
  }

  async function loadLatestForComparison(id: string) {
    if (comparing.current) return
    comparing.current = true
    setConflict({ status: "loading" })
    try {
      const product = await getAdminProduct(id)
      setConflict({
        status: "ready",
        version: readEditVersion(product.editVersion),
        latest: toFormState(product),
      })
    } catch (error) {
      setConflict({ status: "error", message: getAdminErrorMessage(error) })
    } finally {
      comparing.current = false
    }
  }

  function reopenWithLatestVersion() {
    if (conflict?.status !== "ready") return
    const localEdits = Object.fromEntries(editFields
      .filter((field) => form[field] !== savedForm[field])
      .map((field) => [field, form[field]]))
    setSavedForm(conflict.latest)
    setEditVersion(conflict.version)
    setForm({ ...conflict.latest, ...localEdits })
    setConflict(null)
    setMessageTone("success")
    setMessage("최신 정보에 입력하신 변경 사항을 적용했습니다. 내용을 확인한 뒤 저장해 주세요.")
    focusFormError(sectionRef.current, "product-form-message")
  }

  function formatEditField(field: EditField, value: string) {
    if (!value) return "미지정"
    if (field === "roastLevel") return roastLevelOptions.find((option) => option.value === value)?.label ?? value
    if (field === "categoryId") return categories.find(({ id }) => String(id) === value)?.name ?? value
    if (field === "coffeeProfileId") return coffeeProfiles.find(({ id }) => String(id) === value)?.profileName ?? value
    return value
  }

  async function resetForm() {
    if (!(await guard.confirmDiscard())) return
    setForm(initialFormState)
    setErrors({})
    setMessage(null)
  }

  return (
    <section ref={sectionRef} className="rounded-lg border border-neutral-200 bg-white p-5 shadow-sm">
      <div className="flex items-center gap-2">
        <PackagePlus className="size-5 text-neutral-500" />
        <h2 className="text-lg font-bold">{title}</h2>
      </div>

      {message && (
        <p
          id="product-form-message"
          className={
            messageTone === "success"
              ? "mt-4 rounded-lg border border-green-200 bg-green-50 p-3 text-sm font-medium text-green-700"
              : "mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700"
          }
          tabIndex={-1}
          data-form-error={messageTone === "error" ? true : undefined}
          role={messageTone === "error" ? "alert" : "status"}
        >
          {message}
        </p>
      )}

      {conflict && (
        <section aria-labelledby="product-conflict-title" className="mt-4 min-w-0 rounded-lg border bg-muted p-4">
          <h3 id="product-conflict-title" className="font-bold">
            편집 중 상품 정보가 변경되었습니다.
          </h3>
          <p className="mt-1 text-sm" role="alert" tabIndex={-1} data-form-error>
            입력을 유지했습니다. 최신 정보와 비교한 뒤 다시 저장할 수 있습니다.
          </p>
          {conflict.status === "loading" && (
            <p role="status" className="mt-2 text-sm">최신 상품 정보를 확인하고 있습니다.</p>
          )}
          {conflict.status === "error" && (
            <div className="mt-3">
              <p className="status-error text-sm" role="alert">{conflict.message}</p>
              <Button type="button" variant="outline" className="touch-control mt-3" onClick={() => productId && void loadLatestForComparison(productId)}>
                최신 상품 정보 다시 조회
              </Button>
            </div>
          )}
          {conflict.status === "ready" && (
            <>
              <dl className="mt-3 space-y-2 text-sm [overflow-wrap:anywhere]">
                {editFields.filter((field) => savedForm[field] !== conflict.latest[field]).map((field) => (
                  <div key={field} className="rounded border bg-card p-3">
                    <dt className="font-semibold">{editFieldLabels[field]}</dt>
                    <dd>최신 값 · {formatEditField(field, conflict.latest[field])}</dd>
                    <dd>내 입력 · {formatEditField(field, form[field])}</dd>
                  </div>
                ))}
              </dl>
              <Button type="button" variant="outline" className="touch-control mt-3" onClick={reopenWithLatestVersion}>
                최신 버전으로 다시 편집
              </Button>
            </>
          )}
        </section>
      )}

      {isLoading ? (
        <p className="mt-5 text-sm text-neutral-600">
          상품 입력 정보를 불러오고 있습니다.
        </p>
      ) : loadError ? (
        <div className="mt-4">
          <p className="status-error rounded-lg border p-3 text-sm" role="alert">{loadError}</p>
          <Button type="button" variant="outline" className="touch-control mt-3" onClick={() => setInitialLoadAttempt((attempt) => attempt + 1)}>
            상품 정보 다시 조회
          </Button>
        </div>
      ) : (
        <form noValidate aria-label={title} className="mt-5 grid gap-5 md:grid-cols-2" onSubmit={handleSubmit}>
          <Field name="categoryId" label="카테고리" error={errors.categoryId}>
            <select
              id="product-categoryId"
              name="categoryId"
              required
              aria-describedby={errors.categoryId ? "product-categoryId-error" : undefined}
              value={form.categoryId}
              disabled={isSubmitting}
              className={inputClassName}
              aria-invalid={Boolean(errors.categoryId)}
              onChange={handleInputChange}
            >
              <option value="">카테고리 선택</option>
              {categories.map((category) => (
                <option key={category.id} value={String(category.id)}>
                  {category.name}
                </option>
              ))}
            </select>
          </Field>

          <Field name="roastLevel" label="로스팅" error={errors.roastLevel}>
            <select
              id="product-roastLevel"
              name="roastLevel"
              required
              aria-describedby={errors.roastLevel ? "product-roastLevel-error" : undefined}
              value={form.roastLevel}
              disabled={isSubmitting}
              className={inputClassName}
              aria-invalid={Boolean(errors.roastLevel)}
              onChange={handleInputChange}
            >
              {roastLevelOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </Field>

          <Field name="coffeeProfileId" label="커피 프로필" error={errors.coffeeProfileId}>
            <select
              id="product-coffeeProfileId"
              name="coffeeProfileId"
              aria-describedby={errors.coffeeProfileId ? "product-coffeeProfileId-error" : undefined}
              value={form.coffeeProfileId}
              disabled={isSubmitting}
              className={inputClassName}
              aria-invalid={Boolean(errors.coffeeProfileId)}
              onChange={handleInputChange}
            >
              <option value="">연결하지 않음</option>
              {coffeeProfiles.map((profile) => (
                <option key={profile.id} value={String(profile.id)}>
                  {profile.profileName}
                </option>
              ))}
            </select>
          </Field>

          <TextField
            label="SKU"
            name="sku"
            value={form.sku}
            error={errors.sku}
            disabled={isSubmitting}
            placeholder="COFFEE-BLEND-200"
            onChange={handleInputChange}
          />
          <TextField
            label="중량(g)"
            name="weightGrams"
            type="number"
            min={1}
            value={form.weightGrams}
            error={errors.weightGrams}
            disabled={isSubmitting}
            placeholder="200"
            onChange={handleInputChange}
          />

          <TextField
            label="상품명"
            name="name"
            value={form.name}
            error={errors.name}
            disabled={isSubmitting}
            placeholder="예: House Blend"
            onChange={handleInputChange}
          />
          <TextField
            label="가격"
            name="price"
            type="number"
            min={1}
            value={form.price}
            error={errors.price}
            disabled={isSubmitting}
            placeholder="15000"
            onChange={handleInputChange}
          />
          <TextField
            label="재고 수량"
            name="stockQuantity"
            type="number"
            min={0}
            value={form.stockQuantity}
            error={errors.stockQuantity}
            disabled={isSubmitting}
            readOnly={mode === "edit"}
            description={mode === "edit" ? "현재 재고입니다. 상품 목록에서 입고 수량을 추가할 수 있습니다." : undefined}
            placeholder="20"
            onChange={handleInputChange}
          />
          <TextField
            label="이미지 URL"
            name="image_url"
            value={form.image_url}
            error={errors.image_url}
            disabled={isSubmitting}
            placeholder={`${PRODUCT_IMAGE_BASE_URL}so001-l-v1.webp`}
            description="비워 두거나 승인된 R2 카탈로그의 버전 WebP URL을 입력합니다."
            type="url"
            maxLength={500}
            onChange={handleInputChange}
          />

          <Field
            name="description"
            label="상품 설명"
            error={errors.description}
            className="md:col-span-2"
          >
            <textarea
              id="product-description"
              name="description"
              aria-describedby={errors.description ? "product-description-error" : undefined}
              value={form.description}
              disabled={isSubmitting}
              className={textareaClassName}
              aria-invalid={Boolean(errors.description)}
              onChange={handleInputChange}
            />
          </Field>

          <div className="flex flex-wrap gap-2 md:col-span-2">
            <Button type="submit" className="touch-control" disabled={isSubmitting || conflict !== null}>
              <Check data-icon="inline-start" />
              {isSubmitting ? "저장 중" : "저장"}
            </Button>
            {mode === "create" && (
              <Button
                type="button"
                variant="outline"
                disabled={isSubmitting}
                onClick={resetForm}
              >
                <RotateCcw data-icon="inline-start" />
                초기화
              </Button>
            )}
            {isApprovedProductImageUrl(form.image_url.trim()) && (
              <Button type="button" variant="outline" asChild>
                <a href={form.image_url} target="_blank" rel="noreferrer">
                  <ImageIcon data-icon="inline-start" />
                  이미지 확인
                </a>
              </Button>
            )}
          </div>
        </form>
      )}
    </section>
  )
}

function Field({
  name,
  label,
  error,
  className,
  children,
}: {
  name: keyof ProductFormState
  label: string
  error?: string
  className?: string
  children: ReactNode
}) {
  return (
    <div className={className ? `block ${className}` : "block"}>
      <label htmlFor={`product-${name}`} className="mb-2 block text-sm font-semibold">{label}</label>
      {children}
      {error && <p id={`product-${name}-error`} className={fieldErrorClassName}>{error}</p>}
    </div>
  )
}

function TextField({
  label,
  name,
  value,
  error,
  disabled,
  readOnly,
  placeholder,
  description,
  type = "text",
  min,
  maxLength,
  onChange,
}: {
  label: string
  name: keyof ProductFormState
  value: string
  error?: string
  disabled: boolean
  readOnly?: boolean
  placeholder?: string
  description?: string
  type?: "text" | "number" | "url"
  min?: number
  maxLength?: number
  onChange: (
    event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => void
}) {
  return (
    <Field name={name} label={label} error={error}>
      <input
        id={`product-${name}`}
        name={name}
        required={["sku", "weightGrams", "name", "price"].includes(name)}
        aria-describedby={[description ? `product-${name}-hint` : "", error ? `product-${name}-error` : ""].filter(Boolean).join(" ") || undefined}
        // Let the shared URL policy normalize whitespace before validation.
        type={type === "url" ? "text" : type}
        inputMode={type === "url" ? "url" : undefined}
        min={min}
        maxLength={maxLength}
        value={value}
        disabled={disabled}
        readOnly={readOnly}
        className={inputClassName}
        placeholder={placeholder}
        aria-invalid={Boolean(error)}
        onChange={onChange}
      />
      {description && (
        <span id={`product-${name}-hint`} className="mt-1.5 block text-xs leading-5 text-neutral-500">
          {description}
        </span>
      )}
    </Field>
  )
}

function validateProductForm(values: ProductFormState) {
  const errors: ProductFormErrors = {}
  const categoryId = Number(values.categoryId)
  const coffeeProfileId = Number(values.coffeeProfileId)
  const weightGrams = Number(values.weightGrams)
  const price = Number(values.price)
  const stockQuantity = Number(values.stockQuantity)

  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    errors.categoryId = "카테고리를 선택해 주세요."
  }

  if (
    values.coffeeProfileId &&
    (!Number.isInteger(coffeeProfileId) || coffeeProfileId <= 0)
  ) {
    errors.coffeeProfileId = "유효한 커피 프로필을 선택해 주세요."
  }

  if (!/^[A-Z0-9][A-Z0-9_-]{0,63}$/.test(values.sku.trim())) {
    errors.sku = "SKU는 영문 대문자, 숫자, 하이픈, 밑줄만 사용할 수 있습니다."
  }

  if (!Number.isInteger(weightGrams) || weightGrams <= 0) {
    errors.weightGrams = "중량은 1g 이상의 정수로 입력해 주세요."
  }

  if (!values.name.trim()) {
    errors.name = "상품명을 입력해 주세요."
  }

  if (!Number.isInteger(price) || price <= 0) {
    errors.price = "가격은 1원 이상의 정수로 입력해 주세요."
  }

  if (!Number.isInteger(stockQuantity) || stockQuantity < 0) {
    errors.stockQuantity = "재고 수량은 0 이상의 정수로 입력해 주세요."
  }

  const imageUrlError = getProductImageUrlError(values.image_url)

  if (imageUrlError) {
    errors.image_url = imageUrlError
  }

  return errors
}

function toProductRequest(values: ProductFormState): AdminProductRequest {
  return {
    categoryId: Number(values.categoryId),
    coffeeProfileId: values.coffeeProfileId
      ? Number(values.coffeeProfileId)
      : null,
    sku: values.sku.trim(),
    weightGrams: Number(values.weightGrams),
    name: values.name.trim(),
    price: Number(values.price),
    stockQuantity: Number(values.stockQuantity),
    roastLevel: values.roastLevel,
    description: values.description.trim(),
    image_url: normalizeProductImageUrl(values.image_url),
  }
}

function toFormState(product: ProductDetail): ProductFormState {
  return {
    categoryId: String(product.categoryId),
    coffeeProfileId: product.coffeeProfile
      ? String(product.coffeeProfile.id)
      : "",
    sku: product.sku,
    weightGrams: String(product.weightGrams),
    name: product.name,
    price: String(product.price),
    stockQuantity: String(product.stockQuantity),
    roastLevel: product.roastLevel,
    description: product.description ?? "",
    image_url: product.imageUrl ?? "",
  }
}

function getAdminErrorMessage(error: unknown) {
  if (error instanceof ApiError) {
    return error.message
  }

  return "관리자 요청을 처리하지 못했습니다."
}

function readEditVersion(version: number) {
  if (!Number.isSafeInteger(version) || version < 0) {
    throw new ApiError({
      kind: "PROTOCOL_ERROR",
      httpStatus: 200,
      message: "상품 편집 버전을 확인하지 못했습니다. 상품 정보를 다시 조회해 주세요.",
    })
  }
  return version
}

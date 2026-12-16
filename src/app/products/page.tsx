import type { Metadata } from "next"
import Link from "next/link"
import {
  ArrowLeft,
  ArrowRight,
  Search,
  SlidersHorizontal,
} from "lucide-react"

import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { RetryRouteButton } from "@/components/retry-route-button"
import { Button } from "@/components/ui/button"
import {
  getCategories,
  getProducts,
  type Category,
  type ProductListItem,
  type ProductListParams,
  type RoastLevel,
} from "@/lib/api/catalog"
import {
  getCoffeeProfile,
  getProcessingMethods,
  type BeanType,
  type CoffeeProfile,
  type CoffeeReference,
} from "@/lib/api/coffee"
import type { PageResponse } from "@/lib/api/types"
import { shouldDisplayCoffeeProfile } from "@/lib/url-state"

import { ProductImage } from "./product-image"
import { ProductFilterControls } from "./product-filter-controls"
import { ProductResultsFocus } from "./product-results-focus"

const roastLevelOptions = [
  { value: "LIGHT", label: "라이트" },
  { value: "MEDIUM", label: "미디엄" },
  { value: "DARK", label: "다크" },
] satisfies Array<{ value: RoastLevel; label: string }>

const sortOptions = [
  { value: "createdAt,desc", label: "최신순" },
  { value: "price,asc", label: "가격 낮은순" },
  { value: "price,desc", label: "가격 높은순" },
]

const defaultPage = 0
const defaultSize = 12
const defaultSort = "createdAt,desc"

type ProductsPageSearchParams = {
  categoryId?: string | string[]
  coffeeProfileId?: string | string[]
  processingMethodId?: string | string[]
  beanType?: string | string[]
  decaf?: string | string[]
  roastLevel?: string | string[]
  keyword?: string | string[]
  page?: string | string[]
  size?: string | string[]
  sort?: string | string[]
}

type ProductsPageProps = {
  searchParams: Promise<ProductsPageSearchParams>
}

type ProductListState = {
  categories: Category[]
  processingMethods: CoffeeReference[]
  activeCoffeeProfile: CoffeeProfile | null
  products: PageResponse<ProductListItem> | null
  categoriesError: string | null
  processingMethodsError: string | null
  productsError: string | null
}

export const metadata: Metadata = { title: "상품 목록" }

export default async function ProductsPage({ searchParams }: ProductsPageProps) {
  const rawSearchParams = await searchParams
  const filters = parseProductFilters(rawSearchParams)
  const listState = await loadProductList(filters.apiParams)
  const products = listState.products?.content ?? []
  const hasActiveFilters = Boolean(
    filters.keyword ||
    filters.categoryId !== undefined ||
    filters.coffeeProfileId !== undefined ||
    filters.processingMethodId !== undefined ||
    filters.beanType ||
    filters.decaf !== undefined ||
    filters.roastLevel
  )

  const activeFilterCount = [
    filters.categoryId !== undefined,
    filters.coffeeProfileId !== undefined,
    filters.processingMethodId !== undefined,
    Boolean(filters.beanType),
    filters.decaf !== undefined,
    Boolean(filters.roastLevel),
  ].filter(Boolean).length

  return (
    <main className="catalog-page flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader />
      <div className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <section className="catalog-intro mb-8 sm:mb-10">
          <h1 className="text-3xl font-bold break-keep text-balance sm:text-4xl">
            오늘의 원두를 고르세요
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground break-keep">
            원산지와 가공 방식, 로스팅과 향의 균형을 비교해 나에게 맞는
            커피를 발견해 보세요.
          </p>
        </section>

        <section className="catalog-search mb-6 border-y border-border py-5 sm:mb-8">
          <form action="/products" className="flex flex-col gap-3 md:flex-row">
            {filters.categoryId !== undefined && (
              <input
                type="hidden"
                name="categoryId"
                value={String(filters.categoryId)}
              />
            )}
            {filters.coffeeProfileId !== undefined && (
              <input
                type="hidden"
                name="coffeeProfileId"
                value={String(filters.coffeeProfileId)}
              />
            )}
            {filters.processingMethodId !== undefined && (
              <input
                type="hidden"
                name="processingMethodId"
                value={String(filters.processingMethodId)}
              />
            )}
            {filters.beanType && (
              <input type="hidden" name="beanType" value={filters.beanType} />
            )}
            {filters.decaf !== undefined && (
              <input type="hidden" name="decaf" value={String(filters.decaf)} />
            )}
            {filters.roastLevel && (
              <input
                type="hidden"
                name="roastLevel"
                value={filters.roastLevel}
              />
            )}
            <input type="hidden" name="sort" value={filters.sort} />
            <input type="hidden" name="size" value={String(filters.size)} />

            <label className="sr-only" htmlFor="keyword">
              상품명 검색
            </label>
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-neutral-300 bg-white px-3">
              <Search className="size-4 text-muted-foreground" />
              <input
                id="keyword"
                name="keyword"
                type="search"
                defaultValue={filters.keyword}
                placeholder="상품명 검색"
                className="h-10 w-full border-0 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
            </div>

            <Button type="submit">검색</Button>
            {hasActiveFilters && (
              <Button type="button" variant="outline" asChild>
                <Link href={clearProductFiltersHref(filters.urlParams)}>
                  초기화
                </Link>
              </Button>
            )}
          </form>
        </section>

        <section
          aria-labelledby="desktop-filter-heading"
          className="catalog-filters catalog-desktop-filters mb-8 rounded-lg border border-border bg-card p-5"
        >
          <div className="catalog-filters-header">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="size-4 text-muted-foreground" aria-hidden="true" />
              <h2 id="desktop-filter-heading" className="text-sm font-bold">
                상품 필터
              </h2>
              {activeFilterCount > 0 && (
                <span className="rounded-full bg-primary/15 px-2 py-0.5 text-xs font-semibold text-primary tabular-nums">
                  {activeFilterCount}개 적용
                </span>
              )}
            </div>
            {hasActiveFilters && (
              <Button type="button" variant="ghost" size="sm" asChild>
                <Link href={clearProductFiltersHref(filters.urlParams)}>
                  필터 초기화
                </Link>
              </Button>
            )}
          </div>
          <div className="catalog-filter-content">
          <FilterGroup label="카테고리">
            <FilterLink
              href={buildProductsHref(filters.urlParams, {
                categoryId: undefined,
                page: undefined,
              })}
              active={filters.categoryId === undefined}
            >
              전체
            </FilterLink>
            {listState.categories.map((category) => (
              <FilterLink
                key={category.id}
                href={buildProductsHref(filters.urlParams, {
                  categoryId: String(category.id),
                  page: undefined,
                })}
                active={filters.categoryId === category.id}
              >
                {category.name}
              </FilterLink>
            ))}
          </FilterGroup>

          {filters.coffeeProfileId !== undefined && (
            <FilterGroup label="커피 프로필">
              <FilterLink
                href={buildProductsHref(filters.urlParams, {
                  coffeeProfileId: undefined,
                  page: undefined,
                })}
                active={false}
              >
                {listState.activeCoffeeProfile?.profileName ??
                  `프로필 #${filters.coffeeProfileId}`}
                ×
              </FilterLink>
            </FilterGroup>
          )}

          <FilterGroup label="가공 방식">
            <FilterLink
              href={buildProductsHref(filters.urlParams, {
                processingMethodId: undefined,
                page: undefined,
              })}
              active={filters.processingMethodId === undefined}
            >
              전체
            </FilterLink>
            {listState.processingMethods.map((method) => (
              <FilterLink
                key={method.id}
                href={buildProductsHref(filters.urlParams, {
                  processingMethodId: String(method.id),
                  page: undefined,
                })}
                active={filters.processingMethodId === method.id}
              >
                {method.name}
              </FilterLink>
            ))}
          </FilterGroup>

          <FilterGroup label="원두 구성">
            <FilterLink
              href={buildProductsHref(filters.urlParams, {
                beanType: undefined,
                page: undefined,
              })}
              active={!filters.beanType}
            >
              전체
            </FilterLink>
            <FilterLink
              href={buildProductsHref(filters.urlParams, {
                beanType: "SINGLE_ORIGIN",
                page: undefined,
              })}
              active={filters.beanType === "SINGLE_ORIGIN"}
            >
              싱글 오리진
            </FilterLink>
            <FilterLink
              href={buildProductsHref(filters.urlParams, {
                beanType: "BLEND",
                page: undefined,
              })}
              active={filters.beanType === "BLEND"}
            >
              블렌드
            </FilterLink>
          </FilterGroup>

          <FilterGroup label="디카페인">
            <FilterLink
              href={buildProductsHref(filters.urlParams, {
                decaf: undefined,
                page: undefined,
              })}
              active={filters.decaf === undefined}
            >
              전체
            </FilterLink>
            <FilterLink
              href={buildProductsHref(filters.urlParams, {
                decaf: "false",
                page: undefined,
              })}
              active={filters.decaf === false}
            >
              일반 원두
            </FilterLink>
            <FilterLink
              href={buildProductsHref(filters.urlParams, {
                decaf: "true",
                page: undefined,
              })}
              active={filters.decaf === true}
            >
              디카페인
            </FilterLink>
          </FilterGroup>

          <FilterGroup label="로스팅">
            <FilterLink
              href={buildProductsHref(filters.urlParams, {
                roastLevel: undefined,
                page: undefined,
              })}
              active={!filters.roastLevel}
            >
              전체
            </FilterLink>
            {roastLevelOptions.map((option) => (
              <FilterLink
                key={option.value}
                href={buildProductsHref(filters.urlParams, {
                  roastLevel: option.value,
                  page: undefined,
                })}
                active={filters.roastLevel === option.value}
              >
                {option.label}
              </FilterLink>
            ))}
          </FilterGroup>

          </div>
        </section>

        <ProductFilterControls
          key={JSON.stringify(filters.urlParams)}
          params={filters.urlParams}
          categories={listState.categories}
          methods={listState.processingMethods}
          profileName={listState.activeCoffeeProfile?.profileName ?? null}
          total={listState.products?.totalElements ?? null}
        />

        {(listState.categoriesError || listState.processingMethodsError) && (
          <div className="mb-5 flex flex-wrap items-center gap-3 border-l-2 border-amber-500 py-2 pl-4 text-sm" role="alert">
            <p>일부 필터를 불러오지 못했습니다. 다시 시도해 주세요.</p>
            <RetryRouteButton />
          </div>
        )}

        <section className="mb-5 flex flex-wrap items-center justify-between gap-3">
          {listState.products ? (
            <>
              <p className="text-sm text-muted-foreground tabular-nums">
                총 <span className="font-semibold text-foreground">{listState.products.totalElements.toLocaleString()}</span>개 상품
              </p>
              <p className="text-sm text-muted-foreground tabular-nums">
                {filters.page + 1} / {Math.max(listState.products.totalPages, 1)}페이지
              </p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">상품 수를 확인할 수 없습니다.</p>
          )}
        </section>

        {listState.productsError && (
          <section className="mb-6 border-l-2 border-red-500 py-2 pl-4" role="alert">
            <h2 className="text-lg font-semibold">상품을 불러오지 못했습니다.</h2>
            <p className="mt-1 text-sm text-neutral-600">{listState.productsError}</p>
            <div className="mt-4"><RetryRouteButton /></div>
          </section>
        )}

        {!listState.productsError && <ProductResultsFocus page={filters.page} />}
        {!listState.productsError && <section id="catalog-results" tabIndex={-1} className="catalog-grid grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {products.map((product, index) => {
            const showProfile = shouldDisplayCoffeeProfile(
              product.name,
              product.coffeeProfileName
            )
            const isSoldOut = product.status === "SOLD_OUT"

            return (
              <Link
                key={product.id}
                href={`/products/${product.id}`}
                className="catalog-card group overflow-hidden transition-colors"
              >
                <div className="aspect-square bg-muted md:aspect-[4/3]">
                  <ProductImage
                    src={product.imageUrl}
                    alt={product.name}
                    sizes="(max-width: 700px) 50vw, (max-width: 1024px) 33vw, 25vw"
                    loading={index < 2 ? "eager" : "lazy"}
                    fetchPriority={index === 0 ? "high" : undefined}
                    className={isSoldOut ? "opacity-75" : undefined}
                  />
                </div>

                <div className="catalog-card-copy flex min-h-36 flex-col p-3 md:min-h-52 md:p-5">
                  <div className="mb-2 flex min-w-0 flex-wrap items-center gap-1.5 md:mb-3 md:gap-2">
                    <span className="catalog-card-category max-w-full rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-secondary-foreground md:px-2.5 md:py-1">
                      {product.categoryName}
                    </span>
                    {isSoldOut && (
                      <span className="rounded-full border border-destructive/30 bg-destructive/10 px-2 py-0.5 text-xs font-semibold text-destructive md:px-2.5 md:py-1">
                        품절
                      </span>
                    )}
                  </div>

                  <h2 className="catalog-card-title break-keep [overflow-wrap:anywhere] text-sm font-semibold leading-5 md:text-lg">
                    {product.name}
                  </h2>
                  {showProfile && (
                    <p className="catalog-card-profile mt-1 break-keep text-xs text-muted-foreground md:text-sm">
                      {product.coffeeProfileName}
                    </p>
                  )}
                  <p className="catalog-card-variant mt-1 text-xs text-muted-foreground tabular-nums md:text-sm">
                    {getRoastLevelLabel(product.roastLevel)} · {product.weightGrams}g
                  </p>

                  <div className="mt-auto flex items-center justify-between gap-2 pt-4 md:gap-3 md:pt-5">
                    <span className="catalog-card-price text-sm font-bold tabular-nums md:text-base">
                      {product.price.toLocaleString()}원
                    </span>
                    <span className="hidden text-sm font-medium text-muted-foreground group-hover:text-foreground sm:inline">
                      상세보기
                    </span>
                  </div>
                </div>
              </Link>
            )
          })}
        </section>}

        {products.length === 0 && !listState.productsError && (
          <section className="border-t border-neutral-200 py-8">
            <h2 className="text-xl font-semibold">{hasActiveFilters ? "조건에 맞는 상품이 없습니다." : "아직 둘러볼 상품이 없습니다."}</h2>
            <p className="mt-2 text-sm text-neutral-600">{hasActiveFilters ? "검색어나 필터 조건을 바꿔 보세요." : "새 상품이 등록되면 이곳에서 만나볼 수 있습니다."}</p>
            <Button className="mt-5" variant="outline" asChild>
              <Link href={hasActiveFilters ? clearProductFiltersHref(filters.urlParams) : "/"}>
                {hasActiveFilters ? "조건 초기화" : "메인으로 이동"}
              </Link>
            </Button>
          </section>
        )}

        {listState.products && listState.products.totalPages > 1 && (
          <nav
            className="catalog-pagination mt-8 flex items-center justify-center gap-2"
            aria-label="상품 목록 페이지"
          >
            <Button
              variant="outline"
              disabled={listState.products.first}
              asChild={!listState.products.first}
            >
              {listState.products.first ? (
                <span>
                  <ArrowLeft data-icon="inline-start" />
                  이전
                </span>
              ) : (
                <Link
                  href={`${buildProductsHref(filters.urlParams, {
                    page: String(Math.max(filters.page - 1, 0)),
                  })}#catalog-results`}
                >
                  <ArrowLeft data-icon="inline-start" />
                  이전
                </Link>
              )}
            </Button>

            {getPageNumbers(listState.products.totalPages, filters.page).map(
              (pageNumber) => (
                <Button
                  key={pageNumber}
                  className="catalog-page-number"
                  variant={pageNumber === filters.page ? "default" : "outline"}
                  size="sm"
                  asChild
                >
                  <Link
                    aria-label={`${pageNumber + 1}페이지`}
                    aria-current={pageNumber === filters.page ? "page" : undefined}
                    href={`${buildProductsHref(filters.urlParams, {
                      page: String(pageNumber),
                    })}#catalog-results`}
                  >
                    {pageNumber + 1}
                  </Link>
                </Button>
              )
            )}
            <span className="catalog-page-status tabular-nums" aria-live="polite">
              {filters.page + 1} / {listState.products.totalPages}
            </span>

            <Button
              variant="outline"
              disabled={listState.products.last}
              asChild={!listState.products.last}
            >
              {listState.products.last ? (
                <span>
                  다음
                  <ArrowRight data-icon="inline-end" />
                </span>
              ) : (
                <Link
                  href={`${buildProductsHref(filters.urlParams, {
                    page: String(filters.page + 1),
                  })}#catalog-results`}
                >
                  다음
                  <ArrowRight data-icon="inline-end" />
                </Link>
              )}
            </Button>
          </nav>
        )}
      </div>
      <SiteFooter />
    </main>
  )
}

function FilterGroup({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <div
      className="grid min-w-0 gap-2 lg:grid-cols-[112px_minmax(0,1fr)] lg:items-start lg:gap-4"
      role="group"
      aria-label={label}
    >
      <div className="pt-1 text-xs font-semibold text-muted-foreground lg:pt-2.5">
        {label}
      </div>
      <div className="catalog-filter-options">{children}</div>
    </div>
  )
}

function FilterLink({
  href,
  active,
  children,
}: {
  href: string
  active: boolean
  children: React.ReactNode
}) {
  return (
    <Link
      href={href}
      className="catalog-filter-option"
      aria-current={active ? "true" : undefined}
    >
      <span>{children}</span>
    </Link>
  )
}

async function loadProductList(
  params: ProductListParams
): Promise<ProductListState> {
  const [categoriesResult, processingMethodsResult, profileResult, productsResult] =
    await Promise.allSettled([
    getCategories({
      next: { revalidate: 300, tags: ["public-categories"] },
    }),
    getProcessingMethods({
      next: { revalidate: 300, tags: ["coffee-references"] },
    }),
    params.coffeeProfileId
      ? getCoffeeProfile(params.coffeeProfileId, {
          next: { revalidate: 60, tags: ["coffee-profiles"] },
        })
      : Promise.resolve(null),
    getProducts(params, {
      next: { revalidate: 60, tags: ["public-products"] },
    }),
  ])

  return {
    categories:
      categoriesResult.status === "fulfilled" ? categoriesResult.value : [],
    processingMethods:
      processingMethodsResult.status === "fulfilled"
        ? processingMethodsResult.value
        : [],
    activeCoffeeProfile:
      profileResult.status === "fulfilled" ? profileResult.value : null,
    products: productsResult.status === "fulfilled" ? productsResult.value : null,
    categoriesError:
      categoriesResult.status === "rejected"
        ? "카테고리 목록을 불러오지 못했습니다."
        : null,
    processingMethodsError:
      processingMethodsResult.status === "rejected"
        ? "가공 방식 목록을 불러오지 못했습니다."
        : null,
    productsError:
      productsResult.status === "rejected"
        ? "상품 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요."
        : null,
  }
}

function parseProductFilters(searchParams: ProductsPageSearchParams) {
  const categoryId = parsePositiveInteger(firstParam(searchParams.categoryId))
  const coffeeProfileId = parsePositiveInteger(
    firstParam(searchParams.coffeeProfileId)
  )
  const processingMethodId = parsePositiveInteger(
    firstParam(searchParams.processingMethodId)
  )
  const beanType = parseBeanType(firstParam(searchParams.beanType))
  const decaf = parseBoolean(firstParam(searchParams.decaf))
  const roastLevel = parseRoastLevel(firstParam(searchParams.roastLevel))
  const keyword = (firstParam(searchParams.keyword) ?? "").trim()
  const page = parseNonNegativeInteger(firstParam(searchParams.page)) ?? defaultPage
  const size = parsePositiveInteger(firstParam(searchParams.size)) ?? defaultSize
  const sort = parseSort(firstParam(searchParams.sort))

  const apiParams: ProductListParams = {
    page,
    size,
    sort,
  }

  if (categoryId !== undefined) {
    apiParams.categoryId = categoryId
  }

  if (coffeeProfileId !== undefined) {
    apiParams.coffeeProfileId = coffeeProfileId
  }

  if (processingMethodId !== undefined) {
    apiParams.processingMethodId = processingMethodId
  }

  if (beanType) {
    apiParams.beanType = beanType
  }

  if (decaf !== undefined) {
    apiParams.decaf = decaf
  }

  if (roastLevel) {
    apiParams.roastLevel = roastLevel
  }

  if (keyword) {
    apiParams.keyword = keyword
  }

  const urlParams: Record<string, string | undefined> = {
    ...Object.fromEntries(
      Object.entries(searchParams).map(([key, value]) => [key, firstParam(value)])
    ),
    categoryId: categoryId === undefined ? undefined : String(categoryId),
    coffeeProfileId:
      coffeeProfileId === undefined ? undefined : String(coffeeProfileId),
    processingMethodId:
      processingMethodId === undefined ? undefined : String(processingMethodId),
    beanType,
    decaf: decaf === undefined ? undefined : String(decaf),
    roastLevel,
    keyword: keyword || undefined,
    page: page === defaultPage ? undefined : String(page),
    size: size === defaultSize ? undefined : String(size),
    sort: sort === defaultSort ? undefined : sort,
  }

  return {
    apiParams,
    urlParams,
    categoryId,
    coffeeProfileId,
    processingMethodId,
    beanType,
    decaf,
    roastLevel,
    keyword,
    page,
    size,
    sort,
  }
}

function parseBeanType(value: string | undefined): BeanType | undefined {
  return value === "SINGLE_ORIGIN" || value === "BLEND" ? value : undefined
}

function parseBoolean(value: string | undefined) {
  if (value === "true") {
    return true
  }

  if (value === "false") {
    return false
  }

  return undefined
}

function buildProductsHref(
  currentParams: Record<string, string | undefined>,
  overrides: Record<string, string | undefined> = {}
) {
  const params = new URLSearchParams()
  const mergedParams = {
    ...currentParams,
    ...overrides,
  }

  for (const [key, value] of Object.entries(mergedParams)) {
    if (value !== undefined && value !== "") {
      params.set(key, value)
    }
  }

  const queryString = params.toString()

  return queryString ? `/products?${queryString}` : "/products"
}

function clearProductFiltersHref(currentParams: Record<string, string | undefined>) {
  return buildProductsHref(currentParams, {
    categoryId: undefined,
    coffeeProfileId: undefined,
    processingMethodId: undefined,
    beanType: undefined,
    decaf: undefined,
    roastLevel: undefined,
    keyword: undefined,
    page: undefined,
  })
}

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value
}

function parsePositiveInteger(value: string | undefined) {
  if (!value) {
    return undefined
  }

  const parsed = Number(value)

  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined
}

function parseNonNegativeInteger(value: string | undefined) {
  if (!value) {
    return undefined
  }

  const parsed = Number(value)

  return Number.isInteger(parsed) && parsed >= 0 ? parsed : undefined
}

function parseRoastLevel(value: string | undefined): RoastLevel | undefined {
  if (value === "LIGHT" || value === "MEDIUM" || value === "DARK") {
    return value
  }

  return undefined
}

function parseSort(value: string | undefined) {
  return sortOptions.some((option) => option.value === value)
    ? value
    : defaultSort
}

function getRoastLevelLabel(roastLevel: RoastLevel) {
  return (
    roastLevelOptions.find((option) => option.value === roastLevel)?.label ??
    roastLevel
  )
}

function getPageNumbers(totalPages: number, currentPage: number) {
  const firstPage = Math.max(currentPage - 2, 0)
  const lastPage = Math.min(firstPage + 5, totalPages)

  return Array.from(
    { length: lastPage - firstPage },
    (_, index) => firstPage + index
  )
}

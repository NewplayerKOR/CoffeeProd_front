import type { Metadata } from "next"
import Link from "next/link"
import { ArrowDown, ArrowRight } from "lucide-react"
import { Suspense } from "react"

import { LoadingPlaceholder } from "@/components/loading-placeholder"
import { RetryRouteButton } from "@/components/retry-route-button"
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { Button } from "@/components/ui/button"
import { getProducts, type ProductListItem } from "@/lib/api/catalog"
import { getRoastLevelLabel } from "@/lib/coffee-display"
import { shouldDisplayCoffeeProfile } from "@/lib/url-state"

import { HomeFeatureCards } from "./home-feature-cards"
import { HomeHeroImage } from "./home-hero-image"
import { HomeSlider, type HomeSlide } from "./home-slider"
import { HomeTasteFinder } from "./home-taste-finder"
import { PortfolioNotice } from "./portfolio-notice"
import { ProductImage } from "./products/product-image"

export const metadata: Metadata = { title: "홈 | CoffeeProd" }

export default function Home() {
  return (
    <main className="home-page">
      <SiteHeader />
      <PortfolioNotice />

      <section className="home-editorial-hero" aria-labelledby="home-title">
        <HomeHeroImage />
        <div className="home-hero-scrim" aria-hidden="true" />

        <div className="home-hero-content">
          <h1 id="home-title" translate="no">
            CoffeeProd
          </h1>
          <p className="home-hero-copy break-keep text-balance">
            당신의 취향이 머무는 한 잔을 찾습니다.
          </p>
          <div className="home-hero-actions">
            <Button size="lg" asChild>
              <Link href="#taste-finder">
                취향으로 커피 찾기
                <ArrowDown data-icon="inline-end" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <div className="home-content-band">
        <HomeTasteFinder />
      </div>

      <section className="home-products-section" aria-labelledby="home-products-title">
        <div className="home-section-heading home-products-heading">
          <div>
            <h2 id="home-products-title">최근 등록된 원두</h2>
          </div>
          <Button variant="ghost" asChild>
            <Link href="/products">
              전체 상품 보기
              <ArrowRight data-icon="inline-end" />
            </Link>
          </Button>
        </div>

        <Suspense fallback={<RecentProductsPlaceholder />}>
          <RecentProducts />
        </Suspense>
      </section>

      <section className="home-journal-section" aria-labelledby="home-journal-title">
        <div className="home-section-heading">
          <h2 id="home-journal-title" className="break-keep">
            <span translate="no">CoffeeProd</span> 이용 안내
          </h2>
        </div>
        <HomeSlider slides={homeSlides} />
      </section>

      <HomeFeatureCards />
      <SiteFooter />
    </main>
  )
}

async function RecentProducts() {
  const featuredProducts = await loadFeaturedProducts()
  if (!featuredProducts) {
    return (
      <div className="home-empty-state">
        <p className="mb-3" role="alert">최근 등록된 원두를 불러오지 못했습니다.</p>
        <RetryRouteButton />
      </div>
    )
  }

  if (featuredProducts.length === 0) {
    return (
      <div className="home-empty-state">
        <p>아직 최근 등록된 원두가 없습니다.</p>
        <Button className="mt-3" variant="outline" asChild>
          <Link href="/coffee-profiles">커피 프로필 둘러보기</Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="editorial-product-grid">
      {featuredProducts.map((product) => {
        const showProfile = shouldDisplayCoffeeProfile(
          product.name,
          product.coffeeProfileName
        )
        const isSoldOut = product.status === "SOLD_OUT"

        return (
          <Link
            key={product.id}
            href={`/products/${product.id}`}
            className="editorial-product"
          >
            <div className="editorial-product-image">
              <ProductImage
                src={product.imageUrl}
                alt=""
                sizes="(max-width: 700px) 50vw, 25vw"
                className={isSoldOut ? "opacity-75" : undefined}
              />
            </div>
            <div className="editorial-product-copy">
              <p className="tabular-nums">
                {product.categoryName} · {getRoastLevelLabel(product.roastLevel)}
                {isSoldOut ? " · 품절" : ""}
              </p>
              <h3 className="break-keep">{product.name}</h3>
              <span className="tabular-nums">
                {showProfile
                  ? `${product.coffeeProfileName} · ${product.weightGrams}g`
                  : `${product.weightGrams}g`}
              </span>
              <strong className="tabular-nums">
                {product.price.toLocaleString()}원
              </strong>
            </div>
          </Link>
        )
      })}
    </div>
  )
}

function RecentProductsPlaceholder() {
  return (
    <LoadingPlaceholder label="최근 등록된 원두를 불러오는 중입니다.">
      <div className="editorial-product-grid">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="editorial-product">
            <div className="editorial-product-image bg-muted" />
            <div className="editorial-product-copy space-y-3">
              <div className="h-3 w-1/2 rounded bg-muted" />
              <div className="h-6 w-4/5 rounded bg-muted" />
              <div className="h-4 w-3/5 rounded bg-muted" />
              <div className="h-5 w-1/3 rounded bg-muted" />
            </div>
          </div>
        ))}
      </div>
    </LoadingPlaceholder>
  )
}

const homeSlides: HomeSlide[] = [
  {
    id: "event-taste",
    eyebrow: "취향 추천",
    title: "취향을 기록하면 선택이 쉬워집니다",
    description:
      "산미, 바디, 단맛과 향의 선호도를 바탕으로 현재 판매 가능한 커피를 추천합니다.",
    href: "/recommendations",
    imageUrl: "/images/coffeeprod-hero-light.webp",
    ctaLabel: "취향 추천 시작",
  },
  {
    id: "event-account",
    eyebrow: "회원 서비스",
    title: "좋아하는 커피를 다음 한 잔으로 이어가세요",
    description:
      "회원 취향을 저장하고 배송지, 장바구니와 주문 내역을 한 흐름으로 관리할 수 있습니다.",
    href: "/login",
    imageUrl: "/images/coffeeprod-hero-dark.webp",
    ctaLabel: "로그인",
    authenticatedHref: "/me",
    authenticatedCtaLabel: "마이페이지",
    authenticatedDescription:
      "저장한 커피 취향, 배송지, 장바구니와 주문 내역을 마이페이지에서 한 흐름으로 관리하세요.",
  },
]

async function loadFeaturedProducts(): Promise<ProductListItem[] | null> {
  try {
    const products = await getProducts(
      {
        page: 0,
        size: 4,
        sort: "createdAt,desc",
      },
      {
        next: { revalidate: 60, tags: ["public-products"] },
      }
    )

    return products.content
  } catch {
    return null
  }
}

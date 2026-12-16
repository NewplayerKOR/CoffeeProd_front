import Image from "next/image"
import Link from "next/link"
import { ArrowRight, Coffee, CreditCard, MapPin, PackageCheck, ShoppingCart } from "lucide-react"

import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { Button } from "@/components/ui/button"

import { AboutSectionNavigation } from "./about-section-navigation"

const values = [
  {
    title: "원두를 고르는 순간",
    description:
      "좋아하는 향과 로스팅을 천천히 살펴보며 오늘의 취향에 맞는 원두를 발견하세요.",
    icon: Coffee,
  },
  {
    title: "주문이 편안해지는 순간",
    description:
      "원하는 분쇄도와 수량을 고르고, 배송지를 입력하는 주문 과정을 체험해 보세요.",
    icon: ShoppingCart,
  },
  {
    title: "주문 흐름을 경험하는 순간",
    description:
      "결제와 주문 내역 확인까지, 포트폴리오에 구현한 구매 흐름을 살펴보세요. 실제 판매와 배송은 진행하지 않습니다.",
    icon: CreditCard,
  },
]

const flowSteps = [
  { label: "원두 고르기", icon: Coffee },
  { label: "취향 담기", icon: ShoppingCart },
  { label: "배송지 선택", icon: MapPin },
  { label: "결제 과정 체험", icon: CreditCard },
  { label: "주문 내역 확인", icon: PackageCheck },
]

export function AboutExperience() {
  return (
    <main className="about-experience min-h-dvh">
      <SiteHeader />
      <AboutSectionNavigation />

      <section id="intro" tabIndex={-1} className="about-section about-section-hero relative flex min-h-[min(42rem,80svh)] items-end px-4 py-16 sm:px-6 md:py-24">
        <Image
          src="/images/coffeeprod-hero-dark.webp"
          alt=""
          fill
          sizes="100vw"
          quality={75}
          fetchPriority="high"
          className="about-hero-image object-cover object-center"
        />
        <div className="about-hero-shade absolute inset-0" />
        <div className="about-hero-fade absolute inset-x-0 bottom-0 h-48" />
        <div className="about-section-content relative mx-auto w-full max-w-[1320px]">
          <div className="max-w-3xl">
            <p className="about-accent text-sm font-semibold"><span translate="no">CoffeeProd</span>의 이야기</p>
            <h1 className="mt-5 text-3xl leading-tight font-bold break-keep text-balance sm:text-4xl md:text-7xl">
              오늘의 취향에 꼭 맞는 커피를 만나는 시간.
            </h1>
            <p className="about-hero-copy mt-6 max-w-2xl text-lg leading-8 break-keep">
              원두를 고르는 설렘부터 향긋한 한 잔이 완성되는 순간까지,
              <span translate="no">CoffeeProd</span>가 당신의 커피 여정을 함께합니다.
            </p>
          </div>
        </div>
      </section>

      <section id="state" tabIndex={-1} className="about-section about-section-dark px-6 py-16 md:py-24">
        <div className="about-section-content mx-auto grid w-full max-w-[1320px] items-center gap-10 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
          <div>
            <p className="about-accent text-sm font-semibold">우리가 지키는 약속</p>
            <h2 className="mt-4 text-3xl leading-tight font-bold md:text-5xl">
              좋은 커피를 만나는 모든 순간이 자연스럽도록.
            </h2>
          </div>

          <div className="grid gap-4">
            {values.map(({ title, description, icon: Icon }) => (
              <article key={title} className="about-value-card flex items-start gap-4 border-b py-5">
                <div className="about-value-icon grid size-11 shrink-0 place-items-center">
                  <Icon className="size-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-xl font-bold">{title}</h3>
                  <p className="about-copy-muted mt-2 text-sm leading-6">{description}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="flow" tabIndex={-1} className="about-section about-section-light relative border-y">
        <div className="about-section-content relative mx-auto w-full max-w-[1320px] px-6 py-16 md:py-24">
          <p className="about-light-kicker text-sm font-semibold">원두에서 한 잔까지</p>
          <h2 className="mt-4 max-w-3xl text-3xl leading-tight font-bold md:text-5xl">
            당신의 한 잔이 찾아오는 길을 정성스럽게 잇습니다.
          </h2>
          <ol className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {flowSteps.map(({ label, icon: Icon }, index) => (
              <li key={label} className="about-flow-card relative rounded-lg border p-5">
                <div className="about-flow-icon grid size-12 place-items-center rounded-lg">
                  <Icon className="size-5" aria-hidden="true" />
                </div>
                <p className="about-light-muted mt-5 text-sm font-medium">{index + 1}단계</p>
                <h3 className="mt-1 text-xl font-bold">{label}</h3>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="detail" tabIndex={-1} className="about-section about-section-deep px-6 py-16 md:py-24">
        <div className="about-section-content mx-auto grid w-full max-w-[1320px] items-center gap-10 lg:grid-cols-2">
          <div>
            <p className="about-accent text-sm font-semibold">함께 이어지는 시간</p>
            <h2 className="mt-4 text-3xl leading-tight font-bold md:text-5xl">
              좋은 경험은 주문 이후에도 이어집니다.
            </h2>
            <p className="about-copy-muted mt-6 text-base leading-8">
              장바구니부터 결제와 주문 내역 확인까지, CoffeeProd에 구현한 흐름을 체험해 보세요. 실제 판매와 배송은 진행하지 않습니다.
            </p>
            <Button className="mt-8" asChild>
              <Link href="/products">
                나의 원두 찾기
                <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
          </div>
          <div className="about-detail-media relative flex min-h-80 items-end overflow-hidden rounded-lg border p-4 md:p-6">
            <Image
              src="/images/coffeeprod-hero-dark.webp"
              alt=""
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              quality={75}
              className="object-cover object-center opacity-70"
            />
            <div className="about-detail-shade absolute inset-0" />
            <div className="about-detail-caption relative w-full rounded-lg p-5 backdrop-blur">
              <p className="about-accent text-sm font-medium">주문 이후에도</p>
              <h3 className="mt-2 text-2xl font-bold">멈춘 주문도 편안하게 이어서</h3>
              <p className="about-copy-muted mt-3 text-sm leading-6">
                잠시 결제를 멈췄더라도 걱정하지 마세요. 주문 내역에서 다시
                이어가거나 마음이 바뀌면 편하게 취소할 수 있습니다.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section id="end" tabIndex={-1} className="about-section about-section-end border-t py-16 md:py-24">
        <div className="about-section-content mx-auto flex w-full max-w-3xl flex-col items-center px-6 text-center">
          <PackageCheck className="about-accent size-10" aria-hidden="true" />
          <h2 className="mt-5 text-3xl font-bold sm:text-4xl" translate="no">CoffeeProd</h2>
          <p className="about-copy-muted mt-4 text-base leading-7">
            평범한 하루에도 오래 기억될 향이 있습니다.<br />
            당신의 취향에 머무는 한 잔을 CoffeeProd에서 만나보세요.
          </p>
          <Button className="mt-8" variant="secondary" asChild>
            <Link href="/">메인으로</Link>
          </Button>
        </div>
      </section>
      <SiteFooter />
    </main>
  )
}

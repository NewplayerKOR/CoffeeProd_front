import type { Metadata } from "next"
import Form from "next/form"
import Link from "next/link"
import { ArrowLeft, ArrowRight, Search, Sparkles } from "lucide-react"
import { Suspense } from "react"

import { RetryRouteButton } from "@/components/retry-route-button"
import { ProfileListSkeleton } from "@/components/site-page-loading"
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { Button } from "@/components/ui/button"
import {
  getBrewMethods,
  getCoffeeProfiles,
  getCoffeeVarieties,
  getFlavorNotes,
  getProcessingMethods,
  type CoffeeReference,
} from "@/lib/api/coffee"
import { getBeanTypeLabel, getRoastLevelLabel } from "@/lib/coffee-display"

import { profileHref, profileRoastLevels, readProfileSearch, type ProfileSearch, type ProfileSearchParams } from "./profile-search"

type CoffeeProfilesPageProps = {
  searchParams: Promise<ProfileSearchParams>
}

export const metadata: Metadata = { title: "커피 프로필 목록" }

export default async function CoffeeProfilesPage({
  searchParams,
}: CoffeeProfilesPageProps) {
  const search = readProfileSearch(await searchParams)

  return (
    <main className="profiles-page min-h-screen bg-neutral-50 text-neutral-950">
      <SiteHeader />
      <div className="mx-auto w-full max-w-[1320px] px-6 py-12">
        <section className="mb-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-4xl font-bold">커피를 이해하는 기준</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-neutral-600">
              원산지와 가공 방식, 향미와 추천 추출법으로 CoffeeProd의 원두
              기준을 살펴봅니다.
            </p>
          </div>
          <Button asChild>
            <Link href="/recommendations">
              <Sparkles data-icon="inline-start" />
              취향 추천 받기
            </Link>
          </Button>
        </section>

        <search aria-label="커피 프로필 검색" className="mb-8 rounded-lg border border-border bg-card p-4">
          <Form key={profileHref(search)} action="/coffee-profiles" className="grid gap-4 lg:grid-cols-2">
            <div className="min-w-0">
              <label htmlFor="profile-keyword" className="mb-2 block text-sm font-semibold">프로필 이름</label>
              <input id="profile-keyword" name="keyword" type="search" defaultValue={search.keyword} enterKeyHint="search" className="h-11 w-full min-w-0 rounded-md border border-input bg-background px-3 text-base" />
            </div>
            <fieldset className="min-w-0">
              <legend className="mb-2 text-sm font-semibold">로스팅</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(["", ...profileRoastLevels] as const).map((level) => (
                  <label key={level} className="catalog-filter-option">
                    <input type="radio" name="roastLevel" value={level} defaultChecked={(search.roastLevel ?? "") === level} className="sr-only" />
                    <span>{level ? getRoastLevelLabel(level) : "전체"}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="flex flex-wrap gap-2 lg:col-span-2">
              <Button type="submit">
                <Search data-icon="inline-start" /> 검색
              </Button>
              {(search.keyword || search.roastLevel) && (
                <Button variant="outline" asChild><Link href="/coffee-profiles">조건 초기화</Link></Button>
              )}
            </div>
          </Form>
        </search>
        <Suspense key={profileHref(search)} fallback={<ProfileListSkeleton />}>
          <ProfileResults search={search} />
        </Suspense>
      </div>
      <SiteFooter />
    </main>
  )
}

async function ProfileResults({ search }: { search: ProfileSearch }) {
  const { page, keyword, roastLevel } = search
  const result = await loadProfiles(search)
  const data = result.data
  return (
    <>
      {!data ? (
        <div className="status-error rounded-lg border p-4">
          <p className="mb-3 text-sm font-medium" role="alert">커피 프로필을 불러오지 못했습니다.</p>
          <RetryRouteButton />
        </div>
      ) : (
        <>
          <p className="mb-4 text-sm font-semibold">{data.totalElements.toLocaleString()}개 프로필</p>
          {data.content.length > 0 && (
          <section className="profile-card-grid grid gap-px border-y border-neutral-200 bg-neutral-200 sm:grid-cols-2 lg:grid-cols-3">
            {data.content.map((profile) => (
              <Link
                key={profile.id}
                href={profileHref(search, `/coffee-profiles/${profile.id}`)}
                className="group flex min-h-64 min-w-0 flex-col bg-white p-6 [overflow-wrap:anywhere] transition-colors hover:bg-neutral-50"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-medium text-neutral-600">
                    {getBeanTypeLabel(profile.beanType)}
                  </span>
                  <span className="text-xs font-medium text-neutral-500">
                    {getRoastLevelLabel(profile.roastLevel)}
                  </span>
                </div>
                <h2 className="mt-5 text-lg font-bold">{profile.profileName}</h2>
                <p className="mt-2 line-clamp-3 text-sm leading-6 text-neutral-600">
                  {profile.summary || "향미와 추출 정보를 확인해 보세요."}
                </p>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {profile.flavorNotes.slice(0, 3).map((note) => (
                    <span
                      key={note.flavorNoteId}
                      className="rounded-full border border-neutral-200 px-2 py-1 text-xs text-neutral-500"
                    >
                      {note.name}
                    </span>
                  ))}
                </div>
                <span className="mt-auto flex items-center gap-1 pt-5 text-sm font-medium text-neutral-500 group-hover:text-neutral-950">
                  자세히 보기
                  <ArrowRight className="size-4" />
                </span>
              </Link>
            ))}
          </section>
          )}

          {data.content.length === 0 && (
            <div className="rounded-lg border border-neutral-200 bg-white p-8 text-center text-sm text-muted-foreground">
              <p>{data.totalElements ? "이 페이지에 커피 프로필이 없습니다." : keyword || roastLevel ? "조건에 맞는 커피 프로필이 없습니다." : "등록된 커피 프로필이 없습니다."}</p>
              <Button variant="outline" className="mt-4" asChild>
                <Link href={data.totalElements ? profileHref({ ...search, page: 0 }) : keyword || roastLevel ? "/coffee-profiles" : "/products"}>
                  {data.totalElements ? "첫 페이지로 이동" : keyword || roastLevel ? "전체 프로필 보기" : "상품 둘러보기"}
                </Link>
              </Button>
            </div>
          )}

          {data.totalPages > 1 && page < data.totalPages && (
            <nav className="mt-8 flex items-center justify-center gap-2" aria-label="커피 프로필 페이지">
              {data.first ? (
                <Button type="button" variant="outline" disabled><ArrowLeft data-icon="inline-start" /> 이전</Button>
              ) : (
                <Button variant="outline" asChild>
                  <Link href={profileHref({ ...search, page: page - 1 })}>
                    <ArrowLeft data-icon="inline-start" /> 이전
                  </Link>
                </Button>
              )}
              <span className="px-3 text-sm text-neutral-600">
                {data.number + 1} / {data.totalPages}
              </span>
              {data.last ? (
                <Button type="button" variant="outline" disabled>다음 <ArrowRight data-icon="inline-end" /></Button>
              ) : (
                <Button variant="outline" asChild>
                  <Link href={profileHref({ ...search, page: page + 1 })}>
                    다음 <ArrowRight data-icon="inline-end" />
                  </Link>
                </Button>
              )}
            </nav>
          )}
        </>
      )}

      <section className="mt-10 border-y border-neutral-200 py-6">
        <div className="mb-4">
          <p className="text-sm font-medium text-neutral-500">Coffee Data</p>
          <h2 className="mt-1 text-xl font-bold">커피 데이터 가이드</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <ReferenceGroup title="가공 방식" references={result.references.processingMethods} />
          <ReferenceGroup title="향미" references={result.references.flavorNotes} />
          <ReferenceGroup title="추천 추출" references={result.references.brewMethods} />
          <ReferenceGroup title="품종" references={result.references.varieties} />
        </div>
      </section>

    </>
  )
}

async function loadProfiles({ page, keyword, roastLevel }: ProfileSearch) {
  const [profiles, processingMethods, flavorNotes, brewMethods, varieties] =
    await Promise.allSettled([
      getCoffeeProfiles(
        { page, size: 12, sort: "createdAt,desc", keyword: keyword || undefined, roastLevel },
        keyword ? { cache: "no-store" } : { next: { revalidate: 60, tags: ["coffee-profiles"] } }
      ),
      getProcessingMethods({
        next: { revalidate: 300, tags: ["coffee-references"] },
      }),
      getFlavorNotes({
        next: { revalidate: 300, tags: ["coffee-references"] },
      }),
      getBrewMethods({
        next: { revalidate: 300, tags: ["coffee-references"] },
      }),
      getCoffeeVarieties({
        next: { revalidate: 300, tags: ["coffee-references"] },
      }),
    ])

  return {
    data: profiles.status === "fulfilled" ? profiles.value : null,
    references: {
      processingMethods:
        processingMethods.status === "fulfilled" ? processingMethods.value : [],
      flavorNotes: flavorNotes.status === "fulfilled" ? flavorNotes.value : [],
      brewMethods: brewMethods.status === "fulfilled" ? brewMethods.value : [],
      varieties: varieties.status === "fulfilled" ? varieties.value : [],
    },
  }
}

function ReferenceGroup({
  title,
  references,
}: {
  title: string
  references: CoffeeReference[]
}) {
  return (
    <article>
      <h3 className="text-sm font-bold">{title}</h3>
      <div className="mt-3 flex max-h-28 flex-wrap content-start gap-1.5 overflow-y-auto">
        {references.map((reference) => (
          <span
            key={reference.id}
            title={reference.description ?? reference.name}
            className="rounded-full border border-neutral-200 bg-white px-2 py-1 text-xs text-neutral-600"
          >
            {reference.name}
          </span>
        ))}
        {references.length === 0 && (
          <span className="text-xs text-neutral-400">등록 정보 없음</span>
        )}
      </div>
    </article>
  )
}

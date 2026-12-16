import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { LoadingPlaceholder, PreferenceFormPlaceholder } from "@/components/loading-placeholder"

type PageLayout = "catalog" | "profiles" | "profile-detail" | "recommendations" | "coffee-preference"

export function SitePageLoading({ detail = false, layout = "catalog" }: { detail?: boolean; layout?: PageLayout }) {
  if (layout !== "catalog") {
    const isPreference = layout === "recommendations" || layout === "coffee-preference"
    return (
      <main className="flex min-h-screen flex-col bg-background text-foreground">
        <SiteHeader />
        <div className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-8 sm:px-6 sm:py-12">
          {layout !== "profile-detail" && (
            <div className="mb-10 space-y-3 loading-placeholder" aria-hidden="true">
              <div className="h-10 w-full max-w-md rounded bg-muted" />
              <div className="h-4 w-full max-w-xl rounded bg-muted" />
            </div>
          )}
          {isPreference ? <PreferenceFormPlaceholder recommendations={layout === "recommendations"} />
            : layout === "profiles" ? <ProfileListSkeleton withFilters />
            : <ProfileDetailSkeleton />}
        </div>
        <SiteFooter />
      </main>
    )
  }

  return (
    <main className="flex min-h-screen flex-col bg-neutral-50 text-neutral-950">
      <SiteHeader />
      <p className="sr-only" role="status">페이지를 불러오는 중입니다.</p>
      <div
        className="mx-auto w-full max-w-[1320px] flex-1 motion-safe:animate-pulse px-4 py-8 sm:px-6 sm:py-12"
        aria-busy="true"
      >
        <div className="h-3 w-28 rounded-sm bg-neutral-200" />
        <div className="mt-4 h-10 w-full max-w-md rounded-sm bg-neutral-200" />
        <div className="mt-4 h-4 w-full max-w-xl rounded-sm bg-neutral-200" />

        {detail ? <DetailSkeleton /> : <ListSkeleton />}
      </div>
      <SiteFooter />
    </main>
  )
}

export function ProfileListSkeleton({ withFilters = false }: { withFilters?: boolean }) {
  return (
    <LoadingPlaceholder label="커피 프로필을 불러오는 중입니다.">
      {withFilters && (
        <div className="mb-8 grid gap-4 rounded-lg border bg-card p-4 lg:grid-cols-2">
          <div className="h-16 rounded bg-muted" />
          <div className="h-16 rounded bg-muted" />
        </div>
      )}
      <div className="mb-4 h-5 w-20 rounded bg-muted" />
      <div className="profile-card-grid grid gap-px border-y bg-secondary sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="min-h-64 space-y-4 bg-card p-6">
            <div className="h-6 w-24 rounded-full bg-muted" />
            <div className="h-6 w-4/5 rounded bg-muted" />
            <div className="h-4 rounded bg-muted" />
            <div className="h-4 w-3/5 rounded bg-muted" />
          </div>
        ))}
      </div>
    </LoadingPlaceholder>
  )
}

function ProfileDetailSkeleton() {
  return (
    <LoadingPlaceholder label="커피 프로필 상세를 불러오는 중입니다.">
      <div className="mb-6 flex flex-wrap gap-2">
        <div className="h-11 w-28 rounded bg-muted" />
        <div className="h-11 w-32 rounded bg-muted" />
        <div className="h-11 w-24 rounded bg-muted" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-h-96 space-y-5 rounded-lg border bg-card p-6">
          <div className="h-6 w-24 rounded-full bg-muted" />
          <div className="h-8 w-3/4 rounded bg-muted" />
          <div className="h-4 w-4/5 rounded bg-muted" />
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="h-20 rounded bg-muted" />
            <div className="h-20 rounded bg-muted" />
          </div>
          <div className="h-20 rounded bg-muted" />
        </div>
        <div className="min-h-56 space-y-5 rounded-lg border bg-card p-5">
          <div className="h-6 w-24 rounded bg-muted" />
          {Array.from({ length: 4 }, (_, index) => <div key={index} className="h-3 rounded bg-muted" />)}
        </div>
      </div>
    </LoadingPlaceholder>
  )
}

function ListSkeleton() {
  return (
    <div className="mt-12">
      <div className="h-12 w-full border-y border-neutral-200 bg-white" />
      <div className="catalog-loading-grid mt-8 grid grid-cols-2 gap-px bg-neutral-200 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index} className="bg-white">
            <div className="aspect-square bg-neutral-200 md:aspect-[4/3]" />
            <div className="space-y-3 p-4">
              <div className="h-3 w-20 rounded-sm bg-neutral-200" />
              <div className="h-5 w-4/5 rounded-sm bg-neutral-200" />
              <div className="h-4 w-2/5 rounded-sm bg-neutral-200" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function DetailSkeleton() {
  return (
    <div className="mt-12 grid gap-8 md:grid-cols-2">
      <div className="aspect-square rounded-sm bg-neutral-200" />
      <div className="space-y-5 border-y border-neutral-200 bg-white p-6">
        <div className="h-4 w-24 rounded-sm bg-neutral-200" />
        <div className="h-9 w-4/5 rounded-sm bg-neutral-200" />
        <div className="h-4 w-full rounded-sm bg-neutral-200" />
        <div className="h-4 w-3/4 rounded-sm bg-neutral-200" />
        <div className="mt-10 h-11 w-full rounded-sm bg-neutral-200" />
      </div>
    </div>
  )
}

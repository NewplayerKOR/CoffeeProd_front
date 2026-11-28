import type { ReactNode } from "react"

export function LoadingPlaceholder({ children, label = "불러오는 중입니다." }: { children: ReactNode; label?: string }) {
  return (
    <div>
      <p className="sr-only" role="status">{label}</p>
      <div aria-busy="true">
        <div className="loading-placeholder" aria-hidden="true">{children}</div>
      </div>
    </div>
  )
}

export function PreferenceFormPlaceholder({ recommendations = false }: { recommendations?: boolean }) {
  return (
    <LoadingPlaceholder label="커피 취향 정보를 불러오는 중입니다.">
      {recommendations && (
        <div className="mb-10 min-h-36 space-y-3 rounded-xl border bg-card p-5 sm:p-7">
          <div className="h-6 w-2/3 max-w-56 rounded bg-muted" />
          <div className="h-4 w-full max-w-lg rounded bg-muted" />
        </div>
      )}
      <div className={recommendations ? "grid gap-8 lg:grid-cols-[390px_minmax(0,1fr)]" : "grid gap-6 lg:grid-cols-[380px_minmax(0,1fr)]"}>
        <div className={recommendations ? "border-y bg-card py-6 lg:px-5" : "rounded-lg border bg-card p-5"}>
          <div className="h-6 w-32 rounded bg-muted" />
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {Array.from({ length: 8 }, (_, index) => (
              <div key={index} className="space-y-2">
                <div className="h-4 w-16 rounded bg-muted" />
                <div className="h-11 rounded bg-muted" />
              </div>
            ))}
          </div>
          <div className="mt-5 h-11 w-full rounded bg-muted" />
        </div>
        <div>
          <div className="mb-4 h-6 w-28 rounded bg-muted" />
          <div className="min-h-28 rounded-lg border bg-card" />
        </div>
      </div>
    </LoadingPlaceholder>
  )
}

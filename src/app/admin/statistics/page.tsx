import type { Metadata } from "next"
import { Suspense } from "react"
import { AdminAuthGuard } from "../admin-auth-guard"
import { AdminPageShell } from "../admin-page-shell"
import { SalesStatisticsView } from "./sales-statistics-view"

export const metadata: Metadata = { title: "매출 통계 · 관리자" }

export default function AdminStatisticsPage() {
  return (
    <AdminPageShell
      eyebrow="관리자 / 매출"
      title="매출 통계"
      description="결제 완료 시각을 기준으로 일·월·연도별 매출을 조회하고 특정 일자를 재집계합니다."
    >
      <AdminAuthGuard>
        <Suspense
          fallback={
            <p className="rounded-lg border border-border bg-card p-6 text-sm text-muted-foreground">
              매출 통계 화면을 준비하고 있습니다…
            </p>
          }
        >
          <SalesStatisticsView />
        </Suspense>
      </AdminAuthGuard>
    </AdminPageShell>
  )
}

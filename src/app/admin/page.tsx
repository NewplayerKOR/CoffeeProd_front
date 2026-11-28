import type { Metadata } from "next"

import { AdminAuthGuard } from "./admin-auth-guard"
import { AdminPageShell } from "./admin-page-shell"

export const metadata: Metadata = { title: "관리자 콘솔" }

export default function AdminPage() {
  return (
    <AdminPageShell
      title="관리자 콘솔"
      description="상품, 카테고리, 회원, 주문, 고객 문의와 매출 통계를 관리합니다."
    >
      <AdminAuthGuard />
    </AdminPageShell>
  )
}

import type { Metadata } from "next"
import { AddressManager } from "./address-manager"

export const metadata: Metadata = { title: "배송지 관리" }

export default async function AddressesPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string | string[] }>
}) {
  const { from } = await searchParams
  return <AddressManager fromCheckout={from === "checkout"} />
}

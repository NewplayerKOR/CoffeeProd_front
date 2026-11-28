import { apiRequest } from "./client"

export type GrindType = "WHOLE_BEAN" | "ESPRESSO" | "DRIP" | "FRENCH_PRESS"

export type AddCartItemRequest = {
  productId: number
  grindType: GrindType
  quantity: number
}

export type UpdateCartItemRequest = {
  grindType: GrindType
  quantity: number
}

export type CartItem = {
  cartItemId: number
  productId: number
  productName: string
  price: number
  quantity: number
  grindType: GrindType
  totalPrice: number
  imageUrl: string | null
}

export type Cart = {
  items: CartItem[]
  totalPrice: number
  totalQuantity: number
}

export function getCart(signal?: AbortSignal) {
  return apiRequest<Cart>("/api/v1/carts", { signal, cache: "no-store" })
}

export function addCartItem(payload: AddCartItemRequest, signal?: AbortSignal) {
  return apiRequest<Cart>("/api/v1/carts/items", {
    method: "POST",
    body: payload,
    signal,
  })
}

export function updateCartItem(
  cartItemId: number,
  payload: UpdateCartItemRequest,
  signal?: AbortSignal
) {
  return apiRequest<Cart>(`/api/v1/carts/items/${cartItemId}`, {
    method: "PATCH",
    body: payload,
    signal,
  })
}

export function deleteCartItem(cartItemId: number, signal?: AbortSignal) {
  return apiRequest<Cart>(`/api/v1/carts/items/${cartItemId}`, {
    method: "DELETE",
    signal,
  })
}

export function clearCart(signal?: AbortSignal) {
  return apiRequest<null>("/api/v1/carts", {
    method: "DELETE",
    signal,
  })
}

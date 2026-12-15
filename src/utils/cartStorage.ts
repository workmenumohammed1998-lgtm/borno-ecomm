import type { SelectedPackaging } from '../types'

export type CartQuantityMap = Record<string, number>
export type CartPackagingMap = Record<string, SelectedPackaging>

const CART_STORAGE_KEY = 'al_huda_cart_v1'
const CART_STORAGE_VERSION = 1
const MAX_STORED_PRODUCTS = 100

type StoredCart = {
  version: number
  items: Array<{
    productId: string
    quantity: number
    packaging?: SelectedPackaging
  }>
  orderPackaging?: SelectedPackaging
}

function isValidProductId(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

export function normalizeCartQuantity(value: unknown): number {
  const quantity = Number(value)
  return Number.isSafeInteger(quantity) && quantity > 0 ? quantity : 1
}

export function readPersistedCartWithMeta(): {
  quantities: CartQuantityMap
  packaging: CartPackagingMap
  orderPackaging?: SelectedPackaging
} {
  const quantities: CartQuantityMap = Object.create(null)
  const packaging: CartPackagingMap = Object.create(null)
  if (typeof window === 'undefined') return { quantities, packaging }

  try {
    const rawValue = window.localStorage.getItem(CART_STORAGE_KEY)
    if (!rawValue) return { quantities, packaging }

    const stored = JSON.parse(rawValue) as Partial<StoredCart>
    if (stored.version !== CART_STORAGE_VERSION || !Array.isArray(stored.items)) return { quantities, packaging }

    for (const item of stored.items.slice(0, MAX_STORED_PRODUCTS)) {
      if (!item || !isValidProductId(item.productId)) continue
      quantities[item.productId] = normalizeCartQuantity(item.quantity)
      if (item.packaging && typeof item.packaging === 'object' && item.packaging.name) {
        packaging[item.productId] = item.packaging
      }
    }
    const orderPackaging = stored.orderPackaging && typeof stored.orderPackaging === 'object' && stored.orderPackaging.name
      ? stored.orderPackaging
      : undefined
    return { quantities, packaging, orderPackaging }
  } catch {
    return { quantities, packaging }
  }
}

export function readPersistedCart(): CartQuantityMap {
  return readPersistedCartWithMeta().quantities
}

export function writePersistedCart(quantities: CartQuantityMap, packaging: CartPackagingMap = Object.create(null), orderPackaging?: SelectedPackaging): void {
  if (typeof window === 'undefined') return

  const items = Object.entries(quantities)
    .slice(0, MAX_STORED_PRODUCTS)
    .map(([productId, quantity]) => ({
      productId,
      quantity: normalizeCartQuantity(quantity),
      ...(packaging[productId] ? { packaging: packaging[productId] } : {}),
    }))

  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({
      version: CART_STORAGE_VERSION,
      items,
      ...(orderPackaging ? { orderPackaging } : {}),
    } satisfies StoredCart))
  } catch {
    // Storage may be unavailable in private browsing or when its quota is full.
    // The in-memory cart must continue to work in that case.
  }
}

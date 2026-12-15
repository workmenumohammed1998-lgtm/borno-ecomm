import { useCallback, useRef, useState } from 'react'
import type { Product, CartItem, Coupon, ProductVariant, SelectedPackaging } from '../types'
import {
  normalizeCartQuantity,
  readPersistedCartWithMeta,
  writePersistedCart,
  type CartPackagingMap,
  type CartQuantityMap,
} from '../utils/cartStorage'

export type CartSyncResult = {
  removed: Array<{ id: string; name: string }>
  priceChanges: Array<{ id: string; name: string; previousPrice: number; currentPrice: number }>
  quantityChanges: Array<{ id: string; name: string; previousQuantity: number; currentQuantity: number }>
}

function cartItemsToQuantities(items: CartItem[]): CartQuantityMap {
  const quantities: CartQuantityMap = Object.create(null)
  for (const item of items) {
    quantities[item.id] = normalizeCartQuantity(item.quantity)
  }
  return quantities
}

function cartItemsToPackaging(items: CartItem[]): CartPackagingMap {
  const packaging: CartPackagingMap = Object.create(null)
  for (const item of items) {
    if (item.selectedPackaging) {
      packaging[item.id] = item.selectedPackaging
    }
  }
  return packaging
}

function buildCartKey(productId: string, variantId?: string, packaging?: SelectedPackaging): string {
  const parts = [productId, variantId || '']
  if (packaging?.id) {
    parts.push(`pkg:${packaging.id}:${packaging.variantId || ''}`)
  }
  return parts[1] || parts[2] ? parts.join('::') : productId
}

import { getEffectiveCartItemPrice } from '../utils/commerce'

export function useCart() {
  const initializedRef = useRef(false)
  const entriesRef = useRef<CartQuantityMap>(Object.create(null))
  const packagingRef = useRef<CartPackagingMap>(Object.create(null))
  const orderPackagingRef = useRef<SelectedPackaging | undefined>(undefined)
  const itemsRef = useRef<CartItem[]>([])

  if (!initializedRef.current) {
    const persisted = readPersistedCartWithMeta()
    entriesRef.current = persisted.quantities
    packagingRef.current = persisted.packaging
    orderPackagingRef.current = persisted.orderPackaging
    initializedRef.current = true
  }

  const [items, setItems] = useState<CartItem[]>(itemsRef.current)
  const [coupon, setCoupon] = useState<Coupon | null>(null)
  const [orderPackaging, setOrderPackagingState] = useState<SelectedPackaging | undefined>(orderPackagingRef.current)

  const commitCart = useCallback((nextItems: CartItem[]) => {
    const nextEntries = cartItemsToQuantities(nextItems)
    const nextPackaging = cartItemsToPackaging(nextItems)
    itemsRef.current = nextItems
    entriesRef.current = nextEntries
    packagingRef.current = nextPackaging
    setItems(nextItems)
    writePersistedCart(nextEntries, nextPackaging, orderPackagingRef.current)
  }, [])

  const setOrderPackaging = useCallback((selection?: SelectedPackaging) => {
    orderPackagingRef.current = selection
    setOrderPackagingState(selection)
    writePersistedCart(entriesRef.current, packagingRef.current, selection)
  }, [])

  const addItem = useCallback((
    product: Product,
    quantity = 1,
    selectedVariant?: ProductVariant,
    selectedPackaging?: SelectedPackaging
  ) => {
    const safeQuantity = normalizeCartQuantity(quantity)
    const currentItems = itemsRef.current
    const itemKey = buildCartKey(product.id, selectedVariant?.id, selectedPackaging)

    const existing = currentItems.find(item => item.id === itemKey)
    const itemToAdd: CartItem = {
      ...product,
      id: itemKey,
      // Keep the base product name canonical; the selected variant and packaging are stored separately.
      name: product.name,
      price: selectedVariant ? selectedVariant.price : product.price,
      salePrice: selectedVariant ? selectedVariant.salePrice : product.salePrice,
      images: selectedVariant?.imageUrl
        ? [{ url: selectedVariant.imageUrl, alt: selectedVariant.title, order: 0 }, ...product.images]
        : product.images,
      selectedVariant,
      selectedPackaging,
      cartKey: itemKey,
      quantity: existing ? existing.quantity + safeQuantity : safeQuantity,
    }

    const nextItems = existing
      ? currentItems.map(item => item.id === itemKey ? itemToAdd : item)
      : [...currentItems, itemToAdd]

    commitCart(nextItems)
  }, [commitCart])

  const removeItem = useCallback((productId: string) => {
    commitCart(itemsRef.current.filter(item => item.id !== productId))
  }, [commitCart])

  const updateQty = useCallback((productId: string, quantity: number) => {
    if (quantity < 1) return
    const safeQuantity = normalizeCartQuantity(quantity)
    commitCart(itemsRef.current.map(item => item.id === productId
      ? { ...item, quantity: safeQuantity }
      : item))
  }, [commitCart])

  const clear = useCallback(() => {
    commitCart([])
    orderPackagingRef.current = undefined
    setOrderPackagingState(undefined)
    writePersistedCart(Object.create(null), Object.create(null))
    setCoupon(null)
  }, [commitCart])

  const syncWithProducts = useCallback((products: Product[]): CartSyncResult => {
    const catalog = new Map(products.map(product => [product.id, product]))
    const currentById = new Map(itemsRef.current.map(item => [item.id, item]))
    const removed: CartSyncResult['removed'] = []
    const priceChanges: CartSyncResult['priceChanges'] = []
    const quantityChanges: CartSyncResult['quantityChanges'] = []
    const nextItems: CartItem[] = []

    for (const [key, quantity] of Object.entries(entriesRef.current)) {
      const [productId, rawVariantId] = key.split('::')
      const variantId = rawVariantId || undefined
      const product = catalog.get(productId)
      const currentItem = currentById.get(key)
      const persistedPackaging = currentItem?.selectedPackaging ?? packagingRef.current[key]
      if (!product || !product.isPublished || !product.isAvailable) {
        removed.push({
          id: key,
          name: currentItem?.name || product?.name || 'صنف محذوف',
        })
        continue
      }

      const variant = variantId && product.variants ? product.variants.find(v => v.id === variantId) : undefined
      if (variantId && !variant) {
        removed.push({
          id: key,
          name: currentItem?.name || product.name,
        })
        continue
      }

      const available = variant
        ? Math.max(0, Number(variant.stockQuantity || 0))
        : Math.max(0, Number(product.stockQuantity || 0))
      if (available <= 0 || (variant && variant.isAvailable === false)) {
        removed.push({ id: key, name: currentItem?.name || product.name })
        continue
      }

      const requestedQuantity = normalizeCartQuantity(quantity)
      const safeQuantity = Math.min(requestedQuantity, available)
      if (safeQuantity !== requestedQuantity) {
        quantityChanges.push({
          id: key,
          name: currentItem?.name || product.name,
          previousQuantity: requestedQuantity,
          currentQuantity: safeQuantity,
        })
      }
      const itemPrice = variant ? variant.price : product.price
      const itemSalePrice = variant ? variant.salePrice : product.salePrice

      const syncedItem: CartItem = {
        ...product,
        id: key,
        // Keep the base product name canonical; the selected variant is stored separately.
        name: product.name,
        price: itemPrice,
        salePrice: itemSalePrice,
        images: variant?.imageUrl
          ? [{ url: variant.imageUrl, alt: variant.title, order: 0 }, ...product.images]
          : product.images,
        selectedVariant: variant,
        selectedPackaging: persistedPackaging,
        cartKey: key,
        quantity: safeQuantity,
      }
      nextItems.push(syncedItem)
    }

    commitCart(nextItems)
    return { removed, priceChanges, quantityChanges }
  }, [commitCart])

  const total = items.reduce((sum, item) => {
    const effectivePrice = getEffectiveCartItemPrice(item)
    return sum + effectivePrice * item.quantity
  }, 0)

  const discountAmount = coupon ? (coupon.type === 'percentage' ? (total * coupon.value) / 100 : coupon.value) : 0
  const finalTotal = Math.max(0, total - discountAmount) + (orderPackaging?.price || 0)
  const count = items.reduce((sum, item) => sum + item.quantity, 0)

  return {
    items,
    addItem,
    removeItem,
    updateQty,
    clear,
    syncWithProducts,
    total,
    discountAmount,
    finalTotal,
    orderPackaging,
    setOrderPackaging,
    coupon,
    setCoupon,
    count,
  }
}

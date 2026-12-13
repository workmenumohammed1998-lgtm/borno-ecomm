import { createContext, useContext, useMemo, type ReactNode } from 'react'
import type { PackagingOption } from '../types'

const PackagingContext = createContext<PackagingOption[]>([])

export function PackagingProvider({
  options,
  children,
}: {
  options?: PackagingOption[]
  children: ReactNode
}) {
  const value = useMemo(
    () =>
      Array.isArray(options)
        ? [...options].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        : [],
    [options]
  )
  return (
    <PackagingContext.Provider value={value}>
      {children}
    </PackagingContext.Provider>
  )
}

export function usePackagingOptions(): PackagingOption[] {
  return useContext(PackagingContext)
}

export function useEnabledPackagingOptions(): PackagingOption[] {
  const all = useContext(PackagingContext)
  return useMemo(() => all.filter(o => o.isEnabled), [all])
}

export function formatPackagingSummary(item: {
  packagingName?: string
  packagingVariant?: string
  packagingPrice?: number
}): string {
  if (!item.packagingName) return ''
  const variantPart = item.packagingVariant ? ` — ${item.packagingVariant}` : ''
  const pricePart = typeof item.packagingPrice === 'number' && item.packagingPrice > 0
    ? ` (+${item.packagingPrice} ₪)`
    : ''
  return `${item.packagingName}${variantPart}${pricePart}`
}

export function getUnitPriceBreakdown(totalUnitPrice: number, packagingPrice?: number) {
  const pkg = Math.max(0, Number(packagingPrice) || 0)
  const total = Math.max(0, Number(totalUnitPrice) || 0)
  const base = Math.max(0, total - pkg)
  return {
    basePrice: base,
    packagingPrice: pkg,
    hasPackagingCost: pkg > 0,
  }
}

export function formatPackagingWithBreakdown(item: {
  price: number
  packagingName?: string
  packagingVariant?: string
  packagingPrice?: number
}): string {
  if (!item.packagingName) return ''
  const variantPart = item.packagingVariant ? ` — ${item.packagingVariant}` : ''
  const { basePrice, packagingPrice, hasPackagingCost } = getUnitPriceBreakdown(item.price, item.packagingPrice)
  if (!hasPackagingCost) return `${item.packagingName}${variantPart}`
  return `${item.packagingName}${variantPart} (صنف ${basePrice} ₪ + تغليف ${packagingPrice} ₪)`
}

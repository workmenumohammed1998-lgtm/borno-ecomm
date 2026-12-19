import type { Category, Product } from '../types'

export function getPublicCategories(categories: Category[], products: Product[]): Category[] {
  const categoryIdsWithPublishedProducts = new Set(
    products.filter(product => product.isPublished).map(product => product.categoryId)
  )

  const visibleWithProducts = new Set(categories.filter(category => category.isVisible && categoryIdsWithPublishedProducts.has(category.id)).map(category => category.id))
  // Keep a visible parent in the public catalog when one of its children has products.
  categories.forEach(category => {
    if (category.parentId && visibleWithProducts.has(category.id)) visibleWithProducts.add(category.parentId)
  })
  return categories
    .filter(category => category.isVisible && visibleWithProducts.has(category.id))
    .sort((a, b) => a.order - b.order)
}

export function hasPublishedProducts(categoryId: string, products: Product[]): boolean {
  return products.some(product => product.categoryId === categoryId && product.isPublished)
}

/**
 * Returns true if an item's createdAt timestamp falls within `days` from now.
 * Passing 0 or a negative value disables the "NEW" indicator.
 */
export function isWithinNewDays(createdAt?: string, days?: number): boolean {
  if (!createdAt || typeof days !== 'number' || !Number.isFinite(days) || days <= 0) {
    return false
  }
  const createdMs = Date.parse(createdAt)
  if (!Number.isFinite(createdMs)) return false
  const ageMs = Date.now() - createdMs
  return ageMs <= days * 24 * 60 * 60 * 1000
}

/**
 * Returns responsive Tailwind font-size classes for a category name so longer
 * names scale down gracefully instead of getting clipped or truncated.
 */
export function getCategoryNameSizeClass(
  name: string,
  variant: 'strip' | 'grid' | 'card' = 'strip'
): string {
  const len = name.trim().length
  if (variant === 'card') {
    if (len <= 14) return 'text-[10.5px]'
    if (len <= 24) return 'text-[9.5px]'
    return 'text-[8.5px]'
  }
  if (variant === 'grid') {
    if (len <= 12) return 'text-xs sm:text-sm'
    if (len <= 20) return 'text-[11px] sm:text-xs'
    if (len <= 30) return 'text-[10px] sm:text-[11px]'
    return 'text-[9px] sm:text-[10px]'
  }
  // 'strip': inverse scaling with name length so long names stay compact
  if (len <= 8) return 'text-xs sm:text-[13px]'
  if (len <= 14) return 'text-[11px] sm:text-xs'
  if (len <= 22) return 'text-[10px] sm:text-[11px]'
  return 'text-[9px] sm:text-[10px]'
}

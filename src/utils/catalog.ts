import type { Category, Product } from '../types'

export function getPublicCategories(categories: Category[], products: Product[]): Category[] {
  const categoryIdsWithPublishedProducts = new Set(
    products.filter(product => product.isPublished).map(product => product.categoryId)
  )

  return categories
    .filter(category => category.isVisible && categoryIdsWithPublishedProducts.has(category.id))
    .sort((a, b) => a.order - b.order)
}

export function hasPublishedProducts(categoryId: string, products: Product[]): boolean {
  return products.some(product => product.categoryId === categoryId && product.isPublished)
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
    return len > 20 ? 'text-[9px]' : 'text-[10px]'
  }
  if (variant === 'grid') {
    if (len <= 14) return 'text-xs sm:text-sm'
    if (len <= 24) return 'text-[11px] sm:text-xs'
    return 'text-[10px] sm:text-[11px]'
  }
  if (len <= 10) return 'text-xs sm:text-[13px]'
  if (len <= 18) return 'text-[11px] sm:text-xs'
  return 'text-[10px] sm:text-[11px]'
}

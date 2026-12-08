/**
 * Builds a single display label for an order item.
 * Older orders may already have the variant appended to productName, while
 * newer orders keep productName and variantTitle separate.
 */
export function formatOrderItemName(productName: string, variantTitle?: string | null) {
  const name = String(productName || '').trim()
  const variant = String(variantTitle || '').trim()
  if (!name || !variant) return name || variant

  const escapedVariant = variant.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const alreadyIncludesVariant = new RegExp(`(?:\\(${escapedVariant}\\)|—\\s*${escapedVariant})\\s*$`, 'i').test(name)
  return alreadyIncludesVariant ? name : `${name} (${variant})`
}

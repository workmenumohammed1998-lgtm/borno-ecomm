/**
 * Central brand constants for Al-Borno — Gifts & Packaging.
 * Keeping these in one place guarantees a single source of truth for the
 * storefront, the admin dashboard, the PWA manifests and meta tags.
 */
export const BRAND = {
  name: 'البورنو',
  fullName: 'البورنو للهدايا والتغليف',
  tagline: 'فن الهدايا والتغليف الراقي لكافة مناسباتكم',
  latin: 'Al-Borno Gifts & Packaging',
  description:
    'متجر البورنو للهدايا والتغليف — تشكيلة واسعة من بوكسات الهدايا الفاخرة، التغليف الفندقي والاحترافي، بطاقات الإهداء وتوصيل المفاجآت لكافة مناسباتكم السعيدة.',
  email: 'info@alborno-gifts.ps',
  address: 'فلسطين — توصيل لكافة المناطق والمحافظات',
  logo: '/borno-logo.jpg',
} as const

/** Resolve a persisted store name, defaulting to Al-Borno if unset. */
export function resolveStoreName(value?: string | null): string {
  if (!value || value.includes('MZ') || value.includes('إلكترونيات')) {
    return BRAND.fullName
  }
  return value.trim() ? String(value) : BRAND.fullName
}

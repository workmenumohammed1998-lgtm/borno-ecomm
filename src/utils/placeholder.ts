/**
 * Fallback image for products with no uploaded photo.
 * Uses the store logo (/borno-logo.jpg) so the brand is always visible.
 */
export const PRODUCT_PLACEHOLDER = '/borno-logo.jpg'

/** Category placeholder with a warm Borno gifts & wrapping motif. */
const categorySvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FFF8F5"/>
      <stop offset="1" stop-color="#FFE8EE"/>
    </linearGradient>
    <linearGradient id="acc" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#C41E3A"/>
      <stop offset="1" stop-color="#D4AF37"/>
    </linearGradient>
  </defs>
  <rect width="800" height="600" fill="url(#bg)"/>
  <circle cx="400" cy="275" r="115" fill="#FFFFFF" stroke="#F0D4D8" stroke-width="3"/>
  <rect x="342" y="245" width="116" height="84" rx="14" fill="none" stroke="url(#acc)" stroke-width="5"/>
  <path d="M332 245h136v26H332z" rx="8" fill="#FFF0F3" stroke="#C41E3A" stroke-width="4"/>
  <path d="M400 245v84" stroke="#D4AF37" stroke-width="5"/>
  <path d="M400 245c-18-24-44-22-44-4 0 14 22 14 44 4zm0 0c18-24 44-22 44-4 0 14-22 14-44 4z" fill="none" stroke="#C41E3A" stroke-width="4" stroke-linejoin="round"/>
  <text x="400" y="455" text-anchor="middle" font-family="Arial, sans-serif" font-weight="bold" font-size="22" letter-spacing="8" fill="#8B2232">BORNO</text>
</svg>`

export const CATEGORY_PLACEHOLDER = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(categorySvg)}`

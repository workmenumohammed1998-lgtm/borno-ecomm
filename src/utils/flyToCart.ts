export type FlyToCartDetail = {
  sourceRect: { left: number; top: number; width: number; height: number }
  imageUrl: string
  path?: 'direct' | 'arc'
}

export function triggerFlyToCart(source: Element | null, imageUrl: string, path: FlyToCartDetail['path'] = 'direct') {
  if (typeof window === 'undefined' || !source || !imageUrl) return
  const rect = source.getBoundingClientRect()
  window.dispatchEvent(new CustomEvent<FlyToCartDetail>('borno:fly-to-cart', {
    detail: {
      sourceRect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
      imageUrl,
      path,
    },
  }))
}

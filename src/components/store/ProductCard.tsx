import { memo, useMemo, useState } from 'react'
import { Eye, Plus, Check, Heart, Layers, Crown } from 'lucide-react'
import type { CartItem, Product } from '../../types'
import { useCurrency } from '../../context/CurrencyContext'
import { getBestVariantSale, isProductOnSale, getEffectiveProductPrice } from '../../utils/commerce'
import { getCategoryNameSizeClass, isWithinNewDays } from '../../utils/catalog'
import { PRODUCT_PLACEHOLDER } from '../../utils/placeholder'
import { triggerFlyToCart } from '../../utils/flyToCart'

interface Props {
  product: Product
  onAddToCart: (product: Product) => void
  onQuickView: (product: Product) => void
  cartItems?: CartItem[]
  cartQuantity?: number
  isFavorite?: boolean
  onToggleFavorite?: (product: Product) => void
  newProductDays?: number
}

function ProductCard({
  product,
  onAddToCart,
  onQuickView,
  cartItems,
  cartQuantity: cartQuantityProp,
  isFavorite = false,
  onToggleFavorite,
  newProductDays = 7,
}: Props) {
  const [imageLoaded, setImageLoaded] = useState(false)
  const [justAdded, setJustAdded] = useState(false)
  const { formatPrice } = useCurrency()

  const hasVariants = Boolean(product.hasVariants && product.variants && product.variants.length > 0)
  const availableVariantCount = hasVariants
    ? product.variants!.filter(variant => variant.isAvailable !== false && Number(variant.stockQuantity || 0) > 0).length
    : 0
  const variantSale = hasVariants ? getBestVariantSale(product.variants) : null
  const baseProductSale = isProductOnSale({
    salePrice: product.salePrice,
    saleStartDate: product.saleStartDate,
    saleEndDate: product.saleEndDate,
  })
  const onSale = baseProductSale || Boolean(variantSale)
  const effectivePrice = baseProductSale
    ? getEffectiveProductPrice(product)
    : variantSale?.salePrice ?? getEffectiveProductPrice(product)
  const originalPrice = baseProductSale
    ? product.price
    : variantSale?.price ?? product.price

  // Calculate actual total stock taking variants into account
  const totalStock = hasVariants
    ? product.variants!.reduce((acc, v) => acc + (typeof v.stockQuantity === 'number' ? v.stockQuantity : 0), 0)
    : (typeof product.stockQuantity === 'number' ? product.stockQuantity : (product.isAvailable ? 10 : 0))

  // Product is in stock only if isAvailable is true AND totalStock > 0
  const isCurrentlyInStock = Boolean(product.isAvailable && totalStock > 0)
  const cartQuantity = hasVariants
    ? 0
    : (typeof cartQuantityProp === 'number'
        ? cartQuantityProp
        : (cartItems?.find(item => item.id === product.id)?.quantity || 0))
  const canAddToCart = isCurrentlyInStock && cartQuantity < totalStock

  const mainImage = useMemo(() => {
    if (product.images.length === 0) return null
    if (product.images.length === 1) return product.images[0]
    return [...product.images].sort((a, b) => a.order - b.order)[0]
  }, [product.images])
  const isLogoFallback = !mainImage

  const discountPercent = onSale && originalPrice > 0
    ? Math.round(((originalPrice - effectivePrice) / originalPrice) * 100)
    : 0

  function handleAdd(e: React.MouseEvent) {
    e.stopPropagation()
    if (!canAddToCart) return
    if (hasVariants) {
      onQuickView(product)
      return
    }
    onAddToCart(product)
    triggerFlyToCart(e.currentTarget.closest('article')?.querySelector('img') || null, mainImage?.url || PRODUCT_PLACEHOLDER)
    setJustAdded(true)
    setTimeout(() => setJustAdded(false), 1200)
  }

  const isNewProduct = isWithinNewDays(product.createdAt, newProductDays) && isCurrentlyInStock

  return (
    <article
      onClick={() => onQuickView(product)}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onQuickView(product) } }}
      role="button"
      tabIndex={0}
      aria-label={`عرض تفاصيل ${product.name}`}
      className={`group cursor-pointer rounded-2xl sm:rounded-3xl overflow-hidden border card-hover flex flex-col shadow-xs transition-all duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C41E3A] ${
        justAdded
          ? 'ring-2 ring-emerald-400/60 border-emerald-300 -translate-y-0.5'
          : !isCurrentlyInStock
            ? 'bg-[#F5F2F2] border-[#E5D5D8] opacity-75 saturate-[0.55] hover:opacity-90'
            : 'bg-white border-[#F0D4D8] hover:border-[#C41E3A]/40 hover:shadow-lg'
      }`}
    >
      {/* Image Container */}
      <div className="relative aspect-square overflow-hidden bg-[#FFF8F5]">
        {!imageLoaded && <div className="absolute inset-0 skeleton rounded-none" />}
        <img
          src={mainImage?.url || PRODUCT_PLACEHOLDER}
          alt={product.name}
          loading="lazy"
          decoding="async"
          onLoad={() => setImageLoaded(true)}
          onError={(e) => { e.currentTarget.src = PRODUCT_PLACEHOLDER; setImageLoaded(true) }}
          className={`w-full h-full transition-[transform,opacity,filter] duration-700 ease-out ${
            isCurrentlyInStock ? 'group-hover:scale-[1.07]' : 'grayscale-[45%] brightness-[0.88]'
          } ${isLogoFallback ? 'object-contain p-4' : 'object-cover'} ${imageLoaded ? 'opacity-100' : 'opacity-0'}`}
        />
        {!isCurrentlyInStock && (
          <div className="absolute inset-0 bg-[#2D1215]/20 pointer-events-none z-[5]" aria-hidden="true" />
        )}

        {/* Flush top-right corner discount badge */}
        {onSale && discountPercent > 0 && (
          <span
            className={`absolute top-0 right-0 z-20 pointer-events-none inline-flex items-center leading-none rounded-bl-2xl bg-gradient-to-l from-[#C41E3A] to-[#A01729] text-white font-black shadow-md whitespace-nowrap ${hasVariants ? 'text-[9px] sm:text-[10.5px] px-2.5 sm:px-3 py-1.5' : 'text-[10px] sm:text-[11px] px-3 py-1.5'}`}
          >
            {hasVariants ? `وفر حتى ${discountPercent}%` : `خصم ${discountPercent}%`}
          </span>
        )}

        {/* Flush top-left corner NEW badge */}
        {isNewProduct && (
          <span
            className="absolute top-0 left-0 z-20 pointer-events-none inline-flex items-center gap-1 leading-none rounded-br-2xl bg-gradient-to-r from-[#FFF8F5] to-[#FFF0F3] text-[#C41E3A] border-b border-r border-[#D4AF37]/75 font-black text-[10px] sm:text-[11px] tracking-wide px-3 py-1.5 shadow-sm"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[#C41E3A]" />
            <span>NEW</span>
          </span>
        )}

        {/* Secondary Right Badges (Custom Badge only) */}
        {product.badge && (
          <div className={`absolute ${onSale && discountPercent > 0 ? 'top-8' : 'top-2.5'} right-1.5 flex flex-col items-end gap-1 z-10`}>
            <span className="rounded-full bg-[#FFF8F5]/95 backdrop-blur-xs text-[#2D1215] border border-[#D4AF37]/55 text-[10px] font-black px-2.5 py-0.5 shadow-xs">
              {product.badge}
            </span>
          </div>
        )}

        {/* Left Badges (Out-of-stock + Featured, stacked cleanly below NEW corner badge) */}
        {(!isCurrentlyInStock || (product.isFeatured && !product.badge)) && (
          <div className={`absolute ${isNewProduct ? 'top-8' : 'top-2.5'} left-1.5 flex flex-col items-start gap-1 z-10`}>
            {!isCurrentlyInStock && (
              <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold border bg-rose-50/95 text-rose-700 border-rose-300 shadow-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                غير متوفر حالياً
              </span>
            )}
            {product.isFeatured && !product.badge && (
              <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-l from-[#FEF7E0]/95 to-[#FFF8F5]/95 backdrop-blur-xs text-[#8A6608] border border-[#D4AF37]/65 text-[10px] font-black px-2.5 py-0.5 shadow-xs">
                <Crown className="w-2.5 h-2.5 text-[#C89B22] shrink-0" />
                <span>مميز</span>
              </span>
            )}
          </div>
        )}

        {/* Favorite button */}
        {onToggleFavorite && (
          <button
            type="button"
            onClick={e => { e.stopPropagation(); onToggleFavorite(product) }}
            className={`absolute bottom-2 right-2 z-10 w-8 h-8 sm:w-9 sm:h-9 rounded-xl sm:rounded-2xl border flex items-center justify-center transition-all duration-300 shadow-sm cursor-pointer ${
              isFavorite
                ? 'bg-[#FFE5EC] border-[#C41E3A]/50 text-[#C41E3A] scale-105 shadow-[0_5px_14px_-6px_rgba(196,30,58,0.55)]'
                : 'bg-[#FFF0F3] border-[#E9BFC9] text-[#C41E3A] hover:bg-[#FFE5EC] hover:text-[#C41E3A] hover:border-[#C41E3A]/50'
            }`}
            aria-label={isFavorite ? `إزالة ${product.name} من المفضلة` : `إضافة ${product.name} إلى المفضلة`}
            aria-pressed={isFavorite}
            title={isFavorite ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
          >
            <Heart className={`w-3.5 h-3.5 sm:w-4 sm:h-4 transition-transform ${isFavorite ? 'fill-[#C41E3A] text-[#C41E3A] scale-110' : ''}`} />
          </button>
        )}

        {/* Quick view button */}
        <button
          type="button"
          onClick={e => { e.stopPropagation(); onQuickView(product) }}
          className="absolute bottom-2 left-2 z-10 w-8 h-8 sm:w-9 sm:h-9 rounded-xl sm:rounded-2xl bg-white/95 border border-[#F0D4D8] text-[#C41E3A] hover:bg-[#C41E3A] hover:text-white hover:border-[#C41E3A] flex items-center justify-center opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300 shadow-sm"
          aria-label={`عرض سريع لـ ${product.name}`}
        >
          <Eye className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        </button>
      </div>

      {/* Body */}
      <div className="p-2.5 sm:p-3.5 flex flex-col flex-1">
        {product.categoryName && (
          <span className={`${getCategoryNameSizeClass(product.categoryName, 'card')} tracking-wide text-[#C41E3A] font-extrabold mb-0.5 leading-snug break-words`}>
            {product.categoryName}
          </span>
        )}

        <h3 className="text-xs sm:text-sm font-bold text-[#2D1215] m-0 mb-2 leading-snug line-clamp-2 group-hover:text-[#C41E3A] transition-colors">
          {product.name}
        </h3>

        <div className="mt-auto pt-2 flex items-center justify-between gap-2 border-t border-[#F8E8EB]">
          <div className="min-w-0">
            <div className="flex items-baseline gap-1.5 flex-wrap" dir="rtl">
              {hasVariants && variantSale && (
                <span className="text-[10px] sm:text-[11px] text-[#7A4A50] font-semibold">من</span>
              )}
              <span className={`text-sm sm:text-base font-black ${onSale ? 'text-[#C41E3A]' : 'text-[#2D1215]'}`}>
                {formatPrice(effectivePrice)}
              </span>
              {onSale && (
                <span className="text-[10px] sm:text-[11px] text-[#B07080] line-through font-medium" dir="ltr">
                  {formatPrice(originalPrice)}
                </span>
              )}
            </div>
            {hasVariants && variantSale && (
              <span className="block text-[9px] text-[#B07080] mt-0.5">
                حسب اللون أو الحجم{availableVariantCount > 0 ? ` · ${availableVariantCount} خيارات متاحة` : ''}
              </span>
            )}
            {hasVariants && !variantSale && availableVariantCount > 0 && (
              <span className="block text-[9px] text-[#B07080] mt-0.5">{availableVariantCount} خيارات متاحة</span>
            )}
          </div>

          <button
            type="button"
            onClick={handleAdd}
            disabled={!canAddToCart}
            className={`shrink-0 h-8 sm:h-9 rounded-xl px-2.5 sm:px-3.5 inline-flex items-center justify-center gap-1.5 text-xs font-bold transition-all shadow-xs ${
              !canAddToCart
                ? 'bg-rose-50 text-rose-600 cursor-not-allowed border border-rose-200'
                : justAdded
                  ? 'bg-[#2D9E5F] text-white shadow-sm'
                  : hasVariants
                  ? 'bg-[#FFF0F3] hover:bg-[#C41E3A] text-[#C41E3A] hover:text-white border border-[#F0D4D8] active:scale-95'
                  : 'bg-[#C41E3A] hover:bg-[#A01729] text-white active:scale-95'
            }`}
            aria-label={justAdded ? 'تمت الإضافة' : !isCurrentlyInStock ? 'غير متوفر حالياً' : !canAddToCart ? 'تمت إضافة كامل الكمية المتاحة' : hasVariants ? `خيارات ${product.name}` : `إضافة ${product.name} إلى السلة`}
          >
            {justAdded ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">تمت</span>
              </>
            ) : !isCurrentlyInStock ? (
              <span className="text-[10px]">غير متوفر حالياً</span>
            ) : !canAddToCart ? (
              <span className="text-[10px]">الكمية مكتملة بالسلة</span>
            ) : hasVariants ? (
              <>
                <Layers className="w-3.5 h-3.5" />
                <span className="text-[11px]">خيارات</span>
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">أضف</span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  )
}

export default memo(ProductCard)

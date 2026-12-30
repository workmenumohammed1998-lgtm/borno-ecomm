import { useState, useMemo, useRef } from 'react'
import {
  X,
  ChevronRight,
  ChevronLeft,
  Maximize2,
  ShoppingBag,
  Check,
  Plus,
  Minus,
  MessageCircle,
  ShieldCheck,
  Gift,
  Heart,
  Truck,
  Layers,
  Palette,
  AlertTriangle,
  Share2,
  Link2,
} from 'lucide-react'
import type { CartItem, Product, ProductVariant, SelectedPackaging } from '../../types'
import Modal from '../ui/Modal'
import { useCurrency } from '../../context/CurrencyContext'
import { useEnabledPackagingOptions } from '../../context/PackagingContext'
import { isProductOnSale, getEffectiveProductPrice, getOfferRemainingLabel, formatShortDate } from '../../utils/commerce'
import { PRODUCT_PLACEHOLDER } from '../../utils/placeholder'
import { BRAND } from '../../utils/brand'
import { triggerFlyToCart } from '../../utils/flyToCart'

interface Props {
  product: Product
  onAddToCart: (p: Product, quantity?: number, selectedVariant?: ProductVariant, selectedPackaging?: SelectedPackaging, packagingQuantity?: number) => void
  onClose: () => void
  cartItems?: CartItem[]
  isFavorite?: boolean
  onToggleFavorite?: (product: Product) => void
}

export default function ProductModal({
  product,
  onAddToCart,
  onClose,
  cartItems = [],
  isFavorite = false,
  onToggleFavorite,
}: Props) {
  const images = useMemo(() => {
    if (product.images.length > 0) {
      return [...product.images].sort((a, b) => a.order - b.order)
    }

    const fallbackList: { url: string; alt: string; order: number }[] = []
    if (product.variants) {
      product.variants.forEach(v => {
        if (v.imageUrl && !fallbackList.some(img => img.url === v.imageUrl)) {
          fallbackList.push({ url: v.imageUrl, alt: v.title, order: fallbackList.length })
        }
      })
    }
    return fallbackList.length > 0
      ? fallbackList
      : [{ url: PRODUCT_PLACEHOLDER, alt: product.name, order: 0 }]
  }, [product.images, product.variants, product.name])

  const isLogoFallback = product.images.length === 0

  const hasVariants = Boolean(product.hasVariants && product.variants && product.variants.length > 0)

  // Initialize selected options (e.g. { "الحجم": "كبير", "اللون": "وردي" })
  const initialOptions = useMemo<Record<string, string>>(() => {
    if (!hasVariants || !product.options || product.options.length === 0) return {}
    const map: Record<string, string> = {}
    product.options.forEach(opt => {
      if (opt.values.length > 0) {
        map[opt.name] = opt.values[0]
      }
    })
    return map
  }, [hasVariants, product.options])

  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>(initialOptions)

  // Find matching variant based on selected options
  const activeVariant = useMemo<ProductVariant | undefined>(() => {
    if (!hasVariants || !product.variants) return undefined
    const match = product.variants.find(v => {
      if (!v.optionsValues) return false
      return Object.entries(selectedOptions).every(([optName, optVal]) => v.optionsValues[optName] === optVal)
    })
    return match || product.variants[0]
  }, [hasVariants, product.variants, selectedOptions])

  // Determine pricing based on variant or base product
  const basePrice = activeVariant ? activeVariant.price : product.price
  const baseSalePrice = activeVariant ? activeVariant.salePrice : product.salePrice
  const onSale = typeof baseSalePrice === 'number' && baseSalePrice > 0 && baseSalePrice < basePrice
  const effectivePrice = onSale ? baseSalePrice! : basePrice

  const packagingOptions = useEnabledPackagingOptions()
  const [selectedPkgId, setSelectedPkgId] = useState<string>('')
  const [selectedPkgVariantId, setSelectedPkgVariantId] = useState<string>('')
  const [packagingQuantity, setPackagingQuantity] = useState(0)

  const activePackagingOption = useMemo(
    () => packagingOptions.find(opt => opt.id === selectedPkgId),
    [packagingOptions, selectedPkgId]
  )
  const activePackagingVariant = useMemo(() => {
    if (!activePackagingOption || activePackagingOption.variants.length === 0) return undefined
    return (
      activePackagingOption.variants.find(v => v.id === selectedPkgVariantId) ||
      activePackagingOption.variants[0]
    )
  }, [activePackagingOption, selectedPkgVariantId])

  const selectedPackaging = useMemo<SelectedPackaging | undefined>(() => {
    if (!activePackagingOption) return undefined
    return {
      id: activePackagingOption.id,
      name: activePackagingOption.name,
      price: Math.max(0, Number(activePackagingOption.price) || 0),
      ...(activePackagingVariant
        ? {
            variantId: activePackagingVariant.id,
            variantName: activePackagingVariant.name,
            colorHex: activePackagingVariant.colorHex,
          }
        : {}),
    }
  }, [activePackagingOption, activePackagingVariant])

  const packagingUnitPrice = selectedPackaging?.price ?? 0

  // Determine stock based on variant or base product
  const currentStock = activeVariant
    ? (typeof activeVariant.stockQuantity === 'number' ? activeVariant.stockQuantity : 0)
    : (typeof product.stockQuantity === 'number' ? product.stockQuantity : (product.isAvailable ? 10 : 0))

  const baseCartKeyPrefix = activeVariant ? `${product.id}::${activeVariant.id}` : `${product.id}::`
  const currentCartQuantity = cartItems
    .filter(item => item.id === product.id || item.id === baseCartKeyPrefix.replace(/::$/, '') || item.id.startsWith(baseCartKeyPrefix))
    .reduce((sum, item) => sum + item.quantity, 0)
  const productCartItems = useMemo(
    () => cartItems.filter(item => item.id === product.id || item.id.startsWith(`${product.id}::`)),
    [cartItems, product.id]
  )
  const hasStock = currentStock > 0 && Boolean(product.isAvailable) && (!activeVariant || activeVariant.isAvailable !== false)
  const remainingStock = Math.max(0, currentStock - currentCartQuantity)

  const isAvailable = hasStock && remainingStock > 0

  const [activeIdx, setActiveIdx] = useState(0)
  const modalImageRef = useRef<HTMLImageElement>(null)
  const [fullscreen, setFullscreen] = useState(false)
  const [qty, setQty] = useState(1)
  const [added, setAdded] = useState(false)
  const [copiedLink, setCopiedLink] = useState(false)
  const { formatPrice } = useCurrency()
  const selectedPackagingQuantity = selectedPackaging ? Math.min(qty, Math.max(0, packagingQuantity)) : 0

  const prev = () => setActiveIdx(i => (i - 1 + images.length) % images.length)
  const next = () => setActiveIdx(i => (i + 1) % images.length)

  function updateQuantity(nextQuantity: number) {
    const safeQuantity = Math.max(1, Math.min(remainingStock || 1, nextQuantity))
    if (selectedPkgId && packagingQuantity === qty) setPackagingQuantity(safeQuantity)
    else setPackagingQuantity(previousPackagingQuantity => Math.min(previousPackagingQuantity, safeQuantity))
    setQty(safeQuantity)
  }

  function handleAdd() {
    if (!isAvailable || qty > remainingStock) return
    onAddToCart(product, qty, activeVariant, selectedPackaging, selectedPackagingQuantity)
    triggerFlyToCart(modalImageRef.current, activeVariant?.imageUrl || images[activeIdx]?.url || PRODUCT_PLACEHOLDER, 'arc')
    setAdded(true)
    setTimeout(() => {
      setAdded(false)
    }, 1200)
  }

  function getProductLink() {
    return `${window.location.origin}/products?q=${encodeURIComponent(product.name)}`
  }

  async function copyProductLink() {
    const link = getProductLink()
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(link)
      else {
        const input = document.createElement('textarea')
        input.value = link
        input.style.position = 'fixed'
        input.style.opacity = '0'
        document.body.appendChild(input)
        input.select()
        document.execCommand('copy')
        document.body.removeChild(input)
      }
      setCopiedLink(true)
      window.setTimeout(() => setCopiedLink(false), 1800)
    } catch {
      setCopiedLink(false)
    }
  }

  async function shareProduct() {
    const link = getProductLink()
    if (navigator.share) {
      try {
        await navigator.share({ title: product.name, text: `شاهد ${product.name} من البورنو`, url: link })
        return
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return
      }
    }
    await copyProductLink()
  }

  function handleOptionSelect(optionName: string, value: string) {
    const nextOptions = { ...selectedOptions, [optionName]: value }
    setSelectedOptions(nextOptions)

    // Automatically switch main image to match the newly selected color / variant!
    if (product.variants) {
      // 1. Try exact match of all options
      let match = product.variants.find(v => {
        if (!v.optionsValues) return false
        return Object.entries(nextOptions).every(([k, vVal]) => v.optionsValues[k] === vVal) && v.imageUrl
      })

      // 2. If no exact match image, try matching the specific color option image
      if (!match?.imageUrl) {
        match = product.variants.find(v => v.optionsValues?.[optionName] === value && v.imageUrl)
      }

      if (match?.imageUrl) {
        const foundIdx = images.findIndex(img => img.url === match?.imageUrl)
        if (foundIdx >= 0) {
          setActiveIdx(foundIdx)
        }
      }
    }
  }

  const discountPercent = onSale && basePrice > 0
    ? Math.round(((basePrice - effectivePrice) / basePrice) * 100)
    : 0

  return (
    <Modal onClose={onClose} size="md" className="p-0 overflow-hidden bg-white border border-[#F0D4D8] rounded-3xl shadow-2xl">
      {/* Close button */}
      <button
        onClick={onClose}
        className="absolute top-4 left-4 z-20 w-9 h-9 rounded-full bg-white/90 border border-[#F0D4D8] text-[#7A4A50] hover:text-[#C41E3A] hover:bg-[#FFF0F3] flex items-center justify-center transition-all shadow-sm group cursor-pointer"
        aria-label="إغلاق تفاصيل الهدية"
      >
        <X className="w-4 h-4 transition-transform duration-200 group-hover:rotate-90" />
      </button>

      <div className="flex flex-col">

        {/* Image gallery */}
        <div className="bg-[#FFF8F5] p-3 sm:p-4 flex flex-col justify-center border-b border-[#F0D4D8]">
          <div className="relative w-full max-w-[320px] sm:max-w-[360px] mx-auto h-[220px] sm:h-[260px] rounded-2xl overflow-hidden bg-white border border-[#F0D4D8] group shrink-0 shadow-xs flex items-center justify-center">
            <img
              src={images[activeIdx]?.url || PRODUCT_PLACEHOLDER}
              alt={images[activeIdx]?.alt || product.name}
              ref={modalImageRef}
              className={`w-full h-full transition-transform duration-500 group-hover:scale-[1.03] ${isLogoFallback ? 'object-contain p-6' : 'object-cover'}`}
              loading="eager"
              onError={(e) => { e.currentTarget.src = PRODUCT_PLACEHOLDER; e.currentTarget.className = e.currentTarget.className.replace('object-cover', 'object-contain p-6') }}
              onClick={() => setFullscreen(true)}
              style={{ cursor: 'zoom-in' }}
            />

            <button
              onClick={() => setFullscreen(true)}
              className="absolute top-2 left-2 w-8 h-8 rounded-full bg-white/90 backdrop-blur-sm text-[#7A4A50] hover:text-[#C41E3A] flex items-center justify-center shadow-sm opacity-0 group-hover:opacity-100 transition-opacity"
              title="تكبير الصورة"
              aria-label="تكبير الصورة"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>

            {images.length > 1 && (
              <>
                <button
                  onClick={e => { e.stopPropagation(); prev() }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 backdrop-blur-sm text-[#7A4A50] hover:bg-[#C41E3A] hover:text-white flex items-center justify-center shadow-md transition-colors"
                  aria-label="الصورة السابقة"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  onClick={e => { e.stopPropagation(); next() }}
                  className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 backdrop-blur-sm text-[#7A4A50] hover:bg-[#C41E3A] hover:text-white flex items-center justify-center shadow-md transition-colors"
                  aria-label="الصورة التالية"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </>
            )}

            {images.length > 1 && (
              <span className="absolute bottom-2 right-2 bg-black/60 text-white text-[10px] px-2 py-0.5 rounded-full backdrop-blur-sm font-bold">
                {activeIdx + 1}/{images.length}
              </span>
            )}

            {onSale && discountPercent > 0 && (
              <span className="absolute top-0 right-0 z-10 inline-flex items-center leading-none rounded-bl-2xl bg-gradient-to-l from-[#C41E3A] to-[#A01729] text-white text-[10.5px] font-black px-3 py-1.5 shadow-md">
                خصم {discountPercent}%
              </span>
            )}
          </div>

          {images.length > 1 && (
            <div className="flex items-center justify-center gap-2 overflow-x-auto no-scrollbar pt-2 pb-1">
              {images.map((img, i) => (
                <button
                  key={i}
                  onClick={() => setActiveIdx(i)}
                  className={`w-14 h-14 rounded-xl overflow-hidden border-2 transition-all shrink-0 bg-white ${
                    i === activeIdx ? 'border-[#C41E3A] scale-105' : 'border-[#F0D4D8] hover:border-[#C41E3A]/50'
                  }`}
                  aria-label={`صورة ${i + 1}`}
                >
                  <img src={img.url} alt="" className="w-full h-full object-cover" loading="lazy" />
                </button>
              ))}
            </div>
          )}

          <div className="hidden sm:flex mt-3 pt-3 border-t border-[#F0D4D8] items-center gap-1.5 text-xs text-[#7A4A50] font-semibold">
            <Gift className="w-3.5 h-3.5 text-[#C41E3A]" />
            هدية فاخرة من تشكيلة البورنو
          </div>
        </div>

        {/* Details */}
        <div className="p-4 sm:p-5 flex flex-col bg-white">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/borno-logo.jpg"
                alt="البورنو"
                className="w-10 h-10 rounded-xl border border-[#F0D4D8] bg-white object-contain p-1 shrink-0 shadow-xs"
              />
              <div className="min-w-0">
                <p className="text-xs font-black text-[#C41E3A] m-0 truncate">البورنو</p>
                <p className="text-[10px] text-[#7A4A50] m-0 mt-0.5 font-bold">للهدايا والتغليف الفاخر</p>
              </div>
            </div>
            <span className="hidden sm:inline-flex text-[10px] font-bold text-[#C41E3A] bg-[#FFF0F3] border border-[#F0D4D8] rounded-full px-2.5 py-1 shrink-0">
              تفاصيل الهدية
            </span>
          </div>

          <div className="pt-2">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-[11px] font-black text-[#C41E3A] uppercase tracking-wider">
                {product.categoryName}
              </span>
              <div className="flex items-center gap-1.5">
                {product.badge && (
                  <span className="bg-[#FFF0F3] border border-[#F0D4D8] text-[#C41E3A] text-[10px] font-black px-2.5 py-0.5 rounded-full">
                    {product.badge}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-start justify-between gap-3 mb-3">
              <h2 className="text-xl sm:text-2xl font-black text-[#2D1215] m-0 leading-snug">
                {product.name}
              </h2>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void shareProduct()}
                  className="w-9 h-9 rounded-xl border border-[#F0D4D8] bg-white text-[#7A4A50] hover:text-[#C41E3A] hover:border-[#C41E3A] hover:bg-[#FFF0F3] inline-flex items-center justify-center transition-colors"
                  title="مشاركة المنتج"
                  aria-label="مشاركة المنتج"
                >
                  <Share2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => void copyProductLink()}
                  className={`w-9 h-9 rounded-xl border inline-flex items-center justify-center transition-colors ${copiedLink ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : 'border-[#F0D4D8] bg-white text-[#7A4A50] hover:text-[#C41E3A] hover:border-[#C41E3A] hover:bg-[#FFF0F3]'}`}
                  title={copiedLink ? 'تم نسخ الرابط' : 'نسخ رابط المنتج'}
                  aria-label={copiedLink ? 'تم نسخ الرابط' : 'نسخ رابط المنتج'}
                >
                  {copiedLink ? <Check className="w-4 h-4" /> : <Link2 className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-baseline gap-2.5 mb-2 flex-wrap">
              <strong className={`text-2xl sm:text-3xl font-black ${onSale ? 'text-[#C41E3A]' : 'text-[#2D1215]'}`} dir="ltr">
                {formatPrice(effectivePrice * qty)}
              </strong>
              {onSale && (
                <span className="text-base text-[#B07080] line-through font-medium" dir="ltr">
                  {formatPrice(basePrice * qty)}
                </span>
              )}
              {qty > 1 && (
                <span className="text-xs text-[#7A4A50] font-medium">
                  ({formatPrice(effectivePrice)} للقطعة)
                </span>
              )}
            </div>

            {onSale && product.saleEndDate && (
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#C41E3A] bg-[#FFF0F3] border border-[#F0D4D8] rounded-full px-3 py-1 mb-4">
                <span>⏱ {getOfferRemainingLabel(product.saleEndDate) || 'عرض محدود'}</span>
                <span className="text-[#7A4A50] font-semibold">• ينتهي في {formatShortDate(product.saleEndDate)}</span>
              </div>
            )}
            {!(onSale && product.saleEndDate) && <div className="mb-2" />}

            {/* ── Product Variants Selection ── */}
            {hasVariants && product.options && product.options.length > 0 && (
              <div className="mb-5 space-y-4 bg-gradient-to-b from-[#FFF8F5] to-white p-4 rounded-2xl border border-[#F0D4D8] shadow-2xs">
                {product.options.map(opt => {
                  const isColor = opt.name.includes('لون') || opt.name.toLowerCase().includes('color')
                  const isSize = opt.name.includes('حجم') || opt.name.includes('مقاس') || opt.name.toLowerCase().includes('size')

                  return (
                    <div key={opt.id || opt.name} className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#2D1215] flex items-center gap-1.5">
                          {isColor ? (
                            <Palette className="w-3.5 h-3.5 text-[#C41E3A]" />
                          ) : isSize ? (
                            <Layers className="w-3.5 h-3.5 text-[#C41E3A]" />
                          ) : (
                            <span className="w-2 h-2 rounded-full bg-[#C41E3A]" />
                          )}
                          <span>{opt.name}:</span>
                          <strong className="text-[#C41E3A] font-black">{selectedOptions[opt.name] || opt.values[0]}</strong>
                        </span>
                        <span className="text-[10px] text-[#B07080] font-bold">
                          ({opt.values.length} خيارات)
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {opt.values.map(val => {
                          const isSelected = selectedOptions[opt.name] === val
                          const matchingVariant = product.variants?.find(v => v.optionsValues?.[opt.name] === val)
                          const colorHex = matchingVariant?.colorHex

                          // Check if this option value is out of stock in combination with other chosen options
                          const testCombo = { ...selectedOptions, [opt.name]: val }
                          const comboVariant = product.variants?.find(v => {
                            if (!v.optionsValues) return false
                            return Object.entries(testCombo).every(([k, vVal]) => v.optionsValues[k] === vVal)
                          })
                          const isComboOutOfStock = comboVariant && (comboVariant.stockQuantity || 0) <= 0

                          return (
                            <button
                              key={val}
                              type="button"
                              onClick={() => handleOptionSelect(opt.name, val)}
                              className={`relative group px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                                isSelected
                                  ? 'bg-[#C41E3A] text-white shadow-sm ring-2 ring-[#C41E3A]/30 scale-[1.02]'
                                  : isComboOutOfStock
                                  ? 'bg-gray-100 text-gray-400 border border-gray-200 line-through opacity-70'
                                  : 'bg-white text-[#2D1215] border border-[#F0D4D8] hover:border-[#C41E3A] hover:text-[#C41E3A] hover:bg-[#FFF0F3]'
                              }`}
                            >
                              {isColor && colorHex && (
                                <span
                                  className={`w-4 h-4 rounded-full border shrink-0 transition-transform ${
                                    isSelected ? 'border-white scale-110 shadow-sm' : 'border-black/20'
                                  }`}
                                  style={{ backgroundColor: colorHex }}
                                />
                              )}
                              <span>{val}</span>
                              {isSelected && (
                                <Check className="w-3.5 h-3.5 text-white mr-0.5 animate-scale-in" />
                              )}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}

                {/* Selected Combo Summary pill */}
                {Object.keys(selectedOptions).length > 0 && (
                  <div className="pt-2 border-t border-[#F0D4D8] flex items-center justify-between text-[11px] text-[#7A4A50]">
                    <span>المواصفة المحددة:</span>
                    <span className="font-bold text-[#2D1215] bg-[#FFF8F5] px-2.5 py-0.5 rounded-lg border border-[#F0D4D8]">
                      {Object.values(selectedOptions).join(' / ')}
                    </span>
                  </div>
                )}
              </div>
            )}

            {product.description?.trim() && (
              <p className="text-xs sm:text-sm text-[#7A4A50] leading-relaxed mb-4 whitespace-pre-line font-medium">
                {product.description}
              </p>
            )}

            {/* Stock status indicator */}
            <div className="flex items-center gap-2 mb-4 p-2.5 rounded-xl bg-[#FFF8F5] border border-[#F0D4D8]">
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${isAvailable ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`} />
              <span className={`text-xs font-bold ${isAvailable ? 'text-emerald-700' : 'text-rose-700'}`}>
                {isAvailable
                  ? 'متوفر وجاهز للتجهيز والتوصيل'
                  : hasStock && currentCartQuantity >= currentStock
                  ? 'تمت إضافة كامل الكمية المتاحة إلى السلة'
                  : 'نفذت الكمية — غير متوفر حالياً'}
              </span>
            </div>

            {productCartItems.length > 0 && (
              <div className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3">
                <div className="flex items-center gap-2 mb-2 text-emerald-800">
                  <ShoppingBag className="w-4 h-4 shrink-0" />
                  <span className="text-xs font-black">المضاف إلى السلة من هذا الصنف</span>
                </div>
                <div className="space-y-1.5">
                  {productCartItems.map(item => (
                    <div
                      key={`${item.id}-${item.selectedPackaging?.id || 'no-packaging'}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-emerald-100 bg-white/80 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <span className="block truncate text-[11px] font-bold text-[#2D1215]">
                          {item.selectedVariant?.title || 'الخيار الأساسي'}
                        </span>
                        {item.selectedPackaging && (
                          <span className="block truncate text-[10px] text-[#7A4A50] mt-0.5">
                            مع {item.selectedPackaging.name}
                          </span>
                        )}
                      </div>
                      <span className="shrink-0 rounded-lg bg-emerald-100 px-2 py-1 text-[11px] font-black text-emerald-800" dir="ltr">
                        × {item.quantity}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {isAvailable && (
              <div className="flex items-center gap-3 mb-4">
                <span className="text-xs font-bold text-[#2D1215]">الكمية:</span>
                <div className="flex items-center gap-2 bg-[#FFF8F5] border border-[#F0D4D8] rounded-xl px-3 py-1.5 shadow-xs">
                  <button
                    onClick={() => updateQuantity(qty - 1)}
                    className="w-6 h-6 rounded-lg hover:bg-white flex items-center justify-center text-[#7A4A50] hover:text-[#C41E3A] transition-colors"
                    aria-label="تقليل الكمية"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-bold text-sm text-[#2D1215] w-5 text-center">{qty}</span>
                  <button
                    onClick={() => updateQuantity(qty + 1)}
                    disabled={remainingStock <= 0 || qty >= remainingStock}
                    className="w-6 h-6 rounded-lg hover:bg-white flex items-center justify-center text-[#7A4A50] hover:text-[#C41E3A] transition-colors disabled:opacity-40"
                    aria-label="زيادة الكمية"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {packagingOptions.length > 0 && (
              <div className="mb-4 pt-3 border-t border-[#F0D4D8] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#2D1215]">تغليف هدايا</span>
                  {packagingUnitPrice > 0 && (
                    <span className="text-[11px] font-bold text-[#C41E3A]" dir="ltr">
                      +{formatPrice(packagingUnitPrice)}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                          onClick={() => { setSelectedPkgId(''); setSelectedPkgVariantId(''); setPackagingQuantity(0) }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      !selectedPkgId
                        ? 'border-[#C41E3A] bg-[#FFF0F3] text-[#C41E3A]'
                        : 'border-[#F0D4D8] bg-white text-[#7A4A50] hover:border-[#C41E3A]/50'
                    }`}
                  >
                    بدون تغليف
                  </button>
                  {packagingOptions.map(opt => {
                    const active = selectedPkgId === opt.id
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setSelectedPkgId(opt.id)
                          setSelectedPkgVariantId(opt.variants[0]?.id ?? '')
                          setPackagingQuantity(qty)
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          active
                            ? 'border-[#C41E3A] bg-[#FFF0F3] text-[#C41E3A]'
                            : 'border-[#F0D4D8] bg-white text-[#7A4A50] hover:border-[#C41E3A]/50'
                        }`}
                      >
                        <span>{opt.name}</span>
                        {opt.price > 0 && (
                          <span className="text-[10px] opacity-80" dir="ltr">+{opt.price} ₪</span>
                        )}
                      </button>
                    )
                  })}
                </div>

                {activePackagingOption && activePackagingOption.variants.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {activePackagingOption.variants.map(v => {
                      const active = activePackagingVariant?.id === v.id
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setSelectedPkgVariantId(v.id)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                            active
                              ? 'border-[#C41E3A] bg-[#FFF0F3] text-[#C41E3A]'
                              : 'border-[#F0D4D8] bg-[#FFF8F5] text-[#2D1215] hover:border-[#C41E3A]/50'
                          }`}
                        >
                          {v.colorHex && (
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                              style={{ backgroundColor: v.colorHex }}
                            />
                          )}
                          <span>{v.name}</span>
                        </button>
                      )
                    })}
                  </div>
                )}

                {selectedPackaging && (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-[#F0D4D8] bg-white px-3 py-2.5">
                    <div className="min-w-0">
                      <span className="block text-[11px] font-black text-[#2D1215]">عدد القطع المغلّفة</span>
                      <span className="block text-[10px] text-[#7A4A50] mt-0.5">من أصل {qty} قطع — التغليف يُحسب لكل قطعة</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 rounded-xl bg-[#FFF8F5] border border-[#F0D4D8] p-1">
                      <button type="button" onClick={() => setPackagingQuantity(value => Math.max(0, value - 1))} disabled={selectedPackagingQuantity <= 0} className="w-7 h-7 rounded-lg text-[#7A4A50] hover:bg-white hover:text-[#C41E3A] disabled:opacity-40 cursor-pointer" aria-label="تقليل عدد القطع المغلفة"><Minus className="w-3.5 h-3.5 mx-auto" /></button>
                      <span className="w-6 text-center text-sm font-black text-[#C41E3A]" dir="ltr">{selectedPackagingQuantity}</span>
                      <button type="button" onClick={() => setPackagingQuantity(value => Math.min(qty, value + 1))} disabled={selectedPackagingQuantity >= qty} className="w-7 h-7 rounded-lg text-[#7A4A50] hover:bg-white hover:text-[#C41E3A] disabled:opacity-40 cursor-pointer" aria-label="زيادة عدد القطع المغلفة"><Plus className="w-3.5 h-3.5 mx-auto" /></button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="mt-auto pt-3 border-t border-[#F0D4D8] flex items-center gap-2.5">
            {onToggleFavorite && (
              <button
                type="button"
                onClick={() => onToggleFavorite(product)}
                className={`h-12 w-12 shrink-0 rounded-2xl border flex items-center justify-center transition-all cursor-pointer active:scale-95 ${
                  isFavorite
                    ? 'bg-[#FFF0F3] border-[#C41E3A]/40 text-[#C41E3A] shadow-xs'
                    : 'bg-[#FFF8F5] border-[#F0D4D8] text-[#7A4A50] hover:border-[#C41E3A]/40 hover:text-[#C41E3A]'
                }`}
                aria-label={isFavorite ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
                aria-pressed={isFavorite}
                title={isFavorite ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
              >
                <Heart className={`w-5 h-5 ${isFavorite ? 'fill-[#C41E3A] text-[#C41E3A]' : ''}`} />
              </button>
            )}
            <button
              onClick={handleAdd}
              disabled={!isAvailable || added}
              className={`flex-1 py-3.5 rounded-2xl font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer ${
                added
                  ? 'bg-emerald-600 text-white'
                  : 'bg-[#C41E3A] hover:bg-[#A01729] text-white shadow-md active:scale-95'
              } disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              {added ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>تمت الإضافة — اختر متغيرًا آخر</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-4 h-4" />
                  <span>
                    {!isAvailable
                      ? 'غير متوفر حالياً'
                      : hasStock && currentCartQuantity >= currentStock
                        ? 'الكمية مكتملة في السلة'
                        : `أضف إلى السلة — ${formatPrice((effectivePrice * qty) + (packagingUnitPrice * selectedPackagingQuantity))}`}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>

      </div>

      {fullscreen && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 cursor-zoom-out"
          onClick={() => setFullscreen(false)}
        >
          <img
            src={images[activeIdx]?.url || PRODUCT_PLACEHOLDER}
            alt={images[activeIdx]?.alt || product.name}
            className="max-h-[90vh] max-w-[90vw] object-contain rounded-2xl shadow-2xl"
          />
        </div>
      )}
    </Modal>
  )
}

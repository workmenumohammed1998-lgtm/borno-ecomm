import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import {
  ShoppingBag,
  Search,
  Menu,
  X,
  Plus,
  Minus,
  Trash2,
  ArrowLeft,
  Truck,
  AlertCircle,
  Gift,
  Heart,
  UserRound,
  Package,
  Download,
  Clock,
} from 'lucide-react'
import type { CartItem, Product, ProductVariant, SelectedPackaging, SiteSettings } from '../../types'
import ProductModal from '../store/ProductModal'
import { useCurrency } from '../../context/CurrencyContext'
import { getFreeShippingStatus, isProductOnSale, getEffectiveProductPrice, getEffectiveCartItemPrice } from '../../utils/commerce'
import { getUnitPriceBreakdown } from '../../context/PackagingContext'
import { resolveStoreName } from '../../utils/brand'
import { getLiveBusinessStatus } from '../../utils/businessHours'
import { PRODUCT_PLACEHOLDER } from '../../utils/placeholder'
import type { FlyToCartDetail } from '../../utils/flyToCart'

interface Props {
  cartCount: number
  cartTotal: number
  cartItems: CartItem[]
  onRemoveItem: (id: string) => void
  onClearCart?: () => void
  onUpdateQty?: (id: string, qty: number) => void
  onCheckout: () => void
  settings?: SiteSettings
  favoriteCount?: number
  favoriteItems?: Product[]
  onRemoveFavorite?: (id: string) => void
  onClearFavorites?: () => void
  onAddToCart?: (product: Product, quantity?: number, selectedVariant?: ProductVariant) => void
  orderPackaging?: SelectedPackaging
  orderPackagingOptions?: SiteSettings['orderPackagingOptions']
  onSetOrderPackaging?: (value?: SelectedPackaging) => void
}

const NAV_LINKS = [
  { to: '/', label: 'الرئيسية' },
  { to: '/products', label: 'المتجر' },
  { to: '/categories', label: 'الأقسام' },
  { to: '/#packaging-services', label: 'خدمات التغليف' },
  { to: '/#story', label: 'عن البورنو' },
]

export default function Navbar({
  cartCount,
  cartTotal,
  cartItems,
  onRemoveItem,
  onClearCart,
  onUpdateQty,
  onCheckout,
  settings,
  favoriteCount = 0,
  favoriteItems = [],
  onRemoveFavorite,
  onClearFavorites,
  onAddToCart,
  orderPackaging,
  orderPackagingOptions,
  onSetOrderPackaging,
}: Props) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  const [favoritesOpen, setFavoritesOpen] = useState(false)
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [confirmClearCart, setConfirmClearCart] = useState(false)
  const [flyingItems, setFlyingItems] = useState<Array<FlyToCartDetail & { id: number; left: number; top: number; size: number; opacity: number }>>([])

  const { formatPrice } = useCurrency()
  const navigate = useNavigate()
  const location = useLocation()
  const storeName = resolveStoreName(settings?.storeName)

  useEffect(() => {
    const handleFlyToCart = (event: Event) => {
      const detail = (event as CustomEvent<FlyToCartDetail>).detail
      const cartTarget = document.querySelector('[data-cart-target="navbar-cart"]')
      if (!detail?.sourceRect || !cartTarget) return
      const targetRect = cartTarget.getBoundingClientRect()
      const id = Date.now() + Math.random()
      const start = detail.sourceRect
      const item = {
        ...detail,
        id,
        left: start.left + start.width / 2,
        top: start.top + start.height / 2,
        size: Math.max(42, Math.min(70, Math.min(start.width, start.height))),
        opacity: 1,
      }
      setFlyingItems(current => [...current, item])
      window.requestAnimationFrame(() => {
        const targetLeft = targetRect.left + targetRect.width / 2
        const targetTop = targetRect.top + targetRect.height / 2
        if (detail.path === 'arc') {
          const dropSize = Math.max(34, item.size - 8)
          const dropTop = Math.max(item.top + 60, window.innerHeight - dropSize / 2 - 22)
          setFlyingItems(current => current.map(flying => flying.id === id
            ? { ...flying, left: item.left, top: item.top + Math.min(125, window.innerHeight * 0.16), size: Math.max(34, item.size - 8), opacity: 1 }
            : flying
          ))
          window.setTimeout(() => {
            setFlyingItems(current => current.map(flying => flying.id === id
              ? { ...flying, left: targetLeft, top: targetTop, size: 24, opacity: 0.35 }
              : flying
            ))
          }, 700)
          window.requestAnimationFrame(() => {
            setFlyingItems(current => current.map(flying => flying.id === id
              ? { ...flying, left: item.left, top: dropTop, size: dropSize, opacity: 1 }
              : flying
            ))
          })
        } else {
          setFlyingItems(current => current.map(flying => flying.id === id
            ? { ...flying, left: targetLeft, top: targetTop, size: 24, opacity: 0.35 }
            : flying
          ))
        }
      })
      window.setTimeout(() => setFlyingItems(current => current.filter(flying => flying.id !== id)), detail.path === 'arc' ? 1450 : 720)
    }
    window.addEventListener('borno:fly-to-cart', handleFlyToCart)
    return () => window.removeEventListener('borno:fly-to-cart', handleFlyToCart)
  }, [])

  useEffect(() => {
    if (!menuOpen && !cartOpen && !favoritesOpen) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previous }
  }, [menuOpen, cartOpen, favoritesOpen])

  function handleSearch(e: React.FormEvent) {
    e.preventDefault()
    if (searchQuery.trim()) {
      navigate(`/products?q=${encodeURIComponent(searchQuery.trim())}`)
      setMenuOpen(false)
    }
  }

  function isActive(to: string) {
    if (to.startsWith('/#')) return location.hash === to.slice(1)
    if (to === '/') return location.pathname === '/' && !location.hash
    return location.pathname.startsWith(to)
  }

  const {
    enabled: freeShippingEnabled,
    threshold: freeShippingLimit,
    isFreeShipping,
    remaining: remainingForFreeShipping,
    progress: freeShippingProgress,
  } = getFreeShippingStatus(cartTotal, settings?.freeShippingThreshold, settings?.freeShippingEnabled !== false)
  const ordersEnabled = settings?.ordersEnabled !== false
  const liveStatus = getLiveBusinessStatus(settings?.businessHours)
  const customTickerMessages = (settings?.announcementMessages ?? '').split(/\r?\n/).map(message => message.trim()).filter(Boolean)
  const tickerMessages = customTickerMessages

  return (
    <>
      {/* Announcement bar */}
      {!ordersEnabled ? (
        <div className="bg-amber-500/15 text-amber-900 text-center text-[11px] sm:text-xs py-2 px-4 flex items-center justify-center gap-2 tracking-wide border-b border-amber-300">
          <AlertCircle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
          <span className="font-semibold">استقبال الطلبات متوقف مؤقتاً — يمكنك تصفح المنتجات والخدمات بالكامل</span>
        </div>
      ) : tickerMessages.length > 0 ? (
        <div className="announcement-ticker bg-[#C41E3A] text-white border-b border-[#A01729] shadow-sm" aria-label="الإعلانات">
          <div className="announcement-ticker__viewport">
            <div className="announcement-ticker__track">
              {[0, 1].map(copy => (
                <div className="announcement-ticker__group" key={copy} aria-hidden={copy === 1}>
                  {tickerMessages.map((message, index) => (
                    <span className="announcement-ticker__item" key={`${copy}-${index}-${message}`}>
                      <Gift className="w-3 h-3 text-amber-200 shrink-0" />
                      <span>{message}</span>
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="relative bg-[#C41E3A] text-white text-center text-[11px] sm:text-xs py-2 px-4 shadow-sm">
          <div className="container flex items-center justify-center gap-2 sm:gap-4 flex-wrap font-medium">
            <span className="inline-flex items-center gap-1.5">
              <Truck className="w-3.5 h-3.5 text-amber-200 shrink-0" />
              {!freeShippingEnabled
                ? 'توصيل سريع وهدايا مغلّفة بحب'
                : freeShippingLimit > 0
                  ? `شحن مجاني وتغليف مميز للطلبات فوق ${formatPrice(freeShippingLimit)}`
                  : 'شحن مجاني لجميع الطلبات'}
            </span>
            <span className="text-white/40 hidden sm:inline">|</span>
            <span className="hidden sm:inline-flex items-center gap-1.5 text-white/90">
              <Package className="w-3.5 h-3.5 text-amber-200 shrink-0" />
              تغليف هدايا فاخر وباقات مخصصة لكافة المناسبات
            </span>
          </div>
        </div>
      )}

      {/* Main sticky header */}
      <header className="sticky top-2 lg:top-0 z-40 mt-3 lg:mt-0 mx-2 sm:mx-3 lg:mx-0 rounded-[1.35rem] lg:rounded-none bg-white/90 backdrop-blur-xl border border-[#F0D4D8] lg:border-x-0 shadow-[0_10px_30px_-18px_rgba(45,18,21,0.35)] lg:shadow-[0_4px_20px_-10px_rgba(196,30,58,0.08)] transition-[border-radius,box-shadow] duration-300">
        <div className="container min-w-0 flex items-center justify-between h-[60px] sm:h-[66px] lg:h-[78px] gap-1 sm:gap-3">

          {/* Brand */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              className="lg:hidden w-9 h-9 sm:w-10 sm:h-10 rounded-xl border border-[#F0D4D8] flex items-center justify-center text-[#2D1215] hover:bg-[#FFF0F3] hover:border-[#C41E3A]/40 transition-colors"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label="فتح القائمة"
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X className="w-5 h-5 text-[#C41E3A]" /> : <Menu className="w-5 h-5" />}
            </button>

            <Link
              to="/"
              className="flex items-center gap-1.5 sm:gap-3 no-underline group select-none"
              onClick={() => setMenuOpen(false)}
              title={storeName}
            >
              <div className="relative w-9 h-9 sm:w-11 sm:h-11 lg:w-14 lg:h-14 rounded-xl lg:rounded-2xl overflow-hidden border border-[#F0D4D8] group-hover:border-[#C41E3A]/50 transition-all duration-300 shrink-0 bg-white shadow-sm flex items-center justify-center p-1">
                <img
                  src="/borno-logo.jpg"
                  alt="البورنو"
                  className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <div className="hidden lg:flex flex-col">
                <span className="text-xl sm:text-2xl font-black leading-none text-[#C41E3A] tracking-tight group-hover:text-[#A01729] transition-colors">
                  البورنو
                </span>
                <span className="text-[10px] sm:text-[11px] text-[#7A4A50] font-bold mt-1 tracking-wide">
                  للهدايا والتغليف
                </span>
              </div>
            </Link>
          </div>

          {/* Desktop navigation */}
          <nav className="hidden lg:flex items-center gap-6 xl:gap-8" aria-label="التنقل الرئيسي">
            {NAV_LINKS.map(link => (
              <HeaderNavLink key={link.to} to={link.to} active={isActive(link.to)}>
                {link.label}
              </HeaderNavLink>
            ))}
          </nav>

          {/* Actions */}
          <div className="flex min-w-0 items-center gap-1 sm:gap-3">

            {/* Search (desktop) */}
            <form
              onSubmit={handleSearch}
              className="hidden xl:flex items-center gap-2 bg-[#FFF8F5] border border-[#F0D4D8] rounded-full px-3.5 py-2 focus-within:border-[#C41E3A] focus-within:bg-white focus-within:shadow-[0_0_0_3px_rgba(196,30,58,0.1)] transition-all"
              role="search"
            >
              <Search className="w-4 h-4 text-[#C41E3A] shrink-0" />
              <input
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="ابحث عن هدية أو باقة..."
                className="border-0 outline-none text-xs text-[#2D1215] placeholder-[#B07080] bg-transparent w-36 focus:w-48 transition-all"
                aria-label="بحث في المتجر"
              />
              {searchQuery && (
                <button type="button" onClick={() => setSearchQuery('')} className="text-[#B07080] hover:text-[#2D1215]" aria-label="مسح البحث">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </form>

            {/* Mobile search shortcut: the full search field stays inside the menu. */}
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="lg:hidden inline-flex w-9 h-9 items-center justify-center rounded-full border border-[#F0D4D8] bg-[#FFF8F5] text-[#7A4A50] hover:text-[#C41E3A] hover:border-[#C41E3A]/40 transition-colors"
              title="البحث"
              aria-label="فتح البحث"
            >
              <Search className="w-4 h-4" />
            </button>

            {/* Track order: compact icon beside the cart on mobile. */}
            <Link
              to="/track"
              className="inline-flex items-center justify-center gap-1.5 w-9 h-9 lg:w-auto lg:h-auto lg:px-3.5 lg:py-2 rounded-full border border-[#F0D4D8] bg-[#FFF8F5] text-[#7A4A50] hover:text-[#C41E3A] hover:border-[#C41E3A]/40 transition-colors shadow-xs text-xs font-bold no-underline"
              title="تتبع طلبك"
              aria-label="تتبع طلبك"
            >
              <Truck className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-[#C41E3A]" />
              <span className="hidden lg:inline">تتبع طلبي</span>
            </Link>

            {/* Favorites */}
            <button
              type="button"
              onClick={() => setFavoritesOpen(true)}
              className="inline-flex relative items-center justify-center gap-1.5 w-9 h-9 lg:w-auto lg:h-auto lg:px-3 lg:py-2 rounded-full border border-[#F0D4D8] bg-[#FFF8F5] text-[#7A4A50] hover:text-[#C41E3A] hover:border-[#C41E3A]/40 transition-colors shadow-xs text-xs font-bold cursor-pointer"
              title="المفضلة"
              aria-label={`المفضلة (${favoriteCount} أصناف)`}
            >
              <Heart className={`w-4 h-4 text-[#C41E3A] ${favoriteCount > 0 ? 'fill-[#C41E3A]' : ''}`} />
              <span className="hidden md:inline">المفضلة</span>
              {favoriteCount > 0 && (
                <span className="absolute -top-1 -right-1 sm:static bg-[#C41E3A] text-white text-[10px] font-black min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center shadow-xs">
                  {favoriteCount}
                </span>
              )}
            </button>

            {/* Cart */}
            <button
              onClick={() => setCartOpen(true)}
              data-cart-target="navbar-cart"
              className="relative flex items-center gap-2 rounded-full bg-gradient-to-l from-[#C41E3A] to-[#A01729] hover:from-[#E8405A] hover:to-[#C41E3A] text-white px-2.5 sm:pl-3.5 sm:pr-4 py-2 sm:py-2.5 shadow-[0_8px_20px_-8px_rgba(196,30,58,0.5)] transition-all group active:scale-95"
              aria-label={`سلة التسوق (${cartCount} قطع)`}
            >
              <ShoppingBag className="w-4 h-4 group-hover:scale-110 transition-transform" />
              <span className="text-xs font-bold hidden sm:inline">السلة</span>
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-1 sm:static bg-[#D4AF37] text-[#2D1215] text-[11px] font-black min-w-[20px] h-5 px-1.5 rounded-full flex items-center justify-center shadow-sm animate-scale-in">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {menuOpen && (
          <div className="lg:hidden mt-2 -mx-px rounded-[1.35rem] bg-white/98 backdrop-blur-xl border border-[#F0D4D8] min-h-[calc(100dvh-78px)] max-h-[calc(100dvh-78px)] overflow-y-auto mobile-menu-enter shadow-2xl">
            <div className="container py-5 flex flex-col gap-4">
              {/* Mobile search */}
              <form onSubmit={handleSearch} className="flex items-center gap-2 bg-[#FFF8F5] border border-[#F0D4D8] rounded-2xl px-3.5 py-3 focus-within:border-[#C41E3A]">
                <Search className="w-4 h-4 text-[#C41E3A]" />
                <input
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="ابحث عن هدية أو باقة مميزة..."
                  className="border-0 outline-none text-sm bg-transparent flex-1 text-[#2D1215] placeholder-[#B07080]"
                  aria-label="بحث في المتجر"
                />
                {searchQuery && (
                  <button type="button" onClick={() => setSearchQuery('')} aria-label="مسح البحث">
                    <X className="w-4 h-4 text-[#B07080]" />
                  </button>
                )}
              </form>

              <div className="flex flex-col">
                {NAV_LINKS.filter(link => !link.to.startsWith('/#')).map(link => (
                  <MobileNavLink key={link.to} to={link.to} onClick={() => setMenuOpen(false)}>
                    {link.label}
                  </MobileNavLink>
                ))}
                <MobileNavLink to="/track" onClick={() => setMenuOpen(false)}>
                  <div className="flex items-center gap-2">
                    <Truck className="w-4 h-4 text-[#C41E3A]" />
                    <span>تتبع طلبك</span>
                  </div>
                </MobileNavLink>
                <button
                  type="button"
                  onClick={() => { setMenuOpen(false); window.dispatchEvent(new Event('pwa-install-open')) }}
                  className="text-sm font-bold text-[#2D1215] py-3.5 border-b border-[#F0D4D8] hover:text-[#C41E3A] transition-colors flex items-center justify-between w-full text-right cursor-pointer"
                  aria-label="تثبيت متجر البورنو كتطبيق"
                >
                  <div className="flex items-center gap-2">
                    <Download className="w-4 h-4 text-[#C41E3A]" />
                    <span>تثبيت التطبيق</span>
                  </div>
                  <ArrowLeft className="w-4 h-4 text-[#C41E3A]" />
                </button>
                <button
                  type="button"
                  onClick={() => { setMenuOpen(false); setFavoritesOpen(true) }}
                  className="text-sm font-bold text-[#2D1215] py-3.5 border-b border-[#F0D4D8] hover:text-[#C41E3A] transition-colors flex items-center justify-between w-full text-right cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <Heart className={`w-4 h-4 text-[#C41E3A] ${favoriteCount > 0 ? 'fill-[#C41E3A]' : ''}`} />
                    <span>المفضلة ({favoriteCount})</span>
                  </div>
                  <ArrowLeft className="w-4 h-4 text-[#C41E3A]" />
                </button>
              </div>

              <div className={`flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-xs font-bold ${
                liveStatus.isOpenNow
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-[#FFF0F3] border-[#F0D4D8] text-[#C41E3A]'
              }`}>
                <span className="inline-flex items-center gap-2">
                  <Clock className="w-4 h-4 shrink-0" />
                  <span>{liveStatus.statusLabel}</span>
                </span>
                <span className={`w-2 h-2 rounded-full ${liveStatus.isOpenNow ? 'bg-emerald-500 animate-pulse' : 'bg-[#C41E3A]'}`} />
              </div>

              <div className="pt-2">
                <Link
                  to="/products"
                  onClick={() => setMenuOpen(false)}
                  className="btn-primary w-full py-3 text-xs"
                >
                  <Gift className="w-4 h-4" />
                  تسوّق الهدايا
                </Link>
              </div>

              <div className="pt-3 border-t border-[#F0D4D8] text-center">
                <span className="text-[11px] text-[#7A4A50] font-bold">البورنو للهدايا والتغليف · أجمل اللحظات تبدأ هنا ✨</span>
              </div>

            </div>
          </div>
        )}
      </header>

      {/* Favorites drawer */}
      {favoritesOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm drawer-backdrop-enter"
          onClick={() => setFavoritesOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="قائمة المفضلة"
        >
          <aside
            className="fixed inset-x-0 bottom-0 h-[min(88dvh,760px)] max-h-[92dvh] rounded-t-[2rem] border-t border-[#F0D4D8] bg-white flex flex-col drawer-panel-enter shadow-[0_-18px_50px_-22px_rgba(45,18,21,0.45)] lg:inset-x-auto lg:bottom-auto lg:top-0 lg:left-0 lg:h-full lg:max-h-none lg:w-full lg:max-w-md lg:rounded-none lg:border-t-0 lg:border-r lg:shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="lg:hidden flex justify-center pt-2.5 pb-1.5 shrink-0" aria-hidden="true">
              <span className="w-11 h-1 rounded-full bg-[#E8B4BC]" />
            </div>

            {/* Header */}
            <div className="px-4 sm:px-6 py-4 border-b border-[#F0D4D8] flex items-center justify-between bg-[#FFF8F5] shrink-0">
              <div>
                <h3 className="text-xl font-bold text-[#2D1215] m-0 flex items-center gap-2">
                  <Heart className="w-5 h-5 text-[#C41E3A] fill-[#C41E3A]" />
                  المفضلة
                  {favoriteCount > 0 && (
                    <span className="text-xs text-[#C41E3A] font-bold bg-[#FFF0F3] border border-[#F0D4D8] px-2 py-0.5 rounded-full">
                      {favoriteCount}
                    </span>
                  )}
                </h3>
                <p className="text-[11px] text-[#7A4A50] m-0 mt-0.5">
                  الأصناف التي قمت بحفظها على متصفحك للعودة إليها لاحقاً
                </p>
              </div>
              <button
                onClick={() => setFavoritesOpen(false)}
                className="w-9 h-9 rounded-xl border border-[#F0D4D8] hover:border-[#C41E3A] text-[#7A4A50] hover:text-[#C41E3A] flex items-center justify-center transition-colors cursor-pointer"
                aria-label="إغلاق المفضلة"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Items */}
            <div className="flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6 py-4 touch-pan-y">
              {favoriteItems.length === 0 ? (
                <div className="text-center py-20">
                  <div className="w-20 h-20 rounded-2xl bg-[#FFF0F3] border border-[#F0D4D8] flex items-center justify-center mx-auto mb-5 text-[#C41E3A]">
                    <Heart className="w-10 h-10 stroke-[1.5]" />
                  </div>
                  <h4 className="text-xl font-bold text-[#2D1215] mb-2">
                    قائمة المفضلة فارغة
                  </h4>
                  <p className="text-xs text-[#7A4A50] max-w-xs mx-auto mb-6 leading-relaxed">
                    اضغط على أيقونة القلب بجانب أي هدية أو باقة لحفظها هنا والرجوع إليها وقتما تشاء.
                  </p>
                  <button
                    onClick={() => { setFavoritesOpen(false); navigate('/products') }}
                    className="btn-primary"
                  >
                    استكشف الهدايا
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <ul className="space-y-3 list-none p-0 m-0">
                  {favoriteItems.map(item => {
                    const onSale = isProductOnSale(item)
                    const effectivePrice = getEffectiveProductPrice(item)
                    const hasVariants = Boolean(item.hasVariants && item.variants && item.variants.length > 0)
                    const totalStock = hasVariants
                      ? item.variants!.reduce((acc, v) => acc + (typeof v.stockQuantity === 'number' ? v.stockQuantity : 0), 0)
                      : (typeof item.stockQuantity === 'number' ? item.stockQuantity : (item.isAvailable ? 10 : 0))
                    const inStock = Boolean(item.isAvailable && totalStock > 0)

                    return (
                      <li key={item.id} className="rounded-2xl border border-[#F0D4D8] bg-white px-3 py-3 flex gap-3 items-center shadow-[0_8px_24px_-20px_rgba(45,18,21,0.35)] lg:rounded-none lg:border-0 lg:border-b lg:px-0 lg:py-4 lg:shadow-none">
                        <button
                          type="button"
                          onClick={() => {
                            setFavoritesOpen(false)
                            setQuickViewProduct(item)
                          }}
                          className="shrink-0 cursor-pointer"
                          aria-label={`عرض تفاصيل ${item.name}`}
                        >
                          <img
                            src={item.images[0]?.url || PRODUCT_PLACEHOLDER}
                            alt={item.name}
                            className="w-16 h-16 rounded-xl object-cover bg-[#FFF8F5] border border-[#F0D4D8]"
                            loading="lazy"
                          />
                        </button>

                        <div className="flex-1 min-w-0">
                          {item.categoryName && (
                            <span className="text-[10px] uppercase tracking-wider text-[#C41E3A] font-bold block mb-0.5 truncate">
                              {item.categoryName}
                            </span>
                          )}
                          <h5 className="text-sm font-bold text-[#2D1215] truncate m-0 mb-1">
                            {item.name}
                          </h5>
                          <div className="flex items-center justify-between gap-2 mt-1.5">
                            <div className="flex items-baseline gap-1.5" dir="ltr">
                              <span className={`text-sm font-black ${onSale ? 'text-[#C41E3A]' : 'text-[#2D1215]'}`}>
                                {formatPrice(effectivePrice)}
                              </span>
                              {onSale && (
                                <span className="text-[11px] text-[#B07080] line-through">
                                  {formatPrice(item.price)}
                                </span>
                              )}
                            </div>

                            {onAddToCart && (
                              <button
                                type="button"
                                disabled={!inStock}
                                onClick={() => {
                                  if (!inStock) return
                                  if (hasVariants) {
                                    setFavoritesOpen(false)
                                    setQuickViewProduct(item)
                                    return
                                  }
                                  onAddToCart(item)
                                }}
                                className="inline-flex items-center gap-1 rounded-xl bg-[#FFF0F3] hover:bg-[#C41E3A] text-[#C41E3A] hover:text-white border border-[#F0D4D8] px-2.5 py-1.5 text-[11px] font-bold transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                              >
                                <ShoppingBag className="w-3 h-3" />
                                <span>{!inStock ? 'غير متوفر' : hasVariants ? 'اختر النوع' : 'أضف للسلة'}</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {onRemoveFavorite && (
                          <button
                            type="button"
                            onClick={() => onRemoveFavorite(item.id)}
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#B07080] hover:text-[#C41E3A] hover:bg-[#FFF0F3] transition-colors shrink-0 cursor-pointer"
                            aria-label={`إزالة ${item.name} من المفضلة`}
                            title="إزالة من المفضلة"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>

            {/* Footer */}
            {favoriteItems.length > 0 && (
              <div className="px-5 sm:px-6 py-4 border-t border-[#F0D4D8] bg-[#FFF8F5] flex items-center justify-between gap-3">
                {onClearFavorites && (
                  <button
                    type="button"
                    onClick={onClearFavorites}
                    className="text-xs font-bold text-[#7A4A50] hover:text-[#C41E3A] transition-colors cursor-pointer"
                  >
                    إفراغ المفضلة
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setFavoritesOpen(false)}
                  className="btn-primary py-2.5 px-5 text-xs mr-auto"
                >
                  متابعة التسوق
                </button>
              </div>
            )}
          </aside>
        </div>
      )}

      {flyingItems.length > 0 && createPortal(flyingItems.map(item => (
        <img
          key={item.id}
          src={item.imageUrl || PRODUCT_PLACEHOLDER}
          alt=""
          aria-hidden="true"
          className="pointer-events-none fixed z-[1000] rounded-2xl border-2 border-white object-cover shadow-2xl"
          style={{
            left: item.left,
            top: item.top,
            width: item.size,
            height: item.size,
            opacity: item.opacity,
            transform: 'translate(-50%, -50%) scale(1)',
            transition: 'left 680ms cubic-bezier(0.22, 1, 0.36, 1), top 680ms cubic-bezier(0.22, 1, 0.36, 1), width 680ms ease, height 680ms ease, opacity 680ms ease',
          }}
        />
      )), document.body)}

      {/* Cart drawer */}
      {cartOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm drawer-backdrop-enter"
          onClick={() => setCartOpen(false)}
          role="presentation"
        >
          <aside
            className="absolute inset-x-0 bottom-0 h-[min(88dvh,760px)] max-h-[92dvh] rounded-t-[2rem] border-t border-[#F0D4D8] bg-white shadow-[0_-18px_50px_-22px_rgba(45,18,21,0.45)] flex flex-col drawer-panel-enter lg:inset-x-auto lg:bottom-auto lg:top-0 lg:left-0 lg:h-full lg:max-h-none lg:w-full lg:max-w-md lg:rounded-none lg:border-t-0 lg:border-r lg:shadow-2xl"
            onClick={e => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="سلة التسوق"
          >
            <div className="lg:hidden flex justify-center pt-2.5 pb-1.5 shrink-0" aria-hidden="true">
              <span className="w-11 h-1 rounded-full bg-[#E8B4BC]" />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between px-4 sm:px-6 py-4 sm:py-5 border-b border-[#F0D4D8] bg-[#FFF8F5] shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#FFF0F3] border border-[#F0D4D8] text-[#C41E3A] flex items-center justify-center">
                  <ShoppingBag className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-[#2D1215] m-0">
                    سلة التسوق
                  </h3>
                  <p className="text-[11px] text-[#7A4A50] m-0 font-medium">
                    {cartCount > 0 ? `${cartCount} قطعة مضافة` : 'السلة فارغة'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {cartItems.length > 0 && onClearCart && (
                  confirmClearCart ? (
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-bold text-red-600">إفراغ السلة؟</span>
                      <button type="button" onClick={() => { onClearCart(); setConfirmClearCart(false) }} className="rounded-lg bg-red-600 px-2 py-1 text-[10px] font-bold text-white">نعم</button>
                      <button type="button" onClick={() => setConfirmClearCart(false)} className="rounded-lg border border-[#F0D4D8] bg-white px-2 py-1 text-[10px] font-bold text-[#7A4A50]">لا</button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => setConfirmClearCart(true)} className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2 py-1.5 text-[10px] font-bold text-red-600 hover:bg-red-50" title="إفراغ السلة">
                      <Trash2 className="w-3.5 h-3.5" />
                      إفراغ
                    </button>
                  )
                )}
                <button
                  onClick={() => { setCartOpen(false); setConfirmClearCart(false) }}
                  className="w-9 h-9 rounded-xl border border-[#F0D4D8] hover:bg-[#FFF0F3] hover:border-[#C41E3A]/40 flex items-center justify-center text-[#7A4A50] hover:text-[#C41E3A] transition-colors"
                  aria-label="إغلاق السلة"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Free shipping progress */}
            {cartItems.length > 0 && freeShippingEnabled && (
              <div className="px-5 sm:px-6 py-3.5 bg-[#FFF0F3] border-b border-[#F0D4D8]">
                <div className="flex items-center justify-between text-xs mb-2 gap-2">
                  <span className="flex items-center gap-1.5 text-[#2D1215] font-semibold">
                    <Truck className="w-3.5 h-3.5 text-[#C41E3A]" />
                    {remainingForFreeShipping === 0 ? (
                      <span className="text-[#2D9E5F] font-bold">مؤهل للشحن والتغليف المجاني 🎉</span>
                    ) : (
                      <span>أضف بقيمة <strong className="text-[#C41E3A]" dir="ltr">{formatPrice(remainingForFreeShipping)}</strong> لشحن مجاني</span>
                    )}
                  </span>
                  <span className="text-[11px] font-black text-[#C41E3A]">{freeShippingProgress}%</span>
                </div>
                <div className="w-full bg-[#F0D4D8] h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-[#C41E3A] to-[#D4AF37] h-full rounded-full transition-all duration-500"
                    style={{ width: `${freeShippingProgress}%` }}
                  />
                </div>
              </div>
            )}

            {/* Items */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-6 py-4 touch-pan-y">
              {cartItems.length === 0 ? (
                <div className="text-center py-20">
                  <div className="w-20 h-20 rounded-2xl bg-[#FFF0F3] border border-[#F0D4D8] flex items-center justify-center mx-auto mb-5 text-[#C41E3A]">
                    <Gift className="w-10 h-10 stroke-[1.5]" />
                  </div>
                  <h4 className="text-xl font-bold text-[#2D1215] mb-2">
                    سلتك فارغة حالياً
                  </h4>
                  <p className="text-xs text-[#7A4A50] max-w-xs mx-auto mb-6 leading-relaxed">
                    استكشف أجمل بوكسات الهدايا، باقات الورد، وخيارات التغليف الفاخرة وأضف لمستك.
                  </p>
                  <button
                    onClick={() => { setCartOpen(false); navigate('/products') }}
                    className="btn-primary"
                  >
                    تصفح تشكيلة الهدايا
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <ul className="space-y-3 list-none p-0 m-0">
                  {cartItems.map(item => (
                    <li key={item.id} className="rounded-2xl border border-[#F0D4D8] bg-white px-3 py-3 flex gap-3 items-center shadow-[0_8px_24px_-20px_rgba(45,18,21,0.35)] lg:rounded-none lg:border-0 lg:border-b lg:px-0 lg:py-4 lg:shadow-none">
                      <Link to="/products" onClick={() => setCartOpen(false)} className="shrink-0">
                        <img
                          src={item.images[0]?.url || PRODUCT_PLACEHOLDER}
                          alt={item.name}
                          className="w-16 h-16 rounded-xl object-cover bg-[#FFF8F5] border border-[#F0D4D8]"
                          loading="lazy"
                        />
                      </Link>
                      <div className="flex-1 min-w-0">
                        <span className="text-[10px] uppercase tracking-wider text-[#C41E3A] font-bold block mb-0.5">
                          {item.categoryName}
                        </span>
                        <h5 className="text-sm font-bold text-[#2D1215] truncate m-0 mb-1">
                          {item.name}
                        </h5>
                        {item.selectedVariant?.title && (
                          <span className="block text-[10px] text-[#7A4A50] truncate -mt-0.5 mb-1">{item.selectedVariant.title}</span>
                        )}
                        {item.selectedPackaging?.name && (() => {
                          const eff = getEffectiveCartItemPrice(item)
                          const { basePrice, packagingPrice, hasPackagingCost } = getUnitPriceBreakdown(eff, item.selectedPackaging.price)
                          return (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#C41E3A] bg-[#FFF0F3] border border-[#F0D4D8] rounded-lg px-2 py-0.5 mb-1 max-w-full">
                              {item.selectedPackaging.colorHex && (
                                <span
                                  className="w-2 h-2 rounded-full border border-black/15 shrink-0"
                                  style={{ backgroundColor: item.selectedPackaging.colorHex }}
                                />
                              )}
                              <span className="truncate">
                                تغليف: {item.selectedPackaging.name}
                                {item.selectedPackaging.variantName ? ` — ${item.selectedPackaging.variantName}` : ''}
                                {hasPackagingCost ? ` · صنف ${formatPrice(basePrice)} + تغليف ${formatPrice(packagingPrice)}` : ''}
                              </span>
                            </span>
                          )
                        })()}
                        <div className="flex items-center justify-between mt-2 gap-2">
                          {(() => {
                            const onSale = isProductOnSale(item)
                            const effectivePrice = getEffectiveCartItemPrice(item)
                            return (
                              <div className="flex items-baseline gap-1.5" dir="ltr">
                                <span className={`text-sm font-black ${onSale ? 'text-[#C41E3A]' : 'text-[#2D1215]'}`}>
                                  {formatPrice(effectivePrice * item.quantity)}
                                </span>
                                {onSale && (
                                  <span className="text-[11px] text-[#B07080] line-through">
                                    {formatPrice(item.price * item.quantity)}
                                  </span>
                                )}
                              </div>
                            )
                          })()}

                          <div className="flex items-center gap-2 bg-[#FFF8F5] border border-[#F0D4D8] rounded-xl px-2 py-1">
                            <button
                              onClick={() => onUpdateQty && onUpdateQty(item.id, Math.max(1, item.quantity - 1))}
                              className="text-[#7A4A50] hover:text-[#C41E3A] p-0.5"
                              aria-label="إنقاص الكمية"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="text-xs font-bold w-4 text-center text-[#2D1215]">
                              {item.quantity}
                            </span>
                            <button
                              onClick={() => onUpdateQty && onUpdateQty(item.id, item.quantity + 1)}
                              className="text-[#7A4A50] hover:text-[#C41E3A] p-0.5"
                              aria-label="زيادة الكمية"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>

                      <button
                        onClick={() => onRemoveItem(item.id)}
                        className="w-9 h-9 rounded-xl flex items-center justify-center text-[#B07080] hover:text-[#C41E3A] hover:bg-[#FFF0F3] transition-colors shrink-0 touch-manipulation"
                        aria-label={`إزالة ${item.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Footer */}
            {cartItems.length > 0 && (
              <div className="px-4 sm:px-6 py-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] border-t border-[#F0D4D8] bg-[#FFF8F5]">
                {!ordersEnabled && (
                  <div className="mb-4 p-3 rounded-xl bg-amber-500/10 border border-amber-300 text-amber-900 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>استقبال الطلبات متوقف مؤقتاً حالياً. يمكنك تصفح المنتجات وحفظها.</span>
                  </div>
                )}

                <div className="space-y-2 mb-4">
                  <div className="flex justify-between items-center text-xs text-[#7A4A50]">
                    <span>مجموع الأصناف</span>
                    <span dir="ltr" className="font-bold">{formatPrice(cartTotal)}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs text-[#7A4A50]">
                    <span>رسوم التوصيل</span>
                    <span className={isFreeShipping ? 'text-[#2D9E5F] font-bold' : ''}>
                      {isFreeShipping
                        ? 'مجاني'
                        : settings?.deliveryFeeEnabled === true
                          ? 'يُحدد حسب المدينة'
                          : 'غير مشمول في الفاتورة (عند الاستلام)'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-base pt-2 border-t border-[#F0D4D8]">
                    <span className="font-bold text-[#2D1215]">الإجمالي النهائي</span>
                    <strong className="font-black text-xl text-[#C41E3A]" dir="ltr">{formatPrice(cartTotal + (orderPackaging?.price || 0))}</strong>
                  </div>
                </div>

                <button
                  disabled={!ordersEnabled}
                  className="w-full btn-primary py-3.5 text-sm group"
                  onClick={() => {
                    if (!ordersEnabled) return
                    setCartOpen(false)
                    onCheckout()
                  }}
                >
                  <span>{ordersEnabled ? 'متابعة إتمام الطلب' : 'استقبال الطلبات متوقف مؤقتاً'}</span>
                  {ordersEnabled && <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />}
                </button>

                <button
                  onClick={() => setCartOpen(false)}
                  className="w-full text-center text-xs text-[#7A4A50] hover:text-[#C41E3A] mt-3 font-semibold transition-colors"
                >
                  متابعة التسوق
                </button>
              </div>
            )}
          </aside>
        </div>
      )}

      {quickViewProduct && onAddToCart && (
        <ProductModal
          product={quickViewProduct}
          cartItems={cartItems}
          onAddToCart={onAddToCart}
          onClose={() => setQuickViewProduct(null)}
          isFavorite={favoriteItems.some(f => f.id === quickViewProduct.id)}
          onToggleFavorite={onRemoveFavorite ? (p) => onRemoveFavorite(p.id) : undefined}
        />
      )}
    </>
  )
}

function HeaderNavLink({ to, active, children }: { to: string; active?: boolean; children: React.ReactNode }) {
  return (
    <Link
      to={to}
      className={`group text-sm no-underline transition-all relative py-2 font-bold ${
        active ? 'text-[#C41E3A]' : 'text-[#7A4A50] hover:text-[#C41E3A]'
      }`}
    >
      {children}
      <span
        className={`absolute -bottom-0.5 right-0 h-0.5 bg-gradient-to-l from-[#C41E3A] to-[#D4AF37] transition-all duration-300 rounded-full ${
          active ? 'w-full' : 'w-0 group-hover:w-full'
        }`}
      />
    </Link>
  )
}

function MobileNavLink({ to, onClick, children }: { to: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <Link
      to={to}
      onClick={onClick}
      className="text-sm font-bold text-[#2D1215] py-3.5 border-b border-[#F0D4D8] hover:text-[#C41E3A] transition-colors flex items-center justify-between"
    >
      <span>{children}</span>
      <ArrowLeft className="w-4 h-4 text-[#C41E3A]" />
    </Link>
  )
}


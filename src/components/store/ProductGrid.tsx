import { useCallback, useDeferredValue, useEffect, useRef, useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Search, X, Sparkles, SlidersHorizontal, ArrowLeft, ChevronLeft, ChevronRight, ChevronDown, PackageSearch, LayoutGrid, RefreshCw, WifiOff, Tag, CheckCircle2, Star, RotateCcw } from 'lucide-react'
import type { CartItem, Product, Category, ProductVariant } from '../../types'
import ProductCard from './ProductCard'
import ProductModal from './ProductModal'
import SelectMenu from '../ui/SelectMenu'
import { getEffectiveProductPrice, isProductInStock, isProductOnSale } from '../../utils/commerce'
import { getCategoryNameSizeClass } from '../../utils/catalog'
import { useCurrency } from '../../context/CurrencyContext'

interface Props {
  products: Product[]
  categories: Category[]
  initialCategory?: string
  initialQuery?: string
  onAddToCart: (p: Product, quantity?: number, selectedVariant?: ProductVariant) => void
  heading?: string
  subheading?: string
  featured?: boolean
  cartItems?: CartItem[]
  favoriteIds?: string[]
  onToggleFavorite?: (product: Product) => void
  isLoading?: boolean
  loadError?: boolean
  onRetry?: () => void
}

const SORT_OPTIONS = [
  { value: 'newest', label: 'الأحدث أولاً' },
  { value: 'featured', label: 'اختيارات البورنو أولاً' },
  { value: 'on-sale', label: 'العروض والتخفيضات أولاً' },
  { value: 'price-asc', label: 'السعر: من الأقل للأعلى' },
  { value: 'price-desc', label: 'السعر: من الأعلى للأقل' },
  { value: 'name', label: 'الترتيب الأبجدي' },
]

const PRICE_PRESETS: Array<{ id: string; label: string; min: string; max: string }> = [
  { id: 'under-50', label: 'أقل من 50', min: '', max: '50' },
  { id: '50-150', label: '50 – 150', min: '50', max: '150' },
  { id: '150-300', label: '150 – 300', min: '150', max: '300' },
  { id: 'over-300', label: 'أكثر من 300', min: '300', max: '' },
]

const PAGE_SIZE_OPTIONS = [
  { value: '8', label: '8 أصناف' },
  { value: '16', label: '16 صنفًا' },
  { value: '24', label: '24 صنفًا' },
  { value: '32', label: '32 صنفًا' },
]

function pageItems(total: number, current: number): Array<number | '…'> {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1)
  const pages = new Set<number>([1, total, current - 1, current, current + 1])
  if (current <= 3) [2, 3, 4].forEach(page => pages.add(page))
  if (current >= total - 2) [total - 1, total - 2, total - 3].forEach(page => pages.add(page))
  const sorted = [...pages].filter(page => page >= 1 && page <= total).sort((a, b) => a - b)
  return sorted.reduce<Array<number | '…'>>((items, page, index) => {
    if (index > 0 && page - sorted[index - 1] > 1) items.push('…')
    items.push(page)
    return items
  }, [])
}

export default function ProductGrid({
  products,
  categories,
  initialCategory = '',
  initialQuery = '',
  onAddToCart,
  heading = 'هدايا وباقات مختارة',
  subheading = 'أجمل التنسيقات لإسعاد من تحب',
  featured = false,
  cartItems = [],
  favoriteIds = [],
  onToggleFavorite,
  isLoading = false,
  loadError = false,
  onRetry,
}: Props) {
  const { currencySymbol } = useCurrency()
  const [query, setQuery] = useState(initialQuery)
  const deferredQuery = useDeferredValue(query)
  const [selectedCat, setSelectedCat] = useState(initialCategory)
  const [sort, setSort] = useState('newest')
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'in_stock' | 'out_of_stock'>('all')
  const [onSaleOnly, setOnSaleOnly] = useState(false)
  const [featuredOnly, setFeaturedOnly] = useState(false)
  const [selectedBadge, setSelectedBadge] = useState('')
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false)
  const [pageSize, setPageSize] = useState(16)
  const [pageSizeSelection, setPageSizeSelection] = useState('16')
  const [page, setPage] = useState(1)
  const [quickView, setQuickView] = useState<Product | null>(null)
  const sectionRef = useRef<HTMLElement>(null)
  const catStripRef = useRef<HTMLDivElement>(null)
  const catButtonRefs = useRef<Map<string, HTMLButtonElement>>(new Map())
  const [stripScrollState, setStripScrollState] = useState({ canScrollLeft: false, canScrollRight: false })

  useEffect(() => {
    setSelectedCat(initialCategory)
    setPage(1)
  }, [initialCategory])

  useEffect(() => {
    setQuery(initialQuery)
    setPage(1)
  }, [initialQuery])

  const published = useMemo(() => products.filter(p => p.isPublished), [products])
  const visibleCategories = useMemo(() => categories.filter(c => c.isVisible), [categories])
  const availableBadges = useMemo(() => {
    const badges = new Set<string>()
    for (const p of published) {
      const b = p.badge?.trim()
      if (b) badges.add(b)
    }
    return [...badges]
  }, [published])
  const filterCounts = useMemo(() => {
    let inStockCount = 0
    let saleCount = 0
    let featuredCount = 0
    for (const p of published) {
      if (selectedCat && p.categoryId !== selectedCat) continue
      if (isProductInStock(p)) inStockCount++
      if (isProductOnSale(p)) saleCount++
      if (p.isFeatured) featuredCount++
    }
    return { inStockCount, saleCount, featuredCount }
  }, [published, selectedCat])

  const activeAdvancedFilterCount = useMemo(() => {
    let count = 0
    if (availabilityFilter !== 'all') count++
    if (onSaleOnly) count++
    if (featuredOnly) count++
    if (selectedBadge) count++
    if (minPrice.trim() !== '' || maxPrice.trim() !== '') count++
    return count
  }, [availabilityFilter, onSaleOnly, featuredOnly, selectedBadge, minPrice, maxPrice])

  const hasAnyActiveFilter = Boolean(query.trim() || selectedCat || activeAdvancedFilterCount > 0)

  function clearAllFilters() {
    setQuery('')
    setSelectedCat('')
    setAvailabilityFilter('all')
    setOnSaleOnly(false)
    setFeaturedOnly(false)
    setSelectedBadge('')
    setMinPrice('')
    setMaxPrice('')
    setPage(1)
  }
  const cartQtyMap = useMemo(() => {
    const map = new Map<string, number>()
    for (const item of cartItems) {
      map.set(item.id, (map.get(item.id) || 0) + item.quantity)
    }
    return map
  }, [cartItems])
  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds])

  const filtered = useMemo(() => {
    let list = published
    if (selectedCat) list = list.filter(p => p.categoryId === selectedCat)
    if (availabilityFilter === 'in_stock') list = list.filter(p => isProductInStock(p))
    else if (availabilityFilter === 'out_of_stock') list = list.filter(p => !isProductInStock(p))
    if (onSaleOnly) list = list.filter(p => isProductOnSale(p))
    if (featuredOnly) list = list.filter(p => Boolean(p.isFeatured))
    if (selectedBadge) list = list.filter(p => p.badge?.trim() === selectedBadge)

    const minNum = minPrice.trim() !== '' ? Number(minPrice) : null
    const maxNum = maxPrice.trim() !== '' ? Number(maxPrice) : null
    if (minNum !== null && Number.isFinite(minNum)) {
      list = list.filter(p => getEffectiveProductPrice(p) >= minNum)
    }
    if (maxNum !== null && Number.isFinite(maxNum)) {
      list = list.filter(p => getEffectiveProductPrice(p) <= maxNum)
    }

    if (deferredQuery.trim()) {
      const q = deferredQuery.trim().toLowerCase()
      list = list.filter(p =>
        p.name.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        (p.badge && p.badge.toLowerCase().includes(q))
      )
    }
    const sortFn = (a: Product, b: Product) => {
      if (featured && sort === 'newest' && Boolean(a.isFeatured) !== Boolean(b.isFeatured)) {
        return a.isFeatured ? -1 : 1
      }
      switch (sort) {
        case 'featured':
          if (Boolean(a.isFeatured) !== Boolean(b.isFeatured)) return a.isFeatured ? -1 : 1
          return (b.createdAt ?? '').localeCompare(a.createdAt ?? '')
        case 'on-sale': {
          const aSale = isProductOnSale(a)
          const bSale = isProductOnSale(b)
          if (aSale !== bSale) return aSale ? -1 : 1
          return (b.createdAt ?? '').localeCompare(a.createdAt ?? '')
        }
        case 'price-asc':  return getEffectiveProductPrice(a) - getEffectiveProductPrice(b)
        case 'price-desc': return getEffectiveProductPrice(b) - getEffectiveProductPrice(a)
        case 'name':       return a.name.localeCompare(b.name, 'ar')
        default:           return (b.createdAt ?? '').localeCompare(a.createdAt ?? '')
      }
    }

    // Split into in-stock products and out-of-stock products in a single pass
    // Out-of-stock items are pushed to the very end of the catalog/category
    const inStock: Product[] = []
    const outOfStock: Product[] = []
    for (const p of list) {
      if (isProductInStock(p)) inStock.push(p)
      else outOfStock.push(p)
    }
    inStock.sort(sortFn)
    outOfStock.sort(sortFn)

    return [...inStock, ...outOfStock]
  }, [published, selectedCat, availabilityFilter, onSaleOnly, featuredOnly, selectedBadge, minPrice, maxPrice, deferredQuery, sort, featured])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const startIndex = (currentPage - 1) * pageSize
  const displayList = useMemo(
    () => filtered.slice(startIndex, startIndex + pageSize),
    [filtered, startIndex, pageSize]
  )

  useEffect(() => {
    setPage(1)
  }, [selectedCat, query, sort, availabilityFilter, onSaleOnly, featuredOnly, selectedBadge, minPrice, maxPrice])

  useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  const updateStripScrollState = useCallback(() => {
    const container = catStripRef.current
    if (!container) return
    const firstEl = container.firstElementChild as HTMLElement | null
    const lastEl = container.lastElementChild as HTMLElement | null
    if (!firstEl || !lastEl || container.scrollWidth <= container.clientWidth + 2) {
      setStripScrollState({ canScrollLeft: false, canScrollRight: false })
      return
    }
    const containerRect = container.getBoundingClientRect()
    const firstRect = firstEl.getBoundingClientRect()
    const lastRect = lastEl.getBoundingClientRect()
    const maxRight = Math.max(firstRect.right, lastRect.right)
    const minLeft = Math.min(firstRect.left, lastRect.left)
    setStripScrollState({
      canScrollRight: maxRight > containerRect.right + 6,
      canScrollLeft: minLeft < containerRect.left - 6,
    })
  }, [])

  const showLoadingSkeleton = isLoading && products.length === 0
  const showLoadError = !showLoadingSkeleton && loadError && products.length === 0

  useEffect(() => {
    updateStripScrollState()
    window.addEventListener('resize', updateStripScrollState, { passive: true })
    return () => window.removeEventListener('resize', updateStripScrollState)
  }, [updateStripScrollState, visibleCategories.length, showLoadingSkeleton])

  function scrollCatStrip(direction: 'left' | 'right') {
    const container = catStripRef.current
    if (!container) return
    const step = Math.min(320, Math.max(180, container.clientWidth * 0.65))
    container.scrollBy({ left: direction === 'right' ? step : -step, behavior: 'smooth' })
  }

  // Smoothly center the selected category tab inside the horizontal tabs bar
  useEffect(() => {
    const container = catStripRef.current
    const btn = catButtonRefs.current.get(selectedCat)
    if (!container || !btn) return
    if (container.scrollWidth <= container.clientWidth) return
    const containerRect = container.getBoundingClientRect()
    const btnRect = btn.getBoundingClientRect()
    const delta = (btnRect.left + btnRect.width / 2) - (containerRect.left + containerRect.width / 2)
    if (Math.abs(delta) > 2) {
      container.scrollBy({ left: delta, behavior: 'smooth' })
    }
  }, [selectedCat, visibleCategories.length])

  function goToPage(nextPage: number) {
    const target = Math.min(Math.max(1, nextPage), totalPages)
    if (target === currentPage) return
    setPage(target)
    window.requestAnimationFrame(() => {
      sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  return (
    <section ref={sectionRef} className="relative py-5 md:py-14 lg:py-20" id="products">
      <div className="container relative">

        {/* Section heading */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 sm:gap-4 mb-4 md:mb-8">
          <div>
            <div className="eyebrow hidden md:inline-flex">
              <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>{subheading}</span>
            </div>
            <h2 className="text-lg sm:text-3xl lg:text-4xl font-black text-[#2D1215] m-0 tracking-tight">
              {heading}
            </h2>
          </div>

          {featured && (
            <Link
              to="/products"
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-bold text-[#C41E3A] hover:text-[#A01729] no-underline pb-1 border-b border-[#C41E3A]/30 hover:border-[#C41E3A] transition-colors group w-fit"
            >
              <span>استعراض تشكيلة الهدايا بالكامل ({published.length} هدية)</span>
              <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
            </Link>
          )}
        </div>

        {/* Standalone Circular Categories Strip — full-bleed edge-to-edge on mobile/tablet, edge-fade & arrows on desktop */}
        <div className="mb-4 md:mb-6 -mx-4 xl:mx-0 relative group/strip">
          {stripScrollState.canScrollRight && (
            <>
              <div
                aria-hidden="true"
                className="pointer-events-none hidden md:block absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-[#FFF8F5] via-[#FFF8F5]/80 to-transparent z-10"
              />
              <button
                type="button"
                onClick={() => scrollCatStrip('right')}
                aria-label="تمرير الأقسام لليمين"
                className="hidden md:flex items-center justify-center absolute right-1 top-[38%] -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/95 border border-[#F0D4D8] text-[#C41E3A] shadow-md hover:bg-[#C41E3A] hover:text-white hover:border-[#C41E3A] transition-all cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </>
          )}

          {stripScrollState.canScrollLeft && (
            <>
              <div
                aria-hidden="true"
                className="pointer-events-none hidden md:block absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-[#FFF8F5] via-[#FFF8F5]/80 to-transparent z-10"
              />
              <button
                type="button"
                onClick={() => scrollCatStrip('left')}
                aria-label="تمرير الأقسام لليسار"
                className="hidden md:flex items-center justify-center absolute left-1 top-[38%] -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/95 border border-[#F0D4D8] text-[#C41E3A] shadow-md hover:bg-[#C41E3A] hover:text-white hover:border-[#C41E3A] transition-all cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </>
          )}

          <div
            ref={catStripRef}
            onScroll={updateStripScrollState}
            role="tablist"
            aria-label="أقسام الهدايا"
            className="flex items-start gap-2 sm:gap-3 overflow-x-auto no-scrollbar py-2.5 px-4 xl:px-1 scroll-smooth"
          >
            {/* "All" tab */}
            <button
              ref={el => {
                if (el) catButtonRefs.current.set('', el)
                else catButtonRefs.current.delete('')
              }}
              type="button"
              role="tab"
              aria-selected={!selectedCat}
              onClick={() => { setSelectedCat(''); setPage(1) }}
              className="flex flex-col items-center gap-1.5 cursor-pointer group flex-shrink-0 active:scale-95 transition-transform"
            >
              <div className={`w-16 h-16 sm:w-20 sm:h-20 md:w-22 md:h-22 rounded-full flex items-center justify-center transition-all border-2 ${
                !selectedCat
                  ? 'border-[#C41E3A] bg-gradient-to-br from-[#C41E3A] to-[#8E1126] text-white ring-2 ring-[#C41E3A]/25 ring-offset-2 ring-offset-[#FFF8F5] shadow-md'
                  : 'border-[#F0D4D8] bg-gradient-to-br from-white to-[#FFF0F3] text-[#C41E3A] shadow-xs group-hover:border-[#C41E3A]/60 group-hover:from-[#FFF0F3] group-hover:to-[#FCE4EC]'
              }`}>
                <LayoutGrid className="w-6 h-6 sm:w-7 sm:h-7 stroke-[2]" />
              </div>
              <span className={`text-xs sm:text-[13px] font-bold transition-colors leading-snug text-center w-[70px] sm:w-[84px] md:w-[92px] ${
                !selectedCat ? 'text-[#C41E3A]' : 'text-[#7A4A50] group-hover:text-[#2D1215]'
              }`}>
                الكل
              </span>
            </button>

            {/* Category tabs */}
            {showLoadingSkeleton && visibleCategories.length === 0 ? (
              Array.from({ length: 5 }).map((_, idx) => (
                <div key={`cat-skel-${idx}`} className="flex flex-col items-center gap-1.5 flex-shrink-0">
                  <div className="w-16 h-16 sm:w-20 sm:h-20 md:w-22 md:h-22 rounded-full skeleton border border-[#F0D4D8]" />
                  <div className="w-12 h-2.5 rounded-full skeleton" />
                </div>
              ))
            ) : (
              visibleCategories.map(cat => {
                const isSelected = selectedCat === cat.id
                return (
                  <button
                    key={cat.id}
                    ref={el => {
                      if (el) catButtonRefs.current.set(cat.id, el)
                      else catButtonRefs.current.delete(cat.id)
                    }}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => { setSelectedCat(cat.id); setPage(1) }}
                    className="flex flex-col items-center gap-1.5 cursor-pointer group flex-shrink-0 active:scale-95 transition-transform"
                  >
                    <div className={`w-16 h-16 sm:w-20 sm:h-20 md:w-22 md:h-22 rounded-full overflow-hidden transition-all border-2 bg-white ${
                      isSelected
                        ? 'border-[#C41E3A] ring-2 ring-[#C41E3A]/25 ring-offset-2 ring-offset-[#FFF8F5] shadow-md'
                        : 'border-[#F0D4D8] shadow-xs group-hover:border-[#C41E3A]/60'
                    }`}>
                      {cat.imageUrl ? (
                        <img
                          src={cat.imageUrl}
                          alt={cat.name}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className={`w-full h-full flex items-center justify-center transition-colors ${
                          isSelected
                            ? 'bg-gradient-to-br from-[#C41E3A] to-[#A01729] text-white'
                            : 'bg-gradient-to-br from-[#FFF0F3] to-[#F0D4D8] text-[#C41E3A] group-hover:from-[#FDE8EC] group-hover:to-[#E8C5CC]'
                        }`}>
                          <span className="text-lg sm:text-xl font-black">{cat.name.charAt(0)}</span>
                        </div>
                      )}
                    </div>
                    <span className={`${getCategoryNameSizeClass(cat.name, 'strip')} font-bold transition-colors leading-snug text-center w-[70px] sm:w-[84px] md:w-[92px] break-words ${
                      isSelected ? 'text-[#C41E3A]' : 'text-[#7A4A50] group-hover:text-[#2D1215]'
                    }`}>
                      {cat.name}
                    </span>
                  </button>
                )
              })
            )}
          </div>
        </div>

        {/* Standalone Search & Sort Bar */}
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#F0D4D8] p-2.5 sm:p-4 mb-4 md:mb-6 shadow-xs">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-3">
            {/* Search */}
            <div className="flex-1 flex items-center gap-2 bg-[#FFF8F5] border border-[#F0D4D8] rounded-xl sm:rounded-2xl px-3.5 py-2.5 sm:py-3 focus-within:border-[#C41E3A] focus-within:bg-white focus-within:shadow-[0_0_0_3px_rgba(196,30,58,0.1)] transition-all">
              <Search className="w-4 h-4 text-[#C41E3A] shrink-0" />
              <input
                value={query}
                onChange={e => { setQuery(e.target.value); setPage(1) }}
                placeholder="ابحث عن هدية، باقة ورد، بوكس شوكولاتة، أو مناسبة..."
                className="border-0 outline-none flex-1 text-xs sm:text-sm text-[#2D1215] placeholder-[#B07080] bg-transparent"
                aria-label="بحث في المنتجات"
              />
              {query && (
                <button
                  onClick={() => { setQuery(''); setPage(1) }}
                  className="text-[#B07080] hover:text-[#C41E3A] p-0.5"
                  aria-label="مسح البحث"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Sort Menu */}
            <div className="flex w-full sm:w-auto min-w-0 flex-wrap items-center justify-end gap-2 shrink-0">
              <SlidersHorizontal className="w-4 h-4 text-[#C41E3A] shrink-0 hidden sm:block" />
              <SelectMenu
                value={sort}
                options={SORT_OPTIONS}
                onChange={value => { setSort(value); setPage(1) }}
                variant="store"
                className="min-w-0 flex-1 sm:flex-none sm:min-w-[190px]"
                menuMinWidth={200}
                ariaLabel="ترتيب المنتجات"
              />
              <SelectMenu
                value={pageSizeSelection}
                options={PAGE_SIZE_OPTIONS}
                onChange={value => {
                  setPageSizeSelection(value)
                  setPageSize(Number(value))
                  setPage(1)
                }}
                variant="store"
                className="w-[122px] max-w-full shrink-0 sm:w-auto sm:min-w-[145px]"
                menuMinWidth={155}
                ariaLabel="عدد المنتجات في الصفحة"
              />
            </div>
          </div>

          {/* Quick Filters Bar */}
          <div className="mt-2.5 pt-2.5 border-t border-[#F8E8EB] flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => setShowAdvancedFilters(prev => !prev)}
              aria-expanded={showAdvancedFilters}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                showAdvancedFilters || activeAdvancedFilterCount > 0
                  ? 'bg-[#C41E3A] text-white border-[#C41E3A] shadow-xs'
                  : 'bg-[#FFF8F5] text-[#2D1215] border-[#F0D4D8] hover:border-[#C41E3A]/60 hover:text-[#C41E3A]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>تصفية متقدمة</span>
              {activeAdvancedFilterCount > 0 && (
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                  showAdvancedFilters || activeAdvancedFilterCount > 0
                    ? 'bg-white text-[#C41E3A]'
                    : 'bg-[#C41E3A] text-white'
                }`}>
                  {activeAdvancedFilterCount}
                </span>
              )}
              <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${showAdvancedFilters ? 'rotate-180' : ''}`} />
            </button>

            <span className="h-4 w-px bg-[#F0D4D8] shrink-0" aria-hidden="true" />

            <button
              type="button"
              onClick={() => setAvailabilityFilter(prev => (prev === 'in_stock' ? 'all' : 'in_stock'))}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                availabilityFilter === 'in_stock'
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                  : 'bg-white text-[#7A4A50] border-[#F0D4D8] hover:border-emerald-500/50 hover:text-emerald-700'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>متوفر الآن</span>
              <span className={`text-[10px] px-1.5 rounded-full ${
                availabilityFilter === 'in_stock' ? 'bg-white/20 text-white' : 'bg-[#FFF8F5] text-[#B07080]'
              }`}>
                {filterCounts.inStockCount}
              </span>
            </button>

            {filterCounts.saleCount > 0 && (
              <button
                type="button"
                onClick={() => setOnSaleOnly(prev => !prev)}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  onSaleOnly
                    ? 'bg-[#C41E3A] text-white border-[#C41E3A] shadow-xs'
                    : 'bg-white text-[#7A4A50] border-[#F0D4D8] hover:border-[#C41E3A]/60 hover:text-[#C41E3A]'
                }`}
              >
                <Tag className="w-3.5 h-3.5" />
                <span>عروض وتخفيضات</span>
                <span className={`text-[10px] px-1.5 rounded-full ${
                  onSaleOnly ? 'bg-white/20 text-white' : 'bg-[#FFF0F3] text-[#C41E3A]'
                }`}>
                  {filterCounts.saleCount}
                </span>
              </button>
            )}

            {filterCounts.featuredCount > 0 && (
              <button
                type="button"
                onClick={() => setFeaturedOnly(prev => !prev)}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  featuredOnly
                    ? 'bg-gradient-to-r from-[#D4AF37] to-[#B8941F] text-white border-[#D4AF37] shadow-xs'
                    : 'bg-white text-[#7A4A50] border-[#F0D4D8] hover:border-[#D4AF37] hover:text-[#9A7B16]'
                }`}
              >
                <Star className={`w-3.5 h-3.5 ${featuredOnly ? 'fill-white' : 'text-[#D4AF37] fill-[#D4AF37]/20'}`} />
                <span>اختيارات البورنو</span>
                <span className={`text-[10px] px-1.5 rounded-full ${
                  featuredOnly ? 'bg-white/25 text-white' : 'bg-amber-50 text-[#9A7B16]'
                }`}>
                  {filterCounts.featuredCount}
                </span>
              </button>
            )}

            {PRICE_PRESETS.slice(0, 3).map(preset => {
              const isActive = minPrice === preset.min && maxPrice === preset.max
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    if (isActive) {
                      setMinPrice('')
                      setMaxPrice('')
                    } else {
                      setMinPrice(preset.min)
                      setMaxPrice(preset.max)
                    }
                  }}
                  className={`hidden md:inline-flex shrink-0 items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#2D1215] text-white border-[#2D1215] shadow-xs'
                      : 'bg-white text-[#7A4A50] border-[#F0D4D8] hover:border-[#2D1215]/40 hover:text-[#2D1215]'
                  }`}
                >
                  <span>{preset.label} {currencySymbol}</span>
                </button>
              )
            })}
          </div>

          {/* Collapsible Advanced Filters Panel */}
          {showAdvancedFilters && (
            <div className="mt-3 pt-3 border-t border-[#F0D4D8] grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4 animate-fade-in">
              {/* Price Range */}
              <div className="bg-[#FFF8F5] rounded-2xl p-3 border border-[#F0D4D8]/80 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-[#2D1215]">نطاق السعر ({currencySymbol})</span>
                  {(minPrice || maxPrice) && (
                    <button
                      type="button"
                      onClick={() => { setMinPrice(''); setMaxPrice('') }}
                      className="text-[11px] font-bold text-[#C41E3A] hover:underline cursor-pointer"
                    >
                      مسح السعر
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {PRICE_PRESETS.map(preset => {
                    const isActive = minPrice === preset.min && maxPrice === preset.max
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          if (isActive) {
                            setMinPrice('')
                            setMaxPrice('')
                          } else {
                            setMinPrice(preset.min)
                            setMaxPrice(preset.max)
                          }
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                          isActive
                            ? 'bg-[#C41E3A] text-white border-[#C41E3A]'
                            : 'bg-white text-[#7A4A50] border-[#F0D4D8] hover:border-[#C41E3A]/50'
                        }`}
                      >
                        {preset.label} {currencySymbol}
                      </button>
                    )
                  })}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex items-center gap-1.5 bg-white border border-[#F0D4D8] rounded-xl px-2.5 py-1.5 focus-within:border-[#C41E3A]">
                    <span className="text-[10px] font-bold text-[#B07080]">من</span>
                    <input
                      type="number"
                      min="0"
                      inputMode="numeric"
                      value={minPrice}
                      onChange={e => setMinPrice(e.target.value)}
                      placeholder="0"
                      className="w-full bg-transparent border-0 outline-none text-xs font-bold text-[#2D1215]"
                      aria-label="الحد الأدنى للسعر"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 bg-white border border-[#F0D4D8] rounded-xl px-2.5 py-1.5 focus-within:border-[#C41E3A]">
                    <span className="text-[10px] font-bold text-[#B07080]">إلى</span>
                    <input
                      type="number"
                      min="0"
                      inputMode="numeric"
                      value={maxPrice}
                      onChange={e => setMaxPrice(e.target.value)}
                      placeholder="الكل"
                      className="w-full bg-transparent border-0 outline-none text-xs font-bold text-[#2D1215]"
                      aria-label="الحد الأقصى للسعر"
                    />
                  </div>
                </div>
              </div>

              {/* Availability */}
              <div className="bg-[#FFF8F5] rounded-2xl p-3 border border-[#F0D4D8]/80 space-y-2.5">
                <span className="text-xs font-black text-[#2D1215] block">حالة التوفر</span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'all' as const, label: 'الكل' },
                    { id: 'in_stock' as const, label: 'متوفر حالياً' },
                    { id: 'out_of_stock' as const, label: 'غير متوفر' },
                  ].map(opt => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAvailabilityFilter(opt.id)}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                        availabilityFilter === opt.id
                          ? 'bg-[#C41E3A] text-white border-[#C41E3A]'
                          : 'bg-white text-[#7A4A50] border-[#F0D4D8] hover:border-[#C41E3A]/50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <p className="text-[10px] text-[#7A4A50] m-0 leading-relaxed">
                  يتم إظهار الأصناف المتوفرة أولاً تلقائياً لتسهيل التسوق.
                </p>
              </div>

              {/* Badges & Highlights */}
              <div className="bg-[#FFF8F5] rounded-2xl p-3 border border-[#F0D4D8]/80 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-[#2D1215]">المميزات والشارات</span>
                  {(selectedBadge || onSaleOnly || featuredOnly) && (
                    <button
                      type="button"
                      onClick={() => { setSelectedBadge(''); setOnSaleOnly(false); setFeaturedOnly(false) }}
                      className="text-[11px] font-bold text-[#C41E3A] hover:underline cursor-pointer"
                    >
                      إعادة ضبط
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {filterCounts.featuredCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setFeaturedOnly(prev => !prev)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                        featuredOnly
                          ? 'bg-[#D4AF37] text-white border-[#D4AF37]'
                          : 'bg-white text-[#7A4A50] border-[#F0D4D8] hover:border-[#D4AF37]'
                      }`}
                    >
                      <Star className={`w-3 h-3 ${featuredOnly ? 'fill-white' : 'text-[#D4AF37]'}`} />
                      <span>اختيارات البورنو (مميزة)</span>
                    </button>
                  )}
                  {filterCounts.saleCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setOnSaleOnly(prev => !prev)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                        onSaleOnly
                          ? 'bg-[#C41E3A] text-white border-[#C41E3A]'
                          : 'bg-white text-[#7A4A50] border-[#F0D4D8] hover:border-[#C41E3A]/50'
                      }`}
                    >
                      <Tag className="w-3 h-3" />
                      <span>عروض وتخفيضات</span>
                    </button>
                  )}
                  {availableBadges.map(badge => (
                    <button
                      key={badge}
                      type="button"
                      onClick={() => setSelectedBadge(prev => (prev === badge ? '' : badge))}
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                        selectedBadge === badge
                          ? 'bg-[#C41E3A] text-white border-[#C41E3A]'
                          : 'bg-white text-[#7A4A50] border-[#F0D4D8] hover:border-[#C41E3A]/50'
                      }`}
                    >
                      {badge}
                    </button>
                  ))}
                  {filterCounts.featuredCount === 0 && filterCounts.saleCount === 0 && availableBadges.length === 0 && (
                    <span className="text-[11px] text-[#B07080]">لا توجد شارات أو مميزات إضافية حالياً.</span>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Active Filter Chips Summary */}
        {hasAnyActiveFilter && (
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-3 px-1">
            <span className="text-[11px] font-bold text-[#7A4A50]">الفلاتر النشطة:</span>
            {selectedCat && (
              <button
                type="button"
                onClick={() => setSelectedCat('')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#FFF0F3] text-[#C41E3A] border border-[#F0D4D8] hover:bg-[#C41E3A] hover:text-white transition-colors cursor-pointer"
              >
                <span>القسم: {categories.find(c => c.id === selectedCat)?.name}</span>
                <X className="w-3 h-3" />
              </button>
            )}
            {query.trim() && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#FFF0F3] text-[#C41E3A] border border-[#F0D4D8] hover:bg-[#C41E3A] hover:text-white transition-colors cursor-pointer"
              >
                <span>بحث: «{query.trim()}»</span>
                <X className="w-3 h-3" />
              </button>
            )}
            {availabilityFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setAvailabilityFilter('all')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-600 hover:text-white transition-colors cursor-pointer"
              >
                <span>{availabilityFilter === 'in_stock' ? 'متوفر الآن' : 'غير متوفر'}</span>
                <X className="w-3 h-3" />
              </button>
            )}
            {onSaleOnly && (
              <button
                type="button"
                onClick={() => setOnSaleOnly(false)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#FFF0F3] text-[#C41E3A] border border-[#F0D4D8] hover:bg-[#C41E3A] hover:text-white transition-colors cursor-pointer"
              >
                <span>عروض وتخفيضات</span>
                <X className="w-3 h-3" />
              </button>
            )}
            {featuredOnly && (
              <button
                type="button"
                onClick={() => setFeaturedOnly(false)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-[#9A7B16] border border-[#D4AF37]/40 hover:bg-[#D4AF37] hover:text-white transition-colors cursor-pointer"
              >
                <Star className="w-3 h-3" />
                <span>اختيارات البورنو</span>
                <X className="w-3 h-3" />
              </button>
            )}
            {(minPrice.trim() !== '' || maxPrice.trim() !== '') && (
              <button
                type="button"
                onClick={() => { setMinPrice(''); setMaxPrice('') }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-white text-[#2D1215] border border-[#F0D4D8] hover:bg-[#2D1215] hover:text-white transition-colors cursor-pointer"
              >
                <span>
                  السعر: {minPrice || '0'} – {maxPrice || '∞'} {currencySymbol}
                </span>
                <X className="w-3 h-3" />
              </button>
            )}
            {selectedBadge && (
              <button
                type="button"
                onClick={() => setSelectedBadge('')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#FFF0F3] text-[#C41E3A] border border-[#F0D4D8] hover:bg-[#C41E3A] hover:text-white transition-colors cursor-pointer"
              >
                <span>الشارة: {selectedBadge}</span>
                <X className="w-3 h-3" />
              </button>
            )}
            <button
              type="button"
              onClick={clearAllFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold text-[#C41E3A] hover:bg-[#FFF0F3] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>مسح الكل</span>
            </button>
          </div>
        )}

        {/* Results meta */}
        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 text-[11px] sm:text-xs text-[#7A4A50] mb-4 md:mb-6 px-1 font-medium">
          <span className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {filtered.length > 0 ? (
              <>يتم عرض <strong className="text-[#2D1215] font-black">{displayList.length}</strong> من إجمالي <strong className="text-[#2D1215] font-black">{filtered.length}</strong> هدية</>
            ) : null}
            {selectedCat && ` في قسم «${categories.find(c => c.id === selectedCat)?.name}»`}
            {filtered.length > 0 && totalPages > 1 && (
              <span className="text-[#B07080]">
                — الصفحة <strong className="text-[#2D1215]">{currentPage}</strong> من <strong className="text-[#2D1215]">{totalPages}</strong>
              </span>
            )}
          </span>

          {hasAnyActiveFilter && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="text-[#C41E3A] hover:underline font-bold text-xs cursor-pointer"
            >
              إلغاء جميع الفلاتر
            </button>
          )}
        </div>

        {/* Products */}
        {showLoadingSkeleton ? (
          <div className="space-y-5" aria-busy="true" aria-live="polite">
            <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-[#F0D4D8] bg-white px-4 py-3 text-xs font-bold text-[#C41E3A] shadow-2xs">
              <span className="w-4 h-4 border-2 border-[#C41E3A] border-t-transparent rounded-full animate-spin shrink-0" />
              <span>جارٍ تحميل تشكيلة الهدايا والمنتجات...</span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-5">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={`prod-skel-${idx}`}
                  className="bg-white rounded-2xl sm:rounded-3xl overflow-hidden border border-[#F0D4D8] flex flex-col shadow-xs"
                >
                  <div className="aspect-square skeleton rounded-none" />
                  <div className="p-2.5 sm:p-3.5 space-y-2.5">
                    <div className="h-2.5 w-14 rounded-full skeleton" />
                    <div className="h-3.5 w-4/5 rounded-full skeleton" />
                    <div className="h-3.5 w-2/3 rounded-full skeleton" />
                    <div className="pt-2 border-t border-[#F8E8EB] flex items-center justify-between gap-2">
                      <div className="h-4 w-16 rounded-full skeleton" />
                      <div className="h-8 w-16 rounded-xl skeleton" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : showLoadError ? (
          <div className="text-center py-14 bg-white rounded-3xl border border-dashed border-[#F0D4D8] p-8 shadow-xs">
            <div className="w-14 h-14 rounded-2xl bg-[#FFF0F3] border border-[#F0D4D8] flex items-center justify-center mx-auto mb-4 text-[#C41E3A]">
              <WifiOff className="w-7 h-7 stroke-[1.75]" />
            </div>
            <h4 className="text-lg sm:text-xl font-black text-[#2D1215] m-0 mb-2">
              تعذر تحميل الهدايا حالياً
            </h4>
            <p className="text-xs text-[#7A4A50] max-w-sm mx-auto mb-5 leading-relaxed font-medium">
              يبدو أن اتصال الإنترنت ضعيف أو منقطع مؤقتاً. تحقّق من الشبكة ثم اضغط إعادة المحاولة.
            </p>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="btn-primary inline-flex items-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                <span>إعادة المحاولة</span>
              </button>
            )}
          </div>
        ) : displayList.length > 0 ? (
          <div className={
            displayList.length === 1
              ? 'grid grid-cols-1 max-w-sm mx-auto gap-5'
              : displayList.length === 2
                ? 'grid grid-cols-2 max-w-2xl mx-auto gap-3.5 sm:gap-5'
                : displayList.length === 3
                  ? 'grid grid-cols-2 md:grid-cols-3 max-w-5xl mx-auto gap-3.5 sm:gap-5'
                  : 'grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-5'
          }>
            {displayList.map(p => (
              <ProductCard
                key={p.id}
                product={p}
                cartQuantity={cartQtyMap.get(p.id) || 0}
                onAddToCart={onAddToCart}
                onQuickView={setQuickView}
                isFavorite={favoriteSet.has(p.id)}
                onToggleFavorite={onToggleFavorite}
              />
            ))}
          </div>
        ) : (
          <div className="text-center py-16 bg-white rounded-3xl border border-dashed border-[#F0D4D8] p-8 shadow-xs">
            <div className="w-16 h-16 rounded-2xl bg-[#FFF0F3] border border-[#F0D4D8] flex items-center justify-center mx-auto mb-4 text-[#C41E3A]">
              <PackageSearch className="w-8 h-8 stroke-[1.5]" />
            </div>
            <h4 className="text-xl sm:text-2xl font-black text-[#2D1215] m-0 mb-2">
              لم نعثر على هدايا مطابقة للبحث
            </h4>
            <p className="text-xs text-[#7A4A50] max-w-sm mx-auto mb-6 leading-relaxed font-medium">
              جرّب البحث بكلمات أخرى أو تصفح أحد أقسام الهدايا والتغليف.
            </p>
            <button
              type="button"
              onClick={clearAllFilters}
              className="btn-primary"
            >
              عرض جميع الهدايا
            </button>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <nav aria-label="التنقل بين صفحات المنتجات" className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => goToPage(currentPage - 1)}
              disabled={currentPage === 1}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#F0D4D8] bg-white px-4 py-2 text-xs font-bold text-[#7A4A50] transition-all hover:border-[#C41E3A] hover:text-[#C41E3A] disabled:cursor-not-allowed disabled:opacity-40 shadow-xs"
            >
              <ChevronRight className="w-4 h-4" />
              السابق
            </button>

            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {pageItems(totalPages, currentPage).map((item, index) =>
                item === '…' ? (
                  <span key={`ellipsis-${index}`} className="px-2 text-xs text-[#B07080]">…</span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    onClick={() => goToPage(item)}
                    aria-label={`الصفحة ${item}`}
                    aria-current={item === currentPage ? 'page' : undefined}
                    className={`w-9 h-9 rounded-full text-xs font-bold transition-all ${
                      item === currentPage
                        ? 'bg-[#C41E3A] text-white shadow-sm'
                        : 'border border-[#F0D4D8] bg-white text-[#7A4A50] hover:border-[#C41E3A] hover:text-[#C41E3A]'
                    }`}
                  >
                    {item}
                  </button>
                )
              )}
            </div>

            <button
              type="button"
              onClick={() => goToPage(currentPage + 1)}
              disabled={currentPage === totalPages}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#F0D4D8] bg-white px-4 py-2 text-xs font-bold text-[#7A4A50] transition-all hover:border-[#C41E3A] hover:text-[#C41E3A] disabled:cursor-not-allowed disabled:opacity-40 shadow-xs"
            >
              التالي
              <ChevronLeft className="w-4 h-4" />
            </button>
          </nav>
        )}

        {quickView && (
          <ProductModal
            product={quickView}
            cartItems={cartItems}
            onAddToCart={onAddToCart}
            onClose={() => setQuickView(null)}
            isFavorite={favoriteIds.includes(quickView.id)}
            onToggleFavorite={onToggleFavorite}
          />
        )}
      </div>
    </section>
  )
}

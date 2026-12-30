import { useDeferredValue, useEffect, useRef, useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Search, X, SlidersHorizontal, ArrowLeft, ChevronLeft, ChevronRight, ChevronDown, PackageSearch, LayoutGrid, RefreshCw, WifiOff, Tag, Star, RotateCcw, Clock3, Percent } from 'lucide-react'
import type { CartItem, Product, Category, ProductVariant, SelectedPackaging } from '../../types'
import ProductCard from './ProductCard'
import ProductModal from './ProductModal'
import SelectMenu from '../ui/SelectMenu'
import { getEffectiveProductPrice, isProductInStock, isProductOnSale } from '../../utils/commerce'
import { getCategoryNameSizeClass, isWithinNewDays } from '../../utils/catalog'
import { useCurrency } from '../../context/CurrencyContext'

interface Props {
  products: Product[]
  categories: Category[]
  initialCategory?: string
  initialQuery?: string
  initialProductId?: string
  onAddToCart: (p: Product, quantity?: number, selectedVariant?: ProductVariant, selectedPackaging?: SelectedPackaging) => void
  heading?: string
  subheading?: string
  featured?: boolean
  cartItems?: CartItem[]
  favoriteIds?: string[]
  onToggleFavorite?: (product: Product) => void
  isLoading?: boolean
  loadError?: boolean
  onRetry?: () => void
  newCategoryDays?: number
  newProductDays?: number
}

const SORT_OPTIONS = [
  { value: 'custom', label: 'الترتيب المخصص' },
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
  { value: '16', label: '16 صنفًا' },
  { value: '32', label: '32 صنفًا' },
  { value: '64', label: '64 صنفًا' },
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
  initialProductId = '',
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
  newCategoryDays = 14,
  newProductDays = 7,
}: Props) {
  const { currencySymbol } = useCurrency()
  const [query, setQuery] = useState(initialQuery)
  const deferredQuery = useDeferredValue(query)
  const [selectedCat, setSelectedCat] = useState(initialCategory)
  const [sort, setSort] = useState('custom')
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'in_stock' | 'out_of_stock'>('all')
  const [newOnly, setNewOnly] = useState(false)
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

  useEffect(() => {
    const initial = categories.find(category => category.id === initialCategory)
    const firstChild = initial && !initial.parentId
      ? categories.filter(category => category.isVisible && category.parentId === initial.id).sort((a, b) => a.order - b.order)[0]
      : undefined
    setSelectedCat(firstChild?.id ?? initialCategory)
    setPage(1)
  }, [initialCategory, categories])

  useEffect(() => {
    setQuery(initialQuery)
    setPage(1)
  }, [initialQuery])

  useEffect(() => {
    if (!initialProductId || isLoading) return
    const linkedProduct = products.find(product => product.id === initialProductId)
    if (linkedProduct) setQuickView(linkedProduct)
  }, [initialProductId, isLoading, products])

  const published = useMemo(() => products.filter(p => p.isPublished), [products])
  const visibleCategories = useMemo(() => categories.filter(c => c.isVisible), [categories])
  const topLevelCategories = useMemo(() => visibleCategories.filter(c => !c.parentId), [visibleCategories])
  const selectedRootCategory = useMemo(() => {
    const selected = categories.find(category => category.id === selectedCat)
    if (!selected) return undefined
    return selected.parentId
      ? categories.find(category => category.id === selected.parentId)
      : selected
  }, [categories, selectedCat])
  const selectedRootId = selectedRootCategory?.id ?? ''
  const selectedSubcategories = useMemo(
    () => visibleCategories.filter(category => category.parentId === selectedRootId).sort((a, b) => a.order - b.order),
    [selectedRootId, visibleCategories]
  )
  const selectedCategoryIds = useMemo(() => {
    if (!selectedCat) return null
    const ids = new Set([selectedCat])
    let changed = true
    while (changed) {
      changed = false
      categories.forEach(category => {
        if (category.parentId && ids.has(category.parentId) && !ids.has(category.id)) {
          ids.add(category.id)
          changed = true
        }
      })
    }
    return ids
  }, [categories, selectedCat])
  const availableBadges = useMemo(() => {
    const badges = new Set<string>()
    for (const p of published) {
      const b = p.badge?.trim()
      if (b) badges.add(b)
    }
    return [...badges]
  }, [published])
  const filterCounts = useMemo(() => {
    let newCount = 0
    let saleCount = 0
    let featuredCount = 0
    for (const p of published) {
      if (selectedCategoryIds && !selectedCategoryIds.has(p.categoryId)) continue
      if (isWithinNewDays(p.createdAt, newProductDays)) newCount++
      if (isProductOnSale(p)) saleCount++
      if (p.isFeatured) featuredCount++
    }
    return { newCount, saleCount, featuredCount }
  }, [published, selectedCategoryIds, newProductDays])

  const activeAdvancedFilterCount = useMemo(() => {
    let count = 0
    if (availabilityFilter !== 'all') count++
    if (newOnly) count++
    if (onSaleOnly) count++
    if (featuredOnly) count++
    if (selectedBadge) count++
    if (minPrice.trim() !== '' || maxPrice.trim() !== '') count++
    return count
  }, [availabilityFilter, newOnly, onSaleOnly, featuredOnly, selectedBadge, minPrice, maxPrice])

  const hasAnyActiveFilter = Boolean(query.trim() || selectedCat || activeAdvancedFilterCount > 0)

  function clearAllFilters() {
    setQuery('')
    setSelectedCat('')
    setAvailabilityFilter('all')
    setNewOnly(false)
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
    if (selectedCategoryIds) list = list.filter(p => selectedCategoryIds.has(p.categoryId))
    if (availabilityFilter === 'in_stock') list = list.filter(p => isProductInStock(p))
    else if (availabilityFilter === 'out_of_stock') list = list.filter(p => !isProductInStock(p))
    if (newOnly) list = list.filter(p => isWithinNewDays(p.createdAt, newProductDays))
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
      switch (sort) {
        case 'custom': {
          const aOrder = typeof a.order === 'number' && Number.isFinite(a.order) ? a.order : Number.MAX_SAFE_INTEGER
          const bOrder = typeof b.order === 'number' && Number.isFinite(b.order) ? b.order : Number.MAX_SAFE_INTEGER
          return aOrder - bOrder || a.id.localeCompare(b.id)
        }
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

    // Keep the saved product order as the source of truth, but move
    // unavailable products to the end of their own category only. When stock
    // returns, the original saved position is automatically restored.
    if (sort === 'custom') {
      const orderedByCategory: Product[] = []
      const seenCategories = new Set<string>()
      for (const product of list) {
        if (seenCategories.has(product.categoryId)) continue
        seenCategories.add(product.categoryId)
        const categoryProducts = list.filter(item => item.categoryId === product.categoryId)
        orderedByCategory.push(
          ...categoryProducts.filter(isProductInStock),
          ...categoryProducts.filter(item => !isProductInStock(item)),
        )
      }
      return orderedByCategory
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
  }, [published, selectedCategoryIds, availabilityFilter, newOnly, newProductDays, onSaleOnly, featuredOnly, selectedBadge, minPrice, maxPrice, deferredQuery, sort, featured])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const startIndex = (currentPage - 1) * pageSize
  const displayList = useMemo(
    () => filtered.slice(startIndex, startIndex + pageSize),
    [filtered, startIndex, pageSize]
  )
  const productGridKey = `${currentPage}-${displayList.map(product => product.id).join(',')}`

  useEffect(() => {
    setPage(1)
  }, [selectedCat, query, sort, availabilityFilter, onSaleOnly, featuredOnly, selectedBadge, minPrice, maxPrice])

  useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  const showLoadingSkeleton = isLoading && products.length === 0
  const showLoadError = !showLoadingSkeleton && loadError && products.length === 0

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
            {subheading && (
              <div className="eyebrow hidden md:inline-flex">
                <PackageSearch className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>{subheading}</span>
              </div>
            )}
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

        {/* Responsive Circular Categories Grid — all tabs stay visible without horizontal scrolling */}
        <div className="mb-4 md:mb-6 -mx-1 sm:mx-0">
          <div
            role="tablist"
            aria-label="أقسام الهدايا"
            className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-7 xl:grid-cols-8 gap-x-0.5 gap-y-3 sm:gap-x-1.5 sm:gap-y-4 md:gap-x-2 md:gap-y-5 py-2.5 px-0.5 sm:px-1"
          >
            {/* "All" tab */}
            <button
              type="button"
              role="tab"
              aria-selected={!selectedCat}
              onClick={() => { setSelectedCat(''); setPage(1) }}
              className="flex min-w-0 flex-col items-center gap-1.5 cursor-pointer group active:scale-95 transition-transform"
            >
              <div className={`relative w-[4.5rem] h-[4.5rem] sm:w-22 sm:h-22 md:w-24 md:h-24 rounded-full flex items-center justify-center transition-all border-2 ${
                !selectedCat
                  ? 'border-[#C41E3A] bg-gradient-to-br from-[#C41E3A] to-[#8E1126] text-white'
                  : 'border-[#F0D4D8] bg-gradient-to-br from-white to-[#FFF0F3] text-[#C41E3A] shadow-xs group-hover:border-[#C41E3A]/60 group-hover:from-[#FFF0F3] group-hover:to-[#FCE4EC]'
              }`}>
                <LayoutGrid className="w-6 h-6 sm:w-7 sm:h-7 stroke-[2]" />
              </div>
              <span className={`text-xs sm:text-[13px] font-bold transition-colors leading-snug text-center w-[76px] sm:w-[88px] md:w-[96px] ${
                !selectedCat ? 'text-[#C41E3A]' : 'text-[#7A4A50] group-hover:text-[#2D1215]'
              }`}>
                الكل
              </span>
            </button>

            {/* Category tabs */}
            {showLoadingSkeleton && topLevelCategories.length === 0 ? (
              Array.from({ length: 5 }).map((_, idx) => (
                <div key={`cat-skel-${idx}`} className="flex flex-col items-center gap-1.5 min-w-0">
                  <div className="w-[4.5rem] h-[4.5rem] sm:w-22 sm:h-22 md:w-24 md:h-24 rounded-full skeleton border border-[#F0D4D8]" />
                  <div className="w-12 h-2.5 rounded-full skeleton" />
                </div>
              ))
            ) : (
              topLevelCategories.map(cat => {
                const isSelected = selectedRootId === cat.id
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => {
                      const firstChild = visibleCategories.filter(category => category.parentId === cat.id).sort((a, b) => a.order - b.order)[0]
                      setSelectedCat(firstChild?.id ?? cat.id)
                      setPage(1)
                    }}
                    className="flex min-w-0 flex-col items-center gap-1.5 cursor-pointer group active:scale-95 transition-transform"
                  >
                    <div className="relative">
                      <div className={`w-[4.5rem] h-[4.5rem] sm:w-22 sm:h-22 md:w-24 md:h-24 rounded-full overflow-hidden transition-all border-2 bg-white ${
                        isSelected
                          ? 'border-4 border-[#C41E3A] ring-4 ring-[#C41E3A]/25 ring-offset-2 ring-offset-[#FFF8F5] shadow-lg scale-105'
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
                      {isWithinNewDays(cat.createdAt, newCategoryDays) && (
                        <span className="absolute -top-1 left-1/2 -translate-x-1/2 z-10 inline-flex items-center gap-1 rounded-full bg-gradient-to-l from-[#FFF8F5] to-[#FFF0F3] text-[#C41E3A] border border-[#D4AF37]/75 px-2 py-0.5 text-[9px] font-black tracking-wide shadow-sm pointer-events-none whitespace-nowrap">
                          <span className="w-1 h-1 rounded-full bg-[#C41E3A]" />
                          <span>NEW</span>
                        </span>
                      )}
                    </div>
                    <span className={`${getCategoryNameSizeClass(cat.name, 'strip')} font-bold transition-colors leading-snug text-center w-[76px] sm:w-[88px] md:w-[96px] break-words ${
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

        {/* Mobile-first shortcuts: the fastest path to the most useful product views. */}
        <div className="md:hidden mb-3 rounded-2xl border border-[#F0D4D8] bg-white p-1.5 shadow-xs">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {[
              { label: 'فلترة', count: activeAdvancedFilterCount, active: showAdvancedFilters || activeAdvancedFilterCount > 0, onClick: () => setShowAdvancedFilters(prev => !prev), icon: SlidersHorizontal, activeClass: 'bg-[#C41E3A] border-[#C41E3A] text-white', iconClass: 'text-[#C41E3A]' },
              { label: 'وصل حديثاً', count: filterCounts.newCount, active: newOnly, onClick: () => setNewOnly(prev => !prev), icon: Clock3, activeClass: 'bg-[#FFF0F3] border-[#C41E3A] text-[#C41E3A]', iconClass: 'text-[#D4AF37]' },
              { label: 'العروض', count: filterCounts.saleCount, active: onSaleOnly, onClick: () => setOnSaleOnly(prev => !prev), icon: Percent, activeClass: 'bg-[#FFF0F3] border-[#C41E3A] text-[#C41E3A]', iconClass: 'text-[#C41E3A]' },
              { label: 'اختياراتنا', count: filterCounts.featuredCount, active: featuredOnly, onClick: () => setFeaturedOnly(prev => !prev), icon: Star, activeClass: 'bg-[#FEF7E0] border-[#D4AF37] text-[#8A6608]', iconClass: 'text-[#D4AF37]' },
            ].map(item => {
              const Icon = item.icon
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={item.onClick}
                  disabled={item.label !== 'فلترة' && item.count === 0}
                  className={`flex-none w-[108px] min-w-[108px] box-border overflow-hidden rounded-xl border px-2 py-1.5 flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${item.active ? item.activeClass : 'bg-[#FFF8F5] border-[#F0D4D8] text-[#7A4A50]'}`}
                >
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${item.active ? '' : item.iconClass} ${item.label === 'اختياراتنا' && item.active ? 'fill-[#8A6608]' : ''}`} />
                  <span className="min-w-0 truncate text-[9.5px] font-black leading-none tracking-tight">{item.label}</span>
                  <span className={`shrink-0 min-w-4 h-4 px-0.5 rounded-full inline-flex items-center justify-center text-[8px] font-black leading-none ${item.active ? 'bg-white/80 text-[#C41E3A]' : 'bg-white text-[#B07080]'}`}>{item.count}</span>
                </button>
              )
            })}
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

        </div>

        {/* Quick access shortcuts — separate from search for easier discovery. */}
        <div className="hidden md:block bg-white rounded-2xl sm:rounded-3xl border border-[#F0D4D8] p-3 sm:p-4 mb-4 md:mb-5 shadow-xs">
          <div className="flex items-center justify-between gap-3 mb-2.5 px-1">
            <div>
              <p className="text-xs sm:text-sm font-black text-[#2D1215] m-0">تصفّح سريع</p>
              <p className="text-[10px] sm:text-[11px] text-[#7A4A50] m-0 mt-0.5">اختصارات لأكثر الخيارات طلبًا</p>
            </div>
            <span className="hidden sm:inline-flex text-[10px] font-bold text-[#C41E3A] bg-[#FFF0F3] border border-[#F0D4D8] rounded-full px-2.5 py-1">اختر ما يناسبك</span>
          </div>
          <div className="flex items-center gap-2.5 overflow-x-auto md:flex-wrap md:overflow-visible no-scrollbar pb-1">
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

            {filterCounts.newCount > 0 && (
              <button
                type="button"
                onClick={() => setNewOnly(prev => !prev)}
                className={`shrink-0 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-black border transition-all cursor-pointer whitespace-nowrap ${
                  newOnly
                    ? 'bg-gradient-to-l from-[#C41E3A] to-[#A01729] text-white border-[#C41E3A] shadow-xs'
                    : 'bg-white text-[#C41E3A] border-[#F0D4D8] hover:border-[#C41E3A]/50 hover:bg-[#FFF0F3]'
                }`}
              >
                <Clock3 className={`w-3.5 h-3.5 ${newOnly ? 'text-[#FFE59A]' : 'text-[#D4AF37]'}`} />
                <span>وصل حديثاً</span>
                <span className={`inline-flex min-w-6 h-5 items-center justify-center text-[10px] px-1.5 mr-0.5 rounded-full font-black ${
                  newOnly ? 'bg-white text-[#C41E3A]' : 'bg-[#FFF0F3] text-[#C41E3A]'
                }`}>
                  {filterCounts.newCount}
                </span>
              </button>
            )}

            {filterCounts.saleCount > 0 && (
              <button
                type="button"
                onClick={() => setOnSaleOnly(prev => !prev)}
                className={`shrink-0 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-black border transition-all cursor-pointer whitespace-nowrap ${
                  onSaleOnly
                    ? 'bg-gradient-to-l from-[#C41E3A] to-[#A01729] text-white border-[#C41E3A] shadow-[0_6px_14px_-6px_rgba(196,30,58,0.55)] ring-1 ring-[#D4AF37]/35'
                    : 'bg-gradient-to-l from-[#FFF0F3] to-[#FFE3E8] text-[#C41E3A] border-[#C41E3A]/40 shadow-2xs hover:border-[#C41E3A] hover:from-[#FFE4E9] hover:to-[#FFD6DE]'
                }`}
              >
                <Percent className="w-3.5 h-3.5 shrink-0" />
                <span>عروض وتخفيضات</span>
                <span className={`inline-flex min-w-6 h-5 items-center justify-center text-[10px] px-1.5 mr-0.5 rounded-full font-black ${
                  onSaleOnly ? 'bg-white text-[#C41E3A]' : 'bg-[#C41E3A] text-white'
                }`}>
                  {filterCounts.saleCount}
                </span>
              </button>
            )}

            {filterCounts.featuredCount > 0 && (
              <button
                type="button"
                onClick={() => setFeaturedOnly(prev => !prev)}
                className={`shrink-0 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap ${
                  featuredOnly
                    ? 'bg-gradient-to-r from-[#D4AF37] to-[#B8941F] text-white border-[#D4AF37] shadow-xs'
                    : 'bg-white text-[#7A4A50] border-[#F0D4D8] hover:border-[#D4AF37] hover:text-[#9A7B16]'
                }`}
              >
                <Star className={`w-3.5 h-3.5 ${featuredOnly ? 'fill-white' : 'text-[#D4AF37] fill-[#D4AF37]/20'}`} />
                <span>اختيارات البورنو</span>
                <span className={`inline-flex min-w-6 h-5 items-center justify-center text-[10px] px-1.5 mr-0.5 rounded-full ${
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
        </div>

        {/* Collapsible Advanced Filters Panel */}
          {showAdvancedFilters && (
            <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#F0D4D8] p-2.5 sm:p-4 mb-4 md:mb-6 shadow-xs mt-3 pt-3 grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4 animate-fade-in">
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
                  {filterCounts.newCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setNewOnly(prev => !prev)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                        newOnly
                          ? 'bg-[#C41E3A] text-white border-[#C41E3A]'
                          : 'bg-white text-[#C41E3A] border-[#F0D4D8] hover:border-[#C41E3A]/50'
                      }`}
                    >
                      <Clock3 className={`w-3 h-3 ${newOnly ? 'text-[#FFE59A]' : 'text-[#D4AF37]'}`} />
                      <span>وصل حديثاً (NEW)</span>
                    </button>
                  )}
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
                      <Percent className="w-3 h-3" />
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

        {/* Subcategory navigation — separate from product filters */}
        {selectedSubcategories.length > 0 && (
          <div className="mb-5 rounded-3xl border border-[#F0D4D8] bg-white px-4 py-4 sm:px-6 shadow-xs" aria-label={`الأقسام الفرعية داخل ${selectedRootCategory?.name ?? 'القسم'}`}>
            <div className="flex items-center justify-between gap-3 mb-3">
              <div>
                <p className="text-[10px] font-black tracking-wide text-[#C41E3A] m-0">تصفح حسب</p>
                <h3 className="text-sm sm:text-base font-black text-[#2D1215] m-0 mt-0.5">{selectedRootCategory?.name}</h3>
              </div>
              <span className="text-[10px] text-[#B07080] font-semibold">اختر القسم المناسب</span>
            </div>
            <div className="flex flex-wrap justify-center sm:justify-start gap-4 sm:gap-6">
              {selectedSubcategories.map(child => {
                const isSelected = selectedCat === child.id
                return (
                  <button
                    key={child.id}
                    type="button"
                    onClick={() => { setSelectedCat(child.id); setPage(1) }}
                    aria-pressed={isSelected}
                    className="group flex flex-col items-center text-center w-20 sm:w-24 cursor-pointer"
                  >
                    <div className={`relative w-16 h-16 sm:w-20 sm:h-20 rounded-full p-1 transition-all duration-300 ${isSelected ? 'bg-gradient-to-tr from-[#C41E3A] via-[#E8405A] to-[#D4AF37] shadow-md ring-2 ring-[#C41E3A]/20 ring-offset-2' : 'bg-gradient-to-tr from-[#F0D4D8] via-[#D4AF37]/40 to-[#C41E3A]/30 group-hover:from-[#C41E3A] group-hover:via-[#E8405A] group-hover:to-[#D4AF37] shadow-xs group-hover:-translate-y-0.5'}`}>
                      <div className="w-full h-full rounded-full overflow-hidden border-2 border-white bg-[#FFF8F5]">
                        {child.imageUrl ? (
                          <img src={child.imageUrl} alt={child.name} loading="lazy" className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[#C41E3A] font-black text-lg bg-gradient-to-br from-[#FFF0F3] to-[#F0D4D8]">{child.name.charAt(0)}</div>
                        )}
                      </div>
                    </div>
                    <span className={`mt-2 text-[10px] sm:text-[11px] font-black leading-snug break-words ${isSelected ? 'text-[#C41E3A]' : 'text-[#7A4A50] group-hover:text-[#C41E3A]'}`}>
                      {child.name}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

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
            {newOnly && (
              <button
                type="button"
                onClick={() => setNewOnly(false)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#FFF0F3] text-[#C41E3A] border border-[#D4AF37]/60 hover:bg-[#C41E3A] hover:text-white transition-colors cursor-pointer"
              >
                <Tag className="w-3 h-3" />
                <span>وصل حديثاً</span>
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
          <div className={`catalog-grid-transition ${
            displayList.length === 1
              ? 'grid grid-cols-1 max-w-sm mx-auto gap-5'
              : displayList.length === 2
                ? 'grid grid-cols-2 max-w-2xl mx-auto gap-3.5 sm:gap-5'
                : displayList.length === 3
                  ? 'grid grid-cols-2 md:grid-cols-3 max-w-5xl mx-auto gap-3.5 sm:gap-5'
                  : 'grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-5'
          }`} key={productGridKey}>
            {displayList.map(p => (
              <ProductCard
                key={p.id}
                product={p}
                cartQuantity={cartQtyMap.get(p.id) || 0}
                onAddToCart={onAddToCart}
                onQuickView={setQuickView}
                isFavorite={favoriteSet.has(p.id)}
                onToggleFavorite={onToggleFavorite}
                newProductDays={newProductDays}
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

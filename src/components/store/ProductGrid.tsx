import { useDeferredValue, useEffect, useRef, useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Search, X, Sparkles, SlidersHorizontal, ArrowLeft, ChevronLeft, ChevronRight, PackageSearch, LayoutGrid, RefreshCw, WifiOff } from 'lucide-react'
import type { CartItem, Product, Category, ProductVariant } from '../../types'
import ProductCard from './ProductCard'
import ProductModal from './ProductModal'
import SelectMenu from '../ui/SelectMenu'
import { isProductInStock } from '../../utils/commerce'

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
  { value: 'price-asc', label: 'السعر: من الأقل للأعلى' },
  { value: 'price-desc', label: 'السعر: من الأعلى للأقل' },
  { value: 'name', label: 'الترتيب الأبجدي' },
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
  const [query, setQuery] = useState(initialQuery)
  const deferredQuery = useDeferredValue(query)
  const [selectedCat, setSelectedCat] = useState(initialCategory)
  const [sort, setSort] = useState('newest')
  const [pageSize, setPageSize] = useState(16)
  const [pageSizeSelection, setPageSizeSelection] = useState('16')
  const [page, setPage] = useState(1)
  const [quickView, setQuickView] = useState<Product | null>(null)
  const sectionRef = useRef<HTMLElement>(null)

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
    if (deferredQuery.trim()) {
      const q = deferredQuery.trim().toLowerCase()
      list = list.filter(p =>
        p.name.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      )
    }
    const sortFn = (a: Product, b: Product) => {
      if (featured && Boolean(a.isFeatured) !== Boolean(b.isFeatured)) {
        return a.isFeatured ? -1 : 1
      }
      switch (sort) {
        case 'price-asc':  return a.price - b.price
        case 'price-desc': return b.price - a.price
        case 'name':       return a.name.localeCompare(b.name)
        default:           const showLoadingSkeleton = isLoading && products.length === 0
  const showLoadError = !showLoadingSkeleton && loadError && products.length === 0

  return (b.createdAt ?? '').localeCompare(a.createdAt ?? '')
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
  }, [published, selectedCat, deferredQuery, sort, featured])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const startIndex = (currentPage - 1) * pageSize
  const displayList = useMemo(
    () => filtered.slice(startIndex, startIndex + pageSize),
    [filtered, startIndex, pageSize]
  )

  useEffect(() => {
    setPage(1)
  }, [selectedCat, query, sort])

  useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  function goToPage(nextPage: number) {
    const target = Math.min(Math.max(1, nextPage), totalPages)
    if (target === currentPage) return
    setPage(target)
    window.requestAnimationFrame(() => {
      sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  const showLoadingSkeleton = isLoading && products.length === 0
  const showLoadError = !showLoadingSkeleton && loadError && products.length === 0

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

        {/* Standalone Circular Categories Strip */}
        <div className="mb-4 md:mb-6">
          <div className="flex items-start gap-3 sm:gap-4 overflow-x-auto no-scrollbar py-1.5 px-1">
            {/* "All" tab */}
            <button
              onClick={() => { setSelectedCat(''); setPage(1) }}
              className="flex flex-col items-center gap-1.5 cursor-pointer group flex-shrink-0 active:scale-95 transition-transform"
            >
              <div className={`w-13 h-13 sm:w-16 sm:h-16 rounded-full flex items-center justify-center transition-all border-2 ${
                !selectedCat
                  ? 'border-[#C41E3A] bg-gradient-to-br from-[#C41E3A] to-[#8E1126] text-white ring-2 ring-[#C41E3A]/25 ring-offset-2 ring-offset-[#FFF8F5] shadow-md'
                  : 'border-[#F0D4D8] bg-gradient-to-br from-white to-[#FFF0F3] text-[#C41E3A] shadow-xs group-hover:border-[#C41E3A]/60 group-hover:from-[#FFF0F3] group-hover:to-[#FCE4EC]'
              }`}>
                <LayoutGrid className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2]" />
              </div>
              <span className={`text-[11px] sm:text-xs font-bold whitespace-nowrap transition-colors leading-tight text-center ${
                !selectedCat ? 'text-[#C41E3A]' : 'text-[#7A4A50] group-hover:text-[#2D1215]'
              }`}>
                الكل
              </span>
            </button>

            {/* Category tabs */}
            {showLoadingSkeleton && visibleCategories.length === 0 ? (
              Array.from({ length: 5 }).map((_, idx) => (
                <div key={`cat-skel-${idx}`} className="flex flex-col items-center gap-1.5 flex-shrink-0">
                  <div className="w-13 h-13 sm:w-16 sm:h-16 rounded-full skeleton border border-[#F0D4D8]" />
                  <div className="w-10 h-2.5 rounded-full skeleton" />
                </div>
              ))
            ) : (
              visibleCategories.map(cat => {
              const isSelected = selectedCat === cat.id
              const showLoadingSkeleton = isLoading && products.length === 0
  const showLoadError = !showLoadingSkeleton && loadError && products.length === 0

  return (
                <button
                  key={cat.id}
                  onClick={() => { setSelectedCat(cat.id); setPage(1) }}
                  className="flex flex-col items-center gap-1.5 cursor-pointer group flex-shrink-0 active:scale-95 transition-transform"
                >
                  <div className={`w-13 h-13 sm:w-16 sm:h-16 rounded-full overflow-hidden transition-all border-2 bg-white ${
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
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className={`w-full h-full flex items-center justify-center transition-colors ${
                        isSelected
                          ? 'bg-gradient-to-br from-[#C41E3A] to-[#A01729] text-white'
                          : 'bg-gradient-to-br from-[#FFF0F3] to-[#F0D4D8] text-[#C41E3A] group-hover:from-[#FDE8EC] group-hover:to-[#E8C5CC]'
                      }`}>
                        <span className="text-base sm:text-lg font-black">{cat.name.charAt(0)}</span>
                      </div>
                    )}
                  </div>
                  <span className={`text-[11px] sm:text-xs font-bold whitespace-nowrap transition-colors leading-tight text-center max-w-[60px] sm:max-w-[76px] line-clamp-2 ${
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
        </div>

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

          {(query || selectedCat) && (
            <button
              onClick={() => { setQuery(''); setSelectedCat(''); setPage(1) }}
              className="text-[#C41E3A] hover:underline font-bold text-xs"
            >
              إلغاء الفلاتر والبحث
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
              onClick={() => { setQuery(''); setSelectedCat(''); setPage(1) }}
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

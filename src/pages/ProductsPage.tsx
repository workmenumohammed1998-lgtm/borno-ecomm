import { Link, useSearchParams } from 'react-router-dom'
import { Sparkles, Home, Gift } from 'lucide-react'
import ProductGrid from '../components/store/ProductGrid'
import type { CartItem, Product, Category } from '../types'

interface Props {
  products: Product[]
  categories: Category[]
  onAddToCart: (p: Product) => void
  cartItems?: CartItem[]
  favoriteIds?: string[]
  onToggleFavorite?: (product: Product) => void
  isLoading?: boolean
  loadError?: boolean
  onRetry?: () => void
  newCategoryDays?: number
  newProductDays?: number
}

export default function ProductsPage({
  products,
  categories,
  onAddToCart,
  cartItems = [],
  favoriteIds = [],
  onToggleFavorite,
  isLoading = false,
  loadError = false,
  onRetry,
  newCategoryDays = 14,
  newProductDays = 7,
}: Props) {
  const [params] = useSearchParams()
  const cat = params.get('category') ?? ''
  const q = params.get('q') ?? ''
  const productId = params.get('product') ?? ''

  const hasActiveCategory = categories.some(category => category.id === cat)
  const effectiveCategory = hasActiveCategory ? cat : ''
  const activeCategoryName = categories.find(c => c.id === effectiveCategory)?.name

  return (
    <div className="min-h-screen animate-fade-in">
      {/* Header */}
      <div className="relative py-12 sm:py-16 overflow-hidden">
        <div className="container relative text-center max-w-2xl mx-auto">
          <div className="eyebrow mx-auto justify-center mb-3">
            <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>كتالوج الهدايا والتغليف</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-black text-[#2D1215] m-0 mb-3 tracking-tight">
            {activeCategoryName ? (
              <>قسم <span className="text-gradient">«{activeCategoryName}»</span></>
            ) : q ? (
              <>نتائج البحث عن <span className="text-gradient">«{q}»</span></>
            ) : (
              <>متجر <span className="text-gradient">البورنو للهدايا</span></>
            )}
          </h1>
          <p className="text-xs sm:text-sm text-[#7A4A50] m-0 leading-relaxed font-medium">
            تشكيلة واسعة من بوكسات الهدايا، باقات المناسبات، والتغليف الفندقي الراقي لتسعد قلوب من تحب.
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-4 text-xs text-[#7A4A50] font-semibold">
            <nav className="inline-flex items-center gap-2" aria-label="مسار التصفح">
              <Link to="/" className="inline-flex items-center gap-1 hover:text-[#C41E3A] no-underline transition-colors">
                <Home className="w-3.5 h-3.5" />
                الرئيسية
              </Link>
              <span>/</span>
              <span className="text-[#C41E3A] font-bold">المتجر</span>
            </nav>
            <Link to="/#packaging-services" className="inline-flex items-center gap-1 text-[#C41E3A] hover:text-[#A01729] no-underline transition-colors font-bold">
              <Gift className="w-3.5 h-3.5" />
              طلب تغليف خاص؟
            </Link>
          </div>
        </div>
      </div>

      <ProductGrid
        products={products}
        categories={categories}
        initialCategory={effectiveCategory}
        initialQuery={q}
        initialProductId={productId}
        onAddToCart={onAddToCart}
        cartItems={cartItems}
        favoriteIds={favoriteIds}
        onToggleFavorite={onToggleFavorite}
        isLoading={isLoading}
        loadError={loadError}
        onRetry={onRetry}
        heading="تشكيلة الهدايا والبوكسات"
        subheading="اختر هديتك المفضلة"
        newCategoryDays={newCategoryDays}
        newProductDays={newProductDays}
      />
    </div>
  )
}

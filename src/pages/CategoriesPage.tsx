import { Link } from 'react-router-dom'
import { Sparkles, ArrowLeft, Layers, Home, Gift, RefreshCw, WifiOff } from 'lucide-react'
import type { Category } from '../types'
import { isWithinNewDays } from '../utils/catalog'
import { CATEGORY_PLACEHOLDER } from '../utils/placeholder'

interface Props {
  categories: Category[]
  isLoading?: boolean
  loadError?: boolean
  onRetry?: () => void
  newCategoryDays?: number
}

export default function CategoriesPage({ categories, isLoading = false, loadError = false, onRetry, newCategoryDays = 14 }: Props) {
  const visible = [...categories].filter(c => c.isVisible && !c.parentId).sort((a, b) => a.order - b.order)
  const childrenOf = (parentId: string) => categories.filter(c => c.isVisible && c.parentId === parentId).sort((a, b) => a.order - b.order)

  return (
    <div className="min-h-screen animate-fade-in">
      {/* Header */}
      <div className="relative py-12 sm:py-16 overflow-hidden">
        <div className="container relative text-center max-w-2xl mx-auto">
          <div className="eyebrow mx-auto justify-center mb-3">
            <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>باقات وأقسام الهدايا</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-black text-[#2D1215] m-0 mb-3 tracking-tight">
            تسوّق حسب <span className="text-gradient">القسم والمناسبة</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#7A4A50] m-0 leading-relaxed font-medium">
            بوكسات هدايا، باقات ورد، توزيعات أفراح ومواليد، هدايا تخرج وتغليف فاخر — اختر القسم واستمتع بالتفاصيل.
          </p>

          <nav className="mt-5 inline-flex items-center gap-2 text-xs text-[#7A4A50] font-semibold" aria-label="مسار التصفح">
            <Link to="/" className="inline-flex items-center gap-1 hover:text-[#C41E3A] no-underline transition-colors">
              <Home className="w-3.5 h-3.5" />
              الرئيسية
            </Link>
            <span>/</span>
            <span className="text-[#C41E3A] font-bold">الأقسام</span>
          </nav>
        </div>
      </div>

      {/* Grid */}
      <section className="py-12 sm:py-16">
        <div className="container">
          {isLoading && visible.length === 0 ? (
            <div className="space-y-6" aria-busy="true" aria-live="polite">
              <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-[#F0D4D8] bg-white px-4 py-3 text-xs font-bold text-[#C41E3A] shadow-2xs max-w-md mx-auto">
                <span className="w-4 h-4 border-2 border-[#C41E3A] border-t-transparent rounded-full animate-spin shrink-0" />
                <span>جارٍ تحميل أقسام الهدايا...</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div key={`cat-page-skel-${idx}`} className="bg-white rounded-3xl p-6 border border-[#F0D4D8] flex flex-col items-center gap-3 shadow-xs">
                    <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full skeleton" />
                    <div className="h-4 w-32 rounded-full skeleton" />
                    <div className="h-3 w-44 rounded-full skeleton" />
                  </div>
                ))}
              </div>
            </div>
          ) : loadError && visible.length === 0 ? (
            <div className="text-center py-14 rounded-3xl border border-dashed border-[#F0D4D8] bg-white shadow-xs p-8">
              <WifiOff className="w-10 h-10 text-[#C41E3A] mx-auto mb-3" />
              <p className="text-base font-black text-[#2D1215] m-0 mb-1.5">تعذر تحميل الأقسام حالياً</p>
              <p className="text-xs text-[#7A4A50] m-0 mb-5">قد يكون اتصال الإنترنت ضعيفاً أو منقطعاً.</p>
              {onRetry && (
                <button type="button" onClick={onRetry} className="btn-primary inline-flex items-center gap-2">
                  <RefreshCw className="w-4 h-4" />
                  <span>إعادة المحاولة</span>
                </button>
              )}
            </div>
          ) : visible.length === 0 ? (
            <div className="text-center py-16 rounded-3xl border border-dashed border-[#F0D4D8] bg-white shadow-xs">
              <Gift className="w-10 h-10 text-[#C41E3A] mx-auto mb-3" />
              <p className="text-sm font-bold text-[#2D1215] m-0 mb-1">لا توجد أقسام منشورة حالياً</p>
              <p className="text-xs text-[#7A4A50] m-0">يمكنك إضافة الأقسام من لوحة التحكم.</p>
            </div>
          ) : (
            <div className={
              visible.length === 1
                ? 'grid grid-cols-1 max-w-md mx-auto gap-6'
                : visible.length === 2
                  ? 'grid grid-cols-1 sm:grid-cols-2 max-w-3xl mx-auto gap-6'
                  : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6'
            }>
              {visible.map((cat, i) => {
                const children = childrenOf(cat.id)
                return <div key={cat.id} className="flex flex-col items-center">
                <Link
                  to={`/products?category=${cat.id}`}
                  className="group relative bg-white rounded-3xl p-6 border border-[#F0D4D8] hover:border-[#C41E3A]/40 card-hover flex flex-col items-center text-center no-underline shadow-xs hover:shadow-lg transition-all"
                >
                  <span className="absolute top-4 right-4 z-10 w-8 h-8 rounded-xl bg-[#FFF8F5] border border-[#F0D4D8] text-[#C41E3A] font-bold text-xs flex items-center justify-center shadow-xs">
                    {String(i + 1).padStart(2, '0')}
                  </span>

                  <div className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-full p-1 bg-gradient-to-tr from-[#F0D4D8] via-[#D4AF37]/40 to-[#C41E3A]/30 group-hover:from-[#C41E3A] group-hover:via-[#E8405A] group-hover:to-[#D4AF37] transition-all duration-300 shadow-sm mb-4">
                    <div className="w-full h-full rounded-full bg-white overflow-hidden border-2 border-white flex items-center justify-center">
                      <img
                        src={cat.imageUrl || CATEGORY_PLACEHOLDER}
                        alt={cat.name}
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                        loading="lazy"
                      />
                    </div>
                    {isWithinNewDays(cat.createdAt, newCategoryDays) && (
                      <span className="absolute -top-1 left-1/2 -translate-x-1/2 z-10 inline-flex items-center gap-1 rounded-full bg-gradient-to-l from-[#FFF8F5] to-[#FFF0F3] text-[#C41E3A] border border-[#D4AF37]/75 px-2.5 py-0.5 text-[10px] font-black tracking-wide shadow-sm pointer-events-none whitespace-nowrap">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#C41E3A]" />
                        <span>NEW</span>
                      </span>
                    )}
                  </div>

                  <h2 className="text-lg sm:text-xl font-black text-[#2D1215] m-0 mb-2 group-hover:text-[#C41E3A] transition-colors">
                    {cat.name}
                  </h2>

                  <p className="text-xs text-[#7A4A50] leading-relaxed m-0 mb-5 line-clamp-2 font-medium flex-1">
                    {cat.description || 'باقة وتنسيق مميز من متجر البورنو للهدايا والتغليف.'}
                  </p>

                  <div className="w-full pt-3.5 border-t border-[#F0D4D8] flex items-center justify-between text-xs font-bold text-[#C41E3A]">
                    <span>استكشف القسم</span>
                    <span className="w-7 h-7 rounded-xl bg-[#FFF0F3] border border-[#F0D4D8] group-hover:bg-[#C41E3A] group-hover:border-[#C41E3A] group-hover:text-white flex items-center justify-center transition-colors">
                      <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
                    </span>
                  </div>
                </Link>
                {children.length > 0 && <div className="flex flex-wrap justify-center gap-2 mt-3 max-w-sm">
                  {children.map(child => <Link key={child.id} to={`/products?category=${child.id}`} className="rounded-full border border-[#F0D4D8] bg-white px-3 py-1.5 text-[11px] font-bold text-[#7A4A50] hover:border-[#C41E3A] hover:text-[#C41E3A] no-underline transition-colors">{child.name}</Link>)}
                </div>}
                </div>
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  )
}

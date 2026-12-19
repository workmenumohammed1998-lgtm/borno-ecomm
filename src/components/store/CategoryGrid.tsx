import { Link } from 'react-router-dom'
import { ArrowLeft, LayoutGrid, Sparkles, Gift } from 'lucide-react'
import type { Category } from '../../types'
import { CATEGORY_PLACEHOLDER } from '../../utils/placeholder'
import { getCategoryNameSizeClass, isWithinNewDays } from '../../utils/catalog'

interface Props {
  categories: Category[]
  newCategoryDays?: number
}

export default function CategoryGrid({ categories, newCategoryDays = 14 }: Props) {
  const visible = [...categories].filter(c => c.isVisible && !c.parentId).sort((a, b) => a.order - b.order)
  const childrenOf = (parentId: string) => categories.filter(c => c.isVisible && c.parentId === parentId).sort((a, b) => a.order - b.order)

  return (
    <section className="relative py-12 lg:py-18 overflow-hidden" id="categories">

      <div className="container relative">
        {/* Heading */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 lg:mb-10">
          <div>
            <div className="eyebrow">
              <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>خيارات متنوعة</span>
            </div>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-[#2D1215] mt-2 mb-2 tracking-tight">
              أقسام <span className="text-gradient">الهدايا والتغليف</span>
            </h2>
            <p className="text-xs sm:text-sm text-[#7A4A50] m-0 max-w-xl font-medium">
              اختر القسم المناسب لمناسبتك وتصفح الباقات والبوكسات المصممة بعناية لتلائم كل لحظة سعيدة.
            </p>
          </div>

          <Link
            to="/categories"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C41E3A] hover:text-[#A01729] no-underline pb-1 border-b border-[#C41E3A]/30 hover:border-[#C41E3A] transition-colors group shrink-0"
          >
            <span>استعراض كافة الأقسام</span>
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          </Link>
        </div>

        {/* Categories */}
        {visible.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#F0D4D8] bg-white p-10 text-center shadow-xs">
            <Gift className="w-10 h-10 text-[#C41E3A] mx-auto mb-3" />
            <p className="text-sm font-bold text-[#2D1215] m-0 mb-1">أقسام الهدايا قادمة قريباً</p>
            <p className="text-xs text-[#7A4A50] m-0">يمكنك إضافة الأقسام والبوكسات من لوحة التحكم.</p>
          </div>
        ) : (
          <div className="flex flex-wrap items-start justify-center gap-5 sm:gap-7 lg:gap-9">
            {visible.map((cat, i) => {
              const children = childrenOf(cat.id)
              return <div key={cat.id} className="flex flex-col items-center w-28 sm:w-32 lg:w-36">
              <Link
                to={`/products?category=${cat.id}`}
                data-reveal
                data-delay={String((i % 4) + 1)}
                className="group flex flex-col items-center text-center w-full no-underline"
              >
                <div className="relative w-28 h-28 sm:w-32 sm:h-32 lg:w-36 lg:h-36 rounded-full p-1 bg-gradient-to-tr from-[#F0D4D8] via-[#D4AF37]/40 to-[#C41E3A]/30 group-hover:from-[#C41E3A] group-hover:via-[#E8405A] group-hover:to-[#D4AF37] transition-all duration-300 shadow-sm group-hover:shadow-[0_10px_25px_-8px_rgba(196,30,58,0.35)] group-hover:-translate-y-1">
                  <div className="w-full h-full rounded-full bg-white overflow-hidden border-2 border-white flex items-center justify-center">
                    <img
                      src={cat.imageUrl || CATEGORY_PLACEHOLDER}
                      alt={cat.name}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                    />
                  </div>
                  {isWithinNewDays(cat.createdAt, newCategoryDays) && (
                    <span className="absolute -top-1 left-1/2 -translate-x-1/2 z-10 inline-flex items-center gap-1 rounded-full bg-gradient-to-l from-[#FFF8F5] to-[#FFF0F3] text-[#C41E3A] border border-[#D4AF37]/75 px-2.5 py-0.5 text-[10px] font-black tracking-wide shadow-sm pointer-events-none whitespace-nowrap">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#C41E3A]" />
                      <span>NEW</span>
                    </span>
                  )}
                </div>

                <h3 className={`${getCategoryNameSizeClass(cat.name, 'grid')} font-black text-[#2D1215] m-0 mt-3 leading-snug break-words w-full group-hover:text-[#C41E3A] transition-colors`}>
                  {cat.name}
                </h3>

                {cat.description && (
                  <p className="text-[10px] sm:text-[11px] text-[#7A4A50] m-0 mt-1 line-clamp-1 max-w-full">
                    {cat.description}
                  </p>
                )}
              </Link>
              {children.length > 0 && <div className="flex flex-wrap justify-center gap-1.5 mt-2 w-[180%]">
                {children.map(child => <Link key={child.id} to={`/products?category=${child.id}`} className="rounded-full border border-[#F0D4D8] bg-white px-2 py-1 text-[10px] font-bold text-[#7A4A50] hover:border-[#C41E3A] hover:text-[#C41E3A] no-underline transition-colors">{child.name}</Link>)}
              </div>}
            </div>
            })}
          </div>
        )}
      </div>
    </section>
  )
}

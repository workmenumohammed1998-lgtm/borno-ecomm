import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Sparkles, Tag, ArrowLeft, Clock } from 'lucide-react'
import type { Promotion } from '../../types'
import { getOfferRemainingLabel, isPromotionActive, formatShortDate } from '../../utils/commerce'

interface Props {
  promotions?: Promotion[]
}

const AUTO_SLIDE_INTERVAL_MS = 5500

export default function MobileStoreHero({ promotions = [] }: Props) {
  const activePromotions = promotions.filter(isPromotionActive)

  // Slide 0 is always the store identity card; active promotions follow as slides 1..N
  const totalSlides = 1 + activePromotions.length
  const [activeIndex, setActiveIndex] = useState(0)
  const touchStartX = useRef<number | null>(null)

  useEffect(() => {
    if (activeIndex >= totalSlides) {
      setActiveIndex(0)
    }
  }, [activeIndex, totalSlides])

  useEffect(() => {
    if (totalSlides <= 1) return
    const timer = window.setInterval(() => {
      setActiveIndex(prev => (prev + 1) % totalSlides)
    }, AUTO_SLIDE_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [totalSlides])

  function handleTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0]?.clientX ?? null
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (totalSlides <= 1 || touchStartX.current === null) return
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current
    const diff = endX - touchStartX.current
    if (Math.abs(diff) > 36) {
      // RTL: swiping right advances to next, swiping left goes to previous
      setActiveIndex(prev => (diff > 0 ? (prev + 1) % totalSlides : (prev - 1 + totalSlides) % totalSlides))
    }
    touchStartX.current = null
  }

  return (
    <section className="md:hidden pt-3 pb-2" aria-label="هوية المتجر والعروض">
      <div className="container">
        <div
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="relative h-[184px] rounded-3xl overflow-hidden border border-[#F0D4D8] shadow-[0_14px_34px_-16px_rgba(196,30,58,0.35)] bg-[#2D1215]"
        >
          {/* Slide 0: Static Store Identity Card */}
          <div
            className={`absolute inset-0 bg-gradient-to-br from-[#2D1215] via-[#7E1225] to-[#C41E3A] p-5 flex items-center justify-center transition-all duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              activeIndex === 0 ? 'opacity-100 scale-100 z-10' : 'opacity-0 scale-[1.02] z-0 pointer-events-none'
            }`}
          >
            {/* Gifts, wrapping & toys pattern overlay */}
            <div className="absolute inset-0 gift-pattern-dark pointer-events-none" />
            {/* Subtle decorative glows */}
            <div className="absolute -top-12 -left-12 w-36 h-36 rounded-full bg-[#D4AF37]/20 blur-2xl pointer-events-none" />
            <div className="absolute -bottom-14 -right-10 w-40 h-40 rounded-full bg-[#E8405A]/25 blur-2xl pointer-events-none" />

            <span className="absolute top-3 right-4 z-10 inline-flex items-center gap-1.5 rounded-full bg-[#2D1215]/25 border border-[#F5D98A]/35 px-2.5 py-1 text-[9px] font-bold text-amber-100 shadow-sm backdrop-blur-sm whitespace-nowrap">
              <Sparkles className="w-2.5 h-2.5 text-[#D4AF37]" />
              <span>تغليف فاخر • توصيل سريع</span>
            </span>

            <div className="relative z-10 flex items-center justify-center gap-4 min-w-0 pt-4 text-right">
              <div className="relative w-[72px] h-[72px] rounded-[1.35rem] overflow-hidden border-2 border-[#F5D98A] bg-white p-1.5 shadow-[0_8px_22px_-8px_rgba(0,0,0,0.7)] shrink-0">
                <div className="absolute inset-1 rounded-[0.95rem] border border-[#D4AF37]/35 pointer-events-none" />
                <img
                  src="/borno-logo.jpg"
                  alt="البورنو للهدايا والتغليف"
                  className="w-full h-full object-contain"
                />
              </div>

              <div className="min-w-0">
                <h1 className="text-[27px] font-black text-white m-0 tracking-tight leading-none">
                  البورنو
                </h1>
                <p className="text-[11px] text-rose-100/90 font-semibold m-0 mt-2">
                  للهدايا والتغليف الفاخر
                </p>
                <div className="flex items-center gap-1.5 mt-2 text-[9px] font-bold text-amber-100/85">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#F5D98A]" />
                  <span>تفاصيل تصنع الذكريات</span>
                </div>
              </div>
            </div>
          </div>

          {/* Slides 1..N: Active Promotion Cards */}
          {activePromotions.map((promo, idx) => {
            const slideIdx = idx + 1
            const isActive = activeIndex === slideIdx
            const remainingLabel = getOfferRemainingLabel(promo.endDate)
            const inner = (
              <div className="relative w-full h-full">
                <img
                  src={promo.imageUrl}
                  alt={promo.title}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#2D1215]/90 via-[#2D1215]/30 to-transparent" />
                <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-white/90 text-[#C41E3A] shadow-xs">
                    <Tag className="w-3 h-3" />
                    <span>عرض خاص</span>
                  </span>
                  {remainingLabel && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-[#C41E3A]/95 text-white shadow-xs">
                      <Clock className="w-3 h-3 text-amber-200" />
                      <span>{remainingLabel}</span>
                    </span>
                  )}
                </div>
                <div className="absolute inset-x-0 bottom-0 p-4 pb-7 flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-base font-black text-white m-0 line-clamp-1">
                      {promo.title}
                    </h2>
                    <p className="text-[10px] text-white/80 font-semibold m-0 mt-0.5">
                      ينتهي في: {formatShortDate(promo.endDate)}
                    </p>
                  </div>
                  {promo.targetLink && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-300 shrink-0">
                      <span>تصفح</span>
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>
              </div>
            )

            const wrapperClass = `absolute inset-0 transition-all duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isActive ? 'opacity-100 scale-100 z-10' : 'opacity-0 scale-[1.02] z-0 pointer-events-none'
            }`

            if (promo.targetLink) {
              const isExternal = promo.targetLink.startsWith('http')
              return isExternal ? (
                <a
                  key={promo.id}
                  href={promo.targetLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${wrapperClass} block no-underline`}
                >
                  {inner}
                </a>
              ) : (
                <Link key={promo.id} to={promo.targetLink} className={`${wrapperClass} block no-underline`}>
                  {inner}
                </Link>
              )
            }

            return (
              <div key={promo.id} className={wrapperClass}>
                {inner}
              </div>
            )
          })}

          {/* Pagination dots when promotions exist */}
          {totalSlides > 1 && (
            <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 bg-black/25 backdrop-blur-xs px-2.5 py-1 rounded-full">
              {Array.from({ length: totalSlides }).map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setActiveIndex(i)}
                  aria-label={`الشريحة ${i + 1}`}
                  className={`h-1.5 rounded-full transition-all duration-500 ease-out cursor-pointer ${
                    i === activeIndex ? 'w-5 bg-white' : 'w-1.5 bg-white/50'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

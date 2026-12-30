import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, MessageSquarePlus, MessageSquareQuote, Quote } from 'lucide-react'
import type { CustomerReview } from '../../types'
import ReviewModal, { StarRatingDisplay } from './ReviewModal'

interface Props {
  reviews?: CustomerReview[]
}

const ACCENTS = [
  'from-[#C41E3A] to-[#A01729]',
  'from-[#D4AF37] to-[#B38F24]',
  'from-[#E8405A] to-[#C41E3A]',
]

const AUTO_SLIDE_MS = 4000
const DESKTOP_REVIEWS_PER_PAGE = 3

export default function Testimonials({ reviews = [] }: Props) {
  const visibleReviews = reviews.filter(r => r.isVisible)
  const [modalOpen, setModalOpen] = useState(false)
  const [mobileIdx, setMobileIdx] = useState(0)
  const [desktopPage, setDesktopPage] = useState(0)
  const touchStartX = useRef<number | null>(null)

  const desktopPageCount = Math.max(1, Math.ceil(visibleReviews.length / DESKTOP_REVIEWS_PER_PAGE))

  useEffect(() => {
    if (mobileIdx >= visibleReviews.length) {
      setMobileIdx(0)
    }
  }, [mobileIdx, visibleReviews.length])

  useEffect(() => {
    if (desktopPage >= desktopPageCount) setDesktopPage(0)
  }, [desktopPage, desktopPageCount])

  useEffect(() => {
    if (visibleReviews.length <= 1) return
    const timer = window.setInterval(() => {
      setMobileIdx(prev => (prev + 1) % visibleReviews.length)
    }, AUTO_SLIDE_MS)
    return () => window.clearInterval(timer)
  }, [visibleReviews.length])

  useEffect(() => {
    if (desktopPageCount <= 1) return
    const timer = window.setInterval(() => {
      setDesktopPage(prev => (prev + 1) % desktopPageCount)
    }, AUTO_SLIDE_MS + 1000)
    return () => window.clearInterval(timer)
  }, [desktopPageCount])

  function handleTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0]?.clientX ?? null
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (visibleReviews.length <= 1 || touchStartX.current === null) return
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current
    const diff = endX - touchStartX.current
    if (Math.abs(diff) > 36) {
      setMobileIdx(prev =>
        diff > 0
          ? (prev + 1) % visibleReviews.length
          : (prev - 1 + visibleReviews.length) % visibleReviews.length,
      )
    }
    touchStartX.current = null
  }

  return (
    <section className="relative py-10 md:py-14 lg:py-20 overflow-hidden" id="reviews">
      <div className="container relative">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6 md:mb-10 lg:mb-12">
          <div className="max-w-2xl">
            <div className="eyebrow">
              <MessageSquareQuote className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>لحظات من الفرح</span>
            </div>
            <h2 className="text-xl sm:text-3xl lg:text-4xl font-black text-[#2D1215] mt-2 mb-1.5 tracking-tight">
              ماذا يقول <span className="text-gradient">عملاء البورنو</span>؟
            </h2>
            <p className="text-xs sm:text-sm text-[#7A4A50] leading-relaxed m-0 font-medium">
              تجارب حقيقية لزبائننا مع الهدايا والتغليف والتوصيل.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#C41E3A] hover:bg-[#A01729] text-white shadow-md hover:shadow-lg border border-transparent text-xs sm:text-sm font-bold transition-all cursor-pointer shrink-0 self-start md:self-auto active:scale-[0.98]"
          >
            <MessageSquarePlus className="w-4 h-4" />
            <span>شاركنا رأيك وتقييمك</span>
          </button>
        </div>

        {visibleReviews.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#F0D4D8] bg-[#FFF8F5]/70 px-5 py-7 sm:px-8 sm:py-8 text-center flex flex-col items-center gap-3.5">
            <p className="text-sm font-bold leading-relaxed text-[#2D1215] m-0 max-w-xl">كن أول من يشاركنا رأيه وتجربته مع متجر البورنو</p>
            <p className="text-xs leading-relaxed text-[#7A4A50] m-0 max-w-lg">رأيك يسعدنا ويساعد الآخرين في اختيار هديتهم القادمة.</p>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 mt-1 rounded-2xl bg-[#C41E3A] hover:bg-[#A01729] text-white text-xs font-bold transition-colors cursor-pointer"
            >
              <MessageSquarePlus className="w-4 h-4" />
              <span>أضف تقييمك الآن</span>
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Carousel — keeps reviews in one row instead of stacking every review. */}
            <div className="hidden md:block relative">
              <div key={desktopPage} className="grid grid-cols-3 gap-5 min-h-[280px] reviews-page-enter">
              {visibleReviews.slice(
                desktopPage * DESKTOP_REVIEWS_PER_PAGE,
                (desktopPage + 1) * DESKTOP_REVIEWS_PER_PAGE,
              ).map((review, pageIndex) => {
                const index = desktopPage * DESKTOP_REVIEWS_PER_PAGE + pageIndex
                const accent = ACCENTS[index % ACCENTS.length]
                const initials = review.customerName.trim().charAt(0) || 'ع'
                return (
                  <article
                    key={review.id}
                    className="group relative h-[280px] rounded-3xl border border-[#F0D4D8] bg-[#FFF8F5] p-5 overflow-hidden hover:border-[#C41E3A]/40 hover:bg-white hover:shadow-lg transition-all duration-300 flex flex-col"
                  >
                    <div className={`absolute top-0 right-0 left-0 h-1 bg-gradient-to-l ${accent}`} />
                    <Quote className="w-7 h-7 text-[#C41E3A]/25 mb-3" />

                    <div className="flex items-center justify-between gap-2 mb-3">
                      <StarRatingDisplay rating={review.rating} />
                      <span className="text-[11px] font-mono font-black text-[#C41E3A] bg-white px-2 py-0.5 rounded-full border border-[#F0D4D8]" dir="ltr">
                        {review.rating}
                      </span>
                    </div>

                    <p className="text-xs sm:text-[13px] text-[#2D1215] leading-relaxed m-0 mb-6 font-medium flex-1">
                      “{review.comment}”
                    </p>

                    <div className="flex items-center gap-3 pt-4 border-t border-[#F0D4D8]">
                      <div className={`w-10 h-10 rounded-2xl bg-gradient-to-br ${accent} text-white font-black text-sm flex items-center justify-center shrink-0 shadow-xs`}>
                        {initials}
                      </div>
                      <div>
                        <p className="text-xs font-bold text-[#2D1215] m-0">{review.customerName}</p>
                        <p className="text-[10px] text-[#7A4A50] m-0 mt-0.5 font-medium">
                          {review.city ? `${review.city} — فلسطين` : 'عميل متجر البورنو'}
                        </p>
                      </div>
                    </div>
                  </article>
                )
              })}
              </div>

              {desktopPageCount > 1 && (
                <div className="flex items-center justify-between mt-5 px-1">
                  <div className="flex items-center gap-1.5">
                    {Array.from({ length: desktopPageCount }).map((_, page) => (
                      <button
                        key={page}
                        type="button"
                        onClick={() => setDesktopPage(page)}
                        aria-label={`عرض مجموعة الآراء ${page + 1}`}
                        className={`h-1.5 rounded-full transition-all cursor-pointer ${
                          page === desktopPage ? 'w-6 bg-[#C41E3A]' : 'w-1.5 bg-[#C41E3A]/25 hover:bg-[#C41E3A]/50'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDesktopPage(prev => (prev - 1 + desktopPageCount) % desktopPageCount)}
                      className="w-9 h-9 rounded-full bg-white border border-[#F0D4D8] text-[#7A4A50] hover:border-[#C41E3A] hover:text-[#C41E3A] flex items-center justify-center cursor-pointer transition-colors"
                      aria-label="الآراء السابقة"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDesktopPage(prev => (prev + 1) % desktopPageCount)}
                      className="w-9 h-9 rounded-full bg-white border border-[#F0D4D8] text-[#7A4A50] hover:border-[#C41E3A] hover:text-[#C41E3A] flex items-center justify-center cursor-pointer transition-colors"
                      aria-label="الآراء التالية"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Mobile Carousel (same UX as Promotions) */}
            <div className="md:hidden">
              <div
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
                className="relative overflow-hidden rounded-3xl border border-[#F0D4D8] bg-[#FFF8F5] shadow-xs"
              >
                <div className="relative h-[220px] sm:h-[230px]">
                  {visibleReviews.map((review, index) => {
                    const isActive = index === mobileIdx
                    const accent = ACCENTS[index % ACCENTS.length]
                    const initials = review.customerName.trim().charAt(0) || 'ع'
                    return (
                      <article
                        key={review.id}
                        className={`h-full p-5 pb-10 flex flex-col justify-between transition-opacity duration-700 ease-in-out ${
                          isActive ? 'relative opacity-100 z-10' : 'absolute inset-0 opacity-0 z-0 pointer-events-none'
                        }`}
                      >
                        <div className={`absolute top-0 right-0 left-0 h-1 bg-gradient-to-l ${accent}`} />
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-2.5">
                            <StarRatingDisplay rating={review.rating} />
                            <span className="text-[11px] font-mono font-black text-[#C41E3A] bg-white px-2 py-0.5 rounded-full border border-[#F0D4D8]" dir="ltr">
                              {review.rating} / 5
                            </span>
                          </div>
                          <p className="text-xs text-[#2D1215] leading-relaxed m-0 mb-4 font-medium line-clamp-4">
                            “{review.comment}”
                          </p>
                        </div>

                        <div className="flex items-center gap-2.5 pt-3 border-t border-[#F0D4D8]">
                          <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${accent} text-white font-black text-xs flex items-center justify-center shrink-0`}>
                            {initials}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#2D1215] m-0 truncate">{review.customerName}</p>
                            <p className="text-[10px] text-[#7A4A50] m-0 font-medium truncate">
                              {review.city ? `${review.city} — فلسطين` : 'عميل متجر البورنو'}
                            </p>
                          </div>
                        </div>
                      </article>
                    )
                  })}
                </div>

                {visibleReviews.length > 1 && (
                  <div className="absolute bottom-3 inset-x-4 z-20 flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      {visibleReviews.map((r, i) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => setMobileIdx(i)}
                          aria-label={`عرض تقييم ${i + 1}`}
                          className={`h-1.5 rounded-full transition-all cursor-pointer ${
                            i === mobileIdx ? 'w-5 bg-[#C41E3A]' : 'w-1.5 bg-[#C41E3A]/25'
                          }`}
                        />
                      ))}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setMobileIdx(prev => (prev - 1 + visibleReviews.length) % visibleReviews.length)}
                        className="w-6 h-6 rounded-full bg-white border border-[#F0D4D8] text-[#7A4A50] flex items-center justify-center cursor-pointer"
                        aria-label="السابق"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setMobileIdx(prev => (prev + 1) % visibleReviews.length)}
                        className="w-6 h-6 rounded-full bg-white border border-[#F0D4D8] text-[#7A4A50] flex items-center justify-center cursor-pointer"
                        aria-label="التالي"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {modalOpen && <ReviewModal onClose={() => setModalOpen(false)} />}
    </section>
  )
}

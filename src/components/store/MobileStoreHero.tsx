import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Sparkles, Tag, ArrowLeft, Clock, ChevronLeft, Snowflake, Volume2, VolumeX } from 'lucide-react'
import type { Promotion } from '../../types'
import { getOfferRemainingLabel, isPromotionActive, formatShortDate } from '../../utils/commerce'

interface Props {
  promotions?: Promotion[]
  newYearThemeEnabled?: boolean
}

const AUTO_SLIDE_INTERVAL_MS = 8500

export default function MobileStoreHero({ promotions = [], newYearThemeEnabled = false }: Props) {
  const activePromotions = promotions.filter(isPromotionActive)

  // Slide 0 is always the store identity card; active promotions follow as slides 1..N
  const totalSlides = 1 + activePromotions.length
  const [activeIndex, setActiveIndex] = useState(0)
  const [videoMuted, setVideoMuted] = useState(true)
  const touchStartX = useRef<number | null>(null)
  const heroRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (activeIndex >= totalSlides) {
      setActiveIndex(0)
    }
  }, [activeIndex, totalSlides])

  useEffect(() => {
    if (totalSlides <= 1 || (activeIndex > 0 && activePromotions[activeIndex - 1]?.mediaType === 'video')) return
    const timer = window.setInterval(() => {
      setActiveIndex(prev => (prev + 1) % totalSlides)
    }, AUTO_SLIDE_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [totalSlides, activeIndex])

  useEffect(() => {
    const hero = heroRef.current
    if (!hero) return
    const resetToBaseCard = () => {
      setActiveIndex(0)
      setVideoMuted(true)
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) resetToBaseCard()
    }, { threshold: 0.15 })
    observer.observe(hero)
    const onVisibilityChange = () => {
      if (document.visibilityState !== 'visible') resetToBaseCard()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [])

  function handleVideoEnded() {
    if (totalSlides > 1) setActiveIndex(prev => (prev + 1) % totalSlides)
  }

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
    <section ref={heroRef} className="md:hidden pt-3 pb-2" aria-label="هوية المتجر والعروض">
      <div className="container">
        <div
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="relative h-[220px] rounded-3xl overflow-hidden border border-[#F0D4D8] shadow-[0_14px_34px_-16px_rgba(196,30,58,0.38)] bg-[#2D1215]"
        >
          {/* Slide 0: Editorial Crimson Hero Card with Gift Pattern */}
          <div
            className={`absolute inset-0 bg-gradient-to-l from-[#2D1215] via-[#7E1225] to-[#C41E3A] px-5 py-4 ${totalSlides > 1 ? 'pb-7' : 'pb-4'} flex items-center justify-between gap-3 transition-all duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] ${activeIndex === 0 ? 'opacity-100 scale-100 z-10' : 'opacity-0 scale-[1.02] z-0 pointer-events-none'
              }`}
          >
            {/* Gifts, wrapping & toys pattern overlay */}
            <div className="absolute inset-0 gift-pattern-dark pointer-events-none" />
            {newYearThemeEnabled && (
              <div className="absolute inset-0 pointer-events-none overflow-hidden motion-reduce:hidden" aria-hidden="true">
                {[
                  { right: '10%', size: 12, dur: '6.2s', delay: '0s', gold: true },
                  { right: '26%', size: 10, dur: '7.4s', delay: '1.1s', gold: false },
                  { right: '45%', size: 13, dur: '6.8s', delay: '2.1s', gold: true },
                  { right: '68%', size: 10, dur: '7.8s', delay: '0.6s', gold: false },
                  { right: '85%', size: 12, dur: '6.4s', delay: '1.7s', gold: true },
                ].map((flake, idx) => (
                  <span
                    key={idx}
                    className={`seasonal-flake ${flake.gold ? 'text-[#F5D98A]/75' : 'text-white/65'}`}
                    style={{
                      right: flake.right,
                      ['--fall-duration' as string]: flake.dur,
                      ['--fall-delay' as string]: flake.delay,
                    }}
                  >
                    <Snowflake style={{ width: `${flake.size}px`, height: `${flake.size}px` }} strokeWidth={2} />
                  </span>
                ))}
              </div>
            )}
            {/* Subtle soft ambient glows */}
            <div className="absolute -top-12 -left-10 w-40 h-40 rounded-full bg-[#F5D98A]/18 blur-2xl pointer-events-none" />
            <div className="absolute -bottom-14 -right-10 w-40 h-40 rounded-full bg-[#E8405A]/20 blur-2xl pointer-events-none" />

            {/* Right Side: Headline + Subtitle + Single Pill CTA */}
            <div className="relative z-10 flex-1 min-w-0 text-right flex flex-col items-start">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#2D1215]/40 border border-[#F5D98A]/35 px-2.5 py-0.5 text-[9px] font-bold text-amber-100 backdrop-blur-xs mb-2">
                <Sparkles className="w-2.5 h-2.5 text-[#F5D98A] shrink-0" />
                <span>تغليف فاخر وتوصيل سريع</span>
              </span>

              <h1 className="text-[19px] font-black text-white m-0 leading-[1.25] tracking-tight">
                أجمل الهدايا ..
                <span className="block text-[#F5D98A]">بلمسة من الفخامة</span>
              </h1>

              <p className="text-[10.5px] text-rose-100/90 font-semibold m-0 mt-1 truncate max-w-full">
                بوكسات وتغليف فاخر لكل المناسبات
              </p>

              <Link
                to="/products"
                className="cta-attention mt-2.5 inline-flex items-center gap-1 rounded-full bg-white hover:bg-[#FFF8F5] text-[#C41E3A] px-4 py-1.5 text-[11px] font-black hover:scale-[1.03] active:scale-95 transition-transform no-underline"
              >
                <span>تسوّق الآن</span>
                <ChevronLeft className="w-3.5 h-3.5 stroke-[2.5] cta-arrow-nudge" />
              </Link>
            </div>

            {/* Left Side: Visual Brand Showcase */}
            <div className="relative z-10 shrink-0 flex items-center justify-center">
              <div className="w-24 h-24 rounded-[1.6rem] bg-gradient-to-br from-white via-[#FFF8F5] to-[#FFF0F3] p-2 border-2 border-[#F5D98A]/80 shadow-[0_14px_30px_-10px_rgba(0,0,0,0.55)] flex items-center justify-center">
                <img
                  src="/borno-logo.jpg"
                  alt="البورنو للهدايا والتغليف"
                  className="w-full h-full object-contain"
                />
              </div>
            </div>
          </div>

          {/* Slides 1..N: Active Promotion Cards */}
          {activePromotions.map((promo, idx) => {
            const slideIdx = idx + 1
            const isActive = activeIndex === slideIdx
            const remainingLabel = getOfferRemainingLabel(promo.endDate)
            const targetLink = promo.targetLink || '/products'
            const inner = (
              <div className="relative w-full h-full">
                {isActive && (promo.mediaType === 'video' ? (
                  <video
                    src={promo.imageUrl}
                    autoPlay
                    muted={videoMuted}
                    playsInline
                    onEnded={handleVideoEnded}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <img src={promo.imageUrl} alt={promo.title} loading="eager" decoding="async" fetchPriority="high" className="w-full h-full object-cover" />
                ))}
                {isActive && promo.mediaType === 'video' && (
                  <button
                    type="button"
                    aria-label={videoMuted ? 'تشغيل صوت الفيديو' : 'كتم صوت الفيديو'}
                    onClick={event => { event.preventDefault(); event.stopPropagation(); setVideoMuted(value => !value) }}
                    className="absolute top-3 left-3 z-20 w-9 h-9 rounded-full bg-black/55 text-white backdrop-blur-sm inline-flex items-center justify-center"
                  >
                    {videoMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#2D1215]/90 via-[#2D1215]/30 to-transparent" />
                <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-white/90 text-[#C41E3A] shadow-xs">
                    <Tag className="w-3 h-3" />
                    <span>عرض خاص</span>
                  </span>
                  {remainingLabel && (
                    <span className="absolute top-0 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-[#C41E3A]/95 text-white shadow-xs whitespace-nowrap">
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
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-300 shrink-0">
                    <span>انتقل للعرض</span>
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            )

            const wrapperClass = `absolute inset-0 transition-all duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] ${isActive ? 'opacity-100 scale-100 z-10' : 'opacity-0 scale-[1.02] z-0 pointer-events-none'
              }`

            if (targetLink) {
              const isExternal = targetLink.startsWith('http')
              return isExternal ? (
                <a
                  key={promo.id}
                  href={targetLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${wrapperClass} block no-underline`}
                >
                  {inner}
                </a>
              ) : (
                <Link key={promo.id} to={targetLink} className={`${wrapperClass} block no-underline`}>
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
                  className={`h-1.5 rounded-full transition-all duration-500 ease-out cursor-pointer ${i === activeIndex ? 'w-5 bg-white' : 'w-1.5 bg-white/50'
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

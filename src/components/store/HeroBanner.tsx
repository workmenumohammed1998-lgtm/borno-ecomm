import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  Gift,
  ShoppingBag,
  Snowflake,
  PartyPopper,
} from 'lucide-react'
import type { Product } from '../../types'

export default function HeroBanner({ products = [], newYearThemeEnabled = false }: { products?: Product[]; newYearThemeEnabled?: boolean }) {
  const heroImages = useMemo(() => {
    const uniqueImages = new Set<string>()
    products.forEach(product => {
      const imageUrl = product.images?.find(image => image.url)?.url
      if (imageUrl) uniqueImages.add(imageUrl)
    })
    return Array.from(uniqueImages)
  }, [products])
  const [heroImageLayers, setHeroImageLayers] = useState({ active: '', outgoing: '' })

  useEffect(() => {
    if (heroImages.length === 0) {
      setHeroImageLayers({ active: '', outgoing: '' })
      return
    }

    const pickNextImage = (current: string) => {
      if (heroImages.length === 1) return heroImages[0]
      const available = heroImages.filter(image => image !== current)
      return available[Math.floor(Math.random() * available.length)]
    }

    setHeroImageLayers(current => ({
      active: pickNextImage(current.active),
      outgoing: '',
    }))
    const timer = window.setInterval(() => {
      setHeroImageLayers(current => {
        const next = pickNextImage(current.active)
        window.setTimeout(() => {
          setHeroImageLayers(layers => layers.outgoing === current.active
            ? { ...layers, outgoing: '' }
            : layers
          )
        }, 1500)
        return { active: next, outgoing: current.active }
      })
    }, 10000)

    return () => window.clearInterval(timer)
  }, [heroImages])

  return (
    <section
      id="home"
      className="relative overflow-hidden"
    >
      {/* Decorative Atmosphere */}
      <div className="absolute inset-0 grid-bg opacity-40 pointer-events-none" />
      <div className="glow-orb w-[420px] h-[420px] bg-[#C41E3A]/10 -top-32 right-[5%]" />
      <div className="glow-orb w-[380px] h-[380px] bg-[#D4AF37]/15 bottom-[-140px] left-[5%]" />
      <div className="container relative z-10 py-10 sm:py-16 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">

          {/* Copy */}
          <div className="lg:col-span-7 text-center lg:text-right animate-fade-in">
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2 mb-5">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#FFF0F3] border border-[#F0D4D8] px-4 py-1.5 text-[#C41E3A] text-xs font-bold shadow-sm">
                <Gift className="w-4 h-4 text-[#D4AF37]" />
                <span>البورنو للهدايا والتغليف الفاخر</span>
              </div>
              {newYearThemeEnabled && (
                <div className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-l from-[#FFF8F5] to-[#FEF7E0] border border-[#D4AF37]/65 px-3.5 py-1.5 text-[#C41E3A] text-xs font-black shadow-sm">
                  <PartyPopper className="w-3.5 h-3.5 text-[#C41E3A]" />
                  <span>عام سعيد 2027</span>
                </div>
              )}
            </div>

            <h1 className="text-3xl leading-[1.25] sm:text-5xl lg:text-[54px] font-black text-[#2D1215] m-0 mb-5 tracking-tight">
              أجمل الهدايا
              <br className="hidden sm:block" />
              لأجمل  <span className="text-gradient">اللحظات والمناسبات</span>
            </h1>

            <p className="text-sm sm:text-base text-[#7A4A50] leading-8 max-w-xl mx-auto lg:mx-0 mb-8 font-medium">
              نصنع من هديتك ذكرى لا تُنسى! بوكسات وتغليف فندقي مبتكر، باقات ورد، هدايا تخرج وأعراس ومواليد، مع بطاقات تهنئة وتوصيل دقيق لكافة المناطق.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3.5 mb-8">
              <Link to="/products" className="btn-primary py-3.5 px-7 group text-sm shadow-md">
                <ShoppingBag className="w-4 h-4" />
                <span>تسوّق تشكيلة الهدايا</span>
                <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
              </Link>
              <Link to="/categories" className="btn-outline py-3.5 px-7 text-sm">
                <Gift className="w-4 h-4" />
                <span>استكشف باقات المناسبات</span>
              </Link>
            </div>

          </div>

          {/* Visual Showcase — one calm editorial card, matching the mobile hero direction */}
          <div className="lg:col-span-5 relative mx-auto w-full max-w-[540px] flex items-center justify-center">
            <div className="relative w-full aspect-[1.12] max-w-[520px]">

              {/* Wide editorial product card */}
              <div className="absolute inset-0 rounded-[2.75rem] bg-gradient-to-br from-[#2D1215] via-[#7E1225] to-[#C41E3A] border border-[#F0D4D8]/70 shadow-[0_26px_60px_-30px_rgba(45,18,21,0.55)] flex items-end justify-center text-center overflow-hidden">
                {heroImageLayers.outgoing && (
                  <img
                    key={`outgoing-${heroImageLayers.outgoing}`}
                    src={heroImageLayers.outgoing}
                    alt=""
                    className="hero-product-image hero-product-image-outgoing"
                    aria-hidden="true"
                  />
                )}
                {heroImageLayers.active && (
                  <img
                    key={`active-${heroImageLayers.active}`}
                    src={heroImageLayers.active}
                    alt=""
                    className="hero-product-image hero-product-image-incoming"
                    aria-hidden="true"
                  />
                )}
                {!heroImageLayers.active && <div className="absolute inset-0 gift-pattern-dark pointer-events-none" />}
                {newYearThemeEnabled && (
                  <div className="hero-card-snow motion-reduce:hidden" aria-hidden="true">
                    {[
                      { right: '10%', size: 12, dur: '8.5s', delay: '0s' },
                      { right: '27%', size: 9, dur: '10.5s', delay: '1.4s' },
                      { right: '46%', size: 11, dur: '9.5s', delay: '2.6s' },
                      { right: '66%', size: 8, dur: '11.5s', delay: '0.8s' },
                      { right: '84%', size: 10, dur: '9.8s', delay: '3.1s' },
                    ].map((flake, idx) => (
                      <span
                        key={idx}
                        className={`seasonal-flake ${idx % 2 === 0 ? 'text-[#D4AF37]' : 'text-[#C41E3A]'}`}
                        style={{
                          right: flake.right,
                          ['--fall-duration' as string]: flake.dur,
                          ['--fall-delay' as string]: flake.delay,
                        }}
                      >
                        <Snowflake style={{ width: `${flake.size}px`, height: `${flake.size}px` }} strokeWidth={1.6} />
                      </span>
                    ))}
                  </div>
                )}
                <Link
                  to="/products"
                  className="relative z-10 mb-6 inline-flex items-center gap-2 rounded-2xl bg-white hover:bg-[#FFF8F5] text-[#C41E3A] px-6 py-3 text-sm font-black shadow-[0_14px_28px_-12px_rgba(45,18,21,0.55)] active:scale-95 transition-colors no-underline"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>تسوّق الآن</span>
                  <ArrowLeft className="w-4 h-4" />
                </Link>
              </div>

            </div>
          </div>

        </div>
      </div>
    </section>
  )
}

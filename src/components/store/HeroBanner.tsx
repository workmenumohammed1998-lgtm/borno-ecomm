import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  Gift,
  Heart,
  Package,
  Sparkles,
  ShoppingBag,
  Truck,
  ShieldCheck,
  Snowflake,
  PartyPopper,
} from 'lucide-react'

export default function HeroBanner({ newYearThemeEnabled = false }: { newYearThemeEnabled?: boolean }) {
  return (
    <section
      id="home"
      className="relative overflow-hidden"
    >
      {/* Decorative Atmosphere */}
      <div className="absolute inset-0 grid-bg opacity-40 pointer-events-none" />
      <div className="glow-orb w-[420px] h-[420px] bg-[#C41E3A]/10 -top-32 right-[5%]" />
      <div className="glow-orb w-[380px] h-[380px] bg-[#D4AF37]/15 bottom-[-140px] left-[5%]" />
      {newYearThemeEnabled && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden motion-reduce:hidden" aria-hidden="true">
          {[
            { right: '7%', size: 15, dur: '7.5s', delay: '0s', gold: true },
            { right: '18%', size: 12, dur: '9s', delay: '1.2s', gold: false },
            { right: '32%', size: 14, dur: '6.8s', delay: '2.4s', gold: true },
            { right: '47%', size: 11, dur: '8.4s', delay: '0.7s', gold: false },
            { right: '63%', size: 15, dur: '7.2s', delay: '1.9s', gold: true },
            { right: '76%', size: 12, dur: '9.4s', delay: '3.1s', gold: false },
            { right: '89%', size: 14, dur: '6.5s', delay: '0.4s', gold: true },
          ].map((flake, idx) => (
            <span
              key={idx}
              className={`seasonal-flake ${flake.gold ? 'text-[#D4AF37]/65' : 'text-[#C41E3A]/30'}`}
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

      <div className="container relative z-10 py-10 sm:py-16 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">

          {/* Copy */}
          <div className="lg:col-span-7 text-center lg:text-right animate-fade-in">
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2 mb-5">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#FFF0F3] border border-[#F0D4D8] px-4 py-1.5 text-[#C41E3A] text-xs font-bold shadow-sm">
                <Sparkles className="w-4 h-4 text-[#D4AF37]" />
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

            {/* Quick trust metrics */}
            <div className="grid grid-cols-3 gap-2 sm:gap-3 max-w-lg mx-auto lg:mx-0">
              {[
                { icon: Package, label: 'تغليف فاخر ومبتكر', sub: 'أشرطة وبوكسات راقية' },
                { icon: Truck, label: 'توصيل لباب البيت', sub: 'سريع وعناية فائقة' },
                { icon: Heart, label: 'صُنعت بحب', sub: 'اهتمام بأدق التفاصيل' },
              ].map(item => {
                const Icon = item.icon
                return (
                  <div key={item.label} className="rounded-2xl border border-[#F0D4D8] bg-white/80 backdrop-blur-sm p-3 text-center lg:text-right shadow-sm">
                    <Icon className="w-5 h-5 text-[#C41E3A] mx-auto lg:mx-0 mb-1" />
                    <p className="text-xs font-black text-[#2D1215] m-0 leading-tight">{item.label}</p>
                    <p className="text-[10px] text-[#7A4A50] m-0 mt-0.5">{item.sub}</p>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Visual Showcase (Gift composition) */}
          <div className="lg:col-span-5 relative mx-auto w-full max-w-[420px] flex items-center justify-center">
            <div className="relative w-full aspect-square max-w-[360px] sm:max-w-[400px]">

              {/* Central crimson gift frame with pattern */}
              <div className="absolute inset-4 rounded-[2.5rem] bg-gradient-to-br from-[#2D1215] via-[#7E1225] to-[#C41E3A] border-2 border-[#F0D4D8]/60 shadow-2xl p-6 flex flex-col items-center justify-center text-center overflow-hidden">
                <div className="absolute inset-0 gift-pattern-dark pointer-events-none" />
                {newYearThemeEnabled && (
                  <span className="absolute top-4 right-5 z-10 inline-flex items-center gap-1 rounded-full bg-white/15 border border-[#F5D98A]/60 px-2.5 py-0.5 text-[10px] font-black text-[#FFE59A] backdrop-blur-xs">
                    <PartyPopper className="w-3 h-3 text-[#FFE59A]" />
                    <span>2027</span>
                  </span>
                )}

                <div className="relative z-10 w-24 h-24 sm:w-28 sm:h-28 rounded-3xl overflow-hidden border-2 border-[#F5D98A]/80 bg-white shadow-xl p-2 mb-4 hover:scale-105 transition-transform duration-300">
                  <img
                    src="/borno-logo.jpg"
                    alt="البورنو للهدايا والتغليف"
                    className="w-full h-full object-contain"
                  />
                </div>

                <h3 className="relative z-10 text-xl sm:text-2xl font-black text-white m-0 mb-1">
                  البورنو
                </h3>
                <p className="relative z-10 text-xs font-bold text-rose-100/90 m-0 mb-4">
                  للهدايا والتغليف الفاخر
                </p>

                <Link
                  to="/products"
                  className="cta-attention relative z-10 inline-flex items-center gap-2 rounded-2xl bg-white hover:bg-[#FFF8F5] text-[#C41E3A] px-5 py-2.5 text-xs font-black shadow-lg hover:scale-[1.03] active:scale-95 transition-transform no-underline group/cta"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>تسوّق الآن</span>
                  <ArrowLeft className="w-3.5 h-3.5 cta-arrow-nudge" />
                </Link>
              </div>

              {/* Floating Badge 1 - Top Left */}
              <div className="absolute -top-2 -left-2 sm:top-2 sm:-left-4 rounded-2xl border border-[#F0D4D8] bg-white/95 backdrop-blur-md px-3.5 py-2.5 shadow-lg animate-float-soft">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-[#FFF0F3] text-[#C41E3A] flex items-center justify-center">
                    <Gift className="w-4 h-4" />
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] font-black text-[#2D1215] m-0">بوكسات هدايا</p>
                    <p className="text-[9px] text-[#7A4A50] m-0">تنسيق مخصص</p>
                  </div>
                </div>
              </div>

              {/* Floating Badge 2 - Bottom Right */}
              <div className="absolute -bottom-2 -right-2 sm:bottom-2 sm:-right-4 rounded-2xl border border-[#F0D4D8] bg-white/95 backdrop-blur-md px-3.5 py-2.5 shadow-lg animate-float-soft" style={{ animationDelay: '1.2s' }}>
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-[#FFF0F3] text-[#C41E3A] flex items-center justify-center">
                    <Sparkles className="w-4 h-4 text-[#D4AF37]" />
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] font-black text-[#2D1215] m-0">أشرطة وبطاقات</p>
                    <p className="text-[9px] text-[#7A4A50] m-0">عباراتك الخاصة</p>
                  </div>
                </div>
              </div>

              {/* Floating Badge 3 - Top Right */}
              <div className="absolute top-1/2 -right-4 sm:-right-6 -translate-y-1/2 rounded-full border border-[#F0D4D8] bg-white/95 backdrop-blur-md px-3 py-1.5 shadow-md hidden sm:flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#2D9E5F]" />
                <span className="text-[10px] font-bold text-[#2D1215]">جودة وضمان التوصيل</span>
              </div>

            </div>
          </div>

        </div>
      </div>
    </section>
  )
}
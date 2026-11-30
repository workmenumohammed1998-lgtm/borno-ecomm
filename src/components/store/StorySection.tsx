import { Link } from 'react-router-dom'
import { ArrowLeft, Gift, Heart, ShieldCheck, Sparkles, Truck, Package, Check } from 'lucide-react'

const REASONS = [
  'تغليف فندقي مبتكر بأجود الخامات والأشرطة',
  'خيارات إهداء متعددة تناسب جميع الميزانيات والمناسبات',
  'تنسيق بطاقات إهداء مخصصة وكتابة رسائل المشاعر بحرفية',
  'توصيل سريع وآمن للباب مع الحفاظ التام على شكل الهدية',
]

export default function StorySection() {
  return (
    <section className="relative py-6 md:py-14 lg:py-20 overflow-hidden" id="story">
      <div className="container relative">
        {/* Compact Mobile View */}
        <div className="md:hidden rounded-3xl border border-[#F0D4D8] bg-white/95 p-4 shadow-sm">
          <div className="mb-3">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#C41E3A]">
              <Sparkles className="w-3 h-3 text-[#D4AF37]" />
              <span>قصتنا وهدفنا</span>
            </span>
            <h2 className="text-lg font-black text-[#2D1215] m-0 mt-0.5 leading-snug">
              لماذا يختار عملاؤنا <span className="text-gradient">البورنو للهدايا</span>؟
            </h2>
          </div>

          <ul className="space-y-2 list-none p-0 m-0 mb-4">
            {REASONS.map(reason => (
              <li key={reason} className="flex items-start gap-2.5 text-xs text-[#2D1215] font-bold leading-snug">
                <div className="w-5 h-5 rounded-full bg-[#FFF0F3] border border-[#F0D4D8] text-[#C41E3A] flex items-center justify-center shrink-0 mt-0.5">
                  <Check className="w-3 h-3 stroke-[3]" />
                </div>
                <span>{reason}</span>
              </li>
            ))}
          </ul>

          <Link to="/products" className="btn-primary w-full justify-center py-2.5 px-4 text-xs inline-flex items-center gap-2">
            <Gift className="w-3.5 h-3.5" />
            <span>تصفح الهدايا الجاهزة</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Desktop View */}
        <div className="hidden md:grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-14 items-center">

          {/* Visual Showcase */}
          <div className="relative order-2 lg:order-1">
            <div className="relative rounded-3xl overflow-hidden border border-[#F0D4D8] bg-white p-7 sm:p-10 min-h-[360px] flex items-center justify-center shadow-md">
              <div className="absolute inset-0 grid-bg opacity-30 pointer-events-none" />

              <div className="relative z-10 text-center">
                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl overflow-hidden mx-auto border-2 border-[#C41E3A]/20 bg-white p-2 shadow-lg mb-4">
                  <img src="/borno-logo.jpg" alt="البورنو للهدايا والتغليف" className="w-full h-full object-contain" />
                </div>
                <h3 className="text-2xl font-black text-[#C41E3A] m-0 mb-1">البورنو</h3>
                <p className="text-xs text-[#7A4A50] font-bold m-0">نشاركك أجمل الذكريات والمناسبات</p>
              </div>

              {/* Floating badges */}
              <div className="absolute top-5 right-5 rounded-2xl border border-[#F0D4D8] bg-[#FFF0F3] px-3.5 py-2 animate-float-soft shadow-sm">
                <div className="flex items-center gap-2">
                  <Heart className="w-4 h-4 text-[#C41E3A]" />
                  <span className="text-[11px] font-bold text-[#2D1215]">تنسيق بشغف</span>
                </div>
              </div>

              <div className="absolute bottom-5 left-5 rounded-2xl border border-[#F0D4D8] bg-[#FFF0F3] px-3.5 py-2 animate-float-soft shadow-sm" style={{ animationDelay: '1.4s' }}>
                <div className="flex items-center gap-2">
                  <Truck className="w-4 h-4 text-[#C41E3A]" />
                  <span className="text-[11px] font-bold text-[#2D1215]">توصيل للمُهدى إليه</span>
                </div>
              </div>
            </div>
          </div>

          {/* Copy */}
          <div className="order-1 lg:order-2">
            <div className="eyebrow">
              <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>قصتنا وهدفنا</span>
            </div>

            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-[#2D1215] mt-2 mb-4 tracking-tight">
              لماذا يختار عملاؤنا <span className="text-gradient">البورنو للهدايا</span>؟
            </h2>

            <p className="text-xs sm:text-sm text-[#7A4A50] leading-7 mb-6 font-medium">
              في متجر البورنو للهدايا والتغليف، نؤمن بأن قيمة الهدية تكمن في تفاصيل تقديمها والشعور الذي تتركه في قلب متلقيها. لذلك نحرص على تقديم تجربة إهداء فريدة تجمع بين الجمال، الأناقة، وسرعة التوصيل.
            </p>

            <ul className="space-y-3 list-none p-0 m-0 mb-8">
              {REASONS.map(reason => (
                <li key={reason} className="flex items-center gap-3 text-xs sm:text-sm text-[#2D1215] font-bold">
                  <div className="w-6 h-6 rounded-full bg-[#FFF0F3] border border-[#F0D4D8] text-[#C41E3A] flex items-center justify-center shrink-0">
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </div>
                  <span>{reason}</span>
                </li>
              ))}
            </ul>

            <Link to="/products" className="btn-primary py-3 px-6 text-xs sm:text-sm inline-flex items-center gap-2">
              <Gift className="w-4 h-4" />
              <span>تصفح الهدايا الجاهزة</span>
              <ArrowLeft className="w-4 h-4" />
            </Link>
          </div>

        </div>
      </div>
    </section>
  )
}
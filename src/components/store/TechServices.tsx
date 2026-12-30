import {
  ArrowLeft,
  Boxes,
  CheckCircle2,
  Gift,
  Heart,
  MessageCircle,
  Package,
  PartyPopper,
  PenLine,
} from 'lucide-react'
import type { SiteSettings } from '../../types'
import { BRAND } from '../../utils/brand'

interface Props {
  settings?: SiteSettings
}

const SERVICES = [
  {
    icon: Gift,
    title: 'تنسيق وتغليف الهدايا الفاخر',
    desc: 'أفكار تغليف مبتكرة بعلب هدايا فاخرة، أشرطة حريرية، وإكسسوارات إهداء حصرية تناسب ذوقك.',
    points: ['بوكسات هدايا خشبية وكرتونية', 'أشرطة حريرية مخصصة', 'إكسسوارات زهور مجففة'],
  },
  {
    icon: PartyPopper,
    title: 'تجهيز هدايا المناسبات والأعراس',
    desc: 'تنسيق كامل لهدايا التخرج، توزيعات الأعراس والمواليد، وهدايا الشركات والمؤسسات بكميات مخصصة.',
    points: ['توزيعات مواليد وأعراس', 'باقات وبوكسات التخرج', 'هدايا الشركات VIP'],
  },
  {
    icon: Heart,
    title: 'بطاقات إهداء بكلماتك الخاصة',
    desc: 'طباعة وتصميم بطاقات إهداء ورسائل تهنئة بخطوط أنيقة ولمسات مذهبة تزيد الهدية جمالاً.',
    points: ['طباعة رسائل خاصة', 'تصاميم مذهبة فاخرة', 'أختام شمعية كلاسيكية'],
  },
  {
    icon: Package,
    title: 'توصيل هدايا مباشر للمُهدى إليه',
    desc: 'نوصّل الهدية لمن تحب بتغليفها الآمن مع رسالتك في الموعد والمكان المحدد بكل سرية ودقة.',
    points: ['توصيل مفاجئ للباب', 'عناية فائقة بالشحن', 'تأكيد التسليم المباشر'],
  },
]

export default function TechServices({ settings }: Props) {
  const whatsappNumber = settings?.whatsappNumber || settings?.phone || ''
  const whatsappDigits = whatsappNumber.replace(/[^0-9]/g, '')
  const whatsappHref = `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
    'مرحباً البورنو للهدايا والتغليف، أود الاستفسار عن خدمات التنسيق والتغليف المخصصة للهدايا.'
  )}`

  return (
    <section className="relative py-6 md:py-14 lg:py-20 overflow-hidden" id="packaging-services">
      <div className="container relative">

        {/* Compact Mobile Services View */}
        <div className="md:hidden mb-4">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#C41E3A]">
                <PenLine className="w-3 h-3 text-[#D4AF37]" />
                <span>لمسات خاصة وإتقان</span>
              </span>
              <h2 className="text-lg font-black text-[#2D1215] m-0 leading-tight">
                خدمات التغليف <span className="text-gradient">والتنسيق المخصص</span>
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {SERVICES.map(srv => {
              const Icon = srv.icon
              return (
                <div
                  key={srv.title}
                  className="rounded-2xl border border-[#F0D4D8] bg-white/95 p-3 shadow-xs flex flex-col gap-1.5"
                >
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#C41E3A] to-[#A01729] text-white flex items-center justify-center shadow-xs shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <h3 className="text-xs font-black text-[#2D1215] m-0 leading-snug">
                    {srv.title}
                  </h3>
                  <p className="text-[10px] text-[#7A4A50] leading-relaxed m-0 line-clamp-2 font-medium">
                    {srv.desc}
                  </p>
                </div>
              )
            })}
          </div>
        </div>

        {/* Section Heading & Service Cards (Desktop only) */}
        <div className="hidden md:block">
          <div className="text-center max-w-2xl mx-auto mb-10 lg:mb-12">
            <div className="eyebrow justify-center">
              <PenLine className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>لمسات خاصة وإتقان</span>
            </div>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-[#2D1215] mt-2 mb-3 tracking-tight">
              خدمات التغليف <span className="text-gradient">والتنسيق المخصص</span>
            </h2>
            <p className="text-xs sm:text-sm text-[#7A4A50] m-0 font-medium leading-relaxed">
              لأن الهدية تعبّر عن مشاعرك، نقدم لك خدمات تنسيق وتغليف متكاملة تجعل من هديتك لوحة فنية استثنائية.
            </p>
          </div>

          {/* Services Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-5 mb-10">
            {SERVICES.map((srv, idx) => {
              const Icon = srv.icon
              return (
                <div
                  key={srv.title}
                  data-reveal
                  data-delay={String(idx + 1)}
                  className="group relative rounded-3xl border border-[#F0D4D8] bg-[#FFF8F5] p-5 hover:border-[#C41E3A]/40 hover:bg-white hover:shadow-lg transition-all duration-300 flex flex-col"
                >
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#C41E3A] to-[#A01729] text-white flex items-center justify-center mb-4 shadow-sm group-hover:scale-105 transition-transform">
                    <Icon className="w-6 h-6" />
                  </div>

                  <h3 className="text-base font-bold text-[#2D1215] m-0 mb-2 leading-tight group-hover:text-[#C41E3A] transition-colors">
                    {srv.title}
                  </h3>

                  <p className="text-xs text-[#7A4A50] leading-relaxed m-0 mb-4 font-medium flex-1">
                    {srv.desc}
                  </p>

                  <ul className="space-y-1.5 list-none p-0 m-0 pt-3 border-t border-[#F0D4D8]">
                    {srv.points.map(pt => (
                      <li key={pt} className="flex items-center gap-2 text-[11px] text-[#2D1215] font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#2D9E5F] shrink-0" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )
            })}
          </div>
        </div>

        {/* WhatsApp Callout (Visible on both Mobile & Desktop) */}
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-l from-[#8E1126] via-[#C41E3A] to-[#A01729] p-5 sm:p-7 flex flex-col sm:flex-row items-center justify-between gap-5 text-center sm:text-right shadow-[0_18px_40px_-24px_rgba(196,30,58,0.75)]">
          <div className="absolute -top-16 -left-12 w-44 h-44 rounded-full border border-white/10 pointer-events-none" />
          <div className="absolute -bottom-24 right-1/3 w-56 h-56 rounded-full border border-[#F5D98A]/15 pointer-events-none" />

          <div className="relative z-10 flex flex-col sm:flex-row items-center sm:items-center gap-3.5">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/15 border border-white/20 text-white flex items-center justify-center shrink-0 shadow-inner">
              <MessageCircle className="w-6 h-6 sm:w-7 sm:h-7" />
            </div>
            <div>
            <span className="inline-flex items-center rounded-full bg-[#F5D98A]/20 px-2.5 py-1 text-[10px] font-black text-[#FFE59A] mb-2">
              تنسيق خاص حسب مناسبتك
            </span>
            <h4 className="text-base sm:text-lg font-black text-white m-0 mb-1">
              لديك فكرة هدية خاصة أو طلبية توزيعات مناسبة؟
            </h4>
            <p className="text-xs sm:text-sm text-white/80 m-0 font-medium leading-relaxed max-w-2xl">
              تواصل معنا مباشرة عبر واتساب لنساعدك في اختيار أنسب الأفكار والتنسيقات لمناسبتك السعيدة.
            </p>
            </div>
          </div>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="relative z-10 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#25D366] hover:bg-[#1EBE5D] text-white py-3 px-5 sm:px-6 text-xs sm:text-sm font-black shrink-0 shadow-[0_10px_24px_-10px_rgba(37,211,102,0.8)] transition-colors no-underline"
          >
            <MessageCircle className="w-4 h-4" />
            <span>تواصل عبر واتساب</span>
          </a>
        </div>

      </div>
    </section>
  )
}

import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Phone,
  Mail,
  MapPin,
  MessageCircle,
  Sparkles,
  Camera,
  ThumbsUp,
  Music2,
  Gift,
  Heart,
  Package,
  Code2,
  ChevronLeft,
  ChevronDown,
  Clock,
  Download,
} from 'lucide-react'
import type { SiteSettings } from '../../types'
import { BRAND, resolveStoreName } from '../../utils/brand'
import { formatDayHoursRange, getLiveBusinessStatus, sanitizeBusinessHours } from '../../utils/businessHours'

export default function Footer({ settings }: { settings: SiteSettings }) {
  const whatsappNumber = settings.whatsappNumber || settings.phone || ''
  const whatsappDigits = whatsappNumber.replace(/[^0-9]/g, '')
  const email = settings.email || BRAND.email
  const address = settings.address || BRAND.address
  const storeName = resolveStoreName(settings.storeName)
  const [hoursOpen, setHoursOpen] = useState(false)
  const businessHours = sanitizeBusinessHours(settings.businessHours)
  const liveStatus = getLiveBusinessStatus(businessHours)

  const socialLinks = [
    { name: 'إنستغرام', href: settings.socialLinks?.instagram, icon: Camera, hoverClass: 'hover:text-white hover:border-white/70' },
    { name: 'فيسبوك', href: settings.socialLinks?.facebook, icon: ThumbsUp, hoverClass: 'hover:text-white hover:border-white/70' },
    { name: 'تيك توك', href: settings.socialLinks?.tiktok, icon: Music2, hoverClass: 'hover:text-white hover:border-white/70' },
  ].filter((link): link is typeof link & { href: string } => Boolean(link.href))

  return (
    <footer id="contact" className="relative bg-gradient-to-br from-[#6F1022] via-[#941A32] to-[#C41E3A] text-white border-t border-[#D4AF37]/45 overflow-hidden">
      {/* Subtle brand pattern: gifts, stars and wrapping details */}
      <div className="absolute inset-0 gift-pattern-bg opacity-35 pointer-events-none mix-blend-screen" aria-hidden="true" />
      {/* Soft decorative brand shapes */}
      <div className="absolute -top-32 left-[18%] w-80 h-80 rounded-full border border-[#D4AF37]/15 pointer-events-none" aria-hidden="true" />
      <div className="absolute top-20 left-[20%] w-44 h-44 rounded-full border border-white/10 pointer-events-none" aria-hidden="true" />
      {/* Subtle top gold accent hairline */}
      <div className="relative h-[3px] w-full bg-gradient-to-l from-transparent via-[#D4AF37]/70 to-transparent" aria-hidden="true" />
      {/* Soft ambient background glows */}
      <div className="absolute -top-24 right-[8%] w-72 h-72 rounded-full bg-[#E8405A]/20 blur-3xl pointer-events-none" aria-hidden="true" />
      <div className="absolute -bottom-24 left-[8%] w-72 h-72 rounded-full bg-[#D4AF37]/12 blur-3xl pointer-events-none" aria-hidden="true" />

      <div className="container relative pt-12 pb-7 sm:pt-14 sm:pb-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-8">

          {/* Brand */}
          <div className="lg:col-span-4 space-y-4">
            <Link to="/" className="flex items-center gap-3.5 no-underline text-white group w-fit">
              <div className="w-13 h-13 rounded-2xl overflow-hidden border border-white/35 ring-2 ring-[#D4AF37]/35 group-hover:border-white/70 transition-all shrink-0 bg-white p-1.5 shadow-xs">
                <img
                  src="/borno-logo.jpg"
                  alt="البورنو"
                  className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <div className="flex flex-col">
                <span className="text-2xl font-black leading-none text-white tracking-tight">
                  البورنو
                </span>
                <span className="text-[11px] text-white/75 font-bold mt-1.5 tracking-wide">
                  للهدايا والتغليف الفاخر
                </span>
              </div>
            </Link>

            <p className="text-white/80 text-xs sm:text-[13px] leading-relaxed m-0 max-w-sm font-medium">
              متجركم الأول للهدايا الفاخرة والتغليف المبتكر لكافة المناسبات. نسعد بمشاركتكم لحظات الفرح والبهجة بأعلى مستويات الذوق والإتقان.
            </p>

            <div className="inline-flex items-center gap-1.5 mt-2 rounded-full bg-white/12 border border-white/25 px-3 py-1.5 text-[11px] font-bold text-white shadow-2xs backdrop-blur-xs">
              <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>هدايا تصنع الذكريات الجميلة</span>
            </div>

            {socialLinks.length > 0 && (
              <div className="pt-1">
                <div className="flex items-center gap-2">
                  {socialLinks.map(({ name, href, icon: Icon, hoverClass }) => (
                    <a
                      key={name}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`زيارة ${name}`}
                      title={name}
                      className={`w-9 h-9 rounded-xl bg-white/12 border border-white/25 text-white/85 flex items-center justify-center transition-all shadow-2xs hover:-translate-y-0.5 ${hoverClass}`}
                    >
                      <Icon className="w-4 h-4" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Quick Links */}
          <div className="lg:col-span-2">
            <h4 className="flex items-center gap-2 text-xs font-black text-white tracking-wide mb-4 m-0">
              <span className="w-1.5 h-4 rounded-full bg-gradient-to-b from-[#C41E3A] to-[#D4AF37]" />
              <span>روابط سريعة</span>
            </h4>
            <ul className="space-y-2.5 list-none p-0 m-0">
              {[
                { label: 'الصفحة الرئيسية', to: '/' },
                { label: 'جميع الهدايا', to: '/products' },
                { label: 'أقسام الهدايا', to: '/categories' },
                { label: 'خدمات التغليف', to: '/#packaging-services' },
                { label: 'عن البورنو', to: '/#story' },
                { label: 'تتبع طلبك', to: '/track' },
              ].map(({ label, to }) => (
                <li key={to}>
                  <Link
                    to={to}
                    className="text-white/78 hover:text-white text-xs sm:text-[13px] no-underline transition-colors inline-flex items-center gap-1.5 group font-semibold"
                  >
                    <ChevronLeft className="w-3.5 h-3.5 text-[#D4AF37] group-hover:text-white group-hover:-translate-x-0.5 transition-all" />
                    <span>{label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div className="lg:col-span-3">
            <h4 className="flex items-center gap-2 text-xs font-black text-white tracking-wide mb-4 m-0">
              <span className="w-1.5 h-4 rounded-full bg-gradient-to-b from-[#C41E3A] to-[#D4AF37]" />
              <span>تواصل معنا</span>
            </h4>
            <div className="flex flex-col gap-2.5 text-xs text-white/80 font-medium">
              {whatsappNumber && (
                <a
                  href={`https://wa.me/${whatsappDigits}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2.5 text-white hover:text-white no-underline transition-colors group"
                >
                  <span className="w-8 h-8 rounded-xl bg-white/12 border border-white/25 group-hover:border-emerald-300 flex items-center justify-center shrink-0 shadow-2xs transition-colors">
                    <MessageCircle className="w-4 h-4 text-[#9BE7BA]" />
                  </span>
                  <div className="min-w-0">
                    <span className="block text-[10px] text-white/60 font-bold">واتساب مباشر</span>
                    <span dir="ltr" className="font-bold text-xs">{whatsappNumber}</span>
                  </div>
                </a>
              )}

              {settings.phone && (
                <a
                  href={`tel:${settings.phone.replace(/[^+\d]/g, '')}`}
                  className="flex items-center gap-2.5 text-white hover:text-white no-underline transition-colors group"
                >
                  <span className="w-8 h-8 rounded-xl bg-white/12 border border-white/25 group-hover:border-white/70 flex items-center justify-center shrink-0 shadow-2xs transition-colors">
                    <Phone className="w-4 h-4 text-white" />
                  </span>
                  <div className="min-w-0">
                    <span className="block text-[10px] text-white/60 font-bold">هاتف المتجر</span>
                    <span dir="ltr" className="font-bold text-xs">{settings.phone}</span>
                  </div>
                </a>
              )}

              <a
                href={`mailto:${email}`}
                className="flex items-center gap-2.5 text-white/80 hover:text-white no-underline transition-colors group"
              >
                <span className="w-8 h-8 rounded-xl bg-white/12 border border-white/25 group-hover:border-white/70 flex items-center justify-center shrink-0 shadow-2xs transition-colors">
                  <Mail className="w-4 h-4 text-white" />
                </span>
                <span dir="ltr" className="truncate font-semibold">{email}</span>
              </a>

              <div className="flex items-center gap-2.5 text-white/80">
                <span className="w-8 h-8 rounded-xl bg-white/12 border border-white/25 flex items-center justify-center shrink-0 shadow-2xs">
                  <MapPin className="w-4 h-4 text-[#D4AF37]" />
                </span>
                <span className="font-semibold leading-snug">{address}</span>
              </div>

              {/* Working Hours Compact Widget */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setHoursOpen(prev => !prev)}
                  aria-expanded={hoursOpen}
                  className="w-full flex items-center justify-between gap-2 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/20 px-3 py-2 text-right transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Clock className="w-4 h-4 text-[#FFE59A] shrink-0" />
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-white">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${liveStatus.isOpenNow ? 'bg-emerald-400 animate-pulse' : 'bg-amber-300'}`} />
                        <span className="truncate">{liveStatus.statusLabel}</span>
                      </span>
                      <span className="block text-[10px] text-white/70">مواعيد العمل الأسبوعية</span>
                    </div>
                  </div>
                  <ChevronDown className={`w-4 h-4 text-white/80 shrink-0 transition-transform duration-200 ${hoursOpen ? 'rotate-180' : ''}`} />
                </button>

                {hoursOpen && (
                  <div className="mt-2 rounded-2xl bg-[#2D1215]/45 border border-white/15 p-3 space-y-1.5 backdrop-blur-xs">
                    {businessHours.map(day => {
                      const isToday = day.dayKey === liveStatus.today.dayKey
                      return (
                        <div
                          key={day.dayKey}
                          className={`flex items-center justify-between gap-2 text-[11px] px-2 py-1 rounded-lg ${
                            isToday ? 'bg-white/15 text-[#FFE59A] font-black' : 'text-white/85 font-medium'
                          }`}
                        >
                          <span>{day.label}{isToday ? ' (اليوم)' : ''}</span>
                          <span className={!day.isOpen ? 'text-rose-200' : ''}>{formatDayHoursRange(day)}</span>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Guarantees */}
          <div className="lg:col-span-3">
            <h4 className="flex items-center gap-2 text-xs font-black text-white tracking-wide mb-4 m-0">
              <span className="w-1.5 h-4 rounded-full bg-gradient-to-b from-[#C41E3A] to-[#D4AF37]" />
              <span>لماذا البورنو؟</span>
            </h4>
            <div className="bg-white/12 backdrop-blur-xs border border-white/25 rounded-3xl p-4 space-y-3 shadow-[0_12px_30px_-20px_rgba(45,18,21,0.35)]">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-[#D4AF37]/20 text-[#FFE59A] flex items-center justify-center shrink-0">
                  <Gift className="w-4 h-4" />
                </span>
                <p className="text-xs text-white/90 m-0 leading-snug font-semibold">
                  تغليف وهدايا مميزة تناسب كافة الميزانيات.
                </p>
              </div>
              <div className="flex items-center gap-2.5 pt-2.5 border-t border-white/15">
                <span className="w-8 h-8 rounded-xl bg-white/12 text-white flex items-center justify-center shrink-0">
                  <Heart className="w-4 h-4" />
                </span>
                <p className="text-xs text-white/90 m-0 leading-snug font-semibold">
                  كتابة بطاقات الإهداء وتوصيل مفاجئ للباب.
                </p>
              </div>
              <div className="flex items-center gap-2.5 pt-2.5 border-t border-white/15">
                <span className="w-8 h-8 rounded-xl bg-[#D4AF37]/20 text-[#FFE59A] flex items-center justify-center shrink-0">
                  <Package className="w-4 h-4" />
                </span>
                <p className="text-xs text-white/90 m-0 leading-snug font-semibold">
                  تجهيز توزيعات الأفراح والشركات والتخرج.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Dedicated app-install area */}
        <div className="mt-10 pt-5 border-t border-white/20">
          <div className="rounded-2xl border border-[#D4AF37]/45 bg-[#2D1215]/25 px-4 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-[0_10px_30px_-18px_rgba(45,18,21,0.45)]">
            <div className="flex items-center gap-3 text-center sm:text-right">
              <span className="w-10 h-10 rounded-xl bg-[#D4AF37]/18 border border-[#D4AF37]/40 flex items-center justify-center shrink-0">
                <Download className="w-5 h-5 text-[#FFE59A]" />
              </span>
              <div>
                <p className="m-0 text-sm font-black text-white">ثبّت متجر البورنو على جهازك</p>
                <p className="m-0 mt-1 text-[11px] text-white/70 font-medium">وصول أسرع وتجربة أسهل في كل مرة</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event('pwa-install-open'))}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#D4AF37] hover:bg-[#E7C85A] text-[#2D1215] px-4 py-2.5 text-xs font-black transition-all shadow-sm cursor-pointer whitespace-nowrap"
              aria-label="تثبيت متجر البورنو كتطبيق"
            >
              <Download className="w-4 h-4" />
              <span>تثبيت التطبيق</span>
            </button>
          </div>
        </div>

        {/* Sub-footer */}
        <div className="mt-5 pt-5 border-t border-white/20 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-white/70 font-medium">
          <p className="m-0 text-center sm:text-right">
            © {new Date().getFullYear()} <strong className="text-white font-extrabold">{storeName}</strong>. جميع الحقوق محفوظة.
          </p>
          <a
            href="https://wa.me/972592133357"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/12 px-3.5 py-1.5 text-white/80 hover:text-white hover:border-white/60 no-underline transition-all shadow-2xs"
            dir="ltr"
          >
            <Code2 className="w-3.5 h-3.5 text-[#FFE59A]" />
            <span className="text-[11px] font-bold">Eng. Mohammed El Joujo</span>
            <MessageCircle className="w-3.5 h-3.5 text-[#9BE7BA]" />
          </a>
        </div>
      </div>
    </footer>
  )
}

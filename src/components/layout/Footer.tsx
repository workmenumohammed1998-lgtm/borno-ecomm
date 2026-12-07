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
} from 'lucide-react'
import type { SiteSettings } from '../../types'
import { BRAND, resolveStoreName } from '../../utils/brand'

export default function Footer({ settings }: { settings: SiteSettings }) {
  const whatsappNumber = settings.whatsappNumber || settings.phone || ''
  const whatsappDigits = whatsappNumber.replace(/[^0-9]/g, '')
  const email = settings.email || BRAND.email
  const address = settings.address || BRAND.address
  const storeName = resolveStoreName(settings.storeName)

  const socialLinks = [
    { name: 'إنستغرام', href: settings.socialLinks?.instagram, icon: Camera, hoverClass: 'hover:text-[#C41E3A] hover:border-[#C41E3A]/40' },
    { name: 'فيسبوك', href: settings.socialLinks?.facebook, icon: ThumbsUp, hoverClass: 'hover:text-[#C41E3A] hover:border-[#C41E3A]/40' },
    { name: 'تيك توك', href: settings.socialLinks?.tiktok, icon: Music2, hoverClass: 'hover:text-[#C41E3A] hover:border-[#C41E3A]/40' },
  ].filter((link): link is typeof link & { href: string } => Boolean(link.href))

  return (
    <footer id="contact" className="relative bg-gradient-to-b from-[#FFF9F7] via-[#FFF2F4] to-[#FCECEF] text-[#2D1215] border-t border-[#EED2D7] overflow-hidden">
      {/* Subtle top gold accent hairline */}
      <div className="h-[2px] w-full bg-gradient-to-l from-transparent via-[#D4AF37]/45 to-transparent" aria-hidden="true" />
      {/* Soft ambient background glows */}
      <div className="absolute -top-24 right-[8%] w-72 h-72 rounded-full bg-[#C41E3A]/5 blur-3xl pointer-events-none" aria-hidden="true" />
      <div className="absolute -bottom-24 left-[8%] w-72 h-72 rounded-full bg-[#D4AF37]/8 blur-3xl pointer-events-none" aria-hidden="true" />

      <div className="container relative pt-12 pb-7 sm:pt-14 sm:pb-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-8">

          {/* Brand */}
          <div className="lg:col-span-4 space-y-4">
            <Link to="/" className="flex items-center gap-3.5 no-underline text-[#2D1215] group w-fit">
              <div className="w-13 h-13 rounded-2xl overflow-hidden border border-[#EED2D7] ring-2 ring-[#D4AF37]/20 group-hover:border-[#C41E3A]/50 transition-all shrink-0 bg-white p-1.5 shadow-xs">
                <img
                  src="/borno-logo.jpg"
                  alt="البورنو"
                  className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <div className="flex flex-col">
                <span className="text-2xl font-black leading-none text-[#2D1215] tracking-tight">
                  البورنو
                </span>
                <span className="text-[11px] text-[#8C525A] font-bold mt-1.5 tracking-wide">
                  للهدايا والتغليف الفاخر
                </span>
              </div>
            </Link>

            <p className="text-[#7A4A50] text-xs sm:text-[13px] leading-relaxed m-0 max-w-sm font-medium">
              متجركم الأول للهدايا الفاخرة والتغليف المبتكر لكافة المناسبات. نسعد بمشاركتكم لحظات الفرح والبهجة بأعلى مستويات الذوق والإتقان.
            </p>

            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/85 border border-[#EED2D7] px-3 py-1.5 text-[11px] font-bold text-[#C41E3A] shadow-2xs">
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
                      className={`w-9 h-9 rounded-xl bg-white border border-[#EED2D7] text-[#7A4A50] flex items-center justify-center transition-all shadow-2xs hover:-translate-y-0.5 ${hoverClass}`}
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
            <h4 className="flex items-center gap-2 text-xs font-black text-[#2D1215] tracking-wide mb-4 m-0">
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
                    className="text-[#7A4A50] hover:text-[#C41E3A] text-xs sm:text-[13px] no-underline transition-colors inline-flex items-center gap-1.5 group font-semibold"
                  >
                    <ChevronLeft className="w-3.5 h-3.5 text-[#D4AF37] group-hover:text-[#C41E3A] group-hover:-translate-x-0.5 transition-all" />
                    <span>{label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div className="lg:col-span-3">
            <h4 className="flex items-center gap-2 text-xs font-black text-[#2D1215] tracking-wide mb-4 m-0">
              <span className="w-1.5 h-4 rounded-full bg-gradient-to-b from-[#C41E3A] to-[#D4AF37]" />
              <span>تواصل معنا</span>
            </h4>
            <div className="flex flex-col gap-2.5 text-xs text-[#7A4A50] font-medium">
              {whatsappNumber && (
                <a
                  href={`https://wa.me/${whatsappDigits}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2.5 text-[#2D1215] hover:text-emerald-700 no-underline transition-colors group"
                >
                  <span className="w-8 h-8 rounded-xl bg-white border border-[#EED2D7] group-hover:border-emerald-300 flex items-center justify-center shrink-0 shadow-2xs transition-colors">
                    <MessageCircle className="w-4 h-4 text-emerald-600" />
                  </span>
                  <div className="min-w-0">
                    <span className="block text-[10px] text-[#9D6B72] font-bold">واتساب مباشر</span>
                    <span dir="ltr" className="font-bold text-xs">{whatsappNumber}</span>
                  </div>
                </a>
              )}

              {settings.phone && (
                <a
                  href={`tel:${settings.phone.replace(/[^+\d]/g, '')}`}
                  className="flex items-center gap-2.5 text-[#2D1215] hover:text-[#C41E3A] no-underline transition-colors group"
                >
                  <span className="w-8 h-8 rounded-xl bg-white border border-[#EED2D7] group-hover:border-[#C41E3A]/40 flex items-center justify-center shrink-0 shadow-2xs transition-colors">
                    <Phone className="w-4 h-4 text-[#C41E3A]" />
                  </span>
                  <div className="min-w-0">
                    <span className="block text-[10px] text-[#9D6B72] font-bold">هاتف المتجر</span>
                    <span dir="ltr" className="font-bold text-xs">{settings.phone}</span>
                  </div>
                </a>
              )}

              <a
                href={`mailto:${email}`}
                className="flex items-center gap-2.5 text-[#7A4A50] hover:text-[#C41E3A] no-underline transition-colors group"
              >
                <span className="w-8 h-8 rounded-xl bg-white border border-[#EED2D7] group-hover:border-[#C41E3A]/40 flex items-center justify-center shrink-0 shadow-2xs transition-colors">
                  <Mail className="w-4 h-4 text-[#C41E3A]" />
                </span>
                <span dir="ltr" className="truncate font-semibold">{email}</span>
              </a>

              <div className="flex items-center gap-2.5 text-[#7A4A50]">
                <span className="w-8 h-8 rounded-xl bg-white border border-[#EED2D7] flex items-center justify-center shrink-0 shadow-2xs">
                  <MapPin className="w-4 h-4 text-[#D4AF37]" />
                </span>
                <span className="font-semibold leading-snug">{address}</span>
              </div>
            </div>
          </div>

          {/* Guarantees */}
          <div className="lg:col-span-3">
            <h4 className="flex items-center gap-2 text-xs font-black text-[#2D1215] tracking-wide mb-4 m-0">
              <span className="w-1.5 h-4 rounded-full bg-gradient-to-b from-[#C41E3A] to-[#D4AF37]" />
              <span>لماذا البورنو؟</span>
            </h4>
            <div className="bg-white/90 backdrop-blur-xs border border-[#EED2D7] rounded-3xl p-4 space-y-3 shadow-[0_12px_30px_-20px_rgba(45,18,21,0.22)]">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-[#FFF0F3] text-[#C41E3A] flex items-center justify-center shrink-0">
                  <Gift className="w-4 h-4" />
                </span>
                <p className="text-xs text-[#2D1215] m-0 leading-snug font-semibold">
                  تغليف وهدايا مميزة تناسب كافة الميزانيات.
                </p>
              </div>
              <div className="flex items-center gap-2.5 pt-2.5 border-t border-[#F8E8EB]">
                <span className="w-8 h-8 rounded-xl bg-rose-50 text-rose-500 flex items-center justify-center shrink-0">
                  <Heart className="w-4 h-4" />
                </span>
                <p className="text-xs text-[#2D1215] m-0 leading-snug font-semibold">
                  كتابة بطاقات الإهداء وتوصيل مفاجئ للباب.
                </p>
              </div>
              <div className="flex items-center gap-2.5 pt-2.5 border-t border-[#F8E8EB]">
                <span className="w-8 h-8 rounded-xl bg-amber-50 text-[#D4AF37] flex items-center justify-center shrink-0">
                  <Package className="w-4 h-4" />
                </span>
                <p className="text-xs text-[#2D1215] m-0 leading-snug font-semibold">
                  تجهيز توزيعات الأفراح والشركات والتخرج.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Sub-footer */}
        <div className="mt-10 pt-5 border-t border-[#EED2D7]/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#7A4A50] font-medium">
          <p className="m-0 text-center sm:text-right">
            © {new Date().getFullYear()} <strong className="text-[#2D1215] font-extrabold">{storeName}</strong>. جميع الحقوق محفوظة.
          </p>
          <a
            href="https://wa.me/972592133357"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full border border-[#EED2D7] bg-white/90 px-3.5 py-1.5 text-[#7A4A50] hover:text-emerald-700 hover:border-emerald-300 no-underline transition-all shadow-2xs"
            dir="ltr"
          >
            <Code2 className="w-3.5 h-3.5 text-[#C41E3A]" />
            <span className="text-[11px] font-bold">Eng. Mohammed El Joujo</span>
            <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
          </a>
        </div>
      </div>
    </footer>
  )
}

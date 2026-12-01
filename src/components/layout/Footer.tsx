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
    { name: 'إنستغرام', href: settings.socialLinks?.instagram, icon: Camera, hoverClass: 'hover:text-[#C41E3A]' },
    { name: 'فيسبوك', href: settings.socialLinks?.facebook, icon: ThumbsUp, hoverClass: 'hover:text-[#C41E3A]' },
    { name: 'تيك توك', href: settings.socialLinks?.tiktok, icon: Music2, hoverClass: 'hover:text-[#C41E3A]' },
  ].filter((link): link is typeof link & { href: string } => Boolean(link.href))

  return (
    <footer id="contact" className="relative bg-[#FFF0F3] text-[#2D1215] border-t border-[#F0D4D8] overflow-hidden">
      <div className="container relative pt-10 pb-6 sm:pt-12 sm:pb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-7 lg:gap-8">

          {/* Brand */}
          <div>
            <Link to="/" className="flex items-center gap-3 no-underline text-[#2D1215] mb-3.5 group w-fit">
              <div className="w-12 h-12 rounded-2xl overflow-hidden border border-[#F0D4D8] group-hover:border-[#C41E3A] transition-colors shrink-0 bg-white p-1 shadow-xs">
                <img
                  src="/borno-logo.jpg"
                  alt="البورنو"
                  className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <div className="flex flex-col">
                <span className="text-2xl font-black leading-none text-[#C41E3A] tracking-tight">
                  البورنو
                </span>
                <span className="text-[10px] text-[#7A4A50] font-bold mt-1 tracking-wider">
                  للهدايا والتغليف
                </span>
              </div>
            </Link>

            <p className="text-[#7A4A50] text-xs leading-relaxed mb-3.5 font-medium">
              متجركم الأول للهدايا الفاخرة والتغليف المبتكر لكافة المناسبات. نسعد بمشاركتكم لحظات الفرح والبهجة بأعلى مستويات الذوق والإتقان.
            </p>

            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C41E3A]">
              <Sparkles className="w-4 h-4 text-[#D4AF37]" />
              <span>هدايا تصنع الذكريات الجميلة ✨</span>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-xs font-black text-[#C41E3A] tracking-wider uppercase mb-3.5">
              روابط سريعة
            </h4>
            <ul className="space-y-2 list-none p-0 m-0">
              {[
                { label: 'الصفحة الرئيسية', to: '/' },
                { label: 'جميع الهدايا والمنتجات', to: '/products' },
                { label: 'أقسام وباقات الهدايا', to: '/categories' },
                { label: 'خدمات التنسيق والتغليف', to: '/#packaging-services' },
                { label: 'عن متجر البورنو', to: '/#story' },
                { label: 'تتبع طلبك', to: '/track' },
              ].map(({ label, to }) => (
                <li key={to}>
                  <Link
                    to={to}
                    className="text-[#7A4A50] hover:text-[#C41E3A] text-xs sm:text-sm no-underline transition-colors flex items-center gap-2 group font-semibold"
                  >
                    <span className="text-[#C41E3A] group-hover:-translate-x-1 transition-transform">←</span>
                    <span>{label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="text-xs font-black text-[#C41E3A] tracking-wider uppercase mb-3.5">
              تواصل معنا
            </h4>
            <div className="flex flex-col gap-3 sm:gap-2.5 text-xs sm:text-sm text-[#7A4A50] font-medium">
              {whatsappNumber && (
                <p className="m-0">
                  <a
                    href={`https://wa.me/${whatsappDigits}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 text-[#2D1215] hover:text-emerald-600 no-underline transition-colors font-bold"
                  >
                    <MessageCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span dir="ltr">واتساب: {whatsappNumber}</span>
                  </a>
                </p>
              )}

              {settings.phone && (
                <p className="flex items-center gap-2 text-[#2D1215] m-0">
                  <Phone className="w-4 h-4 text-[#C41E3A] shrink-0" />
                  <span dir="ltr">{settings.phone}</span>
                </p>
              )}

              <p className="m-0">
                <a
                  href={`mailto:${email}`}
                  className="flex items-center gap-2 text-[#7A4A50] hover:text-[#C41E3A] no-underline transition-colors"
                >
                  <Mail className="w-4 h-4 text-[#C41E3A] shrink-0" />
                  <span dir="ltr">{email}</span>
                </a>
              </p>

              <p className="flex items-center gap-2 text-[#7A4A50] m-0">
                <MapPin className="w-4 h-4 text-[#C41E3A] shrink-0" />
                <span>{address}</span>
              </p>
            </div>
          </div>

          {/* Guarantees */}
          <div>
            <h4 className="text-xs font-black text-[#C41E3A] tracking-wider uppercase mb-3.5">
              خدماتنا لرضاكم
            </h4>
            <div className="bg-white border border-[#F0D4D8] rounded-2xl p-3.5 space-y-2.5 shadow-xs">
              <div className="flex items-start gap-2">
                <Gift className="w-4 h-4 text-[#C41E3A] shrink-0 mt-0.5" />
                <p className="text-xs text-[#2D1215] m-0 leading-relaxed font-semibold">
                  خيارات تغليف وهدايا مميزة تناسب كافة الميزانيات.
                </p>
              </div>
              <div className="flex items-start gap-2 pt-2 border-t border-[#F8E8EB]">
                <Heart className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                <p className="text-xs text-[#2D1215] m-0 leading-relaxed font-semibold">
                  كتابة بطاقات الإهداء وتوصيل مفاجئ للباب.
                </p>
              </div>
              <div className="flex items-start gap-2 pt-2 border-t border-[#F8E8EB]">
                <Package className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                <p className="text-xs text-[#2D1215] m-0 leading-relaxed font-semibold">
                  تجهيز توزيعات الأفراح والشركات والتخرج.
                </p>
              </div>
            </div>

            {socialLinks.length > 0 && (
              <div className="mt-3.5">
                <h5 className="text-[11px] font-bold text-[#7A4A50] mb-2">تابعنا على</h5>
                <div className="flex items-center gap-2">
                  {socialLinks.map(({ name, href, icon: Icon, hoverClass }) => (
                    <a
                      key={name}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`زيارة ${name}`}
                      title={name}
                      className={`w-8 h-8 rounded-xl bg-white border border-[#F0D4D8] text-[#7A4A50] flex items-center justify-center transition-colors shadow-xs ${hoverClass}`}
                    >
                      <Icon className="w-4 h-4" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sub-footer — compact with minimal padding */}
        <div className="mt-8 pt-4 border-t border-[#F0D4D8] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#7A4A50] font-medium">
          <p className="m-0 text-center sm:text-right">
            © {new Date().getFullYear()} {storeName}. جميع الحقوق محفوظة.
          </p>
          <a
            href="https://wa.me/972592133357"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full border border-[#F0D4D8] bg-white px-3 py-1 text-[#7A4A50] hover:text-emerald-700 hover:border-emerald-300 no-underline transition-all shadow-xs"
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

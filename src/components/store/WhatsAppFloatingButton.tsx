import { MessageCircle } from 'lucide-react'
import type { SiteSettings } from '../../types'
import { isValidWhatsAppNumber, normalizeWhatsAppNumber, whatsappLink } from '../../utils/whatsapp'

const SUPPORT_MESSAGE = 'مرحباً، لدي استفسار بخصوص هدايا أو تنسيقات متجر البورنو.'

export default function WhatsAppFloatingButton({ settings }: { settings: SiteSettings }) {
  const rawNumber = settings.whatsappNumber?.trim() || ''
  if (!isValidWhatsAppNumber(rawNumber)) return null

  const normalizedNumber = normalizeWhatsAppNumber(rawNumber)
  const href = `${whatsappLink(normalizedNumber)}?text=${encodeURIComponent(SUPPORT_MESSAGE)}`

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="تواصل معنا عبر واتساب"
      title="تواصل معنا عبر واتساب"
      className="group fixed z-40 bottom-5 end-4 sm:end-6 sm:bottom-6 inline-flex items-center gap-2 rounded-full bg-[#25D366] px-3.5 py-3 text-white shadow-[0_10px_28px_-8px_rgba(37,211,102,0.8)] ring-4 ring-white/80 transition-all duration-200 hover:scale-105 hover:bg-[#1EBE5D] hover:shadow-[0_14px_32px_-8px_rgba(37,211,102,0.9)] focus:outline-none focus:ring-4 focus:ring-[#25D366]/35"
    >
      <span className="absolute inset-0 rounded-full bg-[#25D366]/35 animate-ping pointer-events-none" aria-hidden="true" />
      <MessageCircle className="relative w-5 h-5 sm:w-5.5 sm:h-5.5" strokeWidth={2.2} />
      <span className="relative hidden sm:inline text-xs font-black whitespace-nowrap">تواصل معنا عبر واتساب</span>
    </a>
  )
}

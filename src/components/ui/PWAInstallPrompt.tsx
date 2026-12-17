import { useState, useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { Download, X, Share, Smartphone, ChevronDown, ChevronUp, MonitorSmartphone, Check, Copy } from 'lucide-react'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

declare global {
  interface Window {
    __deferredPwaPrompt?: BeforeInstallPromptEvent | null
  }
}

// Capture the browser event as soon as possible (HTML <head> or module load).
function getCapturedInstallPrompt(): BeforeInstallPromptEvent | null {
  if (typeof window === 'undefined') return null
  return window.__deferredPwaPrompt ?? null
}

function clearCapturedInstallPrompt() {
  if (typeof window !== 'undefined') {
    window.__deferredPwaPrompt = null
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault()
    window.__deferredPwaPrompt = event as BeforeInstallPromptEvent
    window.dispatchEvent(new Event('pwa-install-ready'))
  })
}

const STORE_DISMISS_KEY  = 'borno_pwa_dismissed_store'
const ADMIN_DISMISS_KEY  = 'borno_pwa_dismissed_admin'
const DISMISS_DAYS       = 7

// ─── Detect iOS ──────────────────────────────────────────────────────────────
function detectIos() {
  const ua = window.navigator.userAgent
  return (
    /iphone|ipad|ipod/i.test(ua) &&
    !(window as unknown as { MSStream?: unknown }).MSStream
  )
}

function detectInAppBrowser() {
  return /instagram|fbav|fban|line\/|snapchat|twitter|tiktok|; wv\)/i.test(window.navigator.userAgent)
}

function detectIosOtherBrowser() {
  if (!detectIos() || detectInAppBrowser()) return false
  return /crios|fxios|edgios|opios/i.test(window.navigator.userAgent)
}

type InstallBrowser = 'chrome' | 'edge' | 'brave' | 'opera' | 'samsung' | 'firefox' | 'other'

function detectInstallBrowser(): InstallBrowser {
  const ua = window.navigator.userAgent.toLowerCase()
  if (ua.includes('edg/')) return 'edge'
  if (ua.includes('brave') || 'brave' in window.navigator) return 'brave'
  if (ua.includes('opr/') || ua.includes('opera')) return 'opera'
  if (ua.includes('samsungbrowser')) return 'samsung'
  if (ua.includes('firefox')) return 'firefox'
  if (ua.includes('chrome') || ua.includes('crios')) return 'chrome'
  return 'other'
}

function InAppBrowserSteps({ isAdmin, onCopyLink, copied }: { isAdmin: boolean; onCopyLink: () => void; copied: boolean }) {
  const browserName = detectIos() ? 'Safari' : 'Chrome'
  return (
    <div className="mt-3 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-2.5 animate-in fade-in duration-200">
      <p className="font-bold flex items-center gap-1.5 text-amber-900">
        <MonitorSmartphone className="w-3.5 h-3.5 shrink-0" />
        التثبيت يحتاج فتح {isAdmin ? 'لوحة الإدارة' : 'المتجر'} في {browserName}
      </p>
      <p className="m-0 leading-relaxed">أنت تفتح الرابط من داخل تطبيق آخر. اضغط على قائمة التطبيق واختر «فتح في {browserName}»، أو انسخ الرابط وافتحه في {browserName} مباشرة.</p>
      <button
        type="button"
        onClick={onCopyLink}
        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 px-3 py-2 text-[11px] font-bold text-white transition-colors cursor-pointer"
      >
        {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
        <span>{copied ? 'تم نسخ الرابط ✓' : `نسخ الرابط لفتحه في ${browserName}`}</span>
      </button>
      <p className="m-0 text-[10px] text-amber-800">{isAdmin ? 'بعد فتح الرابط ستظهر لوحة الإدارة مباشرة.' : 'بعد فتح الرابط سيظهر خيار التثبيت المناسب لجهازك.'}</p>
    </div>
  )
}

function IosNonSafariSteps({ isAdmin, onCopyLink, copied }: { isAdmin: boolean; onCopyLink: () => void; copied: boolean }) {
  return (
    <div className="mt-3 p-3.5 rounded-2xl bg-white border border-[#F0D4D8] text-xs text-[#2D1215] space-y-2.5 animate-in fade-in duration-200">
      <p className="font-bold flex items-center gap-1.5 text-[#C41E3A]">
        <Smartphone className="w-3.5 h-3.5 shrink-0" />
        لأفضل تثبيت على الآيفون، افتح الرابط في Safari
      </p>
      <p className="m-0 leading-relaxed text-[#7A4A50]">
        متصفحك الحالي لا يدعم التثبيت المباشر على الآيفون. انسخ الرابط وافتحه في <strong className="text-[#2D1215]">Safari</strong> ثم اختر «مشاركة» ← «إضافة إلى الشاشة الرئيسية».
      </p>
      <button
        type="button"
        onClick={onCopyLink}
        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#C41E3A] hover:bg-[#A01729] px-3 py-2 text-[11px] font-bold text-white transition-colors cursor-pointer"
      >
        {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
        <span>{copied ? 'تم نسخ الرابط ✓' : 'نسخ الرابط لفتحه في Safari'}</span>
      </button>
      <p className="m-0 text-[10px] text-[#7A4A50]">
        ملاحظة: على iOS 16.4 فأحدث يمكنك أيضاً الضغط على أيقونة المشاركة (<Share className="w-3 h-3 inline" />) في شريط العنوان ثم «إضافة إلى الشاشة الرئيسية»{isAdmin ? ' لتثبيت لوحة الإدارة' : ''}.
      </p>
    </div>
  )
}

// ─── iOS Instructions ─────────────────────────────────────────────────────────
function IosSteps({ isAdmin }: { isAdmin: boolean }) {
  return (
    <div className="mt-3 p-3.5 rounded-2xl bg-white border border-[#F0D4D8] text-xs text-[#2D1215] space-y-2.5 animate-in fade-in duration-200">
      <p className="font-bold flex items-center gap-1.5 text-[#C41E3A]">
        <Smartphone className="w-3.5 h-3.5 shrink-0" />
        {isAdmin ? 'طريقة تثبيت لوحة الإدارة على آيفون:' : 'طريقة تثبيت المتجر على آيفون:'}
      </p>
      <ol className="space-y-2 pr-1">
        <li className="flex items-start gap-2">
          <span className="shrink-0 w-5 h-5 rounded-full bg-[#C41E3A] text-white text-[10px] font-bold flex items-center justify-center mt-0.5">١</span>
          <span>
            افتح{' '}
            <strong className="text-[#2D1215]">Safari</strong>
            {' '}وانتقل إلى{' '}
            <strong className="text-[#2D1215] font-mono text-[10px] bg-white border border-[#F0D4D8] px-1.5 py-0.5 rounded-lg">
              {isAdmin ? 'الموقع/admin' : 'الموقع الرئيسي'}
            </strong>
          </span>
        </li>
        <li className="flex items-start gap-2">
          <span className="shrink-0 w-5 h-5 rounded-full bg-[#C41E3A] text-white text-[10px] font-bold flex items-center justify-center mt-0.5">٢</span>
          <span>
            اضغط على أيقونة{' '}
            <strong className="text-[#2D1215]">المشاركة</strong>
            {' '}
            <span className="inline-flex items-center gap-0.5 bg-white border border-[#F0D4D8] px-1.5 py-0.5 rounded-lg text-[10px] font-bold">
              <Share className="w-3 h-3" />
            </span>
            {' '}في شريط أدوات Safari (أسفل الشاشة)
          </span>
        </li>
        <li className="flex items-start gap-2">
          <span className="shrink-0 w-5 h-5 rounded-full bg-[#C41E3A] text-white text-[10px] font-bold flex items-center justify-center mt-0.5">٣</span>
          <span>
            مرر للأسفل واختر{' '}
            <strong className="text-[#2D1215]">«إضافة إلى الشاشة الرئيسية»</strong>
          </span>
        </li>
        <li className="flex items-start gap-2">
          <span className="shrink-0 w-5 h-5 rounded-full bg-[#C41E3A] text-white text-[10px] font-bold flex items-center justify-center mt-0.5">٤</span>
          <span>
            اضغط <strong className="text-[#2D1215]">«إضافة»</strong> أعلى اليمين — ستجد أيقونة التطبيق على شاشتك!
          </span>
        </li>
      </ol>
      <p className="text-[10px] text-[#7A4A50] mt-1 flex items-center gap-1">
        <span>⚠️</span>
        <span>ميزة التثبيت متاحة فقط عبر متصفح Safari على آيفون وآيباد</span>
      </p>
    </div>
  )
}

// ─── Android Manual Guide (for browsers that don't fire beforeinstallprompt) ──
function AndroidManualSteps({ isAdmin, browser, isMobile }: { isAdmin: boolean; browser: InstallBrowser; isMobile: boolean }) {
  const browserLabel: Record<InstallBrowser, string> = {
    chrome: 'Chrome', edge: 'Edge', brave: 'Brave', opera: 'Opera', samsung: 'Samsung Internet', firefox: 'Firefox', other: 'المتصفح',
  }
  const menuInstructions: Record<InstallBrowser, string> = {
    chrome: isMobile ? 'افتح قائمة Chrome (⋮) ثم اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».' : 'اضغط أيقونة التثبيت بجانب شريط العنوان، أو افتح قائمة Chrome واختر «تثبيت التطبيق».',
    edge: isMobile ? 'افتح قائمة Edge (...) ثم اختر «إضافة إلى الهاتف» أو «تثبيت التطبيق».' : 'افتح قائمة Edge (...) ثم اختر «التطبيقات» ثم «تثبيت هذا الموقع كتطبيق».',
    brave: isMobile ? 'افتح قائمة Brave (⋮) ثم اختر «إضافة إلى الشاشة الرئيسية».' : 'افتح قائمة Brave ثم اختر «حفظ ومشاركة» ثم «تثبيت الصفحة كتطبيق».',
    opera: isMobile ? 'افتح قائمة Opera ثم اختر «إضافة إلى الشاشة الرئيسية».' : 'افتح قائمة Opera وابحث عن خيار «تثبيت» أو «إضافة إلى الشاشة الرئيسية».',
    samsung: 'افتح قائمة Samsung Internet ثم اختر «إضافة الصفحة إلى» ثم «الشاشة الرئيسية» أو «تثبيت التطبيق».',
    firefox: isMobile ? 'افتح قائمة Firefox (⋮) ثم اختر «إضافة إلى الشاشة الرئيسية».' : 'افتح قائمة Firefox، ثم اختر «تثبيت» أو «إضافة الصفحة إلى الشاشة الرئيسية» إذا ظهر الخيار.',
    other: 'افتح قائمة المتصفح وابحث عن «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».',
  }
  return (
    <div className="mt-3 p-3.5 rounded-2xl bg-white border border-[#F0D4D8] text-xs text-[#2D1215] space-y-2.5 animate-in fade-in duration-200">
      <p className="font-bold flex items-center gap-1.5 text-[#C41E3A]">
        <MonitorSmartphone className="w-3.5 h-3.5 shrink-0" />
        {isAdmin ? `تثبيت لوحة الإدارة من ${browserLabel[browser]}:` : `تثبيت المتجر من ${browserLabel[browser]}:`}
      </p>
      {isMobile && (browser === 'chrome' || browser === 'edge' || browser === 'samsung') && (
        <p className="m-0 text-[11px] text-[#7A4A50] leading-relaxed">
          إذا لم تفتح نافذة التثبيت التلقائية، فقد يكون التطبيق مثبّتاً مسبقاً أو تم تأجيل التثبيت من المتصفح — يمكنك تثبيته فوراً عبر الخطوات التالية:
        </p>
      )}
      <ol className="space-y-2 pr-1">
        <li className="flex items-start gap-2">
          <span className="shrink-0 w-5 h-5 rounded-full bg-[#C41E3A] text-white text-[10px] font-bold flex items-center justify-center mt-0.5">١</span>
          <span>{menuInstructions[browser]}</span>
        </li>
        <li className="flex items-start gap-2">
          <span className="shrink-0 w-5 h-5 rounded-full bg-[#C41E3A] text-white text-[10px] font-bold flex items-center justify-center mt-0.5">٢</span>
          <span>أكد الإضافة، وستظهر أيقونة {isAdmin ? 'لوحة الإدارة' : 'المتجر'} على جهازك.</span>
        </li>
        <li className="flex items-start gap-2">
          <span className="shrink-0 w-5 h-5 rounded-full bg-[#C41E3A] text-white text-[10px] font-bold flex items-center justify-center mt-0.5">٣</span>
          <span>افتح الأيقونة لاحقاً للوصول السريع إلى {isAdmin ? 'لوحة التحكم' : 'المتجر'}.</span>
        </li>
      </ol>
    </div>
  )
}

// ─── Prompt Card ──────────────────────────────────────────────────────────────
interface PromptCardProps {
  isAdmin: boolean
  isIos: boolean
  isIosOtherBrowser: boolean
  isInAppBrowser: boolean
  installBrowser: InstallBrowser
  isMobile: boolean
  isAndroidManual: boolean
  onInstall: () => void
  onDismiss: () => void
  showIosSteps: boolean
  showAndroidSteps: boolean
  onToggleIosSteps: () => void
  onCopyLink: () => void
  copied: boolean
}

function PromptCard({
  isAdmin,
  isIos,
  isIosOtherBrowser,
  isInAppBrowser,
  installBrowser,
  isMobile,
  isAndroidManual,
  onInstall,
  onDismiss,
  showIosSteps,
  showAndroidSteps,
  onToggleIosSteps,
  onCopyLink,
  copied,
}: PromptCardProps) {
  const accentGradient = isAdmin
    ? 'from-[#C41E3A] via-[#A01729] to-[#D4AF37]'
    : 'from-[#C41E3A] via-[#A01729] to-[#D4AF37]'

  const title = isAdmin
    ? 'تثبيت لوحة إدارة البورنو'
    : 'تثبيت متجر البورنو'

  const description = isAdmin
    ? 'أضف لوحة تحكم متجر البورنو لشاشتك الرئيسية للوصول السريع إلى الطلبات والمنتجات والمخزن في أي وقت.'
    : 'ثبّت متجر البورنو للهدايا والتغليف على جهازك لتصفح وتجهيز الهدايا وتتبع الطلبات بتجربة تسوق سريعة ومميزة.'

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#F0D4D8] bg-[#FFF8F5]/96 backdrop-blur-lg p-4 shadow-2xl">
      {/* Top accent line */}
      <div className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${accentGradient}`} />

      <div className="flex items-start gap-3.5 mt-0.5">
        {/* App icon */}
        <div className="relative shrink-0 w-12 h-12 rounded-xl overflow-hidden shadow-md border border-[#F0D4D8] bg-white">
          <img src="/borno-logo.jpg" alt="البورنو للهدايا والتغليف" className="w-full h-full object-cover" />
          {isAdmin && (
            <span className="absolute bottom-0 left-0 right-0 bg-[#C41E3A]/90 text-white text-[8px] font-bold text-center py-0.5">
              ADMIN
            </span>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <h4 className="text-sm font-bold text-[#2D1215] leading-tight" style={{ fontFamily: 'Cairo, sans-serif' }}>
              {title}
            </h4>
            <button
              type="button"
              onClick={onDismiss}
              className="shrink-0 text-[#7A4A50] hover:text-[#C41E3A] p-1 rounded-lg hover:bg-[#FFF0F3] transition-colors"
              aria-label="إغلاق"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="mt-1 text-xs text-[#7A4A50] leading-relaxed">
            {description}
          </p>

          {isInAppBrowser && <InAppBrowserSteps isAdmin={isAdmin} onCopyLink={onCopyLink} copied={copied} />}

          {/* iOS Non-Safari (Chrome/Edge/Firefox on iPhone) */}
          {isIos && !isInAppBrowser && isIosOtherBrowser && (
            <IosNonSafariSteps isAdmin={isAdmin} onCopyLink={onCopyLink} copied={copied} />
          )}

          {/* iOS Safari Steps */}
          {isIos && !isInAppBrowser && !isIosOtherBrowser && showIosSteps && <IosSteps isAdmin={isAdmin} />}

          {/* Android Manual Steps */}
          {isAndroidManual && showAndroidSteps && <AndroidManualSteps isAdmin={isAdmin} browser={installBrowser} isMobile={isMobile} />}

          {/* Buttons */}
          <div className="mt-3 flex items-center gap-2 flex-wrap">
            {isInAppBrowser ? (
              <button
                type="button"
                onClick={onCopyLink}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#C41E3A] hover:bg-[#A01729] active:scale-[0.98] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition-all cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'تم نسخ الرابط ✓' : 'نسخ الرابط'}</span>
              </button>
            ) : isIos && isIosOtherBrowser ? (
              <button
                type="button"
                onClick={onCopyLink}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#C41E3A] hover:bg-[#A01729] active:scale-[0.98] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition-all cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'تم نسخ الرابط ✓' : 'نسخ الرابط لـ Safari'}</span>
              </button>
            ) : isIos ? (
              <button
                type="button"
                onClick={onToggleIosSteps}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#C41E3A] hover:bg-[#A01729] active:scale-[0.98] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition-all cursor-pointer"
              >
                <Share className="w-3.5 h-3.5" />
                <span>طريقة التثبيت</span>
                {showIosSteps ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
            ) : isAndroidManual ? (
              <button
                type="button"
                onClick={onInstall}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#C41E3A] hover:bg-[#A01729] active:scale-[0.98] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition-all cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>إعادة المحاولة / الطريقة</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onInstall}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#C41E3A] hover:bg-[#A01729] active:scale-[0.98] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition-all cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>تثبيت الآن</span>
              </button>
            )}

            <button
              type="button"
              onClick={onDismiss}
              className="inline-flex items-center justify-center rounded-xl border border-[#F0D4D8] bg-white hover:bg-[#FFF0F3] px-3 py-2 text-xs font-medium text-[#7A4A50] hover:text-[#2D1215] transition-all cursor-pointer"
            >
              لاحقاً
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Main Component ────────────────────────────────────────────────────────────
export default function PWAInstallPrompt() {
  const { pathname } = useLocation()
  const isAdmin = pathname.startsWith('/admin') || window.location.hostname === 'admin.alborno.shopping'
  const installBrowser = detectInstallBrowser()
  const isMobile = /android|iphone|ipad|ipod|mobile/i.test(window.navigator.userAgent)

  const dismissKey = isAdmin ? ADMIN_DISMISS_KEY : STORE_DISMISS_KEY

  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(() => getCapturedInstallPrompt())
  const deferredPromptRef = useRef<BeforeInstallPromptEvent | null>(getCapturedInstallPrompt())
  const [isVisible, setIsVisible]           = useState(false)
  const [isIos, setIsIos]                   = useState(false)
  const [isIosOtherBrowser, setIsIosOtherBrowser] = useState(false)
  const [isInAppBrowser, setIsInAppBrowser] = useState(false)
  // True when on Android but the browser didn't fire beforeinstallprompt
  // (e.g. Firefox, Samsung Internet after first dismiss, Opera)
  const [isAndroidManual, setIsAndroidManual] = useState(false)
  const [showIosSteps, setShowIosSteps]       = useState(false)
  const [showAndroidSteps, setShowAndroidSteps] = useState(false)
  const [updateAvailable, setUpdateAvailable] = useState(false)
  const [copied, setCopied]                   = useState(false)

  // Listen for PWA updates
  useEffect(() => {
    const handleUpdate = () => setUpdateAvailable(true)
    window.addEventListener('pwa-update-available', handleUpdate)
    return () => window.removeEventListener('pwa-update-available', handleUpdate)
  }, [])

  // The footer provides a permanent entry point to this same install flow.
  useEffect(() => {
    const handleOpenInstall = () => {
      const isStandalone =
        window.matchMedia('(display-mode: standalone)').matches ||
        window.matchMedia('(display-mode: fullscreen)').matches ||
        window.matchMedia('(display-mode: minimal-ui)').matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true ||
        document.referrer.includes('android-app://')
      if (isStandalone) return

      const inApp = detectInAppBrowser()
      if (inApp) setIsInAppBrowser(true)
      if (isIos && !inApp) setShowIosSteps(true)
      setIsVisible(true)
    }

    window.addEventListener('pwa-install-open', handleOpenInstall)
    return () => window.removeEventListener('pwa-install-open', handleOpenInstall)
  }, [isIos])

  useEffect(() => {
    // Already installed as PWA — don't show prompt
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      window.matchMedia('(display-mode: minimal-ui)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true ||
      document.referrer.includes('android-app://')
    if (isStandalone) return

    // Check dismiss cooldown
    const dismissedAt = localStorage.getItem(dismissKey)
    if (dismissedAt) {
      const days = (Date.now() - parseInt(dismissedAt, 10)) / (1000 * 60 * 60 * 24)
      if (days < DISMISS_DAYS) return
    }

    const ua = window.navigator.userAgent.toLowerCase()
    setIsInAppBrowser(detectInAppBrowser())

    // ── iOS ──────────────────────────────────────────────────────────────────
    if (detectIos()) {
      setIsIos(true)
      setIsIosOtherBrowser(detectIosOtherBrowser())
      const t = setTimeout(() => setIsVisible(true), 3500)
      return () => clearTimeout(t)
    }

    // ── Android / Desktop with native install prompt ──────────────────────────
    let manualGuideTimer: ReturnType<typeof setTimeout> | undefined

    const handleInstallPromptReady = () => {
      const promptEvent = getCapturedInstallPrompt()
      if (!promptEvent) return
      deferredPromptRef.current = promptEvent
      setDeferredPrompt(promptEvent)
      setIsAndroidManual(false)
      setShowAndroidSteps(false)
      if (manualGuideTimer) clearTimeout(manualGuideTimer)
      setTimeout(() => setIsVisible(true), 2500)
    }

    // The event can arrive before React effects are mounted. In that case the
    // head/module listener already captured it, so surface the native prompt
    // instead of waiting for (and eventually showing) the manual guide.
    const captured = getCapturedInstallPrompt()
    if (captured) {
      deferredPromptRef.current = captured
      setDeferredPrompt(captured)
      setIsAndroidManual(false)
      setIsVisible(true)
    }

    const handleAppInstalled = () => {
      setIsVisible(false)
      clearCapturedInstallPrompt()
      deferredPromptRef.current = null
      setDeferredPrompt(null)
    }

    window.addEventListener('pwa-install-ready', handleInstallPromptReady)
    window.addEventListener('appinstalled', handleAppInstalled)

    // ── Fallback: show a manual guide only when the native prompt is unavailable ──
    // This covers Android browsers without beforeinstallprompt and desktop Chrome,
    // Edge or Firefox where installation is exposed from the browser menu.
    const isAndroid = /android/i.test(ua)
    const isDesktop = !/android|iphone|ipad|ipod|mobile/i.test(ua)
    if ((isAndroid || isDesktop) && !deferredPromptRef.current) {
      manualGuideTimer = setTimeout(() => {
        if (!deferredPromptRef.current) {
          // Keep the primary action as "تثبيت الآن". The click handler will
          // attempt the native prompt first and reveal the manual guide only
          // when this browser does not expose an install event.
          setIsVisible(true)
        }
      }, 5000)
    }

    return () => {
      window.removeEventListener('pwa-install-ready', handleInstallPromptReady)
      window.removeEventListener('appinstalled', handleAppInstalled)
      if (manualGuideTimer) clearTimeout(manualGuideTimer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dismissKey])

  const handleInstall = async () => {
    const promptEvent = deferredPromptRef.current || deferredPrompt || getCapturedInstallPrompt()
    if (!promptEvent) {
      setIsAndroidManual(true)
      setIsVisible(true)
      setShowAndroidSteps(true)
      return
    }
    try {
      await promptEvent.prompt()
      const choice = await promptEvent.userChoice
      if (choice.outcome === 'accepted') {
        setIsVisible(false)
      } else {
        setIsVisible(false)
        localStorage.setItem(dismissKey, Date.now().toString())
      }
      clearCapturedInstallPrompt()
      deferredPromptRef.current = null
      setDeferredPrompt(null)
    } catch (err) {
      console.error('PWA install error:', err)
      setIsVisible(false)
      clearCapturedInstallPrompt()
      deferredPromptRef.current = null
      setDeferredPrompt(null)
    }
  }

  const handleDismiss = () => {
    setIsVisible(false)
    localStorage.setItem(dismissKey, Date.now().toString())
  }

  const handleCopyLink = () => {
    void navigator.clipboard?.writeText(window.location.href).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    })
  }

  function handleApplyUpdate() {
    navigator.serviceWorker.getRegistration().then(reg => {
      if (reg && reg.waiting) {
        reg.waiting.postMessage({ type: 'SKIP_WAITING' })
      } else {
        window.location.reload()
      }
    })
  }

  return (
    <>
      {/* Update Available Toast */}
      {updateAvailable && (
        <div
          role="alert"
          aria-live="polite"
          className="fixed top-4 inset-x-4 sm:inset-x-auto sm:left-6 z-[60] animate-in fade-in slide-in-from-top-4 duration-300"
        >
          <div className="relative overflow-hidden bg-[#FFF8F5]/96 backdrop-blur-lg text-[#2D1215] p-3.5 sm:p-4 rounded-2xl shadow-[0_18px_40px_-15px_rgba(45,18,21,0.28)] border border-[#F0D4D8] flex items-center justify-between gap-3 max-w-md">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#C41E3A] via-[#A01729] to-[#D4AF37]" />
            <div className="pt-0.5">
              <p className="text-xs font-extrabold text-[#2D1215] m-0">تحديث جديد متوفر للمتجر 🚀</p>
              <p className="text-[11px] text-[#7A4A50] m-0 mt-0.5">اضغط لتحديث المتجر والحصول على أحدث التحسينات</p>
            </div>
            <button
              type="button"
              onClick={handleApplyUpdate}
              className="px-3.5 py-1.5 rounded-xl bg-[#C41E3A] hover:bg-[#A01729] text-white text-xs font-bold shrink-0 transition-colors shadow-xs cursor-pointer"
            >
              تحديث الآن
            </button>
          </div>
        </div>
      )}

      {/* Install Prompt Card */}
      {isVisible && (
        <div
          role="region"
          aria-label="تثبيت التطبيق"
          className={`fixed inset-x-4 sm:inset-x-auto sm:max-w-sm z-50 ${isAdmin ? 'sm:left-6 sm:right-auto bottom-20 sm:bottom-5' : 'sm:left-auto sm:right-6 bottom-4'} animate-in fade-in slide-in-from-bottom-5 duration-300 pointer-events-auto`}
        >
          <PromptCard
            isAdmin={isAdmin}
            isIos={isIos}
            isIosOtherBrowser={isIosOtherBrowser}
            isInAppBrowser={isInAppBrowser}
            installBrowser={installBrowser}
            isMobile={isMobile}
            isAndroidManual={isAndroidManual}
            onInstall={handleInstall}
            onDismiss={handleDismiss}
            showIosSteps={showIosSteps}
            showAndroidSteps={showAndroidSteps}
            onToggleIosSteps={() => setShowIosSteps(p => !p)}
            onCopyLink={handleCopyLink}
            copied={copied}
          />
        </div>
      )}
    </>
  )
}

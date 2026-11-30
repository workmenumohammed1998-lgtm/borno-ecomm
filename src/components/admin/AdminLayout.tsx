import { useState, useEffect, useMemo } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  BarChart3,
  Package,
  Layers,
  ShoppingBag,
  ReceiptText,
  Users,
  Settings,
  LogOut,
  ExternalLink,
  Menu,
  X,
  Calendar,
  Sliders,
  Truck,
  CreditCard,
  MessageCircle,
  Coins,
  ShieldCheck,
  ChevronDown,
  Ticket,
  Sparkles,
  UserCheck,
  History,
  Gift,
  Boxes,
  PenLine,
  Wallet,
  Star,
  WifiOff,
  RefreshCw,
  CloudUpload,
  Database,
} from 'lucide-react'
import type { AdminUser, StaffPermission } from '../../types'
import { hasPermission, hasAnyPermission } from '../../utils/staffRoles'
import { flushOfflineQueue, useOfflineStatus } from '../../utils/offlineSync'
import Modal from '../ui/Modal'
import AdminNotificationButton from './AdminNotificationButton'

interface Props {
  user: AdminUser
  onLogout: () => void
  children: React.ReactNode
  unseenOrdersCount?: number
  onClearUnseenOrders?: () => void
}

export interface SubNavItem {
  id: string
  label: string
  to: string
  icon: React.ComponentType<{ className?: string }>
  permission?: StaffPermission
}

export interface NavItem {
  id: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  to: string
  permission?: StaffPermission
  anyPermissions?: StaffPermission[]
  subItems?: SubNavItem[]
  _dividerBefore?: string   // optional section label shown above this item
}

export const SETTINGS_SUB_ITEMS: SubNavItem[] = [
  { id: 'general',       label: 'عامة والمتجر',          to: '/admin/settings/general',       icon: Sliders,       permission: 'manage_settings' },
  { id: 'communication', label: 'التواصل والطلبات',      to: '/admin/settings/communication', icon: MessageCircle, permission: 'manage_settings' },
  { id: 'payment',       label: 'طرق الدفع والتحصيل',    to: '/admin/settings/payment',       icon: CreditCard,    permission: 'manage_settings' },
  { id: 'shipping',      label: 'الشحن والتوصيل',        to: '/admin/settings/shipping',      icon: Truck,         permission: 'manage_settings' },
  { id: 'currencies',    label: 'العملات والأسعار',      to: '/admin/settings/currencies',    icon: Coins,         permission: 'manage_settings' },
  { id: 'signature',     label: 'التوقيع والاعتماد',     to: '/admin/settings/signature',     icon: PenLine,       permission: 'manage_settings' },
  { id: 'storage',       label: 'مساحة البيانات والملفات', to: '/admin/settings/storage',    icon: Database,      permission: 'manage_settings' },
  { id: 'backup',        label: 'النسخ الاحتياطي',       to: '/admin/settings/backup',        icon: ShieldCheck,   permission: 'manage_backup' },
]

export const ALL_NAV_ITEMS: NavItem[] = [
  // ── 1. الرئيسية والتقارير ──────────────────────
  { id: 'overview',   label: 'لوحة التحكم',           icon: LayoutDashboard, to: '/admin',             _dividerBefore: 'الرئيسية والتقارير' },
  { id: 'analytics',  label: 'تحليل الزيارات',         icon: BarChart3,       to: '/admin/analytics',   permission: 'view_analytics' },

  // ── 2. المبيعات والمالية ──────────────────────
  { id: 'orders',     label: 'الطلبات والمبيعات',      icon: ShoppingBag,     to: '/admin/orders',      permission: 'manage_orders',     _dividerBefore: 'المبيعات والمالية' },
  { id: 'invoices',   label: 'فواتير طلبات المتجر',     icon: ReceiptText,     to: '/admin/invoices',    permission: 'manage_orders' },
  { id: 'wallets',    label: 'المحافظ والتحصيل',       icon: Wallet,          to: '/admin/wallets',     permission: 'manage_wallets' },

  // ── 3. العملاء والتقييمات ─────────────────────
  { id: 'customers',  label: 'الزبائن والعملاء',       icon: Users,           to: '/admin/customers',   permission: 'manage_customers',  _dividerBefore: 'العملاء والتقييمات' },
  { id: 'reviews',    label: 'آراء الزبائن',           icon: Star,            to: '/admin/reviews',     permission: 'manage_reviews' },

  // ── 4. الكتالوج والمخزن ───────────────────────
  { id: 'products',   label: 'الهدايا والمنتجات',      icon: Gift,            to: '/admin/products',    permission: 'manage_products',   _dividerBefore: 'الكتالوج والمخزن' },
  { id: 'categories', label: 'أقسام الهدايا',          icon: Layers,          to: '/admin/categories',  permission: 'manage_categories' },
  { id: 'inventory',  label: 'المخزن وتتبع الدفعات',   icon: Boxes,           to: '/admin/inventory',   permission: 'manage_inventory' },

  // ── 5. التسويق والعروض ────────────────────────
  { id: 'promotions', label: 'العروض الترويجية',       icon: Sparkles,        to: '/admin/promotions',  permission: 'manage_promotions', _dividerBefore: 'التسويق والعروض' },
  { id: 'coupons',    label: 'كوبونات الخصم',          icon: Ticket,          to: '/admin/coupons',     permission: 'manage_coupons' },

  // ── 6. الفريق والنظام ─────────────────────────
  { id: 'staff',      label: 'فريق العمل والصلاحيات',  icon: UserCheck,       to: '/admin/staff',       permission: 'manage_staff',      _dividerBefore: 'الفريق والنظام' },
  { id: 'logs',       label: 'سجل العمليات والنشاط',   icon: History,         to: '/admin/logs',        permission: 'view_logs' },

  // ── 7. الإعدادات والأمان (مع قائمة فرعية) ────
  {
    id: 'settings',
    label: 'إعدادات المتجر',
    icon: Settings,
    to: '/admin/settings',
    anyPermissions: ['manage_settings', 'manage_backup'],
    subItems: SETTINGS_SUB_ITEMS,
    _dividerBefore: 'الإعدادات والأمان',
  },
]

export default function AdminLayout({
  user,
  onLogout,
  children,
  unseenOrdersCount = 0,
}: Props) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [logoutConfirm, setLogoutConfirm] = useState(false)
  const offlineState = useOfflineStatus()
  const [settingsExpanded, setSettingsExpanded] = useState(true)
  const location = useLocation()
  const currentPath = location.pathname

  const accessibleNavItems = useMemo(() => {
    return ALL_NAV_ITEMS
      .filter(item => {
        if (user.isSuperAdmin) return true
        if (item.anyPermissions?.length) return hasAnyPermission(user, item.anyPermissions)
        if (!item.permission) return true
        return hasPermission(user, item.permission)
      })
      .map(item => {
        if (!item.subItems) return item
        const filteredSubs = item.subItems.filter(sub =>
          user.isSuperAdmin || !sub.permission || hasPermission(user, sub.permission)
        )
        const fallbackTo = filteredSubs[0]?.to || item.to
        return { ...item, to: item.id === 'settings' && !hasPermission(user, 'manage_settings') ? fallbackTo : item.to, subItems: filteredSubs }
      })
  }, [user])

  useEffect(() => {
    if (currentPath.startsWith('/admin/settings')) {
      setSettingsExpanded(true)
    }
  }, [currentPath])

  const [currentTime, setCurrentTime] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setCurrentTime(new Date()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  const now = currentTime
  const currentDate = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()} ${now.toLocaleDateString('ar-PS', { weekday: 'long' })} ${now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false })}`

  function isActive(to: string) {
    return to === '/admin' ? currentPath === '/admin' : currentPath.startsWith(to)
  }

  return (
    <div className="min-h-screen bg-[#FFF8F5] text-[#2D1215] flex antialiased overflow-x-hidden font-sans">

      {/* ── Mobile Backdrop ── */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 backdrop-blur-xs z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ══════════════════════════════
          SIDEBAR — Desktop always visible, Mobile drawer
         ══════════════════════════════ */}
      <aside
        className={`fixed top-0 right-0 h-full w-72 bg-white border-l border-[#F0D4D8] shadow-md flex flex-col z-40 transition-transform duration-300 ease-in-out ${
          sidebarOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand Header */}
        <div className="p-4 border-b border-[#F0D4D8] flex items-center justify-between shrink-0 bg-[#FFF0F3]">
          <Link to="/admin" className="flex items-center gap-3 no-underline group" onClick={() => setSidebarOpen(false)}>
            <div className="w-11 h-11 rounded-2xl overflow-hidden shadow-xs border border-[#F0D4D8] group-hover:border-[#C41E3A] transition-all shrink-0 bg-white p-1">
              <img src="/borno-logo.jpg" alt="البورنو" className="w-full h-full object-contain group-hover:scale-105 transition-transform" />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-xl font-black text-[#C41E3A] leading-none truncate">
                البورنو
              </span>
              <span className="text-[10px] tracking-wider text-[#7A4A50] font-bold mt-1">
                لوحة الإدارة الذكية
              </span>
            </div>
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-xl text-[#7A4A50] hover:bg-[#FFF8F5] transition-colors"
            aria-label="إغلاق القائمة"
          >
            <X className="w-5 h-5 text-[#C41E3A]" />
          </button>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="قائمة لوحة التحكم">
          {accessibleNavItems.map(item => {
            const Icon = item.icon
            const active = isActive(item.to)
            const hasSub = Boolean(item.subItems && item.subItems.length > 0)

            return (
              <div key={item.id}>
                {/* Section divider label */}
                {item._dividerBefore && (
                  <div className="flex items-center gap-2 px-1 pt-3 pb-1.5">
                    <span className="text-[9px] font-black uppercase tracking-widest text-[#B07080]">
                      {item._dividerBefore}
                    </span>
                    <div className="flex-1 h-px bg-[#F0D4D8]" />
                  </div>
                )}

                {hasSub ? (
                  <div className="space-y-1">
                    <div
                      className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-sm font-bold transition-all ${
                        active
                          ? 'bg-[#FFF0F3] text-[#C41E3A]'
                          : 'text-[#7A4A50] hover:bg-[#FFF8F5] hover:text-[#2D1215]'
                      }`}
                    >
                      <Link
                        to={item.to}
                        onClick={() => {
                          setSettingsExpanded(true)
                        }}
                        className="flex items-center gap-3 flex-1 no-underline text-inherit"
                      >
                        <Icon className="w-5 h-5 shrink-0 text-[#C41E3A]" />
                        <span className="flex-1">{item.label}</span>
                      </Link>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault()
                          e.stopPropagation()
                          setSettingsExpanded(prev => !prev)
                        }}
                        className="p-1 rounded-lg text-[#C41E3A] hover:bg-[#FFF0F3] transition-colors cursor-pointer"
                        title={settingsExpanded ? 'طي الإعدادات' : 'توسيع الإعدادات'}
                        aria-label={settingsExpanded ? 'طي الأقسام الفرعية' : 'توسيع الأقسام الفرعية'}
                      >
                        <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${settingsExpanded ? 'rotate-180' : ''}`} />
                      </button>
                    </div>

                    {/* Sub-items list */}
                    {settingsExpanded && (
                      <div className="mr-3 pr-2.5 border-r-2 border-[#F0D4D8] space-y-1 py-1">
                        {item.subItems!.map(sub => {
                          const SubIcon = sub.icon
                          const isSubActive = currentPath === sub.to || (sub.id === 'general' && currentPath === '/admin/settings')
                          return (
                            <Link
                              key={sub.id}
                              to={sub.to}
                              onClick={() => setSidebarOpen(false)}
                              className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold transition-all no-underline ${
                                isSubActive
                                  ? 'bg-[#C41E3A] text-white shadow-xs'
                                  : 'text-[#7A4A50] hover:bg-[#FFF8F5] hover:text-[#2D1215]'
                              }`}
                            >
                              <SubIcon className={`w-3.5 h-3.5 shrink-0 ${isSubActive ? 'text-white' : 'text-[#C41E3A]'}`} />
                              <span className="truncate">{sub.label}</span>
                            </Link>
                          )
                        })}
                      </div>
                    )}
                  </div>
                ) : (
                  <Link
                    to={item.to}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-bold transition-all no-underline ${
                      active
                        ? 'bg-[#C41E3A] text-white shadow-xs'
                        : 'text-[#7A4A50] hover:bg-[#FFF8F5] hover:text-[#2D1215]'
                    }`}
                  >
                    <Icon className={`w-5 h-5 shrink-0 ${active ? 'text-white' : 'text-[#C41E3A]'}`} />
                    <span className="flex-1">{item.label}</span>
                    {item.id === 'orders' && unseenOrdersCount > 0 && (
                      <span className={`text-[10px] font-black min-w-[20px] h-5 px-1.5 rounded-full flex items-center justify-center animate-pulse shadow-xs ${
                        active ? 'bg-white text-[#C41E3A]' : 'bg-[#C41E3A] text-white'
                      }`}>
                        {unseenOrdersCount > 99 ? '99+' : unseenOrdersCount}
                      </span>
                    )}
                  </Link>
                )}
              </div>
            )
          })}
        </nav>

        {/* Footer: User Info + Actions */}
        <div className="p-3.5 border-t border-[#F0D4D8] bg-[#FFF8F5] shrink-0 space-y-2.5">
          <div className="bg-white border border-[#F0D4D8] rounded-2xl px-3 py-2 shadow-xs">
            <div className="flex items-center justify-between gap-1 mb-0.5">
              <span className="text-[10px] text-[#7A4A50] font-medium block">المستخدم:</span>
              <span className="text-[10px] px-2 py-0.5 rounded-md font-bold bg-[#FFF0F3] text-[#C41E3A] border border-[#F0D4D8] truncate">
                {user.roleTitle || (user.isSuperAdmin ? 'المدير العام' : 'موظف')}
              </span>
            </div>
            <p className="text-xs font-bold text-[#2D1215] truncate m-0">{user.name || user.email}</p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/"
              target="_blank"
              className="flex-1 rounded-xl bg-white border border-[#F0D4D8] hover:border-[#C41E3A] text-[#2D1215] text-xs font-bold py-2.5 px-3 flex items-center justify-center gap-1.5 no-underline transition-colors shadow-xs"
            >
              <span>معاينة المتجر</span>
              <ExternalLink className="w-3.5 h-3.5 text-[#C41E3A]" />
            </Link>
            <button
              onClick={() => setLogoutConfirm(true)}
              className="rounded-xl border border-[#F0D4D8] bg-white hover:border-red-400 hover:bg-rose-50 text-rose-600 text-xs font-bold p-2.5 transition-colors shadow-xs"
              title="تسجيل الخروج"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* ══════════════════════════════
          MAIN CONTENT AREA
         ══════════════════════════════ */}
      <main className="flex-1 min-w-0 lg:mr-72 min-h-screen flex flex-col">

        {/* Top Header Bar */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-[#F0D4D8] px-4 sm:px-6 py-3 flex items-center justify-between shadow-xs shrink-0">
          <div className="flex items-center gap-3">
            {/* Hamburger — mobile only */}
            <button
              className="lg:hidden p-2 rounded-xl border border-[#F0D4D8] text-[#2D1215] hover:bg-[#FFF8F5] transition-colors"
              onClick={() => setSidebarOpen(true)}
              aria-label="فتح القائمة الجانبية"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Current date */}
            <div className="hidden sm:flex items-center gap-2 text-xs text-[#7A4A50] font-semibold">
              <Calendar className="w-4 h-4 text-[#C41E3A]" />
              <span>{currentDate}</span>
            </div>
          </div>

          {/* Notifications and live connection/sync status */}
          <div className="flex items-center gap-2.5">
            <AdminNotificationButton />

            {offlineState.isSyncing ? (
              <div className="inline-flex items-center gap-1.5 bg-blue-50 border border-blue-200 text-blue-800 text-[11px] font-bold px-3 py-1 rounded-full shadow-xs">
                <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span>جاري المزامنة ({offlineState.pendingCount})...</span>
              </div>
            ) : !offlineState.isOnline ? (
              <div
                className="inline-flex items-center gap-1.5 bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-bold px-3 py-1 rounded-full shadow-xs"
                title="تعمل الآن في وضع الأوفلاين — التعديلات محفوظة محلياً وستُرفع عند عودة الاتصال"
              >
                <WifiOff className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>وضع الأوفلاين</span>
                {offlineState.pendingCount > 0 && (
                  <span className="bg-amber-600 text-white text-[10px] font-black px-1.5 py-0.2 rounded-full">
                    {offlineState.pendingCount}
                  </span>
                )}
              </div>
            ) : offlineState.pendingCount > 0 ? (
              <button
                type="button"
                onClick={() => { void flushOfflineQueue() }}
                className="inline-flex items-center gap-1.5 bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-bold px-3 py-1 rounded-full shadow-xs transition-colors cursor-pointer"
                title="انقر لمزامنة العمليات المعلقة الآن"
              >
                <CloudUpload className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>مزامنة ({offlineState.pendingCount})</span>
              </button>
            ) : (
              <div className="inline-flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold px-3 py-1 rounded-full shadow-xs">
                <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse shrink-0" />
                <span className="hidden xs:inline">متصل بقاعدة البيانات</span>
                <span className="xs:hidden">متصل</span>
              </div>
            )}
          </div>
        </header>

        {/* Offline / Pending Sync Banner inside Admin */}
        {(!offlineState.isOnline || offlineState.pendingCount > 0) && (
          <div className={`px-4 sm:px-6 py-2.5 border-b text-xs font-bold flex flex-wrap items-center justify-between gap-2 ${
            !offlineState.isOnline
              ? 'bg-amber-50 border-amber-200 text-amber-950'
              : 'bg-blue-50 border-blue-200 text-blue-950'
          }`}>
            <div className="flex items-center gap-2">
              {!offlineState.isOnline ? (
                <WifiOff className="w-4 h-4 text-amber-600 shrink-0" />
              ) : (
                <CloudUpload className="w-4 h-4 text-blue-600 shrink-0" />
              )}
              <span>
                {!offlineState.isOnline
                  ? `أنت تعمل في وضع الأوفلاين — تعديلاتك محفوظة محلياً${offlineState.pendingCount > 0 ? ` (${offlineState.pendingCount} عمليات معلقة)` : ''} وستُرفع وتُحدّث تلقائياً فور عودة الإنترنت.`
                  : offlineState.isSyncing
                  ? `جاري مزامنة ${offlineState.pendingCount} عمليات معلقة مع قاعدة البيانات...`
                  : `توجد ${offlineState.pendingCount} عمليات محفوظة محلياً بانتظار المزامنة.`}
              </span>
            </div>
            {offlineState.isOnline && !offlineState.isSyncing && offlineState.pendingCount > 0 && (
              <button
                type="button"
                onClick={() => { void flushOfflineQueue() }}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>مزامنة الآن</span>
              </button>
            )}
          </div>
        )}

        {/* Page Content */}
        <div className="p-4 sm:p-6 lg:p-8 flex-1 min-w-0">
          {children}
        </div>
      </main>

      {/* ══════════════════════════════
          LOGOUT CONFIRMATION DIALOG
         ══════════════════════════════ */}
      {logoutConfirm && (
        <Modal onClose={() => setLogoutConfirm(false)} size="sm" className="p-0 overflow-hidden border border-[#F0D4D8]">
          <div className="bg-white p-6 sm:p-8 text-center" dir="rtl">
            <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center mx-auto mb-4">
              <LogOut className="w-6 h-6 stroke-[2]" />
            </div>
            <h3 className="text-xl sm:text-2xl font-black text-[#2D1215] m-0 mb-2">
              تسجيل الخروج
            </h3>
            <p className="text-xs text-[#7A4A50] mb-6 leading-relaxed font-medium">
              هل أنت متأكد من رغبتك في تسجيل الخروج من لوحة إدارة البورنو؟
            </p>
            <div className="flex flex-col-reverse sm:flex-row items-stretch gap-3">
              <button
                onClick={() => setLogoutConfirm(false)}
                className="flex-1 py-3 rounded-2xl border border-[#F0D4D8] text-xs font-bold text-[#7A4A50] hover:bg-[#FFF8F5] transition-colors"
              >
                إلغاء
              </button>
              <button
                onClick={onLogout}
                className="flex-1 py-3 rounded-2xl bg-[#C41E3A] hover:bg-[#A01729] text-white text-xs font-bold shadow-sm transition-colors"
              >
                نعم، تسجيل الخروج
              </button>
            </div>
          </div>
        </Modal>
      )}

    </div>
  )
}

import { useState, useEffect, useMemo } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { formatAdminDateTime } from '../../utils/adminDate'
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
  ChevronLeft,
  ChevronRight,
  Ticket,
  BadgePercent,
  Megaphone,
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
  Download,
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

export const SETTINGS_ACCESS_PERMISSIONS: StaffPermission[] = [
  'manage_settings',
  'settings_general',
  'settings_shipping',
  'settings_payment',
  'settings_communication',
  'settings_currencies',
  'settings_signature',
  'settings_storage',
  'manage_backup',
]

export const SETTINGS_EDIT_PERMISSIONS: StaffPermission[] = SETTINGS_ACCESS_PERMISSIONS.filter(permission => permission !== 'manage_backup')

export const SETTINGS_SUB_ITEMS: SubNavItem[] = [
  { id: 'general', label: 'عامة والمتجر', to: '/admin/settings/general', icon: Sliders, permission: 'settings_general' },
  { id: 'communication', label: 'التواصل والطلبات', to: '/admin/settings/communication', icon: MessageCircle, permission: 'settings_communication' },
  { id: 'payment', label: 'طرق الدفع والتحصيل', to: '/admin/settings/payment', icon: CreditCard, permission: 'settings_payment' },
  { id: 'shipping', label: 'الشحن والتوصيل', to: '/admin/settings/shipping', icon: Truck, permission: 'settings_shipping' },
  { id: 'currencies', label: 'العملات والأسعار', to: '/admin/settings/currencies', icon: Coins, permission: 'settings_currencies' },
  { id: 'signature', label: 'التوقيع والاعتماد', to: '/admin/settings/signature', icon: PenLine, permission: 'settings_signature' },
  { id: 'storage', label: 'مساحة البيانات والملفات', to: '/admin/settings/storage', icon: Database, permission: 'settings_storage' },
  { id: 'backup', label: 'النسخ الاحتياطي', to: '/admin/settings/backup', icon: ShieldCheck, permission: 'manage_backup' },
]

export const ALL_NAV_ITEMS: NavItem[] = [
  // ── 1. الرئيسية والتقارير ──────────────────────
  { id: 'overview', label: 'لوحة التحكم', icon: LayoutDashboard, to: '/admin', _dividerBefore: 'الرئيسية والتقارير' },
  { id: 'analytics', label: 'تحليل الزيارات', icon: BarChart3, to: '/admin/analytics', permission: 'view_analytics' },

  // ── 2. المبيعات والمالية ──────────────────────
  { id: 'orders', label: 'الطلبات والمبيعات', icon: ShoppingBag, to: '/admin/orders', permission: 'manage_orders', _dividerBefore: 'المبيعات والمالية' },
  { id: 'invoices', label: 'فواتير طلبات المتجر', icon: ReceiptText, to: '/admin/invoices', permission: 'manage_orders' },
  { id: 'wallets', label: 'المحافظ والتحصيل', icon: Wallet, to: '/admin/wallets', permission: 'manage_wallets' },

  // ── 3. الكتالوج والمخزن ───────────────────────
  { id: 'products', label: 'الهدايا والمنتجات', icon: Gift, to: '/admin/products', permission: 'manage_products', _dividerBefore: 'الكتالوج والمخزن' },
  { id: 'categories', label: 'أقسام الهدايا', icon: Layers, to: '/admin/categories', permission: 'manage_categories' },
  { id: 'packaging', label: 'أنواع التغليف', icon: Package, to: '/admin/packaging', permission: 'manage_products' },
  { id: 'inventory', label: 'المخزن وتتبع الدفعات', icon: Boxes, to: '/admin/inventory', permission: 'manage_inventory' },

  // ── 4. العملاء والتقييمات ─────────────────────
  { id: 'customers', label: 'الزبائن والعملاء', icon: Users, to: '/admin/customers', permission: 'manage_customers', _dividerBefore: 'العملاء والتقييمات' },
  { id: 'reviews', label: 'آراء الزبائن', icon: Star, to: '/admin/reviews', permission: 'manage_reviews' },

  // ── 5. التسويق والعروض ────────────────────────
  { id: 'promotions', label: 'العروض الترويجية', icon: Megaphone, to: '/admin/promotions', permission: 'manage_promotions', _dividerBefore: 'التسويق والعروض' },
  { id: 'coupons', label: 'كوبونات الخصم', icon: Ticket, to: '/admin/coupons', permission: 'manage_coupons' },
  { id: 'discounts', label: 'إدارة الخصومات والعروض', icon: BadgePercent, to: '/admin/discounts', permission: 'manage_discounts' },

  // ── 6. الفريق والنظام ─────────────────────────
  { id: 'staff', label: 'فريق العمل والصلاحيات', icon: UserCheck, to: '/admin/staff', permission: 'manage_staff', _dividerBefore: 'الفريق والنظام' },
  { id: 'logs', label: 'سجل العمليات والنشاط', icon: History, to: '/admin/logs', permission: 'view_logs' },

  // ── 7. الإعدادات والأمان (مع قائمة فرعية) ────
  {
    id: 'settings',
    label: 'إعدادات المتجر',
    icon: Settings,
    to: '/admin/settings',
    anyPermissions: SETTINGS_ACCESS_PERMISSIONS,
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
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('borno_admin_sidebar_collapsed') === 'true'
    } catch {
      return false
    }
  })
  const [logoutConfirm, setLogoutConfirm] = useState(false)

  function toggleSidebarCollapse() {
    setSidebarCollapsed(prev => {
      const next = !prev
      try {
        localStorage.setItem('borno_admin_sidebar_collapsed', String(next))
      } catch {
        // Ignore storage errors
      }
      return next
    })
  }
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
  const currentDate = formatAdminDateTime(now)

  function isActive(to: string) {
    return to === '/admin' ? currentPath === '/admin' : currentPath.startsWith(to)
  }

  const currentPageMeta = useMemo(() => {
    for (const item of accessibleNavItems) {
      if (item.subItems) {
        const subMatch = item.subItems.find(
          sub => currentPath === sub.to || (sub.id === 'general' && currentPath === '/admin/settings')
        )
        if (subMatch) {
          return { parentLabel: item.label, label: subMatch.label, icon: subMatch.icon }
        }
      }
      if (item.to === '/admin' ? currentPath === '/admin' : currentPath.startsWith(item.to)) {
        return { parentLabel: null as string | null, label: item.label, icon: item.icon }
      }
    }
    return { parentLabel: null as string | null, label: 'لوحة التحكم', icon: LayoutDashboard }
  }, [accessibleNavItems, currentPath])

  const userInitial = (user.name || user.email || 'أ').trim().charAt(0).toUpperCase()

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
          SIDEBAR — Luxury Collapsible Sidebar
         ══════════════════════════════ */}
      <aside
        className={`fixed top-0 right-0 h-full w-72 ${sidebarCollapsed ? 'lg:w-20' : 'lg:w-72'} bg-gradient-to-b from-white via-white to-[#FFF9F7] border-l border-[#EED2D7] shadow-[-10px_0_36px_-18px_rgba(45,18,21,0.16)] flex flex-col z-40 transition-all duration-300 ease-in-out ${sidebarOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'
          }`}
      >
        {/* Clear, always-visible Desktop Collapse/Expand Edge Handle */}
        <button
          type="button"
          onClick={toggleSidebarCollapse}
          className="hidden lg:flex items-center justify-center absolute top-6 -left-4 z-50 w-8 h-8 rounded-full bg-white border-2 border-[#EED2D7] ring-2 ring-[#FFF8F5] text-[#C41E3A] shadow-[0_6px_16px_-4px_rgba(196,30,58,0.3)] hover:bg-gradient-to-br hover:from-[#C41E3A] hover:to-[#A01729] hover:text-white hover:border-[#C41E3A] hover:scale-105 transition-all cursor-pointer"
          title={sidebarCollapsed ? 'توسيع القائمة الجانبية' : 'طي القائمة الجانبية'}
          aria-label={sidebarCollapsed ? 'توسيع القائمة الجانبية' : 'طي القائمة الجانبية'}
        >
          {sidebarCollapsed ? <ChevronLeft className="w-4 h-4 stroke-[2.5]" /> : <ChevronRight className="w-4 h-4 stroke-[2.5]" />}
        </button>

        {/* Top subtle gold accent hairline */}
        <div className="h-[2.5px] w-full bg-gradient-to-l from-[#C41E3A] via-[#D4AF37] to-[#C41E3A]/60 shrink-0" aria-hidden="true" />

        {/* Brand Header */}
        <div className={`p-4 ${sidebarCollapsed ? 'lg:px-3 lg:justify-center' : 'justify-between'} border-b border-[#F0D4D8] flex items-center justify-between shrink-0 bg-gradient-to-br from-[#FFF5F7] via-[#FFF0F3] to-[#FDF6EC] gap-2`}>
          <Link
            to="/admin"
            title="لوحة التحكم — البورنو"
            className={`flex items-center gap-3 no-underline group min-w-0 ${sidebarCollapsed ? 'lg:justify-center' : ''}`}
            onClick={() => setSidebarOpen(false)}
          >
            <div className="w-11 h-11 rounded-2xl overflow-hidden shadow-[0_6px_16px_-6px_rgba(196,30,58,0.3)] border border-[#E8C5CC] ring-2 ring-[#D4AF37]/30 group-hover:ring-[#D4AF37]/60 group-hover:border-[#C41E3A] transition-all shrink-0 bg-white p-1">
              <img src="/borno-logo.jpg" alt="البورنو" className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300" />
            </div>
            <div className={`flex flex-col min-w-0 ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
              <span className="text-xl font-black text-[#2D1215] leading-none truncate tracking-tight">
                البورنو
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] tracking-wider text-[#8C525A] font-bold mt-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#D4AF37] shrink-0" />
                <span>لوحة الإدارة الذكية</span>
              </span>
            </div>
          </Link>

          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-xl bg-white/80 border border-[#F0D4D8] text-[#7A4A50] hover:bg-white transition-colors"
            aria-label="إغلاق القائمة"
          >
            <X className="w-5 h-5 text-[#C41E3A]" />
          </button>
        </div>

        {/* Navigation Items */}
        <nav className={`flex-1 p-3 ${sidebarCollapsed ? 'lg:px-2' : ''} space-y-1 overflow-y-auto no-scrollbar`} aria-label="قائمة لوحة التحكم">
          {accessibleNavItems.map(item => {
            const Icon = item.icon
            const active = isActive(item.to)
            const hasSub = Boolean(item.subItems && item.subItems.length > 0)

            return (
              <div key={item.id}>
                {/* Section divider label */}
                {item._dividerBefore && (
                  <>
                    <div className={`flex items-center gap-2 px-1.5 pt-3.5 pb-1.5 ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
                      <span className="w-1 h-1 rounded-full bg-[#D4AF37] shrink-0" />
                      <span className="text-[10px] font-extrabold tracking-wide text-[#9D6B72]">
                        {item._dividerBefore}
                      </span>
                      <div className="flex-1 h-px bg-gradient-to-l from-[#F0D4D8] to-transparent" />
                    </div>
                    {sidebarCollapsed && (
                      <div className="hidden lg:block h-px bg-[#F0D4D8]/80 my-2.5 mx-2.5" aria-hidden="true" />
                    )}
                  </>
                )}

                {hasSub ? (
                  <div className="space-y-1">
                    <div
                      className={`flex items-center justify-between px-2.5 py-2 ${sidebarCollapsed ? 'lg:justify-center lg:px-0 lg:w-12 lg:h-11 lg:mx-auto' : ''} rounded-2xl text-[13px] font-bold transition-all ${active
                        ? sidebarCollapsed
                          ? 'bg-[#FFF0F3] lg:bg-gradient-to-l lg:from-[#C41E3A] lg:to-[#A01729] text-[#C41E3A] lg:text-white lg:shadow-[0_8px_18px_-8px_rgba(196,30,58,0.55)] lg:ring-1 lg:ring-[#D4AF37]/30'
                          : 'bg-[#FFF0F3] text-[#C41E3A] border border-[#F0D4D8]'
                        : 'text-[#6A3B42] hover:bg-[#FFF5F7] hover:text-[#2D1215]'
                        }`}
                    >
                      <Link
                        to={item.to}
                        title={item.label}
                        onClick={() => {
                          setSettingsExpanded(true)
                          setSidebarOpen(false)
                        }}
                        className={`flex items-center gap-2.5 flex-1 no-underline text-inherit ${sidebarCollapsed ? 'lg:justify-center lg:h-full' : ''}`}
                      >
                        <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                          active
                            ? sidebarCollapsed
                              ? 'bg-[#FFF0F3] lg:bg-white/15 text-[#C41E3A] lg:text-white'
                              : 'bg-white text-[#C41E3A] shadow-2xs'
                            : 'bg-[#FFF5F7] text-[#C41E3A]'
                        }`}>
                          <Icon className="w-4 h-4 shrink-0" />
                        </span>
                        <span className={`flex-1 truncate ${sidebarCollapsed ? 'lg:hidden' : ''}`}>{item.label}</span>
                      </Link>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault()
                          e.stopPropagation()
                          setSettingsExpanded(prev => !prev)
                        }}
                        className={`p-1 rounded-lg text-[#C41E3A] hover:bg-white/80 transition-colors cursor-pointer ${sidebarCollapsed ? 'lg:hidden' : ''}`}
                        title={settingsExpanded ? 'طي الإعدادات' : 'توسيع الإعدادات'}
                        aria-label={settingsExpanded ? 'طي الأقسام الفرعية' : 'توسيع الأقسام الفرعية'}
                      >
                        <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${settingsExpanded ? 'rotate-180' : ''}`} />
                      </button>
                    </div>

                    {/* Sub-items list */}
                    {settingsExpanded && (
                      <div className={`mr-4 pr-2.5 border-r-2 border-[#F0D4D8] space-y-1 py-1 ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
                        {item.subItems!.map(sub => {
                          const SubIcon = sub.icon
                          const isSubActive = currentPath === sub.to || (sub.id === 'general' && currentPath === '/admin/settings')
                          return (
                            <Link
                              key={sub.id}
                              to={sub.to}
                              onClick={() => setSidebarOpen(false)}
                              className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold transition-all no-underline ${isSubActive
                                ? 'bg-gradient-to-l from-[#C41E3A] to-[#A01729] text-white shadow-[0_6px_14px_-6px_rgba(196,30,58,0.5)] ring-1 ring-[#D4AF37]/25'
                                : 'text-[#7A4A50] hover:bg-[#FFF5F7] hover:text-[#2D1215]'
                                }`}
                            >
                              <SubIcon className={`w-3.5 h-3.5 shrink-0 ${isSubActive ? 'text-white' : 'text-[#C41E3A]'}`} />
                              <span className={`truncate ${isSubActive ? 'text-white' : ''}`}>{sub.label}</span>
                            </Link>
                          )
                        })}
                      </div>
                    )}
                  </div>
                ) : (
                  <Link
                    to={item.to}
                    title={item.label}
                    onClick={() => setSidebarOpen(false)}
                    className={`group/nav relative flex items-center gap-2.5 px-2.5 py-2 ${sidebarCollapsed ? 'lg:justify-center lg:px-0 lg:w-12 lg:h-11 lg:mx-auto' : ''} rounded-2xl text-[13px] font-bold transition-all no-underline ${active
                      ? 'bg-gradient-to-l from-[#C41E3A] to-[#A01729] text-white shadow-[0_8px_18px_-8px_rgba(196,30,58,0.55)] ring-1 ring-[#D4AF37]/30'
                      : 'text-[#6A3B42] hover:bg-[#FFF5F7] hover:text-[#2D1215]'
                      }`}
                  >
                    <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                      active
                        ? 'bg-white/15 text-white'
                        : 'bg-[#FFF5F7] text-[#C41E3A] group-hover/nav:bg-white group-hover/nav:shadow-2xs'
                    }`}>
                      <Icon className="w-4 h-4 shrink-0" />
                    </span>
                    <span className={`flex-1 truncate ${active ? 'text-white' : ''} ${sidebarCollapsed ? 'lg:hidden' : ''}`}>{item.label}</span>
                    {item.id === 'orders' && unseenOrdersCount > 0 && (
                      <span className={`text-[10px] font-black min-w-[20px] h-5 px-1.5 rounded-full flex items-center justify-center animate-pulse shadow-xs ${
                        sidebarCollapsed ? 'lg:absolute lg:-top-1 lg:-left-1 lg:min-w-[18px] lg:h-[18px] lg:px-1 lg:text-[9px]' : ''
                      } ${active ? 'bg-white text-[#C41E3A]' : 'bg-[#C41E3A] text-white'}`}>
                        {unseenOrdersCount > 99 ? '99+' : unseenOrdersCount}
                      </span>
                    )}
                  </Link>
                )}
              </div>
            )
          })}
        </nav>

        {/* Footer: Luxury User Card + Actions */}
        <div className={`p-3.5 ${sidebarCollapsed ? 'lg:p-2.5' : ''} border-t border-[#F0D4D8] bg-gradient-to-t from-[#FDF4EC] to-[#FFF8F5] shrink-0 space-y-2.5`}>
          <div className={`bg-white border border-[#EED2D7] rounded-2xl p-2.5 shadow-2xs flex items-center gap-2.5 ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#C41E3A] to-[#8E1126] text-white font-black text-sm flex items-center justify-center shrink-0 ring-2 ring-[#D4AF37]/35 shadow-xs">
              {userInitial}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1 mb-0.5">
                <p className="text-xs font-extrabold text-[#2D1215] truncate m-0">{user.name || user.email}</p>
              </div>
              <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-bold bg-gradient-to-r from-[#FFF0F3] to-[#FDF6EC] text-[#9E1B32] border border-[#D4AF37]/35 truncate max-w-full">
                <span className="w-1.5 h-1.5 rounded-full bg-[#D4AF37] shrink-0" />
                {user.roleTitle || (user.isSuperAdmin ? 'المدير العام' : 'موظف')}
              </span>
            </div>
          </div>

          {sidebarCollapsed && (
            <div
              className="hidden lg:flex w-10 h-10 mx-auto rounded-xl bg-gradient-to-br from-[#C41E3A] to-[#8E1126] text-white font-black text-sm items-center justify-center ring-2 ring-[#D4AF37]/35 shadow-xs"
              title={`${user.name || user.email} — ${user.roleTitle || (user.isSuperAdmin ? 'المدير العام' : 'موظف')}`}
            >
              {userInitial}
            </div>
          )}

          <div className={`flex items-center gap-2 ${sidebarCollapsed ? 'lg:flex-col' : ''}`}>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event('pwa-install-open'))}
              className={`rounded-xl border border-[#EED2D7] bg-white hover:border-[#D4AF37] hover:bg-[#FFFDF9] text-[#9E1B32] text-xs font-bold p-2.5 ${sidebarCollapsed ? 'lg:w-11 lg:h-10 lg:flex lg:items-center lg:justify-center' : 'flex-1'} transition-all shadow-2xs cursor-pointer flex items-center justify-center gap-1.5`}
              title="تثبيت لوحة الإدارة كتطبيق"
              aria-label="تثبيت لوحة الإدارة كتطبيق"
            >
              <span className={sidebarCollapsed ? 'lg:hidden' : ''}>تثبيت لوحة الإدارة</span>
              <Download className="w-4 h-4 shrink-0" />
            </button>
            <Link
              to="/"
              target="_blank"
              title="معاينة المتجر"
              className={`flex-1 rounded-xl bg-white border border-[#EED2D7] hover:border-[#D4AF37] hover:bg-[#FFFDF9] text-[#2D1215] text-xs font-bold py-2.5 px-3 ${sidebarCollapsed ? 'lg:w-11 lg:h-10 lg:p-0 lg:flex-none' : ''} flex items-center justify-center gap-1.5 no-underline transition-all shadow-2xs`}
            >
              <span className={sidebarCollapsed ? 'lg:hidden' : ''}>معاينة المتجر</span>
              <ExternalLink className="w-3.5 h-3.5 text-[#C41E3A] shrink-0" />
            </Link>
            <button
              onClick={() => setLogoutConfirm(true)}
              className={`rounded-xl border border-[#EED2D7] bg-white hover:border-rose-300 hover:bg-rose-50 text-rose-600 text-xs font-bold p-2.5 ${sidebarCollapsed ? 'lg:w-11 lg:h-10 lg:flex lg:items-center lg:justify-center' : ''} transition-all shadow-2xs cursor-pointer`}
              title="تسجيل الخروج"
              aria-label="تسجيل الخروج"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* ══════════════════════════════
          MAIN CONTENT AREA
         ══════════════════════════════ */}
      <main className={`flex-1 min-w-0 ${sidebarCollapsed ? 'lg:mr-20' : 'lg:mr-72'} min-h-screen flex flex-col transition-all duration-300 ease-in-out`}>

        {/* Top Luxury Navbar */}
        <header className="sticky top-0 z-20 bg-white/85 backdrop-blur-xl border-b border-[#EED2D7] px-4 sm:px-6 py-3 flex items-center justify-between gap-3 shadow-[0_8px_24px_-18px_rgba(45,18,21,0.18)] shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            {/* Hamburger — mobile only */}
            <button
              className="lg:hidden p-2 rounded-xl bg-[#FFF8F5] border border-[#F0D4D8] text-[#2D1215] hover:border-[#C41E3A]/40 transition-colors"
              onClick={() => setSidebarOpen(true)}
              aria-label="فتح القائمة الجانبية"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Active Page Breadcrumb Pill */}
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#FFF0F3] to-[#FDF6EC] border border-[#F0D4D8] flex items-center justify-center text-[#C41E3A] shrink-0 shadow-2xs">
                <currentPageMeta.icon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                {currentPageMeta.parentLabel && (
                  <span className="hidden md:block text-[10px] font-bold text-[#9D6B72] leading-none mb-0.5 truncate">
                    {currentPageMeta.parentLabel}
                  </span>
                )}
                <h1 className="text-xs sm:text-sm font-black text-[#2D1215] m-0 truncate leading-tight">
                  {currentPageMeta.label}
                </h1>
              </div>
            </div>

            {/* Current date pill */}
            <div className="hidden xl:inline-flex items-center gap-2 text-[11px] text-[#7A4A50] font-semibold bg-[#FFF8F5] border border-[#F0D4D8] rounded-full px-3 py-1.5 mr-1 shrink-0">
              <Calendar className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>{currentDate}</span>
            </div>
          </div>

          {/* Notifications and live connection/sync status */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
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
          <div className={`px-4 sm:px-6 py-2.5 border-b text-xs font-bold flex flex-wrap items-center justify-between gap-2 ${!offlineState.isOnline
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
        <div className="p-3 sm:p-4 lg:p-6 flex-1 min-w-0">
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

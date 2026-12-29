// @ts-nocheck
import { useState, useEffect, useMemo, useRef, lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom'
import './index.css'

import type { AdminUser, Product, Category, Order, OrderStatus, PaymentStatus, SiteSettings, Invoice, InvoiceDraft, InvoiceSignature, Coupon, Promotion, ProductVariant, InventoryBatch, InventoryTransaction, CustomerReview } from './types'
import { DEFAULT_SITE_SETTINGS } from './types'
import { getDeliveryCityFee, isCashOnDelivery } from './utils/paymentUtils'
import { MOCK_PRODUCTS, MOCK_CATEGORIES } from './data'

import {
  subscribeToProducts,
  subscribeToCategories,
  subscribeToOrders,
  deleteSubscriber,
  addProduct,
  updateProduct,
  reorderProducts,
  deleteProduct,
  deleteStorageUrls,
  addCategory,
  updateCategory,
  deleteCategory,
  syncProductsCategoryName,
  moveProductsToCategoryAndDeleteCategory,
  addOrder,
  atomicOrdersEnabled,
  cancelOrderAndRestoreStock,
  updateOrderStatus,
  updateOrder,
  deleteOrder,
  subscribeToInvoices,
  addInvoice,
  updateInvoice,
  deleteInvoice,
  subscribeToCoupons,
  addCoupon,
  updateCoupon,
  deleteCoupon,
  subscribeToPromotions,
  addPromotion,
  updatePromotion,
  deletePromotion,
  subscribeToPublicReviews,
  subscribeToAllReviews,
  updateReviewVisibility,
  deleteReview,
  subscribeToInventoryBatches,
  refreshInventoryBatches,
  receiveInventoryStock,
  adjustInventoryStock,
  deleteInventoryBatch,
  deleteInventoryTransaction,
  subscribeToInventoryTransactions,
  refreshInventoryTransactions,
  refreshProducts,
  seedInitialDatabase,
  clearAllData
} from './dataService'

import { subscribeToSiteSettings, updateSiteSettings, patchSiteSettings, signOutAdmin, observeAdminAuth, ADMIN_EMAIL } from './dataService'
import { isAuthError } from './supabase'

import { useCart } from './hooks/useCart'
import { useFavorites } from './hooks/useFavorites'
import { useToast } from './hooks/useToast'
import { getPublicCategories } from './utils/catalog'
import { getFreeShippingStatus, getEffectiveCartItemPrice } from './utils/commerce'
import { getPickupTimeRange } from './utils/pickupTime'
import { normalizeWhatsAppNumber } from './utils/whatsapp'

function createCheckoutOrderId(): string {
  const runtimeCrypto = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined
  if (runtimeCrypto && typeof runtimeCrypto.randomUUID === 'function') {
    return runtimeCrypto.randomUUID()
  }
  // randomUUID is unavailable on some localhost/in-app browser contexts.
  return `ORD-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}-${Math.random().toString(36).slice(2, 10)}`.toUpperCase()
}
import { notifyNewOrder, sendTelegramOrderAlert } from './utils/adminNotifications'

import Navbar from './components/layout/Navbar'
import Footer from './components/layout/Footer'
import WhatsAppFloatingButton from './components/store/WhatsAppFloatingButton'
import ToastContainer from './components/ui/Toast'
import PWAInstallPrompt from './components/ui/PWAInstallPrompt'

import StorePage from './pages/StorePage'
import ProductsPage from './pages/ProductsPage'
import CategoriesPage from './pages/CategoriesPage'
import TrackOrderPage from './pages/TrackOrderPage'
import { saveRecentOrder } from './utils/recentOrders'

import AdminLayout, { SETTINGS_ACCESS_PERMISSIONS, SETTINGS_EDIT_PERMISSIONS } from './components/admin/AdminLayout'
import { recordPageVisit } from './utils/analyticsService'
import { recordAuditLog } from './utils/staffService'
import { hasAnyPermission, hasPermission } from './utils/staffRoles'
import type { StaffPermission, SelectedPackaging } from './types'

const AdminOverview = lazy(() => import('./components/admin/AdminOverview'))
const AdminAnalytics = lazy(() => import('./components/admin/AdminAnalytics'))
const AdminProducts = lazy(() => import('./components/admin/AdminProducts'))
const AdminInventory = lazy(() => import('./components/admin/AdminInventory'))
const AdminCategories = lazy(() => import('./components/admin/AdminCategories'))
const AdminPackaging = lazy(() => import('./components/admin/AdminPackaging'))
const AdminOrders = lazy(() => import('./components/admin/AdminOrders'))
const AdminInvoices = lazy(() => import('./components/admin/AdminInvoices'))
const AdminWallets = lazy(() => import('./components/admin/AdminWallets'))
const AdminCustomers = lazy(() => import('./components/admin/AdminCustomers'))
const AdminReviews = lazy(() => import('./components/admin/AdminReviews'))
const AdminStaff = lazy(() => import('./components/admin/AdminStaff'))
const AdminLogs = lazy(() => import('./components/admin/AdminLogs'))
const AdminLogin = lazy(() => import('./components/admin/AdminLogin'))
const AdminSettings = lazy(() => import('./components/admin/AdminSettings'))
const AdminCoupons = lazy(() => import('./components/admin/AdminCoupons'))
const AdminDiscounts = lazy(() => import('./components/admin/AdminDiscounts'))
const AdminPromotions = lazy(() => import('./components/admin/AdminPromotions'))
import CheckoutModal from './components/store/CheckoutModal'
import OrderConfirmationModal from './components/store/OrderConfirmationModal'
import OfflineBanner from './components/store/OfflineBanner'
import type { CheckoutCurrencyDetails, CheckoutCustomerDetails } from './components/store/CheckoutModal'
import { CurrencyProvider } from './context/CurrencyContext'
import { PackagingProvider } from './context/PackagingContext'
import {
  enqueueOfflineAction,
  isNetworkError,
  loadOfflineCache,
  registerOfflineSyncExecutor,
  reportNetworkOnline,
  saveOfflineCache,
  type OfflineQueueItem,
} from './utils/offlineSync'

// React Router does not restore native browser anchor scrolling after a client-side
// navigation. This also makes every category/search route start at its own header.
function ScrollManager() {
  const { pathname, search, hash } = useLocation()

  useEffect(() => {
    recordPageVisit(pathname)

    if (hash) {
      const targetId = decodeURIComponent(hash.slice(1))
      let frame = 0
      let attempts = 0
      const scrollWhenReady = () => {
        const target = document.getElementById(targetId)
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' })
          return
        }
        // The home page can still be loading its products when the navigation
        // occurs. Retry briefly until the anchored section is mounted.
        if (attempts++ < 20) frame = requestAnimationFrame(scrollWhenReady)
      }
      frame = requestAnimationFrame(scrollWhenReady)
      return () => cancelAnimationFrame(frame)
    }

    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [pathname, search, hash])

  return null
}

// Dynamically swap the PWA manifest and theme meta so that the admin can install a separate
// PWA shortcut that opens directly on /admin with admin theme, title, and manifest.
function ManifestSwitcher() {
  const { pathname } = useLocation()

  useEffect(() => {
    const isAdmin = pathname.startsWith('/admin') || window.location.hostname === 'admin.alborno.shopping'
    const manifestHref = isAdmin ? '/manifest-admin.webmanifest' : '/manifest.webmanifest'
    let link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')
    if (!link) {
      link = document.createElement('link')
      link.rel = 'manifest'
      document.head.appendChild(link)
    }
    if (link.getAttribute('href') !== manifestHref) {
      link.setAttribute('href', manifestHref)
    }

    // Sync theme-color meta tag
    const themeColor = isAdmin ? '#080D18' : '#C41E3A'
    let metaTheme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (metaTheme && metaTheme.content !== themeColor) {
      metaTheme.content = themeColor
    }

    // Sync apple-mobile-web-app-title
    const appTitle = isAdmin ? 'البورنو — لوحة الإدارة' : 'البورنو للهدايا والتغليف'
    let metaTitle = document.querySelector<HTMLMetaElement>('meta[name="apple-mobile-web-app-title"]')
    if (metaTitle && metaTitle.content !== appTitle) {
      metaTitle.content = appTitle
    }
  }, [pathname])

  return null
}

function RouteLoadingFallback() {
  return (
    <div className="min-h-[60vh] bg-[#FFF8F5] flex items-center justify-center">
      <div className="text-center">
        <div className="w-10 h-10 border-2 border-[#C41E3A] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-xs font-semibold text-[#7A4A50]">جارٍ تحميل الصفحة...</p>
      </div>
    </div>
  )
}

function getDatabaseWriteErrorMessage(error: unknown, action: string) {
  const code = (error as { code?: string } | null)?.code
  const details = error instanceof Error ? error.message : ''
  if (code === 'permission-denied') {
    return `لم تسمح قاعدة البيانات بـ${action}. تحقق من تسجيل الدخول وصلاحيات الإدارة. لم يتم تغيير أي بيانات.`
  }
  if (code === 'unavailable' || code === 'deadline-exceeded') {
    return `تعذر الاتصال بقاعدة البيانات أثناء ${action}. تحقق من الإنترنت ثم أعد المحاولة. لم يتم تغيير أي بيانات.`
  }
  if (code === 'resource-exhausted') {
    return `تجاوزت قاعدة البيانات الحد المسموح أثناء ${action}. انتظر قليلاً ثم أعد المحاولة. لم يتم تغيير أي بيانات.`
  }
  if (/unsupported field value|undefined/i.test(details)) {
    return `رفضت قاعدة البيانات قيمة غير مدعومة أثناء ${action}. تم تنظيف القيم الفارغة؛ حدّث الصفحة ثم أعد المحاولة.`
  }
  return `تعذر ${action}. لم يتم تغيير أي بيانات.`
} ``

// ─── Store Layout ─────────────────────────────────────────────────────────────
function StoreLayout({ children, cartData, favoritesData, onAddToCart, onCheckout, settings }: {
  children: React.ReactNode
  cartData: ReturnType<typeof useCart>
  favoritesData: ReturnType<typeof useFavorites>
  onAddToCart: (p: Product, quantity?: number, selectedVariant?: ProductVariant, selectedPackaging?: SelectedPackaging, packagingQuantity?: number) => void
  onCheckout: () => void
  settings: SiteSettings
}) {
  return (
    <div className="min-h-screen flex flex-col text-[#2D1215]">
      <Navbar
        cartCount={cartData.count}
        cartTotal={cartData.total}
        cartItems={cartData.items}
        onRemoveItem={cartData.removeItem}
        onClearCart={() => { cartData.clear(); cartData.setCoupon(null) }}
        onUpdateQty={cartData.updateQty}
        onCheckout={onCheckout}
        settings={settings}
        favoriteCount={favoritesData.count}
        favoriteItems={favoritesData.favoriteItems}
        onRemoveFavorite={favoritesData.removeFavorite}
        onClearFavorites={favoritesData.clearFavorites}
        onAddToCart={onAddToCart}
        orderPackaging={cartData.orderPackaging}
        orderPackagingOptions={settings.orderPackagingOptions}
        onSetOrderPackaging={cartData.setOrderPackaging}
      />
      <div className="flex-1">
        {children}
      </div>
      <Footer settings={settings} />
      <WhatsAppFloatingButton settings={settings} />
    </div>
  )
}

// ─── Admin Guard ──────────────────────────────────────────────────────────────
function AdminGuard({
  user,
  ready,
  permission,
  children,
}: {
  user: AdminUser | null
  ready: boolean
  permission?: StaffPermission | StaffPermission[]
  children: React.ReactNode
}) {
  const navigate = useNavigate()
  if (!ready) {
    return (
      <div className="min-h-screen bg-[#FFF8F5] flex flex-col items-center justify-center text-[#C41E3A] gap-3">
        <div className="w-10 h-10 border-[3px] border-[#C41E3A] border-t-transparent rounded-full animate-spin" />
        <span className="text-xs font-semibold text-[#7A4A50]">جارٍ التحقق من جلسة الإدارة...</span>
      </div>
    )
  }
  if (!user) return <Navigate to="/admin/login" replace />
  const allowed = !permission || (Array.isArray(permission) ? permission.some(p => hasPermission(user, p)) : hasPermission(user, permission))
  if (!allowed) {
    return (
      <div className="min-h-screen bg-[#FFF8F5] flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl border border-[#F0D4D8] p-8 text-center max-w-md mx-auto shadow-xl">
          <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-500 flex items-center justify-center mx-auto mb-4 border border-red-200">
            <span className="text-2xl">🔒</span>
          </div>
          <h3 className="text-xl font-bold text-[#2D1215] m-0 mb-2">غير مصرح بالوصول</h3>
          <p className="text-xs text-[#7A4A50] m-0 mb-6 leading-relaxed">
            حسابك لا يمتلك صلاحية الوصول إلى هذا القسم. يرجى مراجعة المدير العام لترقية الصلاحيات.
          </p>
          <button
            onClick={() => navigate('/admin')}
            className="rounded-xl bg-[#C41E3A] hover:bg-[#A01729] text-white text-xs font-bold px-6 py-2.5 transition-all cursor-pointer"
          >
            العودة للوحة الإدارة
          </button>
        </div>
      </div>
    )
  }
  return <>{children}</>
}

function applySavedProductOrder(items: Product[], savedOrder?: string[]): Product[] {
  const numericOrders = items
    .map(item => item.order)
    .filter((value): value is number => typeof value === 'number' && Number.isFinite(value))
  const persistedOrder = numericOrders.length > 0 && (new Set(numericOrders).size > 1 || !savedOrder?.length)
  if (persistedOrder) {
    return [...items].sort((a, b) => {
      const aOrder = typeof a.order === 'number' && Number.isFinite(a.order) ? a.order : Number.MAX_SAFE_INTEGER
      const bOrder = typeof b.order === 'number' && Number.isFinite(b.order) ? b.order : Number.MAX_SAFE_INTEGER
      return aOrder - bOrder || a.id.localeCompare(b.id)
    })
  }
  let ids = savedOrder
  if (!ids || ids.length === 0) {
    try {
      const local = localStorage.getItem('mz_product_order')
      if (local) ids = JSON.parse(local)
    } catch { }
  }
  if (!ids || ids.length === 0) return items
  const map = new Map<string, number>()
  ids.forEach((id, idx) => map.set(id, idx))
  const legacyOrdered = [...items].sort((a, b) => {
    const aOrder = map.has(a.id) ? map.get(a.id)! : 999999
    const bOrder = map.has(b.id) ? map.get(b.id)! : 999999
    return aOrder - bOrder
  })
  return ids.length > 0 ? legacyOrdered.map((item, index) => ({ ...item, order: index + 1 })) : legacyOrdered
}

// ─── App ──────────────────────────────────────────────────────────────────────
export default function App() {
  return <BrowserRouter><AppContent /></BrowserRouter>
}

function AppContent() {
  const { pathname } = useLocation()
  const isAdminHost = typeof window !== 'undefined' && window.location.hostname === 'admin.alborno.shopping'
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null)
  const [authReady, setAuthReady] = useState(false)

  const [products, setProducts] = useState<Product[]>(() => loadOfflineCache<Product[]>('products', []))
  const [categories, setCategories] = useState<Category[]>(() => loadOfflineCache<Category[]>('categories', []))
  const [categoriesLoaded, setCategoriesLoaded] = useState(false)
  const [orders, setOrders] = useState<Order[]>(() => loadOfflineCache<Order[]>('orders', []))
  const [ordersLoaded, setOrdersLoaded] = useState(false)
  const knownOrderIdsRef = useRef<Set<string> | null>(null)
  const lastLoadErrorAtRef = useRef<Record<string, number>>({})
  const sessionExpiredNotifiedRef = useRef(false)
  const [unseenOrdersCount, setUnseenOrdersCount] = useState(0)
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [invoicesLoaded, setInvoicesLoaded] = useState(false)
  const [coupons, setCoupons] = useState<Coupon[]>([])
  const [promotions, setPromotions] = useState<Promotion[]>([])
  const [publicReviews, setPublicReviews] = useState<CustomerReview[]>([])
  const [adminReviews, setAdminReviews] = useState<CustomerReview[]>([])
  const [adminReviewsLoaded, setAdminReviewsLoaded] = useState(false)
  const [batches, setBatches] = useState<InventoryBatch[]>(() => loadOfflineCache<InventoryBatch[]>('batches', []))
  const [batchesLoaded, setBatchesLoaded] = useState(false)
  const [transactions, setTransactions] = useState<InventoryTransaction[]>(() => loadOfflineCache<InventoryTransaction[]>('transactions', []))
  const [transactionsLoaded, setTransactionsLoaded] = useState(false)
  const [dbConnected, setDbConnected] = useState(false)
  const [isLoadingInitialData, setIsLoadingInitialData] = useState(() => loadOfflineCache<Product[]>('products', []).length === 0)
  const [initialLoadError, setInitialLoadError] = useState(false)
  const [settings, setSettings] = useState<SiteSettings>(() => loadOfflineCache<SiteSettings>('settings', DEFAULT_SITE_SETTINGS))
  const settingsSyncedFromDbRef = useRef(false)
  const hasCachedSettingsRef = useRef(loadOfflineCache<SiteSettings | null>('settings', null) !== null)
  const productOrderRef = useRef<string[]>(loadOfflineCache<SiteSettings>('settings', DEFAULT_SITE_SETTINGS).productOrder ?? [])
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [orderConfirmation, setOrderConfirmation] = useState<{ orderId: string; order?: Order | null; hasReceipt?: boolean } | null>(null)

  // Keep private datasets scoped to the admin screen that actually needs them.
  // This changes only when data is requested, not the database schema or RLS.
  const needsOrders = isAdminHost || ['/admin', '/admin/orders', '/admin/inventory', '/admin/wallets', '/admin/customers'].includes(pathname)
  const needsInvoices = isAdminHost || ['/admin', '/admin/orders', '/admin/invoices', '/admin/wallets', '/admin/customers'].includes(pathname)
  const needsInventory = pathname === '/admin/inventory'
  const needsAdminReviews = isAdminHost || pathname === '/admin' || pathname === '/admin/reviews'

  const cart = useCart()
  const favorites = useFavorites(products)
  const { toasts, show: notify, dismiss } = useToast()
  const publicCategories = useMemo(() => getPublicCategories(categories, products), [categories, products])

  function handleSetAdminUser(user: AdminUser | null) {
    setAdminUser(user)
  }

  function handleAdminLogout() {
    if (adminUser) {
      void recordAuditLog({ action: 'auth_logout', actionLabel: 'تسجيل خروج', entity: 'auth', entityName: adminUser.email, details: 'تسجيل خروج المستخدم من لوحة التحكم', user: adminUser })
    }
    void signOutAdmin().catch(err => console.warn('Admin sign-out error:', err))
    handleSetAdminUser(null)
  }

  function handleRetryInitialLoad() {
    if (products.length === 0) {
      setIsLoadingInitialData(true)
      setInitialLoadError(false)
    }
    window.dispatchEvent(new Event('focus'))
  }

  // Persist core datasets to offline cache for instant offline startup & browsing
  useEffect(() => { if (products.length > 0) saveOfflineCache('products', products) }, [products])
  useEffect(() => { if (categories.length > 0) saveOfflineCache('categories', categories) }, [categories])
  useEffect(() => { if (orders.length > 0) saveOfflineCache('orders', orders) }, [orders])
  useEffect(() => {
    if (settingsSyncedFromDbRef.current || hasCachedSettingsRef.current) {
      saveOfflineCache('settings', settings)
    }
  }, [settings])
  useEffect(() => { if (batches.length > 0) saveOfflineCache('batches', batches) }, [batches])
  useEffect(() => { if (transactions.length > 0) saveOfflineCache('transactions', transactions) }, [transactions])

  // Register global Offline Sync Executor (replays queued mutations & refreshes live data on reconnect)
  useEffect(() => {
    registerOfflineSyncExecutor(
      async (item: OfflineQueueItem) => {
        switch (item.type) {
          case 'order_update_status':
            if (item.payload.status === 'ملغي' && item.payload.restoreStock !== false) {
              await cancelOrderAndRestoreStock(item.payload.id)
            } else {
              await updateOrderStatus(item.payload.id, item.payload.status, item.payload.paymentStatus)
            }
            break
          case 'order_update':
            if (item.payload.order?.status === 'ملغي' && item.payload.restoreStock !== false) {
              await cancelOrderAndRestoreStock(item.payload.id)
            }
            await updateOrder(item.payload.id, item.payload.order ?? item.payload)
            break
          case 'order_delete':
            if (item.payload.restoreStock) {
              await cancelOrderAndRestoreStock(item.payload.id)
            }
            await deleteOrder(item.payload.id)
            break
          case 'product_add':
            await addProduct(item.payload)
            break
          case 'product_update':
            // Product updates are queued as { id, product } so the UI can keep
            // the entity id separate from the full edited record. Replaying
            // the wrapper itself would send empty/default catalog fields and
            // lose sale price/date changes. Keep the fallback for older queue
            // entries created before the nested payload format.
            await updateProduct(item.payload.id, item.payload.product ?? item.payload)
            break
          case 'product_delete':
            await deleteProduct(item.payload.id)
            break
          case 'category_add':
            await addCategory(item.payload)
            break
          case 'category_update':
            await updateCategory(item.payload.id, item.payload)
            if (item.payload.syncLinkedProducts) {
              await syncProductsCategoryName(item.payload.id, item.payload.name)
            }
            break
          case 'category_delete':
            await deleteCategory(item.payload.id)
            break
          case 'inventory_batch_add':
            await addInventoryBatch(item.payload)
            break
          case 'inventory_transaction_add':
            await addInventoryTransaction(item.payload)
            break
          case 'settings_update':
            await updateSiteSettings(item.payload)
            break
          case 'store_order_create':
            await addOrder(item.payload)
            break
        }
      },
      (syncedCount, syncedItems) => {
        const isAdminRoute = window.location.pathname.startsWith('/admin')
        if (isAdminRoute) {
          notify(`تمت مزامنة ${syncedCount} ${syncedCount === 1 ? 'عملية' : 'عمليات'} محفوظة وتحديث البيانات بنجاح ✓`, 'success')
        } else {
          const storeOrdersSynced = syncedItems.filter(item => item.type === 'store_order_create').length
          if (storeOrdersSynced > 0) {
            notify(
              storeOrdersSynced === 1
                ? 'تم إرسال طلبك المحفوظ بنجاح ✓'
                : `تم إرسال ${storeOrdersSynced} طلبات محفوظة بنجاح ✓`,
              'success'
            )
          }
        }
      }
    )
  }, [])

  // The persisted admin session is the source of truth for protected data.
  useEffect(() => {
    const unsubscribe = observeAdminAuth(user => {
      handleSetAdminUser(user)
      setAuthReady(true)
    })
    return unsubscribe
  }, [])

  // ─── Real-time Supabase Subscriptions ───────────────────────────────────────────
  useEffect(() => {
    // 1. Products subscription
    const unsubProducts = subscribeToProducts(
      (items) => {
        const cartSync = cart.syncWithProducts(items)
        favorites.syncWithProducts(items)
        setProducts(applySavedProductOrder(items, productOrderRef.current))
        setDbConnected(true)
        setIsLoadingInitialData(false)
        setInitialLoadError(false)
        reportNetworkOnline(true)

        const syncMessages: string[] = []
        if (cartSync.removed.length > 0) {
          const names = cartSync.removed.slice(0, 2).map(item => `«${item.name}»`).join('، ')
          syncMessages.push(`أزيلت ${names}${cartSync.removed.length > 2 ? ' ومنتجات أخرى' : ''} لعدم توفرها أو نشرها`)
        }
        if (cartSync.priceChanges.length > 0) {
          const names = cartSync.priceChanges.slice(0, 2).map(item => `«${item.name}»`).join('، ')
          syncMessages.push(`حُدّثت أسعار ${names}${cartSync.priceChanges.length > 2 ? ' ومنتجات أخرى' : ''}`)
        }
        if (cartSync.quantityChanges.length > 0) {
          const names = cartSync.quantityChanges.slice(0, 2).map(item => `«${item.name}»`).join('، ')
          syncMessages.push(`خُفّضت كمية ${names} حسب المخزون المتاح`)
        }
        if (syncMessages.length > 0) notify(`تمت مزامنة السلة: ${syncMessages.join('؛ ')}.`, 'info')
      },
      (err) => {
        if (isNetworkError(err)) {
          reportNetworkOnline(false)
          setDbConnected(false)
          setIsLoadingInitialData(false)
          setInitialLoadError(true)
          return
        }
        console.error('Products listener error:', err)
        setDbConnected(false)
        setIsLoadingInitialData(false)
        setInitialLoadError(true)
      }
    )

    // 2. Categories subscription
    const unsubCategories = subscribeToCategories(
      (items) => {
        setCategories(items)
        setCategoriesLoaded(true)
      },
      (err) => {
        setCategoriesLoaded(true)
        console.error('Categories listener error:', err)
      }
    )

    const unsubSettings = subscribeToSiteSettings(
      (loadedSettings, fromServer) => {
        if (fromServer) {
          settingsSyncedFromDbRef.current = true
          hasCachedSettingsRef.current = true
        }
        setSettings(loadedSettings)
        productOrderRef.current = loadedSettings.productOrder ?? []
        if (loadedSettings?.productOrder?.length) {
          setProducts(prev => applySavedProductOrder(prev, loadedSettings.productOrder))
        }
      },
    )

    // 3. Coupons subscription (public – needed to validate coupon codes at checkout)
    const unsubCoupons = subscribeToCoupons(
      (items) => setCoupons(items as Coupon[]),
      (err) => console.warn('Coupons listener error:', err)
    )

    // 4. Promotions subscription (public – displayed on store front)
    const unsubPromotions = subscribeToPromotions(
      (items) => setPromotions(items as Promotion[]),
      (err) => console.warn('Promotions listener error:', err)
    )

    // 5. Public visible reviews subscription
    const unsubPublicReviews = subscribeToPublicReviews(
      (items) => setPublicReviews(items),
      (err) => console.warn('Public reviews listener error:', err)
    )

    return () => {
      unsubProducts()
      unsubCategories()
      unsubSettings()
      unsubCoupons()
      unsubPromotions()
      unsubPublicReviews()
    }
  }, [])

  // Orders and Subscribers are private. Attach this listener only after the authenticated admin session is ready.
  useEffect(() => {
    if (!authReady || !adminUser) {
      setOrders([])
      setOrdersLoaded(false)
      setInvoicesLoaded(false)
      setBatchesLoaded(false)
      setTransactionsLoaded(false)
      setAdminReviewsLoaded(false)
      knownOrderIdsRef.current = null
      setInvoices([])
      setAdminReviews([])
      return
    }
    const handleAdminListenerError = (channel: 'orders' | 'subscribers' | 'invoices', fallbackMsg: string, err: unknown) => {
      if (isNetworkError(err)) {
        reportNetworkOnline(false)
        return
      }
      if (isAuthError(err)) {
        console.warn(`${channel} auth error (token expired/missing):`, err)
        if (window.location.pathname.startsWith('/admin') && !sessionExpiredNotifiedRef.current) {
          sessionExpiredNotifiedRef.current = true
          notify('انتهت صلاحية جلسة الدخول. يرجى تسجيل الخروج وإعادة الدخول.', 'error')
        }
        return
      }
      console.error(`${channel} listener error:`, err)
      if (!window.location.pathname.startsWith('/admin')) return
      const now = Date.now()
      if (now - (lastLoadErrorAtRef.current[channel] || 0) < 60_000) return
      lastLoadErrorAtRef.current[channel] = now
      notify(fallbackMsg, 'error')
    }

    if (!needsOrders) {
      setOrders([])
      setOrdersLoaded(false)
      knownOrderIdsRef.current = null
    }
    if (!needsInvoices) {
      setInvoices([])
      setInvoicesLoaded(false)
    }
    if (!needsInventory) {
      setBatches([])
      setTransactions([])
      setBatchesLoaded(false)
      setTransactionsLoaded(false)
    }
    if (!needsAdminReviews) {
      setAdminReviews([])
      setAdminReviewsLoaded(false)
    }

    const unsubOrders = needsOrders ? subscribeToOrders(
      items => {
        setOrders(items)
        setOrdersLoaded(true)
        lastLoadErrorAtRef.current.orders = 0
        sessionExpiredNotifiedRef.current = false
        reportNetworkOnline(true)
      },
      (err) => {
        setOrdersLoaded(true)
        handleAdminListenerError('orders', 'تعذر تحميل الطلبات. تحقق من الاتصال وحاول مجدداً.', err)
      }
    ) : undefined
    const unsubInvoices = needsInvoices ? subscribeToInvoices(
      items => {
        setInvoices(items)
        setInvoicesLoaded(true)
        lastLoadErrorAtRef.current.invoices = 0
        sessionExpiredNotifiedRef.current = false
      },
      (err) => {
        setInvoicesLoaded(true)
        handleAdminListenerError('invoices', 'تعذر تحميل الفواتير. تحقق من الاتصال وحاول مجدداً.', err)
      }
    ) : undefined
    const unsubBatches = needsInventory ? subscribeToInventoryBatches(items => { setBatches(items); setBatchesLoaded(true) }) : undefined
    const unsubTransactions = needsInventory ? subscribeToInventoryTransactions(items => { setTransactions(items); setTransactionsLoaded(true) }) : undefined
    const unsubAdminReviews = needsAdminReviews ? subscribeToAllReviews(items => { setAdminReviews(items); setAdminReviewsLoaded(true) }) : undefined
    return () => {
      unsubOrders?.()
      unsubInvoices?.()
      unsubBatches?.()
      unsubTransactions?.()
      unsubAdminReviews?.()
    }
  }, [authReady, adminUser?.email, pathname, needsOrders, needsInvoices, needsInventory, needsAdminReviews])

  useEffect(() => {
    if (!authReady || !adminUser || !ordersLoaded) return
    const currentIds = new Set(orders.map(order => order.id))
    if (knownOrderIdsRef.current === null) {
      knownOrderIdsRef.current = currentIds
      return
    }
    const newOrders = orders.filter(order => !knownOrderIdsRef.current?.has(order.id))
    newOrders.forEach(order => notifyNewOrder(order, settings))
    if (newOrders.length > 0) {
      setUnseenOrdersCount(c => c + newOrders.length)
    }
    knownOrderIdsRef.current = currentIds
  }, [orders, ordersLoaded, authReady, adminUser?.email])

  async function handleDeleteSubscriber(id: string) {
    try {
      const subscriber = subscribers.find(item => item.id === id)
      await deleteSubscriber(id)
      setSubscribers(prev => prev.filter(s => s.id !== id))
      notify('تم حذف المشترك من القائمة بنجاح')
      void recordAuditLog({ action: 'subscriber_delete', actionLabel: 'حذف مشترك', entity: 'subscriber', entityId: id, entityName: subscriber?.email || subscriber?.phone || id, details: 'حذف مشترك من قائمة النشرات', user: adminUser })
    } catch (err) {
      console.error('Delete subscriber error:', err)
      notify('تعذر حذف المشترك', 'error')
    }
  }

  async function handleToggleReviewVisibility(id: string, isVisible: boolean) {
    await updateReviewVisibility(id, isVisible)
    setAdminReviews(prev => prev.map(r => (r.id === id ? { ...r, isVisible } : r)))
    setPublicReviews(prev => {
      if (isVisible) {
        const target = adminReviews.find(r => r.id === id)
        if (!target) return prev
        const updated = { ...target, isVisible: true }
        return prev.some(r => r.id === id) ? prev.map(r => (r.id === id ? updated : r)) : [updated, ...prev]
      }
      return prev.filter(r => r.id !== id)
    })
    const review = adminReviews.find(item => item.id === id)
    void recordAuditLog({ action: 'review_visibility_update', actionLabel: isVisible ? 'إظهار تقييم' : 'إخفاء تقييم', entity: 'review', entityId: id, entityName: review?.productName || review?.customerName || id, details: `${isVisible ? 'إظهار' : 'إخفاء'} تقييم${review?.productName ? ` المنتج «${review.productName}»` : ''}`, user: adminUser })
  }

  async function handleDeleteReview(id: string) {
    const review = adminReviews.find(item => item.id === id)
    await deleteReview(id)
    setAdminReviews(prev => prev.filter(r => r.id !== id))
    setPublicReviews(prev => prev.filter(r => r.id !== id))
    void recordAuditLog({ action: 'review_delete', actionLabel: 'حذف تقييم', entity: 'review', entityId: id, entityName: review?.productName || review?.customerName || id, details: 'حذف تقييم من لوحة التحكم', user: adminUser })
  }

  // ─── Invoices ─────────────────────────────────────────────────────────────────
  async function handleAddInvoice(draft: InvoiceDraft): Promise<Invoice> {
    const id = await addInvoice(draft)
    const invoice: Invoice = { ...draft, id, createdAt: draft.createdAt || new Date().toISOString() }
    setInvoices(prev => [invoice, ...prev])
    void recordAuditLog({ action: 'invoice_create', actionLabel: 'إضافة فاتورة', entity: 'invoice', entityId: id, entityName: invoice.invoiceNumber, details: `إنشاء فاتورة بيع ${invoice.invoiceNumber} للطلب ${invoice.orderId || '—'}`, user: adminUser })
    return invoice
  }

  async function handleUpdateInvoice(invoice: Invoice): Promise<void> {
    const { id, ...draft } = invoice
    await updateInvoice(id, draft)
    setInvoices(prev => prev.map(item => item.id === id ? { ...draft, id, updatedAt: new Date().toISOString() } : item))
    void recordAuditLog({ action: 'invoice_update', actionLabel: 'تعديل فاتورة', entity: 'invoice', entityId: id, entityName: invoice.invoiceNumber, details: `تعديل فاتورة البيع ${invoice.invoiceNumber}`, user: adminUser })
  }

  async function handleDeleteInvoice(invoice: Invoice): Promise<void> {
    if (!hasPermission(adminUser, 'delete_invoices')) {
      throw new Error('INVOICE_DELETE_FORBIDDEN')
    }
    await deleteInvoice(invoice.id)
    setInvoices(prev => prev.filter(item => item.id !== invoice.id))
    void recordAuditLog({
      action: 'invoice_delete',
      actionLabel: 'حذف فاتورة',
      entity: 'invoice',
      entityId: invoice.id,
      entityName: invoice.invoiceNumber,
      details: `حذف فاتورة البيع ${invoice.invoiceNumber} المرتبطة بالطلب ${invoice.orderId || '—'} دون حذف الطلب أو تعديل المخزون`,
      user: adminUser,
    })
  }

  async function handleSaveInvoiceSignature(signature: InvoiceSignature): Promise<void> {
    const merged = await patchSiteSettings({ invoiceSignature: signature }, settings)
    setSettings(merged)
    void recordAuditLog({ action: 'settings_update', actionLabel: 'تعديل إعدادات الفاتورة', entity: 'settings', entityName: 'invoiceSignature', details: 'تحديث توقيع الفاتورة', user: adminUser })
  }


  // ─── Cart & Checkout ──────────────────────────────────────────────────────────
  function handleAddToCart(p: Product, quantity = 1, selectedVariant?: ProductVariant, selectedPackaging?: SelectedPackaging, packagingQuantity?: number) {
    const safeQuantity = Math.max(1, Math.floor(quantity))
    const safePackagingQuantity = selectedPackaging
      ? Math.max(0, Math.min(safeQuantity, Math.floor(packagingQuantity ?? safeQuantity)))
      : 0
    const unpackagedQuantity = safeQuantity - safePackagingQuantity
    if (unpackagedQuantity > 0) cart.addItem(p, unpackagedQuantity, selectedVariant)
    if (safePackagingQuantity > 0 && selectedPackaging) {
      cart.addItem(p, safePackagingQuantity, selectedVariant, selectedPackaging)
    }
    const variantPart = selectedVariant ? ` (${selectedVariant.title})` : ''
    const pkgPart = selectedPackaging && safePackagingQuantity > 0 ? ` + ${selectedPackaging.name} (${safePackagingQuantity} مغلف)` : ''
    const label = `«${p.name}${variantPart}${pkgPart}»`
    notify(safeQuantity > 1 ? `تمت إضافة ${safeQuantity} قطع من ${label} إلى السلة` : `تمت إضافة ${label} إلى السلة`)
  }

  function handleToggleFavorite(p: Product) {
    const added = favorites.toggleFavorite(p.id)
    notify(
      added ? `تمت إضافة «${p.name}» إلى المفضلة` : `تمت إزالة «${p.name}» من المفضلة`,
      added ? 'success' : 'info',
    )
  }

  async function handleCheckout(details: CheckoutCustomerDetails, currencyDetails: CheckoutCurrencyDetails): Promise<boolean> {
    if (settings.ordersEnabled === false) {
      notify('نعتذر، استقبال الطلبات متوقف مؤقتاً في الوقت الحالي.', 'error')
      return false
    }
    if (!cart.items.length) {
      notify('لم تعد هناك منتجات متاحة في السلة. أضف المنتجات المطلوبة ثم حاول مجدداً.', 'error')
      return false
    }

    // Fast client-side feedback; PostgreSQL remains the authoritative check.
    for (const cartItem of cart.items) {
      const [baseProdId] = cartItem.id.split('::')
      const product = products.find(p => p.id === baseProdId)
      const variant = cartItem.selectedVariant && product?.variants?.find(v => v.id === cartItem.selectedVariant?.id)
      const available = variant ? (variant.stockQuantity || 0) : (product?.stockQuantity || 0)
      if (!product || cartItem.quantity > available) {
        notify(`الكمية المطلوبة من «${cartItem.name}» أكبر من المخزون المتاح (${available}). عدّل الكمية ثم حاول مجدداً.`, 'error')
        return false
      }
    }

    const selectedPaymentMethod = settings.paymentMethods.find(method => method.id === details.requestedPaymentMethod && method.enabled)
    if (!selectedPaymentMethod) {
      notify('طريقة الدفع غير متاحة حالياً. حدّث صفحة المتجر وحاول مجدداً.', 'error')
      return false
    }

    const deliveryFeeConfigured = settings.deliveryFeeEnabled === true
    const freeShippingEnabled = settings.freeShippingEnabled !== false && deliveryFeeConfigured
    const { threshold: freeShippingLimit, isFreeShipping } = getFreeShippingStatus(cart.total, settings.freeShippingThreshold, freeShippingEnabled)
    const configuredDeliveryFee = getDeliveryCityFee(settings.deliveryCities, details.city, deliveryFeeConfigured)
    const deliveryFee = details.fulfillmentMethod === 'pickup' || isFreeShipping || (isCashOnDelivery(selectedPaymentMethod) && settings.deliveryFeeOnCashOnDelivery === false) ? 0 : configuredDeliveryFee
    const invoiceIncludesDelivery = deliveryFeeConfigured && settings.deliveryFeeAddToInvoice !== false
    const orderTotal = Math.max(0, cart.finalTotal + (invoiceIncludesDelivery ? deliveryFee : 0))
    const shippingStatusText = details.fulfillmentMethod === 'pickup'
      ? 'استلام من المعرض بدون رسوم'
      : !deliveryFeeConfigured ? 'رسوم التوصيل تُحدد عند التسليم حسب المكان' : isFreeShipping ? 'شحن مجاني (مؤهل للعرض)' : deliveryFee > 0 ? `توصيل ${deliveryFee} ₪` : 'شحن عادي بدون رسوم'
    const shippingNote = freeShippingEnabled
      ? `[حالة الشحن: ${shippingStatusText} - حد الشحن المجاني: ${freeShippingLimit} ₪]`
      : `[حالة الشحن: ${shippingStatusText}]`
    const deliveryNotesWithShipping = [details.deliveryNotes, shippingNote].filter(Boolean).join('\n')

    // Reuse this id if the request is retried so the database can avoid a
    // second stock decrement for the same checkout.
    const checkoutOrderId = createCheckoutOrderId()
    const newOrderData: Omit<Order, 'id'> & { id: string } = {
      id: checkoutOrderId,
      customer: details.customer,
      phone: details.phone,
      altPhone: details.altPhone,
      email: details.email,
      city: details.city,
      address: details.address,
      deliveryNotes: deliveryNotesWithShipping,
      notes: details.notes,
      fulfillmentMethod: details.fulfillmentMethod || 'delivery',
      pickupAt: details.fulfillmentMethod === 'pickup' ? details.pickupAt : undefined,
      requestedPaymentMethod: selectedPaymentMethod.id,
      paymentStatus: 'pending',
      paymentMethodLabel: selectedPaymentMethod.label,
      paymentReference: details.paymentReference,
      paymentReceiptUrl: details.paymentReceiptUrl,
      paymentDetails: {
        accountName: selectedPaymentMethod.accountName,
        accountNumber: selectedPaymentMethod.accountNumber,
        iban: selectedPaymentMethod.iban,
        branch: selectedPaymentMethod.branch,
        instructions: selectedPaymentMethod.instructions,
        paymentLink: selectedPaymentMethod.paymentLink,
      },
      items: cart.items.map(i => {
        const itemPrice = getEffectiveCartItemPrice(i)
        const [baseProdId] = i.id.split('::')
        return {
          productId: baseProdId || i.id,
          productName: i.name,
          price: itemPrice,
          quantity: i.quantity,
          image: i.images[0]?.url ?? '',
          variantId: i.selectedVariant?.id,
          variantTitle: i.selectedVariant?.title,
          variantSku: i.selectedVariant?.sku,
          optionsValues: i.selectedVariant?.optionsValues,
          ...(i.selectedPackaging ? {
            packagingId: i.selectedPackaging.id,
            packagingName: i.selectedPackaging.name,
            packagingVariant: i.selectedPackaging.variantName,
            packagingPrice: i.selectedPackaging.price,
            packagingColorHex: i.selectedPackaging.colorHex,
          } : {}),
        }
      }),
      orderPackaging: cart.orderPackaging,
      total: orderTotal,
      itemsCount: cart.count,
      displayCurrency: currencyDetails.currency,
      displayRate: currencyDetails.rate,
      displayTotal: currencyDetails.displayedAmount,
      shippingStatus: isFreeShipping ? 'free' : 'standard',
      shippingThreshold: freeShippingEnabled ? freeShippingLimit : undefined,
      shippingFee: deliveryFee,
      shippingFeeIncluded: invoiceIncludesDelivery,
      couponCode: details.couponCode,
      discountAmount: details.discountAmount,
      status: 'جديد',
      createdAt: new Date().toISOString(),
    }

    try {
      const orderId = await addOrder(newOrderData)
      const orderItems = [...cart.items]
      const savedOrderTotal = orderTotal
      const fullCreatedOrder: Order = {
        ...newOrderData,
        id: orderId,
      }
      saveRecentOrder({
        id: orderId,
        displayId: orderId.slice(0, 8).toUpperCase(),
        phone: details.phone,
        customer: details.customer,
        total: savedOrderTotal,
        itemsCount: cart.count,
        date: new Date().toLocaleDateString('ar-EG'),
      })
      cart.clear()
      setOrderConfirmation({ orderId, order: fullCreatedOrder, hasReceipt: Boolean(details.paymentReceiptUrl) })

      // Send external push alert to admin phone (Telegram Bot) immediately!
      void sendTelegramOrderAlert(fullCreatedOrder, settings)

      // Fallback for non-atomic mode: ensure stock updates are awaited and logged
      if (!atomicOrdersEnabled) {
        await Promise.all(orderItems.map(async (cartItem) => {
          const [baseProdId] = cartItem.id.split('::')
          const targetProd = products.find(p => p.id === baseProdId)
          if (!targetProd) return
          let newStock = 0
          if (cartItem.selectedVariant && targetProd.variants && targetProd.variants.length > 0) {
            const updatedVariants = targetProd.variants.map(v => {
              if (v.id === cartItem.selectedVariant?.id) {
                const updatedQty = Math.max(0, (v.stockQuantity || 0) - cartItem.quantity)
                return { ...v, stockQuantity: updatedQty }
              }
              return v
            })
            const totalStock = updatedVariants.reduce((sum, v) => sum + (v.stockQuantity || 0), 0)
            newStock = totalStock
            await updateProduct(targetProd.id, {
              ...targetProd,
              variants: updatedVariants,
              stockQuantity: totalStock,
              isAvailable: totalStock > 0,
            })
          } else {
            const currentStock = targetProd.stockQuantity ?? 10
            newStock = Math.max(0, currentStock - cartItem.quantity)
            await updateProduct(targetProd.id, {
              ...targetProd,
              stockQuantity: newStock,
              isAvailable: newStock > 0,
            })
          }
          void addInventoryTransaction({
            productId: targetProd.id,
            productName: targetProd.name,
            variantId: cartItem.selectedVariant?.id,
            variantTitle: cartItem.selectedVariant?.title,
            orderId,
            type: 'order_sale',
            quantityChange: -cartItem.quantity,
            balanceAfter: newStock,
            reason: `بيع فوري مؤكد مع الطلب #${orderId.slice(0, 8).toUpperCase()}`,
            createdBy: 'system',
          })
        }))
      }
      if (settings.orderRouting === 'whatsapp' && settings.whatsappNumber) {
        const lines = orderItems
          .map(item => {
            const effPrice = getEffectiveCartItemPrice(item)
            const pkg = item.selectedPackaging
              ? ` [تغليف: ${item.selectedPackaging.name}${item.selectedPackaging.variantName ? ` — ${item.selectedPackaging.variantName}` : ''}]`
              : ''
            return `- ${item.name}${item.selectedVariant?.title ? ` (${item.selectedVariant.title})` : ''}${pkg} × ${item.quantity} (${effPrice * item.quantity} ₪)`
          })
          .join('\n')
        const message = [
          `طلب جديد من متجر ${settings.storeName}`,
          `رقم الطلب: #${orderId.slice(0, 8)}`,
          `الاسم: ${details.customer}`,
          `الجوال: ${details.phone}`,
          ...(details.altPhone ? [`رقم بديل: ${details.altPhone}`] : []),
          ...(details.email ? [`البريد الإلكتروني: ${details.email}`] : []),
          ...(details.fulfillmentMethod === 'pickup'
            ? [`طريقة الاستلام: استلام من المعرض`, ...(details.pickupAt ? [`موعد الاستلام: ${details.pickupAt.split('T')[0]} — ${getPickupTimeRange(details.pickupAt.split('T')[1])}`] : [])]
            : [`المدينة: ${details.city}`, `العنوان: ${details.address}`]),
          `طريقة الدفع المطلوبة: ${selectedPaymentMethod.label}`,
          ...(details.paymentReference ? [`رقم العملية/الحوالة: ${details.paymentReference}`] : []),
          ...(details.paymentReceiptUrl ? [`إشعار الدفع: تم إرفاق صورة الإشعار مع الطلب (${details.paymentReceiptUrl})`] : []),
          ...(selectedPaymentMethod.accountName ? [`اسم صاحب الحساب: ${selectedPaymentMethod.accountName}`] : []),
          ...(selectedPaymentMethod.accountNumber ? [`رقم التحويل: ${selectedPaymentMethod.accountNumber}`] : []),
          ...(selectedPaymentMethod.iban ? [`IBAN: ${selectedPaymentMethod.iban}`] : []),
          ...(selectedPaymentMethod.branch ? [`الفرع: ${selectedPaymentMethod.branch}`] : []),
          lines,
          `القيمة التقديرية بعملة العرض: ${currencyDetails.displayedTotal}`,
          `الإجمالي الأساسي: ${orderTotal} ₪`,
          `سعر الصرف وقت الطلب: 1 ${currencyDetails.currency} = ${currencyDetails.rate} ₪`,
          `الشحن: ${shippingStatusText}`,
          `رابط تتبع الطلب: ${window.location.origin}/track?order=${orderId.slice(0, 8).toUpperCase()}`,
          ...(details.deliveryNotes ? [`ملاحظات التوصيل: ${details.deliveryNotes}`] : []),
          ...(details.notes ? [`ملاحظات الطلب: ${details.notes}`] : []),
        ].join('\n')
        const whatsappWindow = window.open(`https://wa.me/${normalizeWhatsAppNumber(settings.whatsappNumber)}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer')
        notify(whatsappWindow ? `تم حفظ الطلب #${orderId.slice(0, 8)} وفتح واتساب.` : `تم حفظ الطلب #${orderId.slice(0, 8)}. تعذر فتح واتساب تلقائياً؛ يمكنك إرسال التفاصيل يدوياً.`)
      } else {
        notify(`تم تسجيل الطلب #${orderId.slice(0, 8)} وحفظه في لوحة التحكم بنجاح 🎉`)
      }
      return true
    } catch (err) {
      if (isNetworkError(err)) {
        reportNetworkOnline(false)
        const tempId = `offline-${Date.now().toString(36)}`
        enqueueOfflineAction('store_order_create', `طلب جديد: ${details.customer}`, newOrderData)
        const offlineOrder: Order = { ...newOrderData, id: tempId }
        saveRecentOrder({
          id: tempId,
          displayId: tempId.slice(0, 8).toUpperCase(),
          phone: details.phone,
          customer: details.customer,
          total: orderTotal,
          itemsCount: cart.count,
          date: new Date().toLocaleDateString('ar-EG'),
        })
        cart.clear()
        setOrderConfirmation({ orderId: tempId, order: offlineOrder, hasReceipt: Boolean(details.paymentReceiptUrl) })
        notify('تم حفظ طلبك محلياً لعدم توفر الإنترنت — سيُرسل تلقائياً فور عودة الاتصال ✓', 'info')
        return true
      }
      console.error('Order creation error:', err)
      const message = err instanceof Error ? err.message : ''
      if (message.includes('INSUFFICIENT_STOCK')) {
        notify('لم يتم تنفيذ الطلب لأن الكمية المطلوبة أصبحت أكبر من المخزون المتاح. حدّث السلة وحاول مجدداً.', 'error')
      } else if (message.includes('PRODUCT_NOT_AVAILABLE') || message.includes('VARIANT_NOT_FOUND')) {
        notify('أحد المنتجات لم يعد متاحاً بهذه المواصفات. حدّث الصفحة ثم حاول مجدداً.', 'error')
      } else if (message.includes('permission') || message.includes('PGRST') || message.includes('42501')) {
        notify('تعذر تثبيت الطلب. راجع بيانات الطلب وحاول مجدداً.', 'error')
      } else {
        notify(`تعذر حفظ الطلب: ${message || 'تحقق من الاتصال وحاول مجدداً.'}`, 'error')
      }
      return false
    }
  }

  // ─── Admin Supabase CRUD Handlers ──────────────────────────────────────────────

  // Coupons
  async function handleAddCoupon(c: Omit<Coupon, 'id'>): Promise<void> {
    try {
      const id = await addCoupon(c)
      void recordAuditLog({ action: 'coupon_create', actionLabel: 'إضافة كوبون', entity: 'coupon', entityId: id, entityName: c.code, details: `إضافة كوبون «${c.code}» بقيمة ${c.value}${c.type === 'percentage' ? '%' : ' شيكل'}`, user: adminUser })
      // Realtime listener subscribeToCoupons automatically updates state without duplicates
    } catch (err: any) {
      console.error('Add coupon error:', err)
      const isPermission = err?.code === 'permission-denied'
      notify(
        isPermission
          ? `تم رفض العملية: يرجى تسجيل الخروج ثم الدخول مجدداً بحساب الأدمن (${ADMIN_EMAIL}).`
          : `تعذر إضافة الكوبون: ${err?.message || 'تحقق من الاتصال'}`,
        'error'
      )
      throw err
    }
  }

  async function handleUpdateCoupon(id: string, patch: Partial<Coupon>): Promise<void> {
    try {
      const current = coupons.find(item => item.id === id)
      await updateCoupon(id, patch)
      notify('تم تحديث بيانات الكوبون بنجاح')
      void recordAuditLog({ action: 'coupon_update', actionLabel: 'تعديل كوبون', entity: 'coupon', entityId: id, entityName: current?.code || id, details: `تعديل بيانات الكوبون «${current?.code || id}»${patch.isActive !== undefined ? ` — ${patch.isActive ? 'تفعيل' : 'تعطيل'}` : ''}`, user: adminUser })
    } catch (err: any) {
      console.error('Update coupon error:', err)
      notify(`تعذر تحديث الكوبون: ${err?.message || 'تحقق من الاتصال'}`, 'error')
      throw err
    }
  }

  async function handleDeleteCoupon(id: string): Promise<void> {
    try {
      const current = coupons.find(item => item.id === id)
      await deleteCoupon(id)
      notify('تم حذف الكوبون بنجاح')
      void recordAuditLog({ action: 'coupon_delete', actionLabel: 'حذف كوبون', entity: 'coupon', entityId: id, entityName: current?.code || id, details: `حذف الكوبون «${current?.code || id}»`, user: adminUser })
    } catch (err) {
      console.error('Delete coupon error:', err)
      notify('تعذر حذف الكوبون.', 'error')
      throw err
    }
  }

  // Promotions
  async function handleAddPromotion(p: Omit<Promotion, 'id'>): Promise<void> {
    try {
      const newId = await addPromotion(p)
      setPromotions(current => [{ ...p, id: newId }, ...current.filter(item => item.id !== newId)])
      void recordAuditLog({ action: 'promotion_create', actionLabel: 'إضافة ترويج', entity: 'promotion', entityId: newId, entityName: p.title, details: `إضافة إعلان ترويجي «${p.title}»`, user: adminUser })
    } catch (err: any) {
      console.error('Add promotion error:', err)
      const isPermission = err?.code === 'permission-denied'
      notify(
        isPermission
          ? `تم رفض العملية: يرجى تسجيل الخروج ثم الدخول مجدداً بحساب الأدمن (${ADMIN_EMAIL}) لتحديث الصلاحيات.`
          : `تعذر إضافة الترويج: ${err?.message || 'تحقق من الاتصال'}`,
        'error'
      )
      throw err
    }
  }

  async function handleUpdatePromotion(id: string, patch: Partial<Promotion>): Promise<void> {
    try {
      const current = promotions.find(item => item.id === id)
      await updatePromotion(id, patch)
      setPromotions(current => current.map(item => item.id === id ? { ...item, ...patch } : item))
      notify('تم تحديث بيانات الترويج بنجاح')
      const toggled = patch.isActive !== undefined && Object.keys(patch).length === 1
      void recordAuditLog({ action: 'promotion_update', actionLabel: toggled ? (patch.isActive ? 'تفعيل ترويج' : 'تعطيل ترويج') : 'تعديل ترويج', entity: 'promotion', entityId: id, entityName: current?.title || id, details: `${toggled ? (patch.isActive ? 'تفعيل' : 'تعطيل') : 'تعديل'} الإعلان الترويجي «${current?.title || id}»`, user: adminUser })
    } catch (err: any) {
      console.error('Update promotion error:', err)
      notify(`تعذر تحديث الترويج: ${err?.message || 'تحقق من الاتصال'}`, 'error')
      throw err
    }
  }

  async function handleDeletePromotion(id: string): Promise<void> {
    try {
      const current = promotions.find(item => item.id === id)
      await deletePromotion(id)
      setPromotions(current => current.filter(item => item.id !== id))
      notify('تم حذف الترويج بنجاح')
      void recordAuditLog({ action: 'promotion_delete', actionLabel: 'حذف ترويج', entity: 'promotion', entityId: id, entityName: current?.title || id, details: `حذف الإعلان الترويجي «${current?.title || id}»`, user: adminUser })
    } catch (err) {
      console.error('Delete promotion error:', err)
      notify('تعذر حذف الترويج.', 'error')
      throw err
    }
  }

  // Coupon validation for checkout
  async function handleApplyCoupon(code: string): Promise<boolean> {
    if (!code) { cart.setCoupon(null); return false }
    const now = new Date()
    const found = coupons.find(
      c => c.code === code.toUpperCase() &&
        c.isActive &&
        new Date(c.startDate) <= now &&
        new Date(c.endDate) >= now
    )
    if (found) {
      cart.setCoupon(found)
      notify(`تم تطبيق كوبون الخصم «${found.code}» بنجاح 🎉`)
      return true
    }
    cart.setCoupon(null)
    return false
  }

  // Products
  async function handleAddProduct(p: Product): Promise<void> {
    const nextOrder = products.reduce((max, product) => Math.max(max, Number(product.order) || 0), 0) + 1
    const productToAdd = { ...p, order: nextOrder }
    try {
      const { id, ...rest } = productToAdd
      const docId = await addProduct(rest)
      setProducts(prev => [...prev, { ...productToAdd, id: docId }])
      notify('تمت إضافة المنتج بنجاح')
      void recordAuditLog({
        action: 'product_create',
        actionLabel: 'إضافة منتج',
        entity: 'product',
        entityId: docId,
        entityName: productToAdd.name,
        details: `إضافة منتج جديد: «${productToAdd.name}» بسعر ${productToAdd.price} شيكل`,
        user: adminUser,
      })
    } catch (err) {
      if (isNetworkError(err)) {
        reportNetworkOnline(false)
        const { id: _id, ...rest } = productToAdd
        const tempId = `offline-${Date.now().toString(36)}`
        enqueueOfflineAction('product_add', `إضافة منتج: ${p.name}`, rest)
        setProducts(prev => [...prev, { ...productToAdd, id: tempId }])
        notify('تم حفظ المنتج محلياً لعدم توفر الإنترنت — سيُرفع تلقائياً فور عودة الاتصال.', 'info')
        return
      }
      console.error('Add product error:', err)
      notify(getDatabaseWriteErrorMessage(err, 'حفظ المنتج الجديد'), 'error')
      throw err
    }
  }

  async function handleUpdateProduct(p: Product): Promise<void> {
    try {
      const previous = products.find(item => item.id === p.id)
      const discountChanged = JSON.stringify({ salePrice: previous?.salePrice, saleStartDate: previous?.saleStartDate, saleEndDate: previous?.saleEndDate, variants: previous?.variants?.map(v => ({ id: v.id, salePrice: v.salePrice, discountActive: v.discountActive })) }) !== JSON.stringify({ salePrice: p.salePrice, saleStartDate: p.saleStartDate, saleEndDate: p.saleEndDate, variants: p.variants?.map(v => ({ id: v.id, salePrice: v.salePrice, discountActive: v.discountActive })) })
      await updateProduct(p.id, p)
      setProducts(prev => prev.map(x => x.id === p.id ? p : x))
      notify('تم تحديث المنتج بنجاح')
      void recordAuditLog({
        action: 'product_update',
        actionLabel: discountChanged ? 'تعديل خصم منتج' : 'تعديل منتج',
        entity: 'product',
        entityId: p.id,
        entityName: p.name,
        details: `${discountChanged ? 'تحديث الخصم/العرض' : 'تحديث بيانات المنتج'} «${p.name}» (السعر: ${p.price} شيكل)`,
        user: adminUser,
      })
    } catch (err) {
      if (isNetworkError(err)) {
        reportNetworkOnline(false)
        enqueueOfflineAction('product_update', `تحديث منتج: ${p.name}`, { id: p.id, product: p })
        setProducts(prev => prev.map(x => x.id === p.id ? p : x))
        notify('تم حفظ تعديل المنتج محلياً — سيُزامن فور عودة الإنترنت.', 'info')
        return
      }
      console.error('Update product error:', err)
      notify(getDatabaseWriteErrorMessage(err, 'تحديث المنتج'), 'error')
      throw err
    }
  }

  async function handleDeleteProduct(id: string): Promise<void> {
    try {
      await deleteProduct(id)
      setProducts(prev => prev.filter(p => p.id !== id))
      notify('تم حذف المنتج بنجاح')
      void recordAuditLog({
        action: 'product_delete',
        actionLabel: 'حذف منتج',
        entity: 'product',
        entityId: id,
        details: `حذف منتج نهائياً من المتجر`,
        user: adminUser,
      })
    } catch (err) {
      if (isNetworkError(err)) {
        reportNetworkOnline(false)
        enqueueOfflineAction('product_delete', `حذف منتج #${id.slice(0, 8)}`, { id })
        setProducts(prev => prev.filter(p => p.id !== id))
        notify('تم تسجيل حذف المنتج محلياً — سيُنفّذ فور عودة الإنترنت.', 'info')
        return
      }
      console.error('Delete product error:', err)
      notify(getDatabaseWriteErrorMessage(err, 'حذف المنتج'), 'error')
      throw err
    }
  }

  async function handleReorderProducts(reordered: Product[]): Promise<void> {
    const productIds = reordered.map(p => p.id)
    try {
      await reorderProducts(productIds)
      const orderedProducts = reordered.map((product, index) => ({ ...product, order: index + 1 }))
      setProducts(orderedProducts)
      productOrderRef.current = productIds
      try { localStorage.setItem('mz_product_order', JSON.stringify(productIds)) } catch { }
      notify('تم حفظ ترتيب الأصناف بنجاح ✓', 'success')
    } catch (err) {
      console.error('Failed to persist product order:', err)
      notify('تعذر حفظ ترتيب الأصناف في قاعدة البيانات. لم يتم تثبيت التغيير.', 'error')
    }
  }

  // Categories
  async function handleAddCategory(c: Category): Promise<void> {
    try {
      const { id, ...rest } = c
      const docId = await addCategory(rest)
      setCategories(prev => [...prev, { ...c, id: docId }])
      notify('تمت إضافة القسم بنجاح')
      void recordAuditLog({ action: 'category_create', actionLabel: 'إضافة قسم', entity: 'category', entityId: docId, entityName: c.name, details: `إضافة قسم «${c.name}»`, user: adminUser })
    } catch (err) {
      if (isNetworkError(err)) {
        reportNetworkOnline(false)
        const { id: _id, ...rest } = c
        const tempId = `offline-${Date.now().toString(36)}`
        enqueueOfflineAction('category_add', `إضافة قسم: ${c.name}`, rest)
        setCategories(prev => [...prev, { ...c, id: tempId }])
        notify('تم حفظ القسم محلياً — سيُرفع فور عودة الإنترنت.', 'info')
        return
      }
      console.error('Add category error:', err)
      notify(getDatabaseWriteErrorMessage(err, 'حفظ القسم الجديد'), 'error')
      throw err
    }
  }

  async function handleUpdateCategory(c: Category, options?: { silent?: boolean }): Promise<void> {
    try {
      await updateCategory(c.id, c)
      setCategories(prev => prev.map(x => x.id === c.id ? c : x))
      const hasLinkedToSync = products.some(p => p.categoryId === c.id && p.categoryName !== c.name)
      if (hasLinkedToSync) {
        await syncProductsCategoryName(c.id, c.name)
        setProducts(prev => prev.map(p => p.categoryId === c.id ? { ...p, categoryName: c.name } : p))
      }
      if (!options?.silent) notify('تم تحديث القسم بنجاح')
      void recordAuditLog({ action: 'category_update', actionLabel: 'تعديل قسم', entity: 'category', entityId: c.id, entityName: c.name, details: `تعديل القسم «${c.name}»${hasLinkedToSync ? ' وتحديث أسماء المنتجات المرتبطة' : ''}`, user: adminUser })
    } catch (err) {
      if (isNetworkError(err)) {
        reportNetworkOnline(false)
        const hasLinkedToSync = products.some(p => p.categoryId === c.id && p.categoryName !== c.name)
        enqueueOfflineAction('category_update', `تحديث قسم: ${c.name}`, { id: c.id, category: c, syncLinkedProducts: hasLinkedToSync })
        setCategories(prev => prev.map(x => x.id === c.id ? c : x))
        if (hasLinkedToSync) {
          setProducts(prev => prev.map(p => p.categoryId === c.id ? { ...p, categoryName: c.name } : p))
        }
        if (!options?.silent) notify('تم حفظ تعديل القسم محلياً — سيُزامن فور عودة الإنترنت.', 'info')
        return
      }
      console.error('Update category error:', err)
      notify(getDatabaseWriteErrorMessage(err, 'تحديث القسم'), 'error')
      throw err
    }
  }

  async function handleDeleteCategory(id: string): Promise<void> {
    const linkedProductsCount = products.filter(product => product.categoryId === id).length
    const childCategoriesCount = categories.filter(category => category.parentId === id).length
    if (childCategoriesCount > 0) {
      const message = `لا يمكن حذف القسم لوجود ${childCategoriesCount} قسم فرعي مرتبط به. انقلي الأقسام الفرعية إلى قسم آخر أو اجعليها أقساماً رئيسية أولاً.`
      notify(message, 'error')
      throw new Error(message)
    }
    if (linkedProductsCount > 0) {
      const message = `لا يمكن حذف القسم لوجود ${linkedProductsCount} منتج مرتبط به. انقلي المنتجات إلى قسم آخر أولاً.`
      notify(message, 'error')
      throw new Error(message)
    }

    try {
      await deleteCategory(id)
      setCategories(prev => prev.filter(c => c.id !== id))
      notify('تم حذف القسم وصورته بنجاح')
      void recordAuditLog({ action: 'category_delete', actionLabel: 'حذف قسم', entity: 'category', entityId: id, entityName: categories.find(item => item.id === id)?.name || id, details: 'حذف قسم بعد التحقق من عدم وجود منتجات أو أقسام فرعية مرتبطة', user: adminUser })
    } catch (err) {
      if (isNetworkError(err)) {
        reportNetworkOnline(false)
        enqueueOfflineAction('category_delete', `حذف قسم #${id.slice(0, 8)}`, { id })
        setCategories(prev => prev.filter(c => c.id !== id))
        notify('تم تسجيل حذف القسم محلياً — سيُنفّذ فور عودة الإنترنت.', 'info')
        return
      }
      console.error('Delete category error:', err)
      notify(getDatabaseWriteErrorMessage(err, 'حذف القسم'), 'error')
      throw err
    }
  }

  async function handleMoveProductsAndDeleteCategory(sourceCategoryId: string, targetCategoryId: string): Promise<void> {
    const targetCategory = categories.find(category => category.id === targetCategoryId)
    if (!targetCategory || targetCategory.id === sourceCategoryId) {
      const message = 'اختر قسماً بديلاً صالحاً لنقل المنتجات إليه.'
      notify(message, 'error')
      throw new Error(message)
    }

    try {
      const movedProductsCount = await moveProductsToCategoryAndDeleteCategory(
        sourceCategoryId,
        targetCategory.id,
        targetCategory.name
      )
      setProducts(prev => prev.map(product => product.categoryId === sourceCategoryId
        ? { ...product, categoryId: targetCategory.id, categoryName: targetCategory.name }
        : product))
      setCategories(prev => prev.filter(category => category.id !== sourceCategoryId))
      notify(`تم نقل ${movedProductsCount} منتج إلى «${targetCategory.name}» ثم حذف القسم بنجاح.`)
      void recordAuditLog({ action: 'category_delete', actionLabel: 'نقل منتجات وحذف قسم', entity: 'category', entityId: sourceCategoryId, entityName: categories.find(item => item.id === sourceCategoryId)?.name || sourceCategoryId, details: `نقل ${movedProductsCount} منتج إلى «${targetCategory.name}» ثم حذف القسم`, user: adminUser })
    } catch (err) {
      console.error('Move products and delete category error:', err)
      notify(getDatabaseWriteErrorMessage(err, 'نقل المنتجات وحذف القسم'), 'error')
      throw err
    }
  }

  // Orders
  async function handleUpdateOrderStatus(id: string, status: OrderStatus): Promise<void> {
    const currentOrder = orders.find(order => order.id === id)
    const nextPaymentStatus: PaymentStatus =
      status === 'ملغي'
        ? 'cancelled'
        : currentOrder?.paymentStatus === 'cancelled'
          ? 'pending'
          : currentOrder?.paymentStatus ?? 'pending'

    if (status === 'مكتمل' && currentOrder?.status !== 'مكتمل' && nextPaymentStatus !== 'paid') {
      notify('لا يمكن تغيير الطلب إلى «مكتمل» قبل تأكيد الدفع من نافذة الدفع.', 'error')
      return
    }
    try {
      if (status === 'ملغي' && currentOrder?.status !== 'ملغي') {
        await cancelOrderAndRestoreStock(id)
      } else {
        await updateOrderStatus(id, status, nextPaymentStatus)
      }
      setOrders(prev => prev.map(o => o.id === id ? { ...o, status, paymentStatus: nextPaymentStatus } : o))
      notify(`تم تحديث حالة الطلب إلى "${status}"${status === 'ملغي' ? ' وإلغاء حالة الدفع' : ''}`)
      void recordAuditLog({
        action: 'order_status_update',
        actionLabel: 'تحديث حالة طلب',
        entity: 'order',
        entityId: id,
        entityName: currentOrder?.customer || id,
        details: `تحديث حالة الطلب #${id.slice(-6)} إلى «${status}» (الزبون: ${currentOrder?.customer || '—'})`,
        user: adminUser,
      })
    } catch (err) {
      if (isNetworkError(err)) {
        reportNetworkOnline(false)
        enqueueOfflineAction('order_update_status', `تحديث حالة #${id.slice(0, 8)}`, {
          id,
          status,
          paymentStatus: nextPaymentStatus,
          restoreStock: status === 'ملغي' && currentOrder?.status !== 'ملغي',
        })
        setOrders(prev => prev.map(o => o.id === id ? { ...o, status, paymentStatus: nextPaymentStatus } : o))
        notify('تم حفظ تغيير الحالة محلياً — سيُرسل فور عودة الإنترنت.', 'info')
        return
      }
      console.error('Update order status error:', err)
      notify(getDatabaseWriteErrorMessage(err, 'تحديث حالة الطلب'), 'error')
      throw err
    }
  }

  async function handleUpdateOrder(order: Order) {
    const currentOrder = orders.find(item => item.id === order.id)
    const nextPaymentStatus: PaymentStatus =
      order.status === 'ملغي'
        ? 'cancelled'
        : order.paymentStatus === 'paid'
          ? 'paid'
          : currentOrder?.paymentStatus === 'cancelled'
            ? 'pending'
            : order.paymentStatus ?? currentOrder?.paymentStatus ?? 'pending'
    const normalizedOrder: Order = { ...order, paymentStatus: nextPaymentStatus }

    if (normalizedOrder.status === 'مكتمل' && currentOrder?.status !== 'مكتمل' && normalizedOrder.paymentStatus !== 'paid') {
      const message = 'يجب تأكيد الدفع قبل تحويل الطلب إلى «مكتمل».'
      notify(message, 'error')
      throw new Error(message)
    }
    try {
      if (normalizedOrder.status === 'ملغي' && currentOrder?.status !== 'ملغي') {
        await cancelOrderAndRestoreStock(normalizedOrder.id)
      }
      await updateOrder(normalizedOrder.id, normalizedOrder)
      if (currentOrder?.paymentReceiptUrl && currentOrder.paymentReceiptUrl !== normalizedOrder.paymentReceiptUrl) {
        await deleteStorageUrls([currentOrder.paymentReceiptUrl])
      }
      setOrders(prev => prev.map(item => item.id === normalizedOrder.id ? normalizedOrder : item))
      notify('تم حفظ تعديلات الطلب بنجاح')
      void recordAuditLog({ action: 'order_status_update', actionLabel: 'تعديل بيانات طلب', entity: 'order', entityId: normalizedOrder.id, entityName: normalizedOrder.customer || normalizedOrder.id, details: `تعديل بيانات الطلب #${normalizedOrder.id.slice(-6)}${normalizedOrder.status !== currentOrder?.status ? ` وتغيير الحالة إلى «${normalizedOrder.status}»` : ''}`, user: adminUser })
    } catch (err) {
      if (isNetworkError(err)) {
        reportNetworkOnline(false)
        enqueueOfflineAction('order_update', `تعديل طلب #${normalizedOrder.id.slice(0, 8)}`, {
          id: normalizedOrder.id,
          order: normalizedOrder,
          restoreStock: normalizedOrder.status === 'ملغي' && currentOrder?.status !== 'ملغي',
        })
        setOrders(prev => prev.map(item => item.id === normalizedOrder.id ? normalizedOrder : item))
        notify('تم حفظ تعديلات الطلب محلياً — ستُزامن فور عودة الإنترنت.', 'info')
        return
      }
      console.error('Update order error:', err)
      notify('تعذر حفظ تعديلات الطلب. تحقق من اتصالك وصلاحيات الإدارة.', 'error')
      throw err
    }
  }

  async function handleDeleteOrder(id: string) {
    try {
      const currentOrder = orders.find(order => order.id === id)
      await deleteStorageUrls(currentOrder?.paymentReceiptUrl ? [currentOrder.paymentReceiptUrl] : [])
      if (currentOrder && currentOrder.status !== 'ملغي') {
        await cancelOrderAndRestoreStock(id)
      }
      await deleteOrder(id)
      setOrders(prev => prev.filter(order => order.id !== id))
      notify('تم حذف الطلب بنجاح')
      void recordAuditLog({ action: 'order_delete', actionLabel: 'حذف طلب', entity: 'order', entityId: id, entityName: currentOrder?.customer || id, details: `حذف الطلب #${id.slice(-6)}${currentOrder?.status !== 'ملغي' ? ' بعد إعادة المخزون' : ''}`, user: adminUser })
    } catch (err) {
      if (isNetworkError(err)) {
        reportNetworkOnline(false)
        enqueueOfflineAction('order_delete', `حذف طلب #${id.slice(0, 8)}`, {
          id,
          restoreStock: Boolean(currentOrder && currentOrder.status !== 'ملغي'),
        })
        setOrders(prev => prev.filter(order => order.id !== id))
        notify('تم تسجيل حذف الطلب محلياً — سيُنفّذ فور عودة الإنترنت.', 'info')
        return
      }
      console.error('Delete order error:', err)
      notify('تعذر حذف الطلب. لم يتم تغيير أي بيانات.', 'error')
      throw err
    }
  }

  async function handleSaveSettings(next: SiteSettings): Promise<void> {
    if (!hasAnyPermission(adminUser, SETTINGS_EDIT_PERMISSIONS)) {
      const guardError = new Error('لا تملك صلاحية تعديل إعدادات المتجر.')
      notify(guardError.message, 'error')
      throw guardError
    }
    if (!settingsSyncedFromDbRef.current && !hasCachedSettingsRef.current) {
      const guardError = new Error('لم يتم تحميل إعدادات المتجر الحالية من قاعدة البيانات بعد. حدّث الصفحة ثم أعد المحاولة لحماية بيانات الدفع.')
      notify(guardError.message, 'error')
      throw guardError
    }
    try {
      await updateSiteSettings(next)
      settingsSyncedFromDbRef.current = true
      hasCachedSettingsRef.current = true
      setSettings(next)
      void recordAuditLog({ action: 'settings_update', actionLabel: 'تعديل إعدادات المتجر', entity: 'settings', entityName: 'store', details: 'حفظ إعدادات المتجر من لوحة التحكم', user: adminUser })
    } catch (err) {
      if (isNetworkError(err)) {
        reportNetworkOnline(false)
        enqueueOfflineAction('settings_update', 'تحديث إعدادات المتجر', next)
        hasCachedSettingsRef.current = true
        setSettings(next)
        notify('تم حفظ الإعدادات محلياً لعدم توفر الإنترنت — ستُرفع فور عودة الاتصال.', 'info')
        return
      }
      throw err
    }
  }

  // ─── Database Seeding & Clear Actions ─────────────────────────────────────────
  async function handleSeedDatabase() {
    try {
      const result = await seedInitialDatabase(MOCK_CATEGORIES, MOCK_PRODUCTS)
      notify(`تمت تهيئة المتجر بنجاح! (${result.productsCount} منتج، ${result.categoriesCount} قسم)`)
    } catch (err) {
      console.error('Seed database error:', err)
      notify('تعذر تهيئة المتجر. تحقق من الاتصال والصلاحيات.', 'error')
    }
  }

  async function handleClearDatabase() {
    try {
      await clearAllData()
      setProducts([])
      setCategories([])
      setOrders([])
      notify('تم مسح البيانات المؤقتة بنجاح 🗑️')
    } catch (err) {
      console.error('Clear database error:', err)
      notify('تعذر مسح البيانات. حاول مجدداً.', 'error')
    }
  }

  const adminHome = (
    <AdminGuard user={adminUser} ready={authReady}>
      <AdminLayout user={adminUser!} onLogout={handleAdminLogout} unseenOrdersCount={unseenOrdersCount}>
        <AdminOverview
          products={products}
          orders={orders}
          invoices={invoices}
          categoriesCount={categories.length}
          reviews={adminReviews}
          onNavigate={(_tab) => {}}
        />
      </AdminLayout>
    </AdminGuard>
  )

  return (
    <CurrencyProvider settings={settings}>
      <PackagingProvider options={settings.packagingOptions}>
        <ScrollManager />
        <ManifestSwitcher />
        <Suspense fallback={<RouteLoadingFallback />}>
          <Routes>
            {/* ── Store ── */}
            <Route
              path="/"
              element={
                isAdminHost ? adminHome : <StoreLayout
                  cartData={cart}
                  favoritesData={favorites}
                  onAddToCart={handleAddToCart}
                  onCheckout={() => setCheckoutOpen(true)}
                  settings={settings}
                >
                  <StorePage
                    products={products}
                    categories={publicCategories}
                    promotions={promotions}
                    reviews={publicReviews}
                    onAddToCart={handleAddToCart}
                    cartItems={cart.items}
                    favoriteIds={favorites.favoriteIds}
                    onToggleFavorite={handleToggleFavorite}
                    settings={settings}
                    isLoading={isLoadingInitialData && products.length === 0}
                    loadError={initialLoadError && products.length === 0}
                    onRetry={handleRetryInitialLoad}
                    newCategoryDays={settings.newCategoryDays ?? 14}
                    newProductDays={settings.newProductDays ?? 7}
                  />
                </StoreLayout>
              }
            />
            <Route
              path="/products"
              element={
                <StoreLayout
                  cartData={cart}
                  favoritesData={favorites}
                  onAddToCart={handleAddToCart}
                  onCheckout={() => setCheckoutOpen(true)}
                  settings={settings}
                >
                  <ProductsPage
                    products={products}
                    categories={publicCategories}
                    onAddToCart={handleAddToCart}
                    cartItems={cart.items}
                    favoriteIds={favorites.favoriteIds}
                    onToggleFavorite={handleToggleFavorite}
                    isLoading={isLoadingInitialData && products.length === 0}
                    loadError={initialLoadError && products.length === 0}
                    onRetry={handleRetryInitialLoad}
                    newCategoryDays={settings.newCategoryDays ?? 14}
                    newProductDays={settings.newProductDays ?? 7}
                  />
                </StoreLayout>
              }
            />
            <Route
              path="/categories"
              element={
                <StoreLayout
                  cartData={cart}
                  favoritesData={favorites}
                  onAddToCart={handleAddToCart}
                  onCheckout={() => setCheckoutOpen(true)}
                  settings={settings}
                >
                  <CategoriesPage
                    categories={publicCategories}
                    isLoading={isLoadingInitialData && publicCategories.length === 0}
                    loadError={initialLoadError && publicCategories.length === 0}
                    onRetry={handleRetryInitialLoad}
                    newCategoryDays={settings.newCategoryDays ?? 14}
                  />
                </StoreLayout>
              }
            />
            <Route
              path="/track"
              element={
                <StoreLayout
                  cartData={cart}
                  favoritesData={favorites}
                  onAddToCart={handleAddToCart}
                  onCheckout={() => setCheckoutOpen(true)}
                  settings={settings}
                >
                  <TrackOrderPage settings={settings} />
                </StoreLayout>
              }
            />
            <Route
              path="/order/:orderId"
              element={
                <StoreLayout
                  cartData={cart}
                  favoritesData={favorites}
                  onAddToCart={handleAddToCart}
                  onCheckout={() => setCheckoutOpen(true)}
                  settings={settings}
                >
                  <TrackOrderPage settings={settings} />
                </StoreLayout>
              }
            />

            {/* ── Admin Login ── */}
            <Route
              path="/admin/login"
              element={adminUser ? <Navigate to="/admin" replace /> : <AdminLogin onSuccess={handleSetAdminUser} />}
            />

            {/* ── Admin Panel ── */}
            <Route
              path="/admin"
              element={
                <AdminGuard user={adminUser} ready={authReady}>
                  <AdminLayout user={adminUser!} onLogout={handleAdminLogout} unseenOrdersCount={unseenOrdersCount}>
                    <AdminOverview
                      products={products}
                      orders={orders}
                      invoices={invoices}
                      categoriesCount={categories.length}
                      reviews={adminReviews}
                      onNavigate={(_tab) => {
                        /* AdminOverview handles all known tab navigation internally via useNavigate */
                      }}
                    />
                  </AdminLayout>
                </AdminGuard>
              }
            />
            <Route
              path="/admin/analytics"
              element={
                <AdminGuard user={adminUser} ready={authReady} permission="view_analytics">
                  <AdminLayout user={adminUser!} onLogout={handleAdminLogout} unseenOrdersCount={unseenOrdersCount}>
                    <AdminAnalytics notify={(msg, type) => notify(msg, type ?? 'success')} />
                  </AdminLayout>
                </AdminGuard>
              }
            />
            <Route
              path="/admin/products"
              element={
                <AdminGuard user={adminUser} ready={authReady} permission="manage_products">
                  <AdminLayout user={adminUser!} onLogout={handleAdminLogout} unseenOrdersCount={unseenOrdersCount}>
                    <AdminProducts
                      products={products}
                      loading={isLoadingInitialData && products.length === 0}
                      categories={categories}
                      user={adminUser!}
                      onAdd={handleAddProduct}
                      onDelete={handleDeleteProduct}
                      onUpdate={handleUpdateProduct}
                      onReorder={handleReorderProducts}
                      notify={(msg, type) => notify(msg, type ?? 'success')}
                    />
                  </AdminLayout>
                </AdminGuard>
              }
            />
            <Route
              path="/admin/inventory"
              element={
                <AdminGuard user={adminUser} ready={authReady} permission="manage_inventory">
                  <AdminLayout user={adminUser!} onLogout={handleAdminLogout} unseenOrdersCount={unseenOrdersCount}>
                    <AdminInventory
                      products={products}
                      loading={isLoadingInitialData && products.length === 0 && !batchesLoaded && !transactionsLoaded}
                      categories={categories}
                      batches={batches}
                      transactions={transactions}
                      orders={orders}
                      user={adminUser!}
                      onUpdateProduct={handleUpdateProduct}
                      onReceiveStock={async input => {
                        await receiveInventoryStock(input)
                        void recordAuditLog({ action: 'inventory_receive', actionLabel: 'استلام مخزون', entity: 'inventory', entityId: input.productId, entityName: input.productId, details: `استلام ${input.quantity} وحدة${input.variantId ? ` للمتغير ${input.variantId}` : ''} برقم دفعة ${input.batch?.batchNumber || input.batch?.batch_number || '—'}`, user: adminUser })
                      }}
                      onAdjustStock={async input => {
                        await adjustInventoryStock(input)
                        void recordAuditLog({ action: 'inventory_adjust', actionLabel: 'تسوية مخزون', entity: 'inventory', entityId: input.productId, entityName: input.productId, details: `تعديل المخزون إلى ${input.targetQuantity} — السبب: ${input.reason || '—'}`, user: adminUser })
                      }}
                      onDeleteBatch={async batchId => {
                        await deleteInventoryBatch(batchId)
                        void recordAuditLog({ action: 'inventory_batch_delete', actionLabel: 'حذف دفعة مخزون', entity: 'inventory', entityId: batchId, details: `حذف دفعة مخزون ${batchId}`, user: adminUser })
                      }}
                      onDeleteTransaction={async transactionId => {
                        await deleteInventoryTransaction(transactionId)
                        void recordAuditLog({ action: 'inventory_transaction_delete', actionLabel: 'حذف حركة مخزون', entity: 'inventory', entityId: transactionId, details: `حذف حركة مخزون ${transactionId}`, user: adminUser })
                      }}
                      onRefreshProducts={() => { void refreshProducts().then(items => setProducts(applySavedProductOrder(items, productOrderRef.current))) }}
                      onRefreshBatches={() => { void refreshInventoryBatches().then(setBatches) }}
                      onRefreshTransactions={() => { void refreshInventoryTransactions().then(setTransactions) }}
                      notify={(msg, type) => notify(msg, type ?? 'success')}
                    />
                  </AdminLayout>
                </AdminGuard>
              }
            />
            <Route
              path="/admin/packaging"
              element={
                <AdminGuard user={adminUser} ready={authReady} permission="manage_products">
                  <AdminLayout user={adminUser!} onLogout={handleAdminLogout} unseenOrdersCount={unseenOrdersCount}>
                    <AdminPackaging
                      settings={settings}
                      onSaveSettings={async (patch) => {
                        const updated = await patchSiteSettings(patch, settings)
                        setSettings(updated)
                        void recordAuditLog({ action: 'settings_update', actionLabel: 'تعديل إعدادات التغليف', entity: 'settings', entityName: 'packaging', details: 'تحديث إعدادات التغليف والشحن', user: adminUser })
                      }}
                      notify={notify}
                    />
                  </AdminLayout>
                </AdminGuard>
              }
            />
            <Route
              path="/admin/categories"
              element={
                <AdminGuard user={adminUser} ready={authReady} permission="manage_categories">
                  <AdminLayout user={adminUser!} onLogout={handleAdminLogout} unseenOrdersCount={unseenOrdersCount}>
                    <AdminCategories
                      categories={categories}
                      loading={!categoriesLoaded && categories.length === 0}
                      products={products}
                      user={adminUser!}
                      onAdd={handleAddCategory}
                      onUpdate={handleUpdateCategory}
                      onReorder={updates => Promise.all(updates.map(update => handleUpdateCategory(update, { silent: true }))).then(() => undefined)}
                      onDelete={handleDeleteCategory}
                      onMoveAndDelete={handleMoveProductsAndDeleteCategory}
                      notify={(msg, type) => notify(msg, type ?? 'success')}
                    />
                  </AdminLayout>
                </AdminGuard>
              }
            />
            <Route
              path="/admin/orders"
              element={
                <AdminGuard user={adminUser} ready={authReady} permission="manage_orders">
                  <AdminLayout user={adminUser!} onLogout={handleAdminLogout} unseenOrdersCount={unseenOrdersCount} onClearUnseenOrders={() => setUnseenOrdersCount(0)}>
                    <AdminOrders
                      orders={orders}
                      loading={!ordersLoaded && orders.length === 0}
                      invoices={invoices}
                      products={products}
                      settings={settings}
                      currentUser={adminUser}
                      onUpdateStatus={handleUpdateOrderStatus}
                      onUpdate={handleUpdateOrder}
                      onDelete={handleDeleteOrder}
                      onAddInvoice={handleAddInvoice}
                      onUpdateInvoice={handleUpdateInvoice}
                      onPersistSignature={handleSaveInvoiceSignature}
                      notify={(msg, type) => notify(msg, type ?? 'success')}
                    />
                  </AdminLayout>
                </AdminGuard>
              }
            />
            <Route
              path="/admin/invoices"
              element={
                <AdminGuard user={adminUser} ready={authReady} permission="manage_orders">
                  <AdminLayout user={adminUser!} onLogout={handleAdminLogout} unseenOrdersCount={unseenOrdersCount}>
                    <AdminInvoices invoices={invoices} loading={!invoicesLoaded && invoices.length === 0} settings={settings} user={adminUser!} onDelete={handleDeleteInvoice} notify={(msg, type) => notify(msg, type ?? 'success')} />
                  </AdminLayout>
                </AdminGuard>
              }
            />
            <Route
              path="/admin/wallets"
              element={
                <AdminGuard user={adminUser} ready={authReady} permission="manage_wallets">
                  <AdminLayout user={adminUser!} onLogout={handleAdminLogout} unseenOrdersCount={unseenOrdersCount}>
                    <AdminWallets
                      invoices={invoices}
                      orders={orders}
                      settings={settings}
                      onUpdateInvoice={handleUpdateInvoice}
                      onUpdateOrder={handleUpdateOrder}
                      notify={(msg, type) => notify(msg, type ?? 'success')}
                    />
                  </AdminLayout>
                </AdminGuard>
              }
            />
            <Route
              path="/admin/customers"
              element={
                <AdminGuard user={adminUser} ready={authReady} permission="manage_customers">
                  <AdminLayout user={adminUser!} onLogout={handleAdminLogout} unseenOrdersCount={unseenOrdersCount}>
                    <AdminCustomers orders={orders} invoices={invoices} loading={(!ordersLoaded || !invoicesLoaded) && orders.length === 0 && invoices.length === 0} />
                  </AdminLayout>
                </AdminGuard>
              }
            />
            <Route
              path="/admin/reviews"
              element={
                <AdminGuard user={adminUser} ready={authReady} permission="manage_reviews">
                  <AdminLayout user={adminUser!} onLogout={handleAdminLogout} unseenOrdersCount={unseenOrdersCount}>
                    <AdminReviews
                      reviews={adminReviews}
                      loading={!adminReviewsLoaded && adminReviews.length === 0}
                      onToggleVisibility={handleToggleReviewVisibility}
                      onDelete={handleDeleteReview}
                      notify={(msg, type) => notify(msg, type ?? 'success')}
                    />
                  </AdminLayout>
                </AdminGuard>
              }
            />
            <Route
              path="/admin/staff"
              element={
                <AdminGuard user={adminUser} ready={authReady} permission="manage_staff">
                  <AdminLayout user={adminUser!} onLogout={handleAdminLogout} unseenOrdersCount={unseenOrdersCount}>
                    <AdminStaff currentUser={adminUser!} notify={(msg, type) => notify(msg, type ?? 'success')} />
                  </AdminLayout>
                </AdminGuard>
              }
            />
            <Route
              path="/admin/logs"
              element={
                <AdminGuard user={adminUser} ready={authReady} permission="view_logs">
                  <AdminLayout user={adminUser!} onLogout={handleAdminLogout} unseenOrdersCount={unseenOrdersCount}>
                    <AdminLogs currentUser={adminUser!} notify={(msg, type) => notify(msg, type ?? 'success')} />
                  </AdminLayout>
                </AdminGuard>
              }
            />
            <Route
              path="/admin/coupons"
              element={
                <AdminGuard user={adminUser} ready={authReady} permission="manage_coupons">
                  <AdminLayout user={adminUser!} onLogout={handleAdminLogout} unseenOrdersCount={unseenOrdersCount}>
                    <div className="bg-white rounded-3xl border border-[#F0D4D8] p-6 sm:p-8 shadow-xs space-y-6 animate-fade-in">
                      <AdminCoupons
                        coupons={coupons}
                        onAdd={handleAddCoupon}
                        onUpdate={handleUpdateCoupon}
                        onDelete={handleDeleteCoupon}
                        notify={(msg, type) => notify(msg, type ?? 'success')}
                      />
                    </div>
                  </AdminLayout>
                </AdminGuard>
              }
            />
            <Route
              path="/admin/discounts"
              element={
                <AdminGuard user={adminUser} ready={authReady} permission="manage_discounts">
                  <AdminLayout user={adminUser!} onLogout={handleAdminLogout} unseenOrdersCount={unseenOrdersCount}>
                    <div className="bg-white rounded-3xl border border-[#F0D4D8] p-6 sm:p-8 shadow-xs space-y-6 animate-fade-in">
                      <AdminDiscounts
                        products={products}
                        categories={categories}
                        onUpdateProduct={handleUpdateProduct}
                        notify={(msg, type) => notify(msg, type ?? 'success')}
                      />
                    </div>
                  </AdminLayout>
                </AdminGuard>
              }
            />
            <Route
              path="/admin/promotions"
              element={
                <AdminGuard user={adminUser} ready={authReady} permission="manage_promotions">
                  <AdminLayout user={adminUser!} onLogout={handleAdminLogout} unseenOrdersCount={unseenOrdersCount}>
                    <div className="bg-white rounded-3xl border border-[#F0D4D8] p-6 sm:p-8 shadow-xs space-y-6 animate-fade-in">
                      <AdminPromotions
                        promotions={promotions}
                        products={products}
                        user={adminUser}
                        onAdd={handleAddPromotion}
                        onUpdate={handleUpdatePromotion}
                        onDelete={handleDeletePromotion}
                        notify={(msg, type) => notify(msg, type ?? 'success')}
                      />
                    </div>
                  </AdminLayout>
                </AdminGuard>
              }
            />
            <Route path="/admin/settings/coupons" element={<Navigate to="/admin/coupons" replace />} />
            <Route path="/admin/settings/promotions" element={<Navigate to="/admin/promotions" replace />} />
            <Route path="/admin/settings" element={<AdminGuard user={adminUser} ready={authReady} permission={SETTINGS_ACCESS_PERMISSIONS}><AdminLayout user={adminUser!} onLogout={handleAdminLogout} unseenOrdersCount={unseenOrdersCount}><AdminSettings settings={settings} user={adminUser} onSave={handleSaveSettings} notify={(msg, type) => notify(msg, type ?? 'success')} /></AdminLayout></AdminGuard>} />
            <Route path="/admin/settings/:tab" element={<AdminGuard user={adminUser} ready={authReady} permission={SETTINGS_ACCESS_PERMISSIONS}><AdminLayout user={adminUser!} onLogout={handleAdminLogout} unseenOrdersCount={unseenOrdersCount}><AdminSettings settings={settings} user={adminUser} onSave={handleSaveSettings} notify={(msg, type) => notify(msg, type ?? 'success')} /></AdminLayout></AdminGuard>} />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>

        <ToastContainer toasts={toasts} dismiss={dismiss} />
        <PWAInstallPrompt />
        <OfflineBanner onReconnect={() => { window.dispatchEvent(new Event('focus')) }} />
        {checkoutOpen && <CheckoutModal items={cart.items} total={cart.total} discountAmount={cart.discountAmount} finalTotal={cart.finalTotal} orderPackaging={cart.orderPackaging} orderPackagingOptions={settings.orderPackagingOptions} onSetOrderPackaging={cart.setOrderPackaging} couponCode={cart.coupon?.code} onApplyCoupon={handleApplyCoupon} onRemoveCoupon={() => cart.setCoupon(null)} settings={settings} onSubmit={handleCheckout} onClose={() => setCheckoutOpen(false)} />}
        {orderConfirmation && (
          <OrderConfirmationModal
            orderId={orderConfirmation.orderId}
            order={orderConfirmation.order}
            hasReceipt={orderConfirmation.hasReceipt}
            whatsappNumber={settings.whatsappNumber}
            storeName={settings.storeName}
            onClose={() => setOrderConfirmation(null)}
          />
        )}
      </PackagingProvider>
    </CurrencyProvider>
  )
}

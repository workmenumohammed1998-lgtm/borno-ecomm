import { useEffect, useMemo, useState, type FormEvent } from 'react'
import Pagination from '../ui/Pagination'
import {
  ArrowUpDown, CalendarDays, Check, CheckCircle2, Clock, Copy, CreditCard, Download,
  ExternalLink, FilePenLine, ImageDown, LayoutGrid, List, Loader2,
  MapPin, MessageCircle, Package, Phone, Printer, Receipt, ReceiptText,
  Search, Send, ShoppingBag, Ticket, Trash2, Truck, X, ChevronDown,
} from 'lucide-react'
import type {
  AdminUser, Invoice, InvoiceDraft, InvoiceSignature, Order, OrderStatus,
  PaymentMethod, PaymentMethodId, Product, SiteSettings,
} from '../../types'
import Modal from '../ui/Modal'
import SelectMenu, { type SelectOption } from '../ui/SelectMenu'
import AdminSelect from './AdminSelect'
import InvoiceEditor from './InvoiceEditor'
import PaymentReceiptModal from './PaymentReceiptModal'
import CustomDateRangeFilter, { type DateRangeValue, isDateWithinFilter } from '../ui/CustomDateRangeFilter'
import { exportOrdersToExcel } from '../../utils/orderExport'
import { isOrderPaid } from '../../utils/commerce'
import { formatPackagingWithBreakdown } from '../../context/PackagingContext'
import { getPickupTimeRange, PICKUP_TIME_RANGES } from '../../utils/pickupTime'
import { getDeliveryCityFee, isCashOnDelivery } from '../../utils/paymentUtils'
import { printThermalOrder } from '../../utils/invoice'
import { formatOrderItemName } from '../../utils/orderItemDisplay'
import { formatAdminDateTime } from '../../utils/adminDate'
import { PRODUCT_PLACEHOLDER } from '../../utils/placeholder'
import { normalizeWhatsAppNumber, whatsappLink } from '../../utils/whatsapp'
import {
  buildInvoiceShareText, buildManualInvoiceHtml, createManualInvoiceImage,
  downloadManualInvoiceImage, invoiceDateLabel, invoiceWhatsAppLink,
  nextInvoiceNumber, printManualInvoice,
} from '../../utils/manualInvoice'
import AdminLoadingState from './AdminLoadingState'

// ── Props ────────────────────────────────────────────────────────────────

interface Props {
  orders: Order[]
  loading?: boolean
  invoices: Invoice[]
  products: Product[]
  settings: SiteSettings
  currentUser?: AdminUser | null
  onUpdateStatus: (id: string, status: OrderStatus) => Promise<void>
  onUpdate: (order: Order) => Promise<void>
  onDelete: (id: string) => Promise<void>
  onAddInvoice: (draft: InvoiceDraft) => Promise<Invoice>
  onUpdateInvoice: (invoice: Invoice) => Promise<void>
  onPersistSignature?: (signature: InvoiceSignature) => Promise<void>
  notify: (msg: string, type?: 'success' | 'error') => void
}

// ── Constants ────────────────────────────────────────────────────────────

const ALL_STATUSES: OrderStatus[] = ['جديد', 'قيد التجهيز', 'تم التواصل', 'مكتمل', 'ملغي']

const STATUS_COLOR: Record<OrderStatus, string> = {
  'جديد':        'bg-amber-50 text-amber-900 border-amber-300',
  'قيد التجهيز': 'bg-blue-50 text-blue-900 border-blue-300',
  'تم التواصل':  'bg-purple-50 text-purple-900 border-purple-300',
  'مكتمل':       'bg-emerald-50 text-emerald-900 border-emerald-300',
  'ملغي':        'bg-red-50 text-red-900 border-red-300',
}
const STATUS_BORDER: Record<OrderStatus, string> = {
  'جديد':        'border-amber-300',
  'قيد التجهيز': 'border-blue-300',
  'تم التواصل':  'border-purple-300',
  'مكتمل':       'border-emerald-300',
  'ملغي':        'border-red-300',
}
const STATUS_DOT: Record<OrderStatus, string> = {
  'جديد':        'bg-amber-500',
  'قيد التجهيز': 'bg-blue-500',
  'تم التواصل':  'bg-purple-500',
  'مكتمل':       'bg-emerald-500',
  'ملغي':        'bg-red-500',
}
const STATUS_OPTIONS: SelectOption[] = ALL_STATUSES.map(status => ({
  value: status,
  label: status,
  icon: <span className={`w-2 h-2 shrink-0 rounded-full ${STATUS_DOT[status]}`} />,
}))

type SortKey  = 'createdAt' | 'total' | 'customer' | 'status'
type SortDir  = 'asc' | 'desc'
type ViewMode = 'table' | 'cards'

// ── Pure helpers ─────────────────────────────────────────────────────────

function localDateKey(value: string) {
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
function todayKey() { return localDateKey(new Date().toISOString()) }

function formatDate(value: string) {
  return formatAdminDateTime(value)
}

function formatDateShort(value: string) {
  const d  = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  const ms = Date.now() - d.getTime()
  const m  = Math.floor(ms / 60_000)
  const h  = Math.floor(ms / 3_600_000)
  const dy = Math.floor(ms / 86_400_000)
  if (m  < 1)  return 'الآن'
  if (m  < 60) return `منذ ${m} د`
  if (h  < 24) return `منذ ${h} س`
  if (dy < 7)  return `منذ ${dy} ي`
  return d.toLocaleDateString('ar-EG', { month: 'short', day: 'numeric' })
}

function formatOrderDateTimeParts(value: string) {
  const formatted = formatAdminDateTime(value)
  if (formatted === '—') {
    return { dateLabel: '—', timeLabel: '—', relativeLabel: '—' }
  }
  const [date, weekday, time] = formatted.split(' ')
  const dateLabel = `${date} ${weekday}`
  const timeLabel = time
  return { dateLabel, timeLabel, relativeLabel: formatDateShort(value) }
}

function formatOrderItems(order: Order) {
  return order.items
    .map(i => {
      const base = formatOrderItemName(i.productName, i.variantTitle)
      const pkg = formatPackagingWithBreakdown(i)
      return `${base}${pkg ? ` [تغليف: ${pkg}]` : ''} × ${i.quantity ?? 1}`
    })
    .join('، ') || '—'
}

function formatOrderCurrency(order: Order) {
  if (!order.displayCurrency || order.displayCurrency === 'ILS'
    || typeof order.displayTotal !== 'number' || !Number.isFinite(order.displayTotal)) return null
  const amount = order.displayTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const rate   = typeof order.displayRate === 'number' && Number.isFinite(order.displayRate) && order.displayRate > 0
    ? ` · 1 ${order.displayCurrency} = ${order.displayRate} ₪` : ''
  return `${amount} ${order.displayCurrency} وقت الطلب${rate}`
}

function formatIls(value: number) {
  return `${value.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ₪`
}

function formatPickupAt(value?: string) {
  if (!value) return ''
  const [date, time] = value.split('T')
  const [year, month, day] = date.split('-').map(Number)
  if (!year || !month || !day) return value
  const label = new Date(year, month - 1, day).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' })
  return `${label}${time ? ` — ${getPickupTimeRange(time)}` : ''}`
}

function paymentStatusView(order: Pick<Order, 'status' | 'paymentStatus'>) {
  if (order.status === 'ملغي') return { label: 'ملغاة',          box: 'border-red-300 bg-red-50 text-red-900' }
  if (isOrderPaid(order))      return { label: 'مؤكد',           box: 'border-emerald-300 bg-emerald-50 text-emerald-900' }
  return                              { label: 'بانتظار التأكيد', box: 'border-amber-300 bg-amber-50 text-amber-900' }
}

function getOrderLocation(order: Order) {
  return [order.governorate, order.city].filter(Boolean).join('، ') || order.address || ''
}

function getOrderAddress(order: Order) {
  const address = order.address?.trim() || ''
  const location = getOrderLocation(order)
  return address && address !== location ? address : ''
}

function ContactActions({ phone, compact = false }: { phone?: string; compact?: boolean }) {
  const [open, setOpen] = useState(false)
  const rawPhone = (phone || '').trim()
  const phoneValue = rawPhone.replace(/[^\d+]/g, '')

  if (!rawPhone || !phoneValue) return <span className="text-[11px] text-[#B07080]">لا يوجد رقم</span>

  return (
    <div className="relative inline-flex" onClick={event => event.stopPropagation()}>
      <button
        type="button"
        onClick={() => setOpen(value => !value)}
        className={compact
          ? 'inline-flex items-center gap-1.5 rounded-lg border border-[#F0D4D8] bg-[#FFF8F5] px-2 py-1 text-[11px] text-[#2D1215] hover:border-[#C41E3A]/50 hover:bg-[#FFF0F3] hover:text-[#C41E3A] font-mono font-semibold transition-all cursor-pointer shadow-xs'
          : 'inline-flex items-center gap-2 rounded-xl border border-[#F0D4D8] bg-white px-3 py-2 text-sm text-[#2D1215] hover:border-[#C41E3A]/50 hover:bg-[#FFF0F3] hover:text-[#C41E3A] font-mono transition-all cursor-pointer shadow-xs'}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`فتح خيارات التواصل مع الزبون ${rawPhone}`}
        title="اضغط لخيارات الاتصال والواتساب"
      >
        <Phone className={compact ? 'w-3 h-3 text-[#C41E3A]' : 'w-4 h-4 text-[#C41E3A]'} />
        <span dir="ltr">{rawPhone}</span>
        <ChevronDown className={`${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} text-[#B07080] transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="absolute z-30 top-full mt-2 right-0 min-w-44 rounded-xl border border-[#F0D4D8] bg-white p-1.5 shadow-xl" role="menu">
          <div className="px-3 py-1.5 text-[10px] font-bold text-[#B07080] border-b border-[#F0D4D8] mb-1">اختر طريقة التواصل</div>
          <a href={`tel:${phoneValue}`} className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold text-[#2D1215] hover:bg-[#FFF0F3] no-underline" role="menuitem">
            <Phone className="w-3.5 h-3.5 text-[#C41E3A]" /> اتصال هاتفي
          </a>
          <a href={whatsappLink(rawPhone)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-50 no-underline" role="menuitem">
            <MessageCircle className="w-3.5 h-3.5 text-emerald-600" /> واتساب
          </a>
        </div>
      )}
    </div>
  )
}

function getWhatsAppNumber(phone?: string) {
  return normalizeWhatsAppNumber(phone ?? '')
}

function getOrderTrackingUrl(order: Pick<Order, 'id' | 'phone'>) {
  const shortId = order.id.slice(0, 8).toUpperCase()
  const phoneParam = order.phone ? `&phone=${encodeURIComponent(order.phone)}` : ''
  return `${window.location.origin}/track?order=${shortId}${phoneParam}`
}

function buildPaymentConfirmationMessage(order: Order, method: PaymentMethod) {
  const itemCount = order.itemsCount || order.items.reduce((s, i) => s + (i.quantity ?? 1), 0)
  const pd = [
    method.accountName   && `اسم صاحب الحساب: ${method.accountName}`,
    method.accountNumber && `رقم الحساب/المحفظة: ${method.accountNumber}`,
    method.iban          && `IBAN: ${method.iban}`,
    method.branch        && `الفرع: ${method.branch}`,
    method.instructions  && `التعليمات: ${method.instructions}`,
  ].filter(Boolean)
  return [
    `السلام عليكم ${order.customer}`, '',
    'تم استلام طلبك وتأكيد الدفع معنا ✅',
    `رقم الطلب: #${order.id.slice(0, 8).toUpperCase()}`,
    `عدد القطع: ${itemCount}`,
    `الإجمالي: ${formatIls(order.total)}`,
    `طريقة الدفع: ${method.label}`,
    ...(pd.length > 0 ? ['', 'بيانات الدفع:', ...pd] : []),
    '', `رابط تتبع حالة طلبك: ${getOrderTrackingUrl(order)}`,
    'سنبدأ تجهيز طلبك والتواصل معك عند تحديث حالته.',
  ].join('\n')
}

// ── OrderCostBreakdown ───────────────────────────────────────────────────

function OrderCostBreakdown({ order }: { order: Order }) {
  const itemsTotal  = (order.items || []).reduce((s, i) => s + (Number(i.price) || 0) * (i.quantity ?? 1), 0)
  const shippingFee = Number(order.shippingFee) || 0
  const hasShipping = shippingFee > 0 || Boolean(order.city) || order.shippingStatus === 'free'
  const shippingLabel = order.fulfillmentMethod === 'pickup'
    ? 'مجاني (استلام من المعرض)'
    : order.shippingStatus === 'free'
      ? 'مجاني'
      : order.shippingFeeIncluded === false
        ? 'يُحدد عند التسليم حسب المكان'
        : shippingFee > 0
          ? formatIls(shippingFee)
          : 'غير محدد'
  return (
    <div className="space-y-1.5 text-xs">
      {(order.items || []).map((item, idx) => {
        const qty = item.quantity ?? 1
        return (
          <div key={`${item.productId}-${idx}`} className="flex items-start justify-between gap-3 text-[#7A4A50]">
            <span className="leading-relaxed">
              {formatOrderItemName(item.productName, item.variantTitle)} × {qty}
              {item.packagingName && (
                <span className="block text-[10px] font-semibold text-[#C41E3A]">
                  التغليف: {formatPackagingWithBreakdown(item)}
                </span>
              )}
            </span>
            <span className="font-semibold text-[#2D1215] whitespace-nowrap shrink-0" dir="ltr">{formatIls((Number(item.price) || 0) * qty)}</span>
          </div>
        )
      })}
      {order.orderPackaging && (
        <div className="flex items-start justify-between gap-3 text-[#C41E3A] font-semibold">
          <span>تغليف الطلبية كاملة{order.orderPackaging.variantName ? ` — ${order.orderPackaging.variantName}` : ''}</span>
          <span dir="ltr">{formatIls(order.orderPackaging.price)}</span>
        </div>
      )}
      {hasShipping && (
        <div className="flex items-center justify-between gap-3 pt-1.5 mt-1 border-t border-[#F0D4D8] text-[#C41E3A] font-bold">
          <span>التوصيل{order.city ? ` إلى ${order.city}` : ''}{order.shippingFeeIncluded === false ? ' (عند الاستلام)' : ''}</span>
          <span dir="ltr">{shippingLabel}</span>
        </div>
      )}
      <div className="flex items-center justify-between gap-3 pt-1.5 border-t border-[#F0D4D8] font-bold text-[#2D1215]">
        <span>مجموع المنتجات والتغليف</span><span dir="ltr">{formatIls(itemsTotal + (order.orderPackaging?.price || 0))}</span>
      </div>
      <div className="flex items-center justify-between gap-3 font-black text-[#C41E3A]">
        <span>الإجمالي المحفوظ</span><span dir="ltr">{formatIls(order.total)}</span>
      </div>
    </div>
  )
}

// ── Main Component ───────────────────────────────────────────────────────

export default function AdminOrders({
  orders, loading = false, invoices, products, settings,
  currentUser,
  onUpdateStatus, onUpdate, onDelete,
  onAddInvoice, onUpdateInvoice, onPersistSignature, notify,
}: Props) {
  const [statusFilter,    setStatusFilter]    = useState<'الكل' | OrderStatus>('الكل')
  const [dateRange,       setDateRange]       = useState<DateRangeValue>({ preset: 'all' })
  const [search,          setSearch]          = useState('')
  const [viewMode,        setViewMode]        = useState<ViewMode>(() => (
    typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches
      ? 'cards'
      : 'table'
  ))
  const [sortKey,         setSortKey]         = useState<SortKey>('createdAt')
  const [sortDir,         setSortDir]         = useState<SortDir>('desc')

  const [selectedOrder,   setSelectedOrder]   = useState<Order | null>(null)
  const [editingOrder,    setEditingOrder]    = useState<Order | null>(null)
  const [deletingOrder,   setDeletingOrder]   = useState<Order | null>(null)
  const [invoiceOrder,    setInvoiceOrder]    = useState<Order | null>(null)
  const [paymentOrder,    setPaymentOrder]    = useState<Order | null>(null)
  const [viewingReceipt,  setViewingReceipt]  = useState<{ url: string; order: Order } | null>(null)

  const [isDeleting,          setIsDeleting]          = useState(false)
  const [isConfirmingPayment, setIsConfirmingPayment] = useState(false)
  const [updatingStatusId,    setUpdatingStatusId]    = useState<string | null>(null)
  const [currentPage,         setCurrentPage]         = useState(1)
  const [pageSize,            setPageSize]            = useState(15)

  // ── Derived data ────────────────────────────────────────────────────────

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase()
    return orders.filter(o => {
      const dateOk   = isDateWithinFilter(o.createdAt, dateRange)
      const statusOk = statusFilter === 'الكل' || o.status === statusFilter
      const searchOk = !q || [o.customer, o.phone, o.altPhone, o.id, o.items.map(i => i.productName).join(' ')].join(' ').toLowerCase().includes(q)
      return dateOk && statusOk && searchOk
    })
  }, [orders, statusFilter, dateRange, search])

  const sortedOrders = useMemo(() => {
    return [...filteredOrders].sort((a, b) => {
      let cmp = 0
      if      (sortKey === 'createdAt') cmp = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      else if (sortKey === 'total')     cmp = a.total - b.total
      else if (sortKey === 'customer')  cmp = a.customer.localeCompare(b.customer, 'ar')
      else if (sortKey === 'status')    cmp = ALL_STATUSES.indexOf(a.status) - ALL_STATUSES.indexOf(b.status)
      return sortDir === 'asc' ? cmp : -cmp
    })
  }, [filteredOrders, sortKey, sortDir])

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortKey(key); setSortDir('desc') }
  }

  const pagedOrders = sortedOrders.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  // ── Handlers ────────────────────────────────────────────────────────────

  async function handleExport() {
    if (!filteredOrders.length) return notify('لا توجد طلبات مطابقة للفلاتر لتصديرها.')
    try {
      await exportOrdersToExcel(filteredOrders)
      notify(`تم تصدير ${filteredOrders.length} طلب إلى ملف Excel.`)
    } catch {
      notify('تعذر إنشاء ملف Excel. حاول مرة أخرى.', 'error')
    }
  }

  async function confirmDelete() {
    if (!deletingOrder) return
    setIsDeleting(true)
    try { await onDelete(deletingOrder.id); setDeletingOrder(null) } catch { } finally { setIsDeleting(false) }
  }

  async function handleStatusChange(id: string, status: OrderStatus) {
    if (updatingStatusId) return
    const order = orders.find(o => o.id === id)
    if (!order) return
    if (status === 'مكتمل' && order.status !== 'مكتمل' && !isOrderPaid(order)) {
      setSelectedOrder(null); setPaymentOrder(order); return
    }
    setUpdatingStatusId(id)
    try { await onUpdateStatus(id, status) } catch { } finally { setUpdatingStatusId(null) }
  }

  async function confirmPayment(methodId: PaymentMethodId, reference: string, targetStatus?: OrderStatus) {
    if (!paymentOrder || isConfirmingPayment) return
    const method = (settings.paymentMethods ?? []).find(m => m.id === methodId)
    const methodLabel = method?.label || paymentOrder.paymentMethodLabel || 'طريقة دفع مخصصة / محفظة'
    setIsConfirmingPayment(true)
    try {
      const nextStatus: OrderStatus = targetStatus || (paymentOrder.status === 'جديد' ? 'قيد التجهيز' : paymentOrder.status)
      await onUpdate({
        ...paymentOrder, status: nextStatus, paymentStatus: 'paid',
        paymentMethod: methodId || 'other', paymentMethodLabel: methodLabel,
        paymentReference: (reference || '').trim() || 'تم التحقق والاعتماد بنجاح',
        paymentConfirmedAt: new Date().toISOString(),
      })
      setPaymentOrder(null)
      notify('تم تأكيد الدفع واعتماد العملية بنجاح.', 'success')
    } catch { notify('تعذر حفظ تأكيد الدفع.', 'error') } finally { setIsConfirmingPayment(false) }
  }

  function handleSendPaymentMessage(order: Order) {
    const phone = getWhatsAppNumber(order.phone)
    if (!phone) { notify('لا يوجد رقم واتساب مسجل لهذا العميل.', 'error'); return }
    const method = settings.paymentMethods.find(m => m.id === order.paymentMethod)
      ?? settings.paymentMethods.find(m => m.id === order.requestedPaymentMethod)
      ?? settings.paymentMethods.find(m => m.enabled)
    if (!method) { notify('لا توجد طريقة دفع مفعّلة.', 'error'); return }
    const w = window.open(`https://wa.me/${phone}?text=${encodeURIComponent(buildPaymentConfirmationMessage(order, method))}`, '_blank', 'noopener,noreferrer')
    notify(w ? 'تم فتح واتساب برسالة تأكيد الدفع.' : 'تعذر فتح واتساب. اسمح بالنوافذ المنبثقة.', w ? 'success' : 'error')
  }

  // Shared action bridge — always closes drawer before opening modal
  const act = {
    edit:     (o: Order) => { setSelectedOrder(null); setEditingOrder(o) },
    delete:   (o: Order) => { setSelectedOrder(null); setDeletingOrder(o) },
    invoice:  (o: Order) => { setSelectedOrder(null); setInvoiceOrder(o) },
    payment:  (o: Order) => { setSelectedOrder(null); setPaymentOrder(o) },
    receipt:  (url: string, o: Order) => { setSelectedOrder(null); setViewingReceipt({ url, order: o }) },
  thermal:  (o: Order) => {
    const printedBy = currentUser?.name || currentUser?.username || currentUser?.email || ''
    if (!printThermalOrder(o, settings, printedBy)) notify('يرجى السماح بالنوافذ المنبثقة لطباعة الإيصال.', 'error')
  },
    whatsapp: (o: Order) => handleSendPaymentMessage(o),
    status:   (id: string, s: OrderStatus) => void handleStatusChange(id, s),
  }

  // Local sort-button component (uses closure over sortKey/sortDir/toggleSort)
  function SortBtn({ col, label }: { col: SortKey; label: string }) {
    const active = sortKey === col
    return (
      <button type="button" onClick={() => toggleSort(col)}
        className={`flex items-center gap-1 hover:text-[#C41E3A] transition-colors ${active ? 'text-[#C41E3A]' : 'text-[#2D1215]'}`}>
        {label}
        <ArrowUpDown className={`w-3 h-3 ${active ? 'opacity-100' : 'opacity-30'}`} />
        {active && <span className="text-[9px]">{sortDir === 'desc' ? '↓' : '↑'}</span>}
      </button>
    )
  }

  // ── Render ──────────────────────────────────────────────────────────────

  if (loading) return <AdminLoadingState label="الطلبات" />

  return (
    <div className="w-full min-w-0 space-y-4 max-w-7xl mx-auto animate-fade-in">

      {/* Header */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#F0D4D8] p-5 sm:p-7 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="eyebrow mb-1"><ShoppingBag className="w-3.5 h-3.5 text-[#C41E3A]" /><span>طلبات الزبائن والمتابعة</span></div>
            <h1 className="font-serif text-2xl sm:text-3xl font-normal text-[#2D1215] m-0" style={{ fontFamily: 'Cairo, sans-serif' }}>إدارة الطلبات</h1>
            <p className="text-xs text-[#7A4A50] m-0 mt-1">استعرض الطلبات، تابع حالتها، وأدِر كل تفاصيلها من مكان واحد.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 bg-[#FFF8F5] border border-[#F0D4D8] text-[#C41E3A] text-sm font-bold px-4 py-2 rounded-full">
              <ShoppingBag className="w-4 h-4" />{filteredOrders.length} من {orders.length} طلب
            </span>
            <div className="flex rounded-xl border border-[#F0D4D8] p-1 bg-[#FFF8F5]">
              <button onClick={() => setViewMode('table')} title="جدول"
                className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${viewMode === 'table' ? 'bg-white text-[#C41E3A] shadow-xs' : 'text-[#B07080]'}`}>
                <List className="w-4 h-4" />
              </button>
              <button onClick={() => setViewMode('cards')} title="بطاقات"
                className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${viewMode === 'cards' ? 'bg-white text-[#C41E3A] shadow-xs' : 'text-[#B07080]'}`}>
                <LayoutGrid className="w-4 h-4" />
              </button>
            </div>
            <button onClick={handleExport} className="inline-flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition-colors">
              <Download className="w-4 h-4" />تصدير Excel
            </button>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-[#F0D4D8] p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <CustomDateRangeFilter value={dateRange} onChange={v => { setDateRange(v); setCurrentPage(1) }} />
          <div className="relative flex-1 min-w-0 sm:max-w-72">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#C41E3A]" />
            <input value={search} onChange={e => { setSearch(e.target.value); setCurrentPage(1) }}
              placeholder="بحث بالاسم أو الهاتف أو رقم الطلب..."
              className="w-full bg-[#FFF8F5] border border-[#F0D4D8] rounded-xl pr-9 pl-3 py-2.5 text-xs outline-none focus:border-[#C41E3A]" />
          </div>
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {(['الكل', ...ALL_STATUSES] as const).map(s => (
            <button key={s} onClick={() => { setStatusFilter(s); setCurrentPage(1) }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 ${statusFilter === s ? 'bg-[#C41E3A] text-white' : 'text-[#7A4A50] hover:bg-[#FFF0F3]'}`}>
              {s} ({s === 'الكل' ? orders.length : orders.filter(o => o.status === s).length})
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      {filteredOrders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#F0D4D8] shadow-xs p-12 text-center">
          <ShoppingBag className="w-9 h-9 text-[#C41E3A] mx-auto mb-3" />
          <h3 className="font-serif text-xl text-[#2D1215] m-0 mb-1">لا توجد طلبات مطابقة</h3>
          <p className="text-xs text-[#7A4A50] m-0">غيّر الفلاتر أو اختر فترة أخرى.</p>
        </div>

      ) : viewMode === 'table' ? (
        /* ── Table View ── */
        <div className="w-full bg-white rounded-2xl border border-[#F0D4D8] shadow-xs overflow-hidden">
          <div className="overflow-x-auto overscroll-x-contain">
            <table className="w-full min-w-[700px] text-right border-collapse">
              <thead className="bg-gradient-to-l from-[#C41E3A]/10 to-[#FFF0F3] border-b-2 border-[#C41E3A]/20 text-xs select-none">
                <tr>
                  <th className="px-4 py-3 font-bold w-44"><SortBtn col="createdAt" label="الطلب والتاريخ" /></th>
                  <th className="px-4 py-3 font-bold w-52"><SortBtn col="customer" label="العميل" /></th>
                  <th className="px-4 py-3 font-bold min-w-[170px] text-[#2D1215]">التوصيل والملاحظات</th>
                  <th className="px-4 py-3 font-bold w-32"><SortBtn col="total" label="الإجمالي" /></th>
                  <th className="px-4 py-3 font-bold w-32 text-[#2D1215]">الدفع</th>
                  <th className="px-4 py-3 font-bold w-40"><SortBtn col="status" label="الحالة" /></th>
                  <th className="px-4 py-3 font-bold w-24 text-[#2D1215]">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0D4D8]">
                {pagedOrders.map(order => (
                  <OrderRow key={order.id} order={order}
                    updatingStatus={updatingStatusId === order.id}
                    onSelect={() => setSelectedOrder(order)}
                    onUpdateStatus={act.status}
                  />
                ))}
              </tbody>
            </table>
          </div>
          <Pagination currentPage={currentPage} totalItems={filteredOrders.length} pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={size => { setPageSize(size); setCurrentPage(1) }} />
        </div>

      ) : (
        /* ── Cards View ── */
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {pagedOrders.map(order => (
              <OrderCard key={order.id} order={order}
                updatingStatus={updatingStatusId === order.id}
                onSelect={() => setSelectedOrder(order)}
                onUpdateStatus={act.status}
              />
            ))}
          </div>
          <div className="bg-white rounded-2xl border border-[#F0D4D8] overflow-hidden shadow-xs">
            <Pagination currentPage={currentPage} totalItems={filteredOrders.length} pageSize={pageSize}
              onPageChange={setCurrentPage}
              onPageSizeChange={size => { setPageSize(size); setCurrentPage(1) }} />
          </div>
        </div>
      )}

      {/* Order Detail Drawer */}
      {selectedOrder && (
        <OrderDrawer
          order={selectedOrder}
          products={products}
          settings={settings}
          updatingStatus={updatingStatusId === selectedOrder.id}
          onClose={() => setSelectedOrder(null)}
          onEdit={() => act.edit(selectedOrder)}
          onDelete={() => act.delete(selectedOrder)}
          onOpenInvoice={() => act.invoice(selectedOrder)}
          onPrintThermal={() => act.thermal(selectedOrder)}
          onConfirmPayment={() => act.payment(selectedOrder)}
          onSendPaymentMessage={() => act.whatsapp(selectedOrder)}
          onViewReceipt={url => act.receipt(url, selectedOrder)}
          onUpdateStatus={act.status}
        />
      )}

      {/* Modals */}
      {editingOrder && (
        <OrderEditor order={editingOrder} onClose={() => setEditingOrder(null)}
          settings={settings}
          onSave={async o => { await onUpdate(o); setEditingOrder(null) }} />
      )}
      {deletingOrder && (
        <Modal onClose={() => !isDeleting && setDeletingOrder(null)} size="sm">
          <div className="p-4 sm:p-8">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center text-red-600 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <h2 className="font-serif text-xl m-0 text-[#2D1215]">حذف الطلب</h2>
            </div>
            <p className="text-sm text-[#7A4A50] leading-relaxed">هل تريد حذف طلب <strong>{deletingOrder.customer}</strong> نهائياً؟ لا يمكن استرجاعه.</p>
            <div className="flex justify-end gap-2 mt-6">
              <button disabled={isDeleting} onClick={() => setDeletingOrder(null)} className="px-4 py-2.5 rounded-xl text-xs font-bold text-[#7A4A50] hover:bg-[#FFF0F3]">إلغاء</button>
              <button disabled={isDeleting} onClick={confirmDelete} className="px-4 py-2.5 rounded-xl text-xs font-bold bg-red-700 hover:bg-red-800 text-white disabled:opacity-60">
                {isDeleting ? 'جارٍ الحذف...' : 'حذف نهائياً'}
              </button>
            </div>
          </div>
        </Modal>
      )}
      {invoiceOrder && (
        <OrderInvoiceModal order={invoiceOrder}
          existingInvoice={invoices.find(inv => inv.orderId === invoiceOrder.id) ?? null}
          invoices={invoices} products={products} settings={settings}
          onAdd={onAddInvoice} onUpdate={onUpdateInvoice} onPersistSignature={onPersistSignature}
          notify={notify} onClose={() => setInvoiceOrder(null)} />
      )}
      {paymentOrder && (
        <PaymentConfirmationModal order={paymentOrder} settings={settings} busy={isConfirmingPayment}
          onClose={() => !isConfirmingPayment && setPaymentOrder(null)} onConfirm={confirmPayment} />
      )}
      {viewingReceipt && (
        <PaymentReceiptModal url={viewingReceipt.url} order={viewingReceipt.order} settings={settings}
          onClose={() => setViewingReceipt(null)}
          onConfirmPayment={() => { const o = viewingReceipt.order; setViewingReceipt(null); setPaymentOrder(o) }}
          onSendPaymentMessage={() => handleSendPaymentMessage(viewingReceipt.order)} />
      )}
    </div>
  )
}

// ── OrderDetailModal ──────────────────────────────────────────────────────

function OrderDrawer({
  order, products, settings, updatingStatus, onClose,
  onEdit, onDelete, onOpenInvoice, onPrintThermal,
  onConfirmPayment, onSendPaymentMessage, onViewReceipt, onUpdateStatus,
}: {
  order: Order
  products: Product[]
  settings: SiteSettings
  updatingStatus: boolean
  onClose: () => void
  onEdit: () => void
  onDelete: () => void
  onOpenInvoice: () => void
  onPrintThermal: () => void
  onConfirmPayment: () => void
  onSendPaymentMessage: () => void
  onViewReceipt: (url: string) => void
  onUpdateStatus: (id: string, status: OrderStatus) => void
}) {
  const payment    = paymentStatusView(order)
  const location   = getOrderLocation(order)
  const itemCount  = order.itemsCount ?? order.items.reduce((s, i) => s + (i.quantity ?? 1), 0)
  const [copiedTrack, setCopiedTrack] = useState(false)
  const trackUrl = getOrderTrackingUrl(order)
  const trackSteps: OrderStatus[] = ['جديد', 'قيد التجهيز', 'تم التواصل', 'مكتمل']
  const activeStepIdx = trackSteps.indexOf(order.status)

  async function copyTrackingUrl() {
    try {
      await navigator.clipboard.writeText(trackUrl)
      setCopiedTrack(true)
      setTimeout(() => setCopiedTrack(false), 2000)
    } catch { }
  }

  return (
    <Modal onClose={onClose} size="md" structured>
      {/* ── Header ── */}
      <div className="shrink-0 bg-gradient-to-l from-[#C41E3A]/8 to-[#FFF0F3] border-b border-[#F0D4D8] px-4 sm:px-5 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            {/* Icon */}
            <div className="w-9 h-9 rounded-xl bg-[#C41E3A]/10 border border-[#C41E3A]/20 flex items-center justify-center shrink-0">
              <ShoppingBag className="w-4 h-4 text-[#C41E3A]" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] text-[#B07080] m-0 font-mono leading-none mb-1" dir="ltr">#{order.id.slice(0, 8)}</p>
              <h2 className="font-bold text-lg text-[#2D1215] m-0 leading-tight truncate">{order.customer}</h2>
              <div className="flex items-center flex-wrap gap-x-2.5 gap-y-0 mt-0.5">
                <span className="text-[10px] text-[#7A4A50] flex items-center gap-1" title={formatDate(order.createdAt)}>
                  <CalendarDays className="w-2.5 h-2.5 text-[#C41E3A]" />{formatDate(order.createdAt)}
                </span>
                {location && (
                  <span className="text-[10px] text-[#7A4A50] flex items-center gap-1">
                    <MapPin className="w-2.5 h-2.5 text-[#C41E3A]" />{location}
                  </span>
                )}
              </div>
            </div>
          </div>
          <button onClick={onClose} aria-label="إغلاق"
            className="w-8 h-8 rounded-lg hover:bg-[#F0D4D8] text-[#7A4A50] flex items-center justify-center shrink-0 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Status + Total pill row */}
        <div className="flex items-center justify-between gap-3 mt-2.5 pt-2.5 border-t border-[#F0D4D8]/70">
          <SelectMenu value={order.status} options={STATUS_OPTIONS}
            onChange={v => onUpdateStatus(order.id, v as OrderStatus)}
            disabled={updatingStatus}
            triggerClassName={`border rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${STATUS_COLOR[order.status]}`}
            chevronClassName="text-current" ariaLabel="حالة الطلب" />
          <div className="text-left">
            <strong className="text-xl text-[#C41E3A] font-black leading-none">{formatIls(order.total)}</strong>
            <span className="text-[10px] text-[#B07080] block mt-0.5">{itemCount} قطعة</span>
          </div>
        </div>
      </div>

      {/* ── Scrollable body ── */}
      <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-4">

        {/* ── Tracking Progress & Link ── */}
        <section>
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#C41E3A]" />
              <span className="text-sm font-bold text-[#2D1215]">مسار التتبع للزبون</span>
            </div>
            {order.updatedAt && order.updatedAt !== order.createdAt && (
              <span className="text-[11px] text-[#7A4A50] flex items-center gap-1">
                <Clock className="w-3 h-3 text-[#B07080]" />
                آخر تحديث: {formatDate(order.updatedAt)}
              </span>
            )}
          </div>
          <div className="rounded-2xl border border-[#F0D4D8] bg-[#FFF8F5] p-4 space-y-3">
            {order.status === 'ملغي' ? (
              <p className="text-xs font-bold text-red-700 m-0">الطلب ملغي — يظهر للزبون كطلب ملغي.</p>
            ) : (
              <div className="grid grid-cols-4 gap-1.5 text-center">
                {trackSteps.map((st, idx) => {
                  const done = activeStepIdx > idx
                  const current = activeStepIdx === idx
                  return (
                    <div key={st} className={`rounded-xl px-1.5 py-2 border text-[11px] font-bold transition-colors ${
                      current
                        ? 'bg-white border-[#C41E3A] text-[#C41E3A] shadow-2xs'
                        : done
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-white/60 border-[#F0D4D8] text-[#B07080]'
                    }`}>
                      {done ? '✓ ' : `${idx + 1}. `}{st}
                    </div>
                  )
                })}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#F0D4D8]">
              <button type="button" onClick={copyTrackingUrl}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-white hover:bg-[#FFF0F3] border border-[#F0D4D8] text-xs font-bold text-[#2D1215] transition-colors cursor-pointer">
                {copiedTrack ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-[#C41E3A]" />}
                <span>{copiedTrack ? 'تم نسخ رابط التتبع' : 'نسخ رابط التتبع'}</span>
              </button>
              <a href={trackUrl} target="_blank" rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-white hover:bg-[#FFF0F3] border border-[#F0D4D8] text-xs font-bold text-[#C41E3A] transition-colors no-underline">
                <ExternalLink className="w-3.5 h-3.5" />
                <span>معاينة صفحة التتبع</span>
              </a>
            </div>
          </div>
        </section>

        {/* Coupon */}
        {order.couponCode && (
          <div className="flex items-center gap-2.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 px-4 py-3">
            <Ticket className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="text-xs font-bold text-emerald-800 font-mono">{order.couponCode}</span>
            {order.discountAmount
              ? <span className="text-xs text-emerald-700 mr-auto">خصم {order.discountAmount} ₪</span>
              : null}
          </div>
        )}

        {order.fulfillmentMethod === 'pickup' && order.pickupAt && (
          <section>
            <div className="flex items-center gap-2 mb-3">
              <Clock className="w-4 h-4 text-[#C41E3A]" />
              <span className="text-sm font-bold text-[#2D1215]">موعد الاستلام من المعرض</span>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-900">
              {formatPickupAt(order.pickupAt)}
            </div>
          </section>
        )}

        {/* ── Items & Cost ── */}
        <section>
          <div className="flex items-center gap-2 mb-3">
            <Package className="w-4 h-4 text-[#C41E3A]" />
            <span className="text-sm font-bold text-[#2D1215]">المنتجات والتكاليف</span>
          </div>
          <div className="rounded-2xl border border-[#F0D4D8] bg-[#FFF8F5] p-4">
            <div className="space-y-2.5 mb-4 pb-4 border-b border-[#F0D4D8]">
              {order.items.map((item, index) => {
                const product = products.find(candidate => candidate.id === item.productId)
                const image = item.image || product?.images?.[0]?.url || PRODUCT_PLACEHOLDER
                return (
                  <div key={`${item.productId}-${item.variantId || index}`} className="flex items-center gap-3 rounded-xl bg-white border border-[#F0D4D8] px-2.5 py-2">
                    <img src={image} alt={item.productName} className="w-12 h-12 rounded-lg object-cover border border-[#F0D4D8] bg-[#FFF8F5] shrink-0" loading="lazy" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-[#2D1215] truncate m-0">{item.productName}</p>
                      {item.variantTitle && <p className="text-[10px] text-[#7A4A50] truncate m-0 mt-0.5">{item.variantTitle}</p>}
                      {item.packagingName && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#C41E3A] bg-[#FFF0F3] border border-[#F0D4D8] rounded-md px-1.5 py-0.5 mt-1 max-w-full">
                          {item.packagingColorHex && (
                            <span className="w-2 h-2 rounded-full border border-black/15 shrink-0" style={{ backgroundColor: item.packagingColorHex }} />
                          )}
                          <span className="truncate">تغليف: {formatPackagingWithBreakdown(item)}</span>
                        </span>
                      )}
                      <p className="text-[11px] text-[#7A4A50] m-0 mt-1">الكمية: {item.quantity ?? 1}</p>
                    </div>
                    <span className="text-xs font-black text-[#C41E3A] whitespace-nowrap">{formatIls((Number(item.price) || 0) * (item.quantity ?? 1))}</span>
                  </div>
                )
              })}
            </div>
            <OrderCostBreakdown order={order} />
            {formatOrderCurrency(order) && (
              <p className="text-[11px] text-[#C41E3A] mt-3 m-0 pt-3 border-t border-[#F0D4D8]">
                {formatOrderCurrency(order)}
              </p>
            )}
          </div>
        </section>

        {/* ── Payment ── */}
        <section>
          <div className="flex items-center gap-2 mb-3">
            <CreditCard className="w-4 h-4 text-[#C41E3A]" />
            <span className="text-sm font-bold text-[#2D1215]">الدفع</span>
          </div>
          <div className="space-y-2.5">
            {/* Status badge */}
            <div className={`rounded-2xl border px-4 py-3 text-sm flex items-center justify-between gap-3 ${payment.box}`}>
              <span className="font-semibold text-xs">{order.paymentMethodLabel || order.requestedPaymentMethod || 'لم يُحدد طريقة الدفع'}</span>
              <span className="font-bold text-xs">{payment.label}</span>
            </div>
            {/* Receipt preview */}
            {order.paymentReceiptUrl && (
              <button onClick={() => onViewReceipt(order.paymentReceiptUrl!)}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs font-bold transition-colors cursor-pointer">
                <Receipt className="w-4 h-4 text-emerald-600" />
                معاينة إشعار التحويل المرفوع 📎
              </button>
            )}
            {/* Confirm payment */}
            {order.status !== 'ملغي' && !isOrderPaid(order) && (
              <button onClick={onConfirmPayment}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer shadow-sm">
                <CheckCircle2 className="w-4 h-4" />تأكيد واعتماد الدفع
              </button>
            )}
            {/* Send WA message */}
            {order.status !== 'ملغي' && isOrderPaid(order) && order.phone && (
              <button onClick={onSendPaymentMessage}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs font-bold transition-colors cursor-pointer">
                <Send className="w-4 h-4 text-emerald-600" />
                إرسال رسالة تأكيد الدفع عبر واتساب
              </button>
            )}
            {/* Reference & Confirmed At */}
            {(order.paymentReference || (isOrderPaid(order) && order.paymentConfirmedAt)) && (
              <div className="bg-[#FFF8F5] border border-[#F0D4D8] rounded-xl px-3 py-2 space-y-1">
                {order.paymentReference && (
                  <p className="text-[11px] text-[#7A4A50] m-0 font-mono">
                    مرجع: {order.paymentReference}
                  </p>
                )}
                {isOrderPaid(order) && order.paymentConfirmedAt && (
                  <p className="text-[11px] text-emerald-800 font-semibold m-0">
                    تم اعتماد الدفع: {formatDate(order.paymentConfirmedAt)}
                  </p>
                )}
              </div>
            )}
          </div>
        </section>

        {/* ── Contact ── */}
        {(order.phone || order.altPhone) && (
          <section>
            <div className="flex items-center gap-2 mb-3">
              <Phone className="w-4 h-4 text-[#C41E3A]" />
              <span className="text-sm font-bold text-[#2D1215]">التواصل</span>
            </div>
            <div className="rounded-2xl border border-[#F0D4D8] bg-[#FFF8F5] p-4 space-y-2.5">
              {order.phone && (
                <div className="flex items-center justify-between gap-3">
                  <ContactActions phone={order.phone} />
                </div>
              )}
              {order.altPhone && (
                <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#F0D4D8]/80">
                  <span className="text-[11px] font-bold text-[#7A4A50] shrink-0">رقم بديل:</span>
                  <ContactActions phone={order.altPhone} />
                </div>
              )}
            </div>
          </section>
        )}

        {/* ── Notes ── */}
        {order.notes && (
          <section>
            <div className="flex items-center gap-2 mb-3">
              <span className="text-base">📋</span>
              <span className="text-sm font-bold text-[#2D1215]">ملاحظات الطلب</span>
            </div>
            <p className="text-sm text-[#7A4A50] bg-amber-500/10 border border-amber-500/20 rounded-2xl px-4 py-3 m-0 leading-relaxed">{order.notes}</p>
          </section>
        )}

        {/* ── Delivery notes ── */}
        {order.deliveryNotes && (
          <section>
            <div className="flex items-center gap-2 mb-3">
              <span className="text-base">🚚</span>
              <span className="text-sm font-bold text-[#2D1215]">ملاحظات التوصيل</span>
            </div>
            <p className="text-sm text-[#7A4A50] bg-blue-500/10 border border-blue-500/20 rounded-2xl px-4 py-3 m-0 leading-relaxed">{order.deliveryNotes}</p>
          </section>
        )}
      </div>

      {/* ── Footer actions ── */}
      <div className="shrink-0 border-t border-[#F0D4D8] bg-[#FFF8F5] px-4 py-2.5">
        <div className="grid grid-cols-4 gap-1.5">
          <button onClick={onEdit}
            className="flex items-center justify-center gap-1 py-2 px-1 rounded-xl bg-white hover:bg-[#FFF0F3] border border-[#F0D4D8] hover:border-[#C41E3A]/30 text-[11px] font-bold text-[#C41E3A] transition-all cursor-pointer shadow-xs">
            <FilePenLine className="w-3.5 h-3.5" />تعديل
          </button>
          <button onClick={onOpenInvoice}
            className="flex items-center justify-center gap-1 py-2 px-1 rounded-xl bg-white hover:bg-emerald-50 border border-[#F0D4D8] hover:border-emerald-300 text-[11px] font-bold text-emerald-700 transition-all cursor-pointer shadow-xs">
            <ReceiptText className="w-3.5 h-3.5" />فاتورة
          </button>
          <button onClick={onPrintThermal}
            className="flex items-center justify-center gap-1 py-2 px-1 rounded-xl bg-white hover:bg-[#FFF0F3] border border-[#F0D4D8] text-[11px] font-bold text-[#2D1215] transition-all cursor-pointer shadow-xs">
            <Printer className="w-3.5 h-3.5" />حرارية
          </button>
          <button onClick={onDelete}
            className="flex items-center justify-center gap-1 py-2 px-1 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 hover:border-red-400 text-[11px] font-bold text-red-600 transition-all cursor-pointer shadow-xs">
            <Trash2 className="w-3.5 h-3.5" />حذف
          </button>
        </div>
      </div>
    </Modal>
  )
}

// ── OrderRow ──────────────────────────────────────────────────────────────

function OrderRow({ order, updatingStatus, onSelect, onUpdateStatus }: {
  order: Order
  updatingStatus: boolean
  onSelect: () => void
  onUpdateStatus: (id: string, status: OrderStatus) => void
}) {
  const payment    = paymentStatusView(order)
  const dt         = formatOrderDateTimeParts(order.createdAt)

  return (
    <tr onClick={onSelect} className="hover:bg-[#FFF8F5] transition-colors cursor-pointer">
      {/* ID + clear date & time */}
      <td className="px-4 py-3.5 align-top">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-xs font-mono font-bold text-[#7A4A50]" dir="ltr">#{order.id.slice(0, 8)}</span>
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#FFF0F3] text-[#C41E3A] border border-[#F0D4D8]">
            {dt.relativeLabel}
          </span>
        </div>
        <div className="mt-1.5 inline-flex flex-col gap-0.5 bg-[#FFF8F5] border border-[#F0D4D8] rounded-xl px-2.5 py-1.5" title={formatDate(order.createdAt)}>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#2D1215] whitespace-nowrap" dir="ltr">
            <CalendarDays className="w-3 h-3 text-[#C41E3A] shrink-0" />
            <span>{dt.dateLabel}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#7A4A50] whitespace-nowrap">
            <Clock className="w-3 h-3 text-[#D4AF37] shrink-0" />
            <span>{dt.timeLabel}</span>
          </span>
        </div>
      </td>

      {/* Customer */}
      <td className="px-4 py-3.5 align-top">
        <strong className="block text-sm text-[#2D1215] truncate max-w-[200px]">{order.customer}</strong>
        {order.phone && (
          <div className="flex items-center gap-1.5 text-[11px] text-[#7A4A50] mt-1">
            <ContactActions phone={order.phone} compact />
          </div>
        )}
        {order.altPhone && (
          <div className="flex items-center gap-1.5 text-[11px] text-[#7A4A50] mt-1">
            <span className="text-[10px] font-bold text-[#9A6870] shrink-0">بديل:</span>
            <ContactActions phone={order.altPhone} compact />
          </div>
        )}
      </td>

      {/* Delivery / Location & Badges */}
      <td className="px-4 py-3.5 align-top">
        {order.fulfillmentMethod === 'pickup' ? (
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#C41E3A] bg-[#FFF0F3] border border-[#F0D4D8] rounded-lg px-2 py-0.5">
              <MapPin className="w-3 h-3 shrink-0" />
              <span>استلام من المعرض</span>
            </span>
            {order.pickupAt && (
              <span className="block text-[10px] text-amber-700 font-bold">
                الموعد: {formatPickupAt(order.pickupAt)}
              </span>
            )}
          </div>
        ) : getOrderLocation(order) ? (
          <div className="flex items-start gap-1.5 text-xs text-[#7A4A50] font-medium min-w-0">
            <MapPin className="w-3.5 h-3.5 text-[#C41E3A] shrink-0 mt-0.5" />
            <span className="leading-snug min-w-0">
              <span className="block truncate max-w-[190px]" title={getOrderLocation(order)}>{getOrderLocation(order)}</span>
              {getOrderAddress(order) && (
                <span className="block text-[10px] text-[#9A6870] font-normal line-clamp-2 max-w-[210px]" title={getOrderAddress(order)}>
                  {getOrderAddress(order)}
                </span>
              )}
            </span>
          </div>
        ) : (
          <span className="text-[11px] text-[#B07080]">—</span>
        )}
        {(order.couponCode || order.notes) && (
          <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
            {order.couponCode && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 text-[10px] font-mono font-bold border border-emerald-500/20">
                <Ticket className="w-2.5 h-2.5" />{order.couponCode}
              </span>
            )}
            {order.notes && (
              <span className="text-[10px] text-amber-700 bg-amber-500/10 border border-amber-500/20 rounded px-1.5 py-0.5 font-semibold" title={order.notes}>
                يوجد ملاحظة
              </span>
            )}
          </div>
        )}
      </td>

      {/* Total */}
      <td className="px-4 py-3.5">
        <strong className="text-sm text-[#C41E3A] block">{formatIls(order.total)}</strong>
        <span className="text-[11px] text-[#B07080]">
          {order.itemsCount ?? order.items.reduce((s, i) => s + (i.quantity ?? 1), 0)} قطعة
        </span>
      </td>

      {/* Payment */}
      <td className="px-4 py-3.5">
        <span className={`inline-flex items-center px-2 py-0.5 rounded-lg border text-[11px] font-bold ${payment.box}`}>
          {payment.label}
        </span>
        {order.paymentReceiptUrl && (
          <span title="يوجد إشعار تحويل"><Receipt className="w-3 h-3 text-emerald-600 block mt-1" /></span>
        )}
      </td>

      {/* Status dropdown */}
      <td className="px-4 py-3.5" onClick={e => e.stopPropagation()}>
        <SelectMenu value={order.status} options={STATUS_OPTIONS}
          onChange={v => onUpdateStatus(order.id, v as OrderStatus)}
          disabled={updatingStatus}
          triggerClassName={`border rounded-xl px-2.5 py-1.5 text-xs font-bold ${STATUS_COLOR[order.status]}`}
          chevronClassName="text-current" ariaLabel="حالة الطلب" />
      </td>

      {/* Actions */}
      <td className="px-4 py-3.5" onClick={e => e.stopPropagation()}>
        <div className="flex items-center gap-1.5">
          <button onClick={onSelect}
            className="px-2.5 py-1.5 rounded-lg bg-[#FFF8F5] hover:bg-[#FFF0F3] border border-[#F0D4D8] text-xs font-bold text-[#C41E3A] transition-colors whitespace-nowrap">
            تفاصيل
          </button>
        </div>
      </td>
    </tr>
  )
}

// ── OrderCard ─────────────────────────────────────────────────────────────

function OrderCard({ order, updatingStatus, onSelect, onUpdateStatus }: {
  order: Order
  updatingStatus: boolean
  onSelect: () => void
  onUpdateStatus: (id: string, status: OrderStatus) => void
}) {
  const payment    = paymentStatusView(order)
  const itemCount  = order.itemsCount ?? order.items.reduce((s, i) => s + (i.quantity ?? 1), 0)
  const dt         = formatOrderDateTimeParts(order.createdAt)

  return (
    <article onClick={onSelect}
      className={`bg-white rounded-2xl border-2 ${STATUS_BORDER[order.status]} shadow-xs p-4 flex flex-col gap-3 hover:shadow-md transition-all cursor-pointer`}>

      {/* Customer + total */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <span className="text-[10px] font-mono text-[#B07080]" dir="ltr">#{order.id.slice(0, 8)}</span>
          <h3 className="font-bold text-base text-[#2D1215] m-0 mt-0.5 truncate">{order.customer}</h3>
          {order.phone && (
            <div className="flex items-center gap-1.5 text-[11px] text-[#7A4A50] mt-0.5" dir="ltr" onClick={e => e.stopPropagation()}>
              <ContactActions phone={order.phone} compact />
            </div>
          )}
          {order.altPhone && (
            <div className="flex items-center gap-1.5 text-[11px] text-[#7A4A50] mt-0.5" onClick={e => e.stopPropagation()}>
              <span className="text-[10px] font-bold text-[#9A6870] shrink-0">بديل:</span>
              <ContactActions phone={order.altPhone} compact />
            </div>
          )}
          {(getOrderLocation(order) || getOrderAddress(order)) && (
            <div className="flex items-start gap-1.5 text-[11px] text-[#7A4A50] mt-1.5 min-w-0">
              <MapPin className="w-3.5 h-3.5 text-[#C41E3A] shrink-0 mt-0.5" />
              <div className="min-w-0 leading-snug">
                <span className="block truncate" title={getOrderLocation(order)}>{getOrderLocation(order)}</span>
                {getOrderAddress(order) && (
                  <span className="block text-[10px] text-[#9A6870] font-normal line-clamp-2" title={getOrderAddress(order)}>
                    {getOrderAddress(order)}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
        <div className="text-left shrink-0">
          <strong className="text-lg text-[#C41E3A] block font-black">{formatIls(order.total)}</strong>
          <span className="text-[11px] text-[#B07080]">{itemCount} قطعة</span>
        </div>
      </div>

      {/* Badges */}
      <div className="flex items-center gap-2 flex-wrap" onClick={e => e.stopPropagation()}>
        <span className={`px-2 py-0.5 rounded-lg border text-[11px] font-bold ${payment.box}`}>{payment.label}</span>
        {order.paymentReceiptUrl && <span title="يوجد إشعار تحويل"><Receipt className="w-3.5 h-3.5 text-emerald-600" /></span>}
        {order.couponCode && (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 text-[10px] font-mono font-bold border border-emerald-500/20">
            <Ticket className="w-2.5 h-2.5" />{order.couponCode}
          </span>
        )}
        {order.notes && <span className="text-[10px] text-amber-700 bg-amber-500/10 border border-amber-500/20 rounded px-1.5 py-0.5">ملاحظة</span>}
        {order.fulfillmentMethod === 'pickup' && <span className="text-[10px] text-[#C41E3A] bg-[#FFF0F3] border border-[#F0D4D8] rounded px-1.5 py-0.5">استلام من المعرض</span>}
      </div>

      {/* Clear Date & Time Strip */}
      <div
        className="flex items-center justify-between gap-2 rounded-xl bg-[#FFF8F5] border border-[#F0D4D8] px-3 py-2 text-[11px]"
        title={formatDate(order.createdAt)}
      >
        <div className="flex items-center gap-3 flex-wrap">
          <span className="inline-flex items-center gap-1.5 font-bold text-[#2D1215]" dir="ltr">
            <CalendarDays className="w-3.5 h-3.5 text-[#C41E3A] shrink-0" />
            <span>{dt.dateLabel}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#7A4A50]">
            <Clock className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
            <span>{dt.timeLabel}</span>
          </span>
        </div>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white text-[#C41E3A] border border-[#F0D4D8] shrink-0">
          {dt.relativeLabel}
        </span>
      </div>

      {/* Footer: status + actions */}
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#F0D4D8]" onClick={e => e.stopPropagation()}>
        <SelectMenu value={order.status} options={STATUS_OPTIONS}
          onChange={v => onUpdateStatus(order.id, v as OrderStatus)}
          disabled={updatingStatus}
          triggerClassName={`border rounded-xl px-2.5 py-1.5 text-[11px] font-bold ${STATUS_COLOR[order.status]}`}
          chevronClassName="text-current" ariaLabel="حالة الطلب" />
        <button onClick={onSelect}
          className="px-3 py-1.5 rounded-xl bg-[#C41E3A] text-white text-[11px] font-bold hover:bg-[#A01729] transition-colors">
          تفاصيل الطلب
        </button>
      </div>
    </article>
  )
}

// ── PaymentMethodData ─────────────────────────────────────────────────────

function PaymentMethodData({ method }: { method: PaymentMethod }) {
  const rows = [
    method.accountName   && { label: 'اسم صاحب الحساب', value: method.accountName },
    method.accountNumber && { label: method.id === 'bank_palestine' ? 'رقم الحساب' : 'رقم المحفظة / الجوال', value: method.accountNumber },
    method.iban          && { label: 'IBAN', value: method.iban },
    method.branch        && { label: 'الفرع', value: method.branch },
    method.paymentLink   && { label: 'رابط الدفع', value: method.paymentLink },
  ].filter((r): r is { label: string; value: string } => Boolean(r))
  if (!rows.length) return null
  return (
    <div className="mt-3 rounded-xl border border-[#F0D4D8] bg-[#FFF8F5]/60 p-3 text-xs text-[#7A4A50]">
      <p className="font-bold text-[#2D1215] m-0 mb-2">بيانات التحويل</p>
      {rows.map(r => (
        <div key={r.label} className="flex justify-between gap-3 py-0.5">
          <span>{r.label}</span>
          <strong className="text-[#2D1215] text-left" dir={r.label.includes('رقم') || r.label.includes('IBAN') ? 'ltr' : 'rtl'}>{r.value}</strong>
        </div>
      ))}
    </div>
  )
}

// ── PaymentConfirmationModal ──────────────────────────────────────────────

function PaymentConfirmationModal({ order, settings, busy, onClose, onConfirm }: {
  order: Order; settings: SiteSettings; busy: boolean
  onClose: () => void
  onConfirm: (methodId: PaymentMethodId, reference: string, targetStatus?: OrderStatus) => Promise<void>
}) {
  const enabledMethods   = (settings.paymentMethods ?? []).filter(m => m.enabled)
  const availableMethods = enabledMethods.length > 0 ? enabledMethods : (settings.paymentMethods ?? [])
  const initialMethod    = availableMethods.find(m => m.id === order.paymentMethod || m.id === order.requestedPaymentMethod)?.id
    ?? availableMethods[0]?.id ?? (order.paymentMethod || 'other')

  const [methodId,     setMethodId]     = useState<PaymentMethodId>(initialMethod)
  const [reference,    setReference]    = useState(order.paymentReference ?? '')
  const [targetStatus, setTargetStatus] = useState<OrderStatus>(order.status === 'جديد' ? 'قيد التجهيز' : order.status)
  const [confirmed,    setConfirmed]    = useState(true)
  const [error,        setError]        = useState('')
  const selectedMethod = availableMethods.find(m => m.id === methodId)
  const methodOptions  = availableMethods.length > 0
    ? availableMethods.map(m => ({ value: m.id, label: m.label }))
    : [{ value: 'other', label: order.paymentMethodLabel || 'طريقة دفع مخصصة / محفظة' }]

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!confirmed) { setError('يرجى تأكيد التحقق من الدفع للمتابعة.'); return }
    setError('')
    await onConfirm(methodId || 'other', reference.trim() || 'تم التحقق والاعتماد بنجاح', targetStatus)
  }

  return (
    <Modal onClose={onClose} size="md">
      <form onSubmit={submit} className="p-4 sm:p-8">
        <div className="flex items-start justify-between gap-4 border-b border-[#F0D4D8] pb-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-serif text-xl font-bold text-[#2D1215] m-0">تأكيد واعتماد الدفع</h2>
              <p className="text-xs text-[#7A4A50] m-0 mt-1">تسجيل وصول المبلغ وتحديث حالة الطلب.</p>
            </div>
          </div>
          <button type="button" onClick={onClose} disabled={busy} className="w-9 h-9 rounded-xl hover:bg-[#FFF0F3] text-[#7A4A50] flex items-center justify-center disabled:opacity-50" aria-label="إغلاق">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 rounded-2xl border border-[#F0D4D8] bg-[#FFF8F5]/60 p-4 flex items-center justify-between gap-3">
          <div><p className="text-xs text-[#7A4A50] m-0">العميل</p><strong className="text-sm text-[#2D1215]">{order.customer}</strong></div>
          <div className="text-left"><p className="text-xs text-[#7A4A50] m-0">الإجمالي</p><strong className="text-lg text-[#C41E3A]">{formatIls(order.total)}</strong></div>
        </div>

        {order.paymentReceiptUrl && (
          <div className="mt-4 rounded-2xl border border-emerald-300 bg-emerald-50/70 p-3.5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                <Receipt className="w-4 h-4 text-emerald-700" />إشعار التحويل المرفوع:
              </span>
              <a href={order.paymentReceiptUrl} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:underline">
                <ExternalLink className="w-3.5 h-3.5" />عرض بالحجم الكامل
              </a>
            </div>
            <div className="rounded-xl overflow-hidden border border-emerald-200 bg-white max-h-48 flex items-center justify-center p-1">
              <img src={order.paymentReceiptUrl} alt="إشعار التحويل"
                className="max-h-44 w-auto object-contain cursor-pointer hover:opacity-95 transition-opacity rounded-lg"
                onClick={() => window.open(order.paymentReceiptUrl, '_blank', 'noopener,noreferrer')} />
            </div>
          </div>
        )}

        <div className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#2D1215] mb-1.5">طريقة الدفع المستلمة <span className="text-red-500">*</span></label>
            <AdminSelect value={methodId} options={methodOptions} onChange={v => { setMethodId(v as PaymentMethodId); setError('') }} />
          </div>
          {selectedMethod && <PaymentMethodData method={selectedMethod} />}
          <div>
            <label className="block text-xs font-bold text-[#2D1215] mb-1.5" htmlFor="payment-ref">رقم العملية / ملاحظة التأكيد (اختياري)</label>
            <input id="payment-ref" value={reference} onChange={e => { setReference(e.target.value); setError('') }}
              placeholder="مثال: رقم الحوالة أو آخر أربعة أرقام"
              className="w-full bg-[#FFF8F5] border border-[#F0D4D8] rounded-xl px-3.5 py-2.5 text-xs text-[#2D1215] outline-none focus:border-[#C41E3A] focus:bg-white transition-all" />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#2D1215] mb-1.5">حالة الطلب بعد اعتماد الدفع</label>
            <div className="grid grid-cols-2 gap-2.5">
              {(['قيد التجهيز', 'مكتمل'] as OrderStatus[]).map(s => (
                <button key={s} type="button" onClick={() => setTargetStatus(s)}
                  className={`p-3 rounded-xl border text-xs font-bold text-center transition-all cursor-pointer ${
                    targetStatus === s
                      ? (s === 'مكتمل' ? 'border-emerald-600 bg-emerald-50 text-emerald-800' : 'border-[#C41E3A] bg-[#FFF0F3] text-[#C41E3A]')
                      : 'border-[#F0D4D8] bg-white text-[#7A4A50] hover:border-[#C41E3A]'
                  }`}>
                  {s === 'قيد التجهيز' ? 'قيد التجهيز والتغليف' : 'مكتمل (تم التسليم)'}
                </button>
              ))}
            </div>
          </div>
          <label className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 cursor-pointer">
            <input type="checkbox" checked={confirmed} onChange={e => { setConfirmed(e.target.checked); setError('') }} className="w-4 h-4 mt-0.5 rounded text-emerald-600 focus:ring-emerald-500" />
            <span className="text-xs text-emerald-950 leading-relaxed font-semibold">أؤكد استلام المبلغ والتحقق من صحة العملية واعتمادها.</span>
          </label>
        </div>

        {error && <p role="alert" className="mt-4 rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2.5 text-xs text-red-600 m-0">{error}</p>}
        <div className="mt-5 rounded-xl bg-[#FFF8F5] border border-[#F0D4D8] p-3 text-xs text-[#7A4A50] flex items-start gap-2">
          <Send className="w-4 h-4 text-[#C41E3A] shrink-0 mt-0.5" />
          <span>يُحفظ تأكيد الدفع في قاعدة البيانات فوراً. ويمكنك إرسال رسالة شكر للعميل عبر واتساب بعد التأكيد.</span>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="px-4 py-2.5 rounded-xl text-xs font-bold text-[#7A4A50] hover:bg-[#FFF0F3] disabled:opacity-50">إلغاء</button>
          <button type="submit" disabled={busy} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-all cursor-pointer disabled:opacity-60">
            <CheckCircle2 className="w-4 h-4" />{busy ? 'جارٍ حفظ التأكيد...' : 'تأكيد واعتماد الدفع الآن'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

// ── OrderInvoiceModal ─────────────────────────────────────────────────────

function OrderInvoiceModal({ order, existingInvoice, invoices, products, settings, onAdd, onUpdate, onPersistSignature, notify, onClose }: {
  order: Order; existingInvoice: Invoice | null; invoices: Invoice[]; products: Product[]
  settings: SiteSettings
  onAdd: (draft: InvoiceDraft) => Promise<Invoice>
  onUpdate: (invoice: Invoice) => Promise<void>
  onPersistSignature?: (signature: InvoiceSignature) => Promise<void>
  notify: (msg: string, type?: 'success' | 'error') => void
  onClose: () => void
}) {
  const [saving, setSaving]  = useState(false)
  const [created, setCreated] = useState<Invoice | null>(null)

  const initialDraft = useMemo<InvoiceDraft>(() => {
    const savedSig = settings.invoiceSignature
    const address  = [order.governorate, order.city, order.address].filter(Boolean).join('، ')
    const notes    = [
      `رقم الطلب: #${order.id.slice(0, 8)}`,
      order.couponCode    ? `كوبون الخصم: ${order.couponCode} (خصم: ${order.discountAmount || 0} ₪)` : '',
      order.deliveryNotes ? `التوصيل: ${order.deliveryNotes}` : '',
      order.notes         ? `ملاحظات الطلب: ${order.notes}` : '',
    ].filter(Boolean).join('\n')
    return {
      invoiceNumber: nextInvoiceNumber(invoices, 'sale'),
      type: 'sale', orderId: order.id,
      customerName: order.customer || '', customerPhone: order.phone || '', customerAltPhone: order.altPhone || '',
      deliveryAddress: address,
      items: [
        ...order.items.map((item, idx) => ({
          id: `${order.id}-${idx}`,
          ...(item.productId ? { productId: item.productId } : {}),
          name: [
            formatOrderItemName(item.productName, item.variantTitle),
            item.packagingName ? `تغليف: ${formatPackagingWithBreakdown(item)}` : '',
          ].filter(Boolean).join(' — '),
          price: Number(item.price) || 0, quantity: item.quantity ?? 1, discount: 0,
        })),
        ...(order.orderPackaging ? [{ id: `${order.id}-order-packaging`, name: `تغليف الطلبية كاملة${order.orderPackaging.variantName ? ` — ${order.orderPackaging.variantName}` : ''}`, price: Number(order.orderPackaging.price) || 0, quantity: 1, discount: 0 }] : []),
        ...(order.shippingFeeIncluded !== false && (order.shippingFee || 0) > 0
          ? [{ id: `${order.id}-shipping`, name: 'رسوم التوصيل', price: Number(order.shippingFee), quantity: 1, discount: 0 }]
          : []),
      ],
      extraDiscount: Number(order.discountAmount) || 0,
      notes,
      paymentMethod: order.paymentMethod || order.requestedPaymentMethod || undefined,
      paymentMethodLabel: order.paymentMethodLabel || undefined,
      ...(Boolean(savedSig?.drawing || savedSig?.image) && savedSig ? { signature: { ...savedSig } } : {}),
      createdAt: new Date().toISOString(),
    }
  }, [invoices, order, settings.invoiceSignature])

  async function handleSave(draft: InvoiceDraft) {
    setSaving(true)
    try {
      if (existingInvoice) {
        const updated: Invoice = { ...draft, id: existingInvoice.id, createdAt: draft.createdAt || existingInvoice.createdAt }
        await onUpdate(updated); notify(`تم تحديث الفاتورة ${updated.invoiceNumber} وحفظ الخصومات بنجاح`)
        setCreated(updated)
      } else {
        const inv = await onAdd(draft); notify(`تم إصدار الفاتورة ${inv.invoiceNumber} وحفظها بنجاح`)
        setCreated(inv)
      }
    } catch (err) {
      console.error('Invoice save error:', err)
      notify('تعذر حفظ الفاتورة. تحقق من الاتصال والصلاحيات.', 'error')
    } finally { setSaving(false) }
  }

  if (created) return <InvoicePreviewModal invoice={created} settings={settings} notify={notify} onClose={onClose} />

  return (
    <Modal onClose={onClose} size="2xl" structured className="p-0">
      <InvoiceEditor existing={existingInvoice} initialDraft={initialDraft} lockType
        invoices={invoices} products={products} settings={settings}
        saving={saving} onSave={handleSave} onPersistSignature={onPersistSignature}
        onClose={onClose} notify={notify}
        contextLabel={`من الطلب #${order.id.slice(0, 8)} · ${existingInvoice ? 'عدّل الخصومات ثم احفظ التحديث' : 'عدّل خصم أي صنف أو الخصم الكلي ثم احفظ الفاتورة'}`}
      />
    </Modal>
  )
}

// ── InvoicePreviewModal ───────────────────────────────────────────────────

function InvoicePreviewModal({ invoice, settings, notify, onClose }: {
  invoice: Invoice; settings: SiteSettings
  notify: (msg: string, type?: 'success' | 'error') => void
  onClose: () => void
}) {
  const [imageSaving, setImageSaving] = useState(false)
  const whatsapp = invoiceWhatsAppLink(invoice)

  function shareInvoice() {
    if (!whatsapp) { notify('لا يوجد رقم واتساب صالح لهذه الفاتورة', 'error'); return }
    window.open(`${whatsapp}?text=${encodeURIComponent(buildInvoiceShareText(invoice, settings))}`, '_blank', 'noopener,noreferrer')
  }

  async function saveAsImage() {
    setImageSaving(true)
    try { downloadManualInvoiceImage(await createManualInvoiceImage(invoice, settings), invoice); notify(`تم حفظ ${invoice.invoiceNumber} كصورة`) }
    catch { notify('تعذر إنشاء صورة الفاتورة.', 'error') } finally { setImageSaving(false) }
  }

  return (
    <Modal onClose={onClose} size="xl" structured className="p-0">
      <div className="bg-[#FFF8F5] p-4 border-b border-[#F0D4D8] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <ReceiptText className="w-4 h-4 text-[#C41E3A]" />
          <span className="font-bold text-sm text-[#2D1215]">{invoice.invoiceNumber}</span>
          <span className="text-[10px] text-[#B07080]">{invoiceDateLabel(invoice.createdAt)}</span>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={shareInvoice} className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold px-3 py-2 flex items-center gap-1.5 cursor-pointer">
            <MessageCircle className="w-3.5 h-3.5" />واتساب
          </button>
          <button onClick={() => printManualInvoice(invoice, settings)} className="rounded-lg bg-[#C41E3A] hover:bg-[#A01729] text-white text-[11px] font-bold px-3 py-2 flex items-center gap-1.5 cursor-pointer">
            <Printer className="w-3.5 h-3.5" />طباعة / PDF
          </button>
          <button onClick={() => { void saveAsImage() }} disabled={imageSaving} className="rounded-lg bg-[#FFF0F3] hover:bg-[#14243A] text-[#D4AF37] text-[11px] font-bold px-3 py-2 flex items-center gap-1.5 cursor-pointer disabled:opacity-60">
            {imageSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImageDown className="w-3.5 h-3.5" />}حفظ كصورة
          </button>
          <button onClick={onClose} className="w-8 h-8 rounded-lg border border-[#F0D4D8] bg-white text-[#7A4A50] flex items-center justify-center cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
      </div>
      <iframe title={`معاينة ${invoice.invoiceNumber}`} srcDoc={buildManualInvoiceHtml(invoice, settings)} className="w-full flex-1 min-h-[60vh] bg-white" />
    </Modal>
  )
}

// ── OrderEditor ───────────────────────────────────────────────────────────

function OrderEditor({ order, settings, onClose, onSave }: { order: Order; settings: SiteSettings; onClose: () => void; onSave: (order: Order) => Promise<void> }) {
  const [draft, setDraft]   = useState(order)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  function changeFulfillmentMethod(method: 'delivery' | 'pickup') {
    setDraft(current => {
      if (current.fulfillmentMethod === method) return current

      const currentShipping = current.shippingFeeIncluded !== false ? Number(current.shippingFee) || 0 : 0
      const orderBaseTotal = Math.max(0, (Number(current.total) || 0) - currentShipping)
      const isCash = isCashOnDelivery({ id: current.paymentMethod, label: current.paymentMethodLabel })
      const deliveryFee = method === 'pickup'
        ? 0
        : settings.deliveryFeeEnabled === true && !(isCash && settings.deliveryFeeOnCashOnDelivery === false)
          ? getDeliveryCityFee(settings.deliveryCities, current.city || '', true)
          : 0
      const freeByThreshold = method === 'delivery'
        && Number(current.shippingThreshold) > 0
        && orderBaseTotal >= Number(current.shippingThreshold)
      const nextShipping = freeByThreshold ? 0 : deliveryFee
      const nextShippingIncluded = method === 'pickup' ? true : current.shippingFeeIncluded !== false

      return {
        ...current,
        fulfillmentMethod: method,
        pickupAt: method === 'pickup' ? current.pickupAt : undefined,
        shippingFee: nextShipping,
        shippingFeeIncluded: nextShippingIncluded,
        total: Math.max(0, orderBaseTotal + (nextShippingIncluded ? nextShipping : 0)),
      }
    })
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!draft.customer.trim() || draft.total < 0) return
    if (draft.fulfillmentMethod === 'pickup' && !/^\d{4}-\d{2}-\d{2}T(?:09:00|11:00|13:00|15:00|17:00)$/.test(draft.pickupAt || '')) {
      setFormError('يرجى تحديد تاريخ ووقت الاستلام من المعرض قبل الحفظ.')
      return
    }
    setFormError('')
    setSaving(true)
    try {
      await onSave({
        ...draft,
        customer: draft.customer.trim(), phone: draft.phone?.trim(), altPhone: draft.altPhone?.trim() || undefined, email: draft.email?.trim(),
        governorate: draft.governorate?.trim(), city: draft.city?.trim(), address: draft.address?.trim(),
        deliveryNotes: draft.deliveryNotes?.trim(), notes: draft.notes?.trim(),
        total: Number(draft.total) || 0,
      })
    } catch { } finally { setSaving(false) }
  }

  const ic = 'w-full bg-[#FFF8F5] border border-[#F0D4D8] rounded-xl px-3.5 py-2.5 text-xs text-[#2D1215] outline-none focus:border-[#C41E3A]'

  return (
    <Modal onClose={onClose} size="lg">
      <form onSubmit={submit} className="p-4 sm:p-8">
        <div className="flex items-start justify-between gap-4 border-b border-[#F0D4D8] pb-4">
          <div>
            <h2 className="font-serif text-2xl text-[#2D1215] m-0">تعديل الطلب</h2>
            <p className="text-xs text-[#7A4A50] m-0 mt-1" dir="ltr">#{order.id}</p>
          </div>
          <button type="button" onClick={onClose} className="w-9 h-9 rounded-xl hover:bg-[#FFF0F3] text-[#7A4A50] flex items-center justify-center"><X className="w-5 h-5" /></button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
          <Field label="اسم العميل"><input required value={draft.customer} onChange={e => setDraft(c => ({ ...c, customer: e.target.value }))} className={ic} /></Field>
          <Field label="رقم الهاتف"><input value={draft.phone ?? ''} dir="ltr" onChange={e => setDraft(c => ({ ...c, phone: e.target.value }))} className={`${ic} text-left`} /></Field>
          <Field label="رقم هاتف بديل"><input value={draft.altPhone ?? ''} dir="ltr" onChange={e => setDraft(c => ({ ...c, altPhone: e.target.value }))} className={`${ic} text-left`} placeholder="اختياري" /></Field>
          <Field label="إجمالي الطلب (شيكل)"><input required min="0" type="number" value={draft.total} onChange={e => setDraft(c => ({ ...c, total: Number(e.target.value) }))} className={ic} /></Field>
          <Field label="حالة الطلب">
            <SelectMenu value={draft.status} options={STATUS_OPTIONS} onChange={v => setDraft(c => ({ ...c, status: v as OrderStatus }))} variant="admin" className="w-full" ariaLabel="حالة الطلب" />
          </Field>
          <div className="sm:col-span-2 rounded-2xl border border-[#F0D4D8] bg-[#FFF8F5] p-4">
            <div className="flex items-center justify-between gap-3 mb-3">
              <div>
                <p className="text-xs font-black text-[#2D1215] m-0">طريقة الاستلام</p>
                <p className="text-[11px] text-[#7A4A50] m-0 mt-1">يمكن تعديلها وسيتم تحديث رسوم التوصيل والإجمالي تلقائياً.</p>
              </div>
              <span className="text-[10px] font-bold text-[#9D6B72]">{draft.fulfillmentMethod === 'pickup' ? 'استلام من المعرض' : 'توصيل للمنزل'}</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="طريقة الاستلام في تعديل الطلب">
              <button
                type="button"
                role="radio"
                aria-checked={draft.fulfillmentMethod !== 'pickup'}
                onClick={() => changeFulfillmentMethod('delivery')}
                className={`rounded-xl border px-3 py-3 text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${draft.fulfillmentMethod !== 'pickup' ? 'border-[#C41E3A] bg-[#FFF0F3] text-[#C41E3A] ring-1 ring-[#C41E3A]/20' : 'border-[#F0D4D8] bg-white text-[#7A4A50] hover:border-[#C41E3A]/50'}`}
              >
                <Truck className="w-4 h-4" /> توصيل للمنزل
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={draft.fulfillmentMethod === 'pickup'}
                onClick={() => changeFulfillmentMethod('pickup')}
                className={`rounded-xl border px-3 py-3 text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${draft.fulfillmentMethod === 'pickup' ? 'border-[#C41E3A] bg-[#FFF0F3] text-[#C41E3A] ring-1 ring-[#C41E3A]/20' : 'border-[#F0D4D8] bg-white text-[#7A4A50] hover:border-[#C41E3A]/50'}`}
              >
                <ShoppingBag className="w-4 h-4" /> استلام من المعرض
              </button>
            </div>
            {settings.pickupEnabled === false && <p className="text-[10px] text-amber-700 font-bold m-0 mt-2">الاستلام متوقف للزبائن حالياً، لكن يمكن للإدارة تعديل الطلبات القائمة عند الحاجة.</p>}
          </div>
          <div className="sm:col-span-2 rounded-xl border border-[#F0D4D8] bg-[#FFF8F5] p-3 text-xs">
            <strong className="text-[#2D1215]">الدفع:</strong>{' '}
            <span className="text-[#7A4A50]">{draft.paymentMethodLabel || 'غير محدد'} — {paymentStatusView(draft).label}</span>
            {draft.paymentReceiptUrl && (
              <div className="mt-2 pt-2 border-t border-[#F0D4D8] flex items-center justify-between">
                <span className="text-emerald-700 font-bold flex items-center gap-1.5"><Receipt className="w-3.5 h-3.5" /> إشعار التحويل مرفوع</span>
                <a href={draft.paymentReceiptUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[#C41E3A] hover:underline font-bold text-[11px]">
                  <ExternalLink className="w-3 h-3" /> فتح الإشعار
                </a>
              </div>
            )}
          </div>
          <CustomerDetailsEditor draft={draft} settings={settings} onChange={next => { setDraft(next); setFormError('') }} />
          {formError && <p className="sm:col-span-2 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold px-3.5 py-2.5 m-0">{formError}</p>}
          <div className="sm:col-span-2">
            <Field label="المنتجات المسجلة">
              <div className="bg-[#FFF8F5] border border-[#F0D4D8] rounded-xl px-3.5 py-3 text-xs text-[#7A4A50]">
                {order.items.length > 0 ? formatOrderItems(order) : 'لا توجد منتجات مسجلة'}
              </div>
            </Field>
          </div>
          {formatOrderCurrency(order) && (
            <div className="sm:col-span-2">
              <Field label="عملة العرض وقت الطلب">
                <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl px-3.5 py-3 text-xs text-[#C41E3A]">{formatOrderCurrency(order)}</div>
              </Field>
            </div>
          )}
          <div className="sm:col-span-2">
            <Field label="الملاحظات"><textarea rows={4} value={draft.notes ?? ''} onChange={e => setDraft(c => ({ ...c, notes: e.target.value }))} className={`${ic} resize-y`} /></Field>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-5 mt-6 border-t border-[#F0D4D8]">
          <button type="button" onClick={onClose} className="px-5 py-3 rounded-xl text-xs font-bold text-[#7A4A50] hover:bg-[#FFF0F3]">إلغاء</button>
          <button disabled={saving} className="px-5 py-3 rounded-xl text-xs font-bold text-white bg-[#C41E3A] hover:bg-[#A01729] disabled:opacity-60">
            {saving ? 'جارٍ الحفظ...' : 'حفظ التعديلات'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function CustomerDetailsEditor({ draft, settings, onChange }: { draft: Order; settings: SiteSettings; onChange: (o: Order) => void }) {
  const ic = 'w-full bg-[#FFF8F5] border border-[#F0D4D8] rounded-xl px-3.5 py-2.5 text-xs text-[#2D1215] outline-none focus:border-[#C41E3A]'
  const isPickup = draft.fulfillmentMethod === 'pickup'
  const [pickupDate = '', pickupTime = ''] = (draft.pickupAt || '').split('T')
  const cityOptions: SelectOption[] = settings.deliveryCities.map(city => ({
    value: city.name,
    label: city.name,
    description: city.fee > 0 ? `${city.fee} ₪ توصيل` : 'بدون رسوم توصيل',
  }))

  return (
    <div className="sm:col-span-2 rounded-2xl border border-[#F0D4D8] bg-[#FFF8F5] p-4 space-y-3">
      <p className="text-xs font-bold text-[#2D1215] m-0">{isPickup ? 'بيانات الاستلام من المعرض' : 'بيانات العميل والتوصيل'}</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {isPickup ? (
          <div className="sm:col-span-2 rounded-xl border border-[#F0D4D8] bg-white p-3 space-y-3">
            <label className="block text-xs font-bold text-[#2D1215]">موعد الحضور للاستلام <span className="text-[#C41E3A]">*</span>
              <input
                type="date"
                min={new Date().toISOString().slice(0, 10)}
                value={pickupDate}
                onChange={e => onChange({ ...draft, pickupAt: `${e.target.value}T${pickupTime || '09:00'}` })}
                className={`${ic} mt-1.5`}
              />
            </label>
            <div>
              <p className="text-[11px] font-bold text-[#2D1215] m-0 mb-2">الفترة المتوقعة</p>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {PICKUP_TIME_RANGES.map(range => (
                  <button key={range.value} type="button" onClick={() => onChange({ ...draft, pickupAt: `${pickupDate || new Date().toISOString().slice(0, 10)}T${range.value}` })} className={`rounded-lg border px-2 py-2 text-[10px] font-bold cursor-pointer transition-colors ${pickupTime === range.value ? 'bg-[#C41E3A] border-[#C41E3A] text-white' : 'bg-[#FFF8F5] border-[#F0D4D8] text-[#2D1215] hover:border-[#C41E3A]'}`} dir="ltr">{range.label}</button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <>
            <Field label="المدينة">
              <SelectMenu
                value={draft.city ?? ''}
                options={cityOptions}
                onChange={city => onChange({ ...draft, city })}
                placeholder="اختر المدينة"
                variant="admin"
                className="w-full"
                ariaLabel="مدينة التوصيل"
              />
            </Field>
            <Field label="العنوان التفصيلي"><textarea rows={2} value={draft.address ?? ''} onChange={e => onChange({ ...draft, address: e.target.value })} className={`${ic} resize-none`} /></Field>
            <div className="sm:col-span-2">
              <Field label="ملاحظات التوصيل"><textarea rows={2} value={draft.deliveryNotes ?? ''} onChange={e => onChange({ ...draft, deliveryNotes: e.target.value })} className={`${ic} resize-none`} /></Field>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block text-xs font-bold text-[#2D1215]">{label}<span className="block mt-1.5">{children}</span></label>
}

function DateFilterButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className={`px-3 py-2 rounded-xl text-xs font-bold transition-all ${active ? 'bg-[#C41E3A] text-white' : 'border border-[#F0D4D8] text-[#7A4A50] hover:border-[#C41E3A]'}`}>
      {children}
    </button>
  )
}

import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Wallet,
  Building2,
  Coins,
  CreditCard,
  Smartphone,
  ArrowUpDown,
  Search,
  Filter,
  FileSpreadsheet,
  Settings,
  Calendar,
  Eye,
  Printer,
  MessageCircle,
  Copy,
  Check,
  CheckCircle2,
  X,
  ExternalLink,
  ChevronRight,
  TrendingUp,
  Receipt,
  ArrowRightLeft,
  ArrowLeft,
  SlidersHorizontal,
} from 'lucide-react'
import type { Invoice, Order, SiteSettings } from '../../types'
import { calculateInvoiceTotals, formatMoney, buildManualInvoiceHtml, printManualInvoice, invoiceWhatsAppLink } from '../../utils/manualInvoice'
import {
  getWalletsSummary,
  resolveInvoiceWallet,
  getAllFinancialInvoices,
  exportWalletInvoicesToExcel,
  type WalletSummaryItem,
  type ResolvedWallet,
} from '../../utils/wallets'
import Pagination from '../ui/Pagination'
import Modal from '../ui/Modal'
import CustomDateRangeFilter, { type DateRangeValue, isDateWithinFilter } from '../ui/CustomDateRangeFilter'
import { normalizeWhatsAppNumber } from '../../utils/whatsapp'

interface Props {
  invoices: Invoice[]
  orders: Order[]
  settings: SiteSettings
  onUpdateInvoice: (invoice: Invoice) => Promise<void>
  onUpdateOrder?: (order: Order) => Promise<void>
  notify: (msg: string, type?: 'success' | 'error') => void
}

export default function AdminWallets({
  invoices,
  orders,
  settings,
  onUpdateInvoice,
  onUpdateOrder,
  notify,
}: Props) {
  const [selectedWalletId, setSelectedWalletId] = useState<string | 'all'>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [dateRange, setDateRange] = useState<DateRangeValue>({ preset: 'all' })
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  // Reassign Wallet Modal state
  const [reassignModalInvoice, setReassignModalInvoice] = useState<Invoice | null>(null)
  const [newTargetWalletId, setNewTargetWalletId] = useState<string>('')
  const [reassignReason, setReassignReason] = useState('')
  const [isSavingReassign, setIsSavingReassign] = useState(false)

  // Preview Modal state
  const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null)

  // Combine all financial transactions (explicit invoices + customer store orders)
  const allFinancialInvoices = useMemo(() => {
    return getAllFinancialInvoices(invoices, orders)
  }, [invoices, orders])

  // Filter invoices by custom date range
  const periodFilteredInvoices = useMemo(() => {
    return allFinancialInvoices.filter(inv => isDateWithinFilter(inv.createdAt, dateRange))
  }, [allFinancialInvoices, dateRange])

  // Aggregate wallets data
  const walletsSummary = useMemo(() => {
    return getWalletsSummary(periodFilteredInvoices, orders, settings)
  }, [periodFilteredInvoices, orders, settings])

  // Filter invoices for table based on selected wallet & search
  const tableInvoices = useMemo(() => {
    const term = searchQuery.trim().toLowerCase()
    const digits = searchQuery.replace(/\D/g, '')

    return periodFilteredInvoices.filter(inv => {
      // Wallet filter
      if (selectedWalletId !== 'all') {
        const resolved = resolveInvoiceWallet(inv, orders, settings)
        if (!resolved || resolved.id.toLowerCase() !== selectedWalletId.toLowerCase()) return false
      }

      // Search filter
      if (!term) return true
      const inText = [
        inv.invoiceNumber,
        inv.customerName,
        inv.deliveryAddress,
        inv.notes || '',
      ].some(val => val.toLowerCase().includes(term))
      const inPhone = digits && inv.customerPhone ? inv.customerPhone.replace(/\D/g, '').includes(digits) : false
      const inOrder = inv.orderId ? inv.orderId.toLowerCase().includes(term) : false

      return inText || inPhone || inOrder
    })
  }, [periodFilteredInvoices, selectedWalletId, searchQuery, orders, settings])

  // Paginated invoices
  const paginatedInvoices = useMemo(() => {
    const start = (currentPage - 1) * pageSize
    return tableInvoices.slice(start, start + pageSize)
  }, [tableInvoices, currentPage, pageSize])

  // Top wallet
  const topWallet = walletsSummary.items[0]

  // Copy helper
  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text)
    setCopiedId(id)
    notify('تم نسخ رقم الحساب بنجاح', 'success')
    setTimeout(() => setCopiedId(null), 2000)
  }

  // Handle reassigning invoice to another wallet
  const handleOpenReassign = (inv: Invoice) => {
    const resolved = resolveInvoiceWallet(inv, orders, settings)
    const otherMethod = settings.paymentMethods?.find(m => m.id !== resolved?.id)
    setNewTargetWalletId(otherMethod?.id || resolved?.id || settings.paymentMethods?.[0]?.id || '')
    setReassignReason('')
    setReassignModalInvoice(inv)
  }

  const handleSaveReassign = async () => {
    if (!reassignModalInvoice) return
    setIsSavingReassign(true)
    try {
      const selectedMethod = settings.paymentMethods?.find(m => m.id === newTargetWalletId)
      const label = selectedMethod?.label || newTargetWalletId

      const reasonNote = reassignReason.trim()
        ? `\n[تم تحويل المحفظة إلى ${label} بتاريخ ${new Date().toLocaleDateString('ar-PS')}: ${reassignReason.trim()}]`
        : ''

      // 1. If linked to an order, update the order
      if (reassignModalInvoice.orderId && onUpdateOrder) {
        const matchingOrder = orders.find(o => o.id === reassignModalInvoice.orderId)
        if (matchingOrder) {
          await onUpdateOrder({
            ...matchingOrder,
            paymentMethod: newTargetWalletId,
            requestedPaymentMethod: newTargetWalletId,
            paymentMethodLabel: label,
            notes: (matchingOrder.notes || '') + reasonNote,
          })
        }
      }

      // 2. If it's a persisted invoice in `invoices` table
      const realInvoice = invoices.find(
        i => i.id === reassignModalInvoice.id || (reassignModalInvoice.orderId && i.orderId === reassignModalInvoice.orderId)
      )
      if (realInvoice) {
        const updated: Invoice = {
          ...realInvoice,
          paymentMethod: newTargetWalletId,
          paymentMethodLabel: label,
          notes: (realInvoice.notes || '') + reasonNote,
        }
        await onUpdateInvoice(updated)
      }

      notify(`تم نقل المعاملة ${reassignModalInvoice.invoiceNumber} إلى محفظة (${label}) بنجاح`, 'success')
      setReassignModalInvoice(null)
    } catch (err) {
      console.error('Error reassigning wallet:', err)
      notify('حدث خطأ أثناء نقل المعاملة، يرجى المحاولة مرة أخرى', 'error')
    } finally {
      setIsSavingReassign(false)
    }
  }

  // Export current view to Excel
  const handleExport = () => {
    const walletLabel = selectedWalletId === 'all'
      ? 'جميع_المحافظ'
      : (walletsSummary.items.find(w => w.id === selectedWalletId)?.label || selectedWalletId)
    exportWalletInvoicesToExcel(walletLabel, tableInvoices, orders)
    notify(`تم تصدير كشف فواتير (${walletLabel}) إلى ملف Excel بنجاح`, 'success')
  }

  // Helper icon for wallet
  const getWalletIcon = (type: ResolvedWallet['type']) => {
    switch (type) {
      case 'bank':
        return <Building2 className="w-5 h-5 text-indigo-600" />
      case 'cash':
        return <Coins className="w-5 h-5 text-amber-600" />
      case 'wallet':
        return <Smartphone className="w-5 h-5 text-[#C41E3A]" />
      default:
        return <CreditCard className="w-5 h-5 text-[#7A4A50]" />
    }
  }

  return (
    <div className="space-y-6" dir="rtl">

      {/* ── Top Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-3xl border border-[#F0D4D8] shadow-xs">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <div className="w-10 h-10 rounded-2xl bg-[#FFF0F3] border border-[#F0D4D8] flex items-center justify-center text-[#C41E3A]">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-[#2D1215] m-0">
                المحافظ والحسابات المالية
              </h1>
              <p className="text-xs text-[#7A4A50] m-0">
                متابعة أرصدة المحافظ وحركات الدفع وتوزيع الفواتير المحصلة لكل محفظة
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Export to Excel */}
          <button
            onClick={handleExport}
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold transition-all shadow-xs cursor-pointer"
            title="تصدير كشف الفواتير المعروضة إلى إكسل"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>تصدير Excel</span>
          </button>

          {/* Manage Payment Methods */}
          <Link
            to="/admin/settings/payment"
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-[#FFF8F5] hover:bg-[#FFF0F3] text-[#7A4A50] hover:text-[#C41E3A] border border-[#F0D4D8] text-xs font-bold transition-all no-underline shadow-xs"
            title="إدارة طرق الدفع وتفاصيل الحسابات"
          >
            <Settings className="w-4 h-4 text-[#C41E3A]" />
            <span>إعدادات المحافظ</span>
          </Link>
        </div>
      </div>

      {/* ── KPI Summary Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Collected */}
        <div className="bg-white p-5 rounded-3xl border border-[#F0D4D8] shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#7A4A50]">إجمالي التحصيل</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#2D1215]" dir="ltr">
            {formatMoney(walletsSummary.grandTotal)}
          </div>
          <span className="text-[11px] text-[#B07080] font-semibold block mt-1">
            من إجمالي {walletsSummary.totalInvoicesCount} فاتورة
          </span>
        </div>

        {/* Top Wallet */}
        <div className="bg-white p-5 rounded-3xl border border-[#F0D4D8] shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#7A4A50]">المحفظة الأكثر تحصيلاً</span>
            <div className="w-8 h-8 rounded-xl bg-[#FFF0F3] text-[#C41E3A] border border-[#F0D4D8] flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="text-lg sm:text-xl font-black text-[#C41E3A] truncate">
            {topWallet?.label || 'لا توجد بيانات'}
          </div>
          <div className="flex items-center gap-1.5 mt-1 text-[11px] text-[#7A4A50] font-bold">
            <span dir="ltr">{formatMoney(topWallet?.totalAmount || 0)}</span>
            {topWallet && <span className="text-xs text-[#B07080]">({topWallet.percentage}%)</span>}
          </div>
        </div>

        {/* Active Wallets Count */}
        <div className="bg-white p-5 rounded-3xl border border-[#F0D4D8] shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#7A4A50]">عدد المحافظ النشطة</span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 border border-blue-200 flex items-center justify-center">
              <CreditCard className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#2D1215]">
            {walletsSummary.items.filter(w => w.id !== 'unassigned').length}
          </div>
          <span className="text-[11px] text-[#B07080] font-semibold block mt-1">
            محافظ وحسابات متاحة للاستلام
          </span>
        </div>

        {/* Active Period Info */}
        <div className="bg-white p-5 rounded-3xl border border-[#F0D4D8] shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#7A4A50]">الفترة النشطة</span>
            <div className="w-8 h-8 rounded-xl bg-[#FFF0F3] text-[#C41E3A] border border-[#F0D4D8] flex items-center justify-center">
              <Calendar className="w-4 h-4" />
            </div>
          </div>
          <div className="text-base sm:text-lg font-black text-[#2D1215] truncate">
            {dateRange.preset === 'all'
              ? 'كل الفترات'
              : dateRange.preset === 'today'
                ? 'طلبات اليوم'
                : dateRange.preset === 'yesterday'
                  ? 'أمس'
                  : dateRange.preset === 'week'
                    ? 'آخر 7 أيام'
                    : dateRange.preset === 'month'
                      ? 'هذا الشهر'
                      : 'فترة مخصصة'}
          </div>
          <span className="text-[11px] text-[#B07080] font-semibold block mt-1" dir="ltr">
            {dateRange.preset === 'custom' && dateRange.startDate && dateRange.endDate
              ? `${dateRange.startDate} ➔ ${dateRange.endDate}`
              : `${periodFilteredInvoices.length} معاملة`}
          </span>
        </div>
      </div>

      {/* ── Date Range Filter Toolbar ── */}
      <div className="bg-white p-4 sm:p-5 rounded-3xl border border-[#F0D4D8] shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Calendar className="w-5 h-5 text-[#C41E3A]" />
          <div>
            <span className="text-xs font-black text-[#2D1215] block">تصفية الفترة الزمنية:</span>
            <span className="text-[10px] text-[#7A4A50]">حدد فترة سريعة أو اختر من وإلى تاريخ مخصص</span>
          </div>
        </div>

        <CustomDateRangeFilter
          value={dateRange}
          onChange={val => {
            setDateRange(val)
            setCurrentPage(1)
          }}
        />
      </div>

      {/* ── Wallets Cards Grid (Interactive Selector) ── */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-black text-[#2D1215] m-0">
              قائمة المحافظ والحسابات
            </h2>
            <span className="text-xs text-[#B07080] font-medium">
              (انقر على أي محفظة لتصفية فواتيرها بالأسفل)
            </span>
          </div>

          {selectedWalletId !== 'all' && (
            <button
              onClick={() => {
                setSelectedWalletId('all')
                setCurrentPage(1)
              }}
              className="text-xs font-bold text-[#C41E3A] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>عرض جميع المحافظ</span>
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {/* Card: All Wallets Option */}
          <div
            onClick={() => {
              setSelectedWalletId('all')
              setCurrentPage(1)
            }}
            className={`p-4 rounded-3xl border transition-all cursor-pointer relative flex flex-col justify-between ${
              selectedWalletId === 'all'
                ? 'bg-[#FFF0F3] border-[#C41E3A] shadow-md ring-2 ring-[#C41E3A]/20'
                : 'bg-white border-[#F0D4D8] hover:border-[#C41E3A]/50 hover:bg-[#FFF8F5]'
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-2xl bg-white border border-[#F0D4D8] flex items-center justify-center text-[#2D1215]">
                  <ArrowRightLeft className="w-5 h-5 text-[#C41E3A]" />
                </div>
                {selectedWalletId === 'all' && (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-[#C41E3A] text-white">
                    المعروض حالياً
                  </span>
                )}
              </div>
              <h3 className="text-sm font-black text-[#2D1215] m-0 mb-1">
                جميع المحافظ المجمعة
              </h3>
              <p className="text-[11px] text-[#7A4A50] m-0 mb-3">
                عرض كافة الفواتير المسجلة بمختلف وسائل الدفع
              </p>
            </div>

            <div>
              <div className="text-xl font-black text-[#2D1215]" dir="ltr">
                {formatMoney(walletsSummary.grandTotal)}
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#7A4A50] mt-1 font-bold">
                <span>{walletsSummary.totalInvoicesCount} فاتورة</span>
                <span>100%</span>
              </div>
            </div>
          </div>

          {/* Specific Wallets Cards */}
          {walletsSummary.items.map(wallet => {
            const isSelected = selectedWalletId.toLowerCase() === wallet.id.toLowerCase()
            return (
              <div
                key={wallet.id}
                onClick={() => {
                  setSelectedWalletId(wallet.id)
                  setCurrentPage(1)
                }}
                className={`p-4 rounded-3xl border transition-all cursor-pointer relative flex flex-col justify-between ${
                  isSelected
                    ? 'bg-[#FFF0F3] border-[#C41E3A] shadow-md ring-2 ring-[#C41E3A]/20'
                    : 'bg-white border-[#F0D4D8] hover:border-[#C41E3A]/50 hover:bg-[#FFF8F5]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-10 h-10 rounded-2xl bg-white border border-[#F0D4D8] flex items-center justify-center">
                      {getWalletIcon(wallet.type)}
                    </div>
                    {isSelected ? (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-[#C41E3A] text-white">
                        المعروض حالياً
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold text-[#7A4A50] bg-[#FFF8F5] px-2 py-0.5 rounded-md border border-[#F0D4D8]">
                        {wallet.type === 'bank' ? 'حساب بنكي' : wallet.type === 'cash' ? 'نقد يدوي' : 'محفظة رقمية'}
                      </span>
                    )}
                  </div>

                  <h3 className="text-sm font-black text-[#2D1215] m-0 mb-1 truncate" title={wallet.label}>
                    {wallet.label}
                  </h3>

                  {wallet.accountNumber ? (
                    <div className="flex items-center gap-1.5 text-xs text-[#7A4A50] mb-3">
                      <span className="font-mono font-bold" dir="ltr">{wallet.accountNumber}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleCopy(wallet.accountNumber!, wallet.id)
                        }}
                        className="p-1 hover:text-[#C41E3A] transition-colors"
                        title="نسخ رقم الحساب"
                      >
                        {copiedId === wallet.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  ) : (
                    <p className="text-[11px] text-[#B07080] m-0 mb-3">
                      {wallet.type === 'cash' ? 'استلام كاش عند التوصيل' : 'حساب عام'}
                    </p>
                  )}
                </div>

                <div>
                  <div className="text-xl font-black text-[#C41E3A]" dir="ltr">
                    {formatMoney(wallet.totalAmount)}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#7A4A50] mt-1 font-bold">
                    <span>{wallet.invoicesCount} فاتورة</span>
                    <span>{wallet.percentage}% من المتجر</span>
                  </div>

                  {/* Progress bar */}
                  <div className="w-full bg-[#F0D4D8]/60 h-1.5 rounded-full mt-2 overflow-hidden">
                    <div
                      className="bg-[#C41E3A] h-full rounded-full transition-all"
                      style={{ width: `${Math.min(100, Math.max(3, wallet.percentage))}%` }}
                    />
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* ── Invoices Table Section ── */}
      <div className="bg-white rounded-3xl border border-[#F0D4D8] shadow-xs overflow-hidden">
        {/* Table Toolbar */}
        <div className="p-4 sm:p-5 border-b border-[#F0D4D8] flex flex-col md:flex-row md:items-center justify-between gap-3 bg-[#FFF8F5]">
          <div className="flex items-center gap-2">
            <Receipt className="w-5 h-5 text-[#C41E3A]" />
            <h2 className="text-base font-black text-[#2D1215] m-0">
              {selectedWalletId === 'all'
                ? 'فواتير كافة المحافظ'
                : `فواتير محفظة: ${walletsSummary.items.find(w => w.id === selectedWalletId)?.label || selectedWalletId}`}
            </h2>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-white border border-[#F0D4D8] text-[#7A4A50] font-bold">
              {tableInvoices.length} فاتورة
            </span>
          </div>

          {/* Search bar */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-72">
              <Search className="w-4 h-4 text-[#B07080] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => {
                  setSearchQuery(e.target.value)
                  setCurrentPage(1)
                }}
                placeholder="ابحث برقم الفاتورة، العميل، الهاتف..."
                className="w-full bg-white border border-[#F0D4D8] focus:border-[#C41E3A] rounded-2xl pr-9 pl-8 py-2 text-xs text-[#2D1215] outline-none transition-all placeholder-[#B07080]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#B07080] hover:text-[#C41E3A]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Table Content */}
        {tableInvoices.length === 0 ? (
          <div className="text-center py-16 px-4">
            <div className="w-16 h-16 rounded-2xl bg-[#FFF0F3] border border-[#F0D4D8] flex items-center justify-center mx-auto mb-3 text-[#C41E3A]">
              <Receipt className="w-8 h-8 stroke-[1.5]" />
            </div>
            <h3 className="text-base font-bold text-[#2D1215] mb-1">
              لا توجد فواتير مطابقة
            </h3>
            <p className="text-xs text-[#7A4A50] max-w-sm mx-auto">
              لم يتم العثور على أي فواتير مسجلة ضمن هذه المحفظة أو معايير البحث الحالية.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="border-b border-[#F0D4D8] bg-[#FFF0F3]/50 text-[#7A4A50] text-[11px] font-bold">
                  <th className="py-3 px-4">رقم الفاتورة</th>
                  <th className="py-3 px-4">التاريخ</th>
                  <th className="py-3 px-4">المحفظة المستلمة</th>
                  <th className="py-3 px-4">العميل والتواصل</th>
                  <th className="py-3 px-4">الطلب المرتبط</th>
                  <th className="py-3 px-4">المبلغ الصافي</th>
                  <th className="py-3 px-4 text-center">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0D4D8]">
                {paginatedInvoices.map(invoice => {
                  const totals = calculateInvoiceTotals(invoice)
                  const resolvedWallet = resolveInvoiceWallet(invoice, orders, settings)
                  const cleanPhone = normalizeWhatsAppNumber(invoice.customerPhone)

                  return (
                    <tr key={invoice.id} className="hover:bg-[#FFF8F5]/80 transition-colors">
                      {/* Invoice Number & Type */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-xs text-[#2D1215]" dir="ltr">
                            {invoice.invoiceNumber}
                          </span>
                          <span
                            className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md ${
                              invoice.type === 'purchase'
                                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            }`}
                          >
                            {invoice.type === 'purchase' ? 'شراء' : 'بيع'}
                          </span>
                        </div>
                        <span className="text-[10px] text-[#B07080] block mt-0.5">
                          {invoice.items.length} أصناف
                        </span>
                      </td>

                      {/* Date */}
                      <td className="py-3.5 px-4 text-xs text-[#7A4A50] whitespace-nowrap">
                        {new Date(invoice.createdAt).toLocaleDateString('ar-PS', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </td>

                      {/* Resolved Wallet */}
                      <td className="py-3.5 px-4">
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white border border-[#F0D4D8] text-xs font-bold text-[#2D1215] shadow-xs">
                          {resolvedWallet ? getWalletIcon(resolvedWallet.type) : <CreditCard className="w-4 h-4 text-[#7A4A50]" />}
                          <span className="truncate max-w-[140px]">{resolvedWallet?.label || 'أخرى'}</span>
                        </div>
                      </td>

                      {/* Customer */}
                      <td className="py-3.5 px-4">
                        <div className="text-xs font-bold text-[#2D1215]">
                          {invoice.customerName || 'عميل نقدي'}
                        </div>
                        {invoice.customerPhone && (
                          <div className="flex items-center gap-1 text-[11px] text-[#7A4A50] mt-0.5">
                            <span dir="ltr">{invoice.customerPhone}</span>
                            {cleanPhone && (
                              <a
                                href={`https://wa.me/${cleanPhone}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-emerald-600 hover:text-emerald-700 p-0.5"
                                title="مراسلة واتساب"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                              </a>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Associated Order */}
                      <td className="py-3.5 px-4 text-xs">
                        {invoice.orderId ? (
                          <Link
                            to="/admin/orders"
                            className="font-mono text-[11px] font-bold text-[#C41E3A] hover:underline inline-flex items-center gap-1"
                            dir="ltr"
                          >
                            <span>#{invoice.orderId.slice(0, 8)}</span>
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                        ) : (
                          <span className="text-[#B07080] text-[11px]">فاتورة مباشرة</span>
                        )}
                      </td>

                      {/* Total Net Amount */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="text-sm font-black text-[#C41E3A]" dir="ltr">
                          {formatMoney(totals.total)}
                        </span>
                        {totals.discountTotal > 0 && (
                          <span className="block text-[10px] text-emerald-700">
                            خصم: {totals.discountTotal} ₪
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-center gap-1.5">
                          {/* Reassign Wallet */}
                          <button
                            type="button"
                            onClick={() => handleOpenReassign(invoice)}
                            className="px-2.5 py-1.5 rounded-xl bg-[#FFF8F5] hover:bg-[#FFF0F3] border border-[#F0D4D8] text-[#C41E3A] text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                            title="تغيير المحفظة المسندة إليها هذه الفاتورة"
                          >
                            <ArrowRightLeft className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">نقل محفظة</span>
                          </button>

                          {/* Preview Invoice */}
                          <button
                            type="button"
                            onClick={() => setPreviewInvoice(invoice)}
                            className="p-1.5 rounded-xl border border-[#F0D4D8] hover:bg-[#FFF0F3] text-[#7A4A50] hover:text-[#C41E3A] transition-colors cursor-pointer"
                            title="معاينة وطباعة الفاتورة"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {tableInvoices.length > 0 && (
          <div className="p-4 border-t border-[#F0D4D8]">
            <Pagination
              currentPage={currentPage}
              totalItems={tableInvoices.length}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
              onPageSizeChange={size => {
                setPageSize(size)
                setCurrentPage(1)
              }}
              pageSizeOptions={[10, 20, 50, 100]}
            />
          </div>
        )}
      </div>

      {/* ══════════════════════════════
          REASSIGN WALLET MODAL
         ══════════════════════════════ */}
      {reassignModalInvoice && (() => {
        const currentWallet = resolveInvoiceWallet(reassignModalInvoice, orders, settings)
        const targetWallet = settings.paymentMethods?.find(m => m.id === newTargetWalletId)
        const totals = calculateInvoiceTotals(reassignModalInvoice)
        const isSameWallet = currentWallet?.id === newTargetWalletId

        return (
          <Modal
            onClose={() => setReassignModalInvoice(null)}
            size="md"
          >
            <div className="p-5 sm:p-6 space-y-4 sm:space-y-5 text-right" dir="rtl">
              {/* Header */}
              <div className="flex items-center justify-between pb-4 border-b border-[#F0D4D8]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-[#FFF0F3] border border-[#F0D4D8] flex items-center justify-center text-[#C41E3A] shrink-0">
                    <ArrowRightLeft className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-black text-[#2D1215] m-0 leading-tight">
                      نقل المعاملة بين المحافظ المالية
                    </h3>
                    <p className="text-[11px] text-[#7A4A50] m-0 mt-0.5">
                      تعديل المحفظة المستلمة لمبلغ هذه الفاتورة وتحديث الأرصدة التراكمية
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setReassignModalInvoice(null)}
                  className="p-2 rounded-xl border border-[#F0D4D8] hover:bg-[#FFF0F3] hover:border-[#C41E3A]/40 text-[#7A4A50] hover:text-[#C41E3A] transition-colors cursor-pointer"
                  aria-label="إغلاق"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Transaction Summary Card */}
              <div className="bg-[#FFF8F5] border border-[#F0D4D8] rounded-2xl p-3.5 sm:p-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                      <span className="font-mono font-bold text-xs text-[#2D1215] bg-white px-2 py-0.5 rounded-md border border-[#F0D4D8]" dir="ltr">
                        {reassignModalInvoice.invoiceNumber}
                      </span>
                      {reassignModalInvoice.orderId && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white border border-[#F0D4D8] text-[#7A4A50]">
                          طلب متجر #{reassignModalInvoice.orderId.slice(0, 8)}
                        </span>
                      )}
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-[#2D1215]">
                      {reassignModalInvoice.customerName || 'عميل نقدي'}
                      {reassignModalInvoice.customerPhone && (
                        <span className="text-[11px] text-[#7A4A50] font-normal mr-2" dir="ltr">
                          ({reassignModalInvoice.customerPhone})
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="sm:text-left pt-2 sm:pt-0 border-t sm:border-t-0 border-[#F0D4D8]/60">
                    <span className="text-[10px] font-bold text-[#7A4A50] block">صافي المبلغ المنقول</span>
                    <span className="text-xl sm:text-2xl font-black text-[#C41E3A] leading-tight" dir="ltr">
                      {formatMoney(totals.total)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Visual Transfer Flow Diagram */}
              <div className="bg-white border border-[#F0D4D8] rounded-2xl p-3 sm:p-4 shadow-xs">
                <div className="grid grid-cols-1 sm:grid-cols-5 items-center gap-2.5 sm:gap-3 text-center">
                  {/* From: Current Wallet */}
                  <div className="sm:col-span-2 p-3 sm:p-3.5 rounded-xl bg-amber-50/80 border border-amber-200/90 text-right">
                    <span className="text-[10px] font-black text-amber-800 uppercase tracking-wider block mb-1">
                      المحفظة الحالية (المصدر)
                    </span>
                    <div className="flex items-center gap-2">
                      {currentWallet ? getWalletIcon(currentWallet.type) : <CreditCard className="w-4 h-4 text-[#7A4A50]" />}
                      <span className="text-xs font-bold text-[#2D1215] truncate">
                        {currentWallet?.label || 'غير محددة'}
                      </span>
                    </div>
                    {currentWallet?.accountNumber && (
                      <span className="text-[10px] text-[#7A4A50] font-mono block mt-1" dir="ltr">
                        {currentWallet.accountNumber}
                      </span>
                    )}
                  </div>

                  {/* Transfer Direction Indicator */}
                  <div className="sm:col-span-1 flex items-center justify-center py-1 sm:py-0">
                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#FFF0F3] border border-[#F0D4D8] text-[#C41E3A] flex items-center justify-center shadow-xs">
                      <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" />
                    </div>
                  </div>

                  {/* To: Target Wallet */}
                  <div className="sm:col-span-2 p-3 sm:p-3.5 rounded-xl bg-emerald-50/80 border border-emerald-200/90 text-right">
                    <span className="text-[10px] font-black text-emerald-800 uppercase tracking-wider block mb-1">
                      المحفظة الجديدة (الوجهة)
                    </span>
                    <div className="flex items-center gap-2">
                      {targetWallet ? (
                        targetWallet.type === 'bank' ? (
                          <Building2 className="w-4 h-4 text-indigo-600" />
                        ) : targetWallet.id === 'other' || targetWallet.type === 'custom' ? (
                          <Coins className="w-4 h-4 text-amber-600" />
                        ) : (
                          <Smartphone className="w-4 h-4 text-[#C41E3A]" />
                        )
                      ) : (
                        <CreditCard className="w-4 h-4 text-[#7A4A50]" />
                      )}
                      <span className="text-xs font-bold text-[#2D1215] truncate">
                        {targetWallet?.label || 'اختر محفظة'}
                      </span>
                    </div>
                    {targetWallet?.accountNumber && (
                      <span className="text-[10px] text-[#7A4A50] font-mono block mt-1" dir="ltr">
                        {targetWallet.accountNumber}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Target Wallets Options Grid */}
              <div>
                <label className="block text-xs font-black text-[#2D1215] mb-2.5">
                  اختر المحفظة المراد تحويل المعاملة إليها:
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                  {(settings.paymentMethods || []).map(method => {
                    const isSelected = newTargetWalletId === method.id
                    const isCurrent = currentWallet?.id === method.id

                    return (
                      <div
                        key={method.id}
                        onClick={() => setNewTargetWalletId(method.id)}
                        className={`p-3 sm:p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                          isSelected
                            ? 'border-[#C41E3A] bg-[#FFF0F3] shadow-xs ring-2 ring-[#C41E3A]/20'
                            : 'border-[#F0D4D8] bg-white hover:bg-[#FFF8F5] hover:border-[#C41E3A]/40'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-white border border-[#F0D4D8] flex items-center justify-center shrink-0 shadow-2xs">
                            {method.type === 'bank' ? (
                              <Building2 className="w-4 h-4 text-indigo-600" />
                            ) : method.id === 'other' || method.type === 'custom' ? (
                              <Coins className="w-4 h-4 text-amber-600" />
                            ) : (
                              <Smartphone className="w-4 h-4 text-[#C41E3A]" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-[#2D1215] truncate">
                                {method.label}
                              </span>
                              {isCurrent && (
                                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-md bg-amber-100 text-amber-800 border border-amber-200 shrink-0">
                                  الحالية
                                </span>
                              )}
                            </div>
                            {method.accountNumber ? (
                              <span className="text-[10px] text-[#7A4A50] font-mono block truncate mt-0.5" dir="ltr">
                                {method.accountNumber}
                              </span>
                            ) : (
                              <span className="text-[10px] text-[#B07080] block truncate mt-0.5">
                                {method.accountName || 'حساب نقدي'}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                          isSelected
                            ? 'border-[#C41E3A] bg-[#C41E3A] text-white shadow-2xs'
                            : 'border-[#F0D4D8] bg-white'
                        }`}>
                          {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Transfer Note / Reason */}
              <div>
                <label className="block text-xs font-bold text-[#2D1215] mb-1.5">
                  سبب النقل / ملاحظة إدارية (اختياري):
                </label>
                <input
                  type="text"
                  value={reassignReason}
                  onChange={e => setReassignReason(e.target.value)}
                  placeholder="مثال: تصحيح خطأ إدخال، أو تم الإيداع الفعلي في الحساب البنكي..."
                  className="w-full bg-[#FFF8F5] border border-[#F0D4D8] focus:border-[#C41E3A] focus:bg-white rounded-2xl px-3.5 py-2.5 sm:py-3 text-xs text-[#2D1215] outline-none transition-all placeholder-[#B07080]"
                />
              </div>

              {/* Warning if same wallet is selected */}
              {isSameWallet && (
                <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
                  <span className="font-bold shrink-0">تنبيه:</span>
                  <span>هذه المعاملة مسجلة بالفعل على نفس المحفظة. يرجى اختيار محفظة أخرى لنقلها إليها.</span>
                </div>
              )}

              {/* Actions Footer */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#F0D4D8]">
                <button
                  type="button"
                  onClick={() => setReassignModalInvoice(null)}
                  className="px-4 sm:px-5 py-2.5 rounded-2xl border border-[#F0D4D8] text-xs font-bold text-[#7A4A50] hover:bg-[#FFF8F5] transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  disabled={isSavingReassign || isSameWallet}
                  onClick={handleSaveReassign}
                  className="px-5 sm:px-6 py-2.5 rounded-2xl bg-[#C41E3A] hover:bg-[#A01729] text-white text-xs font-bold transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 cursor-pointer active:scale-95"
                >
                  <ArrowRightLeft className="w-4 h-4" />
                  <span>{isSavingReassign ? 'جاري الحفظ...' : 'تأكيد وحفظ النقل'}</span>
                </button>
              </div>
            </div>
          </Modal>
        )
      })()}

      {/* ══════════════════════════════
          INVOICE PREVIEW MODAL
         ══════════════════════════════ */}
      {previewInvoice && (
        <Modal
          onClose={() => setPreviewInvoice(null)}
          size="lg"
        >
          <div className="p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between pb-3.5 border-b border-[#F0D4D8]">
              <h3 className="text-base font-black text-[#2D1215] m-0">
                معاينة الفاتورة {previewInvoice.invoiceNumber}
              </h3>
              <button
                type="button"
                onClick={() => setPreviewInvoice(null)}
                className="p-1 rounded-xl hover:bg-[#FFF8F5] text-[#7A4A50] hover:text-[#C41E3A] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 p-3 bg-[#FFF8F5] rounded-2xl border border-[#F0D4D8]">
              <div className="text-xs font-bold text-[#2D1215]">
                {previewInvoice.customerName} · <span dir="ltr">{previewInvoice.customerPhone}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => printManualInvoice(previewInvoice, settings)}
                  className="px-3 py-1.5 rounded-xl bg-[#C41E3A] hover:bg-[#A01729] text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>طباعة</span>
                </button>
                {previewInvoice.customerPhone && (
                  <a
                    href={invoiceWhatsAppLink(previewInvoice)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors no-underline"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>واتساب</span>
                  </a>
                )}
              </div>
            </div>

            <iframe
              title={`معاينة ${previewInvoice.invoiceNumber}`}
              srcDoc={buildManualInvoiceHtml(previewInvoice, settings)}
              className="w-full h-[600px] rounded-2xl border border-[#F0D4D8] bg-white"
            />
          </div>
        </Modal>
      )}

    </div>
  )
}

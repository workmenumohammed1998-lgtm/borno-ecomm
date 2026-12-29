import { useEffect, useRef, useState, type FormEvent, type ReactNode, type ChangeEvent } from 'react'
import {
  User,
  Phone,
  Mail,
  MapPin,
  Home,
  FileText,
  ShoppingBag,
  ArrowLeft,
  MessageCircle,
  Check,
  X,
  ShieldCheck,
  Truck,
  AlertCircle,
  CreditCard,
  Info,
  Copy,
  Ticket,
  Upload,
  Trash2,
  Receipt,
  Clock,
} from 'lucide-react'
import type { CartItem, CurrencyCode, PaymentMethod, PaymentMethodId, SelectedPackaging, SiteSettings } from '../../types'
import Modal from '../ui/Modal'
import SelectMenu from '../ui/SelectMenu'
import CustomDatePicker from '../ui/CustomDatePicker'
import { useCurrency } from '../../context/CurrencyContext'
import { getPickupTimeRange, PICKUP_TIME_RANGES } from '../../utils/pickupTime'
import { formatDayHoursRange, getDayHoursForDate } from '../../utils/businessHours'
import { getFreeShippingStatus, getEffectiveCartItemPrice } from '../../utils/commerce'
import { getUnitPriceBreakdown } from '../../context/PackagingContext'
import { getDeliveryCityFee, isCashOnDelivery } from '../../utils/paymentUtils'
import { uploadPaymentReceipt } from '../../dataService'
import OrderPackagingPicker from './OrderPackagingPicker'

export type CheckoutCurrencyDetails = {
  currency: CurrencyCode
  rate: number
  displayedAmount: number
  displayedTotal: string
}

export type CheckoutCustomerDetails = {
  customer: string
  phone: string
  altPhone?: string
  city: string
  address: string
  deliveryNotes: string
  notes: string
  requestedPaymentMethod: PaymentMethodId
  paymentReference?: string
  paymentReceiptUrl?: string
  couponCode?: string
  discountAmount?: number
  shippingFee?: number
  /** وقت الاستلام المتوقع من المتجر (فقط عند اختيار "استلام من المعرض") */
  pickupAt?: string
  /** طريقة الاستلام: توصيل أو استلام من المعرض */
  fulfillmentMethod?: 'delivery' | 'pickup'
  email?: string
}

interface Props {
  items: CartItem[]
  total: number
  discountAmount?: number
  finalTotal?: number
  couponCode?: string
  onApplyCoupon?: (code: string) => Promise<boolean>
  onRemoveCoupon?: () => void
  settings: SiteSettings
  onSubmit: (details: CheckoutCustomerDetails, currencyDetails: CheckoutCurrencyDetails) => Promise<boolean>
  onClose: () => void
  orderPackaging?: SelectedPackaging
  orderPackagingOptions?: SiteSettings['orderPackagingOptions']
  onSetOrderPackaging?: (value?: SelectedPackaging) => void
}

function normalizePhoneInput(value: string) {
  return value.replace(/[^\d+\s()-]/g, '')
}

function validateCustomerDetails(details: CheckoutCustomerDetails) {
  if (details.customer.length < 2) return 'يرجى كتابة الاسم الكريم بشكل صحيح (حرفين على الأقل).'
  const phoneDigits = details.phone.replace(/\D/g, '')
  if (phoneDigits.length < 9 || phoneDigits.length > 15) return 'يرجى إدخال رقم جوال صحيح، مثل 0591234567.'
  if (details.altPhone) {
    const altDigits = details.altPhone.replace(/\D/g, '')
    if (altDigits.length < 9 || altDigits.length > 15) return 'يرجى إدخال رقم جوال بديل صحيح (9 إلى 15 رقماً) أو تركه فارغاً.'
  }
  if (details.fulfillmentMethod === 'pickup') {
    if (!details.pickupAt || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(details.pickupAt)) return 'يرجى تحديد التاريخ والوقت المتوقعين للحضور واستلام طلبك من المعرض.'
  } else {
    if (details.city.length < 2) return 'يرجى اختيار المدينة أو المنطقة لتحديد التوصيل.'
    if (details.address.length < 5) return 'يرجى كتابة عنوان التوصيل بالتفصيل (الشارع، المعلم المميز).'
  }
  return ''
}

async function compressReceiptImage(file: File): Promise<File> {
  if (!file.type.startsWith('image/') || file.size < 300 * 1024) {
    return file
  }
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      const img = new Image()
      img.onload = () => {
        const canvas = document.createElement('canvas')
        const MAX_DIM = 1600
        let width = img.width
        let height = img.height

        if (width > height) {
          if (width > MAX_DIM) {
            height = Math.round((height * MAX_DIM) / width)
            width = MAX_DIM
          }
        } else {
          if (height > MAX_DIM) {
            width = Math.round((width * MAX_DIM) / height)
            height = MAX_DIM
          }
        }

        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(file)
          return
        }
        ctx.fillStyle = '#FFFFFF'
        ctx.fillRect(0, 0, width, height)
        ctx.drawImage(img, 0, 0, width, height)

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              resolve(file)
              return
            }
            const compressed = new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), {
              type: 'image/jpeg',
              lastModified: Date.now(),
            })
            resolve(compressed)
          },
          'image/jpeg',
          0.85
        )
      }
      img.onerror = () => resolve(file)
      img.src = e.target?.result as string
    }
    reader.onerror = () => resolve(file)
    reader.readAsDataURL(file)
  })
}

export default function CheckoutModal({
  items,
  total,
  discountAmount,
  finalTotal,
  couponCode,
  onApplyCoupon,
  onRemoveCoupon,
  settings,
  onSubmit,
  onClose,
  orderPackaging,
  orderPackagingOptions,
  onSetOrderPackaging,
}: Props) {
  const [customer, setCustomer] = useState('')
  const [phone, setPhone] = useState('')
  const [altPhone, setAltPhone] = useState('')
  const [fulfillmentMethod, setFulfillmentMethod] = useState<'delivery' | 'pickup'>('delivery')
  const [pickupDate, setPickupDate] = useState('')
  const [pickupTime, setPickupTime] = useState('')
  const [city, setCity] = useState('')
  const [address, setAddress] = useState('')
  const [deliveryNotes, setDeliveryNotes] = useState('')
  const [notes, setNotes] = useState('')
  const [paymentMethodId, setPaymentMethodId] = useState<PaymentMethodId | ''>('')
  const [paymentRefInput, setPaymentRefInput] = useState('')
  const [receiptFile, setReceiptFile] = useState<File | null>(null)
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [couponInput, setCouponInput] = useState(couponCode || '')
  const [couponLoading, setCouponLoading] = useState(false)
  const [couponError, setCouponError] = useState('')
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1)
  const scrollBodyRef = useRef<HTMLFormElement>(null)
  const { currency, currentRate, convertPrice, formatPrice } = useCurrency()

  useEffect(() => {
    const bodyEl = scrollBodyRef.current
    if (bodyEl) {
      bodyEl.scrollTo({ top: 0, behavior: 'auto' })
      const dialogEl = bodyEl.closest('[role="dialog"]')
      if (dialogEl instanceof HTMLElement) {
        dialogEl.scrollTo({ top: 0, behavior: 'auto' })
      }
    }
  }, [step])

  const isWhatsApp = settings.orderRouting === 'whatsapp'
  const deliveryFeeConfigured = settings.deliveryFeeEnabled === true
  const {
    enabled: freeShippingEnabled,
    threshold: freeShippingLimit,
    isFreeShipping,
    remaining: remainingForFreeShipping,
  } = getFreeShippingStatus(total, settings.freeShippingThreshold, settings.freeShippingEnabled !== false && deliveryFeeConfigured)
  const ordersEnabled = settings.ordersEnabled !== false
  const pickupEnabled = settings.pickupEnabled !== false
  const deliveryCities = settings.deliveryCities.length > 0 ? settings.deliveryCities.map(item => item.name) : ['غزة']
  const enabledPaymentMethods = settings.paymentMethods.filter(method => method.enabled)
  const selectedPaymentMethod = enabledPaymentMethods.find(method => method.id === paymentMethodId)
  const configuredCityFee = getDeliveryCityFee(settings.deliveryCities, city, settings.deliveryFeeEnabled === true)
  const deliveryFee = isFreeShipping || !deliveryFeeConfigured || (isCashOnDelivery(selectedPaymentMethod) && settings.deliveryFeeOnCashOnDelivery === false)
    ? 0
    : configuredCityFee
  const payableTotal = Math.max(0, (typeof finalTotal === 'number' ? finalTotal : total - (discountAmount || 0)) + (settings.deliveryFeeAddToInvoice !== false ? deliveryFee : 0))
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0)
  const today = new Date()
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  const requiresReceipt = Boolean(
    selectedPaymentMethod &&
    selectedPaymentMethod.id !== 'cash_on_delivery'
  )

  useEffect(() => {
    if (!pickupEnabled && fulfillmentMethod === 'pickup') {
      setFulfillmentMethod('delivery')
      setPickupDate('')
      setPickupTime('')
    }
  }, [pickupEnabled, fulfillmentMethod])

  useEffect(() => {
    const selectionIsAvailable = enabledPaymentMethods.some(method => method.id === paymentMethodId)
    if (!selectionIsAvailable && enabledPaymentMethods[0]) {
      setPaymentMethodId(enabledPaymentMethods[0].id)
    }
  }, [settings.paymentMethods, paymentMethodId])

  function handleClose() {
    if (!saving) onClose()
  }

  async function handleReceiptChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const compressed = await compressReceiptImage(file)
      setReceiptFile(compressed)
      setReceiptPreview(URL.createObjectURL(compressed))
      setFormError('')
    } catch (err) {
      console.warn('Receipt compression error', err)
      setReceiptFile(file)
      setReceiptPreview(URL.createObjectURL(file))
    }
  }

  function buildDetails(paymentReceiptUrl?: string): CheckoutCustomerDetails {
    return {
      customer: customer.trim(),
      phone: phone.trim(),
      altPhone: altPhone.trim() || undefined,
      city: fulfillmentMethod === 'delivery' ? city.trim() : '',
      address: fulfillmentMethod === 'delivery' ? address.trim() : '',
      deliveryNotes: fulfillmentMethod === 'delivery' ? deliveryNotes.trim() : '',
      notes: notes.trim(),
      requestedPaymentMethod: paymentMethodId as PaymentMethodId,
      paymentReference: paymentRefInput.trim() || undefined,
      paymentReceiptUrl,
      couponCode,
      discountAmount,
      shippingFee: fulfillmentMethod === 'pickup' ? 0 : deliveryFee,
      fulfillmentMethod,
      pickupAt: fulfillmentMethod === 'pickup' && pickupDate && pickupTime ? `${pickupDate}T${pickupTime}` : undefined,
    }
  }

  function validateStep(stepToValidate: 1 | 2 | 3 | 4) {
    if (stepToValidate === 1) return ''
    if (stepToValidate === 2 || stepToValidate === 4) return validateCustomerDetails(buildDetails())
    if (!selectedPaymentMethod || !paymentMethodId) return 'يرجى اختيار طريقة الدفع المناسبة قبل المتابعة.'
    if (requiresReceipt && !receiptFile) return 'يرجى رفع إشعار الدفع قبل الانتقال إلى مراجعة الطلب وتأكيده.'
    return ''
  }

  function goNext() {
    const error = validateStep(step)
    if (error) {
      setFormError(error)
      return
    }
    setFormError('')
    setStep(current => (current < 4 ? (current + 1) as 1 | 2 | 3 | 4 : current))
  }

  function goBack() {
    if (saving) return
    setFormError('')
    setStep(current => (current > 1 ? (current - 1) as 1 | 2 | 3 | 4 : current))
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!ordersEnabled || saving) return

    if (step < 4) {
      goNext()
      return
    }

    const detailsWithoutReceipt = buildDetails()
    const validationError = validateCustomerDetails(detailsWithoutReceipt)
    if (!selectedPaymentMethod || !paymentMethodId) {
      setFormError('يرجى اختيار طريقة الدفع المناسبة قبل تأكيد الطلب.')
      setStep(3)
      return
    }
    if (requiresReceipt && !receiptFile) {
      setFormError('يرجى رفع إشعار الدفع قبل تأكيد الطلب.')
      setStep(3)
      return
    }
    if (validationError) {
      setFormError(validationError)
      setStep(2)
      return
    }

    setFormError('')
    setSaving(true)

    let uploadedReceiptUrl: string | undefined = undefined
    if (receiptFile) {
      try {
        uploadedReceiptUrl = await uploadPaymentReceipt(receiptFile)
      } catch (err) {
        console.warn('Failed to upload receipt', err)
        // If upload fails, continue with order and notify user
      }
    }

    const details = buildDetails(uploadedReceiptUrl)

    const payableAmount = payableTotal
    try {
      const saved = await onSubmit(details, {
        currency,
        rate: currentRate,
        displayedAmount: convertPrice(payableAmount, currency),
        displayedTotal: formatPrice(payableAmount, { showCode: true }),
      })
      if (saved) onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal onClose={handleClose} size="xl" structured showDefaultClose={false} className="rounded-3xl p-0 border border-[#F0D4D8]">
      <div className="bg-white flex flex-col flex-1 min-h-0">
        {/* Header */}
        <div className="bg-gradient-to-l from-[#FFF0F3] to-[#FFF8F5] px-5 py-4 sm:px-7 sm:py-5 border-b border-[#F0D4D8] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white text-[#C41E3A] flex items-center justify-center border border-[#F0D4D8] shadow-xs shrink-0">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-serif text-lg sm:text-xl font-bold text-[#2D1215] m-0" style={{ fontFamily: 'Cairo, sans-serif' }}>
                  تأكيد وتجهيز الطلب
                </h3>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#FFF0F3] text-[#C41E3A] border border-[#F0D4D8]">
                  {itemCount} قطع
                </span>
              </div>
              <p className="text-xs text-[#7A4A50] m-0 mt-0.5">
                أدخل بياناتك بدقة لضمان وصول هداياك وتغليفك في أسرع وقت.
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            disabled={saving}
            className="w-9 h-9 rounded-xl border border-[#F0D4D8] bg-white flex items-center justify-center text-[#7A4A50] hover:bg-[#FFF0F3] hover:text-[#C41E3A] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
            aria-label="إغلاق النافذة"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 sm:px-7 py-3 border-b border-[#F0D4D8] bg-white">
          <div className="grid grid-cols-4 gap-1.5 sm:gap-2" aria-label="مراحل تأكيد الطلب">
            {(['السلة', 'البيانات', 'الدفع', 'التأكيد'] as const).map((label, index) => {
              const itemStep = (index + 1) as 1 | 2 | 3 | 4
              const active = step === itemStep
              const completed = step > itemStep
              return (
                <div key={label} className="flex items-center gap-1.5 min-w-0" aria-current={active ? 'step' : undefined}>
                  <span className={`w-6 h-6 rounded-full shrink-0 flex items-center justify-center text-[10px] font-black border ${completed ? 'bg-emerald-600 border-emerald-600 text-white' : active ? 'bg-[#C41E3A] border-[#C41E3A] text-white' : 'bg-[#FFF8F5] border-[#F0D4D8] text-[#9A6870]'}`}>
                    {completed ? <Check className="w-3.5 h-3.5" /> : itemStep}
                  </span>
                  <span className={`text-[10px] sm:text-[11px] font-bold truncate ${active ? 'text-[#C41E3A]' : completed ? 'text-emerald-700' : 'text-[#9A6870]'}`}>{label}</span>
                </div>
              )
            })}
          </div>
        </div>

        {!ordersEnabled && (
          <div className="mx-5 mt-4 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
            <span className="font-semibold">نعتذر، استقبال وتأكيد الطلبات متوقف مؤقتاً في الوقت الحالي. يرجى التواصل معنا لاحقاً.</span>
          </div>
        )}

        {/* Form Body - Grid on Tablet/Desktop, Stack on Mobile */}
        <form ref={scrollBodyRef} onSubmit={submit} noValidate className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 lg:p-7">
          {formError && (
            <div role="alert" className="mb-5 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-xs font-bold text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{formError}</span>
            </div>
          )}

          <div className={`grid grid-cols-1 gap-6 lg:gap-8 items-start ${step === 1 ? 'max-w-3xl mx-auto' : 'lg:grid-cols-12'}`}>
            {/* Right Column: Customer Info & Delivery & Payment */}
            <div className={`${step === 1 ? 'hidden' : 'lg:col-span-7'} space-y-6`}>
              {/* Section 1: Personal Info */}
              <div className={`bg-[#FFF8F5]/60 rounded-2xl border border-[#F0D4D8] p-4 sm:p-5 space-y-4 ${step === 2 ? '' : 'hidden'}`}>
                <div className="flex items-center gap-2 pb-2 border-b border-[#F0D4D8]">
                  <User className="w-4 h-4 text-[#C41E3A]" />
                  <h4 className="text-xs sm:text-sm font-bold text-[#2D1215] m-0">البيانات الشخصية للتواصل</h4>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="sm:col-span-2">
                    <CheckoutField id="checkout-name" label="الاسم الكامل" required icon={<User className="w-3.5 h-3.5" />}>
                      <input
                        id="checkout-name"
                        name="name"
                        autoComplete="name"
                        maxLength={80}
                        required
                        disabled={!ordersEnabled}
                        value={customer}
                        onChange={e => { setCustomer(e.target.value); setFormError('') }}
                        placeholder="مثال: محمد أحمد"
                        className={inputClass}
                      />
                    </CheckoutField>
                  </div>

                  <CheckoutField id="checkout-phone" label="رقم الجوال / واتساب" required hint="للتواصل والتوصيل" icon={<Phone className="w-3.5 h-3.5" />}>
                    <input
                      id="checkout-phone"
                      name="phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      enterKeyHint="next"
                      maxLength={25}
                      required
                      disabled={!ordersEnabled}
                      value={phone}
                      onChange={e => { setPhone(normalizePhoneInput(e.target.value)); setFormError('') }}
                      placeholder="0591234567"
                      dir="ltr"
                      className={`${inputClass} text-left font-mono`}
                    />
                  </CheckoutField>

                  <CheckoutField id="checkout-alt-phone" label="رقم جوال بديل (اختياري)" hint="في حال تعذر الوصول" icon={<Phone className="w-3.5 h-3.5" />}>
                    <input
                      id="checkout-alt-phone"
                      name="altPhone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      enterKeyHint="next"
                      maxLength={25}
                      disabled={!ordersEnabled}
                      value={altPhone}
                      onChange={e => { setAltPhone(normalizePhoneInput(e.target.value)); setFormError('') }}
                      placeholder="0599876543"
                      dir="ltr"
                      className={`${inputClass} text-left font-mono`}
                    />
                  </CheckoutField>

                </div>
              </div>

              {/* Section 2: Fulfillment Method */}
              <div className={`bg-[#FFF8F5]/60 rounded-2xl border border-[#F0D4D8] p-4 sm:p-5 space-y-4 ${step === 2 ? '' : 'hidden'}`}>
                <div className="flex items-center gap-2 pb-2 border-b border-[#F0D4D8]">
                  <Truck className="w-4 h-4 text-[#C41E3A]" />
                  <h4 className="text-xs sm:text-sm font-bold text-[#2D1215] m-0">طريقة استلام الطلب</h4>
                </div>

                {/* Toggle buttons */}
                <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="طريقة الاستلام">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={fulfillmentMethod === 'delivery'}
                    disabled={!ordersEnabled}
                    onClick={() => { setFulfillmentMethod('delivery'); setFormError('') }}
                    className={`flex flex-col items-center gap-2 py-3.5 px-3 rounded-2xl border transition-all cursor-pointer ${
                      fulfillmentMethod === 'delivery'
                        ? 'border-[#C41E3A] bg-[#FFF0F3] shadow-xs ring-1 ring-[#C41E3A]'
                        : 'border-[#F0D4D8] bg-white hover:border-[#C41E3A]/60'
                    } disabled:opacity-60`}
                  >
                    <Truck className={`w-5 h-5 ${fulfillmentMethod === 'delivery' ? 'text-[#C41E3A]' : 'text-[#7A4A50]'}`} />
                    <span className={`text-xs font-bold ${fulfillmentMethod === 'delivery' ? 'text-[#C41E3A]' : 'text-[#2D1215]'}`}>توصيل للمنزل</span>
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={fulfillmentMethod === 'pickup'}
                    disabled={!ordersEnabled || !pickupEnabled}
                    onClick={() => { setFulfillmentMethod('pickup'); setFormError('') }}
                    className={`flex flex-col items-center gap-2 py-3.5 px-3 rounded-2xl border transition-all cursor-pointer ${
                      fulfillmentMethod === 'pickup'
                        ? 'border-[#C41E3A] bg-[#FFF0F3] shadow-xs ring-1 ring-[#C41E3A]'
                        : 'border-[#F0D4D8] bg-white hover:border-[#C41E3A]/60'
                    } disabled:opacity-60`}
                  >
                    <ShoppingBag className={`w-5 h-5 ${fulfillmentMethod === 'pickup' ? 'text-[#C41E3A]' : 'text-[#7A4A50]'}`} />
                    <span className={`text-xs font-bold ${fulfillmentMethod === 'pickup' ? 'text-[#C41E3A]' : pickupEnabled ? 'text-[#2D1215]' : 'text-[#9A6870]'}`}>استلام من المعرض{!pickupEnabled ? ' (متوقف)' : ''}</span>
                  </button>
                </div>

                {/* Delivery fields */}
                {fulfillmentMethod === 'delivery' && (
                  <div className="space-y-3.5">
                    <CheckoutField id="checkout-city" label="المدينة أو المنطقة" required icon={<Home className="w-3.5 h-3.5" />}>
                      <CitySelect
                        id="checkout-city"
                        value={city}
                        options={deliveryCities}
                        disabled={!ordersEnabled}
                        onChange={value => { setCity(value); setFormError('') }}
                      />
                    </CheckoutField>

                    <CheckoutField id="checkout-address" label="العنوان بالتفصيل" required hint="الحي، الشارع، أو معلم بارز" icon={<MapPin className="w-3.5 h-3.5" />}>
                      <textarea
                        id="checkout-address"
                        name="address"
                        autoComplete="street-address"
                        rows={2}
                        maxLength={240}
                        required
                        disabled={!ordersEnabled}
                        value={address}
                        onChange={e => { setAddress(e.target.value); setFormError('') }}
                        placeholder="مثال: غزة - الرمال - شارع عمر المختار - بجوار بنك فلسطين"
                        className={`${inputClass} resize-none`}
                      />
                    </CheckoutField>

                    <CheckoutField id="checkout-delivery-notes" label="تعليمات التوصيل" hint="اختياري" icon={<Truck className="w-3.5 h-3.5" />}>
                      <textarea
                        id="checkout-delivery-notes"
                        name="deliveryNotes"
                        rows={2}
                        maxLength={500}
                        disabled={!ordersEnabled}
                        value={deliveryNotes}
                        onChange={e => setDeliveryNotes(e.target.value)}
                        placeholder="مثال: وقت مناسب للاستلام، الاتصال مسبقاً قبل القدوم..."
                        className={`${inputClass} resize-none`}
                      />
                    </CheckoutField>
                  </div>
                )}

                {/* Pickup fields */}
                {fulfillmentMethod === 'pickup' && (() => {
                  const targetDate = pickupDate ? new Date(`${pickupDate}T12:00:00`) : new Date()
                  const daySchedule = getDayHoursForDate(settings.businessHours, targetDate)
                  return (
                  <div className="space-y-3">
                    <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-800 space-y-1">
                      <div className="flex items-start gap-2">
                        <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <span>يرجى تحديد الموعد المتوقع للحضور واستلام طلبك من داخل المعرض. سنتواصل معك للتأكيد.</span>
                      </div>
                      <div className="flex items-center gap-1.5 pr-6 text-[11px] font-bold text-amber-900">
                        <Clock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                        <span>
                          ساعات دوام {daySchedule.label}: {formatDayHoursRange(daySchedule)}
                        </span>
                      </div>
                    </div>
                    <CheckoutField id="checkout-pickup-at" label="الموعد المتوقع للحضور" required icon={<MapPin className="w-3.5 h-3.5" />}>
                      <div id="checkout-pickup-at" className="space-y-3" dir="rtl">
                        <CustomDatePicker
                          value={pickupDate}
                          min={todayKey}
                          disabled={!ordersEnabled}
                          placeholder="اختر يوم الحضور"
                          onChange={value => { setPickupDate(value); setFormError('') }}
                        />
                        <div className="rounded-2xl border border-[#F0D4D8] bg-white p-3">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-[11px] font-bold text-[#2D1215]">اختر الوقت</span>
                            <span className="text-[10px] text-[#7A4A50]">فترات تقريبية</span>
                          </div>
                          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                            {PICKUP_TIME_RANGES.map(range => {
                              const selected = pickupTime === range.value
                              return <button key={range.value} type="button" disabled={!ordersEnabled} onClick={() => { setPickupTime(range.value); setFormError('') }} className={`rounded-xl border px-2.5 py-2.5 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 ${selected ? 'bg-[#C41E3A] border-[#C41E3A] text-white' : 'bg-[#FFF8F5] border-[#F0D4D8] text-[#2D1215] hover:border-[#C41E3A] hover:text-[#C41E3A]'}`} dir="ltr">{range.label}</button>
                            })}
                          </div>
                        </div>
                        {pickupDate && pickupTime && <p className="text-[11px] font-bold text-emerald-700 m-0">الموعد المحدد: {pickupDate.replaceAll('-', '/')} — {getPickupTimeRange(pickupTime)}</p>}
                      </div>
                    </CheckoutField>
                  </div>
                  )
                })()}
              </div>

              {/* Section 3: Payment Method */}
              <div className={`bg-[#FFF8F5]/60 rounded-2xl border border-[#F0D4D8] p-4 sm:p-5 space-y-3.5 ${step === 3 ? '' : 'hidden'}`}>
                <div className="flex items-center justify-between pb-2 border-b border-[#F0D4D8]">
                  <div className="flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-[#C41E3A]" />
                    <h4 className="text-xs sm:text-sm font-bold text-[#2D1215] m-0">طريقة الدفع</h4>
                  </div>
                  <span className="text-[10px] text-[#7A4A50]">اختر وسيلتك المفضلة</span>
                </div>

                {enabledPaymentMethods.length > 0 ? (
                  <>
                    <PaymentMethodSelect
                      methods={enabledPaymentMethods}
                      value={paymentMethodId}
                      onChange={value => { setPaymentMethodId(value); setFormError('') }}
                      disabled={!ordersEnabled}
                    />
                    {selectedPaymentMethod && <PaymentDetails method={selectedPaymentMethod} />}

                    {/* Receipt Upload Section for Bank / Wallet Payments */}
                    {requiresReceipt && (
                      <div className="mt-4 rounded-2xl border border-dashed border-[#C41E3A]/40 bg-white p-4 space-y-3.5 shadow-2xs">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Receipt className="w-4 h-4 text-[#C41E3A]" />
                            <span className="text-xs font-bold text-[#2D1215]">إشعار أو وصل التحويل</span>
                          </div>
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                            يُسرّع تأكيد الدفع والتجهيز
                          </span>
                        </div>

                        {receiptPreview ? (
                          <div className="flex items-center gap-3 p-3 rounded-xl bg-[#FFF8F5] border border-[#F0D4D8]">
                            <img src={receiptPreview} alt="معاينة إشعار الدفع" className="w-16 h-16 rounded-xl object-cover border border-[#F0D4D8] shrink-0" />
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-bold text-[#2D1215] truncate m-0">{receiptFile?.name || 'إشعار التحويل'}</p>
                              <span className="text-[11px] text-emerald-700 font-semibold block mt-1">✓ تم إرفاق الإشعار بنجاح وسيُرفع مع الطلب</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => { setReceiptFile(null); setReceiptPreview(null) }}
                              className="p-2 rounded-xl border border-[#F0D4D8] bg-white text-red-500 hover:bg-red-50 hover:border-red-300 transition-colors cursor-pointer"
                              title="إزالة الإشعار"
                              aria-label="إزالة الإشعار"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <label className="flex flex-col items-center justify-center gap-2 p-5 rounded-2xl border-2 border-dashed border-[#F0D4D8] bg-[#FFF8F5]/60 hover:bg-[#FFF0F3] hover:border-[#C41E3A] cursor-pointer transition-all text-center group">
                            <div className="w-10 h-10 rounded-xl bg-white border border-[#F0D4D8] text-[#C41E3A] flex items-center justify-center shadow-2xs group-hover:scale-105 transition-transform">
                              <Upload className="w-5 h-5" />
                            </div>
                            <div>
                              <span className="text-xs font-bold text-[#2D1215] block">اضغط لاختيار صورة إشعار التحويل أو السكرين شوت</span>
                              <span className="text-[10px] text-[#7A4A50] block mt-0.5">يدعم صور الإيصال من الجوال (JPG, PNG, WEBP)</span>
                            </div>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              disabled={!ordersEnabled || saving}
                              onChange={handleReceiptChange}
                            />
                          </label>
                        )}

                        <div className="pt-2 border-t border-[#F0D4D8]">
                          <label htmlFor="checkout-payment-ref" className="block text-[11px] font-bold text-[#2D1215] mb-1.5">
                            رقم الحوالة أو العملية (اختياري)
                          </label>
                          <input
                            id="checkout-payment-ref"
                            type="text"
                            value={paymentRefInput}
                            onChange={e => setPaymentRefInput(e.target.value)}
                            placeholder="مثال: رقم مرجع الحوالة البنكية أو آخر 4 أرقام من المحفظة"
                            className="w-full bg-[#FFF8F5] border border-[#F0D4D8] rounded-xl px-3.5 py-2.5 text-xs text-[#2D1215] outline-none focus:border-[#C41E3A] focus:bg-white transition-all font-mono"
                            disabled={!ordersEnabled || saving}
                          />
                        </div>
                      </div>
                    )}

                    <div className="flex items-start gap-2 text-[11px] text-[#7A4A50] pt-1 leading-5">
                      <Info className="w-4 h-4 text-[#C41E3A] shrink-0 mt-0.5" />
                      <span>يتم التحقق من بيانات الدفع ومطابقة الإشعار من قبل إدارة المتجر فور استلام طلبك.</span>
                    </div>
                    <div role="alert" className="rounded-2xl border-2 border-[#C41E3A]/35 bg-[#FFF0F3] px-4 py-3.5 text-[#6E1725] shadow-xs">
                      <div className="flex items-center gap-2 mb-1.5">
                        <AlertCircle className="w-5 h-5 shrink-0 text-[#C41E3A]" />
                        <strong className="text-sm font-black text-[#A01729]">تنبيه مهم قبل تأكيد الطلب</strong>
                      </div>
                      <p className="m-0 pr-7 text-xs sm:text-[13px] font-bold leading-relaxed">
                        بعد الضغط على «تأكيد الطلب» يصبح الطلب نهائيًا، ولا يمكن تعديل الأصناف أو المتغيرات أو الكميات.
                      </p>
                      <p className="m-0 pr-7 mt-1 text-[11px] font-semibold text-[#8B3A48]">يرجى مراجعة السلة والبيانات جيدًا قبل المتابعة.</p>
                    </div>
                  </>
                ) : (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                    لم يتم تفعيل طرق دفع إلكترونية حالياً. سيتم التواصل معك مباشرة لتحديد الدفع.
                  </div>
                )}
              </div>

              {/* Notes */}
              <div className={step === 2 ? '' : 'hidden'}>
              <CheckoutField id="checkout-notes" label="ملاحظات إضافية على الطلب أو التغليف" hint="اختياري" icon={<FileText className="w-3.5 h-3.5" />}>
                <textarea
                  id="checkout-notes"
                  name="notes"
                  rows={2}
                  maxLength={800}
                  disabled={!ordersEnabled}
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="مثال: كتابة كرت إهداء، ألوان التغليف المفضلة، أو أي تفاصيل خاصة..."
                  className={`${inputClass} resize-none`}
                />
              </CheckoutField>
              </div>
            </div>

            {/* Left Column: Order Summary & Coupon & Submit */}
            <div className={`${step === 1 ? 'w-full' : 'lg:col-span-5 lg:sticky lg:top-4'} space-y-5`}>
              <div className="bg-white rounded-3xl border border-[#F0D4D8] p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-[#F0D4D8]">
                  <h4 className="font-bold text-sm text-[#2D1215] m-0 flex items-center gap-2">
                    <ShoppingBag className="w-4 h-4 text-[#C41E3A]" />
                    <span>ملخص محتويات السلة</span>
                  </h4>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#7A4A50] font-medium">{itemCount} قطع</span>
                  </div>
                </div>

                {/* Items List */}
                <div className="max-h-60 overflow-y-auto space-y-2.5 pr-1">
                  {items.map(item => (
                    <div key={item.id} className="flex items-center gap-3 p-2 rounded-xl bg-[#FFF8F5] border border-[#F0D4D8]">
                      <div className="relative shrink-0 w-12 h-12 rounded-lg overflow-hidden border border-[#F0D4D8] bg-white">
                        <img src={item.images[0]?.url || '/borno-logo.jpg'} alt={item.name} className={`w-full h-full ${item.images[0]?.url ? 'object-cover' : 'object-contain p-1.5'}`} />
                        {item.quantity > 1 && (
                          <span className="absolute bottom-0 right-0 bg-[#C41E3A] text-white text-[9px] font-bold px-1.5 py-0.5 rounded-tl">
                            ×{item.quantity}
                          </span>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h5 className="text-xs font-bold text-[#2D1215] truncate m-0">{item.name}</h5>
                        {item.selectedVariant?.title && (
                          <span className="block text-[10px] text-[#7A4A50] truncate mt-0.5">{item.selectedVariant.title}</span>
                        )}
                        {item.selectedPackaging?.name && (() => {
                          const eff = getEffectiveCartItemPrice(item)
                          const { basePrice, packagingPrice, hasPackagingCost } = getUnitPriceBreakdown(eff, item.selectedPackaging.price)
                          return (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#C41E3A] bg-[#FFF0F3] border border-[#F0D4D8] rounded-md px-1.5 py-0.5 mt-1 max-w-full">
                              {item.selectedPackaging.colorHex && (
                                <span className="w-2 h-2 rounded-full border border-black/15 shrink-0" style={{ backgroundColor: item.selectedPackaging.colorHex }} />
                              )}
                              <span className="truncate">
                                تغليف: {item.selectedPackaging.name}
                                {item.selectedPackaging.variantName ? ` — ${item.selectedPackaging.variantName}` : ''}
                                {hasPackagingCost ? ` (صنف ${formatPrice(basePrice)} + تغليف ${formatPrice(packagingPrice)})` : ''}
                              </span>
                            </span>
                          )
                        })()}
                        <p className="text-[11px] text-[#7A4A50] m-0 mt-0.5">
                          {formatPrice(getEffectiveCartItemPrice(item))} × {item.quantity}
                        </p>
                      </div>
                      <div className="text-left font-bold text-xs text-[#C41E3A] shrink-0" dir="ltr">
                        {formatPrice(getEffectiveCartItemPrice(item) * item.quantity)}
                      </div>
                    </div>
                  ))}
                </div>

                {step === 1 && onSetOrderPackaging && (
                  <OrderPackagingPicker options={orderPackagingOptions} value={orderPackaging} onChange={onSetOrderPackaging} />
                )}

                {/* ── Coupon Code ── */}
                {step === 4 && <div className="pt-3 border-t border-[#F0D4D8]">
                  {couponCode && discountAmount && discountAmount > 0 ? (
                    <div className="flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-2xl p-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                          <Ticket className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wide">كوبون فعال</span>
                          <p className="text-xs font-mono font-bold text-emerald-800 m-0">{couponCode}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-emerald-700" dir="ltr">-{formatPrice(discountAmount)}</span>
                        <button
                          type="button"
                          onClick={() => { onRemoveCoupon?.(); setCouponInput(''); setCouponError('') }}
                          className="w-7 h-7 rounded-lg hover:bg-emerald-100 text-emerald-700 flex items-center justify-center cursor-pointer transition-colors"
                          title="إزالة الكوبون"
                          aria-label="إزالة الكوبون"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="flex gap-2">
                        <div className={`flex-1 flex items-center gap-2 bg-[#FFF8F5] border rounded-xl px-3 py-2 focus-within:bg-white transition-all ${couponError ? 'border-red-400 focus-within:border-red-500' : 'border-[#F0D4D8] focus-within:border-[#C41E3A]'}`}>
                          <Ticket className="w-3.5 h-3.5 text-[#C41E3A] shrink-0" />
                          <input
                            id="coupon-input"
                            placeholder="كود الخصم (إن وجد)..."
                            className="flex-1 border-0 outline-none text-xs font-mono font-bold text-[#2D1215] bg-transparent placeholder-[#B07080] tracking-wider uppercase"
                            value={couponInput}
                            onChange={e => { setCouponInput(e.target.value.toUpperCase()); setCouponError('') }}
                            onKeyDown={e => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                if (!couponInput.trim() || couponLoading) return
                                setCouponLoading(true)
                                setCouponError('')
                                void onApplyCoupon?.(couponInput.trim()).then(ok => {
                                  if (!ok) setCouponError('كود الخصم غير صالح أو منتهي الصلاحية.')
                                }).finally(() => setCouponLoading(false))
                              }
                            }}
                            disabled={couponLoading}
                            maxLength={30}
                            autoComplete="off"
                            spellCheck={false}
                          />
                        </div>
                        <button
                          type="button"
                          disabled={!couponInput.trim() || couponLoading}
                          onClick={() => {
                            if (!couponInput.trim() || couponLoading) return
                            setCouponLoading(true)
                            setCouponError('')
                            void onApplyCoupon?.(couponInput.trim()).then(ok => {
                              if (!ok) setCouponError('كود الخصم غير صالح أو منتهي الصلاحية.')
                            }).finally(() => setCouponLoading(false))
                          }}
                          className="shrink-0 px-4 py-2 rounded-xl text-xs font-bold bg-[#C41E3A] hover:bg-[#A01729] text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 shadow-xs cursor-pointer"
                        >
                          {couponLoading ? (
                            <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                          ) : (
                            <span>تطبيق</span>
                          )}
                        </button>
                      </div>
                      {couponError && (
                        <p className="text-[11px] font-medium text-red-600 m-0 px-1 flex items-center gap-1">
                          <AlertCircle className="w-3 h-3 shrink-0" />
                          <span>{couponError}</span>
                        </p>
                      )}
                    </div>
                  )}
                </div>}

                {/* Price Calculations */}
                <div className="pt-3 border-t border-[#F0D4D8] space-y-2 text-xs">
                  <div className="flex items-center justify-between text-[#7A4A50]">
                    <span>مجموع المنتجات</span>
                    <span className="font-semibold text-[#2D1215]" dir="ltr">{formatPrice(total)}</span>
                  </div>

                  {orderPackaging && (
                    <div className="flex items-center justify-between text-[#C41E3A] font-bold">
                      <span>تغليف الطلبية{orderPackaging.variantName ? ` — ${orderPackaging.variantName}` : ''}</span>
                      <span dir="ltr">+ {formatPrice(orderPackaging.price)}</span>
                    </div>
                  )}

                  {discountAmount && discountAmount > 0 && couponCode && (
                    <div className="flex items-center justify-between text-emerald-700 font-bold">
                      <span>خصم الكوبون ({couponCode})</span>
                      <span dir="ltr">− {formatPrice(discountAmount)}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between text-[#7A4A50]">
                    <span className="flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5 text-[#C41E3A]" />
                      <span>رسوم التوصيل</span>
                    </span>
                    {fulfillmentMethod === 'pickup' ? (
                      <span className="text-emerald-700 font-bold bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full text-[10px]">
                        مجاني (استلام من المعرض)
                      </span>
                    ) : isFreeShipping ? (
                      <span className="text-emerald-700 font-bold bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full text-[10px]">
                        توصيل مجاني 🎉
                      </span>
                    ) : (
                      <span className="text-[#7A4A50] font-medium text-[11px] text-left">
                        {deliveryFee > 0
                          ? (settings.deliveryFeeAddToInvoice !== false
                              ? `+ ${formatPrice(deliveryFee)}`
                              : `${formatPrice(deliveryFee)} (عند الاستلام)`)
                          : !deliveryFeeConfigured
                            ? 'يُحدد عند التسليم حسب المكان'
                            : freeShippingEnabled && remainingForFreeShipping > 0
                            ? `غير مشمول (متبقي ${formatPrice(remainingForFreeShipping)} للمجاني)`
                            : 'غير مشمول في الفاتورة (عند الاستلام)'}
                      </span>
                    )}
                  </div>

                  <div className="pt-3 border-t-2 border-[#C41E3A] flex items-baseline justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold text-[#2D1215] block">
                        المبلغ المطلوب دفعه
                      </span>
                      <span className="text-[10px] text-[#7A4A50]">شامل كافة الأصناف والخصومات</span>
                    </div>
                    <div className="text-left">
                      <strong className="text-xl sm:text-2xl font-black text-[#C41E3A] block" dir="ltr">
                        {formatPrice(payableTotal, { showCode: true })}
                      </strong>
                      {currency !== 'ILS' && (
                        <span className="text-[10px] text-[#7A4A50] block">
                          الأساسي: {payableTotal.toLocaleString('en-US')} ₪
                        </span>
                      )}
                    </div>
                  </div>

                  {currency !== 'ILS' && (
                    <p className="text-[10px] leading-relaxed text-[#7A4A50] bg-amber-50/80 border border-amber-200/80 rounded-xl p-2.5 m-0">
                      التحويل إلى {currency} تقريبي بسعر {currentRate} ₪ لكل {currency}. يتم تثبيت الحساب النهائي بالشيكل.
                    </p>
                  )}
                </div>

                {step === 4 && (
                  <div className="bg-[#FFF8F5]/60 rounded-2xl border border-[#F0D4D8] p-4 space-y-3">
                    <div className="flex items-center gap-2 pb-2 border-b border-[#F0D4D8]">
                      <ShieldCheck className="w-4 h-4 text-[#C41E3A]" />
                      <h4 className="text-xs sm:text-sm font-bold text-[#2D1215] m-0">مراجعة بيانات الطلب</h4>
                    </div>
                    <div className="space-y-2.5 text-xs">
                      <ReviewRow label="العميل" value={`${customer.trim() || '—'} · ${phone.trim() || '—'}${altPhone.trim() ? ` (بديل: ${altPhone.trim()})` : ''}`} />
                      <ReviewRow label="الاستلام" value={fulfillmentMethod === 'pickup' ? `استلام من المعرض${pickupDate && pickupTime ? ` · ${pickupDate.replaceAll('-', '/')} — ${getPickupTimeRange(pickupTime)}` : ''}` : `${city || '—'}${address ? ` · ${address}` : ''}`} />
                      <ReviewRow label="الدفع" value={selectedPaymentMethod?.label || '—'} />
                      {paymentRefInput.trim() && <ReviewRow label="مرجع العملية" value={paymentRefInput.trim()} />}
                      {receiptFile && <ReviewRow label="الإيصال" value="مرفق وجاهز للرفع مع الطلب" />}
                    </div>
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-900 flex items-start gap-2 font-semibold">
                      <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>سيتم التواصل معك خلال 24 ساعة لتأكيد طلبك وتفاصيل التوصيل أو الاستلام.</span>
                    </div>
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-[11px] text-emerald-800 flex items-start gap-2">
                      <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>راجع المعلومات أعلاه، ثم اضغط تأكيد الطلب لإرساله بأمان.</span>
                    </div>
                  </div>
                )}

                {/* Step Navigation / Submit Action */}
                <div className="pt-2">
                  <div className="flex gap-2">
                    {step > 1 && (
                      <button type="button" onClick={goBack} disabled={saving} className="px-4 py-3.5 rounded-2xl border border-[#F0D4D8] bg-white text-[#7A4A50] text-xs font-bold hover:bg-[#FFF0F3] disabled:opacity-60">
                        السابق
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={saving || !ordersEnabled}
                      className={`flex-1 py-4 rounded-2xl font-bold text-sm shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 text-white cursor-pointer active:scale-[0.99] ${!ordersEnabled
                        ? 'bg-stone-300 text-stone-500 cursor-not-allowed shadow-none'
                        : isWhatsApp
                          ? 'bg-emerald-600 hover:bg-emerald-700'
                          : 'bg-gradient-to-l from-[#C41E3A] to-[#A01729] hover:from-[#E8405A] hover:to-[#C41E3A]'
                      } disabled:opacity-60`}
                    >
                      {saving ? (
                        <span className="flex items-center gap-2">
                          <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          <span>جارٍ رفع الإشعار وتسجيل طلبك...</span>
                        </span>
                      ) : !ordersEnabled ? (
                        <span>الطلبات متوقفة حالياً</span>
                      ) : step < 4 ? (
                        <><span>التالي</span><ArrowLeft className="w-4 h-4" /></>
                      ) : isWhatsApp ? (
                        <><MessageCircle className="w-5 h-5" /><span>إرسال الطلب عبر واتساب مباشرة</span></>
                      ) : (
                        <><span>تأكيد الطلب وحفظه</span><ArrowLeft className="w-4 h-4" /></>
                      )}
                    </button>
                  </div>

                  <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#7A4A50] mt-3">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>بياناتك محمية تماماً ومخصصة لتوصيل طلبك فقط.</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </form>
      </div>
    </Modal>
  )
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-xl bg-white border border-[#F0D4D8] px-3 py-2.5">
      <span className="text-[#7A4A50] shrink-0">{label}</span>
      <strong className="text-[#2D1215] text-left leading-relaxed max-w-[72%] break-words">{value}</strong>
    </div>
  )
}

function PaymentMethodSelect({ methods, value, onChange, disabled }: {
  methods: PaymentMethod[]
  value: PaymentMethodId | ''
  onChange: (value: PaymentMethodId) => void
  disabled: boolean
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" role="radiogroup" aria-label="طريقة الدفع">
      {methods.map(method => {
        const selected = method.id === value
        return (
          <button
            key={method.id}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            onClick={() => onChange(method.id)}
            className={`text-right rounded-2xl border p-3.5 transition-all cursor-pointer ${selected
                ? 'border-[#C41E3A] bg-[#FFF0F3] shadow-xs ring-1 ring-[#C41E3A]'
                : 'border-[#F0D4D8] bg-white hover:border-[#C41E3A]/60'
              } disabled:opacity-60`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className={`text-xs font-bold ${selected ? 'text-[#C41E3A]' : 'text-[#2D1215]'}`}>
                {method.label}
              </span>
              <span className={`w-4 h-4 rounded-full border flex items-center justify-center ${selected ? 'border-[#C41E3A] bg-[#C41E3A]' : 'border-[#D4A0A8] bg-white'
                }`}>
                {selected && <Check className="w-2.5 h-2.5 text-white stroke-[3]" />}
              </span>
            </div>
          </button>
        )
      })}
    </div>
  )
}

function CopyablePaymentValue({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false)

  async function copyValue() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value)
      } else {
        const helper = document.createElement('textarea')
        helper.value = value
        helper.style.position = 'fixed'
        helper.style.opacity = '0'
        document.body.appendChild(helper)
        helper.select()
        document.execCommand('copy')
        helper.remove()
      }
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch (error) {
      console.warn('Copy payment value failed:', error)
    }
  }

  return (
    <span className="inline-flex items-center gap-1.5 max-w-[75%]">
      <strong className="text-[#2D1215] font-mono text-xs font-bold truncate" dir="ltr">{value}</strong>
      <button
        type="button"
        onClick={() => void copyValue()}
        className={`shrink-0 inline-flex items-center justify-center w-6 h-6 rounded-lg transition-colors cursor-pointer ${copied ? 'bg-emerald-100 text-emerald-700' : 'bg-white border border-[#F0D4D8] text-[#7A4A50] hover:text-[#C41E3A]'
          }`}
        title={copied ? 'تم النسخ!' : `نسخ ${label}`}
        aria-label={copied ? `تم نسخ ${label}` : `نسخ ${label}`}
      >
        {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
      </button>
    </span>
  )
}

function PaymentDetails({ method }: { method: PaymentMethod }) {
  const isBank = method.type === 'bank' || method.id === 'bank_palestine'
  const isCustom = method.type === 'custom' || method.id === 'other'
  const rows = [
    method.accountName && { label: isBank ? 'اسم صاحب الحساب' : isCustom ? 'المستلم' : 'اسم صاحب المحفظة', value: method.accountName },
    method.accountNumber && { label: isBank ? 'رقم الحساب' : isCustom ? 'رقم التواصل / التحويل' : 'رقم الجوال / المحفظة', value: method.accountNumber, copyable: true },
    method.iban && { label: 'الـ IBAN', value: method.iban, copyable: true },
    method.branch && { label: 'الفرع / البنك', value: method.branch },
    method.paymentLink && { label: 'رابط الدفع المباشر', value: method.paymentLink, link: true },
  ].filter(Boolean) as Array<{ label: string; value: string; link?: boolean; copyable?: boolean }>

  return (
    <div className="mt-3 rounded-2xl border border-[#F0D4D8] bg-white p-3.5 space-y-2.5 shadow-2xs">
      <div className="flex items-center justify-between">
        <p className="text-xs font-bold text-[#C41E3A] m-0">بيانات التحويل — {method.label}</p>
        <span className="text-[10px] text-[#7A4A50]">انقر للنسخ</span>
      </div>
      {rows.length > 0 ? (
        <div className="space-y-2 pt-1 border-t border-[#F0D4D8]">
          {rows.map(row => (
            <div key={row.label} className="flex items-center justify-between gap-3 text-xs bg-[#FFF8F5] p-2 rounded-xl">
              <span className="text-[#7A4A50] font-medium shrink-0">{row.label}:</span>
              {row.link ? (
                <a href={row.value} target="_blank" rel="noopener noreferrer" className="font-bold text-[#C41E3A] underline underline-offset-2 truncate" dir="ltr">{row.value}</a>
              ) : (
                row.copyable ? <CopyablePaymentValue label={row.label} value={row.value} /> : <strong className="text-[#2D1215] text-left font-bold" dir="rtl">{row.value}</strong>
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-amber-800 bg-amber-50 p-2.5 rounded-xl border border-amber-200 m-0">
          لم يتم ضبط بيانات هذه الطريقة بعد. تواصل مع إدارة المتجر قبل إرسال الطلب.
        </p>
      )}
      {method.instructions && (
        <p className="text-[11px] leading-relaxed text-[#7A4A50] m-0 pt-1.5 border-t border-[#F0D4D8] whitespace-pre-line">
          {method.instructions}
        </p>
      )}
    </div>
  )
}

function CitySelect({ id, value, options, onChange, disabled }: {
  id: string
  value: string
  options: string[]
  onChange: (value: string) => void
  disabled?: boolean
}) {
  const uniqueOptions = Array.from(new Set(options.map(option => option.trim()).filter(Boolean)))

  return (
    <SelectMenu
      id={id}
      name="city"
      value={value}
      options={uniqueOptions.map(option => ({ value: option, label: option }))}
      onChange={onChange}
      placeholder="اختر المدينة أو المنطقة"
      disabled={disabled}
      variant="bare"
      className="w-full min-w-0"
      triggerClassName="min-h-[22px] text-xs font-bold text-[#2D1215]"
      ariaLabel="المدينة أو المنطقة"
    />
  )
}

const inputClass = 'w-full border-0 outline-none text-xs sm:text-sm font-semibold text-[#2D1215] bg-transparent placeholder-[#B07080] disabled:opacity-60'

function CheckoutField({ id, label, required, hint, icon, children }: {
  id: string
  label: string
  required?: boolean
  hint?: string
  icon: ReactNode
  children: ReactNode
}) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <label htmlFor={id} className="text-xs font-bold text-[#2D1215] flex items-center gap-1.5 cursor-pointer">
          <span className="text-[#C41E3A]">{icon}</span>
          <span>{label}</span>
          {required && <span className="text-red-500 font-bold">*</span>}
        </label>
        {hint && <span className="text-[10px] text-[#7A4A50]">{hint}</span>}
      </div>
      <div className="flex items-start gap-2 bg-[#FFF8F5] border border-[#F0D4D8] rounded-xl px-3.5 py-2.5 focus-within:border-[#C41E3A] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#C41E3A]/10 transition-all">
        {children}
      </div>
    </div>
  )
}

export type StaffPermission =
  | 'view_analytics'
  | 'manage_orders'
  | 'delete_invoices'
  | 'manage_wallets'
  | 'manage_customers'
  | 'manage_reviews'
  | 'manage_products'
  | 'manage_categories'
  | 'manage_inventory'
  | 'manage_promotions'
  | 'manage_coupons'
  | 'manage_discounts'
  | 'manage_staff'
  | 'view_logs'
  | 'manage_settings'
  | 'settings_general'
  | 'settings_shipping'
  | 'settings_payment'
  | 'settings_communication'
  | 'settings_currencies'
  | 'settings_signature'
  | 'settings_storage'
  | 'manage_backup'

export type StaffPermissionCategory =
  | 'overview'
  | 'sales_finance'
  | 'customers_reviews'
  | 'catalog_inventory'
  | 'marketing'
  | 'team_system'
  | 'settings'

export const STAFF_PERMISSION_GROUPS: { id: StaffPermissionCategory; label: string }[] = [
  { id: 'overview', label: 'الرئيسية والتقارير' },
  { id: 'sales_finance', label: 'المبيعات والمالية' },
  { id: 'customers_reviews', label: 'العملاء والتقييمات' },
  { id: 'catalog_inventory', label: 'الكتالوج والمخزن' },
  { id: 'marketing', label: 'التسويق والعروض' },
  { id: 'team_system', label: 'الفريق والنظام' },
  { id: 'settings', label: 'الإعدادات والأمان' },
]

export interface StaffPermissionMeta {
  id: StaffPermission
  label: string
  description: string
  category: StaffPermissionCategory
}

export const STAFF_PERMISSIONS_LIST: StaffPermissionMeta[] = [
  // 1. الرئيسية والتقارير
  { id: 'view_analytics', label: 'تحليل الزيارات', description: 'الاطلاع على حركة الزوار والأجهزة ومصادر الزيارات وساعات الذروة', category: 'overview' },

  // 2. المبيعات والمالية
  { id: 'manage_orders', label: 'الطلبات والمبيعات', description: 'استعراض وتحديث حالات الطلبات وطباعة الإيصالات والتواصل مع الزبائن', category: 'sales_finance' },
  { id: 'delete_invoices', label: 'حذف الفواتير', description: 'حذف الفواتير الصادرة من أرشيف الفواتير بعد التأكيد', category: 'sales_finance' },
  { id: 'manage_wallets', label: 'المحافظ والتحصيل', description: 'متابعة أرصدة المحافظ البنكية والإلكترونية ومطابقة التحصيلات المالية', category: 'sales_finance' },

  // 3. العملاء والتقييمات
  { id: 'manage_customers', label: 'الزبائن والعملاء', description: 'استعراض قاعدة بيانات العملاء وسجل طلباتهم وتصدير البيانات', category: 'customers_reviews' },
  { id: 'manage_reviews', label: 'آراء الزبائن', description: 'مراجعة تقييمات العملاء وتفعيل ظهورها على المتجر أو إخفاؤها أو حذفها', category: 'customers_reviews' },

  // 4. الكتالوج والمخزن
  { id: 'manage_products', label: 'الهدايا والمنتجات', description: 'إضافة وتعديل وحذف المنتجات والخيارات والأسعار والصور', category: 'catalog_inventory' },
  { id: 'manage_categories', label: 'أقسام الهدايا', description: 'إضافة وتعديل أقسام الهدايا وصورها وترتيب عرضها', category: 'catalog_inventory' },
  { id: 'manage_inventory', label: 'المخزن وتتبع الدفعات', description: 'إدارة دفعات التوريد وحركات المخزون ومراقبة النواقص', category: 'catalog_inventory' },

  // 5. التسويق والعروض
  { id: 'manage_promotions', label: 'العروض الترويجية', description: 'إنشاء وتعديل وإدارة بنرات العروض والحملات الترويجية', category: 'marketing' },
  { id: 'manage_coupons', label: 'كوبونات الخصم', description: 'إنشاء وتعديل وتفعيل كوبونات وأكواد الخصم للعملاء', category: 'marketing' },
  { id: 'manage_discounts', label: 'إدارة الخصومات والعروض', description: 'إدارة خصومات المنتجات والمتغيرات وتفعيلها أو تعطيلها', category: 'marketing' },

  // 6. الفريق والنظام
  { id: 'manage_staff', label: 'فريق العمل والصلاحيات', description: 'إضافة موظفين جدد وتحديد صلاحياتهم وتعديل أو إيقاف حساباتهم', category: 'team_system' },
  { id: 'view_logs', label: 'سجل العمليات والنشاط', description: 'مراقبة كافة العمليات والتعديلات التي تمت من طرف أي مستخدم', category: 'team_system' },

  // 7. الإعدادات والأمان
  { id: 'manage_settings', label: 'إعدادات المتجر', description: 'تعديل بيانات المتجر والتواصل وطرق الدفع والشحن والعملات والتوقيع', category: 'settings' },
  { id: 'settings_general', label: 'الإعدادات العامة', description: 'تعديل اسم المتجر وبياناته وحالة استقبال الطلبات', category: 'settings' },
  { id: 'settings_shipping', label: 'الشحن ومناطق التوصيل', description: 'إدارة الشحن ومناطق التوصيل والاستلام من المعرض', category: 'settings' },
  { id: 'settings_payment', label: 'طرق الدفع والتحصيل', description: 'إدارة طرق الدفع وحسابات التحصيل وتعليماتها', category: 'settings' },
  { id: 'settings_communication', label: 'التواصل والطلبات', description: 'إدارة أرقام التواصل ومسار استقبال الطلبات وروابط التواصل', category: 'settings' },
  { id: 'settings_currencies', label: 'العملات والأسعار', description: 'إدارة العملات وأسعار الصرف المعروضة للزبائن', category: 'settings' },
  { id: 'settings_signature', label: 'التوقيع والاعتماد', description: 'إدارة توقيع الفواتير والاعتماد', category: 'settings' },
  { id: 'settings_storage', label: 'مساحة البيانات والملفات', description: 'قراءة وإدارة ملفات الصور والإيصالات ومساحة التخزين', category: 'settings' },
  { id: 'manage_backup', label: 'النسخ الاحتياطي والاستعادة', description: 'تصدير نسخ احتياطية شاملة للبيانات واستعادتها ومتابعة سجلها', category: 'settings' },
]

export type StaffRole = 'super_admin' | 'sales' | 'inventory' | 'accountant' | 'support' | 'custom'

export interface StaffMember {
  id: string
  authUserId?: string
  name: string
  username: string
  email?: string
  phone?: string
  password?: string
  role: StaffRole
  roleTitle: string
  permissions: StaffPermission[]
  status: 'active' | 'inactive'
  notes?: string
  createdAt: string
  updatedAt?: string
  lastLoginAt?: string
}

export type AuditActionType =
  | 'auth_login'
  | 'auth_logout'
  | 'product_create'
  | 'product_update'
  | 'product_delete'
  | 'category_create'
  | 'category_update'
  | 'category_delete'
  | 'order_status_update'
  | 'order_delete'
  | 'invoice_create'
  | 'invoice_update'
  | 'invoice_delete'
  | 'coupon_create'
  | 'coupon_update'
  | 'coupon_delete'
  | 'promotion_create'
  | 'promotion_update'
  | 'promotion_delete'
  | 'settings_update'
  | 'staff_create'
  | 'staff_update'
  | 'staff_delete'
  | 'staff_status_toggle'
  | 'review_visibility_update'
  | 'review_delete'
  | 'inventory_receive'
  | 'inventory_adjust'
  | 'inventory_batch_delete'
  | 'inventory_transaction_delete'
  | 'subscriber_delete'

export interface AuditLog {
  id: string
  userId?: string
  userEmail: string
  userName: string
  action: AuditActionType
  actionLabel: string
  entity: 'product' | 'order' | 'invoice' | 'category' | 'coupon' | 'promotion' | 'settings' | 'staff' | 'auth' | 'review' | 'inventory' | 'subscriber'
  entityId?: string
  entityName?: string
  details: string
  ipAddress?: string
  createdAt: string
}

export type AdminUser = {
  email: string
  username?: string
  idToken: string
  authUserId?: string
  name?: string
  role?: StaffRole
  roleTitle?: string
  permissions?: StaffPermission[]
  isSuperAdmin?: boolean
}

export type Category = {
  id: string
  name: string
  slug: string
  parentId?: string
  description?: string
  imageUrl?: string
  isVisible: boolean
  order: number
  createdAt?: string
}

export type ProductImage = {
  url: string
  fileId?: string
  alt: string
  order: number
}

export type ProductOption = {
  id: string
  name: string
  values: string[]
}

export type ProductVariant = {
  id: string
  productId: string
  title: string
  sku?: string
  price: number
  salePrice?: number
  discountActive?: boolean
  costPrice?: number
  stockQuantity: number
  lowStockThreshold?: number
  optionsValues: Record<string, string>
  colorHex?: string
  imageUrl?: string
  isAvailable?: boolean
}

export type InventoryBatch = {
  id: string
  productId: string
  productName: string
  variantId?: string
  variantTitle?: string
  batchNumber: string
  quantityReceived: number
  quantityRemaining: number
  unitCost?: number
  supplierName?: string
  notes?: string
  receivedAt: string
  expiryDate?: string
  createdAt: string
}

export type InventoryTransaction = {
  id: string
  productId: string
  productName: string
  variantId?: string
  variantTitle?: string
  orderId?: string
  batchId?: string
  type: 'inward_batch' | 'order_sale' | 'order_cancel' | 'manual_adjustment' | 'return'
  quantityChange: number
  balanceAfter: number
  reason: string
  createdBy?: string
  createdAt: string
}

export type Product = {
  id: string
  name: string
  slug: string
  description: string
  price: number
  categoryId: string
  categoryName: string
  isAvailable: boolean
  isPublished: boolean
  images: ProductImage[]
  badge?: string
  isFeatured?: boolean
  salePrice?: number
  saleStartDate?: string
  saleEndDate?: string
  order?: number
  createdAt?: string
  updatedAt?: string
  hasVariants?: boolean
  options?: ProductOption[]
  variants?: ProductVariant[]
  stockQuantity?: number
  lowStockThreshold?: number
  costPrice?: number
}

export type OrderStatus = 'جديد' | 'قيد التجهيز' | 'تم التواصل' | 'مكتمل' | 'ملغي'
export type ShippingStatus = 'free' | 'standard'
export type DeliveryCity = {
  name: string
  fee: number
}
export type PaymentStatus = 'pending' | 'paid' | 'cancelled'
export type PaymentMethodType = 'wallet' | 'bank' | 'custom'
export type PaymentMethodId = 'jawwalpay' | 'palpay' | 'bank_palestine' | 'other' | (string & {})

export type PaymentMethodDetails = {
  accountName: string
  accountNumber: string
  iban: string
  branch: string
  instructions: string
  paymentLink: string
}

export type PaymentMethod = PaymentMethodDetails & {
  id: PaymentMethodId
  label: string
  enabled: boolean
  type?: PaymentMethodType
  /** Legacy field kept for settings saved by older versions. */
  details: string
}

export type PackagingVariant = {
  id: string
  name: string
  colorHex?: string
}

export type PackagingOption = {
  id: string
  name: string
  description?: string
  price: number
  isEnabled: boolean
  order: number
  variants: PackagingVariant[]
}

export type SelectedPackaging = {
  id: string
  name: string
  price: number
  variantId?: string
  variantName?: string
  colorHex?: string
}

/** Snapshot of packaging selected once for the whole order. */
export type OrderPackagingSelection = SelectedPackaging

export type OrderItem = {
  productId: string
  productName: string
  price: number
  quantity?: number
  image: string
  variantId?: string
  variantTitle?: string
  variantSku?: string
  optionsValues?: Record<string, string>
  packagingId?: string
  packagingName?: string
  packagingVariant?: string
  packagingPrice?: number
  packagingColorHex?: string
}

export type Order = {
  id: string
  customer: string
  phone?: string
  altPhone?: string
  email?: string
  governorate?: string
  city?: string
  address?: string
  deliveryNotes?: string
  fulfillmentMethod?: 'delivery' | 'pickup'
  pickupAt?: string
  notes?: string
  items: OrderItem[]
  orderPackaging?: OrderPackagingSelection
  total: number
  itemsCount: number
  displayCurrency?: CurrencyCode
  displayRate?: number
  displayTotal?: number
  shippingStatus?: ShippingStatus
  shippingThreshold?: number
  shippingFee?: number
  shippingFeeIncluded?: boolean
  paymentStatus?: PaymentStatus
  requestedPaymentMethod?: PaymentMethodId
  paymentMethod?: PaymentMethodId
  paymentMethodLabel?: string
  paymentDetails?: PaymentMethodDetails
  paymentReference?: string
  paymentReceiptUrl?: string
  paymentConfirmedAt?: string
  couponCode?: string
  discountAmount?: number
  status: OrderStatus
  createdAt: string
  updatedAt?: string
}

export type CouponType = 'percentage' | 'fixed'

export type Coupon = {
  id: string
  code: string
  type: CouponType
  value: number
  startDate: string
  endDate: string
  usageLimit?: number
  usedCount: number
  isActive: boolean
}

export type Promotion = {
  id: string
  title: string
  description?: string
  imageUrl: string
  mediaType?: 'image' | 'video'
  mediaDuration?: number
  mediaWidth?: number
  mediaHeight?: number
  targetLink?: string
  startDate: string
  endDate: string
  isActive: boolean
}

export type InvoiceType = 'sale' | 'purchase'

export type InvoiceItem = {
  id: string
  productId?: string
  name: string
  price: number
  quantity: number
  /** Discount amount in ILS applied to the whole line. */
  discount: number
}

export type InvoiceSignature = {
  /** Handwritten signature exported from the signature pad (PNG data URL). */
  drawing?: string
  /** Uploaded signature or stamp image (data URL). */
  image?: string
}

export type Invoice = {
  id: string
  invoiceNumber: string
  type: InvoiceType
  /** Original order id when this invoice was issued from an order. */
  orderId?: string
  customerName: string
  customerPhone: string
  customerAltPhone?: string
  deliveryAddress: string
  items: InvoiceItem[]
  /** Extra discount amount in ILS applied to the whole invoice. */
  extraDiscount: number
  notes?: string
  signature?: InvoiceSignature
  paymentMethod?: string
  paymentMethodLabel?: string
  createdAt: string
  updatedAt?: string
}

export type InvoiceDraft = Omit<Invoice, 'id'>

export type CartItem = Product & {
  quantity: number
  selectedVariant?: ProductVariant
  selectedPackaging?: SelectedPackaging
  cartKey?: string
}

export type ToastType = 'success' | 'error' | 'warning' | 'info'

export type Toast = {
  id: string
  message: string
  type: ToastType
}

export type OrderRouting = 'dashboard' | 'whatsapp'

export type CurrencyCode = 'ILS' | 'USD' | 'EUR'

export type SocialLinks = {
  instagram: string
  facebook: string
  tiktok: string
}

export type BusinessDayKey = 'sat' | 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri'

export type BusinessDayHours = {
  dayKey: BusinessDayKey
  label: string
  isOpen: boolean
  openTime: string
  closeTime: string
}

export const DEFAULT_BUSINESS_HOURS: BusinessDayHours[] = [
  { dayKey: 'sat', label: 'السبت', isOpen: true, openTime: '09:00', closeTime: '21:00' },
  { dayKey: 'sun', label: 'الأحد', isOpen: true, openTime: '09:00', closeTime: '21:00' },
  { dayKey: 'mon', label: 'الإثنين', isOpen: true, openTime: '09:00', closeTime: '21:00' },
  { dayKey: 'tue', label: 'الثلاثاء', isOpen: true, openTime: '09:00', closeTime: '21:00' },
  { dayKey: 'wed', label: 'الأربعاء', isOpen: true, openTime: '09:00', closeTime: '21:00' },
  { dayKey: 'thu', label: 'الخميس', isOpen: true, openTime: '09:00', closeTime: '21:00' },
  { dayKey: 'fri', label: 'الجمعة', isOpen: false, openTime: '14:00', closeTime: '21:00' },
]

export type SiteSettings = {
  storeName: string
  whatsappNumber: string
  phone: string
  email: string
  address: string
  orderRouting: OrderRouting
  /** When false, automatic free shipping is suspended without losing the saved threshold. */
  freeShippingEnabled?: boolean
  freeShippingThreshold: number
  deliveryCities: DeliveryCity[]
  deliveryFeeEnabled?: boolean
  deliveryFeeAddToInvoice?: boolean
  deliveryFeeOnCashOnDelivery?: boolean
  pickupEnabled?: boolean
  paymentMethods: PaymentMethod[]
  ordersEnabled: boolean
  usdRate: number
  eurRate: number
  socialLinks: SocialLinks
  /** Default invoice signature (handwritten and/or uploaded) shared across devices. */
  invoiceSignature?: InvoiceSignature
  /** Global ordering of products by ID */
  productOrder?: string[]
  /** Mobile external notifications via Telegram Bot */
  telegramBotToken?: string
  telegramChatId?: string
  telegramNotificationsEnabled?: boolean
  /** Dynamic gift packaging options managed from the admin panel (no stock tracking). */
  packagingOptions?: PackagingOption[]
  /** Separate packaging catalog applied once to the complete order. */
  orderPackagingOptions?: PackagingOption[]
  /** Daily store opening/closing schedule shown to customers. */
  businessHours?: BusinessDayHours[]
  /** Number of days a newly created category shows a NEW badge (0 disables it). */
  newCategoryDays?: number
  /** Number of days a newly created product shows a NEW badge & appears in New Arrivals (0 disables it). */
  newProductDays?: number
  /** Enable seasonal Happy New Year 2027 theme (greeting bar + subtle hero sparkles/snow). */
  newYearThemeEnabled?: boolean
  /** Custom greeting text shown next to "Happy New Year 2027" in the top bar. */
  newYearBannerText?: string
  /** One announcement per line, displayed in the storefront ticker above the navbar. */
  announcementMessages?: string
  adminAlertPhone?: string
}

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  storeName: 'البورنو للهدايا والتغليف',
  whatsappNumber: '',
  phone: '',
  email: 'info@alborno-gifts.ps',
  address: 'فلسطين — توصيل لكافة المناطق',
  orderRouting: 'dashboard',
  freeShippingEnabled: true,
  freeShippingThreshold: 350,
  deliveryCities: [
    { name: 'غزة', fee: 0 }, { name: 'النصر', fee: 0 }, { name: 'الرمال', fee: 0 }, { name: 'التجمع', fee: 0 },
    { name: 'دير البلح', fee: 0 }, { name: 'خان يونس', fee: 0 }, { name: 'رفح', fee: 0 }, { name: 'شمال غزة', fee: 0 },
  ],
  deliveryFeeEnabled: false,
  deliveryFeeAddToInvoice: true,
  deliveryFeeOnCashOnDelivery: true,
  pickupEnabled: true,
  paymentMethods: [
    { id: 'jawwalpay', label: 'جوال باي (Jawwal Pay)', enabled: true, type: 'wallet', accountName: '', accountNumber: '', iban: '', branch: '', instructions: '', paymentLink: '', details: '' },
    { id: 'palpay', label: 'بال باي (PalPay)', enabled: true, type: 'wallet', accountName: '', accountNumber: '', iban: '', branch: '', instructions: '', paymentLink: '', details: '' },
    { id: 'bank_palestine', label: 'بنك فلسطين (Bank of Palestine)', enabled: true, type: 'bank', accountName: '', accountNumber: '', iban: '', branch: '', instructions: '', paymentLink: '', details: '' },
    { id: 'other', label: 'طريقة دفع مخصصة / كاش', enabled: false, type: 'custom', accountName: '', accountNumber: '', iban: '', branch: '', instructions: '', paymentLink: '', details: '' },
  ],
  ordersEnabled: true,
  usdRate: 3.65,
  eurRate: 3.95,
  productOrder: [],
  announcementMessages: '',
  packagingOptions: [],
  orderPackagingOptions: [],
  businessHours: DEFAULT_BUSINESS_HOURS,
  newCategoryDays: 14,
  newProductDays: 7,
  newYearThemeEnabled: false,
  newYearBannerText: 'كل عام وأنتم بخير',
  telegramBotToken: '',
  telegramChatId: '',
  telegramNotificationsEnabled: false,
  adminAlertPhone: '',
  socialLinks: {
    instagram: '',
    facebook: '',
    tiktok: '',
  },
}

export type NewsletterSubscriber = {
  id: string
  /** Friend's name — for subscriptions made through the WhatsApp list. */
  name?: string
  /** WhatsApp number, stored as international digits (e.g. 970599123456). */
  phone?: string
  /** Legacy field kept for older subscriptions created before the WhatsApp list. */
  email?: string
  createdAt: string
  source?: string
  status?: 'active' | 'unsubscribed'
}

export type CustomerReview = {
  id: string
  customerName: string
  city?: string
  rating: number
  comment: string
  orderId?: string
  isVisible: boolean
  createdAt: string
}

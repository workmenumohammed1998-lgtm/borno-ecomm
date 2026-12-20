import { useState, useMemo, type ChangeEvent, type FormEvent } from 'react'
import CustomDatePicker from '../ui/CustomDatePicker'
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  Image as ImageIcon,
  X,
  Sparkles,
  Upload,
  Link as LinkIcon,
  AlertCircle,
  Eye,
  EyeOff,
  CheckCircle2,
  Package,
  ArrowUp,
  ArrowDown,
  Layers,
  ChevronDown,
  ChevronUp,
  Folder,
  Boxes,
  Palette,
  Sliders,
  Check,
  Tag,
} from 'lucide-react'
import type { Product, Category, AdminUser, ProductOption, ProductVariant } from '../../types'
import { uploadProductImage } from '../../dataService'
import Modal from '../ui/Modal'
import SelectMenu from '../ui/SelectMenu'
import AdminImageInfo from './AdminImageInfo'
import AdminLoadingState from './AdminLoadingState'

interface Props {
  products: Product[]
  loading?: boolean
  categories: Category[]
  user: AdminUser
  onAdd: (p: Product) => Promise<void>
  onDelete: (id: string) => Promise<void>
  onUpdate: (p: Product) => Promise<void>
  onReorder?: (reorderedProducts: Product[]) => Promise<void> | void
  notify: (msg: string, type?: 'success' | 'error') => void
}

const EMPTY_FORM = {
  name: '',
  description: '',
  price: '',
  salePrice: '',
  saleStartDate: '',
  saleEndDate: '',
  parentCategoryId: '',
  categoryId: '',
  isAvailable: true,
  isPublished: true,
  isFeatured: false,
  badge: '',
}

export default function AdminProducts({
  products, loading = false,
  categories,
  user,
  onAdd,
  onDelete,
  onUpdate,
  onReorder,
  notify,
}: Props) {
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Product | null>(null)
  const [draft, setDraft] = useState(EMPTY_FORM)
  const [savedImageUrls, setSavedImageUrls] = useState<string[]>([])
  const [pendingImages, setPendingImages] = useState<{ file: File; preview: string }[]>([])
  const [imageUrlInput, setImageUrlInput] = useState('')
  const [uploading, setUploading] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [imageDeleteTarget, setImageDeleteTarget] = useState<{ kind: 'saved' | 'pending'; index: number } | null>(null)
  const [search, setSearch] = useState('')
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('all')
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({})

  // Variant & Inventory states
  const [hasVariants, setHasVariants] = useState(false)
  const [options, setOptions] = useState<ProductOption[]>([])
  const [variants, setVariants] = useState<ProductVariant[]>([])
  const [stockQuantity, setStockQuantity] = useState('0')
  const [lowStockThreshold, setLowStockThreshold] = useState('3')
  const [costPrice, setCostPrice] = useState('0')
  const [bulkVariantPrice, setBulkVariantPrice] = useState('')
  const [newOptionName, setNewOptionName] = useState('')
  const [newOptionValue, setNewOptionValue] = useState('')
  const [activeOptionId, setActiveOptionId] = useState<string>('')

  function openNewForm(defaultCategoryId?: string) {
    setEditing(null)
    const defaultCategory = categories.find(category => category.id === defaultCategoryId)
    const fallbackCategory = categories.find(category => !category.parentId) ?? categories[0]
    setDraft({
      ...EMPTY_FORM,
      parentCategoryId: defaultCategory?.parentId ?? defaultCategory?.id ?? fallbackCategory?.id ?? '',
      categoryId: defaultCategory?.id ?? fallbackCategory?.id ?? '',
    })
    setSavedImageUrls([])
    setPendingImages([])
    setImageUrlInput('')
    setImageDeleteTarget(null)
    setHasVariants(false)
    setOptions([])
    setVariants([])
    setStockQuantity('0')
    setLowStockThreshold('3')
    setCostPrice('0')
    setBulkVariantPrice('')
    setNewOptionName('')
    setNewOptionValue('')
    setShowForm(true)
  }

  function openEditForm(p: Product) {
    setEditing(p)
    const productCategory = categories.find(category => category.id === p.categoryId)
    setDraft({
      name: p.name,
      description: p.description,
      price: String(p.price),
      salePrice: p.salePrice ? String(p.salePrice) : '',
      saleStartDate: p.saleStartDate ?? '',
      saleEndDate: p.saleEndDate ?? '',
      parentCategoryId: productCategory?.parentId ?? productCategory?.id ?? '',
      categoryId: p.categoryId,
      isAvailable: p.isAvailable,
      isPublished: p.isPublished,
      isFeatured: Boolean(p.isFeatured),
      badge: p.badge ?? '',
    })
    setSavedImageUrls([...p.images].sort((a, b) => a.order - b.order).map(i => i.url))
    setPendingImages([])
    setImageUrlInput('')
    setImageDeleteTarget(null)
    setHasVariants(Boolean(p.hasVariants && p.variants && p.variants.length > 0))
    setOptions(p.options ? JSON.parse(JSON.stringify(p.options)) : [])
    setVariants(p.variants ? JSON.parse(JSON.stringify(p.variants)) : [])
    setStockQuantity(String(p.stockQuantity ?? 10))
    setLowStockThreshold(String(p.lowStockThreshold ?? 3))
    setCostPrice(String(p.costPrice ?? 0))
    setBulkVariantPrice('')
    setNewOptionName('')
    setNewOptionValue('')
    setShowForm(true)
  }

  function handleCloseForm() {
    if (uploading) return
    setShowForm(false)
    setEditing(null)
    setSavedImageUrls([])
    setPendingImages([])
    setImageUrlInput('')
    setImageDeleteTarget(null)
    setHasVariants(false)
    setOptions([])
    setVariants([])
  }

  function addOption(name: string) {
    const trimmed = name.trim()
    if (!trimmed) return
    if (options.some(o => o.name === trimmed)) {
      notify('الخاصية موجودة بالفعل.', 'error')
      return
    }
    const newOpt: ProductOption = {
      id: `opt-${Date.now()}`,
      name: trimmed,
      values: [],
    }
    setOptions(current => [...current, newOpt])
    setActiveOptionId(newOpt.id)
    setNewOptionName('')
  }

  function removeOption(optId: string) {
    setOptions(current => current.filter(o => o.id !== optId))
  }

  function addOptionValue(optId: string, value: string) {
    const trimmed = value.trim()
    if (!trimmed) return
    setOptions(current => current.map(o => {
      if (o.id !== optId) return o
      if (o.values.includes(trimmed)) return o
      return { ...o, values: [...o.values, trimmed] }
    }))
    setNewOptionValue('')
  }

  function removeOptionValue(optId: string, valToRemove: string) {
    setOptions(current => current.map(o => {
      if (o.id !== optId) return o
      return { ...o, values: o.values.filter(v => v !== valToRemove) }
    }))
  }

  function handleGenerateCombinations() {
    const activeOptions = options.filter(o => o.name.trim() && o.values.length > 0)
    if (activeOptions.length === 0) {
      notify('يرجى إضافة خاصية واحدة على الأقل ولها قيم محددة (مثل الحجم أو اللون) قبل التوليد.', 'error')
      return
    }

    const helper = (idx: number, currentMap: Record<string, string>, currentTitles: string[]): Array<{ title: string; map: Record<string, string> }> => {
      if (idx === activeOptions.length) {
        return [{ title: currentTitles.join(' / '), map: { ...currentMap } }]
      }
      const opt = activeOptions[idx]
      let res: Array<{ title: string; map: Record<string, string> }> = []
      for (const val of opt.values) {
        res = res.concat(helper(idx + 1, { ...currentMap, [opt.name]: val }, [...currentTitles, val]))
      }
      return res
    }

    const combos = helper(0, {}, [])
    const basePrice = Number(draft.price) || 0
    const baseSale = draft.salePrice ? Number(draft.salePrice) : undefined
    const baseCost = Number(costPrice) || 0

    const newVariants: ProductVariant[] = combos.map(combo => {
      const existing = variants.find(v => v.title === combo.title)
      if (existing) return existing
      return {
        id: `var-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        productId: editing?.id || '',
        title: combo.title,
        price: basePrice,
        salePrice: baseSale,
        costPrice: baseCost,
        // New variants must be received through Inventory; do not invent stock.
        stockQuantity: 0,
        lowStockThreshold: 3,
        optionsValues: combo.map,
        sku: `${(draft.name.trim() || 'PROD').slice(0, 3).toUpperCase()}-${combo.title.replace(/[\s/]+/g, '-').toUpperCase()}`,
        isAvailable: false,
      }
    })

    setVariants(newVariants)
    notify(`تم توليد ${newVariants.length} متغير بنجاح.`, 'success')
  }

  function updateVariantField(varId: string, field: keyof ProductVariant, value: any) {
    setVariants(current => current.map(v => v.id === varId ? { ...v, [field]: value } : v))
  }

  function applyBulkVariantPrice() {
    const price = Number(bulkVariantPrice)
    if (!Number.isFinite(price) || price <= 0 || variants.length === 0) return
    setVariants(current => current.map(variant => ({ ...variant, price })))
    notify(`تم تطبيق سعر ${price} شيكل على جميع المتغيرات ✓`, 'success')
  }

  function removeVariant(varId: string) {
    setVariants(current => current.filter(v => v.id !== varId))
  }

  function handleImageChange(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? [])
    const valid = files.filter(f => f.type.startsWith('image/') && f.size <= 8 * 1024 * 1024)
    if (valid.length !== files.length) {
      notify('يرجى اختيار ملفات صور فقط، وحجم كل صورة أقل من 8 ميغابايت.', 'error')
    }
    setPendingImages(current => [
      ...current,
      ...valid.map(file => ({ file, preview: URL.createObjectURL(file) })),
    ])
    e.target.value = ''
  }

  function addImageUrl() {
    const url = imageUrlInput.trim()
    if (!url) return
    try { new URL(url) } catch {
      notify('الرجاء إدخال رابط صورة صالح يبدأ بـ https://', 'error')
      return
    }
    setSavedImageUrls(current => [...current, url])
    setImageUrlInput('')
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (uploading) return
    if (!draft.name.trim() || !draft.categoryId || (!hasVariants && !draft.price)) {
      notify('يرجى ملء الحقول الأساسية (الاسم، القسم، وسعر البيع للصنف المفرد).', 'error')
      return
    }
    if (hasVariants && (variants.length === 0 || variants.some(variant => !Number.isFinite(Number(variant.price)) || Number(variant.price) <= 0))) {
      notify('أضف متغيرًا واحدًا على الأقل وحدد سعر البيع لكل متغير.', 'error')
      return
    }
    const basePriceNumber = Number(draft.price)
    const salePriceNumber = draft.salePrice ? Number(draft.salePrice) : 0
    if (salePriceNumber > 0) {
      if (!Number.isFinite(salePriceNumber) || salePriceNumber >= basePriceNumber) {
        notify('يجب أن يكون سعر التخفيض أقل من السعر الأساسي.', 'error')
        return
      }
      if (!draft.saleStartDate || !draft.saleEndDate) {
        notify('يرجى تحديد تاريخ بداية ونهاية التخفيض.', 'error')
        return
      }
      const saleStart = new Date(draft.saleStartDate)
      const saleEnd = new Date(draft.saleEndDate)
      if (Number.isNaN(saleStart.getTime()) || Number.isNaN(saleEnd.getTime()) || saleEnd < saleStart) {
        notify('تاريخ نهاية التخفيض يجب أن يكون بعد تاريخ البداية.', 'error')
        return
      }
    }
    if (pendingImages.length > 0 && !user?.idToken) {
      notify('يتطلب رفع الصور تسجيل الدخول كمسؤول — يرجى إعادة تسجيل الدخول.', 'error')
      return
    }

    const cat = categories.find(c => c.id === draft.categoryId)
    setUploading(true)
    try {
      let uploadedUrls: string[] = []
      if (pendingImages.length > 0) {
        try {
          uploadedUrls = await Promise.all(
            pendingImages.map(img => uploadProductImage(img.file, user.idToken))
          )
          setSavedImageUrls(current => [...current, ...uploadedUrls])
          setPendingImages([])
          notify(`تم رفع ${uploadedUrls.length} ${uploadedUrls.length === 1 ? 'صورة' : 'صور'} الصنف بنجاح ✓`)
        } catch (uploadError) {
          console.error('Product image upload error:', uploadError)
          const message = uploadError instanceof Error ? uploadError.message : 'فشل رفع إحدى الصور'
          notify(`تعذر حفظ المنتج: ${message}`, 'error')
          return
        }
      }

      const images = [...savedImageUrls, ...uploadedUrls].map((url, order) => ({
        url, fileId: '', alt: draft.name, order,
      }))
      const activeImageUrlSet = new Set(images.map(img => img.url))

      const blobToUrlMap = new Map<string, string>()
      pendingImages.forEach((img, idx) => {
        if (uploadedUrls[idx]) blobToUrlMap.set(img.preview, uploadedUrls[idx])
      })

      const finalVariants = variants.map(v => {
        const resolvedUrl = v.imageUrl ? (blobToUrlMap.get(v.imageUrl) || v.imageUrl) : undefined
        return {
          ...v,
          imageUrl: resolvedUrl && activeImageUrlSet.has(resolvedUrl) ? resolvedUrl : undefined,
        }
      })

      const totalStock = hasVariants && finalVariants.length > 0
        ? finalVariants.reduce((sum, v) => sum + (Number(v.stockQuantity) || 0), 0)
        : (Number(stockQuantity) || 0)
      const variantPrices = finalVariants.map(v => Number(v.price)).filter(price => Number.isFinite(price) && price > 0)
      const catalogPrice = hasVariants && variantPrices.length > 0
        ? Math.min(...variantPrices)
        : Number(draft.price)

      try {
        if (editing) {
          await onUpdate({
            ...editing,
            name: draft.name.trim(),
            description: draft.description.trim(),
            price: catalogPrice,
            salePrice: hasVariants ? undefined : (draft.salePrice ? Number(draft.salePrice) : undefined),
            saleStartDate: hasVariants ? undefined : (draft.saleStartDate || undefined),
            saleEndDate: hasVariants ? undefined : (draft.saleEndDate || undefined),
            categoryId: draft.categoryId,
            categoryName: cat?.name ?? '',
            isAvailable: draft.isAvailable,
            isPublished: draft.isPublished,
            isFeatured: draft.isFeatured,
            badge: draft.badge.trim() || undefined,
            images: images.length > 0 ? images : editing.images,
            hasVariants,
            options: hasVariants ? options : [],
            variants: hasVariants ? finalVariants : [],
            stockQuantity: totalStock,
            lowStockThreshold: Number(lowStockThreshold) || 3,
            costPrice: Number(costPrice) || 0,
            updatedAt: new Date().toISOString(),
          })
        } else {
          await onAdd({
            id: `prod-${Date.now()}`,
            name: draft.name.trim(),
            slug: draft.name.trim().toLowerCase().replace(/\s+/g, '-'),
            description: draft.description.trim(),
            price: catalogPrice,
            salePrice: hasVariants ? undefined : (draft.salePrice ? Number(draft.salePrice) : undefined),
            saleStartDate: hasVariants ? undefined : (draft.saleStartDate || undefined),
            saleEndDate: hasVariants ? undefined : (draft.saleEndDate || undefined),
            categoryId: draft.categoryId,
            categoryName: cat?.name ?? '',
            isAvailable: draft.isAvailable,
            isPublished: draft.isPublished,
            isFeatured: draft.isFeatured,
            badge: draft.badge.trim() || undefined,
            images: images.length > 0 ? images : [],
            hasVariants,
            options: hasVariants ? options : [],
            variants: hasVariants ? finalVariants : [],
            stockQuantity: totalStock,
            lowStockThreshold: Number(lowStockThreshold) || 3,
            costPrice: Number(costPrice) || 0,
            createdAt: new Date().toISOString(),
          })
        }
      } catch (saveError) {
        console.error('Product save error:', saveError)
        return
      }

      setShowForm(false)
      setEditing(null)
      setSavedImageUrls([])
      setPendingImages([])
      setImageUrlInput('')
    } finally {
      setUploading(false)
    }
  }

  function confirmImageDelete() {
    if (!imageDeleteTarget) return
    const removedUrl =
      imageDeleteTarget.kind === 'saved'
        ? savedImageUrls[imageDeleteTarget.index]
        : pendingImages[imageDeleteTarget.index]?.preview

    if (imageDeleteTarget.kind === 'saved') {
      setSavedImageUrls(urls => urls.filter((_, i) => i !== imageDeleteTarget.index))
    } else {
      setPendingImages(imgs => imgs.filter((_, i) => i !== imageDeleteTarget.index))
    }

    if (removedUrl) {
      setVariants(prev =>
        prev.map(v => (v.imageUrl === removedUrl ? { ...v, imageUrl: undefined } : v)),
      )
    }
    setImageDeleteTarget(null)
  }

  async function confirmDelete() {
    if (!deleteId || isDeleting) return
    setIsDeleting(true)
    try {
      await onDelete(deleteId)
      setDeleteId(null)
    } catch {
      // Parent shows the database error and keeps the product unchanged.
    } finally {
      setIsDeleting(false)
    }
  }

  // Reorder products within their category
  function handleMoveProduct(productId: string, direction: 'up' | 'down') {
    const currentProduct = products.find(p => p.id === productId)
    if (!currentProduct) return

    const catId = currentProduct.categoryId || '__uncategorized__'

    // Full category product list in current order
    const catProducts = products.filter(p => (p.categoryId || '__uncategorized__') === catId)
    const currIdx = catProducts.findIndex(p => p.id === productId)
    if (currIdx === -1) return

    const targetIdx = direction === 'up' ? currIdx - 1 : currIdx + 1
    if (targetIdx < 0 || targetIdx >= catProducts.length) return

    // Swap items in category
    const nextCatProducts = [...catProducts]
    const temp = nextCatProducts[currIdx]
    nextCatProducts[currIdx] = nextCatProducts[targetIdx]
    nextCatProducts[targetIdx] = temp

    // Rebuild full array preserving other categories
    let pointer = 0
    const updatedProducts = products.map(item => {
      if ((item.categoryId || '__uncategorized__') === catId) {
        return nextCatProducts[pointer++]
      }
      return item
    })

    onReorder?.(updatedProducts)
  }

  function toggleCategoryCollapse(catId: string) {
    setCollapsedCategories(prev => ({
      ...prev,
      [catId]: !prev[catId]
    }))
  }

  const sortedCategories = useMemo(() => {
    return [...categories].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  }, [categories])

  const groups = useMemo(() => {
    const list: {
      category: { id: string; name: string; imageUrl?: string; isVisible?: boolean; order?: number; parentId?: string }
      isUncategorized?: boolean
      products: Product[]
      totalCount: number
    }[] = []

    const query = search.trim().toLowerCase()

    // 1. Regular categories in their defined sort order
    sortedCategories.forEach(cat => {
      const catProducts = products.filter(p => p.categoryId === cat.id)
      const matchingProducts = query
        ? catProducts.filter(p =>
            p.name.toLowerCase().includes(query) ||
            (p.badge && p.badge.toLowerCase().includes(query)) ||
            p.categoryName.toLowerCase().includes(query)
          )
        : catProducts

      list.push({
        category: cat,
        products: matchingProducts,
        totalCount: catProducts.length,
      })
    })

    // 2. Uncategorized products if any exist
    const uncategorized = products.filter(
      p => !p.categoryId || !categories.some(c => c.id === p.categoryId)
    )
    if (uncategorized.length > 0) {
      const matchingUncategorized = query
        ? uncategorized.filter(p =>
            p.name.toLowerCase().includes(query) ||
            (p.badge && p.badge.toLowerCase().includes(query))
          )
        : uncategorized

      list.push({
        category: {
          id: '__uncategorized__',
          name: 'أصناف عامة (غير مصنفة)',
          isVisible: true,
          order: 99999,
        },
        isUncategorized: true,
        products: matchingUncategorized,
        totalCount: uncategorized.length,
      })
    }

    return list
  }, [categories, products, sortedCategories, search])

  const visibleGroups = useMemo(() => {
    let filtered = groups
    if (selectedCategoryFilter !== 'all') {
      filtered = filtered.filter(g => g.category.id === selectedCategoryFilter)
    }
    // When searching, hide categories that have 0 matching products
    if (search.trim()) {
      filtered = filtered.filter(g => g.products.length > 0)
    }
    return filtered
  }, [groups, selectedCategoryFilter, search])

  const totalFilteredProducts = useMemo(() => {
    return visibleGroups.reduce((acc, g) => acc + g.products.length, 0)
  }, [visibleGroups])

  const imageDeletePreview = imageDeleteTarget
    ? imageDeleteTarget.kind === 'saved'
      ? savedImageUrls[imageDeleteTarget.index]
      : pendingImages[imageDeleteTarget.index]?.preview
    : null

  if (loading) return <AdminLoadingState label="المنتجات" />

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in">

      {/* ── Page Header ── */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#F0D4D8] p-5 sm:p-8 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="eyebrow mb-1">
              <Sparkles className="w-3.5 h-3.5 text-[#C41E3A]" />
              <span>كتالوج المعروضات</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-normal text-[#2D1215] m-0" style={{ fontFamily: 'Cairo, sans-serif' }}>
              إدارة المنتجات والأصناف
            </h1>
            <p className="text-xs text-[#7A4A50] m-0 mt-1">
              عرض الأصناف مرتبة حسب القسم الخاص بها، مع إمكانية إعادة الترتيب بالأسهم (لأعلى ولأسفل).
            </p>
          </div>
          <button
            onClick={() => openNewForm()}
            className="w-full sm:w-auto rounded-full bg-[#C41E3A] hover:bg-[#A01729] text-white text-sm font-bold px-6 py-3 flex items-center justify-center gap-2 shadow-xs hover:shadow-md transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة منتج جديد</span>
          </button>
        </div>
      </div>

      {/* ── Category Quick Filter Bar ── */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin">
        <button
          type="button"
          onClick={() => setSelectedCategoryFilter('all')}
          className={`shrink-0 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
            selectedCategoryFilter === 'all'
              ? 'bg-[#C41E3A] text-white shadow-sm shadow-[#2563EB]/25'
              : 'bg-white text-[#7A4A50] border border-[#F0D4D8] hover:text-[#2D1215] hover:border-[#C41E3A]'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>جميع الأقسام</span>
          <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${
            selectedCategoryFilter === 'all' ? 'bg-white/20 text-white' : 'bg-[#FFF8F5] text-[#B07080]'
          }`}>
            {products.length}
          </span>
        </button>

        {sortedCategories.map(cat => {
          const count = products.filter(p => p.categoryId === cat.id).length
          const isSelected = selectedCategoryFilter === cat.id
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategoryFilter(cat.id)}
              className={`shrink-0 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                isSelected
                  ? 'bg-[#C41E3A] text-white shadow-sm shadow-[#2563EB]/25'
                  : 'bg-white text-[#7A4A50] border border-[#F0D4D8] hover:text-[#2D1215] hover:border-[#C41E3A]'
              }`}
            >
              <Folder className="w-3.5 h-3.5" />
              <span>{cat.name}</span>
              <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                isSelected ? 'bg-white/20 text-white' : 'bg-[#FFF8F5] text-[#B07080]'
              }`}>
                {count}
              </span>
            </button>
          )
        })}
      </div>

      {/* ── Search Bar & Reorder Hint ── */}
      <div className="space-y-2">
        <div className="bg-white rounded-2xl border border-[#F0D4D8] px-4 py-3 flex items-center gap-3 shadow-xs">
          <Search className="w-4 h-4 text-[#C41E3A] shrink-0" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="ابحث عن صنف بالاسم أو الشارة أو القسم..."
            className="border-0 outline-none text-sm text-[#2D1215] placeholder-[#64748B] flex-1 bg-transparent"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="text-[#B07080] hover:text-[#2D1215] transition-colors cursor-pointer"
              title="مسح البحث"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        {search.trim() && (
          <div className="bg-[#FFF8F5] border border-[#F0D4D8] rounded-xl px-4 py-2 text-xs text-[#7A4A50] flex items-center gap-2">
            <span className="text-[#C41E3A] font-bold">ملاحظة:</span>
            <span>الترتيب بالأسهم يكون نشطاً عند عرض القائمة الكاملة؛ قم بمسح خانة البحث لإعادة ترتيب الأصناف.</span>
          </div>
        )}
      </div>

      {/* ── Grouped Categories & Products ── */}
      {visibleGroups.length === 0 || totalFilteredProducts === 0 ? (
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#F0D4D8] p-12 text-center shadow-xs">
          <div className="w-14 h-14 rounded-2xl bg-[#FFF8F5] text-[#C41E3A] flex items-center justify-center mx-auto mb-3">
            <Package className="w-6 h-6 stroke-[1.5]" />
          </div>
          <h4 className="font-serif text-lg text-[#2D1215] m-0 mb-1">لا توجد أصناف مطابقة</h4>
          <p className="text-xs text-[#7A4A50] m-0">
            {search ? 'لم يتطابق أي صنف مع كلمة البحث.' : 'لم تتم إضافة أصناف بعد.'}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {visibleGroups.map(group => {
            const isCollapsed = !!collapsedCategories[group.category.id]
            const isSearching = !!search.trim()

            return (
              <div
                key={group.category.id}
                className="bg-white rounded-2xl sm:rounded-3xl border border-[#F0D4D8] overflow-hidden shadow-xs"
              >
                {/* ── Category Header ── */}
                <div className="bg-[#FFF8F5] px-5 py-4 sm:px-6 sm:py-4.5 border-b border-[#F0D4D8] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {group.category.imageUrl ? (
                      <img
                        src={group.category.imageUrl}
                        alt=""
                        className="w-9 h-9 rounded-xl object-cover border border-[#F0D4D8] shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-xl bg-white border border-[#F0D4D8] flex items-center justify-center text-[#C41E3A] shrink-0">
                        {group.isUncategorized ? <Package className="w-4 h-4" /> : <Folder className="w-4 h-4" />}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h2 className="font-bold text-sm sm:text-base text-[#2D1215] m-0 leading-snug break-words">
                          {group.category.name}
                        </h2>
                        {group.category.parentId && (
                          <span className="rounded-full bg-[#FFF0F3] text-[#C41E3A] border border-[#F0D4D8] px-2 py-0.5 text-[10px] font-bold shrink-0">
                            فرعي من: {categories.find(category => category.id === group.category.parentId)?.name ?? 'قسم رئيسي'}
                          </span>
                        )}
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#06B6D4]/15 text-[#C41E3A] border border-[#06B6D4]/30 shrink-0">
                          {group.products.length} {group.products.length === 1 ? 'صنف' : group.products.length === 2 ? 'صنفان' : 'أصناف'}
                        </span>
                      </div>
                      {typeof group.category.order === 'number' && !group.isUncategorized && (
                        <span className="text-[10px] text-[#B07080] block mt-0.5">
                          ترتيب القسم في المتجر: #{group.category.order}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Header Actions */}
                  <div className="flex items-center gap-2 shrink-0">
                    {!group.isUncategorized && (
                      <button
                        type="button"
                        onClick={() => openNewForm(group.category.id)}
                        className="rounded-xl border border-[#F0D4D8] hover:border-[#C41E3A] bg-white text-[#7A4A50] hover:text-[#2D1215] text-xs font-semibold px-3 py-1.5 flex items-center gap-1.5 transition-colors cursor-pointer"
                        title={`إضافة صنف في قسم ${group.category.name}`}
                      >
                        <Plus className="w-3.5 h-3.5 text-[#C41E3A]" />
                        <span className="hidden sm:inline">إضافة صنف هنا</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleCategoryCollapse(group.category.id)}
                      className="w-8 h-8 rounded-xl border border-[#F0D4D8] hover:bg-white text-[#7A4A50] hover:text-[#2D1215] flex items-center justify-center transition-colors cursor-pointer"
                      title={isCollapsed ? 'توسيع القسم' : 'طي القسم'}
                    >
                      {isCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* ── Category Products (when not collapsed) ── */}
                {!isCollapsed && (
                  <>
                    {group.products.length === 0 ? (
                      <div className="p-8 text-center">
                        <p className="text-xs text-[#7A4A50] m-0 mb-3">
                          لا توجد أصناف في قسم «{group.category.name}» حالياً.
                        </p>
                        {!group.isUncategorized && (
                          <button
                            type="button"
                            onClick={() => openNewForm(group.category.id)}
                            className="inline-flex items-center gap-1.5 text-xs text-[#C41E3A] hover:underline font-bold"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>أضف أول صنف لهذا القسم</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      <>
                        {/* Desktop Table for this Category */}
                        <div className="hidden sm:block overflow-x-auto">
                          <table className="w-full text-right text-xs">
                            <thead className="bg-[#FFF8F5]/60 text-[#7A4A50] font-bold border-b border-[#F0D4D8]">
                              <tr>
                                <th className="p-4 w-32 text-center">ترتيب العرض</th>
                                <th className="p-4">المنتج</th>
                                <th className="p-4">السعر</th>
                                <th className="p-4">المخزن</th>
                                <th className="p-4">النشر</th>
                                <th className="p-4 text-center">الإجراءات</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F8E8EB]">
                              {group.products.map((p, idx) => {
                                const img = p.images[0]?.url
                                const isFirst = idx === 0
                                const isLast = idx === group.products.length - 1

                                return (
                                  <tr key={p.id} className="hover:bg-[#FFF0F3]/40 transition-colors">
                                    {/* Reorder Arrows & Rank */}
                                    <td className="p-4 w-32 text-center">
                                      <div className="flex items-center justify-center gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => handleMoveProduct(p.id, 'up')}
                                          disabled={isFirst || isSearching}
                                          className="w-7 h-7 rounded-lg border border-[#F0D4D8] hover:border-[#C41E3A] text-[#7A4A50] hover:text-[#C41E3A] hover:bg-[#FFF0F3] flex items-center justify-center transition-all disabled:opacity-20 disabled:cursor-not-allowed disabled:hover:border-[#F0D4D8] disabled:hover:text-[#7A4A50] cursor-pointer"
                                          title={isSearching ? 'قم بمسح البحث لتفعيل الترتيب' : isFirst ? 'في المقدمة' : 'تحريك لأعلى'}
                                        >
                                          <ArrowUp className="w-3.5 h-3.5" />
                                        </button>
                                        <span className="text-[11px] font-mono font-bold text-[#B07080] min-w-5 text-center">
                                          #{idx + 1}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => handleMoveProduct(p.id, 'down')}
                                          disabled={isLast || isSearching}
                                          className="w-7 h-7 rounded-lg border border-[#F0D4D8] hover:border-[#C41E3A] text-[#7A4A50] hover:text-[#C41E3A] hover:bg-[#FFF0F3] flex items-center justify-center transition-all disabled:opacity-20 disabled:cursor-not-allowed disabled:hover:border-[#F0D4D8] disabled:hover:text-[#7A4A50] cursor-pointer"
                                          title={isSearching ? 'قم بمسح البحث لتفعيل الترتيب' : isLast ? 'في النهاية' : 'تحريك لأسفل'}
                                        >
                                          <ArrowDown className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    </td>

                                    {/* Product Info */}
                                    <td className="p-4">
                                      <div className="flex items-center gap-3">
                                        <img
                                          src={img || '/borno-logo.jpg'}
                                          alt=""
                                          className={`w-12 h-12 rounded-xl border border-[#F0D4D8] bg-[#FFF8F5] shrink-0 ${img ? 'object-cover' : 'object-contain p-1.5'}`}
                                        />
                                        <div>
                                          <p className="font-bold text-[#2D1215] m-0 text-sm">{p.name}</p>
                                          {(p.isFeatured || p.badge) && (
                                            <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                              {p.isFeatured && (
                                                <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-l from-[#D4AF37] via-[#F3D77A] to-[#D4AF37] text-[#2D1215] border border-[#B89225]/50 text-[10px] font-black px-2 py-0.5 shadow-2xs">
                                                  <Sparkles className="w-2.5 h-2.5 text-[#8A6608] shrink-0" />
                                                  <span>منتج مميز</span>
                                                </span>
                                              )}
                                              {p.badge && (
                                                <span className="inline-block bg-[#FFF8F5] border border-[#F0D4D8] text-[#C41E3A] text-[10px] font-bold px-2 py-0.5 rounded-full">
                                                  {p.badge}
                                                </span>
                                              )}
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    </td>

                                    {/* Price */}
                                    <td className="p-4">
                                      {p.salePrice ? (
                                        <div>
                                          <div className="flex items-center gap-1.5">
                                            <span className="font-bold text-red-400 text-sm">{p.salePrice} شيكل</span>
                                            <span className="text-xs text-[#B07080] line-through">{p.price}</span>
                                          </div>
                                          {p.saleStartDate && p.saleEndDate && (
                                            <span className="text-[10px] text-[#B07080] block mt-0.5">
                                              {p.saleStartDate} إلى {p.saleEndDate}
                                            </span>
                                          )}
                                        </div>
                                      ) : (
                                        <span className="font-bold text-[#C41E3A]">{p.price} شيكل</span>
                                      )}
                                    </td>

                                    {/* Availability & Stock */}
                                    <td className="p-4">
                                      <div className="flex flex-col items-start gap-1.5">
                                        <span className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold ${
                                          p.isAvailable
                                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                                            : 'bg-red-50 text-red-800 border border-red-300'
                                        }`}>
                                          {p.isAvailable ? 'متوفر' : 'نفد'}
                                        </span>
                                        {p.hasVariants && p.variants && p.variants.length > 0 ? (
                                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FFF0F3] text-[#C41E3A] border border-[#F0D4D8] whitespace-nowrap">
                                            <Boxes className="w-3 h-3 shrink-0" />
                                            {p.variants.length} متغيرات ({p.variants.reduce((acc, v) => acc + (v.stockQuantity || 0), 0)} ق)
                                          </span>
                                        ) : (
                                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${
                                            (p.stockQuantity ?? 0) <= 0
                                              ? 'bg-red-50 text-red-600 border border-red-200'
                                              : (p.stockQuantity ?? 0) <= (p.lowStockThreshold ?? 3)
                                              ? 'bg-amber-50 text-amber-600 border border-amber-200'
                                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                          }`}>
                                            <Package className="w-3 h-3 shrink-0" />
                                            المخزون: {p.stockQuantity ?? 0}
                                          </span>
                                        )}
                                      </div>
                                    </td>

                                    {/* Published */}
                                    <td className="p-4">
                                      <span className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold ${
                                        p.isPublished
                                          ? 'bg-blue-50 text-blue-800 border border-blue-300'
                                          : 'bg-gray-100 text-gray-700 border border-gray-200'
                                      }`}>
                                        {p.isPublished ? 'منشور' : 'مسودة'}
                                      </span>
                                    </td>

                                    {/* Actions */}
                                    <td className="p-4">
                                      <div className="flex items-center justify-center gap-2">
                                        <button
                                          onClick={() => openEditForm(p)}
                                          className="w-8 h-8 rounded-lg border border-[#F0D4D8] hover:border-[#C41E3A] text-[#7A4A50] hover:text-[#C41E3A] flex items-center justify-center transition-colors cursor-pointer"
                                          title="تعديل المنتج"
                                        >
                                          <Edit3 className="w-4 h-4" />
                                        </button>
                                        <button
                                          onClick={() => setDeleteId(p.id)}
                                          className="w-8 h-8 rounded-lg border border-[#F0D4D8] hover:border-red-500/40 text-[#7A4A50] hover:text-red-400 hover:bg-red-500/10 flex items-center justify-center transition-colors cursor-pointer"
                                          title="حذف المنتج"
                                        >
                                          <Trash2 className="w-4 h-4" />
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                )
                              })}
                            </tbody>
                          </table>
                        </div>

                        {/* Mobile Product Cards for this Category */}
                        <div className="sm:hidden p-4 space-y-3">
                          {group.products.map((p, idx) => {
                            const img = p.images[0]?.url
                            const isFirst = idx === 0
                            const isLast = idx === group.products.length - 1

                            return (
                              <div
                                key={p.id}
                                className="bg-[#FFF8F5] rounded-2xl border border-[#F0D4D8] p-4 shadow-xs"
                              >
                                {/* Mobile Header: Reorder Controls + Actions */}
                                <div className="flex items-center justify-between border-b border-[#F8E8EB] pb-3 mb-3">
                                  <div className="flex items-center gap-1.5 bg-white border border-[#F0D4D8] px-2 py-1 rounded-xl">
                                    <button
                                      type="button"
                                      onClick={() => handleMoveProduct(p.id, 'up')}
                                      disabled={isFirst || isSearching}
                                      className="w-6 h-6 rounded flex items-center justify-center text-[#7A4A50] hover:text-[#C41E3A] disabled:opacity-20 cursor-pointer"
                                      title="تحريك لأعلى"
                                    >
                                      <ArrowUp className="w-3.5 h-3.5" />
                                    </button>
                                    <span className="text-[11px] font-mono font-bold text-[#C41E3A] px-1">
                                      #{idx + 1}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleMoveProduct(p.id, 'down')}
                                      disabled={isLast || isSearching}
                                      className="w-6 h-6 rounded flex items-center justify-center text-[#7A4A50] hover:text-[#C41E3A] disabled:opacity-20 cursor-pointer"
                                      title="تحريك لأسفل"
                                    >
                                      <ArrowDown className="w-3.5 h-3.5" />
                                    </button>
                                  </div>

                                  <div className="flex items-center gap-1.5">
                                    <button
                                      onClick={() => openEditForm(p)}
                                      className="w-8 h-8 rounded-lg border border-[#F0D4D8] hover:border-[#C41E3A] text-[#7A4A50] hover:text-[#C41E3A] flex items-center justify-center transition-colors cursor-pointer"
                                      title="تعديل المنتج"
                                    >
                                      <Edit3 className="w-4 h-4" />
                                    </button>
                                    <button
                                      onClick={() => setDeleteId(p.id)}
                                      className="w-8 h-8 rounded-lg border border-[#F0D4D8] hover:border-red-500/40 text-[#7A4A50] hover:text-red-400 hover:bg-red-500/10 flex items-center justify-center transition-colors cursor-pointer"
                                      title="حذف المنتج"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                </div>

                                <div className="flex items-start gap-3">
                                  {img ? (
                                    <img
                                      src={img}
                                      alt=""
                                      className="w-16 h-16 rounded-xl object-cover border border-[#F0D4D8] shrink-0"
                                    />
                                  ) : (
                                    <img
                                      src="/borno-logo.jpg"
                                      alt=""
                                      className="w-16 h-16 rounded-xl object-contain p-2 border border-[#F0D4D8] shrink-0 bg-white"
                                    />
                                  )}

                                  <div className="flex-1 min-w-0">
                                    <p className="font-bold text-[#2D1215] m-0 text-sm leading-tight truncate">
                                      {p.name}
                                    </p>
                                    {(p.isFeatured || p.badge) && (
                                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                        {p.isFeatured && (
                                          <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-l from-[#D4AF37] via-[#F3D77A] to-[#D4AF37] text-[#2D1215] border border-[#B89225]/50 text-[10px] font-black px-2 py-0.5 shadow-2xs">
                                            <Sparkles className="w-2.5 h-2.5 text-[#8A6608] shrink-0" />
                                            <span>منتج مميز</span>
                                          </span>
                                        )}
                                        {p.badge && (
                                          <span className="inline-block bg-white border border-[#F0D4D8] text-[#C41E3A] text-[10px] font-bold px-2 py-0.5 rounded-full">
                                            {p.badge}
                                          </span>
                                        )}
                                      </div>
                                    )}

                                    <div className="flex items-center gap-2 mt-2 flex-wrap">
                                      {p.salePrice ? (
                                        <div className="flex items-center gap-1">
                                          <span className="font-bold text-red-400 text-sm">{p.salePrice} شيكل</span>
                                          <span className="text-[11px] text-[#B07080] line-through">{p.price}</span>
                                        </div>
                                      ) : (
                                        <span className="font-bold text-[#C41E3A] text-sm">{p.price} شيكل</span>
                                      )}
                                      <span className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                        p.isAvailable
                                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                                          : 'bg-red-50 text-red-800 border border-red-300'
                                      }`}>
                                        <CheckCircle2 className="w-3 h-3" />
                                        {p.isAvailable ? 'متوفر' : 'نفد'}
                                      </span>
                                      <span className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                        p.isPublished
                                          ? 'bg-blue-50 text-blue-800 border border-blue-300'
                                          : 'bg-gray-100 text-gray-700 border border-gray-200'
                                      }`}>
                                        {p.isPublished ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                                        {p.isPublished ? 'منشور' : 'مسودة'}
                                      </span>
                                      {p.hasVariants && p.variants && p.variants.length > 0 ? (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FFF0F3] text-[#C41E3A] border border-[#F0D4D8]">
                                          <Boxes className="w-3 h-3" />
                                          {p.variants.length} متغيرات ({p.variants.reduce((acc, v) => acc + (v.stockQuantity || 0), 0)} ق)
                                        </span>
                                      ) : (
                                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                          (p.stockQuantity ?? 0) <= 0
                                            ? 'bg-red-50 text-red-600 border border-red-200'
                                            : (p.stockQuantity ?? 0) <= (p.lowStockThreshold ?? 3)
                                            ? 'bg-amber-50 text-amber-600 border border-amber-200'
                                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                        }`}>
                                          <Package className="w-3 h-3" />
                                          المخزون: {p.stockQuantity ?? 0}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </>
                    )}
                  </>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* ── Add / Edit Modal ── */}
      {showForm && (
        <Modal onClose={handleCloseForm} size="xl" structured className="p-0 border border-[#F0D4D8]">
          <div className="flex flex-col flex-1 min-h-0">

            {/* Modal Header */}
            <div className="bg-[#FFF8F5] px-5 py-4 sm:p-6 border-b border-[#F0D4D8] flex items-center justify-between shrink-0">
              <div>
                <h3 className="font-serif text-lg sm:text-xl font-bold text-[#2D1215] m-0" style={{ fontFamily: 'Cairo, sans-serif' }}>
                  {editing ? 'تعديل بيانات المنتج' : 'إضافة منتج جديد'}
                </h3>
                <p className="text-[11px] text-[#7A4A50] m-0 mt-0.5">
                  أدخل تفاصيل المنتج وصوره لظهوره في المتجر
                </p>
              </div>
              <button
                onClick={handleCloseForm}
                disabled={uploading}
                className="w-8 h-8 rounded-xl border border-[#F0D4D8] flex items-center justify-center text-[#7A4A50] hover:bg-white hover:text-[#2D1215] shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form */}
            <form id="product-form" onSubmit={handleSubmit} className="overflow-y-auto flex-1">
              <div className="p-5 sm:p-6 lg:p-8 space-y-5">

                {/* ── Row 1: Two columns — Fields (left) | Images (right) ── */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 lg:gap-6">

                  {/* LEFT: All text fields */}
                  <div className="space-y-4">

                    {/* Name + Category */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-[#2D1215] mb-1.5">
                          اسم المنتج <span className="text-red-500">*</span>
                        </label>
                        <input
                          required
                          value={draft.name}
                          onChange={e => setDraft(d => ({ ...d, name: e.target.value }))}
                          placeholder="مثلاً: بوكس هدية فاخر مع شوكولاتة وباقة ورد"
                          className="w-full bg-[#FFF8F5] border border-[#F0D4D8] rounded-xl px-3 py-2.5 text-sm text-[#2D1215] outline-none focus:border-[#C41E3A] focus:bg-white transition-all"
                        />
                      </div>

                      <div className="space-y-2">
                        <label className="block text-xs font-semibold text-[#2D1215] mb-1.5">
                          القسم الرئيسي <span className="text-red-500">*</span>
                        </label>
                        <SelectMenu
                          value={draft.parentCategoryId}
                          options={categories.filter(category => !category.parentId).map(category => ({ value: category.id, label: category.name }))}
                          onChange={parentCategoryId => setDraft(d => ({
                            ...d,
                            parentCategoryId,
                            categoryId: parentCategoryId,
                          }))}
                          placeholder="اختر القسم الرئيسي"
                          variant="admin"
                          className="w-full"
                          ariaLabel="القسم الرئيسي"
                        />
                        {categories.some(category => category.parentId === draft.parentCategoryId) && (
                          <div>
                            <label className="block text-[11px] font-semibold text-[#7A4A50] mb-1">
                              القسم الفرعي <span className="text-[#B07080] font-normal">(اختياري للمنتجات المباشرة)</span>
                            </label>
                            <SelectMenu
                              value={draft.categoryId === draft.parentCategoryId ? '' : draft.categoryId}
                              options={[
                                { value: '', label: `منتجات مباشرة داخل ${categories.find(category => category.id === draft.parentCategoryId)?.name ?? 'القسم الرئيسي'}` },
                                ...categories.filter(category => category.parentId === draft.parentCategoryId).map(category => ({ value: category.id, label: category.name })),
                              ]}
                              onChange={categoryId => setDraft(d => ({ ...d, categoryId: categoryId || d.parentCategoryId }))}
                              placeholder="اختر القسم الفرعي"
                              variant="admin"
                              className="w-full"
                              ariaLabel="القسم الفرعي"
                            />
                          </div>
                        )}
                        <p className="text-[10px] text-[#B07080] m-0">{draft.categoryId && draft.categoryId !== draft.parentCategoryId ? `سيُحفظ الصنف داخل: ${categories.find(category => category.id === draft.categoryId)?.name ?? ''}` : 'إذا لم توجد أقسام فرعية يظهر اختيار القسم الرئيسي فقط.'}</p>
                      </div>
                    </div>

                    {/* Product type — choose the pricing model first */}
                    <div className="rounded-2xl border border-[#F0D4D8] bg-[#FFF8F5] p-4">
                      <div className="flex items-center justify-between gap-3 mb-3">
                        <div>
                          <p className="text-xs font-black text-[#2D1215] m-0">نوع الصنف</p>
                          <p className="text-[10px] text-[#7A4A50] m-0 mt-0.5">اختر طريقة البيع قبل إدخال الأسعار</p>
                        </div>
                        <Boxes className="w-5 h-5 text-[#C41E3A]" />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setHasVariants(false)}
                          className={`rounded-xl border px-3 py-3 text-xs font-bold transition-all cursor-pointer ${
                            !hasVariants ? 'border-[#C41E3A] bg-white text-[#C41E3A] shadow-sm' : 'border-[#F0D4D8] bg-white/60 text-[#7A4A50]'
                          }`}
                        >
                          صنف مفرد
                          <span className="block text-[10px] font-normal mt-1 opacity-75">سعر وعرض واحد</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setHasVariants(true)}
                          className={`rounded-xl border px-3 py-3 text-xs font-bold transition-all cursor-pointer ${
                            hasVariants ? 'border-[#C41E3A] bg-white text-[#C41E3A] shadow-sm' : 'border-[#F0D4D8] bg-white/60 text-[#7A4A50]'
                          }`}
                        >
                          صنف بمتغيرات
                          <span className="block text-[10px] font-normal mt-1 opacity-75">سعر وعرض لكل متغير</span>
                        </button>
                      </div>
                    </div>

                    {/* Price + Badge */}
                    <div className={`grid grid-cols-1 ${hasVariants ? '' : 'sm:grid-cols-2'} gap-4`}>
                      {!hasVariants && (
                      <div>
                        <label className="block text-xs font-semibold text-[#2D1215] mb-1.5">
                          السعر (بالشيكل) <span className="text-red-500">*</span>
                        </label>
                        <input
                          required
                          type="number"
                          min="1"
                          value={draft.price}
                          onChange={e => setDraft(d => ({ ...d, price: e.target.value }))}
                          placeholder="مثال: 280"
                          className="w-full bg-[#FFF8F5] border border-[#F0D4D8] rounded-xl px-3 py-2.5 text-sm text-[#2D1215] outline-none focus:border-[#C41E3A] focus:bg-white transition-all"
                        />
                      </div>
                      )}

                      <div>
                        <label className="block text-xs font-semibold text-[#2D1215] mb-1.5">
                          شارة التميز <span className="text-[#B07080] font-normal">(اختياري)</span>
                        </label>
                        <input
                          value={draft.badge}
                          onChange={e => setDraft(d => ({ ...d, badge: e.target.value }))}
                          placeholder="مثال: الأكثر طلباً"
                          className="w-full bg-[#FFF8F5] border border-[#F0D4D8] rounded-xl px-3 py-2.5 text-sm text-[#2D1215] outline-none focus:border-[#C41E3A] focus:bg-white transition-all"
                        />
                      </div>
                    </div>

                    {/* Sale Price & Dates Section */}
                    {!hasVariants && <div className="bg-[#FFF8F5] rounded-2xl p-4 border border-[#F0D4D8] space-y-3">
                      <p className="text-xs font-bold text-[#2D1215] m-0">عرض تخفيض لفترة محدودة (اختياري)</p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-[#7A4A50] mb-1">سعر التخفيض (شيكل)</label>
                          <input
                            type="number"
                            min="1"
                            value={draft.salePrice}
                            onChange={e => setDraft(d => ({ ...d, salePrice: e.target.value }))}
                            placeholder="مثال: 220"
                            className="w-full bg-white border border-[#F0D4D8] rounded-xl px-3 py-2 text-xs text-[#2D1215] outline-none focus:border-[#C41E3A] transition-all"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#7A4A50] mb-1">يبدأ من تاريخ</label>
                          <CustomDatePicker
                            value={draft.saleStartDate}
                            onChange={v => setDraft(d => ({ ...d, saleStartDate: v ?? '' }))}
                            placeholder="تاريخ البداية"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#7A4A50] mb-1">ينتهي في تاريخ</label>
                          <CustomDatePicker
                            value={draft.saleEndDate}
                            onChange={v => setDraft(d => ({ ...d, saleEndDate: v ?? '' }))}
                            placeholder="تاريخ الانتهاء"
                          />
                        </div>
                      </div>
                    </div>}

                    {/* Description */}
                    <div>
                      <label className="block text-xs font-semibold text-[#2D1215] mb-1.5">
                        الوصف والمواصفات
                      </label>
                      <textarea
                        rows={4}
                        value={draft.description}
                        onChange={e => setDraft(d => ({ ...d, description: e.target.value }))}
                        placeholder="تفاصيل الهدية، محتويات الباكيج، المقاس، وملاحظات التغليف..."
                        className="w-full bg-[#FFF8F5] border border-[#F0D4D8] rounded-xl px-3 py-2.5 text-sm text-[#2D1215] outline-none focus:border-[#C41E3A] focus:bg-white transition-all resize-none"
                      />
                    </div>

                    {/* Status Toggles */}
                    <div className="flex flex-col sm:flex-row gap-3 bg-[#FFF8F5] rounded-2xl p-4 border border-[#F0D4D8]">
                      <label className="flex items-center gap-2.5 cursor-pointer flex-1">
                        <input
                          type="checkbox"
                          checked={draft.isPublished}
                          onChange={e => setDraft(d => ({ ...d, isPublished: e.target.checked }))}
                          className="w-4 h-4 rounded text-[#C41E3A] focus:ring-[#38BDF8] shrink-0"
                        />
                        <div>
                          <span className="text-xs font-bold text-[#2D1215] block">منشور للعملاء</span>
                          <span className="text-[10px] text-[#B07080]">ظاهر في صفحة المتجر</span>
                        </div>
                      </label>

                      <div className="w-px bg-[#F0D4D8] hidden sm:block" />

                      <label className="flex items-center gap-2.5 cursor-pointer flex-1">
                        <input
                          type="checkbox"
                          checked={draft.isFeatured}
                          onChange={e => setDraft(d => ({ ...d, isFeatured: e.target.checked }))}
                          className="w-4 h-4 rounded text-[#D4AF37] focus:ring-[#D4AF37] shrink-0"
                        />
                        <div>
                          <span className="text-xs font-bold text-[#2D1215] block">منتج مميز</span>
                          <span className="text-[10px] text-[#B07080]">يظهر بشارة ذهبية ويتصدر الرئيسية</span>
                        </div>
                      </label>
                    </div>
                  </div>

                  {/* RIGHT: Images upload — sticky and full-height */}
                  <div className="flex flex-col gap-3 rounded-2xl border-2 border-dashed border-[#F0D4D8] hover:border-[#C41E3A] bg-[#FFF8F5]/50 p-4 sm:p-5 transition-colors">

                    {/* Section Label */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-[#FFF0F3] flex items-center justify-center">
                          <ImageIcon className="w-4 h-4 text-[#C41E3A]" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-[#2D1215] m-0">صور المنتج</p>
                          <p className="text-[10px] text-[#B07080] m-0">يمكنك رفع أي عدد تريده من الصور لكل لون وحجم</p>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FFF0F3] text-[#C41E3A]">
                        {savedImageUrls.length + pendingImages.length} صور
                      </span>
                    </div>

                    {/* Upload Buttons */}
                    <label className="w-full bg-white border border-[#F0D4D8] hover:border-[#C41E3A] hover:bg-[#FFF0F3] rounded-xl px-4 py-3 flex items-center justify-center gap-2 text-sm font-semibold text-[#C41E3A] cursor-pointer transition-all group shadow-xs">
                      <Upload className="w-4 h-4 group-hover:scale-110 transition-transform" />
                      <span>اختيار صور من جهازك</span>
                      <input type="file" accept="image/*" multiple onChange={handleImageChange} className="hidden" />
                    </label>

                    <div className="flex items-center gap-2 bg-white border border-[#F0D4D8] focus-within:border-[#C41E3A] rounded-xl px-3 py-2 shadow-xs transition-colors">
                      <LinkIcon className="w-4 h-4 text-[#B07080] shrink-0" />
                      <input
                        value={imageUrlInput}
                        onChange={e => setImageUrlInput(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addImageUrl() } }}
                        placeholder="أو ألصقي رابط صورة https://..."
                        dir="ltr"
                        className="border-0 outline-none text-sm text-[#2D1215] flex-1 bg-transparent placeholder:text-[#475569]"
                      />
                      <button
                        type="button"
                        onClick={addImageUrl}
                        className="rounded-lg bg-[#FFF8F5] hover:bg-[#C41E3A] hover:text-white text-[#C41E3A] px-3 py-1 text-xs font-bold transition-colors shrink-0"
                      >
                        إضافة
                      </button>
                    </div>

                    {/* Images Preview Grid */}
                    {(savedImageUrls.length + pendingImages.length) > 0 ? (
                      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#F0D4D8]">
                        {savedImageUrls.map((url, idx) => (
                          <div key={`saved-${idx}`} className="relative aspect-square rounded-xl border border-[#F0D4D8] group shadow-xs">
                            <img src={url} alt="" className="w-full h-full object-cover rounded-xl transition-transform group-hover:scale-105" />
                            <AdminImageInfo src={url} label={`صورة المنتج ${idx + 1}`} measureRemote />
                            <div className="absolute inset-0 rounded-xl bg-black/0 group-hover:bg-black/30 transition-colors" />
                            <button
                              type="button"
                              onClick={() => setImageDeleteTarget({ kind: 'saved', index: idx })}
                              className="absolute -top-2 -left-2 z-10 w-8 h-8 rounded-full bg-red-600 text-white flex items-center justify-center opacity-100 shadow-md ring-2 ring-white/90"
                              title="حذف الصورة"
                              aria-label="حذف الصورة"
                            >
                              <X className="w-4 h-4" />
                            </button>
                            {idx === 0 && (
                              <span className="absolute bottom-1 right-1 bg-[#C41E3A] text-white text-[8px] font-bold px-1.5 py-0.5 rounded-md">
                                رئيسية
                              </span>
                            )}
                          </div>
                        ))}
                        {pendingImages.map((img, idx) => (
                          <div key={`pending-${idx}`} className="relative aspect-square rounded-xl border-2 border-amber-500/40 group shadow-xs">
                            <img src={img.preview} alt="" className="w-full h-full object-cover rounded-xl" />
                            <AdminImageInfo src={img.preview} file={img.file} label={`صورة جاهزة للحفظ ${idx + 1}`} />
                            <div className="absolute inset-0 rounded-xl bg-amber-500/10" />
                            <span className="absolute bottom-1 right-1 inline-flex items-center gap-0.5 bg-emerald-600 text-white text-[8px] font-bold px-1.5 py-0.5 rounded-md">
                              <CheckCircle2 className="w-2.5 h-2.5" />
                              جاهزة للحفظ
                            </span>
                            <button
                              type="button"
                              onClick={() => setImageDeleteTarget({ kind: 'pending', index: idx })}
                              className="absolute -top-2 -left-2 z-10 w-8 h-8 rounded-full bg-red-600 text-white flex items-center justify-center opacity-100 shadow-md ring-2 ring-white/90"
                              title="حذف الصورة"
                              aria-label="حذف الصورة"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                        {/* Add more button */}
                        <label className="aspect-square rounded-xl border-2 border-dashed border-[#F0D4D8] flex flex-col items-center justify-center gap-1 cursor-pointer hover:border-[#C41E3A] hover:bg-[#FFF0F3] transition-all">
                          <Plus className="w-5 h-5 text-[#C41E3A]" />
                          <span className="text-[9px] font-bold text-[#7A4A50]">إضافة صور</span>
                          <input type="file" accept="image/*" multiple onChange={handleImageChange} className="hidden" />
                        </label>
                      </div>
                    ) : (
                      <div className="flex-1 flex flex-col items-center justify-center gap-2 py-6 border-t border-[#F0D4D8]">
                        <div className="w-12 h-12 rounded-2xl bg-white border border-[#F0D4D8] flex items-center justify-center shadow-xs">
                          <ImageIcon className="w-6 h-6 text-[#475569]" />
                        </div>
                        <p className="text-xs text-[#B07080] text-center m-0 font-medium">
                          لم تُضَف أي صور بعد
                        </p>
                        <p className="text-[10px] text-[#475569] text-center m-0">
                          ارفع صور المنتج لتحسين تجربة العملاء
                        </p>
                      </div>
                    )}

                  </div>
                </div>

                {/* ── Options and variants ── */}
                {hasVariants && <div className="bg-white rounded-2xl border border-[#F0D4D8] p-5 sm:p-6 space-y-5 shadow-2xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F0D4D8] pb-4">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-[#FFF0F3] text-[#C41E3A] flex items-center justify-center">
                        <Boxes className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-[#2D1215] m-0">خيارات الصنف وأسعاره</h4>
                        <p className="text-[11px] text-[#7A4A50] m-0 mt-0.5">
                          {hasVariants ? 'أضف الخيارات ثم حدّد سعر البيع والعرض لكل متغير.' : 'لا توجد متغيرات لهذا الصنف.'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {!hasVariants ? (
                    <div className="rounded-xl border border-dashed border-[#F0D4D8] bg-[#FFF8F5]/70 px-4 py-3 text-[11px] text-[#7A4A50]">
                      الكميات والتكلفة ودفعات التوريد تُدار لاحقًا من صفحة «المخزون» بعد حفظ الصنف.
                    </div>
                  ) : (
                    /* ── Multi-Variants Engine ── */
                    <div className="space-y-6">

                      {/* 1. Options Builder */}
                      <div className="bg-[#FFF8F5] rounded-2xl p-4 sm:p-5 border border-[#F0D4D8] space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div>
                            <h5 className="font-bold text-xs text-[#2D1215] m-0 flex items-center gap-1.5">
                              <Tag className="w-3.5 h-3.5 text-[#C41E3A]" />
                              <span>الخصائص المتاحة (Attributes & Options)</span>
                            </h5>
                            <p className="text-[11px] text-[#7A4A50] m-0 mt-0.5">
                              أضف الخصائص التي يتنوع بها الصنف مثل الحجم، اللون، أو الباقة
                            </p>
                          </div>

                          {/* Quick Preset Buttons */}
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10px] text-[#7A4A50] font-bold">إضافة سريعة:</span>
                            {['الحجم', 'اللون', 'السعة', 'الباقة'].map(preset => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => addOption(preset)}
                                className="px-2.5 py-1 rounded-lg bg-white border border-[#F0D4D8] hover:border-[#C41E3A] text-[#2D1215] hover:text-[#C41E3A] text-[10px] font-bold transition-all shadow-2xs"
                              >
                                + {preset}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Add Custom Option Input */}
                        <div className="flex gap-2">
                          <input
                            value={newOptionName}
                            onChange={e => setNewOptionName(e.target.value)}
                            onKeyDown={e => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                addOption(newOptionName)
                              }
                            }}
                            placeholder="اكتب اسم خاصية جديدة (مثال: نكهة الشوكولاتة، نوع العطر)..."
                            className="flex-1 bg-white border border-[#F0D4D8] rounded-xl px-3.5 py-2 text-xs text-[#2D1215] outline-none focus:border-[#C41E3A] transition-all"
                          />
                          <button
                            type="button"
                            onClick={() => addOption(newOptionName)}
                            className="px-4 py-2 bg-[#C41E3A] hover:bg-[#A01729] text-white rounded-xl text-xs font-bold transition-all cursor-pointer shadow-2xs"
                          >
                            إضافة خاصية
                          </button>
                        </div>

                        {/* Active Options List */}
                        {options.length > 0 && (
                          <div className="space-y-3 pt-2 border-t border-[#F0D4D8]">
                            {options.map(opt => (
                              <div key={opt.id} className="bg-white rounded-xl border border-[#F0D4D8] p-3.5 space-y-2.5 shadow-2xs">
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-bold text-[#2D1215] flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-[#C41E3A]" />
                                    خاصية: <strong className="text-[#C41E3A]">{opt.name}</strong>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => removeOption(opt.id)}
                                    className="text-red-500 hover:text-red-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    حذف الخاصية
                                  </button>
                                </div>

                                {/* Option Values Tags */}
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {opt.values.map(val => (
                                    <span
                                      key={val}
                                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#FFF8F5] border border-[#F0D4D8] text-xs font-bold text-[#2D1215]"
                                    >
                                      <span>{val}</span>
                                      <button
                                        type="button"
                                        onClick={() => removeOptionValue(opt.id, val)}
                                        className="text-[#B07080] hover:text-red-600 transition-colors cursor-pointer"
                                        title="حذف القيمة"
                                      >
                                        <X className="w-3 h-3" />
                                      </button>
                                    </span>
                                  ))}
                                  {opt.values.length === 0 && (
                                    <span className="text-[11px] text-[#B07080] italic">لم تتم إضافة أي قيم بعد (أضف قيماً مثل: صغير، كبير)...</span>
                                  )}
                                </div>

                                {/* Suggested Quick Values */}
                                {opt.name.includes('حجم') || opt.name.toLowerCase().includes('size') ? (
                                  <div className="flex items-center gap-1 flex-wrap pt-1">
                                    <span className="text-[10px] text-[#7A4A50]">مقاسات شائعة:</span>
                                    {['XS', 'S', 'M', 'L', 'XL', 'XXL', 'صغير', 'وسط', 'كبير'].map(sz => (
                                      !opt.values.includes(sz) && (
                                        <button
                                          key={sz}
                                          type="button"
                                          onClick={() => addOptionValue(opt.id, sz)}
                                          className="text-[10px] px-2 py-0.5 rounded-md bg-white border border-[#F0D4D8] hover:border-[#C41E3A] hover:text-[#C41E3A] font-bold transition-colors cursor-pointer"
                                        >
                                          + {sz}
                                        </button>
                                      )
                                    ))}
                                  </div>
                                ) : (opt.name.includes('لون') || opt.name.toLowerCase().includes('color')) ? (
                                  <div className="flex items-center gap-1 flex-wrap pt-1">
                                    <span className="text-[10px] text-[#7A4A50]">ألوان شائعة:</span>
                                    {['أبيض', 'أسود', 'أحمر', 'وردي', 'أزرق', 'أخضر', 'ذهبي', 'بيج', 'فضي'].map(clr => (
                                      !opt.values.includes(clr) && (
                                        <button
                                          key={clr}
                                          type="button"
                                          onClick={() => addOptionValue(opt.id, clr)}
                                          className="text-[10px] px-2 py-0.5 rounded-md bg-white border border-[#F0D4D8] hover:border-[#C41E3A] hover:text-[#C41E3A] font-bold transition-colors cursor-pointer"
                                        >
                                          + {clr}
                                        </button>
                                      )
                                    ))}
                                  </div>
                                ) : null}

                                {/* Add Value input */}
                                <div className="flex gap-2 pt-1">
                                  <input
                                    value={activeOptionId === opt.id ? newOptionValue : ''}
                                    onFocus={() => setActiveOptionId(opt.id)}
                                    onChange={e => {
                                      setActiveOptionId(opt.id)
                                      setNewOptionValue(e.target.value)
                                    }}
                                    onKeyDown={e => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault()
                                        addOptionValue(opt.id, newOptionValue)
                                      }
                                    }}
                                    placeholder={`أدخل قيمة لـ (${opt.name}) واضغط Enter...`}
                                    className="flex-1 bg-[#FFF8F5] border border-[#F0D4D8] rounded-lg px-3 py-1.5 text-xs text-[#2D1215] outline-none focus:border-[#C41E3A] transition-all"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => addOptionValue(opt.id, activeOptionId === opt.id ? newOptionValue : '')}
                                    className="px-3 py-1.5 bg-[#FFF0F3] hover:bg-[#C41E3A] text-[#C41E3A] hover:text-white rounded-lg text-xs font-bold transition-all border border-[#F0D4D8]"
                                  >
                                    + إضافة
                                  </button>
                                </div>
                              </div>
                            ))}

                            {/* Generate Combinations Trigger */}
                            <div className="pt-2 flex justify-end">
                              <button
                                type="button"
                                onClick={handleGenerateCombinations}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#C41E3A] to-[#A01729] text-white text-xs font-bold shadow-md hover:shadow-lg transition-all cursor-pointer"
                              >
                                <Sparkles className="w-4 h-4 text-[#D4AF37]" />
                                <span>توليد جدول المتغيرات تلقائياً (Generate Variants)</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* 2. Color Photo Assignment (Quick Mapper) */}
                      {(() => {
                        const colorOpt = options.find(o => o.name.includes('لون') || o.name.toLowerCase().includes('color'))
                        const availableImgs = [
                          ...savedImageUrls.map((url, i) => ({ url, label: `صورة ${i + 1}` })),
                          ...pendingImages.map((img, i) => ({ url: img.preview, label: `صورة قيد الرفع ${i + 1}` })),
                        ]

                        if (!colorOpt || colorOpt.values.length === 0) return null

                        return (
                          <div className="bg-[#FFF8F5] rounded-2xl p-4 sm:p-5 border border-[#F0D4D8] space-y-3">
                            <div className="flex items-center justify-between">
                              <div>
                                <h5 className="font-bold text-xs text-[#2D1215] m-0 flex items-center gap-1.5">
                                  <Palette className="w-3.5 h-3.5 text-[#C41E3A]" />
                                  <span>تخصيص صورة خاصة لكل لون ({colorOpt.values.length} ألوان)</span>
                                </h5>
                                <p className="text-[11px] text-[#7A4A50] m-0 mt-0.5">
                                  حدد صورة كل لون من الصور المرفوعة أعلاه لتتغير صورة العرض تلقائياً فور نقر الزبون على اللون
                                </p>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 pt-1">
                              {colorOpt.values.map(colorVal => {
                                const matchingVar = variants.find(v => v.optionsValues?.[colorOpt.name] === colorVal && v.imageUrl)
                                const assignedImg = matchingVar?.imageUrl

                                return (
                                  <div key={colorVal} className="bg-white rounded-xl border border-[#F0D4D8] p-3 flex flex-col items-center gap-2 shadow-2xs">
                                    <span className="text-xs font-bold text-[#2D1215] truncate max-w-full text-center">
                                      {colorVal}
                                    </span>

                                    <div className="relative w-16 h-16 rounded-xl border border-[#F0D4D8] overflow-hidden bg-[#FFF8F5] flex items-center justify-center shrink-0">
                                      {assignedImg ? (
                                        <img src={assignedImg} alt="" className="w-full h-full object-cover" />
                                      ) : (
                                        <ImageIcon className="w-6 h-6 text-[#B07080] opacity-50" />
                                      )}
                                    </div>

                                    <SelectMenu
                                      value={assignedImg || ''}
                                      onChange={chosen => {
                                        setVariants(current => current.map(v => {
                                          if (v.optionsValues?.[colorOpt.name] === colorVal) {
                                            return { ...v, imageUrl: chosen || undefined }
                                          }
                                          return v
                                        }))
                                      }}
                                      options={[{ value: '', label: '+ تعيين صورة' }, ...availableImgs.map(img => ({ value: img.url, label: img.label }))]}
                                      variant="admin"
                                      className="w-full"
                                      triggerClassName="w-full rounded-lg px-2 py-1.5 text-[10px] font-bold justify-center"
                                      menuMinWidth={150}
                                      ariaLabel={`تعيين صورة للون ${colorVal}`}
                                    />
                                  </div>
                                )
                              })}
                            </div>
                          </div>
                        )
                      })()}

                      {/* 3. Variants Table */}
                      {variants.length > 0 && (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <h5 className="font-bold text-xs text-[#2D1215] m-0 flex items-center gap-2">
                              <span>قائمة المتغيرات المتاحة ({variants.length})</span>
                              <span className="text-[11px] font-normal text-[#7A4A50]">
                                • الأسعار والعروض تُحدد لكل متغير
                              </span>
                            </h5>
                            <div className="flex items-center gap-2">
                              <div className="flex items-center gap-1.5 rounded-xl border border-[#F0D4D8] bg-[#FFF8F5] p-1">
                                <input
                                  type="number"
                                  min="0"
                                  value={bulkVariantPrice}
                                  onChange={e => setBulkVariantPrice(e.target.value)}
                                  onKeyDown={e => { if (e.key === 'Enter') applyBulkVariantPrice() }}
                                  placeholder="السعر للجميع"
                                  className="w-24 bg-white border border-[#F0D4D8] rounded-lg px-2 py-1.5 text-[10px] text-[#2D1215] outline-none focus:border-[#C41E3A] font-mono text-center"
                                  aria-label="سعر جميع المتغيرات"
                                />
                                <button
                                  type="button"
                                  onClick={applyBulkVariantPrice}
                                  disabled={!bulkVariantPrice || Number(bulkVariantPrice) <= 0}
                                  className="rounded-lg bg-[#FFF0F3] px-2.5 py-1.5 text-[10px] font-bold text-[#C41E3A] transition-colors hover:bg-[#C41E3A] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                  تطبيق للجميع
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={() => setVariants([])}
                                className="text-[11px] font-bold text-red-500 hover:underline"
                              >
                                إعادة تعيين المتغيرات
                              </button>
                            </div>
                          </div>

                          <div className="overflow-x-auto border border-[#F0D4D8] rounded-2xl bg-white shadow-2xs">
                            <table className="w-full text-right text-xs border-collapse min-w-[780px]">
                              <thead>
                                <tr className="bg-[#FFF8F5] border-b border-[#F0D4D8] text-[#2D1215]">
                                  <th className="py-3 px-3.5 font-bold">المتغير / التركيبة</th>
                                  <th className="py-3 px-2 font-bold w-16 text-center">الصورة</th>
                                  <th className="py-3 px-3 font-bold w-24">السعر (₪)</th>
                                  <th className="py-3 px-3 font-bold w-24">تخفيض (₪)</th>
                                  <th className="py-3 px-3 font-bold w-24">اللون / كود</th>
                                  <th className="py-3 px-3 font-bold text-center w-12">حذف</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#F0D4D8]">
                                {variants.map(v => {
                                  const availableImgs = [
                                    ...savedImageUrls.map((url, i) => ({ url, label: `صورة ${i + 1}` })),
                                    ...pendingImages.map((img, i) => ({ url: img.preview, label: `صورة قيد الرفع ${i + 1}` })),
                                  ]

                                  return (
                                    <tr key={v.id} className="hover:bg-[#FFF8F5]/60 transition-colors">
                                      <td className="py-2.5 px-3.5">
                                        <strong className="text-xs text-[#2D1215] block">{v.title}</strong>
                                      </td>
                                      <td className="py-2 px-2 text-center">
                                        <div className="relative inline-block group">
                                          <div className="w-9 h-9 rounded-lg border border-[#F0D4D8] overflow-hidden bg-[#FFF8F5] flex items-center justify-center shrink-0">
                                            {v.imageUrl ? (
                                              <img src={v.imageUrl} alt="" className="w-full h-full object-cover" />
                                            ) : (
                                              <ImageIcon className="w-4 h-4 text-[#B07080]" />
                                            )}
                                          </div>
                                          <SelectMenu
                                            value={v.imageUrl || ''}
                                            onChange={value => updateVariantField(v.id, 'imageUrl', value || undefined)}
                                            options={[{ value: '', label: 'بدون صورة' }, ...availableImgs.map(img => ({ value: img.url, label: img.label }))]}
                                            variant="admin"
                                            className="absolute inset-0 w-full h-full opacity-0"
                                            ariaLabel="اختر صورة المتغير"
                                          />
                                        </div>
                                      </td>
                                      <td className="py-2 px-2">
                                        <input
                                          type="number"
                                          min="0"
                                          value={v.price}
                                          onChange={e => updateVariantField(v.id, 'price', Number(e.target.value))}
                                          className="w-full bg-[#FFF8F5] border border-[#F0D4D8] rounded-lg px-2 py-1.5 text-xs text-[#2D1215] outline-none focus:border-[#C41E3A] font-mono text-center"
                                        />
                                      </td>
                                      <td className="py-2 px-2">
                                        <input
                                          type="number"
                                          min="0"
                                          value={v.salePrice ?? ''}
                                          onChange={e => updateVariantField(v.id, 'salePrice', e.target.value ? Number(e.target.value) : undefined)}
                                          placeholder="—"
                                          className="w-full bg-[#FFF8F5] border border-[#F0D4D8] rounded-lg px-2 py-1.5 text-xs text-red-600 outline-none focus:border-[#C41E3A] font-mono text-center placeholder:text-gray-300"
                                        />
                                      </td>
                                      <td className="py-2 px-2">
                                        <div className="flex items-center gap-1.5">
                                          <input
                                            type="color"
                                            value={v.colorHex || '#C41E3A'}
                                            onChange={e => updateVariantField(v.id, 'colorHex', e.target.value)}
                                            className="w-6 h-6 rounded-md border border-[#F0D4D8] p-0 cursor-pointer"
                                            title="اختر كود اللون"
                                          />
                                          <input
                                            type="text"
                                            value={v.colorHex ?? ''}
                                            onChange={e => updateVariantField(v.id, 'colorHex', e.target.value)}
                                            placeholder="#hex"
                                            dir="ltr"
                                            className="w-14 bg-[#FFF8F5] border border-[#F0D4D8] rounded-lg px-1 py-1 text-[10px] text-[#2D1215] outline-none font-mono text-center"
                                          />
                                        </div>
                                      </td>
                                      <td className="py-2 px-3 text-center">
                                        <button
                                          type="button"
                                          onClick={() => removeVariant(v.id)}
                                          className="text-[#B07080] hover:text-red-600 transition-colors p-1 cursor-pointer"
                                          title="حذف هذا المتغير"
                                        >
                                          <X className="w-4 h-4" />
                                        </button>
                                      </td>
                                    </tr>
                                  )
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>}

              </div>

            </form>

            {/* Submit Footer - fixed outside scrollable area */}
            <div className="px-5 sm:px-6 pb-5 sm:pb-6 pt-4 border-t border-[#F0D4D8] bg-white flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={handleCloseForm}
                disabled={uploading}
                className="flex-1 rounded-xl border border-[#F0D4D8] text-sm font-semibold text-[#7A4A50] hover:bg-[#FFF0F3] py-3 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                إلغاء
              </button>
              <button
                type="submit"
                form="product-form"
                disabled={uploading}
                className="flex-1 rounded-xl bg-[#C41E3A] hover:bg-[#A01729] text-white text-sm font-bold py-3 shadow-sm transition-all disabled:opacity-50"
              >
                {uploading ? 'جارٍ الحفظ...' : editing ? 'حفظ التعديلات' : 'إضافة المنتج'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* ── Image Delete Confirmation Modal ── */}
      {imageDeleteTarget && (
        <Modal onClose={() => setImageDeleteTarget(null)} size="sm">
          <div className="p-6 sm:p-8 text-center">
            <div className="w-14 h-14 rounded-2xl bg-red-500/10 text-red-400 flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-6 h-6 stroke-[2]" />
            </div>
            <h3 className="font-serif text-2xl font-bold text-[#2D1215] m-0 mb-2" style={{ fontFamily: 'Cairo, sans-serif' }}>
              حذف الصورة؟
            </h3>
            {imageDeletePreview && (
              <img
                src={imageDeletePreview}
                alt="الصورة المحددة للحذف"
                className="w-24 h-24 rounded-xl object-cover border border-[#F0D4D8] mx-auto mb-4"
              />
            )}
            <p className="text-xs text-[#7A4A50] mb-6 leading-relaxed">
              هل أنت متأكد من إزالة هذه الصورة من مسودة المنتج؟ يمكنك إضافة صورة بديلة قبل الحفظ.
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setImageDeleteTarget(null)}
                className="flex-1 py-3 rounded-xl border border-[#F0D4D8] text-sm font-semibold text-[#7A4A50] hover:bg-[#FFF0F3] transition-colors"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={confirmImageDelete}
                className="flex-1 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold shadow-xs transition-colors"
              >
                نعم، احذفها
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* ── Delete Confirmation Modal ── */}
      {deleteId && (
        <Modal onClose={() => !isDeleting && setDeleteId(null)} size="sm">
          <div className="p-6 sm:p-8 text-center">
            <div className="w-14 h-14 rounded-2xl bg-red-500/10 text-red-400 flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-6 h-6 stroke-[2]" />
            </div>
            <h3 className="font-serif text-2xl font-bold text-[#2D1215] m-0 mb-2" style={{ fontFamily: 'Cairo, sans-serif' }}>
              حذف المنتج؟
            </h3>
            <p className="text-xs text-[#7A4A50] mb-6 leading-relaxed">
              هل أنت متأكد من حذف هذا المنتج نهائياً؟ لا يمكن التراجع عن هذا الإجراء.
            </p>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setDeleteId(null)}
                disabled={isDeleting}
                className="flex-1 py-3 rounded-xl border border-[#F0D4D8] text-sm font-semibold text-[#7A4A50] hover:bg-[#FFF0F3] transition-colors disabled:opacity-50"
              >
                إلغاء
              </button>
              <button
                onClick={confirmDelete}
                disabled={isDeleting}
                className="flex-1 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold shadow-xs transition-colors disabled:opacity-60"
              >
                {isDeleting ? 'جارٍ الحذف...' : 'نعم، احذف'}
              </button>
            </div>
          </div>
        </Modal>
      )}

    </div>
  )
}

import { useState, useRef, type ChangeEvent, type FormEvent } from 'react'
import { Plus, Edit3, Trash2, Layers, X, AlertCircle, Upload, Link as LinkIcon, Image as ImageIcon, Loader2, ArrowUp, ArrowDown } from 'lucide-react'
import type { Category, AdminUser, Product } from '../../types'
import { uploadCategoryImage } from '../../dataService'
import Modal from '../ui/Modal'
import SelectMenu from '../ui/SelectMenu'
import AdminImageInfo, { ImageSizeBadge } from './AdminImageInfo'
import AdminLoadingState from './AdminLoadingState'

interface Props {
  categories: Category[]
  loading?: boolean
  products: Product[]
  user?: AdminUser
  onAdd: (c: Category) => Promise<void>
  onUpdate: (c: Category) => Promise<void>
  onDelete: (id: string) => Promise<void>
  onMoveAndDelete: (sourceId: string, targetId: string) => Promise<void>
  onReorder: (updates: Category[]) => Promise<void>
  notify: (msg: string, type?: 'success' | 'error') => void
}

const EMPTY_CAT: Omit<Category, 'id'> = {
  name: '',
  slug: '',
  parentId: '',
  description: '',
  imageUrl: '',
  isVisible: true,
  order: 1,
}

export default function AdminCategories({ categories, loading = false, products, user, onAdd, onUpdate, onDelete, onMoveAndDelete, onReorder, notify }: Props) {
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState<Category | null>(null)
  const [draft, setDraft] = useState(EMPTY_CAT)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [movingId, setMovingId] = useState<string | null>(null)
  const [moveTargetId, setMoveTargetId] = useState('')

  // Image Upload States
  const [imageMode, setImageMode] = useState<'upload' | 'url'>('upload')
  const [pendingImageFile, setPendingImageFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string>('')
  const [uploading, setUploading] = useState(false)
  const [confirmImageRemoval, setConfirmImageRemoval] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  function openNew() {
    setEditing(null)
    setDraft({ ...EMPTY_CAT, order: categories.length + 1 })
    setPendingImageFile(null)
    setPreviewUrl('')
    setImageMode('upload')
    setConfirmImageRemoval(false)
    setShowModal(true)
  }

  function openEdit(c: Category) {
    setEditing(c)
    setDraft({
      name: c.name,
      slug: c.slug,
      parentId: c.parentId ?? '',
      description: c.description ?? '',
      imageUrl: c.imageUrl ?? '',
      isVisible: c.isVisible,
      order: c.order,
    })
    setPendingImageFile(null)
    setPreviewUrl(c.imageUrl ?? '')
    setImageMode(c.imageUrl ? 'url' : 'upload')
    setConfirmImageRemoval(false)
    setShowModal(true)
  }

  function handleCloseModal() {
    if (uploading) return
    setShowModal(false)
    setEditing(null)
    setPendingImageFile(null)
    setPreviewUrl('')
    setConfirmImageRemoval(false)
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      notify('يرجى اختيار ملف صورة صالح (JPG, PNG, WEBP...)', 'error')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      notify('حجم الصورة كبير جداً، الحد الأقصى هو 5 ميغابايت', 'error')
      return
    }
    setPendingImageFile(file)
    setPreviewUrl(URL.createObjectURL(file))
    setDraft(d => ({ ...d, imageUrl: '' }))
  }

  function handleRemoveImage() {
    setPendingImageFile(null)
    setPreviewUrl('')
    setDraft(d => ({ ...d, imageUrl: '' }))
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  function requestImageRemoval() {
    if (!previewUrl && !draft.imageUrl?.trim()) return
    setConfirmImageRemoval(true)
  }

  function confirmImageRemovalAction() {
    handleRemoveImage()
    setConfirmImageRemoval(false)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (uploading) return
    if (!draft.name.trim()) {
      notify('الرجاء كتابة اسم القسم', 'error')
      return
    }

    const slug = draft.slug.trim() || draft.name.trim().toLowerCase().replace(/\s+/g, '-')
    let finalImageUrl = draft.imageUrl?.trim() || ''
    setUploading(true)

    try {
      if (pendingImageFile) {
        if (!user?.idToken) {
          notify('يتطلب رفع الصورة من الجهاز تسجيل الدخول كمسؤول في فايربيس', 'error')
          return
        }
        try {
          finalImageUrl = await uploadCategoryImage(pendingImageFile, user.idToken)
          setPendingImageFile(null)
          setDraft(current => ({ ...current, imageUrl: finalImageUrl }))
          setPreviewUrl(finalImageUrl)
          if (fileInputRef.current) fileInputRef.current.value = ''
        } catch (uploadError) {
          console.error('Category image upload error:', uploadError)
          const message = uploadError instanceof Error ? uploadError.message : 'فشل رفع الصورة إلى السيرفر'
          notify(message, 'error')
          return
        }
      }

      try {
        if (editing) {
          await onUpdate({
            ...editing,
            name: draft.name.trim(),
            slug,
            parentId: draft.parentId || undefined,
            description: draft.description?.trim(),
            imageUrl: finalImageUrl,
            isVisible: draft.isVisible,
            order: Number(draft.order),
          })
        } else {
          await onAdd({
            id: `cat-${Date.now()}`,
            name: draft.name.trim(),
            slug,
            parentId: draft.parentId || undefined,
            description: draft.description?.trim(),
            imageUrl: finalImageUrl,
            isVisible: draft.isVisible,
            order: Number(draft.order),
            createdAt: new Date().toISOString(),
          })
        }
      } catch (saveError) {
        console.error('Category save error:', saveError)
        return
      }

      setShowModal(false)
      setEditing(null)
      setPendingImageFile(null)
      setPreviewUrl('')
      setConfirmImageRemoval(false)
    } finally {
      setUploading(false)
    }
  }

  function openDeleteDialog(id: string) {
    setDeleteId(id)
    setMoveTargetId(categories.find(category => category.id !== id)?.id ?? '')
  }

  async function confirmDelete() {
    if (!deleteId || isDeleting) return
    setIsDeleting(true)
    try {
      if (linkedProducts.length > 0) {
        if (!moveTargetId) {
          notify('اختر قسماً بديلاً أولاً لنقل المنتجات.', 'error')
          return
        }
        await onMoveAndDelete(deleteId, moveTargetId)
      } else {
        await onDelete(deleteId)
      }
      setDeleteId(null)
      setMoveTargetId('')
    } catch {
      // Parent shows the database error and keeps the category unchanged.
    } finally {
      setIsDeleting(false)
    }
  }

  const categoryToDelete = categories.find(category => category.id === deleteId)
  const linkedProducts = deleteId ? products.filter(product => product.categoryId === deleteId) : []
  const linkedSubcategories = deleteId ? categories.filter(category => category.parentId === deleteId) : []
  const targetCategories = deleteId ? categories.filter(category => category.id !== deleteId) : []
  const parentCategories = categories.filter(category => !category.parentId && category.id !== editing?.id)
  const sortedCategories = [...categories].sort((a, b) => a.order - b.order)
  const categoryGroups = sortedCategories
    .filter(category => !category.parentId)
    .map(parent => ({
      parent,
      children: sortedCategories.filter(category => category.parentId === parent.id),
    }))

  // Keep orphaned subcategories visible instead of losing them from the management screen.
  const orphanedCategories = sortedCategories.filter(category =>
    category.parentId && !categories.some(parent => parent.id === category.parentId)
  )
  const groupedParents = categoryGroups.filter(group => group.children.length > 0)
  const standaloneCategories = sortedCategories.filter(category =>
    !category.parentId && !categoryGroups.some(group => group.parent.id === category.id && group.children.length > 0)
  )

  async function moveCategory(category: Category, direction: 'up' | 'down') {
    if (movingId) return
    const siblings = sortedCategories
      .filter(item => (item.parentId ?? '') === (category.parentId ?? ''))
      .sort((a, b) => a.order - b.order)
    const currentIndex = siblings.findIndex(item => item.id === category.id)
    const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1
    const target = siblings[targetIndex]
    if (!target) return

    const reorderedSiblings = [...siblings]
    reorderedSiblings.splice(currentIndex, 1)
    reorderedSiblings.splice(targetIndex, 0, category)

    setMovingId(category.id)
    try {
      // Normalize the whole sibling list so duplicate/old order values cannot
      // prevent the new position from appearing in the store.
      await onReorder(reorderedSiblings.map((item, index) => ({ ...item, order: index + 1 })))
      notify('تم حفظ ترتيب الأقسام بنجاح ✓', 'success')
    } catch {
      notify('تعذر حفظ ترتيب الأقسام. حاول مرة أخرى.', 'error')
    } finally {
      setMovingId(null)
    }
  }

  function renderCategoryTable(rows: Category[], siblings: Category[]) {
    return (
      <div className="overflow-x-auto">
        <table className="w-full text-right text-xs min-w-[760px]">
          <thead className="bg-white text-[#7A4A50] font-bold border-b border-[#F0D4D8]">
            <tr>
              <th className="p-4 w-24 text-center">الترتيب</th>
              <th className="p-4">القسم</th>
              <th className="p-4">القسم الرئيسي</th>
              <th className="p-4">الرابط</th>
              <th className="p-4">الحالة</th>
              <th className="p-4 text-center">الإجراءات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F8E8EB]">
            {rows.map(cat => {
              const isChild = !!cat.parentId
              const categorySiblings = isChild
                ? siblings.filter(item => item.parentId === cat.parentId)
                : siblings.filter(item => !item.parentId)
              const position = categorySiblings.findIndex(item => item.id === cat.id)
              return (
                <tr key={cat.id} className={`hover:bg-[#FFF0F3]/40 transition-colors ${isChild ? 'bg-[#FFFCFA]' : ''}`}>
                  <td className="p-4">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => moveCategory(cat, 'up')}
                        disabled={position <= 0 || !!movingId}
                        className="w-7 h-7 rounded-lg border border-[#F0D4D8] hover:border-[#C41E3A] text-[#7A4A50] hover:text-[#C41E3A] flex items-center justify-center transition-all disabled:opacity-20 disabled:cursor-not-allowed cursor-pointer"
                        title="تحريك لأعلى"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-[11px] font-mono font-bold text-[#B07080] min-w-5 text-center">#{position + 1}</span>
                      <button
                        type="button"
                        onClick={() => moveCategory(cat, 'down')}
                        disabled={position < 0 || position >= categorySiblings.length - 1 || !!movingId}
                        className="w-7 h-7 rounded-lg border border-[#F0D4D8] hover:border-[#C41E3A] text-[#7A4A50] hover:text-[#C41E3A] flex items-center justify-center transition-all disabled:opacity-20 disabled:cursor-not-allowed cursor-pointer"
                        title="تحريك لأسفل"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                  <td className="p-4">
                    <div className="flex items-center gap-3">
                      {cat.imageUrl ? (
                        <img src={cat.imageUrl} alt="" className="w-10 h-10 rounded-xl object-cover border border-[#F0D4D8] shrink-0" />
                      ) : (
                        <div className="w-10 h-10 rounded-xl bg-[#FFF8F5] border border-[#F0D4D8] flex items-center justify-center text-[#B07080] shrink-0"><Layers className="w-4 h-4" /></div>
                      )}
                      <div className="min-w-0">
                        <p className={`m-0 text-sm ${isChild ? 'font-medium text-[#5E3038]' : 'font-bold text-[#2D1215]'}`}>
                          {isChild && <span className="text-[#C41E3A] ml-1">↳</span>}{cat.name}
                        </p>
                        {cat.description && <p className="text-[10px] text-[#B07080] m-0 mt-0.5 max-w-xs truncate">{cat.description}</p>}
                      </div>
                    </div>
                  </td>
                  <td className="p-4">
                    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-bold ${isChild ? 'bg-[#FFF0F3] text-[#C41E3A]' : 'bg-[#FFF8F5] text-[#7A4A50]'}`}>
                      {isChild ? categories.find(parent => parent.id === cat.parentId)?.name ?? 'قسم محذوف' : '— قسم رئيسي —'}
                    </span>
                  </td>
                  <td className="p-4 text-[#C41E3A]" dir="ltr">/{cat.slug}</td>
                  <td className="p-4">
                    <span className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold ${cat.isVisible ? 'bg-emerald-50 text-emerald-800 border border-emerald-300' : 'bg-gray-100 text-gray-700 border border-gray-200'}`}>
                      {cat.isVisible ? 'ظاهر' : 'مخفي'}
                    </span>
                  </td>
                  <td className="p-4">
                    <div className="flex items-center justify-center gap-2">
                      <button onClick={() => openEdit(cat)} className="w-8 h-8 rounded-lg border border-[#F0D4D8] hover:border-[#C41E3A] text-[#7A4A50] hover:text-[#C41E3A] flex items-center justify-center transition-colors cursor-pointer" title="تعديل القسم"><Edit3 className="w-4 h-4" /></button>
                      <button onClick={() => openDeleteDialog(cat.id)} className="w-8 h-8 rounded-lg border border-[#F0D4D8] hover:border-red-500/40 text-[#7A4A50] hover:text-red-400 hover:bg-red-500/10 flex items-center justify-center transition-colors cursor-pointer" title="حذف القسم"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    )
  }

  if (loading) return <AdminLoadingState label="الأقسام" />

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in">
      
      {/* Page Header */}
      <div className="bg-white rounded-3xl border border-[#F0D4D8] p-4 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div>
          <div className="eyebrow mb-1">
            <Layers className="w-3.5 h-3.5 text-[#C41E3A]" />
            <span>هيكلية الأقسام والتبويبات</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-normal text-[#2D1215] m-0" style={{ fontFamily: 'Cairo, sans-serif' }}>
            إدارة أقسام المتجر
          </h1>
          <p className="text-xs text-[#7A4A50] m-0 mt-1">
            تنظيم مجموعات وتصنيفات المنتجات وتحديد ظهورها وترتيبها في الواجهة.
          </p>
        </div>

        <button
          onClick={openNew}
          className="rounded-full bg-[#C41E3A] hover:bg-[#A01729] text-white text-xs font-bold px-6 py-3 flex items-center justify-center gap-2 shadow-xs hover:shadow-md transition-all shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة قسم جديد</span>
        </button>
      </div>

      {/* Standalone main categories share one table; grouped sections are only used when children exist. */}
      <div className="space-y-5">
        {standaloneCategories.length > 0 && (
          <section className="bg-white rounded-2xl sm:rounded-3xl border border-[#F0D4D8] overflow-hidden shadow-xs">
            {renderCategoryTable(standaloneCategories, sortedCategories)}
          </section>
        )}

        {groupedParents.map(({ parent, children }) => (
          <section key={parent.id} className="bg-white rounded-2xl sm:rounded-3xl border border-[#F0D4D8] overflow-hidden shadow-xs">
            <div className="bg-[#FFF8F5] px-5 py-4 sm:px-6 border-b border-[#F0D4D8] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {parent.imageUrl ? <img src={parent.imageUrl} alt="" className="w-10 h-10 rounded-xl object-cover border border-[#F0D4D8] shrink-0" /> : (
                  <div className="w-10 h-10 rounded-xl bg-white border border-[#F0D4D8] flex items-center justify-center text-[#C41E3A] shrink-0"><Layers className="w-4 h-4" /></div>
                )}
                <div className="min-w-0">
                  <h2 className="font-bold text-sm sm:text-base text-[#2D1215] m-0 truncate">{parent.name}</h2>
                  <p className="text-[10px] text-[#B07080] m-0 mt-0.5">قسم رئيسي · {children.length} أقسام فرعية</p>
                </div>
              </div>
              <button type="button" onClick={() => openEdit(parent)} className="rounded-xl border border-[#F0D4D8] hover:border-[#C41E3A] bg-white text-[#7A4A50] hover:text-[#C41E3A] text-xs font-semibold px-3 py-2 flex items-center gap-1.5 transition-colors cursor-pointer shrink-0">
                <Edit3 className="w-3.5 h-3.5" /><span className="hidden sm:inline">تعديل القسم الرئيسي</span>
              </button>
            </div>
            {renderCategoryTable([parent, ...children], sortedCategories)}
          </section>
        ))}

        {orphanedCategories.length > 0 && (
          <section className="bg-white rounded-2xl border border-amber-200 overflow-hidden shadow-xs">
            <div className="bg-amber-50 px-5 py-3 border-b border-amber-200 text-xs font-bold text-amber-800">أقسام فرعية بلا قسم رئيسي</div>
            <div className="divide-y divide-[#F8E8EB]">
              {orphanedCategories.map(cat => <div key={cat.id} className="p-4 flex items-center justify-between gap-3"><span className="text-sm font-bold text-[#2D1215]">↳ {cat.name}</span><button onClick={() => openEdit(cat)} className="text-xs font-bold text-[#C41E3A] hover:underline">تعيين القسم الرئيسي</button></div>)}
            </div>
          </section>
        )}
      </div>

      {/* Category Modal (Add / Edit) */}
      {showModal && (
        <Modal onClose={handleCloseModal} size="lg" structured className="p-0 border border-[#F0D4D8]">
          <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
            
            {/* Modal Header */}
            <div className="bg-[#FFF8F5] p-5 sm:p-6 lg:px-8 border-b border-[#F0D4D8] flex items-center justify-between shrink-0">
              <div>
                <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#2D1215] m-0" style={{ fontFamily: 'Cairo, sans-serif' }}>
                  {editing ? 'تعديل بيانات القسم' : 'إضافة قسم جديد'}
                </h3>
                <p className="text-xs text-[#7A4A50] m-0 mt-0.5">
                  تنظيم بيانات القسم، الرابط، والصورة التوضيحية لظهورها في المتجر
                </p>
              </div>
              <button
                type="button"
                onClick={handleCloseModal}
                disabled={uploading}
                className="w-9 h-9 rounded-xl border border-[#F0D4D8] hover:bg-white text-[#7A4A50] hover:text-[#2D1215] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                aria-label="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 sm:p-7 lg:p-8 overflow-y-auto flex-1 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                <div>
                  <label className="block text-xs font-semibold text-[#2D1215] mb-1.5">
                    اسم القسم <span className="text-red-500">*</span>
                  </label>
                  <input
                    required
                    value={draft.name}
                    onChange={e => setDraft(d => ({ ...d, name: e.target.value }))}
                    placeholder="مثلاً: هدايا، ألعاب، باكيجات وتغليف"
                    className="w-full bg-[#FFF8F5] border border-[#F0D4D8] rounded-xl px-3.5 py-2.5 text-xs text-[#2D1215] outline-none focus:border-[#C41E3A] focus:bg-white transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#2D1215] mb-1.5">
                    الرابط الدائم (Slug)
                  </label>
                  <input
                    value={draft.slug}
                    onChange={e => setDraft(d => ({ ...d, slug: e.target.value }))}
                    placeholder="gifts-packages"
                    dir="ltr"
                    className="w-full bg-[#FFF8F5] border border-[#F0D4D8] rounded-xl px-3.5 py-2.5 text-xs text-[#2D1215] outline-none focus:border-[#C41E3A] focus:bg-white transition-all text-left"
                  />
                </div>
              </div>

              {/* ── Image Upload & Selection Area ── */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#2D1215]">
                      صورة أو لوجو القسم (يظهر كأيقونة دائرية في المتجر)
                    </label>
                  </div>
                  <div className="flex items-center gap-1 bg-[#FFF8F5] p-1 rounded-lg border border-[#F0D4D8]">
                    <button
                      type="button"
                      onClick={() => setImageMode('upload')}
                      className={`text-[11px] px-2.5 py-1 rounded-md font-medium transition-all flex items-center gap-1 cursor-pointer ${
                        imageMode === 'upload' ? 'bg-[#C41E3A] text-white shadow-xs' : 'text-[#7A4A50] hover:text-[#2D1215]'
                      }`}
                    >
                      <Upload className="w-3 h-3" />
                      <span>رفع من الجهاز</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setImageMode('url')}
                      className={`text-[11px] px-2.5 py-1 rounded-md font-medium transition-all flex items-center gap-1 cursor-pointer ${
                        imageMode === 'url' ? 'bg-[#C41E3A] text-white shadow-xs' : 'text-[#7A4A50] hover:text-[#2D1215]'
                      }`}
                    >
                      <LinkIcon className="w-3 h-3" />
                      <span>رابط مباشر</span>
                    </button>
                  </div>
                </div>

                {imageMode === 'upload' ? (
                  <div className="space-y-3">
                    <input
                      type="file"
                      ref={fileInputRef}
                      accept="image/*"
                      onChange={handleFileChange}
                      className="hidden"
                    />

                    {previewUrl ? (
                      <div className="relative rounded-2xl overflow-hidden border border-[#F0D4D8] bg-[#FFF8F5] p-3 flex items-center gap-3">
                        <div className="w-20 h-20 rounded-full overflow-hidden bg-white border-2 border-[#F0D4D8] shrink-0 shadow-xs">
                          <img
                            src={previewUrl}
                            alt="معاينة أيقونة القسم"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-[#2D1215] truncate">
                              {pendingImageFile ? pendingImageFile.name : 'الصورة الحالية للقسم'}
                            </span>
                            <ImageSizeBadge src={previewUrl} file={pendingImageFile} />
                          </div>
                          {pendingImageFile && (
                            <span className="text-[11px] text-[#7A4A50] block mt-0.5">
                              جاهزة للرفع عند الحفظ
                            </span>
                          )}
                          <div className="flex items-center gap-2 mt-2">
                            <button
                              type="button"
                              onClick={() => fileInputRef.current?.click()}
                              className="text-[11px] font-semibold text-[#C41E3A] hover:underline cursor-pointer"
                            >
                              استبدال الصورة
                            </button>
                            <span className="text-gray-300">•</span>
                            <button
                              type="button"
                              onClick={requestImageRemoval}
                              className="text-[11px] font-semibold text-red-400 hover:underline cursor-pointer"
                            >
                              إزالة
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div
                        onClick={() => fileInputRef.current?.click()}
                        onDragOver={e => { e.preventDefault(); e.stopPropagation() }}
                        onDrop={e => {
                          e.preventDefault()
                          e.stopPropagation()
                          const file = e.dataTransfer.files?.[0]
                          if (file && file.type.startsWith('image/')) {
                            setPendingImageFile(file)
                            setPreviewUrl(URL.createObjectURL(file))
                            setDraft(d => ({ ...d, imageUrl: '' }))
                          }
                        }}
                        className="border-2 border-dashed border-[#F0D4D8] hover:border-[#C41E3A] bg-[#FFF8F5]/60 hover:bg-[#FFF0F3] rounded-2xl p-6 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-2"
                      >
                        <div className="w-10 h-10 rounded-full bg-white text-[#C41E3A] flex items-center justify-center shadow-xs">
                          <Upload className="w-5 h-5" />
                        </div>
                        <p className="text-xs font-bold text-[#2D1215] m-0">
                          انقر هنا لاختيار صورة من جهازك أو اسحبها وأفلتها
                        </p>
                        <span className="text-[11px] text-[#B07080]">
                          يدعم PNG, JPG, WEBP حتى 5 ميغابايت
                        </span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2">
                    <input
                      value={draft.imageUrl}
                      onChange={e => {
                        setDraft(d => ({ ...d, imageUrl: e.target.value }))
                        setPreviewUrl(e.target.value)
                        setPendingImageFile(null)
                      }}
                      placeholder="https://images.unsplash.com/..."
                      dir="ltr"
                      className="w-full bg-[#FFF8F5] border border-[#F0D4D8] rounded-xl px-3.5 py-2.5 text-xs text-[#2D1215] outline-none focus:border-[#C41E3A] focus:bg-white transition-all text-left"
                    />
                    {draft.imageUrl && (
                      <div className="flex items-center gap-2 pt-1">
                        <img
                          src={draft.imageUrl}
                          alt="معاينة"
                          className="w-10 h-10 rounded-lg object-cover border border-[#F0D4D8]"
                          onError={(e) => { (e.target as HTMLElement).style.display = 'none' }}
                        />
                        <span className="text-[11px] text-emerald-700 font-bold">تم ضبط الرابط للمعاينة</span>
                            <ImageSizeBadge src={draft.imageUrl} measureRemote />
                        <button
                          type="button"
                          onClick={requestImageRemoval}
                          className="ms-auto text-[11px] font-semibold text-red-400 hover:underline cursor-pointer"
                        >
                          إزالة الصورة
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#2D1215] mb-1.5">
                  وصف مختصر
                </label>
                <textarea
                  rows={2}
                  value={draft.description}
                  onChange={e => setDraft(d => ({ ...d, description: e.target.value }))}
                  placeholder="مجموعة مختارة من التصاميم..."
                  className="w-full bg-[#FFF8F5] border border-[#F0D4D8] rounded-xl px-3.5 py-2.5 text-xs text-[#2D1215] outline-none focus:border-[#C41E3A] focus:bg-white transition-all resize-none"
                />
              </div>

              <div className="rounded-2xl border border-[#F0D4D8] bg-[#FFF8F5] p-4">
                <label className="block text-xs font-semibold text-[#2D1215] mb-1.5">
                  القسم الرئيسي <span className="text-[#B07080] font-normal">(اختياري)</span>
                </label>
                <SelectMenu
                  value={draft.parentId ?? ''}
                  options={parentCategories.map(category => ({ value: category.id, label: category.name }))}
                  onChange={parentId => setDraft(d => ({ ...d, parentId }))}
                  placeholder="قسم رئيسي — يترك فارغاً للقسم الأساسي"
                  variant="admin"
                  className="w-full"
                  ariaLabel="القسم الرئيسي"
                />
                <p className="text-[10px] text-[#7A4A50] mt-2 mb-0">اختره فقط إذا كان هذا القسم فرعاً داخل قسم أكبر. يفضل الاكتفاء بمستوى فرعي واحد لسهولة التصفح.</p>
              </div>

              <div className="pt-1">
                <label className="flex items-center gap-2 cursor-pointer bg-[#FFF8F5] p-2.5 rounded-xl w-full sm:w-auto">
                  <input
                    type="checkbox"
                    checked={draft.isVisible}
                    onChange={e => setDraft(d => ({ ...d, isVisible: e.target.checked }))}
                    className="w-4 h-4 rounded text-[#C41E3A] focus:ring-[#38BDF8]"
                  />
                  <span className="text-xs font-semibold text-[#2D1215]">ظاهر في المتجر للعملاء</span>
                </label>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 sm:px-8 border-t border-[#F0D4D8] bg-[#FFF8F5] flex items-center justify-end gap-3 shrink-0">
              <button
                type="button"
                disabled={uploading}
                onClick={handleCloseModal}
                className="rounded-xl border border-[#F0D4D8] bg-white text-xs font-semibold text-[#7A4A50] hover:bg-[#FFF0F3] px-5 py-2.5 cursor-pointer disabled:opacity-50"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={uploading}
                className="rounded-xl bg-[#C41E3A] hover:bg-[#A01729] text-white text-xs font-bold px-7 py-2.5 shadow-sm transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {uploading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جارٍ رفع الصورة والحفظ...</span>
                  </>
                ) : (
                  <span>{editing ? 'حفظ التعديلات' : 'إضافة القسم'}</span>
                )}
              </button>
            </div>

          </form>
        </Modal>
      )}

      {/* Image Remove Confirmation */}
      {confirmImageRemoval && (
        <Modal onClose={() => !uploading && setConfirmImageRemoval(false)} size="sm">
          <div className="p-6 sm:p-8 text-center">
            <div className="w-14 h-14 rounded-2xl bg-red-500/10 text-red-400 flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-6 h-6 stroke-[2]" />
            </div>
            <h3 className="font-serif text-2xl font-bold text-[#2D1215] m-0 mb-2" style={{ fontFamily: 'Cairo, sans-serif' }}>
              إزالة صورة القسم؟
            </h3>
            {previewUrl && (
              <img
                src={previewUrl}
                alt="الصورة المحددة للإزالة"
                className="w-24 h-24 rounded-xl object-cover border border-[#F0D4D8] mx-auto mb-4"
              />
            )}
            <p className="text-xs text-[#7A4A50] mb-6 leading-relaxed">
              هل أنت متأكد من إزالة الصورة من مسودة القسم؟ يمكنك إضافة صورة بديلة قبل الحفظ.
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setConfirmImageRemoval(false)}
                disabled={uploading}
                className="flex-1 py-2.5 rounded-xl border border-[#F0D4D8] text-xs font-semibold text-[#7A4A50] hover:bg-[#FFF0F3] disabled:opacity-50"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={confirmImageRemovalAction}
                disabled={uploading}
                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-xs transition-colors disabled:opacity-60"
              >
                نعم، أزيليها
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Delete Confirmation */}
      {deleteId && (
        <Modal onClose={() => !isDeleting && setDeleteId(null)} size="sm">
          <div className="p-6 sm:p-8 text-center">
            <div className="w-14 h-14 rounded-2xl bg-red-500/10 text-red-400 flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-6 h-6 stroke-[2]" />
            </div>
            <h3 className="font-serif text-2xl font-bold text-[#2D1215] m-0 mb-2" style={{ fontFamily: 'Cairo, sans-serif' }}>
              {linkedSubcategories.length > 0 ? 'القسم يحتوي على أقسام فرعية' : linkedProducts.length > 0 ? 'القسم يحتوي على منتجات' : 'حذف القسم؟'}
            </h3>
            {linkedSubcategories.length > 0 ? (
              <>
                <p className="text-xs text-[#7A4A50] mb-4 leading-relaxed">
                  يحتوي «{categoryToDelete?.name}» على {linkedSubcategories.length} قسم فرعي. انقل هذه الأقسام إلى قسم رئيسي آخر أو عدّلها لتصبح أقساماً أساسية قبل الحذف.
                </p>
                <div className="flex flex-wrap justify-center gap-1.5 mb-2">
                  {linkedSubcategories.map(category => <span key={category.id} className="rounded-full bg-[#FFF0F3] text-[#C41E3A] px-2.5 py-1 text-[10px] font-bold">{category.name}</span>)}
                </div>
              </>
            ) : linkedProducts.length > 0 ? (
              <>
                <p className="text-xs text-[#7A4A50] mb-4 leading-relaxed">
                  يحتوي «{categoryToDelete?.name}» على {linkedProducts.length} منتج. لا يمكن حذفه قبل نقل المنتجات إلى قسم آخر.
                </p>
                <label className="block text-xs font-semibold text-[#2D1215] text-right mb-1.5">
                  القسم البديل لنقل المنتجات
                </label>
                <SelectMenu
                  value={moveTargetId}
                  options={targetCategories.map(category => ({ value: category.id, label: category.name }))}
                  onChange={setMoveTargetId}
                  placeholder="اختر القسم البديل"
                  disabled={isDeleting || targetCategories.length === 0}
                  variant="admin"
                  className="w-full"
                  ariaLabel="القسم البديل لنقل المنتجات"
                />
                {targetCategories.length === 0 && (
                  <p className="text-[11px] text-red-700 font-semibold mt-2 mb-0">أضف قسمًا بديلًا أولًا قبل حذف هذا القسم.</p>
                )}
              </>
            ) : (
              <p className="text-xs text-[#7A4A50] mb-6 leading-relaxed">
                هل أنت متأكد من حذف هذا القسم الفارغ؟ لا يمكن التراجع عن هذه العملية.
              </p>
            )}
            <div className="flex items-center gap-3 mt-6">
              <button
                onClick={() => { setDeleteId(null); setMoveTargetId('') }}
                disabled={isDeleting}
                className="flex-1 py-2.5 rounded-xl border border-[#F0D4D8] text-xs font-semibold text-[#7A4A50] hover:bg-[#FFF0F3] disabled:opacity-50"
              >
                إلغاء
              </button>
              <button
                onClick={confirmDelete}
                disabled={isDeleting || linkedSubcategories.length > 0 || (linkedProducts.length > 0 && !moveTargetId)}
                className={`flex-1 py-2.5 rounded-xl text-white text-xs font-bold shadow-xs transition-colors disabled:opacity-60 ${linkedProducts.length > 0 ? 'bg-[#C41E3A] hover:bg-[#A01729]' : 'bg-red-600 hover:bg-red-700'}`}
              >
                {isDeleting
                  ? 'جارٍ التنفيذ...'
                  : linkedSubcategories.length > 0
                    ? 'أعد تنظيم الأقسام أولاً'
                  : linkedProducts.length > 0
                    ? 'نقل المنتجات وحذف القسم'
                    : 'تأكيد الحذف'}
              </button>
            </div>
          </div>
        </Modal>
      )}

    </div>
  )
}


import { useMemo, useState, type FormEvent } from 'react'
import { Package, Plus, Edit3, Trash2, Check, X, Eye, EyeOff, ArrowUp, ArrowDown, Palette } from 'lucide-react'
import type { PackagingOption, PackagingVariant, SiteSettings } from '../../types'
import Modal from '../ui/Modal'
import ConfirmDialog from '../ui/ConfirmDialog'

interface Props {
  settings: SiteSettings
  onSaveSettings: (patch: Partial<SiteSettings>) => Promise<void>
  notify: (msg: string, type?: 'success' | 'error') => void
}

const makeId = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`

export default function AdminPackaging({ settings, onSaveSettings, notify }: Props) {
  const [scope, setScope] = useState<'item' | 'order'>('item')
  const options = useMemo(
    () => [...(scope === 'item' ? settings.packagingOptions ?? [] : settings.orderPackagingOptions ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [settings.packagingOptions, settings.orderPackagingOptions, scope]
  )

  const [showModal, setShowModal] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [price, setPrice] = useState('0')
  const [isEnabled, setIsEnabled] = useState(true)
  const [variants, setVariants] = useState<PackagingVariant[]>([])
  const [newVariantName, setNewVariantName] = useState('')
  const [newVariantColor, setNewVariantColor] = useState('#C41E3A')
  const [useVariantColor, setUseVariantColor] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deletingTarget, setDeletingTarget] = useState<PackagingOption | null>(null)

  function openAdd() {
    setEditingId(null)
    setName('')
    setDescription('')
    setPrice('0')
    setIsEnabled(true)
    setVariants([])
    setNewVariantName('')
    setNewVariantColor('#C41E3A')
    setUseVariantColor(true)
    setShowModal(true)
  }

  function openEdit(opt: PackagingOption) {
    setEditingId(opt.id)
    setName(opt.name)
    setDescription(opt.description ?? '')
    setPrice(String(opt.price ?? 0))
    setIsEnabled(opt.isEnabled !== false)
    setVariants(opt.variants ? opt.variants.map(v => ({ ...v })) : [])
    setNewVariantName('')
    setNewVariantColor('#C41E3A')
    setUseVariantColor(true)
    setShowModal(true)
  }

  function addVariant() {
    const trimmed = newVariantName.trim()
    if (!trimmed) return
    if (variants.some(v => v.name.toLowerCase() === trimmed.toLowerCase())) {
      notify('هذا المتغير مضاف بالفعل.', 'error')
      return
    }
    setVariants(prev => [
      ...prev,
      {
        id: makeId('pv'),
        name: trimmed,
        ...(useVariantColor ? { colorHex: newVariantColor } : {}),
      },
    ])
    setNewVariantName('')
  }

  function removeVariant(id: string) {
    setVariants(prev => prev.filter(v => v.id !== id))
  }

  async function persist(nextOptions: PackagingOption[], successMsg: string) {
    setSaving(true)
    try {
      const normalized = nextOptions.map((opt, idx) => ({ ...opt, order: idx + 1 }))
      await onSaveSettings(scope === 'item' ? { packagingOptions: normalized } : { orderPackagingOptions: normalized })
      notify(successMsg, 'success')
    } catch {
      notify('تعذر حفظ التغييرات، يرجى المحاولة مرة أخرى.', 'error')
    } finally {
      setSaving(false)
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const trimmedName = name.trim()
    if (!trimmedName) {
      notify('يرجى إدخال اسم نوع التغليف.', 'error')
      return
    }
    const numericPrice = Math.max(0, Number(price) || 0)

    const nextOption: PackagingOption = {
      id: editingId || makeId('pkg'),
      name: trimmedName,
      description: description.trim() || undefined,
      price: numericPrice,
      isEnabled,
      order: editingId
        ? (options.find(o => o.id === editingId)?.order ?? options.length + 1)
        : options.length + 1,
      variants,
    }

    const nextList = editingId
      ? options.map(o => (o.id === editingId ? nextOption : o))
      : [...options, nextOption]

    await persist(nextList, editingId ? 'تم تحديث نوع التغليف بنجاح.' : 'تم إضافة نوع التغليف بنجاح.')
    setShowModal(false)
  }

  async function toggleEnabled(opt: PackagingOption) {
    const nextList = options.map(o => (o.id === opt.id ? { ...o, isEnabled: !o.isEnabled } : o))
    await persist(nextList, opt.isEnabled ? 'تم إخفاء نوع التغليف من المتجر.' : 'تم تفعيل نوع التغليف في المتجر.')
  }

  async function moveOption(index: number, direction: -1 | 1) {
    const targetIdx = index + direction
    if (targetIdx < 0 || targetIdx >= options.length) return
    const nextList = [...options]
    const [moved] = nextList.splice(index, 1)
    nextList.splice(targetIdx, 0, moved)
    await persist(nextList, 'تم تحديث ترتيب أنواع التغليف.')
  }

  async function confirmDelete() {
    if (!deletingTarget) return
    const nextList = options.filter(o => o.id !== deletingTarget.id)
    setDeletingTarget(null)
    await persist(nextList, 'تم حذف نوع التغليف بنجاح.')
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="bg-white rounded-3xl border border-[#F0D4D8] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#FFF0F3] border border-[#F0D4D8] flex items-center justify-center text-[#C41E3A] shrink-0">
            <Package className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-black text-[#2D1215] m-0">إدارة أنواع التغليف</h2>
            <p className="text-xs text-[#7A4A50] m-0 mt-1">
              افصل بين تغليف الصنف وتغليف الطلبية الكاملة، مع الأسعار والمتغيرات دون مخزون أو كميات.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#C41E3A] hover:bg-[#A01729] text-white px-5 py-2.5 text-xs font-bold shadow-xs transition-colors cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة نوع تغليف</span>
        </button>
      </div>

      <div className="flex gap-2 rounded-2xl border border-[#F0D4D8] bg-white p-2">
        <button type="button" onClick={() => setScope('item')} className={`flex-1 rounded-xl px-3 py-2.5 text-xs font-black transition-colors ${scope === 'item' ? 'bg-[#C41E3A] text-white' : 'text-[#7A4A50] hover:bg-[#FFF0F3]'}`}>تغليف الأصناف</button>
        <button type="button" onClick={() => setScope('order')} className={`flex-1 rounded-xl px-3 py-2.5 text-xs font-black transition-colors ${scope === 'order' ? 'bg-[#C41E3A] text-white' : 'text-[#7A4A50] hover:bg-[#FFF0F3]'}`}>تغليف الطلبية كاملة</button>
      </div>

      {/* Empty state */}
      {options.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-[#F0D4D8] p-12 text-center shadow-xs">
          <div className="w-14 h-14 rounded-2xl bg-[#FFF0F3] border border-[#F0D4D8] flex items-center justify-center text-[#C41E3A] mx-auto mb-3">
            <Package className="w-7 h-7" />
          </div>
          <h3 className="text-base font-black text-[#2D1215] m-0 mb-1">لا توجد أنواع تغليف مضافة بعد</h3>
          <p className="text-xs text-[#7A4A50] m-0 mb-5 max-w-md mx-auto">
            أضف أول نوع تغليف مثل «تغليف عادي (نايلون)» أو «تغليف فاخر (كرتون)» مع تحديد السعر والألوان المتاحة.
          </p>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 rounded-2xl bg-[#C41E3A] hover:bg-[#A01729] text-white px-5 py-2.5 text-xs font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة أول نوع</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {options.map((opt, idx) => (
            <div
              key={opt.id}
              className={`bg-white rounded-3xl border p-5 flex flex-col gap-4 shadow-xs transition-all ${
                opt.isEnabled ? 'border-[#F0D4D8]' : 'border-dashed border-gray-300 opacity-75'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-black text-[#2D1215] m-0 truncate">{opt.name}</h3>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      opt.isEnabled ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-gray-100 text-gray-600'
                    }`}>
                      {opt.isEnabled ? 'مفعّل' : 'مخفي'}
                    </span>
                  </div>
                  {opt.description && (
                    <p className="text-xs text-[#7A4A50] m-0 mt-1 leading-relaxed">{opt.description}</p>
                  )}
                </div>
                <span className="shrink-0 rounded-xl bg-[#FFF0F3] border border-[#F0D4D8] px-3 py-1.5 text-xs font-black text-[#C41E3A]" dir="ltr">
                  {opt.price > 0 ? `+${opt.price} ₪` : 'مجاني'}
                </span>
              </div>

              {/* Variants */}
              <div className="space-y-1.5 flex-1">
                <span className="text-[11px] font-bold text-[#7A4A50] block">المتغيرات / الألوان:</span>
                {opt.variants.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {opt.variants.map(v => (
                      <span
                        key={v.id}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF8F5] border border-[#F0D4D8] px-2.5 py-1 text-[11px] font-bold text-[#2D1215]"
                      >
                        {v.colorHex && (
                          <span
                            className="w-3 h-3 rounded-full border border-black/15 shrink-0"
                            style={{ backgroundColor: v.colorHex }}
                          />
                        )}
                        <span>{v.name}</span>
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="text-[11px] text-[#B07080]">بدون متغيرات إضافية</span>
                )}
              </div>

              {/* Actions */}
              <div className="pt-3 border-t border-[#F8E8EB] flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={saving || idx === 0}
                    onClick={() => void moveOption(idx, -1)}
                    className="w-8 h-8 rounded-lg border border-[#F0D4D8] text-[#7A4A50] hover:border-[#C41E3A] hover:text-[#C41E3A] flex items-center justify-center disabled:opacity-30 cursor-pointer"
                    title="تقديم"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={saving || idx === options.length - 1}
                    onClick={() => void moveOption(idx, 1)}
                    className="w-8 h-8 rounded-lg border border-[#F0D4D8] text-[#7A4A50] hover:border-[#C41E3A] hover:text-[#C41E3A] flex items-center justify-center disabled:opacity-30 cursor-pointer"
                    title="تأخير"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void toggleEnabled(opt)}
                    className="w-8 h-8 rounded-lg border border-[#F0D4D8] text-[#7A4A50] hover:border-[#C41E3A] hover:text-[#C41E3A] flex items-center justify-center cursor-pointer"
                    title={opt.isEnabled ? 'إخفاء من المتجر' : 'تفعيل في المتجر'}
                  >
                    {opt.isEnabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(opt)}
                    className="w-8 h-8 rounded-lg border border-[#F0D4D8] text-[#7A4A50] hover:border-[#C41E3A] hover:text-[#C41E3A] flex items-center justify-center cursor-pointer"
                    title="تعديل"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingTarget(opt)}
                    className="w-8 h-8 rounded-lg border border-[#F0D4D8] text-[#7A4A50] hover:border-red-300 hover:bg-rose-50 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                    title="حذف"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Modal */}
      {showModal && (
        <Modal onClose={() => !saving && setShowModal(false)} size="md" className="p-0 overflow-hidden border border-[#F0D4D8]">
          <form onSubmit={handleSubmit} className="bg-white" dir="rtl">
            <div className="bg-[#FFF8F5] px-6 py-4 border-b border-[#F0D4D8] flex items-center justify-between">
              <div>
                <h3 className="text-lg font-black text-[#2D1215] m-0">
                  {editingId ? 'تعديل نوع التغليف' : 'إضافة نوع تغليف جديد'}
                </h3>
                <p className="text-xs text-[#7A4A50] m-0 mt-0.5">حدد الاسم والسعر والمتغيرات الاختيارية (مثل الألوان)</p>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="w-8 h-8 rounded-xl hover:bg-[#FFF0F3] text-[#7A4A50] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="sm:col-span-2 block space-y-1">
                  <span className="text-xs font-bold text-[#2D1215]">اسم نوع التغليف *</span>
                  <input
                    required
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="مثال: تغليف عادي (نايلون)"
                    className="w-full rounded-xl bg-[#FFF8F5] border border-[#F0D4D8] px-3.5 py-2.5 text-xs text-[#2D1215] outline-none focus:border-[#C41E3A]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-bold text-[#2D1215]">السعر (₪)</span>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={price}
                    onChange={e => setPrice(e.target.value)}
                    className="w-full rounded-xl bg-[#FFF8F5] border border-[#F0D4D8] px-3.5 py-2.5 text-xs text-[#2D1215] outline-none focus:border-[#C41E3A]"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-bold text-[#2D1215]">وصف مختصر (اختياري)</span>
                <input
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="مثال: نايلون شفاف أو ملون مع شريط ستان"
                  className="w-full rounded-xl bg-[#FFF8F5] border border-[#F0D4D8] px-3.5 py-2.5 text-xs text-[#2D1215] outline-none focus:border-[#C41E3A]"
                />
              </label>

              {/* Variants builder */}
              <div className="rounded-2xl bg-[#FFF8F5] border border-[#F0D4D8] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-black text-[#2D1215]">
                    <Palette className="w-3.5 h-3.5 text-[#C41E3A]" />
                    <span>المتغيرات / الألوان (اختياري)</span>
                  </span>
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#7A4A50] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useVariantColor}
                      onChange={e => setUseVariantColor(e.target.checked)}
                      className="accent-[#C41E3A]"
                    />
                    <span>مع دائرة لون</span>
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    value={newVariantName}
                    onChange={e => setNewVariantName(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addVariant() } }}
                    placeholder="مثال: أحمر، ذهبي، أسود..."
                    className="flex-1 rounded-xl bg-white border border-[#F0D4D8] px-3 py-2 text-xs text-[#2D1215] outline-none focus:border-[#C41E3A]"
                  />
                  {useVariantColor && (
                    <input
                      type="color"
                      value={newVariantColor}
                      onChange={e => setNewVariantColor(e.target.value)}
                      className="w-10 h-9 rounded-xl border border-[#F0D4D8] bg-white p-0.5 cursor-pointer shrink-0"
                      title="اختر لون المتغير"
                    />
                  )}
                  <button
                    type="button"
                    onClick={addVariant}
                    className="rounded-xl bg-[#C41E3A] hover:bg-[#A01729] text-white px-3.5 py-2 text-xs font-bold cursor-pointer shrink-0"
                  >
                    إضافة
                  </button>
                </div>

                {variants.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {variants.map(v => (
                      <span
                        key={v.id}
                        className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#F0D4D8] px-2.5 py-1 text-xs font-bold text-[#2D1215]"
                      >
                        {v.colorHex && (
                          <span className="w-3 h-3 rounded-full border border-black/15" style={{ backgroundColor: v.colorHex }} />
                        )}
                        <span>{v.name}</span>
                        <button
                          type="button"
                          onClick={() => removeVariant(v.id)}
                          className="text-[#B07080] hover:text-rose-600 cursor-pointer"
                          aria-label={`حذف ${v.name}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isEnabled}
                  onChange={e => setIsEnabled(e.target.checked)}
                  className="w-4 h-4 accent-[#C41E3A]"
                />
                <span className="text-xs font-bold text-[#2D1215]">مفعّل ويظهر للزبائن في مودال الصنف</span>
              </label>
            </div>

            <div className="px-6 py-4 bg-[#FFF8F5] border-t border-[#F0D4D8] flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => setShowModal(false)}
                className="px-4 py-2 rounded-xl border border-[#F0D4D8] bg-white text-xs font-bold text-[#7A4A50] cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#C41E3A] hover:bg-[#A01729] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{saving ? 'جارٍ الحفظ...' : editingId ? 'حفظ التعديلات' : 'إضافة النوع'}</span>
              </button>
            </div>
          </form>
        </Modal>
      )}

      <ConfirmDialog
        isOpen={Boolean(deletingTarget)}
        title="حذف نوع التغليف"
        message={deletingTarget ? `هل تريد حذف «${deletingTarget.name}»؟ لن يؤثر ذلك على الطلبات السابقة المسجلة.` : ''}
        confirmText="حذف"
        cancelText="إلغاء"
        isDestructive
        loading={saving}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeletingTarget(null)}
      />
    </div>
  )
}

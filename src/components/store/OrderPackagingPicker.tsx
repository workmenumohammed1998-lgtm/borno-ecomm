import type { PackagingOption, SelectedPackaging } from '../../types'

interface Props {
  options?: PackagingOption[]
  value?: SelectedPackaging
  onChange: (value?: SelectedPackaging) => void
  compact?: boolean
}

export default function OrderPackagingPicker({ options = [], value, onChange, compact = false }: Props) {
  const enabledOptions = options.filter(option => option.isEnabled !== false)
  if (enabledOptions.length === 0) return null

  const selectedOption = enabledOptions.find(option => option.id === value?.id)
  return (
    <section className={`rounded-2xl border border-[#F0D4D8] bg-[#FFF8F5] ${compact ? 'p-3' : 'p-4'}`} dir="rtl">
      <div className="mb-2.5">
        <h4 className="m-0 text-sm font-black text-[#2D1215]">تغليف الطلبية كاملة</h4>
        <p className="m-0 mt-1 text-[11px] text-[#7A4A50]">اختياري — يمكنك اختيار تغليف واحد لجميع الطلبات</p>
      </div>
      <div className="space-y-2">
        <button type="button" onClick={() => onChange(undefined)} className={`w-full rounded-xl border px-3 py-2 text-right text-xs font-bold transition-colors ${!value ? 'border-[#C41E3A] bg-white text-[#C41E3A]' : 'border-[#F0D4D8] bg-white text-[#7A4A50]'}`}>
          بدون تغليف
        </button>
        {enabledOptions.map(option => (
          <button key={option.id} type="button" onClick={() => onChange({ id: option.id, name: option.name, price: option.price })} className={`w-full rounded-xl border px-3 py-2 text-right transition-colors ${value?.id === option.id ? 'border-[#C41E3A] bg-white' : 'border-[#F0D4D8] bg-white'}`}>
            <span className="flex items-center justify-between gap-2 text-xs font-bold text-[#2D1215]">
              <span>{option.name}</span><span dir="ltr" className="text-[#C41E3A]">{option.price > 0 ? `+${option.price} ₪` : 'مجاني'}</span>
            </span>
            {option.description && <span className="mt-0.5 block text-[10px] text-[#7A4A50]">{option.description}</span>}
          </button>
        ))}
      </div>
      {selectedOption && selectedOption.variants?.length ? (
        <div className="mt-3 border-t border-[#F0D4D8] pt-3">
          <p className="m-0 mb-2 text-[11px] font-bold text-[#2D1215]">اختر المتغير</p>
          <div className="flex flex-wrap gap-1.5">
            {selectedOption.variants.map(variant => (
              <button key={variant.id} type="button" onClick={() => onChange({ id: selectedOption.id, name: selectedOption.name, price: selectedOption.price, variantId: variant.id, variantName: variant.name, colorHex: variant.colorHex })} className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${value?.variantId === variant.id ? 'border-[#C41E3A] bg-[#FFF0F3] text-[#C41E3A]' : 'border-[#F0D4D8] bg-white text-[#7A4A50]'}`}>
                {variant.colorHex && <span className="h-3 w-3 rounded-full border border-black/10" style={{ backgroundColor: variant.colorHex }} />}
                {variant.name}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  )
}

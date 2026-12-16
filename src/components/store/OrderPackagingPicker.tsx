import type { PackagingOption, SelectedPackaging } from '../../types'
import { Gift } from 'lucide-react'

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
    <section className={`rounded-2xl border-2 border-[#D4AF37]/55 bg-gradient-to-br from-[#FFFDF2] via-[#FFF8F5] to-[#FFF0F3] shadow-[0_8px_24px_-16px_rgba(196,30,58,0.45)] ${compact ? 'p-3.5' : 'p-4'}`} dir="rtl">
      <div className="mb-3 flex items-start gap-2.5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/50 bg-[#FFF4C7] text-[#A87800] shadow-sm">
          <Gift className="h-4 w-4" />
        </div>
        <div>
          <h4 className="m-0 text-[15px] font-black text-[#2D1215]">تغليف الطلبية كاملة (هدية)</h4>
          <p className="m-0 mt-1 text-[11px] font-semibold leading-relaxed text-[#7A4A50]">يغلف جميع أصناف الطلبية كهدية واحدة — اختياري</p>
        </div>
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

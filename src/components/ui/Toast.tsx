import { useEffect } from 'react'
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react'
import type { Toast, ToastType } from '../../types'

interface Props {
  toasts: Toast[]
  dismiss: (id: string) => void
}

const TOAST_STYLES: Record<ToastType, {
  border: string
  accent: string
  iconWrap: string
  label: string
  labelColor: string
}> = {
  success: {
    border: 'border-emerald-200/90',
    accent: 'from-emerald-600 via-emerald-500 to-[#D4AF37]',
    iconWrap: 'bg-emerald-50 border-emerald-200 text-emerald-700',
    label: 'تم بنجاح',
    labelColor: 'text-emerald-700',
  },
  error: {
    border: 'border-[#C41E3A]/35',
    accent: 'from-[#C41E3A] via-[#A01729] to-[#8B0000]',
    iconWrap: 'bg-[#FFF0F3] border-[#F0D4D8] text-[#C41E3A]',
    label: 'تنبيه',
    labelColor: 'text-[#C41E3A]',
  },
  warning: {
    border: 'border-[#D4AF37]/55',
    accent: 'from-[#D4AF37] via-amber-500 to-[#C41E3A]',
    iconWrap: 'bg-amber-50 border-amber-200 text-amber-700',
    label: 'ملاحظة',
    labelColor: 'text-amber-700',
  },
  info: {
    border: 'border-[#F0D4D8]',
    accent: 'from-[#C41E3A] via-[#A01729] to-[#D4AF37]',
    iconWrap: 'bg-[#FFF0F3] border-[#F0D4D8] text-[#C41E3A]',
    label: 'معلومة',
    labelColor: 'text-[#7A4A50]',
  },
}

export default function ToastContainer({ toasts, dismiss }: Props) {
  return (
    <div
      className="fixed bottom-6 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-md z-[60] flex flex-col gap-3 pointer-events-none"
      role="region"
      aria-live="polite"
    >
      {toasts.map(t => (
        <ToastItem key={t.id} toast={t} onDismiss={() => dismiss(t.id)} />
      ))}
    </div>
  )
}

function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onDismiss, 3200)
    return () => clearTimeout(timer)
  }, [onDismiss])

  const style = TOAST_STYLES[toast.type] || TOAST_STYLES.info

  return (
    <div
      className={`pointer-events-auto relative overflow-hidden animate-slide-up flex items-center gap-3 px-4 py-3.5 rounded-2xl bg-[#FFF8F5]/96 backdrop-blur-lg shadow-[0_18px_40px_-15px_rgba(45,18,21,0.28)] border transition-all ${style.border}`}
    >
      <div className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${style.accent}`} />

      <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${style.iconWrap}`}>
        {toast.type === 'success' && <CheckCircle2 className="w-4 h-4" />}
        {toast.type === 'error' && <AlertCircle className="w-4 h-4" />}
        {toast.type === 'warning' && <AlertTriangle className="w-4 h-4" />}
        {toast.type === 'info' && <Info className="w-4 h-4" />}
      </div>

      <div className="flex-1 min-w-0">
        <span className={`block text-[10px] font-extrabold leading-none mb-1 ${style.labelColor}`}>
          {style.label}
        </span>
        <p className="leading-snug m-0 text-xs sm:text-sm font-bold text-[#2D1215]">
          {toast.message}
        </p>
      </div>

      <button
        type="button"
        onClick={onDismiss}
        className="w-7 h-7 rounded-lg hover:bg-[#FFF0F3] flex items-center justify-center text-[#7A4A50] hover:text-[#C41E3A] transition-colors cursor-pointer shrink-0"
        aria-label="إغلاق التنبيه"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  )
}

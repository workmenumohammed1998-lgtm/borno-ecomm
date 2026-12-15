import { LoaderCircle } from 'lucide-react'

export default function AdminLoadingState({ label }: { label: string }) {
  return (
    <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#F0D4D8] shadow-xs p-12 sm:p-16 text-center" role="status" aria-live="polite">
      <LoaderCircle className="w-9 h-9 text-[#C41E3A] mx-auto mb-4 animate-spin" />
      <h3 className="font-serif text-xl text-[#2D1215] m-0 mb-1">جاري تحميل {label}</h3>
      <p className="text-xs text-[#7A4A50] m-0">يرجى الانتظار، يتم جلب أحدث البيانات…</p>
    </div>
  )
}

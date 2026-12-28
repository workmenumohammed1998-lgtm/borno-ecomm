import { ShieldCheck, Truck, Gift, Heart, PartyPopper, Package } from 'lucide-react'
import { useCurrency } from '../../context/CurrencyContext'
import { getFreeShippingThreshold } from '../../utils/commerce'

interface Props {
  freeShippingThreshold?: number
  freeShippingEnabled?: boolean
}

export default function TrustFeatures({ freeShippingThreshold = 350, freeShippingEnabled = true }: Props) {
  const threshold = getFreeShippingThreshold(freeShippingThreshold)
  const { formatPrice } = useCurrency()
  const features = [
    {
      icon: Gift,
      title: 'تغليف هدايا فاخر',
      desc: 'علب وأشرطة وبطاقات إهداء بتصاميم استثنائية تناسب ذوقك',
    },
    {
      icon: Heart,
      title: 'اهتمام بأدق التفاصيل',
      desc: 'ننسق كل هدية كأنها لنا، مع بطاقات تهنئة مطبوعة حسب طلبك',
    },
    {
      icon: Truck,
      title: 'توصيل سريع وآمن',
      desc: freeShippingEnabled
        ? threshold > 0
          ? `شحن وتوصيل مجاني للطلبات فوق ${formatPrice(threshold)} لكافة المناطق`
          : 'شحن وتوصيل مجاني لكافة الطلبات لجميع المناطق'
        : 'توصيل سريع بعناية فائقة إلى باب بيتك في كافة المناطق',
    },
    {
      icon: PartyPopper,
      title: 'باقات لكافة المناسبات',
      desc: 'تخرج، زفاف، خطوبة، مواليد، ومناسبات خاصة بكل إتقان',
    },
  ]

  return (
    <section className="relative py-8 lg:py-10">
      <div className="container">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
          {features.map((item, idx) => {
            const Icon = item.icon
            return (
              <div
                key={idx}
                data-reveal
                data-delay={String(idx + 1)}
                className="group flex items-start gap-3.5 p-4 sm:p-5 rounded-2xl bg-white border border-[#F0D4D8] hover:border-[#C41E3A]/40 hover:shadow-md transition-all duration-300"
              >
                <div className="w-11 h-11 rounded-2xl bg-[#FFF0F3] border border-[#F0D4D8] flex items-center justify-center text-[#C41E3A] group-hover:bg-[#C41E3A] group-hover:text-white transition-all duration-300 shrink-0 shadow-xs">
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-[#2D1215] m-0 mb-1 group-hover:text-[#C41E3A] transition-colors">{item.title}</h3>
                  <p className="text-xs leading-relaxed text-[#7A4A50] m-0 font-medium">{item.desc}</p>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

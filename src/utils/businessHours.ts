import { DEFAULT_BUSINESS_HOURS, type BusinessDayHours, type BusinessDayKey } from '../types'

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/
const JS_DAY_TO_KEY: BusinessDayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']

export function sanitizeBusinessHours(raw: unknown): BusinessDayHours[] {
  const byKey = new Map<string, any>()
  if (Array.isArray(raw)) {
    for (const entry of raw) {
      if (entry && typeof entry === 'object' && typeof entry.dayKey === 'string') {
        byKey.set(entry.dayKey, entry)
      }
    }
  }

  return DEFAULT_BUSINESS_HOURS.map(def => {
    const saved = byKey.get(def.dayKey)
    if (!saved) return { ...def }
    return {
      dayKey: def.dayKey,
      label: def.label,
      isOpen: saved.isOpen !== false,
      openTime: typeof saved.openTime === 'string' && TIME_PATTERN.test(saved.openTime) ? saved.openTime : def.openTime,
      closeTime: typeof saved.closeTime === 'string' && TIME_PATTERN.test(saved.closeTime) ? saved.closeTime : def.closeTime,
    }
  })
}

export function formatTime12Ar(hhmm: string): string {
  if (!TIME_PATTERN.test(hhmm)) return hhmm
  const [hStr, mStr] = hhmm.split(':')
  const h24 = Number(hStr)
  const period = h24 >= 12 ? 'م' : 'ص'
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12
  return `${h12}:${mStr} ${period}`
}

export function formatDayHoursRange(day: BusinessDayHours): string {
  if (!day.isOpen) return 'مغلق'
  return `${formatTime12Ar(day.openTime)} – ${formatTime12Ar(day.closeTime)}`
}

export function getDayHoursForDate(hours: BusinessDayHours[] | undefined, date: Date = new Date()): BusinessDayHours {
  const list = sanitizeBusinessHours(hours)
  const key = JS_DAY_TO_KEY[date.getDay()]
  return list.find(d => d.dayKey === key) ?? list[0]
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0)
}

export function getLiveBusinessStatus(hours: BusinessDayHours[] | undefined, now: Date = new Date()) {
  const today = getDayHoursForDate(hours, now)
  if (!today.isOpen) {
    return {
      isOpenNow: false,
      statusLabel: 'مغلق اليوم',
      today,
    }
  }
  const nowMinutes = now.getHours() * 60 + now.getMinutes()
  const openMinutes = toMinutes(today.openTime)
  const closeMinutes = toMinutes(today.closeTime)
  const isOpenNow = closeMinutes >= openMinutes
    ? nowMinutes >= openMinutes && nowMinutes < closeMinutes
    : nowMinutes >= openMinutes || nowMinutes < closeMinutes

  return {
    isOpenNow,
    statusLabel: isOpenNow
      ? `مفتوح الآن · حتى ${formatTime12Ar(today.closeTime)}`
      : `مغلق الآن · يفتح ${formatTime12Ar(today.openTime)}`,
    today,
  }
}

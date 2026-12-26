/**
 * Calendar-day helpers.
 *
 * Every date the app stores ('YYYY-MM-DD') is a LOCAL calendar day. Never build
 * one with `toISOString()` (that is the UTC day: in Bogotá it rolls over at 7 pm)
 * and never read one with `new Date('YYYY-MM-DD')` (parsed as UTC midnight, so it
 * displays as the previous day anywhere west of Greenwich).
 */
const pad = (n) => String(n).padStart(2, '0')

/** Local 'YYYY-MM-DD' for a Date (defaults to now). */
export function toISODate(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export const todayISO = () => toISODate(new Date())

/** Local 'HH:MM' for a Date (defaults to now). */
export function nowHHMM(d = new Date()) {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Parses 'YYYY-MM-DD' as local midnight. Returns null for anything that isn't a real day. */
export function parseISODate(iso) {
  if (typeof iso !== 'string') return null
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  if (!m) return null
  const y = +m[1], mo = +m[2], day = +m[3]
  const d = new Date(y, mo - 1, day)
  // Reject overflow such as 2026-02-31 (JS would silently roll it into March).
  if (d.getFullYear() !== y || d.getMonth() !== mo - 1 || d.getDate() !== day) return null
  return d
}

export const isISODate = (iso) => parseISODate(iso) !== null

/** iso + n calendar days (n may be negative). */
export function addDays(iso, n) {
  const d = parseISODate(iso)
  if (!d) return iso
  d.setDate(d.getDate() + n)
  return toISODate(d)
}

/** Whole calendar days from b to a (a − b). DST-safe. */
export function diffDays(a, b) {
  const da = parseISODate(a), db = parseISODate(b)
  if (!da || !db) return NaN
  const ua = Date.UTC(da.getFullYear(), da.getMonth(), da.getDate())
  const ub = Date.UTC(db.getFullYear(), db.getMonth(), db.getDate())
  return Math.round((ua - ub) / 86400000)
}

/** Monday of the week that contains iso. */
export function startOfWeek(iso) {
  const d = parseISODate(iso)
  if (!d) return iso
  const dow = d.getDay() || 7 // Sunday → 7
  d.setDate(d.getDate() - dow + 1)
  return toISODate(d)
}

/** The 7 ISO days (Mon…Sun) of the week that contains iso. */
export function weekDays(iso) {
  const monday = startOfWeek(iso)
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i))
}

/** The last `count` ISO days ending on `end` (inclusive), oldest first. */
export function lastDays(count, end = todayISO()) {
  return Array.from({ length: count }, (_, i) => addDays(end, i - (count - 1)))
}

export function formatDate(iso, opts = { day: 'numeric', month: 'short' }) {
  const d = parseISODate(iso)
  return d ? d.toLocaleDateString('es', opts) : ''
}

/** "hoy" · "mañana" · "ayer" · "en 3 días" · "hace 2 días" · "18 nov". */
export function relativeDay(iso, today = todayISO()) {
  const n = diffDays(iso, today)
  if (Number.isNaN(n)) return ''
  if (n === 0)  return 'hoy'
  if (n === 1)  return 'mañana'
  if (n === -1) return 'ayer'
  if (n > 1 && n <= 7)   return `en ${n} días`
  if (n < -1 && n >= -30) return `hace ${-n} días`
  return formatDate(iso)
}

/**
 * Repairs the day of a meal saved by app versions ≤ 1.1, which stored the UTC
 * day instead of the local one. `time` is the local 'HH:MM' captured at the same
 * moment, so it tells us whether UTC had already crossed midnight.
 *
 * @param {{date: string, time?: string}} meal
 * @param {number} [offsetMin] minutes behind UTC (Date#getTimezoneOffset); derived from the meal if omitted
 * @returns {string|null} corrected ISO day, or null when no change is needed
 */
export function fixLegacyMealDate(meal, offsetMin) {
  const d = parseISODate(meal?.date)
  const m = /^(\d{1,2}):(\d{2})/.exec(meal?.time || '')
  if (!d || !m) return null
  const minutes = +m[1] * 60 + +m[2]
  if (offsetMin === undefined) {
    offsetMin = new Date(d.getFullYear(), d.getMonth(), d.getDate(), +m[1], +m[2]).getTimezoneOffset()
  }
  const utcMinutes = minutes + offsetMin
  if (utcMinutes >= 1440) return addDays(meal.date, -1) // west of UTC: stored day ran ahead
  if (utcMinutes < 0)     return addDays(meal.date, 1)  // east of UTC: stored day lagged
  return null
}

/**
 * Repairs a weekly plan saved by app versions ≤ 1.1, which keyed each day with
 * the UTC date of local midnight. East of Greenwich that is the previous day,
 * so the week and every slot were stored one day early — and local-date lookups
 * no longer find them. West of Greenwich (and at UTC) the keys were already right.
 *
 * @param {{week: string, assignments?: Record<string, any>}} plan
 * @param {number} [offsetMin] minutes behind UTC; derived per day if omitted
 * @returns {object|null} a corrected copy, or null when nothing needs changing
 */
export function fixLegacyPlan(plan, offsetMin) {
  const shift = (iso) => {
    const d = parseISODate(iso)
    if (!d) return iso
    // Offset at local midnight of the following day: the day the key was meant to name.
    const offset = offsetMin ?? new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTimezoneOffset()
    return offset < 0 ? addDays(iso, 1) : iso
  }
  if (!plan || typeof plan.week !== 'string') return null
  const week = shift(plan.week)
  let changed = week !== plan.week
  const assignments = {}
  for (const [key, value] of Object.entries(plan.assignments || {})) {
    const m = /^(\d{4}-\d{2}-\d{2})(-.+)$/.exec(key)
    const next = m ? `${shift(m[1])}${m[2]}` : key
    if (next !== key) changed = true
    assignments[next] = value
  }
  return changed ? { ...plan, week, assignments } : null
}

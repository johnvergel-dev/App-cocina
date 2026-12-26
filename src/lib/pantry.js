/**
 * Pantry rules — pure functions, no DB or UI.
 *
 * A product is either `suelto` (loose: optional quantity + a status the user sets)
 * or `paquete` (multi-unit: N sealed units + at most one open unit; the status is
 * derived from those counts).
 */
import { diffDays, formatDate, todayISO } from './dates.js'

export const STATUS_ORDER = { disponible: 0, acabando: 1, acabado: 2 }
export const STATUS_LABEL = { disponible: 'Disponible', acabando: 'Acabando', acabado: 'Se acabó' }

/** Days ahead that count as "expiring soon" (banner, filter, first reminder). */
export const SOON_DAYS = 3

export const isPack = (p) => p?.presentationType === 'paquete'

/** Empty field → 1 ("avisame cuando quede 1 sellada"); a typed number wins. */
export function normThreshold(v) {
  if (v === '' || v === null || v === undefined || Number.isNaN(Number(v))) return 1
  return Math.max(0, Math.floor(Number(v)))
}

const sealedOf = (p) => Math.max(0, Math.floor(Number(p?.sealedUnits) || 0))

/** An open unit counts as present unless its remaining content is explicitly 0. */
function hasOpenUnit(p) {
  if (!p?.openUnit) return false
  const r = p.openUnit.remaining
  return !(r !== '' && r !== null && r !== undefined && Number(r) === 0)
}

/** Status of a multi-unit product, derived from its counts. */
export function packStatus(p) {
  const sealed = sealedOf(p)
  if (sealed === 0 && !hasOpenUnit(p)) return 'acabado'
  if (sealed <= normThreshold(p.acabandoThreshold)) return 'acabando'
  return 'disponible'
}

const withPackStatus = (p, patch) => ({ ...patch, status: packStatus({ ...p, ...patch }) })

/** "Abrir una": take one sealed unit and make it the open one. */
export function openOne(p) {
  const sealed = sealedOf(p)
  if (!isPack(p) || sealed === 0) return null
  return withPackStatus(p, {
    sealedUnits: sealed - 1,
    openUnit: { remaining: '', unit: p.openUnit?.unit || '', consumeByDate: '' },
  })
}

/** "Se terminó la abierta". */
export function finishOpen(p) {
  if (!isPack(p) || !p.openUnit) return null
  return withPackStatus(p, { openUnit: null })
}

/** Set the sealed count directly (stepper). */
export function setSealed(p, n) {
  if (!isPack(p)) return null
  return withPackStatus(p, { sealedUnits: Math.max(0, Math.floor(Number(n) || 0)) })
}

/** Used a whole unit while cooking: finish the open one, else take a sealed one. */
export function consumeOne(p) {
  if (!isPack(p)) return null
  if (p.openUnit) return finishOpen(p)
  const sealed = sealedOf(p)
  return sealed > 0 ? setSealed(p, sealed - 1) : null
}

/** Patch that leaves the product completely finished. */
export function markFinished(p) {
  return isPack(p)
    ? { sealedUnits: 0, openUnit: null, status: 'acabado' }
    : { status: 'acabado' }
}

/**
 * Patch for "I bought this again".
 * @param {{ units?: number, quantity?: number|string, unit?: string, expiryDate?: string }} bought
 */
export function restock(p, bought = {}) {
  const hadStock = p.status !== 'acabado'
  const patch = {}

  if (isPack(p)) {
    patch.sealedUnits = sealedOf(p) + Math.max(1, Math.floor(Number(bought.units) || 1))
  } else {
    if (bought.quantity !== undefined && bought.quantity !== '' && bought.quantity !== null) {
      patch.quantity = Number(bought.quantity) || null
    }
    if (bought.unit) patch.unit = bought.unit
  }

  // The old date only still matters if some of the old stock is left; then the
  // earliest date is the one to watch.
  const next = bought.expiryDate || null
  const prev = hadStock ? (p.expiryDate || null) : null
  patch.expiryDate = next && prev ? (next < prev ? next : prev) : (next || prev)

  patch.status = isPack(p) ? packStatus({ ...p, ...patch }) : 'disponible'
  return patch
}

/**
 * The date that matters next for a product: the sealed expiry or, if sooner,
 * the "consume by" of the open unit.
 * @returns {null | { date: string, days: number, level: 'expired'|'today'|'soon'|'ok', label: string, open: boolean }}
 */
export function expiryInfo(p, today = todayISO()) {
  if (!p || p.status === 'acabado') return null
  const candidates = []
  if (p.expiryDate) candidates.push({ date: p.expiryDate, open: false })
  if (isPack(p) && p.openUnit?.consumeByDate) candidates.push({ date: p.openUnit.consumeByDate, open: true })
  let best = null
  for (const c of candidates) {
    const days = diffDays(c.date, today)
    if (Number.isNaN(days)) continue
    if (!best || days < best.days) best = { ...c, days }
  }
  if (!best) return null

  const { days, open } = best
  const level = days < 0 ? 'expired' : days === 0 ? 'today' : days <= SOON_DAYS ? 'soon' : 'ok'
  const what = open ? 'Abierto: ' : ''
  let label
  if (days < -1)       label = `${what}${open ? 'venció' : 'Venció'} hace ${-days} días`
  else if (days === -1) label = `${what}${open ? 'venció' : 'Venció'} ayer`
  else if (days === 0)  label = `${what}${open ? 'consumir' : 'Vence'} hoy`
  else if (days === 1)  label = `${what}${open ? 'consumir' : 'Vence'} mañana`
  else if (days <= 7)   label = `${what}${open ? 'consumir' : 'Vence'} en ${days} días`
  else                  label = `${what}${open ? 'consumir antes del' : 'Vence'} ${formatDate(best.date)}`
  return { ...best, level, label }
}

/** Needs attention now: expired, expires today, or within SOON_DAYS. */
export const needsAttention = (p, today = todayISO()) => {
  const info = expiryInfo(p, today)
  return !!info && info.level !== 'ok'
}

/** Products that need attention, most urgent first. */
export function expiringProducts(products, today = todayISO()) {
  return products
    .map(p => ({ p, info: expiryInfo(p, today) }))
    .filter(x => x.info && x.info.level !== 'ok')
    .sort((a, b) => a.info.days - b.info.days || a.p.name.localeCompare(b.p.name, 'es'))
    .map(x => x.p)
}

/** "2 selladas · 1 abierta" / "500 g". */
export function stockLabel(p) {
  if (isPack(p)) {
    const sealed = sealedOf(p)
    const parts = [`${sealed} ${sealed === 1 ? 'sellada' : 'selladas'}`]
    if (p.openUnit) parts.push('1 abierta')
    return parts.join(' · ')
  }
  if (p.quantity && p.unit) return `${p.quantity} ${p.unit}`
  if (p.quantity) return String(p.quantity)
  return ''
}

/** By status (available first), then alphabetically. */
export function sortProducts(list) {
  return [...list].sort((a, b) =>
    (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9) ||
    String(a.name).localeCompare(String(b.name), 'es')
  )
}

/**
 * When to remind about a product, as local Date objects at 09:00.
 * Slots: 0 = SOON_DAYS before expiry, 1 = expiry day, 2 = open unit "consume by" day.
 */
export function reminderDates(p) {
  const out = []
  if (!p || p.status === 'acabado') return out
  const at9 = (iso, minusDays) => {
    const [y, m, d] = iso.split('-').map(Number)
    return new Date(y, m - 1, d - minusDays, 9, 0, 0, 0)
  }
  const valid = (iso) => typeof iso === 'string' && !Number.isNaN(diffDays(iso, iso))
  if (valid(p.expiryDate)) {
    out.push({ slot: 0, at: at9(p.expiryDate, SOON_DAYS), date: p.expiryDate, kind: 'soon' })
    out.push({ slot: 1, at: at9(p.expiryDate, 0), date: p.expiryDate, kind: 'today' })
  }
  if (isPack(p) && valid(p.openUnit?.consumeByDate)) {
    out.push({ slot: 2, at: at9(p.openUnit.consumeByDate, 0), date: p.openUnit.consumeByDate, kind: 'open' })
  }
  return out
}

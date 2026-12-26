import { Capacitor } from '@capacitor/core'
import { db } from '../db/index'
import { reminderDates } from '../lib/pantry'
import { formatDate } from '../lib/dates'
import { useSettings } from './useSettings'

/**
 * Local (on-device) notifications: expiry reminders and cooking timers.
 * Native app only — on the web every call is a no-op and the in-app alerts are
 * the only channel.
 *
 * Expiry reminders use up to three ids per product (see `reminderDates`):
 *   EXPIRY_BASE + productId * 10 + slot
 * v1.1 used the bare product id; those are cancelled on every sync. Cooking
 * timers live above TIMER_BASE so a full expiry re-sync never touches them.
 */
const isNative = Capacitor.isNativePlatform()
const EXPIRY_BASE = 1_000_000
const TIMER_BASE  = 2_000_000_000
const SLOTS = [0, 1, 2]
const MAX_SCHEDULED = 180 // Android caps pending alarms per app; the nearest ones matter most

const plugin = async () => (await import('@capacitor/local-notifications')).LocalNotifications
const expiryId = (productId, slot) => EXPIRY_BASE + productId * 10 + slot

function build(product, profileName) {
  const now = Date.now()
  const suffix = profileName ? ` · ${profileName}` : ''
  return reminderDates(product)
    .filter(r => r.at.getTime() > now)
    .map(r => {
      const when = formatDate(r.date, { weekday: 'long', day: 'numeric', month: 'long' })
      const text = {
        soon:  { title: 'Vence pronto',          body: `${product.name} vence el ${when}. Usalo antes de que se pierda.` },
        today: { title: 'Vence hoy',             body: `${product.name} vence hoy. Usalo o congelalo.` },
        open:  { title: 'Abierto: consumir hoy', body: `La unidad abierta de ${product.name} se debe consumir hoy.` },
      }[r.kind]
      return {
        id: expiryId(product.id, r.slot),
        title: text.title + suffix,
        body: text.body,
        schedule: { at: r.at, allowWhileIdle: true },
        channelId: 'expiry',
        extra: { productId: product.id },
      }
    })
}

export function useNotifications() {
  const settings = useSettings()

  /** 'granted' | 'denied' | 'prompt' | 'unsupported' */
  async function permissionState() {
    if (!isNative) return 'unsupported'
    try {
      const { display } = await (await plugin()).checkPermissions()
      return display === 'granted' ? 'granted' : display === 'denied' ? 'denied' : 'prompt'
    } catch { return 'unsupported' }
  }

  async function requestPermission() {
    if (!isNative) return false
    try {
      const { display } = await (await plugin()).requestPermissions()
      return display === 'granted'
    } catch { return false }
  }

  /** Asks only if the user hasn't answered yet — call it when a reminder becomes relevant. */
  async function ensurePermission() {
    const state = await permissionState()
    if (state === 'granted') return true
    if (state !== 'prompt') return false
    return requestPermission()
  }

  async function ensureChannels() {
    if (!isNative) return
    try {
      const LN = await plugin()
      await LN.createChannel({
        id: 'expiry', name: 'Vencimientos',
        description: 'Avisos de productos próximos a vencer',
        importance: 4, vibration: true,
      })
      await LN.createChannel({
        id: 'timers', name: 'Temporizadores de cocina',
        description: 'Aviso cuando termina un temporizador',
        importance: 5, vibration: true,
      })
    } catch { /* channels are optional before Android 8 */ }
  }

  async function cancelProduct(productId) {
    if (!isNative || !productId) return
    try {
      await (await plugin()).cancel({
        notifications: [{ id: productId }, ...SLOTS.map(slot => ({ id: expiryId(productId, slot) }))],
      })
    } catch {}
  }

  /** Re-schedules the reminders of one product after it changed. */
  async function syncProduct(product) {
    if (!isNative || !product?.id) return
    await cancelProduct(product.id)
    if (!settings.notifyExpiry || (await permissionState()) !== 'granted') return
    try {
      const notifications = build(product)
      if (notifications.length) await (await plugin()).schedule({ notifications })
    } catch {}
  }

  /**
   * Rebuilds every expiry reminder from the database. Run at startup and after
   * anything that changes many products at once (import, profile removal), so
   * reminders can never drift from the data.
   */
  async function resyncAll() {
    if (!isNative) return
    try {
      const LN = await plugin()
      const { notifications: pending } = await LN.getPending()
      const stale = pending.filter(n => n.id < TIMER_BASE).map(n => ({ id: n.id }))
      if (stale.length) await LN.cancel({ notifications: stale })
      if (!settings.notifyExpiry || (await permissionState()) !== 'granted') return

      const [products, profiles] = await Promise.all([db.products.toArray(), db.profiles.toArray()])
      const nameOf = new Map(profiles.map(p => [p.id, p.name]))
      const multi = profiles.length > 1
      const notifications = products
        .flatMap(p => build(p, multi ? nameOf.get(p.profileId) : ''))
        .sort((a, b) => a.schedule.at - b.schedule.at)
        .slice(0, MAX_SCHEDULED)
      if (notifications.length) await LN.schedule({ notifications })
    } catch {}
  }

  /** A one-off alert for a cooking timer; `key` is a small positive integer. */
  async function scheduleTimer(key, { title, body, at }) {
    if (!isNative) return
    try {
      if (!(await ensurePermission())) return
      await (await plugin()).schedule({
        notifications: [{ id: TIMER_BASE + key, title, body, schedule: { at, allowWhileIdle: true }, channelId: 'timers' }],
      })
    } catch {}
  }

  async function cancelTimer(key) {
    if (!isNative) return
    try { await (await plugin()).cancel({ notifications: [{ id: TIMER_BASE + key }] }) } catch {}
  }

  return {
    isNative,
    permissionState, requestPermission, ensurePermission, ensureChannels,
    syncProduct, cancelProduct, resyncAll,
    scheduleTimer, cancelTimer,
  }
}

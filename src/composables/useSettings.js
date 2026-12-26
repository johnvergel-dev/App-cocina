import { reactive, watch } from 'vue'
import { todayISO } from '../lib/dates'

/**
 * Device-level preferences (not per profile), kept in localStorage.
 * Everything here is optional: the app must work if storage is unavailable.
 */
const KEY = 'mi-cocina:settings'

const defaults = {
  notifyExpiry: true,        // schedule expiry reminders (native app only)
  firstSeenAt: null,         // ISO day these settings were first created on the device
  lastBackupAt: null,        // ISO timestamp of the last exported backup
  backupNudgeSnoozedAt: null,// ISO day the "make a backup" reminder was dismissed
  onboardingDismissed: false,// the "empezá en 1 minuto" card was closed
  cocinaMode: false,         // Recetario: show availability against the pantry
}

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}')
    return { ...defaults, ...(raw && typeof raw === 'object' ? raw : {}) }
  } catch {
    return { ...defaults }
  }
}

function save(value) {
  try { localStorage.setItem(KEY, JSON.stringify(value)) } catch { /* private mode / quota: keep in memory */ }
}

const settings = reactive(load())
if (!settings.firstSeenAt) {
  settings.firstSeenAt = todayISO()
  save(settings)
}

watch(settings, save, { deep: true })

export function useSettings() {
  return settings
}

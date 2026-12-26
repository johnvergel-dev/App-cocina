import { Capacitor } from '@capacitor/core'

/**
 * Keeps the screen on while cooking (hands busy, phone on the counter).
 * Native: window flag via the keep-awake plugin. Web: Screen Wake Lock API,
 * re-acquired when the tab becomes visible again (browsers drop it when hidden).
 * Best effort everywhere — failing to keep the screen on is never an error.
 */
const isNative = Capacitor.isNativePlatform()

export function useKeepAwake() {
  let wanted = false
  let sentinel = null

  async function acquireWeb() {
    if (!wanted || sentinel || !('wakeLock' in navigator) || document.visibilityState !== 'visible') return
    try {
      sentinel = await navigator.wakeLock.request('screen')
      sentinel.addEventListener('release', () => { sentinel = null })
    } catch { /* low battery, unsupported, not allowed */ }
  }

  async function on() {
    wanted = true
    if (isNative) {
      try { await (await import('@capacitor-community/keep-awake')).KeepAwake.keepAwake() } catch {}
      return
    }
    document.addEventListener('visibilitychange', acquireWeb)
    await acquireWeb()
  }

  async function off() {
    wanted = false
    if (isNative) {
      try { await (await import('@capacitor-community/keep-awake')).KeepAwake.allowSleep() } catch {}
      return
    }
    document.removeEventListener('visibilitychange', acquireWeb)
    try { await sentinel?.release() } catch {}
    sentinel = null
  }

  return { on, off }
}

import { Capacitor } from '@capacitor/core'

const isNative = Capacitor.isNativePlatform()

async function impact(style) {
  if (!isNative) return
  try {
    const { Haptics, ImpactStyle } = await import('@capacitor/haptics')
    await Haptics.impact({ style: ImpactStyle[style] })
  } catch {}
}

export function useHaptics() {
  async function selection() {
    if (!isNative) return
    try {
      const { Haptics } = await import('@capacitor/haptics')
      await Haptics.selectionChanged()
    } catch {}
  }

  /** Long, unmistakable buzz — a timer finished. Falls back to the Vibration API on the web. */
  async function alarm() {
    if (!isNative) {
      try { navigator.vibrate?.([400, 150, 400, 150, 400]) } catch {}
      return
    }
    try {
      const { Haptics } = await import('@capacitor/haptics')
      for (let i = 0; i < 3; i++) {
        await Haptics.vibrate({ duration: 400 })
        await new Promise(r => setTimeout(r, 550))
      }
    } catch {}
  }

  return {
    light:  () => impact('Light'),
    medium: () => impact('Medium'),
    heavy:  () => impact('Heavy'),
    selection,
    alarm,
  }
}

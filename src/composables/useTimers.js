import { computed, ref } from 'vue'
import { useHaptics } from './useHaptics'
import { useNotifications } from './useNotifications'
import { useToast } from './useToast'

/**
 * Cooking timers. They are app-wide (module state), so a timer started in one
 * step keeps running while you move through the recipe or leave it.
 *
 * Each timer stores the moment it ends rather than counting ticks, so it stays
 * correct when the WebView is throttled or the app is in the background — where
 * the native notification scheduled at start is what actually alerts.
 */
const timers = ref([])        // { id, label, recipeId, recipeTitle, total, endsAt, done }
const now = ref(Date.now())
let ticker = null
let nextId = 1
let audio = null

const haptics = useHaptics()
const notifications = useNotifications()
const toast = useToast()

function beep() {
  try {
    if (!audio) return
    const t0 = audio.currentTime
    for (let i = 0; i < 4; i++) {
      const osc = audio.createOscillator()
      const gain = audio.createGain()
      osc.type = 'sine'
      osc.frequency.value = 880
      gain.gain.setValueAtTime(0.0001, t0 + i * 0.45)
      gain.gain.exponentialRampToValueAtTime(0.35, t0 + i * 0.45 + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.45 + 0.3)
      osc.connect(gain).connect(audio.destination)
      osc.start(t0 + i * 0.45)
      osc.stop(t0 + i * 0.45 + 0.32)
    }
  } catch { /* no audio: the vibration and the toast still fire */ }
}

function tick() {
  now.value = Date.now()
  for (const t of timers.value) {
    if (!t.done && now.value >= t.endsAt) {
      t.done = true
      beep()
      haptics.alarm()
      toast.success(`⏱ ¡Listo! ${t.label}${t.recipeTitle ? ` — ${t.recipeTitle}` : ''}`, { duration: 8000 })
    }
  }
  if (ticker && !timers.value.some(t => !t.done)) { clearInterval(ticker); ticker = null }
}

function start({ seconds, label, recipeId = null, recipeTitle = '' }) {
  // Created inside the tap that starts the timer, so the browser lets it play later.
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)()
    if (audio.state === 'suspended') audio.resume()
  } catch {}

  const id = nextId++
  const endsAt = Date.now() + seconds * 1000
  timers.value.push({ id, label, recipeId, recipeTitle, total: seconds, endsAt, done: false })
  notifications.scheduleTimer(id, {
    title: '⏱ Temporizador listo',
    body: recipeTitle ? `${label} — ${recipeTitle}` : label,
    at: new Date(endsAt),
  })
  now.value = Date.now()
  ticker ||= setInterval(tick, 250)
  return id
}

function stop(id) {
  const t = timers.value.find(x => x.id === id)
  if (!t) return
  if (!t.done) notifications.cancelTimer(id)
  timers.value = timers.value.filter(x => x.id !== id)
}

/** Seconds left on a timer (reactive: re-evaluates as the clock ticks). */
const remaining = (t) => Math.max(0, (t.endsAt - now.value) / 1000)

/** The timer to surface outside the recipe: a finished one first, else the next to end. */
const headline = computed(() => {
  const list = timers.value
  return list.find(t => t.done) || [...list].sort((a, b) => a.endsAt - b.endsAt)[0] || null
})

// Catch up immediately when the app returns to the foreground.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (!document.hidden && timers.value.length) tick() })
}

/** "4:05" · "1:02:30" */
export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.ceil(totalSeconds))
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60
  const mm = h ? String(m).padStart(2, '0') : String(m)
  return `${h ? `${h}:` : ''}${mm}:${String(sec).padStart(2, '0')}`
}

export function useTimers() {
  return { timers, headline, start, stop, remaining }
}

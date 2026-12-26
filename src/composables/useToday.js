import { ref } from 'vue'
import { todayISO } from '../lib/dates'

/**
 * The current local day as a shared ref that rolls over at midnight.
 * The app can stay open for days on a phone, so "today" must not be a constant
 * captured when a screen was first shown.
 */
const today = ref(todayISO())

function refresh() {
  const now = todayISO()
  if (now !== today.value) today.value = now
}

if (typeof window !== 'undefined') {
  setInterval(refresh, 30_000)
  document.addEventListener('visibilitychange', refresh)
  window.addEventListener('focus', refresh)
}

export function useToday() {
  return today
}

import { computed, reactive } from 'vue'
import { useRoute, useRouter } from 'vue-router'

/**
 * UI state that lives in the URL query (`#/despensa?producto=1`), so every sheet,
 * panel or scanner is a real history entry.
 *
 * That is what makes "back" behave the way Android users expect: the system back
 * button or gesture (and the browser's) closes whatever is on top instead of
 * leaving the screen or the app. It also makes screens linkable from elsewhere
 * (`/recetas?r=12` opens that recipe).
 *
 * Opening pushes an entry; closing goes back over it. Going back is asynchronous,
 * so a key being closed reads as closed immediately (`closing`) and anything
 * opened meanwhile waits until the history has settled.
 *
 * Two kinds of key:
 *  - `useRouteState('r')`  — the value is data (an id). The screen can rebuild
 *    itself from it, so the entry survives leaving the screen and coming back.
 *  - `useSheet('editar')`  — a sheet or form whose content lives in component
 *    state. That state dies with the screen, so the key is dropped whenever its
 *    screen is entered from another one (see `installRouteState`).
 */
const closing = reactive(new Set()) // keys with a back-navigation still in flight
const order = []                    // keys in the order they were opened
const sheetKeys = new Set()         // keys registered through useSheet()
let waiters = []
let watchdog = null
let stripped = false                // a stale sheet key was just removed from the entry we landed on

const omit = (query, keys) => {
  const rest = { ...query }
  for (const key of [].concat(keys)) delete rest[key]
  return rest
}

function flush() {
  if (closing.size || !waiters.length) return
  const run = waiters
  waiters = []
  run.forEach(resolve => resolve())
}

/** Resolves once no close is in flight. */
export function settled() {
  return closing.size ? new Promise(resolve => waiters.push(resolve)) : Promise.resolve()
}

/** Call once with the app router. */
export function installRouteState(router) {
  let first = true
  router.beforeEach((to, from) => {
    // UI state can't outlive a reload (the form it pointed at is gone): start clean.
    if (first) {
      first = false
      if (Object.keys(to.query).length) return { path: to.path, query: {}, replace: true }
      return
    }
    // Entering a screen from another one — typically "back" onto an entry that was
    // left with a sheet open. The screen is a new instance: a sheet key would reopen
    // an empty form (or, worse, an "edit" form with nothing loaded in it).
    if (to.path !== from.path) {
      const stale = Object.keys(to.query).filter(key => sheetKeys.has(key))
      if (stale.length) {
        stripped = true
        return { path: to.path, query: omit(to.query, stale), replace: true }
      }
    }
  })
  router.afterEach((_to, _from, failure) => {
    // Read the route we actually ended on: a navigation can be cancelled (e.g.
    // "discard changes?" answered with no), and then nothing closed after all.
    const current = router.currentRoute.value
    const query = current.query
    if (failure) closing.clear()
    else for (const key of [...closing]) if (!(key in query)) closing.delete(key)
    for (let i = order.length - 1; i >= 0; i--) if (!(order[i] in query)) order.splice(i, 1)
    flush()

    // The entry we just cleaned is now a copy of the one below it (the screen as it
    // was before the sheet opened). Step onto that one, so "back" isn't a no-op.
    if (stripped) {
      stripped = false
      if (!failure && window.history.state?.back === current.fullPath) router.go(-1)
    }
  })
}

/** True when going back stays inside the app. */
export const canGoBack = () => typeof window !== 'undefined' && window.history.state?.back != null

/**
 * A query-backed ref: `null` when absent, otherwise its string value.
 * Assigning a value opens (or swaps) it; assigning null/false closes it.
 */
export function useRouteState(key) {
  const route = useRoute()
  const router = useRouter()

  function close() {
    if (!(key in route.query) || closing.has(key)) return
    // Whatever was opened after this key closes with it; keys already on their
    // way out have their own back-step pending and must not be counted twice.
    const idx = order.indexOf(key)
    const going = [...new Set(idx < 0 ? [key] : order.slice(idx))].filter(k => !closing.has(k))
    for (const k of going) closing.add(k)
    if (canGoBack()) router.go(-going.length)
    else router.replace({ query: omit(route.query, going) })

    // Safety net: if the history never reports back (it should), don't leave the
    // key reading "closed" forever with everything else waiting on it.
    clearTimeout(watchdog)
    watchdog = setTimeout(() => { closing.clear(); flush() }, 1500)
  }

  function open(value) {
    const next = value === true ? '1' : String(value)
    // A back-navigation is still in flight: pushing now would be undone by it.
    if (closing.size) { settled().then(() => open(value)); return }
    const current = route.query[key] ?? null
    if (current === next) return
    if (current === null) {
      // A fast double tap gets here twice before the first push lands: one entry, counted once.
      if (!order.includes(key)) order.push(key)
      router.push({ query: { ...route.query, [key]: next } })
    } else {
      router.replace({ query: { ...route.query, [key]: next } })
    }
  }

  return computed({
    get: () => (closing.has(key) ? null : (route.query[key] ?? null)),
    set: (value) => (value === null || value === undefined || value === false ? close() : open(value)),
  })
}

/** Boolean flavour for sheets and overlays: `const showForm = useSheet('producto')`. */
export function useSheet(key) {
  sheetKeys.add(key)
  const state = useRouteState(key)
  return computed({
    get: () => state.value !== null,
    set: (open) => { state.value = open ? '1' : null },
  })
}

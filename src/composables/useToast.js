import { ref } from 'vue'

const toasts = ref([])
let nextId = 0
const MAX_VISIBLE = 2   // more than two stacked toasts start covering the screen

function remove(id) {
  toasts.value = toasts.value.filter(t => t.id !== id)
}

/**
 * @param {string} message
 * @param {'info'|'success'|'error'} type
 * @param {number | { duration?: number, action?: { label: string, run: () => any } }} [opts]
 */
function show(message, type = 'info', opts = {}) {
  const { duration, action = null } = typeof opts === 'number' ? { duration: opts } : (opts || {})
  const id = ++nextId
  toasts.value = [...toasts.value.slice(-(MAX_VISIBLE - 1)), { id, message, type, action }]
  // Give people time to reach an action button.
  setTimeout(() => remove(id), duration ?? (action ? 6000 : 3000))
  return id
}

export function useToast() {
  return {
    toasts,
    remove,
    success: (msg, opts) => show(msg, 'success', opts),
    error:   (msg, opts) => show(msg, 'error', opts),
    info:    (msg, opts) => show(msg, 'info', opts),
    /** A toast with an "undo" button — used instead of "are you sure?" dialogs. */
    undoable: (msg, onUndo, label = 'Deshacer') => show(msg, 'info', { action: { label, run: onUndo } }),
  }
}

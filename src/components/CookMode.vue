<template>
  <div
    class="cook-shell" role="dialog" aria-modal="true" :aria-label="`Cocinando ${recipe.title}`"
    @touchstart.passive="touchStart" @touchend.passive="touchEnd"
  >
      <header class="cook-top">
        <button class="cook-close" aria-label="Salir del modo cocina" @click="emit('close')">
          <AppIcon name="x" :size="22" />
        </button>
        <div class="cook-heading">
          <span class="cook-recipe">{{ recipe.title }}</span>
          <span class="cook-progress-text">{{ index === 0 ? 'Antes de empezar' : `Paso ${index} de ${total}` }}</span>
        </div>
      </header>
      <div class="cook-progress" aria-hidden="true"><span :style="{ width: `${progress}%` }" /></div>

      <main class="cook-body">
        <!-- 0 · gather the ingredients -->
        <template v-if="index === 0">
          <h2 class="cook-title">Reuní los ingredientes</h2>
          <ul v-if="recipe.ingredients?.length" class="cook-ingredients">
            <li v-for="(ing, i) in recipe.ingredients" :key="i">
              <label class="cook-check" :class="{ done: checked.has(i) }">
                <input type="checkbox" :checked="checked.has(i)" @change="toggle(i)" />
                <span class="cook-check-name">{{ ing.name }}</span>
                <span v-if="ing.quantity || ing.unit" class="cook-check-qty">{{ scaleQuantity(ing.quantity, factor) }} {{ ing.unit }}</span>
              </label>
            </li>
          </ul>
          <p v-else class="cook-empty">Esta receta no tiene ingredientes cargados.</p>
        </template>

        <!-- 1…n · one step at a time, big enough to read from the counter -->
        <template v-else>
          <p :key="index" class="cook-step">{{ recipe.steps[index - 1] }}</p>
          <div v-if="durations.length" class="cook-timers">
            <button v-for="d in durations" :key="d.seconds" class="cook-timer-btn" @click="startTimer(d)">
              <AppIcon name="clock" :size="16" /> Iniciar {{ d.label }}
            </button>
          </div>
        </template>

        <div v-if="mine.length" class="cook-running" aria-live="polite">
          <div v-for="t in mine" :key="t.id" class="cook-running-item" :class="{ done: t.done }">
            <AppIcon name="clock" :size="16" />
            <span class="cook-running-time">{{ t.done ? '¡Listo!' : formatClock(remaining(t)) }}</span>
            <span class="cook-running-label">{{ t.label }}</span>
            <button class="icon-btn" :aria-label="t.done ? 'Descartar aviso' : 'Detener temporizador'" @click="stop(t.id)">
              <AppIcon name="x" :size="16" />
            </button>
          </div>
        </div>
      </main>

      <footer class="cook-bottom">
        <button class="btn-secondary cook-nav" :disabled="index === 0" @click="go(-1)">
          <AppIcon name="chevron-left" :size="18" /> Anterior
        </button>
        <button v-if="index < total" class="btn-primary cook-nav" @click="go(1)">
          {{ index === 0 ? 'Empezar' : 'Siguiente' }} <AppIcon name="chevron-right" :size="18" />
        </button>
        <button v-else class="btn-primary cook-nav" @click="finish">
          <AppIcon name="check" :size="18" /> ¡Listo!
        </button>
      </footer>
  </div>
</template>

<script>
// Where each recipe was left, for the rest of the session: leaving cooking mode
// to check something must not send you back to the first step.
const lastStep = new Map()
</script>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { detectDurations, scaleQuantity } from '../lib/recipes'
import { useKeepAwake } from '../composables/useKeepAwake'
import { useHaptics } from '../composables/useHaptics'
import { useTimers, formatClock } from '../composables/useTimers'
import AppIcon from './AppIcon.vue'

/** Full-screen, step-by-step cooking: screen stays on, timers come from the step text. */
const props = defineProps({
  recipe: { type: Object, required: true },
  factor: { type: Number, default: 1 },
})
const emit = defineEmits(['close', 'finished'])

const keepAwake = useKeepAwake()
const haptics = useHaptics()
const { timers, start, stop, remaining } = useTimers()

const total   = computed(() => props.recipe.steps?.length || 0)
const index   = ref(Math.min(lastStep.get(props.recipe.id) ?? 0, total.value))
const checked = ref(new Set())

const progress  = computed(() => (total.value ? (index.value / total.value) * 100 : 100))
const durations = computed(() => (index.value > 0 ? detectDurations(props.recipe.steps[index.value - 1]) : []))
const mine      = computed(() => timers.value.filter(t => t.recipeId === props.recipe.id))

function go(delta) {
  const next = Math.max(0, Math.min(total.value, index.value + delta))
  if (next === index.value) return
  index.value = next
  haptics.selection()
}

function toggle(i) {
  const next = new Set(checked.value)
  next.has(i) ? next.delete(i) : next.add(i)
  checked.value = next
}

function startTimer(d) {
  haptics.light()
  start({ seconds: d.seconds, label: `Paso ${index.value} · ${d.label}`, recipeId: props.recipe.id, recipeTitle: props.recipe.title })
}

// Swipe sideways to change step (hands are often too messy for small buttons).
let touch = null
function touchStart(e) { const t = e.touches[0]; touch = { x: t.clientX, y: t.clientY } }
function touchEnd(e) {
  if (!touch) return
  const t = e.changedTouches[0]
  const dx = t.clientX - touch.x, dy = t.clientY - touch.y
  touch = null
  if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 2) go(dx < 0 ? 1 : -1)
}

/** Only "¡Listo!" ends the session; merely leaving on the last step does not. */
function finish() {
  lastStep.delete(props.recipe.id)   // next time starts from the ingredients
  finished = true
  emit('finished')
}
let finished = false
watch(index, (i) => { if (!finished) lastStep.set(props.recipe.id, i) })

onMounted(() => keepAwake.on())
onUnmounted(() => keepAwake.off())
</script>

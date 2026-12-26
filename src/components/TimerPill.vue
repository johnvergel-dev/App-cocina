<template>
  <Transition name="fab">
    <button
      v-if="headline && !hidden"
      class="timer-pill" :class="{ done: headline.done }"
      :aria-label="headline.done ? `Temporizador listo: ${headline.label}` : `Temporizador: quedan ${clock}`"
      @click="open"
    >
      <AppIcon name="clock" :size="15" />
      <span class="timer-pill-time">{{ headline.done ? '¡Listo!' : clock }}</span>
      <span v-if="timers.length > 1" class="timer-pill-more">+{{ timers.length - 1 }}</span>
    </button>
  </Transition>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useTimers, formatClock } from '../composables/useTimers'
import AppIcon from './AppIcon.vue'

/** Floating reminder of a running cooking timer, shown everywhere except in cooking mode itself. */
const route  = useRoute()
const router = useRouter()
const { timers, headline, stop, remaining } = useTimers()

const clock  = computed(() => (headline.value ? formatClock(remaining(headline.value)) : ''))
const hidden = computed(() => route.path === '/recetas' && 'cocinar' in route.query)

/**
 * Back to the recipe's cooking screen. The recipe and the cooking screen are two
 * history entries (as when opened by hand), never one: closing the cooking screen
 * must land on the recipe, not on whatever screen the pill was tapped from.
 */
async function open() {
  const t = headline.value
  if (!t) return
  if (t.done) stop(t.id)
  if (!t.recipeId) return
  const r = String(t.recipeId)
  const onRecipe = route.path === '/recetas' && route.query.r === r
  if (!onRecipe) await router.push({ path: '/recetas', query: { r } })
  await router.push({ path: '/recetas', query: { r, cocinar: '1' } })
}
</script>

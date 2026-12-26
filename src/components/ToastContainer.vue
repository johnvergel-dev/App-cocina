<template>
  <Teleport to="body">
    <div class="toast-wrap" aria-live="polite">
      <TransitionGroup name="toast" tag="div" class="toast-stack">
        <div v-for="t in toasts" :key="t.id" class="toast" :class="[t.type, { 'has-action': t.action }]" role="status">
          <span class="toast-msg">{{ t.message }}</span>
          <button v-if="t.action" class="toast-action" @click="run(t)">{{ t.action.label }}</button>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<script setup>
import { useToast } from '../composables/useToast'

const { toasts, remove } = useToast()

function run(toast) {
  remove(toast.id)
  toast.action.run()
}
</script>

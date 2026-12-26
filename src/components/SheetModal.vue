<template>
  <Teleport to="body">
    <Transition name="sheet">
      <div v-if="modelValue" class="modal-overlay" @click.self="close">
        <div
          ref="sheet" class="modal" :class="{ 'modal-tall': tall }"
          role="dialog" aria-modal="true" :aria-label="title || label" tabindex="-1"
        >
          <div class="modal-handle" />
          <div v-if="title" class="modal-head">
            <h3>{{ title }}</h3>
            <button class="icon-btn" aria-label="Cerrar" @click="close"><AppIcon name="x" :size="20" /></button>
          </div>
          <slot />
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { nextTick, ref, watch } from 'vue'
import AppIcon from './AppIcon.vue'

/**
 * Bottom sheet. Bind `v-model` to a `useSheet()` ref and the system back
 * button, the browser's back and Escape all close it.
 */
const props = defineProps({
  modelValue: { type: Boolean, default: false },
  title:      { type: String, default: '' },
  label:      { type: String, default: 'Diálogo' }, // accessible name when there is no visible title
  tall:       { type: Boolean, default: false },
})
const emit = defineEmits(['update:modelValue'])
const close = () => emit('update:modelValue', false)

// Move focus into the sheet when it opens (screen readers and keyboards start
// there instead of behind it) and hand it back to whatever opened it on close.
// The container takes the focus, not a field, so no keyboard pops up unasked.
const sheet = ref(null)
let opener = null
watch(() => props.modelValue, async (open) => {
  if (open) {
    opener = document.activeElement
    await nextTick()
    if (sheet.value && !sheet.value.contains(document.activeElement)) sheet.value.focus({ preventScroll: true })
  } else if (opener && document.contains(opener)) {
    opener.focus?.({ preventScroll: true })
    opener = null
  }
})
</script>

<template>
  <SheetModal :model-value="modelValue" title="¿Qué tenés en casa?" tall @update:model-value="emit('update:modelValue', $event)">
    <p class="modal-subtitle">Tocá lo que ya tenés. Después podés ajustar cantidades y vencimientos.</p>

    <div v-for="g in groups" :key="g.group" class="staples-group">
      <div class="filter-row-label">{{ g.group }}</div>
      <div class="filter-chips wrap">
        <button
          v-for="item in g.items" :key="item.name"
          class="filter-chip staple-chip" :class="{ active: selected.has(item.name), owned: item.owned }"
          :disabled="item.owned" :aria-pressed="selected.has(item.name)"
          @click="toggle(item.name)"
        >
          <AppIcon v-if="item.owned || selected.has(item.name)" name="check" :size="13" />
          {{ item.name }}
        </button>
      </div>
    </div>

    <div class="modal-actions sticky-actions">
      <button class="btn-ghost" @click="selectAll">{{ allSelected ? 'Ninguno' : 'Marcar todos' }}</button>
      <div class="modal-actions-right">
        <button class="btn-secondary" @click="emit('update:modelValue', false)">Cancelar</button>
        <button class="btn-primary" :disabled="!selected.size || saving" @click="save">
          Agregar{{ selected.size ? ` ${selected.size}` : '' }}
        </button>
      </div>
    </div>
  </SheetModal>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { db } from '../db/index'
import { STAPLES } from '../data/staples'
import { sameName } from '../lib/matching'
import { useProfileStore } from '../stores/profileStore'
import { useToast } from '../composables/useToast'
import AppIcon from './AppIcon.vue'
import SheetModal from './SheetModal.vue'

/** First-use shortcut: tick the staples you already have and they land in the pantry. */
const props = defineProps({
  modelValue: { type: Boolean, default: false },
  existing:   { type: Array, default: () => [] },   // current pantry products
})
const emit = defineEmits(['update:modelValue', 'added'])

const profileStore = useProfileStore()
const toast = useToast()
const selected = ref(new Set())
const saving = ref(false)

const groups = computed(() => STAPLES.map(g => ({
  group: g.group,
  items: g.items.map(name => ({ name, owned: props.existing.some(p => sameName(p.name, name)) })),
})))
const available = computed(() => groups.value.flatMap(g => g.items).filter(i => !i.owned).map(i => i.name))
const allSelected = computed(() => available.value.length > 0 && available.value.every(n => selected.value.has(n)))

watch(() => props.modelValue, (open) => { if (open) selected.value = new Set() })

function toggle(name) {
  const next = new Set(selected.value)
  next.has(name) ? next.delete(name) : next.add(name)
  selected.value = next
}

function selectAll() {
  selected.value = allSelected.value ? new Set() : new Set(available.value)
}

async function save() {
  if (saving.value || !selected.value.size) return
  saving.value = true
  try {
    const now = Date.now()
    const rows = [...selected.value].map(name => ({
      profileId: profileStore.activeProfileId,
      name, barcode: null, photo: null,
      presentationType: 'suelto', status: 'disponible',
      quantity: null, unit: null, expiryDate: null,
      sealedUnits: null, acabandoThreshold: null, openUnit: null,
      createdAt: now, updatedAt: now,
    }))
    await db.products.bulkAdd(rows)
    toast.success(rows.length === 1 ? '1 producto agregado a tu despensa' : `${rows.length} productos agregados a tu despensa`)
    emit('added', rows.length)
    emit('update:modelValue', false)
  } catch {
    toast.error('No se pudieron agregar los productos')
  } finally { saving.value = false }
}
</script>

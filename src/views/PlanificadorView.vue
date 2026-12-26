<template>
  <div class="view planner-view">
    <div class="panel-header no-print">
      <button class="back-btn" @click="goBack"><AppIcon name="arrow-left" :size="20" /> Volver</button>
      <div class="header-btns">
        <button class="icon-btn" aria-label="Compartir el menú" :disabled="!filledCount" @click="shareMenu"><AppIcon name="share" :size="20" /></button>
        <button v-if="canPrint" class="icon-btn" aria-label="Imprimir el menú" @click="printPlan"><AppIcon name="printer" :size="20" /></button>
      </div>
    </div>
    <h2 class="detail-title no-print">Menú semanal</h2>

    <div class="week-nav no-print">
      <button class="icon-btn" aria-label="Semana anterior" @click="shiftWeek(-1)"><AppIcon name="chevron-left" :size="20" /></button>
      <button class="week-label" :disabled="isThisWeek" @click="weekStart = thisWeek">
        <span>{{ weekTitle }}</span>
        <small>{{ weekRange }}<template v-if="!isThisWeek"> · volver a esta semana</template></small>
      </button>
      <button class="icon-btn" aria-label="Semana siguiente" @click="shiftWeek(1)"><AppIcon name="chevron-right" :size="20" /></button>
    </div>

    <!-- The plan pays off here: what to buy for everything that is planned -->
    <button class="restock-cta no-print" :disabled="!plannedRecipes.length" @click="openShopping">
      <AppIcon name="cart" :size="18" />
      <span v-if="plannedRecipes.length">Armar la lista de compras de la semana</span>
      <span v-else>Elegí recetas para armar la lista de compras</span>
      <AppIcon name="chevron-right" :size="16" />
    </button>

    <button v-if="ready && !filledCount && previousWeekCount" class="btn-secondary copy-week no-print" @click="copyPreviousWeek">
      <AppIcon name="undo" :size="16" /> Repetir el menú de la semana anterior
    </button>

    <div class="plan-days no-print">
      <section v-for="d in days" :key="d.iso" class="plan-day" :class="{ today: d.isToday }">
        <header class="plan-day-head">
          <span class="plan-day-name">{{ d.weekday }}</span>
          <span class="plan-day-date">{{ d.label }}</span>
          <span v-if="d.isToday" class="today-badge">Hoy</span>
        </header>
        <button
          v-for="m in MEALS" :key="m.key"
          class="plan-slot card-btn" :class="{ filled: slot(d.iso, m.key) }"
          :aria-label="`${d.weekday} ${m.label}: ${slot(d.iso, m.key)?.title || 'sin planificar'}`"
          @click="openCell(d, m)"
        >
          <span class="plan-slot-label">{{ m.label }}</span>
          <span v-if="slot(d.iso, m.key)" class="plan-slot-title">
            {{ slot(d.iso, m.key).title }}
            <AppIcon v-if="slot(d.iso, m.key).recipeId" name="book" :size="13" />
          </span>
          <span v-else class="plan-slot-add"><AppIcon name="plus" :size="14" /> Agregar</span>
        </button>
      </section>
    </div>

    <!-- Print-only table -->
    <div class="print-only">
      <div class="print-title">Menú semanal · {{ weekRange }}</div>
      <table class="print-table">
        <thead><tr><th>Día</th><th v-for="m in MEALS" :key="m.key">{{ m.label }}</th></tr></thead>
        <tbody>
          <tr v-for="d in days" :key="d.iso">
            <th>{{ d.weekday }} {{ d.label }}</th>
            <td v-for="m in MEALS" :key="m.key">{{ slot(d.iso, m.key)?.title || '' }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>

  <!-- ══ Slot ══ -->
  <SheetModal v-model="showCell" :title="cellTitle">
    <label class="field-label" for="c-input">¿Qué vas a comer?</label>
    <input
      id="c-input" ref="cellInputEl" v-model="cellInput" class="input"
      placeholder="Escribí o elegí una receta" autocomplete="off" enterkeyhint="done"
      @input="cellRecipeId = null" @keyup.enter="saveCell"
    />

    <template v-if="recipeOptions.length">
      <div class="filter-row-label">{{ cellInput.trim() && !cellRecipeId ? 'Recetas que coinciden' : 'Tus recetas' }}</div>
      <div class="recipe-picker-list">
        <button
          v-for="r in recipeOptions" :key="r.id"
          class="recipe-picker-item" :class="{ selected: cellRecipeId === r.id }"
          @click="pickRecipe(r)"
        >
          {{ r.title }}
          <small v-if="r.prepTime"> · {{ r.prepTime }} min</small>
        </button>
      </div>
    </template>
    <p v-else-if="!recipes.length" class="field-hint">Cuando tengas recetas guardadas vas a poder elegirlas acá, y la app arma la lista de compras de la semana.</p>

    <div class="modal-actions">
      <button v-if="activeSlot" class="btn-ghost" @click="clearCell">Borrar</button>
      <button v-if="activeSlot?.recipeId" class="btn-ghost" @click="openRecipe(activeSlot.recipeId)">Ver receta</button>
      <div class="modal-actions-right">
        <button class="btn-secondary" @click="showCell = false">Cancelar</button>
        <button class="btn-primary" @click="saveCell">Guardar</button>
      </div>
    </div>
  </SheetModal>

  <!-- ══ Shopping list for the week ══ -->
  <SheetModal v-model="showShopping" title="Compras de la semana" tall>
    <template v-if="shoppingRows.length">
      <p class="modal-subtitle">
        Para {{ plannedRecipes.length === 1 ? 'la receta planificada' : `las ${plannedRecipes.length} recetas planificadas` }}
        te falta esto en la despensa:
      </p>
      <div class="restock-list">
        <label v-for="row in shoppingRows" :key="row.name" class="restock-row check-row" :class="{ off: !row.include }">
          <input v-model="row.include" type="checkbox" class="deduction-check" />
          <span class="restock-name">
            {{ row.name }}<span v-if="row.detail" class="item-detail"> · {{ row.detail }}</span>
            <span class="restock-tag">{{ row.recipes.join(', ') }}</span>
          </span>
        </label>
      </div>
    </template>
    <div v-else class="empty-state compact">
      <AppIcon name="check" :size="40" color="var(--primary)" />
      <p>Tenés todo lo que piden las recetas de esta semana.</p>
    </div>

    <div class="modal-actions sticky-actions">
      <div class="modal-actions-right">
        <button class="btn-secondary" @click="showShopping = false">{{ shoppingRows.length ? 'Cancelar' : 'Cerrar' }}</button>
        <button v-if="shoppingRows.length" class="btn-primary" :disabled="!shoppingCount" @click="addToShopping">
          Agregar{{ shoppingCount ? ` ${shoppingCount}` : '' }} a compras
        </button>
      </div>
    </div>
  </SheetModal>
</template>

<script setup>
import { ref, computed, onMounted, watch, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { Capacitor } from '@capacitor/core'
import { db } from '../db/index'
import { useProfileStore } from '../stores/profileStore'
import { useToast }   from '../composables/useToast'
import { useHaptics } from '../composables/useHaptics'
import { useShare }   from '../composables/useShare'
import { useToday }   from '../composables/useToday'
import { useSheet, canGoBack, settled } from '../composables/useRouteState'
import { addShoppingItems } from '../services/shopping'
import { addDays, diffDays, formatDate, startOfWeek, weekDays } from '../lib/dates'
import { missingForRecipes } from '../lib/recipes'
import { sameName, searchMatch } from '../lib/matching'
import AppIcon    from '../components/AppIcon.vue'
import SheetModal from '../components/SheetModal.vue'

const router       = useRouter()
const profileStore = useProfileStore()
const toast        = useToast()
const haptics      = useHaptics()
const today        = useToday()
const { shareText } = useShare()

const MEALS = [
  { key: 'desayuno', label: 'Desayuno' },
  { key: 'almuerzo', label: 'Almuerzo' },
  { key: 'cena',     label: 'Cena' },
]
// The Android WebView has no print dialog; there the menu is shared as text instead.
const canPrint = !Capacitor.isNativePlatform() && typeof window.print === 'function'

const weekStart   = ref(startOfWeek(today.value))
const assignments = ref({})          // 'YYYY-MM-DD-meal' → { title, recipeId }
const previousWeekCount = ref(0)
const recipes  = ref([])
const products = ref([])
const ready    = ref(false)

const showCell     = useSheet('celda')
const showShopping = useSheet('lista')
const activeDay    = ref(null)
const activeMeal   = ref(null)
const cellInput    = ref('')
const cellRecipeId = ref(null)
const cellInputEl  = ref(null)
const shoppingRows = ref([])

/* ── Week ── */
const thisWeek   = computed(() => startOfWeek(today.value))
const isThisWeek = computed(() => weekStart.value === thisWeek.value)
const days = computed(() => weekDays(weekStart.value).map(iso => {
  const weekday = formatDate(iso, { weekday: 'long' })
  return {
    iso,
    weekday: weekday.charAt(0).toUpperCase() + weekday.slice(1),
    label: formatDate(iso, { day: 'numeric', month: 'short' }),
    isToday: iso === today.value,
  }
}))
const weekTitle = computed(() => {
  const offset = diffDays(weekStart.value, thisWeek.value) / 7
  if (offset === 0)  return 'Esta semana'
  if (offset === -1) return 'Semana pasada'
  if (offset === 1)  return 'Próxima semana'
  return offset > 0 ? `En ${offset} semanas` : `Hace ${-offset} semanas`
})
const weekRange = computed(() => `${formatDate(weekStart.value)} – ${formatDate(addDays(weekStart.value, 6))}`)

function shiftWeek(delta) { weekStart.value = addDays(weekStart.value, delta * 7) }

/* ── Slots ── */
// Older versions stored the title as a plain string.
const normalizeSlot = (v) => (typeof v === 'string' ? (v.trim() ? { title: v.trim(), recipeId: null } : null) : (v?.title ? { title: v.title, recipeId: v.recipeId ?? null } : null))
const slot = (iso, meal) => assignments.value[`${iso}-${meal}`] || null
const filledCount = computed(() => Object.keys(assignments.value).length)
const activeSlot  = computed(() => (activeDay.value && activeMeal.value ? slot(activeDay.value.iso, activeMeal.value.key) : null))
const cellTitle   = computed(() => (activeDay.value ? `${activeDay.value.weekday} · ${activeMeal.value.label}` : ''))

const recipeOf = (s) => recipes.value.find(r => r.id === s.recipeId) || recipes.value.find(r => sameName(r.title, s.title)) || null
/** Recipes behind this week's slots (each once). */
const plannedRecipes = computed(() => {
  const seen = new Map()
  for (const s of Object.values(assignments.value)) {
    const r = recipeOf(s)
    if (r) seen.set(r.id, r)
  }
  return [...seen.values()]
})

const recipeOptions = computed(() => {
  const q = cellInput.value.trim()
  const usable = recipes.value.filter(r => r.status !== 'descartada')
  const list = q && !cellRecipeId.value ? usable.filter(r => searchMatch(r.title, q)) : usable
  // Approved first: those are the ones you already know work.
  return [...list].sort((a, b) => (a.status === 'aprobada' ? 0 : 1) - (b.status === 'aprobada' ? 0 : 1) || a.title.localeCompare(b.title, 'es')).slice(0, 30)
})
const shoppingCount = computed(() => shoppingRows.value.filter(r => r.include).length)

/* ── Data ── */
onMounted(load)
watch(() => profileStore.activeProfileId, load)
watch(weekStart, loadPlan)

const planKey = (week) => [profileStore.activeProfileId, week]
const readPlan = async (week) => {
  const row = await db.mealPlans.where('[profileId+week]').equals(planKey(week)).first()
  const out = {}
  for (const [key, value] of Object.entries(row?.assignments || {})) {
    const s = normalizeSlot(value)
    if (s) out[key] = s
  }
  return out
}

async function load() {
  const profileId = profileStore.activeProfileId
  if (!profileId) return
  const [r, p] = await Promise.all([
    db.recipes.where('profileId').equals(profileId).toArray(),
    db.products.where('profileId').equals(profileId).toArray(),
  ])
  recipes.value  = r
  products.value = p
  await loadPlan()
  ready.value = true
}

async function loadPlan() {
  if (!profileStore.activeProfileId) return
  const week = weekStart.value
  const [current, previous] = await Promise.all([readPlan(week), readPlan(addDays(week, -7))])
  if (week !== weekStart.value) return          // the user moved on while this was loading
  assignments.value = current
  previousWeekCount.value = Object.keys(previous).length
}

/** One row per profile and week, written inside a transaction so quick edits can't create twins. */
async function persist() {
  const week = weekStart.value
  const data = { ...assignments.value }
  await db.transaction('rw', db.mealPlans, async () => {
    const row = await db.mealPlans.where('[profileId+week]').equals(planKey(week)).first()
    if (row) await db.mealPlans.update(row.id, { assignments: data })
    else await db.mealPlans.add({ profileId: profileStore.activeProfileId, week, assignments: data })
  })
}

function openCell(day, meal) {
  activeDay.value  = day
  activeMeal.value = meal
  const current = slot(day.iso, meal.key)
  cellInput.value    = current?.title || ''
  cellRecipeId.value = current?.recipeId ?? null
  showCell.value = true
  // Focus only when empty: on a filled slot the keyboard would just hide the recipes.
  if (!current) nextTick(() => setTimeout(() => cellInputEl.value?.focus(), 250))
}

function pickRecipe(r) {
  haptics.selection()
  cellInput.value = r.title
  cellRecipeId.value = r.id
}

async function saveCell() {
  if (!activeDay.value) return
  const key = `${activeDay.value.iso}-${activeMeal.value.key}`
  const title = cellInput.value.trim()
  const next = { ...assignments.value }
  if (title) {
    // Typing a recipe's name links it too (and takes the recipe's own spelling).
    const recipe = recipes.value.find(r => r.id === cellRecipeId.value) || recipes.value.find(r => sameName(r.title, title))
    next[key] = { title: recipe && sameName(recipe.title, title) ? recipe.title : title, recipeId: recipe?.id ?? null }
  } else delete next[key]
  assignments.value = next
  showCell.value = false
  haptics.light()
  await persist()
}

async function clearCell() {
  const next = { ...assignments.value }
  delete next[`${activeDay.value.iso}-${activeMeal.value.key}`]
  assignments.value = next
  showCell.value = false
  await persist()
}

/** Close the slot sheet first: "back" from the recipe must return to the week, not to a sheet with nothing behind it. */
async function openRecipe(id) {
  showCell.value = false
  await settled()
  router.push({ path: '/recetas', query: { r: String(id) } })
}

async function copyPreviousWeek() {
  const previous = await readPlan(addDays(weekStart.value, -7))
  const next = {}
  for (const [key, value] of Object.entries(previous)) {
    const iso = key.slice(0, 10)
    next[`${addDays(iso, 7)}${key.slice(10)}`] = value
  }
  assignments.value = next
  await persist()
  toast.success('Menú copiado de la semana anterior')
}

/* ── Shopping list ── */
function openShopping() {
  shoppingRows.value = missingForRecipes(plannedRecipes.value, products.value).map(m => ({ ...m, include: true }))
  showShopping.value = true
}

async function addToShopping() {
  const chosen = shoppingRows.value.filter(r => r.include)
  const added = await addShoppingItems(chosen.map(r => ({ name: r.name, detail: r.detail || null, origin: 'plan' })))
  haptics.medium()
  showShopping.value = false
  toast.success(added
    ? (added === 1 ? '1 ingrediente agregado a Compras' : `${added} ingredientes agregados a Compras`)
    : 'Ya estaban en tu lista de compras')
}

/* ── Share / print ── */
async function shareMenu() {
  const lines = days.value
    .map(d => {
      const parts = MEALS.map(m => (slot(d.iso, m.key) ? `${m.label}: ${slot(d.iso, m.key).title}` : null)).filter(Boolean)
      return parts.length ? `${d.weekday} ${d.label}\n  ${parts.join('\n  ')}` : null
    })
    .filter(Boolean)
  const text = `📅 Menú semanal · ${weekRange.value}\n\n${lines.join('\n\n')}\n\n— Mi Cocina`
  const result = await shareText({ title: 'Menú semanal', text })
  if (result === 'copied') toast.success('Menú copiado al portapapeles')
  else if (result === 'failed') toast.error('No se pudo compartir el menú')
}

function printPlan() { window.print() }

function goBack() {
  if (canGoBack()) router.back()
  else router.replace('/recetas')
}
</script>

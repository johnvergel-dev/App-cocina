<template>
  <div class="view">
    <div class="view-header">
      <h2>Nutrición</h2>
      <div class="header-btns">
        <button class="icon-btn" aria-label="Ver métricas" @click="router.push('/metricas')">
          <AppIcon name="chart" :size="21" />
        </button>
        <button class="btn-primary" @click="openAdd()">+ Registrar</button>
      </div>
    </div>

    <!-- Any day, not just today: forgetting to log dinner shouldn't lose it -->
    <div class="day-nav">
      <button class="icon-btn" aria-label="Día anterior" @click="shiftDay(-1)"><AppIcon name="chevron-left" :size="20" /></button>
      <button class="day-label" :disabled="isToday" :aria-label="isToday ? dayLabel : `${dayLabel}. Volver a hoy`" @click="day = today">
        {{ dayLabel }}<span v-if="!isToday" class="day-back">Volver a hoy</span>
      </button>
      <button class="icon-btn" aria-label="Día siguiente" :disabled="isToday" @click="shiftDay(1)"><AppIcon name="chevron-right" :size="20" /></button>
    </div>

    <div class="calorie-ring-card" :class="{ 'ring-celebrate': celebrate }">
      <div class="calorie-ring">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle class="ring-track" cx="60" cy="60" :r="R" :stroke-width="STROKE" />
          <circle
            class="ring-fill" :class="{ over: pillClass === 'over' }"
            cx="60" cy="60" :r="R" :stroke-width="STROKE"
            :stroke-dasharray="CIRC" :stroke-dashoffset="dashOffset"
          />
        </svg>
        <div class="ring-center">
          <span class="ring-value"><AnimatedNumber :value="dayCalories" :format="intFmt" /></span>
          <span class="ring-unit">kcal</span>
        </div>
      </div>
      <div class="calorie-meta">
        <div class="calorie-meta-row">
          <span class="calorie-meta-big">{{ Math.round(progress) }}%</span>
          <button class="calorie-meta-goal goal-link" aria-label="Cambiar la meta diaria" @click="openGoal">de {{ goal }} kcal <AppIcon name="edit" :size="11" /></button>
        </div>
        <span class="calorie-pill" :class="pillClass">
          <AppIcon v-if="pillClass === 'met'" name="check" :size="12" />
          {{ pillText }}
        </span>
      </div>
    </div>

    <template v-if="quickPicks.length">
      <div class="section-header">Registrar con un toque</div>
      <div class="filter-chips wrap">
        <button v-for="q in quickPicks" :key="q.key" class="filter-chip quick-meal-chip" @click="quickLog(q)">
          <AppIcon :name="q.planned ? 'calendar' : 'plus'" :size="12" />
          {{ q.description }}
          <span v-if="q.calories" class="chip-kcal">{{ q.calories }} kcal</span>
        </button>
      </div>
    </template>

    <template v-if="ready">
      <div v-if="!dayMeals.length" class="empty-state compact">
        <AppIcon name="heart" :size="44" color="var(--border)" />
        <p>{{ isToday ? 'Todavía no registraste comidas hoy.' : 'Sin comidas registradas este día.' }}</p>
      </div>

      <template v-else>
        <div class="section-header">Comidas ({{ dayMeals.length }})</div>
        <TransitionGroup name="list" tag="div" class="meal-list">
          <div v-for="meal in dayMeals" :key="meal.id" class="meal-card">
            <button class="meal-main card-btn" :aria-label="`Editar ${meal.description}`" @click="openEdit(meal)">
              <span class="meal-time-col">{{ meal.time }}</span>
              <span class="meal-desc">{{ meal.description }}</span>
              <span class="meal-cal">{{ meal.calories }} kcal</span>
            </button>
            <button class="delete-btn" :aria-label="`Eliminar ${meal.description}`" @click="deleteMeal(meal)">
              <AppIcon name="x" :size="15" />
            </button>
          </div>
        </TransitionGroup>
      </template>
    </template>
  </div>

  <!-- ══ Add / edit meal ══ -->
  <SheetModal v-model="showForm" :title="editingId ? 'Editar comida' : 'Registrar comida'">
    <label class="field-label" for="m-desc">¿Qué comiste?</label>
    <input
      id="m-desc" v-model="form.description" class="input" :class="{ invalid: errors.description }"
      placeholder="Ej: Arroz con pollo" list="m-suggestions" autocomplete="off"
      @input="onDescriptionInput"
    />
    <datalist id="m-suggestions">
      <option v-for="s in suggestions" :key="s" :value="s" />
    </datalist>

    <div class="field-row">
      <div class="field-col">
        <label class="field-label" for="m-kcal">Calorías</label>
        <input
          id="m-kcal" v-model="form.calories" type="number" inputmode="numeric" min="0" class="input"
          :class="{ invalid: errors.calories }" placeholder="Ej: 450" @input="errors.calories = false"
        />
      </div>
      <div class="field-col">
        <label class="field-label" for="m-time">Hora</label>
        <input id="m-time" v-model="form.time" type="time" class="input" />
      </div>
    </div>
    <p v-if="errors.description || errors.calories" class="field-error">Completá qué comiste y las calorías.</p>
    <p v-else-if="recipeHint" class="field-hint">Calorías tomadas de tu receta «{{ recipeHint }}».</p>

    <div class="modal-actions">
      <button v-if="editingId" class="btn-danger icon-only" aria-label="Eliminar comida" @click="deleteEditing">
        <AppIcon name="trash" :size="18" />
      </button>
      <div class="modal-actions-right">
        <button class="btn-secondary" @click="showForm = false">Cancelar</button>
        <button class="btn-primary" @click="saveMeal">{{ editingId ? 'Guardar' : 'Registrar' }}</button>
      </div>
    </div>
  </SheetModal>

  <!-- ══ Daily goal ══ -->
  <SheetModal v-model="showGoal" title="Meta diaria">
    <label class="field-label" for="g-kcal">Calorías por día</label>
    <input id="g-kcal" v-model="goalInput" type="number" inputmode="numeric" min="500" max="10000" class="input" @keyup.enter="saveGoal" />
    <p class="field-hint">Un día cuenta «en meta» si quedás a ±10 % de este número.</p>
    <div class="modal-actions">
      <div class="modal-actions-right">
        <button class="btn-secondary" @click="showGoal = false">Cancelar</button>
        <button class="btn-primary" @click="saveGoal">Guardar</button>
      </div>
    </div>
  </SheetModal>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { db } from '../db/index'
import { useProfileStore } from '../stores/profileStore'
import { useToast }    from '../composables/useToast'
import { useHaptics }  from '../composables/useHaptics'
import { useToday }    from '../composables/useToday'
import { useSheet }    from '../composables/useRouteState'
import { addDays, formatDate, nowHHMM, startOfWeek } from '../lib/dates'
import { frequentMeals, GOAL_BAND } from '../lib/nutrition'
import { normalize, sameName } from '../lib/matching'
import AppIcon        from '../components/AppIcon.vue'
import AnimatedNumber from '../components/AnimatedNumber.vue'
import SheetModal     from '../components/SheetModal.vue'

const router       = useRouter()
const profileStore = useProfileStore()
const toast        = useToast()
const haptics      = useHaptics()
const today        = useToday()

const meals    = ref([])
const recipes  = ref([])
const plan     = ref({})     // assignments of the week that contains `day`
const ready    = ref(false)
const day      = ref(today.value)
const celebrate = ref(false)

const showForm = useSheet('comida')
const showGoal = useSheet('meta')
const editingId = ref(null)
const form      = ref({ description: '', calories: '', time: nowHHMM(), recipeId: null })
const errors    = ref({ description: false, calories: false })
const recipeHint = ref('')
const goalInput  = ref('')

// Calorie ring geometry
const R = 52, STROKE = 12
const CIRC = 2 * Math.PI * R
const intFmt = (n) => Math.round(n).toString()

const SLOT_TIME = { desayuno: '08:00', almuerzo: '13:00', cena: '20:00' }

const isToday  = computed(() => day.value === today.value)
const dayLabel = computed(() => {
  const text = formatDate(day.value, { weekday: 'long', day: 'numeric', month: 'long' })
  if (isToday.value) return `Hoy · ${text}`
  if (day.value === addDays(today.value, -1)) return `Ayer · ${text}`
  return text.charAt(0).toUpperCase() + text.slice(1)
})

const dayMeals    = computed(() => meals.value.filter(m => m.date === day.value).sort((a, b) => String(a.time).localeCompare(String(b.time))))
const dayCalories = computed(() => dayMeals.value.reduce((s, m) => s + (Number(m.calories) || 0), 0))
const goal        = computed(() => profileStore.activeProfile?.dailyCalorieGoal || 2000)
const progress    = computed(() => (dayCalories.value / goal.value) * 100)
const remaining   = computed(() => goal.value - dayCalories.value)
const dashOffset  = computed(() => CIRC * (1 - Math.min(progress.value, 100) / 100))

// Same ±10 % band the metrics use: reaching the goal is "met" until you pass it by more than that.
const pillClass = computed(() => (remaining.value > 0 ? 'under' : progress.value <= 100 * (1 + GOAL_BAND) ? 'met' : 'over'))
const pillText  = computed(() => {
  if (pillClass.value === 'under') return `Te quedan ${remaining.value} kcal`
  if (pillClass.value === 'met')   return '¡Meta alcanzada!'
  return `${-remaining.value} kcal de más`
})

/** One-tap candidates: what was planned for this day and isn't logged yet, then the usual meals. */
const quickPicks = computed(() => {
  const logged = new Set(dayMeals.value.map(m => normalize(m.description)))
  const picks = []
  for (const [slot, time] of Object.entries(SLOT_TIME)) {
    const raw = plan.value[`${day.value}-${slot}`]
    const title = typeof raw === 'string' ? raw : raw?.title
    if (!title || logged.has(normalize(title))) continue
    const recipe = recipes.value.find(r => r.id === raw?.recipeId) || recipes.value.find(r => sameName(r.title, title))
    picks.push({ key: `plan-${slot}`, planned: true, description: title, calories: recipe?.estimatedCalories || null, recipeId: recipe?.id ?? null, time })
  }
  const taken = new Set(picks.map(p => normalize(p.description)))
  for (const f of frequentMeals(meals.value, { today: today.value })) {
    if (picks.length >= 6) break
    if (!taken.has(normalize(f.description))) picks.push({ key: `freq-${f.description}`, planned: false, ...f, time: null })
  }
  return picks
})

const suggestions = computed(() => {
  const set = new Set(recipes.value.filter(r => r.status !== 'descartada').map(r => r.title))
  for (const f of frequentMeals(meals.value, { limit: 12, today: today.value })) set.add(f.description)
  return [...set]
})

/** Celebrate the moment a meal takes today's total past the goal (not when just browsing days). */
function celebrateIfReached(progressBefore) {
  if (isToday.value && progressBefore < 100 && progress.value >= 100) {
    celebrate.value = true
    haptics.medium()
    setTimeout(() => { celebrate.value = false }, 700)
  }
}

onMounted(load)
watch(() => profileStore.activeProfileId, load)
watch(day, loadPlan)
// Past midnight with the app open: follow the new day if we were looking at "today".
watch(today, (now, before) => { if (day.value === before) day.value = now })

async function load() {
  const profileId = profileStore.activeProfileId
  if (!profileId) return
  const [m, r] = await Promise.all([
    db.meals.where('profileId').equals(profileId).toArray(),
    db.recipes.where('profileId').equals(profileId).toArray(),
  ])
  meals.value   = m
  recipes.value = r.map(({ id, title, estimatedCalories, status }) => ({ id, title, estimatedCalories, status }))
  await loadPlan()
  ready.value = true
}

async function loadPlan() {
  const profileId = profileStore.activeProfileId
  if (!profileId) return
  const row = await db.mealPlans.where('[profileId+week]').equals([profileId, startOfWeek(day.value)]).first()
  plan.value = row?.assignments || {}
}

function shiftDay(delta) {
  const next = addDays(day.value, delta)
  if (next <= today.value) day.value = next
}

/* ── Meals ── */
const defaultTime = () => (isToday.value ? nowHHMM() : '12:00')

function openAdd(prefill = {}) {
  saving = false
  editingId.value = null
  recipeHint.value = ''
  errors.value = { description: false, calories: false }
  form.value = { description: prefill.description || '', calories: prefill.calories || '', time: prefill.time || defaultTime(), recipeId: prefill.recipeId ?? null }
  showForm.value = true
}

function openEdit(meal) {
  saving = false
  editingId.value = meal.id
  recipeHint.value = ''
  errors.value = { description: false, calories: false }
  form.value = { description: meal.description, calories: meal.calories, time: meal.time || '12:00', recipeId: meal.recipeId ?? null }
  showForm.value = true
}

/** Typing the name of one of your recipes brings its calories along. */
function onDescriptionInput() {
  errors.value.description = false
  const recipe = recipes.value.find(r => r.estimatedCalories && sameName(r.title, form.value.description))
  if (recipe && (form.value.calories === '' || recipeHint.value)) {
    form.value.calories = recipe.estimatedCalories
    form.value.recipeId = recipe.id
    recipeHint.value = recipe.title
  } else if (!recipe && recipeHint.value) {
    recipeHint.value = ''
    form.value.recipeId = null
  }
}

// Set while a meal is being written and until the form is opened again, so a second
// tap on "Registrar" while the sheet slides away can't log the meal twice.
let saving = false

async function saveMeal() {
  if (saving) return
  const description = form.value.description.trim()
  const calories = Math.round(Number(form.value.calories))
  errors.value = { description: !description, calories: !(calories > 0) }
  if (errors.value.description || errors.value.calories) { haptics.medium(); return }

  saving = true
  haptics.light()
  const before = progress.value
  const data = { description, calories, time: form.value.time || defaultTime(), recipeId: form.value.recipeId ?? null }
  try {
    if (editingId.value) {
      await db.meals.update(editingId.value, data)
      toast.success('Comida actualizada')
    } else {
      await db.meals.add({ profileId: profileStore.activeProfileId, date: day.value, ...data })
      toast.success(`${calories} kcal registradas`)
    }
  } catch {
    saving = false
    toast.error('No se pudo guardar la comida')
    return
  }
  showForm.value = false
  await load()
  celebrateIfReached(before)
}

async function quickLog(pick) {
  if (!pick.calories) { openAdd(pick); return }   // planned but with unknown calories: ask
  haptics.light()
  const before = progress.value
  const id = await db.meals.add({
    profileId: profileStore.activeProfileId,
    date: day.value,
    time: isToday.value ? nowHHMM() : (pick.time || '12:00'),
    description: pick.description,
    calories: pick.calories,
    recipeId: pick.recipeId ?? null,
  })
  await load()
  celebrateIfReached(before)
  toast.undoable(`${pick.description} · ${pick.calories} kcal`, async () => { await db.meals.delete(id); await load() })
}

async function deleteMeal(meal) {
  haptics.light()
  const copy = { ...meal }
  await db.meals.delete(meal.id)
  await load()
  toast.undoable(`${copy.description} eliminada`, async () => { await db.meals.put(copy); await load() })
}

async function deleteEditing() {
  const meal = meals.value.find(m => m.id === editingId.value)
  showForm.value = false
  if (meal) await deleteMeal(meal)
}

/* ── Goal ── */
function openGoal() {
  goalInput.value = goal.value
  showGoal.value = true
}

async function saveGoal() {
  const value = Math.round(Number(goalInput.value))
  if (!(value >= 500 && value <= 10000)) { toast.error('Poné un número entre 500 y 10 000'); return }
  await profileStore.updateProfile(profileStore.activeProfileId, { dailyCalorieGoal: value })
  showGoal.value = false
  toast.success('Meta actualizada')
}
</script>

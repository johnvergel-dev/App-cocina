<template>
  <div class="view hoy-view">
    <p class="hoy-date">{{ dateLabel }}</p>

    <!-- First run: get to "what can I cook?" in a minute -->
    <section v-if="ready && showOnboarding" class="home-card onboarding-card">
      <header class="home-card-head">
        <h3><AppIcon name="sparkle" :size="16" /> Empezá en un minuto</h3>
        <button class="icon-btn" aria-label="Ocultar esta guía" @click="settings.onboardingDismissed = true">
          <AppIcon name="x" :size="18" />
        </button>
      </header>
      <ol class="onboarding-steps">
        <li :class="{ done: products.length }">
          <span class="step-check"><AppIcon v-if="products.length" name="check" :size="14" /><template v-else>1</template></span>
          <div class="step-text"><strong>Cargá tu despensa</strong><span>Marcá lo básico que ya tenés en casa.</span></div>
          <button v-if="!products.length" class="btn-primary btn-compact" @click="showStaples = true">Elegir</button>
        </li>
        <li :class="{ done: recipes.length }">
          <span class="step-check"><AppIcon v-if="recipes.length" name="check" :size="14" /><template v-else>2</template></span>
          <div class="step-text"><strong>Sumá recetas</strong><span>{{ STARTER_RECIPES.length }} recetas de ejemplo para empezar, o las tuyas.</span></div>
          <button v-if="!recipes.length" class="btn-primary btn-compact" @click="addStarters">Agregar</button>
        </li>
        <li :class="{ done: plannedToday.length }">
          <span class="step-check"><AppIcon v-if="plannedToday.length" name="check" :size="14" /><template v-else>3</template></span>
          <div class="step-text"><strong>Planificá la semana</strong><span>Y la app te arma la lista de compras.</span></div>
          <button v-if="!plannedToday.length" class="btn-secondary btn-compact" @click="router.push('/planificador')">Abrir</button>
        </li>
      </ol>
    </section>

    <!-- At a glance -->
    <div class="home-tiles">
      <button class="home-tile" :class="{ warn: attention.length }" @click="goPantry(attention.length ? 'vencer' : null)">
        <span class="tile-value">{{ attention.length }}</span>
        <span class="tile-label">por vencer</span>
      </button>
      <button class="home-tile" @click="router.replace('/compras')">
        <span class="tile-value">{{ profileStore.shoppingPendingCount }}</span>
        <span class="tile-label">por comprar</span>
      </button>
      <button class="home-tile" @click="router.replace('/nutricion')">
        <span class="tile-value">{{ todayKcal }}</span>
        <span class="tile-label">de {{ goal }} kcal</span>
        <span class="tile-meter" aria-hidden="true"><i :style="{ width: `${Math.min(100, (todayKcal / goal) * 100)}%` }" /></span>
      </button>
    </div>

    <section v-if="showBackupNudge" class="home-card nudge-card">
      <p>
        <AppIcon name="shield" :size="15" />
        <span>Tus datos viven solo en este teléfono. {{ backupAge }}</span>
      </p>
      <div class="nudge-actions">
        <button class="btn-ghost" @click="settings.backupNudgeSnoozedAt = today">Más tarde</button>
        <button class="btn-secondary btn-compact" @click="router.push('/perfiles')">Guardar una copia</button>
      </div>
    </section>

    <!-- Use this first -->
    <section v-if="attention.length" class="home-card">
      <header class="home-card-head">
        <h3><AppIcon name="alert" :size="16" /> Usá esto primero</h3>
        <button v-if="attention.length > MAX_ROWS" class="link-btn" @click="goPantry('vencer')">Ver los {{ attention.length }}</button>
      </header>
      <button v-for="p in attention.slice(0, MAX_ROWS)" :key="p.id" class="home-row home-row-tall card-btn" @click="openProduct(p)">
        <span class="home-row-main">
          <span class="home-row-title">{{ p.name }}</span>
          <span class="home-row-sub expiry-text" :class="expiry(p).level">{{ expiry(p).label }}</span>
        </span>
        <AppIcon name="chevron-right" :size="15" color="var(--text-muted)" />
      </button>
    </section>

    <!-- Today's menu -->
    <section class="home-card">
      <header class="home-card-head">
        <h3><AppIcon name="calendar" :size="16" /> Menú de hoy</h3>
        <button class="link-btn" @click="router.push('/planificador')">{{ plannedToday.length ? 'Ver la semana' : 'Planificar' }}</button>
      </header>
      <template v-if="plannedToday.length">
        <template v-for="m in MEALS" :key="m.key">
          <component
            :is="todaySlot(m.key)?.recipeId ? 'button' : 'div'"
            v-if="todaySlot(m.key)"
            class="home-row" :class="{ 'card-btn': todaySlot(m.key).recipeId }"
            @click="todaySlot(m.key).recipeId && openRecipe(todaySlot(m.key).recipeId)"
          >
            <span class="home-row-label">{{ m.label }}</span>
            <span class="home-row-title">{{ todaySlot(m.key).title }}</span>
            <AppIcon v-if="todaySlot(m.key).recipeId" name="chevron-right" :size="15" color="var(--text-muted)" />
          </component>
        </template>
      </template>
      <p v-else class="home-empty">Nada planificado para hoy.</p>
    </section>

    <!-- What can I cook? -->
    <section v-if="recipes.length" class="home-card">
      <header class="home-card-head">
        <h3><AppIcon name="book" :size="16" /> Para cocinar hoy</h3>
        <button class="link-btn" @click="router.replace('/recetas')">Recetario</button>
      </header>
      <template v-if="suggestions.length">
        <button v-for="s in suggestions" :key="s.recipe.id" class="home-row home-row-tall card-btn" @click="openRecipe(s.recipe.id)">
          <span class="home-row-main">
            <span class="home-row-title">{{ s.recipe.title }}</span>
            <span class="home-row-sub">
              <span v-if="!s.missing.length" class="ready-hint"><AppIcon name="check" :size="12" /> Tenés todo</span>
              <span v-else class="missing-hint">Falta: {{ s.missing.map(i => i.name).join(', ') }}</span>
              <span v-if="s.recipe.prepTime"> · {{ s.recipe.prepTime }} min</span>
            </span>
            <span v-if="s.rescues.length" class="rescue-hint">Aprovecha {{ s.rescues.join(', ') }}, que está por vencer</span>
          </span>
          <AppIcon name="chevron-right" :size="15" color="var(--text-muted)" />
        </button>
      </template>
      <p v-else class="home-empty">
        {{ products.length
          ? 'Con lo que hay en la despensa todavía no sale ninguna receta. Mirá qué falta en el recetario.'
          : 'Cargá tu despensa y acá vas a ver qué podés cocinar con lo que tenés.' }}
      </p>
    </section>
  </div>

  <StaplesSheet v-model="showStaples" :existing="products" @added="load" />
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { db } from '../db/index'
import { useProfileStore } from '../stores/profileStore'
import { useSettings } from '../composables/useSettings'
import { useToast }    from '../composables/useToast'
import { useToday }    from '../composables/useToday'
import { useSheet }    from '../composables/useRouteState'
import { addStarterRecipes } from '../services/recipes'
import { STARTER_RECIPES } from '../data/starterRecipes'
import { expiringProducts, expiryInfo } from '../lib/pantry'
import { suggestRecipes } from '../lib/recipes'
import { sameName } from '../lib/matching'
import { diffDays, formatDate, startOfWeek, toISODate } from '../lib/dates'
import AppIcon      from '../components/AppIcon.vue'
import StaplesSheet from '../components/StaplesSheet.vue'

/**
 * Home: the one screen that ties the modules together — what is about to expire,
 * what is planned, what can be cooked with what is in the pantry.
 */
const router       = useRouter()
const profileStore = useProfileStore()
const settings     = useSettings()
const toast        = useToast()
const today        = useToday()

const MEALS = [
  { key: 'desayuno', label: 'Desayuno' },
  { key: 'almuerzo', label: 'Almuerzo' },
  { key: 'cena',     label: 'Cena' },
]
const MAX_ROWS = 4

const products = ref([])
const recipes  = ref([])
const plan     = ref({})
const todayKcal = ref(0)
const totalRecords = ref(0)
const ready    = ref(false)
const showStaples = useSheet('basicos')

const dateLabel = computed(() => {
  const text = formatDate(today.value, { weekday: 'long', day: 'numeric', month: 'long' })
  return text.charAt(0).toUpperCase() + text.slice(1)
})
const goal = computed(() => profileStore.activeProfile?.dailyCalorieGoal || 2000)

const expiry = (p) => expiryInfo(p, today.value)
const attention = computed(() => expiringProducts(products.value, today.value))
const suggestions = computed(() => suggestRecipes(recipes.value, products.value, { today: today.value, limit: 3 }))

function todaySlot(meal) {
  const raw = plan.value[`${today.value}-${meal}`]
  if (!raw) return null
  const title = typeof raw === 'string' ? raw.trim() : raw.title
  if (!title) return null
  const recipe = recipes.value.find(r => r.id === raw.recipeId) || recipes.value.find(r => sameName(r.title, title))
  return { title, recipeId: recipe?.id ?? null }
}
const plannedToday = computed(() => MEALS.map(m => todaySlot(m.key)).filter(Boolean))

const showOnboarding = computed(() => !settings.onboardingDismissed && (!products.value.length || !recipes.value.length))

/* Backup reminder: only once there is something worth losing, and not more than every two weeks. */
const daysSinceBackup = computed(() => (settings.lastBackupAt ? diffDays(today.value, toISODate(new Date(settings.lastBackupAt))) : null))
const showBackupNudge = computed(() => {
  if (!ready.value || showOnboarding.value || totalRecords.value < 15) return false
  if (daysSinceBackup.value !== null && daysSinceBackup.value <= 30) return false
  // Never backed up: give a new user a week before bringing it up.
  if (daysSinceBackup.value === null && diffDays(today.value, settings.firstSeenAt || today.value) < 7) return false
  const snoozed = settings.backupNudgeSnoozedAt
  return !snoozed || diffDays(today.value, snoozed) >= 14
})
const backupAge = computed(() =>
  daysSinceBackup.value === null ? 'Todavía no guardaste ninguna copia.' : `La última copia es de hace ${daysSinceBackup.value} días.`
)

onMounted(load)
watch(() => profileStore.activeProfileId, load)
watch(today, load)
// Coming back to the app after a while: the pantry may have been edited from a notification, etc.
const onVisible = () => { if (!document.hidden) load() }
document.addEventListener('visibilitychange', onVisible)
onUnmounted(() => document.removeEventListener('visibilitychange', onVisible))

async function load() {
  const profileId = profileStore.activeProfileId
  if (!profileId) return
  const [p, r, meals, planRow, mealCount] = await Promise.all([
    db.products.where('profileId').equals(profileId).toArray(),
    db.recipes.where('profileId').equals(profileId).toArray(),
    db.meals.where('[profileId+date]').equals([profileId, today.value]).toArray(),
    db.mealPlans.where('[profileId+week]').equals([profileId, startOfWeek(today.value)]).first(),
    db.meals.where('profileId').equals(profileId).count(),
  ])
  products.value  = p
  recipes.value   = r
  plan.value      = planRow?.assignments || {}
  todayKcal.value = meals.reduce((s, m) => s + (Number(m.calories) || 0), 0)
  totalRecords.value = p.length + r.length + mealCount
  ready.value     = true
  profileStore.refreshShoppingCount()
}

async function addStarters() {
  const added = await addStarterRecipes(profileStore.activeProfileId)
  await load()
  if (added) toast.success(`${added} recetas agregadas a tu recetario`)
}

/* Links into other screens are pushed, so "back" returns here. */
const goPantry    = (filter) => (filter ? router.push({ path: '/despensa', query: { f: filter } }) : router.replace('/despensa'))
const openProduct = (p)  => router.push({ path: '/despensa', query: { p: String(p.id) } })
const openRecipe  = (id) => router.push({ path: '/recetas', query: { r: String(id) } })
</script>

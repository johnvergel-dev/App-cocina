<template>
  <Transition :name="direction === 'forward' ? 'slide-left' : 'slide-right'" mode="out-in">

    <!-- ══ LIST ══ -->
    <div v-if="panel === 'list'" key="list" class="view">
      <div class="view-header">
        <h2>Recetario</h2>
        <div class="header-btns">
          <button class="cocina-toggle-btn" aria-label="Menú semanal" @click="router.push('/planificador')">
            <AppIcon name="calendar" :size="17" />
          </button>
          <button
            class="cocina-toggle-btn" :class="{ active: settings.cocinaMode }"
            :aria-pressed="settings.cocinaMode" aria-label="Cocina con lo que tenés"
            @click="toggleCocina"
          ><AppIcon name="pantry" :size="17" /></button>
          <button
            class="filter-toggle-btn" :class="{ active: showFilters || activeFilterCount > 0 }"
            :aria-expanded="showFilters" aria-label="Filtros" @click="showFilters = !showFilters"
          >
            <AppIcon name="sliders" :size="17" />
            <span v-if="activeFilterCount" class="filter-badge">{{ activeFilterCount }}</span>
          </button>
        </div>
      </div>

      <div v-if="recipes.length" class="search-bar-wrap">
        <div class="search-bar">
          <AppIcon name="search" :size="15" color="var(--text-muted)" />
          <input v-model="searchQuery" placeholder="Buscar por título, etiqueta o ingrediente…" class="search-input" aria-label="Buscar receta" />
          <button v-if="searchQuery" class="search-clear" aria-label="Borrar búsqueda" @click="searchQuery = ''">
            <AppIcon name="x" :size="13" />
          </button>
        </div>
      </div>

      <Transition name="slide-down">
        <div v-if="showFilters" class="adv-filter-panel">
          <div class="filter-row-label">Dificultad</div>
          <div class="filter-chips">
            <button v-for="d in diffOptions" :key="d.val" class="filter-chip" :class="[{ active: filterDifficulty === d.val }, d.cls]" @click="filterDifficulty = d.val">{{ d.label }}</button>
          </div>

          <div class="filter-row-label">Calificación mínima</div>
          <div class="filter-chips">
            <button v-for="n in [0, 1, 2, 3, 4, 5]" :key="n" class="filter-chip" :class="{ active: filterMinRating === n }" :aria-label="n ? `${n} estrellas o más` : 'Todas'" @click="filterMinRating = n">{{ n === 0 ? 'Todas' : '★'.repeat(n) }}</button>
          </div>

          <div class="filter-row-label">Tiempo máximo</div>
          <div class="filter-chips">
            <button v-for="t in timeOptions" :key="t.val" class="filter-chip" :class="{ active: filterMaxTime === t.val }" @click="filterMaxTime = t.val">{{ t.label }}</button>
          </div>

          <template v-if="allTags.length">
            <div class="filter-row-label">Etiquetas</div>
            <div class="filter-chips wrap">
              <button v-for="tag in allTags" :key="tag" class="filter-chip" :class="{ active: filterTags.includes(tag) }" @click="toggleTag(tag)">{{ tag }}</button>
            </div>
          </template>

          <div class="filter-row-label">Contiene ingrediente</div>
          <div class="filter-tag-wrap">
            <span v-for="ing in filterIngInclude" :key="ing" class="filter-tag include">{{ ing }}<button :aria-label="`Quitar ${ing}`" @click="removeFilter(filterIngInclude, ing)">×</button></span>
            <input v-model="filterIngInput" placeholder="Ej: pollo…" class="filter-ing-input" aria-label="Ingrediente que debe tener" enterkeyhint="done" @keydown.enter.prevent="commitInclude" @keydown.,.prevent="commitInclude" />
          </div>

          <div class="filter-row-label">Excluir ingrediente</div>
          <div class="filter-tag-wrap">
            <span v-for="ing in filterIngExclude" :key="ing" class="filter-tag exclude">{{ ing }}<button :aria-label="`Quitar ${ing}`" @click="removeFilter(filterIngExclude, ing)">×</button></span>
            <input v-model="filterExcIngInput" placeholder="Ej: mariscos…" class="filter-ing-input" aria-label="Ingrediente que no debe tener" enterkeyhint="done" @keydown.enter.prevent="commitExclude" @keydown.,.prevent="commitExclude" />
          </div>

          <button v-if="activeFilterCount" class="btn-ghost filter-clear" @click="clearFilters">Limpiar filtros ({{ activeFilterCount }})</button>
        </div>
      </Transition>

      <div v-if="recipes.length" class="filter-tabs">
        <button v-for="f in statusFilters" :key="f.value" class="filter-tab" :class="{ active: activeFilter === f.value }" @click="activeFilter = f.value">
          {{ f.label }}<span v-if="f.count" class="filter-count">{{ f.count }}</span>
        </button>
      </div>

      <div v-if="settings.cocinaMode && recipes.length" class="cocina-banner">
        <AppIcon name="pantry" :size="14" />
        <span v-if="!products.length">Cargá tu despensa para ver qué podés cocinar.</span>
        <span v-else>{{ readyCount === 1 ? 'Podés cocinar 1 receta' : `Podés cocinar ${readyCount} recetas` }} con lo que tenés</span>
      </div>

      <template v-if="ready">
        <div v-if="!recipes.length" class="empty-state">
          <AppIcon name="book" :size="52" color="var(--border)" />
          <p>Tu recetario está vacío.<br>Empezá con recetas de ejemplo o cargá las tuyas.</p>
          <button class="btn-primary empty-cta" @click="addStarters">Agregar {{ STARTER_RECIPES.length }} recetas de ejemplo</button>
          <button class="btn-ghost" @click="showEditor = true">o crear una receta</button>
        </div>

        <div v-else-if="!filteredRecipes.length" class="empty-state">
          <AppIcon name="book" :size="48" color="var(--border)" />
          <p>Ninguna receta coincide con la búsqueda.</p>
          <button class="btn-secondary btn-sm" @click="clearFilters(); searchQuery = ''; activeFilter = 'todas'">Ver todas</button>
        </div>

        <TransitionGroup v-else name="list" tag="div" class="recipe-grid">
          <button
            v-for="r in filteredRecipes" :key="r.id"
            class="recipe-card card-btn" :class="{ dimmed: dimmed(r) }"
            @click="recipeId = r.id"
          >
            <img v-if="r.photo" :src="r.photo" class="recipe-thumb" alt="" />
            <span class="recipe-card-body">
              <span class="recipe-card-header">
                <span class="recipe-title">{{ r.title }}</span>
                <span class="recipe-status-dot" :class="STATUS_DOT[r.status]" :title="RECIPE_STATUS_LABEL[r.status]" />
              </span>
              <span class="recipe-card-meta">
                <span class="stars-sm" :aria-label="r.rating ? `${r.rating} de 5 estrellas` : 'Sin calificar'">
                  <span v-for="n in 5" :key="n" :class="{ on: r.rating >= n }" aria-hidden="true">★</span>
                </span>
                <span v-if="r.difficulty" class="difficulty-chip" :class="`diff-${r.difficulty}`">{{ DIFFICULTY_LABEL[r.difficulty] }}</span>
                <span v-if="r.prepTime" class="time-chip"><AppIcon name="clock" :size="11" />{{ r.prepTime }} min</span>
              </span>
              <span v-if="r.tags?.length" class="recipe-tags-row">
                <span v-for="tag in r.tags.slice(0, 3)" :key="tag" class="tag-pill">{{ tag }}</span>
              </span>
              <template v-if="settings.cocinaMode && products.length && avail(r).total">
                <span v-if="avail(r).all" class="ready-hint"><AppIcon name="check" :size="12" /> Tenés todo</span>
                <span v-else class="missing-hint">
                  {{ avail(r).missing.length === 1 ? 'Falta 1 ingrediente' : `Faltan ${avail(r).missing.length} ingredientes` }}
                </span>
              </template>
            </span>
          </button>
        </TransitionGroup>
      </template>
    </div>

    <!-- ══ DETAIL ══ -->
    <RecipeDetail
      v-else-if="panel === 'detail'" key="detail"
      :recipe="selectedRecipe" :products="products" :back-label="backLabel"
      @back="recipeId = null"
      @edit="showEditor = true"
      @share="shareRecipe"
      @status="setStatus"
      @rate="setRating"
      @cook="startCooking"
      @cooked="markAsCooked"
      @log="logMeal"
      @delete="deleteRecipe"
      @add-missing="addMissingToList"
    />

    <!-- ══ FORM ══ -->
    <RecipeForm
      v-else key="form"
      :recipe="selectedRecipe" :draft="draft" :all-tags="allTags"
      @cancel="showEditor = false"
      @saved="onSaved"
      @import="showImport = true"
      @dirty="formDirty = $event"
    />
  </Transition>

  <Transition name="fab">
    <button v-if="panel === 'list' && recipes.length" class="fab" aria-label="Agregar receta" @click="showEditor = true">
      <AppIcon name="plus" :size="26" />
    </button>
  </Transition>

  <Teleport to="body">
    <Transition name="fade">
      <CookMode
        v-if="cooking && selectedRecipe"
        :recipe="selectedRecipe" :factor="cookFactor"
        @close="cooking = false" @finished="finishCooking"
      />
    </Transition>
  </Teleport>

  <!-- ══ After cooking: update the pantry (only what you say changed) ══ -->
  <SheetModal v-model="showCooked" title="¡Buen provecho! 🎉">
    <p class="modal-subtitle">¿Algo de esto se terminó o quedó poco? Lo que no toques queda como está.</p>
    <div class="deduction-list">
      <div v-for="row in cookedRows" :key="row.product.id" class="deduction-row">
        <div class="deduction-info">
          <span class="deduction-product">{{ row.product.name }}</span>
          <span v-if="!sameName(row.ingredient, row.product.name)" class="deduction-ing">para «{{ row.ingredient }}»</span>
        </div>
        <div class="choice-seg" role="group" :aria-label="`Estado de ${row.product.name}`">
          <button
            v-for="c in choicesFor(row.product)" :key="c.value"
            class="choice-btn" :class="[c.value, { active: row.choice === c.value }]"
            @click="row.choice = c.value"
          >{{ c.label }}</button>
        </div>
      </div>
    </div>
    <div class="modal-actions">
      <div class="modal-actions-right">
        <button class="btn-secondary" @click="showCooked = false">Nada cambió</button>
        <button class="btn-primary" :disabled="!cookedChanges" @click="applyDeductions">Actualizar despensa</button>
      </div>
    </div>
  </SheetModal>

  <!-- ══ Import from pasted text ══ -->
  <SheetModal v-model="showImport" title="Pegar una receta">
    <p class="modal-subtitle">Pegá el texto de un chat, una nota o una página. Se detectan el título, los ingredientes y los pasos; después podés corregir lo que haga falta.</p>
    <textarea
      v-model="importText" class="input import-ta" rows="9" aria-label="Texto de la receta"
      placeholder="Arepas de queso&#10;&#10;Ingredientes:&#10;- 2 tazas de harina de maíz&#10;- 200 g de queso&#10;&#10;Preparación:&#10;1. Mezclar la harina con agua…"
    />
    <div class="modal-actions">
      <button v-if="canReadClipboard" class="btn-ghost" @click="pasteFromClipboard">
        <AppIcon name="clipboard" :size="15" /> Pegar
      </button>
      <div class="modal-actions-right">
        <button class="btn-secondary" @click="showImport = false">Cancelar</button>
        <button class="btn-primary" :disabled="!importText.trim()" @click="applyImport">Completar receta</button>
      </div>
    </div>
  </SheetModal>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRouter } from 'vue-router'
import { db } from '../db/index'
import { useProfileStore } from '../stores/profileStore'
import { useToast }     from '../composables/useToast'
import { useHaptics }   from '../composables/useHaptics'
import { useSettings }  from '../composables/useSettings'
import { useShare }     from '../composables/useShare'
import { useRouteState, useSheet } from '../composables/useRouteState'
import { updateProduct } from '../services/pantry'
import { addShoppingItems } from '../services/shopping'
import { addStarterRecipes, logMealNow } from '../services/recipes'
import { STARTER_RECIPES } from '../data/starterRecipes'
import {
  DIFFICULTY_LABEL, RECIPE_STATUS_LABEL, availability, findProduct, formatRecipeText, parseRecipeText,
} from '../lib/recipes'
import { consumeOne, isPack, markFinished } from '../lib/pantry'
import { sameName, searchMatch } from '../lib/matching'
import { todayISO } from '../lib/dates'
import AppIcon      from '../components/AppIcon.vue'
import CookMode     from '../components/CookMode.vue'
import RecipeDetail from '../components/RecipeDetail.vue'
import RecipeForm   from '../components/RecipeForm.vue'
import SheetModal   from '../components/SheetModal.vue'

const router       = useRouter()
const profileStore = useProfileStore()
const toast        = useToast()
const haptics      = useHaptics()
const settings     = useSettings()
const { shareText } = useShare()

const recipes  = ref([])
const products = ref([])
const ready    = ref(false)

/* ── Panels and overlays: all history entries, so "back" walks them ── */
const recipeId   = useRouteState('r')      // open recipe
const showEditor = useSheet('editar')      // form (with `r` → edit, without → new)
const cooking    = useSheet('cocinar')
const showCooked = useSheet('hecho')
const showImport = useSheet('importar')

const selectedRecipe = computed(() => recipes.value.find(r => String(r.id) === recipeId.value) || null)
// The edit form only appears once its recipe is loaded: opening it blank and then
// saving would overwrite the recipe with an empty one.
const panel = computed(() => {
  if (showEditor.value && (recipeId.value === null || selectedRecipe.value)) return 'form'
  return selectedRecipe.value ? 'detail' : 'list'
})

const DEPTH = { list: 0, detail: 1, form: 2 }
const direction = ref('forward')
watch(panel, (to, from) => { direction.value = DEPTH[to] >= DEPTH[from] ? 'forward' : 'back' }, { flush: 'sync' })

// "‹ Recetas" only when that is really where back leads (a recipe can be opened from Hoy or the planner).
const backLabel = ref('Recetas')
watch(selectedRecipe, (r, old) => {
  if (r && !old) backLabel.value = String(window.history.state?.back || '').startsWith('/recetas') ? 'Recetas' : 'Volver'
}, { flush: 'sync' })

/* ── Unsaved recipe: don't lose a long form to a stray back gesture ── */
const formDirty = ref(false)
const confirmDiscard = () => !formDirty.value || window.confirm('¿Descartar los cambios de esta receta?')
onBeforeRouteUpdate((to, from) => {
  if ('editar' in from.query && !('editar' in to.query) && !confirmDiscard()) return false
})
onBeforeRouteLeave(() => {
  if (panel.value === 'form' && !confirmDiscard()) return false
})
watch(showEditor, (open) => { if (!open) { formDirty.value = false; draft.value = null } })

/* ── Search & filters ── */
const activeFilter      = ref('todas')
const searchQuery       = ref('')
const showFilters       = ref(false)
const filterDifficulty  = ref(0)
const filterMinRating   = ref(0)
const filterMaxTime     = ref(0)
const filterTags        = ref([])
const filterIngInclude  = ref([])
const filterIngExclude  = ref([])
const filterIngInput    = ref('')
const filterExcIngInput = ref('')

const STATUS_DOT = { 'por probar': 'dot-probar', aprobada: 'dot-aprobada', descartada: 'dot-descartada' }
const diffOptions = [
  { val: 0, label: 'Todas',   cls: '' },
  { val: 1, label: 'Fácil',   cls: 'diff-1' },
  { val: 2, label: 'Media',   cls: 'diff-2' },
  { val: 3, label: 'Difícil', cls: 'diff-3' },
]
const timeOptions = [
  { val: 0,   label: 'Todos' },
  { val: 15,  label: '≤ 15 min' },
  { val: 30,  label: '≤ 30 min' },
  { val: 60,  label: '≤ 1 h' },
  { val: 120, label: '≤ 2 h' },
]

const allTags = computed(() => {
  const set = new Set()
  recipes.value.forEach(r => r.tags?.forEach(t => set.add(t)))
  return [...set].sort((a, b) => a.localeCompare(b, 'es'))
})

const activeFilterCount = computed(() => [
  filterDifficulty.value > 0,
  filterMinRating.value > 0,
  filterMaxTime.value > 0,
  filterTags.value.length > 0,
  filterIngInclude.value.length > 0,
  filterIngExclude.value.length > 0,
].filter(Boolean).length)

const countOf = (status) => recipes.value.filter(r => r.status === status).length || null
const statusFilters = computed(() => [
  { value: 'todas',      label: 'Todas',       count: null },
  { value: 'por probar', label: 'Por probar',  count: countOf('por probar') },
  { value: 'aprobada',   label: 'Aprobadas',   count: countOf('aprobada') },
  { value: 'descartada', label: 'Descartadas', count: countOf('descartada') },
])

/** Pantry availability per recipe, computed once per change instead of per render. */
const availabilityById = computed(() => new Map(recipes.value.map(r => [r.id, availability(r, products.value)])))
const avail = (r) => availabilityById.value.get(r.id) || { total: 0, missing: [], all: true }
const dimmed = (r) => settings.cocinaMode && products.value.length > 0 && avail(r).total > 0 && !avail(r).all
const readyCount = computed(() => recipes.value.filter(r => r.status !== 'descartada' && avail(r).total && avail(r).all).length)

const hasIngredient = (r, term) => r.ingredients?.some(i => searchMatch(i.name, term))

const filteredRecipes = computed(() => {
  let list = activeFilter.value === 'todas' ? recipes.value : recipes.value.filter(r => r.status === activeFilter.value)

  const q = searchQuery.value.trim()
  if (q) list = list.filter(r => searchMatch(r.title, q) || r.tags?.some(t => searchMatch(t, q)) || hasIngredient(r, q))
  if (filterDifficulty.value) list = list.filter(r => r.difficulty === filterDifficulty.value)
  if (filterMinRating.value)  list = list.filter(r => (r.rating || 0) >= filterMinRating.value)
  if (filterMaxTime.value)    list = list.filter(r => r.prepTime && r.prepTime <= filterMaxTime.value)
  if (filterTags.value.length)       list = list.filter(r => filterTags.value.every(t => r.tags?.includes(t)))
  if (filterIngInclude.value.length) list = list.filter(r => filterIngInclude.value.every(t => hasIngredient(r, t)))
  if (filterIngExclude.value.length) list = list.filter(r => !filterIngExclude.value.some(t => hasIngredient(r, t)))

  const order = { 'por probar': 0, aprobada: 1, descartada: 2 }
  const cocina = settings.cocinaMode && products.value.length > 0
  return [...list].sort((a, b) => {
    // With "cocina con lo que tengo" on, what you can make right now comes first.
    if (cocina) {
      const ma = avail(a).total ? avail(a).missing.length : 99
      const mb = avail(b).total ? avail(b).missing.length : 99
      if (ma !== mb) return ma - mb
    }
    return (order[a.status] - order[b.status]) || a.title.localeCompare(b.title, 'es')
  })
})

/* ── Data ── */
onMounted(loadAll)
watch(() => profileStore.activeProfileId, loadAll)

async function loadAll() {
  const profileId = profileStore.activeProfileId
  if (!profileId) return
  const [r, p] = await Promise.all([
    db.recipes.where('profileId').equals(profileId).toArray(),
    db.products.where('profileId').equals(profileId).toArray(),
  ])
  recipes.value  = r
  products.value = p
  ready.value    = true
  // A link to a recipe that is gone (deleted, other profile): fall back to the list
  // (closing `r` also closes an editor that was opened on top of it).
  if (recipeId.value && !selectedRecipe.value) recipeId.value = null
}

function toggleCocina() {
  haptics.selection()
  settings.cocinaMode = !settings.cocinaMode
}

async function addStarters() {
  const added = await addStarterRecipes(profileStore.activeProfileId)
  await loadAll()
  toast.success(added === 1 ? '1 receta agregada' : `${added} recetas agregadas — probalas y quedate con las que te gusten`)
}

/* ── Form ── */
const draft = ref(null)

async function onSaved(id) {
  const wasNew = !selectedRecipe.value
  await loadAll()
  showEditor.value = false
  if (wasNew) recipeId.value = id   // land on the recipe that was just created
  toast.success(wasNew ? 'Receta creada' : 'Receta actualizada')
}

/* ── Import ── */
const importText = ref('')
const canReadClipboard = typeof navigator !== 'undefined' && !!navigator.clipboard?.readText

async function pasteFromClipboard() {
  try {
    const text = await navigator.clipboard.readText()
    if (text.trim()) importText.value = text
    else toast.info('El portapapeles está vacío')
  } catch {
    toast.info('Mantené presionado en el cuadro y elegí «Pegar»')
  }
}

function applyImport() {
  const parsed = parseRecipeText(importText.value)
  if (!parsed || (!parsed.ingredients.length && !parsed.steps.length)) {
    toast.error('No encontré ingredientes ni pasos en ese texto')
    return
  }
  draft.value = parsed
  importText.value = ''
  showImport.value = false
  showEditor.value = true
  toast.success(`Detecté ${parsed.ingredients.length} ingredientes y ${parsed.steps.length} pasos — revisalos y guardá`)
}

/* ── Detail actions ── */
async function patchRecipe(patch) {
  const r = selectedRecipe.value
  if (!r) return
  await db.recipes.update(r.id, patch)
  await loadAll()
}

async function setStatus(status) {
  haptics.selection()
  await patchRecipe({ status })
  toast.success({ aprobada: '¡Receta aprobada!', descartada: 'Receta descartada', 'por probar': 'Vuelve a «por probar»' }[status])
}

async function setRating(rating) {
  haptics.selection()
  await patchRecipe({ rating })
}

async function shareRecipe() {
  const r = selectedRecipe.value
  if (!r) return
  const result = await shareText({ title: r.title, text: formatRecipeText(r) })
  if (result === 'copied') toast.success('Receta copiada al portapapeles')
  else if (result === 'failed') toast.error('No se pudo compartir la receta')
}

async function deleteRecipe() {
  const r = selectedRecipe.value
  if (!r) return
  haptics.heavy()
  const copy = JSON.parse(JSON.stringify(r))
  await db.recipes.delete(r.id)
  recipeId.value = null
  await loadAll()
  toast.undoable(`${copy.title} eliminada`, async () => { await db.recipes.put(copy); await loadAll() })
}

async function addMissingToList(missing) {
  const added = await addShoppingItems(missing.map(m => ({ name: m.name, detail: m.detail, origin: 'recipe' })))
  haptics.light()
  toast.success(added
    ? (added === 1 ? '1 ingrediente agregado a Compras' : `${added} ingredientes agregados a Compras`)
    : 'Ya estaban en tu lista de compras')
}

async function logMeal() {
  const r = selectedRecipe.value
  if (!r) return
  if (!r.estimatedCalories) { toast.info('Agregale las kcal por porción a la receta para poder registrarla'); return }
  haptics.medium()
  const id = await logMealNow({ profileId: profileStore.activeProfileId, description: r.title, calories: r.estimatedCalories, recipeId: r.id })
  toast.undoable(`${r.estimatedCalories} kcal registradas en Nutrición`, () => db.meals.delete(id))
}

/* ── Cooking ── */
const cookFactor = ref(1)
const cookedRows = ref([])
const cookedChanges = computed(() => cookedRows.value.filter(r => r.choice !== 'keep').length)

function startCooking(factor) {
  cookFactor.value = factor || 1
  cooking.value = true
}

function finishCooking() {
  cooking.value = false
  markAsCooked()
}

const choicesFor = (product) => [
  { value: 'keep', label: 'Queda' },
  { value: 'low',  label: isPack(product) ? 'Terminé una' : 'Queda poco' },
  { value: 'out',  label: 'Se acabó' },
]

async function markAsCooked() {
  const r = selectedRecipe.value
  if (!r) return
  haptics.medium()
  await db.recipes.update(r.id, { timesCooked: (r.timesCooked || 0) + 1, lastCooked: todayISO() })
  await loadAll()

  // One row per pantry product the recipe used. Nothing changes unless the user says so:
  // cooking with salt doesn't mean the salt is running out.
  const seen = new Set()
  const rows = []
  for (const ing of r.ingredients || []) {
    const product = findProduct(ing.name, products.value)
    if (product && !seen.has(product.id)) { seen.add(product.id); rows.push({ ingredient: ing.name, product, choice: 'keep' }) }
  }
  if (rows.length) { cookedRows.value = rows; showCooked.value = true }
  else toast.success('¡Buen provecho!')
}

async function applyDeductions() {
  let changed = 0
  for (const row of cookedRows.value) {
    const p = row.product
    let patch = null
    if (row.choice === 'out') patch = markFinished(p)
    else if (row.choice === 'low') patch = isPack(p) ? consumeOne(p) : (p.status === 'disponible' ? { status: 'acabando' } : null)
    if (patch) { await updateProduct(p, patch); changed++ }
  }
  showCooked.value = false
  await loadAll()
  toast.success(changed ? 'Despensa actualizada' : '¡Buen provecho!')
}

/* ── Filter helpers ── */
function toggleTag(tag) {
  const i = filterTags.value.indexOf(tag)
  if (i >= 0) filterTags.value.splice(i, 1); else filterTags.value.push(tag)
}
function addFilter(list, input) {
  const v = input.trim().replace(/,$/, '')
  if (v && !list.includes(v)) list.push(v)
}
function commitInclude() { addFilter(filterIngInclude.value, filterIngInput.value); filterIngInput.value = '' }
function commitExclude() { addFilter(filterIngExclude.value, filterExcIngInput.value); filterExcIngInput.value = '' }
function removeFilter(list, item) {
  const i = list.indexOf(item)
  if (i >= 0) list.splice(i, 1)
}
function clearFilters() {
  filterDifficulty.value = 0; filterMinRating.value = 0; filterMaxTime.value = 0
  filterTags.value = []; filterIngInclude.value = []; filterIngExclude.value = []
  filterIngInput.value = ''; filterExcIngInput.value = ''
}
</script>

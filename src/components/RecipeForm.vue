<template>
  <div class="view recipe-form">
    <div class="panel-header">
      <button class="back-btn" @click="emit('cancel')"><AppIcon name="x" :size="20" /> Cancelar</button>
      <span class="panel-title-sm">{{ editingId ? 'Editar receta' : 'Nueva receta' }}</span>
    </div>

    <button v-if="!editingId" class="import-cta" type="button" @click="emit('import')">
      <AppIcon name="clipboard" :size="18" />
      <span>¿Ya la tenés escrita? Pegala y se completa sola</span>
      <AppIcon name="chevron-right" :size="16" />
    </button>

    <label class="field-label" for="r-title">Título *</label>
    <input
      id="r-title" v-model="form.title" class="input" :class="{ invalid: titleError }"
      placeholder="Nombre de la receta" autocomplete="off" @input="titleError = false"
    />
    <p v-if="titleError" class="field-error">Poné un título para guardarla.</p>

    <label class="field-label" for="r-source">Origen</label>
    <input id="r-source" v-model="form.source" placeholder="Ej: la abuela, un libro, @instagram" class="input" autocomplete="off" />

    <label class="field-label">Estado</label>
    <div class="segmented">
      <button v-for="s in STATUSES" :key="s" type="button" class="seg-btn" :class="{ active: form.status === s }" @click="form.status = s">
        {{ RECIPE_STATUS_LABEL[s] }}
      </button>
    </div>

    <label class="field-label">Calificación</label>
    <div class="stars-input">
      <button
        v-for="n in 5" :key="n" type="button" class="star-btn" :class="{ on: form.rating >= n }"
        :aria-label="`${n} ${n === 1 ? 'estrella' : 'estrellas'}`" :aria-pressed="form.rating === n"
        @click="form.rating = form.rating === n ? 0 : n"
      >★</button>
      <span v-if="!form.rating" class="stars-hint">Sin calificar</span>
    </div>

    <div class="field-row">
      <div class="field-col">
        <label class="field-label" for="r-diff">Dificultad</label>
        <select id="r-diff" v-model.number="form.difficulty" class="input">
          <option :value="0">—</option><option :value="1">Fácil</option><option :value="2">Media</option><option :value="3">Difícil</option>
        </select>
      </div>
      <div class="field-col">
        <label class="field-label" for="r-time">Tiempo (min)</label>
        <input id="r-time" v-model="form.prepTime" type="number" inputmode="numeric" min="0" placeholder="30" class="input" />
      </div>
    </div>
    <div class="field-row">
      <div class="field-col">
        <label class="field-label" for="r-serv">Porciones</label>
        <input id="r-serv" v-model="form.servings" type="number" inputmode="numeric" min="1" placeholder="4" class="input" />
      </div>
      <div class="field-col">
        <label class="field-label" for="r-kcal">kcal por porción</label>
        <input id="r-kcal" v-model="form.estimatedCalories" type="number" inputmode="numeric" min="0" placeholder="400" class="input" />
      </div>
    </div>

    <label class="field-label" for="r-tag">Etiquetas</label>
    <div class="tag-wrap">
      <span v-for="tag in tags" :key="tag" class="tag-pill editable">
        {{ tag }}<button type="button" class="tag-remove" :aria-label="`Quitar ${tag}`" @click="removeTag(tag)">×</button>
      </span>
      <input
        id="r-tag" v-model="tagInput" class="tag-input" placeholder="Agregar etiqueta…" autocomplete="off" enterkeyhint="done"
        @keydown.enter.prevent="addTag()" @keydown.,.prevent="addTag()"
      />
    </div>
    <div v-if="tagSuggestions.length" class="chip-row">
      <button v-for="t in tagSuggestions" :key="t" type="button" class="chip-btn" @click="addTag(t)">+ {{ t }}</button>
    </div>

    <label class="field-label">Ingredientes</label>
    <div class="ingredient-form-list">
      <div v-for="(ing, i) in ingredients" :key="ing.key" class="ingredient-row">
        <input
          :ref="el => (ingInputs[i] = el)"
          v-model="ing.name" placeholder="Ingrediente" class="input ing-name" autocomplete="off" enterkeyhint="next"
          :aria-label="`Ingrediente ${i + 1}`" @keydown.enter.prevent="onIngredientEnter(i)"
        />
        <input v-model="ing.quantity" placeholder="Cant." class="input ing-qty" inputmode="decimal" autocomplete="off" :aria-label="`Cantidad de ${ing.name || 'ingrediente ' + (i + 1)}`" />
        <select v-model="ing.unit" class="input ing-unit" :aria-label="`Unidad de ${ing.name || 'ingrediente ' + (i + 1)}`">
          <option value="">—</option>
          <option v-for="u in RECIPE_UNITS" :key="u" :value="u">{{ u }}</option>
        </select>
        <button type="button" class="icon-btn" :aria-label="`Quitar ingrediente ${i + 1}`" @click="removeIngredient(i)"><AppIcon name="x" :size="15" /></button>
      </div>
      <button type="button" class="btn-secondary btn-sm" @click="addIngredient(true)">+ Ingrediente</button>
    </div>

    <label class="field-label">Pasos</label>
    <div class="steps-form-list">
      <div v-for="(step, i) in steps" :key="step.key" class="step-form-row">
        <span class="step-num">{{ i + 1 }}</span>
        <textarea v-model="step.text" class="input step-ta" placeholder="Describí este paso…" rows="2" :aria-label="`Paso ${i + 1}`" />
        <button type="button" class="icon-btn" :aria-label="`Quitar paso ${i + 1}`" @click="steps.splice(i, 1)"><AppIcon name="x" :size="15" /></button>
      </div>
      <button type="button" class="btn-secondary btn-sm" @click="steps.push(newStep())">+ Paso</button>
    </div>
    <p class="field-hint">Si un paso dice «10 minutos», en el modo cocina aparece un temporizador.</p>

    <label class="field-label" for="r-notes">Notas de ajuste</label>
    <textarea id="r-notes" v-model="form.adjustmentNotes" class="input" placeholder="Tips, cambios que hiciste…" rows="3" />

    <label class="field-label">Foto del resultado (opcional)</label>
    <PhotoField v-model="photo" />

    <button class="btn-primary save-recipe-btn" :disabled="saving" @click="save">
      {{ editingId ? 'Guardar cambios' : 'Crear receta' }}
    </button>
  </div>
</template>

<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { db } from '../db/index'
import { RECIPE_STATUS_LABEL, RECIPE_UNITS } from '../lib/recipes'
import { useProfileStore } from '../stores/profileStore'
import { useHaptics } from '../composables/useHaptics'
import { useToast } from '../composables/useToast'
import AppIcon from './AppIcon.vue'
import PhotoField from './PhotoField.vue'

const props = defineProps({
  recipe:  { type: Object, default: null },    // null → new recipe
  draft:   { type: Object, default: null },    // parsed from pasted text
  allTags: { type: Array, default: () => [] },
})
const emit = defineEmits(['saved', 'cancel', 'import', 'dirty'])

const profileStore = useProfileStore()
const haptics = useHaptics()
const toast = useToast()

const STATUSES = ['por probar', 'aprobada', 'descartada']
let nextKey = 0
const newIngredient = (i = {}) => ({ key: nextKey++, name: i.name || '', quantity: i.quantity ?? '', unit: i.unit || '' })
const newStep = (text = '') => ({ key: nextKey++, text })

const form        = ref({})
const ingredients = ref([])
const steps       = ref([])
const tags        = ref([])
const photo       = ref('')
const tagInput    = ref('')
const titleError  = ref(false)
const saving      = ref(false)
const ingInputs   = ref([])
let pristine = ''

const snapshot = () => JSON.stringify([form.value, ingredients.value.map(({ key, ...i }) => i), steps.value.map(s => s.text), tags.value, photo.value, tagInput.value])

function fill(source) {
  const r = source || {}
  form.value = {
    title: r.title || '', source: r.source || '', status: r.status || 'por probar', rating: r.rating || 0,
    difficulty: r.difficulty || 0, prepTime: r.prepTime ?? '', servings: r.servings ?? '',
    estimatedCalories: r.estimatedCalories ?? '', adjustmentNotes: r.adjustmentNotes || '',
  }
  ingredients.value = r.ingredients?.length ? r.ingredients.map(newIngredient) : [newIngredient()]
  steps.value       = r.steps?.length ? r.steps.map(newStep) : [newStep()]
  tags.value        = r.tags ? [...r.tags] : []
  photo.value       = r.photo || ''
  tagInput.value    = ''
  titleError.value  = false
}

// What this form edits is decided once, from what it was filled with. It must not
// follow the prop: a form that started blank and later "became" an edit of some
// recipe would overwrite that recipe with an empty one on save.
const original = props.recipe
const editingId = original?.id ?? null
fill(original)
pristine = snapshot()

// A pasted recipe fills the form but keeps it "dirty": nothing is saved yet.
watch(() => props.draft, (draft) => { if (draft) fill({ ...draft, status: form.value.status, photo: photo.value }) })
watch(() => snapshot() !== pristine, (dirty) => emit('dirty', dirty), { immediate: true })

const tagSuggestions = computed(() =>
  props.allTags.filter(t => !tags.value.includes(t)).slice(0, 8)
)

function addTag(value = tagInput.value) {
  const t = String(value).trim().replace(/,$/, '').toLowerCase()
  if (t && !tags.value.includes(t)) tags.value.push(t)
  tagInput.value = ''
}
function removeTag(t) { tags.value = tags.value.filter(x => x !== t) }

function addIngredient(focus = false) {
  ingredients.value.push(newIngredient())
  if (focus) nextTick(() => ingInputs.value[ingredients.value.length - 1]?.focus())
}
function removeIngredient(i) {
  ingredients.value.splice(i, 1)
  if (!ingredients.value.length) ingredients.value.push(newIngredient())
}
/** Enter moves down the list, adding a row at the end — no reaching for the button. */
function onIngredientEnter(i) {
  if (i < ingredients.value.length - 1) ingInputs.value[i + 1]?.focus()
  else if (ingredients.value[i].name.trim()) addIngredient(true)
}

const posInt = (v, max) => {
  const n = Math.round(Number(v))
  return Number.isFinite(n) && n > 0 && n <= max ? n : null
}

async function save() {
  if (saving.value) return
  const title = form.value.title.trim()
  if (!title) {
    titleError.value = true
    haptics.medium()
    document.getElementById('r-title')?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    return
  }
  addTag() // a tag typed but not confirmed still counts

  // Plain copies only: these rows come from reactive arrays.
  const data = {
    profileId: profileStore.activeProfileId,
    title,
    source: form.value.source.trim() || null,
    status: form.value.status,
    rating: form.value.rating || 0,
    difficulty: form.value.difficulty || null,
    prepTime: posInt(form.value.prepTime, 6000),
    servings: posInt(form.value.servings, 100),
    estimatedCalories: posInt(form.value.estimatedCalories, 20000),
    ingredients: ingredients.value
      .filter(i => i.name.trim())
      .map(i => ({ name: i.name.trim(), quantity: String(i.quantity ?? '').trim(), unit: i.unit || '' })),
    steps: steps.value.map(s => s.text.trim()).filter(Boolean),
    tags: [...tags.value],
    photo: photo.value || null,
    adjustmentNotes: form.value.adjustmentNotes.trim() || null,
    timesCooked: original?.timesCooked || 0,
    lastCooked: original?.lastCooked || null,
  }

  saving.value = true
  try {
    haptics.light()
    let id = editingId
    if (id) await db.recipes.update(id, data)
    else id = await db.recipes.add(data)
    pristine = snapshot()
    emit('dirty', false)
    emit('saved', id)
    // `saving` stays on: the form is on its way out, and a second tap while it
    // animates away must not create the recipe twice.
  } catch {
    saving.value = false
    toast.error('No se pudo guardar la receta')
  }
}
</script>

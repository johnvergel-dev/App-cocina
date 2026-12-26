<template>
  <div class="view">
    <div class="panel-header">
      <button class="back-btn" @click="emit('back')"><AppIcon name="arrow-left" :size="20" /> {{ backLabel }}</button>
      <div class="header-btns">
        <button class="icon-btn" aria-label="Compartir receta" @click="emit('share')"><AppIcon name="share" :size="20" /></button>
        <button class="icon-btn" aria-label="Editar receta" @click="emit('edit')"><AppIcon name="edit" :size="20" /></button>
      </div>
    </div>

    <img v-if="recipe.photo" :src="recipe.photo" class="recipe-hero" alt="" />

    <h2 class="detail-title">{{ recipe.title }}</h2>

    <div class="detail-status-row">
      <span class="status-badge" :class="STATUS_BADGE[recipe.status]">{{ RECIPE_STATUS_LABEL[recipe.status] }}</span>
      <template v-if="recipe.status === 'por probar'">
        <button class="btn-sm success-btn" @click="emit('status', 'aprobada')">✓ Aprobar</button>
        <button class="btn-sm" @click="emit('status', 'descartada')">✗ Descartar</button>
      </template>
      <button v-else class="btn-sm" @click="emit('status', 'por probar')">↩ Volver a «por probar»</button>
    </div>

    <!-- Rate without opening the form -->
    <div class="stars-input stars-rate" role="group" aria-label="Calificación">
      <button
        v-for="n in 5" :key="n" class="star-btn" :class="{ on: recipe.rating >= n }"
        :aria-label="`${n} ${n === 1 ? 'estrella' : 'estrellas'}`" :aria-pressed="recipe.rating === n"
        @click="emit('rate', recipe.rating === n ? 0 : n)"
      >★</button>
    </div>

    <div class="attr-row">
      <span v-if="recipe.difficulty" class="attr-chip" :class="`diff-${recipe.difficulty}`">{{ DIFFICULTY_LABEL[recipe.difficulty] }}</span>
      <span v-if="recipe.prepTime" class="attr-chip"><AppIcon name="clock" :size="13" /> {{ recipe.prepTime }} min</span>
      <span v-if="recipe.estimatedCalories" class="attr-chip"><AppIcon name="zap" :size="13" /> {{ recipe.estimatedCalories }} kcal / porción</span>
    </div>

    <div v-if="recipe.tags?.length" class="recipe-tags-row detail-tags">
      <span v-for="tag in recipe.tags" :key="tag" class="tag-pill">{{ tag }}</span>
    </div>

    <!-- What the pantry is missing for this recipe -->
    <div v-if="showAvailability && status.missing.length" class="missing-alert">
      <div class="missing-header">
        <AppIcon name="alert" :size="15" />
        {{ status.missing.length === 1 ? 'Te falta 1 ingrediente' : `Te faltan ${status.missing.length} ingredientes` }}
      </div>
      <div class="missing-list">
        <span v-for="ing in status.missing" :key="ing.name" class="missing-item">{{ ing.name }}</span>
      </div>
      <button class="btn-outline-sm" @click="emit('add-missing', scaledMissing)">
        <AppIcon name="cart" :size="14" /> Agregar a compras
      </button>
    </div>
    <div v-else-if="showAvailability && status.total" class="ready-banner">
      <AppIcon name="check" :size="15" /> Tenés todo para cocinarla
    </div>

    <template v-if="recipe.ingredients?.length">
      <div class="section-title section-title-row">
        <span>Ingredientes</span>
        <div class="stepper stepper-sm" role="group" aria-label="Porciones">
          <button class="stepper-btn" aria-label="Menos porciones" :disabled="portions <= 1" @click="portions--"><AppIcon name="minus" :size="15" /></button>
          <span class="stepper-value">{{ portions }} <small>{{ portionWord }}</small></span>
          <button class="stepper-btn" aria-label="Más porciones" :disabled="portions >= 40" @click="portions++"><AppIcon name="plus" :size="15" /></button>
        </div>
      </div>
      <ul class="ingredient-list">
        <li v-for="(ing, i) in recipe.ingredients" :key="i" class="ingredient-item">
          <span
            v-if="showAvailability" class="avail-dot" :class="{ ok: has(ing.name) }"
            :title="has(ing.name) ? 'En tu despensa' : 'No está en tu despensa'"
          />
          <span class="ing-name">{{ ing.name }}</span>
          <span v-if="ing.quantity || ing.unit" class="ing-qty">{{ scaleQuantity(ing.quantity, factor) }} {{ ing.unit }}</span>
        </li>
      </ul>
    </template>

    <template v-if="recipe.steps?.length">
      <div class="section-title">Preparación</div>
      <ol class="steps-list">
        <li v-for="(step, i) in recipe.steps" :key="i" class="step-item">{{ step }}</li>
      </ol>
    </template>

    <template v-if="recipe.adjustmentNotes">
      <div class="section-title">Notas de ajuste</div>
      <p class="notes-text">{{ recipe.adjustmentNotes }}</p>
    </template>

    <div v-if="recipe.source" class="source-row">
      <AppIcon name="tag" :size="13" color="var(--text-muted)" /> {{ recipe.source }}
    </div>
    <div class="usage-row">
      <AppIcon name="clock" :size="13" color="var(--text-muted)" />
      <span v-if="!recipe.timesCooked">Todavía no la cocinaste</span>
      <span v-else>
        Cocinada {{ recipe.timesCooked === 1 ? '1 vez' : `${recipe.timesCooked} veces` }}
        <template v-if="recipe.lastCooked"> · última vez {{ relativeDay(recipe.lastCooked, today) }}</template>
      </span>
    </div>

    <button v-if="recipe.steps?.length" class="btn-primary cook-cta" @click="emit('cook', factor)">
      <AppIcon name="play" :size="17" /> Cocinar paso a paso
    </button>

    <div class="detail-actions">
      <div class="detail-actions-left">
        <button class="btn-secondary btn-with-icon" @click="emit('cooked')"><AppIcon name="check" :size="16" /> Ya la cociné</button>
        <button class="btn-secondary btn-with-icon" @click="emit('log')"><AppIcon name="heart" :size="16" /> Registrar comida</button>
      </div>
      <button class="btn-danger icon-only" aria-label="Eliminar receta" @click="emit('delete')"><AppIcon name="trash" :size="18" /></button>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import {
  DIFFICULTY_LABEL, RECIPE_STATUS_LABEL, availability, ingredientAvailable, scaleQuantity,
} from '../lib/recipes'
import { relativeDay } from '../lib/dates'
import { useToday } from '../composables/useToday'
import AppIcon from './AppIcon.vue'

const props = defineProps({
  recipe:    { type: Object, required: true },
  products:  { type: Array, default: () => [] },
  backLabel: { type: String, default: 'Recetas' },
})
const emit = defineEmits(['back', 'edit', 'share', 'status', 'rate', 'cook', 'cooked', 'log', 'delete', 'add-missing'])

const today = useToday()
const STATUS_BADGE = { 'por probar': 'badge-probar', aprobada: 'badge-aprobada', descartada: 'badge-descartada' }

// Availability only means something once there is a pantry to compare against.
const showAvailability = computed(() => props.products.length > 0)
const status = computed(() => availability(props.recipe, props.products))
const has = (name) => ingredientAvailable(name, props.products)

/* Portions: scale against the recipe's own servings, or as a plain multiplier when unknown. */
const base = computed(() => props.recipe.servings || 1)
const portions = ref(base.value)
watch(() => props.recipe.id, () => { portions.value = base.value })
const factor = computed(() => portions.value / base.value)
const portionWord = computed(() =>
  props.recipe.servings ? (portions.value === 1 ? 'porción' : 'porciones') : (portions.value === 1 ? 'vez' : 'veces')
)

const scaledMissing = computed(() => status.value.missing.map(ing => ({
  name: ing.name,
  detail: [scaleQuantity(ing.quantity, factor.value), ing.unit].filter(Boolean).join(' ').trim() || null,
})))
</script>

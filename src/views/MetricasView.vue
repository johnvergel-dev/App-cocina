<template>
  <div class="view">
    <div class="panel-header">
      <button class="back-btn" @click="goBack"><AppIcon name="arrow-left" :size="20" /> Nutrición</button>
      <div class="segmented segmented-sm" role="group" aria-label="Período">
        <button class="seg-btn" :class="{ active: days === 7 }"  :aria-pressed="days === 7"  @click="days = 7">7 días</button>
        <button class="seg-btn" :class="{ active: days === 30 }" :aria-pressed="days === 30" @click="days = 30">30 días</button>
      </div>
    </div>
    <h2 class="detail-title">Métricas</h2>

    <div class="metrics-summary">
      <div class="metric-card">
        <div class="metric-value">
          <AnimatedNumber v-if="summary.average" :value="summary.average" />
          <template v-else>—</template>
        </div>
        <div class="metric-label">kcal por día<br><span class="metric-sub">promedio de {{ daysLoggedText }}</span></div>
      </div>
      <div class="metric-card">
        <div class="metric-value" :class="{ 'metric-primary': summary.daysOnGoal > 0 }"><AnimatedNumber :value="summary.daysOnGoal" /></div>
        <div class="metric-label">{{ summary.daysOnGoal === 1 ? 'día en meta' : 'días en meta' }}<br><span class="metric-sub">a ±10 % de {{ goal }}</span></div>
      </div>
      <div class="metric-card">
        <div class="metric-value" :class="{ 'metric-primary': streak > 0 }"><AnimatedNumber :value="streak" /></div>
        <div class="metric-label">{{ streak === 1 ? 'día seguido' : 'días seguidos' }}<br><span class="metric-sub">registrando</span></div>
      </div>
    </div>

    <div class="chart-card">
      <div class="chart-head">
        <div class="chart-title">Calorías por día</div>
        <!-- Readout for the selected day: the value leads, the label follows -->
        <div class="chart-readout" aria-live="polite">
          <strong>{{ selected.kcal ? `${fmt(selected.kcal)} kcal` : 'Sin registro' }}</strong>
          <span>{{ dayName(selected.date) }}<template v-if="selected.kcal"> · {{ STATE_TEXT[selected.state] }}</template></span>
        </div>
      </div>

      <svg
        ref="svgEl" class="chart-svg" :viewBox="`0 0 ${W} ${H}`" role="img" tabindex="0"
        :aria-label="chartSummary"
        @pointerdown="pick" @pointermove="pick"
        @keydown.left.prevent="move(-1)" @keydown.right.prevent="move(1)"
      >
        <!-- Recessive grid + clean ticks -->
        <g v-for="t in ticks" :key="t">
          <line class="chart-grid" :x1="PAD_L" :x2="W - PAD_R" :y1="y(t)" :y2="y(t)" />
          <text class="chart-tick" :x="PAD_L - 5" :y="y(t) + 3" text-anchor="end">{{ fmt(t) }}</text>
        </g>

        <!-- Goal: the ±10 % band is what "en meta" means -->
        <rect class="chart-band" :x="PAD_L" :width="plotW" :y="y(goal * (1 + GOAL_BAND))" :height="y(goal * (1 - GOAL_BAND)) - y(goal * (1 + GOAL_BAND))" />
        <line class="chart-goal" :x1="PAD_L" :x2="W - PAD_R" :y1="y(goal)" :y2="y(goal)" />
        <text class="chart-tick" :x="W - PAD_R + 4" :y="y(goal) + 3">Meta</text>

        <!-- Selected day -->
        <rect class="chart-cursor" :x="slotX(selectedIndex)" :width="slot" :y="PAD_T" :height="plotH" rx="4" />

        <g v-for="(bar, i) in bars" :key="bar.date" class="chart-bar" :class="{ dim: i !== selectedIndex }">
          <path v-if="bar.main" class="bar-main" :d="bar.main" />
          <path v-if="bar.excess" class="bar-excess" :d="bar.excess" />
          <rect v-if="!bar.kcal" class="bar-none" :x="bar.x" :width="barW" :y="y(0) - 2" height="2" rx="1" />
        </g>
      </svg>

      <div class="chart-labels" :style="{ paddingLeft: `${(PAD_L / W) * 100}%`, paddingRight: `${(PAD_R / W) * 100}%` }" aria-hidden="true">
        <span v-for="(d, i) in series" :key="d.date" class="chart-label" :class="{ on: i === selectedIndex }">{{ axisLabel(d.date, i) }}</span>
      </div>

      <div class="chart-legend" aria-hidden="true">
        <span><i class="key key-main" /> Consumo</span>
        <span><i class="key key-excess" /> Exceso sobre la meta</span>
        <span><i class="key key-band" /> Meta ±10 %</span>
      </div>

      <details class="chart-table">
        <summary>Ver como tabla</summary>
        <table>
          <thead><tr><th scope="col">Día</th><th scope="col">kcal</th><th scope="col">Estado</th></tr></thead>
          <tbody>
            <tr v-for="d in [...series].reverse()" :key="d.date">
              <th scope="row">{{ dayName(d.date) }}</th>
              <td>{{ d.kcal ? fmt(d.kcal) : '—' }}</td>
              <td>{{ d.kcal ? STATE_TEXT[d.state] : 'sin registro' }}</td>
            </tr>
          </tbody>
        </table>
      </details>
    </div>

    <p v-if="ready && !summary.daysLogged" class="empty-hint">
      Todavía no hay comidas en este período. Registralas en Nutrición y acá vas a ver cómo venís.
    </p>

    <div v-if="ready" class="kitchen-stats">
      <div class="section-header"><AppIcon name="sparkle" :size="13" /> Tu cocina en números</div>
      <div class="stat-list">
        <div class="stat-row"><span>Recetas guardadas</span><strong>{{ kitchen.recipes }}</strong></div>
        <div class="stat-row"><span>Veces que cocinaste</span><strong>{{ kitchen.timesCooked }}</strong></div>
        <div v-if="kitchen.top" class="stat-row"><span>La que más repetís</span><strong>{{ kitchen.top.title }} <small>×{{ kitchen.top.timesCooked }}</small></strong></div>
        <div class="stat-row"><span>Productos en la despensa</span><strong>{{ kitchen.products }}</strong></div>
        <div v-if="kitchen.attention" class="stat-row"><span>Por vencer o vencidos</span><strong class="warn">{{ kitchen.attention }}</strong></div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { db } from '../db/index'
import { useProfileStore } from '../stores/profileStore'
import { useToday } from '../composables/useToday'
import { canGoBack } from '../composables/useRouteState'
import { dailySeries, summarize, loggingStreak, GOAL_BAND } from '../lib/nutrition'
import { expiringProducts } from '../lib/pantry'
import { formatDate, parseISODate } from '../lib/dates'
import AnimatedNumber from '../components/AnimatedNumber.vue'
import AppIcon from '../components/AppIcon.vue'

const router       = useRouter()
const profileStore = useProfileStore()
const today        = useToday()

const days   = ref(7)
const meals  = ref([])
const ready  = ref(false)
const kitchen = ref({ recipes: 0, timesCooked: 0, top: null, products: 0, attention: 0 })
const svgEl  = ref(null)
const selectedIndex = ref(6)

const STATE_TEXT = { none: 'sin registro', under: 'por debajo de la meta', met: 'en meta ✓', over: 'por encima de la meta' }
const fmt = (n) => Math.round(n).toLocaleString('es')

const goal    = computed(() => profileStore.activeProfile?.dailyCalorieGoal || 2000)
const series  = computed(() => dailySeries(meals.value, days.value, goal.value, today.value))
const summary = computed(() => summarize(series.value))
const streak  = computed(() => loggingStreak(meals.value, today.value))
const selected = computed(() => series.value[selectedIndex.value] || series.value.at(-1))
const daysLoggedText = computed(() => (summary.value.daysLogged === 1 ? '1 día' : `${summary.value.daysLogged} días`))

watch(days, (n) => { selectedIndex.value = n - 1 })   // start on today

/* ── Geometry (viewBox units ≈ CSS px on a phone) ── */
const W = 340, H = 176, PAD_L = 34, PAD_R = 30, PAD_T = 8, PAD_B = 4
const plotW = W - PAD_L - PAD_R
const plotH = H - PAD_T - PAD_B

const niceStep = (max) => [250, 500, 1000, 2000, 2500, 5000, 10000].find(s => max / s <= 4) || 20000
const top = computed(() => {
  const peak = Math.max(goal.value * 1.25, ...series.value.map(d => d.kcal))
  const step = niceStep(peak)
  return Math.ceil(peak / step) * step
})
const ticks = computed(() => {
  const step = niceStep(top.value)
  const out = []
  for (let v = 0; v <= top.value; v += step) out.push(v)
  return out
})

const y = (kcal) => PAD_T + plotH * (1 - Math.min(kcal, top.value) / top.value)
const slot = computed(() => plotW / days.value)
const barW = computed(() => Math.max(3, Math.min(24, slot.value - 2)))     // ≤ 24 px, 2 px of air between bars
const slotX = (i) => PAD_L + i * slot.value

/** Column with a rounded data-end and a square base. */
function column(x, w, yTop, yBase, round = true) {
  const h = yBase - yTop
  if (h <= 0) return ''
  const r = round ? Math.min(4, w / 2, h) : 0
  return `M${x},${yBase}V${yTop + r}Q${x},${yTop} ${x + r},${yTop}H${x + w - r}Q${x + w},${yTop} ${x + w},${yTop + r}V${yBase}Z`
}

const bars = computed(() => series.value.map((d, i) => {
  const x = slotX(i) + (slot.value - barW.value) / 2
  const ceiling = goal.value * (1 + GOAL_BAND)
  const over = d.kcal > ceiling
  // Above the goal band the bar changes colour: the excess is a separate segment
  // (2 px gap), so "over" is readable by position and shape, not by hue alone.
  return {
    ...d, x,
    main:   d.kcal ? column(x, barW.value, y(over ? ceiling : d.kcal), y(0), !over) : '',
    excess: over ? column(x, barW.value, y(d.kcal), y(ceiling) - 2) : '',
  }
}))

const dayName = (iso) => {
  if (iso === today.value) return 'Hoy'
  const text = formatDate(iso, { weekday: 'short', day: 'numeric', month: 'short' })
  return text.charAt(0).toUpperCase() + text.slice(1)
}
function axisLabel(iso, i) {
  if (days.value === 7) return formatDate(iso, { weekday: 'short' }).replace('.', '').slice(0, 3)
  // 30 bars: label every 5th day, always ending on today
  return (days.value - 1 - i) % 5 === 0 ? parseISODate(iso).getDate() : ''
}
const chartSummary = computed(() =>
  `Calorías por día, últimos ${days.value} días. Promedio ${summary.value.average || 0} kcal, ` +
  `${summary.value.daysOnGoal} días en meta de ${summary.value.daysLogged} registrados. ` +
  'Usá las flechas izquierda y derecha para recorrer los días.'
)

/* ── Selection: the pointer only has to be over a day's column, never on the bar itself ── */
function pick(e) {
  const box = svgEl.value.getBoundingClientRect()
  const px = ((e.clientX - box.left) / box.width) * W
  const i = Math.floor((px - PAD_L) / slot.value)
  if (i >= 0 && i < days.value) selectedIndex.value = i
}
function move(delta) {
  selectedIndex.value = Math.max(0, Math.min(days.value - 1, selectedIndex.value + delta))
}

function goBack() {
  if (canGoBack()) router.back()
  else router.replace('/nutricion')
}

onMounted(load)
watch(() => profileStore.activeProfileId, load)

async function load() {
  const profileId = profileStore.activeProfileId
  if (!profileId) return
  const [m, recipes, products] = await Promise.all([
    db.meals.where('profileId').equals(profileId).toArray(),
    db.recipes.where('profileId').equals(profileId).toArray(),
    db.products.where('profileId').equals(profileId).toArray(),
  ])
  meals.value = m
  const cooked = recipes.filter(r => r.timesCooked > 0).sort((a, b) => b.timesCooked - a.timesCooked)
  kitchen.value = {
    recipes: recipes.length,
    timesCooked: cooked.reduce((s, r) => s + r.timesCooked, 0),
    top: cooked[0] ? { title: cooked[0].title, timesCooked: cooked[0].timesCooked } : null,
    products: products.filter(p => p.status !== 'acabado').length,
    attention: expiringProducts(products, today.value).length,
  }
  ready.value = true
}
</script>

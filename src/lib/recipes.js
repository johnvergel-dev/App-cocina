/**
 * Recipe rules — pure functions, no DB or UI: pantry availability, quantity
 * scaling, timers found in step text, suggestions, and the plain-text format
 * used to share and import recipes.
 */
import { matchesIngredient, nameKey, normalize, sameName } from './matching.js'
import { expiryInfo } from './pantry.js'
import { todayISO } from './dates.js'

export const RECIPE_UNITS = ['g', 'kg', 'ml', 'L', 'taza/s', 'cdta', 'cda', 'unidades', 'pizca']
export const DIFFICULTY_LABEL = ['', 'Fácil', 'Media', 'Difícil']
export const RECIPE_STATUS_LABEL = { 'por probar': 'Por probar', aprobada: 'Aprobada', descartada: 'Descartada' }

/* ──────────────── Pantry availability ──────────────── */

const inStock = (p) => p.status !== 'acabado'

/** Best pantry product for an ingredient: an exact name first, then a compatible one. */
export function findProduct(ingredientName, products) {
  const stocked = products.filter(inStock)
  return stocked.find(p => sameName(p.name, ingredientName))
      || stocked.find(p => matchesIngredient(ingredientName, p.name))
      || null
}

// Tap water is never "missing" and never belongs on a shopping list.
const WATER_WORDS = new Set(['agua', 'tibia', 'fria', 'caliente', 'hirviendo', 'helada', 'potable', 'natural', 'cantidad', 'necesaria'])
export function isTapWater(name) {
  const words = normalize(name).split(' ').filter(Boolean)
  return words[0] === 'agua' && words.every(w => WATER_WORDS.has(w))
}

export const ingredientAvailable = (name, products) => isTapWater(name) || findProduct(name, products) !== null

/** Which ingredients of a recipe the pantry covers. */
export function availability(recipe, products) {
  const ingredients = (recipe?.ingredients || []).filter(i => i?.name?.trim())
  const missing = ingredients.filter(i => !ingredientAvailable(i.name, products))
  return { total: ingredients.length, missing, all: missing.length === 0 }
}

/**
 * Ingredients the pantry lacks across several recipes, merged by name.
 * @returns {{ name: string, detail: string, recipes: string[] }[]}
 */
export function missingForRecipes(recipes, products) {
  const byKey = new Map()
  for (const r of recipes) {
    for (const ing of availability(r, products).missing) {
      const key = nameKey(ing.name)
      let entry = byKey.get(key)
      if (!entry) { entry = { name: ing.name.trim(), details: [], recipes: [] }; byKey.set(key, entry) }
      const qty = [ing.quantity, ing.unit].filter(Boolean).join(' ').trim()
      if (qty) entry.details.push(qty)
      if (!entry.recipes.includes(r.title)) entry.recipes.push(r.title)
    }
  }
  return [...byKey.values()].map(e => ({ name: e.name, detail: e.details.join(' + '), recipes: e.recipes }))
}

/**
 * Ranks recipes for "what can I cook now": complete ones first, the ones that
 * use up something about to expire on top, then nearly-complete ones.
 */
export function suggestRecipes(recipes, products, { today = todayISO(), limit = 3, maxMissing = 2 } = {}) {
  const expiring = products.filter(p => {
    const info = expiryInfo(p, today)
    return info && info.level !== 'ok'
  })
  const scored = []
  for (const r of recipes) {
    if (r.status === 'descartada') continue
    const av = availability(r, products)
    if (!av.total || av.missing.length > maxMissing) continue
    const rescues = expiring.filter(p => r.ingredients.some(i => i?.name && matchesIngredient(i.name, p.name)))
    scored.push({
      recipe: r,
      missing: av.missing,
      rescues: rescues.map(p => p.name),
      score:
        -av.missing.length * 100 +
        rescues.length * 40 +
        (r.status === 'aprobada' ? 15 : 0) +
        (r.rating || 0) * 3,
    })
  }
  return scored
    .sort((a, b) => b.score - a.score || a.recipe.title.localeCompare(b.recipe.title, 'es'))
    .slice(0, limit)
}

/* ──────────────── Quantities ──────────────── */

const VULGAR = { '¼': 0.25, '½': 0.5, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 }
const FRACTIONS = [[0.125, '⅛'], [0.25, '¼'], [1 / 3, '⅓'], [0.5, '½'], [2 / 3, '⅔'], [0.75, '¾']]

/** "2" · "1,5" · "1/2" · "1 1/2" · "½" · "1½" → number, or null when it isn't one. */
export function parseQuantity(q) {
  if (typeof q === 'number') return Number.isFinite(q) ? q : null
  let s = String(q ?? '').trim()
  if (!s) return null
  s = s.replace(/([¼½¾⅓⅔⅛])/g, (c) => ` ${VULGAR[c]} `).replace(',', '.').trim()
  let m
  if ((m = /^(\d+)\s+(\d+)\/(\d+)$/.exec(s))) return +m[3] ? +m[1] + +m[2] / +m[3] : null
  if ((m = /^(\d+)\/(\d+)$/.exec(s)))          return +m[2] ? +m[1] / +m[2] : null
  if ((m = /^(\d+(?:\.\d+)?)\s+(0?\.\d+)$/.exec(s))) return +m[1] + +m[2]     // "1 ½" after substitution
  if (/^\d+(?:\.\d+)?$/.test(s)) return +s
  return null
}

/** 1.5 → "1 ½" · 0.25 → "¼" · 375 → "375" · 2.4 → "2,4". */
export function formatQuantity(n) {
  if (n === null || n === undefined || !Number.isFinite(n)) return ''
  if (n <= 0) return '0'
  const whole = Math.floor(n + 1e-9)
  const frac = n - whole
  if (frac < 0.02) return String(whole)
  if (frac > 0.98) return String(whole + 1)
  if (n < 20) {
    const hit = FRACTIONS.find(([v]) => Math.abs(frac - v) < 0.02)
    if (hit) return whole ? `${whole} ${hit[1]}` : hit[1]
  }
  const rounded = n >= 20 ? Math.round(n) : Math.round(n * 10) / 10
  return String(rounded).replace('.', ',')
}

/** Scales a free-text quantity; text that isn't a number is returned untouched. */
export function scaleQuantity(q, factor) {
  if (!factor || factor === 1) return String(q ?? '')
  const s = String(q ?? '').trim()
  const range = /^(.+?)\s*(?:-|–|a)\s*(.+)$/.exec(s)
  if (range) {
    const lo = parseQuantity(range[1]), hi = parseQuantity(range[2])
    if (lo !== null && hi !== null) return `${formatQuantity(lo * factor)}–${formatQuantity(hi * factor)}`
  }
  const n = parseQuantity(s)
  return n === null ? s : formatQuantity(n * factor)
}

/* ──────────────── Timers in step text ──────────────── */

const pretty = (sec) => {
  if (sec < 60) return `${sec} s`
  const h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60)
  if (!h) return `${m} min`
  return m ? `${h} h ${m} min` : `${h} h`
}

/**
 * Finds the durations a step mentions ("hervir 10 minutos", "1 hora y media").
 * For a range ("10 a 12 minutos") the shorter time is used.
 * @returns {{ seconds: number, label: string }[]}
 */
export function detectDurations(text) {
  const src = String(text ?? '')
  const found = []
  const add = (seconds) => {
    seconds = Math.round(seconds)
    if (seconds >= 5 && seconds <= 24 * 3600 && !found.some(f => f.seconds === seconds)) {
      found.push({ seconds, label: pretty(seconds) })
    }
  }
  const lower = src.toLowerCase()
  if (/\bmedia hora\b/.test(lower)) add(30 * 60)
  if (/\b(un )?cuarto de hora\b/.test(lower)) add(15 * 60)

  // A number may be "10", "1,5", "1/2" or "1 1/2". The look-behind keeps a match from
  // starting inside one: without it "1/2 hora" and "1 1/2 horas" both read as "2 horas".
  const NUM = String.raw`(?:\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?)`
  const re = new RegExp(
    String.raw`(?<![\d/.,])(${NUM})\s*(?:(?:a|o|-|–)\s*${NUM}\s*)?(horas?|hrs?|hs|h|minutos?|mins?|segundos?|segs?)(?![a-záéíóúñ])`, 'gi')
  let m
  while ((m = re.exec(src))) {
    const n = parseQuantity(m[1])
    if (n === null) continue
    const unit = m[2].toLowerCase()
    if (unit.startsWith('h')) {
      let seconds = n * 3600
      const tail = /^\s*y\s*(?:(media)|(cuarto)|(\d+)\s*(?:minutos?|mins?)(?![a-záéíóúñ]))/i.exec(src.slice(re.lastIndex))
      if (tail) {
        seconds += tail[1] ? 1800 : tail[2] ? 900 : +tail[3] * 60
        re.lastIndex += tail[0].length
      }
      add(seconds)
    } else if (unit.startsWith('m')) add(n * 60)
    else add(n)
  }
  return found
}

/* ──────────────── Share / import as text ──────────────── */

const FOOTER = '— Compartido desde Mi Cocina'

/** Plain-text version of a recipe; `parseRecipeText` reads it back. */
export function formatRecipeText(recipe) {
  const lines = [recipe.title.trim()]
  const meta = []
  if (recipe.servings)          meta.push(`Porciones: ${recipe.servings}`)
  if (recipe.prepTime)          meta.push(`Tiempo: ${recipe.prepTime} min`)
  if (recipe.difficulty)        meta.push(`Dificultad: ${DIFFICULTY_LABEL[recipe.difficulty]}`)
  if (recipe.estimatedCalories) meta.push(`${recipe.estimatedCalories} kcal por porción`)
  if (meta.length) lines.push(meta.join(' · '))
  if (recipe.tags?.length) lines.push(`Etiquetas: ${recipe.tags.join(', ')}`)

  if (recipe.ingredients?.length) {
    lines.push('', 'Ingredientes:')
    for (const i of recipe.ingredients) {
      const qty = [i.quantity, i.unit].filter(Boolean).join(' ')
      lines.push(`- ${qty ? `${qty} ` : ''}${i.name}`.trimEnd())
    }
  }
  if (recipe.steps?.length) {
    lines.push('', 'Preparación:')
    recipe.steps.forEach((s, n) => lines.push(`${n + 1}. ${s}`))
  }
  if (recipe.adjustmentNotes) lines.push('', `Notas: ${recipe.adjustmentNotes}`)
  if (recipe.source)          lines.push('', `Origen: ${recipe.source}`)
  lines.push('', FOOTER)
  return lines.join('\n')
}

const UNIT_ALIASES = [
  [/^(g|gr|grs|gramos?)$/, 'g'],
  [/^(kg|kgs|kilos?|kilogramos?)$/, 'kg'],
  [/^(ml|cc|mililitros?)$/, 'ml'],
  [/^(l|lt|lts|litros?)$/, 'L'],
  [/^(tazas?|taza\/s)$/, 'taza/s'],
  [/^(cdas?|cucharadas?)$/, 'cda'],
  [/^(cdtas?|cditas?|cucharaditas?)$/, 'cdta'],
  [/^(u|un|uds?|unidad|unidades)$/, 'unidades'],
  [/^(pizcas?)$/, 'pizca'],
]
const unitOf = (word) => {
  const w = word.toLowerCase().replace(/\.$/, '')
  const hit = UNIT_ALIASES.find(([re]) => re.test(w))
  return hit ? hit[1] : null
}

const QTY = String.raw`(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?\s*[¼½¾⅓⅔⅛]?|[¼½¾⅓⅔⅛])`

/** "- 200 g de harina" → { quantity: '200', unit: 'g', name: 'harina' }. */
// List markers: a bullet, or "1." / "2)" FOLLOWED BY A SPACE — "1.5 kg" is a quantity, not item 1.
const BULLET = String.raw`[-•*·–—▪◦]\s*`
const LIST_MARKER = new RegExp(String.raw`^\s*(?:${BULLET}|\d{1,2}[.)]\s+)`)
// Step markers also allow "Paso 3:", "3 -" and "Paso 3 Hornear…".
const STEP_MARKER = new RegExp(String.raw`^\s*(?:${BULLET}|(?:paso\s*)?\d{1,2}\s*[.):\-–]\s+|paso\s*\d{1,2}\s+)`, 'i')
const NUMBERED_STEP = /^paso\s*\d{1,2}\b/i

export function parseIngredientLine(line) {
  const text = String(line ?? '').replace(LIST_MARKER, '').trim()
  if (!text) return null
  const m = new RegExp(`^${QTY}\\s*(.*)$`).exec(text)
  if (!m || !m[2].trim()) return { name: text, quantity: '', unit: '' }
  const quantity = m[1].replace(/\s+/g, ' ').trim()
  let rest = m[2].trim()
  let unit = ''
  const first = /^(\S+)\s+(.*)$/.exec(rest)
  if (first) {
    const u = unitOf(first[1])
    if (u) { unit = u; rest = first[2].trim() }
  }
  rest = rest.replace(/^de\s+/i, '').trim()
  return rest ? { name: rest, quantity, unit } : { name: text, quantity: '', unit: '' }
}

const HEAD_INGREDIENTS = /^(?:lista de )?ingredientes?\b/i
// "Pasos:" and "Paso a paso" are headings; "Paso 1: Mezclar…" is a step, not one.
const HEAD_STEPS = /^(?:modo de )?(?:preparaci[oó]n|pasos?(?!\s*\d)|elaboraci[oó]n|instrucciones|procedimiento|c[oó]mo (?:se )?hace(?:rlo)?)\b/i
const HEAD_NOTES = /^(?:notas?|tips?|consejos?)\b\s*:?\s*/i
const cleanHeading = (l) => l.replace(/^[#*_\s>]+|[*_:\s]+$/g, '').trim()

/**
 * Turns pasted text into a recipe draft. Understands the format written by
 * `formatRecipeText` and most recipes copied from chats, notes or web pages.
 * @returns {null | { title, ingredients, steps, servings, prepTime, difficulty, estimatedCalories, tags, adjustmentNotes, source }}
 */
export function parseRecipeText(text) {
  const lines = String(text ?? '').split(/\r?\n/).map(l => l.trim())
  const firstIdx = lines.findIndex(Boolean)
  if (firstIdx < 0) return null

  const draft = {
    title: cleanHeading(lines[firstIdx]).slice(0, 120),
    ingredients: [], steps: [], tags: [],
    servings: null, prepTime: null, difficulty: null, estimatedCalories: null,
    adjustmentNotes: '', source: '',
  }
  if (!draft.title) return null

  const hasHeads = lines.some(l => HEAD_INGREDIENTS.test(cleanHeading(l)) || HEAD_STEPS.test(cleanHeading(l)))
  let section = 'meta'

  for (const raw of lines.slice(firstIdx + 1)) {
    if (!raw) continue
    if (/mi cocina\s*$/i.test(raw) && /^[—–-]/.test(raw)) continue
    const head = cleanHeading(raw)

    if (HEAD_INGREDIENTS.test(head)) { section = 'ingredients'; continue }
    if (HEAD_STEPS.test(head))       { section = 'steps'; continue }
    if (HEAD_NOTES.test(head)) {
      section = 'notes'
      const rest = head.replace(HEAD_NOTES, '').trim()
      if (rest) draft.adjustmentNotes = rest
      continue
    }
    let m
    if ((m = /^(?:origen|fuente)\s*:\s*(.+)$/i.exec(raw))) { draft.source = m[1].trim(); continue }
    if ((m = /^etiquetas?\s*:\s*(.+)$/i.exec(raw))) {
      draft.tags = m[1].split(',').map(t => t.trim()).filter(Boolean)
      continue
    }
    // "Paso 1: …" starts the steps even when there was no "Preparación" heading.
    if (NUMBERED_STEP.test(head)) section = 'steps'

    if (section === 'meta') {
      if ((m = /(?:porciones|raciones|rinde|para)\s*:?\s*(\d+)/i.exec(raw))) draft.servings = +m[1]
      if ((m = /(?:tiempo|duraci[oó]n)\s*:?\s*(\d+)\s*(h|hora|min)?/i.exec(raw))) {
        draft.prepTime = +m[1] * (m[2] && m[2].toLowerCase().startsWith('h') ? 60 : 1)
      }
      if ((m = /(\d+)\s*kcal/i.exec(raw))) draft.estimatedCalories = +m[1]
      if ((m = /dificultad\s*:?\s*(f[aá]cil|media|dif[ií]cil)/i.exec(raw))) {
        draft.difficulty = /^f/i.test(m[1]) ? 1 : /^m/i.test(m[1]) ? 2 : 3
      }
      if (hasHeads) continue
      // No headings anywhere: guess line by line.
      if (/^\s*\d+[.)]\s+\S/.test(raw) || raw.length > 60) draft.steps.push(raw.replace(STEP_MARKER, '').trim())
      else if (/^[-•*·–▪◦]/.test(raw) || new RegExp(`^${QTY}\\s`).test(raw)) {
        const ing = parseIngredientLine(raw); if (ing) draft.ingredients.push(ing)
      }
      continue
    }
    if (section === 'ingredients') { const ing = parseIngredientLine(raw); if (ing) draft.ingredients.push(ing); continue }
    if (section === 'steps') { draft.steps.push(raw.replace(STEP_MARKER, '').trim()); continue }
    if (section === 'notes') draft.adjustmentNotes = draft.adjustmentNotes ? `${draft.adjustmentNotes}\n${raw}` : raw
  }

  draft.steps = draft.steps.filter(Boolean)
  return draft
}

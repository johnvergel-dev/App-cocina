/**
 * Backup file rules — pure functions, no DB or UI.
 *
 * `readEnvelope` validates and cleans a backup file. `mergeInto` adds its content
 * to the existing data WITHOUT relying on ids: ids are per-device counters, so
 * "product 5" in a file and "product 5" on this phone are unrelated records.
 * Matching is done by name instead, which also makes importing the same file
 * twice harmless.
 */
import { fixLegacyMealDate, fixLegacyPlan, isISODate } from './dates.js'
import { nameKey, normalize } from './matching.js'

export const APP_TAG = 'mi-cocina'
export const TABLES = ['profiles', 'products', 'shoppingItems', 'recipes', 'meals', 'mealPlans']
export const TABLE_LABEL = {
  profiles: 'perfiles', products: 'productos', shoppingItems: 'ítems de compras',
  recipes: 'recetas', meals: 'comidas', mealPlans: 'menús semanales',
}

export class BackupError extends Error {}

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const str = (v, max = 500) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : (typeof v === 'string' && v.trim() !== '' && Number.isFinite(+v) ? +v : null))
const idOf = (v) => (Number.isInteger(v) && v > 0 ? v : null)
const isoOrNull = (v) => (isISODate(v) ? v.slice(0, 10) : null)
// Only embedded images: a remote URL would make an offline app phone home.
const photo = (v) => (typeof v === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(v) ? v : null)

const CLEAN = {
  profiles(r) {
    const name = str(r.name, 60)
    if (!name) return null
    const goal = num(r.dailyCalorieGoal)
    return { ...r, name, dailyCalorieGoal: goal && goal >= 500 && goal <= 10000 ? Math.round(goal) : 2000 }
  },
  products(r) {
    const name = str(r.name, 120)
    if (!name || idOf(r.profileId) === null) return null
    const pack = r.presentationType === 'paquete'
    const open = pack && isObj(r.openUnit)
      ? { remaining: num(r.openUnit.remaining) ?? '', unit: str(r.openUnit.unit, 20), consumeByDate: isoOrNull(r.openUnit.consumeByDate) || '' }
      : null
    return {
      ...r, name,
      barcode: str(r.barcode, 64) || null,
      photo: photo(r.photo),
      presentationType: pack ? 'paquete' : 'suelto',
      status: ['disponible', 'acabando', 'acabado'].includes(r.status) ? r.status : 'disponible',
      expiryDate: isoOrNull(r.expiryDate),
      quantity: pack ? null : num(r.quantity),
      unit: pack ? null : (str(r.unit, 20) || null),
      sealedUnits: pack ? Math.max(0, Math.floor(num(r.sealedUnits) || 0)) : null,
      acabandoThreshold: pack ? Math.max(0, Math.floor(num(r.acabandoThreshold) ?? 1)) : null,
      openUnit: open,
    }
  },
  shoppingItems(r) {
    const name = str(r.name, 120)
    if (!name || idOf(r.profileId) === null) return null
    return {
      ...r, name,
      detail: str(r.detail, 60) || null,
      origin: ['manual', 'product', 'recipe', 'plan'].includes(r.origin) ? r.origin : 'manual',
      productId: idOf(r.productId),
      bought: r.bought === true,
    }
  },
  recipes(r) {
    const title = str(r.title, 120)
    if (!title || idOf(r.profileId) === null) return null
    const ingredients = (Array.isArray(r.ingredients) ? r.ingredients : [])
      .filter(isObj)
      .map(i => ({ name: str(i.name, 120), quantity: typeof i.quantity === 'number' ? String(i.quantity) : str(i.quantity, 20), unit: str(i.unit, 20) }))
      .filter(i => i.name)
    const posInt = (v, max) => { const n = num(v); return n && n > 0 && n <= max ? Math.round(n) : null }
    return {
      ...r, title, ingredients,
      steps: (Array.isArray(r.steps) ? r.steps : []).map(s => str(s, 2000)).filter(Boolean),
      tags: (Array.isArray(r.tags) ? r.tags : []).map(t => str(t, 40)).filter(Boolean),
      photo: photo(r.photo),
      status: ['por probar', 'aprobada', 'descartada'].includes(r.status) ? r.status : 'por probar',
      rating: Math.min(5, Math.max(0, Math.round(num(r.rating) || 0))),
      difficulty: posInt(r.difficulty, 3),
      prepTime: posInt(r.prepTime, 6000),
      servings: posInt(r.servings, 100),
      estimatedCalories: posInt(r.estimatedCalories, 20000),
      source: str(r.source, 200) || null,
      adjustmentNotes: str(r.adjustmentNotes, 4000) || null,
      timesCooked: Math.max(0, Math.floor(num(r.timesCooked) || 0)),
      lastCooked: isoOrNull(r.lastCooked),
    }
  },
  meals(r) {
    const date = isoOrNull(r.date)
    const description = str(r.description, 200)
    const calories = num(r.calories)
    if (!date || !description || idOf(r.profileId) === null || calories === null || calories < 0) return null
    return {
      ...r, date, description,
      calories: Math.round(calories),
      time: /^\d{2}:\d{2}$/.test(r.time) ? r.time : '12:00',
      recipeId: idOf(r.recipeId),
    }
  },
  mealPlans(r) {
    const week = isoOrNull(r.week)
    if (!week || idOf(r.profileId) === null || !isObj(r.assignments)) return null
    const assignments = {}
    for (const [key, value] of Object.entries(r.assignments)) {
      if (!/^\d{4}-\d{2}-\d{2}-[a-z]+$/.test(key)) continue
      if (typeof value === 'string') { if (value.trim()) assignments[key] = str(value, 120) }
      else if (isObj(value) && str(value.title, 120)) assignments[key] = { title: str(value.title, 120), recipeId: idOf(value.recipeId) }
    }
    return { ...r, week, assignments }
  },
}

/**
 * Parses and validates the text of a backup file.
 * @returns {{ data: Record<string, object[]>, exportedAt: string|null, schema: number|null, dropped: number }}
 * @throws {BackupError} when the file isn't a Mi Cocina backup
 */
export function readEnvelope(text) {
  let parsed
  try { parsed = JSON.parse(text) } catch { throw new BackupError('Archivo no válido') }
  if (!isObj(parsed) || parsed.app !== APP_TAG || !isObj(parsed.data)) throw new BackupError('Archivo no válido')

  const data = {}
  let dropped = 0
  for (const table of TABLES) {
    const rows = Array.isArray(parsed.data[table]) ? parsed.data[table] : []
    data[table] = []
    for (const row of rows) {
      const clean = isObj(row) && idOf(row.id) !== null ? CLEAN[table](row) : null
      if (clean) data[table].push(clean); else dropped++
    }
  }
  if (!data.profiles.length) throw new BackupError('La copia no contiene perfiles')

  // A file written by v1.1 (schema 2) carries the same UTC-day mistakes the
  // database upgrade repairs; restoring it must not bring them back.
  const schema = num(parsed.schema)
  if (schema !== null && schema < LOCAL_DATES_SCHEMA) repairLegacyDates(data)

  return {
    data, dropped, schema,
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : null,
  }
}

/** First schema whose dates are local calendar days. */
export const LOCAL_DATES_SCHEMA = 3

/** Applies the v1.1 → v1.2 date repairs to cleaned backup data, in place. */
export function repairLegacyDates(data, offsetMin) {
  for (const meal of data.meals || []) {
    const fixed = fixLegacyMealDate(meal, offsetMin)
    if (fixed) meal.date = fixed
  }
  data.mealPlans = (data.mealPlans || []).map(plan => fixLegacyPlan(plan, offsetMin) || plan)
  return data
}

/**
 * Local rows that incoming rows can be matched against. Each local row can be
 * claimed once: the backup's rows are distinct records, so two of them must
 * never collapse into one just because they look alike (two identical coffees
 * on the same morning are two coffees). Importing the same file again still adds
 * nothing, because every incoming row finds its own local twin.
 */
function claimPool(rows, keysOf) {
  const byKey = new Map()
  for (const row of rows) {
    for (const key of keysOf(row)) {
      if (!byKey.has(key)) byKey.set(key, [])
      byKey.get(key).push(row)
    }
  }
  const taken = new Set()
  return (keys) => {
    for (const key of keys) {
      const free = (byKey.get(key) || []).find(row => !taken.has(row.id))
      if (free) { taken.add(free.id); return free }
    }
    return null
  }
}

/** { profiles: 2, products: 48, … } */
export function countRecords(data) {
  return Object.fromEntries(TABLES.map(t => [t, data[t]?.length || 0]))
}

/**
 * Adds a backup to the existing data without overwriting anything.
 *
 * @param {{ all(table: string): Promise<object[]>, add(table: string, row: object): Promise<number>, update(table: string, id: number, patch: object): Promise<any> }} store
 * @param {Record<string, object[]>} data cleaned data from `readEnvelope`
 * @returns {Promise<{ added: Record<string, number>, skipped: number }>}
 */
export async function mergeInto(store, data) {
  const added = Object.fromEntries(TABLES.map(t => [t, 0]))
  let skipped = 0
  const withoutId = ({ id, ...rest }) => rest

  // Profiles — same name means same household.
  const profileMap = new Map()
  const claimProfile = claimPool(await store.all('profiles'), p => [normalize(p.name)])
  for (const p of data.profiles) {
    const local = claimProfile([normalize(p.name)])
    if (local) { profileMap.set(p.id, local.id); continue }
    profileMap.set(p.id, await store.add('profiles', withoutId(p)))
    added.profiles++
  }

  // Products — same barcode, else same name, within a profile.
  const productMap = new Map()
  const productKeys = (p, profileId) => [
    p.barcode ? `${profileId}|bc|${p.barcode}` : null,
    `${profileId}|n|${nameKey(p.name)}`,
  ].filter(Boolean)
  const claimProduct = claimPool(await store.all('products'), p => productKeys(p, p.profileId))
  for (const p of data.products) {
    const profileId = profileMap.get(p.profileId)
    if (profileId === undefined) { skipped++; continue }
    const local = claimProduct(productKeys(p, profileId))
    if (local) { productMap.set(p.id, local.id); skipped++; continue }
    productMap.set(p.id, await store.add('products', { ...withoutId(p), profileId }))
    added.products++
  }

  // Recipes — same title within a profile.
  const recipeMap = new Map()
  const recipeKey = (r, profileId) => [`${profileId}|${normalize(r.title)}`]
  const claimRecipe = claimPool(await store.all('recipes'), r => recipeKey(r, r.profileId))
  for (const r of data.recipes) {
    const profileId = profileMap.get(r.profileId)
    if (profileId === undefined) { skipped++; continue }
    const local = claimRecipe(recipeKey(r, profileId))
    if (local) { recipeMap.set(r.id, local.id); skipped++; continue }
    recipeMap.set(r.id, await store.add('recipes', { ...withoutId(r), profileId }))
    added.recipes++
  }

  // Shopping items.
  const itemKey = (i, profileId) => [`${profileId}|${i.bought ? 1 : 0}|${nameKey(i.name)}`]
  const claimItem = claimPool(await store.all('shoppingItems'), i => itemKey(i, i.profileId))
  for (const i of data.shoppingItems) {
    const profileId = profileMap.get(i.profileId)
    if (profileId === undefined) { skipped++; continue }
    if (claimItem(itemKey(i, profileId))) { skipped++; continue }
    await store.add('shoppingItems', { ...withoutId(i), profileId, productId: productMap.get(i.productId) ?? null })
    added.shoppingItems++
  }

  // Meals.
  const mealKey = (m, profileId) => [`${profileId}|${m.date}|${m.time}|${normalize(m.description)}|${m.calories}`]
  const claimMeal = claimPool(await store.all('meals'), m => mealKey(m, m.profileId))
  for (const m of data.meals) {
    const profileId = profileMap.get(m.profileId)
    if (profileId === undefined) { skipped++; continue }
    if (claimMeal(mealKey(m, profileId))) { skipped++; continue }
    await store.add('meals', { ...withoutId(m), profileId, recipeId: recipeMap.get(m.recipeId) ?? null })
    added.meals++
  }

  // Weekly plans — fill the slots that are still empty; what is already planned wins.
  const remapSlot = (v) => (typeof v === 'string' ? v : { ...v, recipeId: recipeMap.get(v.recipeId) ?? null })
  const planIndex = new Map((await store.all('mealPlans')).map(p => [`${p.profileId}|${p.week}`, p]))
  for (const plan of data.mealPlans) {
    const profileId = profileMap.get(plan.profileId)
    if (profileId === undefined) { skipped++; continue }
    const incoming = Object.fromEntries(Object.entries(plan.assignments).map(([k, v]) => [k, remapSlot(v)]))
    const key = `${profileId}|${plan.week}`
    const local = planIndex.get(key)
    if (!local) {
      const row = { ...withoutId(plan), profileId, assignments: incoming }
      const id = await store.add('mealPlans', row)
      planIndex.set(key, { ...row, id })
      added.mealPlans++
      continue
    }
    const merged = { ...incoming, ...(local.assignments || {}) }
    if (Object.keys(merged).length !== Object.keys(local.assignments || {}).length) {
      await store.update('mealPlans', local.id, { assignments: merged })
      local.assignments = merged
      added.mealPlans++
    } else skipped++
  }

  return { added, skipped }
}

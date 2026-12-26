import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readEnvelope, mergeInto, countRecords, repairLegacyDates, BackupError, TABLES } from '../src/lib/backup.js'

test('merge never collapses two rows of the same file into one', async () => {
  const store = memoryStore({ profiles: [{ id: 1, name: 'Mi Perfil', dailyCalorieGoal: 2000 }] })
  const data = readEnvelope(envelope({
    profiles: [{ id: 1, name: 'Casa' }],
    products: [
      { id: 1, profileId: 1, name: 'Pollo' }, { id: 2, profileId: 1, name: 'Pechuga de pollo' },
      { id: 3, profileId: 1, name: 'Limón' }, { id: 4, profileId: 1, name: 'Jugo de limón' },
      { id: 5, profileId: 1, name: '🍕' },     { id: 6, profileId: 1, name: '🍔' },
    ],
    shoppingItems: [{ id: 1, profileId: 1, name: 'Pechuga de pollo', origin: 'product', productId: 2, bought: false }],
    meals: [
      { id: 1, profileId: 1, date: '2026-11-12', time: '10:15', description: 'Café con leche', calories: 90 },
      { id: 2, profileId: 1, date: '2026-11-12', time: '10:15', description: 'Café con leche', calories: 90 },
    ],
  })).data

  const { added } = await mergeInto(store, data)
  assert.equal(added.products, 6, 'look-alike products are all kept')
  assert.equal(added.meals, 2, 'two identical coffees are two coffees')
  const pechuga = store.tables.products.find(p => p.name === 'Pechuga de pollo')
  assert.equal(store.tables.shoppingItems[0].productId, pechuga.id, 'the item stays linked to its own product, not to "Pollo"')

  // …and importing the same file again still adds nothing.
  const again = await mergeInto(store, data)
  assert.equal(Object.values(again.added).reduce((a, b) => a + b, 0), 0)
  assert.equal(store.tables.products.length, 6)
  assert.equal(store.tables.meals.length, 2)
})

test('merge adds only the rows the phone is missing when both sides have look-alikes', async () => {
  const store = memoryStore({
    profiles: [{ id: 1, name: 'Casa' }],
    meals: [{ id: 7, profileId: 1, date: '2026-11-12', time: '10:15', description: 'Café con leche', calories: 90 }],
  })
  const data = readEnvelope(envelope({
    profiles: [{ id: 1, name: 'Casa' }],
    meals: [
      { id: 1, profileId: 1, date: '2026-11-12', time: '10:15', description: 'Café con leche', calories: 90 },
      { id: 2, profileId: 1, date: '2026-11-12', time: '10:15', description: 'café con leche', calories: 90 },
    ],
  })).data
  assert.equal((await mergeInto(store, data)).added.meals, 1)
  assert.equal(store.tables.meals.length, 2)
})

test('a v1.1 backup has its UTC dates repaired; a current one is left alone', () => {
  const data = () => ({
    meals: [
      { id: 1, profileId: 1, date: '2026-11-14', time: '20:30', description: 'Cena', calories: 700 },
      { id: 2, profileId: 1, date: '2026-11-13', time: '13:00', description: 'Almuerzo', calories: 800 },
    ],
    mealPlans: [{ id: 1, profileId: 1, week: '2026-11-09', assignments: { '2026-11-13-cena': 'Sopa' } }],
  })
  // Written in Bogotá (UTC−5): the dinner belongs to the 13th; plan keys were already local.
  const bogota = repairLegacyDates(data(), 300)
  assert.deepEqual(bogota.meals.map(m => m.date), ['2026-11-13', '2026-11-13'])
  assert.equal(bogota.mealPlans[0].week, '2026-11-09')
  // Written in Madrid (UTC+1): the plan was keyed one day early.
  const madrid = repairLegacyDates({ meals: [], mealPlans: [{ id: 1, profileId: 1, week: '2026-11-08', assignments: { '2026-11-12-cena': 'Sopa' } }] }, -60)
  assert.deepEqual([madrid.mealPlans[0].week, Object.keys(madrid.mealPlans[0].assignments)], ['2026-11-09', ['2026-11-13-cena']])

  // A schema-3 file is never touched, whatever the timezone of the machine running this test.
  const current = readEnvelope(envelope({ profiles: [{ id: 1, name: 'Casa' }], ...data() })).data
  assert.deepEqual(current.meals.map(m => m.date), ['2026-11-14', '2026-11-13'])
})

/** In-memory stand-in for the Dexie tables. */
function memoryStore(seed = {}) {
  const tables = Object.fromEntries(TABLES.map(t => [t, (seed[t] || []).map(r => ({ ...r }))]))
  const nextId = Object.fromEntries(TABLES.map(t => [t, Math.max(0, ...tables[t].map(r => r.id)) + 1]))
  return {
    tables,
    all: async (t) => tables[t].map(r => ({ ...r })),
    add: async (t, row) => { const id = nextId[t]++; tables[t].push({ ...row, id }); return id },
    update: async (t, id, patch) => { Object.assign(tables[t].find(r => r.id === id), patch) },
  }
}

const envelope = (data) => JSON.stringify({ app: 'mi-cocina', schema: 3, exportedAt: '2026-11-13T15:00:00.000Z', data })

const PHONE_A = {
  profiles: [{ id: 1, name: 'Casa', dailyCalorieGoal: 2200 }],
  products: [
    { id: 5, profileId: 1, name: 'Arroz', status: 'disponible', presentationType: 'suelto' },
    { id: 6, profileId: 1, name: 'Leche', status: 'acabado', presentationType: 'paquete', sealedUnits: 0, barcode: '770123' },
  ],
  shoppingItems: [{ id: 3, profileId: 1, name: 'Leche', origin: 'product', productId: 6, bought: false }],
  recipes: [{ id: 2, profileId: 1, title: 'Arroz con pollo', status: 'aprobada', ingredients: [{ name: 'arroz', quantity: '2', unit: 'taza/s' }], steps: ['Cocinar.'] }],
  meals: [{ id: 9, profileId: 1, date: '2026-11-12', time: '13:00', description: 'Arroz con pollo', calories: 600, recipeId: 2 }],
  mealPlans: [{ id: 1, profileId: 1, week: '2026-11-09', assignments: { '2026-11-12-almuerzo': { title: 'Arroz con pollo', recipeId: 2 }, '2026-11-13-cena': 'Sopa' } }],
}

test('readEnvelope rejects files that are not a Mi Cocina backup', () => {
  for (const bad of ['', 'no es json', '{}', '[]', '{"app":"otra","data":{}}', '{"app":"mi-cocina"}', envelope({ profiles: [] })]) {
    assert.throws(() => readEnvelope(bad), BackupError, bad)
  }
})

test('readEnvelope keeps good rows and drops broken ones', () => {
  const { data, dropped, exportedAt } = readEnvelope(envelope({
    ...PHONE_A,
    products: [...PHONE_A.products, { id: 7, profileId: 1 }, 'basura', { id: 8, profileId: 1, name: '  ' }],
    meals: [...PHONE_A.meals, { id: 10, profileId: 1, date: '2026-02-31', description: 'x', calories: 1 }],
  }))
  assert.deepEqual(countRecords(data), { profiles: 1, products: 2, shoppingItems: 1, recipes: 1, meals: 1, mealPlans: 1 })
  assert.equal(dropped, 4)
  assert.equal(exportedAt, '2026-11-13T15:00:00.000Z')
})

test('readEnvelope only accepts embedded photos (no remote URLs)', () => {
  const { data } = readEnvelope(envelope({
    profiles: PHONE_A.profiles,
    products: [
      { id: 1, profileId: 1, name: 'A', photo: 'https://rastreador.example/pixel.png' },
      { id: 2, profileId: 1, name: 'B', photo: 'data:image/jpeg;base64,AAAA' },
      { id: 3, profileId: 1, name: 'C', photo: 'javascript:alert(1)' },
    ],
  }))
  assert.deepEqual(data.products.map(p => p.photo), [null, 'data:image/jpeg;base64,AAAA', null])
})

test('readEnvelope normalizes sloppy values', () => {
  const { data } = readEnvelope(envelope({
    profiles: [{ id: 1, name: 'Casa', dailyCalorieGoal: 'muchas' }],
    products: [{ id: 1, profileId: 1, name: 'X', status: 'raro', presentationType: 'paquete', sealedUnits: '3', acabandoThreshold: null }],
    recipes: [{ id: 1, profileId: 1, title: 'R', rating: 9, status: '??', ingredients: [{ name: 'a', quantity: 2 }, { name: '' }, 7], steps: ['ok', '', 3], tags: 'no-es-lista' }],
  }))
  assert.equal(data.profiles[0].dailyCalorieGoal, 2000)
  assert.deepEqual(
    (({ status, sealedUnits, acabandoThreshold, quantity }) => ({ status, sealedUnits, acabandoThreshold, quantity }))(data.products[0]),
    { status: 'disponible', sealedUnits: 3, acabandoThreshold: 1, quantity: null },
  )
  const r = data.recipes[0]
  assert.equal(r.rating, 5)
  assert.equal(r.status, 'por probar')
  assert.deepEqual(r.ingredients, [{ name: 'a', quantity: '2', unit: '' }])
  assert.deepEqual(r.steps, ['ok'])
  assert.deepEqual(r.tags, [])
})

test('merge into an empty phone brings everything, with links intact', async () => {
  const store = memoryStore({ profiles: [{ id: 1, name: 'Mi Perfil', dailyCalorieGoal: 2000 }] })
  const { added } = await mergeInto(store, readEnvelope(envelope(PHONE_A)).data)
  assert.deepEqual(added, { profiles: 1, products: 2, shoppingItems: 1, recipes: 1, meals: 1, mealPlans: 1 })

  const casa = store.tables.profiles.find(p => p.name === 'Casa')
  assert.notEqual(casa.id, 1, 'the existing profile keeps id 1; the imported one gets a new id')
  const leche = store.tables.products.find(p => p.name === 'Leche')
  const recipe = store.tables.recipes[0]
  assert.equal(leche.profileId, casa.id)
  assert.equal(store.tables.shoppingItems[0].productId, leche.id)
  assert.equal(store.tables.meals[0].recipeId, recipe.id)
  assert.equal(store.tables.mealPlans[0].assignments['2026-11-12-almuerzo'].recipeId, recipe.id)
  assert.equal(store.tables.mealPlans[0].assignments['2026-11-13-cena'], 'Sopa')
})

test('merge never overwrites a local record that happens to share an id', async () => {
  // v1.1 used bulkPut by id: importing a file from another phone replaced "Café" (id 5) with "Arroz" (id 5).
  const store = memoryStore({
    profiles: [{ id: 1, name: 'Casa', dailyCalorieGoal: 1800 }],
    products: [{ id: 5, profileId: 1, name: 'Café', status: 'disponible', presentationType: 'suelto' }],
    recipes: [{ id: 2, profileId: 1, title: 'Tinto', status: 'aprobada', ingredients: [], steps: [] }],
  })
  await mergeInto(store, readEnvelope(envelope(PHONE_A)).data)
  assert.deepEqual(store.tables.products.map(p => p.name).sort(), ['Arroz', 'Café', 'Leche'])
  assert.deepEqual(store.tables.recipes.map(r => r.title).sort(), ['Arroz con pollo', 'Tinto'])
  assert.equal(store.tables.profiles.length, 1, 'same profile name → same profile')
  assert.equal(store.tables.profiles[0].dailyCalorieGoal, 1800, 'local settings win')
  // the imported meal must point at the imported recipe, not at "Tinto" (which also has id 2)
  const arrozConPollo = store.tables.recipes.find(r => r.title === 'Arroz con pollo')
  assert.equal(store.tables.meals[0].recipeId, arrozConPollo.id)
})

test('importing the same file twice adds nothing the second time', async () => {
  const store = memoryStore({ profiles: [{ id: 1, name: 'Mi Perfil', dailyCalorieGoal: 2000 }] })
  const data = readEnvelope(envelope(PHONE_A)).data
  await mergeInto(store, data)
  const snapshot = JSON.stringify(store.tables)
  const second = await mergeInto(store, data)
  assert.deepEqual(second.added, { profiles: 0, products: 0, shoppingItems: 0, recipes: 0, meals: 0, mealPlans: 0 })
  assert.ok(second.skipped > 0)
  assert.equal(JSON.stringify(store.tables), snapshot)
})

test('merge matches products by barcode or by name, ignoring accents and plurals', async () => {
  const store = memoryStore({
    profiles: [{ id: 1, name: 'casa' }],
    products: [
      { id: 1, profileId: 1, name: 'Leche Alpina entera', barcode: '770123', status: 'disponible' },
      { id: 2, profileId: 1, name: 'arroces', status: 'acabando' },
    ],
  })
  const { added } = await mergeInto(store, readEnvelope(envelope(PHONE_A)).data)
  assert.equal(added.products, 0)
  assert.equal(store.tables.products.length, 2)
  // the imported shopping item is re-linked to the existing product
  assert.equal(store.tables.shoppingItems[0].productId, 1)
})

test('merging weekly plans fills empty slots and keeps what was already planned', async () => {
  const store = memoryStore({
    profiles: [{ id: 1, name: 'Casa' }],
    mealPlans: [{ id: 4, profileId: 1, week: '2026-11-09', assignments: { '2026-11-13-cena': 'Pizza', '2026-11-10-desayuno': 'Arepa' } }],
  })
  await mergeInto(store, readEnvelope(envelope(PHONE_A)).data)
  assert.equal(store.tables.mealPlans.length, 1)
  const a = store.tables.mealPlans[0].assignments
  assert.equal(a['2026-11-13-cena'], 'Pizza')
  assert.equal(a['2026-11-10-desayuno'], 'Arepa')
  assert.equal(a['2026-11-12-almuerzo'].title, 'Arroz con pollo')
})

import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  findProduct, availability, missingForRecipes, suggestRecipes, isTapWater, ingredientAvailable,
  parseQuantity, formatQuantity, scaleQuantity, detectDurations,
  formatRecipeText, parseRecipeText, parseIngredientLine,
} from '../src/lib/recipes.js'

const prod = (name, o = {}) => ({ name, status: 'disponible', presentationType: 'suelto', ...o })
const recipe = (title, names, o = {}) => ({
  title, status: 'aprobada', rating: 0,
  ingredients: names.map(n => (typeof n === 'string' ? { name: n, quantity: '', unit: '' } : n)), ...o,
})

test('findProduct prefers the exact product and ignores finished ones', () => {
  const pantry = [prod('Leche de coco'), prod('Leche'), prod('Café', { status: 'acabado' })]
  assert.equal(findProduct('leche', pantry).name, 'Leche')
  assert.equal(findProduct('café', pantry), null)
  assert.equal(findProduct('mango', pantry), null)
})

test('availability lists exactly what is missing', () => {
  const pantry = [prod('Pasta'), prod('Ajo'), prod('Queso', { status: 'acabado' })]
  const av = availability(recipe('Pasta al ajo', ['pasta', 'dientes de ajo', 'queso parmesano', '  ']), pantry)
  assert.equal(av.total, 3)
  assert.equal(av.all, false)
  assert.deepEqual(av.missing.map(i => i.name), ['queso parmesano'])
  assert.equal(availability(recipe('Vacía', []), pantry).all, true)
})

test('tap water is never missing, but other "aguas" are real products', () => {
  for (const name of ['agua', 'Agua tibia', 'agua caliente', 'AGUA FRÍA']) assert.ok(isTapWater(name), name)
  for (const name of ['agua de coco', 'agua con gas', 'aguacate', 'aguapanela', 'leche']) assert.ok(!isTapWater(name), name)
  assert.ok(ingredientAvailable('agua', []))
  assert.ok(!ingredientAvailable('agua de coco', []))
  const av = availability(recipe('Limonada', ['agua', 'limón']), [prod('Limones')])
  assert.equal(av.all, true)
})

test('missingForRecipes merges the same ingredient across recipes', () => {
  const pantry = [prod('Arroz')]
  const list = missingForRecipes([
    recipe('Arroz con pollo', ['arroz', { name: 'Pollo', quantity: '500', unit: 'g' }, 'cebolla']),
    recipe('Sopa', [{ name: 'pollo', quantity: '300', unit: 'g' }, 'Cebollas']),
  ], pantry)
  assert.deepEqual(list.map(m => m.name), ['Pollo', 'cebolla'])
  assert.equal(list[0].detail, '500 g + 300 g')
  assert.deepEqual(list[0].recipes, ['Arroz con pollo', 'Sopa'])
  assert.deepEqual(list[1].recipes, ['Arroz con pollo', 'Sopa'])
})

test('suggestRecipes: complete first, rescuing expiring food on top, discarded never', () => {
  const today = '2026-11-13'
  const pantry = [prod('Pasta'), prod('Tomate'), prod('Yogur', { expiryDate: '2026-11-14' }), prod('Avena')]
  const picks = suggestRecipes([
    recipe('Pasta al tomate', ['pasta', 'tomate']),
    recipe('Avena con yogur', ['avena', 'yogur'], { status: 'por probar' }),
    recipe('Pasta con pollo', ['pasta', 'pollo']),
    recipe('Descartada', ['pasta'], { status: 'descartada' }),
    recipe('Banquete', ['pavo', 'trufa', 'caviar']),
    recipe('Sin ingredientes', []),
  ], pantry, { today, limit: 5 })
  assert.deepEqual(picks.map(p => p.recipe.title), ['Avena con yogur', 'Pasta al tomate', 'Pasta con pollo'])
  assert.deepEqual(picks[0].rescues, ['Yogur'])
  assert.deepEqual(picks[2].missing.map(i => i.name), ['pollo'])
})

test('parseQuantity', () => {
  assert.equal(parseQuantity('2'), 2)
  assert.equal(parseQuantity('1,5'), 1.5)
  assert.equal(parseQuantity('1.5'), 1.5)
  assert.equal(parseQuantity('1/2'), 0.5)
  assert.equal(parseQuantity('1 1/2'), 1.5)
  assert.equal(parseQuantity('½'), 0.5)
  assert.equal(parseQuantity('1½'), 1.5)
  assert.equal(parseQuantity('1 ½'), 1.5)
  assert.equal(parseQuantity(3), 3)
  for (const bad of ['', 'al gusto', 'una', '1/0', null, undefined]) assert.equal(parseQuantity(bad), null, String(bad))
})

test('formatQuantity', () => {
  assert.equal(formatQuantity(2), '2')
  assert.equal(formatQuantity(0.5), '½')
  assert.equal(formatQuantity(1.5), '1 ½')
  assert.equal(formatQuantity(0.25), '¼')
  assert.equal(formatQuantity(2 / 3), '⅔')
  assert.equal(formatQuantity(2.4), '2,4')
  assert.equal(formatQuantity(375), '375')
  assert.equal(formatQuantity(1.999), '2')
  assert.equal(formatQuantity(null), '')
})

test('scaleQuantity scales numbers and leaves words alone', () => {
  assert.equal(scaleQuantity('200', 2), '400')
  assert.equal(scaleQuantity('1/2', 2), '1')
  assert.equal(scaleQuantity('1', 0.5), '½')
  assert.equal(scaleQuantity('3', 1.5), '4 ½')
  assert.equal(scaleQuantity('2-3', 2), '4–6')
  assert.equal(scaleQuantity('al gusto', 2), 'al gusto')
  assert.equal(scaleQuantity('', 2), '')
  assert.equal(scaleQuantity('250', 1), '250')
})

test('detectDurations finds timers in step text', () => {
  const secs = (t) => detectDurations(t).map(d => d.seconds)
  assert.deepEqual(secs('Hervir la pasta 10 minutos.'), [600])
  assert.deepEqual(secs('Hornear 45 min a 180°'), [2700])
  assert.deepEqual(secs('Cocinar de 10 a 12 minutos'), [600])
  assert.deepEqual(secs('Dejar reposar 1 hora y media'), [5400])
  assert.deepEqual(secs('Cocinar 1 hora y 15 minutos'), [4500])
  assert.deepEqual(secs('Dejar media hora en la nevera'), [1800])
  assert.deepEqual(secs('Saltear 30 segundos y luego hervir 5 min'), [30, 300])
  assert.deepEqual(secs('Batir 3 huevos con 200 g de harina'), [])
  assert.deepEqual(secs('Agregar 5 hojas de albahaca'), [])
  assert.deepEqual(secs(''), [])
  assert.equal(detectDurations('Reposar 90 minutos')[0].label, '1 h 30 min')
  assert.equal(detectDurations('Hervir 10 minutos')[0].label, '10 min')
})

test('detectDurations reads fractions and mixed numbers', () => {
  const secs = (t) => detectDurations(t).map(d => d.seconds)
  assert.deepEqual(secs('Reposar 1/2 hora'), [1800])           // was read as "2 horas"
  assert.deepEqual(secs('Dejar leudar 1 1/2 horas'), [5400])   // was read as "2 horas"
  assert.deepEqual(secs('Cocinar 1,5 horas a fuego bajo'), [5400])
  assert.deepEqual(secs('Hornear 2 1/2 tazas de mezcla por 10 minutos'), [600])
})

test('parseIngredientLine keeps decimals: "1.5 kg" is a quantity, not list item 1', () => {
  assert.deepEqual(parseIngredientLine('1.5 kg de papas'), { name: 'papas', quantity: '1.5', unit: 'kg' })
  assert.deepEqual(parseIngredientLine('0.5 L de leche'), { name: 'leche', quantity: '0.5', unit: 'L' })
  assert.deepEqual(parseIngredientLine('1. 2 huevos'), { name: 'huevos', quantity: '2', unit: '' })
  assert.deepEqual(parseIngredientLine('2) 200 g de harina'), { name: 'harina', quantity: '200', unit: 'g' })
})

test('parseRecipeText: "Paso N:" lines are steps, not headings', () => {
  const r = parseRecipeText([
    'Torta de banano', '', 'Ingredientes:', '- 3 bananos', '- 1.5 tazas de harina', '',
    'Paso 1: Triturar los bananos.', 'Paso 2 - Mezclar con la harina.', 'Paso 3 Hornear 40 minutos.',
  ].join('\n'))
  assert.deepEqual(r.ingredients, [
    { name: 'bananos', quantity: '3', unit: '' },
    { name: 'harina', quantity: '1.5', unit: 'taza/s' },
  ])
  assert.deepEqual(r.steps, ['Triturar los bananos.', 'Mezclar con la harina.', 'Hornear 40 minutos.'])

  const withHeading = parseRecipeText('Arroz\nIngredientes\n1 taza de arroz\nPasos:\n10-12 minutos de cocción a fuego bajo.\n2. Reposar.')
  assert.deepEqual(withHeading.steps, ['10-12 minutos de cocción a fuego bajo.', 'Reposar.'])
})

test('parseIngredientLine', () => {
  assert.deepEqual(parseIngredientLine('- 200 g de harina'), { name: 'harina', quantity: '200', unit: 'g' })
  assert.deepEqual(parseIngredientLine('1 1/2 tazas de leche'), { name: 'leche', quantity: '1 1/2', unit: 'taza/s' })
  assert.deepEqual(parseIngredientLine('• 2 huevos'), { name: 'huevos', quantity: '2', unit: '' })
  assert.deepEqual(parseIngredientLine('3 dientes de ajo'), { name: 'dientes de ajo', quantity: '3', unit: '' })
  assert.deepEqual(parseIngredientLine('1/2 kg carne molida'), { name: 'carne molida', quantity: '1/2', unit: 'kg' })
  assert.deepEqual(parseIngredientLine('2 cucharadas de aceite'), { name: 'aceite', quantity: '2', unit: 'cda' })
  assert.deepEqual(parseIngredientLine('Sal y pimienta al gusto'), { name: 'Sal y pimienta al gusto', quantity: '', unit: '' })
  assert.equal(parseIngredientLine('   '), null)
})

const FULL = {
  title: 'Pasta al pesto', servings: 4, prepTime: 20, difficulty: 1, estimatedCalories: 620,
  tags: ['vegetariano', 'rápido'],
  ingredients: [
    { name: 'pasta', quantity: '400', unit: 'g' },
    { name: 'albahaca', quantity: '2', unit: 'taza/s' },
    { name: 'sal', quantity: '', unit: '' },
  ],
  steps: ['Hervir la pasta 10 minutos.', 'Licuar la albahaca con aceite.', 'Mezclar y servir.'],
  adjustmentNotes: 'Le puse menos sal', source: 'Abuela',
}

test('a shared recipe can be imported back unchanged', () => {
  const back = parseRecipeText(formatRecipeText(FULL))
  assert.equal(back.title, FULL.title)
  assert.equal(back.servings, 4)
  assert.equal(back.prepTime, 20)
  assert.equal(back.difficulty, 1)
  assert.equal(back.estimatedCalories, 620)
  assert.deepEqual(back.tags, FULL.tags)
  assert.deepEqual(back.ingredients, FULL.ingredients)
  assert.deepEqual(back.steps, FULL.steps)
  assert.equal(back.adjustmentNotes, FULL.adjustmentNotes)
  assert.equal(back.source, FULL.source)
})

test('parseRecipeText reads a recipe pasted from a chat', () => {
  const pasted = `
    *Arepas de queso*

    INGREDIENTES
    2 tazas de harina de maíz precocida
    1 1/2 tazas de agua tibia
    200 gr queso rallado
    Sal al gusto

    PREPARACIÓN:
    1) Mezclar la harina con el agua y la sal.
    2) Agregar el queso y amasar.
    3) Asar 5 minutos por cada lado.
  `
  const r = parseRecipeText(pasted)
  assert.equal(r.title, 'Arepas de queso')
  assert.deepEqual(r.ingredients, [
    { name: 'harina de maíz precocida', quantity: '2', unit: 'taza/s' },
    { name: 'agua tibia', quantity: '1 1/2', unit: 'taza/s' },
    { name: 'queso rallado', quantity: '200', unit: 'g' },
    { name: 'Sal al gusto', quantity: '', unit: '' },
  ])
  assert.deepEqual(r.steps, [
    'Mezclar la harina con el agua y la sal.',
    'Agregar el queso y amasar.',
    'Asar 5 minutos por cada lado.',
  ])
})

test('parseRecipeText guesses when there are no headings', () => {
  const r = parseRecipeText('Limonada\n- 3 limones\n- 1 L de agua\n1. Exprimir los limones.\n2. Mezclar con el agua.')
  assert.equal(r.title, 'Limonada')
  assert.deepEqual(r.ingredients.map(i => i.name), ['limones', 'agua'])
  assert.deepEqual(r.steps, ['Exprimir los limones.', 'Mezclar con el agua.'])
})

test('parseRecipeText returns null for empty text', () => {
  assert.equal(parseRecipeText(''), null)
  assert.equal(parseRecipeText('   \n  \n'), null)
  assert.equal(parseRecipeText(null), null)
})

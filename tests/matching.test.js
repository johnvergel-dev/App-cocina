import { test } from 'node:test'
import assert from 'node:assert/strict'
import { normalize, stem, tokens, nameKey, sameName, matchesIngredient, searchMatch } from '../src/lib/matching.js'

test('normalize strips accents, case and punctuation', () => {
  assert.equal(normalize('  Limón,  AZÚCAR! '), 'limon azucar')
  assert.equal(normalize('Piña'), 'pina')
  assert.equal(normalize(null), '')
})

test('stem maps singular and plural to the same form', () => {
  const pairs = [
    ['tomate', 'tomates'], ['limon', 'limones'], ['nuez', 'nueces'], ['huevo', 'huevos'],
    ['papa', 'papas'], ['pan', 'panes'], ['sal', 'sales'], ['aceite', 'aceites'],
    ['arroz', 'arroces'], ['frijol', 'frijoles'], ['aji', 'ajies'], ['leche', 'leches'],
  ]
  for (const [s, p] of pairs) assert.equal(stem(s), stem(p), `${s} / ${p}`)
  assert.notEqual(stem('sal'), stem('salsa'))
})

test('tokens drop filler and "a piece of" words', () => {
  assert.deepEqual(tokens('Dientes de ajo'), ['ajo'])
  assert.deepEqual(tokens('pechuga de pollo'), ['pollo'])
  assert.deepEqual(tokens('Jugo de limón'), ['limon'])
  assert.deepEqual(tokens('Harina 000'), ['harina'])
  assert.deepEqual(tokens('caldo de pollo'), ['caldo', 'pollo'])
  // A name made only of filler words still identifies itself.
  assert.deepEqual(tokens('Jugo'), ['jugo'])
})

test('sameName ignores accents, plurals and word order', () => {
  assert.ok(sameName('Tomates cherry', 'tomate cherry'))
  assert.ok(sameName('Limón', 'limones'))
  assert.ok(sameName('Azúcar', 'azucar'))
  assert.ok(!sameName('Leche', 'Leche de coco'))
  assert.ok(!sameName('', ''))
  assert.equal(nameKey('Cherry tomates'), nameKey('tomate cherry'))
})

test('identity is strict: covering an ingredient is not being the same product', () => {
  // The pantry's Pollo covers "pechuga de pollo" in a recipe…
  assert.ok(matchesIngredient('pechuga de pollo', 'Pollo'))
  // …but they are different things to buy, store and count.
  assert.ok(!sameName('Pollo', 'Pechuga de pollo'))
  assert.ok(!sameName('Limón', 'Jugo de limón'))
  assert.ok(!sameName('Naranja', 'Jugo de naranja'))
  assert.ok(!sameName('Atún', 'Atún en lata'))
  assert.ok(!sameName('Aguacate', 'Palta'), 'regional synonyms are not folded for identity')
  assert.ok(!sameName('Harina 000', 'Harina 0000'), 'numbers tell variants apart')
  // Filler words and order still do not matter.
  assert.ok(sameName('Jugo de naranja', 'jugo naranja'))
  assert.ok(sameName('Pasta de tomate', 'pasta tomates'))
})

test('names with nothing comparable are only equal to themselves', () => {
  assert.ok(sameName('🍕', '🍕'))
  assert.ok(!sameName('🍕', '🍔'))
  assert.notEqual(nameKey('🍕'), nameKey('🍔'))
  assert.ok(!sameName('', '   '))
})

test('matchesIngredient: the cases plain substring matching got wrong', () => {
  // false positives of the old `a.includes(b) || b.includes(a)`
  assert.ok(!matchesIngredient('sal', 'Salsa de soya'))
  assert.ok(!matchesIngredient('leche', 'Dulce de leche'))
  assert.ok(!matchesIngredient('pollo', 'Caldo de pollo'))
  assert.ok(!matchesIngredient('tomate', 'Pasta de tomate'))
  assert.ok(!matchesIngredient('ajo', 'Ajonjolí'))
  assert.ok(!matchesIngredient('pan', 'Panela'))
  // false negatives of the old matcher
  assert.ok(matchesIngredient('limon', 'Limón'))
  assert.ok(matchesIngredient('azucar', 'Azúcar'))
  assert.ok(matchesIngredient('dientes de ajo', 'Ajo'))
  assert.ok(matchesIngredient('pechuga de pollo', 'Pollo'))
  assert.ok(matchesIngredient('jugo de limón', 'Limones'))
})

test('matchesIngredient: generic and specific names', () => {
  assert.ok(matchesIngredient('leche', 'Leche deslactosada'))
  assert.ok(matchesIngredient('aceite de oliva', 'Aceite'))
  assert.ok(matchesIngredient('harina', 'Harina 000'))
  assert.ok(matchesIngredient('huevo', 'Huevos'))
  assert.ok(matchesIngredient('queso parmesano', 'Queso'))
  assert.ok(matchesIngredient('tomates', 'Tomate chonto'))
  assert.ok(!matchesIngredient('aceite de oliva', 'Aceite de girasol'))
  assert.ok(!matchesIngredient('queso crema', 'Crema de leche'))
  assert.ok(!matchesIngredient('', 'Leche'))
  assert.ok(!matchesIngredient('leche', ''))
})

test('matchesIngredient: brand-first product names', () => {
  assert.ok(matchesIngredient('leche deslactosada', 'Alpina leche deslactosada'))
  // one generic word is not enough when the product leads with something else
  assert.ok(!matchesIngredient('leche', 'Arequipe de leche'))
})

test('matchesIngredient: regional synonyms', () => {
  assert.ok(matchesIngredient('palta', 'Aguacate'))
  assert.ok(matchesIngredient('fríjoles', 'Porotos'))
  assert.ok(matchesIngredient('carne picada', 'Carne molida'))
  assert.ok(matchesIngredient('yogurt', 'Yogur griego'))
  assert.ok(matchesIngredient('patatas', 'Papa'))
  assert.ok(matchesIngredient('frutillas', 'Fresas'))
})

test('searchMatch is accent-insensitive and matches everything on an empty query', () => {
  assert.ok(searchMatch('Arroz con Pollo', 'pollo'))
  assert.ok(searchMatch('Limón', 'limon'))
  assert.ok(searchMatch('limon', 'LIMÓN'))
  assert.ok(searchMatch('cualquier cosa', '  '))
  assert.ok(!searchMatch('Arroz', 'pasta'))
})

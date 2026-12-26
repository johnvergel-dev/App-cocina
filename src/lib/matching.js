/**
 * Name matching between recipe ingredients, pantry products and shopping items.
 *
 * Plain substring matching is not good enough: "sal" matched "salsa de soja",
 * "limón" never matched "limon", and "leche" matched "dulce de leche". Names are
 * instead reduced to accent-free, singular, synonym-folded tokens and compared
 * on their head noun.
 */

/** Lowercase, strip accents and punctuation. */
export function normalize(s) {
  return String(s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Light Spanish plural stem: tomates→tomat, tomate→tomat, limones→limon, nueces→nuez. */
export function stem(t) {
  if (t.length > 4 && t.endsWith('ces')) return t.slice(0, -3) + 'z'
  if (t.length > 4 && t.endsWith('es')) t = t.slice(0, -2)
  else if (t.length > 3 && t.endsWith('s')) t = t.slice(0, -1)
  if (t.length > 3 && t.endsWith('e')) t = t.slice(0, -1)
  return t
}

const withStems = (words) => new Set(words.flatMap(w => [w, stem(w)]))

// Articles and prepositions: never part of what a thing is.
const FILLER = withStems([
  'de', 'del', 'la', 'las', 'el', 'los', 'y', 'e', 'o', 'u', 'con', 'sin', 'en', 'para',
  'por', 'a', 'al', 'un', 'uno', 'una', 'tipo', 'estilo', 'bien', 'muy', 'mas',
])

// "A piece of" and descriptive words. They matter for IDENTITY ("Pechuga de pollo"
// is not the product "Pollo", "Jugo de limón" is not "Limón") but not for whether
// the pantry COVERS an ingredient (having pollo covers "pechuga de pollo").
const PART = withStems([
  'diente', 'hoja', 'rama', 'ramita', 'ramito', 'jugo', 'zumo', 'ralladura', 'cascara',
  'pechuga', 'muslo', 'filete', 'yema', 'clara', 'trozo', 'rodaja', 'tajada', 'lata', 'taza',
  'cucharada', 'cucharadita', 'pizca', 'punado', 'manojo', 'atado', 'paquete', 'sobre',
  'pieza', 'unidad', 'feta', 'loncha', 'gota', 'chorrito', 'chorro', 'bolsa', 'frasco',
  'fresco', 'fresca', 'grande', 'pequeno', 'pequena', 'mediano', 'mediana', 'maduro', 'madura',
])
const dropped = (set, w) => set.has(w) || set.has(stem(w))

// Regional names for the same thing. The first word of each group is the canonical one.
const SYNONYM_GROUPS = [
  ['aguacate', 'palta'],
  ['papa', 'patata'],
  ['frijol', 'frejol', 'poroto', 'alubia', 'judia', 'habichuela'],
  ['arveja', 'guisante', 'chicharo'],
  ['fresa', 'frutilla'],
  ['pina', 'anana'],
  ['banano', 'banana', 'guineo'],
  ['durazno', 'melocoton'],
  ['ahuyama', 'auyama', 'zapallo', 'calabaza'],
  ['calabacin', 'zucchini', 'zapallito'],
  ['albaricoque', 'damasco'],
  ['batata', 'camote', 'boniato'],
  ['remolacha', 'betabel', 'betarraga'],
  ['toronja', 'pomelo'],
  ['mani', 'cacahuate', 'cacahuete'],
  ['tocineta', 'tocino', 'panceta', 'bacon', 'beicon'],
  ['requeson', 'ricota', 'ricotta'],
  ['mazorca', 'choclo', 'elote'],
  ['cilantro', 'culantro', 'coriandro'],
  ['cerdo', 'chancho', 'puerco', 'marrano'],
  ['soya', 'soja'],
  ['yogur', 'yogurt', 'yoghurt'],
  ['brocoli', 'brecol'],
  ['mayonesa', 'mahonesa'],
  ['molida', 'molido', 'picada', 'picado'],   // carne molida / carne picada
  ['tomate', 'jitomate'],
  ['alcachofa', 'alcaucil'],
  ['espagueti', 'spaghetti', 'espaguetti'],
]
const CANON = new Map()
for (const group of SYNONYM_GROUPS) {
  const canonical = stem(group[0])
  for (const w of group) CANON.set(stem(w), canonical)
}

/**
 * What an ingredient or product is "made of", for COVERAGE (`matchesIngredient`):
 * filler, piece-of words and bare numbers dropped, stemmed, regional synonyms folded.
 * Deliberately loose — never use it to decide that two records are the same thing.
 */
export function tokens(name) {
  const words = normalize(name).split(' ').filter(w => w && !/^\d+$/.test(w))
  const fold = (w) => { const s = stem(w); return CANON.get(s) || s }
  const kept = words.filter(w => !dropped(FILLER, w) && !dropped(PART, w))
  // A name made only of such words ("Jugo") still has to identify itself.
  return (kept.length ? kept : words).map(fold)
}

/**
 * IDENTITY key: two names with the same key are the same thing. Ignores case,
 * accents, plurals, filler words and word order — and nothing else: every other
 * word counts, numbers included ("Harina 000" ≠ "Harina 0000"), and synonyms are
 * not folded. Used to de-duplicate and to link records, where a false match
 * silently merges or renames something.
 */
export function nameKey(name) {
  const words = normalize(name).split(' ').filter(w => w && !dropped(FILLER, w)).map(stem)
  if (words.length) return [...new Set(words)].sort().join(' ')
  // Nothing left to compare (only filler, or only emoji/punctuation): the text itself is the key.
  return `=${String(name ?? '').trim().toLowerCase()}`
}

/** True when both names identify the same thing (ignoring accents, plurals, filler, order). */
export function sameName(a, b) {
  const ka = nameKey(a)
  return ka !== '=' && ka === nameKey(b)
}

/**
 * Does having `productName` in the pantry cover `ingredientName` in a recipe?
 *
 * One name must be a more specific version of the other, and they must share the
 * head noun ("leche" ↔ "Leche descremada", "aceite de oliva" ↔ "Aceite") so that
 * "pollo" does not satisfy "caldo de pollo". A multi-word name fully contained in
 * the other also counts, which covers brand-first names ("Alpina leche entera").
 */
export function matchesIngredient(ingredientName, productName) {
  const a = tokens(ingredientName)
  const b = tokens(productName)
  if (!a.length || !b.length) return false
  const [small, big] = a.length <= b.length ? [a, b] : [b, a]
  const bigSet = new Set(big)
  if (!small.every(t => bigSet.has(t))) return false
  return small[0] === big[0] || small.length >= 2
}

/** Accent-insensitive "contains" for search boxes. */
export function searchMatch(haystack, query) {
  const q = normalize(query)
  return !q || normalize(haystack).includes(q)
}

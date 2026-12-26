import { db } from '../db/index'
import { STARTER_RECIPES, STARTER_SOURCE } from '../data/starterRecipes'
import { normalize } from '../lib/matching'
import { nowHHMM, todayISO } from '../lib/dates'

/** Adds the starter recipes the profile doesn't have yet. Returns how many were added. */
export async function addStarterRecipes(profileId) {
  const existing = new Set(
    (await db.recipes.where('profileId').equals(profileId).toArray()).map(r => normalize(r.title))
  )
  const rows = STARTER_RECIPES
    .filter(r => !existing.has(normalize(r.title)))
    .map(r => ({
      profileId,
      status: 'por probar', rating: 0, photo: null,
      adjustmentNotes: null, timesCooked: 0, lastCooked: null,
      ...r,
      source: STARTER_SOURCE,
    }))
  if (rows.length) await db.recipes.bulkAdd(rows)
  return rows.length
}

/**
 * Logs a meal for right now.
 * @returns {Promise<number>} id of the new meal
 */
export function logMealNow({ profileId, description, calories, recipeId = null }) {
  return db.meals.add({
    profileId,
    date: todayISO(),
    time: nowHHMM(),
    description,
    calories: Math.round(Number(calories) || 0),
    recipeId,
  })
}

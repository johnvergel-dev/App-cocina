/**
 * Nutrition maths — pure functions over meal records ({ date, time, description, calories }).
 */
import { addDays, lastDays, todayISO } from './dates.js'
import { normalize } from './matching.js'

/** A day counts as "on goal" within ±10 % of the target. */
export const GOAL_BAND = 0.10

/** Map of ISO day → total kcal. */
export function totalsByDay(meals) {
  const map = new Map()
  for (const m of meals) {
    if (!m?.date) continue
    map.set(m.date, (map.get(m.date) || 0) + (Number(m.calories) || 0))
  }
  return map
}

/** 'none' (nothing logged) · 'under' · 'met' · 'over'. */
export function goalState(kcal, goal) {
  if (!kcal) return 'none'
  if (!goal) return 'under'
  if (kcal < goal * (1 - GOAL_BAND)) return 'under'
  if (kcal > goal * (1 + GOAL_BAND)) return 'over'
  return 'met'
}

/** One entry per day for the last `days` days, oldest first. */
export function dailySeries(meals, days, goal, today = todayISO()) {
  const totals = totalsByDay(meals)
  return lastDays(days, today).map(date => {
    const kcal = totals.get(date) || 0
    return { date, kcal, state: goalState(kcal, goal) }
  })
}

/** Summary of a daily series. Averages only count days that have something logged. */
export function summarize(series) {
  const logged = series.filter(d => d.kcal > 0)
  const total = logged.reduce((s, d) => s + d.kcal, 0)
  return {
    daysLogged: logged.length,
    average: logged.length ? Math.round(total / logged.length) : 0,
    daysOnGoal: logged.filter(d => d.state === 'met').length,
    best: logged.reduce((b, d) => (!b || d.kcal > b.kcal ? d : b), null),
  }
}

/**
 * Consecutive days with at least one meal logged, ending today — or yesterday,
 * so the streak isn't shown as broken before today's first meal.
 */
export function loggingStreak(meals, today = todayISO()) {
  const days = new Set(meals.map(m => m.date))
  let cursor = days.has(today) ? today : addDays(today, -1)
  let n = 0
  while (days.has(cursor)) { n++; cursor = addDays(cursor, -1) }
  return n
}

/**
 * Meals logged most often recently, for one-tap re-logging.
 * @returns {{ description: string, calories: number, count: number }[]}
 */
export function frequentMeals(meals, { limit = 6, sinceDays = 60, today = todayISO() } = {}) {
  const since = addDays(today, -sinceDays)
  const byKey = new Map()
  for (const m of meals) {
    if (!m?.description || !m.calories || m.date < since) continue
    const key = normalize(m.description)
    const stamp = `${m.date} ${m.time || ''}`
    const e = byKey.get(key)
    if (!e) byKey.set(key, { description: m.description, calories: m.calories, count: 1, stamp, recipeId: m.recipeId ?? null })
    else {
      e.count++
      if (stamp > e.stamp) { e.stamp = stamp; e.calories = m.calories; e.description = m.description; e.recipeId = m.recipeId ?? e.recipeId }
    }
  }
  return [...byKey.values()]
    .filter(e => e.count >= 2)
    .sort((a, b) => b.count - a.count || (a.stamp < b.stamp ? 1 : -1))
    .slice(0, limit)
    .map(({ description, calories, count, recipeId }) => ({ description, calories, count, recipeId }))
}

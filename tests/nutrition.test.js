import { test } from 'node:test'
import assert from 'node:assert/strict'
import { totalsByDay, goalState, dailySeries, summarize, loggingStreak, frequentMeals } from '../src/lib/nutrition.js'

const meal = (date, calories, description = 'Almuerzo', time = '13:00') => ({ date, time, description, calories })
const TODAY = '2026-11-13'

test('totalsByDay adds up each day', () => {
  const t = totalsByDay([meal('2026-11-13', 500), meal('2026-11-13', 700), meal('2026-11-12', 300), { date: '2026-11-12' }])
  assert.equal(t.get('2026-11-13'), 1200)
  assert.equal(t.get('2026-11-12'), 300)
})

test('goalState: on goal means within ±10 %', () => {
  assert.equal(goalState(0, 2000), 'none')
  assert.equal(goalState(1500, 2000), 'under')
  assert.equal(goalState(1800, 2000), 'met')
  assert.equal(goalState(2000, 2000), 'met')
  assert.equal(goalState(2200, 2000), 'met')
  assert.equal(goalState(2201, 2000), 'over')
})

test('dailySeries always returns one entry per day, oldest first', () => {
  const s = dailySeries([meal('2026-11-13', 1900), meal('2026-11-11', 2600)], 7, 2000, TODAY)
  assert.equal(s.length, 7)
  assert.equal(s[0].date, '2026-11-07')
  assert.deepEqual(s.at(-1), { date: TODAY, kcal: 1900, state: 'met' })
  assert.equal(s[4].state, 'over')
  assert.equal(s[5].state, 'none')
})

test('summarize: 20 days at 1900 kcal average 1900 per day, not a weekly sum', () => {
  // v1.1 showed "9650 kcal/día" here because the monthly view averaged weekly totals.
  const meals = Array.from({ length: 20 }, (_, i) => meal(`2026-10-${String(i + 10).padStart(2, '0')}`, 1900))
  const sum = summarize(dailySeries(meals, 30, 2000, '2026-10-31'))
  assert.equal(sum.average, 1900)
  assert.equal(sum.daysLogged, 20)
  assert.equal(sum.daysOnGoal, 20)
})

test('summarize ignores days with nothing logged', () => {
  const sum = summarize(dailySeries([meal(TODAY, 2000), meal('2026-11-12', 1000)], 7, 2000, TODAY))
  assert.equal(sum.average, 1500)
  assert.equal(sum.daysLogged, 2)
  assert.equal(sum.daysOnGoal, 1)
  assert.equal(sum.best.kcal, 2000)
  assert.deepEqual(summarize(dailySeries([], 7, 2000, TODAY)), { daysLogged: 0, average: 0, daysOnGoal: 0, best: null })
})

test('loggingStreak counts back from today, or from yesterday before the first meal', () => {
  const days = (...d) => d.map(x => meal(x, 100))
  assert.equal(loggingStreak(days('2026-11-13', '2026-11-12', '2026-11-11'), TODAY), 3)
  assert.equal(loggingStreak(days('2026-11-12', '2026-11-11'), TODAY), 2)
  assert.equal(loggingStreak(days('2026-11-13', '2026-11-11'), TODAY), 1)
  assert.equal(loggingStreak(days('2026-11-10'), TODAY), 0)
  assert.equal(loggingStreak([], TODAY), 0)
})

test('frequentMeals: repeated meals, most frequent first, latest calories', () => {
  const list = frequentMeals([
    meal('2026-11-10', 300, 'Avena con banano', '07:00'),
    meal('2026-11-11', 300, 'avena con banano', '07:00'),
    meal('2026-11-12', 320, 'Avena con Banano', '07:10'),
    meal('2026-11-11', 600, 'Arroz con pollo'),
    meal('2026-11-12', 650, 'Arroz con pollo'),
    meal('2026-11-12', 900, 'Hamburguesa'),               // only once
    meal('2026-08-01', 500, 'Sancocho'), meal('2026-08-02', 500, 'Sancocho'), // too old
  ], { today: TODAY })
  assert.deepEqual(list.map(m => [m.description, m.calories, m.count]), [
    ['Avena con Banano', 320, 3],
    ['Arroz con pollo', 650, 2],
  ])
})

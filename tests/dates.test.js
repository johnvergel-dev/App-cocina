import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  toISODate, parseISODate, isISODate, addDays, diffDays, startOfWeek, weekDays,
  lastDays, relativeDay, nowHHMM, fixLegacyMealDate, fixLegacyPlan, formatDate,
} from '../src/lib/dates.js'

test('fixLegacyPlan moves plans keyed in UTC east of Greenwich to their local days', () => {
  // Madrid, v1.1: the week of Monday 9 Nov was stored as "2026-11-08", and so was every slot.
  const plan = {
    id: 4, profileId: 1, week: '2026-11-08',
    assignments: { '2026-11-12-almuerzo': 'Paella', '2026-11-08-cena': { title: 'Sopa', recipeId: 3 } },
  }
  assert.deepEqual(fixLegacyPlan(plan, -60), {
    id: 4, profileId: 1, week: '2026-11-09',
    assignments: { '2026-11-13-almuerzo': 'Paella', '2026-11-09-cena': { title: 'Sopa', recipeId: 3 } },
  })
  // West of Greenwich and at UTC the keys were already local days: nothing to do.
  assert.equal(fixLegacyPlan(plan, 300), null)
  assert.equal(fixLegacyPlan(plan, 0), null)
  // Month boundary, and junk that must be left alone.
  assert.equal(fixLegacyPlan({ week: '2026-11-30', assignments: {} }, -120).week, '2026-12-01')
  assert.equal(fixLegacyPlan(null, -60), null)
  assert.equal(fixLegacyPlan({ week: 'x', assignments: { nota: 'hola' } }, -60), null)
})

test('toISODate uses the local calendar day, even late at night', () => {
  // 23:30 local is already "tomorrow" in UTC for anyone west of Greenwich;
  // the stored day must still be the local one.
  assert.equal(toISODate(new Date(2026, 10, 13, 23, 30)), '2026-11-13')
  assert.equal(toISODate(new Date(2026, 10, 13, 0, 5)), '2026-11-13')
  assert.equal(toISODate(new Date(2026, 0, 1)), '2026-01-01')
})

test('parseISODate reads the day as local midnight (round-trips)', () => {
  const d = parseISODate('2026-11-18')
  assert.equal(d.getFullYear(), 2026)
  assert.equal(d.getMonth(), 10)
  assert.equal(d.getDate(), 18)
  assert.equal(d.getHours(), 0)
  assert.equal(toISODate(d), '2026-11-18')
})

test('parseISODate rejects junk and impossible days', () => {
  for (const bad of ['', 'hola', '2026-13-01', '2026-02-31', '18/11/2026', null, undefined, 20261118]) {
    assert.equal(parseISODate(bad), null, String(bad))
  }
  assert.equal(isISODate('2028-02-29'), true)   // leap year
  assert.equal(isISODate('2026-02-29'), false)
})

test('formatDate shows the same day that was stored', () => {
  assert.match(formatDate('2026-11-18'), /^18\b/)
  assert.equal(formatDate('nope'), '')
})

test('addDays crosses months and years', () => {
  assert.equal(addDays('2026-11-30', 1), '2026-12-01')
  assert.equal(addDays('2026-01-01', -1), '2025-12-31')
  assert.equal(addDays('2026-03-01', -1), '2026-02-28')
  assert.equal(addDays('2026-11-13', 0), '2026-11-13')
})

test('diffDays counts whole calendar days', () => {
  assert.equal(diffDays('2026-11-18', '2026-11-13'), 5)
  assert.equal(diffDays('2026-11-13', '2026-11-18'), -5)
  assert.equal(diffDays('2026-11-13', '2026-11-13'), 0)
  assert.equal(diffDays('2027-01-01', '2026-12-31'), 1)
  assert.ok(Number.isNaN(diffDays('x', '2026-11-13')))
})

test('weeks start on Monday', () => {
  assert.equal(startOfWeek('2026-11-13'), '2026-11-09') // Friday
  assert.equal(startOfWeek('2026-11-09'), '2026-11-09') // Monday
  assert.equal(startOfWeek('2026-11-15'), '2026-11-09') // Sunday
  assert.deepEqual(weekDays('2026-11-13'), [
    '2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13', '2026-11-14', '2026-11-15',
  ])
})

test('lastDays ends on the given day, oldest first', () => {
  assert.deepEqual(lastDays(3, '2026-11-01'), ['2026-10-30', '2026-10-31', '2026-11-01'])
  assert.equal(lastDays(30, '2026-11-13').length, 30)
})

test('relativeDay', () => {
  const today = '2026-11-13'
  assert.equal(relativeDay('2026-11-13', today), 'hoy')
  assert.equal(relativeDay('2026-11-14', today), 'mañana')
  assert.equal(relativeDay('2026-11-12', today), 'ayer')
  assert.equal(relativeDay('2026-11-16', today), 'en 3 días')
  assert.equal(relativeDay('2026-11-10', today), 'hace 3 días')
})

test('nowHHMM pads', () => {
  assert.equal(nowHHMM(new Date(2026, 0, 1, 7, 5)), '07:05')
})

test('fixLegacyMealDate repairs days stored in UTC by v1.1', () => {
  const BOGOTA = 300 // UTC−5
  // Dinner at 20:30 in Bogotá was stored as the next (UTC) day.
  assert.equal(fixLegacyMealDate({ date: '2026-11-14', time: '20:30' }, BOGOTA), '2026-11-13')
  assert.equal(fixLegacyMealDate({ date: '2026-11-14', time: '19:00' }, BOGOTA), '2026-11-13')
  // Before 19:00 the UTC day and the local day agree.
  assert.equal(fixLegacyMealDate({ date: '2026-11-13', time: '18:59' }, BOGOTA), null)
  assert.equal(fixLegacyMealDate({ date: '2026-11-13', time: '08:00' }, BOGOTA), null)
  // East of UTC (Madrid, UTC+1) the stored day lagged just after midnight.
  assert.equal(fixLegacyMealDate({ date: '2026-11-12', time: '00:30' }, -60), '2026-11-13')
  assert.equal(fixLegacyMealDate({ date: '2026-11-13', time: '01:00' }, -60), null)
  // UTC itself never needs fixing; broken records are left alone.
  assert.equal(fixLegacyMealDate({ date: '2026-11-13', time: '23:59' }, 0), null)
  assert.equal(fixLegacyMealDate({ date: 'x', time: '20:00' }, BOGOTA), null)
  assert.equal(fixLegacyMealDate({ date: '2026-11-13' }, BOGOTA), null)
})

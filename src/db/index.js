import Dexie from 'dexie'
import { fixLegacyMealDate, fixLegacyPlan } from '../lib/dates'

export const db = new Dexie('MiCocinaDB')

db.version(1).stores({
  profiles:      '++id, name',
  products:      '++id, profileId, name, barcode, status, expiryDate',
  shoppingItems: '++id, profileId, name, bought',
  recipes:       '++id, profileId, title, status, rating',
  meals:         '++id, profileId, date',
  mealPlans:     '++id, profileId, week',
})

db.version(2).stores({
  shoppingItems: '++id, profileId, name, bought, productId',
})

// v3 — compound indexes for the per-day / per-week lookups, and a one-time repair
// of the dates written by versions ≤ 1.1, which stored UTC days:
//  · meals logged in the evening (west of Greenwich) landed on the following day;
//  · weekly plans east of Greenwich were keyed one day early.
// (A v1.1 backup restored later gets the same repair — see lib/backup.js.)
db.version(3).stores({
  meals:     '++id, profileId, date, [profileId+date]',
  mealPlans: '++id, profileId, week, [profileId+week]',
}).upgrade(async tx => {
  await tx.table('meals').toCollection().modify(meal => {
    const fixed = fixLegacyMealDate(meal)
    if (fixed) meal.date = fixed
  })
  await tx.table('mealPlans').toCollection().modify(plan => {
    const fixed = fixLegacyPlan(plan)
    if (fixed) { plan.week = fixed.week; plan.assignments = fixed.assignments }
  })
})

/**
 * Everything written to the database is first reduced to plain JSON.
 *
 * Vue wraps objects held in refs in Proxies, and IndexedDB refuses to store a
 * Proxy (DataCloneError). In v1.1 that made any recipe WITH ingredients
 * impossible to save: the ingredient rows came straight from a reactive array.
 * Doing it here, once, means no screen can reintroduce that bug. Records only
 * hold JSON-safe values (strings, numbers, booleans, null, arrays, objects).
 */
const plain = (value) => (value !== null && typeof value === 'object' ? JSON.parse(JSON.stringify(value)) : value)

db.use({
  stack: 'dbcore',
  name: 'plainValues',
  create(core) {
    return {
      ...core,
      table(name) {
        const table = core.table(name)
        return {
          ...table,
          mutate(req) {
            if ((req.type === 'add' || req.type === 'put') && req.values) {
              req = { ...req, values: req.values.map(plain) }
            }
            return table.mutate(req)
          },
        }
      },
    }
  },
})

export default db

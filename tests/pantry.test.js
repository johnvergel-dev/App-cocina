import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  packStatus, normThreshold, openOne, finishOpen, setSealed, consumeOne, markFinished,
  restock, expiryInfo, expiringProducts, stockLabel, sortProducts, reminderDates, needsAttention,
} from '../src/lib/pantry.js'

const pack = (o = {}) => ({ name: 'Leche', presentationType: 'paquete', sealedUnits: 3, acabandoThreshold: 1, openUnit: null, status: 'disponible', ...o })
const loose = (o = {}) => ({ name: 'Harina', presentationType: 'suelto', status: 'disponible', ...o })
const TODAY = '2026-11-13'

test('normThreshold: empty means 1, a typed number wins', () => {
  assert.equal(normThreshold(''), 1)
  assert.equal(normThreshold(null), 1)
  assert.equal(normThreshold(undefined), 1)
  assert.equal(normThreshold('abc'), 1)
  assert.equal(normThreshold(0), 0)
  assert.equal(normThreshold('3'), 3)
})

test('packStatus derives the status from the counts', () => {
  assert.equal(packStatus(pack({ sealedUnits: 3 })), 'disponible')
  assert.equal(packStatus(pack({ sealedUnits: 1 })), 'acabando')
  assert.equal(packStatus(pack({ sealedUnits: 0, openUnit: { remaining: '', unit: '' } })), 'acabando')
  assert.equal(packStatus(pack({ sealedUnits: 0 })), 'acabado')
  assert.equal(packStatus(pack({ sealedUnits: 0, openUnit: { remaining: 0 } })), 'acabado')
  assert.equal(packStatus(pack({ sealedUnits: 2, acabandoThreshold: 2 })), 'acabando')
  assert.equal(packStatus(pack({ sealedUnits: 1, acabandoThreshold: 0 })), 'disponible')
})

test('"abrir una" moves one sealed unit to the open slot', () => {
  const p = pack({ sealedUnits: 2 })
  const patch = openOne(p)
  assert.equal(patch.sealedUnits, 1)
  assert.ok(patch.openUnit)
  assert.equal(patch.status, 'acabando')
  assert.equal(openOne(pack({ sealedUnits: 0 })), null)
  assert.equal(openOne(loose()), null)
})

test('finishing the open unit ends the product only when nothing sealed is left', () => {
  const open = { remaining: '', unit: 'ml', consumeByDate: '' }
  assert.equal(finishOpen(pack({ sealedUnits: 2, openUnit: open })).status, 'disponible')
  assert.equal(finishOpen(pack({ sealedUnits: 0, openUnit: open })).status, 'acabado')
  assert.equal(finishOpen(pack({ openUnit: null })), null)
})

test('the plan\'s full cycle: 6 sealed → open → finish … → se acabó', () => {
  let p = pack({ sealedUnits: 2, acabandoThreshold: 1 })
  p = { ...p, ...openOne(p) }      // 1 sealed + 1 open
  assert.equal(stockLabel(p), '1 sellada · 1 abierta')
  p = { ...p, ...finishOpen(p) }   // 1 sealed
  p = { ...p, ...openOne(p) }      // 0 sealed + 1 open
  assert.equal(p.status, 'acabando')
  p = { ...p, ...finishOpen(p) }   // nothing
  assert.equal(p.status, 'acabado')
  assert.equal(stockLabel(p), '0 selladas')
})

test('setSealed and consumeOne', () => {
  assert.deepEqual(setSealed(pack(), 5), { sealedUnits: 5, status: 'disponible' })
  assert.equal(setSealed(pack(), -3).sealedUnits, 0)
  assert.equal(consumeOne(pack({ sealedUnits: 2 })).sealedUnits, 1)
  assert.equal(consumeOne(pack({ sealedUnits: 2, openUnit: {} })).openUnit, null)
  assert.equal(consumeOne(pack({ sealedUnits: 0 })), null)
})

test('markFinished empties a pack so counts and status agree', () => {
  assert.deepEqual(markFinished(pack()), { sealedUnits: 0, openUnit: null, status: 'acabado' })
  assert.deepEqual(markFinished(loose()), { status: 'acabado' })
})

test('restock: a finished product forgets its old expiry date', () => {
  const p = loose({ status: 'acabado', expiryDate: '2026-10-01' })
  assert.deepEqual(restock(p, {}), { expiryDate: null, status: 'disponible' })
  assert.equal(restock(p, { expiryDate: '2026-12-24' }).expiryDate, '2026-12-24')
})

test('restock: with stock left, the earliest date is the one to watch', () => {
  const p = loose({ status: 'acabando', expiryDate: '2026-11-20' })
  assert.equal(restock(p, { expiryDate: '2026-12-24' }).expiryDate, '2026-11-20')
  assert.equal(restock(p, { expiryDate: '2026-11-15' }).expiryDate, '2026-11-15')
  assert.equal(restock(p, {}).expiryDate, '2026-11-20')
})

test('restock: packs add units and recompute their status', () => {
  const p = pack({ sealedUnits: 0, status: 'acabado' })
  assert.deepEqual(restock(p, { units: 6 }), { sealedUnits: 6, expiryDate: null, status: 'disponible' })
  assert.equal(restock(p, {}).sealedUnits, 1)
  assert.equal(restock(pack({ sealedUnits: 1 }), { units: 2 }).sealedUnits, 3)
})

test('restock: loose products take the bought quantity', () => {
  assert.deepEqual(
    restock(loose({ status: 'acabado', quantity: 500, unit: 'g' }), { quantity: '1', unit: 'kg' }),
    { quantity: 1, unit: 'kg', expiryDate: null, status: 'disponible' },
  )
})

test('expiryInfo levels and labels', () => {
  const info = (expiryDate, extra) => expiryInfo(loose({ expiryDate, ...extra }), TODAY)
  assert.equal(info('2026-11-10').level, 'expired')
  assert.equal(info('2026-11-10').label, 'Venció hace 3 días')
  assert.equal(info('2026-11-12').label, 'Venció ayer')
  assert.equal(info('2026-11-13').level, 'today')
  assert.equal(info('2026-11-13').label, 'Vence hoy')
  assert.equal(info('2026-11-14').label, 'Vence mañana')
  assert.equal(info('2026-11-16').level, 'soon')
  assert.equal(info('2026-11-17').level, 'ok')
  assert.equal(info('2026-11-18').label, 'Vence en 5 días')
  assert.match(info('2026-12-24').label, /^Vence 24/)
  assert.equal(info(null), null)
  assert.equal(info('2026-11-10', { status: 'acabado' }), null)
})

test('expiryInfo watches the open unit when it is due sooner', () => {
  const p = pack({ expiryDate: '2026-12-20', openUnit: { remaining: '', unit: '', consumeByDate: '2026-11-14' } })
  const info = expiryInfo(p, TODAY)
  assert.equal(info.open, true)
  assert.equal(info.level, 'soon')
  assert.equal(info.label, 'Abierto: consumir mañana')
  assert.ok(needsAttention(p, TODAY))
})

test('expiringProducts lists what needs attention, most urgent first', () => {
  const list = [
    loose({ name: 'Zanahoria', expiryDate: '2026-11-15' }),
    loose({ name: 'Yogur', expiryDate: '2026-11-11' }),
    loose({ name: 'Arroz', expiryDate: '2027-05-01' }),
    loose({ name: 'Café', expiryDate: '2026-11-01', status: 'acabado' }),
    loose({ name: 'Pan' }),
  ]
  assert.deepEqual(expiringProducts(list, TODAY).map(p => p.name), ['Yogur', 'Zanahoria'])
})

test('stockLabel', () => {
  assert.equal(stockLabel(pack({ sealedUnits: 2, openUnit: {} })), '2 selladas · 1 abierta')
  assert.equal(stockLabel(pack({ sealedUnits: 1 })), '1 sellada')
  assert.equal(stockLabel(loose({ quantity: 500, unit: 'g' })), '500 g')
  assert.equal(stockLabel(loose()), '')
})

test('sortProducts: available first, then alphabetical in Spanish', () => {
  const sorted = sortProducts([
    loose({ name: 'Zumo', status: 'disponible' }),
    loose({ name: 'Café', status: 'acabado' }),
    loose({ name: 'Ñame', status: 'disponible' }),
    loose({ name: 'Ajo', status: 'acabando' }),
    loose({ name: 'Arroz', status: 'disponible' }),
  ])
  assert.deepEqual(sorted.map(p => p.name), ['Arroz', 'Ñame', 'Zumo', 'Ajo', 'Café'])
})

test('reminderDates: 3 days before and on the day, at 09:00 local', () => {
  const dates = reminderDates(loose({ expiryDate: '2026-11-18' }))
  assert.equal(dates.length, 2)
  const [soon, day] = dates
  assert.deepEqual([soon.at.getFullYear(), soon.at.getMonth(), soon.at.getDate(), soon.at.getHours()], [2026, 10, 15, 9])
  assert.deepEqual([day.at.getMonth(), day.at.getDate(), day.at.getHours()], [10, 18, 9])
  assert.deepEqual(dates.map(d => d.slot), [0, 1])
})

test('reminderDates: open unit gets its own reminder; finished products get none', () => {
  const p = pack({ expiryDate: '2026-12-20', openUnit: { consumeByDate: '2026-11-16' } })
  assert.deepEqual(reminderDates(p).map(d => d.slot), [0, 1, 2])
  assert.deepEqual(reminderDates(loose({ expiryDate: '2026-11-18', status: 'acabado' })), [])
  assert.deepEqual(reminderDates(loose({ expiryDate: 'garbage' })), [])
  assert.deepEqual(reminderDates(loose()), [])
})

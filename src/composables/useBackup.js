import { db } from '../db/index'
import { APP_TAG, TABLES, countRecords, mergeInto, readEnvelope } from '../lib/backup'
import { toISODate } from '../lib/dates'
import { useSettings } from './useSettings'
import { useShare } from './useShare'

/**
 * Local JSON backup — the only safety net for an app with no cloud and no account.
 * Exports every table into one file (native share sheet on Android, share or
 * download on the web) and restores it later.
 */
const dexieStore = {
  all:    (table)            => db[table].toArray(),
  add:    (table, row)       => db[table].add(row),
  update: (table, id, patch) => db[table].update(id, patch),
}

export function useBackup() {
  const settings = useSettings()
  const { shareFile } = useShare()

  async function buildEnvelope() {
    const data = {}
    for (const t of TABLES) data[t] = await db[t].toArray()
    return { app: APP_TAG, schema: db.verno, exportedAt: new Date().toISOString(), data }
  }

  /** @returns {Promise<{ status: 'shared'|'downloaded'|'cancelled', count: number }>} */
  async function exportAll() {
    const envelope = await buildEnvelope()
    const count = TABLES.reduce((s, t) => s + envelope.data[t].length, 0)
    const status = await shareFile({
      name: `mi-cocina-copia-${toISODate()}.json`,
      text: JSON.stringify(envelope),
      mime: 'application/json',
      title: 'Copia de Mi Cocina',
    })
    if (status !== 'cancelled') settings.lastBackupAt = envelope.exportedAt
    return { status, count }
  }

  /**
   * Reads and validates a backup file without touching the database.
   * @throws {import('../lib/backup').BackupError}
   */
  async function inspect(file) {
    const envelope = readEnvelope(await file.text())
    return { ...envelope, counts: countRecords(envelope.data) }
  }

  /**
   * @param {Record<string, object[]>} data cleaned data from `inspect`
   * @param {'merge'|'replace'} mode
   * @returns {Promise<number>} how many records were written
   */
  async function restore(data, mode) {
    const tables = TABLES.map(t => db[t])
    if (mode === 'replace') {
      await db.transaction('rw', tables, async () => {
        for (const t of TABLES) {
          await db[t].clear()
          if (data[t].length) await db[t].bulkAdd(data[t])
        }
      })
      return TABLES.reduce((s, t) => s + data[t].length, 0)
    }
    const { added } = await db.transaction('rw', tables, () => mergeInto(dexieStore, data))
    return Object.values(added).reduce((s, n) => s + n, 0)
  }

  return { exportAll, inspect, restore }
}

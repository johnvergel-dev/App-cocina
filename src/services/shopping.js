import { db } from '../db/index'
import { sameName } from '../lib/matching'
import { useProfileStore } from '../stores/profileStore'

/**
 * Shopping-list writes shared by every screen that can add to the list
 * (pantry, recipes, planner, home), so they all de-duplicate the same way.
 */

/**
 * Adds an item to the active profile's list — unless an equivalent one is
 * already pending (same product, or the same name ignoring accents/plurals).
 * @returns {Promise<{ item: object, created: boolean }>}
 */
export async function addShoppingItem({ name, detail = null, origin = 'manual', productId = null }, { refresh = true } = {}) {
  const store = useProfileStore()
  const profileId = store.activeProfileId
  const clean = String(name || '').trim()
  if (!profileId || !clean) return { item: null, created: false }

  const pending = await db.shoppingItems.where('profileId').equals(profileId).filter(i => !i.bought).toArray()
  const existing = pending.find(i => (productId && i.productId === productId) || sameName(i.name, clean))
  if (existing) {
    const patch = {}
    if (productId && !existing.productId) patch.productId = productId
    if (detail && !existing.detail) patch.detail = detail
    if (Object.keys(patch).length) await db.shoppingItems.update(existing.id, patch)
    return { item: { ...existing, ...patch }, created: false }
  }

  const item = { profileId, name: clean, detail: detail || null, origin, productId, bought: false, addedAt: Date.now() }
  item.id = await db.shoppingItems.add(item)
  if (refresh) await store.refreshShoppingCount()
  return { item, created: true }
}

/** Adds several items; returns how many were new. */
export async function addShoppingItems(items) {
  let added = 0
  for (const it of items) if ((await addShoppingItem(it, { refresh: false })).created) added++
  await useProfileStore().refreshShoppingCount()
  return added
}

/** Drops the pending items the app itself created for a product (it's back in stock). */
export async function removeAutoItemsFor(productId) {
  const ids = await db.shoppingItems
    .where('productId').equals(productId)
    .filter(i => !i.bought && i.origin === 'product')
    .primaryKeys()
  if (ids.length) await db.shoppingItems.bulkDelete(ids)
  return ids.length
}

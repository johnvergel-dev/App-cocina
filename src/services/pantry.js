import { db } from '../db/index'
import { useNotifications } from '../composables/useNotifications'
import { useProfileStore } from '../stores/profileStore'
import { addShoppingItem, removeAutoItemsFor } from './shopping'

/**
 * Pantry writes. Every change to a product goes through here so the rules that
 * hang off it are applied the same way from any screen:
 *
 *  - becomes "se acabó"        → it is added to the shopping list
 *  - stops being "se acabó"    → the item the app added for it is removed
 *  - renamed                   → its pending shopping items follow the name
 *  - any change                → its expiry reminders are re-scheduled
 */
const notifications = useNotifications()

async function afterChange(prev, next) {
  if (next.status === 'acabado' && prev?.status !== 'acabado') {
    await addShoppingItem({ name: next.name, origin: 'product', productId: next.id }, { refresh: false })
  } else if (prev?.status === 'acabado' && next.status !== 'acabado') {
    await removeAutoItemsFor(next.id)
  }
  if (prev && prev.name !== next.name) {
    await db.shoppingItems.where('productId').equals(next.id).filter(i => !i.bought).modify({ name: next.name })
  }
  await notifications.syncProduct(next)
  await useProfileStore().refreshShoppingCount()
}

/** @returns {Promise<object>} the stored product, with its id */
export async function createProduct(data) {
  const now = Date.now()
  const product = { ...data, createdAt: now, updatedAt: now }
  product.id = await db.products.add(product)
  await afterChange(null, product)
  return product
}

/** @returns {Promise<object>} the product after the patch */
export async function updateProduct(product, patch) {
  const next = { ...product, ...patch, updatedAt: Date.now() }
  await db.products.update(product.id, { ...patch, updatedAt: next.updatedAt })
  await afterChange(product, next)
  return next
}

/**
 * Deletes a product together with its pending shopping items and reminders.
 * @returns {Promise<() => Promise<void>>} a function that puts everything back
 */
export async function removeProduct(product) {
  const items = await db.shoppingItems.where('productId').equals(product.id).toArray()
  await db.transaction('rw', db.products, db.shoppingItems, async () => {
    await db.products.delete(product.id)
    await db.shoppingItems.bulkDelete(items.map(i => i.id))
  })
  await notifications.cancelProduct(product.id)
  await useProfileStore().refreshShoppingCount()

  return async function undo() {
    await db.transaction('rw', db.products, db.shoppingItems, async () => {
      await db.products.put(product)
      if (items.length) await db.shoppingItems.bulkPut(items)
    })
    await notifications.syncProduct(product)
    await useProfileStore().refreshShoppingCount()
  }
}

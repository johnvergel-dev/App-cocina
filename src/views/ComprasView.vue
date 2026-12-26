<template>
  <div class="view">
    <div class="view-header">
      <h2>Lista de compras</h2>
      <button v-if="pendingItems.length" class="icon-btn" aria-label="Compartir la lista" @click="shareList">
        <AppIcon name="share" :size="20" />
      </button>
    </div>

    <!-- Quick add: type, Enter, type, Enter -->
    <form class="quick-add" @submit.prevent="addItem()">
      <AppIcon name="plus" :size="18" color="var(--primary)" />
      <input
        ref="addInput" v-model="newItem" class="quick-add-input"
        placeholder="Agregar a la lista…" aria-label="Agregar a la lista"
        autocomplete="off" enterkeyhint="done"
      />
      <button v-if="newItem.trim()" class="quick-add-btn" type="submit">Agregar</button>
    </form>
    <div v-if="suggestions.length" class="filter-chips wrap suggestion-row">
      <button v-for="p in suggestions" :key="p.id" class="filter-chip" type="button" @click="addFromDespensa(p)">
        <AppIcon name="plus" :size="12" /> {{ p.name }}
      </button>
    </div>

    <!-- Running low in the pantry and not on the list yet -->
    <template v-if="oportunidades.length && !newItem.trim()">
      <div class="section-header"><AppIcon name="tag" :size="13" /> Se están acabando</div>
      <div class="filter-chips wrap">
        <button v-for="p in oportunidades" :key="p.id" class="filter-chip warn-chip" @click="addFromDespensa(p)">
          <AppIcon name="plus" :size="12" /> {{ p.name }}
        </button>
      </div>
    </template>

    <div v-if="ready && !items.length && !oportunidades.length" class="empty-state">
      <AppIcon name="cart" :size="56" color="var(--border)" />
      <p>Tu lista está vacía.<br>Lo que marques como «se acabó» en la despensa aparece acá solo.</p>
    </div>

    <template v-if="pendingItems.length">
      <div class="section-header">Pendiente ({{ pendingItems.length }})</div>
      <TransitionGroup name="list" tag="div" class="shopping-list">
        <div v-for="item in pendingItems" :key="item.id" class="swipe-item-wrap">
          <div class="swipe-delete-zone" :style="{ opacity: Math.min((swipeDx[item.id] || 0) / 80, 1) }" aria-hidden="true">
            <AppIcon name="trash" :size="20" />
          </div>
          <div
            class="shopping-item swipe-item"
            :style="{ transform: `translateX(-${swipeDx[item.id] || 0}px)` }"
            :class="{ swiping: (swipeDx[item.id] || 0) > 0 }"
            @touchstart.passive="swipeStart($event, item.id)"
            @touchmove.passive="swipeMove($event)"
            @touchend="swipeEnd(item)"
            @touchcancel="swipeCancel"
          >
            <button class="check-btn" :aria-label="`Marcar ${item.name} como comprado`" @click="toggleBought(item)" />
            <button class="item-info card-btn" @click="openEdit(item)">
              <span class="item-name">{{ item.name }}<span v-if="item.detail" class="item-detail"> · {{ item.detail }}</span></span>
              <span v-if="originLabel(item)" class="item-origin">{{ originLabel(item) }}</span>
            </button>
            <button class="delete-btn" :aria-label="`Quitar ${item.name}`" @click="deleteItem(item)">
              <AppIcon name="x" :size="16" />
            </button>
          </div>
        </div>
      </TransitionGroup>
    </template>

    <template v-if="boughtItems.length">
      <div class="section-header bought-header">
        <span>Comprado ({{ boughtItems.length }})</span>
        <button class="btn-ghost" @click="clearBought">Limpiar</button>
      </div>
      <button class="restock-cta" @click="openRestock">
        <AppIcon name="pantry" :size="18" />
        <span>Guardar la compra en la despensa</span>
        <AppIcon name="chevron-right" :size="16" />
      </button>
      <div class="shopping-list faded">
        <div v-for="item in boughtItems" :key="item.id" class="shopping-item bought">
          <button class="check-btn done" :aria-label="`Desmarcar ${item.name}`" @click="toggleBought(item)">
            <AppIcon name="check" :size="14" />
          </button>
          <span class="item-info"><span class="item-name">{{ item.name }}<span v-if="item.detail" class="item-detail"> · {{ item.detail }}</span></span></span>
          <button class="delete-btn" :aria-label="`Quitar ${item.name}`" @click="deleteItem(item)">
            <AppIcon name="x" :size="16" />
          </button>
        </div>
      </div>
    </template>
  </div>

  <!-- ══ Edit item ══ -->
  <SheetModal v-model="showEdit" title="Editar ítem">
    <label class="field-label" for="i-name">Nombre</label>
    <input id="i-name" v-model="editForm.name" class="input" autocomplete="off" @keyup.enter="saveEdit" />
    <label class="field-label" for="i-detail">Cantidad o nota (opcional)</label>
    <input id="i-detail" v-model="editForm.detail" class="input" placeholder="Ej: 2 litros, la marca de siempre" autocomplete="off" @keyup.enter="saveEdit" />
    <div class="modal-actions">
      <div class="modal-actions-right">
        <button class="btn-secondary" @click="showEdit = false">Cancelar</button>
        <button class="btn-primary" @click="saveEdit">Guardar</button>
      </div>
    </div>
  </SheetModal>

  <!-- ══ Put the shopping away ══ -->
  <SheetModal v-model="showRestock" title="Guardar en la despensa" tall>
    <p class="modal-subtitle">Lo que compraste vuelve a estar disponible. Si querés, anotá el vencimiento mientras guardás las cosas.</p>

    <div class="restock-list">
      <div v-for="row in restockRows" :key="row.item.id" class="restock-row" :class="{ off: !row.include }">
        <label class="restock-main">
          <input v-model="row.include" type="checkbox" class="deduction-check" />
          <span class="restock-name">
            {{ row.item.name }}
            <span class="restock-tag">{{ row.product ? 'Ya está en tu despensa' : 'Nuevo en la despensa' }}</span>
          </span>
        </label>
        <div v-if="row.include" class="restock-fields">
          <div v-if="row.product && isPack(row.product)" class="stepper stepper-sm">
            <button class="stepper-btn" type="button" aria-label="Una unidad menos" :disabled="row.units <= 1" @click="row.units--"><AppIcon name="minus" :size="15" /></button>
            <span class="stepper-value">{{ row.units }} <small>{{ row.units === 1 ? 'unidad' : 'unidades' }}</small></span>
            <button class="stepper-btn" type="button" aria-label="Una unidad más" @click="row.units++"><AppIcon name="plus" :size="15" /></button>
          </div>
          <label class="restock-date">
            <span>Vence</span>
            <input v-model="row.expiryDate" type="date" class="input input-date-sm" :aria-label="`Vencimiento de ${row.item.name}`" />
          </label>
        </div>
      </div>
    </div>

    <div class="modal-actions sticky-actions">
      <div class="modal-actions-right">
        <button class="btn-secondary" @click="showRestock = false">Cancelar</button>
        <button class="btn-primary" :disabled="!restockCount || saving" @click="saveRestock">
          Guardar{{ restockCount ? ` ${restockCount}` : '' }}
        </button>
      </div>
    </div>
  </SheetModal>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { db } from '../db/index'
import { useProfileStore }  from '../stores/profileStore'
import { useToast }         from '../composables/useToast'
import { useHaptics }       from '../composables/useHaptics'
import { useNotifications } from '../composables/useNotifications'
import { useShare }         from '../composables/useShare'
import { useSheet }         from '../composables/useRouteState'
import { addShoppingItem }  from '../services/shopping'
import { createProduct, updateProduct } from '../services/pantry'
import { isPack, restock }  from '../lib/pantry'
import { sameName, searchMatch } from '../lib/matching'
import AppIcon    from '../components/AppIcon.vue'
import SheetModal from '../components/SheetModal.vue'

const profileStore  = useProfileStore()
const toast         = useToast()
const haptics       = useHaptics()
const notifications = useNotifications()
const { shareText } = useShare()

const items    = ref([])
const products = ref([])
const ready    = ref(false)
const newItem  = ref('')
const addInput = ref(null)
const saving   = ref(false)

const showEdit    = useSheet('item')
const showRestock = useSheet('guardar')
const editForm    = ref({ id: null, name: '', detail: '' })
const restockRows = ref([])

const pendingItems = computed(() => items.value.filter(i => !i.bought))
const boughtItems  = computed(() => items.value.filter(i => i.bought))
const pendingProductIds = computed(() => new Set(pendingItems.value.map(i => i.productId).filter(Boolean)))
const isListed = (p) => pendingProductIds.value.has(p.id) || pendingItems.value.some(i => sameName(i.name, p.name))

const oportunidades = computed(() => products.value.filter(p => p.status === 'acabando' && !isListed(p)))

/** Pantry products that match what is being typed. */
const suggestions = computed(() => {
  const q = newItem.value.trim()
  if (q.length < 2) return []
  return products.value.filter(p => searchMatch(p.name, q) && !isListed(p)).slice(0, 5)
})
const restockCount = computed(() => restockRows.value.filter(r => r.include).length)

const ORIGIN = { product: 'De la despensa', recipe: 'Para una receta', plan: 'Del menú semanal' }
const originLabel = (item) => ORIGIN[item.origin] || ''

onMounted(load)
watch(() => profileStore.activeProfileId, load)

async function load() {
  const profileId = profileStore.activeProfileId
  if (!profileId) return
  const [list, pantry] = await Promise.all([
    db.shoppingItems.where('profileId').equals(profileId).toArray(),
    db.products.where('profileId').equals(profileId).toArray(),
  ])
  items.value    = list
  products.value = pantry
  ready.value    = true
}

async function refresh() {
  await load()
  await profileStore.refreshShoppingCount()
}

/* ── Add ── */
async function addItem(name = newItem.value) {
  const clean = name.trim()
  if (!clean) return
  // Typing the name of something in the pantry links the item to it, so buying
  // it later restocks that product instead of creating a twin.
  const product = products.value.find(p => sameName(p.name, clean))
  const { item, created } = await addShoppingItem({
    name: product ? product.name : clean,
    origin: product ? 'product' : 'manual',
    productId: product?.id ?? null,
  })
  haptics.light()
  if (!created) toast.info(`${item?.name || clean} ya estaba en la lista`)
  newItem.value = ''
  await refresh()
  addInput.value?.focus()
}

async function addFromDespensa(product) {
  await addShoppingItem({ name: product.name, origin: 'product', productId: product.id })
  haptics.light()
  newItem.value = ''
  await refresh()
}

/* ── Items ── */
async function toggleBought(item) {
  haptics.light()
  await db.shoppingItems.update(item.id, { bought: !item.bought })
  await refresh()
}

async function deleteItem(item) {
  haptics.medium()
  const copy = { ...item }
  await db.shoppingItems.delete(item.id)
  await refresh()
  toast.undoable(`${item.name} quitado de la lista`, async () => { await db.shoppingItems.put(copy); await refresh() })
}

async function clearBought() {
  haptics.medium()
  const removed = boughtItems.value.map(i => ({ ...i }))
  await db.shoppingItems.bulkDelete(removed.map(i => i.id))
  await refresh()
  toast.undoable(
    removed.length === 1 ? '1 comprado quitado' : `${removed.length} comprados quitados`,
    async () => { await db.shoppingItems.bulkPut(removed); await refresh() },
  )
}

function openEdit(item) {
  editForm.value = { id: item.id, name: item.name, detail: item.detail || '' }
  showEdit.value = true
}

async function saveEdit() {
  const name = editForm.value.name.trim()
  if (!name) return
  await db.shoppingItems.update(editForm.value.id, { name, detail: editForm.value.detail.trim() || null })
  showEdit.value = false
  await refresh()
}

async function shareList() {
  const lines = pendingItems.value.map(i => `• ${i.name}${i.detail ? ` (${i.detail})` : ''}`)
  const text = `🛒 Lista de compras (${lines.length})\n${lines.join('\n')}\n\n— Mi Cocina`
  const result = await shareText({ title: 'Lista de compras', text })
  if (result === 'copied') toast.success('Lista copiada al portapapeles')
  else if (result === 'failed') toast.error('No se pudo compartir la lista')
}

/* ── Restock ── */
function openRestock() {
  restockRows.value = boughtItems.value.map(item => {
    const product = products.value.find(p => p.id === item.productId)
                 || products.value.find(p => sameName(p.name, item.name))
                 || null
    return { item, product, include: true, units: Math.max(1, product?.lastRestockUnits || 1), expiryDate: '' }
  })
  saving.value = false
  showRestock.value = true
}

async function saveRestock() {
  if (saving.value) return
  const rows = restockRows.value.filter(r => r.include)
  if (!rows.length) return
  saving.value = true
  try {
    if (rows.some(r => r.expiryDate)) await notifications.ensurePermission()

    // Each row is resolved against the pantry as the PREVIOUS row left it. Two bought
    // rows for the same thing (the list wasn't cleared between trips) must restock one
    // product twice — not create twins, and not overwrite each other's count.
    const pantry = new Map(products.value.map(p => [p.id, { ...p }]))
    const productFor = (item) =>
      pantry.get(item.productId) || [...pantry.values()].find(p => sameName(p.name, item.name)) || null

    for (const r of rows) {
      const bought = { units: r.units, expiryDate: r.expiryDate || null }
      const product = productFor(r.item)
      const saved = product
        ? await updateProduct(product, { ...restock(product, bought), ...(isPack(product) ? { lastRestockUnits: r.units } : {}) })
        : await createProduct({
            profileId: profileStore.activeProfileId,
            name: r.item.name, barcode: null, photo: null,
            presentationType: 'suelto', status: 'disponible',
            quantity: null, unit: null, expiryDate: bought.expiryDate,
            sealedUnits: null, acabandoThreshold: null, openUnit: null,
          })
      pantry.set(saved.id, saved)
    }
    await db.shoppingItems.bulkDelete(rows.map(r => r.item.id))
    haptics.medium()
    // `saving` stays on until the sheet is opened again: a second tap while it
    // slides away must not restock everything twice.
    showRestock.value = false
    await refresh()
    toast.success(rows.length === 1 ? '1 producto guardado en la despensa' : `${rows.length} productos guardados en la despensa`)
  } catch {
    saving.value = false
    toast.error('No se pudo guardar la compra')
    await refresh()
  }
}

/* ── Swipe to delete ──
   Only a clearly horizontal drag counts. Vertical drags are left to the browser
   (touch-action: pan-y), so the list scrolls normally when a finger lands on an item. */
const swipeDx = ref({})
let swipe = null

function swipeStart(e, id) {
  const t = e.touches[0]
  swipe = { id, x: t.clientX, y: t.clientY, axis: null }
}
function swipeMove(e) {
  if (!swipe) return
  const t = e.touches[0]
  const dx = swipe.x - t.clientX
  const dy = Math.abs(swipe.y - t.clientY)
  if (!swipe.axis && (Math.abs(dx) > 10 || dy > 10)) swipe.axis = Math.abs(dx) > dy * 1.5 ? 'x' : 'y'
  if (swipe.axis === 'x') swipeDx.value[swipe.id] = Math.max(0, Math.min(dx, 96))
}
async function swipeEnd(item) {
  const dx = swipeDx.value[item.id] || 0
  swipe = null
  delete swipeDx.value[item.id]
  if (dx > 72) await deleteItem(item)
}
function swipeCancel() {
  if (swipe) delete swipeDx.value[swipe.id]
  swipe = null
}
</script>

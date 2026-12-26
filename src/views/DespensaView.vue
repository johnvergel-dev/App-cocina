<template>
  <div class="view">
    <div class="view-header">
      <h2>Despensa</h2>
      <div class="header-btns">
        <button class="icon-btn" aria-label="Escanear un código para buscar el producto" @click="startScan('find')">
          <AppIcon name="scan" :size="21" />
        </button>
        <button class="icon-btn" :class="{ on: showSearch }" aria-label="Buscar producto" @click="toggleSearch">
          <AppIcon name="search" :size="21" />
        </button>
      </div>
    </div>

    <Transition name="slide-down">
      <div v-if="showSearch" class="search-bar-wrap">
        <div class="search-bar">
          <AppIcon name="search" :size="16" color="var(--text-muted)" />
          <input ref="searchInput" v-model="searchQuery" placeholder="Buscar producto…" class="search-input" aria-label="Buscar producto" />
          <button v-if="searchQuery" class="search-clear" aria-label="Borrar búsqueda" @click="searchQuery = ''">
            <AppIcon name="x" :size="14" />
          </button>
        </div>
      </div>
    </Transition>

    <button v-if="attention.length && activeFilter !== 'vencer'" class="alert-banner" @click="activeFilter = 'vencer'">
      <AppIcon name="alert" :size="16" />
      <span class="alert-banner-text">{{ attentionText }}</span>
      <AppIcon name="chevron-right" :size="16" />
    </button>

    <div v-if="products.length" class="filter-tabs">
      <button
        v-for="f in filters" :key="f.value"
        class="filter-tab" :class="[{ active: activeFilter === f.value }, f.tone]"
        @click="activeFilter = f.value"
      >
        {{ f.label }}
        <span v-if="f.count" class="filter-count">{{ f.count }}</span>
      </button>
    </div>

    <template v-if="ready">
      <div v-if="!products.length" class="empty-state">
        <AppIcon name="pantry" :size="56" color="var(--border)" />
        <p>Tu despensa está vacía.<br>Marcá lo que ya tenés en casa y arrancá en un minuto.</p>
        <button class="btn-primary empty-cta" @click="showStaples = true">Agregar lo básico</button>
        <button class="btn-ghost" @click="openAddForm()">o cargar un producto a mano</button>
      </div>

      <div v-else-if="!filteredProducts.length" class="empty-state">
        <AppIcon name="pantry" :size="48" color="var(--border)" />
        <p v-if="searchQuery">Sin resultados para «{{ searchQuery }}».</p>
        <p v-else-if="activeFilter === 'vencer'">Nada por vencer. ¡Todo en orden!</p>
        <p v-else>No hay productos en este estado.</p>
        <button v-if="searchQuery" class="btn-secondary btn-sm" @click="openAddForm(searchQuery)">+ Agregar «{{ searchQuery }}»</button>
      </div>

      <TransitionGroup v-else name="list" tag="div" class="product-list">
        <button
          v-for="p in filteredProducts" :key="p.id"
          class="product-card card-btn" :class="p.status"
          @click="quickId = p.id"
        >
          <span class="product-icon-col">
            <img v-if="p.photo" :src="p.photo" class="product-thumb" alt="" />
            <AppIcon v-else :name="isPack(p) ? 'package' : 'tag'" :size="18" color="var(--text-muted)" />
          </span>
          <span class="product-info">
            <span class="product-name">{{ p.name }}</span>
            <span v-if="stockLabel(p) || expiry(p)" class="product-detail">
              <span v-if="stockLabel(p)">{{ stockLabel(p) }}</span>
              <span v-if="expiry(p)" class="expiry-text" :class="expiry(p).level">{{ expiry(p).label }}</span>
            </span>
          </span>
          <span class="product-status" :class="p.status">{{ STATUS_LABEL[p.status] }}</span>
        </button>
      </TransitionGroup>
    </template>
  </div>

  <Transition name="fab">
    <button v-if="!showForm && !showScanner && !quickOpen" class="fab" aria-label="Agregar producto" @click="openAddForm()">
      <AppIcon name="plus" :size="26" />
    </button>
  </Transition>

  <!-- ══ Quick actions ══ -->
  <SheetModal v-model="quickOpen" label="Acciones del producto">
    <template v-if="quickProduct">
      <div class="quick-head">
        <img v-if="quickProduct.photo" :src="quickProduct.photo" class="quick-thumb" alt="" />
        <span v-else class="quick-thumb placeholder">
          <AppIcon :name="isPack(quickProduct) ? 'package' : 'tag'" :size="22" />
        </span>
        <div class="quick-title-col">
          <h3>{{ quickProduct.name }}</h3>
          <div class="quick-sub">
            <span v-if="stockLabel(quickProduct)">{{ stockLabel(quickProduct) }}</span>
            <span v-if="expiry(quickProduct)" class="expiry-text" :class="expiry(quickProduct).level">{{ expiry(quickProduct).label }}</span>
          </div>
        </div>
        <span class="product-status" :class="quickProduct.status">{{ STATUS_LABEL[quickProduct.status] }}</span>
      </div>

      <!-- Loose product: the status is one tap away -->
      <div v-if="!isPack(quickProduct)" class="status-seg" role="group" aria-label="Estado">
        <button
          v-for="s in STATUSES" :key="s" class="status-seg-btn" :class="[s, { active: quickProduct.status === s }]"
          @click="setStatus(quickProduct, s)"
        >{{ STATUS_LABEL[s] }}</button>
      </div>

      <!-- Multi-unit product: sealed count + the open unit -->
      <template v-else>
        <div class="quick-row">
          <span class="quick-row-label">Selladas</span>
          <div class="stepper">
            <button class="stepper-btn" aria-label="Una sellada menos" :disabled="!quickProduct.sealedUnits" @click="changeSealed(quickProduct, -1)">
              <AppIcon name="minus" :size="18" />
            </button>
            <span class="stepper-value" aria-live="polite">{{ quickProduct.sealedUnits || 0 }}</span>
            <button class="stepper-btn" aria-label="Una sellada más" @click="changeSealed(quickProduct, 1)">
              <AppIcon name="plus" :size="18" />
            </button>
          </div>
        </div>
        <div class="quick-row">
          <span class="quick-row-label">
            {{ quickProduct.openUnit ? '1 unidad abierta' : 'Ninguna abierta' }}
          </span>
          <button v-if="quickProduct.openUnit" class="btn-secondary btn-compact" @click="finishOpenUnit(quickProduct)">Se terminó</button>
          <button v-else class="btn-primary btn-compact" :disabled="!quickProduct.sealedUnits" @click="openUnit(quickProduct)">Abrir una</button>
        </div>
      </template>

      <div class="quick-actions">
        <button class="action-btn" :disabled="inShoppingList(quickProduct)" @click="sendToShopping(quickProduct)">
          <AppIcon :name="inShoppingList(quickProduct) ? 'check' : 'cart'" :size="20" />
          <span>{{ inShoppingList(quickProduct) ? 'En la lista' : 'A compras' }}</span>
        </button>
        <button class="action-btn" @click="openEditForm(quickProduct)">
          <AppIcon name="edit" :size="20" />
          <span>Editar</span>
        </button>
        <button class="action-btn danger" @click="deleteProduct(quickProduct)">
          <AppIcon name="trash" :size="20" />
          <span>Eliminar</span>
        </button>
      </div>
    </template>
  </SheetModal>

  <!-- ══ Product form ══ -->
  <SheetModal v-model="showForm" :title="editingProduct ? 'Editar producto' : 'Nuevo producto'">
    <label class="field-label" for="p-name">Nombre</label>
    <div class="input-row">
      <input
        id="p-name" v-model="form.name" class="input" :class="{ invalid: nameError }"
        placeholder="Ej: Leche, Harina…" autocomplete="off" enterkeyhint="done"
        @input="nameError = false"
      />
      <button class="icon-btn-outlined" aria-label="Escanear código de barras" @click="startScan('form')">
        <AppIcon name="scan" :size="20" />
      </button>
    </div>
    <p v-if="nameError" class="field-error">Poné un nombre para guardarlo.</p>
    <p v-else-if="duplicate" class="field-hint">
      Ya tenés «{{ duplicate.name }}» en la despensa.
      <button class="link-btn" @click="openEditForm(duplicate)">Abrir ese</button>
    </p>

    <template v-if="form.barcode">
      <label class="field-label">Código de barras</label>
      <div class="barcode-row">
        <span class="barcode-value">{{ form.barcode }}</span>
        <button class="link-btn" @click="form.barcode = ''">Quitar</button>
      </div>
    </template>

    <label class="field-label">Presentación</label>
    <div class="segmented">
      <button class="seg-btn" :class="{ active: form.presentationType === 'suelto' }"  @click="form.presentationType = 'suelto'">Suelto / granel</button>
      <button class="seg-btn" :class="{ active: form.presentationType === 'paquete' }" @click="form.presentationType = 'paquete'">Multi-unidad</button>
    </div>

    <template v-if="form.presentationType === 'suelto'">
      <label class="field-label" for="p-qty">Cantidad (opcional)</label>
      <div class="input-row">
        <input id="p-qty" v-model="form.quantity" type="number" inputmode="decimal" min="0" step="any" placeholder="Ej: 500" class="input" />
        <select v-model="form.unit" class="input input-sm" aria-label="Unidad">
          <option value="">Unidad</option>
          <option v-for="u in units" :key="u" :value="u">{{ u }}</option>
        </select>
      </div>
      <label class="field-label">Estado</label>
      <div class="status-seg" role="group" aria-label="Estado">
        <button
          v-for="s in STATUSES" :key="s" class="status-seg-btn" :class="[s, { active: form.status === s }]"
          @click="form.status = s"
        >{{ STATUS_LABEL[s] }}</button>
      </div>
    </template>

    <template v-else>
      <div class="field-row">
        <div class="field-col">
          <label class="field-label" for="p-sealed">Unidades selladas</label>
          <input id="p-sealed" v-model="form.sealedUnits" type="number" inputmode="numeric" min="0" placeholder="0" class="input" />
        </div>
        <div class="field-col">
          <label class="field-label" for="p-thr">Avisar si quedan ≤</label>
          <input id="p-thr" v-model="form.acabandoThreshold" type="number" inputmode="numeric" min="0" placeholder="1" class="input" />
        </div>
      </div>

      <div class="toggle-row">
        <span class="toggle-label" id="p-open-label">Hay una unidad abierta</span>
        <button
          class="toggle-btn" :class="{ on: form.hasOpenUnit }" role="switch"
          :aria-checked="form.hasOpenUnit" aria-labelledby="p-open-label"
          @click="form.hasOpenUnit = !form.hasOpenUnit"
        ><span class="toggle-knob" /></button>
      </div>

      <template v-if="form.hasOpenUnit">
        <div class="input-row">
          <input v-model="form.openUnit.remaining" type="number" inputmode="decimal" min="0" step="any" placeholder="Cuánto le queda (opcional)" class="input" aria-label="Contenido restante de la unidad abierta" />
          <select v-model="form.openUnit.unit" class="input input-sm" aria-label="Unidad">
            <option value="">Unidad</option>
            <option v-for="u in units" :key="u" :value="u">{{ u }}</option>
          </select>
        </div>
        <label class="field-label" for="p-consume">Una vez abierto, consumir antes de</label>
        <input id="p-consume" v-model="form.openUnit.consumeByDate" type="date" class="input" />
      </template>

      <div class="status-auto" :class="autoStatus">
        Estado calculado: <strong>{{ STATUS_LABEL[autoStatus] }}</strong>
      </div>
    </template>

    <label class="field-label" for="p-exp">Fecha de vencimiento (opcional)</label>
    <input id="p-exp" v-model="form.expiryDate" type="date" class="input" />
    <div class="chip-row">
      <button v-for="s in expiryShortcuts" :key="s.days" class="chip-btn" @click="form.expiryDate = addDays(today, s.days)">{{ s.label }}</button>
      <button v-if="form.expiryDate" class="chip-btn" @click="form.expiryDate = ''">Sin fecha</button>
    </div>

    <label class="field-label">Foto (opcional)</label>
    <PhotoField v-model="form.photo" />

    <div class="modal-actions">
      <button v-if="editingProduct" class="btn-danger icon-only" aria-label="Eliminar producto" @click="deleteProduct(editingProduct)">
        <AppIcon name="trash" :size="18" />
      </button>
      <div class="modal-actions-right">
        <button class="btn-secondary" @click="showForm = false">Cancelar</button>
        <button class="btn-primary" :disabled="saving" @click="saveProduct">{{ editingProduct ? 'Guardar' : 'Agregar' }}</button>
      </div>
    </div>
  </SheetModal>

  <Teleport to="body">
    <Transition name="fade">
      <BarcodeScanner v-if="showScanner" @result="onBarcodeResult" @close="showScanner = false" />
    </Transition>
  </Teleport>

  <StaplesSheet v-model="showStaples" :existing="products" @added="load" />
</template>

<script setup>
import { ref, computed, onMounted, watch, nextTick } from 'vue'
import { useRoute } from 'vue-router'
import { db } from '../db/index'
import { useProfileStore }   from '../stores/profileStore'
import { useToast }          from '../composables/useToast'
import { useHaptics }        from '../composables/useHaptics'
import { useNotifications }  from '../composables/useNotifications'
import { useToday }          from '../composables/useToday'
import { useRouteState, useSheet, settled } from '../composables/useRouteState'
import { createProduct, updateProduct, removeProduct } from '../services/pantry'
import { addShoppingItem } from '../services/shopping'
import {
  STATUS_LABEL, isPack, packStatus, normThreshold, openOne, finishOpen, setSealed,
  expiryInfo, expiringProducts, stockLabel, sortProducts,
} from '../lib/pantry'
import { addDays } from '../lib/dates'
import { sameName, searchMatch } from '../lib/matching'
import AppIcon        from '../components/AppIcon.vue'
import BarcodeScanner from '../components/BarcodeScanner.vue'
import PhotoField     from '../components/PhotoField.vue'
import SheetModal     from '../components/SheetModal.vue'
import StaplesSheet   from '../components/StaplesSheet.vue'

const route         = useRoute()
const profileStore  = useProfileStore()
const toast         = useToast()
const haptics       = useHaptics()
const notifications = useNotifications()
const today         = useToday()

const STATUSES = ['disponible', 'acabando', 'acabado']
const units = ['g', 'kg', 'ml', 'L', 'unidades', 'porciones', 'tazas']
const expiryShortcuts = [
  { days: 3, label: '3 días' }, { days: 7, label: '1 semana' },
  { days: 14, label: '2 semanas' }, { days: 30, label: '1 mes' },
]

const products     = ref([])
const pendingIds   = ref(new Set())  // products that already have a pending shopping item
const ready        = ref(false)
const activeFilter = ref(route.query.f === 'vencer' ? 'vencer' : 'all')
const showSearch   = ref(false)
const searchQuery  = ref('')
const searchInput  = ref(null)

// Sheets are history entries, so the system "back" closes them.
const quickId     = useRouteState('p')
const showForm    = useSheet('producto')
const showScanner = useSheet('escaner')
const showStaples = useSheet('basicos')

const editingProduct = ref(null)
const nameError = ref(false)
const saving    = ref(false)
let scanMode = 'form'

const defaultForm = () => ({
  name: '', barcode: '', photo: '', presentationType: 'suelto',
  quantity: '', unit: '', status: 'disponible', expiryDate: '',
  sealedUnits: '', acabandoThreshold: 1,
  hasOpenUnit: false, openUnit: { remaining: '', unit: '', consumeByDate: '' },
})
const form = ref(defaultForm())

/* ── Derived ── */
const expiry = (p) => expiryInfo(p, today.value)
const attention = computed(() => expiringProducts(products.value, today.value))
const attentionText = computed(() => {
  const expired = attention.value.filter(p => expiry(p).level === 'expired').length
  const soon = attention.value.length - expired
  const parts = []
  if (expired) parts.push(expired === 1 ? '1 producto vencido' : `${expired} productos vencidos`)
  if (soon)    parts.push(soon === 1 ? '1 vence pronto' : `${soon} vencen pronto`)
  return parts.join(' · ')
})

const countOf = (status) => products.value.filter(p => p.status === status).length || null
const filters = computed(() => [
  { value: 'all',        label: 'Todos',      count: null },
  ...(attention.value.length || activeFilter.value === 'vencer'
    ? [{ value: 'vencer', label: 'Por vencer', count: attention.value.length || null, tone: 'warn' }] : []),
  { value: 'disponible', label: 'Disponible', count: countOf('disponible') },
  { value: 'acabando',   label: 'Acabando',   count: countOf('acabando') },
  { value: 'acabado',    label: 'Se acabó',   count: countOf('acabado') },
])

const filteredProducts = computed(() => {
  let list = activeFilter.value === 'all'    ? products.value
           : activeFilter.value === 'vencer' ? attention.value
           : products.value.filter(p => p.status === activeFilter.value)
  if (searchQuery.value.trim()) list = list.filter(p => searchMatch(p.name, searchQuery.value))
  return list
})

const quickProduct = computed(() => products.value.find(p => String(p.id) === quickId.value) || null)
const quickOpen = computed({
  get: () => !!quickProduct.value && !showForm.value,
  set: (open) => { if (!open) quickId.value = null },
})

const autoStatus = computed(() => packStatus(packFields()))
const duplicate = computed(() => {
  const name = form.value.name.trim()
  if (!name || editingProduct.value) return null
  return products.value.find(p => sameName(p.name, name)) || null
})
const inShoppingList = (p) => pendingIds.value.has(p.id)

/* ── Data ── */
onMounted(load)
watch(() => profileStore.activeProfileId, load)

async function load() {
  const profileId = profileStore.activeProfileId
  if (!profileId) return
  const [list, items] = await Promise.all([
    db.products.where('profileId').equals(profileId).toArray(),
    db.shoppingItems.where('profileId').equals(profileId).filter(i => !i.bought && i.productId).toArray(),
  ])
  products.value   = sortProducts(list)
  pendingIds.value = new Set(items.map(i => i.productId))
  ready.value      = true
  // A link to a product that no longer exists (deleted, other profile): drop it.
  if (quickId.value && !quickProduct.value) quickId.value = null
}

function toggleSearch() {
  showSearch.value = !showSearch.value
  if (showSearch.value) nextTick(() => searchInput.value?.focus())
  else searchQuery.value = ''
}

/* ── Quick actions ──
   One at a time, and each computed from the product as it is NOW: three fast taps
   on "+" must add three, not write the same stale number three times. */
let queue = Promise.resolve()
const enqueue = (job) => (queue = queue.then(job, job))

async function change(p, patch, message) {
  if (!patch) return
  haptics.light()
  const before = Object.fromEntries(Object.keys(patch).map(k => [k, p[k] ?? null]))
  const next = await updateProduct(p, patch)
  await load()
  if (next.status === 'acabado' && p.status !== 'acabado') {
    toast.undoable(`${p.name} se acabó · agregado a Compras`, async () => { await updateProduct(next, before); await load() })
  } else if (message) toast.info(message)
}

/** Queues a change; `makePatch` receives the fresh product and may return null for "nothing to do". */
function act(id, makePatch, message) {
  return enqueue(async () => {
    const fresh = products.value.find(p => p.id === id)
    if (fresh) await change(fresh, makePatch(fresh), message)
  })
}

async function setStatus(p, status) {
  const message = { acabando: `${p.name}: se está acabando`, disponible: `${p.name}: disponible` }[status]
  await act(p.id, (cur) => {
    if (cur.status === status) return null
    // Back in stock after "se acabó": a date that already passed belonged to the unit that ran out.
    const staleDate = cur.status === 'acabado' && cur.expiryDate && cur.expiryDate < today.value
    return staleDate ? { status, expiryDate: null } : { status }
  }, message)
  quickId.value = null
}
const changeSealed = (p, delta) => act(p.id, (cur) => setSealed(cur, (Number(cur.sealedUnits) || 0) + delta))

// "Abrir una" and "Se terminó" take each other's place on screen. A tap that lands on
// the new button right after the old one is a double tap, not a decision: ignore it.
let lastSwap = -Infinity
function swapAction(p, makePatch, message) {
  const now = performance.now()
  if (now - lastSwap < 500) return
  lastSwap = now
  return act(p.id, makePatch, message)
}
const openUnit       = (p) => swapAction(p, openOne, `Abriste una de ${p.name}`)
const finishOpenUnit = (p) => swapAction(p, finishOpen)

async function sendToShopping(p) {
  haptics.light()
  const { created } = await addShoppingItem({ name: p.name, origin: 'product', productId: p.id })
  await load()
  toast.success(created ? `${p.name} agregado a Compras` : `${p.name} ya estaba en la lista`)
}

async function deleteProduct(p) {
  haptics.heavy()
  const undo = await removeProduct(p)
  quickId.value = null          // closes the form too if it was opened from here
  showForm.value = false
  await load()
  toast.undoable(`${p.name} eliminado`, async () => { await undo(); await load() })
}

/* ── Form ── */
function packFields() {
  const f = form.value
  return {
    presentationType: 'paquete',
    sealedUnits: Math.max(0, Math.floor(Number(f.sealedUnits) || 0)),
    acabandoThreshold: normThreshold(f.acabandoThreshold),
    openUnit: f.hasOpenUnit
      ? {
          remaining: f.openUnit.remaining === '' || f.openUnit.remaining === null ? '' : Math.max(0, Number(f.openUnit.remaining) || 0),
          unit: f.openUnit.unit || '',
          consumeByDate: f.openUnit.consumeByDate || '',
        }
      : null,
  }
}

// The form is closed: forget what it was editing, or later actions (a scan from the
// list, the duplicate warning) would keep treating that product as "the one being edited".
watch(showForm, (open) => { if (!open) editingProduct.value = null })

function fillForm(product) {
  editingProduct.value = product
  nameError.value = false
  saving.value = false
  form.value = product
    ? {
        name: product.name,
        barcode: product.barcode || '',
        photo: product.photo || '',
        presentationType: product.presentationType || 'suelto',
        quantity: product.quantity ?? '',
        unit: product.unit || '',
        status: product.status || 'disponible',
        expiryDate: product.expiryDate || '',
        sealedUnits: product.sealedUnits ?? '',
        acabandoThreshold: product.acabandoThreshold ?? 1,
        hasOpenUnit: !!product.openUnit,
        openUnit: product.openUnit
          ? { remaining: product.openUnit.remaining ?? '', unit: product.openUnit.unit || '', consumeByDate: product.openUnit.consumeByDate || '' }
          : { remaining: '', unit: '', consumeByDate: '' },
      }
    : defaultForm()
}

function openAddForm(name = '') {
  fillForm(null)
  form.value.name = typeof name === 'string' ? name.trim() : ''
  showForm.value = true
}

function openEditForm(product) {
  fillForm(product)
  showForm.value = true
}

async function saveProduct() {
  if (saving.value) return
  const f = form.value
  const name = f.name.trim()
  if (!name) { nameError.value = true; haptics.medium(); return }

  const pack = f.presentationType === 'paquete'
  const quantity = f.quantity === '' || f.quantity === null ? null : Math.max(0, Number(f.quantity) || 0) || null
  const data = {
    profileId: profileStore.activeProfileId,
    name,
    barcode: f.barcode || null,
    photo: f.photo || null,
    presentationType: f.presentationType,
    expiryDate: f.expiryDate || null,
    quantity: pack ? null : quantity,
    unit: pack ? null : (f.unit || null),
    sealedUnits: null, acabandoThreshold: null, openUnit: null,
    ...(pack ? packFields() : {}),
  }
  data.status = pack ? packStatus(data) : f.status

  saving.value = true
  try {
    haptics.light()
    // Ask for notifications the first time a date makes them useful — not at launch.
    if (data.expiryDate || data.openUnit?.consumeByDate) await notifications.ensurePermission()

    if (editingProduct.value) {
      await updateProduct(editingProduct.value, data)
      toast.success('Producto actualizado')
    } else {
      await createProduct(data)
      toast.success(data.status === 'acabado' ? `${name} agregado · también a Compras` : `${name} agregado`)
    }
    // `saving` stays on until the form is opened again: a second tap while the sheet
    // slides away must not add the product twice.
    showForm.value = false
    await load()
  } catch {
    saving.value = false
    toast.error('No se pudo guardar el producto')
  }
}

/* ── Barcode ── */
function startScan(mode) {
  scanMode = mode
  showScanner.value = true
}

async function onBarcodeResult(barcode) {
  haptics.medium()
  showScanner.value = false
  await settled()

  // From the form, the product being edited is not "another product with this code".
  const editingId = scanMode === 'form' ? editingProduct.value?.id : undefined
  const known = products.value.find(p => p.barcode === barcode && p.id !== editingId)
  if (scanMode === 'find') {
    if (known) { quickId.value = known.id; return }
    openAddForm()
    form.value.barcode = barcode
    toast.info('Producto nuevo — ponele un nombre y la app lo recuerda')
    return
  }
  // Scanned from the form. A code that already belongs to another product means
  // "this one again": switch to it instead of creating a duplicate.
  if (known && !editingProduct.value) {
    fillForm(known)
    toast.success(`Ya lo tenés: ${known.name}. Actualizalo acá.`)
    return
  }
  form.value.barcode = barcode
  toast.info(form.value.name ? 'Código guardado' : 'Código escaneado — ponele un nombre')
}
</script>

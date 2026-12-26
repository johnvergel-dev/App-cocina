<template>
  <div class="view">
    <div class="panel-header">
      <button class="back-btn" @click="goBack"><AppIcon name="arrow-left" :size="20" /> Volver</button>
      <button class="btn-primary" @click="openAdd">+ Perfil</button>
    </div>
    <h2 class="detail-title">Perfiles y ajustes</h2>

    <div class="profile-list">
      <div
        v-for="profile in profileStore.profiles" :key="profile.id"
        class="profile-card" :class="{ active: profile.id === profileStore.activeProfileId }"
      >
        <button class="profile-info card-btn" :aria-label="`Usar el perfil ${profile.name}`" @click="activate(profile)">
          <span class="profile-name">{{ profile.name }}</span>
          <span class="profile-cal">{{ profile.dailyCalorieGoal }} kcal por día</span>
        </button>
        <div class="profile-actions">
          <span v-if="profile.id === profileStore.activeProfileId" class="active-badge">✓ Activo</span>
          <button class="icon-btn" :aria-label="`Editar ${profile.name}`" @click="openEdit(profile)">
            <AppIcon name="edit" :size="18" />
          </button>
          <button
            v-if="profileStore.profiles.length > 1"
            class="icon-btn danger-icon" :aria-label="`Eliminar ${profile.name}`"
            @click="askDelete(profile)"
          ><AppIcon name="trash" :size="18" /></button>
        </div>
      </div>
    </div>
    <p class="profiles-hint">Cada perfil tiene su propia despensa, lista, recetas y métricas — por ejemplo, uno por casa.</p>

    <!-- ══ Backup ══ -->
    <div class="data-section">
      <div class="section-header"><AppIcon name="shield" :size="13" /> Copia de seguridad</div>
      <p class="data-hint">
        Tus datos viven solo en este dispositivo. Guardá una copia (incluye todos los perfiles) para no
        perderlos si cambiás de teléfono o reinstalás la app.
      </p>
      <p class="backup-status" :class="{ stale: backupStale }">
        <AppIcon :name="backupStale ? 'alert' : 'check'" :size="14" /> {{ backupStatus }}
      </p>
      <div class="data-actions">
        <button class="btn-secondary" :disabled="busy" @click="doExport">
          <AppIcon name="download" :size="16" /> Guardar copia
        </button>
        <button class="btn-secondary" :disabled="busy" @click="fileInput?.click()">
          <AppIcon name="upload" :size="16" /> Restaurar copia
        </button>
      </div>
      <input ref="fileInput" type="file" accept="application/json,.json" class="hidden-file" @change="onImportFile" />
    </div>

    <!-- ══ Reminders ══ -->
    <div class="data-section">
      <div class="section-header"><AppIcon name="bell" :size="13" /> Avisos de vencimiento</div>
      <template v-if="notifications.isNative">
        <div class="toggle-row">
          <span class="toggle-label" id="s-notify">Avisarme antes de que algo venza</span>
          <button
            class="toggle-btn" :class="{ on: notifyOn }" role="switch"
            :aria-checked="notifyOn" aria-labelledby="s-notify" @click="toggleNotify"
          ><span class="toggle-knob" /></button>
        </div>
        <p class="data-hint">
          <template v-if="permission === 'denied'">Las notificaciones están bloqueadas para Mi Cocina. Activalas en los ajustes del teléfono.</template>
          <template v-else>Un aviso 3 días antes y otro el mismo día, a las 9:00. También para la unidad abierta de un paquete.</template>
        </p>
      </template>
      <p v-else class="data-hint">
        En el navegador los vencimientos se ven dentro de la app (pestañas Hoy y Despensa).
        Las notificaciones del sistema están en la app para Android.
      </p>
    </div>

    <!-- ══ About ══ -->
    <div class="data-section">
      <div class="section-header"><AppIcon name="info" :size="13" /> Acerca de</div>
      <p class="data-hint">
        Mi Cocina {{ version }} · Sin cuenta y sin servidores.
        Lo que cargás no sale de tu dispositivo salvo en la copia que vos exportás.
      </p>
      <button class="link-btn" @click="showPrivacy = true">Privacidad, en pocas líneas</button>
    </div>
  </div>

  <!-- ══ Profile form ══ -->
  <SheetModal v-model="showForm" :title="editingId ? 'Editar perfil' : 'Nuevo perfil'">
    <label class="field-label" for="pf-name">Nombre</label>
    <input id="pf-name" v-model="form.name" placeholder="Ej: Casa, Finca, Apartamento" class="input" :class="{ invalid: nameError }" autocomplete="off" @input="nameError = false" @keyup.enter="save" />
    <p v-if="nameError" class="field-error">Poné un nombre para el perfil.</p>
    <label class="field-label" for="pf-goal">Meta de calorías diaria</label>
    <input id="pf-goal" v-model="form.dailyCalorieGoal" type="number" inputmode="numeric" min="500" max="10000" placeholder="2000" class="input" @keyup.enter="save" />
    <div class="modal-actions">
      <div class="modal-actions-right">
        <button class="btn-secondary" @click="showForm = false">Cancelar</button>
        <button class="btn-primary" @click="save">{{ editingId ? 'Guardar' : 'Crear' }}</button>
      </div>
    </div>
  </SheetModal>

  <!-- ══ Delete profile ══ -->
  <SheetModal v-model="showDelete" title="Eliminar perfil">
    <p class="modal-subtitle">
      Se van a borrar <strong>{{ deleting?.name }}</strong> y todo lo suyo: {{ deleteSummary }}.
      Esto no se puede deshacer.
    </p>
    <div class="modal-actions">
      <div class="modal-actions-right">
        <button class="btn-secondary" @click="showDelete = false">Cancelar</button>
        <button class="btn-danger" :disabled="busy" @click="confirmDelete">Eliminar perfil</button>
      </div>
    </div>
  </SheetModal>

  <!-- ══ Restore ══ -->
  <SheetModal v-model="showRestore" title="Restaurar copia">
    <template v-if="incoming">
      <p class="modal-subtitle">
        Copia {{ incoming.exportedAt ? `del ${formatStamp(incoming.exportedAt)}` : 'sin fecha' }}:
        {{ describe(incoming.counts) }}.
        <template v-if="incoming.dropped"> Se ignoran {{ incoming.dropped }} registros dañados.</template>
      </p>

      <button class="choice-card" :disabled="busy" @click="doRestore('merge')">
        <strong>Sumar a lo que tengo</strong>
        <span>Agrega lo que falta y no toca nada de lo que ya está. Podés repetirlo sin crear duplicados.</span>
      </button>

      <button v-if="!confirmReplace" class="choice-card danger" :disabled="busy" @click="confirmReplace = true">
        <strong>Reemplazar todo</strong>
        <span>Borra lo que hay en este dispositivo y deja solo lo de la copia.</span>
      </button>
      <div v-else class="choice-card danger confirm">
        <strong>¿Borrar lo que hay ahora y dejar solo la copia?</strong>
        <div class="modal-actions">
          <div class="modal-actions-right">
            <button class="btn-secondary" @click="confirmReplace = false">No</button>
            <button class="btn-danger" :disabled="busy" @click="doRestore('replace')">Sí, reemplazar</button>
          </div>
        </div>
      </div>
    </template>
    <div class="modal-actions">
      <div class="modal-actions-right">
        <button class="btn-secondary" @click="showRestore = false">Cancelar</button>
      </div>
    </div>
  </SheetModal>

  <!-- ══ Privacy ══ -->
  <SheetModal v-model="showPrivacy" title="Privacidad">
    <ul class="plain-list">
      <li>No hay cuentas ni servidores: Mi Cocina no envía tus datos a ningún lado.</li>
      <li>Todo (despensa, recetas, comidas, fotos) se guarda en este dispositivo.</li>
      <li>La cámara se usa solo para leer códigos de barras y tomar las fotos que vos elijas. Las imágenes no salen del teléfono.</li>
      <li>Las notificaciones son locales: las programa el propio teléfono.</li>
      <li>La única forma de sacar tus datos es la copia de seguridad que vos exportás y guardás donde quieras.</li>
      <li>Si desinstalás la app sin una copia, los datos se pierden.</li>
    </ul>
    <div class="modal-actions">
      <div class="modal-actions-right"><button class="btn-primary" @click="showPrivacy = false">Entendido</button></div>
    </div>
  </SheetModal>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { db } from '../db/index'
import { useProfileStore }  from '../stores/profileStore'
import { useToast }         from '../composables/useToast'
import { useBackup }        from '../composables/useBackup'
import { useNotifications } from '../composables/useNotifications'
import { useSettings }      from '../composables/useSettings'
import { useToday }         from '../composables/useToday'
import { useSheet, canGoBack } from '../composables/useRouteState'
import { TABLES, TABLE_LABEL } from '../lib/backup'
import { diffDays, toISODate } from '../lib/dates'
import AppIcon    from '../components/AppIcon.vue'
import SheetModal from '../components/SheetModal.vue'

const router        = useRouter()
const profileStore  = useProfileStore()
const toast         = useToast()
const notifications = useNotifications()
const settings      = useSettings()
const today         = useToday()
const { exportAll, inspect, restore } = useBackup()

const version = typeof __APP_VERSION__ === 'string' ? `v${__APP_VERSION__}` : ''

const showForm    = useSheet('perfil')
const showDelete  = useSheet('borrar')
const showRestore = useSheet('restaurar')
const showPrivacy = useSheet('privacidad')

const editingId = ref(null)
const form      = ref({ name: '', dailyCalorieGoal: 2000 })
const nameError = ref(false)
const fileInput = ref(null)
const busy      = ref(false)
const deleting  = ref(null)
const deleteCounts = ref({})
const incoming  = ref(null)
const confirmReplace = ref(false)
const permission = ref('unsupported')

onMounted(async () => {
  await profileStore.loadProfiles()
  permission.value = await notifications.permissionState()
})

function goBack() {
  if (canGoBack()) router.back()
  else router.replace('/hoy')
}

/* ── Profiles ── */
function activate(profile) {
  if (profile.id === profileStore.activeProfileId) return
  profileStore.setActiveProfile(profile)
  profileStore.refreshShoppingCount()
  toast.success(`Perfil activo: ${profile.name}`)
}

function openAdd() {
  savingProfile = false
  editingId.value = null
  nameError.value = false
  form.value = { name: '', dailyCalorieGoal: 2000 }
  showForm.value = true
}

function openEdit(profile) {
  savingProfile = false
  editingId.value = profile.id
  nameError.value = false
  form.value = { name: profile.name, dailyCalorieGoal: profile.dailyCalorieGoal }
  showForm.value = true
}

// Stays set until the form is opened again: a second tap on "Crear" while the sheet
// slides away must not create the profile twice.
let savingProfile = false

async function save() {
  if (savingProfile) return
  const name = form.value.name.trim()
  if (!name) { nameError.value = true; return }
  savingProfile = true
  const raw = Math.round(Number(form.value.dailyCalorieGoal))
  const dailyCalorieGoal = raw >= 500 && raw <= 10000 ? raw : 2000
  try {
    if (editingId.value) {
      await profileStore.updateProfile(editingId.value, { name, dailyCalorieGoal })
      toast.success('Perfil actualizado')
    } else {
      await profileStore.createProfile(name, dailyCalorieGoal)
      toast.success('Perfil creado')
    }
  } catch {
    savingProfile = false
    toast.error('No se pudo guardar el perfil')
    return
  }
  showForm.value = false
}

const PROFILE_TABLES = TABLES.filter(t => t !== 'profiles')

async function askDelete(profile) {
  if (profileStore.profiles.length <= 1) { toast.error('No podés eliminar el único perfil'); return }
  deleting.value = profile
  const counts = {}
  for (const t of PROFILE_TABLES) counts[t] = await db[t].where('profileId').equals(profile.id).count()
  deleteCounts.value = counts
  showDelete.value = true
}

const deleteSummary = computed(() => describe(deleteCounts.value) || 'no tiene datos cargados')

async function confirmDelete() {
  const profile = deleting.value
  if (!profile || busy.value) return
  busy.value = true
  try {
    if (profile.id === profileStore.activeProfileId) {
      const other = profileStore.profiles.find(p => p.id !== profile.id)
      if (other) profileStore.setActiveProfile(other)
    }
    await db.transaction('rw', TABLES.map(t => db[t]), async () => {
      for (const t of PROFILE_TABLES) await db[t].where('profileId').equals(profile.id).delete()
      await db.profiles.delete(profile.id)
    })
    await profileStore.loadProfiles()
    await profileStore.refreshShoppingCount()
    notifications.resyncAll()      // drop the reminders of the products that are gone
    showDelete.value = false
    toast.info(`Perfil «${profile.name}» eliminado`)
  } catch {
    toast.error('No se pudo eliminar el perfil')
  } finally { busy.value = false }
}

/* ── Backup ── */
const daysSinceBackup = computed(() =>
  settings.lastBackupAt ? diffDays(today.value, toISODate(new Date(settings.lastBackupAt))) : null
)
const backupStale = computed(() => daysSinceBackup.value === null || daysSinceBackup.value > 30)
const backupStatus = computed(() => {
  const d = daysSinceBackup.value
  if (d === null) return 'Todavía no guardaste ninguna copia desde este dispositivo.'
  if (d <= 0) return 'Última copia: hoy.'
  if (d === 1) return 'Última copia: ayer.'
  return `Última copia: hace ${d} días.`
})

/** "2 perfiles, 48 productos, 12 recetas" — only what is there. */
function describe(counts) {
  return TABLES.filter(t => counts?.[t]).map(t => `${counts[t]} ${TABLE_LABEL[t]}`).join(', ')
}
const formatStamp = (iso) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' })
}

async function doExport() {
  if (busy.value) return
  busy.value = true
  try {
    const { status, count } = await exportAll()
    if (status === 'shared')          toast.success(`Copia lista (${count} registros). Guardala en un lugar seguro.`)
    else if (status === 'downloaded') toast.success(`Copia descargada (${count} registros)`)
  } catch {
    toast.error('No se pudo crear la copia')
  } finally { busy.value = false }
}

async function onImportFile(e) {
  const file = e.target.files?.[0]
  e.target.value = '' // allow picking the same file again
  if (!file) return
  try {
    incoming.value = await inspect(file)
    confirmReplace.value = false
    showRestore.value = true
  } catch (err) {
    toast.error(err?.message || 'No se pudo leer el archivo')
  }
}

async function doRestore(mode) {
  if (!incoming.value || busy.value) return
  busy.value = true
  try {
    const written = await restore(incoming.value.data, mode)
    await profileStore.loadProfiles()
    await profileStore.refreshShoppingCount()
    notifications.resyncAll()
    showRestore.value = false
    toast.success(mode === 'replace'
      ? `Copia restaurada (${written} registros)`
      : (written ? `Se sumaron ${written} registros nuevos` : 'Ya tenías todo lo que había en la copia'))
  } catch {
    toast.error('No se pudo restaurar la copia. Tus datos no cambiaron.')
  } finally { busy.value = false }
}

/* ── Reminders ── */
const notifyOn = computed(() => settings.notifyExpiry && permission.value === 'granted')

async function toggleNotify() {
  if (notifyOn.value) {
    settings.notifyExpiry = false
  } else {
    settings.notifyExpiry = true
    const granted = await notifications.ensurePermission()
    permission.value = await notifications.permissionState()
    if (!granted) { toast.info('Activá las notificaciones de Mi Cocina en los ajustes del teléfono'); return }
  }
  await notifications.resyncAll()
}
</script>

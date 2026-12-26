<template>
  <div class="app-shell">
    <header class="app-header">
      <RouterLink :to="HOME" replace class="app-brand" aria-label="Mi Cocina, ir a Hoy">
        <img :src="logo" class="app-logo" alt="" />
        <div class="app-brand-text">
          <span class="app-kicker">{{ greeting }}</span>
          <h1 class="app-title">Mi Cocina</h1>
        </div>
      </RouterLink>
      <div class="header-actions">
        <button
          class="theme-toggle"
          :aria-label="isDark ? 'Activar modo claro' : 'Activar modo oscuro'"
          @click="toggleTheme"
        >
          <AppIcon :name="isDark ? 'sun' : 'moon'" :size="18" />
        </button>
        <button
          v-if="profileStore.activeProfile"
          class="profile-chip"
          :aria-label="`Perfil ${profileStore.activeProfile.name}. Abrir perfiles y ajustes`"
          @click="openProfiles"
        >{{ profileStore.activeProfile.name }}</button>
      </div>
    </header>

    <main class="app-content">
      <RouterView v-slot="{ Component, route: current }">
        <Transition name="fade">
          <div :key="current.path" class="view-wrapper">
            <!-- Screens read the active profile on mount: wait until it is known. -->
            <component :is="Component" v-if="profileStore.activeProfileId" />
          </div>
        </Transition>
      </RouterView>
    </main>

    <TimerPill />
    <BottomNav />
    <ToastContainer />
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Capacitor } from '@capacitor/core'
import { HOME } from './router/index'
import { useProfileStore }  from './stores/profileStore'
import { useNotifications } from './composables/useNotifications'
import { useTheme }         from './composables/useTheme'
import { useHaptics }       from './composables/useHaptics'
import { canGoBack }        from './composables/useRouteState'
import AppIcon        from './components/AppIcon.vue'
import BottomNav      from './components/BottomNav.vue'
import TimerPill      from './components/TimerPill.vue'
import ToastContainer from './components/ToastContainer.vue'

const router        = useRouter()
const profileStore  = useProfileStore()
const notifications = useNotifications()
const haptics       = useHaptics()
const { isDark, toggle } = useTheme()

const logo = `${import.meta.env.BASE_URL}icon.svg`

function toggleTheme() { haptics.selection(); toggle() }

function openProfiles() {
  if (router.currentRoute.value.path !== '/perfiles') router.push('/perfiles')
}

const hour = ref(new Date().getHours())
const refreshHour = () => { hour.value = new Date().getHours() }
const greeting = computed(() => {
  const h = hour.value
  if (h < 6)  return 'Buenas noches'
  if (h < 13) return 'Buenos días'
  if (h < 20) return 'Buenas tardes'
  return 'Buenas noches'
})

/**
 * "Back": close what is on top, else return to the home tab, else leave the app.
 * Sheets and panels are history entries (see useRouteState), so stepping back
 * through history is all it takes to close them.
 */
function goBack() {
  if (canGoBack()) { router.back(); return true }
  if (router.currentRoute.value.path !== HOME) { router.replace(HOME); return true }
  return false
}

function onKeydown(e) {
  if (e.key === 'Escape' && Object.keys(router.currentRoute.value.query).length && canGoBack()) router.back()
}

let hourTimer = null
let backListener = null

onMounted(async () => {
  hourTimer = setInterval(refreshHour, 60_000)
  document.addEventListener('visibilitychange', refreshHour)
  window.addEventListener('keydown', onKeydown)

  await profileStore.loadProfiles()
  if (profileStore.profiles.length === 0) {
    await profileStore.createProfile('Mi Perfil', 2000)
  }

  if (!Capacitor.isNativePlatform()) return

  // Status bar icon colour: Style.Dark = light icons (readable on the green header).
  // We do NOT call setOverlaysWebView — the green status bar is set natively in
  // styles.xml so there is no overlap and no "safe area inset" race condition.
  try {
    const { StatusBar, Style } = await import('@capacitor/status-bar')
    await StatusBar.setStyle({ style: Style.Dark })
  } catch {}

  // Without this listener Android's back button closes the app from anywhere,
  // even with a half-filled form open.
  try {
    const { App: NativeApp } = await import('@capacitor/app')
    backListener = await NativeApp.addListener('backButton', () => {
      if (!goBack()) NativeApp.minimizeApp()
    })
  } catch {}

  // Notification permission is asked in context (when the first expiry date or
  // timer is set), not on first launch. Here we only keep reminders in sync.
  await notifications.ensureChannels()
  notifications.resyncAll()
})

onUnmounted(() => {
  clearInterval(hourTimer)
  document.removeEventListener('visibilitychange', refreshHour)
  window.removeEventListener('keydown', onKeydown)
  backListener?.remove?.()
})
</script>

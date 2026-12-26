<template>
  <nav class="bottom-nav" aria-label="Secciones">
    <!-- `replace`: switching tabs must not pile up history — on Android, "back"
         from a tab goes home and then leaves the app, it doesn't replay tabs. -->
    <RouterLink
      v-for="t in tabs" :key="t.key"
      :to="t.to" replace
      class="nav-item" :class="{ active: activeTab === t.key }"
      active-class="" exact-active-class=""
      :aria-current="activeTab === t.key ? 'page' : undefined"
      @click="haptics.selection()"
    >
      <span class="nav-icon-wrap">
        <AppIcon :name="t.icon" :size="22" />
        <span v-if="t.key === 'compras' && profileStore.shoppingPendingCount" class="nav-badge">
          {{ profileStore.shoppingPendingCount > 99 ? '99+' : profileStore.shoppingPendingCount }}
        </span>
      </span>
      <span class="nav-label">{{ t.label }}</span>
    </RouterLink>
  </nav>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useProfileStore } from '../stores/profileStore'
import { useHaptics } from '../composables/useHaptics'
import AppIcon from './AppIcon.vue'

const route        = useRoute()
const profileStore = useProfileStore()
const haptics      = useHaptics()

const tabs = [
  { key: 'hoy',       to: '/hoy',       icon: 'home',   label: 'Hoy' },
  { key: 'despensa',  to: '/despensa',  icon: 'pantry', label: 'Despensa' },
  { key: 'compras',   to: '/compras',   icon: 'cart',   label: 'Compras' },
  { key: 'recetas',   to: '/recetas',   icon: 'book',   label: 'Recetas' },
  { key: 'nutricion', to: '/nutricion', icon: 'heart',  label: 'Nutrición' },
]
const activeTab = computed(() => route.meta.tab ?? null)
</script>

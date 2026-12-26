import { createRouter, createWebHashHistory } from 'vue-router'
import { installRouteState } from '../composables/useRouteState'

export const HOME = '/hoy'

/**
 * `meta.tab` is the bottom-nav destination a screen belongs to.
 * Planificador, Métricas and Perfiles are sub-screens: they are opened from a
 * tab (or from Hoy) and "back" returns there.
 */
export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/',             redirect: HOME },
    { path: '/hoy',          component: () => import('../views/HoyView.vue'),          meta: { tab: 'hoy' } },
    { path: '/despensa',     component: () => import('../views/DespensaView.vue'),     meta: { tab: 'despensa' } },
    { path: '/compras',      component: () => import('../views/ComprasView.vue'),      meta: { tab: 'compras' } },
    { path: '/recetas',      component: () => import('../views/RecetarioView.vue'),    meta: { tab: 'recetas' } },
    { path: '/planificador', component: () => import('../views/PlanificadorView.vue'), meta: { tab: 'recetas' } },
    { path: '/nutricion',    component: () => import('../views/NutricionView.vue'),    meta: { tab: 'nutricion' } },
    { path: '/metricas',     component: () => import('../views/MetricasView.vue'),     meta: { tab: 'nutricion' } },
    { path: '/perfiles',     component: () => import('../views/PerfilesView.vue'),     meta: { tab: null } },
    { path: '/:pathMatch(.*)*', redirect: HOME },
  ],
})

installRouteState(router)

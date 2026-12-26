import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { Capacitor } from '@capacitor/core'
import { router } from './router/index'
import App from './App.vue'
import './style.css'

createApp(App).use(createPinia()).use(router).mount('#app')

// Service worker: browser/PWA production builds only.
//  - Inside the Capacitor WebView every asset already ships in the APK.
//  - In `vite dev` there is no sw.js (the request would just log an error).
if (import.meta.env.PROD && !Capacitor.isNativePlatform() && 'serviceWorker' in navigator) {
  // A new worker takes over as soon as it installs (skipWaiting + clientsClaim).
  // Reload once when that happens, otherwise this page keeps running the old
  // bundle while its lazy-loaded chunks are gone from the cache.
  const hadController = !!navigator.serviceWorker.controller
  let reloaded = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloaded) return
    reloaded = true
    window.location.reload()
  })
  // Offline support is an extra: if the worker can't be registered (private mode,
  // blocked storage) the app still works online, so don't surface it as an error.
  navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {})
}

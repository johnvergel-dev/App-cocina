<template>
  <div class="scanner-shell" role="dialog" aria-modal="true" aria-label="Escanear código de barras">
    <div class="scanner-header">
      <button class="scanner-close" aria-label="Cerrar escáner" @click="emit('close')">
        <AppIcon name="x" :size="22" />
      </button>
      <span class="scanner-title">Escanear código</span>
      <button v-if="torchAvailable" class="scanner-close" :class="{ on: torchOn }" :aria-label="torchOn ? 'Apagar linterna' : 'Encender linterna'" @click="toggleTorch">
        <AppIcon name="zap" :size="20" />
      </button>
    </div>

    <div class="scanner-viewport">
      <video ref="videoEl" autoplay playsinline muted class="scanner-video" />
      <div v-if="!failed" class="scanner-guide">
        <span class="corner tl" /><span class="corner tr" />
        <span class="corner bl" /><span class="corner br" />
      </div>
    </div>

    <div class="scanner-footer">
      <p class="scanner-hint">{{ hint }}</p>
      <!-- Always available: a damaged label, a camera that won't focus, or no camera at all -->
      <form class="scanner-manual" @submit.prevent="submitManual">
        <input v-model="manual" class="input" inputmode="numeric" placeholder="O escribí el código" aria-label="Código de barras" />
        <button class="btn-primary" type="submit" :disabled="!manual.trim()">Usar</button>
      </form>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import AppIcon from './AppIcon.vue'

const emit = defineEmits(['result', 'close'])

const videoEl = ref(null)
const hint    = ref('Apuntá al código de barras…')
const failed  = ref(false)
const manual  = ref('')
const torchAvailable = ref(false)
const torchOn = ref(false)

const WANTED_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'itf', 'qr_code']
const SCAN_EVERY_MS = 140   // ~7 reads per second is plenty and spares the battery

let stream      = null
let timer       = null
let detector    = null
let zxingReader = null
let finished    = false

onMounted(startCamera)
onUnmounted(stopCamera)

async function startCamera() {
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } },
      audio: false,
    })
  } catch (e) {
    failed.value = true
    hint.value = e?.name === 'NotAllowedError'
      ? 'Sin permiso de cámara. Activalo en los ajustes del teléfono, o escribí el código abajo.'
      : 'No se pudo abrir la cámara. Podés escribir el código abajo.'
    return
  }
  if (finished) { stopCamera(); return }   // closed while the permission prompt was open
  videoEl.value.srcObject = stream

  const track = stream.getVideoTracks()[0]
  torchAvailable.value = !!track?.getCapabilities?.().torch

  try {
    if ('BarcodeDetector' in window) {
      const supported = await window.BarcodeDetector.getSupportedFormats?.() || WANTED_FORMATS
      const formats = WANTED_FORMATS.filter(f => supported.includes(f))
      if (formats.length) {
        detector = new window.BarcodeDetector({ formats })
        timer = setInterval(scanFrame, SCAN_EVERY_MS)
        return
      }
    }
    hint.value = 'Preparando el lector…'
    const { BrowserMultiFormatReader } = await import('@zxing/library')
    if (finished) return
    zxingReader = new BrowserMultiFormatReader()
    zxingReader.decodeFromStream(stream, videoEl.value, (result) => {
      if (result) done(result.getText())
    })
    hint.value = 'Apuntá al código de barras…'
  } catch {
    hint.value = 'El lector no está disponible. Escribí el código abajo.'
  }
}

let busy = false
async function scanFrame() {
  const video = videoEl.value
  if (busy || finished || !video || video.readyState < 2) return
  busy = true
  try {
    const results = await detector.detect(video)
    if (results.length) done(results[0].rawValue)
  } catch { /* a frame that can't be read is not an error */ }
  busy = false
}

async function toggleTorch() {
  try {
    const next = !torchOn.value
    await stream.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: next }] })
    torchOn.value = next
  } catch { torchAvailable.value = false }
}

function submitManual() {
  const code = manual.value.trim()
  if (code) done(code)
}

function done(value) {
  if (finished) return
  stopCamera()
  emit('result', String(value).trim())
}

function stopCamera() {
  finished = true
  clearInterval(timer)
  try { zxingReader?.reset() } catch {}
  stream?.getTracks().forEach(t => t.stop())
  stream = null
}
</script>

<template>
  <div class="photo-field">
    <div v-if="modelValue" class="photo-preview-wrap">
      <img :src="modelValue" class="photo-preview" alt="Foto" @click="capture" />
      <button class="photo-remove-btn" type="button" aria-label="Quitar foto" @click="emit('update:modelValue', '')">
        <AppIcon name="x" :size="13" />
      </button>
    </div>
    <button v-else class="photo-capture-btn" type="button" @click="capture">
      <AppIcon name="camera" :size="20" />
      <span>Agregar foto</span>
    </button>
    <!-- Web / PWA: the browser's own picker (camera or gallery on phones) -->
    <input ref="fileInput" type="file" accept="image/*" class="hidden-file" @change="onFile" />
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { Capacitor } from '@capacitor/core'
import { useImageCompressor } from '../composables/useImageCompressor'
import { useToast } from '../composables/useToast'
import AppIcon from './AppIcon.vue'

/** Photo picker shared by products and recipes. Emits a compressed JPEG data URL (≈ 20 KB). */
defineProps({ modelValue: { type: String, default: '' } })
const emit = defineEmits(['update:modelValue'])

const { compress } = useImageCompressor()
const toast = useToast()
const fileInput = ref(null)

async function capture() {
  if (!Capacitor.isNativePlatform()) { fileInput.value?.click(); return }
  try {
    const { Camera, CameraResultType, CameraSource } = await import('@capacitor/camera')
    const photo = await Camera.getPhoto({
      quality: 75, allowEditing: true,
      resultType: CameraResultType.Base64,
      source: CameraSource.Prompt,
      saveToGallery: false,
      promptLabelHeader: 'Foto',
      promptLabelPhoto: 'Elegir de la galería',
      promptLabelPicture: 'Tomar foto',
      promptLabelCancel: 'Cancelar',
    })
    await use(`data:image/jpeg;base64,${photo.base64String}`)
  } catch (e) {
    if (e?.message && !/cancel/i.test(e.message)) toast.error('No se pudo acceder a la cámara')
  }
}

async function use(dataUrl) {
  const small = await compress(dataUrl, 800, 0.65)
  if (small) emit('update:modelValue', small)
  else toast.error('No se pudo leer la imagen')
}

function onFile(e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (!file) return
  const reader = new FileReader()
  reader.onload = () => use(String(reader.result))
  reader.onerror = () => toast.error('No se pudo leer la imagen')
  reader.readAsDataURL(file)
}
</script>

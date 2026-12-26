/**
 * Shrinks an image (data URL) on a canvas before it is stored in IndexedDB.
 * A typical 1–5 MB camera photo ends up at ≈ 15–30 KB.
 */
export function useImageCompressor() {
  /** @returns {Promise<string>} a JPEG data URL, or '' if the image can't be decoded */
  function compress(dataUrl, maxPx = 800, quality = 0.65) {
    return new Promise((resolve) => {
      const img = new Image()
      img.onload = () => {
        try {
          const scale = Math.min(1, maxPx / Math.max(img.width, img.height))
          const w = Math.max(1, Math.round(img.width * scale))
          const h = Math.max(1, Math.round(img.height * scale))
          const canvas = document.createElement('canvas')
          canvas.width = w
          canvas.height = h
          const ctx = canvas.getContext('2d')
          // JPEG has no alpha: paint white first so transparent PNGs don't turn black.
          ctx.fillStyle = '#fff'
          ctx.fillRect(0, 0, w, h)
          ctx.drawImage(img, 0, 0, w, h)
          resolve(canvas.toDataURL('image/jpeg', quality))
        } catch { resolve('') }
      }
      // Never store an image we couldn't decode (it could be megabytes of junk).
      img.onerror = () => resolve('')
      img.src = dataUrl
    })
  }

  return { compress }
}

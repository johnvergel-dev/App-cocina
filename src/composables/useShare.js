import { Capacitor } from '@capacitor/core'

const isNative = Capacitor.isNativePlatform()
const cancelled = (e) => e?.name === 'AbortError' || /cancel/i.test(e?.message || '')

async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // Older WebViews / insecure contexts.
    try {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.setAttribute('readonly', '')
      ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0'
      document.body.appendChild(ta)
      ta.select()
      const ok = document.execCommand('copy')
      ta.remove()
      return ok
    } catch { return false }
  }
}

function download(text, name, mime) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * Sharing that works in the Android app (native share sheet), in mobile browsers
 * (Web Share API) and on desktop (clipboard / download).
 *
 * The Android WebView has no Web Share API and ignores `<a download>`, so the
 * native path is not optional there: without it nothing is shared or saved.
 */
export function useShare() {
  /** @returns {Promise<'shared'|'copied'|'cancelled'|'failed'>} */
  async function shareText({ title, text }) {
    if (isNative) {
      try {
        const { Share } = await import('@capacitor/share')
        await Share.share({ title, text, dialogTitle: title })
        return 'shared'
      } catch (e) {
        if (cancelled(e)) return 'cancelled'
      }
    } else if (navigator.share) {
      try {
        await navigator.share({ title, text })
        return 'shared'
      } catch (e) {
        if (cancelled(e)) return 'cancelled'
      }
    }
    return (await copyToClipboard(text)) ? 'copied' : 'failed'
  }

  /** @returns {Promise<'shared'|'downloaded'|'cancelled'>} */
  async function shareFile({ name, text, mime = 'application/json', title }) {
    if (isNative) {
      const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem')
      const { Share } = await import('@capacitor/share')
      const { uri } = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 })
      try {
        await Share.share({ title, files: [uri], dialogTitle: title })
        return 'shared'
      } catch (e) {
        if (cancelled(e)) return 'cancelled'
        throw e
      }
    }
    try {
      const file = new File([text], name, { type: mime })
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title })
        return 'shared'
      }
    } catch (e) {
      if (cancelled(e)) return 'cancelled'
    }
    download(text, name, mime)
    return 'downloaded'
  }

  return { shareText, shareFile }
}

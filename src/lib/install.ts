/**
 * "Install app" button support.
 * Chrome on Android tells the page when the app can be installed. We keep hold of that
 * offer so a button in the app can show the install box when the driver asks for it.
 */
import { useSyncExternalStore } from 'react'

interface InstallOffer extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let offer: InstallOffer | null = null
const listeners = new Set<() => void>()
const tell = () => listeners.forEach((l) => l())

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    offer = event as InstallOffer
    tell()
  })
  window.addEventListener('appinstalled', () => {
    offer = null
    tell()
  })
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useInstallPrompt(): { canInstall: boolean; install: () => Promise<void> } {
  const canInstall = useSyncExternalStore(
    subscribe,
    () => offer !== null,
    () => false,
  )
  return {
    canInstall,
    install: async () => {
      const current = offer
      if (!current) return
      await current.prompt()
      await current.userChoice.catch(() => undefined)
      offer = null
      tell()
    },
  }
}

/** True when the app was opened from the home screen icon. */
export function isInstalled(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(display-mode: standalone)').matches === true
}

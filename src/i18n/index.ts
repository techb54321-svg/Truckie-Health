/**
 * Languages.
 *
 * All the words on the screens live in src/locales/<language>/. English (Australia) is
 * the only language for now. To add another: copy the en-AU folder, translate the text,
 * and add it to LOCALES below. Health content is translated separately
 * (see health-content/localise.ts).
 */
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { appSettings } from '../../app.settings.ts'
import enAU from '../locales/en-AU/index.ts'

export const LOCALES = [{ code: 'en-AU', name: 'English (Australia)', resources: enAU }] as const

export const LOCALE_STORAGE_KEY = 'truckie.locale'

function startingLocale(): string {
  try {
    const saved = localStorage.getItem(LOCALE_STORAGE_KEY)
    if (saved && LOCALES.some((l) => l.code === saved)) return saved
  } catch {
    // Private browsing can block storage. Fall through to the default.
  }
  return appSettings.defaultLocale
}

void i18n.use(initReactI18next).init({
  resources: Object.fromEntries(LOCALES.map((l) => [l.code, { translation: l.resources }])),
  lng: startingLocale(),
  fallbackLng: appSettings.defaultLocale,
  interpolation: { escapeValue: false, defaultVariables: { appName: appSettings.name } },
  returnNull: false,
})

export function setLocale(code: string): void {
  void i18n.changeLanguage(code)
  document.documentElement.lang = code
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, code)
  } catch {
    // Ignore: the choice just will not be remembered.
  }
}

export default i18n

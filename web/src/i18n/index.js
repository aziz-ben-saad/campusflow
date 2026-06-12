import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import fr from './locales/fr.json'
import ar from './locales/ar.json'

/**
 * i18n scaffold for CampusFlow.
 * - French is the source of truth (default).
 * - Arabic is provided as a translation skeleton — most strings are still
 *   identical to FR; translators fill in the gaps progressively.
 * - The codebase remains free to ship raw French strings without the t() helper;
 *   adoption is gradual.
 */
i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      fr: { translation: fr },
      ar: { translation: ar },
    },
    fallbackLng: 'fr',
    supportedLngs: ['fr', 'ar'],
    interpolation: { escapeValue: false }, // React already escapes
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
    },
  })

export default i18n

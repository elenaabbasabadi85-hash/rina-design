import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import fa from './fa.json';
import en from './en.json';

export type Lang = 'fa' | 'en';

const STORAGE_KEY = 'rina.lang';

function readStoredLang(): Lang {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return v === 'en' ? 'en' : 'fa';
  } catch {
    return 'fa';
  }
}

export function applyLangToDocument(lang: Lang): void {
  const html = document.documentElement;
  html.lang = lang;
  html.dir = lang === 'fa' ? 'rtl' : 'ltr';
}

export function setLang(lang: Lang): void {
  void i18n.changeLanguage(lang);
  applyLangToDocument(lang);
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    /* storage unavailable (private mode) — language still applies for this visit */
  }
}

const initial = readStoredLang();
void i18n.use(initReactI18next).init({
  resources: { fa: { translation: fa }, en: { translation: en } },
  lng: initial,
  fallbackLng: 'fa',
  interpolation: { escapeValue: false },
});
applyLangToDocument(initial);

export default i18n;

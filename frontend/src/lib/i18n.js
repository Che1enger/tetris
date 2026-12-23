import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en/translation.json';
import uk from './locales/uk/translation.json';
import { storage } from './storage';

const detected = navigator.language?.startsWith('uk') ? 'uk' : 'en';

i18n.use(initReactI18next).init({
    resources: { en: { translation: en }, uk: { translation: uk } },
    lng: storage.get('language') || detected,
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
});

const applyLanguage = language => (document.documentElement.lang = language);
applyLanguage(i18n.language);
i18n.on('languageChanged', language => {
    applyLanguage(language);
    storage.set('language', language);
});

export default i18n;

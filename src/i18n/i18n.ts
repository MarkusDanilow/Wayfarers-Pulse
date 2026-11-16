export type Language = 'de' | 'en';

const STORAGE_KEY_LANG = 'wayfarers_lang_v1';
const STORAGE_KEY_LANG_CHOSEN = 'wayfarers_lang_chosen_v1';

const dictionary = {
    de: {
        energy: 'ENERGIE',
        effort: 'KRAFTEINSATZ',
        distance: 'DISTANZ',
        time: 'ZEIT',
        pace: 'PACE',
        terrain: 'STEIGUNG',
        scrollHint: 'Mausrad scrollen',
        event_goal: 'ZIEL'
    },
    en: {
        energy: 'ENERGY',
        effort: 'EFFORT',
        distance: 'DISTANCE',
        time: 'TIME',
        pace: 'PACE',
        terrain: 'INCLINE',
        scrollHint: 'Scroll mouse wheel',
        event_goal: 'GOAL'
    }
};

function readInitialLanguage(): Language {
    try {
        const saved = localStorage.getItem(STORAGE_KEY_LANG);
        if (saved === 'en' || saved === 'de') return saved;
        if (typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('de')) {
            return 'de';
        }
    } catch { }
    return 'de';
}

let currentLang: Language = readInitialLanguage();

function syncDocumentMetadata(lang: Language) {
    if (typeof document === 'undefined') return;
    document.documentElement.lang = lang;
    document.title = lang === 'en'
        ? 'WAYFARER’S PULSE — Pixel-Art Hiking Adventure'
        : 'WAYFARER’S PULSE — Pixel-Art Weitwander-Abenteuer';
}

syncDocumentMetadata(currentLang);

export const getLanguage = (): Language => currentLang;

export const hasChosenLanguage = (): boolean => {
    try {
        return localStorage.getItem(STORAGE_KEY_LANG_CHOSEN) === 'true';
    } catch {
        return false;
    }
};

export const setLanguage = (lang: Language, markChosen = true) => {
    currentLang = lang;
    try {
        localStorage.setItem(STORAGE_KEY_LANG, lang);
        if (markChosen) localStorage.setItem(STORAGE_KEY_LANG_CHOSEN, 'true');
    } catch { }
    syncDocumentMetadata(lang);
};

export const tr = (deText: string, enText: string): string => {
    return currentLang === 'en' ? enText : deText;
};

export const t = (key: keyof typeof dictionary['de']): string => {
    return dictionary[currentLang][key];
};

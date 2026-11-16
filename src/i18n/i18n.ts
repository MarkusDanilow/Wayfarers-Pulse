export type Language = 'de' | 'en' | 'sv';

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
    },
    sv: {
        energy: 'ENERGI',
        effort: 'ANSTRÄNGNING',
        distance: 'DISTANS',
        time: 'TID',
        pace: 'TEMPO',
        terrain: 'LUTNING',
        scrollHint: 'Skrolla mushjulet',
        event_goal: 'MÅL'
    }
};

let currentLang: Language = 'de';

export const setLanguage = (lang: Language) => {
    currentLang = lang;
};

export const t = (key: keyof typeof dictionary['de']): string => {
    return dictionary[currentLang][key];
};
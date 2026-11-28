import { tr } from '../i18n/i18n';
import type { BodyGenderStyle, HairOrHeadgearStyle, PlayerAppearance } from './types';

export const DEFAULT_APPEARANCE: PlayerAppearance = {
    bodyType: 'FEMALE',
    skinTone: '#c68642',
    hairStyle: 'PONYTAIL',
    hairColor: '#3b2314',
    jacketColor: '#2b6e5e',
    pantsColor: '#2c4033',
    packColor: '#8c4227',
    shoeColor: '#6b4730'
};

export function getBodyTypeLabel(id: BodyGenderStyle): string {
    if (id === 'FEMALE') return tr('Weiblich', 'Female');
    if (id === 'MALE') return tr('Männlich', 'Male');
    return tr('Divers', 'Diverse');
}

export function getHairStyleLabel(style: HairOrHeadgearStyle): string {
    switch (style) {
        case 'PONYTAIL': return tr('Zöpfe', 'Braids');
        case 'BUN': return tr('Dutt', 'Bun');
        case 'CURLY': return tr('Locken', 'Curly');
        case 'LONG': return tr('Langhaar', 'Long Hair');
        case 'SHORT': return tr('Kurzschnitt', 'Short Hair');
        case 'HEADBAND': return tr('Stirnband', 'Headband');
        case 'CAP': return tr('Trail-Cap', 'Trail Cap');
        case 'BEANIE': return tr('Beanie', 'Beanie');
    }
}

export const APPEARANCE_PRESETS = {
    bodyTypes: [
        { id: 'FEMALE' as BodyGenderStyle, label: 'Weiblich' },
        { id: 'MALE' as BodyGenderStyle, label: 'Männlich' },
        { id: 'NEUTRAL' as BodyGenderStyle, label: 'Divers' }
    ],
    skinTones: [
        { color: '#3b2219', label: 'Ton 1' },
        { color: '#5c3828', label: 'Ton 2' },
        { color: '#8d5524', label: 'Ton 3' },
        { color: '#c68642', label: 'Ton 4' },
        { color: '#e0ac69', label: 'Ton 5' },
        { color: '#f2ccb0', label: 'Ton 6' },
        { color: '#ffe0c8', label: 'Ton 7' }
    ],
    hairStyles: [
        { style: 'PONYTAIL' as HairOrHeadgearStyle, label: 'Zöpfe' },
        { style: 'BUN' as HairOrHeadgearStyle, label: 'Dutt' },
        { style: 'CURLY' as HairOrHeadgearStyle, label: 'Locken' },
        { style: 'LONG' as HairOrHeadgearStyle, label: 'Langhaar' },
        { style: 'SHORT' as HairOrHeadgearStyle, label: 'Kurzschnitt' },
        { style: 'HEADBAND' as HairOrHeadgearStyle, label: 'Stirnband' },
        { style: 'CAP' as HairOrHeadgearStyle, label: 'Trail-Cap' },
        { style: 'BEANIE' as HairOrHeadgearStyle, label: 'Beanie' }
    ],
    hairColors: [
        { color: '#181412', label: 'Schwarz' },
        { color: '#3b2314', label: 'Dunkelbraun' },
        { color: '#7a4726', label: 'Kastanie' },
        { color: '#b85d28', label: 'Kupfer' },
        { color: '#d9a441', label: 'Blond' },
        { color: '#cbd5e1', label: 'Silber' },
        { color: '#7a4b6e', label: 'Violett' },
        { color: '#2b6e5e', label: 'Türkis' }
    ],
    jacketColors: [
        { color: '#2b6e5e', label: 'Smaragd' },
        { color: '#c85a32', label: 'Terrakotta' },
        { color: '#3d6b8c', label: 'Alpinblau' },
        { color: '#9e2a2b', label: 'Bordeaux' },
        { color: '#b8862d', label: 'Ocker' },
        { color: '#7a4b6e', label: 'Beere' },
        { color: '#4a7c59', label: 'Salbei' },
        { color: '#334155', label: 'Schiefer' }
    ],
    pantsColors: [
        { color: '#2c4033', label: 'Waldgrün' },
        { color: '#1e293b', label: 'Nachtblau' },
        { color: '#3d312a', label: 'Erdbraun' },
        { color: '#27272a', label: 'Anthrazit' },
        { color: '#5c3c47', label: 'Weinrot' }
    ],
    packColors: [
        { color: '#8c4227', label: 'Rostbraun' },
        { color: '#2b343b', label: 'Steingrau' },
        { color: '#3b593f', label: 'Tannengrün' },
        { color: '#a86b24', label: 'Sandgold' },
        { color: '#6b2d38', label: 'Karmesin' }
    ],
    shoeColors: [
        { color: '#6b4730', label: 'Lederbraun' },
        { color: '#2b343b', label: 'Grau-Schwarz' },
        { color: '#9e2a2b', label: 'Trail-Rot' },
        { color: '#3d6b8c', label: 'Blau' },
        { color: '#b8862d', label: 'Senfgelb' }
    ]
};

export function normalizeAppearance(raw: Partial<Record<keyof PlayerAppearance, string>> | null | undefined): PlayerAppearance {
    if (!raw) return { ...DEFAULT_APPEARANCE };

    let mappedStyle: HairOrHeadgearStyle = (raw.hairStyle as HairOrHeadgearStyle) || DEFAULT_APPEARANCE.hairStyle;
    if ((mappedStyle as string) === 'BRAIDS') mappedStyle = 'LONG';
    if ((mappedStyle as string) === 'HIJAB') mappedStyle = 'HEADBAND';

    const bodyType: BodyGenderStyle =
        raw.bodyType === 'FEMALE' || raw.bodyType === 'MALE' || raw.bodyType === 'NEUTRAL'
            ? raw.bodyType
            : DEFAULT_APPEARANCE.bodyType;

    return {
        bodyType,
        skinTone: raw.skinTone || DEFAULT_APPEARANCE.skinTone,
        hairStyle: mappedStyle,
        hairColor: raw.hairColor || DEFAULT_APPEARANCE.hairColor,
        jacketColor: raw.jacketColor || DEFAULT_APPEARANCE.jacketColor,
        pantsColor: raw.pantsColor || DEFAULT_APPEARANCE.pantsColor,
        packColor: raw.packColor || DEFAULT_APPEARANCE.packColor,
        shoeColor: raw.shoeColor || DEFAULT_APPEARANCE.shoeColor
    };
}

export function createRandomAppearance(rng: () => number = Math.random): PlayerAppearance {
    const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)];
    return {
        bodyType: pick(APPEARANCE_PRESETS.bodyTypes).id,
        skinTone: pick(APPEARANCE_PRESETS.skinTones).color,
        hairStyle: pick(APPEARANCE_PRESETS.hairStyles).style,
        hairColor: pick(APPEARANCE_PRESETS.hairColors).color,
        jacketColor: pick(APPEARANCE_PRESETS.jacketColors).color,
        pantsColor: pick(APPEARANCE_PRESETS.pantsColors).color,
        packColor: pick(APPEARANCE_PRESETS.packColors).color,
        shoeColor: pick(APPEARANCE_PRESETS.shoeColors).color
    };
}

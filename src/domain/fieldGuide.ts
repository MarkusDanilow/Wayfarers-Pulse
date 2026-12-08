import { tr } from '../i18n/i18n';
import { SIGNATURE_LANDMARKS } from './signatureLandmarks';

export type FieldGuideCategory = 'SIGNATURE' | 'WILDLIFE' | 'HIGHLIGHTS';

export interface FieldGuideMotifDef {
    id: string;
    category: FieldGuideCategory;
    icon: string;
    nameDe: string;
    nameEn: string;
    hintDe: string;
    hintEn: string;
    firstDiscoveryBonusTp: number;
    /** Present on exclusive Signature Landmarks so players know which stage to reach! */
    stageLevel?: number;
}

export interface FieldGuideEntryRecord {
    discoveredAt: number;
    stageLevel: number;
    photoId?: string;
}

export type FieldGuideProgress = Record<string, FieldGuideEntryRecord>;

const WILDLIFE_AND_HIGHLIGHT_MOTIFS: readonly FieldGuideMotifDef[] = [
    // WILDLIFE & NATURE (8)
    {
        id: 'wildlife_owl',
        category: 'WILDLIFE',
        icon: '🦉',
        nameDe: 'Waldkauz im Geäst',
        nameEn: 'Tawny Owl',
        hintDe: 'Im Wald & an alten Bäumen – achte auf das „Huhu!“',
        hintEn: 'Perches in woodland trees — listen for the "Hoot!"',
        firstDiscoveryBonusTp: 25
    },
    {
        id: 'wildlife_woodpecker',
        category: 'WILDLIFE',
        icon: '🐦',
        nameDe: 'Buntspecht am Stamm',
        nameEn: 'Spotted Woodpecker',
        hintDe: 'Klopft an Nadelbäumen und wirft Holzspäne',
        hintEn: 'Tapping loudly on pine trunks with flying woodchips',
        firstDiscoveryBonusTp: 25
    },
    {
        id: 'wildlife_squirrel',
        category: 'WILDLIFE',
        icon: '🐿️',
        nameDe: 'Flinkes Eichhörnchen',
        nameEn: 'Red Squirrel',
        hintDe: 'Huscht den Baumstamm hinauf, wenn du dich näherst',
        hintEn: 'Zips straight up tree trunks as you approach',
        firstDiscoveryBonusTp: 20
    },
    {
        id: 'wildlife_deer_ibex',
        category: 'WILDLIFE',
        icon: '🦌',
        nameDe: 'Wildtier (Reh / Hase / Steinbock)',
        nameEn: 'Trail Wildlife (Deer / Rabbit / Ibex)',
        hintDe: 'Rechtzeitig knipsen [F], bevor es davonhoppelt!',
        hintEn: 'Snap [F] before it bounds away down the trail!',
        firstDiscoveryBonusTp: 25
    },
    {
        id: 'wildlife_bush_critter',
        category: 'WILDLIFE',
        icon: '🦊',
        nameDe: 'Fuchs, Igel & Busch-Bewohner',
        nameEn: 'Fox & Hedgehog in the Brush',
        hintDe: 'Achte auf raschelnde Büsche am Wegesrand',
        hintEn: 'Watch rustling trailside bushes for shy critters',
        firstDiscoveryBonusTp: 25
    },
    {
        id: 'nature_waterfall',
        category: 'WILDLIFE',
        icon: '💦',
        nameDe: 'Fels-Wasserfall',
        nameEn: 'Cliffside Waterfall',
        hintDe: 'Rauschender Wasserfall in Wald-, Wiesen- & Alpen-Etappen',
        hintEn: 'Cascading waterfall in forest, meadow & alpine stages',
        firstDiscoveryBonusTp: 20
    },
    {
        id: 'nature_lake',
        category: 'WILDLIFE',
        icon: '🌊',
        nameDe: 'Glitzernder Bergsee',
        nameEn: 'Mirror Mountain Lake',
        hintDe: 'Liegt idyllisch in tiefen Talsenken entlang der Route',
        hintEn: 'Nestled calmly inside deep valley hollows along the way',
        firstDiscoveryBonusTp: 20
    },
    {
        id: 'nature_spring',
        category: 'WILDLIFE',
        icon: '💧',
        nameDe: 'Alpen-Quellbrunnen',
        nameEn: 'Alpine Spring Fountain',
        hintDe: 'Frische Trinkquelle am Trail-Rand',
        hintEn: 'Fresh wooden spring trough beside the trail',
        firstDiscoveryBonusTp: 15
    },

    // HIGHLIGHTS & ATMOSPHERE (6)
    {
        id: 'highlight_castle_ruin',
        category: 'HIGHLIGHTS',
        icon: '🏰',
        nameDe: 'Alte Burgruine',
        nameEn: 'Ancient Castle Ruin',
        hintDe: 'Verwitterte Ritterburg auf Hügelkämmen abseits der Städte',
        hintEn: 'Weathered hilltop castle ruin outside city stages',
        firstDiscoveryBonusTp: 30
    },
    {
        id: 'highlight_lookout_tower',
        category: 'HIGHLIGHTS',
        icon: '🗼',
        nameDe: 'Holz-Aussichtsturm',
        nameEn: 'Timber Lookout Tower',
        hintDe: 'Hoher Wander-Turm mit wehender Gipfelfahne',
        hintEn: 'Tall timber lookout tower flying a crimson pennant',
        firstDiscoveryBonusTp: 25
    },
    {
        id: 'highlight_summit',
        category: 'HIGHLIGHTS',
        icon: '✝️',
        nameDe: 'Gipfelkreuz-Panorama',
        nameEn: 'Summit Cross Vista',
        hintDe: 'Goldenes Gipfelkreuz auf steilen Bergkuppen',
        hintEn: 'Golden summit cross crowning steep hilltops',
        firstDiscoveryBonusTp: 20
    },
    {
        id: 'atmosphere_rainbow',
        category: 'HIGHLIGHTS',
        icon: '🌈',
        nameDe: 'Regenbogen nach dem Schauer',
        nameEn: 'Post-Rain Rainbow',
        hintDe: 'Erscheint am Himmel, wenn Regen bei Tageslicht aufklart!',
        hintEn: 'Arches across the sky when daytime rain clears up!',
        firstDiscoveryBonusTp: 35
    },
    {
        id: 'atmosphere_night',
        category: 'HIGHLIGHTS',
        icon: '🌌',
        nameDe: 'Sternennacht-Etappe',
        nameEn: 'Starry Night March',
        hintDe: 'Knipse bei Dunkelheit & Stirnlampen-Schein',
        hintEn: 'Capture the trail under starlight & headlamp glow',
        firstDiscoveryBonusTp: 20
    },
    {
        id: 'atmosphere_urban',
        category: 'HIGHLIGHTS',
        icon: '🏘️',
        nameDe: 'Fachwerk & Altstadt-Kulisse',
        nameEn: 'Timber Village & Old Town',
        hintDe: 'Fotografiere in Dorf- (Etappe #3+) oder Stadt-Etappen (#4+)',
        hintEn: 'Photograph charming village (#3+) or city (#4+) streets',
        firstDiscoveryBonusTp: 15
    }
];

export const FIELD_GUIDE_CATALOG: readonly FieldGuideMotifDef[] = [
    ...SIGNATURE_LANDMARKS.map((sig): FieldGuideMotifDef => ({
        id: sig.id,
        category: 'SIGNATURE',
        icon: sig.icon,
        nameDe: sig.nameDe,
        nameEn: sig.nameEn,
        hintDe: `Exklusiv auf Etappe #${sig.stageLevel} – ${sig.teaserDe}`,
        hintEn: `Exclusive to Stage #${sig.stageLevel} — ${sig.teaserEn}`,
        firstDiscoveryBonusTp: 30,
        stageLevel: sig.stageLevel
    })),
    ...WILDLIFE_AND_HIGHLIGHT_MOTIFS
];

export function getFieldGuideMotifById(id: string | undefined): FieldGuideMotifDef | null {
    if (!id) return null;
    return FIELD_GUIDE_CATALOG.find(m => m.id === id) ?? null;
}

export function getFieldGuideMotifName(def: FieldGuideMotifDef): string {
    return tr(def.nameDe, def.nameEn);
}

export function getFieldGuideMotifHint(def: FieldGuideMotifDef): string {
    return tr(def.hintDe, def.hintEn);
}

export function getFieldGuideCompletion(progress: Readonly<FieldGuideProgress>): {
    discovered: number;
    total: number;
    signaturesDiscovered: number;
    signaturesTotal: number;
} {
    let discovered = 0;
    let signaturesDiscovered = 0;
    let signaturesTotal = 0;

    for (const m of FIELD_GUIDE_CATALOG) {
        if (m.category === 'SIGNATURE') signaturesTotal++;
        if (progress[m.id]) {
            discovered++;
            if (m.category === 'SIGNATURE') signaturesDiscovered++;
        }
    }

    return {
        discovered,
        total: FIELD_GUIDE_CATALOG.length,
        signaturesDiscovered,
        signaturesTotal
    };
}

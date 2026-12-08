import { getLanguage, tr } from '../i18n/i18n';
import { deterministicHash } from '../utils/math';

export type CompanionId = 'hannes' | 'mira' | 'kaito' | 'freya' | 'mateo' | 'gerda';

export type CompanionGiftKind = 'PLASTER' | 'FLOW' | 'BATTERY' | 'WATER' | 'SNACK' | 'MORALE';

export type BondTier = 0 | 1 | 2 | 3;

export interface CompanionVisuals {
    skinCol: string;
    hairStyle: 'CAP' | 'PONYTAIL' | 'BUN' | 'BRAIDS' | 'HIJAB' | 'BEANIE';
    jacketCol: string;
    packCol: string;
    hatCol: string;
    badgeCol: string;
}

export interface CompanionDef {
    id: CompanionId;
    icon: string;
    name: string;
    nicknameDe: string;
    nicknameEn: string;
    bioDe: string;
    bioEn: string;
    perkDe: string;
    perkEn: string;
    giftKind: CompanionGiftKind;
    baseSpeed: number;
    visuals: CompanionVisuals;
    greetFirstDe: string;
    greetFirstEn: string;
    greetFriendDe: string;
    greetFriendEn: string;
    walkAlongDe: string;
    walkAlongEn: string;
}

export interface CompanionBondRecord {
    bondXp: number;
    encounters: number;
    helpedCount: number;
    lastStageSeen: number;
}

export type TrailFamilyProgress = Partial<Record<CompanionId, CompanionBondRecord>>;

export interface CompanionInteractionEvent {
    companionId: CompanionId;
    xpGain: number;
    wasHelp: boolean;
}

export const TRAIL_FAMILY_CATALOG: readonly CompanionDef[] = [
    {
        id: 'hannes',
        icon: '⛰️',
        name: 'Hannes',
        nicknameDe: 'Gipfel-Hannes',
        nicknameEn: 'Summit Hannes',
        bioDe: 'Alpen-Veteran aus dem Allgäu. Kennt jeden Steig und hat immer Ersatz-Pflaster dabei.',
        bioEn: 'Bavarian alpine veteran. Knows every ridge and always carries spare blister tape.',
        perkDe: 'Teilt 🩹 Pflaster · +2% MAX-Cap',
        perkEn: 'Shares 🩹 plaster · +2% MAX cap',
        giftKind: 'PLASTER',
        baseSpeed: 0.78,
        visuals: {
            skinCol: '#e0ac69',
            hairStyle: 'BEANIE',
            jacketCol: '#c85a32',
            packCol: '#5c4028',
            hatCol: '#2e3a42',
            badgeCol: '#ff9f43'
        },
        greetFirstDe: 'Servus! Ich bin Hannes — sieht man sich öfter?',
        greetFirstEn: 'Howdy! I’m Hannes — see you down the trail?',
        greetFriendDe: 'Servus! Starke Form heute — ein Stück zusammen?',
        greetFriendEn: 'Hey friend! Strong legs today — walk a stretch?',
        walkAlongDe: 'Kurz durchatmen am Berg, dann läuft’s!',
        walkAlongEn: 'Short steps on climbs, steady rhythm!'
    },
    {
        id: 'mira',
        icon: '⚡',
        name: 'Mira',
        nicknameDe: 'Ultraleicht-Mira',
        nicknameEn: 'Ultralight Mira',
        bioDe: 'Zählt jedes Gramm im Rucksack und zieht dich mit ihrem lockeren Tempo direkt in den Flow.',
        bioEn: 'Counts every gram in her pack and pulls you straight into a crisp hiking groove.',
        perkDe: 'Pacer-Flow · +35% Flow-Schwung',
        perkEn: 'Pacer flow · +35% Zone charge',
        giftKind: 'FLOW',
        baseSpeed: 0.96,
        visuals: {
            skinCol: '#f2ccb0',
            hairStyle: 'PONYTAIL',
            jacketCol: '#2a9d8f',
            packCol: '#2b343b',
            hatCol: '#3b2314',
            badgeCol: '#4ecdc4'
        },
        greetFirstDe: 'Hey, Mira! Dein Tempo gefällt mir — bleib dran!',
        greetFirstEn: 'Hey, I’m Mira! Love your pace — stay with me!',
        greetFriendDe: 'Na endlich! Komm, wir laufen zusammen im Flow!',
        greetFriendEn: 'There you are! Come on, let’s hit the Zone!',
        walkAlongDe: 'Schultern locker, Rhythmus halten — läuft!',
        walkAlongEn: 'Loose shoulders, smooth cadence — flying!'
    },
    {
        id: 'kaito',
        icon: '📸',
        name: 'Kaito',
        nicknameDe: 'Foto-Kaito',
        nicknameEn: 'Shutter Kaito',
        bioDe: 'Landschaftsfotograf mit Solar-Powerbank. Weiß immer, wo das beste Licht wartet.',
        bioEn: 'Mountain photographer with a solar bank. Always knows where the best light waits.',
        perkDe: '+20% Handy-Akku & Foto-Tipp',
        perkEn: '+20% phone battery & photo tip',
        giftKind: 'BATTERY',
        baseSpeed: 0.72,
        visuals: {
            skinCol: '#e8be96',
            hairStyle: 'CAP',
            jacketCol: '#d99b29',
            packCol: '#263038',
            hatCol: '#1f2933',
            badgeCol: '#ffd166'
        },
        greetFirstDe: 'Hi, ich bin Kaito! Tolles Licht heute auf dem Trail!',
        greetFirstEn: 'Hi, I’m Kaito! Incredible trail light today!',
        greetFriendDe: 'Hey! Mein Solar-Akku ist voll — brauchst du Saft?',
        greetFriendEn: 'Hey! Solar bank’s full — need a quick charge?',
        walkAlongDe: 'Vergiss [F] nicht, das Panorama hier ist Gold!',
        walkAlongEn: 'Don’t forget [F], this light is pure gold!'
    },
    {
        id: 'freya',
        icon: '🌿',
        name: 'Freya',
        nicknameDe: 'Kräuter-Freya',
        nicknameEn: 'Herbal Freya',
        bioDe: 'Botanikerin mit dampfendem Bergkräuter-Tee. Hilft gegen Kälte, Durst und Kopfhänger.',
        bioEn: 'Botanist carrying steaming mountain herbal tea. Cures chill, thirst, and slumps.',
        perkDe: 'Heißer Bergtee (+1 💧 · wärmt)',
        perkEn: 'Hot herbal tea (+1 💧 · warms)',
        giftKind: 'WATER',
        baseSpeed: 0.74,
        visuals: {
            skinCol: '#ffe0c8',
            hairStyle: 'BRAIDS',
            jacketCol: '#3d7a4f',
            packCol: '#69442b',
            hatCol: '#c47a38',
            badgeCol: '#a3d977'
        },
        greetFirstDe: 'Hallo! Ich bin Freya — riechst du den wilden Thymian?',
        greetFirstEn: 'Hello! I’m Freya — smell that wild mountain thyme?',
        greetFriendDe: 'Schön dich zu sehen! Hier, ein Schluck Bergtee!',
        greetFriendEn: 'So good to see you! Here, have some hot tea!',
        walkAlongDe: 'Der Wald gibt Kraft zurück, wenn man hinhört.',
        walkAlongEn: 'The trail always gives back when you listen.'
    },
    {
        id: 'mateo',
        icon: '🥾',
        name: 'Mateo',
        nicknameDe: 'Globetrotter Mateo',
        nicknameEn: 'Globetrotter Mateo',
        bioDe: 'Weitwanderer aus Patagonien. Bäckt die legendärsten Hafer-Riegel der gesamten Route.',
        bioEn: 'Thru-hiker from Patagonia. Bakes the most legendary oat trail bars on the route.',
        perkDe: 'Teilt +1 🍫 Hafer-Riegel',
        perkEn: 'Shares +1 🍫 trail snack',
        giftKind: 'SNACK',
        baseSpeed: 0.80,
        visuals: {
            skinCol: '#c68642',
            hairStyle: 'BEANIE',
            jacketCol: '#3d6b8c',
            packCol: '#8c4227',
            hatCol: '#d94136',
            badgeCol: '#7cd1ff'
        },
        greetFirstDe: 'Hola! Mateo — wir teilen uns wohl dieselbe Etappe!',
        greetFirstEn: 'Hola! I’m Mateo — guess we share this trail!',
        greetFriendDe: 'Amigo! Ich hab noch frische Hafer-Riegel dabei!',
        greetFriendEn: 'Amigo! Still got fresh homemade oat bars!',
        walkAlongDe: 'Kilometer für Kilometer — am Ende zählen die Geschichten!',
        walkAlongEn: 'Mile by mile — in the end it’s all about the stories!'
    },
    {
        id: 'gerda',
        icon: '🔥',
        name: 'Oma Gerda',
        nicknameDe: 'Alpen-Legende',
        nicknameEn: 'Alpine Legend',
        bioDe: 'Mit 72 Jahren schon dreimal über die Alpen. Ihre gute Laune vertreibt jedes Tief sofort.',
        bioEn: '72 years young and crossed the Alps thrice. Her cheer erases any mental slump instantly.',
        perkDe: '+3% MAX-Cap & vertreibt Tief',
        perkEn: '+3% MAX cap & clears slump',
        giftKind: 'MORALE',
        baseSpeed: 0.70,
        visuals: {
            skinCol: '#f2ccb0',
            hairStyle: 'BUN',
            jacketCol: '#b83a30',
            packCol: '#4a3525',
            hatCol: '#d6dce0',
            badgeCol: '#ff6b6b'
        },
        greetFirstDe: 'Grüß Gott! Oma Gerda — lass dich bloß nicht überholen!',
        greetFirstEn: 'Hello dear! Grandma Gerda — don’t let me pass you!',
        greetFriendDe: 'Ach, mein Lieblings-Wanderkind! Kopf hoch & weiter!',
        greetFriendEn: 'Oh, my favorite trail buddy! Chin up & keep rolling!',
        walkAlongDe: 'Wer langsam losgeht, kommt am weitesten!',
        walkAlongEn: 'Start steady and you’ll outlast everyone!'
    }
];

export function getCompanionById(id: CompanionId): CompanionDef {
    return TRAIL_FAMILY_CATALOG.find(c => c.id === id) ?? TRAIL_FAMILY_CATALOG[0];
}

export function getCompanionNickname(def: CompanionDef): string {
    return getLanguage() === 'en' ? def.nicknameEn : def.nicknameDe;
}

export function getCompanionBio(def: CompanionDef): string {
    return getLanguage() === 'en' ? def.bioEn : def.bioDe;
}

export function getCompanionPerk(def: CompanionDef): string {
    return getLanguage() === 'en' ? def.perkEn : def.perkDe;
}

export function getCompanionGreeting(def: CompanionDef, tier: BondTier): string {
    const isEn = getLanguage() === 'en';
    if (tier >= 1) return isEn ? def.greetFriendEn : def.greetFriendDe;
    return isEn ? def.greetFirstEn : def.greetFirstDe;
}

export function getCompanionWalkLine(def: CompanionDef): string {
    return getLanguage() === 'en' ? def.walkAlongEn : def.walkAlongDe;
}

/**
 * Bond Tiers:
 * 0 = Stranger (0 XP)
 * 1 = Trail Buddy (1-2 XP, ★☆☆)
 * 2 = Companion (3-5 XP, ★★☆)
 * 3 = Trail Family (6+ XP, ★★★)
 */
export function getCompanionBondTier(bondXp: number): BondTier {
    if (bondXp >= 6) return 3;
    if (bondXp >= 3) return 2;
    if (bondXp >= 1) return 1;
    return 0;
}

export function getNextBondTierXp(bondXp: number): number | null {
    if (bondXp < 1) return 1;
    if (bondXp < 3) return 3;
    if (bondXp < 6) return 6;
    return null;
}

export function getBondTierLabel(tier: BondTier): string {
    if (tier === 3) return tr('★★★ TRAIL-FAMILIE', '★★★ TRAIL FAMILY');
    if (tier === 2) return tr('★★☆ WEGGEFÄHRTE', '★★☆ COMPANION');
    if (tier === 1) return tr('★☆☆ BEKANNTER', '★☆☆ TRAIL BUDDY');
    return tr('☆☆☆ NEUE BEGEGNUNG', '☆☆☆ FIRST MEETING');
}

export function getBondStarsString(tier: BondTier): string {
    return '★'.repeat(tier) + '☆'.repeat(3 - tier);
}

/**
 * Deterministically picks 1-3 recurring Trail-Familie members for a stage so every hike
 * feels calm & spacious (1 buddy on regular stages, 2 on long, 3 on 80+ km ultras).
 */
export function pickStageCompanions(stageLevel: number, distanceKm: number): CompanionDef[] {
    const count = distanceKm >= 80 ? 3 : (distanceKm >= 34 ? 2 : 1);
    const total = TRAIL_FAMILY_CATALOG.length;

    // Early stages #1..#6 introduce all 6 Trail-Familie members cleanly, one per stage!
    if (stageLevel >= 1 && stageLevel <= total && count === 1) {
        return [TRAIL_FAMILY_CATALOG[stageLevel - 1]];
    }

    const chosen: CompanionDef[] = [];
    const baseIdx = Math.floor(deterministicHash(stageLevel * 19.7 + 3.1) * total);

    for (let i = 0; i < count; i++) {
        const idx = (baseIdx + i * 2 + (stageLevel % 3)) % total;
        const candidate = TRAIL_FAMILY_CATALOG[idx];
        if (!chosen.some(c => c.id === candidate.id)) {
            chosen.push(candidate);
        }
    }
    return chosen;
}

export function recordCompanionInteraction(
    progress: TrailFamilyProgress,
    id: CompanionId,
    stageLevel: number,
    xpGain: number,
    wasHelp: boolean
): {
    updated: TrailFamilyProgress;
    oldTier: BondTier;
    newTier: BondTier;
    record: CompanionBondRecord;
} {
    const prev = progress[id] ?? { bondXp: 0, encounters: 0, helpedCount: 0, lastStageSeen: 0 };
    const oldTier = getCompanionBondTier(prev.bondXp);
    const record: CompanionBondRecord = {
        bondXp: prev.bondXp + Math.max(1, xpGain),
        encounters: prev.encounters + 1,
        helpedCount: prev.helpedCount + (wasHelp ? 1 : 0),
        lastStageSeen: Math.max(prev.lastStageSeen, stageLevel)
    };
    const newTier = getCompanionBondTier(record.bondXp);
    return {
        updated: { ...progress, [id]: record },
        oldTier,
        newTier,
        record
    };
}

export function getTrailFamilySummary(progress: TrailFamilyProgress): {
    metCount: number;
    familyTierCount: number;
    totalCount: number;
} {
    let metCount = 0;
    let familyTierCount = 0;
    for (const def of TRAIL_FAMILY_CATALOG) {
        const rec = progress[def.id];
        if (rec && rec.encounters > 0) {
            metCount++;
            if (getCompanionBondTier(rec.bondXp) >= 3) {
                familyTierCount++;
            }
        }
    }
    return { metCount, familyTierCount, totalCount: TRAIL_FAMILY_CATALOG.length };
}

export function normalizeTrailFamilyProgress(raw: unknown): TrailFamilyProgress {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const validIds = new Set<string>(TRAIL_FAMILY_CATALOG.map(c => c.id));
    const result: TrailFamilyProgress = {};
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
        if (!validIds.has(k) || !v || typeof v !== 'object') continue;
        const obj = v as Partial<CompanionBondRecord>;
        result[k as CompanionId] = {
            bondXp: Math.max(0, Math.floor(Number(obj.bondXp) || 0)),
            encounters: Math.max(0, Math.floor(Number(obj.encounters) || 0)),
            helpedCount: Math.max(0, Math.floor(Number(obj.helpedCount) || 0)),
            lastStageSeen: Math.max(0, Math.floor(Number(obj.lastStageSeen) || 0))
        };
    }
    return result;
}

import { GAME_CONFIG } from '../config/gameConfig';
import { tr } from '../i18n/i18n';

export type SignatureLandmarkId =
    | 'sig_viaduct'
    | 'sig_windmill'
    | 'sig_fairytale_castle'
    | 'sig_triumph_arch'
    | 'sig_stone_circle'
    | 'sig_leaning_tower'
    | 'sig_iron_tower'
    | 'sig_lighthouse'
    | 'sig_crimson_torii'
    | 'sig_glacier_observatory'
    | 'sig_ancient_colonnade'
    | 'sig_sky_bridge'
    | 'sig_golden_pagoda'
    | 'sig_basalt_monolith'
    | 'sig_vintage_ferris'
    | 'sig_crystal_grotto'
    | 'sig_steam_viaduct'
    | 'sig_summit_colossus'
    | 'sig_aurora_dome'
    | 'sig_legend_crown';

export interface SignatureLandmarkDef {
    id: SignatureLandmarkId;
    stageLevel: number;
    icon: string;
    nameDe: string;
    nameEn: string;
    teaserDe: string;
    teaserEn: string;
    photoBonusTp: number;
    visitBonusTp: number;
    /** Fractional stage position (0.42..0.64) where this one-of-a-kind landmark stands. */
    positionRatio: number;
}

/**
 * Hand-curated roster of 20 unique world-wonder / sightseeing highlights distributed irregularly
 * from Stage #1 all the way to the grand Stage #100 finale (e.g. "Der Eiserne Turm" on #12,
 * "Nostalgie-Riesenrad" on #63, "Krone der 100 Gipfel" on #100). Always announced before starting.
 */
export const SIGNATURE_LANDMARKS: readonly SignatureLandmarkDef[] = [
    {
        id: 'sig_viaduct',
        stageLevel: 1,
        icon: '🌉',
        nameDe: 'Altes Forst-Viadukt',
        nameEn: 'Old Forest Viaduct',
        teaserDe: 'Moosbewachsener historischer 3-Bogen-Steinviadukt mitten im Wald',
        teaserEn: 'Moss-covered historic 3-arch stone railway viaduct deep in the woods',
        photoBonusTp: 50,
        visitBonusTp: 25,
        positionRatio: 0.44
    },
    {
        id: 'sig_windmill',
        stageLevel: 2,
        icon: '🌬️',
        nameDe: 'Historische Windmühle',
        nameEn: 'Historic Windmill',
        teaserDe: 'Knarrende Holz-Windmühle mit drehenden Flügeln über der Sonnenalm',
        teaserEn: 'Creaking timber windmill with turning sails overlooking the meadow',
        photoBonusTp: 50,
        visitBonusTp: 25,
        positionRatio: 0.48
    },
    {
        id: 'sig_fairytale_castle',
        stageLevel: 3,
        icon: '🏰',
        nameDe: 'Märchenschloss am Fels',
        nameEn: 'Fairytale Cliff Palace',
        teaserDe: 'Strahlend weißes Turmschloss mit blauen Spitzdächern hoch über dem Dorf',
        teaserEn: 'Gleaming white fairytale palace with royal-blue spires above the village',
        photoBonusTp: 55,
        visitBonusTp: 25,
        positionRatio: 0.52
    },
    {
        id: 'sig_triumph_arch',
        stageLevel: 4,
        icon: '🏛️',
        nameDe: 'Großer Triumphbogen',
        nameEn: 'Grand Triumphal Arch',
        teaserDe: 'Monumentaler Sandstein-Triumphbogen mit ewiger Flamme im Herzen der Altstadt',
        teaserEn: 'Monumental sandstone triumphal arch with eternal flame in the old quarter',
        photoBonusTp: 55,
        visitBonusTp: 25,
        positionRatio: 0.49
    },
    {
        id: 'sig_stone_circle',
        stageLevel: 6,
        icon: '🗿',
        nameDe: 'Megalith-Steinkreis',
        nameEn: 'Ancient Stone Circle',
        teaserDe: 'Jahrtausendealter mystischer Steinkreis mit leuchtenden Sonnenrunen',
        teaserEn: 'Millennia-old mystical stone megalith ring bathed in golden shafts',
        photoBonusTp: 60,
        visitBonusTp: 30,
        positionRatio: 0.54
    },
    {
        id: 'sig_leaning_tower',
        stageLevel: 9,
        icon: '🔔',
        nameDe: 'Schiefer Marmorturm',
        nameEn: 'Leaning Marble Tower',
        teaserDe: 'Berühmter schräger weißer Glockenturm mit Arkaden-Bögen',
        teaserEn: 'Famous tilted white marble bell tower lined with colonnade arches',
        photoBonusTp: 65,
        visitBonusTp: 30,
        positionRatio: 0.51
    },
    {
        id: 'sig_iron_tower',
        stageLevel: 12,
        icon: '🗼',
        nameDe: 'Der Eiserne Turm',
        nameEn: 'The Iron Lattice Tower',
        teaserDe: 'Legendäres 300-Meter-Stahlgitter-Wahrzeichen mit leuchtender Spitze – nur auf Tour #12!',
        teaserEn: 'Legendary iron lattice monument with glowing beacon spire — exclusive to Stage #12!',
        photoBonusTp: 75,
        visitBonusTp: 35,
        positionRatio: 0.53
    },
    {
        id: 'sig_lighthouse',
        stageLevel: 16,
        icon: '🚨',
        nameDe: 'Rot-Weißer Leuchtturm',
        nameEn: 'Red-White Beacon Lighthouse',
        teaserDe: 'Hoch aufragender gestreifter Leuchtturm mit kreisendem Lichtstrahl',
        teaserEn: 'Towering striped cliffside lighthouse sweeping the horizon with light',
        photoBonusTp: 75,
        visitBonusTp: 35,
        positionRatio: 0.55
    },
    {
        id: 'sig_crimson_torii',
        stageLevel: 22,
        icon: '⛩️',
        nameDe: 'Purpur-Gipfeltor',
        nameEn: 'Crimson Summit Torii',
        teaserDe: 'Leuchtend rotes Schreintor mit Steinlaternen auf dem Höhenpass',
        teaserEn: 'Vermilion ceremonial mountain gate flanked by glowing stone lanterns',
        photoBonusTp: 85,
        visitBonusTp: 40,
        positionRatio: 0.56
    },
    {
        id: 'sig_glacier_observatory',
        stageLevel: 30,
        icon: '🔭',
        nameDe: 'Gletscher-Sternwarte',
        nameEn: 'Glacier Observatory',
        teaserDe: 'Hochalpine weiße Forschungs-Kuppel unter dem ewigen Eis',
        teaserEn: 'High-alpine gleaming observatory dome perched amid eternal snows',
        photoBonusTp: 100,
        visitBonusTp: 45,
        positionRatio: 0.58
    },
    {
        id: 'sig_ancient_colonnade',
        stageLevel: 35,
        icon: '🏛️',
        nameDe: 'Versunkener Säulentempel',
        nameEn: 'Sunken Temple Colonnade',
        teaserDe: 'Efeuumrankte Marmor-Säulenhalle mit goldenem Giebel mitten im Hochland',
        teaserEn: 'Ivy-draped marble temple colonnade with golden pediment in the highlands',
        photoBonusTp: 105,
        visitBonusTp: 45,
        positionRatio: 0.46
    },
    {
        id: 'sig_sky_bridge',
        stageLevel: 41,
        icon: '🌉',
        nameDe: 'Nebel-Hängebrücke',
        nameEn: 'Cloud Suspension Bridge',
        teaserDe: 'Spektakuläre rote Hängebrücke mit wehenden Gebetsfahnen über der Schlucht',
        teaserEn: 'Dramatic crimson suspension bridge strung with fluttering mountain flags',
        photoBonusTp: 110,
        visitBonusTp: 45,
        positionRatio: 0.52
    },
    {
        id: 'sig_golden_pagoda',
        stageLevel: 48,
        icon: '🏯',
        nameDe: 'Goldene Bergpagode',
        nameEn: 'Golden Mountain Pagoda',
        teaserDe: 'Fünfstöckige Tempel-Pagode mit geschwungenen Dächern und warmen Laternen',
        teaserEn: 'Five-tier mountain pagoda with curved eaves and warm paper lanterns',
        photoBonusTp: 115,
        visitBonusTp: 50,
        positionRatio: 0.54
    },
    {
        id: 'sig_basalt_monolith',
        stageLevel: 55,
        icon: '🌋',
        nameDe: 'Vulkan-Basaltobelisk',
        nameEn: 'Volcanic Basalt Obelisk',
        teaserDe: 'Gewaltiger schwarzer Basalt-Monolith mit glühenden Bernstein-Adern',
        teaserEn: 'Towering black volcanic monolith veined with glowing amber fissures',
        photoBonusTp: 120,
        visitBonusTp: 50,
        positionRatio: 0.49
    },
    {
        id: 'sig_vintage_ferris',
        stageLevel: 63,
        icon: '🎡',
        nameDe: 'Nostalgie-Riesenrad',
        nameEn: 'Vintage Ferris Wheel',
        teaserDe: 'Gemächlich drehendes Lichter-Riesenrad mit bunten Holzgondeln am Horizont',
        teaserEn: 'Slowly turning fairground Ferris wheel with glowing vintage cabins',
        photoBonusTp: 125,
        visitBonusTp: 50,
        positionRatio: 0.51
    },
    {
        id: 'sig_crystal_grotto',
        stageLevel: 71,
        icon: '💎',
        nameDe: 'Kristall-Eisgrotte',
        nameEn: 'Crystal Ice Cavern',
        teaserDe: 'Funkelnde azurblaue Gletscherkristalle, die von innen heraus leuchten',
        teaserEn: 'Towering faceted sapphire glacier crystals glowing from within',
        photoBonusTp: 130,
        visitBonusTp: 55,
        positionRatio: 0.56
    },
    {
        id: 'sig_steam_viaduct',
        stageLevel: 79,
        icon: '🚂',
        nameDe: 'Dampflok-Bergviadukt',
        nameEn: 'Heritage Steam Viaduct',
        teaserDe: 'Alte Gebirgsbahn-Brücke, über die eine historische Dampflok schnauft',
        teaserEn: 'Grand mountain stone viaduct crossed by a puffing heritage steam train',
        photoBonusTp: 135,
        visitBonusTp: 55,
        positionRatio: 0.47
    },
    {
        id: 'sig_summit_colossus',
        stageLevel: 87,
        icon: '🗿',
        nameDe: 'Gipfelwächter-Koloss',
        nameEn: 'Summit Guardian Colossus',
        teaserDe: 'Monumentale Bronze-Statue eines Ur-Wanderers mit leuchtender Laterne',
        teaserEn: 'Colossal weathered bronze wanderer statue holding a bright summit beacon',
        photoBonusTp: 145,
        visitBonusTp: 60,
        positionRatio: 0.55
    },
    {
        id: 'sig_aurora_dome',
        stageLevel: 94,
        icon: '🌌',
        nameDe: 'Polarlicht-Glaskuppel',
        nameEn: 'Aurora Glass Conservatory',
        teaserDe: 'Viktorianisches Glas-Palmenhaus unter tanzenden smaragdgrünen Polarlichtern',
        teaserEn: 'Ornate Victorian glass dome shimmering beneath emerald aurora ribbons',
        photoBonusTp: 160,
        visitBonusTp: 65,
        positionRatio: 0.53
    },
    {
        id: 'sig_legend_crown',
        stageLevel: 100,
        icon: '👑',
        nameDe: 'Krone der 100 Gipfel',
        nameEn: 'Crown of the 100th Peak',
        teaserDe: 'Legendäres goldenes Gipfel-Monument mit ewiger Flamme – nur auf Etappe #100!',
        teaserEn: 'Legendary gilded summit monument with eternal beacon — exclusive to Stage #100!',
        photoBonusTp: 250,
        visitBonusTp: 100,
        positionRatio: 0.58
    }
];

export function getSignatureLandmarkForLevel(level: number): SignatureLandmarkDef | null {
    return SIGNATURE_LANDMARKS.find(l => l.stageLevel === level) ?? null;
}

export function getSignatureLandmarkName(def: SignatureLandmarkDef): string {
    return tr(def.nameDe, def.nameEn);
}

export function getSignatureLandmarkTeaser(def: SignatureLandmarkDef): string {
    return tr(def.teaserDe, def.teaserEn);
}

/**
 * Computes the deterministic world X coordinate of a stage's signature landmark,
 * nudged cleanly away from 5-km signs and aid stations so it always gets an uncluttered vista.
 */
export function getSignatureLandmarkWorldX(
    landmark: SignatureLandmarkDef,
    targetDistanceKm: number,
    activeVpList: readonly number[] = []
): number {
    const startX = GAME_CONFIG.player.startX;
    let km = Math.max(2.4, Math.min(targetDistanceKm - 2.2, targetDistanceKm * landmark.positionRatio));
    // Avoid landing directly on a 5-km post or VP kilometer
    for (let guard = 0; guard < 12; guard++) {
        const nearestWhole = Math.round(km);
        const nearVp = activeVpList.some(vp => Math.abs(km - vp) < 0.45);
        const nearFive = nearestWhole > 0 && nearestWhole % 5 === 0 && Math.abs(km - nearestWhole) < 0.35;
        if (!nearVp && !nearFive) break;
        km += 0.55;
    }
    return Math.round(startX + km * 1000);
}

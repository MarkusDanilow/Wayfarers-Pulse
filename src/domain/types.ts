import type { LandscapeTheme } from '../config/landscapeThemes';

export type WeatherType = 'CLEAR' | 'MIST' | 'RAIN' | 'STORM';

export type BodyGenderStyle = 'FEMALE' | 'MALE' | 'NEUTRAL';

export type HairOrHeadgearStyle =
    | 'PONYTAIL'
    | 'BUN'
    | 'LONG'
    | 'CURLY'
    | 'SHORT'
    | 'HEADBAND'
    | 'CAP'
    | 'BEANIE';

export interface PlayerAppearance {
    bodyType: BodyGenderStyle;
    skinTone: string;
    hairStyle: HairOrHeadgearStyle;
    hairColor: string;
    jacketColor: string;
    pantsColor: string;
    packColor: string;
    shoeColor: string;
}

export interface PlayerUpgrades {
    shoeLevel: number;
    cardioLevel: number;
    packLevel: number;
    weatherLevel: number;
}

export interface CapturedPhoto {
    dataUrl: string;
    label: string;
    bonusTp: number;
    motifId?: string;
    distanceKm?: number;
    capturedAt?: number;
}

export interface GalleryPhotoRecord {
    id: string;
    /** Stage number 1..100, or 0 for Free Training */
    stageLevel: number;
    stageTitle: string;
    biomeIcon: string;
    label: string;
    bonusTp: number;
    motifId?: string;
    distanceKm: number;
    capturedAt: number;
    dataUrl: string;
}

export interface PlayerNotification {
    id: number;
    text: string;
    color: string;
    timer: number;
    maxTimer: number;
}

export type PlayerActionType = 'NONE' | 'DRINK' | 'EAT' | 'BOOST' | 'PLASTER' | 'CRISIS';

export interface HikingEventConfig {
    id: string;
    level: number;
    title: string;
    regionName: string;
    landscapeTheme: LandscapeTheme;
    subtitle: string;
    distanceKm: number;
    elevationHm: number;
    maxTimeSeconds: number;
    baseRewardTp: number;
}

export interface GameOverStats {
    distanceKm: number;
    elapsedSeconds: number;
    elevationHm: number;
    karmaCount: number;
    karmaTp: number;
    discoveryCount: number;
    discoveryTp: number;
    wildlifeCount: number;
    maxHeartRate: number;
    photoCount: number;
    photoTp: number;
    capturedPhotos: CapturedPhoto[];
    navSuccessCount: number;
    offTrackCount: number;
    flowZoneMeters?: number;
    flowZoneMaxStreakMeters?: number;
    flowZoneTp?: number;
    companionEncountersCount?: number;
    reason: 'EXHAUSTED' | 'TIMEOUT' | 'FINISHED';
}

export interface PauseSnapshot {
    walkedKm: number;
    bonusTp: number;
    earnedNowTp: number;
    targetDistanceKm?: number;
    vpKmList: number[];
}

export interface NavStatus {
    activeJunction: boolean;
    junctionMeters: number;
    offTrackMeters: number;
    battery: number;
}

export interface CoachTip {
    id: string;
    icon: string;
    title: string;
    bullet1: string;
    bullet2: string;
    actionRule: string;
    borderCol: string;
}

export interface TerrainSampler {
    getOffset(): number;
    getHeightAt(worldX: number, baseHeight: number): number;
    getSlopeAt(worldX: number, baseHeight: number): number;
}

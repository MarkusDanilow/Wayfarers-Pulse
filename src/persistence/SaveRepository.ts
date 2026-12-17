import { normalizeAppearance } from '../domain/appearance';
import type { FieldGuideProgress } from '../domain/fieldGuide';
import {
    normalizeLoadout,
    normalizeOwnedGear,
    type OwnedGearInventory,
    type PackLoadout
} from '../domain/gearCatalog';
import { normalizeUpgrades } from '../domain/upgrades';
import { normalizeTrailFamilyProgress, type TrailFamilyProgress } from '../domain/trailFamily';
import type { PlayerAppearance, PlayerUpgrades } from '../domain/types';

export interface StorageLike {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem(key: string): void;
}

/**
 * Exact legacy localStorage keys preserved 1:1 for zero savegame loss,
 * plus forward-compatible keys for gear wardrobe, default loadout, and Field Guide progress.
 */
export const STORAGE_KEYS = {
    level: 'wanderer_player_level_v2',
    trailPoints: 'wanderer_trail_points_v2',
    stageStars: 'wanderer_stage_stars_v1',
    bestTimes: 'wanderer_stage_best_times_v1',
    charCreated: 'wanderer_char_initialized_v1',
    appearance: 'wanderer_appearance_v4',
    appearanceLegacyV3: 'wanderer_appearance_v3',
    upgrades: 'wanderer_upgrades_v1',
    seenCoachTips: 'wanderer_seen_coach_tips_v2',
    musicMuted: 'wanderer_music_muted',
    ownedGear: 'wanderer_owned_gear_v1',
    defaultLoadout: 'wanderer_default_loadout_v1',
    fieldGuide: 'wanderer_field_guide_v1',
    trailFamily: 'wanderer_trail_family_v1',
    introCompleted: 'wanderer_intro_completed_v1'
} as const;

export interface PlayerProgressState {
    playerLevel: number;
    trailPoints: number;
    stageStars: Record<number, number>;
    bestStageTimes: Record<number, number>;
    hasCreatedCharacter: boolean;
    appearance: PlayerAppearance;
    upgrades: PlayerUpgrades;
    ownedGear: OwnedGearInventory;
    defaultLoadout: PackLoadout;
    fieldGuide: FieldGuideProgress;
    trailFamily: TrailFamilyProgress;
}

class NoopStorage implements StorageLike {
    getItem(): string | null { return null; }
    setItem(): void { }
    removeItem(): void { }
}

function resolveDefaultStorage(): StorageLike {
    try {
        if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
            return globalThis.localStorage;
        }
    } catch { }
    return new NoopStorage();
}

export class SaveRepository {
    private readonly storage: StorageLike;

    constructor(storage?: StorageLike) {
        this.storage = storage ?? resolveDefaultStorage();
    }

    public loadProgress(): PlayerProgressState {
        const savedLvl = parseInt(this.safeGet(STORAGE_KEYS.level) || '1', 10);
        const playerLevel = Number.isNaN(savedLvl) || savedLvl < 1 ? 1 : savedLvl;

        const savedTp = parseInt(this.safeGet(STORAGE_KEYS.trailPoints) || '0', 10);
        const trailPoints = Number.isNaN(savedTp) || savedTp < 0 ? 0 : savedTp;

        const hasCreatedCharacter = this.safeGet(STORAGE_KEYS.charCreated) === 'true';

        let stageStars: Record<number, number> = {};
        let bestStageTimes: Record<number, number> = {};
        try {
            const rawStars = this.safeGet(STORAGE_KEYS.stageStars);
            if (rawStars) stageStars = JSON.parse(rawStars);
            const rawTimes = this.safeGet(STORAGE_KEYS.bestTimes);
            if (rawTimes) bestStageTimes = JSON.parse(rawTimes);
        } catch { }

        const ownedGear = this.loadOwnedGear();
        return {
            playerLevel,
            trailPoints,
            stageStars,
            bestStageTimes,
            hasCreatedCharacter,
            appearance: this.loadAppearance(),
            upgrades: this.loadUpgrades(),
            ownedGear,
            defaultLoadout: this.loadDefaultLoadout(ownedGear),
            fieldGuide: this.loadFieldGuide(),
            trailFamily: this.loadTrailFamily()
        };
    }

    public saveProgress(
        state: Omit<PlayerProgressState, 'hasCreatedCharacter' | 'ownedGear' | 'defaultLoadout' | 'fieldGuide' | 'trailFamily'> & {
            hasCreatedCharacter?: boolean;
            ownedGear?: OwnedGearInventory;
            defaultLoadout?: PackLoadout;
            fieldGuide?: FieldGuideProgress;
            trailFamily?: TrailFamilyProgress;
        }
    ): void {
        this.safeSet(STORAGE_KEYS.level, state.playerLevel.toString());
        this.safeSet(STORAGE_KEYS.trailPoints, state.trailPoints.toString());
        this.safeSet(STORAGE_KEYS.stageStars, JSON.stringify(state.stageStars));
        this.safeSet(STORAGE_KEYS.bestTimes, JSON.stringify(state.bestStageTimes));
        if (state.hasCreatedCharacter !== undefined) {
            this.safeSet(STORAGE_KEYS.charCreated, state.hasCreatedCharacter ? 'true' : 'false');
        }
        this.saveAppearance(state.appearance);
        this.saveUpgrades(state.upgrades);
        if (state.ownedGear) this.saveOwnedGear(state.ownedGear);
        if (state.defaultLoadout) this.saveDefaultLoadout(state.defaultLoadout);
        if (state.fieldGuide) this.saveFieldGuide(state.fieldGuide);
        if (state.trailFamily) this.saveTrailFamily(state.trailFamily);
    }

    public markCharacterCreated(): void {
        this.safeSet(STORAGE_KEYS.charCreated, 'true');
    }

    public hasCompletedIntro(): boolean {
        const raw = this.safeGet(STORAGE_KEYS.introCompleted);
        if (raw !== null) return raw === 'true';
        return this.safeGet(STORAGE_KEYS.charCreated) === 'true';
    }

    public markIntroCompleted(): void {
        this.safeSet(STORAGE_KEYS.introCompleted, 'true');
    }

    public loadAppearance(): PlayerAppearance {
        try {
            const raw = this.safeGet(STORAGE_KEYS.appearance) || this.safeGet(STORAGE_KEYS.appearanceLegacyV3);
            if (raw) {
                return normalizeAppearance(JSON.parse(raw));
            }
        } catch { }
        return normalizeAppearance(null);
    }

    public saveAppearance(appearance: PlayerAppearance): void {
        this.safeSet(STORAGE_KEYS.appearance, JSON.stringify(appearance));
    }

    public loadUpgrades(): PlayerUpgrades {
        try {
            const raw = this.safeGet(STORAGE_KEYS.upgrades);
            if (raw) {
                return normalizeUpgrades(JSON.parse(raw));
            }
        } catch { }
        return normalizeUpgrades(null);
    }

    public saveUpgrades(upgrades: PlayerUpgrades): void {
        this.safeSet(STORAGE_KEYS.upgrades, JSON.stringify(upgrades));
    }

    public loadSeenCoachTips(): Set<string> {
        const result = new Set<string>();
        try {
            const raw = this.safeGet(STORAGE_KEYS.seenCoachTips);
            if (raw) {
                const parsed: unknown = JSON.parse(raw);
                if (Array.isArray(parsed)) {
                    parsed.forEach(id => {
                        if (typeof id === 'string') result.add(id);
                    });
                }
            }
        } catch { }
        return result;
    }

    public saveSeenCoachTips(tips: ReadonlySet<string>): void {
        this.safeSet(STORAGE_KEYS.seenCoachTips, JSON.stringify(Array.from(tips)));
    }

    public clearSeenCoachTips(): void {
        this.safeRemove(STORAGE_KEYS.seenCoachTips);
    }

    public loadMusicMuted(): boolean {
        return this.safeGet(STORAGE_KEYS.musicMuted) === 'true';
    }

    public saveMusicMuted(muted: boolean): void {
        this.safeSet(STORAGE_KEYS.musicMuted, muted ? 'true' : 'false');
    }

    public loadOwnedGear(): OwnedGearInventory {
        try {
            const raw = this.safeGet(STORAGE_KEYS.ownedGear);
            if (raw) return normalizeOwnedGear(JSON.parse(raw));
        } catch { }
        return normalizeOwnedGear(null);
    }

    public saveOwnedGear(gear: OwnedGearInventory): void {
        this.safeSet(STORAGE_KEYS.ownedGear, JSON.stringify(gear));
    }

    public loadDefaultLoadout(owned = this.loadOwnedGear()): PackLoadout {
        try {
            const raw = this.safeGet(STORAGE_KEYS.defaultLoadout);
            if (raw) return normalizeLoadout(JSON.parse(raw), owned);
        } catch { }
        return normalizeLoadout(null, owned);
    }

    public saveDefaultLoadout(loadout: PackLoadout): void {
        this.safeSet(STORAGE_KEYS.defaultLoadout, JSON.stringify(loadout));
    }

    public loadFieldGuide(): FieldGuideProgress {
        try {
            const raw = this.safeGet(STORAGE_KEYS.fieldGuide);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                    return parsed as FieldGuideProgress;
                }
            }
        } catch { }
        return {};
    }

    public saveFieldGuide(progress: FieldGuideProgress): void {
        this.safeSet(STORAGE_KEYS.fieldGuide, JSON.stringify(progress));
    }

    public loadTrailFamily(): TrailFamilyProgress {
        try {
            const raw = this.safeGet(STORAGE_KEYS.trailFamily);
            if (raw) return normalizeTrailFamilyProgress(JSON.parse(raw));
        } catch { }
        return {};
    }

    public saveTrailFamily(progress: TrailFamilyProgress): void {
        this.safeSet(STORAGE_KEYS.trailFamily, JSON.stringify(progress));
    }

    private safeGet(key: string): string | null {
        try {
            return this.storage.getItem(key);
        } catch {
            return null;
        }
    }

    private safeSet(key: string, value: string): void {
        try {
            this.storage.setItem(key, value);
        } catch { }
    }

    private safeRemove(key: string): void {
        try {
            this.storage.removeItem(key);
        } catch { }
    }
}

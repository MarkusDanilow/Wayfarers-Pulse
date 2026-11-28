import { normalizeAppearance } from '../domain/appearance';
import { normalizeUpgrades } from '../domain/upgrades';
import type { PlayerAppearance, PlayerUpgrades } from '../domain/types';

export interface StorageLike {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem(key: string): void;
}

/**
 * Exact legacy localStorage keys preserved 1:1 for zero savegame loss.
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
    musicMuted: 'wanderer_music_muted'
} as const;

export interface PlayerProgressState {
    playerLevel: number;
    trailPoints: number;
    stageStars: Record<number, number>;
    bestStageTimes: Record<number, number>;
    hasCreatedCharacter: boolean;
    appearance: PlayerAppearance;
    upgrades: PlayerUpgrades;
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

        return {
            playerLevel,
            trailPoints,
            stageStars,
            bestStageTimes,
            hasCreatedCharacter,
            appearance: this.loadAppearance(),
            upgrades: this.loadUpgrades()
        };
    }

    public saveProgress(state: Omit<PlayerProgressState, 'hasCreatedCharacter'> & { hasCreatedCharacter?: boolean }): void {
        this.safeSet(STORAGE_KEYS.level, state.playerLevel.toString());
        this.safeSet(STORAGE_KEYS.trailPoints, state.trailPoints.toString());
        this.safeSet(STORAGE_KEYS.stageStars, JSON.stringify(state.stageStars));
        this.safeSet(STORAGE_KEYS.bestTimes, JSON.stringify(state.bestStageTimes));
        if (state.hasCreatedCharacter !== undefined) {
            this.safeSet(STORAGE_KEYS.charCreated, state.hasCreatedCharacter ? 'true' : 'false');
        }
        this.saveAppearance(state.appearance);
        this.saveUpgrades(state.upgrades);
    }

    public markCharacterCreated(): void {
        this.safeSet(STORAGE_KEYS.charCreated, 'true');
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

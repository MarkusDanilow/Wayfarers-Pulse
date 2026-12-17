import { GAME_CONFIG } from '../config/gameConfig';
import type { LandscapeTheme } from '../config/landscapeThemes';
import type { WeatherType } from '../domain/types';
import { deterministicHash } from '../utils/math';
import { isWorldXClear, type ReservedZone } from './EventClearance';

export type TrailObstacleKind = 'ROOTS' | 'PUDDLE' | 'BOULDERS';

export interface TrailObstacle {
    readonly id: number;
    readonly worldX: number;
    readonly kind: TrailObstacleKind;
    state: 'ACTIVE' | 'CLEARED' | 'MISSED';
}

/**
 * Manages rhythmic, tactile footing obstacles (gnarled roots, deep puddles, rocky steps)
 * placed strictly during open "Rush" stretches — automatically cleared around landmarks,
 * aid stations, companions, benches, highlights, and active GPX junctions so Rush and Rest
 * never collide.
 */
export class TrailObstacleSystem {
    private obstacles: TrailObstacle[] = [];
    private nextSpawnWorldX = GAME_CONFIG.player.startX + 460;
    private nextId = 1;
    private seed = Math.floor(Math.random() * 100_000) + 1;
    private clearedTutorialCount = 0;
    private quietMode = false;

    public setQuietMode(enabled: boolean): void {
        this.quietMode = enabled;
        if (enabled) {
            this.obstacles = [];
        }
    }

    public reset(): void {
        this.obstacles = [];
        this.nextSpawnWorldX = GAME_CONFIG.player.startX + 460;
        this.nextId = 1;
        this.seed = Math.floor(Math.random() * 100_000) + 1;
    }

    public getObstacles(): readonly TrailObstacle[] {
        return this.obstacles;
    }

    public getClearedTutorialCount(): number {
        return this.clearedTutorialCount;
    }

    /**
     * Places a guaranteed obstacle at `worldX` (used by the interactive Intro Trail choreography).
     */
    public spawnGuaranteedObstacle(worldX: number, kind: TrailObstacleKind): void {
        this.obstacles.push({
            id: this.nextId++,
            worldX,
            kind,
            state: 'ACTIVE'
        });
    }

    public update(
        offset: number,
        playerWorldX: number,
        theme: LandscapeTheme,
        weather: WeatherType,
        targetDistanceKm: number | undefined,
        reservedZones: readonly ReservedZone[],
        isBlockedByHighlight: (worldX: number) => boolean,
        suppressAhead: boolean
    ): TrailObstacleKind | null {
        const finishWorldX = targetDistanceKm !== undefined
            ? GAME_CONFIG.player.startX + targetDistanceKm * 1000
            : null;

        // Spawn upcoming rhythmic footing obstacles during clear open trail stretches (disabled in Intro quiet mode!)
        while (!this.quietMode && this.nextSpawnWorldX < offset + 1850) {
            if (finishWorldX !== null && this.nextSpawnWorldX >= finishWorldX - 420) {
                break;
            }
            const wx = this.nextSpawnWorldX;
            const clearOfReserved = isWorldXClear(wx, reservedZones, -200);
            const clearOfHighlights = !isBlockedByHighlight(wx);

            if (clearOfReserved && clearOfHighlights) {
                const kind = this.pickKind(wx, theme, weather);
                this.obstacles.push({
                    id: this.nextId++,
                    worldX: wx,
                    kind,
                    state: 'ACTIVE'
                });
            }

            // Calm, rhythmic 310..460 m spacing (~5–8 s between active steps on open trail)
            const stepRoll = deterministicHash(this.nextId * 23.7 + this.seed);
            this.nextSpawnWorldX += 310 + Math.floor(stepRoll * 150);
        }

        // During GPX junctions or bench rest, gently dissolve approaching obstacles so focus stays 100% calm
        if (suppressAhead) {
            for (const obs of this.obstacles) {
                if (obs.state === 'ACTIVE' && obs.worldX >= playerWorldX - 50 && obs.worldX <= playerWorldX + 320) {
                    obs.state = 'CLEARED';
                }
            }
        }

        // Detect if player walked straight through an active obstacle without stepping cleanly
        let missedKind: TrailObstacleKind | null = null;
        for (const obs of this.obstacles) {
            if (obs.state === 'ACTIVE' && playerWorldX > obs.worldX + 26) {
                obs.state = 'MISSED';
                missedKind = obs.kind;
            }
        }

        this.obstacles = this.obstacles.filter(obs => obs.worldX > offset - 320);
        return missedKind;
    }

    /**
     * Checks whether the player pressed [SPACE] in the generous clean-stride window
     * (`-36m` to `+128m` ahead of boots) and marks the closest obstacle cleanly cleared.
     */
    public tryCleanStrideAt(playerWorldX: number): TrailObstacleKind | null {
        let best: TrailObstacle | null = null;
        let bestAbsDist = Infinity;

        for (const obs of this.obstacles) {
            if (obs.state !== 'ACTIVE') continue;
            const dx = obs.worldX - playerWorldX;
            if (dx >= -36 && dx <= 128) {
                const abs = Math.abs(dx);
                if (abs < bestAbsDist) {
                    bestAbsDist = abs;
                    best = obs;
                }
            }
        }

        if (!best) return null;
        best.state = 'CLEARED';
        this.clearedTutorialCount++;
        return best.kind;
    }

    private pickKind(worldX: number, theme: LandscapeTheme, weather: WeatherType): TrailObstacleKind {
        const r = deterministicHash(worldX * 0.037 + this.seed * 0.51);
        const isWet = weather === 'RAIN' || weather === 'STORM';

        if (isWet && r < 0.52) return 'PUDDLE';
        if (theme === 'ALPINE') return r < 0.68 ? 'BOULDERS' : 'PUDDLE';
        if (theme === 'CITY') return r < 0.55 ? 'PUDDLE' : 'BOULDERS';
        if (theme === 'MEADOW') return r < 0.48 ? 'PUDDLE' : (r < 0.82 ? 'ROOTS' : 'BOULDERS');
        return r < 0.54 ? 'ROOTS' : (r < 0.84 ? 'PUDDLE' : 'BOULDERS');
    }
}

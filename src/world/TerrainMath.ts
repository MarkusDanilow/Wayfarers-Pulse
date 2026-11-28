import { GAME_CONFIG } from '../config/gameConfig';
import { buildBiomeConfig, type BiomeConfig } from '../config/landscapeThemes';

export type RouteOverrideType = 'NORMAL' | 'RIDGE' | 'VALLEY';

export interface RouteOverrideState {
    type: RouteOverrideType;
    startWorldX: number;
    endWorldX: number;
}

const stageElevationHmCache = new Map<string, number>();

export function sampleTerrainNoise(scaledX: number, jaggedness: number): number {
    const macroWave = Math.sin(scaledX * 0.85) * 0.58;
    const midHill = Math.sin(scaledX * 1.95 + 1.3) * 0.30 * jaggedness;
    const ridge = Math.cos(scaledX * 3.3) * 0.12 * jaggedness;
    const terrainMod = 0.70 + 0.40 * ((Math.sin(scaledX * 0.28) + 1) * 0.5);
    return (macroWave + midHill + ridge) * terrainMod;
}

export function getSpatialRouteFactorAt(worldX: number, route: RouteOverrideState): number {
    if (route.type === 'NORMAL' || worldX <= route.startWorldX || worldX >= route.endWorldX) {
        return 0;
    }
    const ramp = 350;
    let strength = 1.0;
    if (worldX < route.startWorldX + ramp) {
        strength = (worldX - route.startWorldX) / ramp;
    } else if (worldX > route.endWorldX - ramp) {
        strength = (route.endWorldX - worldX) / ramp;
    }
    return route.type === 'RIDGE' ? strength : -strength;
}

export function sampleHeightAt(
    worldX: number,
    baseHeight: number,
    biome: BiomeConfig,
    route?: RouteOverrideState
): number {
    const loweredBase = baseHeight * 1.11;
    const freq = GAME_CONFIG.terrain.frequency * biome.freqMult;
    const routeFactor = route ? getSpatialRouteFactorAt(worldX, route) : 0;

    const routeAmpMod = routeFactor >= 0
        ? (1.0 + routeFactor * 0.35)
        : (1.0 + routeFactor * 0.62);

    const amp = GAME_CONFIG.terrain.amplitude * biome.ampMult * routeAmpMod;
    return loweredBase + (sampleTerrainNoise(worldX * freq, biome.jaggedness) * amp);
}

export function samplePixelHeightAt(
    worldX: number,
    baseHeight: number,
    biome: BiomeConfig,
    pixelSize: number,
    route?: RouteOverrideState
): number {
    const raw = sampleHeightAt(worldX, baseHeight, biome, route);
    return Math.floor(raw / pixelSize) * pixelSize;
}

export function sampleSlopeAt(
    worldX: number,
    baseHeight: number,
    biome: BiomeConfig,
    route?: RouteOverrideState
): number {
    const currentY = sampleHeightAt(worldX, baseHeight, biome, route);
    const nextY = sampleHeightAt(worldX + 10, baseHeight, biome, route);
    return ((currentY - nextY) / 10) * 100;
}

export function getSlopeSurfaceColor(slope: number, colHash: number, hasSnowPatches: boolean): string {
    const absSlope = Math.abs(slope);
    if (hasSnowPatches && absSlope <= 4.0 && colHash > 0.65) {
        return '#b8d8e3';
    }
    if (absSlope <= 5.0) return '#58875a';
    if (absSlope <= 12.0) return '#c9a654';
    if (absSlope <= 20.0) return '#c47335';
    return '#b3423b';
}

export function calculateStageElevationHm(level: number, distanceKm: number, startX = GAME_CONFIG.player.startX): number {
    const key = `${level}_${distanceKm}_${startX}`;
    const cached = stageElevationHmCache.get(key);
    if (cached !== undefined) return cached;

    const biome = buildBiomeConfig(level);
    const endX = startX + distanceKm * 1000;
    const step = 10;
    let gain = 0;
    let prevY = sampleHeightAt(startX, 400, biome);

    for (let wx = startX + step; wx <= endX; wx += step) {
        const currY = sampleHeightAt(wx, 400, biome);
        if (prevY > currY) {
            gain += (prevY - currY);
        }
        prevY = currY;
    }

    const result = Math.round(gain);
    stageElevationHmCache.set(key, result);
    return result;
}

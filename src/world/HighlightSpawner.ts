import { GAME_CONFIG } from '../config/gameConfig';
import type { BiomeConfig } from '../config/landscapeThemes';
import type { WeatherType } from '../domain/types';
import { tr } from '../i18n/i18n';
import { deterministicHash } from '../utils/math';
import { sampleTerrainNoise } from './TerrainMath';
import type { HighlightType, SectorHighlight, WildlifeState } from './types';

/**
 * Manages procedural sector highlight placement (0..N randomized berries & trail stamps,
 * peaks/valleys, rivers/waterfalls, wildlife), spot collection state, and photo subject analysis.
 */
export class HighlightSpawner {
    public readonly sectorSize = GAME_CONFIG.terrain.sectorSize;

    private runSeed = Math.floor(Math.random() * 1_000_000) + 1;
    private randomSpecialSectors = new Map<number, HighlightType>();
    private sectorHighlightCache = new Map<number, SectorHighlight | null>();

    public readonly triggeredSpots = new Set<number>();
    public readonly cuePlayedSpots = new Set<number>();
    public readonly collectedSpots = new Set<number>();
    private readonly photoCapturedSectors = new Set<number>();
    public readonly wildlifeStates = new Map<number, WildlifeState>();

    public randomizeStageSpecials(activeVpList: readonly number[], distanceKm?: number): void {
        this.runSeed = Math.floor(Math.random() * 1_000_000) + 1;
        this.randomSpecialSectors.clear();
        this.sectorHighlightCache.clear();
        this.triggeredSpots.clear();
        this.cuePlayedSpots.clear();
        this.collectedSpots.clear();
        this.photoCapturedSectors.clear();
        this.wildlifeStates.clear();

        const maxKm = distanceKm ?? 75;
        const maxSector = Math.max(3, Math.floor(((maxKm * 1000) - 600) / this.sectorSize));
        const candidates: number[] = [];

        for (let s = 1; s <= maxSector; s++) {
            const approxKm = Math.round((s * this.sectorSize + 410 - GAME_CONFIG.player.startX) / 1000);
            if (approxKm > 0 && (activeVpList.includes(approxKm) || approxKm % 5 === 0)) continue;
            candidates.push(s);
        }

        // Fisher-Yates shuffle for unpredictable berry & stamp placement across the entire stage
        for (let i = candidates.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
        }

        const maxBerries = distanceKm !== undefined ? Math.min(6, 1 + Math.floor(distanceKm / 7)) : 5;
        const maxShrines = distanceKm !== undefined ? Math.min(4, 1 + Math.floor(distanceKm / 10)) : 4;
        const berryCount = Math.floor(Math.random() * (maxBerries + 1));
        const shrineCount = Math.floor(Math.random() * (maxShrines + 1));

        let cursor = 0;
        for (let i = 0; i < berryCount && cursor < candidates.length; i++, cursor++) {
            this.randomSpecialSectors.set(candidates[cursor], 'BERRY_PATCH');
        }
        for (let i = 0; i < shrineCount && cursor < candidates.length; i++, cursor++) {
            this.randomSpecialSectors.set(candidates[cursor], 'TRAIL_SHRINE');
        }
    }

    public getSectorHighlight(
        sectorIndex: number,
        biome: BiomeConfig,
        activeVpList: readonly number[],
        targetDistanceKm?: number
    ): SectorHighlight | null {
        if (sectorIndex <= 0) return null;
        if (targetDistanceKm !== undefined) {
            const finishWx = GAME_CONFIG.player.startX + targetDistanceKm * 1000;
            if (sectorIndex * this.sectorSize + 160 >= finishWx - 220) {
                return null;
            }
        }
        if (this.sectorHighlightCache.has(sectorIndex)) {
            return this.sectorHighlightCache.get(sectorIndex) ?? null;
        }

        const startXOffset = GAME_CONFIG.player.startX;
        const isClearOf5KmSign = (wx: number) => {
            const distFromMid = Math.abs(((wx - startXOffset) % 5000) - 2500);
            if (distFromMid > 2320) return false;
            const nearKm = Math.round((wx - startXOffset) / 1000);
            if (activeVpList.includes(nearKm) && Math.abs(wx - (startXOffset + nearKm * 1000)) < 190) {
                return false;
            }
            return true;
        };

        const specialType = this.randomSpecialSectors.get(sectorIndex);
        if (specialType) {
            const wx = sectorIndex * this.sectorSize + 170 + Math.floor(deterministicHash(sectorIndex * 7.1 + this.runSeed) * 430);
            const res: SectorHighlight = isClearOf5KmSign(wx)
                ? { worldX: wx, type: specialType }
                : { worldX: sectorIndex * this.sectorSize + 360, type: specialType };
            this.sectorHighlightCache.set(sectorIndex, res);
            return res;
        }

        const roll = deterministicHash(sectorIndex * 19.37 + this.runSeed);
        if (roll > 0.56) {
            this.sectorHighlightCache.set(sectorIndex, null);
            return null;
        }

        const { peakX, valleyX } = this.findSectorPeakOrValley(sectorIndex, biome);
        const typeRoll = deterministicHash(sectorIndex * 41.9 + this.runSeed * 0.73);

        if (peakX !== null && typeRoll < 0.36 && isClearOf5KmSign(peakX)) {
            let peakType: HighlightType = 'SUMMIT_VISTA';
            if (typeRoll < 0.11 && biome.theme !== 'CITY') peakType = 'CASTLE_RUIN';
            else if (typeRoll < 0.22) peakType = 'LOOKOUT_TOWER';
            const res: SectorHighlight = { worldX: peakX, type: peakType };
            this.sectorHighlightCache.set(sectorIndex, res);
            return res;
        }

        if (valleyX !== null && typeRoll >= 0.36 && typeRoll < 0.50 && isClearOf5KmSign(valleyX)) {
            const res: SectorHighlight = { worldX: valleyX, type: 'MOUNTAIN_LAKE' };
            this.sectorHighlightCache.set(sectorIndex, res);
            return res;
        }

        const worldX = sectorIndex * this.sectorSize + 180 + Math.floor(deterministicHash(sectorIndex * 7.1 + this.runSeed) * 420);
        if (!isClearOf5KmSign(worldX)) {
            this.sectorHighlightCache.set(sectorIndex, null);
            return null;
        }

        let type: HighlightType = 'WILDLIFE';
        if (typeRoll < 0.12) type = 'STREAM_BRIDGE';
        else if (typeRoll < 0.21) type = 'WIDE_RIVER';
        else if (typeRoll < 0.29) type = biome.theme === 'CITY' ? 'STREAM_BRIDGE' : 'WATERFALL_CLIFF';
        else if (typeRoll < 0.38) type = 'SPRING_FOUNTAIN';
        else if (typeRoll < 0.44 && biome.theme !== 'CITY') type = 'CASTLE_RUIN';
        else if (typeRoll < 0.50) type = 'LOOKOUT_TOWER';
        else if (typeRoll < 0.66) type = 'WILDLIFE';
        else if (typeRoll < 0.76) type = 'SQUIRREL_TREE';
        else if (typeRoll < 0.85) type = 'OWL_TREE';
        else if (typeRoll < 0.93) type = 'WOODPECKER_TREE';
        else type = 'RUSTLING_BUSH';

        const res: SectorHighlight = { worldX, type };
        this.sectorHighlightCache.set(sectorIndex, res);
        return res;
    }

    public tryCollectSpotNear(
        playerWorldX: number,
        biome: BiomeConfig,
        activeVpList: readonly number[],
        targetDistanceKm?: number
    ): 'SPRING_FOUNTAIN' | 'SUMMIT_VISTA' | 'MOUNTAIN_LAKE' | 'BERRY_PATCH' | 'TRAIL_SHRINE' | 'CASTLE_RUIN' | 'LOOKOUT_TOWER' | null {
        const currentSector = Math.floor(playerWorldX / this.sectorSize);
        for (let s = currentSector - 1; s <= currentSector + 1; s++) {
            if (this.collectedSpots.has(s)) continue;
            const hl = this.getSectorHighlight(s, biome, activeVpList, targetDistanceKm);
            if (!hl) continue;
            if (
                hl.type === 'SPRING_FOUNTAIN' ||
                hl.type === 'SUMMIT_VISTA' ||
                hl.type === 'MOUNTAIN_LAKE' ||
                hl.type === 'BERRY_PATCH' ||
                hl.type === 'TRAIL_SHRINE' ||
                hl.type === 'CASTLE_RUIN' ||
                hl.type === 'LOOKOUT_TOWER'
            ) {
                if (Math.abs(hl.worldX - playerWorldX) < 200) {
                    this.collectedSpots.add(s);
                    return hl.type;
                }
            }
        }
        return null;
    }

    public inspectPhotoSubject(
        playerWorldX: number,
        biome: BiomeConfig,
        activeVpList: readonly number[],
        targetDistanceKm: number | undefined,
        isNight: boolean,
        hasRainbow: boolean,
        weather: WeatherType
    ): { label: string; bonusTp: number } {
        if (targetDistanceKm !== undefined) {
            const finishWx = GAME_CONFIG.player.startX + targetDistanceKm * 1000;
            if (Math.abs(finishWx - playerWorldX) < 320 && !this.photoCapturedSectors.has(-999)) {
                this.photoCapturedSectors.add(-999);
                return { label: tr('ZIEL-PANORAMA', 'FINISH PANORAMA'), bonusTp: 18 };
            }
        }

        const currentSector = Math.floor(playerWorldX / this.sectorSize);
        for (let s = currentSector - 1; s <= currentSector + 1; s++) {
            const hl = this.getSectorHighlight(s, biome, activeVpList, targetDistanceKm);
            if (!hl) continue;
            if (Math.abs(hl.worldX - playerWorldX) < 340 && !this.photoCapturedSectors.has(s)) {
                this.photoCapturedSectors.add(s);
                switch (hl.type) {
                    case 'CASTLE_RUIN': return { label: tr('BURGRUINE-PANORAMA', 'CASTLE RUIN VIEW'), bonusTp: 22 };
                    case 'LOOKOUT_TOWER': return { label: tr('AUSSICHTSTURM-BLICK', 'LOOKOUT TOWER VIEW'), bonusTp: 20 };
                    case 'OWL_TREE': return { label: tr('WALDKAUZ-PORTRÄT', 'OWL PORTRAIT'), bonusTp: 20 };
                    case 'WOODPECKER_TREE': return { label: tr('SPECHT AM STAMM', 'WOODPECKER SHOT'), bonusTp: 20 };
                    case 'SQUIRREL_TREE': return { label: tr('EICHHÖRNCHEN-KLICK', 'SQUIRREL SNAP'), bonusTp: 18 };
                    case 'WILDLIFE': return { label: tr('WILDTIER-SCHNAPPSCHUSS', 'WILDLIFE SNAPSHOT'), bonusTp: 20 };
                    case 'WATERFALL_CLIFF': return { label: tr('WASSERFALL-MOTIV', 'WATERFALL SHOT'), bonusTp: 15 };
                    case 'MOUNTAIN_LAKE': return { label: tr('BERGSEE-SPIEGELUNG', 'ALPINE LAKE VIEW'), bonusTp: 15 };
                    case 'SUMMIT_VISTA': return { label: tr('GIPFEL-PANORAMA', 'SUMMIT PANORAMA'), bonusTp: 15 };
                    case 'SPRING_FOUNTAIN': return { label: tr('ALPEN-BRUNNEN', 'ALPINE SPRING'), bonusTp: 12 };
                    case 'TRAIL_SHRINE': return { label: tr('STEMPEL-IDYLLE', 'STAMP SHRINE'), bonusTp: 12 };
                    case 'BERRY_PATCH': return { label: tr('WALDBEEREN-MAKRO', 'WILD BERRIES'), bonusTp: 10 };
                    case 'WIDE_RIVER':
                    case 'STREAM_BRIDGE': return { label: tr('FLUSSBRÜCKEN-BLICK', 'RIVER BRIDGE VIEW'), bonusTp: 12 };
                    default: break;
                }
            }
        }

        if (hasRainbow && !this.photoCapturedSectors.has(-777)) {
            this.photoCapturedSectors.add(-777);
            return { label: tr('REGENBOGEN-WUNDER', 'RAINBOW WONDER'), bonusTp: 20 };
        }
        if (isNight && !this.photoCapturedSectors.has(-555)) {
            this.photoCapturedSectors.add(-555);
            return { label: tr('STERNENHIMMEL-TOUR', 'STARRY NIGHT HIKE'), bonusTp: 12 };
        }
        if (weather === 'MIST' && !this.photoCapturedSectors.has(-444)) {
            this.photoCapturedSectors.add(-444);
            return { label: tr('MYSTISCHER NEBEL', 'MYSTICAL MIST'), bonusTp: 10 };
        }

        const urbanKey = -1000 - Math.floor(playerWorldX / 1500);
        if ((biome.theme === 'CITY' || biome.theme === 'VILLAGE') && !this.photoCapturedSectors.has(urbanKey)) {
            this.photoCapturedSectors.add(urbanKey);
            return {
                label: biome.theme === 'CITY' ? tr('ALTSTADT-KULISSE', 'OLD TOWN VIEW') : tr('FACHWERK-IDYLLE', 'VILLAGE CHARM'),
                bonusTp: 10
            };
        }

        return { label: tr('TRAIL-ERINNERUNG', 'TRAIL MEMORY'), bonusTp: 3 };
    }

    private findSectorPeakOrValley(
        sectorIndex: number,
        biome: BiomeConfig
    ): { peakX: number | null; valleyX: number | null } {
        const freq = GAME_CONFIG.terrain.frequency * biome.freqMult;
        const startX = sectorIndex * this.sectorSize + 120;
        const endX = (sectorIndex + 1) * this.sectorSize - 120;

        let bestPeakX: number | null = null;
        let minNoise = 999;
        let bestValleyX: number | null = null;
        let maxNoise = -999;

        for (let wx = startX; wx <= endX; wx += 24) {
            const n = sampleTerrainNoise(wx * freq, biome.jaggedness);
            if (n < minNoise) {
                minNoise = n;
                bestPeakX = wx;
            }
            if (n > maxNoise) {
                maxNoise = n;
                bestValleyX = wx;
            }
        }

        if (bestPeakX !== null) {
            const nLeft = sampleTerrainNoise((bestPeakX - 110) * freq, biome.jaggedness);
            const nRight = sampleTerrainNoise((bestPeakX + 110) * freq, biome.jaggedness);
            if (minNoise > -0.32 || nLeft <= minNoise + 0.015 || nRight <= minNoise + 0.015) {
                bestPeakX = null;
            }
        }

        if (bestValleyX !== null) {
            const nLeft = sampleTerrainNoise((bestValleyX - 110) * freq, biome.jaggedness);
            const nRight = sampleTerrainNoise((bestValleyX + 110) * freq, biome.jaggedness);
            if (maxNoise < 0.25 || nLeft >= maxNoise - 0.01 || nRight >= maxNoise - 0.01) {
                bestValleyX = null;
            }
        }

        return { peakX: bestPeakX, valleyX: bestValleyX };
    }
}

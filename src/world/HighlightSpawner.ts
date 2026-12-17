import { GAME_CONFIG } from '../config/gameConfig';
import type { BiomeConfig } from '../config/landscapeThemes';
import type { WeatherType } from '../domain/types';
import { tr } from '../i18n/i18n';
import { deterministicHash } from '../utils/math';
import { findClearWorldXInRange, isWorldXClear, type ReservedZone } from './EventClearance';
import { sampleTerrainNoise } from './TerrainMath';
import type { HighlightType, SectorHighlight, WildlifeState } from './types';

export interface PhotoSubjectResult {
    label: string;
    bonusTp: number;
    motifId?: string;
    /** Exact live world-X of the photographed motif for crisp subject-centered framing. */
    subjectWorldX?: number;
    /** Vertical lift in canvas px above groundY to center the camera viewfinder on. */
    subjectLiftPx?: number;
    /** Approximate motif width/height in canvas px for subtle viewfinder focus brackets. */
    focusBoxW?: number;
    focusBoxH?: number;
    /** Enables 2x telephoto crop + autofocus brackets so wildlife/small motifs stand out unmistakably. */
    isTelephoto?: boolean;
}

/**
 * Manages procedural sector highlight placement (0..N randomized berries & trail stamps,
 * peaks/valleys, rivers/waterfalls, wildlife), spot collection state, and photo subject analysis.
 */
export class HighlightSpawner {
    public readonly sectorSize = GAME_CONFIG.terrain.sectorSize;

    private runSeed = Math.floor(Math.random() * 1_000_000) + 1;
    private randomSpecialSectors = new Map<number, HighlightType>();
    private sectorHighlightCache = new Map<number, SectorHighlight | null>();
    private reservedZones: ReservedZone[] = [];
    private quietMode = false;

    public setQuietMode(enabled: boolean): void {
        this.quietMode = enabled;
        if (enabled) {
            this.randomSpecialSectors.clear();
            this.sectorHighlightCache.clear();
            this.wildlifeStates.clear();
        }
    }

    public readonly triggeredSpots = new Set<number>();
    public readonly cuePlayedSpots = new Set<number>();
    public readonly collectedSpots = new Set<number>();
    public readonly benchBonusClaimedSectors = new Set<number>();
    private readonly photoCapturedSectors = new Set<number>();
    public readonly wildlifeStates = new Map<number, WildlifeState>();

    public static isInteractiveHighlight(type: HighlightType): boolean {
        return (
            type === 'SPRING_FOUNTAIN' ||
            type === 'SUMMIT_VISTA' ||
            type === 'MOUNTAIN_LAKE' ||
            type === 'BERRY_PATCH' ||
            type === 'TRAIL_SHRINE' ||
            type === 'CASTLE_RUIN' ||
            type === 'LOOKOUT_TOWER' ||
            type === 'REST_BENCH'
        );
    }

    public randomizeStageSpecials(
        activeVpList: readonly number[],
        distanceKm?: number,
        reservedZones: readonly ReservedZone[] = []
    ): void {
        this.runSeed = Math.floor(Math.random() * 1_000_000) + 1;
        this.randomSpecialSectors.clear();
        this.sectorHighlightCache.clear();
        this.reservedZones = [...reservedZones];
        this.triggeredSpots.clear();
        this.cuePlayedSpots.clear();
        this.collectedSpots.clear();
        this.benchBonusClaimedSectors.clear();
        this.photoCapturedSectors.clear();
        this.wildlifeStates.clear();

        const maxKm = distanceKm ?? 60;
        const maxSector = Math.max(3, Math.floor(((maxKm * 1000) - 700) / this.sectorSize));
        const candidates: number[] = [];

        for (let s = 2; s <= maxSector; s++) {
            const approxKm = Math.round((s * this.sectorSize + 410 - GAME_CONFIG.player.startX) / 1000);
            if (approxKm > 0 && (activeVpList.includes(approxKm) || approxKm % 5 === 0)) continue;
            const minWx = s * this.sectorSize + 170;
            const maxWx = s * this.sectorSize + 620;
            if (findClearWorldXInRange(s * this.sectorSize + 390, minWx, maxWx, this.reservedZones) === null) {
                continue;
            }
            candidates.push(s);
        }

        // 1. Place inviting wooden Trail Benches (~1 every 3.5-4.5 km, strictly clear of landmarks/VPs/forks/companions!)
        const benchTargetCount = distanceKm !== undefined
            ? Math.max(2, Math.min(8, Math.round(distanceKm / 4.2)))
            : 4;
        const benchInterval = Math.max(3, Math.floor(maxSector / (benchTargetCount + 0.6)));
        const usedSectors = new Set<number>();

        for (let b = 0; b < benchTargetCount; b++) {
            const idealSector = Math.min(maxSector, Math.max(2, Math.round((b + 0.7) * benchInterval)));
            const picked = candidates.find(
                s => Math.abs(s - idealSector) <= 2 && !usedSectors.has(s) && !usedSectors.has(s - 1) && !usedSectors.has(s + 1)
            );
            if (picked !== undefined) {
                this.randomSpecialSectors.set(picked, 'REST_BENCH');
                usedSectors.add(picked);
            }
        }

        // 2. Place sparse, special Berry Patches & Trail Stamps (far calmer pacing — never back-to-back!)
        const remaining = candidates.filter(s => !usedSectors.has(s) && !usedSectors.has(s - 1) && !usedSectors.has(s + 1));
        for (let i = remaining.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [remaining[i], remaining[j]] = [remaining[j], remaining[i]];
        }

        const maxBerries = distanceKm !== undefined ? Math.min(3, Math.max(1, Math.floor(distanceKm / 12))) : 2;
        const maxShrines = distanceKm !== undefined ? Math.min(2, Math.max(1, Math.floor(distanceKm / 18))) : 1;
        const berryCount = Math.floor(Math.random() * (maxBerries + 1));
        const shrineCount = Math.floor(Math.random() * (maxShrines + 1));

        let placedBerries = 0;
        let placedShrines = 0;
        for (const s of remaining) {
            if (usedSectors.has(s - 1) || usedSectors.has(s + 1) || usedSectors.has(s - 2) || usedSectors.has(s + 2)) {
                continue;
            }
            if (placedBerries < berryCount) {
                this.randomSpecialSectors.set(s, 'BERRY_PATCH');
                usedSectors.add(s);
                placedBerries++;
            } else if (placedShrines < shrineCount) {
                this.randomSpecialSectors.set(s, 'TRAIL_SHRINE');
                usedSectors.add(s);
                placedShrines++;
            } else {
                break;
            }
        }
    }

    public getSectorHighlight(
        sectorIndex: number,
        biome: BiomeConfig,
        activeVpList: readonly number[],
        targetDistanceKm?: number
    ): SectorHighlight | null {
        if (sectorIndex < 0) return null;
        if (sectorIndex === 0 && !this.sectorHighlightCache.has(0)) return null;
        if (targetDistanceKm !== undefined) {
            const finishWx = GAME_CONFIG.player.startX + targetDistanceKm * 1000;
            if (sectorIndex * this.sectorSize + 160 >= finishWx - 220) {
                return null;
            }
        }
        if (this.sectorHighlightCache.has(sectorIndex)) {
            return this.sectorHighlightCache.get(sectorIndex) ?? null;
        }
        if (this.quietMode) {
            return null;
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

        const isInteractiveSpotClear = (wx: number) =>
            isClearOf5KmSign(wx) && isWorldXClear(wx, this.reservedZones);

        const specialType = this.randomSpecialSectors.get(sectorIndex);
        if (specialType) {
            const minWx = sectorIndex * this.sectorSize + 170;
            const maxWx = sectorIndex * this.sectorSize + 620;
            const preferredWx = minWx + Math.floor(deterministicHash(sectorIndex * 7.1 + this.runSeed) * 430);
            const clearWx = findClearWorldXInRange(preferredWx, minWx, maxWx, this.reservedZones, isClearOf5KmSign);
            const res: SectorHighlight | null = clearWx !== null ? { worldX: clearWx, type: specialType } : null;
            this.sectorHighlightCache.set(sectorIndex, res);
            return res;
        }

        // Enforce generous calm breathing room between interactive spots (at least 2 calm sectors ~1.6 km apart!)
        const prevSector1 = sectorIndex > 1 ? this.sectorHighlightCache.get(sectorIndex - 1) : null;
        const prevSector2 = sectorIndex > 2 ? this.sectorHighlightCache.get(sectorIndex - 2) : null;
        const nextSpecial1 = this.randomSpecialSectors.get(sectorIndex + 1);
        const nextSpecial2 = this.randomSpecialSectors.get(sectorIndex + 2);
        const allowInteractiveHere =
            !(prevSector1 && HighlightSpawner.isInteractiveHighlight(prevSector1.type)) &&
            !(prevSector2 && HighlightSpawner.isInteractiveHighlight(prevSector2.type)) &&
            !nextSpecial1 &&
            !nextSpecial2;

        const roll = deterministicHash(sectorIndex * 19.37 + this.runSeed);
        if (roll > 0.34) {
            this.sectorHighlightCache.set(sectorIndex, null);
            return null;
        }

        const { peakX, valleyX } = this.findSectorPeakOrValley(sectorIndex, biome);
        const typeRoll = deterministicHash(sectorIndex * 41.9 + this.runSeed * 0.73);

        if (allowInteractiveHere && peakX !== null && typeRoll < 0.24 && isInteractiveSpotClear(peakX)) {
            let peakType: HighlightType = 'SUMMIT_VISTA';
            if (typeRoll < 0.08 && biome.theme !== 'CITY') peakType = 'CASTLE_RUIN';
            else if (typeRoll < 0.16) peakType = 'LOOKOUT_TOWER';
            const res: SectorHighlight = { worldX: peakX, type: peakType };
            this.sectorHighlightCache.set(sectorIndex, res);
            return res;
        }

        if (allowInteractiveHere && valleyX !== null && typeRoll >= 0.24 && typeRoll < 0.34 && isInteractiveSpotClear(valleyX)) {
            const res: SectorHighlight = { worldX: valleyX, type: 'MOUNTAIN_LAKE' };
            this.sectorHighlightCache.set(sectorIndex, res);
            return res;
        }

        const worldX = sectorIndex * this.sectorSize + 180 + Math.floor(deterministicHash(sectorIndex * 7.1 + this.runSeed) * 420);
        if (!isClearOf5KmSign(worldX) || !isWorldXClear(worldX, this.reservedZones)) {
            this.sectorHighlightCache.set(sectorIndex, null);
            return null;
        }

        const canPlaceInteractiveAtWorldX = allowInteractiveHere;

        // Favor calm passive scenery & wildlife (zero popups!) while keeping interactive spots rare & meaningful
        let type: HighlightType = 'WILDLIFE';
        if (typeRoll < 0.18) type = 'STREAM_BRIDGE';
        else if (typeRoll < 0.30) type = 'WIDE_RIVER';
        else if (typeRoll < 0.42) type = biome.theme === 'CITY' ? 'STREAM_BRIDGE' : 'WATERFALL_CLIFF';
        else if (canPlaceInteractiveAtWorldX && typeRoll < 0.49) type = 'SPRING_FOUNTAIN';
        else if (canPlaceInteractiveAtWorldX && typeRoll < 0.53 && biome.theme !== 'CITY') type = 'CASTLE_RUIN';
        else if (canPlaceInteractiveAtWorldX && typeRoll < 0.57) type = 'LOOKOUT_TOWER';
        else if (typeRoll < 0.72) type = 'WILDLIFE';
        else if (typeRoll < 0.81) type = 'SQUIRREL_TREE';
        else if (typeRoll < 0.89) type = 'OWL_TREE';
        else if (typeRoll < 0.95) type = 'WOODPECKER_TREE';
        else type = 'RUSTLING_BUSH';

        const res: SectorHighlight = { worldX, type };
        this.sectorHighlightCache.set(sectorIndex, res);
        return res;
    }

    /**
     * Checks whether ANY interactive world highlight (bench, spring, berries, shrine, vista, ruin, tower, lake)
     * exists within `radiusM` of `worldX` — used for spatial spawn deconfliction (e.g., needy NPCs).
     */
    public hasInteractiveHighlightWithin(
        worldX: number,
        radiusM: number,
        biome: BiomeConfig,
        activeVpList: readonly number[],
        targetDistanceKm?: number
    ): boolean {
        const minSector = Math.max(1, Math.floor((worldX - radiusM) / this.sectorSize) - 1);
        const maxSector = Math.ceil((worldX + radiusM) / this.sectorSize) + 1;
        for (let s = minSector; s <= maxSector; s++) {
            const hl = this.getSectorHighlight(s, biome, activeVpList, targetDistanceKm);
            if (!hl || !HighlightSpawner.isInteractiveHighlight(hl.type)) continue;
            if (Math.abs(hl.worldX - worldX) < radiusM) return true;
        }
        return false;
    }

    /**
     * Checks whether an active (uncollected or bench) interactive highlight lies within
     * `[-behindM, +aheadM]` of the player — prevents GPX junctions or coach dialogs overlapping world prompts.
     */
    public hasActiveInteractivePromptNear(
        playerWorldX: number,
        aheadM: number,
        behindM: number,
        biome: BiomeConfig,
        activeVpList: readonly number[],
        targetDistanceKm?: number
    ): boolean {
        const minSector = Math.max(1, Math.floor((playerWorldX - behindM) / this.sectorSize) - 1);
        const maxSector = Math.ceil((playerWorldX + aheadM) / this.sectorSize) + 1;
        for (let s = minSector; s <= maxSector; s++) {
            const hl = this.getSectorHighlight(s, biome, activeVpList, targetDistanceKm);
            if (!hl || !HighlightSpawner.isInteractiveHighlight(hl.type)) continue;
            if (hl.type !== 'REST_BENCH' && this.collectedSpots.has(s)) continue;
            const dx = hl.worldX - playerWorldX;
            if (dx >= -behindM && dx <= aheadM) return true;
        }
        return false;
    }

    public placeForcedHighlight(worldX: number, type: HighlightType): void {
        const sector = Math.floor(worldX / this.sectorSize);
        this.randomSpecialSectors.set(sector, type);
        this.sectorHighlightCache.set(sector, { worldX, type });
        this.collectedSpots.delete(sector);
        this.benchBonusClaimedSectors.delete(sector);
    }

    public findBenchNear(
        playerWorldX: number,
        biome: BiomeConfig,
        activeVpList: readonly number[],
        targetDistanceKm?: number
    ): { sectorIndex: number; worldX: number } | null {
        const currentSector = Math.floor(playerWorldX / this.sectorSize);
        for (let s = currentSector - 1; s <= currentSector + 1; s++) {
            const hl = this.getSectorHighlight(s, biome, activeVpList, targetDistanceKm);
            if (hl && hl.type === 'REST_BENCH' && Math.abs(hl.worldX - playerWorldX) < 175) {
                return { sectorIndex: s, worldX: hl.worldX };
            }
        }
        return null;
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
        weather: WeatherType,
        photoRangeMult = 1.0
    ): PhotoSubjectResult {
        const range = Math.round(340 * Math.max(1.0, photoRangeMult));
        if (targetDistanceKm !== undefined) {
            const finishWx = GAME_CONFIG.player.startX + targetDistanceKm * 1000;
            if (Math.abs(finishWx - playerWorldX) < range && !this.photoCapturedSectors.has(-999)) {
                this.photoCapturedSectors.add(-999);
                return {
                    label: tr('ZIEL-PANORAMA', 'FINISH PANORAMA'),
                    bonusTp: 18,
                    subjectWorldX: finishWx,
                    subjectLiftPx: 74
                };
            }
        }

        const currentSector = Math.floor(playerWorldX / this.sectorSize);
        for (let s = currentSector - 1; s <= currentSector + 1; s++) {
            const hl = this.getSectorHighlight(s, biome, activeVpList, targetDistanceKm);
            if (!hl || this.photoCapturedSectors.has(s)) continue;

            const wildlifeState = hl.type === 'WILDLIFE' ? this.wildlifeStates.get(s) : undefined;
            const liveWorldX = hl.type === 'WILDLIFE'
                ? hl.worldX + (wildlifeState?.fleeOffset ?? 0)
                : hl.worldX;
            const effectiveRange = hl.type === 'WILDLIFE' ? range + 140 : range;

            if (Math.abs(liveWorldX - playerWorldX) < effectiveRange || Math.abs(hl.worldX - playerWorldX) < range) {
                this.photoCapturedSectors.add(s);
                switch (hl.type) {
                    case 'CASTLE_RUIN':
                        return {
                            label: tr('BURGRUINE-PANORAMA', 'CASTLE RUIN VIEW'),
                            bonusTp: 22,
                            motifId: 'highlight_castle_ruin',
                            subjectWorldX: hl.worldX,
                            subjectLiftPx: 96
                        };
                    case 'LOOKOUT_TOWER':
                        return {
                            label: tr('AUSSICHTSTURM-BLICK', 'LOOKOUT TOWER VIEW'),
                            bonusTp: 20,
                            motifId: 'highlight_lookout_tower',
                            subjectWorldX: hl.worldX,
                            subjectLiftPx: 102
                        };
                    case 'OWL_TREE':
                        return {
                            label: tr('WALDKAUZ-PORTRÄT', 'OWL PORTRAIT'),
                            bonusTp: 20,
                            motifId: 'wildlife_owl',
                            subjectWorldX: hl.worldX + 27,
                            subjectLiftPx: 108,
                            focusBoxW: 54,
                            focusBoxH: 54,
                            isTelephoto: true
                        };
                    case 'WOODPECKER_TREE':
                        return {
                            label: tr('SPECHT AM STAMM', 'WOODPECKER SHOT'),
                            bonusTp: 20,
                            motifId: 'wildlife_woodpecker',
                            subjectWorldX: hl.worldX - 15,
                            subjectLiftPx: 78,
                            focusBoxW: 50,
                            focusBoxH: 50,
                            isTelephoto: true
                        };
                    case 'SQUIRREL_TREE': {
                        const signedDx = hl.worldX - playerWorldX;
                        const near = signedDx < 200 && signedDx > -120;
                        const climb = near ? Math.min(84, Math.max(0, Math.floor((200 - signedDx) * 0.4))) : 0;
                        return {
                            label: tr('EICHHÖRNCHEN-KLICK', 'SQUIRREL SNAP'),
                            bonusTp: 18,
                            motifId: 'wildlife_squirrel',
                            subjectWorldX: hl.worldX + 12,
                            subjectLiftPx: 26 + climb,
                            focusBoxW: 48,
                            focusBoxH: 48,
                            isTelephoto: true
                        };
                    }
                    case 'WILDLIFE': {
                        const isRabbit = wildlifeState?.species === 'RABBIT';
                        return {
                            label: tr('WILDTIER-SCHNAPPSCHUSS', 'WILDLIFE SNAPSHOT'),
                            bonusTp: 20,
                            motifId: 'wildlife_deer_ibex',
                            subjectWorldX: liveWorldX,
                            subjectLiftPx: isRabbit ? 18 : 30,
                            focusBoxW: isRabbit ? 54 : 80,
                            focusBoxH: isRabbit ? 46 : 74,
                            isTelephoto: true
                        };
                    }
                    case 'RUSTLING_BUSH': {
                        const signedDx = hl.worldX - playerWorldX;
                        const isNear = Math.abs(signedDx) < 185;
                        const progress = isNear ? Math.max(0, Math.min(180, Math.floor((185 - signedDx) * 0.4))) : 0;
                        const critterWx = progress > 8 ? hl.worldX + 24 + progress : hl.worldX;
                        return {
                            label: tr('FUCHS / IGEL IM BUSCH', 'CRITTER IN THE BRUSH'),
                            bonusTp: 18,
                            motifId: 'wildlife_bush_critter',
                            subjectWorldX: critterWx,
                            subjectLiftPx: 20,
                            focusBoxW: 66,
                            focusBoxH: 48,
                            isTelephoto: true
                        };
                    }
                    case 'WATERFALL_CLIFF':
                        return {
                            label: tr('WASSERFALL-MOTIV', 'WATERFALL SHOT'),
                            bonusTp: 15,
                            motifId: 'nature_waterfall',
                            subjectWorldX: hl.worldX,
                            subjectLiftPx: 92
                        };
                    case 'MOUNTAIN_LAKE':
                        return {
                            label: tr('BERGSEE-SPIEGELUNG', 'ALPINE LAKE VIEW'),
                            bonusTp: 15,
                            motifId: 'nature_lake',
                            subjectWorldX: hl.worldX,
                            subjectLiftPx: 42
                        };
                    case 'SUMMIT_VISTA':
                        return {
                            label: tr('GIPFEL-PANORAMA', 'SUMMIT PANORAMA'),
                            bonusTp: 15,
                            motifId: 'highlight_summit',
                            subjectWorldX: hl.worldX,
                            subjectLiftPx: 46
                        };
                    case 'SPRING_FOUNTAIN':
                        return {
                            label: tr('ALPEN-BRUNNEN', 'ALPINE SPRING'),
                            bonusTp: 12,
                            motifId: 'nature_spring',
                            subjectWorldX: hl.worldX,
                            subjectLiftPx: 36
                        };
                    case 'TRAIL_SHRINE':
                        return {
                            label: tr('STEMPEL-IDYLLE', 'STAMP SHRINE'),
                            bonusTp: 12,
                            subjectWorldX: hl.worldX,
                            subjectLiftPx: 38
                        };
                    case 'BERRY_PATCH':
                        return {
                            label: tr('WALDBEEREN-MAKRO', 'WILD BERRIES'),
                            bonusTp: 10,
                            subjectWorldX: hl.worldX,
                            subjectLiftPx: 18,
                            focusBoxW: 64,
                            focusBoxH: 46,
                            isTelephoto: true
                        };
                    case 'REST_BENCH':
                        return {
                            label: tr('PAUSENBANK-IDYLLE', 'TRAIL BENCH VIEW'),
                            bonusTp: 10,
                            subjectWorldX: hl.worldX,
                            subjectLiftPx: 34
                        };
                    case 'WIDE_RIVER':
                    case 'STREAM_BRIDGE':
                        return {
                            label: tr('FLUSSBRÜCKEN-BLICK', 'RIVER BRIDGE VIEW'),
                            bonusTp: 12,
                            subjectWorldX: hl.worldX,
                            subjectLiftPx: 38
                        };
                    default: break;
                }
            }
        }

        if (hasRainbow && !this.photoCapturedSectors.has(-777)) {
            this.photoCapturedSectors.add(-777);
            return { label: tr('REGENBOGEN-WUNDER', 'RAINBOW WONDER'), bonusTp: 20, motifId: 'atmosphere_rainbow' };
        }
        if (isNight && !this.photoCapturedSectors.has(-555)) {
            this.photoCapturedSectors.add(-555);
            return { label: tr('STERNENHIMMEL-TOUR', 'STARRY NIGHT HIKE'), bonusTp: 12, motifId: 'atmosphere_night' };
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
                bonusTp: 10,
                motifId: 'atmosphere_urban'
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

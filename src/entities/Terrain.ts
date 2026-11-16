import { GAME_CONFIG, getLandscapeThemeForLevel, type LandscapeTheme } from '../config';
import { SoundManager } from '../core/SoundManager';
import { Player } from './Player';
import { PixelFont } from '../ui/PixelFont';
import { tr } from '../i18n/i18n';

export interface BiomeConfig {
    name: string;
    theme: LandscapeTheme;
    freqMult: number;
    ampMult: number;
    jaggedness: number;
    treeDensity: number;
    hasSnowCaps: boolean;
    hasSnowPatches: boolean;
    farPeakCol: string;
    farSnowCol: string;
    midHillCol: string;
    nearMeadowCol: string;
    deepGroundCol: string;
    crustCol: string;
    rockCol: string;
}

export type HighlightType =
    | 'STREAM_BRIDGE'
    | 'WATERFALL_CLIFF'
    | 'MOUNTAIN_LAKE'
    | 'WIDE_RIVER'
    | 'RUSTLING_BUSH'
    | 'WILDLIFE'
    | 'SPRING_FOUNTAIN'
    | 'SUMMIT_VISTA'
    | 'BERRY_PATCH'
    | 'TRAIL_SHRINE'
    | 'OWL_TREE'
    | 'SQUIRREL_TREE'
    | 'WOODPECKER_TREE';

export type RouteOverrideType = 'NORMAL' | 'RIDGE' | 'VALLEY';

interface WildlifeState {
    fleeOffset: number;
    isFleeing: boolean;
    species: 'DEER' | 'RABBIT' | 'IBEX';
    spotted?: boolean;
}

export type HikerNeedType = 'NONE' | 'NEED_WATER' | 'NEED_SNACK' | 'NEED_PLASTER' | 'NEED_DIRECTIONS';

export interface HikerNPC {
    id: number;
    worldX: number;
    baseSpeed: number;
    isResting: boolean;
    stateTimer: number;
    stepPhase: number;
    skinCol: string;
    hairStyle: 'CAP' | 'PONYTAIL' | 'BUN' | 'BRAIDS' | 'HIJAB' | 'BEANIE';
    jacketCol: string;
    packCol: string;
    hatCol: string;
    needType: HikerNeedType;
    shortMutter?: string;
    shortCallout: string;
    thankYouText: string;
    interacted: boolean;
    greetedSoundPlayed: boolean;
    celebratingFinish?: boolean;
}

interface ForegroundCardData {
    anchorX: number;
    anchorY: number;
    distToPlayer: number;
    iconType: 'WATER' | 'SNACK' | 'PLASTER' | 'SUMMIT' | 'LAKE' | 'SPRING' | 'BERRY' | 'SHRINE' | 'DIRECTIONS';
    borderCol: string;
    line1Text: string;
    line1Col: string;
    line2Text: string;
    line2Col: string;
}

export class Terrain {
    private offset = 0;
    private bgOffset = 0;
    public targetDistanceKm?: number;
    private readonly PIXEL = 8;
    private level = 1;
    private biome!: BiomeConfig;
    private activeVpList: number[] = [];
    private triggeredSpots = new Set<number>();
    private cuePlayedSpots = new Set<number>();
    private collectedSpots = new Set<number>();
    private photoCapturedSectors = new Set<number>();

    private wildlifeStates = new Map<number, WildlifeState>();
    private runSeed = Math.floor(Math.random() * 1_000_000) + 1;
    private randomSpecialSectors = new Map<number, HighlightType>();
    private sectorHighlightCache = new Map<number, { worldX: number; type: HighlightType } | null>();

    private hikerNpcs: HikerNPC[] = [];
    private nextNpcSpawnWorldX = 700;
    private nextOvertakerTimer = 35;
    private nextNpcId = 1;

    private pendingCards: ForegroundCardData[] = [];
    private pendingFloatingTexts: { x: number; y: number; text: string; color: string }[] = [];

    private routeOverride: RouteOverrideType = 'NORMAL';
    private routeStartWorldX = -1;
    private routeEndWorldX = -1;

    private readonly SECTOR_SIZE = 820;
    private static hmCache = new Map<string, number>();

    constructor(level = 1) {
        this.setLevel(level);
        this.randomizeStageSpecials();
    }

    /**
     * Verteilt Beerensträucher und Wanderstempel pro Lauf zufällig (0..N mal)
     * über die gesamte Etappe, statt sie berechenbar direkt am Start zu spawnen.
     */
    public randomizeStageSpecials(distanceKm?: number) {
        this.runSeed = Math.floor(Math.random() * 1_000_000) + 1;
        this.randomSpecialSectors.clear();
        this.sectorHighlightCache.clear();
        this.triggeredSpots.clear();
        this.cuePlayedSpots.clear();
        this.collectedSpots.clear();
        this.photoCapturedSectors.clear();
        this.wildlifeStates.clear();

        const maxKm = distanceKm ?? 75;
        const maxSector = Math.max(3, Math.floor(((maxKm * 1000) - 600) / this.SECTOR_SIZE));
        const candidates: number[] = [];

        for (let s = 1; s <= maxSector; s++) {
            const approxKm = Math.round((s * this.SECTOR_SIZE + 410 - GAME_CONFIG.player.startX) / 1000);
            if (approxKm > 0 && (this.activeVpList.includes(approxKm) || approxKm % 5 === 0)) continue;
            candidates.push(s);
        }

        // Fisher-Yates-Shuffle für komplett unvorhersehbare Verteilung
        for (let i = candidates.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
        }

        const maxBerries = distanceKm !== undefined ? Math.min(6, 1 + Math.floor(distanceKm / 7)) : 5;
        const maxShrines = distanceKm !== undefined ? Math.min(4, 1 + Math.floor(distanceKm / 10)) : 4;
        const berryCount = Math.floor(Math.random() * (maxBerries + 1));   // 0..N
        const shrineCount = Math.floor(Math.random() * (maxShrines + 1));  // 0..N

        let cursor = 0;
        for (let i = 0; i < berryCount && cursor < candidates.length; i++, cursor++) {
            this.randomSpecialSectors.set(candidates[cursor], 'BERRY_PATCH');
        }
        for (let i = 0; i < shrineCount && cursor < candidates.length; i++, cursor++) {
            this.randomSpecialSectors.set(candidates[cursor], 'TRAIL_SHRINE');
        }
    }

    public static calculateStageElevationHm(level: number, distanceKm: number): number {
        const key = `${level}_${distanceKm}`;
        const cached = Terrain.hmCache.get(key);
        if (cached !== undefined) return cached;

        const sim = new Terrain(level);
        const startX = GAME_CONFIG.player.startX;
        const endX = startX + distanceKm * 1000;
        const step = 10;
        let gain = 0;
        let prevY = sim.getHeightAt(startX, 400);

        for (let wx = startX + step; wx <= endX; wx += step) {
            const currY = sim.getHeightAt(wx, 400);
            if (prevY > currY) {
                gain += (prevY - currY);
            }
            prevY = currY;
        }

        const result = Math.round(gain);
        Terrain.hmCache.set(key, result);
        return result;
    }

    public setActiveVpList(list: number[]) {
        this.activeVpList = list;
    }

    private isVerpflegungspostenKm(km: number): boolean {
        return this.activeVpList.includes(km);
    }

    public getVpNumber(km: number): number {
        const idx = this.activeVpList.indexOf(km);
        return idx >= 0 ? idx + 1 : 1;
    }

    private getCompactWaypointInfo(): string {
        const currentKm = this.offset / 1000;
        const nextVp = this.activeVpList.find(vp => vp > currentKm);
        if (nextVp !== undefined) {
            const distToVp = Math.max(0.5, nextVp - currentKm).toFixed(1);
            return tr(`${distToVp} KM BIS VP ${this.getVpNumber(nextVp)}`, `${distToVp} KM TO AID ${this.getVpNumber(nextVp)}`);
        }
        if (this.targetDistanceKm !== undefined) {
            const distToFinish = Math.max(0.5, this.targetDistanceKm - currentKm).toFixed(1);
            return tr(`${distToFinish} KM BIS ZIEL`, `${distToFinish} KM TO FINISH`);
        }
        return tr('FREIES TRAINING', 'FREE TRAINING');
    }

    public setRouteOverride(type: RouteOverrideType, meters: number) {
        this.routeOverride = type;
        this.routeStartWorldX = this.offset + 500;
        this.routeEndWorldX = this.routeStartWorldX + meters;
    }

    public getActiveRouteOverride(): { type: RouteOverrideType, metersRemaining: number } {
        const rem = Math.max(0, this.routeEndWorldX - this.offset);
        if (rem <= 0) return { type: 'NORMAL', metersRemaining: 0 };
        return { type: this.routeOverride, metersRemaining: rem };
    }

    private getSpatialRouteFactorAt(worldX: number): number {
        if (this.routeOverride === 'NORMAL' || worldX <= this.routeStartWorldX || worldX >= this.routeEndWorldX) {
            return 0;
        }
        const ramp = 350;
        let strength = 1.0;
        if (worldX < this.routeStartWorldX + ramp) {
            strength = (worldX - this.routeStartWorldX) / ramp;
        } else if (worldX > this.routeEndWorldX - ramp) {
            strength = (this.routeEndWorldX - worldX) / ramp;
        }
        return this.routeOverride === 'RIDGE' ? strength : -strength;
    }

    public setLevel(level: number) {
        this.level = level;
        const theme = getLandscapeThemeForLevel(level);

        const baseFreq = level >= 50 ? 1.10 : (level >= 25 ? 1.04 : (level >= 10 ? 1.00 : 0.96));
        const baseAmp = level >= 50 ? 1.04 : (level >= 25 ? 0.92 : (level >= 10 ? 0.78 : 0.66));
        const baseJag = level >= 50 ? 1.20 : (level >= 25 ? 1.12 : (level >= 10 ? 1.04 : 0.96));

        if (theme === 'CITY') {
            this.biome = {
                name: 'ALTSTADT & STADTPARK',
                theme: 'CITY',
                freqMult: baseFreq * 0.92,
                ampMult: baseAmp * 0.76,
                jaggedness: baseJag * 0.88,
                treeDensity: 0.16,
                hasSnowCaps: level >= 45,
                hasSnowPatches: false,
                farPeakCol: '#17202b',
                farSnowCol: '#9eb2c4',
                midHillCol: '#1f2833',
                nearMeadowCol: '#29382e',
                deepGroundCol: '#090b0e',
                crustCol: '#262b30',
                rockCol: '#59636e'
            };
        } else if (theme === 'VILLAGE') {
            this.biome = {
                name: 'DÖRFER & FACHWERK-WEG',
                theme: 'VILLAGE',
                freqMult: baseFreq,
                ampMult: baseAmp * 0.88,
                jaggedness: baseJag * 0.94,
                treeDensity: 0.36,
                hasSnowCaps: level >= 35,
                hasSnowPatches: false,
                farPeakCol: '#13242b',
                farSnowCol: '#c8dce3',
                midHillCol: '#1c3328',
                nearMeadowCol: '#2e5438',
                deepGroundCol: '#080b09',
                crustCol: '#262e23',
                rockCol: '#52574f'
            };
        } else if (theme === 'MEADOW') {
            this.biome = {
                name: 'SONNIGE WIESEN & ALM',
                theme: 'MEADOW',
                freqMult: baseFreq * 0.98,
                ampMult: baseAmp * 0.94,
                jaggedness: baseJag * 0.92,
                treeDensity: 0.22,
                hasSnowCaps: level >= 35,
                hasSnowPatches: false,
                farPeakCol: '#11262e',
                farSnowCol: '#d5e6eb',
                midHillCol: '#1d4029',
                nearMeadowCol: '#31633b',
                deepGroundCol: '#080c08',
                crustCol: '#1f3622',
                rockCol: '#475948'
            };
        } else if (theme === 'ALPINE') {
            this.biome = {
                name: level >= 55 ? 'GLETSCHER-GRAT & HOCHTAL' : 'ALPIN-PANORAMA',
                theme: 'ALPINE',
                freqMult: baseFreq,
                ampMult: baseAmp,
                jaggedness: baseJag,
                treeDensity: level >= 55 ? 0.38 : 0.50,
                hasSnowCaps: true,
                hasSnowPatches: level >= 50,
                farPeakCol: '#122230',
                farSnowCol: '#dceef2',
                midHillCol: '#162b28',
                nearMeadowCol: '#213d30',
                deepGroundCol: '#090d0b',
                crustCol: '#1d2d24',
                rockCol: '#4a6470'
            };
        } else {
            this.biome = {
                name: 'TIEFER WALD & FORST-TRAIL',
                theme: 'FOREST',
                freqMult: baseFreq,
                ampMult: baseAmp,
                jaggedness: baseJag,
                treeDensity: 0.94,
                hasSnowCaps: level >= 45,
                hasSnowPatches: false,
                farPeakCol: '#102024',
                farSnowCol: '#1c3338',
                midHillCol: '#163022',
                nearMeadowCol: '#234a31',
                deepGroundCol: '#070b08',
                crustCol: '#182b1e',
                rockCol: '#334538'
            };
        }
    }

    private noise(x: number) {
        const j = this.biome ? this.biome.jaggedness : 1.0;

        const macroWave = Math.sin(x * 0.85) * 0.58;
        const midHill = Math.sin(x * 1.95 + 1.3) * 0.30 * j;
        const ridge = Math.cos(x * 3.3) * 0.12 * j;

        const terrainMod = 0.70 + 0.40 * ((Math.sin(x * 0.28) + 1) * 0.5);
        return (macroWave + midHill + ridge) * terrainMod;
    }

    private hash(n: number): number {
        return Math.abs((Math.sin(n * 12.9898) * 43758.5453) % 1);
    }

    private spawnHikerNPC(worldX: number, forceFastOvertaker = false) {
        const seed = this.nextNpcId++;
        const skinTones = ['#3b2219', '#5c3828', '#8d5524', '#c68642', '#e0ac69', '#f2ccb0', '#ffe0c8'];
        const hairStyles: ('CAP' | 'PONYTAIL' | 'BUN' | 'BRAIDS' | 'HIJAB' | 'BEANIE')[] = [
            'PONYTAIL', 'BUN', 'BRAIDS', 'HIJAB', 'CAP', 'BEANIE'
        ];
        const jackets = ['#c85a32', '#3b7a57', '#3d6b8c', '#b8862d', '#7a4b6e', '#4f7cac', '#8cb369'];
        const packs = ['#2b343b', '#5c4028', '#8c4227', '#384740', '#4a3525'];
        const hats = ['#1a1412', '#2b1b12', '#e09f3e', '#d94136', '#7a4b6e', '#3d5943'];
        const mutters = [
            tr('Servus!', 'Howdy!'),
            tr('Moin!', 'Morning!'),
            tr('Starke Pace!', 'Strong pace!'),
            tr('Zieh durch!', 'Keep going!')
        ];

        let needType: HikerNeedType = 'NONE';
        let isResting = false;
        let baseSpeed = 0.56 + this.hash(seed * 3.7) * 0.32;
        let shortMutter: string | undefined = undefined;
        let shortCallout = '';
        let thankYouText = '';

        if (forceFastOvertaker) {
            baseSpeed = 1.24 + (seed % 3) * 0.08;
            isResting = false;
            shortMutter = tr('Links vorbei!', 'On your left!');
        } else {
            const eventRoll = this.hash(seed * 17.3);

            if (eventRoll < 0.065) {
                needType = 'NEED_PLASTER';
                isResting = true;
                baseSpeed = 0.48;
                shortCallout = tr('BLASE! PFLASTER?', 'BLISTER! PLASTER?');
                thankYouText = tr('+4% MAX-CAP, FLOW & +15 TP!', '+4% MAX CAP, FLOW & +15 TP!');
            } else if (eventRoll < 0.13) {
                needType = 'NEED_SNACK';
                isResting = true;
                baseSpeed = 0.50;
                shortCallout = tr('HUNGERAST! RIEGEL?', 'BONKED! SNACK?');
                thankYouText = tr('+4% MAX-CAP, FLOW & +15 TP!', '+4% MAX CAP, FLOW & +15 TP!');
            } else if (eventRoll < 0.19) {
                needType = 'NEED_WATER';
                isResting = true;
                baseSpeed = 0.52;
                shortCallout = tr('DURST! WASSER?', 'THIRSTY! WATER?');
                thankYouText = tr('+3% MAX-CAP, FLOW & +15 TP!', '+3% MAX CAP, FLOW & +15 TP!');
            } else if (eventRoll < 0.25) {
                needType = 'NEED_DIRECTIONS';
                isResting = true;
                baseSpeed = 0.62;
                shortCallout = tr('VERLAUFEN! WEG?', 'LOST! WAY?');
                thankYouText = tr('0.7 KM FLOW & +15 TP KARMA!', '0.7 KM FLOW & +15 TP KARMA!');
            } else {
                needType = 'NONE';
                isResting = eventRoll > 0.86;
                if (this.hash(seed * 9.1) < 0.25) {
                    shortMutter = mutters[seed % mutters.length];
                }
            }
        }

        this.hikerNpcs.push({
            id: seed,
            worldX,
            baseSpeed,
            isResting,
            stateTimer: 9 + Math.random() * 15,
            stepPhase: Math.random() * 10,
            skinCol: skinTones[seed % skinTones.length],
            hairStyle: hairStyles[seed % hairStyles.length],
            jacketCol: jackets[seed % jackets.length],
            packCol: packs[seed % packs.length],
            hatCol: hats[seed % hats.length],
            needType,
            shortMutter,
            shortCallout,
            thankYouText,
            interacted: false,
            greetedSoundPlayed: false
        });
    }

    public update(speed: number, dtScale = 1.0) {
        const dtSeconds = dtScale / 60;
        const stepMeters = speed * dtScale;
        this.offset += stepMeters;
        this.bgOffset += (speed * 0.22) * dtScale;

        const finishWorldX = this.targetDistanceKm !== undefined
            ? GAME_CONFIG.player.startX + this.targetDistanceKm * 1000
            : null;

        while (this.nextNpcSpawnWorldX < this.offset + 2200) {
            if (finishWorldX !== null && this.nextNpcSpawnWorldX >= finishWorldX - 240) {
                break;
            }
            const startXOffset = GAME_CONFIG.player.startX;
            const distFrom5KmSign = Math.abs(((this.nextNpcSpawnWorldX - startXOffset) % 5000) - 2500);
            if (distFrom5KmSign < 2320) {
                this.spawnHikerNPC(this.nextNpcSpawnWorldX, false);
            }
            this.nextNpcSpawnWorldX += 750 + Math.floor(Math.random() * 500);
        }

        this.nextOvertakerTimer -= dtSeconds;
        if (this.nextOvertakerTimer <= 0) {
            this.nextOvertakerTimer = 42 + Math.random() * 35;
            if (finishWorldX === null || this.offset < finishWorldX - 350) {
                this.spawnHikerNPC(this.offset - 80, true);
            }
        }

        for (const npc of this.hikerNpcs) {
            if (finishWorldX !== null && npc.worldX >= finishWorldX - 15) {
                const slotOffset = 20 + (npc.id % 5) * 28;
                npc.worldX = Math.min(npc.worldX, finishWorldX + slotOffset);
                npc.celebratingFinish = true;
                npc.isResting = false;
                npc.needType = 'NONE';
                continue;
            }

            npc.stateTimer -= dtSeconds;
            if (npc.stateTimer <= 0) {
                if (npc.needType !== 'NONE' && !npc.interacted) {
                    npc.isResting = true;
                    npc.stateTimer = 10;
                } else {
                    npc.isResting = !npc.isResting;
                    npc.stateTimer = npc.isResting ? (5 + Math.random() * 7) : (18 + Math.random() * 24);
                }
            }

            if (!npc.isResting) {
                const slope = this.getSlopeAt(npc.worldX, 500);
                const slopeMod = Math.max(0.68, Math.min(1.18, 1.0 - slope * 0.014));
                const actualNpcSpeed = npc.baseSpeed * slopeMod;
                npc.worldX += actualNpcSpeed * dtScale;
                if (finishWorldX !== null && npc.worldX >= finishWorldX - 15) {
                    npc.worldX = finishWorldX + 20 + (npc.id % 5) * 28;
                    npc.celebratingFinish = true;
                }
                npc.stepPhase += actualNpcSpeed * 0.14 * dtScale;
            }
        }

        this.hikerNpcs = this.hikerNpcs.filter(
            npc => npc.worldX > this.offset - 600 && npc.worldX < this.offset + 3500
        );
    }

    public addBonusOffsetMeters(meters: number) {
        this.offset += meters;
    }

    public getOffset() {
        return this.offset;
    }

    public getHeightAt(worldX: number, baseHeight: number): number {
        const loweredBase = baseHeight * 1.11;
        const freq = GAME_CONFIG.terrain.frequency * this.biome.freqMult;
        const routeFactor = this.getSpatialRouteFactorAt(worldX);

        const routeAmpMod = routeFactor >= 0
            ? (1.0 + routeFactor * 0.35)
            : (1.0 + routeFactor * 0.62);

        const amp = GAME_CONFIG.terrain.amplitude * this.biome.ampMult * routeAmpMod;
        return loweredBase + (this.noise(worldX * freq) * amp);
    }

    private getPixelHeightAt(worldX: number, baseHeight: number): number {
        const raw = this.getHeightAt(worldX, baseHeight);
        return Math.floor(raw / this.PIXEL) * this.PIXEL;
    }

    public getSlopeAt(worldX: number, baseHeight: number): number {
        const currentY = this.getHeightAt(worldX, baseHeight);
        const nextY = this.getHeightAt(worldX + 10, baseHeight);
        return ((currentY - nextY) / 10) * 100;
    }

    private getColorForSlope(slope: number, colHash: number): string {
        const absSlope = Math.abs(slope);
        if (this.biome.hasSnowPatches && absSlope <= 4.0 && colHash > 0.65) {
            return '#b8d8e3';
        }
        if (absSlope <= 5.0) return '#58875a';
        if (absSlope <= 12.0) return '#c9a654';
        if (absSlope <= 20.0) return '#c47335';
        return '#b3423b';
    }

    private findSectorPeakOrValley(sectorIndex: number): {
        peakX: number | null;
        valleyX: number | null;
    } {
        const freq = GAME_CONFIG.terrain.frequency * this.biome.freqMult;
        const startX = sectorIndex * this.SECTOR_SIZE + 120;
        const endX = (sectorIndex + 1) * this.SECTOR_SIZE - 120;

        let bestPeakX: number | null = null;
        let minNoise = 999;
        let bestValleyX: number | null = null;
        let maxNoise = -999;

        for (let wx = startX; wx <= endX; wx += 24) {
            const n = this.noise(wx * freq);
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
            const nLeft = this.noise((bestPeakX - 110) * freq);
            const nRight = this.noise((bestPeakX + 110) * freq);
            if (minNoise > -0.32 || nLeft <= minNoise + 0.015 || nRight <= minNoise + 0.015) {
                bestPeakX = null;
            }
        }

        if (bestValleyX !== null) {
            const nLeft = this.noise((bestValleyX - 110) * freq);
            const nRight = this.noise((bestValleyX + 110) * freq);
            if (maxNoise < 0.25 || nLeft >= maxNoise - 0.01 || nRight >= maxNoise - 0.01) {
                bestValleyX = null;
            }
        }

        return { peakX: bestPeakX, valleyX: bestValleyX };
    }

    private getSectorHighlight(sectorIndex: number): { worldX: number, type: HighlightType } | null {
        if (sectorIndex <= 0) return null;
        if (this.targetDistanceKm !== undefined) {
            const finishWx = GAME_CONFIG.player.startX + this.targetDistanceKm * 1000;
            if (sectorIndex * this.SECTOR_SIZE + 160 >= finishWx - 220) {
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
            if (this.activeVpList.includes(nearKm) && Math.abs(wx - (startXOffset + nearKm * 1000)) < 190) {
                return false;
            }
            return true;
        };

        const specialType = this.randomSpecialSectors.get(sectorIndex);
        if (specialType) {
            const wx = sectorIndex * this.SECTOR_SIZE + 170 + Math.floor(this.hash(sectorIndex * 7.1 + this.runSeed) * 430);
            const res = isClearOf5KmSign(wx) ? { worldX: wx, type: specialType } : { worldX: sectorIndex * this.SECTOR_SIZE + 360, type: specialType };
            this.sectorHighlightCache.set(sectorIndex, res);
            return res;
        }

        const roll = this.hash(sectorIndex * 19.37 + this.runSeed);
        if (roll > 0.56) {
            this.sectorHighlightCache.set(sectorIndex, null);
            return null;
        }

        const { peakX, valleyX } = this.findSectorPeakOrValley(sectorIndex);
        const typeRoll = this.hash(sectorIndex * 41.9 + this.runSeed * 0.73);

        if (peakX !== null && typeRoll < 0.34 && isClearOf5KmSign(peakX)) {
            const res = { worldX: peakX, type: 'SUMMIT_VISTA' as HighlightType };
            this.sectorHighlightCache.set(sectorIndex, res);
            return res;
        }

        if (valleyX !== null && typeRoll >= 0.34 && typeRoll < 0.50 && isClearOf5KmSign(valleyX)) {
            const res = { worldX: valleyX, type: 'MOUNTAIN_LAKE' as HighlightType };
            this.sectorHighlightCache.set(sectorIndex, res);
            return res;
        }

        const worldX = sectorIndex * this.SECTOR_SIZE + 180 + Math.floor(this.hash(sectorIndex * 7.1 + this.runSeed) * 420);
        if (!isClearOf5KmSign(worldX)) {
            this.sectorHighlightCache.set(sectorIndex, null);
            return null;
        }

        let type: HighlightType = 'WILDLIFE';
        if (typeRoll < 0.14) type = 'STREAM_BRIDGE';
        else if (typeRoll < 0.24) type = 'WIDE_RIVER';
        else if (typeRoll < 0.33) type = 'WATERFALL_CLIFF';
        else if (typeRoll < 0.43) type = 'SPRING_FOUNTAIN';
        else if (typeRoll < 0.62) type = 'WILDLIFE';
        else if (typeRoll < 0.74) type = 'SQUIRREL_TREE';
        else if (typeRoll < 0.84) type = 'OWL_TREE';
        else if (typeRoll < 0.93) type = 'WOODPECKER_TREE';
        else type = 'RUSTLING_BUSH';

        const res = { worldX, type };
        this.sectorHighlightCache.set(sectorIndex, res);
        return res;
    }

    public tryInteractAtPlayer(
        playerScreenX: number,
        player?: Player
    ): 'SPRING_FOUNTAIN' | 'SUMMIT_VISTA' | 'MOUNTAIN_LAKE' | 'BERRY_PATCH' | 'TRAIL_SHRINE' | 'NPC_HELPED' | 'NPC_NO_ITEM' | null {
        const playerWorldX = this.offset + playerScreenX;

        if (player) {
            for (const npc of this.hikerNpcs) {
                if (npc.needType !== 'NONE' && !npc.interacted && Math.abs(npc.worldX - playerWorldX) < 185) {
                    if (npc.needType === 'NEED_PLASTER') {
                        if (player.plasterCharges <= 0) return 'NPC_NO_ITEM';
                        player.plasterCharges--;
                        npc.interacted = true;
                        npc.isResting = false;
                        npc.baseSpeed = 0.88;
                        player.restoreFatigueCap(4);
                        player.recordKarmaHelp(15);
                        player.triggerFlowBoost(900, 10, tr('★ PFLASTER GEGEBEN: +4% MAX & +15 TP!', '★ PLASTER SHARED: +4% MAX & +15 TP!'));
                        return 'NPC_HELPED';
                    } else if (npc.needType === 'NEED_SNACK') {
                        if (player.snackCharges <= 0) return 'NPC_NO_ITEM';
                        player.snackCharges--;
                        npc.interacted = true;
                        npc.isResting = false;
                        npc.baseSpeed = 0.88;
                        player.restoreFatigueCap(4);
                        player.recordKarmaHelp(15);
                        player.triggerFlowBoost(900, 12, tr('★ RIEGEL GETEILT: +4% MAX & +15 TP!', '★ SNACK SHARED: +4% MAX & +15 TP!'));
                        return 'NPC_HELPED';
                    } else if (npc.needType === 'NEED_WATER') {
                        if (player.waterCharges <= 0) return 'NPC_NO_ITEM';
                        player.waterCharges--;
                        npc.interacted = true;
                        npc.isResting = false;
                        npc.baseSpeed = 0.88;
                        player.restoreFatigueCap(3);
                        player.recordKarmaHelp(15);
                        player.triggerFlowBoost(800, 10, tr('★ WASSER GETEILT: +3% MAX & +15 TP!', '★ WATER SHARED: +3% MAX & +15 TP!'));
                        return 'NPC_HELPED';
                    } else if (npc.needType === 'NEED_DIRECTIONS') {
                        npc.interacted = true;
                        npc.isResting = false;
                        npc.baseSpeed = 0.92;
                        player.recordKarmaHelp(15);
                        player.triggerFlowBoost(700, 5, tr('🗺️ WEG GEWIESEN: FLOW & +15 TP!', '🗺️ DIRECTIONS GIVEN: FLOW & +15 TP!'));
                        return 'NPC_HELPED';
                    }
                }
            }
        }

        const currentSector = Math.floor(playerWorldX / this.SECTOR_SIZE);
        for (let s = currentSector - 1; s <= currentSector + 1; s++) {
            if (this.collectedSpots.has(s)) continue;
            const hl = this.getSectorHighlight(s);
            if (!hl) continue;
            if (
                hl.type === 'SPRING_FOUNTAIN' ||
                hl.type === 'SUMMIT_VISTA' ||
                hl.type === 'MOUNTAIN_LAKE' ||
                hl.type === 'BERRY_PATCH' ||
                hl.type === 'TRAIL_SHRINE'
            ) {
                if (Math.abs(hl.worldX - playerWorldX) < 185) {
                    this.collectedSpots.add(s);
                    return hl.type;
                }
            }
        }
        return null;
    }

    /**
     * Analysiert für die Foto-Funktion ([F]) das lohnendste Motiv im aktuellen Bildausschnitt.
     */
    public inspectPhotoSubject(
        playerScreenX: number,
        isNight: boolean,
        hasRainbow: boolean,
        weather: 'CLEAR' | 'MIST' | 'RAIN' | 'STORM'
    ): { label: string; bonusTp: number } {
        const playerWorldX = this.offset + playerScreenX;

        if (this.targetDistanceKm !== undefined) {
            const finishWx = GAME_CONFIG.player.startX + this.targetDistanceKm * 1000;
            if (Math.abs(finishWx - playerWorldX) < 320 && !this.photoCapturedSectors.has(-999)) {
                this.photoCapturedSectors.add(-999);
                return { label: tr('ZIEL-PANORAMA', 'FINISH PANORAMA'), bonusTp: 18 };
            }
        }

        const currentSector = Math.floor(playerWorldX / this.SECTOR_SIZE);
        for (let s = currentSector - 1; s <= currentSector + 1; s++) {
            const hl = this.getSectorHighlight(s);
            if (!hl) continue;
            if (Math.abs(hl.worldX - playerWorldX) < 340 && !this.photoCapturedSectors.has(s)) {
                this.photoCapturedSectors.add(s);
                switch (hl.type) {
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
        if ((this.biome.theme === 'CITY' || this.biome.theme === 'VILLAGE') && !this.photoCapturedSectors.has(urbanKey)) {
            this.photoCapturedSectors.add(urbanKey);
            return {
                label: this.biome.theme === 'CITY' ? tr('ALTSTADT-KULISSE', 'OLD TOWN VIEW') : tr('FACHWERK-IDYLLE', 'VILLAGE CHARM'),
                bonusTp: 10
            };
        }

        return { label: tr('TRAIL-ERINNERUNG', 'TRAIL MEMORY'), bonusTp: 3 };
    }

    public draw(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        _timeOfDay: number,
        soundManager?: SoundManager,
        playerScreenX = Math.floor(width * 0.33),
        dtScale = 1.0,
        nightFactor = 0.0,
        player?: Player
    ) {
        ctx.imageSmoothingEnabled = false;
        const P = this.PIXEL;
        const rawBaseHeight = height * 0.64;
        const loweredRefY = Math.floor((height * 0.71) / P) * P;

        this.pendingCards = [];
        this.pendingFloatingTexts = [];

        // 1. PARALLAX-PANORAMA (angepasst an CITY / VILLAGE / MEADOW / FOREST / ALPINE)
        const stepBg = P * 2;
        const farScroll = this.bgOffset * 0.5;
        const startFarWx = Math.floor(farScroll / stepBg) * stepBg;
        for (let wx = startFarWx - stepBg; wx <= startFarWx + width + stepBg * 2; wx += stepBg) {
            const sx = Math.floor(wx - farScroll);
            if (this.biome.theme === 'CITY') {
                const blockIdx = Math.floor(wx / (stepBg * 3));
                const bH = 85 + Math.floor(this.hash(blockIdx * 9.3) * 190);
                const py = Math.floor((loweredRefY - 170 - bH) / P) * P;
                ctx.fillStyle = blockIdx % 3 === 0 ? '#1b2430' : this.biome.farPeakCol;
                ctx.fillRect(sx, py, stepBg, height - py);
                if (nightFactor > 0.12 && this.hash(blockIdx * 4.1) > 0.45 && (wx % (stepBg * 2) === 0)) {
                    ctx.fillStyle = '#ffd166';
                    ctx.fillRect(sx + Math.floor(P * 0.5), py + P * 3, P, P);
                }
            } else {
                const mountainScale = this.biome.hasSnowCaps ? 280 : (this.biome.theme === 'MEADOW' ? 140 : 190);
                const sharpPeak = Math.pow(Math.abs(Math.sin(wx * 0.00032)), 0.75) * mountainScale;
                const rawY = loweredRefY - 195 - sharpPeak + (Math.sin(wx * 0.0011) * 35);
                const py = Math.floor(rawY / P) * P;

                ctx.fillStyle = this.biome.farPeakCol;
                ctx.fillRect(sx, py, stepBg, height - py);

                if (this.biome.hasSnowCaps && sharpPeak > 140) {
                    const snowDepth = Math.floor(((sharpPeak - 140) * 0.45) / P) * P;
                    ctx.fillStyle = this.biome.farSnowCol;
                    ctx.fillRect(sx, py, stepBg, Math.max(P, snowDepth));
                }
            }
        }

        const midScroll = this.bgOffset;
        const startMidWx = Math.floor(midScroll / stepBg) * stepBg;
        for (let wx = startMidWx - stepBg; wx <= startMidWx + width + stepBg * 2; wx += stepBg) {
            const sx = Math.floor(wx - midScroll);
            const hillWave = Math.sin(wx * 0.0008) * 75 + Math.cos(wx * 0.0019) * 35;
            const treeTops = (this.biome.theme === 'MEADOW' || this.biome.theme === 'CITY')
                ? P
                : ((Math.floor(wx / stepBg) % 2 === 0) ? P * 3 : P);
            const py = Math.floor((loweredRefY - 140 - hillWave - treeTops) / P) * P;

            ctx.fillStyle = this.biome.midHillCol;
            ctx.fillRect(sx, py, stepBg, height - py);

            const hutSlot = Math.floor(wx / (stepBg * 14));
            if (wx % (stepBg * 14) === 0 && (this.biome.theme === 'VILLAGE' || this.biome.theme === 'CITY' || this.hash(hutSlot * 7.3) > 0.65)) {
                const roofCol = this.biome.theme === 'CITY' ? '#2c3947' : '#5e2b22';
                ctx.fillStyle = '#182124';
                ctx.fillRect(sx, py - P * 3, P * 4, P * 3);
                ctx.fillStyle = roofCol;
                ctx.fillRect(sx - P, py - P * 4, P * 6, P);
                if (nightFactor > 0.15) {
                    ctx.fillStyle = '#ffd166';
                    ctx.fillRect(sx + P, py - P * 2, P, P);
                }
            }
        }

        const nearScroll = this.offset * 0.48;
        const startNearWx = Math.floor(nearScroll / stepBg) * stepBg;
        for (let wx = startNearWx - stepBg * 2; wx <= startNearWx + width + stepBg * 2; wx += stepBg) {
            const sx = Math.floor(wx - nearScroll);
            const meadowWave = Math.sin(wx * 0.0014) * 50 + Math.sin(wx * 0.0031) * 24;
            const py = Math.floor((loweredRefY - 64 - meadowWave) / P) * P;

            ctx.fillStyle = this.biome.nearMeadowCol;
            ctx.fillRect(sx, py, stepBg, height - py);

            ctx.fillStyle = this.biome.theme === 'CITY' ? '#49545e' : '#386b48';
            ctx.fillRect(sx, py, stepBg, P * 2);

            const bgTreeSlot = Math.floor(wx / stepBg);
            if (bgTreeSlot % 6 === 0 && this.hash(bgTreeSlot) > (this.biome.theme === 'MEADOW' ? 0.72 : 0.35)) {
                ctx.fillStyle = '#1e3d2b';
                ctx.fillRect(sx, py - P * 6, P * 3, P * 6);
                ctx.fillRect(sx - P, py - P * 4, P * 5, P * 3);
            }
        }

        const startWorldX = Math.floor(this.offset / P) * P;
        const endWorldX = startWorldX + width + P * 2;

        // 2. LANDSCHAFTS-REQUISITEN (Bäume, Felsen, Weidezäune, Dörfer, Stadthäuser)
        for (let wx = startWorldX - 140; wx <= endWorldX + 140; wx += P) {
            const gridIndex = Math.floor(wx / P);
            if (gridIndex % 6 === 0) {
                const roll = this.hash(gridIndex);
                const sx = Math.floor(wx - this.offset);
                const groundY = this.getPixelHeightAt(wx, rawBaseHeight);

                if (this.biome.theme === 'CITY' && gridIndex % 24 === 0 && roll < 0.72) {
                    this.drawCityBuilding(ctx, sx, groundY, gridIndex, nightFactor);
                    continue;
                }
                if (this.biome.theme === 'VILLAGE' && gridIndex % 24 === 0 && roll < 0.56) {
                    this.drawVillageHouse(ctx, sx, groundY, gridIndex, nightFactor);
                    continue;
                }
                if (this.biome.theme === 'MEADOW' && gridIndex % 18 === 0 && roll < 0.55) {
                    this.drawPastureFence(ctx, sx, groundY);
                }

                const zoneWave = (Math.sin(wx * 0.0004) + 1) * 0.5;
                const routeFactor = this.getSpatialRouteFactorAt(wx);
                const routeTreeMod = -routeFactor * 0.38;
                const effectiveTreeChance = Math.max(0.08, Math.min(0.96, this.biome.treeDensity + zoneWave * 0.18 + routeTreeMod));

                if (roll < effectiveTreeChance) {
                    const speciesRoll = this.hash(gridIndex * 11.3);
                    if (speciesRoll < 0.38 || routeFactor < -0.3 || this.biome.theme === 'CITY' || this.biome.theme === 'MEADOW') {
                        this.drawDeciduousTree(ctx, sx, groundY, gridIndex);
                    } else if (speciesRoll < 0.60) {
                        this.drawBirchTree(ctx, sx, groundY, gridIndex);
                    } else {
                        this.drawGiantConifer(ctx, sx, groundY, gridIndex);
                    }
                } else if (this.biome.theme === 'ALPINE' && (roll > 0.62 || routeFactor > 0.3)) {
                    this.drawAlpineFeature(ctx, sx, groundY, gridIndex);
                }
            }
        }

        // 3. ERDREICH, WIESENBODEN & KOPFSTEINPFLASTER IN DORF/STADT
        for (let wx = startWorldX; wx <= endWorldX; wx += P) {
            const sx = Math.floor(wx - this.offset);
            const y = this.getPixelHeightAt(wx, rawBaseHeight);
            const slope = this.getSlopeAt(wx, rawBaseHeight);
            const colIndex = Math.floor(wx / P);
            const colHash = this.hash(colIndex);

            ctx.fillStyle = this.biome.deepGroundCol;
            ctx.fillRect(sx, y, P, height - y);

            const crustDepth = (8 + Math.floor(colHash * 10)) * P;
            ctx.fillStyle = this.biome.crustCol;
            ctx.fillRect(sx, y + P * 2, P, crustDepth);

            const subDepth = (14 + Math.floor(this.hash(colIndex * 3) * 12)) * P;
            ctx.fillStyle = this.biome.theme === 'CITY' ? '#171b20' : '#121f17';
            ctx.fillRect(sx, y + crustDepth, P, subDepth);

            if (colHash > 0.55) {
                ctx.fillStyle = this.biome.rockCol;
                const rockY = y + (4 + Math.floor(colHash * 11)) * P;
                ctx.fillRect(sx, rockY, P * 2, P * 2);
            }

            const urbanZone = Math.sin(wx * 0.0012);
            const isCobble =
                this.biome.theme === 'CITY'
                    ? urbanZone > -0.35
                    : (this.biome.theme === 'VILLAGE' && urbanZone > 0.25);

            if (isCobble) {
                ctx.fillStyle = (colIndex % 2 === 0) ? '#636c75' : '#4a5259';
                ctx.fillRect(sx, y, P, P * 2);
                ctx.fillStyle = '#333940';
                ctx.fillRect(sx, y + P * 2, P, P * 2);
            } else {
                ctx.fillStyle = this.getColorForSlope(slope, colHash);
                ctx.fillRect(sx, y, P, P * 2);
                ctx.fillStyle = '#3d6642';
                ctx.fillRect(sx, y + P * 2, P, P * 2);

                const grassThreshold = this.biome.theme === 'MEADOW' ? 0.25 : 0.42;
                if (colHash > grassThreshold) {
                    const grassHeight = (colHash > 0.78) ? P * 2 : P;
                    ctx.fillStyle = (colHash > 0.7) ? '#6ea15a' : '#497848';
                    ctx.fillRect(sx, y - grassHeight, P, grassHeight);

                    const flowerThreshold = this.biome.theme === 'MEADOW' ? 0.62 : 0.88;
                    if (colHash > flowerThreshold) {
                        const flowerColors = ['#ffd166', '#e05a47', '#68b5e8', '#f2e8cf', '#ff8fa3'];
                        ctx.fillStyle = flowerColors[colIndex % flowerColors.length];
                        ctx.fillRect(sx, y - grassHeight - P, P, P);
                    }
                }
            }
        }

        // 4. HIGHLIGHTS, [SPACE]-SOUNDS & FLÜCHTENDE WILDTIERE (Entities ~12% größer mit entityP = 9)
        const entityP = 9;
        const startSector = Math.floor((startWorldX - 600) / this.SECTOR_SIZE);
        const endSector = Math.ceil((endWorldX + 600) / this.SECTOR_SIZE);

        let closestWaterDist = 9999;
        let closestWaterSignedDx = 0;
        let closestWaterType: 'STREAM' | 'WATERFALL' | 'RIVER' | 'LAKE' = 'STREAM';

        for (let s = startSector; s <= endSector; s++) {
            const hl = this.getSectorHighlight(s);
            if (!hl) continue;

            const sx = Math.round(hl.worldX - this.offset);
            const y = this.getPixelHeightAt(hl.worldX, rawBaseHeight);
            const signedDx = sx - playerScreenX;
            const absDist = Math.abs(signedDx);

            if (
                hl.type === 'STREAM_BRIDGE' ||
                hl.type === 'WATERFALL_CLIFF' ||
                hl.type === 'MOUNTAIN_LAKE' ||
                hl.type === 'WIDE_RIVER' ||
                hl.type === 'SPRING_FOUNTAIN'
            ) {
                if (absDist < closestWaterDist) {
                    closestWaterDist = absDist;
                    closestWaterSignedDx = signedDx;
                    closestWaterType =
                        hl.type === 'WATERFALL_CLIFF' ? 'WATERFALL' :
                            hl.type === 'WIDE_RIVER' ? 'RIVER' :
                                hl.type === 'MOUNTAIN_LAKE' ? 'LAKE' : 'STREAM';
                }
            }

            if (
                (hl.type === 'SPRING_FOUNTAIN' || hl.type === 'SUMMIT_VISTA' || hl.type === 'MOUNTAIN_LAKE' || hl.type === 'BERRY_PATCH' || hl.type === 'TRAIL_SHRINE') &&
                absDist < 190 &&
                !this.cuePlayedSpots.has(s)
            ) {
                this.cuePlayedSpots.add(s);
                if (soundManager) {
                    soundManager.playSpotAvailableCue(signedDx / 250);
                }
            }

            if (sx >= -320 && sx <= width + 320) {
                if (hl.type === 'MOUNTAIN_LAKE') {
                    this.drawMountainLake(ctx, sx, y, entityP, absDist, s);
                } else if (hl.type === 'WIDE_RIVER') {
                    this.drawWideRiver(ctx, sx, y, entityP, height);
                } else if (hl.type === 'STREAM_BRIDGE') {
                    this.drawStreamWithBridge(ctx, sx, y, entityP, height);
                } else if (hl.type === 'WATERFALL_CLIFF') {
                    this.drawCliffWaterfall(ctx, sx, y, entityP, height);
                } else if (hl.type === 'SPRING_FOUNTAIN') {
                    this.drawSpringFountain(ctx, sx, y, entityP, absDist, s);
                } else if (hl.type === 'SUMMIT_VISTA') {
                    this.drawSummitVista(ctx, sx, y, entityP, absDist, s);
                } else if (hl.type === 'BERRY_PATCH') {
                    this.drawBerryPatch(ctx, sx, y, entityP, absDist, s);
                } else if (hl.type === 'TRAIL_SHRINE') {
                    this.drawTrailShrine(ctx, sx, y, entityP, absDist, s);
                } else if (hl.type === 'OWL_TREE') {
                    this.drawOwlTree(ctx, sx, y, entityP, signedDx, s, nightFactor, soundManager, player);
                } else if (hl.type === 'SQUIRREL_TREE') {
                    this.drawSquirrelTree(ctx, sx, y, entityP, signedDx, s, soundManager, player);
                } else if (hl.type === 'WOODPECKER_TREE') {
                    this.drawWoodpeckerTree(ctx, sx, y, entityP, signedDx, s, soundManager, player);
                } else if (hl.type === 'RUSTLING_BUSH') {
                    this.drawRustlingBush(ctx, sx, y, entityP, signedDx, s, soundManager);
                } else if (hl.type === 'WILDLIFE') {
                    this.drawFleeingWildlife(ctx, hl.worldX, rawBaseHeight, entityP, signedDx, s, dtScale, soundManager, player);
                }
            }
        }

        const maxWaterHearDist = (closestWaterType === 'WATERFALL' || closestWaterType === 'RIVER') ? 680 : 520;
        if (soundManager) {
            if (closestWaterDist < maxWaterHearDist) {
                const proximity = 1.0 - (closestWaterDist / maxWaterHearDist);
                const pan = Math.max(-1, Math.min(1, closestWaterSignedDx / 350));
                soundManager.updateSpatialWater(proximity, pan, closestWaterType);
            } else {
                soundManager.updateSpatialWater(0, 0, 'STREAM');
            }
        }

        // 5. START-ARENA (0 KM), SCHILDER ALLE 5 KM, VPs & GROSSES ZIEL-STADION (nach dem Ziel ist Ende!)
        const minKm = Math.max(0, Math.floor((this.offset - playerScreenX - 350) / 1000));
        const maxKm = Math.ceil((this.offset + (width - playerScreenX) + 350) / 1000);

        for (let km = minKm; km <= maxKm; km++) {
            if (this.targetDistanceKm !== undefined && km > this.targetDistanceKm) continue;
            const wx = playerScreenX + km * 1000;
            const sx = Math.round(wx - this.offset);
            const y = this.getPixelHeightAt(wx, rawBaseHeight);
            const isFinish = this.targetDistanceKm !== undefined && km === this.targetDistanceKm;

            if (km === 0) {
                this.drawPixelStartArch(ctx, wx, sx, y, entityP, rawBaseHeight);
            } else if (isFinish) {
                this.drawPixelFinishArena(ctx, wx, sx, y, entityP, rawBaseHeight, nightFactor);
            } else if (this.isVerpflegungspostenKm(km)) {
                const vpNum = this.getVpNumber(km);
                this.drawBustlingVP(ctx, wx, sx, y, km, vpNum, entityP, rawBaseHeight, nightFactor);
            } else if (km > 0 && km % 5 === 0) {
                this.drawStandardKmSign(ctx, sx, y, km, entityP);
            }
        }

        // 6. MITWANDERER
        this.drawDynamicHikers(ctx, width, rawBaseHeight, playerScreenX, nightFactor, soundManager, player);

        // 7. VORDERGRUND-SILHOUETTE UNTEN
        const fgScroll = this.offset * 1.35;
        const stepFg = P * 2;
        const startFgWx = Math.floor(fgScroll / stepFg) * stepFg;
        for (let wx = startFgWx - stepFg; wx <= startFgWx + width + stepFg * 2; wx += stepFg) {
            const sx = Math.floor(wx - fgScroll);
            const fgIdx = Math.floor(wx / stepFg);
            const hRoll = this.hash(fgIdx * 5.3);
            const bladeH = (2 + Math.floor(hRoll * 4)) * P;
            ctx.fillStyle = '#050806';
            ctx.fillRect(sx, height - bladeH, stepFg, bladeH);
        }
    }

    /**
     * Zeichnet alle Interaktions-Karten, Spieler-Event-Meldungen & schwebenden Zurufe
     * garantiert überlappungsfrei im Vordergrund (bei Kollision nach oben gestackt)!
     */
    public drawForegroundPrompts(
        ctx: CanvasRenderingContext2D,
        screenWidth: number,
        screenHeight = 800,
        player?: Player
    ) {
        ctx.save();

            interface PlacedRect {
                x: number;
                y: number;
                w: number;
                h: number;
            }

            const MAX_UI_WIDTH = 1600;
            const uiWidth = Math.min(screenWidth, MAX_UI_WIDTH);
            const offsetX = Math.floor((screenWidth - uiWidth) / 2);
            const leftHudRight = offsetX + 24 + 390;
            const rightHudLeft = offsetX + uiWidth - 468 - 24;
            const topHudBottom = 385;

            const placedRects: PlacedRect[] = [];
            const gapX = 10;
            const gapY = 10;

            const overlaps = (a: PlacedRect, b: PlacedRect, padX = gapX, padY = gapY) =>
                a.x < b.x + b.w + padX &&
                a.x + a.w + padX > b.x &&
                a.y < b.y + b.h + padY &&
                a.y + a.h + padY > b.y;

            const placeRect = (desiredX: number, desiredY: number, w: number, h: number): PlacedRect => {
                const minX = 16;
                const maxX = Math.max(minX, screenWidth - w - 16);
                let x = Math.max(minX, Math.min(maxX, Math.round(desiredX)));
                let y = Math.min(Math.max(16, Math.round(desiredY)), Math.max(16, screenHeight - h - 100));

                // Falls wir im oberen HUD-Bereich landen, in die freie Mitte verschieben, sofern Platz ist
                if (y < topHudBottom && (rightHudLeft - leftHudRight) >= w + 24) {
                    if (x < leftHudRight + 12) x = leftHudRight + 12;
                    if (x + w > rightHudLeft - 12) x = rightHudLeft - w - 12;
                }

                const candidate: PlacedRect = { x, y, w, h };

                // Kollisionen mit bereits platzierten Boxen auflösen: nach oben stacken!
                let safety = 0;
                while (safety++ < 30) {
                    const hit = placedRects.find(r => overlaps(candidate, r));
                    if (!hit) break;
                    candidate.y = hit.y - candidate.h - gapY;

                    if (candidate.y < topHudBottom && (rightHudLeft - leftHudRight) >= w + 24) {
                        if (candidate.x < leftHudRight + 12) candidate.x = leftHudRight + 12;
                        if (candidate.x + w > rightHudLeft - 12) candidate.x = rightHudLeft - w - 12;
                    }
                }

                // Falls durch extremes Stacking der obere Rand unterschritten würde, seitlich ausweichen
                if (candidate.y < 14) {
                    candidate.y = 14;
                    for (let step = 1; step <= 8; step++) {
                        const tryRight = Math.min(maxX, x + step * (w * 0.55));
                        const rCand = { x: tryRight, y: candidate.y, w, h };
                        if (!placedRects.some(r => overlaps(rCand, r))) {
                            candidate.x = tryRight;
                            break;
                        }
                        const tryLeft = Math.max(minX, x - step * (w * 0.55));
                        const lCand = { x: tryLeft, y: candidate.y, w, h };
                        if (!placedRects.some(r => overlaps(lCand, r))) {
                            candidate.x = tryLeft;
                            break;
                        }
                    }
                }

                placedRects.push(candidate);
                return candidate;
            };

            // 1. Alle aktiven Interaktions- & Status-Karten (z.B. NPC + Gipfelkreuz gleichzeitig!)
            if (this.pendingCards.length > 0) {
                this.pendingCards.sort((a, b) => a.distToPlayer - b.distToPlayer);
                for (const card of this.pendingCards) {
                    const { bw, bh } = this.measureGlanceableCard(card);
                    const rect = placeRect(card.anchorX - bw / 2, card.anchorY - bh, bw, bh);
                    this.renderGlanceableCard(ctx, card, rect.x, rect.y, bw, bh);
                }
            }

            // 2. Spieler-Event-Meldungen (Karma, Gipfel-Flow, KM-Splits, Wasser/Riegel, Krisen)
            // Neueste Meldung direkt über dem Spieler, ältere sauber nach oben gestackt!
            if (player) {
                const notifs = player.getNotifications();
                const anchor = player.getDrawAnchor(this, screenHeight);

                for (let i = notifs.length - 1; i >= 0; i--) {
                    const n = notifs[i];
                    const tm = PixelFont.measureText(n.text, { pixelSize: 2, bold: true });
                    const tw = tm.width + 28;
                    const th = 36;
                    const rect = placeRect(anchor.x - tw / 2, anchor.y - th, tw, th);

                    const alpha = Math.min(1, n.timer / 0.35);
                    ctx.save();
                    ctx.globalAlpha = alpha;
                    ctx.fillStyle = 'rgba(8, 10, 9, 0.94)';
                    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
                    ctx.fillStyle = n.color;
                    ctx.fillRect(rect.x, rect.y, rect.w, 3);
                    ctx.fillRect(rect.x, rect.y + rect.h - 2, rect.w, 2);
                    PixelFont.drawText(ctx, n.text, rect.x + Math.floor(rect.w / 2), rect.y + 9, {
                        pixelSize: 2,
                        bold: true,
                        color: n.color,
                        align: 'center'
                    });
                    ctx.restore();
                }
            }

            // 3. Schwebende Welt-Zurufe (Durst-Warnung, VP-Sprüche, Ziel-Anfeuerung)
            for (const ft of this.pendingFloatingTexts) {
                const tm = PixelFont.measureText(ft.text, { pixelSize: 2, bold: false });
                const tw = tm.width + 22;
                const th = 32;
                const rect = placeRect(ft.x - tw / 2, ft.y - 22, tw, th);

                ctx.fillStyle = 'rgba(9, 13, 11, 0.94)';
                ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
                ctx.fillStyle = ft.color;
                ctx.fillRect(rect.x, rect.y, rect.w, 3);
                PixelFont.drawText(ctx, ft.text, rect.x + Math.floor(rect.w / 2), rect.y + 7, {
                    pixelSize: 2,
                    bold: false,
                    color: ft.color,
                    align: 'center'
                });
            }

            ctx.restore();
        }

    private measureGlanceableCard(card: ForegroundCardData): { bw: number; bh: number } {
        const w1 = PixelFont.measureText(card.line1Text, { pixelSize: 2, bold: true }).width;
        const w2 = PixelFont.measureText(card.line2Text, { pixelSize: 2, bold: false }).width;

        const iconSpace = 68;
        const paddingX = 28;
        const bw = Math.max(380, Math.ceil(Math.max(w1, w2) + iconSpace + paddingX * 2));
        return { bw, bh: 92 };
    }

    /**
     * ÜBERARBEITETE VORDERGRUND-INTERAKTIONSKARTE:
     * - Eigener gestochen scharfer Pixel-Font auf tiefschwarzem #090d0b Grund
     */
    private renderGlanceableCard(
        ctx: CanvasRenderingContext2D,
        card: ForegroundCardData,
        bx: number,
        by: number,
        bw: number,
        bh: number
    ) {
        const iconSpace = 68;

        ctx.fillStyle = 'rgba(0, 0, 0, 0.9)';
        ctx.fillRect(bx + 6, by + 6, bw, bh);
        ctx.fillStyle = '#090d0b';
        ctx.fillRect(bx, by, bw, bh);

        ctx.fillStyle = card.borderCol;
        ctx.fillRect(bx, by, bw, 4);
        ctx.fillRect(bx, by + bh - 4, bw, 4);
        ctx.fillRect(bx, by, 4, bh);
        ctx.fillRect(bx + bw - 4, by, 4, bh);

        const pointerX = Math.max(bx + 24, Math.min(bx + bw - 24, Math.round(card.anchorX)));
        ctx.fillStyle = card.borderCol;
        ctx.fillRect(pointerX - 10, by + bh, 20, 6);
        ctx.fillRect(pointerX - 6, by + bh + 6, 12, 6);

        const iconBoxX = bx + 18;
        const iconBoxY = by + 20;
        ctx.fillStyle = '#141c18';
        ctx.fillRect(iconBoxX, iconBoxY, 52, 52);
        ctx.fillStyle = card.borderCol;
        ctx.fillRect(iconBoxX, iconBoxY, 52, 3);
        ctx.fillRect(iconBoxX, iconBoxY + 49, 52, 3);

        this.drawCardIcon(ctx, iconBoxX + 10, iconBoxY + 8, card.iconType);

        const textCenterX = bx + iconSpace + Math.floor((bw - iconSpace) / 2);

        PixelFont.drawText(ctx, card.line1Text, textCenterX, by + 21, {
            pixelSize: 2,
            bold: true,
            color: card.line1Col,
            align: 'center'
        });

        PixelFont.drawText(ctx, card.line2Text, textCenterX, by + 51, {
            pixelSize: 2,
            bold: false,
            color: card.line2Col,
            align: 'center'
        });
    }

    private drawCardIcon(
        ctx: CanvasRenderingContext2D,
        ix: number,
        iy: number,
        type: ForegroundCardData['iconType']
    ) {
        if (type === 'WATER' || type === 'SPRING') {
            ctx.fillStyle = '#8c583a';
            ctx.fillRect(ix + 10, iy + 2, 12, 6);
            ctx.fillStyle = '#4da6ff';
            ctx.fillRect(ix + 4, iy + 8, 24, 26);
            ctx.fillStyle = '#a6e1ff';
            ctx.fillRect(ix + 8, iy + 12, 6, 16);
        } else if (type === 'SNACK') {
            ctx.fillStyle = '#d67438';
            ctx.fillRect(ix + 4, iy + 4, 24, 28);
            ctx.fillStyle = '#ffd166';
            ctx.fillRect(ix + 8, iy + 10, 16, 6);
            ctx.fillRect(ix + 8, iy + 20, 16, 6);
        } else if (type === 'PLASTER') {
            ctx.fillStyle = '#f2e8cf';
            ctx.fillRect(ix + 4, iy + 4, 24, 28);
            ctx.fillStyle = '#e65c4f';
            ctx.fillRect(ix + 13, iy + 10, 6, 16);
            ctx.fillRect(ix + 8, iy + 15, 16, 6);
        } else if (type === 'SUMMIT') {
            ctx.fillStyle = '#e09f3e';
            ctx.fillRect(ix + 13, iy + 2, 6, 32);
            ctx.fillRect(ix + 4, iy + 10, 24, 6);
        } else if (type === 'LAKE') {
            ctx.fillStyle = '#4da6ff';
            ctx.fillRect(ix + 2, iy + 14, 28, 16);
            ctx.fillStyle = '#a6e1ff';
            ctx.fillRect(ix + 6, iy + 18, 12, 4);
            ctx.fillRect(ix + 14, iy + 24, 12, 4);
        } else if (type === 'BERRY') {
            ctx.fillStyle = '#38663a';
            ctx.fillRect(ix + 4, iy + 14, 24, 16);
            ctx.fillStyle = '#e63946';
            ctx.fillRect(ix + 8, iy + 10, 7, 7);
            ctx.fillRect(ix + 18, iy + 16, 7, 7);
            ctx.fillStyle = '#ffd166';
            ctx.fillRect(ix + 12, iy + 22, 6, 6);
        } else if (type === 'SHRINE') {
            ctx.fillStyle = '#6b4c30';
            ctx.fillRect(ix + 6, iy + 6, 20, 24);
            ctx.fillStyle = '#f2e8cf';
            ctx.fillRect(ix + 9, iy + 9, 14, 16);
            ctx.fillStyle = '#e63946';
            ctx.fillRect(ix + 12, iy + 13, 8, 8);
        } else if (type === 'DIRECTIONS') {
            ctx.fillStyle = '#f2e8cf';
            ctx.fillRect(ix + 4, iy + 6, 24, 22);
            ctx.fillStyle = '#38663a';
            ctx.fillRect(ix + 8, iy + 10, 16, 14);
            ctx.fillStyle = '#e63946';
            ctx.fillRect(ix + 14, iy + 14, 5, 5);
        }
    }

    /**
     * Belebter Start-Torbogen bei 0.00 KM mit winkenden Helfenden & Wimpeln!
     */
    private drawPixelStartArch(ctx: CanvasRenderingContext2D, centerWx: number, sx: number, y: number, P: number, rawBaseHeight: number) {
        // Startmatte am Boden
        ctx.fillStyle = '#e09f3e';
        ctx.fillRect(sx - P * 6, y - 4, P * 12, P);

        // Zwei kräftige Holzpfosten
        ctx.fillStyle = '#3d2b22';
        ctx.fillRect(sx - P * 9, y - P * 20, P * 2, P * 20);
        ctx.fillRect(sx + P * 8, y - P * 20, P * 2, P * 20);

        // Start-Banner oben (dynamisch an Pixel-Textbreite angepasst!)
        const startLabel = tr('★ START • VIEL ERFOLG! ★', '★ START • GOOD LUCK! ★');
        const startTextW = PixelFont.measureText(startLabel, { pixelSize: 2, bold: true }).width;
        const bw = Math.max(P * 23, Math.ceil(startTextW) + 40);
        const bx = sx - Math.floor(bw / 2);
        const by = y - P * 24;
        const bh = P * 7;

        ctx.fillStyle = '#090d0b';
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = '#8cb369';
        ctx.fillRect(bx, by, bw, 4);
        ctx.fillRect(bx, by + bh - 4, bw, 4);
        ctx.fillRect(bx, by, 4, bh);
        ctx.fillRect(bx + bw - 4, by, 4, bh);

        PixelFont.drawText(ctx, startLabel, sx, by + Math.floor((bh - 20) / 2), {
            pixelSize: 2,
            bold: true,
            color: '#ffd166',
            align: 'center'
        });

        // Zwei winkende Helfende links neben dem Startbogen
        const wave = Math.floor(Date.now() / 240) % 2;
        const leftY = this.getPixelHeightAt(centerWx - P * 13, rawBaseHeight);
        ctx.fillStyle = '#c85a32';
        ctx.fillRect(sx - P * 13, leftY - P * 6, P * 2, P * 6);
        ctx.fillStyle = '#8d5524';
        ctx.fillRect(sx - P * 13, leftY - P * 8, P * 2, P * 2);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(sx - P * 11, leftY - P * (7 + wave), P, P * 2);
    }

    /**
     * NEU: Großes, feierliches Ziel-Stadion mit beleuchtetem Finisher-Torbogen,
     * wehenden Fahnen und einer vielfältigen Gruppe jubelnder Zuschauender!
     */
    private drawPixelFinishArena(
        ctx: CanvasRenderingContext2D,
        centerWx: number,
        sx: number,
        y: number,
        P: number,
        rawBaseHeight: number,
        nightFactor: number
    ) {
        const now = Date.now();
        const cheerStep = Math.floor(now / 200) % 2;

        // 1. Roter Finisher-Teppich & Ziellinie am Boden
        ctx.fillStyle = '#9e2a2b';
        ctx.fillRect(sx - P * 18, y - 4, P * 36, P);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx - P * 2, y - 4, P * 4, P);

        // 2. Jubelnde Zuschauende links und rechts am Zielkanal (diverse Hauttöne & Outfits!)
        const spectators = [
            { dx: -16, skin: '#3b2219', shirt: '#e09f3e', hair: '#181412' },
            { dx: -13, skin: '#f2ccb0', shirt: '#3d6b8c', hair: '#d9a441' },
            { dx: 12, skin: '#8d5524', shirt: '#8cb369', hair: '#3b2314' },
            { dx: 15, skin: '#c68642', shirt: '#7a4b6e', hair: '#181412' }
        ];

        spectators.forEach((sp, idx) => {
            const spWx = centerWx + sp.dx * P;
            const spSx = sx + sp.dx * P;
            const spY = this.getPixelHeightAt(spWx, rawBaseHeight);
            const jump = ((idx + cheerStep) % 2) * 4;

            ctx.fillStyle = '#1e2923';
            ctx.fillRect(spSx, spY - P * 2, P * 2, P * 2);
            ctx.fillStyle = sp.shirt;
            ctx.fillRect(spSx, spY - P * 6 - jump, P * 2, P * 4);
            ctx.fillStyle = sp.skin;
            ctx.fillRect(spSx, spY - P * 8 - jump, P * 2, P * 2);
            ctx.fillStyle = sp.hair;
            ctx.fillRect(spSx, spY - P * 9 - jump, P * 2, P);
            // Hochgerissene Jubel-Arme!
            ctx.fillStyle = sp.shirt;
            ctx.fillRect(spSx - P, spY - P * (7 + ((idx + cheerStep) % 2)) - jump, P, P * 2);
            ctx.fillRect(spSx + P * 2, spY - P * (7 + ((idx + cheerStep) % 2)) - jump, P, P * 2);
        });

        // 3. Torbogen-Säulen mit goldenen Scheinwerfern
        ctx.fillStyle = '#3d2b22';
        ctx.fillRect(sx - P * 10, y - P * 24, P * 2, P * 24);
        ctx.fillRect(sx + P * 9, y - P * 24, P * 2, P * 24);

        ctx.fillStyle = '#ffd166';
        ctx.fillRect(sx - P * 10, y - P * 14, P * 2, P * 2);
        ctx.fillRect(sx + P * 9, y - P * 14, P * 2, P * 2);

        if (nightFactor > 0.1) {
            ctx.fillStyle = `rgba(255, 209, 102, ${0.28 * nightFactor})`;
            ctx.fillRect(sx - P * 16, y - P * 22, P * 34, P * 22);
        }

        // 4. Großes Finisher-Hauptbanner oben + wehende Fahnen (Breite dynamisch am Pixel-Text gemessen!)
        const finishLabel = tr('★ ZIEL • FINISHER ★', '★ FINISH • FINISHER! ★');
        const finishTextW = PixelFont.measureText(finishLabel, { pixelSize: 3, bold: true }).width;
        const bw = Math.max(P * 27, Math.ceil(finishTextW) + 52);
        const bx = sx - Math.floor(bw / 2);
        const by = y - P * 29;
        const bh = P * 9;

        // Wehende Flaggen auf dem Torbogen
        ctx.fillStyle = '#e63946';
        ctx.fillRect(bx + P, by - P * 4, P * 3 + cheerStep * P, P * 2);
        ctx.fillRect(bx + bw - P * 4, by - P * 4, P * 3 + cheerStep * P, P * 2);
        ctx.fillStyle = '#c2cfd6';
        ctx.fillRect(bx + P, by - P * 4, 3, P * 4);
        ctx.fillRect(bx + bw - P * 4, by - P * 4, 3, P * 4);

        ctx.fillStyle = '#090d0b';
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(bx, by, bw, 5);
        ctx.fillRect(bx, by + bh - 5, bw, 5);
        ctx.fillRect(bx, by, 5, bh);
        ctx.fillRect(bx + bw - 5, by, 5, bh);

        PixelFont.drawText(ctx, finishLabel, sx, by + Math.floor((bh - 30) / 2) + 2, {
            pixelSize: 3,
            bold: true,
            color: '#ffd166',
            align: 'center'
        });

        this.pendingFloatingTexts.push({
            x: sx,
            y: y - P * 11,
            text: tr('🎉 JAWOLL! ZIEH DURCH INS ZIEL!', '🎉 PUSH THROUGH TO THE FINISH!'),
            color: '#ffd166'
        });
    }

    private drawDynamicHikers(
        ctx: CanvasRenderingContext2D,
        screenWidth: number,
        rawBaseHeight: number,
        playerScreenX: number,
        nightFactor: number,
        soundManager?: SoundManager,
        player?: Player
    ) {
        // NPCs größer (HP = 7), aber spürbar kompakter als der Spieler (SPRITE_P = 8)!
        const HP = 7;

        for (const npc of this.hikerNpcs) {
            const px = Math.round(npc.worldX - this.offset);
            if (px < -240 || px > screenWidth + 240) continue;

            const groundY = this.getPixelHeightAt(npc.worldX, rawBaseHeight);
            const signedDx = px - playerScreenX;
            const absDist = Math.abs(signedDx);
            const isEventNpc = npc.needType !== 'NONE';

            if (isEventNpc && absDist < 210 && !npc.greetedSoundPlayed) {
                npc.greetedSoundPlayed = true;
                if (soundManager) {
                    soundManager.playHikerGreeting(Math.max(-0.8, Math.min(0.8, signedDx / 250)));
                }
            }

            const isCelebrating = Boolean(npc.celebratingFinish);
            const jumpPhase = Math.floor(Date.now() / 190 + npc.id) % 2;
            const legOffsetPx = (npc.isResting || isCelebrating) ? 0 : Math.round(Math.sin(npc.stepPhase) * 6);
            const bob = isCelebrating
                ? (jumpPhase * 6)
                : ((!npc.isResting && Math.abs(Math.sin(npc.stepPhase)) > 0.65) ? 3 : 0);
            const py = groundY - bob;

            if (npc.isResting && !isCelebrating) {
                ctx.fillStyle = '#4a3525';
                ctx.fillRect(px - HP * 2, groundY - HP * 2, HP * 4, HP * 2);
            }

            ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
            ctx.fillRect(px - HP * 2, groundY, HP * 5, HP);

            ctx.fillStyle = '#1e2923';
            ctx.fillRect(px - legOffsetPx, py - HP * 3, HP, HP * 2);
            ctx.fillStyle = '#3d271d';
            ctx.fillRect(px - legOffsetPx, py - HP, HP * 2, HP);

            ctx.fillStyle = npc.packCol;
            ctx.fillRect(px - HP * 3, py - HP * 8, HP * 2, HP * 5);
            ctx.fillStyle = npc.jacketCol;
            ctx.fillRect(px - HP, py - HP * 8, HP * 3, HP * 5);

            ctx.fillStyle = '#293830';
            ctx.fillRect(px + legOffsetPx, py - HP * 3, HP, HP * 2);
            ctx.fillStyle = '#5c3d28';
            ctx.fillRect(px + legOffsetPx, py - HP, HP * 2, HP);

            ctx.fillStyle = npc.skinCol;
            ctx.fillRect(px - HP, py - HP * 10, HP * 2, HP * 2);

            ctx.fillStyle = npc.hatCol;
            if (npc.hairStyle === 'PONYTAIL') {
                ctx.fillRect(px - HP, py - HP * 11, HP * 2, HP);
                ctx.fillRect(px - HP * 2, py - HP * 10, HP, HP * 2);
            } else if (npc.hairStyle === 'BUN') {
                ctx.fillRect(px - HP, py - HP * 11, HP * 2, HP);
                ctx.fillRect(px - HP * 2, py - HP * 12, HP * 2, HP * 2);
            } else if (npc.hairStyle === 'BRAIDS') {
                ctx.fillRect(px - HP, py - HP * 11, HP * 2, HP);
                ctx.fillRect(px - HP * 2, py - HP * 10, HP, HP * 3);
            } else if (npc.hairStyle === 'HIJAB') {
                ctx.fillRect(px - HP * 2, py - HP * 11, HP * 3, HP);
                ctx.fillRect(px - HP * 2, py - HP * 10, HP, HP * 3);
            } else {
                ctx.fillRect(px - HP, py - HP * 11, HP * 3, HP);
            }

            if (isCelebrating || (isEventNpc && !npc.interacted && Math.floor(Date.now() / 250) % 2 === 0)) {
                ctx.fillStyle = npc.jacketCol;
                const armOffset = isCelebrating ? jumpPhase : 0;
                ctx.fillRect(px - HP * 2, py - HP * (9 + armOffset), HP, HP * 3);
                ctx.fillRect(px + HP, py - HP * (10 + armOffset), HP, HP * 3);
            } else {
                const poleX = px + HP * 2 - Math.round(legOffsetPx * 0.5);
                ctx.fillStyle = '#b0bec5';
                ctx.fillRect(poleX, py - HP * 7, 3, HP * 7);
            }

            if (nightFactor > 0.2) {
                ctx.fillStyle = '#fff3b0';
                ctx.fillRect(px + HP, py - HP * 10, HP, HP);
                const grad = ctx.createLinearGradient(px + HP, py - HP * 9, px + HP * 18, py);
                grad.addColorStop(0, `rgba(255, 240, 170, ${0.28 * nightFactor})`);
                grad.addColorStop(1, 'rgba(255, 240, 170, 0)');
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.moveTo(px + HP * 2, py - HP * 10);
                ctx.lineTo(px + HP * 18, py - HP * 13);
                ctx.lineTo(px + HP * 18, py + HP * 2);
                ctx.closePath();
                ctx.fill();
            }

            if (!isEventNpc) {
                if (isCelebrating && absDist < 220) {
                    this.pendingFloatingTexts.push({
                        x: px,
                        y: groundY - HP * 14,
                        text: tr('🎉 Im Ziel!', '🎉 Finished!'),
                        color: '#ffd166'
                    });
                } else if (npc.shortMutter && absDist < 90) {
                    this.pendingFloatingTexts.push({
                        x: px,
                        y: groundY - HP * 14,
                        text: npc.shortMutter,
                        color: '#ffffff'
                    });
                }
                continue;
            }

            if (absDist >= 220 && !npc.interacted) {
                const bounce = Math.floor(Math.sin(Date.now() / 180) * 3);
                this.pendingFloatingTexts.push({
                    x: px,
                    y: groundY - HP * 14 + bounce,
                    text: `❗ ${npc.shortCallout}`,
                    color: '#ffd166'
                });
            } else if (absDist < 220) {
                this.queueNpcCard(npc, px, groundY - HP * 14, absDist, player);
            }
        }
    }

    private queueNpcCard(npc: HikerNPC, px: number, anchorY: number, absDist: number, player?: Player) {
        const iconType: ForegroundCardData['iconType'] =
            npc.needType === 'NEED_PLASTER' ? 'PLASTER' :
                npc.needType === 'NEED_SNACK' ? 'SNACK' :
                    npc.needType === 'NEED_DIRECTIONS' ? 'DIRECTIONS' : 'WATER';

        if (npc.interacted) {
            this.pendingCards.push({
                anchorX: px,
                anchorY,
                distToPlayer: absDist,
                iconType,
                borderCol: '#8cb369',
                line1Text: tr('✓ DANKE FÜR DEINE HILFE!', '✓ THANKS FOR YOUR HELP!'),
                line1Col: '#a3d977',
                line2Text: npc.thankYouText,
                line2Col: '#ffffff'
            });
            return;
        }

        const wpShort = this.getCompactWaypointInfo();
        let line1Text = '';
        let line1Col = '#ffffff';
        let line2Text = '';
        let line2Col = '#a3d977';
        let borderCol = '#ffd166';

        if (player) {
            if (npc.needType === 'NEED_PLASTER') {
                const c = player.plasterCharges;
                line1Text = c > 0 ? tr('[LEERTASTE] 1X PFLASTER GEBEN', '[SPACE] GIVE 1X PLASTER') : tr('KEIN PFLASTER ÜBRIG (0/2)', 'NO PLASTER LEFT (0/2)');
                line1Col = c > 0 ? '#ffffff' : '#ff6b5b';
                borderCol = c === 1 ? '#ff6b5b' : (c > 1 ? '#ffd166' : '#6b4c30');
                line2Text = c <= 0
                    ? tr(`Vorrat leer (${wpShort})`, `Out of stock (${wpShort})`)
                    : (c === 1
                        ? tr(`⚠️ DEIN LETZTES! (${wpShort}) ➔ +4% MAX & FLOW`, `⚠️ YOUR LAST ONE! (${wpShort}) ➔ +4% MAX & FLOW`)
                        : tr(`Vorrat: ${c}➔${c - 1} (${wpShort}) ➔ +4% MAX & FLOW`, `Stock: ${c}➔${c - 1} (${wpShort}) ➔ +4% MAX & FLOW`));
                line2Col = c <= 1 ? '#ff6b5b' : '#a3d977';
            } else if (npc.needType === 'NEED_SNACK') {
                const c = player.snackCharges;
                line1Text = c > 0 ? tr('[LEERTASTE] 1X RIEGEL TEILEN', '[SPACE] SHARE 1X SNACK') : tr('KEIN RIEGEL ÜBRIG (0/3)', 'NO SNACK LEFT (0/3)');
                line1Col = c > 0 ? '#ffffff' : '#ff6b5b';
                borderCol = c === 1 ? '#ff6b5b' : (c > 1 ? '#ffd166' : '#6b4c30');
                line2Text = c <= 0
                    ? tr(`Vorrat leer (${wpShort})`, `Out of stock (${wpShort})`)
                    : (c === 1
                        ? tr(`⚠️ DEIN LETZTER! (${wpShort}) ➔ +4% MAX & FLOW`, `⚠️ YOUR LAST ONE! (${wpShort}) ➔ +4% MAX & FLOW`)
                        : tr(`Vorrat: ${c}➔${c - 1} (${wpShort}) ➔ +4% MAX & FLOW`, `Stock: ${c}➔${c - 1} (${wpShort}) ➔ +4% MAX & FLOW`));
                line2Col = c <= 1 ? '#ff6b5b' : '#a3d977';
            } else if (npc.needType === 'NEED_WATER') {
                const c = player.waterCharges;
                line1Text = c > 0 ? tr('[LEERTASTE] 1X WASSER TEILEN', '[SPACE] SHARE 1X WATER') : tr('FLASCHE SELBST LEER (0/3)', 'BOTTLE EMPTY (0/3)');
                line1Col = c > 0 ? '#ffffff' : '#ff6b5b';
                borderCol = c === 1 ? '#ff6b5b' : (c > 1 ? '#7cd1ff' : '#6b4c30');
                line2Text = c <= 0
                    ? tr(`Vorrat leer (${wpShort})`, `Out of stock (${wpShort})`)
                    : (c === 1
                        ? tr(`⚠️ LETZTER SCHLUCK! (${wpShort}) ➔ +3% MAX & +15 TP`, `⚠️ LAST SIP! (${wpShort}) ➔ +3% MAX & +15 TP`)
                        : tr(`Vorrat: ${c}➔${c - 1} (${wpShort}) ➔ +3% MAX & +15 TP`, `Stock: ${c}➔${c - 1} (${wpShort}) ➔ +3% MAX & +15 TP`));
                line2Col = c <= 1 ? '#ff6b5b' : '#7cd1ff';
            } else if (npc.needType === 'NEED_DIRECTIONS') {
                line1Text = tr('[LEERTASTE] WEG WEISEN (GRATIS)', '[SPACE] GIVE DIRECTIONS (FREE)');
                line1Col = '#ffffff';
                borderCol = '#a3d977';
                line2Text = tr('Kurzer Tipp auf der Karte ➔ FLOW & +15 TP KARMA', 'Quick map pointer ➔ FLOW & +15 TP KARMA');
                line2Col = '#a3d977';
            }
        }

        this.pendingCards.push({
            anchorX: px,
            anchorY,
            distToPlayer: absDist,
            iconType,
            borderCol,
            line1Text,
            line1Col,
            line2Text,
            line2Col
        });
    }

    private drawBustlingVP(
        ctx: CanvasRenderingContext2D,
        centerWx: number,
        sx: number,
        y: number,
        km: number,
        vpNum: number,
        P: number,
        rawBaseHeight: number,
        nightFactor: number
    ) {
        const now = Date.now();
        const animStep = Math.floor(now / 260) % 2;

        const leftBenchWx = centerWx - P * 24;
        const leftBenchSx = sx - P * 24;
        const leftY = this.getPixelHeightAt(leftBenchWx, rawBaseHeight);

        ctx.fillStyle = '#b0bec5';
        ctx.fillRect(leftBenchSx - P * 5, leftY - P * 6, 3, P * 6);
        ctx.fillRect(leftBenchSx - P * 4, leftY - P * 6, 3, P * 6);
        ctx.fillStyle = '#8c4227';
        ctx.fillRect(leftBenchSx - P * 3, leftY - P * 3, P * 2, P * 3);

        ctx.fillStyle = '#4a3525';
        ctx.fillRect(leftBenchSx, leftY - P * 2, P * 11, P);
        ctx.fillRect(leftBenchSx + P, leftY - P, P, P);
        ctx.fillRect(leftBenchSx + P * 9, leftY - P, P, P);

        ctx.fillStyle = '#3d6b8c';
        ctx.fillRect(leftBenchSx + P * 2, leftY - P * 6, P * 2, P * 4);
        ctx.fillStyle = '#5c3828';
        ctx.fillRect(leftBenchSx + P * 2, leftY - P * 8, P * 2, P * 2);
        ctx.fillStyle = '#1a1412';
        ctx.fillRect(leftBenchSx + P * 2, leftY - P * 9, P * 2, P);
        ctx.fillStyle = '#e09f3e';
        ctx.fillRect(leftBenchSx + P * 4, leftY - P * 6 - animStep * 2, P, P);

        ctx.fillStyle = '#7a4b6e';
        ctx.fillRect(leftBenchSx + P * 7, leftY - P * 5, P * 2, P * 3);
        ctx.fillStyle = '#c68642';
        ctx.fillRect(leftBenchSx + P * 8, leftY - P * 7 + animStep * 2, P * 2, P * 2);
        ctx.fillStyle = '#2b1b12';
        ctx.fillRect(leftBenchSx + P * 7, leftY - P * 7, P, P * 2);

        ctx.fillStyle = '#1f4e70';
        ctx.fillRect(sx - P * 13, y - P * 4, P * 3, P * 4);
        ctx.fillStyle = '#4da6ff';
        ctx.fillRect(sx - P * 13, y - P * 6, P * 2, P * 2);

        ctx.fillStyle = '#4a3525';
        ctx.fillRect(sx - P * 10, y - P * 18, P * 2, P * 18);
        ctx.fillRect(sx + P * 9, y - P * 18, P * 2, P * 18);

        const bx = sx - P * 12;
        const by = y - P * 22;
        const bw = P * 24;
        const bh = P * 12;

        ctx.fillStyle = '#1c1510';
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = '#070b09';
        ctx.fillRect(bx + P * 2, by + P * 5, P * 20, P * 6);

        for (let wx = bx + P; wx < bx + bw - P * 2; wx += P * 3) {
            ctx.fillStyle = (wx % 2 === 0) ? '#e09f3e' : '#8cb369';
            ctx.fillRect(wx, by + P * 4, P * 2, P);
        }

        ctx.fillStyle = '#ffd166';
        ctx.fillRect(sx - P * 8, y - P * 11, P, P * 2);
        ctx.fillRect(sx + P * 8, y - P * 11, P, P * 2);
        if (nightFactor > 0.15) {
            ctx.fillStyle = `rgba(255, 215, 110, ${0.22 * nightFactor})`;
            ctx.fillRect(sx - P * 14, y - P * 16, P * 28, P * 16);
        }

        const helperX = sx - P * 2 + animStep * 4;
        ctx.fillStyle = '#d94136';
        ctx.fillRect(helperX, y - P * 7, P * 2, P * 4);
        ctx.fillStyle = '#8d5524';
        ctx.fillRect(helperX, y - P * 9, P * 2, P * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(helperX, y - P * 10, P * 2, P);

        ctx.fillStyle = '#5c4028';
        ctx.fillRect(sx - P * 9, y - P * 3, P * 19, P * 3);

        ctx.fillStyle = '#d67438';
        ctx.fillRect(sx - P * 5, y - P * 6, P * 3, P * 3);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.fillRect(sx - P * 4, y - P * 8 - animStep * P, P, P);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(sx + P * 2, y - P * 4, P * 3, P);

        const medWx = centerWx + P * 18;
        const medSx = sx + P * 18;
        const medY = this.getPixelHeightAt(medWx, rawBaseHeight);

        ctx.fillStyle = '#cbd9de';
        ctx.fillRect(medSx - P * 5, medY - P * 12, P * 10, P * 4);
        ctx.fillStyle = '#2b343b';
        ctx.fillRect(medSx - P * 4, medY - P * 8, P * 8, P * 8);
        ctx.fillStyle = '#e65c4f';
        ctx.fillRect(medSx - P, medY - P * 11, P * 2, P * 2);

        const stretchBob = animStep * 3;
        ctx.fillStyle = '#3b7a57';
        ctx.fillRect(medSx + P * 6, medY - P * 6 + stretchBob, P * 2, P * 4);
        ctx.fillStyle = '#3b2219';
        ctx.fillRect(medSx + P * 6, medY - P * 8 + stretchBob, P * 2, P * 2);
        ctx.fillStyle = '#293830';
        ctx.fillRect(medSx + P * 6, medY - P * 2, P, P * 2);
        ctx.fillRect(medSx + P * 8, medY - P * 2, P, P * 2);

        const walkOffset1 = Math.round(Math.sin(now / 650) * P * 4);
        const w1X = sx - P * 2 + walkOffset1;
        const w1Leg = Math.round(Math.sin(now / 140) * 4);
        ctx.fillStyle = '#1e2923';
        ctx.fillRect(w1X - w1Leg, y - P * 2, 5, P * 2);
        ctx.fillRect(w1X + w1Leg, y - P * 2, 5, P * 2);
        ctx.fillStyle = '#c85a32';
        ctx.fillRect(w1X - 4, y - P * 6, P * 2, P * 4);
        ctx.fillStyle = '#f2ccb0';
        ctx.fillRect(w1X - 4, y - P * 8, P * 2, P * 2);

        const walkOffset2 = Math.round(Math.cos(now / 520) * P * 3);
        const w2X = sx + P * 10 + walkOffset2;
        const w2Y = this.getPixelHeightAt(centerWx + P * 10 + walkOffset2, rawBaseHeight);
        ctx.fillStyle = '#b8862d';
        ctx.fillRect(w2X, w2Y - P * 6, P * 2, P * 4);
        ctx.fillStyle = '#5c3828';
        ctx.fillRect(w2X, w2Y - P * 8, P * 2, P * 2);
        ctx.fillStyle = '#7a4b6e';
        ctx.fillRect(w2X - 3, w2Y - P * 9, P * 2 + 4, P);
        ctx.fillStyle = '#1e2923';
        ctx.fillRect(w2X, w2Y - P * 2, P * 2, P * 2);

        const vpChatter = [
            tr('🍲 HEISSE BRÜHE!', '🍲 HOT BROTH!'),
            tr('🩹 FÜSSE TAPEN!', '🩹 TAPE FEET!'),
            tr('💧 FLASCHEN FÜLLEN!', '💧 FILL BOTTLES!'),
            tr('🔥 STARKE STIMMUNG!', '🔥 GREAT VIBES!')
        ];
        const chatIdx = Math.floor(now / 2400) % vpChatter.length;
        this.pendingFloatingTexts.push({
            x: sx,
            y: y - P * 13,
            text: vpChatter[chatIdx],
            color: '#a3d977'
        });

        // Süßer kleiner Hütten-Hund links an der Bank, der schwanzwedelnd begrüßt!
        const tailWag = animStep === 0 ? -P : 0;
        const dogX = leftBenchSx + P * 12;
        const dogY = leftY;
        ctx.fillStyle = '#a86b38';
        ctx.fillRect(dogX, dogY - P * 2, P * 3, P);
        ctx.fillRect(dogX, dogY - P, P, P);
        ctx.fillRect(dogX + P * 2, dogY - P, P, P);
        ctx.fillStyle = '#d49a5a';
        ctx.fillRect(dogX + P * 2, dogY - P * 3, P * 2, P * 2);
        ctx.fillStyle = '#5c3824';
        ctx.fillRect(dogX - P, dogY - P * 2 + tailWag, P, P);
        ctx.fillRect(dogX + P * 2, dogY - P * 3, P, P);

        const label = tr(`VP ${vpNum} (${km} KM)`, `AID ${vpNum} (${km} KM)`);
        const labelW = Math.max(P * 20, Math.ceil(PixelFont.measureText(label, { pixelSize: 2, bold: true }).width) + 32);
        const labelX = sx - Math.floor(labelW / 2);
        ctx.fillStyle = '#090d0b';
        ctx.fillRect(labelX, by - P * 5, labelW, P * 5);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(labelX, by - P * 5, labelW, 4);

        PixelFont.drawText(ctx, label, sx, by - P * 5 + Math.floor((P * 5 - 20) / 2) + 2, {
            pixelSize: 2,
            bold: true,
            color: '#ffd166',
            align: 'center'
        });
    }

    private drawFleeingWildlife(
        ctx: CanvasRenderingContext2D,
        baseWorldX: number,
        rawBaseHeight: number,
        P: number,
        signedDx: number,
        sector: number,
        dtScale: number,
        soundManager?: SoundManager,
        player?: Player
    ) {
        let state = this.wildlifeStates.get(sector);
        if (!state) {
            const sRoll = this.hash(sector * 13.7);
            const species = this.level >= 25 && sRoll > 0.5 ? 'IBEX' : (sRoll < 0.45 ? 'RABBIT' : 'DEER');
            state = { fleeOffset: 0, isFleeing: false, species, spotted: false };
            this.wildlifeStates.set(sector, state);
        }

        if (signedDx < 220 && signedDx > -100 && !state.spotted) {
            state.spotted = true;
            player?.recordWildlifeSpot();
        }

        if (signedDx < 165 && signedDx > -70 && !state.isFleeing) {
            state.isFleeing = true;
            if (soundManager) {
                const pan = Math.max(-0.8, Math.min(0.8, signedDx / 250));
                soundManager.playLeafRustle(pan);
                if (state.species === 'RABBIT') {
                    soundManager.playRabbitHop(pan);
                } else {
                    soundManager.playDeerAlert(pan, state.species === 'IBEX');
                }
            }
        }

        if (state.isFleeing && state.fleeOffset < 950) {
            const speed = state.species === 'RABBIT' ? 4.2 : 5.0;
            state.fleeOffset += speed * dtScale;
        }

        const currentAnimalWorldX = baseWorldX + state.fleeOffset;
        const sx = Math.round(currentAnimalWorldX - this.offset);
        const groundY = this.getPixelHeightAt(currentAnimalWorldX, rawBaseHeight);

        const jumpArc = state.isFleeing ? Math.floor(Math.abs(Math.sin(state.fleeOffset * 0.055)) * P * 2.2) : 0;
        const y = groundY - jumpArc;
        const legAnim = state.isFleeing ? (Math.sin(state.fleeOffset * 0.12) > 0 ? P : -P) : 0;
        const isAlert = !state.isFleeing && signedDx < 270;

        if (state.species === 'RABBIT') {
            const furCol = this.level >= 35 ? '#dceef2' : '#9c7350';
            const earCol = this.level >= 35 ? '#9cb0c2' : '#5c3d28';

            ctx.fillStyle = earCol;
            ctx.fillRect(sx - P + legAnim, y - P, P, P);
            ctx.fillRect(sx + P - legAnim, y - P, P, P);

            ctx.fillStyle = furCol;
            ctx.fillRect(sx - P, y - P * 2, P * 3, P);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(state.isFleeing ? sx - P * 2 : sx + P * 2, y - P * 2, P, P);

            const headX = state.isFleeing ? sx + P * 2 : (isAlert ? sx - P : sx - P * 2);
            const headY = (state.isFleeing || isAlert) ? y - P * 3 : y - P * 2;
            ctx.fillStyle = furCol;
            ctx.fillRect(headX, headY, P, P);
            ctx.fillStyle = earCol;
            ctx.fillRect(headX, headY - P * 2, P, P * 2);
        } else {
            const bodyCol = state.species === 'IBEX' ? '#6e655f' : '#8c583a';

            ctx.fillStyle = '#3d271d';
            ctx.fillRect(sx - P * 2 - legAnim, y - P * 3, P, P * 3);
            ctx.fillRect(sx + P + legAnim, y - P * 3, P, P * 3);

            ctx.fillStyle = bodyCol;
            ctx.fillRect(sx - P * 2, y - P * 5, P * 4, P * 2);
            ctx.fillStyle = '#f2e8cf';
            ctx.fillRect(state.isFleeing ? sx - P * 3 : sx + P * 2, y - P * 5, P, P);

            if (state.isFleeing) {
                ctx.fillStyle = bodyCol;
                ctx.fillRect(sx + P * 2, y - P * 7, P, P * 3);
                ctx.fillRect(sx + P * 2, y - P * 8, P * 2, P * 2);
                if (state.species === 'IBEX') {
                    ctx.fillStyle = '#cbd9de';
                    ctx.fillRect(sx, y - P * 10, P * 2, P * 2);
                } else {
                    ctx.fillStyle = '#5c3824';
                    ctx.fillRect(sx + P * 2, y - P * 9, P, P);
                }
            } else if (isAlert) {
                ctx.fillStyle = bodyCol;
                ctx.fillRect(sx - P * 2, y - P * 8, P, P * 3);
                ctx.fillRect(sx - P * 3, y - P * 9, P * 2, P * 2);
                if (state.species === 'IBEX') {
                    ctx.fillStyle = '#cbd9de';
                    ctx.fillRect(sx - P, y - P * 11, P * 2, P * 2);
                } else {
                    ctx.fillStyle = '#5c3824';
                    ctx.fillRect(sx - P * 2, y - P * 10, P, P);
                }
            } else {
                ctx.fillStyle = bodyCol;
                ctx.fillRect(sx - P * 4, y - P * 4, P * 2, P * 2);
            }
        }
    }

    private drawSpringFountain(ctx: CanvasRenderingContext2D, sx: number, y: number, P: number, absDist: number, sector: number) {
        const collected = this.collectedSpots.has(sector);
        // Überdachter Alpen-Holzbrunnen
        ctx.fillStyle = '#4a3525';
        ctx.fillRect(sx - P * 4, y - P * 3, P * 8, P * 3);
        ctx.fillStyle = '#225d6e';
        ctx.fillRect(sx - P * 3, y - P * 3, P * 6, P);

        ctx.fillStyle = '#5c4028';
        ctx.fillRect(sx - P * 4, y - P * 9, P * 2, P * 9);
        // Kleines Schindeldach über dem Brunnen
        ctx.fillStyle = '#3d271d';
        ctx.fillRect(sx - P * 6, y - P * 10, P * 7, P * 2);

        ctx.fillStyle = '#8fa6b8';
        ctx.fillRect(sx - P * 2, y - P * 6, P * 2, P);

        ctx.fillStyle = '#7cd1ff';
        ctx.fillRect(sx - P, y - P * 5, P, P * 3);

        if (absDist < 190) {
            this.pendingCards.push({
                anchorX: sx,
                anchorY: y - P * 11,
                distToPlayer: absDist,
                iconType: 'SPRING',
                borderCol: collected ? '#8cb369' : '#7cd1ff',
                line1Text: collected ? tr('✓ BERGQUELLE GENUTZT!', '✓ SPRING REFRESHED!') : tr('[LEERTASTE] BERGQUELLE', '[SPACE] MOUNTAIN SPRING'),
                line1Col: '#ffffff',
                line2Text: tr('+5% KRAFT • +1 WASSER • +10 TP', '+5% STAMINA • +1 WATER • +10 TP'),
                line2Col: collected ? '#a3d977' : '#7cd1ff'
            });
        }
    }

    private drawSummitVista(ctx: CanvasRenderingContext2D, sx: number, y: number, P: number, absDist: number, sector: number) {
        const collected = this.collectedSpots.has(sector);

        // Panorama-Holzbank neben dem Gipfelkreuz
        ctx.fillStyle = '#4a3525';
        ctx.fillRect(sx - P * 9, y - P * 2, P * 4, P);
        ctx.fillRect(sx - P * 9, y - P, P, P);
        ctx.fillRect(sx - P * 6, y - P, P, P);

        ctx.fillStyle = '#34444f';
        ctx.fillRect(sx - P * 3, y - P * 3, P * 6, P * 3);
        ctx.fillStyle = '#5c4028';
        ctx.fillRect(sx - P, y - P * 14, P * 2, P * 11);
        ctx.fillRect(sx - P * 4, y - P * 11, P * 8, P * 2);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(sx - P, y - P * 11, P * 2, P * 2);

        if (absDist < 190) {
            this.pendingCards.push({
                anchorX: sx,
                anchorY: y - P * 15,
                distToPlayer: absDist,
                iconType: 'SUMMIT',
                borderCol: '#ffd166',
                line1Text: collected ? tr('★ GIPFEL-FLOW AKTIV!', '★ SUMMIT FLOW ACTIVE!') : tr('[LEERTASTE] GIPFELKREUZ', '[SPACE] SUMMIT CROSS'),
                line1Col: '#ffd166',
                line2Text: tr('+4% KRAFT • 600M FLOW • +10 TP', '+4% STAMINA • 600M FLOW • +10 TP'),
                line2Col: '#a3d977'
            });
        }
    }

    private drawMountainLake(ctx: CanvasRenderingContext2D, sx: number, y: number, P: number, absDist: number, sector: number) {
        const collected = this.collectedSpots.has(sector);
        const anim = Math.floor(Date.now() / 350) % 3;
        const lakeW = P * 32;
        const startX = sx - P * 16;

        ctx.fillStyle = '#2d4f38';
        for (let rx = startX + P * 2; rx < startX + lakeW - P * 2; rx += P * 3) {
            const reedH = (3 + (rx % 3)) * P;
            ctx.fillRect(rx, y - reedH, P, reedH);
        }

        ctx.fillStyle = '#153c4d';
        ctx.fillRect(startX, y, lakeW, P * 6);
        ctx.fillStyle = '#225d6e';
        ctx.fillRect(startX + P * 2, y + P, lakeW - P * 4, P * 4);

        ctx.fillStyle = '#7cd1e6';
        for (let wx = startX + P * (3 + anim); wx < startX + lakeW - P * 4; wx += P * 6) {
            ctx.fillRect(wx, y + P * 2, P * 3, P);
        }

        ctx.fillStyle = '#4a3525';
        ctx.fillRect(startX - P * 2, y - P, lakeW + P * 4, P * 2);
        ctx.fillStyle = '#291d17';
        for (let px = startX; px <= startX + lakeW; px += P * 6) {
            ctx.fillRect(px, y - P * 4, P, P * 6);
        }

        if (absDist < 190) {
            this.pendingCards.push({
                anchorX: sx,
                anchorY: y - P * 8,
                distToPlayer: absDist,
                iconType: 'LAKE',
                borderCol: collected ? '#8cb369' : '#7cd1ff',
                line1Text: collected ? tr('★ SEE-FRISCHE AKTIV!', '★ LAKE BREEZE ACTIVE!') : tr('[LEERTASTE] BERGSEE-RAST', '[SPACE] ALPINE LAKE'),
                line1Col: '#ffffff',
                line2Text: tr('+4% KRAFT • 500M FLOW • +10 TP', '+4% STAMINA • 500M FLOW • +10 TP'),
                line2Col: collected ? '#a3d977' : '#7cd1ff'
            });
        }
    }

    /**
     * NEU: Süßer Waldbeeren-Strauch am Wegesrand (+8% Kraft & +5 TP Entdecker-Bonus)
     */
    private drawBerryPatch(ctx: CanvasRenderingContext2D, sx: number, y: number, P: number, absDist: number, sector: number) {
        const collected = this.collectedSpots.has(sector);
        ctx.fillStyle = '#17331e';
        ctx.fillRect(sx - P * 3, y - P * 3, P * 7, P * 3);
        ctx.fillStyle = '#2d5938';
        ctx.fillRect(sx - P * 2, y - P * 4, P * 5, P * 3);

        if (!collected) {
            ctx.fillStyle = '#e63946';
            ctx.fillRect(sx - P * 2, y - P * 3, P, P);
            ctx.fillRect(sx, y - P * 4, P, P);
            ctx.fillRect(sx + P * 2, y - P * 2, P, P);
            ctx.fillStyle = '#ff99ac';
            ctx.fillRect(sx - P, y - P * 2, P, P);
        }

        if (absDist < 190) {
            this.pendingCards.push({
                anchorX: sx,
                anchorY: y - P * 6,
                distToPlayer: absDist,
                iconType: 'BERRY',
                borderCol: collected ? '#8cb369' : '#ff6b7a',
                line1Text: collected ? tr('✓ WALDBEEREN GENASCHT!', '✓ BERRIES PICKED!') : tr('[LEERTASTE] WALDBEEREN NASCHEN', '[SPACE] PICK WILD BERRIES'),
                line1Col: '#ffffff',
                line2Text: tr('+4% KRAFT • +5 TP ENTDECKER-BONUS', '+4% STAMINA • +5 TP DISCOVERY'),
                line2Col: collected ? '#a3d977' : '#ffd166'
            });
        }
    }

    /**
     * NEU: Urige Wander-Stempelstelle / Gipfelbuch-Häuschen (+10% Kraft, Flow & +10 TP)
     */
    private drawTrailShrine(ctx: CanvasRenderingContext2D, sx: number, y: number, P: number, absDist: number, sector: number) {
        const collected = this.collectedSpots.has(sector);
        ctx.fillStyle = '#3d271d';
        ctx.fillRect(sx - Math.floor(P / 2), y - P * 6, P, P * 6);
        ctx.fillStyle = '#5c4028';
        ctx.fillRect(sx - P * 2, y - P * 10, P * 4, P * 4);
        ctx.fillStyle = '#2b1b12';
        ctx.fillRect(sx - P * 3, y - P * 11, P * 6, P * 2);
        ctx.fillStyle = collected ? '#a3d977' : '#ffd166';
        ctx.fillRect(sx - P, y - P * 9, P * 2, P * 2);

        if (absDist < 190) {
            this.pendingCards.push({
                anchorX: sx,
                anchorY: y - P * 12,
                distToPlayer: absDist,
                iconType: 'SHRINE',
                borderCol: collected ? '#8cb369' : '#ffd166',
                line1Text: collected ? tr('✓ WANDERSTEMPEL IM PASS!', '✓ TRAIL STAMP LOGGED!') : tr('[LEERTASTE] WANDER-STEMPEL', '[SPACE] TRAIL STAMP'),
                line1Col: '#ffd166',
                line2Text: tr('+5% KRAFT • 400M FLOW • +10 TP', '+5% STAMINA • 400M FLOW • +10 TP'),
                line2Col: '#a3d977'
            });
        }
    }

    /**
     * NEU: Waldkauz im alten Baum (leuchtende Augen in Dämmerung/Nacht & leiser Ruf)
     */
    private drawOwlTree(
        ctx: CanvasRenderingContext2D,
        sx: number,
        y: number,
        P: number,
        signedDx: number,
        sector: number,
        nightFactor: number,
        soundManager?: SoundManager,
        player?: Player
    ) {
        const treeH = P * 14;
        ctx.fillStyle = '#291c15';
        ctx.fillRect(sx - P, y - treeH, P * 3, treeH);
        ctx.fillStyle = '#163020';
        ctx.fillRect(sx - P * 5, y - treeH - P * 4, P * 11, P * 6);
        ctx.fillStyle = '#24472c';
        ctx.fillRect(sx - P * 3, y - treeH - P * 8, P * 7, P * 5);

        // Kleine Eule sitzt auf einem Seitenast
        const owlX = sx + P * 2;
        const owlY = y - treeH + P * 2;
        ctx.fillStyle = '#6b4c30';
        ctx.fillRect(owlX, owlY - P * 3, P * 2, P * 3);
        ctx.fillStyle = '#9c7350';
        ctx.fillRect(owlX, owlY - P * 2, P * 2, P);
        ctx.fillStyle = nightFactor > 0.25 ? '#ffd166' : '#f2e8cf';
        ctx.fillRect(owlX, owlY - P * 3, Math.max(2, Math.floor(P * 0.45)), Math.max(2, Math.floor(P * 0.45)));
        ctx.fillRect(owlX + P, owlY - P * 3, Math.max(2, Math.floor(P * 0.45)), Math.max(2, Math.floor(P * 0.45)));

        if (Math.abs(signedDx) < 220 && !this.triggeredSpots.has(sector)) {
            this.triggeredSpots.add(sector);
            player?.recordWildlifeSpot();
            if (soundManager) {
                soundManager.playOwlHoot(Math.max(-0.8, Math.min(0.8, signedDx / 250)));
            }
        }
        if (Math.abs(signedDx) < 200) {
            this.pendingFloatingTexts.push({
                x: owlX + P,
                y: owlY - P * 4,
                text: tr('🦉 Huhu!', '🦉 Hoot!'),
                color: '#ffd166'
            });
        }
    }

    /**
     * NEU: Flinkes Eichhörnchen am Baumstamm
     */
    private drawSquirrelTree(
        ctx: CanvasRenderingContext2D,
        sx: number,
        y: number,
        P: number,
        signedDx: number,
        sector: number,
        soundManager?: SoundManager,
        player?: Player
    ) {
        const treeH = P * 12;
        ctx.fillStyle = '#332218';
        ctx.fillRect(sx - P, y - treeH, P * 2, treeH);
        ctx.fillStyle = '#1b3b28';
        ctx.fillRect(sx - P * 4, y - treeH - P * 3, P * 8, P * 5);

        const near = signedDx < 200 && signedDx > -120;
        if (near && !this.triggeredSpots.has(sector)) {
            this.triggeredSpots.add(sector);
            player?.recordWildlifeSpot();
            if (soundManager) {
                const pan = Math.max(-0.8, Math.min(0.8, signedDx / 250));
                soundManager.playLeafRustle(pan);
                soundManager.playSquirrelChatter(pan);
            }
        }

        const climb = near ? Math.min(P * 7, Math.max(0, Math.floor((200 - signedDx) * 0.35))) : 0;
        const sqY = y - P * 2 - climb;
        ctx.fillStyle = '#c45b28';
        ctx.fillRect(sx + P, sqY - P * 2, P, P * 2);
        ctx.fillStyle = '#d97a41';
        ctx.fillRect(sx + P * 2, sqY - P * 2, P, P);

        if (near && climb > P * 2) {
            this.pendingFloatingTexts.push({
                x: sx + P,
                y: sqY - P * 3,
                text: tr('🐿️ Husch!', '🐿️ Zip!'),
                color: '#f4a261'
            });
        }
    }

    /**
     * Buntspecht klopft rhythmisch am Baumstamm (visuell + authentisches Klopfen)
     */
    private drawWoodpeckerTree(
        ctx: CanvasRenderingContext2D,
        sx: number,
        y: number,
        P: number,
        signedDx: number,
        sector: number,
        soundManager?: SoundManager,
        player?: Player
    ) {
        const treeH = P * 14;
        ctx.fillStyle = '#2d1e17';
        ctx.fillRect(sx - P, y - treeH, P * 3, treeH);
        ctx.fillStyle = '#183824';
        ctx.fillRect(sx - P * 5, y - treeH - P * 4, P * 11, P * 6);
        ctx.fillStyle = '#244d30';
        ctx.fillRect(sx - P * 3, y - treeH - P * 8, P * 7, P * 5);

        const peckPhase = Math.floor(Date.now() / 85) % 4;
        const peckTilt = peckPhase === 0 ? Math.floor(P * 0.45) : 0;
        const birdX = sx - P * 3 + peckTilt;
        const birdY = y - P * 8;

        // Körper (schwarz-weiß) + rote Kopfplatte
        ctx.fillStyle = '#161b1e';
        ctx.fillRect(birdX, birdY - P * 2, P * 2, P * 2);
        ctx.fillStyle = '#f2f5f7';
        ctx.fillRect(birdX, birdY - P, P, P);
        ctx.fillStyle = '#d93829';
        ctx.fillRect(birdX + P, birdY - P * 3, P, P);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(birdX + P * 2, birdY - P * 2, Math.max(2, Math.floor(P * 0.6)), Math.max(2, Math.floor(P * 0.35)));

        const near = Math.abs(signedDx) < 250;
        if (near && !this.triggeredSpots.has(sector)) {
            this.triggeredSpots.add(sector);
            player?.recordWildlifeSpot();
            if (soundManager) {
                soundManager.playWoodpeckerTap(Math.max(-0.8, Math.min(0.8, signedDx / 250)), 1.0);
            }
        }

        if (near && Math.abs(signedDx) < 190) {
            this.pendingFloatingTexts.push({
                x: sx,
                y: birdY - P * 4,
                text: tr('🐦 Tock-tock!', '🐦 Tap-tap!'),
                color: '#f4a261'
            });
        }
    }

    private drawDeciduousTree(ctx: CanvasRenderingContext2D, sx: number, y: number, seed: number) {
        const P = 9;
        const size = 1 + Math.floor(this.hash(seed * 2.1) * 2);
        const trunkH = (5 + size * 3) * P;

        ctx.fillStyle = '#2b1e16';
        ctx.fillRect(sx - P, y - trunkH, P * (1 + size), trunkH + P * 2);
        ctx.fillStyle = '#3d2b20';
        ctx.fillRect(sx - P, y - trunkH, P, trunkH);

        const crownY = y - trunkH;
        const r = (4 + size * 2);

        ctx.fillStyle = '#142b1d';
        ctx.fillRect(sx - r * P, crownY - P * 3, (r * 2 + 1) * P, P * 5);
        ctx.fillStyle = '#24472c';
        ctx.fillRect(sx - (r - 1) * P, crownY - P * 7, (r * 2 - 1) * P, P * 6);
        ctx.fillStyle = (seed % 5 === 0) ? '#6e8c42' : '#38663a';
        ctx.fillRect(sx - (r - 2) * P, crownY - P * 9, (r * 2 - 3) * P, P * 4);
    }

    private drawBirchTree(ctx: CanvasRenderingContext2D, sx: number, y: number, seed: number) {
        const P = 9;
        const trunkH = (8 + Math.floor(this.hash(seed * 4.3) * 4)) * P;

        ctx.fillStyle = '#d8dfd6';
        ctx.fillRect(sx, y - trunkH, P, trunkH + P);
        ctx.fillStyle = '#222624';
        for (let ty = y - trunkH + P * 2; ty < y; ty += P * 3) {
            ctx.fillRect(sx, ty, P, P);
        }

        const crownCol = (seed % 3 === 0) ? '#7ea856' : '#4b7d49';
        ctx.fillStyle = '#284a2c';
        ctx.fillRect(sx - P * 3, y - trunkH - P * 2, P * 7, P * 5);
        ctx.fillStyle = crownCol;
        ctx.fillRect(sx - P * 2, y - trunkH - P * 5, P * 5, P * 5);
        ctx.fillRect(sx - P, y - trunkH - P * 7, P * 3, P * 2);
    }

    private drawPastureFence(ctx: CanvasRenderingContext2D, sx: number, y: number) {
        const P = 8;
        ctx.fillStyle = '#5c3d28';
        ctx.fillRect(sx - P * 4, y - P * 3, P, P * 3);
        ctx.fillRect(sx + P * 4, y - P * 3, P, P * 3);
        ctx.fillStyle = '#7a5438';
        ctx.fillRect(sx - P * 5, y - P * 2, P * 11, Math.max(3, Math.floor(P * 0.6)));
        ctx.fillRect(sx - P * 5, y - P, P * 11, Math.max(3, Math.floor(P * 0.6)));
    }

    private drawVillageHouse(ctx: CanvasRenderingContext2D, sx: number, y: number, seed: number, nightFactor: number) {
        const P = 8;
        const w = P * 12;
        const h = P * 8;
        const x0 = sx - Math.floor(w / 2);

        // Fachwerk-Fassade (cremeweiß mit Holzbalken)
        ctx.fillStyle = '#d9d2c5';
        ctx.fillRect(x0, y - h, w, h);
        ctx.fillStyle = '#4a3222';
        ctx.fillRect(x0, y - h, P, h);
        ctx.fillRect(x0 + w - P, y - h, P, h);
        ctx.fillRect(x0, y - P * 4, w, P);
        ctx.fillRect(x0 + P * 5, y - h, P, P * 4);

        // Holztür + Fenster
        ctx.fillStyle = '#6b442b';
        ctx.fillRect(x0 + P * 2, y - P * 4, P * 2, P * 4);
        ctx.fillStyle = nightFactor > 0.15 ? '#ffd166' : '#3a5766';
        ctx.fillRect(x0 + P * 7, y - P * 7, P * 2, P * 2);
        ctx.fillRect(x0 + P * 2, y - P * 7, P * 2, P * 2);

        // Satteldach + kleiner Schornstein (variiert je Haus)
        const roofCol = seed % 3 === 0 ? '#6e4c36' : (seed % 2 === 0 ? '#7d2f24' : '#4a555e');
        ctx.fillStyle = roofCol;
        ctx.fillRect(x0 - P, y - h - P * 2, w + P * 2, P * 2);
        ctx.fillStyle = seed % 2 === 0 ? '#993a2c' : '#5e402c';
        ctx.fillRect(x0 + P, y - h - P * 4, w - P * 2, P * 2);
        ctx.fillStyle = '#474f57';
        ctx.fillRect(x0 + P * 8, y - h - P * 6, P * 2, P * 3);
    }

    private drawCityBuilding(ctx: CanvasRenderingContext2D, sx: number, y: number, seed: number, nightFactor: number) {
        const P = 8;
        const stories = 2 + (seed % 3);
        const w = P * 14;
        const h = stories * P * 5;
        const x0 = sx - Math.floor(w / 2);
        const palettes = ['#5e6973', '#8a5243', '#7d7263', '#465461'];
        const wallCol = palettes[seed % palettes.length];

        ctx.fillStyle = wallCol;
        ctx.fillRect(x0, y - h, w, h);
        ctx.fillStyle = '#252b30';
        ctx.fillRect(x0 - P, y - h - P, w + P * 2, P);

        // Ladenmarkise im Erdgeschoss
        ctx.fillStyle = seed % 2 === 0 ? '#b84235' : '#3b7a57';
        ctx.fillRect(x0 + P, y - P * 4, w - P * 2, P);
        ctx.fillStyle = '#1b2024';
        ctx.fillRect(x0 + P * 2, y - P * 3, P * 3, P * 3);

        // Fensterreihen in den Stockwerken
        for (let st = 1; st < stories; st++) {
            const wy = y - st * P * 5 - P * 3;
            for (let wx = x0 + P * 2; wx < x0 + w - P * 3; wx += P * 4) {
                const lit = nightFactor > 0.12 && this.hash(seed + st * 7 + wx) > 0.35;
                ctx.fillStyle = lit ? '#ffd166' : '#263642';
                ctx.fillRect(wx, wy, P * 2, P * 2);
            }
        }

        // Straßenlaterne davor
        ctx.fillStyle = '#1c2126';
        ctx.fillRect(x0 - P * 2, y - P * 6, 4, P * 6);
        ctx.fillStyle = nightFactor > 0.1 ? '#ffd166' : '#a8bcc4';
        ctx.fillRect(x0 - P * 2 - 2, y - P * 7, P, P);
    }

    private drawGiantConifer(ctx: CanvasRenderingContext2D, sx: number, y: number, seed: number) {
        const P = 9;
        const treeType = this.hash(seed * 3.1);
        const levels = 6 + Math.floor(treeType * 5);

        ctx.fillStyle = '#241914';
        ctx.fillRect(sx, y - P * 5, P * 2, P * 6);

        for (let i = 0; i < levels; i++) {
            const widthBlocks = Math.max(1, Math.ceil((levels - i) * 0.72));
            const layerY = y - (P * 4) - (i * P * 2);
            const jitter = (this.hash(seed + i) > 0.7) ? P : 0;

            ctx.fillStyle = i % 2 === 0 ? '#11241a' : '#1c3829';
            ctx.fillRect(sx - (widthBlocks * P) + jitter, layerY, (widthBlocks * 2 + 2) * P, P * 2);

            if (this.biome.hasSnowCaps && i >= levels - 2) {
                ctx.fillStyle = '#cde0e6';
                ctx.fillRect(sx - (widthBlocks * P) + jitter, layerY, (widthBlocks * 2) * P, P);
            }
        }
    }

    private drawWideRiver(ctx: CanvasRenderingContext2D, sx: number, y: number, P: number, canvasHeight: number) {
        const anim = Math.floor(Date.now() / 140) % 4;
        const riverW = P * 14;
        const rx = sx - P * 7;

        ctx.fillStyle = '#173752';
        ctx.fillRect(rx, y, riverW, canvasHeight - y);

        ctx.fillStyle = '#68b5e8';
        for (let wy = y + P * (1 + anim); wy < canvasHeight; wy += P * 5) {
            ctx.fillRect(sx - P * 4, wy, P * 2, P * 2);
            ctx.fillRect(sx + P * 2, wy + P * 2, P * 2, P * 2);
        }

        ctx.fillStyle = '#4a3525';
        ctx.fillRect(rx - P * 2, y - P, riverW + P * 4, P * 2);
        ctx.fillStyle = '#6b4c30';
        ctx.fillRect(rx - P, y - P * 5, riverW + P * 2, P);
        for (let px = rx; px <= rx + riverW; px += P * 4) {
            ctx.fillStyle = '#291d17';
            ctx.fillRect(px, y - P * 5, P, P * 5);
        }
    }

    private drawStreamWithBridge(ctx: CanvasRenderingContext2D, sx: number, y: number, P: number, canvasHeight: number) {
        const anim = Math.floor(Date.now() / 180) % 3;

        ctx.fillStyle = '#18242b';
        ctx.fillRect(sx - P * 5, y, P * 10, P * 5);
        ctx.fillStyle = '#1f4e70';
        ctx.fillRect(sx - P * 3, y + P, P * 6, canvasHeight - y);

        ctx.fillStyle = '#68b5e8';
        for (let wy = y + P * (1 + anim); wy < canvasHeight; wy += P * 4) {
            ctx.fillRect(sx - P * 2, wy, P * 2, P);
        }

        ctx.fillStyle = '#4a3525';
        ctx.fillRect(sx - P * 6, y - P, P * 12, P * 2);
        ctx.fillStyle = '#291d17';
        ctx.fillRect(sx - P * 5, y - P * 5, P, P * 5);
        ctx.fillRect(sx + P * 4, y - P * 5, P, P * 5);
        ctx.fillStyle = '#6b4c30';
        ctx.fillRect(sx - P * 5, y - P * 5, P * 10, P);
    }

    private drawCliffWaterfall(ctx: CanvasRenderingContext2D, sx: number, y: number, P: number, canvasHeight: number) {
        const anim = Math.floor(Date.now() / 120) % 4;

        ctx.fillStyle = '#141c24';
        ctx.fillRect(sx - P * 8, y - P * 18, P * 16, P * 18);
        ctx.fillStyle = '#1f2b36';
        ctx.fillRect(sx - P * 6, y - P * 22, P * 12, P * 22);

        ctx.fillStyle = '#1c4966';
        ctx.fillRect(sx - P * 2, y - P * 21, P * 5, canvasHeight - (y - P * 21));

        ctx.fillStyle = '#7cd1ff';
        for (let wy = y - P * 20 + (anim * P); wy < canvasHeight; wy += P * 4) {
            ctx.fillRect(sx - P, wy, P * 2, P * 2);
        }

        ctx.fillStyle = '#dcf2ff';
        ctx.fillRect(sx - P * 3, y - P * 2, P * 7, P * 2);
        ctx.fillStyle = '#4a3525';
        ctx.fillRect(sx - P * 6, y - P, P * 13, P * 2);
    }

    private drawRustlingBush(ctx: CanvasRenderingContext2D, sx: number, y: number, P: number, signedDx: number, sector: number, soundManager?: SoundManager) {
        const isNear = Math.abs(signedDx) < 170;

        if (isNear && !this.triggeredSpots.has(sector)) {
            this.triggeredSpots.add(sector);
            if (soundManager) {
                const pan = Math.max(-0.9, Math.min(0.9, signedDx / 250));
                soundManager.playLeafRustle(pan);
            }
        }

        ctx.fillStyle = '#15291c';
        ctx.fillRect(sx - P * 3, y - P * 3, P * 7, P * 3);
        ctx.fillStyle = '#284731';
        ctx.fillRect(sx - P * 2, y - P * 5, P * 5, P * 3);
        ctx.fillStyle = '#b3423b';
        ctx.fillRect(sx - P, y - P * 4, P, P);
        ctx.fillRect(sx + P * 2, y - P * 2, P, P);

        if (isNear) {
            const mouseOffset = Math.floor((170 - signedDx) * 0.35);
            if (mouseOffset > 0 && mouseOffset < 180) {
                ctx.fillStyle = '#6b4c30';
                ctx.fillRect(sx + P * 3 + mouseOffset, y - P, P * 2, P);
                ctx.fillStyle = '#3d2b22';
                ctx.fillRect(sx + P * 2 + mouseOffset, y - P, P, P);
            }
        }
    }

    private drawAlpineFeature(ctx: CanvasRenderingContext2D, sx: number, y: number, seed: number) {
        const P = 9;
        const type = this.hash(seed * 5.7);

        if (type < 0.35) {
            ctx.fillStyle = '#4a5661';
            ctx.fillRect(sx - P * 2, y - P * 2, P * 5, P * 2);
            ctx.fillStyle = '#6c7d8c';
            ctx.fillRect(sx - P, y - P * 4, P * 3, P * 2);
            ctx.fillStyle = '#9cb0c2';
            ctx.fillRect(sx, y - P * 6, P, P * 2);
            ctx.fillStyle = '#d94136';
            ctx.fillRect(sx - P, y - P * 3, P * 2, P);
        } else {
            const hBlocks = 4 + Math.floor(type * 6);
            for (let i = 0; i < hBlocks; i++) {
                const wBlocks = Math.max(1, Math.ceil((hBlocks - i) * 0.6));
                ctx.fillStyle = i % 2 === 0 ? '#243038' : '#34444f';
                ctx.fillRect(sx - wBlocks * P, y - (i + 1) * P, (wBlocks * 2 + 1) * P, P);
                if (this.biome.hasSnowCaps && i === hBlocks - 1) {
                    ctx.fillStyle = '#dceef2';
                    ctx.fillRect(sx - P, y - (i + 1) * P, P * 2, P);
                }
            }
        }
    }

    private drawStandardKmSign(ctx: CanvasRenderingContext2D, sx: number, y: number, km: number, P: number) {
        ctx.fillStyle = '#291d17';
        ctx.fillRect(sx - P, y - P * 10, P * 2, P * 10);

        const label = `${km} KM`;
        const bw = Math.max(P * 12, Math.ceil(PixelFont.measureText(label, { pixelSize: 2, bold: true }).width) + 28);
        const bx = sx - Math.floor(bw / 2);
        const by = y - P * 16;
        const bh = P * 6;

        ctx.fillStyle = '#090d0b';
        ctx.fillRect(bx + P, by + P, bw, bh);
        ctx.fillStyle = '#14110e';
        ctx.fillRect(bx, by, bw, bh);

        ctx.fillStyle = '#ffd166';
        ctx.fillRect(bx, by, bw, 3);
        ctx.fillRect(bx, by + bh - 3, bw, 3);
        ctx.fillRect(bx, by, 3, bh);
        ctx.fillRect(bx + bw - 3, by, 3, bh);

        PixelFont.drawText(ctx, label, sx, by + Math.floor((bh - 20) / 2) + 2, {
            pixelSize: 2,
            bold: true,
            color: '#ffffff',
            align: 'center'
        });
    }
}
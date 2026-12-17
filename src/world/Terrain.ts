import type { WorldAudioPort } from '../audio/SoundManager';
import type { SpatialWaterKind } from '../audio/AmbienceEngine';
import { GAME_CONFIG } from '../config/gameConfig';
import { buildBiomeConfig, type BiomeConfig } from '../config/landscapeThemes';
import {
    getSignatureLandmarkForLevel,
    getSignatureLandmarkName,
    getSignatureLandmarkWorldX,
    type SignatureLandmarkDef
} from '../domain/signatureLandmarks';
import type { CompanionInteractionEvent, TrailFamilyProgress } from '../domain/trailFamily';
import type { TerrainSampler, WeatherType } from '../domain/types';
import type { Player } from '../entities/Player';
import { tr } from '../i18n/i18n';
import { LightingPostFx } from '../rendering/LightingPostFx';
import { ParticleSystem } from '../rendering/ParticleSystem';
import { SpriteAtlasCache } from '../rendering/SpriteAtlasCache';
import { isWorldXClear, type ReservedZone } from './EventClearance';
import { HighlightSpawner, type PhotoSubjectResult } from './HighlightSpawner';
import { NpcSystem } from './NpcSystem';
import { TrailObstacleSystem, type TrailObstacleKind } from './TrailObstacleSystem';
import type { HighlightType } from './types';
import {
    calculateStageElevationHm,
    sampleHeightAt,
    samplePixelHeightAt,
    sampleSlopeAt,
    type RouteOverrideState,
    type RouteOverrideType
} from './TerrainMath';
import {
    drawBerryPatch,
    drawBustlingVP,
    drawCastleRuin,
    drawCliffWaterfall,
    drawLookoutTower,
    drawMountainLake,
    drawPixelFinishArena,
    drawPixelStartArch,
    drawRestBench,
    drawSpringFountain,
    drawStandardKmSign,
    drawStreamWithBridge,
    drawSummitVista,
    drawTrailShrine,
    drawWideRiver
} from './renderers/LandmarkRenderer';
import { drawDynamicHikers } from './renderers/NpcRenderer';
import { drawForegroundGrassSilhouette, drawParallaxLayers } from './renderers/ParallaxRenderer';
import { drawForegroundPrompts } from './renderers/PromptStackRenderer';
import {
    drawGroundProfile,
    drawSceneryProps,
    type SceneryClearingZone,
    type SceneryFadeZone
} from './renderers/SceneryRenderer';
import { drawSignatureLandmark } from './renderers/SignatureLandmarkRenderer';
import { drawTrailSurfaceGrit } from './renderers/TrailGritRenderer';
import { drawTrailObstacleCues, drawTrailObstacleSprites } from './renderers/TrailObstacleRenderer';
import {
    drawFleeingWildlife,
    drawOwlTree,
    drawRustlingBush,
    drawSquirrelTree,
    drawWoodpeckerTree
} from './renderers/WildlifeRenderer';
import type { FloatingTextItem, ForegroundCardData, WorldInteractionResult } from './types';

/**
 * Slim world coordinator composing TerrainMath, HighlightSpawner, NpcSystem,
 * and the layered high-fidelity 16-bit rendering pipeline (SpriteAtlasCache, ParticleSystem, LightingPostFx).
 */
export class Terrain implements TerrainSampler {
    public targetDistanceKm?: number;

    private offset = 0;
    private bgOffset = 0;
    private readonly pixelSize = GAME_CONFIG.terrain.pixelSize;
    /** Unified 16-bit vertical terrain elevation grid (matches PLAYER_SPRITE_P = 3 across all entities & ground). */
    private readonly groundYGrid = 3;
    private level = 1;
    private biome: BiomeConfig;
    private activeVpList: number[] = [];
    private reservedZones: ReservedZone[] = [];
    private introQuietMode = false;

    private readonly spawner = new HighlightSpawner();
    private readonly npcSystem = new NpcSystem();
    private readonly obstacleSystem = new TrailObstacleSystem();
    private readonly spriteAtlas = new SpriteAtlasCache();
    private readonly particles = new ParticleSystem();
    private readonly lighting = new LightingPostFx();

    private pendingCards: ForegroundCardData[] = [];
    private pendingFloatingTexts: FloatingTextItem[] = [];
    private photographedCompanions = new Set<string>();

    private routeState: RouteOverrideState = {
        type: 'NORMAL',
        startWorldX: -1,
        endWorldX: -1
    };

    private signatureLandmark: {
        def: SignatureLandmarkDef;
        worldX: number;
        visited: boolean;
        photographed: boolean;
        announcedApproach: boolean;
    } | null = null;

    constructor(level = 1) {
        this.level = level;
        this.biome = buildBiomeConfig(level);
        this.randomizeStageSpecials();
    }

    public static calculateStageElevationHm(level: number, distanceKm: number): number {
        return calculateStageElevationHm(level, distanceKm);
    }

    public setLevel(level: number): void {
        this.level = level;
        this.biome = buildBiomeConfig(level);
    }

    public setActiveVpList(list: number[]): void {
        this.activeVpList = [...list];
    }

    public getActiveVpList(): readonly number[] {
        return this.activeVpList;
    }

    public getReservedZones(): readonly ReservedZone[] {
        return this.reservedZones;
    }

    public getSignatureLandmarkWorldX(): number | null {
        return this.signatureLandmark?.worldX ?? null;
    }

    public setIntroQuietMode(enabled: boolean): void {
        this.introQuietMode = enabled;
        this.spawner.setQuietMode(enabled);
        this.obstacleSystem.setQuietMode(enabled);
        if (enabled) {
            this.signatureLandmark = null;
        }
    }

    public spawnIntroObstacleAhead(playerScreenX: number, distanceMeters: number, kind: TrailObstacleKind): number {
        const wx = this.offset + playerScreenX + distanceMeters;
        this.obstacleSystem.spawnGuaranteedObstacle(wx, kind);
        return wx;
    }

    public spawnIntroHighlightAhead(playerScreenX: number, distanceMeters: number, type: HighlightType): number {
        const wx = this.offset + playerScreenX + distanceMeters;
        this.spawner.placeForcedHighlight(wx, type);
        return wx;
    }

    /**
     * Configures the Intro Trail's VP1 and Finish Arena km milestones cleanly (always strictly off-screen ahead!).
     */
    public configureIntroMilestones(vpKm: number, finishKm: number): void {
        this.activeVpList = [vpKm];
        this.targetDistanceKm = finishKm;
    }

    /**
     * Dynamically places Intro VP1 cleanly ahead of the hiker (works at any fractional km!).
     */
    public placeIntroVpAhead(distanceMeters: number): number {
        const vpKm = Math.max(0.2, Math.round(((this.offset + distanceMeters) / 1000) * 10) / 10);
        this.activeVpList = [vpKm];
        return vpKm;
    }

    /**
     * Dynamically places the Intro Finish Arena cleanly ahead of the hiker.
     */
    public placeIntroFinishAhead(distanceMeters: number): number {
        const finKm = Math.max(0.4, Math.round(((this.offset + distanceMeters) / 1000) * 10) / 10);
        this.targetDistanceKm = finKm;
        return finKm;
    }

    /**
     * Collects upcoming VPs, Signature Landmarks, Photo Highlights, Benches, and the Finish Arch
     * within `[-behindM, +aheadM]` for the top-right GPX navigation smartphone mini-map & elevation profile.
     */
    public getUpcomingMapMarkers(
        playerScreenX: number,
        aheadM = 2150,
        behindM = 240
    ): Array<{ worldX: number; kind: 'VP' | 'SIGNATURE' | 'HIGHLIGHT' | 'BENCH' | 'FINISH'; label?: string }> {
        const playerWorldX = this.offset + playerScreenX;
        const minWx = playerWorldX - behindM;
        const maxWx = playerWorldX + aheadM;
        const startX = GAME_CONFIG.player.startX;
        const markers: Array<{ worldX: number; kind: 'VP' | 'SIGNATURE' | 'HIGHLIGHT' | 'BENCH' | 'FINISH'; label?: string }> = [];

        for (const vpKm of this.activeVpList) {
            const wx = startX + vpKm * 1000;
            if (wx >= minWx && wx <= maxWx) {
                markers.push({ worldX: wx, kind: 'VP', label: `VP${this.getVpNumber(vpKm)}` });
            }
        }

        if (this.signatureLandmark && this.signatureLandmark.worldX >= minWx && this.signatureLandmark.worldX <= maxWx) {
            markers.push({ worldX: this.signatureLandmark.worldX, kind: 'SIGNATURE' });
        }

        if (this.targetDistanceKm !== undefined) {
            const finWx = startX + this.targetDistanceKm * 1000;
            if (finWx >= minWx && finWx <= maxWx) {
                markers.push({ worldX: finWx, kind: 'FINISH' });
            }
        }

        const minSec = Math.max(0, Math.floor(minWx / this.spawner.sectorSize) - 1);
        const maxSec = Math.ceil(maxWx / this.spawner.sectorSize) + 1;
        for (let s = minSec; s <= maxSec; s++) {
            const hl = this.spawner.getSectorHighlight(s, this.biome, this.activeVpList, this.targetDistanceKm);
            if (!hl || hl.worldX < minWx || hl.worldX > maxWx) continue;
            if (hl.type === 'REST_BENCH') {
                markers.push({ worldX: hl.worldX, kind: 'BENCH' });
            } else if (
                hl.type === 'CASTLE_RUIN' ||
                hl.type === 'LOOKOUT_TOWER' ||
                hl.type === 'SUMMIT_VISTA' ||
                hl.type === 'MOUNTAIN_LAKE' ||
                hl.type === 'WATERFALL_CLIFF' ||
                hl.type === 'SPRING_FOUNTAIN' ||
                hl.type === 'TRAIL_SHRINE'
            ) {
                markers.push({ worldX: hl.worldX, kind: 'HIGHLIGHT' });
            }
        }

        markers.sort((a, b) => a.worldX - b.worldX);
        return markers;
    }

    public configureStageCompanions(distanceKm: number | undefined, progress: TrailFamilyProgress): void {
        if (this.introQuietMode) return;
        const placed = this.npcSystem.configureStageCompanions(
            this.level,
            distanceKm,
            this.activeVpList,
            progress,
            this.reservedZones
        );
        const nonCompanionZones = this.reservedZones.filter(z => z.kind !== 'COMPANION');
        for (const cx of placed) {
            nonCompanionZones.push({ worldX: cx, radius: 820, kind: 'COMPANION' });
        }
        this.reservedZones = nonCompanionZones;
    }

    /**
     * Unified zero-overlap stage layout builder: places Signature Landmark -> Planned Forks ->
     * Trail-Familie Companions -> Benches & Interactive Highlights in strict priority order so
     * NO two interactive world events can ever overlap spatially!
     */
    public configureStageEvents(
        distanceKm: number,
        progress: TrailFamilyProgress,
        plannedForkKms: readonly number[]
    ): void {
        const startX = GAME_CONFIG.player.startX;
        const sigDef = getSignatureLandmarkForLevel(this.level);
        if (sigDef) {
            this.signatureLandmark = {
                def: sigDef,
                worldX: getSignatureLandmarkWorldX(sigDef, distanceKm, this.activeVpList),
                visited: false,
                photographed: false,
                announcedApproach: false
            };
        } else {
            this.signatureLandmark = null;
        }

        const zones: ReservedZone[] = [
            { worldX: startX, radius: 900, kind: 'START' },
            { worldX: startX + distanceKm * 1000, radius: 900, kind: 'FINISH' }
        ];
        for (const vpKm of this.activeVpList) {
            zones.push({ worldX: startX + vpKm * 1000, radius: 820, kind: 'VP' });
        }
        if (this.signatureLandmark) {
            zones.push({ worldX: this.signatureLandmark.worldX, radius: 860, kind: 'SIGNATURE' });
        }
        for (const forkKm of plannedForkKms) {
            zones.push({ worldX: startX + forkKm * 1000, radius: 760, kind: 'FORK' });
        }

        const companionWorldXs = this.npcSystem.configureStageCompanions(
            this.level,
            distanceKm,
            this.activeVpList,
            progress,
            zones
        );
        for (const cx of companionWorldXs) {
            zones.push({ worldX: cx, radius: 820, kind: 'COMPANION' });
        }

        this.reservedZones = zones;
        this.photographedCompanions.clear();
        this.spawner.randomizeStageSpecials(this.activeVpList, distanceKm, this.reservedZones);
        this.obstacleSystem.reset();
    }

    public consumeLastCompanionEvent(): CompanionInteractionEvent | null {
        return this.npcSystem.consumeLastCompanionEvent();
    }

    public randomizeStageSpecials(distanceKm?: number): void {
        const startX = GAME_CONFIG.player.startX;
        const sigDef = distanceKm !== undefined ? getSignatureLandmarkForLevel(this.level) : null;
        if (sigDef && distanceKm !== undefined) {
            this.signatureLandmark = {
                def: sigDef,
                worldX: getSignatureLandmarkWorldX(sigDef, distanceKm, this.activeVpList),
                visited: false,
                photographed: false,
                announcedApproach: false
            };
        } else {
            this.signatureLandmark = null;
        }

        const zones: ReservedZone[] = [{ worldX: startX, radius: 900, kind: 'START' }];
        if (distanceKm !== undefined) {
            zones.push({ worldX: startX + distanceKm * 1000, radius: 900, kind: 'FINISH' });
        }
        for (const vpKm of this.activeVpList) {
            zones.push({ worldX: startX + vpKm * 1000, radius: 820, kind: 'VP' });
        }
        if (this.signatureLandmark) {
            zones.push({ worldX: this.signatureLandmark.worldX, radius: 860, kind: 'SIGNATURE' });
        }
        this.reservedZones = zones;
        this.photographedCompanions.clear();
        this.spawner.randomizeStageSpecials(this.activeVpList, distanceKm, this.reservedZones);
        this.obstacleSystem.reset();
    }

    /**
     * Returns true if any active interactive event (Signature Landmark, VP, Interactive Highlight / Bench,
     * Companion, or Needy Hiker) lies within `[-behindM, +aheadM]` of the player — used to prevent
     * GPX junctions and Coach popups from ever colliding with in-world interactions.
     */
    public hasInteractiveEventNear(playerScreenX: number, aheadM = 520, behindM = 240): boolean {
        const playerWorldX = this.offset + playerScreenX;

        if (this.signatureLandmark) {
            const dx = this.signatureLandmark.worldX - playerWorldX;
            if (dx >= -behindM && dx <= aheadM) return true;
        }

        const startX = GAME_CONFIG.player.startX;
        for (const vpKm of this.activeVpList) {
            const dx = (startX + vpKm * 1000) - playerWorldX;
            if (dx >= -behindM && dx <= aheadM) return true;
        }

        if (this.npcSystem.hasActionableNpcNear(playerWorldX, aheadM, behindM)) {
            return true;
        }

        if (
            this.spawner.hasActiveInteractivePromptNear(
                playerWorldX,
                aheadM,
                behindM,
                this.biome,
                this.activeVpList,
                this.targetDistanceKm
            )
        ) {
            return true;
        }

        return false;
    }

    public getSignatureLandmark(): SignatureLandmarkDef | null {
        return this.signatureLandmark?.def ?? null;
    }

    /**
     * Fires once ~460m before reaching the stage's exclusive Signature Landmark so the player
     * has plenty of time to get the camera [F] ready!
     */
    public consumeSignatureApproachAlert(playerScreenX: number): SignatureLandmarkDef | null {
        if (!this.signatureLandmark || this.signatureLandmark.announcedApproach) return null;
        const dist = this.signatureLandmark.worldX - (this.offset + playerScreenX);
        if (dist <= 480 && dist > 120) {
            this.signatureLandmark.announcedApproach = true;
            return this.signatureLandmark.def;
        }
        return null;
    }

    public getVpNumber(km: number): number {
        const idx = this.activeVpList.indexOf(km);
        return idx >= 0 ? idx + 1 : 1;
    }

    public setRouteOverride(type: RouteOverrideType, meters: number): void {
        this.routeState = {
            type,
            startWorldX: this.offset + 500,
            endWorldX: this.offset + 500 + meters
        };
    }

    public getActiveRouteOverride(): { type: RouteOverrideType; metersRemaining: number } {
        const rem = Math.max(0, this.routeState.endWorldX - this.offset);
        if (rem <= 0) return { type: 'NORMAL', metersRemaining: 0 };
        return { type: this.routeState.type, metersRemaining: rem };
    }

    public spawnFootstepParticle(playerScreenX: number, canvasHeight: number, weather: WeatherType): void {
        const worldX = this.offset + playerScreenX;
        const groundY = samplePixelHeightAt(worldX, canvasHeight * 0.64, this.biome, this.groundYGrid, this.routeState);
        this.particles.spawnFootstep(worldX, groundY, weather, this.biome.hasSnowPatches);
    }

    public spawnDiscoveryParticles(playerScreenX: number, canvasHeight: number, colors: readonly string[]): void {
        const worldX = this.offset + playerScreenX;
        const groundY = samplePixelHeightAt(worldX, canvasHeight * 0.64, this.biome, this.groundYGrid, this.routeState);
        this.particles.spawnDiscoveryBurst(worldX, groundY - 40, colors);
    }

    public renderLightingPass(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        sunElevation: number,
        nightFactor: number
    ): void {
        this.lighting.renderLightingPass(ctx, width, height, sunElevation, nightFactor);
    }

    public update(
        speed: number,
        dtScale = 1.0,
        playerScreenX?: number,
        weather: WeatherType = 'CLEAR',
        suppressObstacleSpawning = false,
        dissolveForUrgentJunction = false
    ): TrailObstacleKind | null {
        const stepMeters = speed * dtScale;
        this.offset += stepMeters;
        this.bgOffset += (speed * 0.22) * dtScale;

        this.particles.update(dtScale);
        if (!this.introQuietMode) {
            this.npcSystem.update(
                this.offset,
                dtScale,
                this.targetDistanceKm,
                (wx) => this.getSlopeAt(wx, 500),
                playerScreenX !== undefined ? this.offset + playerScreenX : undefined,
                speed,
                (wx) =>
                    isWorldXClear(wx, this.reservedZones) &&
                    !this.spawner.hasInteractiveHighlightWithin(wx, 520, this.biome, this.activeVpList, this.targetDistanceKm)
            );
        }

        if (playerScreenX !== undefined && speed > 0.05) {
            return this.obstacleSystem.update(
                this.offset,
                this.offset + playerScreenX,
                this.biome.theme,
                weather,
                this.targetDistanceKm,
                this.reservedZones,
                (wx) => this.spawner.hasInteractiveHighlightWithin(wx, 240, this.biome, this.activeVpList, this.targetDistanceKm),
                suppressObstacleSpawning,
                dtScale,
                dissolveForUrgentJunction
            );
        }
        return null;
    }

    public addBonusOffsetMeters(meters: number): void {
        this.offset += meters;
    }

    public setOffset(worldOffset: number): void {
        this.offset = Math.max(0, worldOffset);
    }

    public findBenchNear(playerScreenX: number): { sectorIndex: number; worldX: number } | null {
        return this.spawner.findBenchNear(
            this.offset + playerScreenX,
            this.biome,
            this.activeVpList,
            this.targetDistanceKm
        );
    }

    public claimBenchBonus(sectorIndex: number): boolean {
        if (this.spawner.benchBonusClaimedSectors.has(sectorIndex)) return false;
        this.spawner.benchBonusClaimedSectors.add(sectorIndex);
        return true;
    }

    public getOffset(): number {
        return this.offset;
    }

    public getHeightAt(worldX: number, baseHeight: number): number {
        return sampleHeightAt(worldX, baseHeight, this.biome, this.routeState);
    }

    public getSlopeAt(worldX: number, baseHeight: number): number {
        return sampleSlopeAt(worldX, baseHeight, this.biome, this.routeState);
    }

    public tryInteractAtPlayer(playerScreenX: number, player?: Player): WorldInteractionResult {
        const playerWorldX = this.offset + playerScreenX;

        if (
            this.signatureLandmark &&
            !this.signatureLandmark.visited &&
            Math.abs(this.signatureLandmark.worldX - playerWorldX) < 230
        ) {
            this.signatureLandmark.visited = true;
            return 'SIGNATURE_LANDMARK';
        }

        let npcMissingItem = false;

        if (player) {
            const npcHit = this.npcSystem.tryInteractAt(playerWorldX, player);
            if (npcHit === 'COMPANION_INTERACT') return 'COMPANION_INTERACT';
            if (npcHit === 'NPC_HELPED') return 'NPC_HELPED';
            if (npcHit === 'NPC_NO_ITEM') npcMissingItem = true;
        }

        // Always allow nearby collectible spots (berries, springs, stamps, vistas, ruins)
        // even when an adjacent NPC asks for an item the player currently lacks!
        const spotHit = this.spawner.tryCollectSpotNear(
            playerWorldX,
            this.biome,
            this.activeVpList,
            this.targetDistanceKm
        );
        if (spotHit) return spotHit;

        const benchHit = this.spawner.findBenchNear(
            playerWorldX,
            this.biome,
            this.activeVpList,
            this.targetDistanceKm
        );
        if (benchHit) return 'REST_BENCH';

        // Tactile footing stride over active roots, puddles, or rocky steps on open Rush stretches!
        const obstacleHit = this.obstacleSystem.tryCleanStrideAt(playerWorldX);
        if (obstacleHit === 'ROOTS') return 'TRAIL_STRIDE_ROOTS';
        if (obstacleHit === 'PUDDLE') return 'TRAIL_STRIDE_PUDDLE';
        if (obstacleHit === 'BOULDERS') return 'TRAIL_STRIDE_BOULDERS';

        return npcMissingItem ? 'NPC_NO_ITEM' : null;
    }

    public inspectPhotoSubject(
        playerScreenX: number,
        isNight: boolean,
        hasRainbow: boolean,
        weather: WeatherType,
        photoRangeMult = 1.0
    ): PhotoSubjectResult {
        const playerWorldX = this.offset + playerScreenX;

        if (this.signatureLandmark) {
            const sigRange = Math.round(440 * Math.max(1.0, photoRangeMult));
            if (Math.abs(this.signatureLandmark.worldX - playerWorldX) < sigRange) {
                const def = this.signatureLandmark.def;
                const firstShot = !this.signatureLandmark.photographed;
                this.signatureLandmark.photographed = true;
                return {
                    label: `${def.icon} ${getSignatureLandmarkName(def).toUpperCase()}`,
                    bonusTp: firstShot ? def.photoBonusTp : 15,
                    motifId: def.id,
                    subjectWorldX: this.signatureLandmark.worldX,
                    subjectLiftPx: 96
                };
            }
        }

        // 2. Wildlife (Woodpecker, Owl, Squirrel, Deer/Ibex, Fox) & scenic World Highlights ALWAYS take
        // priority over a nearby walking Companion so a buddy beside you never hijacks wildlife photography!
        const spawnerSubject = this.spawner.inspectPhotoSubject(
            playerWorldX,
            this.biome,
            this.activeVpList,
            this.targetDistanceKm,
            isNight,
            hasRainbow,
            weather,
            photoRangeMult
        );
        if (spawnerSubject.motifId !== undefined || spawnerSubject.bonusTp >= 10) {
            return spawnerSubject;
        }

        // 3. Trail-Familie Companion portrait (max once per companion per stage, only when no wildlife/highlight is in frame!)
        const nearbyCompanion = this.npcSystem.findNearbyCompanion(playerWorldX, Math.round(280 * Math.max(1.0, photoRangeMult)));
        if (nearbyCompanion && nearbyCompanion.companionId && nearbyCompanion.companionName && !this.photographedCompanions.has(nearbyCompanion.companionId)) {
            this.photographedCompanions.add(nearbyCompanion.companionId);
            return {
                label: `${nearbyCompanion.companionIcon ?? '🤝'} ${tr('TRAIL-FAMILIE', 'TRAIL FAMILY')}: ${nearbyCompanion.companionName.toUpperCase()}`,
                bonusTp: 25,
                subjectWorldX: nearbyCompanion.worldX,
                subjectLiftPx: 36,
                focusBoxW: 60,
                focusBoxH: 82,
                isTelephoto: true
            };
        }

        return spawnerSubject;
    }

    public draw(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        _timeOfDay: number,
        soundManager?: WorldAudioPort,
        playerScreenX = Math.floor(width * 0.33),
        dtScale = 1.0,
        nightFactor = 0.0,
        player?: Player,
        sunElevation = 0.5,
        rainIntensity = 0.0,
        windStrength = 0.25
    ): void {
        ctx.imageSmoothingEnabled = false;
        const propStep = this.pixelSize;
        const yGrid = this.groundYGrid;
        const rawBaseHeight = height * 0.64;
        // Single unified integer world camera per frame so ground, grit, props, landmarks, NPCs,
        // wildlife, and particles scroll in exact 1:1 lockstep with zero sub-pixel shear.
        const camX = Math.round(this.offset);

        this.lighting.beginFrame();
        this.pendingCards = [];
        this.pendingFloatingTexts = [];

        const getPixelY = (wx: number) => samplePixelHeightAt(wx, rawBaseHeight, this.biome, yGrid, this.routeState);

        // 1. Atmospheric 3-plane parallax backdrop + depth haze separation veils
        drawParallaxLayers(ctx, width, height, this.offset, this.bgOffset, this.biome, yGrid, nightFactor, sunElevation, rainIntensity);

        const startWorldX = Math.floor(camX / propStep) * propStep;
        const endWorldX = startWorldX + width + propStep * 2;

        // Collect clean architectural/scenic clearing zones around Signature Landmarks, VPs, bridges & monuments
        // so houses and tall trees NEVER spawn awkwardly behind or across focal monuments!
        const clearingZones = this.collectClearingZones(startWorldX, endWorldX, playerScreenX);
        // Smooth backdrop fade zones behind active obstacles (trees/houses fade gently instead of ever popping out/in!)
        const fadeZones = this.collectObstacleFadeZones(startWorldX, endWorldX);

        // 2. Pre-baked high-fidelity midground scenery (trees, deadwood, weathered houses, cows, Holzpolter, Hochsitz)
        drawSceneryProps(
            ctx,
            startWorldX,
            endWorldX,
            camX,
            rawBaseHeight,
            this.biome,
            this.routeState,
            propStep,
            nightFactor,
            this.spriteAtlas,
            this.particles,
            this.lighting,
            windStrength,
            this.level,
            yGrid,
            clearingZones,
            fadeZones
        );

        // 3. Active footpath ribbon, worn cobbles, wild weeds & geological subsoil (world-locked 6px columns)
        drawGroundProfile(ctx, camX, camX + width, camX, height, rawBaseHeight, this.biome, this.routeState, yGrid, this.level);

        // 3b. Lived-in trail imperfections (mud puddles, roots, cobble weeds, urban grime & bollards)
        drawTrailSurfaceGrit(ctx, camX, camX + width, camX, rawBaseHeight, this.biome, this.routeState, yGrid, this.level, rainIntensity);

        // 3c. Tactile interactive trail footing obstacle ground sprites (roots, deep puddles, rocky steps).
        // Foreground cue arrows & [SPACE] prompts render AFTER trees, hikers & player so they are NEVER hidden!
        drawTrailObstacleSprites(
            ctx,
            this.obstacleSystem.getObstacles(),
            camX,
            width,
            playerScreenX,
            getPixelY
        );

        // 4. Sector highlights, water audio proximity & detailed wildlife
        this.drawSectorHighlights(ctx, width, height, camX, startWorldX, endWorldX, playerScreenX, dtScale, nightFactor, getPixelY, soundManager, player);

        // 4b. Stage-exclusive Signature Sightseeing Landmark (e.g. Iron Tower on Tour #12!)
        if (this.signatureLandmark) {
            const sigSx = Math.round(this.signatureLandmark.worldX) - camX;
            if (sigSx > -380 && sigSx < width + 380) {
                const sigY = getPixelY(this.signatureLandmark.worldX);
                const absDist = Math.abs(sigSx - playerScreenX);
                drawSignatureLandmark(
                    ctx,
                    this.signatureLandmark.def,
                    sigSx,
                    sigY,
                    absDist,
                    this.signatureLandmark.visited,
                    this.signatureLandmark.photographed,
                    nightFactor,
                    this.pendingCards,
                    this.pendingFloatingTexts,
                    this.lighting
                );
            }
        }

        // 5. Start arch, 5-km Wanderweg fingerposts, aid stations & finish arena
        const entityP = 3;
        const minKm = Math.max(0, Math.floor((camX - playerScreenX - 380) / 1000));
        const maxKm = Math.ceil((camX + (width - playerScreenX) + 380) / 1000);

        for (let km = minKm; km <= maxKm; km++) {
            if (this.targetDistanceKm !== undefined && km > this.targetDistanceKm) continue;
            const wx = playerScreenX + km * 1000;
            const sx = Math.round(wx) - camX;
            const y = getPixelY(wx);
            const isFinish = this.targetDistanceKm !== undefined && km === this.targetDistanceKm;

            if (km === 0) {
                drawPixelStartArch(ctx, wx, sx, y, entityP, getPixelY);
            } else if (isFinish) {
                drawPixelFinishArena(ctx, wx, sx, y, entityP, nightFactor, getPixelY, this.pendingFloatingTexts, this.lighting, this.particles);
            } else if (this.activeVpList.includes(km)) {
                drawBustlingVP(ctx, wx, sx, y, km, this.getVpNumber(km), entityP, nightFactor, getPixelY, this.pendingFloatingTexts, this.lighting);
            } else if (km > 0 && km % 5 === 0) {
                drawStandardKmSign(ctx, sx, y, km, entityP);
            }
        }

        // 5b. Fractional Intro Aid Stations (VP1) & dynamic Finish Arena when placed at non-integer km!
        for (const vpKm of this.activeVpList) {
            if (Number.isInteger(vpKm)) continue;
            const wx = playerScreenX + vpKm * 1000;
            const sx = Math.round(wx) - camX;
            if (sx < -380 || sx > width + 380) continue;
            const y = getPixelY(wx);
            drawBustlingVP(ctx, wx, sx, y, Math.max(1, Math.round(vpKm)), this.getVpNumber(vpKm), entityP, nightFactor, getPixelY, this.pendingFloatingTexts, this.lighting);
        }
        if (this.targetDistanceKm !== undefined && !Number.isInteger(this.targetDistanceKm)) {
            const wx = playerScreenX + this.targetDistanceKm * 1000;
            const sx = Math.round(wx) - camX;
            if (sx >= -380 && sx <= width + 380) {
                const y = getPixelY(wx);
                drawPixelFinishArena(ctx, wx, sx, y, entityP, nightFactor, getPixelY, this.pendingFloatingTexts, this.lighting, this.particles);
            }
        }

        // 6. Fellow trail hikers (outlined P=3 sprites — suppressed during distraction-free Intro Trail)
        if (!this.introQuietMode) {
            drawDynamicHikers(
                ctx,
                this.npcSystem.getNpcs(),
                camX,
                width,
                playerScreenX,
                nightFactor,
                this.getCompactWaypointInfo(),
                getPixelY,
                this.pendingCards,
                this.pendingFloatingTexts,
                soundManager,
                player
            );
        }

        // 7. World-space particles (footstep dust/splash, chimney smoke, waterfall mist, woodchips, confetti)
        this.particles.draw(ctx, camX, width);

        // 8. Foreground framing grass & fern silhouettes
        drawForegroundGrassSilhouette(ctx, width, height, this.offset, yGrid);
    }

    public drawForegroundObstacleCues(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        playerScreenX = Math.floor(width * 0.33)
    ): void {
        const camX = Math.round(this.offset);
        const rawBaseHeight = height * 0.64;
        const getPixelY = (wx: number) => samplePixelHeightAt(wx, rawBaseHeight, this.biome, this.groundYGrid, this.routeState);
        drawTrailObstacleCues(
            ctx,
            this.obstacleSystem.getObstacles(),
            camX,
            width,
            playerScreenX,
            this.obstacleSystem.getClearedTutorialCount() < 3,
            getPixelY
        );
    }

    public hasVisiblePromptCard(): boolean {
        return this.pendingCards.length > 0;
    }

    public drawForegroundPrompts(
        ctx: CanvasRenderingContext2D,
        screenWidth: number,
        screenHeight = 800,
        player?: Player,
        suppressWorldCards = false
    ): void {
        drawForegroundPrompts(
            ctx,
            screenWidth,
            screenHeight,
            this.pendingCards,
            this.pendingFloatingTexts,
            this,
            player,
            suppressWorldCards
        );
    }

    private collectClearingZones(
        startWorldX: number,
        endWorldX: number,
        playerScreenX: number
    ): SceneryClearingZone[] {
        const zones: SceneryClearingZone[] = [];

        // 1. Grand dedicated scenic plaza / glade around stage-exclusive Signature Landmark
        if (this.signatureLandmark) {
            zones.push({ worldX: this.signatureLandmark.worldX, halfWidth: 265 });
        }

        // 2. Clean open space around Start arch, Aid Stations (VPs), and Finish Arena
        const minKm = Math.max(0, Math.floor((startWorldX - playerScreenX - 420) / 1000));
        const maxKm = Math.ceil((endWorldX - playerScreenX + 420) / 1000);
        for (let km = minKm; km <= maxKm; km++) {
            if (this.targetDistanceKm !== undefined && km > this.targetDistanceKm) continue;
            const isFinish = this.targetDistanceKm !== undefined && km === this.targetDistanceKm;
            if (km === 0 || isFinish || this.activeVpList.includes(km)) {
                zones.push({ worldX: playerScreenX + km * 1000, halfWidth: 165 });
            }
        }
        for (const vpKm of this.activeVpList) {
            if (!Number.isInteger(vpKm)) {
                zones.push({ worldX: playerScreenX + vpKm * 1000, halfWidth: 165 });
            }
        }
        if (this.targetDistanceKm !== undefined && !Number.isInteger(this.targetDistanceKm)) {
            zones.push({ worldX: playerScreenX + this.targetDistanceKm * 1000, halfWidth: 185 });
        }

        // 3. Dedicated clearings around major world highlights (ruins, towers, lakes, waterfalls, bridges, benches)
        const startSector = Math.floor((startWorldX - 600) / this.spawner.sectorSize);
        const endSector = Math.ceil((endWorldX + 600) / this.spawner.sectorSize);
        for (let s = startSector; s <= endSector; s++) {
            const hl = this.spawner.getSectorHighlight(s, this.biome, this.activeVpList, this.targetDistanceKm);
            if (!hl) continue;
            let halfWidth = 0;
            if (hl.type === 'CASTLE_RUIN') halfWidth = 200;
            else if (hl.type === 'LOOKOUT_TOWER') halfWidth = 185;
            else if (hl.type === 'MOUNTAIN_LAKE') halfWidth = 195;
            else if (hl.type === 'WATERFALL_CLIFF') halfWidth = 165;
            else if (hl.type === 'WIDE_RIVER') halfWidth = 155;
            else if (hl.type === 'SUMMIT_VISTA') halfWidth = 145;
            else if (hl.type === 'STREAM_BRIDGE') halfWidth = 120;
            else if (hl.type === 'REST_BENCH') halfWidth = 115;
            else if (hl.type === 'SPRING_FOUNTAIN') halfWidth = 105;
            else if (hl.type === 'TRAIL_SHRINE' || hl.type === 'BERRY_PATCH') halfWidth = 85;
            else if (hl.type === 'WILDLIFE') halfWidth = 80;
            if (halfWidth > 0) {
                zones.push({ worldX: hl.worldX, halfWidth });
            }
        }

        return zones;
    }

    private collectObstacleFadeZones(startWorldX: number, endWorldX: number): SceneryFadeZone[] {
        const zones: SceneryFadeZone[] = [];
        for (const obs of this.obstacleSystem.getObstacles()) {
            if (obs.dimStrength <= 0.01) continue;
            if (obs.worldX >= startWorldX - 160 && obs.worldX <= endWorldX + 160) {
                zones.push({ worldX: obs.worldX, halfWidth: 66, dimStrength: obs.dimStrength });
            }
        }
        return zones;
    }

    private drawSectorHighlights(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        camX: number,
        startWorldX: number,
        endWorldX: number,
        playerScreenX: number,
        dtScale: number,
        nightFactor: number,
        getPixelY: (wx: number) => number,
        soundManager?: WorldAudioPort,
        player?: Player
    ): void {
        const entityP = 3;
        const startSector = Math.floor((startWorldX - 600) / this.spawner.sectorSize);
        const endSector = Math.ceil((endWorldX + 600) / this.spawner.sectorSize);

        let closestWaterDist = 9999;
        let closestWaterSignedDx = 0;
        let closestWaterType: SpatialWaterKind = 'STREAM';

        for (let s = startSector; s <= endSector; s++) {
            const hl = this.spawner.getSectorHighlight(s, this.biome, this.activeVpList, this.targetDistanceKm);
            if (!hl) continue;

            const sx = Math.round(hl.worldX) - camX;
            const y = getPixelY(hl.worldX);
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
                (hl.type === 'SPRING_FOUNTAIN' ||
                    hl.type === 'SUMMIT_VISTA' ||
                    hl.type === 'MOUNTAIN_LAKE' ||
                    hl.type === 'BERRY_PATCH' ||
                    hl.type === 'TRAIL_SHRINE' ||
                    hl.type === 'CASTLE_RUIN' ||
                    hl.type === 'LOOKOUT_TOWER') &&
                absDist < 205 &&
                !this.spawner.cuePlayedSpots.has(s)
            ) {
                this.spawner.cuePlayedSpots.add(s);
                soundManager?.playSpotAvailableCue(signedDx / 250);
            }

            if (sx < -340 || sx > width + 340) continue;

            const collected = this.spawner.collectedSpots.has(s);
            switch (hl.type) {
                case 'CASTLE_RUIN':
                    drawCastleRuin(ctx, sx, y, absDist, collected, this.spriteAtlas, this.pendingCards);
                    break;
                case 'LOOKOUT_TOWER':
                    drawLookoutTower(ctx, sx, y, absDist, collected, this.spriteAtlas, this.pendingCards);
                    break;
                case 'MOUNTAIN_LAKE':
                    drawMountainLake(ctx, sx, y, entityP, absDist, collected, this.pendingCards);
                    break;
                case 'WIDE_RIVER':
                    drawWideRiver(ctx, sx, y, entityP, height);
                    break;
                case 'STREAM_BRIDGE':
                    drawStreamWithBridge(ctx, sx, y, entityP, height);
                    break;
                case 'WATERFALL_CLIFF':
                    drawCliffWaterfall(ctx, sx, y, entityP, height, hl.worldX, this.particles);
                    break;
                case 'SPRING_FOUNTAIN':
                    drawSpringFountain(ctx, sx, y, entityP, absDist, collected, this.pendingCards);
                    break;
                case 'SUMMIT_VISTA':
                    drawSummitVista(ctx, sx, y, entityP, absDist, collected, this.pendingCards);
                    break;
                case 'BERRY_PATCH':
                    drawBerryPatch(ctx, sx, y, entityP, absDist, collected, this.pendingCards);
                    break;
                case 'TRAIL_SHRINE':
                    drawTrailShrine(ctx, sx, y, entityP, absDist, collected, this.pendingCards);
                    break;
                case 'REST_BENCH': {
                    const sittingHere = Boolean(player?.isSittingOnBench && absDist < 90);
                    drawRestBench(ctx, sx, y, absDist, sittingHere, this.pendingCards);
                    break;
                }
                case 'OWL_TREE':
                    drawOwlTree(ctx, sx, y, entityP, signedDx, s, nightFactor, this.spawner.triggeredSpots, this.pendingFloatingTexts, this.spriteAtlas, soundManager, player);
                    break;
                case 'SQUIRREL_TREE':
                    drawSquirrelTree(ctx, sx, y, entityP, signedDx, s, this.spawner.triggeredSpots, this.pendingFloatingTexts, this.spriteAtlas, soundManager, player);
                    break;
                case 'WOODPECKER_TREE':
                    drawWoodpeckerTree(ctx, sx, y, entityP, signedDx, s, hl.worldX, this.spawner.triggeredSpots, this.pendingFloatingTexts, this.spriteAtlas, this.particles, soundManager, player);
                    break;
                case 'RUSTLING_BUSH':
                    drawRustlingBush(ctx, sx, y, entityP, signedDx, s, this.spawner.triggeredSpots, this.pendingFloatingTexts, soundManager);
                    break;
                case 'WILDLIFE':
                    drawFleeingWildlife(ctx, hl.worldX, camX, this.level, entityP, signedDx, s, dtScale, this.spawner.wildlifeStates, getPixelY, soundManager, player);
                    break;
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
}

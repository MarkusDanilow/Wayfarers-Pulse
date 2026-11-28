import type { WorldAudioPort } from '../audio/SoundManager';
import type { SpatialWaterKind } from '../audio/AmbienceEngine';
import { GAME_CONFIG } from '../config/gameConfig';
import { buildBiomeConfig, type BiomeConfig } from '../config/landscapeThemes';
import type { TerrainSampler, WeatherType } from '../domain/types';
import type { Player } from '../entities/Player';
import { tr } from '../i18n/i18n';
import { LightingPostFx } from '../rendering/LightingPostFx';
import { ParticleSystem } from '../rendering/ParticleSystem';
import { SpriteAtlasCache } from '../rendering/SpriteAtlasCache';
import { HighlightSpawner } from './HighlightSpawner';
import { NpcSystem } from './NpcSystem';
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
import { drawGroundProfile, drawSceneryProps } from './renderers/SceneryRenderer';
import { drawTrailSurfaceGrit } from './renderers/TrailGritRenderer';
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

    private readonly spawner = new HighlightSpawner();
    private readonly npcSystem = new NpcSystem();
    private readonly spriteAtlas = new SpriteAtlasCache();
    private readonly particles = new ParticleSystem();
    private readonly lighting = new LightingPostFx();

    private pendingCards: ForegroundCardData[] = [];
    private pendingFloatingTexts: FloatingTextItem[] = [];

    private routeState: RouteOverrideState = {
        type: 'NORMAL',
        startWorldX: -1,
        endWorldX: -1
    };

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

    public randomizeStageSpecials(distanceKm?: number): void {
        this.spawner.randomizeStageSpecials(this.activeVpList, distanceKm);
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

    public update(speed: number, dtScale = 1.0): void {
        const stepMeters = speed * dtScale;
        this.offset += stepMeters;
        this.bgOffset += (speed * 0.22) * dtScale;

        this.particles.update(dtScale);
        this.npcSystem.update(
            this.offset,
            dtScale,
            this.targetDistanceKm,
            (wx) => this.getSlopeAt(wx, 500)
        );
    }

    public addBonusOffsetMeters(meters: number): void {
        this.offset += meters;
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
        let npcMissingItem = false;

        if (player) {
            const npcHit = this.npcSystem.tryInteractAt(playerWorldX, player);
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

        return npcMissingItem ? 'NPC_NO_ITEM' : null;
    }

    public inspectPhotoSubject(
        playerScreenX: number,
        isNight: boolean,
        hasRainbow: boolean,
        weather: WeatherType
    ): { label: string; bonusTp: number } {
        const playerWorldX = this.offset + playerScreenX;
        return this.spawner.inspectPhotoSubject(
            playerWorldX,
            this.biome,
            this.activeVpList,
            this.targetDistanceKm,
            isNight,
            hasRainbow,
            weather
        );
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
            yGrid
        );

        // 3. Active footpath ribbon, worn cobbles, wild weeds & geological subsoil (world-locked 6px columns)
        drawGroundProfile(ctx, camX, camX + width, camX, height, rawBaseHeight, this.biome, this.routeState, yGrid, this.level);

        // 3b. Lived-in trail imperfections (mud puddles, roots, cobble weeds, urban grime & bollards)
        drawTrailSurfaceGrit(ctx, camX, camX + width, camX, rawBaseHeight, this.biome, this.routeState, yGrid, this.level, rainIntensity);

        // 4. Sector highlights, water audio proximity & detailed wildlife
        this.drawSectorHighlights(ctx, width, height, camX, startWorldX, endWorldX, playerScreenX, dtScale, nightFactor, getPixelY, soundManager, player);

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

        // 6. Fellow trail hikers (outlined P=3 sprites)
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

        // 7. World-space particles (footstep dust/splash, chimney smoke, waterfall mist, woodchips, confetti)
        this.particles.draw(ctx, camX, width);

        // 8. Foreground framing grass & fern silhouettes
        drawForegroundGrassSilhouette(ctx, width, height, this.offset, yGrid);
    }

    public drawForegroundPrompts(
        ctx: CanvasRenderingContext2D,
        screenWidth: number,
        screenHeight = 800,
        player?: Player
    ): void {
        drawForegroundPrompts(
            ctx,
            screenWidth,
            screenHeight,
            this.pendingCards,
            this.pendingFloatingTexts,
            this,
            player
        );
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

import type { BiomeConfig } from '../../config/landscapeThemes';
import type { LightingPostFx } from '../../rendering/LightingPostFx';
import type { ParticleSystem } from '../../rendering/ParticleSystem';
import { drawPixelEllipse } from '../../rendering/PixelArtPrimitives';
import type { SpriteAtlasCache } from '../../rendering/SpriteAtlasCache';
import { deterministicHash } from '../../utils/math';
import {
    getSlopeSurfaceColor,
    getSpatialRouteFactorAt,
    samplePixelHeightAt,
    sampleSlopeAt,
    type RouteOverrideState
} from '../TerrainMath';
import { getTrailGritFactor } from './TrailGritRenderer';

export interface SceneryClearingZone {
    worldX: number;
    halfWidth: number;
}

export interface SceneryFadeZone {
    worldX: number;
    halfWidth: number;
    /** 0 = fully opaque backdrop, 1 = gently translucent backdrop behind an active trail obstacle. */
    dimStrength: number;
}

/**
 * Pure helper computing smooth backdrop opacity (`0.34..1.0`) for trees, houses & bushes
 * sitting behind an active footing obstacle — ZERO sudden pop-out or pop-in!
 */
export function getSceneryAlphaAt(
    wx: number,
    fadeZones: readonly SceneryFadeZone[],
    extraMargin = 0
): number {
    let maxDim = 0;
    for (let i = 0; i < fadeZones.length; i++) {
        const z = fadeZones[i];
        if (z.dimStrength <= 0.01) continue;
        const dist = Math.abs(wx - z.worldX);
        const core = z.halfWidth + extraMargin;
        const feather = 36;
        if (dist <= core) {
            maxDim = Math.max(maxDim, z.dimStrength);
        } else if (dist < core + feather) {
            const t = 1 - (dist - core) / feather;
            maxDim = Math.max(maxDim, z.dimStrength * t);
        }
    }
    return Math.max(0.34, 1 - maxDim * 0.66);
}

/**
 * Pure helper checking whether a midground prop at `wx` falls inside a landmark/monument/VP clearing
 * so buildings and trees NEVER overlap awkwardly behind or in front of Signature Landmarks or benches.
 */
export function isInsideSceneryClearing(
    wx: number,
    clearingZones: readonly SceneryClearingZone[],
    extraMargin = 0
): boolean {
    for (let i = 0; i < clearingZones.length; i++) {
        const z = clearingZones[i];
        if (Math.abs(wx - z.worldX) < z.halfWidth + extraMargin) {
            return true;
        }
    }
    return false;
}

/**
 * Renders pre-baked high-fidelity 16-bit midground scenery with authentic thru-hiking contrast:
 * alternating between pristine glades / restored cottages / cafés and overgrown forests
 * (deadwood snags, fallen logs, nettle thickets, Holzpolter, Hochsitz), weathered peeling
 * farmhouses, gritty graffiti-tagged urban buildings, alpine cows, wayside shrines & fairy rings.
 */
export function drawSceneryProps(
    ctx: CanvasRenderingContext2D,
    startWorldX: number,
    endWorldX: number,
    camX: number,
    rawBaseHeight: number,
    biome: BiomeConfig,
    route: RouteOverrideState,
    pixelSize: number,
    nightFactor: number,
    atlas: SpriteAtlasCache,
    particles?: ParticleSystem,
    lighting?: LightingPostFx,
    windStrength = 0.3,
    levelSeed = 1,
    groundYGrid = 3,
    clearingZones: readonly SceneryClearingZone[] = [],
    fadeZones: readonly SceneryFadeZone[] = []
): void {
    const P = pixelSize;
    const isLit = nightFactor > 0.14;
    const nowMs = Date.now();
    const firstPropWx = Math.floor((startWorldX - 240) / P) * P;

    const withFade = (alpha: number, drawFn: () => void) => {
        if (alpha >= 0.99) {
            drawFn();
            return;
        }
        ctx.save();
        ctx.globalAlpha *= alpha;
        drawFn();
        ctx.restore();
    };

    for (let wx = firstPropWx; wx <= endWorldX + 240; wx += P) {
        const gridIndex = Math.floor(wx / P);
        if (gridIndex % 6 !== 0) continue;

        const roll = deterministicHash(gridIndex);
        const grit = getTrailGritFactor(wx, levelSeed);
        const sx = wx - camX;
        const groundY = samplePixelHeightAt(wx, rawBaseHeight, biome, groundYGrid, route);

        // 1. Multi-story City Townhouses (never spawned inside landmark/monument/VP/bridge clearings!)
        if (biome.theme === 'CITY' && gridIndex % 36 === 0 && roll < 0.78) {
            if (isInsideSceneryClearing(wx, clearingZones, 120)) continue;
            const isGritty = grit > 0.48 || deterministicHash(gridIndex * 29.1 + levelSeed) > 0.64;
            const spr = atlas.getCityBuilding(gridIndex, isLit, isGritty);
            const alpha = getSceneryAlphaAt(wx, fadeZones, 42);
            withFade(alpha, () => ctx.drawImage(spr.canvas, sx - spr.anchorX, groundY - spr.anchorY));
            if (isLit && lighting) {
                // Dim flickering streetlamp on gritty streets vs warm glowing café on restored streets
                const lampFlicker = isGritty && Math.floor(nowMs / 180 + gridIndex) % 9 === 0 ? 0.25 : 1.0;
                lighting.queueLight(sx - 100, groundY - 68, 72, '255, 214, 128', nightFactor * (isGritty ? 0.38 : 0.65) * lampFlicker);
                if (!isGritty) {
                    lighting.queueLight(sx + 10, groundY - 28, 64, '255, 200, 110', nightFactor * 0.42);
                }
            }
            continue;
        }

        // 2. Half-timbered Village Houses (never spawned behind/overlapping landmarks, ruins, or benches!)
        if (biome.theme === 'VILLAGE' && gridIndex % 36 === 0 && roll < 0.66) {
            if (isInsideSceneryClearing(wx, clearingZones, 110)) continue;
            const isDecayed = grit > 0.50 || deterministicHash(gridIndex * 23.7 + levelSeed) > 0.66;
            const spr = atlas.getVillageHouse(gridIndex, isLit, isDecayed);
            const alpha = getSceneryAlphaAt(wx, fadeZones, 38);
            withFade(alpha, () => ctx.drawImage(spr.canvas, sx - spr.anchorX, groundY - spr.anchorY));
            if (!isDecayed && particles && sx > -40 && sx < 1900) {
                particles.spawnChimneySmoke(wx + 38, groundY - 176, windStrength);
            }
            if (isLit && lighting && !isDecayed) {
                lighting.queueLight(sx, groundY - 62, 72, '255, 204, 112', nightFactor * 0.48);
            }
            continue;
        }

        // 3. Pasture fences & grazing Alpine Spotted Cows on meadows
        if (biome.theme === 'MEADOW' && gridIndex % 24 === 0 && roll < 0.58) {
            const fence = atlas.getPastureFence();
            const alpha = getSceneryAlphaAt(wx, fadeZones, 18);
            withFade(alpha, () => {
                ctx.drawImage(fence.canvas, sx - fence.anchorX, groundY - fence.anchorY);
                if (deterministicHash(gridIndex * 19.1) > 0.62) {
                    drawGrazingAlpineCow(ctx, sx + 22, groundY, gridIndex, nowMs);
                }
            });
        }

        // 4. Majestic Trees + Bleached Deadwood Snags / Storm Stumps in gritty stretches!
        const zoneWave = (Math.sin(wx * 0.0004) + 1) * 0.5;
        const routeFactor = getSpatialRouteFactorAt(wx, route);
        const routeTreeMod = -routeFactor * 0.38;
        const effectiveTreeChance = Math.max(0.08, Math.min(0.92, biome.treeDensity * 0.85 + zoneWave * 0.16 + routeTreeMod));
        const propAlpha = getSceneryAlphaAt(wx, fadeZones, 16);

        if (gridIndex % 12 === 0 && roll < effectiveTreeChance && !isInsideSceneryClearing(wx, clearingZones, 22)) {
            const deadRoll = deterministicHash(gridIndex * 41.3 + levelSeed);
            withFade(propAlpha, () => {
                if (biome.theme !== 'CITY' && grit > 0.54 && deadRoll > 0.72) {
                    // Storm-snapped stump, mossy fallen log, or bleached deadwood snag!
                    const dead = atlas.getDeadwoodOrStump(gridIndex);
                    ctx.drawImage(dead.canvas, sx - dead.anchorX, groundY - dead.anchorY);
                } else {
                    const speciesRoll = deterministicHash(gridIndex * 11.3);
                    let spr;
                    if (speciesRoll < 0.38 || routeFactor < -0.3 || biome.theme === 'CITY' || biome.theme === 'MEADOW') {
                        spr = atlas.getDeciduousTree(gridIndex);
                    } else if (speciesRoll < 0.60) {
                        spr = atlas.getBirchTree(gridIndex);
                    } else {
                        spr = atlas.getConifer(gridIndex, biome.hasSnowCaps);
                    }
                    ctx.drawImage(spr.canvas, sx - spr.anchorX, groundY - spr.anchorY);

                    // Authentic Hiking Detail: Painted Red-White-Red trail blaze on occasional tree trunks!
                    if (gridIndex % 48 === 0 && biome.theme !== 'CITY') {
                        ctx.fillStyle = '#d93829';
                        ctx.fillRect(sx - 6, groundY - 36, 12, 3);
                        ctx.fillStyle = '#f5f7f8';
                        ctx.fillRect(sx - 6, groundY - 33, 12, 3);
                        ctx.fillStyle = '#d93829';
                        ctx.fillRect(sx - 6, groundY - 30, 12, 3);
                    }
                }
            });
        } else if (biome.theme === 'ALPINE' && gridIndex % 12 === 0 && (roll > 0.58 || routeFactor > 0.3)) {
            const rock = atlas.getAlpineRockOrCairn(gridIndex, biome.hasSnowCaps);
            withFade(propAlpha, () => ctx.drawImage(rock.canvas, sx - rock.anchorX, groundY - rock.anchorY));
        }

        // 5. Wild Overgrown Weed / Nettle / Bramble Thickets along gritty overgrown stretches!
        if (gridIndex % 18 === 6 && grit > 0.48 && deterministicHash(gridIndex * 53.7) > (biome.theme === 'CITY' ? 0.72 : 0.42)) {
            const thicket = atlas.getOvergrownThicket(gridIndex);
            withFade(propAlpha, () => ctx.drawImage(thicket.canvas, sx - thicket.anchorX, groundY - thicket.anchorY));
        }

        // 6. Authentic European Thru-Hiking Storytelling Props (skipped inside landmark clearings; no fake non-interactive benches!)
        if (isInsideSceneryClearing(wx, clearingZones, 42)) continue;
        const storySlot = gridIndex % 96;
        if (storySlot === 18 && (biome.theme === 'FOREST' || biome.theme === 'MEADOW') && roll > 0.48) {
            const pile = atlas.getTimberLogPile();
            withFade(propAlpha, () => ctx.drawImage(pile.canvas, sx - pile.anchorX, groundY - pile.anchorY));
        } else if (storySlot === 42 && (biome.theme === 'FOREST' || biome.theme === 'MEADOW') && roll > 0.55) {
            const stand = atlas.getHuntingStand();
            withFade(propAlpha, () => ctx.drawImage(stand.canvas, sx - stand.anchorX, groundY - stand.anchorY));
        } else if (storySlot === 66 && (biome.theme === 'VILLAGE' || biome.theme === 'MEADOW' || biome.theme === 'FOREST') && roll > 0.52) {
            const shrine = atlas.getWaysideShrine();
            withFade(propAlpha, () => ctx.drawImage(shrine.canvas, sx - shrine.anchorX, groundY - shrine.anchorY));
            if (isLit && lighting) {
                lighting.queueLight(sx, groundY - 64, 34, '255, 210, 112', nightFactor * 0.42);
            }
        } else if (storySlot === 78 && (biome.theme === 'FOREST' || biome.theme === 'MEADOW') && roll > 0.72) {
            withFade(propAlpha, () => drawFairyMushroomCluster(ctx, sx, groundY, nowMs));
        }
    }
}

export const GROUND_COLUMN_WIDTH = 6;

/**
 * Computes the world-locked starting X coordinate for ground columns so columns NEVER
 * shift phase when the camera scrolls across fractional or non-divisible world offsets.
 */
export function getAlignedGroundStartX(startWorldX: number, colW = GROUND_COLUMN_WIDTH): number {
    return Math.floor((startWorldX - colW) / colW) * colW;
}

/**
 * Renders the crisp foreground footpath ribbon, worn/muddy grit micro-variations,
 * overhanging wild weeds & wildflowers, and layered geological subsoil strata.
 */
export function drawGroundProfile(
    ctx: CanvasRenderingContext2D,
    startWorldX: number,
    endWorldX: number,
    camX: number,
    height: number,
    rawBaseHeight: number,
    biome: BiomeConfig,
    route: RouteOverrideState,
    groundYGrid: number,
    levelSeed = 1
): void {
    const colW = GROUND_COLUMN_WIDTH;
    const swayTick = Math.sin(Date.now() / 520) > 0.25 ? 2 : 0;
    const firstColWx = getAlignedGroundStartX(startWorldX, colW);

    for (let wx = firstColWx; wx <= endWorldX + colW; wx += colW) {
        const sx = wx - camX;
        const y = samplePixelHeightAt(wx, rawBaseHeight, biome, groundYGrid, route);
        const slope = sampleSlopeAt(wx, rawBaseHeight, biome, route);
        const colIndex = Math.floor(wx / colW);
        const colHash = deterministicHash(colIndex);
        const grit = getTrailGritFactor(wx, levelSeed);

        // Deep bedrock base
        ctx.fillStyle = biome.deepGroundCol;
        ctx.fillRect(sx, y, colW, height - y);

        // Rich topsoil crust
        const crustDepth = 26 + Math.floor(colHash * 22);
        ctx.fillStyle = biome.crustCol;
        ctx.fillRect(sx, y + 10, colW, crustDepth);

        // Secondary geological stratum
        const subDepth = 36 + Math.floor(deterministicHash(colIndex * 3.1) * 28);
        ctx.fillStyle = biome.theme === 'CITY' ? '#171c22' : '#132018';
        ctx.fillRect(sx, y + 10 + crustDepth, colW, subDepth);

        // Embedded pebbles & roots inside the soil cut
        if (colHash > 0.72) {
            ctx.fillStyle = biome.rockCol;
            const rockY = y + 16 + Math.floor(colHash * 38);
            ctx.fillRect(sx, rockY, 8, 6);
            ctx.fillStyle = 'rgba(255,255,255,0.10)';
            ctx.fillRect(sx, rockY, 4, 2);
        }

        const urbanZone = Math.sin(wx * 0.0012);
        const isCobble =
            biome.theme === 'CITY'
                ? urbanZone > -0.35
                : (biome.theme === 'VILLAGE' && urbanZone > 0.25);

        if (isCobble) {
            // European cobblestones: cleaner grey stone in town centers, darker worn stained tarmac/cobble in gritty pockets!
            const alt = (colIndex % 2 === 0);
            const dirtyRoad = grit > 0.52;
            ctx.fillStyle = dirtyRoad
                ? (alt ? '#5b6166' : '#484d52')
                : (alt ? '#7b858f' : '#636d78');
            ctx.fillRect(sx, y, colW, 7);
            ctx.fillStyle = dirtyRoad
                ? (alt ? '#6c7278' : '#555b61')
                : (alt ? '#96a1ab' : '#78838f');
            ctx.fillRect(sx, y, colW - 1, 2);
            ctx.fillStyle = '#2d3338';
            ctx.fillRect(sx, y + 7, colW, 4);
        } else {
            // Active dirt/gravel footpath: bright golden gravel in dry scenic sections, darker damp muddy loam in gritty stretches!
            const baseTrack = getSlopeSurfaceColor(slope, colHash, biome.hasSnowPatches);
            const isSnowTrack = biome.hasSnowPatches && colHash > 0.62;
            const isMuddy = grit > 0.56;
            const pathTop = isSnowTrack
                ? '#dceef5'
                : (isMuddy
                    ? (colHash > 0.52 ? '#735f47' : '#5e4d39')
                    : (colHash > 0.55 ? '#9e8867' : '#8a7456'));
            const pathShade = isSnowTrack ? '#9fbcc9' : (isMuddy ? '#423526' : '#63513b');

            // Top footpath walking surface
            ctx.fillStyle = pathTop;
            ctx.fillRect(sx, y, colW, 5);
            if (colHash > 0.76) {
                ctx.fillStyle = isMuddy ? '#857054' : '#b8a280';
                ctx.fillRect(sx + 1, y + 1, 3, 2);
            }
            ctx.fillStyle = pathShade;
            ctx.fillRect(sx, y + 5, colW, 3);

            // Lush mossy grass lip directly below footpath rim
            ctx.fillStyle = baseTrack;
            ctx.fillRect(sx, y + 8, colW, 5);
            ctx.fillStyle = '#244029';
            ctx.fillRect(sx, y + 13, colW, 3);

            // Uneven grass tufts, tall wild weeds in overgrown stretches & wildflowers in clearings
            const grassThreshold = isMuddy ? 0.22 : (biome.theme === 'MEADOW' ? 0.28 : 0.46);
            if (colHash > grassThreshold) {
                const grassH = (isMuddy && colHash > 0.68) ? 11 : (colHash > 0.78 ? 8 : 5);
                ctx.fillStyle = isMuddy
                    ? (colHash > 0.65 ? '#5c7338' : '#334d2c')
                    : (colHash > 0.70 ? '#6ca356' : '#437544');
                ctx.fillRect(sx + 1, y - grassH, 3, grassH);
                if (grassH >= 8) {
                    ctx.fillRect(sx + 1 + swayTick, y - grassH - 2, 2, 3);
                }

                // Wildflowers thrive in sunny meadows/glades; rare in muddy overgrown stretches
                const flowerThreshold = isMuddy ? 0.94 : (biome.theme === 'MEADOW' ? 0.66 : 0.88);
                if (colHash > flowerThreshold) {
                    const flowerColors = ['#ffd166', '#e85d56', '#72c2f5', '#f7f0db', '#ff94ad'];
                    ctx.fillStyle = flowerColors[colIndex % flowerColors.length];
                    ctx.fillRect(sx + swayTick, y - grassH - 3, 4, 3);
                    ctx.fillStyle = '#fff9d6';
                    ctx.fillRect(sx + 1 + swayTick, y - grassH - 2, 2, 1);
                }
            }
        }
    }
}

function drawGrazingAlpineCow(
    ctx: CanvasRenderingContext2D,
    sx: number,
    y: number,
    seed: number,
    nowMs: number
): void {
    const U = 3;
    const isBrown = seed % 2 === 0;
    const isGrazing = Math.sin(nowMs / 1300 + seed) > -0.1;
    const headDrop = isGrazing ? 3 * U : 0;

    ctx.fillStyle = 'rgba(7, 13, 10, 0.34)';
    ctx.fillRect(sx - 7 * U, y - U, 15 * U, 2 * U);

    ctx.fillStyle = '#181412';
    ctx.fillRect(sx - 5 * U, y - 4 * U, 2 * U, 4 * U);
    ctx.fillRect(sx - 2 * U, y - 4 * U, 2 * U, 4 * U);
    ctx.fillRect(sx + 3 * U, y - 4 * U, 2 * U, 4 * U);
    ctx.fillRect(sx + 5 * U, y - 4 * U, 2 * U, 4 * U);

    ctx.fillStyle = '#181412';
    ctx.fillRect(sx - 7 * U, y - 10 * U, 14 * U, 7 * U);
    ctx.fillStyle = isBrown ? '#a86b3e' : '#ebe8e1';
    ctx.fillRect(sx - 6 * U, y - 9 * U, 12 * U, 5 * U);
    ctx.fillStyle = isBrown ? '#f2ece1' : '#262321';
    ctx.fillRect(sx - 3 * U, y - 9 * U, 4 * U, 3 * U);
    ctx.fillRect(sx + 2 * U, y - 7 * U, 3 * U, 2 * U);

    const flick = Math.floor(nowMs / 500 + seed) % 3 === 0 ? -U : 0;
    ctx.fillStyle = '#262321';
    ctx.fillRect(sx - 8 * U, y - 8 * U + flick, U, 4 * U);

    const hx = sx + 6 * U;
    const hy = y - 10 * U + headDrop;
    ctx.fillStyle = '#181412';
    ctx.fillRect(hx - U, hy - U, 6 * U, 5 * U);
    ctx.fillStyle = isBrown ? '#965c32' : '#ebe8e1';
    ctx.fillRect(hx, hy, 4 * U, 3 * U);
    ctx.fillStyle = '#d99a9a';
    ctx.fillRect(hx + 3 * U, hy + U, 2 * U, 2 * U);
    ctx.fillStyle = '#e0d6c3';
    ctx.fillRect(hx, hy - 2 * U, U, U);
    ctx.fillRect(hx + 2 * U, hy - 2 * U, U, U);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(hx - U, hy + 4 * U, 2 * U, 2 * U);
}

function drawFairyMushroomCluster(ctx: CanvasRenderingContext2D, sx: number, y: number, nowMs: number): void {
    const U = 3;
    const spots = [
        { dx: -4, h: 4, cap: 2 },
        { dx: 1, h: 6, cap: 3 },
        { dx: 6, h: 3, cap: 2 }
    ];
    for (const m of spots) {
        const mx = sx + m.dx * U;
        ctx.fillStyle = '#ebe3d3';
        ctx.fillRect(mx, y - m.h * U, U, m.h * U);
        drawPixelEllipse(ctx, mx, y - m.h * U, m.cap, 1, U, '#d93829');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(mx - U, y - m.h * U - 1, 2, 2);
        ctx.fillRect(mx + U, y - m.h * U, 2, 2);
    }
    const bob = Math.round(Math.sin(nowMs / 420) * 4);
    ctx.fillStyle = '#fff199';
    ctx.fillRect(sx + U, y - 9 * U + bob, 3, 3);
}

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

/**
 * Renders pre-baked high-fidelity 16-bit midground scenery (towering trees, timber village houses,
 * multi-story old-town buildings, alpine rocks/cairns, fences) + authentic outdoor gimmicks
 * (grazing Alpine cows, red-white-red trail blazes, wooden trailside benches, fairy mushroom rings)
 * and the crisp 4px foreground footpath & geological ground cross-section.
 */
export function drawSceneryProps(
    ctx: CanvasRenderingContext2D,
    startWorldX: number,
    endWorldX: number,
    offset: number,
    rawBaseHeight: number,
    biome: BiomeConfig,
    route: RouteOverrideState,
    pixelSize: number,
    nightFactor: number,
    atlas: SpriteAtlasCache,
    particles?: ParticleSystem,
    lighting?: LightingPostFx,
    windStrength = 0.3
): void {
    const P = pixelSize;
    const isLit = nightFactor > 0.14;
    const nowMs = Date.now();

    for (let wx = startWorldX - 240; wx <= endWorldX + 240; wx += P) {
        const gridIndex = Math.floor(wx / P);
        if (gridIndex % 6 !== 0) continue;

        const roll = deterministicHash(gridIndex);
        const sx = Math.floor(wx - offset);
        const groundY = samplePixelHeightAt(wx, rawBaseHeight, biome, P, route);

        // 1. Multi-story City Townhouses (~250-306px tall)
        if (biome.theme === 'CITY' && gridIndex % 36 === 0 && roll < 0.78) {
            const spr = atlas.getCityBuilding(gridIndex, isLit);
            ctx.drawImage(spr.canvas, sx - spr.anchorX, groundY - spr.anchorY);
            if (isLit && lighting) {
                // Warm wrought-iron streetlamp light pool + café window glow
                lighting.queueLight(sx - 100, groundY - 68, 76, '255, 214, 128', nightFactor * 0.65);
                lighting.queueLight(sx + 10, groundY - 28, 64, '255, 200, 110', nightFactor * 0.42);
            }
            continue;
        }

        // 2. Half-timbered Village Houses (~204px tall) + chimney smoke!
        if (biome.theme === 'VILLAGE' && gridIndex % 36 === 0 && roll < 0.64) {
            const spr = atlas.getVillageHouse(gridIndex, isLit);
            ctx.drawImage(spr.canvas, sx - spr.anchorX, groundY - spr.anchorY);
            if (particles && sx > -40 && sx < 1900) {
                particles.spawnChimneySmoke(wx + 38, groundY - 176, windStrength);
            }
            if (isLit && lighting) {
                lighting.queueLight(sx, groundY - 62, 72, '255, 204, 112', nightFactor * 0.48);
            }
            continue;
        }

        // 3. Pasture fences & Easter Egg: Grazing Alpine Spotted Cows on meadows!
        if (biome.theme === 'MEADOW' && gridIndex % 24 === 0 && roll < 0.58) {
            const fence = atlas.getPastureFence();
            ctx.drawImage(fence.canvas, sx - fence.anchorX, groundY - fence.anchorY);
            if (deterministicHash(gridIndex * 19.1) > 0.62) {
                drawGrazingAlpineCow(ctx, sx + 22, groundY, gridIndex, nowMs);
            }
        }

        // 4. Majestic Trees (~190-290px tall) & Alpine Rocks/Cairns
        const zoneWave = (Math.sin(wx * 0.0004) + 1) * 0.5;
        const routeFactor = getSpatialRouteFactorAt(wx, route);
        const routeTreeMod = -routeFactor * 0.38;
        const effectiveTreeChance = Math.max(0.08, Math.min(0.92, biome.treeDensity * 0.85 + zoneWave * 0.16 + routeTreeMod));

        if (gridIndex % 12 === 0 && roll < effectiveTreeChance) {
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
        } else if (biome.theme === 'ALPINE' && gridIndex % 12 === 0 && (roll > 0.58 || routeFactor > 0.3)) {
            const rock = atlas.getAlpineRockOrCairn(gridIndex, biome.hasSnowCaps);
            ctx.drawImage(rock.canvas, sx - rock.anchorX, groundY - rock.anchorY);
        }

        // 5. Micro Easter Eggs: Cozy wooden trailside bench or Fairy Toadstool Ring
        if (gridIndex % 72 === 18 && biome.theme !== 'ALPINE' && roll > 0.55) {
            drawTrailsideBench(ctx, sx, groundY);
        } else if (gridIndex % 90 === 36 && (biome.theme === 'FOREST' || biome.theme === 'MEADOW') && roll > 0.72) {
            drawFairyMushroomCluster(ctx, sx, groundY, nowMs);
        }
    }
}

/**
 * Renders the crisp 4px foreground footpath ribbon, lush overhanging grass & wildflowers,
 * and layered geological subsoil strata. Uses exact physics ground height so hiker boots sit flush.
 */
export function drawGroundProfile(
    ctx: CanvasRenderingContext2D,
    startWorldX: number,
    endWorldX: number,
    offset: number,
    height: number,
    rawBaseHeight: number,
    biome: BiomeConfig,
    route: RouteOverrideState,
    pixelSize: number
): void {
    const colW = 6;
    const swayTick = Math.sin(Date.now() / 520) > 0.25 ? 2 : 0;

    for (let wx = startWorldX; wx <= endWorldX; wx += colW) {
        const sx = Math.floor(wx - offset);
        const y = samplePixelHeightAt(wx, rawBaseHeight, biome, pixelSize, route);
        const slope = sampleSlopeAt(wx, rawBaseHeight, biome, route);
        const colIndex = Math.floor(wx / colW);
        const colHash = deterministicHash(colIndex);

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
            // Crisp beveled European cobblestones
            const alt = (colIndex % 2 === 0);
            ctx.fillStyle = alt ? '#7b858f' : '#636d78';
            ctx.fillRect(sx, y, colW, 7);
            ctx.fillStyle = alt ? '#96a1ab' : '#78838f';
            ctx.fillRect(sx, y, colW - 1, 2);
            ctx.fillStyle = '#333b42';
            ctx.fillRect(sx, y + 7, colW, 4);
        } else {
            // Distinct sunlit dirt/gravel active footpath ribbon (high-contrast walking plane!)
            const baseTrack = getSlopeSurfaceColor(slope, colHash, biome.hasSnowPatches);
            const isSnowTrack = biome.hasSnowPatches && colHash > 0.62;
            const pathTop = isSnowTrack
                ? '#dceef5'
                : (colHash > 0.55 ? '#9e8867' : '#8a7456');
            const pathShade = isSnowTrack ? '#9fbcc9' : '#63513b';

            // Top footpath walking surface (6px crisp track)
            ctx.fillStyle = pathTop;
            ctx.fillRect(sx, y, colW, 5);
            if (colHash > 0.76) {
                ctx.fillStyle = '#b8a280';
                ctx.fillRect(sx + 1, y + 1, 3, 2);
            }
            ctx.fillStyle = pathShade;
            ctx.fillRect(sx, y + 5, colW, 3);

            // Lush mossy grass lip directly below footpath rim
            ctx.fillStyle = baseTrack;
            ctx.fillRect(sx, y + 8, colW, 5);
            ctx.fillStyle = '#244029';
            ctx.fillRect(sx, y + 13, colW, 3);

            // Background grass tufts & tiny 2-tone wildflowers behind the track edge
            const grassThreshold = biome.theme === 'MEADOW' ? 0.28 : 0.46;
            if (colHash > grassThreshold) {
                const grassH = colHash > 0.78 ? 8 : 5;
                ctx.fillStyle = colHash > 0.70 ? '#6ca356' : '#437544';
                ctx.fillRect(sx + 1, y - grassH, 3, grassH);
                if (grassH >= 8) {
                    ctx.fillRect(sx + 1 + swayTick, y - grassH - 2, 2, 3);
                }

                const flowerThreshold = biome.theme === 'MEADOW' ? 0.66 : 0.88;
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

    // Ground shadow
    ctx.fillStyle = 'rgba(7, 13, 10, 0.34)';
    ctx.fillRect(sx - 7 * U, y - U, 15 * U, 2 * U);

    // Legs
    ctx.fillStyle = '#181412';
    ctx.fillRect(sx - 5 * U, y - 4 * U, 2 * U, 4 * U);
    ctx.fillRect(sx - 2 * U, y - 4 * U, 2 * U, 4 * U);
    ctx.fillRect(sx + 3 * U, y - 4 * U, 2 * U, 4 * U);
    ctx.fillRect(sx + 5 * U, y - 4 * U, 2 * U, 4 * U);

    // Body (white/cream with alpine brown or black spots)
    ctx.fillStyle = '#181412';
    ctx.fillRect(sx - 7 * U, y - 10 * U, 14 * U, 7 * U);
    ctx.fillStyle = isBrown ? '#a86b3e' : '#ebe8e1';
    ctx.fillRect(sx - 6 * U, y - 9 * U, 12 * U, 5 * U);
    // Spots
    ctx.fillStyle = isBrown ? '#f2ece1' : '#262321';
    ctx.fillRect(sx - 3 * U, y - 9 * U, 4 * U, 3 * U);
    ctx.fillRect(sx + 2 * U, y - 7 * U, 3 * U, 2 * U);

    // Tail flick
    const flick = Math.floor(nowMs / 500 + seed) % 3 === 0 ? -U : 0;
    ctx.fillStyle = '#262321';
    ctx.fillRect(sx - 8 * U, y - 8 * U + flick, U, 4 * U);

    // Head + horns + little brass cowbell
    const hx = sx + 6 * U;
    const hy = y - 10 * U + headDrop;
    ctx.fillStyle = '#181412';
    ctx.fillRect(hx - U, hy - U, 6 * U, 5 * U);
    ctx.fillStyle = isBrown ? '#965c32' : '#ebe8e1';
    ctx.fillRect(hx, hy, 4 * U, 3 * U);
    ctx.fillStyle = '#d99a9a'; // Pink snout
    ctx.fillRect(hx + 3 * U, hy + U, 2 * U, 2 * U);
    ctx.fillStyle = '#e0d6c3'; // Horns
    ctx.fillRect(hx, hy - 2 * U, U, U);
    ctx.fillRect(hx + 2 * U, hy - 2 * U, U, U);
    // Brass cowbell under neck
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(hx - U, hy + 4 * U, 2 * U, 2 * U);
}

function drawTrailsideBench(ctx: CanvasRenderingContext2D, sx: number, y: number): void {
    const U = 3;
    ctx.fillStyle = 'rgba(7, 13, 10, 0.32)';
    ctx.fillRect(sx - 10 * U, y - U, 20 * U, 2 * U);
    // Legs
    ctx.fillStyle = '#261811';
    ctx.fillRect(sx - 8 * U, y - 6 * U, 2 * U, 6 * U);
    ctx.fillRect(sx + 6 * U, y - 6 * U, 2 * U, 6 * U);
    // Backrest & seat planks
    ctx.fillStyle = '#6e492e';
    ctx.fillRect(sx - 9 * U, y - 10 * U, 18 * U, 2 * U);
    ctx.fillStyle = '#8c5e3c';
    ctx.fillRect(sx - 10 * U, y - 6 * U, 20 * U, 2 * U);
    ctx.fillStyle = '#a8754e';
    ctx.fillRect(sx - 10 * U, y - 6 * U, 20 * U, 2);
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
    // Tiny floating magic firefly speck above toadstools
    const bob = Math.round(Math.sin(nowMs / 420) * 4);
    ctx.fillStyle = '#fff199';
    ctx.fillRect(sx + U, y - 9 * U + bob, 3, 3);
}

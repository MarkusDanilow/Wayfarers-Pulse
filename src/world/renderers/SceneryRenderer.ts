import type { BiomeConfig } from '../../config/landscapeThemes';
import { deterministicHash } from '../../utils/math';
import {
    getSlopeSurfaceColor,
    getSpatialRouteFactorAt,
    samplePixelHeightAt,
    sampleSlopeAt,
    type RouteOverrideState
} from '../TerrainMath';

/**
 * Renders landscape props (trees, alpine cairns/rocks, pasture fences, timber village houses,
 * multi-story city buildings) and the pixel-art ground crust (grass, flowers, or cobblestones).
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
    nightFactor: number
): void {
    const P = pixelSize;
    for (let wx = startWorldX - 140; wx <= endWorldX + 140; wx += P) {
        const gridIndex = Math.floor(wx / P);
        if (gridIndex % 6 !== 0) continue;

        const roll = deterministicHash(gridIndex);
        const sx = Math.floor(wx - offset);
        const groundY = samplePixelHeightAt(wx, rawBaseHeight, biome, P, route);

        if (biome.theme === 'CITY' && gridIndex % 24 === 0 && roll < 0.72) {
            drawCityBuilding(ctx, sx, groundY, gridIndex, nightFactor);
            continue;
        }
        if (biome.theme === 'VILLAGE' && gridIndex % 24 === 0 && roll < 0.56) {
            drawVillageHouse(ctx, sx, groundY, gridIndex, nightFactor);
            continue;
        }
        if (biome.theme === 'MEADOW' && gridIndex % 18 === 0 && roll < 0.55) {
            drawPastureFence(ctx, sx, groundY);
        }

        const zoneWave = (Math.sin(wx * 0.0004) + 1) * 0.5;
        const routeFactor = getSpatialRouteFactorAt(wx, route);
        const routeTreeMod = -routeFactor * 0.38;
        const effectiveTreeChance = Math.max(0.08, Math.min(0.96, biome.treeDensity + zoneWave * 0.18 + routeTreeMod));

        if (roll < effectiveTreeChance) {
            const speciesRoll = deterministicHash(gridIndex * 11.3);
            if (speciesRoll < 0.38 || routeFactor < -0.3 || biome.theme === 'CITY' || biome.theme === 'MEADOW') {
                drawDeciduousTree(ctx, sx, groundY, gridIndex);
            } else if (speciesRoll < 0.60) {
                drawBirchTree(ctx, sx, groundY, gridIndex);
            } else {
                drawGiantConifer(ctx, sx, groundY, gridIndex, biome.hasSnowCaps);
            }
        } else if (biome.theme === 'ALPINE' && (roll > 0.62 || routeFactor > 0.3)) {
            drawAlpineFeature(ctx, sx, groundY, gridIndex, biome.hasSnowCaps);
        }
    }
}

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
    const P = pixelSize;
    for (let wx = startWorldX; wx <= endWorldX; wx += P) {
        const sx = Math.floor(wx - offset);
        const y = samplePixelHeightAt(wx, rawBaseHeight, biome, P, route);
        const slope = sampleSlopeAt(wx, rawBaseHeight, biome, route);
        const colIndex = Math.floor(wx / P);
        const colHash = deterministicHash(colIndex);

        ctx.fillStyle = biome.deepGroundCol;
        ctx.fillRect(sx, y, P, height - y);

        const crustDepth = (8 + Math.floor(colHash * 10)) * P;
        ctx.fillStyle = biome.crustCol;
        ctx.fillRect(sx, y + P * 2, P, crustDepth);

        const subDepth = (14 + Math.floor(deterministicHash(colIndex * 3) * 12)) * P;
        ctx.fillStyle = biome.theme === 'CITY' ? '#171b20' : '#121f17';
        ctx.fillRect(sx, y + crustDepth, P, subDepth);

        if (colHash > 0.55) {
            ctx.fillStyle = biome.rockCol;
            const rockY = y + (4 + Math.floor(colHash * 11)) * P;
            ctx.fillRect(sx, rockY, P * 2, P * 2);
        }

        const urbanZone = Math.sin(wx * 0.0012);
        const isCobble =
            biome.theme === 'CITY'
                ? urbanZone > -0.35
                : (biome.theme === 'VILLAGE' && urbanZone > 0.25);

        if (isCobble) {
            ctx.fillStyle = (colIndex % 2 === 0) ? '#636c75' : '#4a5259';
            ctx.fillRect(sx, y, P, P * 2);
            ctx.fillStyle = '#333940';
            ctx.fillRect(sx, y + P * 2, P, P * 2);
        } else {
            ctx.fillStyle = getSlopeSurfaceColor(slope, colHash, biome.hasSnowPatches);
            ctx.fillRect(sx, y, P, P * 2);
            ctx.fillStyle = '#3d6642';
            ctx.fillRect(sx, y + P * 2, P, P * 2);

            const grassThreshold = biome.theme === 'MEADOW' ? 0.25 : 0.42;
            if (colHash > grassThreshold) {
                const grassHeight = (colHash > 0.78) ? P * 2 : P;
                ctx.fillStyle = (colHash > 0.7) ? '#6ea15a' : '#497848';
                ctx.fillRect(sx, y - grassHeight, P, grassHeight);

                const flowerThreshold = biome.theme === 'MEADOW' ? 0.62 : 0.88;
                if (colHash > flowerThreshold) {
                    const flowerColors = ['#ffd166', '#e05a47', '#68b5e8', '#f2e8cf', '#ff8fa3'];
                    ctx.fillStyle = flowerColors[colIndex % flowerColors.length];
                    ctx.fillRect(sx, y - grassHeight - P, P, P);
                }
            }
        }
    }
}

function drawDeciduousTree(ctx: CanvasRenderingContext2D, sx: number, y: number, seed: number): void {
    const P = 9;
    const size = 1 + Math.floor(deterministicHash(seed * 2.1) * 2);
    const trunkH = (5 + size * 3) * P;

    ctx.fillStyle = '#2b1e16';
    ctx.fillRect(sx - P, y - trunkH, P * (1 + size), trunkH + P * 2);
    ctx.fillStyle = '#3d2b20';
    ctx.fillRect(sx - P, y - trunkH, P, trunkH);

    const crownY = y - trunkH;
    const r = 4 + size * 2;

    ctx.fillStyle = '#142b1d';
    ctx.fillRect(sx - r * P, crownY - P * 3, (r * 2 + 1) * P, P * 5);
    ctx.fillStyle = '#24472c';
    ctx.fillRect(sx - (r - 1) * P, crownY - P * 7, (r * 2 - 1) * P, P * 6);
    ctx.fillStyle = (seed % 5 === 0) ? '#6e8c42' : '#38663a';
    ctx.fillRect(sx - (r - 2) * P, crownY - P * 9, (r * 2 - 3) * P, P * 4);
}

function drawBirchTree(ctx: CanvasRenderingContext2D, sx: number, y: number, seed: number): void {
    const P = 9;
    const trunkH = (8 + Math.floor(deterministicHash(seed * 4.3) * 4)) * P;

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

function drawGiantConifer(ctx: CanvasRenderingContext2D, sx: number, y: number, seed: number, hasSnowCaps: boolean): void {
    const P = 9;
    const treeType = deterministicHash(seed * 3.1);
    const levels = 6 + Math.floor(treeType * 5);

    ctx.fillStyle = '#241914';
    ctx.fillRect(sx, y - P * 5, P * 2, P * 6);

    for (let i = 0; i < levels; i++) {
        const widthBlocks = Math.max(1, Math.ceil((levels - i) * 0.72));
        const layerY = y - (P * 4) - (i * P * 2);
        const jitter = (deterministicHash(seed + i) > 0.7) ? P : 0;

        ctx.fillStyle = i % 2 === 0 ? '#11241a' : '#1c3829';
        ctx.fillRect(sx - (widthBlocks * P) + jitter, layerY, (widthBlocks * 2 + 2) * P, P * 2);

        if (hasSnowCaps && i >= levels - 2) {
            ctx.fillStyle = '#cde0e6';
            ctx.fillRect(sx - (widthBlocks * P) + jitter, layerY, (widthBlocks * 2) * P, P);
        }
    }
}

function drawPastureFence(ctx: CanvasRenderingContext2D, sx: number, y: number): void {
    const P = 8;
    ctx.fillStyle = '#5c3d28';
    ctx.fillRect(sx - P * 4, y - P * 3, P, P * 3);
    ctx.fillRect(sx + P * 4, y - P * 3, P, P * 3);
    ctx.fillStyle = '#7a5438';
    ctx.fillRect(sx - P * 5, y - P * 2, P * 11, Math.max(3, Math.floor(P * 0.6)));
    ctx.fillRect(sx - P * 5, y - P, P * 11, Math.max(3, Math.floor(P * 0.6)));
}

function drawVillageHouse(ctx: CanvasRenderingContext2D, sx: number, y: number, seed: number, nightFactor: number): void {
    const P = 8;
    const w = P * 12;
    const h = P * 8;
    const x0 = sx - Math.floor(w / 2);

    ctx.fillStyle = '#d9d2c5';
    ctx.fillRect(x0, y - h, w, h);
    ctx.fillStyle = '#4a3222';
    ctx.fillRect(x0, y - h, P, h);
    ctx.fillRect(x0 + w - P, y - h, P, h);
    ctx.fillRect(x0, y - P * 4, w, P);
    ctx.fillRect(x0 + P * 5, y - h, P, P * 4);

    ctx.fillStyle = '#6b442b';
    ctx.fillRect(x0 + P * 2, y - P * 4, P * 2, P * 4);
    ctx.fillStyle = nightFactor > 0.15 ? '#ffd166' : '#3a5766';
    ctx.fillRect(x0 + P * 7, y - P * 7, P * 2, P * 2);
    ctx.fillRect(x0 + P * 2, y - P * 7, P * 2, P * 2);

    const roofCol = seed % 3 === 0 ? '#6e4c36' : (seed % 2 === 0 ? '#7d2f24' : '#4a555e');
    ctx.fillStyle = roofCol;
    ctx.fillRect(x0 - P, y - h - P * 2, w + P * 2, P * 2);
    ctx.fillStyle = seed % 2 === 0 ? '#993a2c' : '#5e402c';
    ctx.fillRect(x0 + P, y - h - P * 4, w - P * 2, P * 2);
    ctx.fillStyle = '#474f57';
    ctx.fillRect(x0 + P * 8, y - h - P * 6, P * 2, P * 3);
}

function drawCityBuilding(ctx: CanvasRenderingContext2D, sx: number, y: number, seed: number, nightFactor: number): void {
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

    ctx.fillStyle = seed % 2 === 0 ? '#b84235' : '#3b7a57';
    ctx.fillRect(x0 + P, y - P * 4, w - P * 2, P);
    ctx.fillStyle = '#1b2024';
    ctx.fillRect(x0 + P * 2, y - P * 3, P * 3, P * 3);

    for (let st = 1; st < stories; st++) {
        const wy = y - st * P * 5 - P * 3;
        for (let wx = x0 + P * 2; wx < x0 + w - P * 3; wx += P * 4) {
            const lit = nightFactor > 0.12 && deterministicHash(seed + st * 7 + wx) > 0.35;
            ctx.fillStyle = lit ? '#ffd166' : '#263642';
            ctx.fillRect(wx, wy, P * 2, P * 2);
        }
    }

    ctx.fillStyle = '#1c2126';
    ctx.fillRect(x0 - P * 2, y - P * 6, 4, P * 6);
    ctx.fillStyle = nightFactor > 0.1 ? '#ffd166' : '#a8bcc4';
    ctx.fillRect(x0 - P * 2 - 2, y - P * 7, P, P);
}

function drawAlpineFeature(ctx: CanvasRenderingContext2D, sx: number, y: number, seed: number, hasSnowCaps: boolean): void {
    const P = 9;
    const type = deterministicHash(seed * 5.7);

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
            if (hasSnowCaps && i === hBlocks - 1) {
                ctx.fillStyle = '#dceef2';
                ctx.fillRect(sx - P, y - (i + 1) * P, P * 2, P);
            }
        }
    }
}

import type { BiomeConfig } from '../../config/landscapeThemes';
import { deterministicHash } from '../../utils/math';
import { samplePixelHeightAt, type RouteOverrideState } from '../TerrainMath';

/**
 * Computes a smooth, organic micro-zone grittiness factor (0..1) along the stage.
 * High grit (> 0.56) produces overgrown forest tracks, muddy puddles, cracked dirty roads,
 * and neglected outskirts; low grit (< 0.42) opens into pristine glades & well-kept village centers.
 */
export function getTrailGritFactor(worldX: number, levelSeed: number): number {
    const waveA = Math.sin(worldX * 0.00048 + levelSeed * 1.7);
    const waveB = Math.cos(worldX * 0.00115 - levelSeed * 0.9);
    return Math.max(0, Math.min(1, (waveA * 0.62 + waveB * 0.38) * 0.5 + 0.5));
}

/**
 * Renders tactile, lived-in surface imperfections right on the hiking track & road shoulder:
 * muddy sky-reflecting puddles (with animated raindrop rings), exposed roots, pavement cracks,
 * weeds bursting through cobblestone joints, roadside bollards & urban grime.
 */
export function drawTrailSurfaceGrit(
    ctx: CanvasRenderingContext2D,
    startWorldX: number,
    endWorldX: number,
    offset: number,
    rawBaseHeight: number,
    biome: BiomeConfig,
    route: RouteOverrideState,
    pixelSize: number,
    levelSeed: number,
    rainIntensity: number
): void {
    const U = 3;
    const step = 48; // Deterministic micro-detail slots every 48 world units
    const firstSlot = Math.floor((startWorldX - step) / step) * step;
    const nowMs = Date.now();
    const rainRipple = Math.floor(nowMs / 170) % 3;

    for (let wx = firstSlot; wx <= endWorldX + step; wx += step) {
        const slotIdx = Math.floor(wx / step);
        const roll = deterministicHash(slotIdx * 17.3 + levelSeed * 3.1);
        const grit = getTrailGritFactor(wx, levelSeed);

        // Fewer imperfections in pristine stretches; rich rugged texture in gritty stretches!
        const effectiveThreshold = Math.max(0.28, 0.78 - grit * 0.44 - rainIntensity * 0.14);
        if (roll < effectiveThreshold) continue;

        const sx = Math.floor(wx - offset);
        const y = samplePixelHeightAt(wx, rawBaseHeight, biome, pixelSize, route);
        const subRoll = deterministicHash(slotIdx * 31.7 + levelSeed);

        const urbanZone = Math.sin(wx * 0.0012);
        const isUrbanRoad =
            biome.theme === 'CITY'
                ? urbanZone > -0.35
                : (biome.theme === 'VILLAGE' && urbanZone > 0.25);

        if (isUrbanRoad) {
            if (subRoll < 0.34) {
                // Dark asphalt crack / dirty pothole puddle with subtle sky sheen
                const pw = (6 + (slotIdx % 5)) * U;
                ctx.fillStyle = '#20262b';
                ctx.fillRect(sx - Math.floor(pw / 2), y + 1, pw, 5);
                if (rainIntensity > 0.1 || grit > 0.62) {
                    ctx.fillStyle = '#4c6e80';
                    ctx.fillRect(sx - Math.floor(pw / 2) + 3, y + 2, pw - 6, 3);
                    if (rainIntensity > 0.15) {
                        ctx.fillStyle = '#a8ddf5';
                        ctx.fillRect(sx - 2 + rainRipple * 3, y + 2, 4, 2);
                    }
                }
            } else if (subRoll < 0.66) {
                // Weeds & dandelions sprouting brazenly right out of cobblestone cracks!
                ctx.fillStyle = '#2f592d';
                ctx.fillRect(sx, y - 4, 3, 6);
                ctx.fillRect(sx + 3, y - 6, 3, 7);
                ctx.fillStyle = '#5d8a42';
                ctx.fillRect(sx - 2, y - 3, 2, 4);
                ctx.fillRect(sx + 5, y - 5, 2, 5);
                if (slotIdx % 3 === 0) {
                    ctx.fillStyle = '#e8c443';
                    ctx.fillRect(sx + 3, y - 7, 3, 2);
                }
            } else if (subRoll < 0.86) {
                // Gritty gutter grime: faded leaf cluster, crumpled paper scrap & stain
                ctx.fillStyle = 'rgba(18, 20, 22, 0.45)';
                ctx.fillRect(sx - 6, y + 2, 16, 4);
                ctx.fillStyle = '#bfb6a4';
                ctx.fillRect(sx + 2, y - 1, 4, 3);
                ctx.fillStyle = '#8c5630';
                ctx.fillRect(sx - 4, y, 3, 2);
            } else if (grit > 0.58) {
                // Slightly crooked weathered red-white street bollard / utility box
                ctx.fillStyle = '#181c20';
                ctx.fillRect(sx - 2, y - 14, 7, 14);
                ctx.fillStyle = '#b8bcc2';
                ctx.fillRect(sx - 1, y - 13, 5, 13);
                ctx.fillStyle = '#c43b31';
                ctx.fillRect(sx - 1, y - 11, 5, 3);
                ctx.fillRect(sx - 1, y - 6, 5, 2);
            }
        } else {
            // Natural trail imperfections (mud puddles, roots, loose gravel, wild nettles/weeds!)
            if (subRoll < 0.34 && (grit > 0.50 || rainIntensity > 0.12)) {
                // Muddy hollow puddle on dirt trail
                const pw = (7 + (slotIdx % 6)) * U;
                ctx.fillStyle = '#3d2e1e';
                ctx.fillRect(sx - Math.floor(pw / 2) - 2, y, pw + 4, 7);
                ctx.fillStyle = '#4e6f80';
                ctx.fillRect(sx - Math.floor(pw / 2) + 2, y + 1, pw - 4, 4);
                ctx.fillStyle = '#8cc2d9';
                ctx.fillRect(sx - Math.floor(pw / 4) + (rainIntensity > 0.1 ? rainRipple * 2 : 0), y + 2, Math.max(4, Math.floor(pw / 3)), 2);
            } else if (subRoll < 0.66) {
                // Gnarled exposed tree root & loose trail stones poking across the footpath
                ctx.fillStyle = '#302218';
                ctx.fillRect(sx - 8, y - 1, 18, 4);
                ctx.fillStyle = '#5c422e';
                ctx.fillRect(sx - 6, y - 2, 12, 3);
                ctx.fillStyle = '#756f66';
                ctx.fillRect(sx + 8, y - 1, 5, 4);
                ctx.fillStyle = '#999288';
                ctx.fillRect(sx + 9, y - 1, 3, 2);
            } else {
                // Wild overgrown weeds, tall dry reeds & stinging nettles leaning onto the path
                ctx.fillStyle = '#264223';
                ctx.fillRect(sx - 4, y - 10, 3, 11);
                ctx.fillRect(sx + 2, y - 13, 3, 14);
                ctx.fillStyle = '#4c7338';
                ctx.fillRect(sx - 1, y - 8, 3, 9);
                ctx.fillRect(sx + 5, y - 11, 3, 11);
                ctx.fillStyle = '#7c8a47';
                ctx.fillRect(sx + 2, y - 14, 3, 3);
            }
        }
    }
}

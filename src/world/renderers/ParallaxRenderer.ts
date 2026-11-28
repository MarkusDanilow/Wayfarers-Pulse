import type { BiomeConfig } from '../../config/landscapeThemes';
import { deterministicHash } from '../../utils/math';

/**
 * Renders the 3 background parallax layers (far mountain/city skyline, mid hills/huts, near meadow)
 * and the dark foreground grass silhouette at the bottom edge of the viewport.
 */
export function drawParallaxLayers(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    offset: number,
    bgOffset: number,
    biome: BiomeConfig,
    pixelSize: number,
    nightFactor: number
): void {
    const P = pixelSize;
    const loweredRefY = Math.floor((height * 0.71) / P) * P;
    const stepBg = P * 2;

    // 1. Far mountain peaks / city skyline
    const farScroll = bgOffset * 0.5;
    const startFarWx = Math.floor(farScroll / stepBg) * stepBg;
    for (let wx = startFarWx - stepBg; wx <= startFarWx + width + stepBg * 2; wx += stepBg) {
        const sx = Math.floor(wx - farScroll);
        if (biome.theme === 'CITY') {
            const blockIdx = Math.floor(wx / (stepBg * 3));
            const bH = 85 + Math.floor(deterministicHash(blockIdx * 9.3) * 190);
            const py = Math.floor((loweredRefY - 170 - bH) / P) * P;
            ctx.fillStyle = blockIdx % 3 === 0 ? '#1b2430' : biome.farPeakCol;
            ctx.fillRect(sx, py, stepBg, height - py);
            if (nightFactor > 0.12 && deterministicHash(blockIdx * 4.1) > 0.45 && (wx % (stepBg * 2) === 0)) {
                ctx.fillStyle = '#ffd166';
                ctx.fillRect(sx + Math.floor(P * 0.5), py + P * 3, P, P);
            }
        } else {
            const mountainScale = biome.hasSnowCaps ? 280 : (biome.theme === 'MEADOW' ? 140 : 190);
            const sharpPeak = Math.pow(Math.abs(Math.sin(wx * 0.00032)), 0.75) * mountainScale;
            const rawY = loweredRefY - 195 - sharpPeak + (Math.sin(wx * 0.0011) * 35);
            const py = Math.floor(rawY / P) * P;

            ctx.fillStyle = biome.farPeakCol;
            ctx.fillRect(sx, py, stepBg, height - py);

            if (biome.hasSnowCaps && sharpPeak > 140) {
                const snowDepth = Math.floor(((sharpPeak - 140) * 0.45) / P) * P;
                ctx.fillStyle = biome.farSnowCol;
                ctx.fillRect(sx, py, stepBg, Math.max(P, snowDepth));
            }
        }
    }

    // 2. Mid hills & distant village/alpine huts
    const midScroll = bgOffset;
    const startMidWx = Math.floor(midScroll / stepBg) * stepBg;
    for (let wx = startMidWx - stepBg; wx <= startMidWx + width + stepBg * 2; wx += stepBg) {
        const sx = Math.floor(wx - midScroll);
        const hillWave = Math.sin(wx * 0.0008) * 75 + Math.cos(wx * 0.0019) * 35;
        const treeTops = (biome.theme === 'MEADOW' || biome.theme === 'CITY')
            ? P
            : ((Math.floor(wx / stepBg) % 2 === 0) ? P * 3 : P);
        const py = Math.floor((loweredRefY - 140 - hillWave - treeTops) / P) * P;

        ctx.fillStyle = biome.midHillCol;
        ctx.fillRect(sx, py, stepBg, height - py);

        const hutSlot = Math.floor(wx / (stepBg * 14));
        if (
            wx % (stepBg * 14) === 0 &&
            (biome.theme === 'VILLAGE' || biome.theme === 'CITY' || deterministicHash(hutSlot * 7.3) > 0.65)
        ) {
            const roofCol = biome.theme === 'CITY' ? '#2c3947' : '#5e2b22';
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

    // 3. Near meadow ridge
    const nearScroll = offset * 0.48;
    const startNearWx = Math.floor(nearScroll / stepBg) * stepBg;
    for (let wx = startNearWx - stepBg * 2; wx <= startNearWx + width + stepBg * 2; wx += stepBg) {
        const sx = Math.floor(wx - nearScroll);
        const meadowWave = Math.sin(wx * 0.0014) * 50 + Math.sin(wx * 0.0031) * 24;
        const py = Math.floor((loweredRefY - 64 - meadowWave) / P) * P;

        ctx.fillStyle = biome.nearMeadowCol;
        ctx.fillRect(sx, py, stepBg, height - py);

        ctx.fillStyle = biome.theme === 'CITY' ? '#49545e' : '#386b48';
        ctx.fillRect(sx, py, stepBg, P * 2);

        const bgTreeSlot = Math.floor(wx / stepBg);
        if (bgTreeSlot % 6 === 0 && deterministicHash(bgTreeSlot) > (biome.theme === 'MEADOW' ? 0.72 : 0.35)) {
            ctx.fillStyle = '#1e3d2b';
            ctx.fillRect(sx, py - P * 6, P * 3, P * 6);
            ctx.fillRect(sx - P, py - P * 4, P * 5, P * 3);
        }
    }
}

export function drawForegroundGrassSilhouette(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    offset: number,
    pixelSize: number
): void {
    const P = pixelSize;
    const fgScroll = offset * 1.35;
    const stepFg = P * 2;
    const startFgWx = Math.floor(fgScroll / stepFg) * stepFg;
    for (let wx = startFgWx - stepFg; wx <= startFgWx + width + stepFg * 2; wx += stepFg) {
        const sx = Math.floor(wx - fgScroll);
        const fgIdx = Math.floor(wx / stepFg);
        const hRoll = deterministicHash(fgIdx * 5.3);
        const bladeH = (2 + Math.floor(hRoll * 4)) * P;
        ctx.fillStyle = '#050806';
        ctx.fillRect(sx, height - bladeH, stepFg, bladeH);
    }
}

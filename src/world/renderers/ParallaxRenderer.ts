import type { BiomeConfig } from '../../config/landscapeThemes';
import { LightingPostFx } from '../../rendering/LightingPostFx';
import { blendHex, shadeHex } from '../../rendering/PixelArtPrimitives';
import { deterministicHash } from '../../utils/math';

/**
 * High-fidelity 3-plane parallax backdrop with true atmospheric perspective:
 * each background plane blends progressively toward the sky horizon color and is separated
 * by subtle depth-haze mist veils so the active trail & characters stand out effortlessly.
 */
export function drawParallaxLayers(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    offset: number,
    bgOffset: number,
    biome: BiomeConfig,
    _pixelSize: number,
    nightFactor: number,
    sunElevation = 0.5,
    rainIntensity = 0
): void {
    const P = 3;
    const stepBg = P * 2; // 6px crisp horizon stepping
    const loweredRefY = Math.floor((height * 0.71) / P) * P;
    const horizonHex = LightingPostFx.getHorizonHazeColor(sunElevation, rainIntensity);

    // -------------------------------------------------------------------------
    // LAYER 1: Far Mountain Peaks / European City Skyline (heavy atmospheric perspective)
    // -------------------------------------------------------------------------
    const farPeakFill = blendHex(biome.farPeakCol, horizonHex, 0.46);
    const farPeakLit = blendHex(shadeHex(biome.farPeakCol, 0.12), horizonHex, 0.38);
    const farSnowFill = blendHex(biome.farSnowCol, horizonHex, 0.25);

    const farScroll = bgOffset * 0.45;
    const startFarWx = Math.floor(farScroll / stepBg) * stepBg;
    let prevFarY = loweredRefY - 220;

    for (let wx = startFarWx - stepBg; wx <= startFarWx + width + stepBg * 2; wx += stepBg) {
        const sx = Math.floor(wx - farScroll);
        if (biome.theme === 'CITY') {
            const blockIdx = Math.floor(wx / (stepBg * 4));
            const bH = 90 + Math.floor(deterministicHash(blockIdx * 9.3) * 185);
            const py = Math.floor((loweredRefY - 165 - bH) / P) * P;
            const isChurchSpire = blockIdx % 11 === 0 && (wx % (stepBg * 4) === stepBg * 2);

            ctx.fillStyle = blockIdx % 3 === 0 ? shadeHex(farPeakFill, -0.06) : farPeakFill;
            ctx.fillRect(sx, py, stepBg, height - py);

            // Distant European gothic spire / clocktower silhouette
            if (isChurchSpire) {
                ctx.fillStyle = shadeHex(farPeakFill, -0.08);
                ctx.fillRect(sx, py - 54, stepBg, 54);
                ctx.fillRect(sx + 1, py - 72, P, 18);
                if (nightFactor > 0.15) {
                    ctx.fillStyle = '#ffd97d';
                    ctx.fillRect(sx + 1, py - 34, P, P);
                }
            } else if (nightFactor > 0.12 && deterministicHash(blockIdx * 4.1) > 0.42 && (wx % (stepBg * 2) === 0)) {
                ctx.fillStyle = '#ffd166';
                ctx.fillRect(sx + 1, py + P * 4, P, P);
                ctx.fillRect(sx + 1, py + P * 8, P, P);
            }
        } else {
            const mountainScale = biome.hasSnowCaps ? 290 : (biome.theme === 'MEADOW' ? 145 : 195);
            const sharpPeak = Math.pow(Math.abs(Math.sin(wx * 0.00032)), 0.72) * mountainScale;
            const cragDetail = Math.sin(wx * 0.0011) * 32 + Math.cos(wx * 0.0029) * 10;
            const rawY = loweredRefY - 195 - sharpPeak + cragDetail;
            const py = Math.floor(rawY / P) * P;

            // Sunlit left ridge face vs shaded right face
            const isSunlitFace = py <= prevFarY;
            ctx.fillStyle = isSunlitFace ? farPeakLit : farPeakFill;
            ctx.fillRect(sx, py, stepBg, height - py);

            if (biome.hasSnowCaps && sharpPeak > 132) {
                const snowDepth = Math.floor(((sharpPeak - 132) * 0.48) / P) * P;
                ctx.fillStyle = isSunlitFace ? farSnowFill : blendHex(farSnowFill, farPeakFill, 0.35);
                ctx.fillRect(sx, py, stepBg, Math.max(P * 2, snowDepth));
            }
            prevFarY = py;
        }
    }

    // Mist separator between Layer 1 and Layer 2
    LightingPostFx.drawDepthHazeVeil(ctx, width, height, horizonHex, 0.34, 0.22, 0.78);

    // -------------------------------------------------------------------------
    // LAYER 2: Mid Forested Hills & Tiny Distant Villages (medium atmospheric haze)
    // -------------------------------------------------------------------------
    const midHillFill = blendHex(biome.midHillCol, horizonHex, 0.28);
    const midHillCrest = blendHex(shadeHex(biome.midHillCol, 0.08), horizonHex, 0.22);

    const midScroll = bgOffset;
    const startMidWx = Math.floor(midScroll / stepBg) * stepBg;
    for (let wx = startMidWx - stepBg; wx <= startMidWx + width + stepBg * 2; wx += stepBg) {
        const sx = Math.floor(wx - midScroll);
        const hillWave = Math.sin(wx * 0.0008) * 72 + Math.cos(wx * 0.0019) * 34;
        const pineJagged = (biome.theme === 'MEADOW' || biome.theme === 'CITY')
            ? 0
            : Math.floor(deterministicHash(Math.floor(wx / stepBg) * 3.7) * 4) * P;
        const py = Math.floor((loweredRefY - 138 - hillWave - pineJagged) / P) * P;

        ctx.fillStyle = midHillFill;
        ctx.fillRect(sx, py, stepBg, height - py);
        ctx.fillStyle = midHillCrest;
        ctx.fillRect(sx, py, stepBg, P * 2);

        // Distant valley village cottages, hilltop castles & spinning European wind turbines!
        const hutSlot = Math.floor(wx / (stepBg * 22));
        if (wx % (stepBg * 22) === 0) {
            if (biome.theme !== 'CITY' && hutSlot % 11 === 3) {
                // Distant medieval hilltop castle ruin silhouette perched on ridge crest!
                const castleCol = blendHex('#28333b', horizonHex, 0.34);
                ctx.fillStyle = castleCol;
                ctx.fillRect(sx - 4 * P, py - 9 * P, 10 * P, 9 * P);
                ctx.fillRect(sx - P, py - 16 * P, 5 * P, 7 * P);
                ctx.fillRect(sx - P, py - 18 * P, P, 2 * P);
                ctx.fillRect(sx + P, py - 18 * P, P, 2 * P);
                ctx.fillRect(sx + 3 * P, py - 18 * P, P, 2 * P);
            } else if ((biome.theme === 'MEADOW' || biome.theme === 'VILLAGE' || biome.theme === 'CITY') && hutSlot % 9 === 5) {
                // Distant white European Wind Turbine (Windrad) slowly rotating on hill ridge!
                const mastCol = blendHex('#cfdbe0', horizonHex, 0.36);
                const hubX = sx + P;
                const hubY = py - 22 * P;
                ctx.fillStyle = mastCol;
                ctx.fillRect(hubX, hubY, P, 22 * P);
                const rot = (Date.now() / 1100) + hutSlot;
                for (let b = 0; b < 3; b++) {
                    const a = rot + (b * Math.PI * 2) / 3;
                    for (let r = 2; r <= 9; r += 2) {
                        const bx = Math.round(hubX + Math.cos(a) * r * P);
                        const by = Math.round(hubY + Math.sin(a) * r * P);
                        ctx.fillRect(bx, by, P, P);
                    }
                }
                // Subtle blinking red aviation warning light at dusk/night
                if (nightFactor > 0.12 && Math.floor(Date.now() / 650 + hutSlot) % 2 === 0) {
                    ctx.fillStyle = '#ff4d4d';
                    ctx.fillRect(hubX, hubY - P, P, P);
                }
            } else if (biome.theme === 'VILLAGE' || biome.theme === 'CITY' || deterministicHash(hutSlot * 7.3) > 0.62) {
                const roofCol = blendHex(biome.theme === 'CITY' ? '#364654' : '#73382c', horizonHex, 0.30);
                const wallCol = blendHex('#263238', horizonHex, 0.25);
                ctx.fillStyle = wallCol;
                ctx.fillRect(sx, py - P * 4, P * 6, P * 4);
                ctx.fillStyle = roofCol;
                ctx.fillRect(sx - P, py - P * 5, P * 8, P);
                ctx.fillRect(sx + P, py - P * 6, P * 4, P);
                if (nightFactor > 0.14) {
                    ctx.fillStyle = '#ffd97d';
                    ctx.fillRect(sx + P, py - P * 3, P, P);
                    ctx.fillRect(sx + P * 4, py - P * 3, P, P);
                }
            }
        }
    }

    // Mist separator between Layer 2 and Layer 3
    LightingPostFx.drawDepthHazeVeil(ctx, width, height, horizonHex, 0.24, 0.36, 0.82);

    // -------------------------------------------------------------------------
    // LAYER 3: Near Meadow Foothills & Distant Silhouetted Pines
    // -------------------------------------------------------------------------
    const nearFill = blendHex(biome.nearMeadowCol, horizonHex, 0.16);
    const nearCrest = blendHex(biome.theme === 'CITY' ? '#515e69' : '#3d704a', horizonHex, 0.14);
    const nearPineCol = blendHex('#1b3626', horizonHex, 0.18);

    const nearScroll = offset * 0.44;
    const startNearWx = Math.floor(nearScroll / stepBg) * stepBg;
    for (let wx = startNearWx - stepBg * 2; wx <= startNearWx + width + stepBg * 2; wx += stepBg) {
        const sx = Math.floor(wx - nearScroll);
        const meadowWave = Math.sin(wx * 0.0014) * 48 + Math.sin(wx * 0.0031) * 22;
        const py = Math.floor((loweredRefY - 66 - meadowWave) / P) * P;

        ctx.fillStyle = nearFill;
        ctx.fillRect(sx, py, stepBg, height - py);
        ctx.fillStyle = nearCrest;
        ctx.fillRect(sx, py, stepBg, P * 2);

        const bgTreeSlot = Math.floor(wx / stepBg);
        if (bgTreeSlot % 9 === 0 && deterministicHash(bgTreeSlot * 2.1) > (biome.theme === 'MEADOW' ? 0.72 : 0.38)) {
            ctx.fillStyle = nearPineCol;
            ctx.fillRect(sx + P, py - P * 9, P * 2, P * 9);
            ctx.fillRect(sx, py - P * 7, P * 4, P * 5);
            ctx.fillRect(sx - P, py - P * 4, P * 6, P * 3);
        }
    }

    // Soft atmospheric separator right behind midground trees/houses so the trail plane pops!
    LightingPostFx.drawDepthHazeVeil(
        ctx,
        width,
        height,
        horizonHex,
        nightFactor > 0.4 ? 0.14 : 0.22,
        0.46,
        0.86
    );
}

/**
 * Crisp 16-bit foreground grass blades & nodding ferns gliding along the lower viewport edge.
 */
export function drawForegroundGrassSilhouette(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    offset: number,
    _pixelSize: number
): void {
    const P = 3;
    const fgScroll = offset * 1.38;
    const stepFg = P * 2;
    const startFgWx = Math.floor(fgScroll / stepFg) * stepFg;
    const sway = Math.round(Math.sin(Date.now() / 650));

    for (let wx = startFgWx - stepFg; wx <= startFgWx + width + stepFg * 2; wx += stepFg) {
        const sx = Math.floor(wx - fgScroll);
        const fgIdx = Math.floor(wx / stepFg);
        const hRoll = deterministicHash(fgIdx * 5.3);
        const bladeH = (3 + Math.floor(hRoll * 5)) * P;

        ctx.fillStyle = '#070d0a';
        ctx.fillRect(sx, height - bladeH, stepFg, bladeH);

        // Tall individual tapered grass blade tip
        if (hRoll > 0.62) {
            ctx.fillStyle = '#0c1711';
            ctx.fillRect(sx + sway * P, height - bladeH - P * 2, P, P * 2);
        }
        // Occasional silhouetted woodland fern frond
        if (fgIdx % 19 === 0 && hRoll > 0.4) {
            ctx.fillStyle = '#09120d';
            ctx.fillRect(sx, height - bladeH - P * 4, P, P * 4);
            ctx.fillRect(sx - P, height - bladeH - P * 3, P * 3, P);
            ctx.fillRect(sx - P * 2, height - bladeH - P * 2, P * 5, P);
        }
    }
}

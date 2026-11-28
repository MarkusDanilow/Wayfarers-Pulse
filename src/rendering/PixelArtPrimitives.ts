import { clamp, lerpHex } from '../utils/math';

/**
 * Low-level 16-bit pixel-art drawing utilities operating on an integer pixel grid (typically P = 3).
 * Provides hue-shifted shading, Bayer dithering, organic foliage clusters, gabled roofs, and soft pixel glows.
 */
export function shadeHex(hex: string, amount: number): string {
    const clean = hex.replace('#', '');
    const num = parseInt(clean, 16);
    const r = clamp(Math.round(((num >> 16) & 255) + amount * 255), 0, 255);
    const g = clamp(Math.round(((num >> 8) & 255) + amount * 255), 0, 255);
    const b = clamp(Math.round((num & 255) + amount * 255), 0, 255);
    const toHex = (v: number) => v.toString(16).padStart(2, '0');
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function blendHex(baseHex: string, targetHex: string, ratio: number): string {
    return lerpHex(baseHex, targetHex, clamp(ratio, 0, 1));
}

export function snap(v: number, P: number): number {
    return Math.floor(v / P) * P;
}

/**
 * Draws a filled pixel-art rectangle with a crisp 1-pixel-unit dark outline around its perimeter.
 */
export function fillOutlinedPixelRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    fill: string,
    outline: string,
    P: number
): void {
    ctx.fillStyle = outline;
    ctx.fillRect(x - P, y, w + P * 2, h);
    ctx.fillRect(x, y - P, w, h + P * 2);
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
}

/**
 * Draws an organic pixel-art ellipse / foliage puff quantized to unit size P.
 */
export function drawPixelEllipse(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    rxUnits: number,
    ryUnits: number,
    P: number,
    color: string
): void {
    ctx.fillStyle = color;
    for (let dy = -ryUnits; dy <= ryUnits; dy++) {
        const normY = dy / Math.max(0.5, ryUnits + 0.25);
        if (Math.abs(normY) >= 1) continue;
        const spanX = Math.floor(rxUnits * Math.sqrt(1 - normY * normY));
        if (spanX >= 0) {
            ctx.fillRect(cx - spanX * P, cy + dy * P, (spanX * 2 + 1) * P, P);
        }
    }
}

/**
 * Draws a rich 3-tone foliage canopy puff (deep underside shadow, rich midtone, sunlit top-left rim).
 */
export function drawShadedFoliagePuff(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    rxUnits: number,
    ryUnits: number,
    P: number,
    shadowCol: string,
    midCol: string,
    lightCol: string,
    outlineCol?: string
): void {
    if (outlineCol) {
        drawPixelEllipse(ctx, cx, cy, rxUnits + 1, ryUnits + 1, P, outlineCol);
    }
    drawPixelEllipse(ctx, cx, cy, rxUnits, ryUnits, P, shadowCol);
    drawPixelEllipse(ctx, cx - P, cy - P, Math.max(1, rxUnits - 1), Math.max(1, ryUnits - 1), P, midCol);
    if (rxUnits >= 3 && ryUnits >= 2) {
        drawPixelEllipse(
            ctx,
            cx - P * 2,
            cy - Math.max(1, Math.floor(ryUnits * 0.45)) * P,
            Math.max(1, Math.floor(rxUnits * 0.55)),
            Math.max(1, Math.floor(ryUnits * 0.45)),
            P,
            lightCol
        );
    }
}

const ditherPatternCache = new Map<string, CanvasPattern | null>();

/**
 * Draws a stepped Bayer-style dither transition strip between two colors using a cached CanvasPattern
 * (1 single fillRect instead of hundreds of per-pixel rects, preserving 60 FPS even on software canvases).
 */
export function drawPixelDitherStrip(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    color: string,
    P: number,
    density: 1 | 2 = 1
): void {
    const key = `${color}_${P}_${density}`;
    let pattern = ditherPatternCache.get(key);
    if (pattern === undefined) {
        if (ditherPatternCache.size > 160) ditherPatternCache.clear();
        const tileW = density === 1 ? P * 2 : P * 4;
        const tileH = P * 2;
        const tile = document.createElement('canvas');
        tile.width = tileW;
        tile.height = tileH;
        const tCtx = tile.getContext('2d');
        if (tCtx) {
            tCtx.fillStyle = color;
            tCtx.fillRect(0, 0, P, P);
            if (density === 1) {
                tCtx.fillRect(P, P, P, P);
            }
            pattern = ctx.createPattern(tile, 'repeat');
        } else {
            pattern = null;
        }
        ditherPatternCache.set(key, pattern);
    }
    if (!pattern) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, width, P * 2);
    ctx.restore();
}

/**
 * Draws a pitched pixel-art gable roof with terracotta/slate shingle shading and overhang eaves.
 */
export function drawGabledPixelRoof(
    ctx: CanvasRenderingContext2D,
    xLeft: number,
    yBase: number,
    widthUnits: number,
    heightUnits: number,
    P: number,
    baseCol: string,
    lightCol: string,
    shadowCol: string,
    outlineCol = '#141210'
): void {
    for (let row = 0; row < heightUnits; row++) {
        const inset = Math.floor((row / Math.max(1, heightUnits)) * (widthUnits * 0.42));
        const rowW = Math.max(2, widthUnits - inset * 2);
        const rx = xLeft + inset * P;
        const ry = yBase - (row + 1) * P;

        // Subtle dark roof edge
        ctx.fillStyle = outlineCol;
        ctx.fillRect(rx - P, ry, (rowW + 2) * P, P);

        // Main shingle row
        ctx.fillStyle = row % 2 === 0 ? baseCol : shadowCol;
        ctx.fillRect(rx, ry, rowW * P, P);

        // Sunlit left slope highlight + alternating shingle texture
        const sunlitW = Math.max(1, Math.floor(rowW * 0.48));
        ctx.fillStyle = row % 2 === 0 ? lightCol : baseCol;
        ctx.fillRect(rx, ry, sunlitW * P, P);
    }

    // Ridge beam cap
    const topInset = Math.floor(((heightUnits - 1) / Math.max(1, heightUnits)) * (widthUnits * 0.42));
    const ridgeW = Math.max(2, widthUnits - topInset * 2);
    ctx.fillStyle = outlineCol;
    ctx.fillRect(xLeft + topInset * P, yBase - (heightUnits + 1) * P, ridgeW * P, P);
}

/**
 * Draws a silky radial light halo (warm lantern / streetlamp / campfire / window glow).
 */
export function drawPixelGlow(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    rgb: string,
    maxAlpha: number
): void {
    if (maxAlpha <= 0.01) return;
    ctx.save();
    const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, radius);
    grad.addColorStop(0, `rgba(${rgb}, ${(maxAlpha * 0.78).toFixed(3)})`);
    grad.addColorStop(0.45, `rgba(${rgb}, ${(maxAlpha * 0.34).toFixed(3)})`);
    grad.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

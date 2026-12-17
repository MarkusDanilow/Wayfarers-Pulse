import { PIXEL_FONT_5X7 } from '../../rendering/font/glyphBitmaps';
import { deterministicHash } from '../../utils/math';

/**
 * Cached low-level pixel primitives for the Canvas HUD:
 * 5x7 shadowed uppercase bitmap text, mossy wooden nature frames, and beating pixel heart.
 */
export class HudPrimitives {
    public readonly P = 4;
    private readonly boxCache = new Map<string, HTMLCanvasElement>();
    private readonly textCache = new Map<string, HTMLCanvasElement>();

    public drawPixelText(
        ctx: CanvasRenderingContext2D,
        text: string,
        x: number,
        y: number,
        pixelSize: number,
        color: string,
        align: 'left' | 'center' | 'right' = 'left',
        noShadow = false
    ): void {
        const cleanText = text.toUpperCase();
        const pSize = Math.max(1, Math.round(pixelSize));
        const cacheKey = `${cleanText}_${pSize}_${color}_${noShadow ? 'ns' : 'sh'}`;

        let cachedCanvas = this.textCache.get(cacheKey);
        if (!cachedCanvas) {
            if (this.textCache.size > 350) this.textCache.clear();

            const charWidth = 5;
            const charHeight = 7;
            const spacing = 1;
            const totalCols = cleanText.length * (charWidth + spacing) - spacing;

            cachedCanvas = document.createElement('canvas');
            cachedCanvas.width = Math.max(1, (totalCols + (noShadow ? 0 : 2)) * pSize);
            cachedCanvas.height = (charHeight + (noShadow ? 0 : 2)) * pSize;
            const tCtx = cachedCanvas.getContext('2d')!;

            if (!noShadow) {
                tCtx.fillStyle = '#050706';
                for (let c = 0; c < cleanText.length; c++) {
                    const glyph = PIXEL_FONT_5X7[cleanText[c]] || PIXEL_FONT_5X7[' '];
                    const startCol = c * (charWidth + spacing);
                    for (let row = 0; row < charHeight; row++) {
                        for (let col = 0; col < charWidth; col++) {
                            if (glyph[row][col] === '1') {
                                const px = (startCol + col) * pSize;
                                const py = row * pSize;
                                tCtx.fillRect(px, py + pSize, pSize, pSize);
                                tCtx.fillRect(px + pSize, py, pSize, pSize);
                                tCtx.fillRect(px + pSize, py + pSize, pSize, pSize);
                            }
                        }
                    }
                }
            }

            tCtx.fillStyle = color;
            for (let c = 0; c < cleanText.length; c++) {
                const glyph = PIXEL_FONT_5X7[cleanText[c]] || PIXEL_FONT_5X7[' '];
                const startCol = c * (charWidth + spacing);
                for (let row = 0; row < charHeight; row++) {
                    for (let col = 0; col < charWidth; col++) {
                        if (glyph[row][col] === '1') {
                            tCtx.fillRect((startCol + col) * pSize, row * pSize, pSize, pSize);
                        }
                    }
                }
            }

            this.textCache.set(cacheKey, cachedCanvas);
        }

        let drawX = x;
        if (align === 'center') drawX = x - Math.floor(cachedCanvas.width / 2);
        if (align === 'right') drawX = x - cachedCanvas.width;

        ctx.drawImage(cachedCanvas, Math.floor(drawX), Math.floor(y));
    }

    public drawBeatingHeart(
        ctx: CanvasRenderingContext2D,
        x: number,
        y: number,
        isBeatPeak: boolean,
        color: string
    ): void {
        const s = isBeatPeak ? 3 : 2;
        const ox = isBeatPeak ? x - 3 : x;
        const oy = isBeatPeak ? y - 3 : y;
        const pattern = [
            '0110110',
            '1111111',
            '1111111',
            '0111110',
            '0011100',
            '0001000'
        ];
        ctx.fillStyle = '#050706';
        for (let r = 0; r < pattern.length; r++) {
            for (let c = 0; c < pattern[r].length; c++) {
                if (pattern[r][c] === '1') {
                    ctx.fillRect(ox + c * s + 2, oy + r * s + 2, s, s);
                }
            }
        }
        ctx.fillStyle = color;
        for (let r = 0; r < pattern.length; r++) {
            for (let c = 0; c < pattern[r].length; c++) {
                if (pattern[r][c] === '1') {
                    ctx.fillRect(ox + c * s, oy + r * s, s, s);
                }
            }
        }
    }

    public drawNatureBox(
        ctx: CanvasRenderingContext2D,
        x: number,
        y: number,
        w: number,
        h: number,
        seed: number,
        accentBorder = '#6b4c30'
    ): void {
        const key = `${w}_${h}_${seed}_${accentBorder}`;
        let boxCanvas = this.boxCache.get(key);

        if (!boxCanvas) {
            const P = this.P;
            boxCanvas = document.createElement('canvas');
            boxCanvas.width = w + P * 3;
            boxCanvas.height = h + P * 4;
            const bCtx = boxCanvas.getContext('2d')!;
            const oy = P;

            bCtx.fillStyle = 'rgba(4, 7, 5, 0.9)';
            bCtx.fillRect(P * 2, oy + P * 2, w - P, h);
            bCtx.fillRect(P, oy + P * 3, w, h - P * 2);

            bCtx.fillStyle = '#0e0c0a';
            bCtx.fillRect(P, oy, w - P * 2, h);
            bCtx.fillRect(0, oy + P, w, h - P * 2);

            bCtx.fillStyle = '#16120e';
            for (let py = oy + P * 2; py < oy + h - P * 2; py += P * 3) {
                bCtx.fillRect(P * 2, py, w - P * 4, P);
            }

            bCtx.fillStyle = accentBorder;
            for (let bx = P; bx < w - P; bx += P) {
                const hTop = deterministicHash(bx + seed);
                if (hTop > 0.12) bCtx.fillRect(bx, oy + (hTop > 0.88 ? P : 0), P, P);
                const hBot = deterministicHash(bx + seed + 99);
                if (hBot > 0.1) bCtx.fillRect(bx, oy + h - P - (hBot > 0.9 ? P : 0), P, P);
            }
            for (let by = oy + P; by < oy + h - P; by += P) {
                if (deterministicHash(by + seed) > 0.1) bCtx.fillRect(0, by, P, P);
                if (deterministicHash(by + seed + 55) > 0.1) bCtx.fillRect(w - P, by, P, P);
            }

            for (let mx = P * 2; mx < w - P * 3; mx += P) {
                const mHash = deterministicHash(mx * 0.7 + seed);
                if (mHash > 0.58) {
                    bCtx.fillStyle = mHash > 0.8 ? '#7ca972' : '#4a6b53';
                    bCtx.fillRect(mx, oy, P, P);
                    if (mHash > 0.85) {
                        bCtx.fillStyle = '#8cb369';
                        bCtx.fillRect(mx, oy - P, P, P);
                    }
                }
            }

            this.boxCache.set(key, boxCanvas);
        }

        ctx.drawImage(boxCanvas, Math.floor(x), Math.floor(y - this.P));
    }
}

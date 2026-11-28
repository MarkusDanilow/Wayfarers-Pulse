import { getGlyphBitmap, hasGlyphBitmap } from './glyphBitmaps';
import { buildTtfBuffer } from './ttfEncoder';

export interface PixelTextOptions {
    pixelSize?: number;
    color?: string;
    shadowColor?: string | null;
    align?: 'left' | 'center' | 'right';
    bold?: boolean;
}

export class PixelFont {
    private static textCache = new Map<string, HTMLCanvasElement>();
    private static webFontsInstalled = false;

    private static tokenize(text: string): string[] {
        const raw = Array.from(text);
        const tokens: string[] = [];
        for (const ch of raw) {
            if (ch === '\uFE0F' || ch === '\u200D') {
                if (tokens.length > 0) tokens[tokens.length - 1] += ch;
            } else if (tokens.length > 0 && tokens[tokens.length - 1].endsWith('\u200D')) {
                tokens[tokens.length - 1] += ch;
            } else {
                tokens.push(ch);
            }
        }
        return tokens;
    }

    public static measureText(text: string, opts?: PixelTextOptions): { width: number; height: number } {
        const pSize = Math.max(1, Math.round(opts?.pixelSize ?? 2));
        const bold = opts?.bold ?? false;
        const tokens = this.tokenize(text);
        if (tokens.length === 0) return { width: 0, height: 10 * pSize };

        let widthPx = 0;
        for (let i = 0; i < tokens.length; i++) {
            const tok = tokens[i];
            if (hasGlyphBitmap(tok)) {
                const g = getGlyphBitmap(tok, bold);
                widthPx += g[0].length * pSize;
            } else {
                widthPx += Math.round(9 * pSize);
            }
            if (i < tokens.length - 1) widthPx += pSize;
        }
        return {
            width: widthPx,
            height: 10 * pSize
        };
    }

    public static drawText(
        ctx: CanvasRenderingContext2D,
        text: string,
        x: number,
        y: number,
        opts?: PixelTextOptions
    ): void {
        const pSize = Math.max(1, Math.round(opts?.pixelSize ?? 2));
        const color = opts?.color ?? '#ffffff';
        const shadowColor = opts?.shadowColor === undefined ? '#050706' : opts.shadowColor;
        const align = opts?.align ?? 'left';
        const bold = opts?.bold ?? false;

        const cacheKey = `${text}_${pSize}_${color}_${shadowColor ?? 'none'}_${bold ? 1 : 0}`;
        let cached = this.textCache.get(cacheKey);

        if (!cached) {
            if (this.textCache.size > 450) this.textCache.clear();

            const tokens = this.tokenize(text);
            const metrics = this.measureText(text, { pixelSize: pSize, bold });
            const pad = shadowColor ? pSize : 0;

            cached = document.createElement('canvas');
            cached.width = Math.max(1, metrics.width + pad);
            cached.height = Math.max(1, metrics.height + pad);
            const tCtx = cached.getContext('2d')!;
            tCtx.imageSmoothingEnabled = false;

            const renderPass = (fill: string, ox: number, oy: number, drawEmojis: boolean) => {
                tCtx.fillStyle = fill;
                let curX = 0;
                for (let i = 0; i < tokens.length; i++) {
                    const tok = tokens[i];
                    if (hasGlyphBitmap(tok)) {
                        const glyph = getGlyphBitmap(tok, bold);
                        const gCols = glyph[0].length;
                        for (let r = 0; r < 10; r++) {
                            const rowStr = glyph[r];
                            for (let c = 0; c < gCols; c++) {
                                if (rowStr[c] === '1') {
                                    tCtx.fillRect(curX + c * pSize + ox, r * pSize + oy, pSize, pSize);
                                }
                            }
                        }
                        curX += gCols * pSize + pSize;
                    } else {
                        const emojiW = Math.round(9 * pSize);
                        if (drawEmojis) {
                            tCtx.save();
                            tCtx.font = `${Math.round(8 * pSize)}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
                            tCtx.textBaseline = 'middle';
                            tCtx.textAlign = 'center';
                            tCtx.fillText(tok, curX + Math.floor(emojiW / 2) + ox, 5 * pSize + oy);
                            tCtx.restore();
                        }
                        curX += emojiW + pSize;
                    }
                }
            };

            if (shadowColor) {
                renderPass(shadowColor, pSize, pSize, false);
            }
            renderPass(color, 0, 0, true);

            this.textCache.set(cacheKey, cached);
        }

        let drawX = x;
        if (align === 'center') drawX = x - Math.floor(cached.width / 2);
        if (align === 'right') drawX = x - cached.width;

        ctx.drawImage(cached, Math.floor(drawX), Math.floor(y));
    }

    /**
     * Generates Regular (400) and Bold (700) TrueType fonts in-memory and registers them in document.fonts.
     */
    public static installWebFonts(): void {
        if (this.webFontsInstalled || typeof document === 'undefined' || typeof FontFace === 'undefined') return;
        this.webFontsInstalled = true;

        try {
            const regularBytes = buildTtfBuffer('TrailPixel', false);
            const boldBytes = buildTtfBuffer('TrailPixel', true);

            const regFace = new FontFace('TrailPixel', regularBytes.buffer as ArrayBuffer, { weight: '400', style: 'normal' });
            const boldFace = new FontFace('TrailPixel', boldBytes.buffer as ArrayBuffer, { weight: '700', style: 'normal' });

            Promise.all([regFace.load(), boldFace.load()]).then(([r, b]) => {
                const fontSet = document.fonts as FontFaceSet & { add(font: FontFace): FontFaceSet };
                fontSet.add(r);
                fontSet.add(b);
            }).catch(() => { });
        } catch { }
    }
}

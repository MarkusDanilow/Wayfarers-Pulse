export interface PixelTextOptions {
    pixelSize?: number;
    color?: string;
    shadowColor?: string | null;
    align?: 'left' | 'center' | 'right';
    bold?: boolean;
}

/**
 * 10-Reihen Pixel-Font-Raster (proportionale Breite 1..5 px):
 * Row 0:   Umlaut-Punkte / Akzente
 * Row 1-7: Großbuchstaben & Ziffern (Basislinie = Unterkante von Row 7)
 * Row 3-7: Kleinbuchstaben x-Höhe
 * Row 8-9: Unterlängen (g, j, p, q, y)
 */
const GLYPH_BITMAPS: Record<string, string[]> = {
    ' ': ['000', '000', '000', '000', '000', '000', '000', '000', '000', '000'],
    '.': ['00', '00', '00', '00', '00', '00', '11', '11', '00', '00'],
    ',': ['00', '00', '00', '00', '00', '00', '11', '01', '10', '00'],
    ':': ['00', '00', '00', '11', '11', '00', '11', '11', '00', '00'],
    ';': ['00', '00', '00', '11', '11', '00', '11', '01', '10', '00'],
    '!': ['0', '1', '1', '1', '1', '1', '0', '1', '0', '0'],
    '?': ['0000', '0110', '1001', '0001', '0010', '0100', '0000', '0100', '0000', '0000'],
    '-': ['0000', '0000', '0000', '0000', '1111', '0000', '0000', '0000', '0000', '0000'],
    '+': ['00000', '00000', '00100', '00100', '11111', '00100', '00100', '00000', '00000', '00000'],
    '=': ['0000', '0000', '0000', '1111', '0000', '1111', '0000', '0000', '0000', '0000'],
    '/': ['0000', '0001', '0001', '0010', '0010', '0100', '1000', '1000', '0000', '0000'],
    '%': ['00000', '11001', '11010', '00100', '00100', '00100', '01011', '10011', '00000', '00000'],
    '~': ['00000', '00000', '00000', '01001', '10110', '00000', '00000', '00000', '00000', '00000'],
    '(': ['000', '001', '010', '010', '010', '010', '010', '001', '000', '000'],
    ')': ['000', '100', '010', '010', '010', '010', '010', '100', '000', '000'],
    '[': ['000', '111', '100', '100', '100', '100', '100', '111', '000', '000'],
    ']': ['000', '111', '001', '001', '001', '001', '001', '111', '000', '000'],
    "'": ['0', '1', '1', '0', '0', '0', '0', '0', '0', '0'],
    '"': ['000', '101', '101', '000', '000', '000', '000', '000', '000', '000'],
    '„': ['000', '000', '000', '000', '000', '000', '000', '101', '101', '000'],
    '“': ['000', '101', '101', '000', '000', '000', '000', '000', '000', '000'],
    '”': ['000', '101', '101', '000', '000', '000', '000', '000', '000', '000'],
    '‚': ['00', '00', '00', '00', '00', '00', '00', '10', '10', '00'],
    '’': ['0', '1', '1', '0', '0', '0', '0', '0', '0', '0'],
    '°': ['000', '010', '101', '010', '000', '000', '000', '000', '000', '000'],
    '@': ['00000', '01110', '10001', '10111', '10101', '10110', '10000', '01110', '00000', '00000'],
    '&': ['00000', '01100', '10010', '10010', '01100', '10101', '10010', '01101', '00000', '00000'],
    '#': ['00000', '01010', '11111', '01010', '01010', '11111', '01010', '00000', '00000', '00000'],
    '*': ['00000', '00100', '10101', '01110', '10101', '00100', '00000', '00000', '00000', '00000'],
    '_': ['00000', '00000', '00000', '00000', '00000', '00000', '00000', '00000', '11111', '00000'],
    '|': ['0', '1', '1', '1', '1', '1', '1', '1', '1', '0'],
    '>': ['0000', '0000', '1000', '0100', '0010', '0100', '1000', '0000', '0000', '0000'],
    '<': ['0000', '0000', '0010', '0100', '1000', '0100', '0010', '0000', '0000', '0000'],
    '•': ['00', '00', '00', '00', '11', '11', '00', '00', '00', '00'],
    '·': ['0', '0', '0', '0', '1', '0', '0', '0', '0', '0'],
    '–': ['0000', '0000', '0000', '0000', '1111', '0000', '0000', '0000', '0000', '0000'],
    '—': ['00000', '00000', '00000', '00000', '11111', '00000', '00000', '00000', '00000', '00000'],
    '×': ['0000', '0000', '0000', '1001', '0110', '0110', '1001', '0000', '0000', '0000'],
    '★': ['00000', '00100', '00100', '11111', '01110', '01110', '11011', '10001', '00000', '00000'],
    '☆': ['00000', '00100', '01010', '11011', '10001', '01010', '10101', '10001', '00000', '00000'],
    '✓': ['00000', '00000', '00001', '00010', '00100', '10100', '01000', '00000', '00000', '00000'],
    '↑': ['00000', '00100', '01110', '10101', '00100', '00100', '00100', '00100', '00000', '00000'],
    '↓': ['00000', '00100', '00100', '00100', '00100', '10101', '01110', '00100', '00000', '00000'],
    '➔': ['00000', '00000', '00100', '00010', '11111', '00010', '00100', '00000', '00000', '00000'],
    '→': ['00000', '00000', '00100', '00010', '11111', '00010', '00100', '00000', '00000', '00000'],
    '←': ['00000', '00000', '00100', '01000', '11111', '01000', '00100', '00000', '00000', '00000'],
    '▶': ['0000', '0000', '1000', '1100', '1110', '1100', '1000', '0000', '0000', '0000'],
    '◀': ['0000', '0000', '0010', '0110', '1110', '0110', '0010', '0000', '0000', '0000'],
    '▼': ['00000', '00000', '00000', '11111', '01110', '00100', '00000', '00000', '00000', '00000'],

    // Ziffern 0–9 (glasklar unterscheidbar: 5 vs S, 2 vs Z, 0 vs O)
    '0': ['00000', '01110', '10011', '10101', '10101', '11001', '10001', '01110', '00000', '00000'],
    '1': ['0000', '0010', '0110', '1010', '0010', '0010', '0010', '1111', '0000', '0000'],
    '2': ['00000', '01110', '10001', '00001', '00110', '01000', '10000', '11111', '00000', '00000'],
    '3': ['00000', '11110', '00001', '00001', '01110', '00001', '00001', '11110', '00000', '00000'],
    '4': ['00000', '10010', '10010', '10010', '11111', '00010', '00010', '00010', '00000', '00000'],
    '5': ['00000', '11111', '10000', '10000', '11110', '00001', '10001', '01110', '00000', '00000'],
    '6': ['00000', '01110', '10000', '10000', '11110', '10001', '10001', '01110', '00000', '00000'],
    '7': ['00000', '11111', '00001', '00010', '00100', '01000', '01000', '01000', '00000', '00000'],
    '8': ['00000', '01110', '10001', '10001', '01110', '10001', '10001', '01110', '00000', '00000'],
    '9': ['00000', '01110', '10001', '10001', '01111', '00001', '00001', '01110', '00000', '00000'],

    // Großbuchstaben A–Z + Ä Ö Ü
    'A': ['00000', '01110', '10001', '10001', '11111', '10001', '10001', '10001', '00000', '00000'],
    'B': ['00000', '11110', '10001', '10001', '11110', '10001', '10001', '11110', '00000', '00000'],
    'C': ['00000', '01110', '10001', '10000', '10000', '10000', '10001', '01110', '00000', '00000'],
    'D': ['00000', '11110', '10001', '10001', '10001', '10001', '10001', '11110', '00000', '00000'],
    'E': ['00000', '11111', '10000', '10000', '11110', '10000', '10000', '11111', '00000', '00000'],
    'F': ['00000', '11111', '10000', '10000', '11110', '10000', '10000', '10000', '00000', '00000'],
    'G': ['00000', '01110', '10001', '10000', '10011', '10001', '10001', '01111', '00000', '00000'],
    'H': ['00000', '10001', '10001', '10001', '11111', '10001', '10001', '10001', '00000', '00000'],
    'I': ['000', '111', '010', '010', '010', '010', '010', '111', '000', '000'],
    'J': ['0000', '0001', '0001', '0001', '0001', '1001', '1001', '0110', '0000', '0000'],
    'K': ['00000', '10001', '10010', '10100', '11000', '10100', '10010', '10001', '00000', '00000'],
    'L': ['0000', '1000', '1000', '1000', '1000', '1000', '1000', '1111', '0000', '0000'],
    'M': ['00000', '10001', '11011', '10101', '10101', '10001', '10001', '10001', '00000', '00000'],
    'N': ['00000', '10001', '11001', '10101', '10011', '10001', '10001', '10001', '00000', '00000'],
    'O': ['00000', '01110', '10001', '10001', '10001', '10001', '10001', '01110', '00000', '00000'],
    'P': ['00000', '11110', '10001', '10001', '11110', '10000', '10000', '10000', '00000', '00000'],
    'Q': ['00000', '01110', '10001', '10001', '10001', '10101', '10010', '01101', '00000', '00000'],
    'R': ['00000', '11110', '10001', '10001', '11110', '10100', '10010', '10001', '00000', '00000'],
    'S': ['00000', '01110', '10001', '10000', '01110', '00001', '10001', '01110', '00000', '00000'],
    'T': ['00000', '11111', '00100', '00100', '00100', '00100', '00100', '00100', '00000', '00000'],
    'U': ['00000', '10001', '10001', '10001', '10001', '10001', '10001', '01110', '00000', '00000'],
    'V': ['00000', '10001', '10001', '10001', '10001', '10001', '01010', '00100', '00000', '00000'],
    'W': ['00000', '10001', '10001', '10001', '10101', '10101', '11011', '10001', '00000', '00000'],
    'X': ['00000', '10001', '10001', '01010', '00100', '01010', '10001', '10001', '00000', '00000'],
    'Y': ['00000', '10001', '10001', '01010', '00100', '00100', '00100', '00100', '00000', '00000'],
    'Z': ['00000', '11111', '00001', '00010', '00100', '01000', '10000', '11111', '00000', '00000'],
    'Ä': ['01010', '00000', '01110', '10001', '11111', '10001', '10001', '10001', '00000', '00000'],
    'Ö': ['01010', '00000', '01110', '10001', '10001', '10001', '10001', '01110', '00000', '00000'],
    'Ü': ['01010', '00000', '10001', '10001', '10001', '10001', '10001', '01110', '00000', '00000'],

    // Kleinbuchstaben a–z + ä ö ü ß (echte x-Höhe & klare Unterlängen!)
    'a': ['00000', '00000', '00000', '01110', '00001', '01111', '10001', '01111', '00000', '00000'],
    'b': ['0000', '1000', '1000', '1110', '1001', '1001', '1001', '1110', '0000', '0000'],
    'c': ['0000', '0000', '0000', '0111', '1000', '1000', '1000', '0111', '0000', '0000'],
    'd': ['0000', '0001', '0001', '0111', '1001', '1001', '1001', '0111', '0000', '0000'],
    'e': ['0000', '0000', '0000', '0110', '1001', '1111', '1000', '0111', '0000', '0000'],
    'f': ['0000', '0011', '0100', '1110', '0100', '0100', '0100', '0100', '0000', '0000'],
    'g': ['0000', '0000', '0000', '0111', '1001', '1001', '0111', '0001', '1001', '0110'],
    'h': ['0000', '1000', '1000', '1110', '1001', '1001', '1001', '1001', '0000', '0000'],
    'i': ['0', '0', '1', '0', '1', '1', '1', '1', '0', '0'],
    'j': ['00', '00', '01', '00', '01', '01', '01', '01', '01', '10'],
    'k': ['0000', '1000', '1000', '1010', '1100', '1100', '1010', '1001', '0000', '0000'],
    'l': ['00', '10', '10', '10', '10', '10', '10', '01', '00', '00'],
    'm': ['00000', '00000', '00000', '11010', '10101', '10101', '10101', '10001', '00000', '00000'],
    'n': ['0000', '0000', '0000', '1110', '1001', '1001', '1001', '1001', '0000', '0000'],
    'o': ['0000', '0000', '0000', '0110', '1001', '1001', '1001', '0110', '0000', '0000'],
    'p': ['0000', '0000', '0000', '1110', '1001', '1001', '1110', '1000', '1000', '1000'],
    'q': ['0000', '0000', '0000', '0111', '1001', '1001', '0111', '0001', '0001', '0001'],
    'r': ['0000', '0000', '0000', '1011', '1100', '1000', '1000', '1000', '0000', '0000'],
    's': ['0000', '0000', '0000', '0111', '1000', '0110', '0001', '1110', '0000', '0000'],
    't': ['000', '010', '010', '111', '010', '010', '010', '001', '000', '000'],
    'u': ['0000', '0000', '0000', '1001', '1001', '1001', '1001', '0111', '0000', '0000'],
    'v': ['00000', '00000', '00000', '10001', '10001', '10001', '01010', '00100', '00000', '00000'],
    'w': ['00000', '00000', '00000', '10001', '10001', '10101', '11011', '10001', '00000', '00000'],
    'x': ['0000', '0000', '0000', '1001', '0110', '0110', '1001', '1001', '0000', '0000'],
    'y': ['0000', '0000', '0000', '1001', '1001', '1001', '0111', '0001', '1001', '0110'],
    'z': ['0000', '0000', '0000', '1111', '0010', '0100', '1000', '1111', '0000', '0000'],
    'ä': ['0000', '1001', '0000', '0110', '0001', '0111', '1001', '0111', '0000', '0000'],
    'ö': ['0000', '1001', '0000', '0110', '1001', '1001', '1001', '0110', '0000', '0000'],
    'ü': ['0000', '1001', '0000', '1001', '1001', '1001', '1001', '0111', '0000', '0000'],
    'ß': ['0000', '0110', '1001', '1010', '1001', '1001', '1010', '1000', '0000', '0000']
};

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

    private static hasGlyph(ch: string): boolean {
        return GLYPH_BITMAPS[ch] !== undefined || GLYPH_BITMAPS[ch.toUpperCase()] !== undefined;
    }

    private static getGlyph(ch: string, bold = false): string[] {
        const raw = GLYPH_BITMAPS[ch] || GLYPH_BITMAPS[ch.toUpperCase()] || GLYPH_BITMAPS[' '];
        if (!bold) return raw;

        return raw.map(row => {
            const cols = row.length;
            let out = '';
            for (let c = 0; c <= cols; c++) {
                const cur = c < cols && row[c] === '1';
                const prev = c > 0 && row[c - 1] === '1';
                out += (cur || prev) ? '1' : '0';
            }
            return out;
        });
    }

    public static measureText(text: string, opts?: PixelTextOptions): { width: number; height: number } {
        const pSize = Math.max(1, Math.round(opts?.pixelSize ?? 2));
        const bold = opts?.bold ?? false;
        const tokens = this.tokenize(text);
        if (tokens.length === 0) return { width: 0, height: 10 * pSize };

        let widthPx = 0;
        for (let i = 0; i < tokens.length; i++) {
            const tok = tokens[i];
            if (this.hasGlyph(tok)) {
                const g = this.getGlyph(tok, bold);
                widthPx += g[0].length * pSize;
            } else {
                // Emoji-Breite ca. 9 * pSize
                widthPx += Math.round(9 * pSize);
            }
            if (i < tokens.length - 1) widthPx += pSize;
        }
        return {
            width: widthPx,
            height: 10 * pSize
        };
    }

    /**
     * Zeichnet gestochen scharfen Pixel-Text auf ein 2D-Canvas (inkl. Schatten, Größen, Bold & Emojis).
     */
    public static drawText(
        ctx: CanvasRenderingContext2D,
        text: string,
        x: number,
        y: number,
        opts?: PixelTextOptions
    ) {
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
                    if (this.hasGlyph(tok)) {
                        const glyph = this.getGlyph(tok, bold);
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
     * Erzeugt komplett ohne externe Dateien/Requests eine eigene TrueType-Pixel-Schrift
     * (Regular 400 + Bold 700) aus exakt denselben Bitmap-Glyphen und registriert sie im Browser!
     */
    public static installWebFonts() {
        if (this.webFontsInstalled || typeof document === 'undefined' || typeof FontFace === 'undefined') return;
        this.webFontsInstalled = true;

        try {
            const regularBytes = this.buildTtfBuffer('TrailPixel', false);
            const boldBytes = this.buildTtfBuffer('TrailPixel', true);

            const regFace = new FontFace('TrailPixel', regularBytes.buffer as ArrayBuffer, { weight: '400', style: 'normal' });
            const boldFace = new FontFace('TrailPixel', boldBytes.buffer as ArrayBuffer, { weight: '700', style: 'normal' });

            Promise.all([regFace.load(), boldFace.load()]).then(([r, b]) => {
                const fontSet = document.fonts as FontFaceSet & { add(font: FontFace): FontFaceSet };
                fontSet.add(r);
                fontSet.add(b);
            }).catch(() => { });
        } catch { }
    }

    private static buildTtfBuffer(familyName: string, bold: boolean): Uint8Array {
        const unit = bold ? 92 : 104;
        const ascender = 860;
        const descender = -220;
        const unitsPerEm = 1024;

        // Sortierte Codepoints (inkl. .notdef bei Index 0)
        const entries = Object.keys(GLYPH_BITMAPS)
            .map(ch => ({ ch, cp: ch.charCodeAt(0) }))
            .sort((a, b) => a.cp - b.cp);

        interface GlyphData {
            cp: number;
            advWidth: number;
            lsb: number;
            xMin: number;
            yMin: number;
            xMax: number;
            yMax: number;
            contours: [number, number][][];
        }

        const glyphs: GlyphData[] = [
            // .notdef (leeres schmales Rechteck)
            { cp: 0, advWidth: 500, lsb: 0, xMin: 0, yMin: 0, xMax: 0, yMax: 0, contours: [] }
        ];

        for (const e of entries) {
            const bmp = this.getGlyph(e.ch, bold);
            const cols = bmp[0].length;
            const advWidth = (cols + 1) * unit;
            const contours: [number, number][][] = [];
            let xMin = 99999, yMin = 99999, xMax = -99999, yMax = -99999;

            for (let r = 0; r < 10; r++) {
                const rowStr = bmp[r];
                const yTop = (8 - r) * unit;
                const yBot = (7 - r) * unit;
                let c = 0;
                while (c < cols) {
                    if (rowStr[c] === '1') {
                        let cEnd = c + 1;
                        while (cEnd < cols && rowStr[cEnd] === '1') cEnd++;
                        const x0 = c * unit;
                        const x1 = cEnd * unit;
                        contours.push([
                            [x0, yBot],
                            [x0, yTop],
                            [x1, yTop],
                            [x1, yBot]
                        ]);
                        if (x0 < xMin) xMin = x0;
                        if (x1 > xMax) xMax = x1;
                        if (yBot < yMin) yMin = yBot;
                        if (yTop > yMax) yMax = yTop;
                        c = cEnd;
                    } else {
                        c++;
                    }
                }
            }

            if (contours.length === 0) {
                xMin = 0; yMin = 0; xMax = 0; yMax = 0;
            }
            glyphs.push({ cp: e.cp, advWidth, lsb: xMin, xMin, yMin, xMax, yMax, contours });
        }

        // 1. glyf & loca
        const glyfParts: number[] = [];
        const locaOffsets: number[] = [];
        let maxPts = 0;
        let maxCont = 0;

        for (const g of glyphs) {
            locaOffsets.push(glyfParts.length);
            if (g.contours.length === 0) continue;

            const nCont = g.contours.length;
            const totalPts = nCont * 4;
            if (nCont > maxCont) maxCont = nCont;
            if (totalPts > maxPts) maxPts = totalPts;

            pushI16(glyfParts, nCont);
            pushI16(glyfParts, g.xMin);
            pushI16(glyfParts, g.yMin);
            pushI16(glyfParts, g.xMax);
            pushI16(glyfParts, g.yMax);

            for (let i = 0; i < nCont; i++) {
                pushU16(glyfParts, i * 4 + 3);
            }
            pushU16(glyfParts, 0); // instructionLength

            for (let i = 0; i < totalPts; i++) {
                glyfParts.push(0x01); // on-curve, int16 deltas
            }

            let curX = 0;
            for (const cont of g.contours) {
                for (const [px] of cont) {
                    pushI16(glyfParts, px - curX);
                    curX = px;
                }
            }
            let curY = 0;
            for (const cont of g.contours) {
                for (const [, py] of cont) {
                    pushI16(glyfParts, py - curY);
                    curY = py;
                }
            }

            while (glyfParts.length % 4 !== 0) glyfParts.push(0);
        }
        locaOffsets.push(glyfParts.length);
        const glyf = new Uint8Array(glyfParts);

        const loca = new Uint8Array(locaOffsets.length * 4);
        const locaDv = new DataView(loca.buffer);
        locaOffsets.forEach((off, idx) => locaDv.setUint32(idx * 4, off, false));

        // 2. hmtx
        const hmtx = new Uint8Array(glyphs.length * 4);
        const hmtxDv = new DataView(hmtx.buffer);
        glyphs.forEach((g, idx) => {
            hmtxDv.setUint16(idx * 4, g.advWidth, false);
            hmtxDv.setInt16(idx * 4 + 2, g.lsb, false);
        });

        // 3. cmap (Format 4, Unicode BMP)
        const segments: { start: number; end: number; delta: number }[] = [];
        for (let i = 1; i < glyphs.length; i++) {
            const cp = glyphs[i].cp;
            const delta = (i - cp + 65536) & 0xffff;
            const last = segments[segments.length - 1];
            if (last && cp === last.end + 1 && delta === last.delta) {
                last.end = cp;
            } else {
                segments.push({ start: cp, end: cp, delta });
            }
        }
        segments.push({ start: 0xffff, end: 0xffff, delta: 1 });

        const segCount = segments.length;
        const segCountX2 = segCount * 2;
        const searchRange = 2 * Math.pow(2, Math.floor(Math.log2(segCount)));
        const entrySelector = Math.floor(Math.log2(searchRange / 2));
        const rangeShift = segCountX2 - searchRange;
        const subtableLen = 16 + segCount * 8;
        const cmap = new Uint8Array(12 + subtableLen);
        const cmapDv = new DataView(cmap.buffer);

        cmapDv.setUint16(0, 0, false); // version
        cmapDv.setUint16(2, 1, false); // numTables
        cmapDv.setUint16(4, 3, false); // platformID (Windows)
        cmapDv.setUint16(6, 1, false); // encodingID (Unicode BMP)
        cmapDv.setUint32(8, 12, false); // offset

        cmapDv.setUint16(12, 4, false); // format 4
        cmapDv.setUint16(14, subtableLen, false);
        cmapDv.setUint16(16, 0, false);
        cmapDv.setUint16(18, segCountX2, false);
        cmapDv.setUint16(20, searchRange, false);
        cmapDv.setUint16(22, entrySelector, false);
        cmapDv.setUint16(24, rangeShift, false);

        const endOff = 26;
        const startOff = endOff + segCountX2 + 2;
        const deltaOff = startOff + segCountX2;
        const rangeOff = deltaOff + segCountX2;

        segments.forEach((s, i) => {
            cmapDv.setUint16(endOff + i * 2, s.end, false);
            cmapDv.setUint16(startOff + i * 2, s.start, false);
            cmapDv.setUint16(deltaOff + i * 2, s.delta, false);
            cmapDv.setUint16(rangeOff + i * 2, 0, false);
        });

        // 4. head (54 bytes)
        const head = new Uint8Array(54);
        const headDv = new DataView(head.buffer);
        headDv.setUint32(0, 0x00010000, false);
        headDv.setUint32(4, 0x00010000, false);
        headDv.setUint32(12, 0x5f0f3cf5, false); // magicNumber
        headDv.setUint16(16, 0x000b, false); // flags
        headDv.setUint16(18, unitsPerEm, false);
        headDv.setInt16(36, 0, false); // xMin
        headDv.setInt16(38, descender, false);
        headDv.setInt16(40, 750, false); // xMax
        headDv.setInt16(42, ascender, false);
        headDv.setUint16(44, bold ? 1 : 0, false); // macStyle
        headDv.setUint16(46, 8, false); // lowestRecPPEM
        headDv.setInt16(48, 2, false);
        headDv.setInt16(50, 1, false); // indexToLocFormat = 1 (long)

        // 5. hhea (36 bytes)
        const maxAdvWidth = glyphs.reduce((m, g) => Math.max(m, g.advWidth), 0);
        const hhea = new Uint8Array(36);
        const hheaDv = new DataView(hhea.buffer);
        hheaDv.setUint32(0, 0x00010000, false);
        hheaDv.setInt16(4, ascender, false);
        hheaDv.setInt16(6, descender, false);
        hheaDv.setInt16(8, 60, false);
        hheaDv.setUint16(10, maxAdvWidth, false);
        hheaDv.setInt16(18, 1, false); // caretSlopeRise
        hheaDv.setUint16(34, glyphs.length, false);

        // 6. maxp (32 bytes)
        const maxp = new Uint8Array(32);
        const maxpDv = new DataView(maxp.buffer);
        maxpDv.setUint32(0, 0x00010000, false);
        maxpDv.setUint16(4, glyphs.length, false);
        maxpDv.setUint16(6, maxPts, false);
        maxpDv.setUint16(8, maxCont, false);

        // 7. OS/2 (78 bytes version 1)
        const os2 = new Uint8Array(78);
        const os2Dv = new DataView(os2.buffer);
        os2Dv.setUint16(0, 1, false); // version
        os2Dv.setInt16(2, 520, false); // xAvgCharWidth
        os2Dv.setUint16(4, bold ? 700 : 400, false); // usWeightClass
        os2Dv.setUint16(6, 5, false); // Medium width
        os2Dv.setUint32(42, 0x00000003, false); // Basic Latin + Latin-1 Supplement
        os2Dv.setUint16(62, bold ? 0x0020 : 0x0040, false); // fsSelection
        os2Dv.setUint16(64, 0x0020, false);
        os2Dv.setUint16(66, 0x2605, false);
        os2Dv.setInt16(68, ascender, false);
        os2Dv.setInt16(70, descender, false);
        os2Dv.setInt16(72, 60, false);
        os2Dv.setUint16(74, ascender, false);
        os2Dv.setUint16(76, -descender, false);

        // 8. name
        const subName = bold ? 'Bold' : 'Regular';
        const fullName = `${familyName} ${subName}`;
        const nameStrings: [number, string][] = [
            [1, familyName],
            [2, subName],
            [4, fullName],
            [6, `${familyName}-${subName}`]
        ];
        const strBytesList = nameStrings.map(([id, str]) => {
            const arr = new Uint8Array(str.length * 2);
            for (let i = 0; i < str.length; i++) {
                arr[i * 2] = 0;
                arr[i * 2 + 1] = str.charCodeAt(i) & 0xff;
            }
            return { id, arr };
        });
        const headerSz = 6 + strBytesList.length * 12;
        const totalStrLen = strBytesList.reduce((acc, s) => acc + s.arr.length, 0);
        const nameTbl = new Uint8Array(headerSz + totalStrLen);
        const nameDv = new DataView(nameTbl.buffer);
        nameDv.setUint16(0, 0, false);
        nameDv.setUint16(2, strBytesList.length, false);
        nameDv.setUint16(4, headerSz, false);
        let strCur = 0;
        strBytesList.forEach((s, idx) => {
            const rOff = 6 + idx * 12;
            nameDv.setUint16(rOff, 3, false);
            nameDv.setUint16(rOff + 2, 1, false);
            nameDv.setUint16(rOff + 4, 0x0409, false);
            nameDv.setUint16(rOff + 6, s.id, false);
            nameDv.setUint16(rOff + 8, s.arr.length, false);
            nameDv.setUint16(rOff + 10, strCur, false);
            nameTbl.set(s.arr, headerSz + strCur);
            strCur += s.arr.length;
        });

        // 9. post (32 bytes, version 3.0)
        const post = new Uint8Array(32);
        new DataView(post.buffer).setUint32(0, 0x00030000, false);

        // Assemble SFNT tables (alphabetisch sortiert für 100% Spec-Konformität)
        const tables: { tag: string; data: Uint8Array }[] = [
            { tag: 'OS/2', data: os2 },
            { tag: 'cmap', data: cmap },
            { tag: 'glyf', data: glyf },
            { tag: 'head', data: head },
            { tag: 'hhea', data: hhea },
            { tag: 'hmtx', data: hmtx },
            { tag: 'loca', data: loca },
            { tag: 'maxp', data: maxp },
            { tag: 'name', data: nameTbl },
            { tag: 'post', data: post }
        ];

        const numTables = tables.length;
        const dirOffset = 12 + numTables * 16;
        let curOffset = dirOffset;
        const records = tables.map(t => {
            const paddedLen = (t.data.length + 3) & ~3;
            const rec = { tag: t.tag, data: t.data, offset: curOffset, length: t.data.length, checksum: calcChecksum(t.data) };
            curOffset += paddedLen;
            return rec;
        });

        const out = new Uint8Array(curOffset);
        const outDv = new DataView(out.buffer);
        const searchR = 16 * Math.pow(2, Math.floor(Math.log2(numTables)));
        const entrySel = Math.floor(Math.log2(searchR / 16));
        outDv.setUint32(0, 0x00010000, false);
        outDv.setUint16(4, numTables, false);
        outDv.setUint16(6, searchR, false);
        outDv.setUint16(8, entrySel, false);
        outDv.setUint16(10, numTables * 16 - searchR, false);

        let headOffset = 0;
        records.forEach((r, idx) => {
            const recOff = 12 + idx * 16;
            for (let c = 0; c < 4; c++) out[recOff + c] = r.tag.charCodeAt(c);
            outDv.setUint32(recOff + 4, r.checksum, false);
            outDv.setUint32(recOff + 8, r.offset, false);
            outDv.setUint32(recOff + 12, r.length, false);
            out.set(r.data, r.offset);
            if (r.tag === 'head') headOffset = r.offset;
        });

        const fullChecksum = calcChecksum(out);
        outDv.setUint32(headOffset + 8, (0xb1b0afba - fullChecksum) >>> 0, false);
        return out;
    }
}

function pushU16(arr: number[], v: number) {
    arr.push((v >> 8) & 0xff, v & 0xff);
}

function pushI16(arr: number[], v: number) {
    const u = v < 0 ? v + 65536 : v;
    arr.push((u >> 8) & 0xff, u & 0xff);
}

function calcChecksum(data: Uint8Array): number {
    let sum = 0;
    const len = data.length;
    for (let i = 0; i < len; i += 4) {
        const b0 = data[i] ?? 0;
        const b1 = data[i + 1] ?? 0;
        const b2 = data[i + 2] ?? 0;
        const b3 = data[i + 3] ?? 0;
        sum = (sum + (((b0 << 24) | (b1 << 16) | (b2 << 8) | b3) >>> 0)) >>> 0;
    }
    return sum;
}

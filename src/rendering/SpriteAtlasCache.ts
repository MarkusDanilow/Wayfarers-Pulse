import { deterministicHash } from '../utils/math';
import {
    drawGabledPixelRoof,
    drawPixelEllipse,
    drawShadedFoliagePuff
} from './PixelArtPrimitives';

export interface BakedSprite {
    canvas: HTMLCanvasElement;
    anchorX: number;
    anchorY: number;
    width: number;
    height: number;
}

/**
 * Procedural offscreen sprite atlas cache.
 * Pre-bakes high-detail P=3 16-bit trees (190-300px tall), timber village houses (160-200px tall),
 * multi-story old-town buildings (230-320px tall), alpine cliffs/cairns, and pasture fences once
 * so runtime rendering stays locked at 60 FPS with a single ctx.drawImage() per prop.
 */
export class SpriteAtlasCache {
    private readonly cache = new Map<string, BakedSprite>();
    private readonly P = 3;

    private getOrBake(key: string, width: number, height: number, anchorX: number, anchorY: number, drawFn: (ctx: CanvasRenderingContext2D, P: number) => void): BakedSprite {
        const existing = this.cache.get(key);
        if (existing) return existing;

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d')!;
        ctx.imageSmoothingEnabled = false;
        drawFn(ctx, this.P);

        const sprite: BakedSprite = { canvas, anchorX, anchorY, width, height };
        this.cache.set(key, sprite);
        return sprite;
    }

    public getConifer(variant: number, hasSnowCaps: boolean): BakedSprite {
        const v = Math.abs(variant) % 5;
        const key = `conifer_${v}_${hasSnowCaps ? 1 : 0}`;
        const P = this.P;
        const tiers = 7 + (v % 3);
        const w = 44 * P;
        const h = (tiers * 9 + 24) * P;
        const ax = Math.floor(w / 2);
        const ay = h - 3 * P;

        return this.getOrBake(key, w, h, ax, ay, (ctx) => {
            const trunkW = 5 * P;
            const trunkH = 20 * P;

            // Ground root flare & contact shadow
            ctx.fillStyle = 'rgba(7, 13, 10, 0.35)';
            ctx.fillRect(ax - 12 * P, ay - P, 24 * P, 3 * P);

            // Textured gnarled trunk (slightly cooler midground contrast so foreground hiker pops)
            ctx.fillStyle = '#1b1411';
            ctx.fillRect(ax - Math.floor(trunkW / 2) - P, ay - trunkH, trunkW + 2 * P, trunkH + P);
            ctx.fillStyle = '#33241d';
            ctx.fillRect(ax - Math.floor(trunkW / 2), ay - trunkH, trunkW, trunkH);
            ctx.fillStyle = '#4a362a';
            ctx.fillRect(ax - Math.floor(trunkW / 2), ay - trunkH, 2 * P, trunkH - P);
            // Roots
            ctx.fillStyle = '#291d17';
            ctx.fillRect(ax - 4 * P, ay - 2 * P, 8 * P, 2 * P);

            // Layered organic spruce boughs (bottom widest -> crisp pointed spire)
            for (let t = 0; t < tiers; t++) {
                const progress = t / (tiers - 1);
                const halfW = Math.max(2, Math.round((1 - progress * 0.84) * (14 + (v % 2) * 2)));
                const tierY = ay - 14 * P - t * 8 * P;
                const tierH = 10 * P;

                // Dark silhouette back-layer
                ctx.fillStyle = '#0e1d16';
                for (let row = 0; row < 10; row++) {
                    const rowFrac = row / 10;
                    const rw = Math.max(1, Math.round(halfW * (1 - rowFrac * 0.68)));
                    const jag = ((row + t + v) % 3 === 0 && row < 4) ? 1 : 0;
                    ctx.fillRect(ax - (rw + jag) * P, tierY - row * P, (rw * 2 + 1 + jag * 2) * P, P);
                }

                // Midtone evergreen needles
                ctx.fillStyle = t % 2 === 0 ? '#1b3829' : '#204230';
                for (let row = 1; row < 9; row++) {
                    const rowFrac = row / 10;
                    const rw = Math.max(1, Math.round(halfW * (1 - rowFrac * 0.7)));
                    ctx.fillRect(ax - rw * P, tierY - row * P, (rw * 2) * P, P);
                }

                // Sunlit left bough highlights
                ctx.fillStyle = '#2f5c41';
                for (let row = 2; row < 8; row++) {
                    const rowFrac = row / 10;
                    const rw = Math.max(1, Math.round(halfW * (1 - rowFrac * 0.72)));
                    ctx.fillRect(ax - rw * P, tierY - row * P, Math.max(P, Math.floor(rw * 0.85) * P), P);
                }

                // Drooping needle tips at base of each bough
                ctx.fillStyle = '#13281d';
                for (let bx = -halfW + 1; bx <= halfW - 1; bx += 3) {
                    const drop = ((Math.abs(bx) + t) % 2 + 1) * P;
                    ctx.fillRect(ax + bx * P, tierY + P, P, drop);
                }

                // Alpine snow dusting on upper boughs
                if (hasSnowCaps && t >= tiers - 3) {
                    ctx.fillStyle = '#c8dde6';
                    const snowW = Math.max(2, Math.floor(halfW * 0.85));
                    ctx.fillRect(ax - snowW * P, tierY - tierH + 3 * P, snowW * 2 * P, 2 * P);
                    ctx.fillStyle = '#eaf4f8';
                    ctx.fillRect(ax - snowW * P, tierY - tierH + 2 * P, Math.max(2 * P, snowW * P), P);
                }
            }

            // Tree spire tip
            const topY = ay - 14 * P - tiers * 8 * P;
            ctx.fillStyle = hasSnowCaps ? '#eaf4f8' : '#2f5c41';
            ctx.fillRect(ax - P, topY - 2 * P, 2 * P, 4 * P);
            ctx.fillRect(ax, topY - 4 * P, P, 2 * P);
        });
    }

    public getDeciduousTree(variant: number): BakedSprite {
        const v = Math.abs(variant) % 6;
        const key = `deciduous_${v}`;
        const P = this.P;
        const isAutumn = v === 4;
        const isGolden = v === 5;
        const w = 64 * P;
        const h = 78 * P;
        const ax = Math.floor(w / 2);
        const ay = h - 3 * P;

        return this.getOrBake(key, w, h, ax, ay, (ctx) => {
            const trunkH = (26 + (v % 3) * 4) * P;

            // Ground shadow
            ctx.fillStyle = 'rgba(7, 13, 10, 0.35)';
            ctx.fillRect(ax - 18 * P, ay - P, 36 * P, 3 * P);

            // Organic trunk with roots & forks
            ctx.fillStyle = '#1d1512';
            ctx.fillRect(ax - 4 * P, ay - trunkH, 8 * P, trunkH + P);
            ctx.fillRect(ax - 7 * P, ay - 3 * P, 14 * P, 3 * P);
            ctx.fillStyle = '#3c2b21';
            ctx.fillRect(ax - 3 * P, ay - trunkH, 6 * P, trunkH);
            ctx.fillStyle = '#543d2e';
            ctx.fillRect(ax - 3 * P, ay - trunkH + P, 2 * P, trunkH - 2 * P);

            // Main spreading branches into canopy
            ctx.fillStyle = '#31231b';
            ctx.fillRect(ax - 11 * P, ay - trunkH - 3 * P, 9 * P, 3 * P);
            ctx.fillRect(ax + 2 * P, ay - trunkH - 5 * P, 10 * P, 3 * P);

            // Multi-hue leaf palette (slightly atmospheric midground saturation)
            const outline = isAutumn ? '#2b1811' : '#112117';
            const shadow = isAutumn ? '#5c311a' : (isGolden ? '#4c5722' : '#1c3b27');
            const mid = isAutumn ? '#8c4b23' : (isGolden ? '#73822e' : '#2d5939');
            const light = isAutumn ? '#bd7033' : (isGolden ? '#9aa842' : '#4a7d4c');
            const crownY = ay - trunkH - 6 * P;

            // 6 layered asymmetrical foliage puffs for lush 16-bit canopy
            const clusters = [
                { dx: -13, dy: 2, rx: 11, ry: 8 },
                { dx: 13, dy: 3, rx: 11, ry: 8 },
                { dx: 0, dy: 4, rx: 14, ry: 9 },
                { dx: -9, dy: -8, rx: 12, ry: 9 },
                { dx: 9, dy: -7, rx: 11, ry: 8 },
                { dx: -1, dy: -15, rx: 11, ry: 8 }
            ];

            for (const c of clusters) {
                drawShadedFoliagePuff(
                    ctx,
                    ax + c.dx * P,
                    crownY + c.dy * P,
                    c.rx,
                    c.ry,
                    P,
                    shadow,
                    mid,
                    light,
                    outline
                );
            }

            // Tiny dappled sky holes & sunlit leaf speckles
            ctx.fillStyle = light;
            for (let i = 0; i < 16; i++) {
                const lx = Math.round((deterministicHash(i * 7.3 + v) - 0.5) * 32) * P;
                const ly = Math.round((deterministicHash(i * 11.7 + v) - 0.6) * 24) * P;
                ctx.fillRect(ax + lx, crownY + ly, P, P);
            }
        });
    }

    public getBirchTree(variant: number): BakedSprite {
        const v = Math.abs(variant) % 4;
        const key = `birch_${v}`;
        const P = this.P;
        const w = 44 * P;
        const h = 76 * P;
        const ax = Math.floor(w / 2);
        const ay = h - 3 * P;

        return this.getOrBake(key, w, h, ax, ay, (ctx) => {
            const trunkH = (36 + (v % 3) * 4) * P;

            ctx.fillStyle = 'rgba(7, 13, 10, 0.30)';
            ctx.fillRect(ax - 9 * P, ay - P, 18 * P, 2 * P);

            // Slender white bark trunk with dark horizontal lenticels
            ctx.fillStyle = '#242926';
            ctx.fillRect(ax - 2 * P, ay - trunkH, 5 * P, trunkH + P);
            ctx.fillStyle = '#d4dcd4';
            ctx.fillRect(ax - P, ay - trunkH, 3 * P, trunkH);
            ctx.fillStyle = '#adb8ae';
            ctx.fillRect(ax + P, ay - trunkH, P, trunkH);

            ctx.fillStyle = '#2b302d';
            for (let ty = ay - 4 * P; ty > ay - trunkH + 4 * P; ty -= 4 * P) {
                const off = ((ty / P) % 3 === 0) ? -P : 0;
                ctx.fillRect(ax + off, ty, 2 * P, P);
            }

            const crownY = ay - trunkH + 2 * P;
            const clusters = [
                { dx: -7, dy: 2, rx: 8, ry: 6 },
                { dx: 8, dy: 0, rx: 8, ry: 6 },
                { dx: 0, dy: -6, rx: 10, ry: 8 },
                { dx: -4, dy: -13, rx: 7, ry: 6 },
                { dx: 5, dy: -12, rx: 7, ry: 5 }
            ];
            for (const c of clusters) {
                drawShadedFoliagePuff(
                    ctx,
                    ax + c.dx * P,
                    crownY + c.dy * P,
                    c.rx,
                    c.ry,
                    P,
                    '#294a2e',
                    '#447342',
                    v % 2 === 0 ? '#74a352' : '#8cb359',
                    '#172b1c'
                );
            }
        });
    }

    public getVillageHouse(variant: number, lit: boolean): BakedSprite {
        const v = Math.abs(variant) % 4;
        const key = `village_${v}_${lit ? 1 : 0}`;
        const P = this.P;
        const w = 74 * P;
        const h = 68 * P;
        const ax = Math.floor(w / 2);
        const ay = h - 2 * P;

        return this.getOrBake(key, w, h, ax, ay, (ctx) => {
            const houseW = 54 * P;
            const houseH = 34 * P;
            const x0 = ax - Math.floor(houseW / 2);
            const yTop = ay - houseH;

            // Contact shadow
            ctx.fillStyle = 'rgba(6, 10, 8, 0.42)';
            ctx.fillRect(x0 - 3 * P, ay - P, houseW + 6 * P, 3 * P);

            // Stone masonry foundation plinth
            ctx.fillStyle = '#25292e';
            ctx.fillRect(x0 - P, ay - 7 * P, houseW + 2 * P, 7 * P);
            ctx.fillStyle = '#4c5359';
            ctx.fillRect(x0, ay - 6 * P, houseW, 6 * P);
            ctx.fillStyle = '#656e75';
            for (let sx = x0 + P; sx < x0 + houseW - 3 * P; sx += 6 * P) {
                ctx.fillRect(sx, ay - 5 * P, 4 * P, 2 * P);
                ctx.fillRect(sx + 2 * P, ay - 2 * P, 3 * P, P);
            }

            // Warm cream / ochre plaster wall (atmospherically muted behind foreground trail)
            const wallCols = ['#cfc5b4', '#c7baa2', '#d4c8b8', '#c4b59b'];
            ctx.fillStyle = '#1b1612';
            ctx.fillRect(x0 - P, yTop, houseW + 2 * P, houseH - 6 * P);
            ctx.fillStyle = wallCols[v];
            ctx.fillRect(x0, yTop, houseW, houseH - 6 * P);
            // Right-side wall shading
            ctx.fillStyle = 'rgba(20, 18, 16, 0.14)';
            ctx.fillRect(x0 + Math.floor(houseW * 0.65), yTop, Math.ceil(houseW * 0.35), houseH - 6 * P);

            // Half-timber (Fachwerk) dark oak beams
            ctx.fillStyle = '#3b281c';
            ctx.fillRect(x0, yTop, 2 * P, houseH - 6 * P);
            ctx.fillRect(x0 + houseW - 2 * P, yTop, 2 * P, houseH - 6 * P);
            ctx.fillRect(x0 + 18 * P, yTop, 2 * P, houseH - 6 * P);
            ctx.fillRect(x0 + 36 * P, yTop, 2 * P, houseH - 6 * P);
            ctx.fillRect(x0, yTop + 13 * P, houseW, 2 * P);
            ctx.fillRect(x0, yTop, houseW, 2 * P);

            // Diagonal Fachwerk braces
            for (let b = 0; b < 5; b++) {
                ctx.fillRect(x0 + (2 + b) * P, yTop + (12 - b * 2) * P, 2 * P, 2 * P);
                ctx.fillRect(x0 + houseW - (4 + b) * P, yTop + (12 - b * 2) * P, 2 * P, 2 * P);
            }

            // Arched oak front door + small stone step
            const doorX = x0 + 6 * P;
            ctx.fillStyle = '#261811';
            ctx.fillRect(doorX - P, ay - 16 * P, 10 * P, 16 * P);
            ctx.fillStyle = '#5c3a24';
            ctx.fillRect(doorX, ay - 15 * P, 8 * P, 15 * P);
            ctx.fillStyle = '#734a2e';
            ctx.fillRect(doorX + P, ay - 14 * P, 3 * P, 13 * P);
            ctx.fillStyle = '#d4b86a';
            ctx.fillRect(doorX + 6 * P, ay - 8 * P, P, P);

            // Mullioned windows with shutters & flower boxes
            const drawWindow = (wx: number, wy: number) => {
                // Wooden shutters
                ctx.fillStyle = v % 2 === 0 ? '#2f523a' : '#6e322a';
                ctx.fillRect(wx - 2 * P, wy, 2 * P, 8 * P);
                ctx.fillRect(wx + 8 * P, wy, 2 * P, 8 * P);
                // Frame
                ctx.fillStyle = '#291c15';
                ctx.fillRect(wx, wy, 8 * P, 8 * P);
                // Glass (warm glowing interior at dusk/night)
                ctx.fillStyle = lit ? '#ffcf66' : '#35505e';
                ctx.fillRect(wx + P, wy + P, 6 * P, 6 * P);
                if (lit) {
                    ctx.fillStyle = '#fff1b8';
                    ctx.fillRect(wx + P, wy + P, 3 * P, 3 * P);
                } else {
                    ctx.fillStyle = '#5e8191';
                    ctx.fillRect(wx + P, wy + P, 2 * P, 3 * P);
                }
                // Cross mullions
                ctx.fillStyle = '#3b281c';
                ctx.fillRect(wx + 3.5 * P, wy, P, 8 * P);
                ctx.fillRect(wx, wy + 3.5 * P, 8 * P, P);
                // Red geranium flower box beneath sill
                ctx.fillStyle = '#4a3122';
                ctx.fillRect(wx - P, wy + 8 * P, 10 * P, 2 * P);
                ctx.fillStyle = '#336139';
                ctx.fillRect(wx, wy + 7 * P, 8 * P, P);
                ctx.fillStyle = '#d94848';
                ctx.fillRect(wx + P, wy + 7 * P, 2 * P, P);
                ctx.fillRect(wx + 5 * P, wy + 7 * P, 2 * P, P);
            };

            drawWindow(x0 + 6 * P, yTop + 3 * P);
            drawWindow(x0 + 23 * P, yTop + 3 * P);
            drawWindow(x0 + 40 * P, yTop + 3 * P);
            drawWindow(x0 + 23 * P, yTop + 17 * P);
            drawWindow(x0 + 40 * P, yTop + 17 * P);

            // Stone chimney behind roof
            const chimX = x0 + 38 * P;
            ctx.fillStyle = '#252a30';
            ctx.fillRect(chimX - P, yTop - 25 * P, 8 * P, 14 * P);
            ctx.fillStyle = '#4c545c';
            ctx.fillRect(chimX, yTop - 24 * P, 6 * P, 12 * P);
            ctx.fillStyle = '#68717a';
            ctx.fillRect(chimX - P, yTop - 26 * P, 8 * P, 2 * P);

            // Steep shingled gable roof
            const roofPalettes = [
                { base: '#7d3428', light: '#9e4736', shadow: '#5e251c' },
                { base: '#5e402b', light: '#7a553a', shadow: '#422c1d' },
                { base: '#45515c', light: '#5c6b78', shadow: '#303942' },
                { base: '#873d2a', light: '#ab5138', shadow: '#632a1c' }
            ];
            const rp = roofPalettes[v];
            drawGabledPixelRoof(ctx, x0 - 4 * P, yTop + P, 62, 22, P, rp.base, rp.light, rp.shadow);
        });
    }

    public getCityBuilding(variant: number, lit: boolean): BakedSprite {
        const v = Math.abs(variant) % 4;
        const key = `city_${v}_${lit ? 1 : 0}`;
        const P = this.P;
        const stories = 3 + (v % 2);
        const w = 72 * P;
        const h = (stories * 18 + 30) * P;
        const ax = Math.floor(w / 2);
        const ay = h - 2 * P;

        return this.getOrBake(key, w, h, ax, ay, (ctx) => {
            const bw = 56 * P;
            const bh = stories * 18 * P;
            const x0 = ax - Math.floor(bw / 2);
            const yTop = ay - bh;

            const palettes = [
                { wall: '#66717a', shade: '#4e5861', trim: '#8b969e', awning: '#a83c32' },
                { wall: '#8f5d4d', shade: '#704538', trim: '#b88b7a', awning: '#2f6e52' },
                { wall: '#8a806e', shade: '#6b6254', trim: '#b0a692', awning: '#3b6285' },
                { wall: '#546370', shade: '#3f4c57', trim: '#788896', awning: '#a6762e' }
            ];
            const pal = palettes[v];

            // Contact shadow
            ctx.fillStyle = 'rgba(6, 10, 12, 0.44)';
            ctx.fillRect(x0 - 2 * P, ay - P, bw + 4 * P, 3 * P);

            // Building body
            ctx.fillStyle = '#181c20';
            ctx.fillRect(x0 - P, yTop, bw + 2 * P, bh);
            ctx.fillStyle = pal.wall;
            ctx.fillRect(x0, yTop, bw, bh);
            ctx.fillStyle = pal.shade;
            ctx.fillRect(x0 + Math.floor(bw * 0.72), yTop, Math.ceil(bw * 0.28), bh);

            // Stone cornice moldings between floors
            for (let s = 1; s <= stories; s++) {
                const fy = ay - s * 18 * P;
                ctx.fillStyle = pal.trim;
                ctx.fillRect(x0 - P, fy, bw + 2 * P, 2 * P);
                ctx.fillStyle = '#252b30';
                ctx.fillRect(x0 - P, fy + 2 * P, bw + 2 * P, P);
            }

            // Ground-floor shopfront + striped awning + display window
            ctx.fillStyle = '#2a3036';
            ctx.fillRect(x0, ay - 16 * P, bw, 16 * P);
            // Door
            ctx.fillStyle = '#1a1f24';
            ctx.fillRect(x0 + 5 * P, ay - 13 * P, 9 * P, 13 * P);
            ctx.fillStyle = lit ? '#ffd980' : '#3a4e5c';
            ctx.fillRect(x0 + 7 * P, ay - 11 * P, 5 * P, 6 * P);
            // Wide café/bakery showcase window
            ctx.fillStyle = '#171c20';
            ctx.fillRect(x0 + 18 * P, ay - 12 * P, 32 * P, 10 * P);
            ctx.fillStyle = lit ? '#ffcf66' : '#3d5866';
            ctx.fillRect(x0 + 19 * P, ay - 11 * P, 30 * P, 8 * P);
            if (lit) {
                ctx.fillStyle = '#fff1b8';
                ctx.fillRect(x0 + 21 * P, ay - 10 * P, 10 * P, 4 * P);
            }

            // Striped canvas awning
            for (let axPx = x0 + 3 * P; axPx < x0 + bw - 3 * P; axPx += 4 * P) {
                ctx.fillStyle = ((axPx / P) % 8 === 0) ? '#f0e6d2' : pal.awning;
                ctx.fillRect(axPx, ay - 16 * P, 4 * P, 4 * P);
                ctx.fillStyle = 'rgba(0,0,0,0.22)';
                ctx.fillRect(axPx, ay - 13 * P, 4 * P, P);
            }

            // Upper-story tall arched/mullioned windows
            for (let st = 1; st < stories; st++) {
                const wy = ay - st * 18 * P - 13 * P;
                for (let col = 0; col < 4; col++) {
                    const wx = x0 + 5 * P + col * 12 * P;
                    const winLit = lit && deterministicHash(v * 13 + st * 7 + col * 3) > 0.30;
                    ctx.fillStyle = '#20262b';
                    ctx.fillRect(wx, wy, 8 * P, 10 * P);
                    ctx.fillStyle = winLit ? '#ffcf66' : '#2e4452';
                    ctx.fillRect(wx + P, wy + P, 6 * P, 8 * P);
                    if (winLit) {
                        ctx.fillStyle = '#fff0b3';
                        ctx.fillRect(wx + P, wy + P, 3 * P, 4 * P);
                    }
                    ctx.fillStyle = pal.trim;
                    ctx.fillRect(wx - P, wy + 10 * P, 10 * P, P);
                    ctx.fillStyle = '#20262b';
                    ctx.fillRect(wx + 3.5 * P, wy, P, 10 * P);
                    ctx.fillRect(wx, wy + 4 * P, 8 * P, P);
                }
            }

            // Mansard / stepped European old-town roof
            drawGabledPixelRoof(ctx, x0 - 2 * P, yTop, 60, 16, P, '#363f4a', '#4d5866', '#252c33');

            // Wrought-iron streetlamp standing left of storefront
            const lampX = x0 - 6 * P;
            ctx.fillStyle = '#181d21';
            ctx.fillRect(lampX, ay - 22 * P, 2 * P, 22 * P);
            ctx.fillRect(lampX - P, ay - 3 * P, 4 * P, 3 * P);
            ctx.fillRect(lampX - P, ay - 24 * P, 4 * P, 2 * P);
            ctx.fillStyle = lit ? '#ffe082' : '#9eb3bd';
            ctx.fillRect(lampX - P, ay - 23 * P, 4 * P, 3 * P);
        });
    }

    public getAlpineRockOrCairn(variant: number, hasSnow: boolean): BakedSprite {
        const v = Math.abs(variant) % 5;
        const key = `alpine_${v}_${hasSnow ? 1 : 0}`;
        const P = this.P;
        const isCairn = v === 0;
        const w = 36 * P;
        const h = 32 * P;
        const ax = Math.floor(w / 2);
        const ay = h - 2 * P;

        return this.getOrBake(key, w, h, ax, ay, (ctx) => {
            ctx.fillStyle = 'rgba(7, 11, 14, 0.38)';
            ctx.fillRect(ax - 12 * P, ay - P, 24 * P, 2 * P);

            if (isCairn) {
                // Authentic Alpine Steinmännchen + painted Red-White-Red trail blaze!
                const stones = [
                    { y: 0, rx: 7, ry: 3, col: '#4a5761' },
                    { y: -5, rx: 5, ry: 2, col: '#637380' },
                    { y: -9, rx: 4, ry: 2, col: '#7b8c99' },
                    { y: -13, rx: 2, ry: 2, col: '#95a7b5' }
                ];
                for (const s of stones) {
                    drawPixelEllipse(ctx, ax, ay + s.y * P - 2 * P, s.rx + 1, s.ry + 1, P, '#1c242b');
                    drawPixelEllipse(ctx, ax, ay + s.y * P - 2 * P, s.rx, s.ry, P, s.col);
                    ctx.fillStyle = '#b4c5d1';
                    ctx.fillRect(ax - Math.max(1, s.rx - 2) * P, ay + (s.y - s.ry) * P - P, Math.max(2, s.rx) * P, P);
                }
                // Classic Austrian/Alpine Red-White-Red painted trail blaze!
                ctx.fillStyle = '#d93829';
                ctx.fillRect(ax - 3 * P, ay - 6 * P, 6 * P, P);
                ctx.fillStyle = '#f5f7f8';
                ctx.fillRect(ax - 3 * P, ay - 5 * P, 6 * P, P);
                ctx.fillStyle = '#d93829';
                ctx.fillRect(ax - 3 * P, ay - 4 * P, 6 * P, P);
            } else {
                const rockH = 11 + (v % 3) * 4;
                const rockW = 10 + (v % 2) * 3;
                for (let r = 0; r < rockH; r++) {
                    const frac = r / rockH;
                    const halfW = Math.max(2, Math.round(rockW * (1 - frac * 0.72)));
                    const shift = Math.round(Math.sin(r * 0.6 + v) * 1.2);
                    const ry = ay - (r + 1) * P;
                    ctx.fillStyle = '#182129';
                    ctx.fillRect(ax + (shift - halfW - 1) * P, ry, (halfW * 2 + 2) * P, P);
                    ctx.fillStyle = '#364652';
                    ctx.fillRect(ax + (shift - halfW) * P, ry, halfW * 2 * P, P);
                    ctx.fillStyle = '#5a6e7d';
                    ctx.fillRect(ax + (shift - halfW) * P, ry, Math.max(2 * P, halfW * P), P);
                    if (hasSnow && r >= rockH - 3) {
                        ctx.fillStyle = '#dceef5';
                        ctx.fillRect(ax + (shift - halfW) * P, ry, halfW * 2 * P, P);
                    }
                }
            }
        });
    }

    public getPastureFence(): BakedSprite {
        const P = this.P;
        const w = 38 * P;
        const h = 16 * P;
        const ax = Math.floor(w / 2);
        const ay = h - 2 * P;

        return this.getOrBake('pasture_fence', w, h, ax, ay, (ctx) => {
            // Left & right weathered wooden posts
            for (const dx of [-13, 0, 13]) {
                ctx.fillStyle = '#261912';
                ctx.fillRect(ax + dx * P - P, ay - 11 * P, 4 * P, 11 * P);
                ctx.fillStyle = '#5c3f2b';
                ctx.fillRect(ax + dx * P, ay - 10 * P, 2 * P, 10 * P);
                ctx.fillStyle = '#7a563c';
                ctx.fillRect(ax + dx * P, ay - 10 * P, P, 9 * P);
            }
            // Horizontal rails
            for (const railY of [ay - 8 * P, ay - 4 * P]) {
                ctx.fillStyle = '#261912';
                ctx.fillRect(ax - 16 * P, railY - P, 34 * P, 3 * P);
                ctx.fillStyle = '#7a583d';
                ctx.fillRect(ax - 15 * P, railY, 32 * P, P);
                ctx.fillStyle = '#99714f';
                ctx.fillRect(ax - 15 * P, railY, 32 * P, Math.max(1, Math.floor(P * 0.5)));
            }
        });
    }
}

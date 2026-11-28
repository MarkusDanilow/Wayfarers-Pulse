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

    public getVillageHouse(variant: number, lit: boolean, decayed = false): BakedSprite {
        const v = Math.abs(variant) % 4;
        const key = `village_${v}_${lit ? 1 : 0}_${decayed ? 1 : 0}`;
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
            ctx.fillStyle = decayed ? '#3e4347' : '#4c5359';
            ctx.fillRect(x0, ay - 6 * P, houseW, 6 * P);
            ctx.fillStyle = decayed ? '#52585c' : '#656e75';
            for (let sx = x0 + P; sx < x0 + houseW - 3 * P; sx += 6 * P) {
                ctx.fillRect(sx, ay - 5 * P, 4 * P, 2 * P);
                ctx.fillRect(sx + 2 * P, ay - 2 * P, 3 * P, P);
            }

            // Plaster wall (restored cream/ochre vs. weathered stained/peeling plaster when decayed!)
            const wallCols = decayed
                ? ['#9e9585', '#8f8878', '#a39886', '#8a8477']
                : ['#cfc5b4', '#c7baa2', '#d4c8b8', '#c4b59b'];
            ctx.fillStyle = '#1b1612';
            ctx.fillRect(x0 - P, yTop, houseW + 2 * P, houseH - 6 * P);
            ctx.fillStyle = wallCols[v];
            ctx.fillRect(x0, yTop, houseW, houseH - 6 * P);
            // Right-side wall shading
            ctx.fillStyle = 'rgba(20, 18, 16, 0.16)';
            ctx.fillRect(x0 + Math.floor(houseW * 0.65), yTop, Math.ceil(houseW * 0.35), houseH - 6 * P);

            if (decayed) {
                // Exposed red brick patches where plaster has crumbled away + damp stains
                ctx.fillStyle = '#733b2e';
                ctx.fillRect(x0 + 19 * P, yTop + 16 * P, 7 * P, 5 * P);
                ctx.fillRect(x0 + 4 * P, yTop + 6 * P, 5 * P, 4 * P);
                ctx.fillStyle = '#522920';
                ctx.fillRect(x0 + 21 * P, yTop + 18 * P, 3 * P, P);
                ctx.fillRect(x0 + 20 * P, yTop + 20 * P, 4 * P, P);
                // Damp greenish grime rising from foundation
                ctx.fillStyle = 'rgba(42, 61, 36, 0.45)';
                ctx.fillRect(x0, ay - 10 * P, houseW, 4 * P);
                // Jagged wall crack
                ctx.fillStyle = '#29221d';
                ctx.fillRect(x0 + 33 * P, yTop + 5 * P, P, 4 * P);
                ctx.fillRect(x0 + 34 * P, yTop + 9 * P, P, 5 * P);
                ctx.fillRect(x0 + 33 * P, yTop + 14 * P, P, 3 * P);
            }

            // Half-timber (Fachwerk) oak beams (more weathered dark grey-brown when decayed)
            ctx.fillStyle = decayed ? '#2b2019' : '#3b281c';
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

            // Arched oak front door
            const doorX = x0 + 6 * P;
            ctx.fillStyle = '#261811';
            ctx.fillRect(doorX - P, ay - 16 * P, 10 * P, 16 * P);
            ctx.fillStyle = decayed ? '#453226' : '#5c3a24';
            ctx.fillRect(doorX, ay - 15 * P, 8 * P, 15 * P);
            ctx.fillStyle = decayed ? '#574030' : '#734a2e';
            ctx.fillRect(doorX + P, ay - 14 * P, 3 * P, 13 * P);
            ctx.fillStyle = '#d4b86a';
            ctx.fillRect(doorX + 6 * P, ay - 8 * P, P, P);

            // Mullioned windows (restored with geraniums vs. boarded/dark crooked shutters when decayed)
            const drawWindow = (wx: number, wy: number, idx: number) => {
                const isBoarded = decayed && (idx === 1 || idx === 4);
                const isLitWin = lit && (!decayed || idx === 3);

                // Wooden shutters (crooked/missing on decayed houses)
                ctx.fillStyle = decayed ? '#3b3b34' : (v % 2 === 0 ? '#2f523a' : '#6e322a');
                if (!decayed || idx % 2 === 0) {
                    ctx.fillRect(wx - 2 * P, wy + (decayed ? P : 0), 2 * P, 8 * P);
                }
                ctx.fillRect(wx + 8 * P, wy, 2 * P, 8 * P);

                // Frame
                ctx.fillStyle = '#291c15';
                ctx.fillRect(wx, wy, 8 * P, 8 * P);
                // Glass
                ctx.fillStyle = isBoarded ? '#1a1715' : (isLitWin ? '#ffcf66' : (decayed ? '#1d262b' : '#35505e'));
                ctx.fillRect(wx + P, wy + P, 6 * P, 6 * P);

                if (isBoarded) {
                    // Nailed wooden boards across abandoned window!
                    ctx.fillStyle = '#6b4f35';
                    ctx.fillRect(wx, wy + 2 * P, 8 * P, 2 * P);
                    ctx.fillRect(wx + P, wy + 5 * P, 7 * P, 2 * P);
                    ctx.fillStyle = '#473322';
                    ctx.fillRect(wx + P, wy + 2 * P, P, P);
                    ctx.fillRect(wx + 6 * P, wy + 5 * P, P, P);
                } else if (isLitWin) {
                    ctx.fillStyle = '#fff1b8';
                    ctx.fillRect(wx + P, wy + P, 3 * P, 3 * P);
                } else if (!decayed) {
                    ctx.fillStyle = '#5e8191';
                    ctx.fillRect(wx + P, wy + P, 2 * P, 3 * P);
                }

                // Cross mullions
                if (!isBoarded) {
                    ctx.fillStyle = '#3b281c';
                    ctx.fillRect(wx + 3.5 * P, wy, P, 8 * P);
                    ctx.fillRect(wx, wy + 3.5 * P, 8 * P, P);
                }

                // Flower boxes only on well-kept houses
                if (!decayed) {
                    ctx.fillStyle = '#4a3122';
                    ctx.fillRect(wx - P, wy + 8 * P, 10 * P, 2 * P);
                    ctx.fillStyle = '#336139';
                    ctx.fillRect(wx, wy + 7 * P, 8 * P, P);
                    ctx.fillStyle = '#d94848';
                    ctx.fillRect(wx + P, wy + 7 * P, 2 * P, P);
                    ctx.fillRect(wx + 5 * P, wy + 7 * P, 2 * P, P);
                }
            };

            drawWindow(x0 + 6 * P, yTop + 3 * P, 0);
            drawWindow(x0 + 23 * P, yTop + 3 * P, 1);
            drawWindow(x0 + 40 * P, yTop + 3 * P, 2);
            drawWindow(x0 + 23 * P, yTop + 17 * P, 3);
            drawWindow(x0 + 40 * P, yTop + 17 * P, 4);

            // Creeping wild ivy & weeds climbing the corner of decayed farmhouses!
            if (decayed) {
                ctx.fillStyle = '#244527';
                for (let iy = ay - 3 * P; iy > yTop + 6 * P; iy -= 3 * P) {
                    const iw = (3 + ((iy / P) % 3)) * P;
                    ctx.fillRect(x0 + houseW - iw, iy, iw, 3 * P);
                }
                ctx.fillStyle = '#3a6635';
                ctx.fillRect(x0 + houseW - 4 * P, ay - 9 * P, 2 * P, 4 * P);
                ctx.fillRect(x0 + 2 * P, ay - 4 * P, 6 * P, 4 * P);
                ctx.fillRect(x0 + 32 * P, ay - 3 * P, 7 * P, 3 * P);
            }

            // Stone chimney behind roof
            const chimX = x0 + 38 * P;
            ctx.fillStyle = '#252a30';
            ctx.fillRect(chimX - P, yTop - 25 * P, 8 * P, 14 * P);
            ctx.fillStyle = '#4c545c';
            ctx.fillRect(chimX, yTop - 24 * P, 6 * P, 12 * P);
            ctx.fillStyle = '#68717a';
            ctx.fillRect(chimX - P, yTop - 26 * P, 8 * P, 2 * P);

            // Steep shingled gable roof (missing tiles & mossy patches when decayed!)
            const roofPalettes = decayed
                ? [
                    { base: '#59342c', light: '#6e4238', shadow: '#3d221c' },
                    { base: '#4a3a2e', light: '#5c493b', shadow: '#30251d' },
                    { base: '#3b4247', light: '#4d565c', shadow: '#272c30' },
                    { base: '#5e392d', light: '#734839', shadow: '#3d241c' }
                ]
                : [
                    { base: '#7d3428', light: '#9e4736', shadow: '#5e251c' },
                    { base: '#5e402b', light: '#7a553a', shadow: '#422c1d' },
                    { base: '#45515c', light: '#5c6b78', shadow: '#303942' },
                    { base: '#873d2a', light: '#ab5138', shadow: '#632a1c' }
                ];
            const rp = roofPalettes[v];
            drawGabledPixelRoof(ctx, x0 - 4 * P, yTop + P, 62, 22, P, rp.base, rp.light, rp.shadow);

            if (decayed) {
                // Dark broken roof-tile holes revealing attic rafters + mossy shingle streaks
                ctx.fillStyle = '#14110f';
                ctx.fillRect(x0 + 11 * P, yTop - 9 * P, 6 * P, 4 * P);
                ctx.fillRect(x0 + 31 * P, yTop - 13 * P, 5 * P, 3 * P);
                ctx.fillStyle = '#3a2b20';
                ctx.fillRect(x0 + 13 * P, yTop - 9 * P, P, 4 * P);
                ctx.fillStyle = '#385730';
                ctx.fillRect(x0 + 22 * P, yTop - 5 * P, 8 * P, 3 * P);
                ctx.fillRect(x0 + 4 * P, yTop - 3 * P, 6 * P, 2 * P);
            }
        });
    }

    public getCityBuilding(variant: number, lit: boolean, gritty = false): BakedSprite {
        const v = Math.abs(variant) % 4;
        const key = `city_${v}_${lit ? 1 : 0}_${gritty ? 1 : 0}`;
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

            const palettes = gritty
                ? [
                    { wall: '#545b61', shade: '#3e444a', trim: '#6d747a', awning: '#633c36' },
                    { wall: '#6b534a', shade: '#4f3c35', trim: '#826a61', awning: '#3c4f45' },
                    { wall: '#66635b', shade: '#4d4a44', trim: '#7d7a70', awning: '#44505c' },
                    { wall: '#485259', shade: '#353d42', trim: '#5f6b73', awning: '#5c4b34' }
                ]
                : [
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

            // Gritty weathering: rain-water soot streaks, cracks & peeling plaster patches!
            if (gritty) {
                ctx.fillStyle = 'rgba(18, 22, 24, 0.30)';
                ctx.fillRect(x0 + 6 * P, yTop + 4 * P, 5 * P, bh - 20 * P);
                ctx.fillRect(x0 + 34 * P, yTop + 12 * P, 6 * P, bh - 28 * P);
                // Crumbled plaster exposing old dark brickwork
                ctx.fillStyle = '#63382c';
                ctx.fillRect(x0 + 18 * P, yTop + 20 * P, 8 * P, 6 * P);
                ctx.fillStyle = '#42241c';
                ctx.fillRect(x0 + 19 * P, yTop + 22 * P, 6 * P, P);
                ctx.fillRect(x0 + 21 * P, yTop + 24 * P, 4 * P, P);
                // Rusted vertical metal drainpipe on right edge
                ctx.fillStyle = '#4a3529';
                ctx.fillRect(x0 + bw - 3 * P, yTop, 2 * P, bh);
                ctx.fillStyle = '#7a4528';
                ctx.fillRect(x0 + bw - 3 * P, yTop + 14 * P, 2 * P, 5 * P);
                ctx.fillRect(x0 + bw - 3 * P, ay - 22 * P, 2 * P, 6 * P);
            }

            // Stone cornice moldings between floors
            for (let s = 1; s <= stories; s++) {
                const fy = ay - s * 18 * P;
                ctx.fillStyle = pal.trim;
                ctx.fillRect(x0 - P, fy, bw + 2 * P, 2 * P);
                ctx.fillStyle = '#252b30';
                ctx.fillRect(x0 - P, fy + 2 * P, bw + 2 * P, P);
            }

            // Ground-floor shopfront (restored café vs. shuttered gritty storefront with graffiti + trash bin!)
            ctx.fillStyle = '#2a3036';
            ctx.fillRect(x0, ay - 16 * P, bw, 16 * P);
            // Door
            ctx.fillStyle = '#1a1f24';
            ctx.fillRect(x0 + 5 * P, ay - 13 * P, 9 * P, 13 * P);
            ctx.fillStyle = (lit && !gritty) ? '#ffd980' : '#26333d';
            ctx.fillRect(x0 + 7 * P, ay - 11 * P, 5 * P, 6 * P);

            if (gritty) {
                // Corrugated steel roll-down shutter over vacant storefront
                ctx.fillStyle = '#474f57';
                ctx.fillRect(x0 + 18 * P, ay - 12 * P, 32 * P, 12 * P);
                ctx.fillStyle = '#333940';
                for (let sy = ay - 11 * P; sy < ay; sy += 2 * P) {
                    ctx.fillRect(x0 + 18 * P, sy, 32 * P, P);
                }
                // Authentic vibrant pixel street graffiti tag across shutter & wall!
                const tagCols = ['#e63946', '#4da6ff', '#ffd166', '#8cb369'];
                ctx.fillStyle = tagCols[v % tagCols.length];
                ctx.fillRect(x0 + 21 * P, ay - 9 * P, 6 * P, 2 * P);
                ctx.fillRect(x0 + 22 * P, ay - 7 * P, 4 * P, 3 * P);
                ctx.fillRect(x0 + 28 * P, ay - 10 * P, 2 * P, 6 * P);
                ctx.fillStyle = tagCols[(v + 1) % tagCols.length];
                ctx.fillRect(x0 + 31 * P, ay - 8 * P, 8 * P, 2 * P);
                ctx.fillRect(x0 + 34 * P, ay - 6 * P, 6 * P, 2 * P);
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(x0 + 23 * P, ay - 8 * P, 2 * P, P);
                ctx.fillRect(x0 + 33 * P, ay - 7 * P, 2 * P, P);

                // Battered green street dumpster / overflowing trash bin on sidewalk!
                ctx.fillStyle = '#181c20';
                ctx.fillRect(x0 + 46 * P, ay - 8 * P, 9 * P, 8 * P);
                ctx.fillStyle = '#334d3d';
                ctx.fillRect(x0 + 47 * P, ay - 7 * P, 7 * P, 6 * P);
                ctx.fillStyle = '#25382c';
                ctx.fillRect(x0 + 46 * P, ay - 9 * P, 8 * P, 2 * P);
                // Trash bag & litter beside bin
                ctx.fillStyle = '#1e2429';
                ctx.fillRect(x0 + 42 * P, ay - 4 * P, 4 * P, 4 * P);
                ctx.fillStyle = '#c4baa8';
                ctx.fillRect(x0 + 39 * P, ay - P, 2 * P, P);
            } else {
                // Wide lit café/bakery showcase window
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
            }

            // Upper-story windows (dark / broken / dirty streaks on gritty buildings)
            for (let st = 1; st < stories; st++) {
                const wy = ay - st * 18 * P - 13 * P;
                for (let col = 0; col < 4; col++) {
                    const wx = x0 + 5 * P + col * 12 * P;
                    const winLit = lit && deterministicHash(v * 13 + st * 7 + col * 3) > (gritty ? 0.65 : 0.30);
                    ctx.fillStyle = '#20262b';
                    ctx.fillRect(wx, wy, 8 * P, 10 * P);
                    ctx.fillStyle = winLit ? '#ffcf66' : (gritty ? '#1d272e' : '#2e4452');
                    ctx.fillRect(wx + P, wy + P, 6 * P, 8 * P);
                    if (winLit) {
                        ctx.fillStyle = '#fff0b3';
                        ctx.fillRect(wx + P, wy + P, 3 * P, 4 * P);
                    } else if (gritty && (st + col) % 3 === 0) {
                        // Cracked dark upper window pane
                        ctx.fillStyle = '#0c1014';
                        ctx.fillRect(wx + 3 * P, wy + 2 * P, 3 * P, 4 * P);
                    }
                    ctx.fillStyle = pal.trim;
                    ctx.fillRect(wx - P, wy + 10 * P, 10 * P, P);
                    // Rain soot drip beneath window sill
                    if (gritty) {
                        ctx.fillStyle = 'rgba(15, 18, 20, 0.38)';
                        ctx.fillRect(wx, wy + 11 * P, 8 * P, 3 * P);
                    }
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
            ctx.fillStyle = (lit && !gritty) ? '#ffe082' : (lit ? '#bfa76a' : '#85969e');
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

    /**
     * Authentic thru-hiking forest imperfections: snapped windthrow stumps, mossy fallen logs,
     * and bleached deadwood snags (Totholz).
     */
    public getDeadwoodOrStump(variant: number): BakedSprite {
        const v = Math.abs(variant) % 3;
        const key = `deadwood_${v}`;
        const P = this.P;
        const w = 44 * P;
        const h = (v === 2 ? 56 : 24) * P;
        const ax = Math.floor(w / 2);
        const ay = h - 2 * P;

        return this.getOrBake(key, w, h, ax, ay, (ctx) => {
            ctx.fillStyle = 'rgba(7, 11, 9, 0.36)';
            ctx.fillRect(ax - 14 * P, ay - P, 28 * P, 2 * P);

            if (v === 0) {
                // Splintered storm-snapped tree stump + shelf fungus + weeds
                ctx.fillStyle = '#1c1512';
                ctx.fillRect(ax - 6 * P, ay - 12 * P, 12 * P, 12 * P);
                ctx.fillRect(ax - 9 * P, ay - 3 * P, 18 * P, 3 * P);
                ctx.fillStyle = '#4f3a2c';
                ctx.fillRect(ax - 5 * P, ay - 11 * P, 10 * P, 11 * P);
                ctx.fillStyle = '#694e3b';
                ctx.fillRect(ax - 5 * P, ay - 11 * P, 4 * P, 10 * P);
                // Jagged pale splintered top
                ctx.fillStyle = '#bda584';
                ctx.fillRect(ax - 4 * P, ay - 13 * P, 3 * P, 3 * P);
                ctx.fillRect(ax, ay - 15 * P, 2 * P, 4 * P);
                ctx.fillRect(ax + 3 * P, ay - 12 * P, 2 * P, 2 * P);
                // Moss & shelf fungi on stump bark
                ctx.fillStyle = '#47703b';
                ctx.fillRect(ax - 6 * P, ay - 4 * P, 5 * P, 3 * P);
                ctx.fillStyle = '#d4c298';
                ctx.fillRect(ax + 3 * P, ay - 7 * P, 4 * P, P);
            } else if (v === 1) {
                // Mossy fallen deadwood log lying along forest bank
                ctx.fillStyle = '#1a1410';
                ctx.fillRect(ax - 17 * P, ay - 7 * P, 34 * P, 7 * P);
                ctx.fillStyle = '#47362a';
                ctx.fillRect(ax - 16 * P, ay - 6 * P, 32 * P, 5 * P);
                ctx.fillStyle = '#634d3c';
                ctx.fillRect(ax - 15 * P, ay - 6 * P, 30 * P, 2 * P);
                // Cut/snapped pale wood end
                ctx.fillStyle = '#9e886c';
                ctx.fillRect(ax + 14 * P, ay - 6 * P, 2 * P, 5 * P);
                // Thick mossy patches + wild weeds & tiny ferns
                ctx.fillStyle = '#335c32';
                ctx.fillRect(ax - 10 * P, ay - 7 * P, 9 * P, 3 * P);
                ctx.fillRect(ax + 3 * P, ay - 7 * P, 7 * P, 2 * P);
                ctx.fillStyle = '#5c8c4a';
                ctx.fillRect(ax - 9 * P, ay - 8 * P, 5 * P, 2 * P);
                ctx.fillRect(ax + 5 * P, ay - 8 * P, 3 * P, P);
            } else {
                // Tall bleached silver deadwood snag (bark-beetle / storm-scarred pine)
                ctx.fillStyle = '#1d1c1a';
                ctx.fillRect(ax - 3 * P, ay - 46 * P, 7 * P, 46 * P);
                ctx.fillStyle = '#78736a';
                ctx.fillRect(ax - 2 * P, ay - 45 * P, 5 * P, 45 * P);
                ctx.fillStyle = '#9e988d';
                ctx.fillRect(ax - 2 * P, ay - 45 * P, 2 * P, 42 * P);
                // Crooked bare dead limbs
                const limbs = [
                    { y: -38, dx: -11, w: 9, dy: -3 },
                    { y: -32, dx: 3, w: 10, dy: -2 },
                    { y: -22, dx: -13, w: 11, dy: -1 },
                    { y: -16, dx: 3, w: 8, dy: 0 }
                ];
                for (const l of limbs) {
                    ctx.fillStyle = '#1d1c1a';
                    ctx.fillRect(ax + l.dx * P - P, ay + l.y * P - P, (l.w + 2) * P, 3 * P);
                    ctx.fillStyle = '#857f75';
                    ctx.fillRect(ax + l.dx * P, ay + l.y * P, l.w * P, P);
                    ctx.fillRect(ax + (l.dx + (l.dx < 0 ? 0 : l.w - 1)) * P, ay + (l.y + l.dy) * P, P, 3 * P);
                }
            }
        });
    }

    /**
     * Overgrown roadside weed / nettle / bramble thicket (Unkraut & Gestrüpp).
     */
    public getOvergrownThicket(variant: number): BakedSprite {
        const v = Math.abs(variant) % 3;
        const key = `thicket_${v}`;
        const P = this.P;
        const w = 34 * P;
        const h = 20 * P;
        const ax = Math.floor(w / 2);
        const ay = h - 2 * P;

        return this.getOrBake(key, w, h, ax, ay, (ctx) => {
            const dark = v === 2 ? '#29331d' : '#1b331d';
            const mid = v === 2 ? '#47572c' : '#31592e';
            const light = v === 2 ? '#78853e' : '#588240';

            drawShadedFoliagePuff(ctx, ax - 5 * P, ay - 4 * P, 7, 4, P, dark, mid, light, '#0f1c10');
            drawShadedFoliagePuff(ctx, ax + 5 * P, ay - 4 * P, 7, 4, P, dark, mid, light, '#0f1c10');
            drawShadedFoliagePuff(ctx, ax, ay - 7 * P, 6, 4, P, dark, mid, light);

            // Ragged tall nettle / thistle stalks poking irregularly out the top
            ctx.fillStyle = light;
            for (let i = -9; i <= 9; i += 3) {
                const sh = 6 + ((Math.abs(i * 7 + v * 3)) % 7);
                ctx.fillRect(ax + i * P, ay - sh * P, P, sh * P);
            }
            // Occasional purple thistle head or dry yellowish reed tip
            ctx.fillStyle = v === 1 ? '#a8558a' : '#b8a258';
            ctx.fillRect(ax - 6 * P, ay - 13 * P, 2 * P, 2 * P);
            ctx.fillRect(ax + 4 * P, ay - 12 * P, 2 * P, 2 * P);
        });
    }

    /**
     * Authentic German forestry Holzpolter (stacked cut spruce log pile with orange forestry marks).
     */
    public getTimberLogPile(): BakedSprite {
        const P = this.P;
        const w = 44 * P;
        const h = 24 * P;
        const ax = Math.floor(w / 2);
        const ay = h - 2 * P;

        return this.getOrBake('timber_pile', w, h, ax, ay, (ctx) => {
            ctx.fillStyle = 'rgba(7, 11, 9, 0.40)';
            ctx.fillRect(ax - 18 * P, ay - P, 36 * P, 2 * P);

            // Stacked log pyramid (3 rows of cut round trunks)
            const rows = [
                { count: 6, y: -4 },
                { count: 5, y: -9 },
                { count: 3, y: -14 }
            ];
            for (const row of rows) {
                const startX = ax - Math.floor((row.count * 5 * P) / 2);
                for (let i = 0; i < row.count; i++) {
                    const lx = startX + i * 5 * P;
                    const ly = ay + row.y * P;
                    ctx.fillStyle = '#241811';
                    ctx.fillRect(lx, ly, 5 * P, 5 * P);
                    ctx.fillStyle = '#4f3524';
                    ctx.fillRect(lx, ly, 5 * P, P);
                    // Pale cut timber end grain
                    ctx.fillStyle = '#d4b483';
                    ctx.fillRect(lx + P, ly + P, 3 * P, 3 * P);
                    ctx.fillStyle = '#a88454';
                    ctx.fillRect(lx + 2 * P, ly + 2 * P, P, P);
                    // Forester's neon-orange spray paint dot on select logs!
                    if ((i + row.count) % 4 === 0) {
                        ctx.fillStyle = '#ff6b2b';
                        ctx.fillRect(lx + P, ly + 2 * P, 2 * P, P);
                    }
                }
            }
            // Support stakes on sides
            ctx.fillStyle = '#3b281c';
            ctx.fillRect(ax - 17 * P, ay - 14 * P, 2 * P, 14 * P);
            ctx.fillRect(ax + 15 * P, ay - 14 * P, 2 * P, 14 * P);
        });
    }

    /**
     * Authentic European forest Hochsitz (elevated wooden hunter's deer stand).
     */
    public getHuntingStand(): BakedSprite {
        const P = this.P;
        const w = 36 * P;
        const h = 58 * P;
        const ax = Math.floor(w / 2);
        const ay = h - 2 * P;

        return this.getOrBake('hunting_stand', w, h, ax, ay, (ctx) => {
            ctx.fillStyle = 'rgba(7, 11, 9, 0.36)';
            ctx.fillRect(ax - 11 * P, ay - P, 22 * P, 2 * P);

            // Tall timber stilts + X cross-bracing
            ctx.fillStyle = '#241912';
            ctx.fillRect(ax - 8 * P, ay - 34 * P, 3 * P, 34 * P);
            ctx.fillRect(ax + 5 * P, ay - 34 * P, 3 * P, 34 * P);
            ctx.fillStyle = '#5c412c';
            ctx.fillRect(ax - 7 * P, ay - 34 * P, P, 34 * P);
            ctx.fillRect(ax + 6 * P, ay - 34 * P, P, 34 * P);
            // Cross brace
            for (let b = 0; b < 11; b++) {
                ctx.fillStyle = '#473222';
                ctx.fillRect(ax - 6 * P + b * P, ay - (28 - b * 2) * P, 2 * P, 2 * P);
                ctx.fillRect(ax + 4 * P - b * P, ay - (28 - b * 2) * P, 2 * P, 2 * P);
            }
            // Slanted wooden ladder on right side
            ctx.fillStyle = '#3b291c';
            ctx.fillRect(ax + 9 * P, ay - 32 * P, P, 32 * P);
            ctx.fillRect(ax + 12 * P, ay - 32 * P, P, 32 * P);
            ctx.fillStyle = '#6e4e35';
            for (let ly = ay - 4 * P; ly > ay - 31 * P; ly -= 4 * P) {
                ctx.fillRect(ax + 9 * P, ly, 4 * P, P);
            }
            // Elevated timber blind box + dark viewing slot
            ctx.fillStyle = '#1c140e';
            ctx.fillRect(ax - 10 * P, ay - 48 * P, 20 * P, 15 * P);
            ctx.fillStyle = '#63462f';
            ctx.fillRect(ax - 9 * P, ay - 47 * P, 18 * P, 13 * P);
            ctx.fillStyle = '#7d5a3d';
            ctx.fillRect(ax - 9 * P, ay - 47 * P, 18 * P, 2 * P);
            // Dark viewing opening
            ctx.fillStyle = '#121714';
            ctx.fillRect(ax - 7 * P, ay - 44 * P, 14 * P, 5 * P);
            // Slanted tar-felt mossy roof
            ctx.fillStyle = '#1d2420';
            ctx.fillRect(ax - 12 * P, ay - 51 * P, 24 * P, 3 * P);
            ctx.fillStyle = '#3c5439';
            ctx.fillRect(ax - 11 * P, ay - 52 * P, 16 * P, P);
        });
    }

    /**
     * Weathered wayside stone shrine / Bildstock (classic European rural trail marker).
     */
    public getWaysideShrine(): BakedSprite {
        const P = this.P;
        const w = 22 * P;
        const h = 34 * P;
        const ax = Math.floor(w / 2);
        const ay = h - 2 * P;

        return this.getOrBake('wayside_shrine', w, h, ax, ay, (ctx) => {
            ctx.fillStyle = 'rgba(7, 11, 9, 0.36)';
            ctx.fillRect(ax - 7 * P, ay - P, 14 * P, 2 * P);

            // Mossy stepped sandstone pedestal
            ctx.fillStyle = '#20262b';
            ctx.fillRect(ax - 6 * P, ay - 5 * P, 12 * P, 5 * P);
            ctx.fillStyle = '#687075';
            ctx.fillRect(ax - 5 * P, ay - 4 * P, 10 * P, 4 * P);
            // Weathered column
            ctx.fillStyle = '#20262b';
            ctx.fillRect(ax - 3 * P, ay - 18 * P, 6 * P, 14 * P);
            ctx.fillStyle = '#7e868a';
            ctx.fillRect(ax - 2 * P, ay - 17 * P, 4 * P, 13 * P);
            // Niche lantern box on top
            ctx.fillStyle = '#20262b';
            ctx.fillRect(ax - 5 * P, ay - 26 * P, 10 * P, 9 * P);
            ctx.fillStyle = '#8b9396';
            ctx.fillRect(ax - 4 * P, ay - 25 * P, 8 * P, 7 * P);
            ctx.fillStyle = '#1d2226';
            ctx.fillRect(ax - 2 * P, ay - 24 * P, 4 * P, 5 * P);
            ctx.fillStyle = '#ffd166';
            ctx.fillRect(ax - P, ay - 22 * P, 2 * P, 2 * P);
            // Small weathered iron cross on top + moss at base
            ctx.fillStyle = '#292e33';
            ctx.fillRect(ax - P, ay - 31 * P, 2 * P, 5 * P);
            ctx.fillRect(ax - 3 * P, ay - 29 * P, 6 * P, P);
            ctx.fillStyle = '#476e3c';
            ctx.fillRect(ax - 5 * P, ay - 3 * P, 4 * P, 2 * P);
        });
    }

    /**
     * Grand medieval hilltop Castle Ruin (Burgruine) ~258px tall — breathtaking surprise highlight!
     */
    public getCastleRuin(): BakedSprite {
        const P = this.P;
        const w = 104 * P;
        const h = 88 * P;
        const ax = Math.floor(w / 2);
        const ay = h - 2 * P;

        return this.getOrBake('castle_ruin', w, h, ax, ay, (ctx) => {
            ctx.fillStyle = 'rgba(6, 10, 8, 0.48)';
            ctx.fillRect(ax - 44 * P, ay - P, 88 * P, 3 * P);

            // Left breached curtain wall with arched medieval gateway
            const drawMasonryBlock = (x: number, y: number, bw: number, bh: number) => {
                ctx.fillStyle = '#191f24';
                ctx.fillRect(x - P, y - P, bw + 2 * P, bh + 2 * P);
                ctx.fillStyle = '#606b73';
                ctx.fillRect(x, y, bw, bh);
                ctx.fillStyle = '#485259';
                ctx.fillRect(x + Math.floor(bw * 0.68), y, Math.ceil(bw * 0.32), bh);
                // Alternating hewn limestone ashlar blocks
                for (let ry = y + 2 * P; ry < y + bh - 2 * P; ry += 4 * P) {
                    const offset = ((ry / P) % 8 === 0) ? 3 * P : 0;
                    for (let rx = x + offset; rx < x + bw - 5 * P; rx += 8 * P) {
                        const hRoll = deterministicHash(rx * 0.3 + ry * 0.7);
                        ctx.fillStyle = hRoll > 0.65 ? '#7c8891' : (hRoll < 0.25 ? '#434c54' : '#6c7880');
                        ctx.fillRect(rx, ry, 6 * P, 3 * P);
                    }
                }
            };

            // Breached outer curtain wall (left & right wings)
            drawMasonryBlock(ax - 42 * P, ay - 34 * P, 30 * P, 34 * P);
            drawMasonryBlock(ax + 12 * P, ay - 28 * P, 30 * P, 28 * P);

            // Jagged crumbled top teeth along breached walls
            ctx.fillStyle = '#606b73';
            ctx.fillRect(ax - 42 * P, ay - 40 * P, 6 * P, 6 * P);
            ctx.fillRect(ax - 30 * P, ay - 38 * P, 7 * P, 4 * P);
            ctx.fillRect(ax + 18 * P, ay - 34 * P, 6 * P, 6 * P);
            ctx.fillRect(ax + 34 * P, ay - 33 * P, 8 * P, 5 * P);

            // Dark medieval stone archway in left wall
            ctx.fillStyle = '#11161a';
            ctx.fillRect(ax - 33 * P, ay - 18 * P, 12 * P, 18 * P);
            ctx.fillRect(ax - 31 * P, ay - 21 * P, 8 * P, 3 * P);
            ctx.fillStyle = '#7e8a94';
            ctx.fillRect(ax - 34 * P, ay - 19 * P, P, 19 * P);
            ctx.fillRect(ax - 21 * P, ay - 19 * P, P, 19 * P);

            // Main towering medieval stone Keep (Bergfried ~240px tall!)
            drawMasonryBlock(ax - 14 * P, ay - 72 * P, 28 * P, 72 * P);

            // Broken castle crenellations (battlements) atop Keep
            const merlons = [-15, -7, 1, 9];
            for (let i = 0; i < merlons.length; i++) {
                const mh = i === 2 ? 3 : 6; // One crenellation partially crumbled!
                ctx.fillStyle = '#191f24';
                ctx.fillRect(ax + merlons[i] * P - P, ay - (72 + mh) * P - P, 7 * P, (mh + 2) * P);
                ctx.fillStyle = '#707d87';
                ctx.fillRect(ax + merlons[i] * P, ay - (72 + mh) * P, 5 * P, mh * P);
                ctx.fillStyle = '#8d9ba6';
                ctx.fillRect(ax + merlons[i] * P, ay - (72 + mh) * P, 5 * P, P);
            }

            // Gothic narrow arched lancet windows in Keep
            for (const wy of [ay - 58 * P, ay - 40 * P, ay - 22 * P]) {
                ctx.fillStyle = '#12171c';
                ctx.fillRect(ax - 2 * P, wy, 4 * P, 9 * P);
                ctx.fillRect(ax - P, wy - 2 * P, 2 * P, 2 * P);
                ctx.fillStyle = '#8b98a3';
                ctx.fillRect(ax - 3 * P, wy + 9 * P, 6 * P, P);
            }

            // Lush wild dark-green ivy cascading down ancient masonry + rubble stones at base
            const ivyPatches = [
                { x: -13, y: -64, rx: 4, ry: 8 },
                { x: -11, y: -48, rx: 5, ry: 7 },
                { x: 11, y: -32, rx: 5, ry: 6 },
                { x: -38, y: -26, rx: 5, ry: 7 },
                { x: 35, y: -20, rx: 5, ry: 6 }
            ];
            for (const iv of ivyPatches) {
                drawShadedFoliagePuff(ctx, ax + iv.x * P, ay + iv.y * P, iv.rx, iv.ry, P, '#18331e', '#29522e', '#467a44');
            }
            // Fallen limestone rubble at foot of walls
            ctx.fillStyle = '#4e5961';
            ctx.fillRect(ax - 46 * P, ay - 4 * P, 8 * P, 4 * P);
            ctx.fillRect(ax + 38 * P, ay - 5 * P, 9 * P, 5 * P);
            ctx.fillStyle = '#74828c';
            ctx.fillRect(ax - 44 * P, ay - 4 * P, 4 * P, 2 * P);
            ctx.fillRect(ax + 40 * P, ay - 5 * P, 5 * P, 2 * P);
        });
    }

    /**
     * Majestic timber/stone Observation Tower (Aussichtsturm ~276px tall!) — iconic trail landmark!
     */
    public getLookoutTower(): BakedSprite {
        const P = this.P;
        const w = 52 * P;
        const h = 94 * P;
        const ax = Math.floor(w / 2);
        const ay = h - 2 * P;

        return this.getOrBake('lookout_tower', w, h, ax, ay, (ctx) => {
            ctx.fillStyle = 'rgba(6, 10, 8, 0.44)';
            ctx.fillRect(ax - 18 * P, ay - P, 36 * P, 3 * P);

            // Sturdy stone plinth base
            ctx.fillStyle = '#1b2226';
            ctx.fillRect(ax - 14 * P, ay - 14 * P, 28 * P, 14 * P);
            ctx.fillStyle = '#5c666e';
            ctx.fillRect(ax - 13 * P, ay - 13 * P, 26 * P, 13 * P);
            ctx.fillStyle = '#79858f';
            ctx.fillRect(ax - 13 * P, ay - 13 * P, 12 * P, 12 * P);
            // Dark entrance doorway in stone base
            ctx.fillStyle = '#14191c';
            ctx.fillRect(ax - 3 * P, ay - 10 * P, 6 * P, 10 * P);

            // 4 tapering X-braced timber stories with interior zig-zag staircase!
            for (let st = 0; st < 4; st++) {
                const yBot = ay - (14 + st * 13) * P;
                const yTop = yBot - 13 * P;
                const halfW = 12 - st;

                // Vertical corner beams
                ctx.fillStyle = '#241811';
                ctx.fillRect(ax - halfW * P - P, yTop, 3 * P, 14 * P);
                ctx.fillRect(ax + halfW * P - 2 * P, yTop, 3 * P, 14 * P);
                ctx.fillStyle = '#6b492f';
                ctx.fillRect(ax - halfW * P, yTop, P, 14 * P);
                ctx.fillRect(ax + halfW * P - P, yTop, P, 14 * P);

                // Horizontal landing deck
                ctx.fillStyle = '#473020';
                ctx.fillRect(ax - halfW * P, yTop, halfW * 2 * P, 2 * P);

                // Diagonal timber cross-braces + zig-zag stairs
                const dir = st % 2 === 0 ? 1 : -1;
                for (let step = 0; step < 10; step++) {
                    const frac = step / 10;
                    const sx1 = ax + Math.round((-halfW + 1 + frac * (halfW * 2 - 3)) * P);
                    const sy = yBot - Math.round(frac * 12 * P);
                    ctx.fillStyle = '#593b25';
                    ctx.fillRect(sx1, sy, 2 * P, P);
                    const stairX = ax + Math.round((dir > 0 ? (-halfW + 2 + frac * (halfW * 2 - 4)) : (halfW - 3 - frac * (halfW * 2 - 4))) * P);
                    ctx.fillStyle = '#8c6543';
                    ctx.fillRect(stairX, sy, 3 * P, P);
                }
            }

            // Wide wooden Observation Gallery Deck at top
            const deckY = ay - 66 * P;
            ctx.fillStyle = '#1f150e';
            ctx.fillRect(ax - 15 * P, deckY - 9 * P, 30 * P, 10 * P);
            ctx.fillStyle = '#754f32';
            ctx.fillRect(ax - 14 * P, deckY - 3 * P, 28 * P, 4 * P);
            ctx.fillStyle = '#966944';
            ctx.fillRect(ax - 14 * P, deckY - 3 * P, 28 * P, P);
            // Open panoramic viewing balustrade posts
            ctx.fillStyle = '#241811';
            ctx.fillRect(ax - 13 * P, deckY - 8 * P, 26 * P, 5 * P);
            ctx.fillStyle = '#855a38';
            for (let px = -12; px <= 12; px += 4) {
                ctx.fillRect(ax + px * P, deckY - 8 * P, P, 5 * P);
            }

            // Steep timber roof cap + metal flagpole & wind vane
            drawGabledPixelRoof(ctx, ax - 16 * P, deckY - 8 * P, 32, 11, P, '#45515c', '#5e6d7a', '#2c343d');
            ctx.fillStyle = '#c8d6de';
            ctx.fillRect(ax, deckY - 25 * P, P, 8 * P);
            ctx.fillStyle = '#d93829';
            ctx.fillRect(ax + P, deckY - 24 * P, 5 * P, 3 * P);
            ctx.fillStyle = '#ffd166';
            ctx.fillRect(ax + P, deckY - 23 * P, 5 * P, P);
        });
    }
}

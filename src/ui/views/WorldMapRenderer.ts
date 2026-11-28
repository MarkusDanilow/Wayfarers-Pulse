import type { PlayerAppearance } from '../../domain/types';
import { drawCharacterSprite } from '../../entities/PlayerSpriteRenderer';
import { drawPixelDitherStrip, drawPixelGlow } from '../../rendering/PixelArtPrimitives';
import { deterministicHash } from '../../utils/math';

export interface MapNodeCoord {
    level: number;
    nx: number;
    ny: number;
}

interface MapProp {
    nx: number;
    ny: number;
    type: 'PINE' | 'DECIDUOUS' | 'BIRCH' | 'ROCK' | 'BUSH';
    scale: number;
    seed: number;
}

interface SmokeParticle {
    dx: number;
    dy: number;
    size: number;
}

/**
 * Renders the animated pixel-art world map canvas behind the main menu
 * (sky, twinkling stars, clouds, snow peaks, waterfall/river, P=4 hiking trail,
 * forest props, campfire basecamp, ibex cliff, and current player marker).
 */
export class WorldMapRenderer {
    private readonly canvas: HTMLCanvasElement;
    private readonly ctx: CanvasRenderingContext2D;
    private isActive = false;
    private animFrameId = 0;

    private mapNodes: MapNodeCoord[] = [];
    private mapProps: MapProp[] = [];
    private smokeParticles: SmokeParticle[] = [];

    private selectedLevel = 1;
    private appearance!: PlayerAppearance;

    constructor(canvas: HTMLCanvasElement) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d')!;
        this.generateScenicForestProps();
    }

    public computeNodesForPlayerLevel(playerLevel: number): MapNodeCoord[] {
        const minNode = Math.max(1, playerLevel - 2);
        const maxNode = Math.min(100, minNode + 6);

        const waypoints = [
            { nx: 0.36, ny: 0.58 },
            { nx: 0.57, ny: 0.52 },
            { nx: 0.74, ny: 0.44 },
            { nx: 0.55, ny: 0.36 },
            { nx: 0.36, ny: 0.28 },
            { nx: 0.53, ny: 0.20 },
            { nx: 0.73, ny: 0.14 }
        ];

        this.mapNodes = [];
        let idx = 0;
        for (let lvl = minNode; lvl <= maxNode; lvl++) {
            const wp = waypoints[idx % waypoints.length];
            this.mapNodes.push({ level: lvl, nx: wp.nx, ny: wp.ny });
            idx++;
        }
        return this.mapNodes;
    }

    public getNodes(): readonly MapNodeCoord[] {
        return this.mapNodes;
    }

    public setRenderState(selectedLevel: number, appearance: PlayerAppearance): void {
        this.selectedLevel = selectedLevel;
        this.appearance = appearance;
    }

    public resizeIfActive(): void {
        if (this.isActive) {
            this.canvas.width = window.innerWidth;
            this.canvas.height = window.innerHeight;
        }
    }

    public isRunning(): boolean {
        return this.isActive;
    }

    public start(): void {
        this.isActive = true;
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;

        const renderStep = () => {
            if (!this.isActive) return;
            this.drawFrame();
            this.animFrameId = requestAnimationFrame(renderStep);
        };
        cancelAnimationFrame(this.animFrameId);
        this.animFrameId = requestAnimationFrame(renderStep);
    }

    public stop(): void {
        this.isActive = false;
        cancelAnimationFrame(this.animFrameId);
    }

    private hash(n: number): number {
        return deterministicHash(n, 78.233);
    }

    private generateScenicForestProps(): void {
        this.mapProps = [];
        for (let i = 1; i <= 95; i++) {
            const nx = 0.04 + this.hash(i * 3.1) * 0.92;
            const ny = 0.19 + this.hash(i * 7.7) * 0.44;

            if (nx < 0.28 && ny > 0.44) continue;
            if (nx > 0.14 && nx < 0.28 && ny > 0.19 && ny < 0.31) continue;

            const typeRoll = this.hash(i * 13.3);
            let type: MapProp['type'] = 'PINE';
            if (ny < 0.29) {
                type = typeRoll < 0.45 ? 'ROCK' : 'PINE';
            } else if (ny < 0.42) {
                type = typeRoll < 0.60 ? 'PINE' : (typeRoll < 0.82 ? 'BIRCH' : 'ROCK');
            } else {
                type = typeRoll < 0.45 ? 'DECIDUOUS' : (typeRoll < 0.75 ? 'PINE' : (typeRoll < 0.90 ? 'BIRCH' : 'BUSH'));
            }

            this.mapProps.push({
                nx,
                ny,
                type,
                scale: 0.85 + this.hash(i * 19.1) * 0.35,
                seed: i
            });
        }

        this.mapProps.sort((a, b) => a.ny - b.ny);

        this.smokeParticles = [];
        for (let s = 0; s < 8; s++) {
            this.smokeParticles.push({
                dx: (Math.random() - 0.5) * 8,
                dy: s * 9,
                size: 6 + (s % 3) * 2
            });
        }
    }

    private getPointOnMapTrail(progress: number, w: number, h: number): { x: number; y: number } {
        if (this.mapNodes.length === 0) return { x: w * 0.5, y: h * 0.5 };
        const clamped = Math.max(0, Math.min(0.999, progress));
        const totalSegs = this.mapNodes.length - 1;
        const exactIdx = clamped * totalSegs;
        const i = Math.floor(exactIdx);
        const t = exactIdx - i;

        const p1 = this.mapNodes[i];
        const p2 = this.mapNodes[Math.min(totalSegs, i + 1)];

        const smoothT = t * t * (3 - 2 * t);
        const curveOffset = Math.sin(t * Math.PI) * 0.028 * (i % 2 === 0 ? 1 : -1);
        return {
            x: (p1.nx + (p2.nx - p1.nx) * smoothT + curveOffset) * w,
            y: (p1.ny + (p2.ny - p1.ny) * t) * h
        };
    }

    private drawFrame(): void {
        const ctx = this.ctx;
        const w = this.canvas.width;
        const h = this.canvas.height;
        const P = 4;
        const now = Date.now();
        ctx.imageSmoothingEnabled = false;

        // Sky bands with subtle Bayer pixel dither transitions
        const skyBands = ['#0b1524', '#101f33', '#182c42', '#243c52', '#384c5e', '#5c5a5e', '#8c6d58'];
        const skyHeight = Math.floor(h * 0.22);
        const bandH = Math.ceil(skyHeight / skyBands.length);
        for (let i = 0; i < skyBands.length; i++) {
            ctx.fillStyle = skyBands[i];
            ctx.fillRect(0, i * bandH, w, bandH + 2);
            if (i > 0) {
                drawPixelDitherStrip(ctx, 0, i * bandH, w, skyBands[i - 1], 3, 2);
            }
        }

        // Twinkling stars
        for (let s = 1; s <= 28; s++) {
            const sx = Math.floor((this.hash(s * 11.1) * w) / P) * P;
            const sy = Math.floor((this.hash(s * 5.7) * (h * 0.10)) / P) * P;
            if (Math.sin(now / 500 + s) > 0.1) {
                ctx.fillStyle = s % 3 === 0 ? '#ffd166' : '#dceef2';
                ctx.fillRect(sx, sy, P, P);
            }
        }

        // Drifting clouds
        for (let c = 0; c < 4; c++) {
            const cloudX = Math.floor((((c * w * 0.28) + (now * 0.008 * (c % 2 === 0 ? 1 : 0.7))) % (w + 240)) - 120);
            const cloudY = Math.floor(h * (0.06 + (c % 2) * 0.04));
            ctx.fillStyle = 'rgba(220, 238, 242, 0.16)';
            ctx.fillRect(cloudX, cloudY, P * 18, P * 3);
            ctx.fillRect(cloudX + P * 4, cloudY - P * 2, P * 10, P * 2);
        }

        // Mountain range with snow caps
        const colStep = P * 2;
        for (let x = 0; x < w + colStep; x += colStep) {
            const wave1 = Math.pow(Math.abs(Math.sin(x * 0.0022 + 0.4)), 0.75) * (h * 0.13);
            const wave2 = Math.pow(Math.abs(Math.cos(x * 0.0051)), 0.85) * (h * 0.05);
            const mountainH = wave1 + wave2;
            const peakY = Math.floor((h * 0.21 - mountainH) / P) * P;

            const nextWave = Math.pow(Math.abs(Math.sin((x + colStep) * 0.0022 + 0.4)), 0.75) * (h * 0.13);
            const isSunlitSlope = nextWave < wave1;

            ctx.fillStyle = isSunlitSlope ? '#2c4252' : '#182633';
            ctx.fillRect(x, peakY, colStep, Math.floor(h * 0.27) - peakY);

            if (mountainH > h * 0.085) {
                const snowDepth = Math.floor(((mountainH - h * 0.085) * 0.55) / P) * P;
                ctx.fillStyle = isSunlitSlope ? '#f2f7fa' : '#b8d0de';
                ctx.fillRect(x, peakY, colStep, Math.max(P * 2, snowDepth));
            }
        }

        // Layered green hills
        const terrainLayers = [
            { baseY: 0.22, amp1: 0.022, freq1: 0.003, amp2: 0.010, freq2: 0.008, fill: '#1a3329', edge: '#284a3a' },
            { baseY: 0.32, amp1: 0.026, freq1: 0.0025, amp2: 0.012, freq2: 0.007, fill: '#21402d', edge: '#345e40' },
            { baseY: 0.44, amp1: 0.024, freq1: 0.0022, amp2: 0.010, freq2: 0.006, fill: '#294f34', edge: '#46784c' },
            { baseY: 0.55, amp1: 0.018, freq1: 0.0028, amp2: 0.008, freq2: 0.009, fill: '#305c3b', edge: '#58875a' }
        ];

        for (const layer of terrainLayers) {
            for (let x = 0; x < w + colStep; x += colStep) {
                const curveY =
                    h * layer.baseY +
                    Math.sin(x * layer.freq1 + layer.baseY * 10) * (h * layer.amp1) +
                    Math.cos(x * layer.freq2) * (h * layer.amp2);
                const py = Math.floor(curveY / P) * P;

                ctx.fillStyle = layer.fill;
                ctx.fillRect(x, py, colStep, h - py);

                ctx.fillStyle = layer.edge;
                ctx.fillRect(x, py, colStep, P * 2);
                if (this.hash(x + layer.baseY * 100) > 0.55) {
                    ctx.fillRect(x, py - P, P, P);
                }

                const grassHash = this.hash(x * 0.37 + layer.baseY * 400);
                if (grassHash > 0.82) {
                    const gy = py + Math.floor(this.hash(x * 1.9) * (h * 0.09) / P) * P;
                    ctx.fillStyle = layer.edge;
                    ctx.fillRect(x, gy, P, P * 2);
                    if (grassHash > 0.94 && layer.baseY >= 0.44) {
                        ctx.fillStyle = grassHash > 0.97 ? '#ffd166' : '#e05a47';
                        ctx.fillRect(x, gy - P, P, P);
                    }
                }
            }
        }

        // Waterfall & mountain river
        this.drawWaterfallAndRiver(ctx, w, h, P, now);

        // Natural pixel-art hiking trail
        if (this.mapNodes.length > 0) {
            const firstNode = this.mapNodes[0];
            const campX = w * 0.16;
            const campY = h * 0.57;
            const campPts: { x: number; y: number }[] = [];
            for (let s = 0; s <= 40; s++) {
                const f = s / 40;
                const wobble = Math.sin(f * Math.PI * 3) * 4;
                campPts.push({
                    x: campX + (firstNode.nx * w - campX) * f,
                    y: campY + (firstNode.ny * h - campY) * f + Math.sin(f * Math.PI) * 10 + wobble
                });
            }
            this.drawPixelArtTrail(ctx, campPts, P);
        }

        const trailSteps = 180;
        const mainTrailPts: { x: number; y: number }[] = [];
        for (let s = 0; s <= trailSteps; s++) {
            const prog = s / trailSteps;
            const pt = this.getPointOnMapTrail(prog, w, h);
            const naturalWobble = Math.sin(prog * Math.PI * 14) * 3;
            mainTrailPts.push({ x: pt.x, y: pt.y + naturalWobble });
        }
        this.drawPixelArtTrail(ctx, mainTrailPts, P);

        // Scenic props clear of trail
        for (const prop of this.mapProps) {
            const px = Math.floor((prop.nx * w) / P) * P;
            const py = Math.floor((prop.ny * h) / P) * P;

            let tooCloseToTrail = false;
            for (let s = 0; s <= 35; s++) {
                const tPt = this.getPointOnMapTrail(s / 35, w, h);
                if (Math.hypot(px - tPt.x, py - tPt.y) < 48) {
                    tooCloseToTrail = true;
                    break;
                }
            }
            if (tooCloseToTrail) continue;

            if (prop.type === 'PINE') this.drawMapPineTree(ctx, px, py, P, prop.scale);
            else if (prop.type === 'DECIDUOUS') this.drawMapDeciduousTree(ctx, px, py, P, prop.seed);
            else if (prop.type === 'BIRCH') this.drawMapBirchTree(ctx, px, py, P);
            else if (prop.type === 'ROCK') this.drawMapRock(ctx, px, py, P);
            else {
                ctx.fillStyle = '#1e3b27';
                ctx.fillRect(px - P * 2, py - P * 2, P * 4, P * 2);
                ctx.fillStyle = '#e05a47';
                ctx.fillRect(px - P, py - P * 2, P, P);
            }
        }

        this.drawBasecampDiorama(ctx, Math.floor((w * 0.15) / P) * P, Math.floor((h * 0.57) / P) * P, P, now);
        this.drawIbexCliffDiorama(ctx, Math.floor((w * 0.21) / P) * P, Math.floor((h * 0.25) / P) * P, P, now);

        const activeNode = this.mapNodes.find(n => n.level === this.selectedLevel) || this.mapNodes[0];
        if (activeNode && this.appearance) {
            const spriteP = 3;
            const charX = Math.floor((activeNode.nx * w - 76) / spriteP) * spriteP;
            const charY = Math.floor((activeNode.ny * h + 22) / spriteP) * spriteP;
            const idlePhase = Math.sin(now / 320) * 0.45;

            ctx.fillStyle = 'rgba(255, 209, 102, 0.34)';
            ctx.fillRect(charX - 18, charY - 2, 36, 6);
            ctx.fillStyle = 'rgba(255, 209, 102, 0.65)';
            ctx.fillRect(charX - 12, charY - 1, 24, 3);

            drawCharacterSprite(ctx, charX, charY, spriteP, this.appearance, idlePhase, {
                showPlayerArrow: true
            });
        }
    }

    private drawWaterfallAndRiver(ctx: CanvasRenderingContext2D, w: number, h: number, P: number, now: number): void {
        const flowAnim = Math.floor(now / 95) % 6;
        const fallsX = Math.floor((w * 0.84) / P) * P;
        const fallsTopY = Math.floor((h * 0.16) / P) * P;
        const fallsBotY = Math.floor((h * 0.25) / P) * P;

        ctx.fillStyle = '#243440';
        ctx.fillRect(fallsX - P * 5, fallsTopY, P * 10, fallsBotY - fallsTopY);
        ctx.fillStyle = '#1b4965';
        ctx.fillRect(fallsX - P * 2, fallsTopY, P * 4, fallsBotY - fallsTopY);

        for (let wy = fallsTopY; wy < fallsBotY; wy += P) {
            const rowIdx = Math.floor((wy - fallsTopY) / P);
            const phase = ((rowIdx - flowAnim) % 6 + 6) % 6;
            if (phase < 2) {
                ctx.fillStyle = phase === 0 ? '#a8e4ff' : '#58b4e3';
                ctx.fillRect(fallsX - P, wy, P * 2, P);
            }
        }

        const splashShift = (flowAnim % 2) * P;
        ctx.fillStyle = '#7cd1ff';
        ctx.fillRect(fallsX - P * 4, fallsBotY - P, P * 8, P * 2);
        ctx.fillStyle = '#dcf2ff';
        ctx.fillRect(fallsX - P * 3 + splashShift, fallsBotY - P, P * 5, P);

        for (let ry = fallsBotY; ry < h * 0.72; ry += P) {
            const prog = (ry - fallsBotY) / (h * 0.52);
            const riverX = fallsX - prog * (w * 0.36) + Math.sin(prog * Math.PI * 2.5) * (w * 0.04);
            const rx = Math.floor(riverX / P) * P;
            const riverW = Math.floor((3 + prog * 4) * P);

            ctx.fillStyle = '#2d3b2c';
            ctx.fillRect(rx - P, ry, riverW + P * 2, P);
            ctx.fillStyle = '#1b4965';
            ctx.fillRect(rx, ry, riverW, P);

            const riverRow = Math.floor(ry / P);
            const ripplePhase = ((riverRow - flowAnim) % 6 + 6) % 6;
            if (ripplePhase === 0) {
                const waveOffset = Math.floor(((riverRow % 3) * 0.5) * P);
                ctx.fillStyle = '#7cd1ff';
                ctx.fillRect(rx + P + waveOffset, ry, Math.max(P, riverW - P * 3), P);
            } else if (ripplePhase === 1) {
                ctx.fillStyle = '#3c7fa6';
                ctx.fillRect(rx + P, ry, Math.max(P, riverW - P * 2), P);
            }
        }
    }

    private drawPixelArtTrail(ctx: CanvasRenderingContext2D, points: { x: number; y: number }[], P: number): void {
        if (points.length < 2) return;

        const trailCells = new Set<string>();
        const borderCells = new Set<string>();

        const addPointToGrid = (x: number, y: number) => {
            const gx = Math.floor(x / P);
            const gy = Math.floor(y / P);
            trailCells.add(`${gx},${gy}`);
            trailCells.add(`${gx},${gy + 1}`);
        };

        for (let i = 0; i < points.length - 1; i++) {
            const a = points[i];
            const b = points[i + 1];
            const dist = Math.hypot(b.x - a.x, b.y - a.y);
            const subSteps = Math.max(1, Math.ceil(dist / (P * 0.5)));
            for (let s = 0; s <= subSteps; s++) {
                const t = s / subSteps;
                addPointToGrid(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
            }
        }

        trailCells.forEach(key => {
            const [gx, gy] = key.split(',').map(Number);
            for (const c of [`${gx},${gy - 1}`, `${gx},${gy + 1}`]) {
                if (!trailCells.has(c)) borderCells.add(c);
            }
        });

        borderCells.forEach(key => {
            const [gx, gy] = key.split(',').map(Number);
            const h = this.hash(gx * 13.1 + gy * 7.7);
            if (h > 0.25) {
                ctx.fillStyle = h > 0.72 ? '#253f29' : '#313627';
                ctx.fillRect(gx * P, gy * P, P, P);
            }
        });

        trailCells.forEach(key => {
            const [gx, gy] = key.split(',').map(Number);
            const h = this.hash(gx * 17.3 + gy * 31.9);
            if (h > 0.88) ctx.fillStyle = '#5c6662';
            else if (h > 0.62) ctx.fillStyle = '#695642';
            else if (h > 0.24) ctx.fillStyle = '#574635';
            else ctx.fillStyle = '#47392b';
            ctx.fillRect(gx * P, gy * P, P, P);
        });
    }

    private drawMapPineTree(ctx: CanvasRenderingContext2D, sx: number, y: number, P: number, scale: number): void {
        const levels = scale > 1.0 ? 5 : 4;
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(sx - P * 3, y, P * 6, P);
        ctx.fillStyle = '#2b1d16';
        ctx.fillRect(sx - P, y - P * 3, P * 2, P * 3);

        for (let i = 0; i < levels; i++) {
            const wBlocks = levels - i + 1;
            const ly = y - P * 3 - i * P * 2;
            ctx.fillStyle = i % 2 === 0 ? '#11261b' : '#1b3b2b';
            ctx.fillRect(sx - wBlocks * P, ly, wBlocks * 2 * P, P * 2);
            ctx.fillStyle = '#2d573c';
            ctx.fillRect(sx - wBlocks * P, ly, P * 2, P);
        }
    }

    private drawMapDeciduousTree(ctx: CanvasRenderingContext2D, sx: number, y: number, P: number, seed: number): void {
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(sx - P * 3, y, P * 6, P);
        ctx.fillStyle = '#3b261a';
        ctx.fillRect(sx - P, y - P * 4, P * 2, P * 4);

        const isAutumn = seed % 5 === 0;
        ctx.fillStyle = isAutumn ? '#6e4720' : '#183623';
        ctx.fillRect(sx - P * 4, y - P * 8, P * 8, P * 4);
        ctx.fillStyle = isAutumn ? '#9e6b2b' : '#295435';
        ctx.fillRect(sx - P * 3, y - P * 10, P * 6, P * 4);
        ctx.fillStyle = isAutumn ? '#c9933b' : '#467a4c';
        ctx.fillRect(sx - P * 2, y - P * 11, P * 4, P * 2);
    }

    private drawMapBirchTree(ctx: CanvasRenderingContext2D, sx: number, y: number, P: number): void {
        ctx.fillStyle = '#d8dfd6';
        ctx.fillRect(sx, y - P * 6, P, P * 6);
        ctx.fillStyle = '#222624';
        ctx.fillRect(sx, y - P * 4, P, P);
        ctx.fillRect(sx, y - P * 2, P, P);

        ctx.fillStyle = '#385e38';
        ctx.fillRect(sx - P * 3, y - P * 9, P * 7, P * 3);
        ctx.fillStyle = '#68964b';
        ctx.fillRect(sx - P * 2, y - P * 11, P * 5, P * 3);
    }

    private drawMapRock(ctx: CanvasRenderingContext2D, sx: number, y: number, P: number): void {
        ctx.fillStyle = '#243038';
        ctx.fillRect(sx - P * 3, y - P * 2, P * 6, P * 2);
        ctx.fillStyle = '#3d4e59';
        ctx.fillRect(sx - P * 2, y - P * 4, P * 4, P * 2);
        ctx.fillStyle = '#6c7d8c';
        ctx.fillRect(sx - P, y - P * 4, P * 2, P);
    }

    private drawBasecampDiorama(ctx: CanvasRenderingContext2D, cx: number, cy: number, P: number, now: number): void {
        for (let row = 0; row < 8; row++) {
            const wBlocks = 8 - row;
            ctx.fillStyle = row % 2 === 0 ? '#2b593f' : '#204530';
            ctx.fillRect(cx - P * 10 - wBlocks * P, cy - (row + 1) * P, wBlocks * 2 * P, P);
        }
        ctx.fillStyle = '#12100e';
        ctx.fillRect(cx - P * 12, cy - P * 4, P * 4, P * 4);
        ctx.fillStyle = 'rgba(255, 190, 80, 0.35)';
        ctx.fillRect(cx - P * 11, cy - P * 3, P * 2, P * 3);

        ctx.fillStyle = '#4a3222';
        ctx.fillRect(cx - P * 2, cy - P, P * 5, P);
        ctx.fillStyle = '#c85a32';
        ctx.fillRect(cx - P, cy - P * 4, P * 2, P * 3);
        ctx.fillStyle = '#5c3828';
        ctx.fillRect(cx - P, cy - P * 6, P * 2, P * 2);

        ctx.fillStyle = '#4a5661';
        ctx.fillRect(cx + P * 5, cy - P, P * 5, P);
        const flameH = (Math.floor(now / 140) % 2) + 2;
        drawPixelGlow(ctx, cx + P * 7, cy - P * 2, 46, '255, 178, 72', 0.35);
        ctx.fillStyle = '#e05a47';
        ctx.fillRect(cx + P * 6, cy - P * (1 + flameH), P * 3, P * flameH);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(cx + P * 7, cy - P * 2, P, P);

        for (const sp of this.smokeParticles) {
            sp.dy += 0.18;
            sp.dx += Math.sin(now / 400 + sp.dy * 0.1) * 0.08;
            if (sp.dy > 48) {
                sp.dy = 4;
                sp.dx = (Math.random() - 0.5) * 6;
            }
            const alpha = Math.max(0, (1 - sp.dy / 48) * 0.35);
            ctx.fillStyle = `rgba(210, 225, 230, ${alpha})`;
            ctx.fillRect(Math.round(cx + P * 7 + sp.dx), Math.round(cy - P * 4 - sp.dy), sp.size, sp.size);
        }
    }

    private drawIbexCliffDiorama(ctx: CanvasRenderingContext2D, rx: number, ry: number, P: number, now: number): void {
        ctx.fillStyle = '#1c2830';
        ctx.fillRect(rx - P * 6, ry, P * 12, P * 4);
        ctx.fillStyle = '#34444f';
        ctx.fillRect(rx - P * 5, ry - P * 2, P * 10, P * 2);
        ctx.fillStyle = '#526573';
        ctx.fillRect(rx - P * 4, ry - P * 2, P * 8, P);

        const headBob = Math.floor(Math.sin(now / 900) * 1.5) > 0 ? P : 0;
        const ix = rx - P;
        const iy = ry - P * 2;

        ctx.fillStyle = '#3d271d';
        ctx.fillRect(ix - P, iy - P * 2, P, P * 2);
        ctx.fillRect(ix + P * 2, iy - P * 2, P, P * 2);
        ctx.fillStyle = '#6e655f';
        ctx.fillRect(ix - P, iy - P * 4, P * 4, P * 2);
        ctx.fillRect(ix + P * 2, iy - P * 6 + headBob, P * 2, P * 2);
        ctx.fillStyle = '#cbd9de';
        ctx.fillRect(ix, iy - P * 8 + headBob, P * 3, P);
        ctx.fillRect(ix - P, iy - P * 7 + headBob, P, P * 2);
    }
}

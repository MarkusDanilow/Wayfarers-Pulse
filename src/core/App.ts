import { Game, type GameOverStats } from './Game';
import { PIXEL_UI_FONT } from '../config';
import { EventGenerator, type HikingEventConfig } from './EventGenerator';
import { SoundManager } from './SoundManager';
import { getLanguage, setLanguage, tr } from '../i18n/i18n';
import {
    Player,
    type PlayerAppearance,
    type PlayerUpgrades,
    MAX_UPGRADE_LEVEL,
    APPEARANCE_PRESETS,
    getBodyTypeLabel,
    getHairStyleLabel,
    loadSavedAppearance,
    savePlayerAppearance,
    loadPlayerUpgrades,
    savePlayerUpgrades,
    getUpgradeCost
} from '../entities/Player';

const STORAGE_KEY_LEVEL = 'wanderer_player_level_v2';
const STORAGE_KEY_TP = 'wanderer_trail_points_v2';
const STORAGE_KEY_STARS = 'wanderer_stage_stars_v1';
const STORAGE_KEY_BEST_TIMES = 'wanderer_stage_best_times_v1';
const STORAGE_KEY_CHAR_CREATED = 'wanderer_char_initialized_v1';

interface MapNodeCoord {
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

export class App {
    private game: Game | null = null;
    private menuSound: SoundManager;
    private uiLayer: HTMLElement;
    private mapCanvas: HTMLCanvasElement;
    private mapCtx: CanvasRenderingContext2D;

    private isMapActive = false;
    private mapAnimFrameId = 0;
    private isCreatorOpen = false;
    private previewAnimFrameId = 0;

    private playerLevel = 1;
    private selectedMapLevel = 1;
    private trailPoints = 0;
    private stageStars: Record<number, number> = {};
    private bestStageTimes: Record<number, number> = {};
    private hasCreatedCharacter = false;

    private appearance: PlayerAppearance;
    private upgrades: PlayerUpgrades;

    private mapNodes: MapNodeCoord[] = [];
    private mapProps: MapProp[] = [];
    private smokeParticles: SmokeParticle[] = [];

    constructor() {
        this.uiLayer = document.getElementById('ui-layer')!;
        this.mapCanvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
        this.mapCtx = this.mapCanvas.getContext('2d')!;
        this.menuSound = new SoundManager();

        this.appearance = loadSavedAppearance();
        this.upgrades = loadPlayerUpgrades();
        this.loadProgress();
        this.generateScenicForestProps();
        this.setupGlobalKeys();

        // Startet prozedurale Menü-Musik beim ersten Klick/Tastendruck
        const startMusicOnce = () => {
            if (this.isMapActive) {
                this.menuSound.initAudio();
                this.menuSound.startMenuMusic();
            }
        };
        window.addEventListener('pointerdown', startMusicOnce, { once: true });
        window.addEventListener('click', startMusicOnce, { once: true });
        window.addEventListener('keydown', startMusicOnce, { once: true });

        window.addEventListener('resize', () => {
            if (this.isMapActive) {
                this.mapCanvas.width = window.innerWidth;
                this.mapCanvas.height = window.innerHeight;
            }
        });

        this.showMainMenu();
    }

    private hash(n: number): number {
        return Math.abs((Math.sin(n * 12.9898 + 78.233) * 43758.5453) % 1);
    }

    // =========================================================================
    // FARB-KONVERTIERUNG FÜR DIE STARDEW-VALLEY-STYLE HSL-SLIDER
    // =========================================================================
    private hexToHsl(hex: string): { h: number; s: number; l: number } {
        const clean = hex.replace('#', '');
        const num = parseInt(clean, 16);
        const r = ((num >> 16) & 255) / 255;
        const g = ((num >> 8) & 255) / 255;
        const b = (num & 255) / 255;

        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        let h = 0;
        let s = 0;
        const l = (max + min) / 2;

        if (max !== min) {
            const d = max - min;
            s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
            switch (max) {
                case r: h = (g - b) / d + (g < b ? 6 : 0); break;
                case g: h = (b - r) / d + 2; break;
                case b: h = (r - g) / d + 4; break;
            }
            h /= 6;
        }
        return {
            h: Math.round(h * 360),
            s: Math.round(s * 100),
            l: Math.round(l * 100)
        };
    }

    private hslToHex(h: number, s: number, l: number): string {
        const sNorm = s / 100;
        const lNorm = l / 100;
        const c = (1 - Math.abs(2 * lNorm - 1)) * sNorm;
        const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
        const m = lNorm - c / 2;
        let r = 0, g = 0, b = 0;

        if (h >= 0 && h < 60) { r = c; g = x; b = 0; }
        else if (h >= 60 && h < 120) { r = x; g = c; b = 0; }
        else if (h >= 120 && h < 180) { r = 0; g = c; b = x; }
        else if (h >= 180 && h < 240) { r = 0; g = x; b = c; }
        else if (h >= 240 && h < 300) { r = x; g = 0; b = c; }
        else { r = c; g = 0; b = x; }

        const toHex = (v: number) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
        return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
    }

    private loadProgress() {
        const savedLvl = parseInt(localStorage.getItem(STORAGE_KEY_LEVEL) || '1', 10);
        this.playerLevel = isNaN(savedLvl) || savedLvl < 1 ? 1 : savedLvl;
        this.selectedMapLevel = this.playerLevel;

        const savedTp = parseInt(localStorage.getItem(STORAGE_KEY_TP) || '0', 10);
        this.trailPoints = isNaN(savedTp) || savedTp < 0 ? 0 : savedTp;

        this.hasCreatedCharacter = localStorage.getItem(STORAGE_KEY_CHAR_CREATED) === 'true';

        try {
            const rawStars = localStorage.getItem(STORAGE_KEY_STARS);
            if (rawStars) this.stageStars = JSON.parse(rawStars);
            const rawTimes = localStorage.getItem(STORAGE_KEY_BEST_TIMES);
            if (rawTimes) this.bestStageTimes = JSON.parse(rawTimes);
        } catch (e) { }
    }

    private saveProgress() {
        localStorage.setItem(STORAGE_KEY_LEVEL, this.playerLevel.toString());
        localStorage.setItem(STORAGE_KEY_TP, this.trailPoints.toString());
        localStorage.setItem(STORAGE_KEY_STARS, JSON.stringify(this.stageStars));
        localStorage.setItem(STORAGE_KEY_BEST_TIMES, JSON.stringify(this.bestStageTimes));
        savePlayerAppearance(this.appearance);
        savePlayerUpgrades(this.upgrades);
    }

    private computeMapNodes() {
        const minNode = Math.max(1, this.playerLevel - 2);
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
    }

    private generateScenicForestProps() {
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

    private formatDuration(seconds: number): string {
        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        const s = Math.floor(seconds % 60);
        const pad = (n: number) => n.toString().padStart(2, '0');
        return `${pad(h)}:${pad(m)}:${pad(s)}h`;
    }

    public showMainMenu() {
        if (this.game) {
            this.game.stop();
            this.game = null;
        }
        this.isCreatorOpen = false;
        cancelAnimationFrame(this.previewAnimFrameId);

        this.computeMapNodes();
        this.startMapLoop();
        this.menuSound.startMenuMusic();

        // ERSTSTART-FLOW: Beim allerersten Spielstart zuerst den Welcome-Screen zeigen!
        if (!this.hasCreatedCharacter) {
            this.renderWelcomeScreen();
        } else {
            this.renderFullScreenMapUI();
        }
    }

    /**
     * NEU: Atmosphärischer Welcome-Screen beim ersten Spielstart
     * mit animierter Pixel-Art-Szene und direkter Überleitung in den Charakter-Editor!
     */
    private renderWelcomeScreen() {
        const lang = getLanguage();
        this.uiLayer.innerHTML = `
            <div class="menu-backdrop" style="background: rgba(5, 9, 7, 0.72); z-index: 45;">
                <div class="pixel-panel" style="
                    background: #090d0b;
                    border: 4px solid #ffd166;
                    max-width: 680px;
                    width: 94%;
                    padding: 28px 36px;
                    font-family: ${PIXEL_UI_FONT};
                    text-align: center;
                ">
                    <!-- Sprachauswahl vor dem Charakter-Editor -->
                    <div style="display: flex; justify-content: center; align-items: center; gap: 10px; margin-bottom: 14px;">
                        <span style="font-size: 13px; font-weight: 700; color: #cbd9de; letter-spacing: 1px;">SPRACHE / LANGUAGE:</span>
                        <button id="btn-welcome-lang-de" class="pixel-btn" style="
                            padding: 6px 14px; font-size: 15px; font-weight: 700; cursor: pointer;
                            border: 2px solid ${lang === 'de' ? '#ffd166' : '#3d4a41'};
                            background: ${lang === 'de' ? '#f4b942' : '#141c18'};
                            color: ${lang === 'de' ? '#090d0b' : '#cbd9de'};
                        ">🇩🇪 DEUTSCH</button>
                        <button id="btn-welcome-lang-en" class="pixel-btn" style="
                            padding: 6px 14px; font-size: 15px; font-weight: 700; cursor: pointer;
                            border: 2px solid ${lang === 'en' ? '#ffd166' : '#3d4a41'};
                            background: ${lang === 'en' ? '#f4b942' : '#141c18'};
                            color: ${lang === 'en' ? '#090d0b' : '#cbd9de'};
                        ">🇬🇧 ENGLISH</button>
                    </div>

                    <div style="font-size: 16px; font-weight: 700; color: #a3d977; letter-spacing: 2px; margin-bottom: 6px;">
                        ${tr('WILLKOMMEN BEI', 'WELCOME TO')}
                    </div>
                    <div style="font-size: 40px; font-weight: 700; color: #ffd166; letter-spacing: 2.5px; margin-bottom: 6px;">
                        🥾 WAYFARER’S PULSE
                    </div>
                    <div style="font-size: 18px; font-weight: 600; color: #ffffff; margin-bottom: 18px;">
                        ${tr('Pixel, Puls & Blasenpflaster – Das Weitwander-Abenteuer', 'Pixels, Pulse & Blister Plasters – The Thru-Hiking Adventure')}
                    </div>

                    <!-- Animiertes Pixel-Art-Diorama im Welcome-Screen -->
                    <div class="pixel-panel" style="
                        background: #121a16;
                        border: 3px solid #6b4c30;
                        padding: 10px;
                        margin-bottom: 18px;
                        display: flex;
                        justify-content: center;
                    ">
                        <canvas id="welcomeDioramaCanvas" width="560" height="170" style="width: 100%; max-width: 560px; height: auto;"></canvas>
                    </div>

                    <div class="pixel-panel" style="
                        background: #121a16;
                        border: 2px solid rgba(255,255,255,0.16);
                        padding: 16px 20px;
                        margin-bottom: 22px;
                        text-align: left;
                        font-size: 18px;
                        font-weight: 600;
                        color: #e2e8f0;
                        line-height: 1.55;
                    ">
                        <div>⛰️ ${tr('Meistere <strong>100 Etappen</strong> durch Wälder, Wiesen, Dörfer, Städte & Alpen.', 'Conquer <strong>100 stages</strong> across forests, meadows, villages, cities & Alps.')}</div>
                        <div>💓 ${tr('Steuere <strong>Puls & Kraft</strong> per Mausrad (↑/↓) – [N] Handy-Navi & [F] Foto.', 'Control <strong>Pulse & Effort</strong> via wheel (↑/↓) – [N] Phone Navi & [F] Photo.')}</div>
                        <div>🎨 ${tr('Erstelle jetzt zuerst <strong>deine eigene Wander-Figur</strong>!', 'Start by customizing <strong>your own thru-hiker character</strong>!')}</div>
                    </div>

                    <button id="btn-welcome-create" class="pixel-btn" style="
                        width: 100%;
                        padding: 18px;
                        border: 3px solid #fff3b0;
                        background: linear-gradient(180deg, #f4b942 0%, #c47335 100%);
                        color: #090d0b;
                        font-size: 22px;
                        font-weight: 700;
                        cursor: pointer;
                    ">
                        🎨 ${tr('CHARAKTER ERSTELLEN & STARTEN ➔', 'CREATE CHARACTER & START ➔')}
                    </button>
                </div>
            </div>
        `;

        document.getElementById('btn-welcome-lang-de')?.addEventListener('click', () => {
            setLanguage('de');
            this.renderWelcomeScreen();
        });
        document.getElementById('btn-welcome-lang-en')?.addEventListener('click', () => {
            setLanguage('en');
            this.renderWelcomeScreen();
        });

        // Kleine Lagerfeuer- & Wander-Animation im Welcome-Screen-Canvas
        const wCanvas = document.getElementById('welcomeDioramaCanvas') as HTMLCanvasElement | null;
        let welcomeAnimId = 0;
        if (wCanvas) {
            const wCtx = wCanvas.getContext('2d')!;
            let step = 0;
            const drawWelcomeAnim = () => {
                if (!document.getElementById('welcomeDioramaCanvas')) return;
                step += 0.08;
                wCtx.imageSmoothingEnabled = false;

                // Abendrot-Himmel
                wCtx.fillStyle = '#101f33';
                wCtx.fillRect(0, 0, 560, 60);
                wCtx.fillStyle = '#243c52';
                wCtx.fillRect(0, 60, 560, 45);
                wCtx.fillStyle = '#8c583a';
                wCtx.fillRect(0, 105, 560, 30);

                // Berge & Waldboden
                wCtx.fillStyle = '#182b24';
                wCtx.fillRect(0, 118, 560, 20);
                wCtx.fillStyle = '#305c3b';
                wCtx.fillRect(0, 134, 560, 36);
                wCtx.fillStyle = '#b8924a';
                wCtx.fillRect(0, 142, 560, 12);

                // Tannenbäume im Hintergrund
                [60, 120, 430, 495].forEach(tx => {
                    wCtx.fillStyle = '#2b1d16';
                    wCtx.fillRect(tx, 118, 8, 18);
                    wCtx.fillStyle = '#142b1d';
                    wCtx.fillRect(tx - 12, 96, 32, 24);
                    wCtx.fillStyle = '#24472c';
                    wCtx.fillRect(tx - 8, 78, 24, 20);
                });

                // Lagerfeuer rechts
                const flicker = (Math.floor(Date.now() / 140) % 2) * 4;
                wCtx.fillStyle = '#4a3222';
                wCtx.fillRect(350, 134, 24, 6);
                wCtx.fillStyle = '#e05a47';
                wCtx.fillRect(354, 118 - flicker, 16, 16 + flicker);
                wCtx.fillStyle = '#ffd166';
                wCtx.fillRect(358, 124, 8, 10);

                // Wandernde Figur in der Mitte
                Player.drawCharacterSprite(wCtx, 230, 142, 7, this.appearance, step, {
                    showPlayerArrow: true
                });

                welcomeAnimId = requestAnimationFrame(drawWelcomeAnim);
            };
            drawWelcomeAnim();
        }

        document.getElementById('btn-welcome-create')?.addEventListener('click', () => {
            cancelAnimationFrame(welcomeAnimId);
            this.menuSound.initAudio();
            this.menuSound.playChime();
            this.menuSound.startMenuMusic();
            this.openCharacterCreatorModal(true);
        });
    }

    private startMapLoop() {
        this.isMapActive = true;
        this.mapCanvas.width = window.innerWidth;
        this.mapCanvas.height = window.innerHeight;

        const renderStep = () => {
            if (!this.isMapActive) return;
            this.drawLivingWorldMap();
            this.mapAnimFrameId = requestAnimationFrame(renderStep);
        };
        cancelAnimationFrame(this.mapAnimFrameId);
        this.mapAnimFrameId = requestAnimationFrame(renderStep);
    }

    private stopMapLoop() {
        this.isMapActive = false;
        cancelAnimationFrame(this.mapAnimFrameId);
        cancelAnimationFrame(this.previewAnimFrameId);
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

    private drawLivingWorldMap() {
        const ctx = this.mapCtx;
        const w = this.mapCanvas.width;
        const h = this.mapCanvas.height;
        const P = 4;
        const now = Date.now();
        ctx.imageSmoothingEnabled = false;

        const skyBands = ['#0b1524', '#101f33', '#182c42', '#243c52', '#384c5e', '#5c5a5e', '#8c6d58'];
        const skyHeight = Math.floor(h * 0.22);
        const bandH = Math.ceil(skyHeight / skyBands.length);
        for (let i = 0; i < skyBands.length; i++) {
            ctx.fillStyle = skyBands[i];
            ctx.fillRect(0, i * bandH, w, bandH + 2);
        }

        for (let s = 1; s <= 28; s++) {
            const sx = Math.floor((this.hash(s * 11.1) * w) / P) * P;
            const sy = Math.floor((this.hash(s * 5.7) * (h * 0.10)) / P) * P;
            if (Math.sin(now / 500 + s) > 0.1) {
                ctx.fillStyle = s % 3 === 0 ? '#ffd166' : '#dceef2';
                ctx.fillRect(sx, sy, P, P);
            }
        }

        for (let c = 0; c < 4; c++) {
            const cloudX = Math.floor((((c * w * 0.28) + (now * 0.008 * (c % 2 === 0 ? 1 : 0.7))) % (w + 240)) - 120);
            const cloudY = Math.floor(h * (0.06 + (c % 2) * 0.04));
            ctx.fillStyle = 'rgba(220, 238, 242, 0.16)';
            ctx.fillRect(cloudX, cloudY, P * 18, P * 3);
            ctx.fillRect(cloudX + P * 4, cloudY - P * 2, P * 10, P * 2);
        }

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

        const flowAnim = Math.floor(now / 95) % 6;
        const fallsX = Math.floor((w * 0.84) / P) * P;
        const fallsTopY = Math.floor((h * 0.16) / P) * P;
        const fallsBotY = Math.floor((h * 0.25) / P) * P;

        ctx.fillStyle = '#243440';
        ctx.fillRect(fallsX - P * 5, fallsTopY, P * 10, fallsBotY - fallsTopY);
        ctx.fillStyle = '#1b4965';
        ctx.fillRect(fallsX - P * 2, fallsTopY, P * 4, fallsBotY - fallsTopY);

        // Wasserfall-Gischt bewegt sich streng nach unten (6er-Zyklus ohne Rückwärts-Illusion)
        for (let wy = fallsTopY; wy < fallsBotY; wy += P) {
            const rowIdx = Math.floor((wy - fallsTopY) / P);
            const phase = ((rowIdx - flowAnim) % 6 + 6) % 6;
            if (phase < 2) {
                ctx.fillStyle = phase === 0 ? '#a8e4ff' : '#58b4e3';
                ctx.fillRect(fallsX - P, wy, P * 2, P);
            }
        }
        // Gischt-Becken am Fuß des Wasserfalls
        const splashShift = (flowAnim % 2) * P;
        ctx.fillStyle = '#7cd1ff';
        ctx.fillRect(fallsX - P * 4, fallsBotY - P, P * 8, P * 2);
        ctx.fillStyle = '#dcf2ff';
        ctx.fillRect(fallsX - P * 3 + splashShift, fallsBotY - P, P * 5, P);

        // Fluss fließt vom Wasserfall weg bergab Richtung Vordergrund (Subtraktion von flowAnim!)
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

        // Dezenter, naturbelassener Pixel-Art-Wanderpfad auf dem P=4 Pixelraster
        const drawPixelArtTrail = (points: { x: number; y: number }[]) => {
            if (points.length < 2) return;

            const trailCells = new Set<string>();
            const borderCells = new Set<string>();

            const addPointToGrid = (x: number, y: number) => {
                const gx = Math.floor(x / P);
                const gy = Math.floor(y / P);
                // Schmaler 2-Pixel-Pfad (dezent & naturbelassen)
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

            // Dezenter, leicht eingetretener Schatten-/Moosrand oben & unten
            trailCells.forEach(key => {
                const [gx, gy] = key.split(',').map(Number);
                const candidates = [`${gx},${gy - 1}`, `${gx},${gy + 1}`];
                for (const c of candidates) {
                    if (!trailCells.has(c)) {
                        borderCells.add(c);
                    }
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
                if (h > 0.88) {
                    // Vereinzelter kleiner Trittstein im Pfad
                    ctx.fillStyle = '#5c6662';
                } else if (h > 0.62) {
                    ctx.fillStyle = '#695642';
                } else if (h > 0.24) {
                    ctx.fillStyle = '#574635';
                } else {
                    ctx.fillStyle = '#47392b';
                }
                ctx.fillRect(gx * P, gy * P, P, P);
            });
        };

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
            drawPixelArtTrail(campPts);
        }

        const trailSteps = 180;
        const mainTrailPts: { x: number; y: number }[] = [];
        for (let s = 0; s <= trailSteps; s++) {
            const prog = s / trailSteps;
            const pt = this.getPointOnMapTrail(prog, w, h);
            const naturalWobble = Math.sin(prog * Math.PI * 14) * 3;
            mainTrailPts.push({ x: pt.x, y: pt.y + naturalWobble });
        }
        drawPixelArtTrail(mainTrailPts);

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

            if (prop.type === 'PINE') {
                this.drawMapPineTree(ctx, px, py, P, prop.scale);
            } else if (prop.type === 'DECIDUOUS') {
                this.drawMapDeciduousTree(ctx, px, py, P, prop.seed);
            } else if (prop.type === 'BIRCH') {
                this.drawMapBirchTree(ctx, px, py, P);
            } else if (prop.type === 'ROCK') {
                this.drawMapRock(ctx, px, py, P);
            } else {
                ctx.fillStyle = '#1e3b27';
                ctx.fillRect(px - P * 2, py - P * 2, P * 4, P * 2);
                ctx.fillStyle = '#e05a47';
                ctx.fillRect(px - P, py - P * 2, P, P);
            }
        }

        this.drawBasecampDiorama(ctx, Math.floor((w * 0.15) / P) * P, Math.floor((h * 0.57) / P) * P, P, now);
        this.drawIbexCliffDiorama(ctx, Math.floor((w * 0.21) / P) * P, Math.floor((h * 0.25) / P) * P, P, now);

        const activeNode = this.mapNodes.find(n => n.level === this.selectedMapLevel) || this.mapNodes[0];
        if (activeNode) {
            const spriteP = 8;
            // Spieler groß & deutlich links neben dem aktiven Schild platzieren, komplett unverdeckt
            const charX = Math.floor((activeNode.nx * w - 98) / spriteP) * spriteP;
            const charY = Math.floor((activeNode.ny * h + 24) / spriteP) * spriteP;
            const idlePhase = Math.sin(now / 320) * 0.45;

            // Pixel-Art-Standort-Sockel unter dem Spieler für starke Präsenz
            ctx.fillStyle = 'rgba(255, 209, 102, 0.32)';
            ctx.fillRect(charX - spriteP * 3, charY, spriteP * 7, spriteP);
            ctx.fillStyle = 'rgba(255, 209, 102, 0.55)';
            ctx.fillRect(charX - spriteP * 2, charY, spriteP * 5, Math.floor(spriteP * 0.5));

            Player.drawCharacterSprite(ctx, charX, charY, spriteP, this.appearance, idlePhase, {
                showPlayerArrow: true
            });
        }
    }

    private drawMapPineTree(ctx: CanvasRenderingContext2D, sx: number, y: number, P: number, scale: number) {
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

    private drawMapDeciduousTree(ctx: CanvasRenderingContext2D, sx: number, y: number, P: number, seed: number) {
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

    private drawMapBirchTree(ctx: CanvasRenderingContext2D, sx: number, y: number, P: number) {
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

    private drawMapRock(ctx: CanvasRenderingContext2D, sx: number, y: number, P: number) {
        ctx.fillStyle = '#243038';
        ctx.fillRect(sx - P * 3, y - P * 2, P * 6, P * 2);
        ctx.fillStyle = '#3d4e59';
        ctx.fillRect(sx - P * 2, y - P * 4, P * 4, P * 2);
        ctx.fillStyle = '#6c7d8c';
        ctx.fillRect(sx - P, y - P * 4, P * 2, P);
    }

    private drawBasecampDiorama(ctx: CanvasRenderingContext2D, cx: number, cy: number, P: number, now: number) {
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

    private drawIbexCliffDiorama(ctx: CanvasRenderingContext2D, rx: number, ry: number, P: number, now: number) {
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

    private renderFullScreenMapUI() {
        const activeEvent = EventGenerator.getEventForLevel(this.selectedMapLevel);
        const biomeInfo = EventGenerator.getBiomeInfoForLevel(this.selectedMapLevel);
        const cutoffStr = EventGenerator.formatCutoffHours(activeEvent.maxTimeSeconds);
        const earnedStars = this.stageStars[this.selectedMapLevel] || 0;
        const starDisplay = earnedStars > 0
            ? '★'.repeat(earnedStars) + '☆'.repeat(3 - earnedStars)
            : '☆☆☆';

        const bodyLabel = getBodyTypeLabel(this.appearance.bodyType);
        const hairLabel = getHairStyleLabel(this.appearance.hairStyle);
        const musicMuted = this.menuSound.getIsMusicMuted();
        const lang = getLanguage();

        const nodesHtml = this.mapNodes.map((node) => {
            const lvl = node.level;
            const isCompleted = lvl < this.playerLevel || (this.stageStars[lvl] || 0) > 0;
            const isCurrent = lvl === this.playerLevel;
            const isSelected = lvl === this.selectedMapLevel;
            const isLocked = lvl > this.playerLevel;
            const stars = this.stageStars[lvl] || (lvl < this.playerLevel ? 2 : 0);

            const badgeAbove = isCompleted
                ? `<div style="color: #ffd166; font-size: 20px; letter-spacing: 2px; text-shadow: 0 3px 6px #000; margin-bottom: 3px;">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>`
                : (isCurrent
                    ? `<div style="background: #ffd166; color: #090d0b; font-size: 13px; font-weight: 900; padding: 3px 10px; border-radius: 6px; margin-bottom: 4px; box-shadow: 0 3px 0 #000;">▼ ${tr('AKTUELL', 'CURRENT')}</div>`
                    : `<div style="font-size: 18px; margin-bottom: 3px;">🔒</div>`);

            const bgCol = isSelected
                ? '#f4b942'
                : (isCompleted ? '#38663a' : (isCurrent ? '#9c5221' : '#181f24'));

            const borderCol = isSelected ? '#ffffff' : (isCompleted ? '#a3d977' : (isCurrent ? '#ffd166' : '#4a5661'));
            const textCol = isSelected ? '#090d0b' : (isLocked ? '#7a8b99' : '#ffffff');
            const scale = isSelected ? 'scale(1.18)' : 'scale(1.0)';
            const evt = EventGenerator.getEventForLevel(lvl);

            return `
                <div class="trail-node" data-lvl="${lvl}" data-locked="${isLocked}" style="
                    position: absolute;
                    left: ${node.nx * 100}%;
                    top: ${node.ny * 100}%;
                    transform: translate(-50%, -50%) ${scale};
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    cursor: ${isLocked ? 'not-allowed' : 'pointer'};
                    opacity: ${isLocked ? '0.65' : '1'};
                    transition: transform 0.12s ease;
                    z-index: 10;
                    user-select: none;
                    font-family: ${PIXEL_UI_FONT};
                ">
                    ${badgeAbove}
                    <div style="
                        min-width: 84px;
                        padding: 7px 12px;
                        border-radius: 4px;
                        background: ${bgCol};
                        border: 3px solid ${borderCol};
                        box-shadow: ${isSelected ? '0 0 20px rgba(255, 209, 102, 0.85), 4px 4px 0 #120e0b' : '4px 4px 0 #120e0b'};
                        display: flex;
                        flex-direction: column;
                        align-items: center;
                        justify-content: center;
                    ">
                        <span style="font-size: 22px; font-weight: 700; color: ${textCol}; line-height: 1.05;">#${lvl}</span>
                        <span style="font-size: 13px; font-weight: 700; color: ${textCol};">${evt.distanceKm} KM</span>
                    </div>
                    <div style="width: 8px; height: 10px; background: #3d271d; border-left: 2px solid #5c4028;"></div>
                </div>
            `;
        }).join('');

        const shoeCur = Math.min(40, Math.round((this.upgrades.shoeLevel - 1) * 2.5));
        const shoeNext = Math.min(40, Math.round(this.upgrades.shoeLevel * 2.5));
        const cardioCurBpm = Math.min(9, Math.round((this.upgrades.cardioLevel - 1) * 0.6));
        const cardioNextBpm = Math.min(9, Math.round(this.upgrades.cardioLevel * 0.6));
        const cardioCurKm = ((this.upgrades.cardioLevel - 1) * 1.8).toFixed(1).replace('.0', '');
        const packCur = Math.min(16, Math.round((this.upgrades.packLevel - 1) * 1.1));
        const packNext = Math.min(16, Math.round(this.upgrades.packLevel * 1.1));
        const weatherCur = Math.min(40, Math.round((this.upgrades.weatherLevel - 1) * 2.5));
        const weatherNext = Math.min(40, Math.round(this.upgrades.weatherLevel * 2.5));

        const upgradeRows = [
            {
                key: 'shoeLevel' as keyof PlayerUpgrades,
                icon: '🥾',
                name: tr('Trail-Schuhe', 'Trail Shoes'),
                lvl: this.upgrades.shoeLevel,
                desc: this.upgrades.shoeLevel >= MAX_UPGRADE_LEVEL
                    ? tr(`MAX: -${shoeCur}% Blasen & +Tempo`, `MAX: -${shoeCur}% Blisters & +Pace`)
                    : (this.upgrades.shoeLevel === 1
                        ? tr(`+1 bringt: -${shoeNext}% Blasen & +Tempo`, `+1 gives: -${shoeNext}% Blisters & +Pace`)
                        : tr(`Aktiv: -${shoeCur}% ➔ +1: -${shoeNext}% Blasen`, `Active: -${shoeCur}% ➔ +1: -${shoeNext}% Blisters`))
            },
            {
                key: 'cardioLevel' as keyof PlayerUpgrades,
                icon: '❤️',
                name: tr('VO2max / Puls', 'VO2max / Pulse'),
                lvl: this.upgrades.cardioLevel,
                desc: this.upgrades.cardioLevel >= MAX_UPGRADE_LEVEL
                    ? tr(`MAX: -${cardioCurBpm} BPM & +${cardioCurKm} KM`, `MAX: -${cardioCurBpm} BPM & +${cardioCurKm} KM`)
                    : (this.upgrades.cardioLevel === 1
                        ? tr(`+1 bringt: -${cardioNextBpm} BPM & +1,8 KM Ausdauer`, `+1 gives: -${cardioNextBpm} BPM & +1.8 KM Endurance`)
                        : tr(`Aktiv: -${cardioCurBpm} BPM (+${cardioCurKm} KM) ➔ +1,8 KM`, `Active: -${cardioCurBpm} BPM (+${cardioCurKm} KM) ➔ +1.8 KM`))
            },
            {
                key: 'packLevel' as keyof PlayerUpgrades,
                icon: '🎒',
                name: tr('Rucksack', 'Backpack'),
                lvl: this.upgrades.packLevel,
                desc: this.upgrades.packLevel >= MAX_UPGRADE_LEVEL
                    ? tr(`MAX: -${packCur}% Kraftverbrauch`, `MAX: -${packCur}% Drain`)
                    : (this.upgrades.packLevel === 1
                        ? tr(`+1 bringt: -${packNext}% Kraftverbrauch`, `+1 gives: -${packNext}% Stamina Drain`)
                        : tr(`Aktiv: -${packCur}% ➔ +1: -${packNext}% Kraft`, `Active: -${packCur}% ➔ +1: -${packNext}% Drain`))
            },
            {
                key: 'weatherLevel' as keyof PlayerUpgrades,
                icon: '🧥',
                name: tr('Wetterschutz', 'Weather Gear'),
                lvl: this.upgrades.weatherLevel,
                desc: this.upgrades.weatherLevel >= MAX_UPGRADE_LEVEL
                    ? tr(`MAX: +${weatherCur}% Schutz & Bergab`, `MAX: +${weatherCur}% Guard & Downhill`)
                    : (this.upgrades.weatherLevel === 1
                        ? tr(`+1 bringt: +${weatherNext}% Schutz & +1,5% Bergab`, `+1 gives: +${weatherNext}% Guard & +1.5% Downhill`)
                        : tr(`Aktiv: +${weatherCur}% ➔ +1: +${weatherNext}% Schutz`, `Active: +${weatherCur}% ➔ +1: +${weatherNext}% Guard`))
            }
        ].map(u => {
            const isMax = u.lvl >= MAX_UPGRADE_LEVEL;
            const cost = getUpgradeCost(u.lvl);
            const canAfford = !isMax && this.trailPoints >= cost;
            return `
                <div class="pixel-panel" style="
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 10px;
                    background: #121c16;
                    border: 2px solid ${canAfford ? '#8cb369' : 'rgba(255,255,255,0.18)'};
                    padding: 10px 14px;
                ">
                    <div style="text-align: left;">
                        <div style="font-size: 18px; font-weight: 700; color: #ffffff; margin-bottom: 2px;">
                            ${u.icon} ${u.name} <span style="color: #ffd166;">${tr('St.', 'Lv.')}${u.lvl}</span>
                        </div>
                        <div style="font-size: 14px; font-weight: 600; color: #a3d977;">${u.desc}</div>
                    </div>
                    <button class="btn-buy-upgrade pixel-btn" data-ukey="${u.key}" ${canAfford ? '' : 'disabled'} style="
                        white-space: nowrap;
                        padding: 9px 14px;
                        border: 2px solid ${canAfford ? '#ffd166' : '#3d4a41'};
                        background: ${canAfford ? '#f4b942' : '#18221c'};
                        color: ${canAfford ? '#090d0b' : '#7a8b99'};
                        font-size: 16px;
                        font-weight: 700;
                        cursor: ${canAfford ? 'pointer' : 'not-allowed'};
                    ">
                        ${isMax ? 'MAX' : `+1 (${cost} TP)`}
                    </button>
                </div>
            `;
        }).join('');

        this.uiLayer.innerHTML = `
            <div style="
                position: relative;
                width: 100vw;
                height: 100vh;
                overflow: hidden;
                font-family: ${PIXEL_UI_FONT};
                pointer-events: auto;
            ">
                <!-- OBEN: KOPFLEISTE MIT MUSIK-TOGGLE, SPRACHE & CHARAKTER-EDITOR -->
                <div style="
                    position: absolute;
                    top: 18px;
                    left: 24px;
                    right: 24px;
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    z-index: 20;
                ">
                    <div class="pixel-panel" style="
                        background: #090d0b;
                        border: 3px solid #6b4c30;
                        padding: 12px 20px;
                        display: flex;
                        align-items: center;
                        gap: 16px;
                    ">
                        <div>
                            <div style="font-size: 26px; font-weight: 700; color: #ffd166; letter-spacing: 1.5px;">
                                🥾 WAYFARER’S PULSE
                            </div>
                            <div style="font-size: 15px; font-weight: 600; color: ${biomeInfo.color};">
                                ${biomeInfo.icon} ${biomeInfo.name} • ${tr('Etappe', 'Stage')} ${this.playerLevel}/100
                            </div>
                        </div>

                        <div class="pixel-panel" style="
                            background: #18221c;
                            border: 2px solid #ffd166;
                            padding: 6px 14px;
                            text-align: center;
                        ">
                            <div style="font-size: 12px; color: #ffffff; font-weight: 700;">${tr('TRAIL-PUNKTE', 'TRAIL POINTS')}</div>
                            <div style="font-size: 22px; font-weight: 700; color: #ffd166;">🏅 ${this.trailPoints} TP</div>
                        </div>

                        <button id="btn-toggle-music" class="pixel-btn" style="
                            background: #141c18;
                            border: 2px solid ${musicMuted ? '#4a5661' : '#8cb369'};
                            padding: 10px 12px;
                            color: ${musicMuted ? '#7a8b99' : '#a3d977'};
                            font-size: 15px;
                            font-weight: 700;
                            cursor: pointer;
                        ">
                            ${musicMuted ? tr('🔇 MUSIK: AUS', '🔇 MUSIC: OFF') : tr('🎵 MUSIK: AN', '🎵 MUSIC: ON')}
                        </button>

                        <button id="btn-toggle-lang" class="pixel-btn" style="
                            background: #141c18;
                            border: 2px solid #ffd166;
                            padding: 10px 12px;
                            color: #ffd166;
                            font-size: 15px;
                            font-weight: 700;
                            cursor: pointer;
                        ">
                            🌐 ${lang.toUpperCase()}
                        </button>
                    </div>

                    <button id="btn-open-creator" class="pixel-panel pixel-btn" style="
                        display: flex;
                        align-items: center;
                        gap: 16px;
                        background: #090d0b;
                        border: 3px solid #ffd166;
                        padding: 12px 22px;
                        cursor: pointer;
                        color: #ffffff;
                    ">
                        <span style="
                            display: inline-block;
                            width: 40px;
                            height: 40px;
                            border-radius: 2px;
                            background: ${this.appearance.skinTone};
                            border: 4px solid ${this.appearance.jacketColor};
                            box-shadow: inset 0 9px 0 ${this.appearance.hairColor};
                        "></span>
                        <div style="text-align: left;">
                            <div style="font-size: 15px; font-weight: 700; color: #ffd166; letter-spacing: 1px;">
                                👕 ${tr('CHARAKTER ANPASSEN', 'CUSTOMIZE HIKER')}
                            </div>
                            <div style="font-size: 19px; font-weight: 700; color: #ffffff; margin-top: 2px;">
                                ${bodyLabel} • ${hairLabel}
                            </div>
                        </div>
                    </button>
                </div>

                <!-- MITTE: WEGWEISER -->
                ${nodesHtml}

                <!-- UNTEN: ZWEIGETEILTES DOCK -->
                <div style="
                    position: absolute;
                    bottom: 18px;
                    left: 24px;
                    right: 24px;
                    display: flex;
                    gap: 22px;
                    align-items: stretch;
                    z-index: 20;
                ">
                    <!-- ZONE 1 (LINKS): BASISLAGER -->
                    <div class="pixel-panel" style="
                        flex: 1.3;
                        background: #090d0b;
                        border: 4px solid #8cb369;
                        padding: 18px 22px;
                        display: flex;
                        flex-direction: column;
                        justify-content: space-between;
                    ">
                        <div>
                            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                                <span style="font-size: 20px; font-weight: 700; color: #a3d977;">
                                    🏕️ ${tr('BASISLAGER & AUSRÜSTUNG', 'BASECAMP & GEAR')}
                                </span>
                                <span style="font-size: 16px; color: #a3d977; font-weight: 700;">
                                    ${tr('Training: +5 TP je KM', 'Training: +5 TP per KM')}
                                </span>
                            </div>

                            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 14px;">
                                ${upgradeRows}
                            </div>
                        </div>

                        <button id="btn-free-walk" class="pixel-btn" style="
                            white-space: nowrap;
                            width: 100%;
                            padding: 15px 18px;
                            border: 3px solid #a3d977;
                            background: linear-gradient(180deg, #4a7c59 0%, #2b5238 100%);
                            color: #ffffff;
                            font-size: 19px;
                            font-weight: 700;
                            cursor: pointer;
                        ">
                            🌲 ${tr('FREIES TRAINING STARTEN (OHNE ZEITLIMIT)', 'START FREE TRAINING (NO CUTOFF)')}
                        </button>
                    </div>

                    <!-- ZONE 2 (RECHTS): ETAPPEN-START -->
                    <div class="pixel-panel" style="
                        flex: 1.25;
                        background: #090d0b;
                        border: 4px solid #ffd166;
                        padding: 18px 26px;
                        display: flex;
                        flex-direction: column;
                        justify-content: space-between;
                    ">
                        <div>
                            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                                <span style="font-size: 18px; font-weight: 700; color: #ffd166;">
                                    🏆 ${tr('ETAPPE', 'STAGE')} #${this.selectedMapLevel}
                                </span>
                                <span style="font-size: 20px; font-weight: 700; color: #ffd166;">
                                    ${starDisplay}
                                </span>
                            </div>

                            <div style="font-size: 32px; font-weight: 700; color: #ffffff; margin-bottom: 14px;">
                                ${activeEvent.title}
                            </div>

                            <div style="display: flex; gap: 12px; flex-wrap: wrap; align-items: center;">
                                <div class="pixel-panel" style="background: #141c18; border: 2px solid rgba(255,255,255,0.22); padding: 9px 16px; font-size: 20px; font-weight: 700; color: #ffffff;">
                                    📏 ${activeEvent.distanceKm} KM
                                </div>
                                <div class="pixel-panel" style="background: #141c18; border: 2px solid rgba(255,255,255,0.22); padding: 9px 16px; font-size: 20px; font-weight: 700; color: #a3d977;">
                                    ⛰️ +${activeEvent.elevationHm} ${tr('HM', 'M')}
                                </div>
                                <div class="pixel-panel" style="background: rgba(255, 209, 102, 0.16); border: 2px solid #ffd166; padding: 9px 16px; font-size: 20px; font-weight: 700; color: #ffd166;">
                                    ⏱️ LIMIT: ${cutoffStr}
                                </div>
                                <div class="pixel-panel" style="background: #142219; border: 2px solid #8cb369; padding: 9px 14px; font-size: 18px; font-weight: 700; color: #a3d977;">
                                    🏅 +${activeEvent.baseRewardTp} TP ${tr('Ziel-Bonus (+5 TP/KM)', 'Finish Bonus (+5 TP/KM)')}
                                </div>
                            </div>
                        </div>

                        <button id="btn-start-event" class="pixel-btn" style="
                            margin-top: 14px;
                            width: 100%;
                            padding: 16px;
                            border: 3px solid #fff3b0;
                            background: linear-gradient(180deg, #f4b942 0%, #c47335 100%);
                            color: #090d0b;
                            font-size: 22px;
                            font-weight: 700;
                            cursor: pointer;
                        ">
                            🥾 ${tr(`ETAPPE #${this.selectedMapLevel} STARTEN`, `START STAGE #${this.selectedMapLevel}`)} (${activeEvent.distanceKm} KM)
                        </button>
                    </div>
                </div>
            </div>
        `;

        this.uiLayer.querySelectorAll('.trail-node').forEach(node => {
            node.addEventListener('click', () => {
                const isLocked = (node as HTMLElement).getAttribute('data-locked') === 'true';
                if (isLocked) return;
                this.selectedMapLevel = parseInt((node as HTMLElement).getAttribute('data-lvl') || '1', 10);
                this.renderFullScreenMapUI();
            });
        });

        this.uiLayer.querySelectorAll('.btn-buy-upgrade').forEach(btn => {
            btn.addEventListener('click', () => {
                const key = (btn as HTMLElement).getAttribute('data-ukey') as keyof PlayerUpgrades;
                if (!key) return;
                const currentLvl = this.upgrades[key];
                if (currentLvl >= MAX_UPGRADE_LEVEL) return;
                const cost = getUpgradeCost(currentLvl);
                if (this.trailPoints >= cost) {
                    this.trailPoints -= cost;
                    this.upgrades[key] = currentLvl + 1;
                    this.menuSound.playKarmaBoostSound();
                    this.saveProgress();
                    this.renderFullScreenMapUI();
                }
            });
        });

        document.getElementById('btn-toggle-music')?.addEventListener('click', () => {
            this.menuSound.initAudio();
            const nowMuted = this.menuSound.toggleMusicMute();
            if (!nowMuted) this.menuSound.startMenuMusic();
            this.renderFullScreenMapUI();
        });

        document.getElementById('btn-toggle-lang')?.addEventListener('click', () => {
            setLanguage(getLanguage() === 'de' ? 'en' : 'de');
            this.renderFullScreenMapUI();
        });

        document.getElementById('btn-open-creator')?.addEventListener('click', () => {
            this.openCharacterCreatorModal(false);
        });

        document.getElementById('btn-start-event')?.addEventListener('click', () => {
            this.startEvent(activeEvent);
        });

        document.getElementById('btn-free-walk')?.addEventListener('click', () => {
            this.startFreeWalk();
        });
    }

    private getSatSliderBg(h: number, l: number): string {
        return `linear-gradient(90deg, hsl(${h}, 0%, ${l}%) 0%, hsl(${h}, 100%, ${l}%) 100%)`;
    }

    private getLightSliderBg(h: number, s: number): string {
        return `linear-gradient(90deg, hsl(${h}, ${s}%, 12%) 0%, hsl(${h}, ${s}%, 50%) 50%, hsl(${h}, ${s}%, 90%) 100%)`;
    }

    /**
     * NEU: STARDEW-VALLEY-STYLE CHARAKTER-EDITOR MIT 3 HSL-FARBSCHIEBEREGLERN
     * FÜR ALLE 6 FARBKATEGORIEN (Haut, Haare/Kopf, Jacke, Hose, Rucksack & Schuhe!)
     */
    private openCharacterCreatorModal(isFirstTimeOnboarding = false) {
        this.isCreatorOpen = true;
        cancelAnimationFrame(this.previewAnimFrameId);

        const bodyBtns = APPEARANCE_PRESETS.bodyTypes.map(b => {
            const active = this.appearance.bodyType === b.id;
            return `<button class="cc-body-btn" data-val="${b.id}" style="
                flex: 1; min-width: 0; padding: 9px 4px; border-radius: 8px; cursor: pointer; font-family: inherit; font-size: 14px; font-weight: 900;
                border: 3px solid ${active ? '#ffd166' : 'rgba(255,255,255,0.22)'};
                background: ${active ? '#f4b942' : '#141c18'};
                color: ${active ? '#090d0b' : '#ffffff'};
            ">${getBodyTypeLabel(b.id)}</button>`;
        }).join('');

        const currentHairIdx = Math.max(0, APPEARANCE_PRESETS.hairStyles.findIndex(h => h.style === this.appearance.hairStyle));
        const currentHairObj = APPEARANCE_PRESETS.hairStyles[currentHairIdx] || APPEARANCE_PRESETS.hairStyles[0];

        // Baut für jede der 6 Farbkategorien einen Stardew-Valley-Style 3-Slider-Block (Farbton, Sättigung, Helligkeit) + Presets!
        const colorCategories: {
            prop: keyof PlayerAppearance;
            title: string;
            presets: { color: string; label: string }[];
        }[] = [
                { prop: 'skinTone', title: tr('1. HAUTFARBE', '1. SKIN TONE'), presets: APPEARANCE_PRESETS.skinTones },
                { prop: 'hairColor', title: tr('2. HAARE / KOPF', '2. HAIR / HEAD'), presets: APPEARANCE_PRESETS.hairColors },
                { prop: 'jacketColor', title: tr('3. JACKENFARBE', '3. JACKET'), presets: APPEARANCE_PRESETS.jacketColors },
                { prop: 'pantsColor', title: tr('4. HOSENFARBE', '4. PANTS'), presets: APPEARANCE_PRESETS.pantsColors },
                { prop: 'packColor', title: tr('5. RUCKSACKFARBE', '5. BACKPACK'), presets: APPEARANCE_PRESETS.packColors },
                { prop: 'shoeColor', title: tr('6. SCHUHFARBE', '6. SHOES'), presets: APPEARANCE_PRESETS.shoeColors }
            ];

        const colorPickerBlocksHtml = colorCategories.map(cat => {
            const hexVal = (this.appearance[cat.prop] as string) || '#8d5524';
            const hsl = this.hexToHsl(hexVal);
            const satBg = this.getSatSliderBg(hsl.h, hsl.l);
            const lightBg = this.getLightSliderBg(hsl.h, hsl.s);

            const presetDots = cat.presets.map(p => `
                <button class="cc-preset-dot" data-prop="${cat.prop}" data-hex="${p.color}" title="${p.label}" style="
                    width: 20px; height: 20px; flex-shrink: 0; border-radius: 5px; cursor: pointer;
                    background: ${p.color};
                    border: 2px solid rgba(255,255,255,0.45);
                "></button>
            `).join('');

            return `
                <div style="
                    min-width: 0;
                    overflow: hidden;
                    background: #121a16;
                    border: 2px solid rgba(255,255,255,0.16);
                    border-radius: 10px;
                    padding: 10px 12px;
                ">
                    <div style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 6px; margin-bottom: 8px;">
                        <div style="display: flex; align-items: center; gap: 8px; min-width: 0;">
                            <span id="swatch-${cat.prop}" style="
                                display: inline-block; flex-shrink: 0; width: 24px; height: 24px; border-radius: 6px;
                                background: ${hexVal}; border: 2px solid #ffffff;
                            "></span>
                            <span style="font-size: 14px; font-weight: 900; color: #ffd166; white-space: nowrap;">${cat.title}</span>
                        </div>
                        <div style="display: flex; flex-wrap: wrap; gap: 4px;">${presetDots}</div>
                    </div>

                    <!-- 3 Stardew-Valley-Style HSL-Schieberegler (Farbton, Sättigung, Helligkeit) -->
                    <div style="display: flex; flex-direction: column; gap: 5px; font-size: 13px; font-weight: 800; color: #cbd9de;">
                        <div style="display: flex; align-items: center; gap: 8px; min-width: 0;">
                            <span style="width: 20px; flex-shrink: 0; color: #ffffff;">${tr('F:', 'H:')}</span>
                            <input type="range" class="hsl-slider" data-prop="${cat.prop}" data-chan="h" min="0" max="360" value="${hsl.h}" style="
                                flex: 1; min-width: 0; height: 10px; border-radius: 5px; appearance: none; cursor: pointer;
                                background: linear-gradient(90deg, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%);
                            ">
                            <span id="val-${cat.prop}-h" style="width: 30px; flex-shrink: 0; text-align: right; color: #ffd166;">${hsl.h}</span>
                        </div>

                        <div style="display: flex; align-items: center; gap: 8px; min-width: 0;">
                            <span style="width: 20px; flex-shrink: 0; color: #ffffff;">S:</span>
                            <input type="range" class="hsl-slider" data-prop="${cat.prop}" data-chan="s" min="0" max="100" value="${hsl.s}" style="
                                flex: 1; min-width: 0; height: 10px; border-radius: 5px; appearance: none; cursor: pointer;
                                background: ${satBg};
                            ">
                            <span id="val-${cat.prop}-s" style="width: 30px; flex-shrink: 0; text-align: right; color: #ffd166;">${hsl.s}</span>
                        </div>

                        <div style="display: flex; align-items: center; gap: 8px; min-width: 0;">
                            <span style="width: 20px; flex-shrink: 0; color: #ffffff;">${tr('H:', 'L:')}</span>
                            <input type="range" class="hsl-slider" data-prop="${cat.prop}" data-chan="l" min="12" max="90" value="${hsl.l}" style="
                                flex: 1; min-width: 0; height: 10px; border-radius: 5px; appearance: none; cursor: pointer;
                                background: ${lightBg};
                            ">
                            <span id="val-${cat.prop}-l" style="width: 30px; flex-shrink: 0; text-align: right; color: #ffd166;">${hsl.l}</span>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        this.uiLayer.innerHTML = `
            <div class="menu-backdrop" style="padding: 16px; z-index: 50; background: rgba(0,0,0,0.84);">
                <div class="pixel-panel" style="
                    max-width: 1080px;
                    width: 96%;
                    max-height: 94vh;
                    overflow-y: auto;
                    overflow-x: hidden;
                    padding: 24px 28px;
                    border: 4px solid #ffd166;
                    background: #090d0b;
                    font-family: ${PIXEL_UI_FONT};
                    text-align: left;
                ">
                    <div style="display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; margin-bottom: 16px;">
                        <div>
                            <div style="font-size: 28px; font-weight: 900; color: #ffd166;">
                                ${isFirstTimeOnboarding ? tr('🥾 ERSTELLE DEINE WANDER-FIGUR', '🥾 CREATE YOUR HIKER') : tr('👕 CHARAKTER ANPASSEN', '👕 CUSTOMIZE HIKER')}
                            </div>
                            <div style="font-size: 15px; font-weight: 800; color: #a3d977;">
                                ${tr('Wähle Körperform, Frisur und mische jede Farbe stufenlos per Regler!', 'Choose body shape, hairstyle & blend every color smoothly via sliders!')}
                            </div>
                        </div>
                        <button id="btn-random-char" style="
                            padding: 12px 18px; border-radius: 10px; border: 3px solid #8cb369;
                            background: #142219; color: #a3d977;
                            font-family: inherit; font-size: 17px; font-weight: 900; cursor: pointer;
                        ">🎲 ${tr('ZUFALLS-LOOK', 'RANDOM LOOK')}</button>
                    </div>

                    <div style="display: flex; gap: 20px; align-items: stretch; flex-wrap: wrap;">
                        <!-- LINKE SPALTE: VORSCHAU + KÖRPERFORM + FRISUR-PFEILWAHL (WIE STARDEW VALLEY) -->
                        <div style="
                            width: 274px;
                            max-width: 100%;
                            flex-shrink: 0;
                            background: #121a16;
                            border: 3px solid #6b4c30;
                            border-radius: 12px;
                            padding: 16px;
                            display: flex;
                            flex-direction: column;
                            justify-content: space-between;
                        ">
                            <div style="
                                background: linear-gradient(180deg, #162a36 0%, #244734 74%, #3d2b22 74%, #1c1510 100%);
                                border: 2px solid rgba(255,255,255,0.18);
                                border-radius: 10px;
                                display: flex;
                                flex-direction: column;
                                align-items: center;
                                padding: 10px;
                            ">
                                <canvas id="charPreviewCanvas" width="190" height="200"></canvas>
                            </div>

                            <!-- Körperform: Weiblich | Männlich | Divers -->
                            <div style="margin-top: 12px;">
                                <div style="font-size: 14px; color: #ffd166; font-weight: 900; margin-bottom: 6px; text-align: center;">
                                    ${tr('KÖRPERFORM', 'BODY TYPE')}
                                </div>
                                <div style="display: flex; gap: 6px;">${bodyBtns}</div>
                            </div>

                            <!-- Frisur / Kopfbedeckung mit Stardew-Pfeilen ◀ / ▶ -->
                            <div style="margin-top: 12px;">
                                <div style="font-size: 14px; color: #ffd166; font-weight: 900; margin-bottom: 6px; text-align: center;">
                                    ${tr('FRISUR / KOPF', 'HAIR / HEADGEAR')} (${currentHairIdx + 1}/${APPEARANCE_PRESETS.hairStyles.length})
                                </div>
                                <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px;">
                                    <button id="btn-hair-prev" style="
                                        width: 44px; height: 42px; border-radius: 8px; border: 2px solid #ffd166;
                                        background: #18221c; color: #ffd166; font-size: 20px; font-weight: 900; cursor: pointer;
                                    ">◀</button>
                                    <div style="flex: 1; text-align: center; font-size: 18px; font-weight: 900; color: #ffffff;">
                                        ${getHairStyleLabel(currentHairObj.style)}
                                    </div>
                                    <button id="btn-hair-next" style="
                                        width: 44px; height: 42px; border-radius: 8px; border: 2px solid #ffd166;
                                        background: #18221c; color: #ffd166; font-size: 20px; font-weight: 900; cursor: pointer;
                                    ">▶</button>
                                </div>
                            </div>
                        </div>

                        <!-- RECHTE SPALTE: 2x3 GRID MIT DEN 6 STARDEW-HSL-FARBPICKERN (INKL. SCHUHFARBE!) -->
                        <div style="
                            flex: 1;
                            min-width: 300px;
                            display: grid;
                            grid-template-columns: repeat(2, minmax(0, 1fr));
                            gap: 12px;
                        ">
                            ${colorPickerBlocksHtml}
                        </div>
                    </div>

                    <button id="btn-save-creator" style="
                        margin-top: 18px; width: 100%; padding: 16px; border-radius: 12px;
                        border: 3px solid #fff3b0; background: linear-gradient(180deg, #f4b942 0%, #c47335 100%);
                        color: #090d0b; font-family: inherit; font-size: 21px; font-weight: 900; cursor: pointer;
                        box-shadow: 0 5px 0 #5c3412;
                    ">
                        ${isFirstTimeOnboarding ? tr('✓ CHARAKTER SPEICHERN & ABENTEUER BEGINNEN!', '✓ SAVE CHARACTER & START ADVENTURE!') : tr('✓ SPEICHERN & ZURÜCK ZUR KARTE', '✓ SAVE & BACK TO MAP')}
                    </button>
                </div>
            </div>
        `;

        // Live-Vorschau-Loop
        const prevCanvas = document.getElementById('charPreviewCanvas') as HTMLCanvasElement | null;
        if (prevCanvas) {
            const pCtx = prevCanvas.getContext('2d')!;
            let previewStep = 0;
            const renderPreview = () => {
                if (!this.isCreatorOpen) return;
                previewStep += 0.09;
                pCtx.clearRect(0, 0, prevCanvas.width, prevCanvas.height);
                pCtx.imageSmoothingEnabled = false;

                pCtx.fillStyle = '#58875a';
                pCtx.fillRect(15, 158, 160, 10);
                pCtx.fillStyle = '#3d2b22';
                pCtx.fillRect(15, 168, 160, 22);

                Player.drawCharacterSprite(pCtx, 95, 158, 10, this.appearance, previewStep, {
                    showPlayerArrow: false
                });

                this.previewAnimFrameId = requestAnimationFrame(renderPreview);
            };
            renderPreview();
        }

        // Körperform-Buttons
        this.uiLayer.querySelectorAll('.cc-body-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.appearance.bodyType = ((btn as HTMLElement).getAttribute('data-val') || 'FEMALE') as any;
                this.saveProgress();
                this.openCharacterCreatorModal(isFirstTimeOnboarding);
            });
        });

        // Frisur Vor/Zurück-Pfeile (wie in Stardew Valley!)
        document.getElementById('btn-hair-prev')?.addEventListener('click', () => {
            const styles = APPEARANCE_PRESETS.hairStyles;
            const nextIdx = (currentHairIdx - 1 + styles.length) % styles.length;
            this.appearance.hairStyle = styles[nextIdx].style;
            this.saveProgress();
            this.openCharacterCreatorModal(isFirstTimeOnboarding);
        });

        document.getElementById('btn-hair-next')?.addEventListener('click', () => {
            const styles = APPEARANCE_PRESETS.hairStyles;
            const nextIdx = (currentHairIdx + 1) % styles.length;
            this.appearance.hairStyle = styles[nextIdx].style;
            this.saveProgress();
            this.openCharacterCreatorModal(isFirstTimeOnboarding);
        });

        // Stufenlose HSL-Schieberegler in Echtzeit (ohne DOM-Reload beim Ziehen!)
        this.uiLayer.querySelectorAll('.hsl-slider').forEach(slider => {
            slider.addEventListener('input', () => {
                const prop = (slider as HTMLElement).getAttribute('data-prop') as keyof PlayerAppearance;
                if (!prop) return;

                const hInput = this.uiLayer.querySelector(`.hsl-slider[data-prop="${prop}"][data-chan="h"]`) as HTMLInputElement;
                const sInput = this.uiLayer.querySelector(`.hsl-slider[data-prop="${prop}"][data-chan="s"]`) as HTMLInputElement;
                const lInput = this.uiLayer.querySelector(`.hsl-slider[data-prop="${prop}"][data-chan="l"]`) as HTMLInputElement;

                const h = parseInt(hInput.value, 10) || 0;
                const s = parseInt(sInput.value, 10) || 0;
                const l = parseInt(lInput.value, 10) || 50;

                const newHex = this.hslToHex(h, s, l);
                (this.appearance as any)[prop] = newHex;

                // Zahlen & Vorschau-Quadrat live aktualisieren
                const hLabel = document.getElementById(`val-${prop}-h`);
                const sLabel = document.getElementById(`val-${prop}-s`);
                const lLabel = document.getElementById(`val-${prop}-l`);
                const swatch = document.getElementById(`swatch-${prop}`);

                if (hLabel) hLabel.textContent = h.toString();
                if (sLabel) sLabel.textContent = s.toString();
                if (lLabel) lLabel.textContent = l.toString();
                if (swatch) swatch.style.background = newHex;

                // Sättigungs- & Helligkeits-Gradienten live an den aktuellen Farbton anpassen!
                sInput.style.background = this.getSatSliderBg(h, l);
                lInput.style.background = this.getLightSliderBg(h, s);

                this.saveProgress();
            });
        });

        // Klick auf Schnell-Preset-Farbpunkte
        this.uiLayer.querySelectorAll('.cc-preset-dot').forEach(dot => {
            dot.addEventListener('click', () => {
                const prop = (dot as HTMLElement).getAttribute('data-prop') as keyof PlayerAppearance;
                const hex = (dot as HTMLElement).getAttribute('data-hex') || '#ffffff';
                if (prop) {
                    (this.appearance as any)[prop] = hex;
                    this.saveProgress();
                    this.openCharacterCreatorModal(isFirstTimeOnboarding);
                }
            });
        });

        // Zufalls-Look-Würfel
        document.getElementById('btn-random-char')?.addEventListener('click', () => {
            const pick = <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
            this.appearance = {
                bodyType: pick(APPEARANCE_PRESETS.bodyTypes).id,
                skinTone: pick(APPEARANCE_PRESETS.skinTones).color,
                hairStyle: pick(APPEARANCE_PRESETS.hairStyles).style,
                hairColor: pick(APPEARANCE_PRESETS.hairColors).color,
                jacketColor: pick(APPEARANCE_PRESETS.jacketColors).color,
                pantsColor: pick(APPEARANCE_PRESETS.pantsColors).color,
                packColor: pick(APPEARANCE_PRESETS.packColors).color,
                shoeColor: pick(APPEARANCE_PRESETS.shoeColors).color
            };
            this.saveProgress();
            this.openCharacterCreatorModal(isFirstTimeOnboarding);
        });

        // Speichern & Weiter
        document.getElementById('btn-save-creator')?.addEventListener('click', () => {
            this.isCreatorOpen = false;
            this.hasCreatedCharacter = true;
            localStorage.setItem(STORAGE_KEY_CHAR_CREATED, 'true');
            cancelAnimationFrame(this.previewAnimFrameId);
            this.menuSound.playKarmaBoostSound();
            this.saveProgress();
            this.renderFullScreenMapUI();
        });
    }

    private startEvent(eventConfig: HikingEventConfig) {
        this.stopMapLoop();
        this.menuSound.stopMenuMusic();
        this.menuSound.playStartMarchMelody();
        this.uiLayer.innerHTML = '';

        if (this.game) {
            this.game.stop();
        }

        this.game = new Game('gameCanvas', eventConfig.level);
        this.game.setDemoMode(false);
        this.game.setEventGoal(eventConfig.distanceKm, eventConfig.maxTimeSeconds);

        this.game.onGameOver = (stats) => {
            this.showGameOverScreen(eventConfig, stats);
        };

        this.game.start();
    }

    private startFreeWalk() {
        this.stopMapLoop();
        this.menuSound.stopMenuMusic();
        this.menuSound.playStartMarchMelody();
        this.uiLayer.innerHTML = '';

        if (this.game) {
            this.game.stop();
        }

        this.game = new Game('gameCanvas', this.playerLevel);
        this.game.setDemoMode(false);

        this.game.onGameOver = (stats) => {
            this.showGameOverScreen(null, stats);
        };

        this.game.start();
    }

    private showGameOverScreen(
        eventConfig: HikingEventConfig | null,
        stats: GameOverStats
    ) {
        const isSuccess = stats.reason === 'FINISHED';

        const distanceTp = Math.max(5, Math.round(stats.distanceKm * 5));
        let finishBonusTp = 0;
        let speedBonusTp = 0;
        let pbBonusTp = 0;
        let savedMinutes = 0;
        let finishNote = '';
        let earnedStars: 0 | 1 | 2 | 3 = 0;

        if (isSuccess && eventConfig) {
            earnedStars = EventGenerator.calculateStars(stats.elapsedSeconds, eventConfig.maxTimeSeconds);
            const prevStars = this.stageStars[eventConfig.level] || 0;

            const isFirstClearOrUpgrade = earnedStars > prevStars;
            const starMult = earnedStars === 3 ? 1.35 : (earnedStars === 2 ? 1.15 : 1.0);
            const rawFinishTp = Math.round(eventConfig.baseRewardTp * starMult);
            finishBonusTp = isFirstClearOrUpgrade ? rawFinishTp : Math.round(rawFinishTp * 0.35);
            finishNote = isFirstClearOrUpgrade ? `(${starsStrForNote(earnedStars)})` : '(Wiederholung 35%)';

            // Tempo-Prämie: Schneller ins Ziel = mehr Risiko = mehr TP!
            const savedRatio = Math.max(0, 1 - stats.elapsedSeconds / Math.max(1, eventConfig.maxTimeSeconds));
            savedMinutes = Math.max(0, Math.round((eventConfig.maxTimeSeconds - stats.elapsedSeconds) / 60));
            speedBonusTp = Math.round(eventConfig.baseRewardTp * savedRatio * 0.85);

            const prevBest = this.bestStageTimes[eventConfig.level];
            if (prevBest === undefined || stats.elapsedSeconds < prevBest) {
                if (prevBest !== undefined) pbBonusTp = 15;
                this.bestStageTimes[eventConfig.level] = Math.round(stats.elapsedSeconds);
            }

            this.stageStars[eventConfig.level] = Math.max(prevStars, earnedStars);

            if (eventConfig.level === this.playerLevel) {
                this.playerLevel = Math.min(100, this.playerLevel + 1);
                this.selectedMapLevel = this.playerLevel;
            }
        }

        function starsStrForNote(s: number) {
            return '★'.repeat(s) + '☆'.repeat(3 - s);
        }

        const karmaTp = stats.karmaTp || 0;
        const discoveryTp = stats.discoveryTp || 0;
        const photoTp = stats.photoTp || 0;
        const totalEarnedTp = distanceTp + finishBonusTp + speedBonusTp + pbBonusTp + karmaTp + discoveryTp + photoTp;
        this.trailPoints += totalEarnedTp;
        this.saveProgress();

        const eventName = eventConfig ? eventConfig.title.toUpperCase() : tr('FREIES TRAINING', 'FREE TRAINING');
        const starsStr = earnedStars > 0 ? `${'★'.repeat(earnedStars)}${'☆'.repeat(3 - earnedStars)}` : '';

        const titleText = isSuccess
            ? `${starsStr} ${tr('ZIEL ERREICHT!', 'FINISH REACHED!')}`
            : (stats.reason === 'TIMEOUT' ? tr('⏱️ ZEITLIMIT ABGELAUFEN', '⏱️ CUTOFF EXCEEDED') : tr('🛑 MARSCH BEENDET', '🛑 HIKE ENDED'));

        const borderColor = isSuccess ? '#ffd166' : '#8cb369';
        const avgPace = stats.elapsedSeconds > 0
            ? (stats.distanceKm / (stats.elapsedSeconds / 3600)).toFixed(1)
            : '0.0';

        const nextEvent = (isSuccess && eventConfig && eventConfig.level < 100)
            ? EventGenerator.getEventForLevel(eventConfig.level + 1)
            : null;

        const photosHtml = stats.capturedPhotos && stats.capturedPhotos.length > 0 ? `
            <div class="pixel-panel" style="
                background: #121a16;
                border: 2px solid rgba(124,209,255,0.28);
                padding: 12px 16px;
                margin-bottom: 14px;
            ">
                <div style="font-size: 13px; font-weight: 700; color: #7cd1ff; margin-bottom: 8px; letter-spacing: 1px;">
                    📸 ${tr(`DEIN ETAPPEN-ALBUM (${stats.photoCount} SCHNAPPSCHÜSSE):`, `YOUR STAGE ALBUM (${stats.photoCount} SNAPSHOTS):`)}
                </div>
                <div style="display: flex; gap: 10px; overflow-x: auto; padding-bottom: 4px;">
                    ${stats.capturedPhotos.map(ph => `
                        <div style="flex-shrink: 0; width: 136px; background: #090d0b; border: 2px solid #cbd9de; padding: 4px; text-align: center;">
                            ${ph.dataUrl ? `<img src="${ph.dataUrl}" style="width: 100%; height: 72px; object-fit: cover; image-rendering: pixelated; display: block;">` : ''}
                            <div style="font-size: 10px; font-weight: 700; color: #ffd166; margin-top: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${ph.label} (+${ph.bonusTp})</div>
                        </div>
                    `).join('')}
                </div>
            </div>
        ` : '';

        this.uiLayer.innerHTML = `
            <div class="menu-backdrop" style="background: rgba(0,0,0,0.84);">
                <div class="pixel-panel" style="
                    background: #090d0b;
                    border: 4px solid ${borderColor};
                    max-width: 680px;
                    width: 94%;
                    max-height: 92vh;
                    overflow-y: auto;
                    padding: 24px 30px;
                    font-family: ${PIXEL_UI_FONT};
                    text-align: left;
                ">
                    <div style="font-size: 16px; font-weight: 700; color: #a3d977; letter-spacing: 1px;">
                        ${eventName}
                    </div>
                    <div style="font-size: 32px; font-weight: 700; color: ${borderColor}; margin: 4px 0 14px 0;">
                        ${titleText}
                    </div>

                    <!-- ETAPPEN-BILANZ -->
                    <div class="pixel-panel" style="
                        background: #121a16;
                        border: 2px solid rgba(255,255,255,0.18);
                        padding: 12px 16px;
                        margin-bottom: 12px;
                        display: flex;
                        flex-wrap: wrap;
                        gap: 12px;
                        justify-content: space-between;
                        font-size: 16px;
                        font-weight: 600;
                        color: #cbd9de;
                    ">
                        <span>⏱️ ${this.formatDuration(stats.elapsedSeconds)} (~${avgPace} km/h)</span>
                        <span>⛰️ +${stats.elevationHm} ${tr('HM', 'M')}</span>
                        <span>💓 Max ${stats.maxHeartRate} BPM</span>
                        <span>🦌 ${stats.wildlifeCount} ${tr('Tiere', 'Wildlife')}</span>
                        <span>📱 ${stats.navSuccessCount} ${tr('Navi', 'Navi')}${stats.offTrackCount > 0 ? tr(` (${stats.offTrackCount}× verlaufen)`, ` (${stats.offTrackCount}× lost)`) : ''}</span>
                    </div>

                    <!-- TRANSPARENTE TRAIL-PUNKTE (TP) AUFSCHLÜSSELUNG -->
                    <div class="pixel-panel" style="
                        background: #121a16;
                        border: 2px solid rgba(255,255,255,0.18);
                        padding: 14px 18px;
                        margin-bottom: 14px;
                        font-size: 18px;
                        font-weight: 600;
                        color: #ffffff;
                        line-height: 1.65;
                    ">
                        <div style="font-size: 13px; font-weight: 700; color: #ffd166; margin-bottom: 6px; letter-spacing: 1px;">
                            ${tr('TRAIL-PUNKTE (WÄHRUNG FÜR BASISLAGER-UPGRADES):', 'TRAIL POINTS (CURRENCY FOR BASECAMP UPGRADES):')}
                        </div>
                        <div style="display: flex; justify-content: space-between;">
                            <span>📏 ${tr(`Strecke (${stats.distanceKm.toFixed(2)} KM × 5 TP):`, `Distance (${stats.distanceKm.toFixed(2)} KM × 5 TP):`)}</span>
                            <span style="color: #a3d977;">+${distanceTp} TP</span>
                        </div>
                        ${isSuccess ? `
                        <div style="display: flex; justify-content: space-between;">
                            <span>🏆 ${tr('Ziel-Prämie', 'Finish Bonus')} ${finishNote === '(Wiederholung 35%)' ? tr('(Wiederholung 35%)', '(Replay 35%)') : finishNote}:</span>
                            <span style="color: #ffd166;">+${finishBonusTp} TP</span>
                        </div>` : ''}
                        ${speedBonusTp > 0 ? `
                        <div style="display: flex; justify-content: space-between;">
                            <span>⚡ ${tr(`Tempo-Prämie (${savedMinutes} Min. vor Limit):`, `Speed Bonus (${savedMinutes}m under cutoff):`)}</span>
                            <span style="color: #ffd166;">+${speedBonusTp} TP</span>
                        </div>` : ''}
                        ${pbBonusTp > 0 ? `
                        <div style="display: flex; justify-content: space-between;">
                            <span>🥇 ${tr('Neue Bestzeit-Prämie:', 'New Personal Best:')}</span>
                            <span style="color: #ffd166;">+${pbBonusTp} TP</span>
                        </div>` : ''}
                        ${karmaTp > 0 ? `
                        <div style="display: flex; justify-content: space-between;">
                            <span>🤝 ${tr(`Trail-Karma (${stats.karmaCount}× geholfen):`, `Trail Karma (helped ${stats.karmaCount}×):`)}</span>
                            <span style="color: #7cd1ff;">+${karmaTp} TP</span>
                        </div>` : ''}
                        ${discoveryTp > 0 ? `
                        <div style="display: flex; justify-content: space-between;">
                            <span>🏔️ ${tr(`Entdeckungen (${stats.discoveryCount}× Gipfel/Quelle/Navi):`, `Discoveries (${stats.discoveryCount}× Spots/Navi):`)}</span>
                            <span style="color: #a3d977;">+${discoveryTp} TP</span>
                        </div>` : ''}
                        ${photoTp > 0 ? `
                        <div style="display: flex; justify-content: space-between;">
                            <span>📸 ${tr(`Foto-Ausbeute (${stats.photoCount} Fotos):`, `Photo Album (${stats.photoCount} shots):`)}</span>
                            <span style="color: #7cd1ff;">+${photoTp} TP</span>
                        </div>` : ''}
                        <div style="border-top: 2px solid rgba(255,255,255,0.18); margin-top: 8px; padding-top: 8px; display: flex; justify-content: space-between; font-size: 21px; font-weight: 700; color: #ffd166;">
                            <span>🏅 ${tr('Gesamt erhalten:', 'Total Earned:')}</span>
                            <span>+${totalEarnedTp} TP (${tr('Konto', 'Total')}: ${this.trailPoints} TP)</span>
                        </div>
                    </div>

                    ${photosHtml}

                    <div style="display: flex; flex-direction: column; gap: 10px;">
                        ${nextEvent ? `
                        <button id="btn-next-stage" class="pixel-btn" style="
                            width: 100%; padding: 15px;
                            border: 3px solid #fff3b0; background: linear-gradient(180deg, #f4b942 0%, #c47335 100%);
                            color: #090d0b; font-size: 21px; font-weight: 700; cursor: pointer;
                        ">
                            🥾 ${tr(`DIREKT ZUR ETAPPE #${nextEvent.level}:`, `NEXT STAGE #${nextEvent.level}:`)} ${nextEvent.title.toUpperCase()} (${nextEvent.distanceKm} KM)
                        </button>` : ''}

                        <button id="btn-back-menu" class="pixel-btn" style="
                            width: 100%; padding: 15px;
                            border: 3px solid ${nextEvent ? '#8cb369' : '#fff3b0'};
                            background: ${nextEvent ? '#142219' : 'linear-gradient(180deg, #f4b942 0%, #c47335 100%)'};
                            color: ${nextEvent ? '#a3d977' : '#090d0b'}; font-size: 21px; font-weight: 700; cursor: pointer;
                        ">
                            🗺️ ${tr('ZUR WANDERKARTE & AUSRÜSTUNG', 'TO TRAIL MAP & GEAR')}
                        </button>
                    </div>
                </div>
            </div>
        `;

        document.getElementById('btn-next-stage')?.addEventListener('click', () => {
            if (nextEvent) this.startEvent(nextEvent);
        });

        document.getElementById('btn-back-menu')?.addEventListener('click', () => {
            this.showMainMenu();
        });
    }

    private setupGlobalKeys() {
        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.game && !this.game.getIsPaused()) {
                if (this.uiLayer.innerHTML.trim() !== '') return;

                this.game.pause();
                const g = this.game as any;
                const walkedKm = g.terrain ? (g.terrain.getOffset() / 1000) : 0;
                const bonusTp = g.player ? ((g.player.karmaBonusTp || 0) + (g.player.discoveryBonusTp || 0) + (g.player.photoBonusTp || 0)) : 0;
                const earnedNow = Math.round(walkedKm * 5) + bonusTp;

                this.uiLayer.innerHTML = `
                    <div class="menu-backdrop" style="background: rgba(0,0,0,0.82);">
                        <div class="pixel-panel" style="
                            background: #090d0b;
                            border: 4px solid #8cb369;
                            max-width: 520px;
                            width: 92%;
                            padding: 30px;
                            font-family: ${PIXEL_UI_FONT};
                            text-align: center;
                        ">
                            <div style="font-size: 32px; font-weight: 700; color: #ffffff; margin-bottom: 22px;">
                                ⏸️ PAUSE
                            </div>
                            <button id="btn-resume" class="pixel-btn" style="
                                width: 100%; padding: 16px; margin-bottom: 14px;
                                border: 3px solid #fff3b0; background: linear-gradient(180deg, #f4b942 0%, #c47335 100%);
                                color: #090d0b; font-size: 21px; font-weight: 700; cursor: pointer;
                            ">▶️ ${tr('WEITERWANDERN', 'RESUME HIKE')}</button>

                            <button id="btn-abort" class="pixel-btn" style="
                                width: 100%; padding: 15px;
                                border: 3px solid #8cb369; background: #142219;
                                color: #a3d977; font-size: 18px; font-weight: 700; cursor: pointer;
                            ">
                                🏕️ ${tr(`ZUR KARTE (+${earnedNow} TP MITNEHMEN)`, `TO MAP (KEEP +${earnedNow} TP)`)}
                            </button>
                        </div>
                    </div>
                `;

                document.getElementById('btn-resume')?.addEventListener('click', () => {
                    this.uiLayer.innerHTML = '';
                    this.game?.resume();
                });

                document.getElementById('btn-abort')?.addEventListener('click', () => {
                    this.trailPoints += earnedNow;
                    this.saveProgress();
                    this.showMainMenu();
                });
            }
        });
    }
}
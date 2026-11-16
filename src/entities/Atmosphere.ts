import { GAME_CONFIG } from '../config';
import { Player } from './Player';
import { Game } from '../core/Game';
import { type WeatherType } from '../core/SoundManager';
import { tr } from '../i18n/i18n';

interface LeafParticle {
    x: number;
    y: number;
    size: number;
    speedX: number;
    speedY: number;
    swayOffset: number;
    color: string;
    isFirefly: boolean;
}

interface RainDrop {
    x: number;
    y: number;
    speedY: number;
    speedX: number;
    len: number;
}

interface Bird {
    x: number;
    y: number;
    vx: number;
    baseY: number;
    wingPhase: number;
    wingSpeed: number;
    swayFreq: number;
}

interface CloudCluster {
    x: number;
    y: number;
    w: number;
    h: number;
    speed: number;
}

export class Atmosphere {
    private leaves: LeafParticle[] = [];
    private raindrops: RainDrop[] = [];
    private stars: { x: number, y: number, blinkOffset: number }[] = [];
    private clouds: CloudCluster[] = [];
    private birds: Bird[] = [];
    private timeOfDay = 0.25;
    private vignetteCanvas?: HTMLCanvasElement;

    private smoothedTunnelDarkness = 0;
    private smoothedPulseStress = 0;

    private currentWeather: WeatherType = 'CLEAR';
    private weatherTimer = 32;
    private windTimer = 16;
    private isWindyPhase = false;
    private windStrength = 0;
    private gustPhase = 0;

    private rainIntensity = 0;
    private mistIntensity = 0;

    // NEU: Gelegentliche Sternschnuppe in klaren Nächten & Pixel-Regenbogen nach Schauern!
    private shootingStarX = -100;
    private shootingStarY = -100;
    private shootingStarTimer = 14;
    private rainbowTimer = 0;
    private rainbowJustAppeared = false;
    private butterflies: { x: number; y: number; phase: number; color: string; speed: number }[] = [];

    constructor(width: number, height: number) {
        const leafColors = ['#6b9071', '#d4b86a', '#c47335', '#8c4a32', '#4a6b53'];
        for (let i = 0; i < 36; i++) {
            const isFirefly = i < 12;
            this.leaves.push({
                x: Math.random() * width,
                y: Math.random() * height,
                size: 6,
                speedX: isFirefly ? 0.2 : (Math.random() * 0.7 + 0.25),
                speedY: isFirefly ? (Math.random() - 0.5) * 0.2 : (Math.random() * 0.4 + 0.12),
                swayOffset: Math.random() * 100,
                color: isFirefly ? '#d8ff9c' : leafColors[i % leafColors.length],
                isFirefly
            });
        }

        for (let i = 0; i < 95; i++) {
            this.raindrops.push({
                x: Math.random() * width,
                y: Math.random() * height,
                speedY: 11 + Math.random() * 6,
                speedX: -3.5 - Math.random() * 2,
                len: 12 + Math.floor(Math.random() * 10)
            });
        }

        for (let i = 0; i < 65; i++) {
            this.stars.push({
                x: Math.random() * width,
                y: Math.random() * (height * 0.52),
                blinkOffset: Math.random() * 10
            });
        }

        for (let i = 0; i < 6; i++) {
            this.clouds.push({
                x: (i / 6) * (width + 300) - 150,
                y: height * (0.07 + (i % 3) * 0.055),
                w: 110 + (i % 3) * 45,
                h: 24 + (i % 2) * 8,
                speed: 0.18 + (i % 3) * 0.08
            });
        }

        this.spawnBirds(width, height);

        const butterflyCols = ['#ffd166', '#ff8fa3', '#7cd1ff', '#f4a261'];
        for (let i = 0; i < 8; i++) {
            this.butterflies.push({
                x: Math.random() * width,
                y: height * (0.48 + Math.random() * 0.2),
                phase: Math.random() * 10,
                color: butterflyCols[i % butterflyCols.length],
                speed: 0.35 + Math.random() * 0.45
            });
        }
    }

    private spawnBirds(width: number, height: number) {
        this.birds = [];
        for (let i = 0; i < 5; i++) {
            const startX = i < 3 ? (-120 - i * 34) : (-width * (0.6 + (i - 3) * 0.7));
            const startY = height * (0.13 + (i % 3) * 0.06) + (i * 8);
            this.birds.push({
                x: startX,
                y: startY,
                vx: 0.75 + (i > 2 ? 0.25 : 0),
                baseY: startY,
                wingPhase: i * 1.3,
                wingSpeed: 0.085,
                swayFreq: 0.0035
            });
        }
    }

    public update(elapsedMarchSeconds: number, dtSeconds = 0.016) {
        const startHourSeconds = 6 * 3600;
        const currentDaySeconds = (startHourSeconds + elapsedMarchSeconds) % 86400;
        this.timeOfDay = currentDaySeconds / 86400;
        this.gustPhase += dtSeconds * 1.35;

        this.windTimer -= dtSeconds;
        if (this.windTimer <= 0) {
            this.isWindyPhase = !this.isWindyPhase;
            this.windTimer = this.isWindyPhase ? (14 + Math.random() * 10) : (20 + Math.random() * 15);
        }

        this.weatherTimer -= dtSeconds;
        if (this.weatherTimer <= 0) {
            if (this.currentWeather === 'RAIN' || this.currentWeather === 'STORM') {
                this.currentWeather = 'CLEAR';
                this.isWindyPhase = false;
                this.windTimer = 22 + Math.random() * 12;
                this.weatherTimer = 38 + Math.random() * 25;
                // Nach Regen/Gewitter bei Tag erscheint oft ein Pixel-Regenbogen!
                if (this.getNightFactor() < 0.4 && Math.random() < 0.75) {
                    this.rainbowTimer = 26;
                    this.rainbowJustAppeared = true;
                }
            } else {
                const roll = Math.random();
                if (roll < 0.38) {
                    this.currentWeather = 'CLEAR';
                    this.isWindyPhase = true;
                    this.weatherTimer = 30 + Math.random() * 20;
                } else if (roll < 0.56) {
                    this.currentWeather = 'MIST';
                    this.weatherTimer = 24 + Math.random() * 16;
                } else if (roll < 0.84) {
                    this.currentWeather = 'RAIN';
                    this.weatherTimer = 26 + Math.random() * 18;
                } else {
                    this.currentWeather = 'STORM';
                    this.weatherTimer = 20 + Math.random() * 14;
                }
            }
        }

        const gustWave =
            ((Math.sin(this.gustPhase) + 1) * 0.5) * 0.6 +
            ((Math.sin(this.gustPhase * 0.41) + 1) * 0.5) * 0.4;

        let targetWind = 0.0;
        if (this.currentWeather === 'CLEAR') {
            targetWind = this.isWindyPhase ? (0.18 + gustWave * 0.50) : 0.0;
        } else if (this.currentWeather === 'MIST') {
            targetWind = this.isWindyPhase ? (0.15 + gustWave * 0.35) : 0.04;
        } else if (this.currentWeather === 'RAIN') {
            targetWind = 0.30 + gustWave * 0.45;
        } else if (this.currentWeather === 'STORM') {
            targetWind = 0.60 + gustWave * 0.40;
        }

        this.windStrength += (targetWind - this.windStrength) * Math.min(1, dtSeconds * 1.6);

        const targetRain = this.currentWeather === 'STORM' ? 1.0 : (this.currentWeather === 'RAIN' ? 0.65 : 0.0);
        const targetMist = (this.currentWeather === 'MIST' || this.currentWeather === 'RAIN') ? 0.75 : 0.0;

        this.rainIntensity += (targetRain - this.rainIntensity) * 0.02;
        this.mistIntensity += (targetMist - this.mistIntensity) * 0.02;

        // Sternschnuppen-Logik bei Nacht
        if (this.getNightFactor() > 0.5 && this.rainIntensity < 0.2) {
            this.shootingStarTimer -= dtSeconds;
            if (this.shootingStarTimer <= 0) {
                this.shootingStarTimer = 15 + Math.random() * 20;
                this.shootingStarX = 250 + Math.random() * 800;
                this.shootingStarY = 40 + Math.random() * 140;
            }
        }
        if (this.shootingStarX > -50) {
            this.shootingStarX -= 650 * dtSeconds;
            this.shootingStarY += 220 * dtSeconds;
        }
        if (this.rainbowTimer > 0) {
            this.rainbowTimer = Math.max(0, this.rainbowTimer - dtSeconds);
        }
    }

    public consumeRainbowAppearance(): boolean {
        if (this.rainbowJustAppeared) {
            this.rainbowJustAppeared = false;
            return true;
        }
        return false;
    }

    public isRainbowVisible(): boolean {
        return this.rainbowTimer > 0 && this.getNightFactor() < 0.45;
    }

    public getWeather(): WeatherType {
        return this.currentWeather;
    }

    public getRainIntensity(): number {
        return this.rainIntensity;
    }

    public getWindStrength(): number {
        return this.windStrength;
    }

    public getWeatherLabel(): string {
        if (this.currentWeather === 'STORM') return tr('GEWITTER', 'STORM');
        if (this.currentWeather === 'RAIN') return tr('REGEN', 'RAIN');
        if (this.currentWeather === 'MIST') return tr('BERGNEBEL', 'ALPINE MIST');
        if (this.windStrength > 0.25) return tr('WINDBOEEN', 'GUSTS');
        return tr('KLAR', 'CLEAR');
    }

    public getTimeOfDay(): number {
        return this.timeOfDay;
    }

    public getFormattedClock(): { clock: string, phase: string, isNight: boolean } {
        const totalMinutes = Math.floor(this.timeOfDay * 24 * 60);
        const hours = Math.floor(totalMinutes / 60) % 24;
        const mins = totalMinutes % 60;
        const pad = (n: number) => n.toString().padStart(2, '0');

        let phase = tr('SONNIG', 'DAYLIGHT');
        if (hours >= 5 && hours < 8) phase = tr('MORGENROT', 'DAWN');
        else if (hours >= 8 && hours < 18) phase = tr('SONNIG', 'DAYLIGHT');
        else if (hours >= 18 && hours < 21) phase = tr('ABENDROT', 'DUSK');
        else phase = tr('NACHT', 'NIGHT');

        return {
            clock: `${pad(hours)}:${pad(mins)}`,
            phase,
            isNight: this.getNightFactor() > 0.2
        };
    }

    public getSunElevation(): number {
        return -Math.cos(this.timeOfDay * Math.PI * 2);
    }

    public getNightFactor(): number {
        const sun = this.getSunElevation();
        return Math.max(0, Math.min(1, (0.15 - sun) / 0.45));
    }

    private lerpHex(hex1: string, hex2: string, factor: number): string {
        const f = Math.max(0, Math.min(1, factor));
        const c1 = parseInt(hex1.slice(1), 16);
        const c2 = parseInt(hex2.slice(1), 16);
        const r = Math.round(((c1 >> 16) & 255) * (1 - f) + ((c2 >> 16) & 255) * f);
        const g = Math.round(((c1 >> 8) & 255) * (1 - f) + ((c2 >> 8) & 255) * f);
        const b = Math.round((c1 & 255) * (1 - f) + (c2 & 255) * f);
        const toHex = (n: number) => n.toString(16).padStart(2, '0');
        return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
    }

    public draw(ctx: CanvasRenderingContext2D, width: number, height: number, player: Player, _game: Game, dtScale = 1.0) {
        const sun = this.getSunElevation();
        const nightFactor = this.getNightFactor();

        let topCol = '#1b384a', botCol = '#477a85';
        if (sun >= 0) {
            const t = Math.min(1, sun * 1.4);
            topCol = this.lerpHex('#3b2238', '#163547', t);
            botCol = this.lerpHex('#c96a38', '#4f868c', t);
        } else {
            const t = Math.min(1, -sun * 1.6);
            topCol = this.lerpHex('#3b2238', '#05080d', t);
            botCol = this.lerpHex('#c96a38', '#0e1921', t);
        }

        if (this.rainIntensity > 0.05) {
            topCol = this.lerpHex(topCol, '#0e171f', this.rainIntensity * 0.7);
            botCol = this.lerpHex(botCol, '#1d2d38', this.rainIntensity * 0.7);
        }

        const bands = 14;
        const bandHeight = Math.ceil((height * 0.72) / bands);
        for (let i = 0; i < bands; i++) {
            ctx.fillStyle = this.lerpHex(topCol, botCol, i / (bands - 1));
            ctx.fillRect(0, i * bandHeight, width, bandHeight + 1);
        }

        // Sterne & Sternschnuppe bei Nacht
        if (nightFactor > 0.1 && this.rainIntensity < 0.5) {
            ctx.fillStyle = '#e5e9e0';
            this.stars.forEach(s => {
                const twinkle = (Math.sin(Date.now() / 600 + s.blinkOffset) + 1) * 0.5;
                ctx.globalAlpha = nightFactor * twinkle * 0.85 * (1 - this.rainIntensity);
                ctx.fillRect(Math.floor(s.x / 6) * 6, Math.floor(s.y / 6) * 6, 6, 6);
            });

            if (this.shootingStarX > 0) {
                ctx.globalAlpha = nightFactor * 0.9;
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(Math.round(this.shootingStarX), Math.round(this.shootingStarY), 8, 8);
                ctx.fillStyle = '#ffd166';
                ctx.fillRect(Math.round(this.shootingStarX + 8), Math.round(this.shootingStarY - 4), 16, 4);
            }
            ctx.globalAlpha = 1.0;
        }

        const celestialX = Math.floor((width * 0.2 + (this.timeOfDay * width * 0.6)) / 8) * 8;
        const celestialArc = Math.abs(sun);
        const celestialY = Math.floor(((height * 0.48) - (celestialArc * height * 0.34)) / 8) * 8;

        if (this.rainIntensity < 0.75) {
            if (sun >= -0.08) {
                // NEU: Sanfte goldene Sonnenstrahlen (God-Rays) durch den Wald bei klarem Wetter!
                if (this.currentWeather === 'CLEAR' && sun > 0.05) {
                    ctx.save();
                    ctx.globalAlpha = 0.065 * Math.min(1, sun * 2);
                    ctx.fillStyle = '#ffe07d';
                    for (let ray = -2; ray <= 2; ray++) {
                        ctx.beginPath();
                        ctx.moveTo(celestialX + 16, celestialY + 16);
                        ctx.lineTo(celestialX + ray * 220 - 90, height * 0.75);
                        ctx.lineTo(celestialX + ray * 220 + 70, height * 0.75);
                        ctx.closePath();
                        ctx.fill();
                    }
                    ctx.restore();
                }

                ctx.fillStyle = 'rgba(255, 210, 110, 0.22)';
                ctx.fillRect(celestialX - 24, celestialY - 24, 80, 80);
                ctx.fillStyle = sun < 0.25 ? '#ff8844' : '#ffe07d';
                ctx.fillRect(celestialX, celestialY, 32, 32);
            } else {
                ctx.fillStyle = 'rgba(200, 230, 255, 0.12)';
                ctx.fillRect(celestialX - 16, celestialY - 16, 56, 56);
                ctx.fillStyle = '#d8e8f0';
                ctx.fillRect(celestialX, celestialY, 24, 24);
            }
        }

        // NEU: Pixel-Regenbogen nach Schauern!
        if (this.rainbowTimer > 0 && nightFactor < 0.45) {
            const fade = Math.min(1, this.rainbowTimer / 4) * Math.min(1, (26 - this.rainbowTimer) / 2.5) * (1 - nightFactor * 1.5);
            if (fade > 0.04) {
                const bowCols = ['#ff595e', '#ff924c', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93'];
                const cx = Math.floor((width * 0.68) / 8) * 8;
                const cy = Math.floor((height * 0.62) / 8) * 8;
                const baseR = Math.min(width, height) * 0.42;
                ctx.save();
                ctx.globalAlpha = 0.28 * fade;
                for (let b = 0; b < bowCols.length; b++) {
                    const r = baseR - b * 8;
                    ctx.fillStyle = bowCols[b];
                    for (let a = Math.PI; a <= Math.PI * 2; a += 0.045) {
                        const rx = Math.floor((cx + Math.cos(a) * r) / 8) * 8;
                        const ry = Math.floor((cy + Math.sin(a) * r) / 8) * 8;
                        ctx.fillRect(rx, ry, 8, 8);
                    }
                }
                ctx.restore();
            }
        }

        // NEU: Geschichtete Pixel-Art-Wolken am Himmel
        const isGoldenHour = Math.abs(sun) < 0.28;
        const cloudCol = this.rainIntensity > 0.3
            ? 'rgba(30, 44, 54, 0.65)'
            : (isGoldenHour ? 'rgba(255, 190, 130, 0.25)' : 'rgba(220, 238, 242, 0.18)');
        ctx.fillStyle = cloudCol;
        for (const cl of this.clouds) {
            cl.x -= (cl.speed + this.windStrength * 0.8) * dtScale;
            if (cl.x < -cl.w - 60) cl.x = width + 80;
            const cx = Math.floor(cl.x / 8) * 8;
            const cy = Math.floor(cl.y / 8) * 8;
            ctx.fillRect(cx, cy, cl.w, cl.h);
            ctx.fillRect(cx + 24, cy - 12, cl.w - 48, 12);
        }

        if (nightFactor < 0.7 && this.rainIntensity < 0.4) {
            ctx.fillStyle = '#111c18';
            this.birds.forEach((b, idx) => {
                b.x += b.vx * dtScale;
                b.wingPhase += b.wingSpeed * dtScale;
                b.y = b.baseY + Math.sin(b.x * b.swayFreq) * 24;

                if (b.x > width + 80) {
                    b.x = -250 - (idx * 180) - Math.random() * 250;
                    b.baseY = height * 0.12 + Math.random() * (height * 0.2);
                }

                if (b.x > -40 && b.x < width + 40) {
                    const wingFlap = Math.sin(b.wingPhase);
                    const px = Math.round(b.x);
                    const py = Math.round(b.y);
                    const BP = 4;

                    ctx.fillRect(px, py, BP * 2, BP);
                    if (wingFlap > 0.2) {
                        ctx.fillRect(px - BP, py - BP, BP, BP);
                        ctx.fillRect(px + BP * 2, py - BP, BP, BP);
                    } else if (wingFlap < -0.2) {
                        ctx.fillRect(px - BP, py + BP, BP, BP);
                        ctx.fillRect(px + BP * 2, py + BP, BP, BP);
                    } else {
                        ctx.fillRect(px - BP, py, BP * 4, BP);
                    }
                }
            });
        }

        const now = Date.now() / 400;
        const windLeafMult = 0.25 + this.windStrength * 2.2;
        this.leaves.forEach(l => {
            l.x -= ((player.currentSpeed * 0.5) + l.speedX * windLeafMult) * dtScale;
            l.y += (l.speedY + Math.sin(now + l.swayOffset) * (0.35 + this.windStrength * 0.5)) * dtScale;

            if (l.x < -20) l.x = width + 20;
            if (l.y > height * 0.75) l.y = 20;
            if (l.y < 0) l.y = height * 0.6;

            const px = Math.round(l.x);
            const py = Math.round(l.y);

            ctx.fillStyle = l.color;
            if (l.isFirefly) {
                ctx.globalAlpha = 0.2 + Math.sin(now * 2 + l.swayOffset) * 0.25 + (nightFactor * 0.4);
                ctx.fillRect(px, py, 6, 6);
            } else {
                ctx.globalAlpha = 0.8;
                const tilt = Math.sin(now + l.swayOffset) > 0 ? 5 : -5;
                ctx.fillRect(px, py, 5, 5);
                ctx.fillRect(px + tilt, py + 5, 5, 5);
            }
        });
        // Tagsüber bei gutem Wetter bunte Pixel-Schmetterlinge über der Wiese
        if (nightFactor < 0.3 && this.rainIntensity < 0.2) {
            for (const bf of this.butterflies) {
                bf.x -= (player.currentSpeed * 0.6 + bf.speed) * dtScale;
                bf.phase += 0.16 * dtScale;
                const by = bf.y + Math.sin(bf.phase * 0.5) * 14;
                if (bf.x < -20) {
                    bf.x = width + 20 + Math.random() * 140;
                    bf.y = height * (0.46 + Math.random() * 0.22);
                }
                const bx = Math.round(bf.x / 2) * 2;
                const py = Math.round(by / 2) * 2;
                const flap = Math.sin(bf.phase) > 0;
                ctx.globalAlpha = 0.85;
                ctx.fillStyle = bf.color;
                ctx.fillRect(bx, py, 4, 4);
                ctx.fillRect(bx + (flap ? 4 : 2), py - (flap ? 3 : 1), 4, 4);
            }
        }
        ctx.globalAlpha = 1.0;
    }

    public drawWeatherOverlay(ctx: CanvasRenderingContext2D, width: number, height: number, dtScale = 1.0, player?: Player) {
        if (this.mistIntensity > 0.05) {
            ctx.fillStyle = `rgba(185, 210, 215, ${this.mistIntensity * 0.14})`;
            const mistY = Math.floor(height * 0.52);
            ctx.fillRect(0, mistY, width, Math.floor(height * 0.26));
        }

        if (this.rainIntensity > 0.05) {
            ctx.fillStyle = `rgba(160, 215, 255, ${0.35 + this.rainIntensity * 0.4})`;
            const activeDrops = Math.floor(this.raindrops.length * this.rainIntensity);
            for (let i = 0; i < activeDrops; i++) {
                const r = this.raindrops[i];
                r.x += r.speedX * dtScale;
                r.y += r.speedY * dtScale;

                if (r.y > height) {
                    r.y = -20;
                    r.x = Math.random() * (width + 200);
                }
                if (r.x < -20) r.x = width + 50;

                const rx = Math.round(r.x);
                const ry = Math.round(r.y);
                ctx.fillRect(rx, ry, 3, 8);
                ctx.fillRect(rx - 3, ry + 8, 3, 8);
            }
        }

        if (player) {
            this.drawTunnelAndPulseEffects(ctx, width, height, player);
        }
    }

    private drawTunnelAndPulseEffects(ctx: CanvasRenderingContext2D, width: number, height: number, player: Player) {
        const staminaRatio = Math.max(0, Math.min(1, player.stamina / GAME_CONFIG.player.baseStamina));
        const capFatigue = Math.max(0, (55 - player.maxStaminaCap) / 55) * 0.35;

        const targetTunnel = (staminaRatio < 0.42 ? ((0.42 - staminaRatio) / 0.42) : 0) + capFatigue;
        this.smoothedTunnelDarkness += (Math.min(1.0, targetTunnel) - this.smoothedTunnelDarkness) * 0.06;

        const bpmOverload = player.heartRate > 162 ? Math.min(1.0, (player.heartRate - 162) / 26) : 0;
        const criticalStamina = staminaRatio < 0.25 ? ((0.25 - staminaRatio) / 0.25) * 0.8 : 0;
        const targetPulse = Math.max(bpmOverload, criticalStamina);
        this.smoothedPulseStress += (targetPulse - this.smoothedPulseStress) * 0.08;

        if (this.smoothedTunnelDarkness < 0.03 && this.smoothedPulseStress < 0.03) return;

        if (!this.vignetteCanvas) {
            this.vignetteCanvas = document.createElement('canvas');
            this.vignetteCanvas.width = 160;
            this.vignetteCanvas.height = 90;
        }

        const vCtx = this.vignetteCanvas.getContext('2d')!;
        const vw = 160, vh = 90;
        vCtx.clearRect(0, 0, vw, vh);

        const beatWave = Math.pow((Math.sin(player.heartPhase) + 1) * 0.5, 2.8);

        const tunnelShrink = (this.smoothedTunnelDarkness * 0.30) + (this.smoothedPulseStress * beatWave * 0.06);
        const radiusInner = Math.max(8, vw * (0.44 - tunnelShrink));
        const radiusOuter = vw * (0.82 - this.smoothedTunnelDarkness * 0.15);

        const gradient = vCtx.createRadialGradient(vw / 2, vh / 2, radiusInner, vw / 2, vh / 2, radiusOuter);

        const redPulseIntensity = this.smoothedPulseStress * (0.30 + 0.70 * beatWave);
        const rCol = Math.min(220, Math.round(25 + redPulseIntensity * 195));
        const gCol = Math.round(6 * (1 - redPulseIntensity * 0.5));
        const bCol = Math.round(8 * (1 - redPulseIntensity * 0.5));

        const totalAlpha = Math.min(0.88, (this.smoothedTunnelDarkness * 0.75) + (redPulseIntensity * 0.62));

        gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
        gradient.addColorStop(0.55, `rgba(${Math.round(rCol * 0.6)}, ${gCol}, ${bCol}, ${totalAlpha * 0.38})`);
        gradient.addColorStop(1, `rgba(${rCol}, ${gCol}, ${bCol}, ${totalAlpha})`);

        vCtx.fillStyle = gradient;
        vCtx.fillRect(0, 0, vw, vh);

        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(this.vignetteCanvas, 0, 0, width, height);
        ctx.restore();
    }
}
import { GAME_CONFIG } from '../config/gameConfig';
import type { WeatherType } from '../domain/types';
import { lerpHex } from '../utils/math';
import type { Player } from './Player';

export interface LeafParticle {
    x: number;
    y: number;
    size: number;
    speedX: number;
    speedY: number;
    swayOffset: number;
    color: string;
    isFirefly: boolean;
}

export interface RainDrop {
    x: number;
    y: number;
    speedY: number;
    speedX: number;
    len: number;
}

export interface Bird {
    x: number;
    y: number;
    vx: number;
    baseY: number;
    wingPhase: number;
    wingSpeed: number;
    swayFreq: number;
}

export interface CloudCluster {
    x: number;
    y: number;
    w: number;
    h: number;
    speed: number;
}

export interface StarSpec {
    x: number;
    y: number;
    blinkOffset: number;
}

export interface ButterflySpec {
    x: number;
    y: number;
    phase: number;
    color: string;
    speed: number;
}

export interface AtmosphereVisualState {
    timeOfDay: number;
    sunElevation: number;
    nightFactor: number;
    currentWeather: WeatherType;
    rainIntensity: number;
    mistIntensity: number;
    windStrength: number;
    shootingStarX: number;
    shootingStarY: number;
    rainbowTimer: number;
    stars: StarSpec[];
    clouds: CloudCluster[];
    birds: Bird[];
    leaves: LeafParticle[];
    butterflies: ButterflySpec[];
    raindrops: RainDrop[];
}

/**
 * Pure canvas renderer for sky bands, celestial bodies, god-rays, rainbow, clouds,
 * birds, leaves, butterflies, rain/mist, and physiological tunnel/heartbeat vignette.
 */
export class AtmosphereRenderer {
    private vignetteCanvas?: HTMLCanvasElement;
    private smoothedTunnelDarkness = 0;
    private smoothedPulseStress = 0;

    public drawBackdrop(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        state: AtmosphereVisualState,
        playerSpeed: number,
        dtScale = 1.0
    ): void {
        const { sunElevation: sun, nightFactor, rainIntensity, windStrength } = state;

        let topCol = '#1b384a';
        let botCol = '#477a85';
        if (sun >= 0) {
            const t = Math.min(1, sun * 1.4);
            topCol = lerpHex('#3b2238', '#163547', t);
            botCol = lerpHex('#c96a38', '#4f868c', t);
        } else {
            const t = Math.min(1, -sun * 1.6);
            topCol = lerpHex('#3b2238', '#05080d', t);
            botCol = lerpHex('#c96a38', '#0e1921', t);
        }

        if (rainIntensity > 0.05) {
            topCol = lerpHex(topCol, '#0e171f', rainIntensity * 0.7);
            botCol = lerpHex(botCol, '#1d2d38', rainIntensity * 0.7);
        }

        const bands = 14;
        const bandHeight = Math.ceil((height * 0.72) / bands);
        for (let i = 0; i < bands; i++) {
            ctx.fillStyle = lerpHex(topCol, botCol, i / (bands - 1));
            ctx.fillRect(0, i * bandHeight, width, bandHeight + 1);
        }

        if (nightFactor > 0.1 && rainIntensity < 0.5) {
            ctx.fillStyle = '#e5e9e0';
            state.stars.forEach(s => {
                const twinkle = (Math.sin(Date.now() / 600 + s.blinkOffset) + 1) * 0.5;
                ctx.globalAlpha = nightFactor * twinkle * 0.85 * (1 - rainIntensity);
                ctx.fillRect(Math.floor(s.x / 6) * 6, Math.floor(s.y / 6) * 6, 6, 6);
            });

            if (state.shootingStarX > 0) {
                ctx.globalAlpha = nightFactor * 0.9;
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(Math.round(state.shootingStarX), Math.round(state.shootingStarY), 8, 8);
                ctx.fillStyle = '#ffd166';
                ctx.fillRect(Math.round(state.shootingStarX + 8), Math.round(state.shootingStarY - 4), 16, 4);
            }
            ctx.globalAlpha = 1.0;
        }

        const celestialX = Math.floor((width * 0.2 + (state.timeOfDay * width * 0.6)) / 8) * 8;
        const celestialArc = Math.abs(sun);
        const celestialY = Math.floor(((height * 0.48) - (celestialArc * height * 0.34)) / 8) * 8;

        if (rainIntensity < 0.75) {
            if (sun >= -0.08) {
                if (state.currentWeather === 'CLEAR' && sun > 0.05) {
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

        if (state.rainbowTimer > 0 && nightFactor < 0.45) {
            const fade = Math.min(1, state.rainbowTimer / 4) * Math.min(1, (26 - state.rainbowTimer) / 2.5) * (1 - nightFactor * 1.5);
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

        const isGoldenHour = Math.abs(sun) < 0.28;
        const cloudCol = rainIntensity > 0.3
            ? 'rgba(30, 44, 54, 0.65)'
            : (isGoldenHour ? 'rgba(255, 190, 130, 0.25)' : 'rgba(220, 238, 242, 0.18)');
        ctx.fillStyle = cloudCol;
        for (const cl of state.clouds) {
            cl.x -= (cl.speed + windStrength * 0.8) * dtScale;
            if (cl.x < -cl.w - 60) cl.x = width + 80;
            const cx = Math.floor(cl.x / 8) * 8;
            const cy = Math.floor(cl.y / 8) * 8;
            ctx.fillRect(cx, cy, cl.w, cl.h);
            ctx.fillRect(cx + 24, cy - 12, cl.w - 48, 12);
        }

        if (nightFactor < 0.7 && rainIntensity < 0.4) {
            ctx.fillStyle = '#111c18';
            state.birds.forEach((b, idx) => {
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
        const windLeafMult = 0.25 + windStrength * 2.2;
        state.leaves.forEach(l => {
            l.x -= ((playerSpeed * 0.5) + l.speedX * windLeafMult) * dtScale;
            l.y += (l.speedY + Math.sin(now + l.swayOffset) * (0.35 + windStrength * 0.5)) * dtScale;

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

        if (nightFactor < 0.3 && rainIntensity < 0.2) {
            for (const bf of state.butterflies) {
                bf.x -= (playerSpeed * 0.6 + bf.speed) * dtScale;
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

    public drawWeatherOverlay(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        state: AtmosphereVisualState,
        dtScale = 1.0,
        player?: Player
    ): void {
        if (state.mistIntensity > 0.05) {
            ctx.fillStyle = `rgba(185, 210, 215, ${state.mistIntensity * 0.14})`;
            const mistY = Math.floor(height * 0.52);
            ctx.fillRect(0, mistY, width, Math.floor(height * 0.26));
        }

        if (state.rainIntensity > 0.05) {
            ctx.fillStyle = `rgba(160, 215, 255, ${0.35 + state.rainIntensity * 0.4})`;
            const activeDrops = Math.floor(state.raindrops.length * state.rainIntensity);
            for (let i = 0; i < activeDrops; i++) {
                const r = state.raindrops[i];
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

    private drawTunnelAndPulseEffects(ctx: CanvasRenderingContext2D, width: number, height: number, player: Player): void {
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
        const vw = 160;
        const vh = 90;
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

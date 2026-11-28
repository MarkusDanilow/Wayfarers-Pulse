import { GAME_CONFIG } from '../config/gameConfig';
import type { WeatherType } from '../domain/types';
import {
    drawPixelDitherStrip,
    drawPixelEllipse,
    drawPixelGlow
} from '../rendering/PixelArtPrimitives';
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
 * High-fidelity 16-bit atmospheric renderer:
 * 18-band Bayer-dithered sky, twinkling starfield, sun corona + god-rays, cratered moon,
 * volumetric 3-tone pixel clouds, soaring alpine eagle & distant hot-air balloon Easter eggs,
 * fireflies, butterflies, rain streaks with splash glints, and physiological heartbeat vignette.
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
        const P = 3;
        const nowMs = Date.now();

        // 1. Rich 3-stop sky palette (zenith -> mid -> warm/cool horizon)
        let topCol = '#19354a';
        let midCol = '#306173';
        let botCol = '#699ea1';
        if (sun >= 0) {
            const t = Math.min(1, sun * 1.4);
            topCol = lerpHex('#2b1c36', '#15344a', t);
            midCol = lerpHex('#7d4347', '#336a7d', t);
            botCol = lerpHex('#e08b4f', '#72adb0', t);
        } else {
            const t = Math.min(1, -sun * 1.6);
            topCol = lerpHex('#2b1c36', '#050912', t);
            midCol = lerpHex('#7d4347', '#0b1524', t);
            botCol = lerpHex('#e08b4f', '#122233', t);
        }

        if (rainIntensity > 0.05) {
            topCol = lerpHex(topCol, '#0d161f', rainIntensity * 0.72);
            midCol = lerpHex(midCol, '#192936', rainIntensity * 0.72);
            botCol = lerpHex(botCol, '#273b47', rainIntensity * 0.68);
        }

        // 18 crisp bands + subtle Bayer dither seams between bands
        const bands = 18;
        const skyHeight = Math.ceil(height * 0.74);
        const bandHeight = Math.ceil(skyHeight / bands);
        let prevCol = topCol;
        for (let i = 0; i < bands; i++) {
            const frac = i / (bands - 1);
            const bandCol = frac < 0.5
                ? lerpHex(topCol, midCol, frac * 2)
                : lerpHex(midCol, botCol, (frac - 0.5) * 2);
            const by = i * bandHeight;
            ctx.fillStyle = bandCol;
            ctx.fillRect(0, by, width, bandHeight + 1);
            if (i > 0) {
                drawPixelDitherStrip(ctx, 0, by, width, prevCol, P, 2);
            }
            prevCol = bandCol;
        }

        // 2. Twinkling multi-size stars & glittering shooting star
        if (nightFactor > 0.1 && rainIntensity < 0.5) {
            state.stars.forEach((s, idx) => {
                const twinkle = (Math.sin(nowMs / 550 + s.blinkOffset) + 1) * 0.5;
                const alpha = nightFactor * (0.25 + twinkle * 0.75) * (1 - rainIntensity);
                const sx = Math.floor(s.x / P) * P;
                const sy = Math.floor(s.y / P) * P;
                ctx.globalAlpha = alpha;
                ctx.fillStyle = idx % 5 === 0 ? '#ffe5b4' : (idx % 7 === 0 ? '#b8e0ff' : '#eef5f0');
                ctx.fillRect(sx, sy, P, P);
                if (idx % 6 === 0 && twinkle > 0.7) {
                    ctx.globalAlpha = alpha * 0.45;
                    ctx.fillRect(sx - P, sy, P * 3, P);
                    ctx.fillRect(sx, sy - P, P, P * 3);
                }
            });

            if (state.shootingStarX > 0) {
                const ssx = Math.round(state.shootingStarX);
                const ssy = Math.round(state.shootingStarY);
                ctx.globalAlpha = nightFactor * 0.95;
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(ssx, ssy, 5, 5);
                ctx.fillStyle = '#ffe28a';
                ctx.fillRect(ssx + 5, ssy - 3, 12, 3);
                ctx.globalAlpha = nightFactor * 0.5;
                ctx.fillRect(ssx + 17, ssy - 6, 16, 2);
            }
            ctx.globalAlpha = 1.0;
        }

        // 3. Detailed Celestial Body (Corona Sun + God-Rays or Cratered Moon)
        const celestialX = Math.floor((width * 0.18 + (state.timeOfDay * width * 0.64)) / P) * P;
        const celestialArc = Math.abs(sun);
        const celestialY = Math.floor(((height * 0.46) - (celestialArc * height * 0.34)) / P) * P;

        if (rainIntensity < 0.75) {
            if (sun >= -0.08) {
                if (state.currentWeather === 'CLEAR' && sun > 0.04) {
                    ctx.save();
                    ctx.globalAlpha = 0.055 * Math.min(1, sun * 2.1);
                    ctx.fillStyle = sun < 0.25 ? '#ffba75' : '#fff0a6';
                    for (let ray = -2; ray <= 2; ray++) {
                        ctx.beginPath();
                        ctx.moveTo(celestialX, celestialY);
                        ctx.lineTo(celestialX + ray * 230 - 95, height * 0.76);
                        ctx.lineTo(celestialX + ray * 230 + 65, height * 0.76);
                        ctx.closePath();
                        ctx.fill();
                    }
                    ctx.restore();
                }

                const sunRgb = sun < 0.25 ? '255, 148, 72' : '255, 226, 138';
                drawPixelGlow(ctx, celestialX, celestialY, 68, sunRgb, 0.34);
                drawPixelEllipse(ctx, celestialX, celestialY, 7, 7, P, sun < 0.25 ? '#ff934f' : '#ffe280');
                drawPixelEllipse(ctx, celestialX - P, celestialY - P, 4, 4, P, '#fff9d6');
            } else {
                drawPixelGlow(ctx, celestialX, celestialY, 52, '185, 220, 255', 0.22);
                drawPixelEllipse(ctx, celestialX, celestialY, 6, 6, P, '#ddebf2');
                // Subtle lunar craters
                ctx.fillStyle = '#b4c9d6';
                ctx.fillRect(celestialX - 3 * P, celestialY - P, 2 * P, 2 * P);
                ctx.fillRect(celestialX + P, celestialY + P, 2 * P, P);
                ctx.fillRect(celestialX + 2 * P, celestialY - 3 * P, P, P);
            }
        }

        // 4. Crisp pixel-art Rainbow after rain
        if (state.rainbowTimer > 0 && nightFactor < 0.45) {
            const fade = Math.min(1, state.rainbowTimer / 4) * Math.min(1, (26 - state.rainbowTimer) / 2.5) * (1 - nightFactor * 1.5);
            if (fade > 0.04) {
                const bowCols = ['#ff595e', '#ff924c', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93'];
                const cx = Math.floor((width * 0.68) / P) * P;
                const cy = Math.floor((height * 0.62) / P) * P;
                const baseR = Math.min(width, height) * 0.44;
                ctx.save();
                ctx.globalAlpha = 0.26 * fade;
                for (let b = 0; b < bowCols.length; b++) {
                    const r = baseR - b * 6;
                    ctx.fillStyle = bowCols[b];
                    for (let a = Math.PI; a <= Math.PI * 2; a += 0.025) {
                        const rx = Math.floor((cx + Math.cos(a) * r) / P) * P;
                        const ry = Math.floor((cy + Math.sin(a) * r) / P) * P;
                        ctx.fillRect(rx, ry, P * 2, P * 2);
                    }
                }
                ctx.restore();
            }
        }

        // 5. Sky Easter Egg #1: Distant Hot-Air Balloon on calm clear daytime skies
        if (nightFactor < 0.25 && rainIntensity < 0.1 && state.currentWeather === 'CLEAR') {
            const cycleSpan = width + 520;
            const balloonX = Math.floor(((width + 260) - ((nowMs * 0.0085) % cycleSpan)) / P) * P;
            const balloonY = Math.floor((height * 0.16 + Math.sin(nowMs / 2400) * 14) / P) * P;
            if (balloonX > -60 && balloonX < width + 60) {
                this.drawHotAirBalloon(ctx, balloonX, balloonY, P, nowMs);
            }
        }

        // 6. Volumetric 3-tone Pixel Clouds (sunlit crest, soft body, cool flat underside)
        const isGoldenHour = Math.abs(sun) < 0.28;
        const cloudTopCol = rainIntensity > 0.3
            ? 'rgba(72, 92, 108, 0.58)'
            : (nightFactor > 0.45
                ? 'rgba(78, 104, 130, 0.24)'
                : (isGoldenHour ? 'rgba(255, 224, 178, 0.52)' : 'rgba(248, 252, 255, 0.50)'));
        const cloudMidCol = rainIntensity > 0.3
            ? 'rgba(42, 58, 70, 0.68)'
            : (nightFactor > 0.45
                ? 'rgba(44, 62, 82, 0.28)'
                : (isGoldenHour ? 'rgba(235, 168, 132, 0.36)' : 'rgba(210, 229, 237, 0.34)'));
        const cloudBaseCol = rainIntensity > 0.3
            ? 'rgba(24, 36, 46, 0.72)'
            : (nightFactor > 0.45
                ? 'rgba(22, 34, 48, 0.34)'
                : (isGoldenHour ? 'rgba(145, 96, 108, 0.30)' : 'rgba(138, 170, 186, 0.28)'));

        for (const cl of state.clouds) {
            cl.x -= (cl.speed + windStrength * 0.85) * dtScale;
            if (cl.x < -cl.w - 80) cl.x = width + 90;
            const cx = Math.floor(cl.x / P) * P;
            const cy = Math.floor(cl.y / P) * P;
            const cw = Math.max(72, Math.floor(cl.w / P) * P);
            const ch = Math.max(24, Math.floor(cl.h / P) * P);

            // Soft underside shadow
            ctx.fillStyle = cloudBaseCol;
            ctx.fillRect(cx + P * 2, cy + ch - P * 2, cw - P * 4, P * 3);

            // Volumetric multi-lobe body
            ctx.fillStyle = cloudMidCol;
            ctx.fillRect(cx, cy + P, cw, ch - P * 2);
            ctx.fillRect(cx + Math.floor(cw * 0.14), cy - P * 3, Math.floor(cw * 0.42), P * 5);
            ctx.fillRect(cx + Math.floor(cw * 0.44), cy - P * 5, Math.floor(cw * 0.34), P * 7);

            // Sunlit crisp top highlight rim
            ctx.fillStyle = cloudTopCol;
            ctx.fillRect(cx + Math.floor(cw * 0.16), cy - P * 4, Math.floor(cw * 0.36), P * 2);
            ctx.fillRect(cx + Math.floor(cw * 0.46), cy - P * 6, Math.floor(cw * 0.28), P * 2);
            ctx.fillRect(cx + P * 2, cy, Math.floor(cw * 0.24), P);
        }

        // 7. Sky Easter Egg #2: Soaring Alpine Eagle gliding high in clear air
        if (nightFactor < 0.55 && rainIntensity < 0.3) {
            const eagleSpan = width + 700;
            const eagleX = Math.floor((((nowMs * 0.028) % eagleSpan) - 220) / P) * P;
            const eagleY = Math.floor((height * 0.14 + Math.sin(nowMs / 1500) * 18) / P) * P;
            if (eagleX > -50 && eagleX < width + 50) {
                const bank = Math.sin(nowMs / 950);
                ctx.fillStyle = '#1b1714';
                ctx.fillRect(eagleX - 2 * P, eagleY, 5 * P, P);
                // Wide spread wings + notched wingtips
                const wingDy = bank > 0.35 ? -P : (bank < -0.35 ? P : 0);
                ctx.fillRect(eagleX - 6 * P, eagleY + wingDy, 4 * P, P);
                ctx.fillRect(eagleX + 3 * P, eagleY + wingDy, 4 * P, P);
                ctx.fillRect(eagleX - 8 * P, eagleY + wingDy - (bank > 0 ? P : 0), 2 * P, P);
                ctx.fillRect(eagleX + 7 * P, eagleY + wingDy - (bank > 0 ? P : 0), 2 * P, P);
                // White head glint
                ctx.fillStyle = '#e8dfd1';
                ctx.fillRect(eagleX + 2 * P, eagleY, P, P);
            }
        }

        // 8. Distant Songbird Flock
        if (nightFactor < 0.7 && rainIntensity < 0.4) {
            ctx.fillStyle = '#16211e';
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
                    const BP = 3;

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

        // 9. Drifting Leaves & Glowing Dusk Fireflies
        const now = nowMs / 400;
        const windLeafMult = 0.25 + windStrength * 2.2;
        state.leaves.forEach(l => {
            l.x -= ((playerSpeed * 0.5) + l.speedX * windLeafMult) * dtScale;
            l.y += (l.speedY + Math.sin(now + l.swayOffset) * (0.35 + windStrength * 0.5)) * dtScale;

            if (l.x < -20) l.x = width + 20;
            if (l.y > height * 0.75) l.y = 20;
            if (l.y < 0) l.y = height * 0.6;

            const px = Math.floor(l.x / P) * P;
            const py = Math.floor(l.y / P) * P;

            if (l.isFirefly) {
                const pulse = 0.2 + Math.sin(now * 2 + l.swayOffset) * 0.25 + (nightFactor * 0.45);
                if (pulse > 0.15) {
                    if (nightFactor > 0.2) {
                        drawPixelGlow(ctx, px + 2, py + 2, 12, '255, 224, 102', pulse * 0.45);
                    }
                    ctx.globalAlpha = Math.min(1, pulse);
                    ctx.fillStyle = '#fff3a1';
                    ctx.fillRect(px, py, P, P);
                }
            } else {
                ctx.globalAlpha = 0.85;
                ctx.fillStyle = l.color;
                const tilt = Math.sin(now + l.swayOffset) > 0 ? P : -P;
                ctx.fillRect(px, py, P, P);
                ctx.fillRect(px + tilt, py + P, P, P);
            }
        });

        // 10. Fluttering Meadow Butterflies
        if (nightFactor < 0.3 && rainIntensity < 0.2) {
            for (const bf of state.butterflies) {
                bf.x -= (playerSpeed * 0.6 + bf.speed) * dtScale;
                bf.phase += 0.16 * dtScale;
                const by = bf.y + Math.sin(bf.phase * 0.5) * 14;
                if (bf.x < -20) {
                    bf.x = width + 20 + Math.random() * 140;
                    bf.y = height * (0.46 + Math.random() * 0.22);
                }
                const bx = Math.floor(bf.x / P) * P;
                const py = Math.floor(by / P) * P;
                const flap = Math.sin(bf.phase) > 0;
                ctx.globalAlpha = 0.9;
                ctx.fillStyle = '#1c1815';
                ctx.fillRect(bx + 1, py, 2, P);
                ctx.fillStyle = bf.color;
                ctx.fillRect(bx - P, py - (flap ? P : 0), P, P);
                ctx.fillRect(bx + P, py - (flap ? P : 0), P, P);
            }
        }
        ctx.globalAlpha = 1.0;
    }

    private drawHotAirBalloon(
        ctx: CanvasRenderingContext2D,
        cx: number,
        cy: number,
        P: number,
        nowMs: number
    ): void {
        ctx.save();
        ctx.globalAlpha = 0.88;
        // Striped envelope
        drawPixelEllipse(ctx, cx, cy, 5, 6, P, '#c94a38');
        drawPixelEllipse(ctx, cx, cy, 3, 6, P, '#f2e8cf');
        drawPixelEllipse(ctx, cx, cy, 1, 6, P, '#e09f3e');
        // Tapered neck
        ctx.fillStyle = '#8f3023';
        ctx.fillRect(cx - 2 * P, cy + 5 * P, 5 * P, 2 * P);
        // Occasional burner glow
        if (Math.sin(nowMs / 1400) > 0.65) {
            ctx.fillStyle = '#ffdf78';
            ctx.fillRect(cx - P, cy + 7 * P, 3 * P, P);
        }
        // Ropes + tiny wicker basket
        ctx.fillStyle = '#4a382c';
        ctx.fillRect(cx - P, cy + 7 * P, 1, 2 * P);
        ctx.fillRect(cx + P + 2, cy + 7 * P, 1, 2 * P);
        ctx.fillStyle = '#755338';
        ctx.fillRect(cx - P, cy + 9 * P, 3 * P, 2 * P);
        ctx.restore();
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
            const mistY = Math.floor(height * 0.48);
            const mistH = Math.floor(height * 0.30);
            const grad = ctx.createLinearGradient(0, mistY, 0, mistY + mistH);
            grad.addColorStop(0, 'rgba(185, 212, 218, 0)');
            grad.addColorStop(0.5, `rgba(185, 212, 218, ${(state.mistIntensity * 0.16).toFixed(3)})`);
            grad.addColorStop(1, 'rgba(185, 212, 218, 0)');
            ctx.fillStyle = grad;
            ctx.fillRect(0, mistY, width, mistH);
        }

        if (state.rainIntensity > 0.05) {
            const activeDrops = Math.floor(state.raindrops.length * state.rainIntensity);
            ctx.fillStyle = `rgba(170, 222, 255, ${(0.32 + state.rainIntensity * 0.42).toFixed(2)})`;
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
                ctx.fillRect(rx, ry, 2, 9);
                ctx.fillRect(rx - 2, ry + 8, 2, 8);

                // Subtle rain impact crown ticks near trail elevation
                if (i % 7 === 0 && ry > height * 0.62 && ry < height * 0.72) {
                    ctx.fillRect(rx - 4, ry + 14, 3, 2);
                    ctx.fillRect(rx + 2, ry + 14, 3, 2);
                }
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

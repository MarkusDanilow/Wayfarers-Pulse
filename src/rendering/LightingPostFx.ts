import { clamp, lerpHex } from '../utils/math';
import { drawPixelGlow } from './PixelArtPrimitives';

export interface LightSource {
    x: number;
    y: number;
    radius: number;
    rgb: string;
    intensity: number;
}

/**
 * Manages atmospheric depth separation hazes, time-of-day color grading washes,
 * and additive light pools (streetlamps, cottage windows, aid station lanterns, headlights)
 * so midground architecture, distant mountains, and foreground characters stay optically distinct.
 */
export class LightingPostFx {
    private lightQueue: LightSource[] = [];

    public beginFrame(): void {
        this.lightQueue = [];
    }

    public queueLight(x: number, y: number, radius: number, rgb: string, intensity: number): void {
        if (intensity <= 0.02) return;
        this.lightQueue.push({ x, y, radius, rgb, intensity });
    }

    /**
     * Computes the atmospheric horizon haze color matching the current sun elevation & weather.
     */
    public static getHorizonHazeColor(sunElevation: number, rainIntensity: number): string {
        let haze = '#5f8f96';
        if (sunElevation >= 0) {
            const t = clamp(sunElevation * 1.4, 0, 1);
            haze = lerpHex('#cf7b48', '#689ea3', t);
        } else {
            const t = clamp(-sunElevation * 1.6, 0, 1);
            haze = lerpHex('#cf7b48', '#101d29', t);
        }
        if (rainIntensity > 0.05) {
            haze = lerpHex(haze, '#263945', rainIntensity * 0.65);
        }
        return haze;
    }

    /**
     * Renders a subtle translucent atmospheric mist veil between parallax planes,
     * visually pushing background mountains & distant valleys back behind the active trail.
     */
    public static drawDepthHazeVeil(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        horizonHex: string,
        alpha: number,
        topFraction = 0.25,
        bottomFraction = 0.85
    ): void {
        if (alpha <= 0.01) return;
        const y0 = Math.floor(height * topFraction);
        const y1 = Math.floor(height * bottomFraction);
        const grad = ctx.createLinearGradient(0, y0, 0, y1);
        const clean = horizonHex.replace('#', '');
        const num = parseInt(clean, 16);
        const r = (num >> 16) & 255;
        const g = (num >> 8) & 255;
        const b = num & 255;

        grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0)`);
        grad.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`);
        grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, ${(alpha * 0.5).toFixed(3)})`);

        ctx.fillStyle = grad;
        ctx.fillRect(0, y0, width, y1 - y0);
    }

    /**
     * Applies subtle golden-hour warmth or cool twilight tint + additive light pools from queued lamps/windows.
     */
    public renderLightingPass(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        sunElevation: number,
        nightFactor: number
    ): void {
        // 1. Subtle golden-hour / dusk color grade
        const goldenHour = clamp(1 - Math.abs(sunElevation - 0.06) / 0.28, 0, 1);
        if (goldenHour > 0.05) {
            ctx.fillStyle = `rgba(255, 165, 78, ${(goldenHour * 0.085).toFixed(3)})`;
            ctx.fillRect(0, 0, width, height);
        } else if (nightFactor > 0.15) {
            ctx.fillStyle = `rgba(10, 22, 44, ${(nightFactor * 0.22).toFixed(3)})`;
            ctx.fillRect(0, 0, width, height);
        }

        // 2. Additive glowing light pools (streetlamps, windows, lanterns, campfires)
        if (this.lightQueue.length > 0) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            for (const l of this.lightQueue) {
                drawPixelGlow(ctx, l.x, l.y, l.radius, l.rgb, l.intensity);
            }
            ctx.restore();
        }
    }
}

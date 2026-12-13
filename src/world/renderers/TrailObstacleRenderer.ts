import { PixelFont } from '../../rendering/font/PixelFont';
import type { TrailObstacle } from '../TrailObstacleSystem';

/**
 * Renders 16-bit ground-locked trail obstacles (gnarled roots, shimmering puddles, stacked boulders)
 * directly on the footpath with crisp diegetic timing cues so the player's eyes stay on the trail.
 */
export function drawTrailObstacles(
    ctx: CanvasRenderingContext2D,
    obstacles: readonly TrailObstacle[],
    camX: number,
    width: number,
    playerScreenX: number,
    showSpaceHint: boolean,
    getPixelY: (wx: number) => number
): void {
    const P = 3;
    const now = Date.now();
    const bob = Math.round(Math.sin(now / 150) * 3);

    for (const obs of obstacles) {
        const sx = Math.round(obs.worldX) - camX;
        if (sx < -100 || sx > width + 100) continue;

        const y = getPixelY(obs.worldX);
        const dx = sx - playerScreenX;
        const inStrikeWindow = obs.state === 'ACTIVE' && dx >= -36 && dx <= 128;
        const approaching = obs.state === 'ACTIVE' && dx > 128 && dx <= 250;

        if (obs.kind === 'ROOTS') {
            drawRootsSprite(ctx, sx, y, P, obs.state === 'CLEARED');
        } else if (obs.kind === 'PUDDLE') {
            drawPuddleSprite(ctx, sx, y, P, now);
        } else {
            drawBouldersSprite(ctx, sx, y, P);
        }

        // Subtle diegetic timing chevron directly over active obstacles — ZERO heavy HUD boxes!
        if (inStrikeWindow || approaching) {
            const cueY = y - P * 12 + bob;
            const pulseFast = Math.floor(now / 140) % 2 === 0;
            const col = inStrikeWindow ? (pulseFast ? '#ffffff' : '#ffd166') : '#a3d977';

            // Ground highlight shimmer bar when entering the clean-stride sweet spot
            if (inStrikeWindow) {
                ctx.fillStyle = pulseFast ? 'rgba(255, 240, 170, 0.55)' : 'rgba(255, 209, 102, 0.35)';
                ctx.fillRect(sx - 24, y - P, 48, P * 2);
            }

            // Crisp small downward pixel chevron pointing directly at the footing spot
            ctx.fillStyle = '#090c0a';
            ctx.fillRect(sx - 8, cueY - 2, 16, 4);
            ctx.fillRect(sx - 5, cueY + 2, 10, 4);
            ctx.fillRect(sx - 2, cueY + 6, 4, 4);

            ctx.fillStyle = col;
            ctx.fillRect(sx - 6, cueY, 12, 2);
            ctx.fillRect(sx - 3, cueY + 2, 6, 3);
            ctx.fillRect(sx - 1, cueY + 5, 2, 3);

            // Show tiny keycap [SPACE] only for the very first 3 obstacles so the player learns effortlessly
            if (showSpaceHint && inStrikeWindow) {
                const capW = 68;
                const capH = 20;
                const capX = sx - Math.floor(capW / 2);
                const capY = cueY - 26;
                ctx.fillStyle = '#12100b';
                ctx.fillRect(capX - 2, capY - 2, capW + 4, capH + 4);
                ctx.fillStyle = '#ffd166';
                ctx.fillRect(capX, capY, capW, capH);
                PixelFont.drawText(ctx, 'SPACE', sx, capY + 1, {
                    pixelSize: 2,
                    bold: true,
                    color: '#14120d',
                    shadowColor: null,
                    align: 'center'
                });
            }
        }
    }
}

function drawRootsSprite(ctx: CanvasRenderingContext2D, sx: number, y: number, P: number, cleared: boolean): void {
    // Contact shadow along the footpath
    ctx.fillStyle = 'rgba(10, 14, 11, 0.45)';
    ctx.fillRect(sx - P * 9, y + P, P * 18, P * 2);

    // Gnarled arching oak roots
    ctx.fillStyle = '#2b1b10';
    ctx.fillRect(sx - P * 8, y - P * 2, P * 16, P * 4);
    ctx.fillRect(sx - P * 5, y - P * 5, P * 9, P * 3);
    ctx.fillStyle = cleared ? '#593b24' : '#6e472b';
    ctx.fillRect(sx - P * 7, y - P * 1, P * 14, P * 2);
    ctx.fillRect(sx - P * 4, y - P * 4, P * 7, P * 3);
    ctx.fillStyle = '#996843';
    ctx.fillRect(sx - P * 3, y - P * 4, P * 5, P);
    // Tiny moss tufts
    ctx.fillStyle = '#5c8c4a';
    ctx.fillRect(sx - P * 6, y - P * 2, P * 2, P);
    ctx.fillRect(sx + P * 3, y - P * 3, P * 2, P);
}

function drawPuddleSprite(ctx: CanvasRenderingContext2D, sx: number, y: number, P: number, now: number): void {
    // Muddy rim
    ctx.fillStyle = '#3b2c1e';
    ctx.fillRect(sx - P * 10, y - P, P * 20, P * 4);
    // Deep water center
    ctx.fillStyle = '#2a5a78';
    ctx.fillRect(sx - P * 9, y, P * 18, P * 3);
    ctx.fillStyle = '#4da6ff';
    ctx.fillRect(sx - P * 7, y, P * 14, P * 2);
    // Animated sky reflection glint
    const glintOffset = (Math.floor(now / 320) % 2 === 0) ? 0 : P * 2;
    ctx.fillStyle = '#ccf2ff';
    ctx.fillRect(sx - P * 5 + glintOffset, y, P * 4, P);
    ctx.fillRect(sx + P * 2 - glintOffset, y + P, P * 3, P);
}

function drawBouldersSprite(ctx: CanvasRenderingContext2D, sx: number, y: number, P: number): void {
    // Ground shadow
    ctx.fillStyle = 'rgba(10, 14, 11, 0.50)';
    ctx.fillRect(sx - P * 9, y + P, P * 18, P * 2);

    // Outlined stacked granite trail steps
    ctx.fillStyle = '#222629';
    ctx.fillRect(sx - P * 8, y - P * 4, P * 16, P * 6);
    ctx.fillRect(sx - P * 5, y - P * 7, P * 9, P * 4);
    ctx.fillStyle = '#6c757d';
    ctx.fillRect(sx - P * 7, y - P * 3, P * 14, P * 4);
    ctx.fillRect(sx - P * 4, y - P * 6, P * 7, P * 3);
    // Crisp sunlit stone top bevels
    ctx.fillStyle = '#adb5bd';
    ctx.fillRect(sx - P * 6, y - P * 3, P * 5, P);
    ctx.fillRect(sx - P * 3, y - P * 6, P * 5, P);
    ctx.fillRect(sx + P * 2, y - P * 2, P * 4, P);
}

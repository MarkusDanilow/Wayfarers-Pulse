import { PixelFont } from '../../rendering/font/PixelFont';
import type { TrailObstacle } from '../TrailObstacleSystem';

/**
 * Pass 1 (Ground layer): Renders 16-bit footpath obstacles (gnarled roots, shimmering puddles,
 * stacked boulders) directly on the trail ribbon so boots step naturally over them.
 */
export function drawTrailObstacleSprites(
    ctx: CanvasRenderingContext2D,
    obstacles: readonly TrailObstacle[],
    camX: number,
    width: number,
    playerScreenX: number,
    getPixelY: (wx: number) => number
): void {
    const P = 3;
    const now = Date.now();

    for (const obs of obstacles) {
        const sx = Math.round(obs.worldX) - camX;
        if (sx < -100 || sx > width + 100) continue;

        const y = getPixelY(obs.worldX);
        const dx = sx - playerScreenX;
        const inStrikeWindow = obs.state === 'ACTIVE' && dx >= -36 && dx <= 128;

        if (obs.kind === 'ROOTS') {
            drawRootsSprite(ctx, sx, y, P, obs.state === 'CLEARED');
        } else if (obs.kind === 'PUDDLE') {
            drawPuddleSprite(ctx, sx, y, P, now);
        } else {
            drawBouldersSprite(ctx, sx, y, P);
        }

        if (inStrikeWindow) {
            const pulseFast = Math.floor(now / 140) % 2 === 0;
            ctx.fillStyle = pulseFast ? 'rgba(255, 240, 170, 0.62)' : 'rgba(255, 209, 102, 0.38)';
            ctx.fillRect(sx - 26, y - P, 52, P * 2);
        }
    }
}

/**
 * Pass 2 (Foreground overlay, strictly ABOVE trees, bushes, landmarks, NPC hikers & player!):
 * Draws crisp high-contrast footing indicator chevrons & optional [SPACE] badge so obstacles
 * are NEVER hidden behind scenery or fellow hikers!
 */
export function drawTrailObstacleCues(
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
        if (obs.state !== 'ACTIVE') continue;
        const sx = Math.round(obs.worldX) - camX;
        if (sx < -100 || sx > width + 100) continue;

        const y = getPixelY(obs.worldX);
        const dx = sx - playerScreenX;
        const inStrikeWindow = dx >= -36 && dx <= 128;
        const approaching = dx > 128 && dx <= 460;
        if (!inStrikeWindow && !approaching) continue;

        const cueY = y - P * 14 + bob;
        const pulseFast = Math.floor(now / 140) % 2 === 0;
        const col = inStrikeWindow ? (pulseFast ? '#ffffff' : '#ffd166') : '#a3d977';

        // Crisp dark-outlined downward pixel chevron — always rendered on top of hikers & foliage!
        ctx.fillStyle = '#070a08';
        ctx.fillRect(sx - 10, cueY - 2, 20, 5);
        ctx.fillRect(sx - 7, cueY + 3, 14, 4);
        ctx.fillRect(sx - 4, cueY + 7, 8, 4);
        ctx.fillRect(sx - 2, cueY + 11, 4, 3);

        ctx.fillStyle = col;
        ctx.fillRect(sx - 8, cueY, 16, 3);
        ctx.fillRect(sx - 5, cueY + 3, 10, 3);
        ctx.fillRect(sx - 2, cueY + 6, 4, 4);

        if (showSpaceHint && inStrikeWindow) {
            const capW = 68;
            const capH = 20;
            const capX = sx - Math.floor(capW / 2);
            const capY = cueY - 28;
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

/**
 * Convenience single-pass helper rendering both obstacle sprites and foreground cues.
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
    drawTrailObstacleSprites(ctx, obstacles, camX, width, playerScreenX, getPixelY);
    drawTrailObstacleCues(ctx, obstacles, camX, width, playerScreenX, showSpaceHint, getPixelY);
}

function drawRootsSprite(ctx: CanvasRenderingContext2D, sx: number, y: number, P: number, cleared: boolean): void {
    ctx.fillStyle = 'rgba(10, 14, 11, 0.52)';
    ctx.fillRect(sx - P * 10, y + P, P * 20, P * 2);

    ctx.fillStyle = '#1c110a';
    ctx.fillRect(sx - P * 9, y - P * 3, P * 18, P * 5);
    ctx.fillRect(sx - P * 6, y - P * 6, P * 11, P * 4);
    ctx.fillStyle = cleared ? '#593b24' : '#7a4f30';
    ctx.fillRect(sx - P * 8, y - P * 2, P * 16, P * 3);
    ctx.fillRect(sx - P * 5, y - P * 5, P * 9, P * 3);
    ctx.fillStyle = '#b37a4c';
    ctx.fillRect(sx - P * 4, y - P * 5, P * 6, P);
    ctx.fillStyle = '#6ba353';
    ctx.fillRect(sx - P * 7, y - P * 3, P * 2, P);
    ctx.fillRect(sx + P * 3, y - P * 4, P * 2, P);
}

function drawPuddleSprite(ctx: CanvasRenderingContext2D, sx: number, y: number, P: number, now: number): void {
    // High-contrast dark muddy bank + vivid sky-blue surface glint so puddles read clearly!
    ctx.fillStyle = '#181410';
    ctx.fillRect(sx - P * 11, y - P * 2, P * 22, P * 5);
    ctx.fillStyle = '#3b2c1e';
    ctx.fillRect(sx - P * 10, y - P, P * 20, P * 4);
    ctx.fillStyle = '#1f5e8a';
    ctx.fillRect(sx - P * 9, y - P, P * 18, P * 4);
    ctx.fillStyle = '#55b8ff';
    ctx.fillRect(sx - P * 8, y, P * 16, P * 2);
    const glintOffset = (Math.floor(now / 300) % 2 === 0) ? 0 : P * 2;
    ctx.fillStyle = '#e0f7ff';
    ctx.fillRect(sx - P * 6 + glintOffset, y, P * 5, P);
    ctx.fillRect(sx + P * 2 - glintOffset, y + P, P * 3, P);
}

function drawBouldersSprite(ctx: CanvasRenderingContext2D, sx: number, y: number, P: number): void {
    ctx.fillStyle = 'rgba(10, 14, 11, 0.55)';
    ctx.fillRect(sx - P * 10, y + P, P * 20, P * 2);

    ctx.fillStyle = '#181c1f';
    ctx.fillRect(sx - P * 9, y - P * 5, P * 18, P * 7);
    ctx.fillRect(sx - P * 6, y - P * 8, P * 11, P * 4);
    ctx.fillStyle = '#7c8791';
    ctx.fillRect(sx - P * 8, y - P * 4, P * 16, P * 5);
    ctx.fillRect(sx - P * 5, y - P * 7, P * 9, P * 3);
    ctx.fillStyle = '#b6c1cc';
    ctx.fillRect(sx - P * 4, y - P * 7, P * 5, P);
}

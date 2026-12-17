import type { SoundManager } from '../audio/SoundManager';
import type { CapturedPhoto } from '../domain/types';
import type { Atmosphere } from '../entities/Atmosphere';
import type { Player } from '../entities/Player';
import { PixelFont } from '../rendering/font/PixelFont';
import type { Terrain } from '../world/Terrain';

const POSTCARD_W = 640;
const POSTCARD_H = 360;

/**
 * Draws crisp digital-camera autofocus corner brackets + subtle soft edge vignette
 * around telephoto subjects (deer, ibex, owl, woodpecker, squirrel, fox, trail companions)
 * so every wildlife snapshot immediately spotlights the photographed subject!
 */
function drawTelephotoFocusHighlight(
    ctx: CanvasRenderingContext2D,
    centerX: number,
    centerY: number,
    boxW: number,
    boxH: number
): void {
    // Subtle dark corner vignette around frame edges so the centered subject pops cleanly
    const vignette = ctx.createRadialGradient(
        centerX,
        centerY,
        Math.max(boxW, boxH) * 0.55,
        POSTCARD_W * 0.5,
        POSTCARD_H * 0.5,
        POSTCARD_W * 0.62
    );
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(5, 10, 8, 0.24)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, POSTCARD_W, POSTCARD_H);

    // Clamp autofocus rectangle cleanly inside postcard margins
    const clampedW = Math.max(96, Math.min(260, Math.round(boxW)));
    const clampedH = Math.max(82, Math.min(220, Math.round(boxH)));
    const x1 = Math.max(24, Math.min(POSTCARD_W - clampedW - 24, Math.round(centerX - clampedW / 2)));
    const y1 = Math.max(20, Math.min(POSTCARD_H - clampedH - 28, Math.round(centerY - clampedH / 2)));
    const x2 = x1 + clampedW;
    const y2 = y1 + clampedH;
    const arm = 18;
    const thick = 3;

    // Subtle luminous wash inside focus area to pull eye directly to the animal
    ctx.fillStyle = 'rgba(255, 232, 160, 0.06)';
    ctx.fillRect(x1, y1, clampedW, clampedH);

    // Crisp pixel-art dark outline behind golden viewfinder brackets
    const drawCornerSet = (dx: number, dy: number, color: string) => {
        ctx.fillStyle = color;
        // Top-left
        ctx.fillRect(x1 + dx, y1 + dy, arm, thick);
        ctx.fillRect(x1 + dx, y1 + dy, thick, arm);
        // Top-right
        ctx.fillRect(x2 - arm + dx, y1 + dy, arm, thick);
        ctx.fillRect(x2 - thick + dx, y1 + dy, thick, arm);
        // Bottom-left
        ctx.fillRect(x1 + dx, y2 - thick + dy, arm, thick);
        ctx.fillRect(x1 + dx, y2 - arm + dy, thick, arm);
        // Bottom-right
        ctx.fillRect(x2 - arm + dx, y2 - thick + dy, arm, thick);
        ctx.fillRect(x2 - thick + dx, y2 - arm + dy, thick, arm);
    };

    drawCornerSet(2, 2, 'rgba(8, 12, 10, 0.85)');
    drawCornerSet(0, 0, '#ffd166');

    // Tiny authentic camera AF lock pill in lower-right below bracket
    const afW = 54;
    const afH = 18;
    const afX = Math.min(POSTCARD_W - afW - 14, x2 - afW);
    const afY = Math.min(POSTCARD_H - afH - 10, y2 + 6);
    ctx.fillStyle = 'rgba(8, 14, 11, 0.82)';
    ctx.fillRect(afX, afY, afW, afH);
    ctx.fillStyle = '#a3d977';
    ctx.fillRect(afX + 6, afY + 6, 6, 6);
    PixelFont.drawText(ctx, 'AF', afX + 18, afY + 2, {
        pixelSize: 2,
        color: '#ffd166',
        shadowColor: null,
        align: 'left',
        bold: true
    });
}

/**
 * Captures crisp HD (640x360) HUD-free 16:9 pixel-art postcard snapshots:
 * 1. Inspects the photographed subject FIRST so camera framing locks directly onto the deer/owl/companion/landmark!
 * 2. Uses crisp 2x telephoto zoom + tasteful camera autofocus brackets for wildlife & small subjects.
 * 3. Returns the captured photo so Game/App immediately persists it in the stage photo gallery.
 */
export function captureTrailPostcard(
    sourceCanvas: HTMLCanvasElement,
    player: Player,
    terrain: Terrain,
    atmosphere: Atmosphere,
    soundManager: SoundManager,
    isNight: boolean
): CapturedPhoto | null {
    try {
        const loadoutStats = player.getLoadoutStats();
        const subject = terrain.inspectPhotoSubject(
            player.x,
            isNight,
            atmosphere.isRainbowVisible(),
            atmosphere.getWeather(),
            loadoutStats.photoRangeMult
        );

        const thumbCanvas = document.createElement('canvas');
        thumbCanvas.width = POSTCARD_W;
        thumbCanvas.height = POSTCARD_H;
        const tCtx = thumbCanvas.getContext('2d');
        let dataUrl = '';

        if (tCtx) {
            tCtx.imageSmoothingEnabled = false;
            const hasVisibleSubject =
                subject.subjectWorldX !== undefined &&
                Math.round(subject.subjectWorldX - terrain.getOffset()) >= -60 &&
                Math.round(subject.subjectWorldX - terrain.getOffset()) <= sourceCanvas.width + 60;

            let srcW: number;
            let srcH: number;
            let sx: number;
            let sy: number;
            let subjScreenX = player.x;
            let subjCenterY = Math.round(sourceCanvas.height * 0.56);

            if (hasVisibleSubject && subject.subjectWorldX !== undefined) {
                subjScreenX = Math.round(subject.subjectWorldX - terrain.getOffset());
                const groundY = terrain.getHeightAt(subject.subjectWorldX, sourceCanvas.height * 0.64);
                subjCenterY = Math.round(groundY - (subject.subjectLiftPx ?? 48));

                // Telephoto 2x integer magnification (320x180 -> 640x360) for crisp, unmistakable wildlife & portraits!
                srcW = subject.isTelephoto
                    ? Math.min(sourceCanvas.width, 320)
                    : Math.min(sourceCanvas.width, Math.max(480, Math.round(sourceCanvas.width * 0.48)));
                srcH = Math.min(sourceCanvas.height, Math.round(srcW * (POSTCARD_H / POSTCARD_W)));
                srcW = Math.round(srcH * (POSTCARD_W / POSTCARD_H));

                sx = Math.max(0, Math.min(sourceCanvas.width - srcW, Math.round(subjScreenX - srcW * 0.5)));
                sy = Math.max(0, Math.min(sourceCanvas.height - srcH, Math.round(subjCenterY - srcH * 0.52)));
            } else {
                const isSkyHero = subject.motifId === 'atmosphere_rainbow' || subject.motifId === 'atmosphere_night';
                srcW = Math.min(sourceCanvas.width, Math.max(520, Math.round(sourceCanvas.width * 0.54)));
                srcH = Math.min(sourceCanvas.height, Math.round(srcW * (POSTCARD_H / POSTCARD_W)));
                srcW = Math.round(srcH * (POSTCARD_W / POSTCARD_H));

                sx = Math.max(0, Math.min(sourceCanvas.width - srcW, Math.round(player.x - srcW * 0.38)));
                const verticalAnchor = isSkyHero ? 0.78 : 0.68;
                sy = Math.max(0, Math.min(sourceCanvas.height - srcH, Math.round(sourceCanvas.height * 0.64 - srcH * verticalAnchor)));
            }

            tCtx.drawImage(sourceCanvas, sx, sy, srcW, srcH, 0, 0, POSTCARD_W, POSTCARD_H);

            // Spotlight small wildlife / critters / trail companions with crisp autofocus brackets!
            if (hasVisibleSubject && subject.isTelephoto) {
                const scaleX = POSTCARD_W / srcW;
                const scaleY = POSTCARD_H / srcH;
                const dstCenterX = (subjScreenX - sx) * scaleX;
                const dstCenterY = (subjCenterY - sy) * scaleY;
                const focusW = (subject.focusBoxW ?? 64) * scaleX;
                const focusH = (subject.focusBoxH ?? 56) * scaleY;
                drawTelephotoFocusHighlight(tCtx, dstCenterX, dstCenterY, focusW, focusH);
            }

            dataUrl = thumbCanvas.toDataURL('image/png');
        }

        const scaledTp = Math.round(subject.bonusTp * loadoutStats.photoTpMult);
        const distanceKm = Math.round((terrain.getOffset() / 1000) * 10) / 10;
        const photo = player.recordPhoto(dataUrl, subject.label, scaledTp, distanceKm, subject.motifId);
        soundManager.playCameraShutter();
        return photo;
    } catch {
        return null;
    }
}

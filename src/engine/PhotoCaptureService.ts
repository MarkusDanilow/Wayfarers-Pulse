import type { SoundManager } from '../audio/SoundManager';
import type { Atmosphere } from '../entities/Atmosphere';
import type { Player } from '../entities/Player';
import type { Terrain } from '../world/Terrain';

/**
 * Captures HUD-free pixel-art postcard snapshots centered on the hiker
 * and scores the photographed trail motif via Terrain.
 */
export function captureTrailPostcard(
    sourceCanvas: HTMLCanvasElement,
    player: Player,
    terrain: Terrain,
    atmosphere: Atmosphere,
    soundManager: SoundManager,
    isNight: boolean
): void {
    try {
        const thumbCanvas = document.createElement('canvas');
        thumbCanvas.width = 220;
        thumbCanvas.height = 124;
        const tCtx = thumbCanvas.getContext('2d');
        let dataUrl = '';

        if (tCtx) {
            tCtx.imageSmoothingEnabled = false;
            const srcW = Math.min(sourceCanvas.width, Math.max(460, Math.round(sourceCanvas.width * 0.56)));
            const srcH = Math.round(srcW * (124 / 220));
            const sx = Math.max(0, Math.min(sourceCanvas.width - srcW, Math.round(player.x - srcW * 0.36)));
            const sy = Math.max(0, Math.min(sourceCanvas.height - srcH, Math.round(sourceCanvas.height * 0.64 - srcH * 0.68)));
            tCtx.drawImage(sourceCanvas, sx, sy, srcW, srcH, 0, 0, 220, 124);
            dataUrl = thumbCanvas.toDataURL('image/png');
        }

        const subject = terrain.inspectPhotoSubject(
            player.x,
            isNight,
            atmosphere.isRainbowVisible(),
            atmosphere.getWeather()
        );
        player.recordPhoto(dataUrl, subject.label, subject.bonusTp);
        soundManager.playCameraShutter();
    } catch { }
}

import type { SoundManager } from '../audio/SoundManager';
import type { CapturedPhoto } from '../domain/types';
import type { Atmosphere } from '../entities/Atmosphere';
import type { Player } from '../entities/Player';
import type { Terrain } from '../world/Terrain';

/**
 * Captures HUD-free 16:9 pixel-art postcard snapshots centered on the hiker,
 * scores the photographed trail motif via Terrain, and returns the captured photo
 * so Game/App can immediately persist it in the stage photo gallery.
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
        const thumbCanvas = document.createElement('canvas');
        thumbCanvas.width = 320;
        thumbCanvas.height = 180;
        const tCtx = thumbCanvas.getContext('2d');
        let dataUrl = '';

        if (tCtx) {
            tCtx.imageSmoothingEnabled = false;
            const srcW = Math.min(sourceCanvas.width, Math.max(480, Math.round(sourceCanvas.width * 0.56)));
            const srcH = Math.round(srcW * (180 / 320));
            const sx = Math.max(0, Math.min(sourceCanvas.width - srcW, Math.round(player.x - srcW * 0.36)));
            const sy = Math.max(0, Math.min(sourceCanvas.height - srcH, Math.round(sourceCanvas.height * 0.64 - srcH * 0.68)));
            tCtx.drawImage(sourceCanvas, sx, sy, srcW, srcH, 0, 0, 320, 180);
            dataUrl = thumbCanvas.toDataURL('image/png');
        }

        const loadoutStats = player.getLoadoutStats();
        const subject = terrain.inspectPhotoSubject(
            player.x,
            isNight,
            atmosphere.isRainbowVisible(),
            atmosphere.getWeather(),
            loadoutStats.photoRangeMult
        );
        const scaledTp = Math.round(subject.bonusTp * loadoutStats.photoTpMult);
        const distanceKm = Math.round((terrain.getOffset() / 1000) * 10) / 10;
        const photo = player.recordPhoto(dataUrl, subject.label, scaledTp, distanceKm, subject.motifId);
        soundManager.playCameraShutter();
        return photo;
    } catch {
        return null;
    }
}

import type { StageRewardBreakdown } from '../../domain/EventGenerator';
import type { GameOverStats, HikingEventConfig } from '../../domain/types';
import { tr } from '../../i18n/i18n';
import { formatDurationHms } from '../../utils/math';
import { bindModalKeys, renderModalKeyFooter } from '../modals/modalKeyboard';

export interface StageSummaryViewData {
    eventConfig: HikingEventConfig | null;
    stats: GameOverStats;
    rewards: StageRewardBreakdown;
    newTrailPointsTotal: number;
    nextEvent: HikingEventConfig | null;
}

export interface StageSummaryCallbacks {
    onNextStage: (nextEvent: HikingEventConfig) => void;
    onBackToMenu: () => void;
    onOpenGallery?: () => void;
}

export function renderStageSummaryModal(
    container: HTMLElement,
    data: StageSummaryViewData,
    callbacks: StageSummaryCallbacks
): () => void {
    const { eventConfig, stats, rewards, newTrailPointsTotal, nextEvent } = data;
    const isSuccess = stats.reason === 'FINISHED';
    let closed = false;

    const finishNext = () => {
        if (closed) return;
        closed = true;
        cleanupKeys();
        if (nextEvent) callbacks.onNextStage(nextEvent);
        else callbacks.onBackToMenu();
    };

    const finishMenu = () => {
        if (closed) return;
        closed = true;
        cleanupKeys();
        callbacks.onBackToMenu();
    };

    const eventName = eventConfig ? eventConfig.title.toUpperCase() : tr('FREIES TRAINING', 'FREE TRAINING');
    const starsStr = rewards.earnedStars > 0
        ? `${'★'.repeat(rewards.earnedStars)}${'☆'.repeat(3 - rewards.earnedStars)}`
        : '';

    const finishNote = rewards.isReplayFinish
        ? tr('(Wiederholung 35%)', '(Replay 35%)')
        : `(${starsStr})`;

    const titleText = isSuccess
        ? `${starsStr} ${tr('ZIEL ERREICHT!', 'FINISH REACHED!')}`
        : (stats.reason === 'TIMEOUT'
            ? tr('⏱️ ZEITLIMIT ABGELAUFEN', '⏱️ CUTOFF EXCEEDED')
            : tr('🛑 MARSCH BEENDET', '🛑 HIKE ENDED'));

    const borderColor = isSuccess ? '#ffd166' : '#8cb369';
    const avgPace = stats.elapsedSeconds > 0
        ? (stats.distanceKm / (stats.elapsedSeconds / 3600)).toFixed(1)
        : '0.0';

    const photosHtml = stats.capturedPhotos && stats.capturedPhotos.length > 0 ? `
        <div class="trail-well" style="border-color: rgba(124,209,255,0.28); margin-bottom: 14px;">
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px;">
                <span style="font-size: 13px; font-weight: 700; color: #7cd1ff; letter-spacing: 1px;">
                    📸 ${tr(`DEIN ETAPPEN-ALBUM (${stats.photoCount} GESPEICHERT):`, `YOUR STAGE ALBUM (${stats.photoCount} SAVED):`)}
                </span>
                ${callbacks.onOpenGallery ? `
                    <button id="btn-summary-open-gallery" class="pixel-btn" style="
                        padding: 4px 10px; font-size: 12px; font-weight: 700; cursor: pointer;
                        background: #14242b; border: 2px solid #7cd1ff; color: #7cd1ff;
                    ">🖼️ ${tr('GALERIE ÖFFNEN', 'OPEN GALLERY')}</button>
                ` : ''}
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

    container.innerHTML = `
        <div class="menu-backdrop">
            <div class="pixel-panel trail-dialog" style="
                border-color: ${borderColor};
                max-width: 680px;
                width: 94%;
                max-height: 92vh;
                overflow-y: auto;
            ">
                <div class="trail-header">
                    <div>
                        <div class="trail-kicker">${eventName}</div>
                        <div class="trail-title" style="color: ${borderColor}; font-size: 30px;">${titleText}</div>
                    </div>
                    <span class="trail-pill" style="border-color: #ffd166; color: #ffd166;">
                        🏅 +${rewards.totalEarnedTp} TP
                    </span>
                </div>

                <div class="trail-well" style="margin-bottom: 12px; display: flex; flex-wrap: wrap; gap: 10px 14px; justify-content: space-between; font-size: 15px; font-weight: 700; color: #cbd9de;">
                    <span>⏱️ ${formatDurationHms(stats.elapsedSeconds)} (~${avgPace} km/h)</span>
                    <span>⛰️ +${stats.elevationHm} ${tr('HM', 'M')}</span>
                    <span>💓 Max ${stats.maxHeartRate} BPM</span>
                    ${(stats.flowZoneMeters ?? 0) >= 100 ? `<span style="color: #ffd166;">✨ ${((stats.flowZoneMeters ?? 0) / 1000).toFixed(1)} km ${tr('im Flow', 'in Zone')}</span>` : ''}
                    ${(stats.companionEncountersCount ?? 0) > 0 ? `<span style="color: #ff9f43;">🤝 ${stats.companionEncountersCount}× ${tr('Familie', 'Family')}</span>` : ''}
                    <span>🦌 ${stats.wildlifeCount} ${tr('Tiere', 'Wildlife')}</span>
                    <span>📱 ${stats.navSuccessCount} ${tr('Navi', 'Navi')}${stats.offTrackCount > 0 ? tr(` (${stats.offTrackCount}× verlaufen)`, ` (${stats.offTrackCount}× lost)`) : ''}</span>
                </div>

                <div class="trail-well" style="margin-bottom: 14px; font-size: 17px; font-weight: 600; color: #ffffff; line-height: 1.6;">
                    <div style="font-size: 13px; font-weight: 700; color: #ffd166; margin-bottom: 6px; letter-spacing: 1px;">
                        ${tr('TRAIL-PUNKTE (FÜR BASISLAGER-UPGRADES):', 'TRAIL POINTS (FOR BASECAMP UPGRADES):')}
                    </div>
                    <div style="display: flex; justify-content: space-between;">
                        <span>📏 ${tr(`Strecke (${stats.distanceKm.toFixed(2)} KM × 5 TP):`, `Distance (${stats.distanceKm.toFixed(2)} KM × 5 TP):`)}</span>
                        <span style="color: #a3d977;">+${rewards.distanceTp} TP</span>
                    </div>
                    ${isSuccess ? `
                    <div style="display: flex; justify-content: space-between;">
                        <span>🏆 ${tr('Ziel-Prämie', 'Finish Bonus')} ${finishNote}:</span>
                        <span style="color: #ffd166;">+${rewards.finishBonusTp} TP</span>
                    </div>` : ''}
                    ${rewards.speedBonusTp > 0 ? `
                    <div style="display: flex; justify-content: space-between;">
                        <span>⚡ ${tr(`Tempo-Prämie (${rewards.savedMinutes} Min. vor Limit):`, `Speed Bonus (${rewards.savedMinutes}m under cutoff):`)}</span>
                        <span style="color: #ffd166;">+${rewards.speedBonusTp} TP</span>
                    </div>` : ''}
                    ${rewards.pbBonusTp > 0 ? `
                    <div style="display: flex; justify-content: space-between;">
                        <span>🥇 ${tr('Neue Bestzeit-Prämie:', 'New Personal Best:')}</span>
                        <span style="color: #ffd166;">+${rewards.pbBonusTp} TP</span>
                    </div>` : ''}
                    ${rewards.karmaTp > 0 ? `
                    <div style="display: flex; justify-content: space-between;">
                        <span>🤝 ${tr(`Trail-Karma (${stats.karmaCount}× geholfen):`, `Trail Karma (helped ${stats.karmaCount}×):`)}</span>
                        <span style="color: #7cd1ff;">+${rewards.karmaTp} TP</span>
                    </div>` : ''}
                    ${rewards.discoveryTp > 0 ? `
                    <div style="display: flex; justify-content: space-between;">
                        <span>🏔️ ${tr(`Entdeckungen (${stats.discoveryCount}× Spots/Navi):`, `Discoveries (${stats.discoveryCount}× Spots/Navi):`)}</span>
                        <span style="color: #a3d977;">+${rewards.discoveryTp} TP</span>
                    </div>` : ''}
                    ${rewards.flowZoneTp > 0 ? `
                    <div style="display: flex; justify-content: space-between;">
                        <span>✨ ${tr(`IM FLOW-Bonus (Max-Serie ${((stats.flowZoneMaxStreakMeters ?? 0) / 1000).toFixed(1)} KM):`, `IN THE ZONE Bonus (Best ${((stats.flowZoneMaxStreakMeters ?? 0) / 1000).toFixed(1)} KM):`)}</span>
                        <span style="color: #ffd166;">+${rewards.flowZoneTp} TP</span>
                    </div>` : ''}
                    ${rewards.photoTp > 0 ? `
                    <div style="display: flex; justify-content: space-between;">
                        <span>📸 ${tr(`Foto-Ausbeute (${stats.photoCount} Fotos):`, `Photo Album (${stats.photoCount} shots):`)}</span>
                        <span style="color: #7cd1ff;">+${rewards.photoTp} TP</span>
                    </div>` : ''}
                    <div style="border-top: 2px solid rgba(255,255,255,0.16); margin-top: 8px; padding-top: 8px; display: flex; justify-content: space-between; font-size: 20px; font-weight: 700; color: #ffd166;">
                        <span>🏅 ${tr('Gesamt:', 'Total Earned:')}</span>
                        <span>+${rewards.totalEarnedTp} TP (${tr('Konto', 'Bank')}: ${newTrailPointsTotal} TP)</span>
                    </div>
                </div>

                ${photosHtml}

                <div style="display: flex; flex-direction: column; gap: 10px;">
                    ${nextEvent ? `
                    <button id="btn-next-stage" class="pixel-btn trail-primary-btn">
                        <span>🥾 ${tr(`ETAPPE #${nextEvent.level}:`, `NEXT STAGE #${nextEvent.level}:`)} ${nextEvent.title.toUpperCase()} (${nextEvent.distanceKm} KM)</span>
                        <kbd class="trail-keycap-dark">SPACE</kbd>
                    </button>` : ''}

                    <button id="btn-back-menu" class="pixel-btn ${nextEvent ? 'trail-secondary-btn' : 'trail-primary-btn'}">
                        <span>🗺️ ${tr('ZUR WANDERKARTE & AUSRÜSTUNG', 'TO TRAIL MAP & GEAR')}</span>
                        <kbd class="trail-keycap-dark">${nextEvent ? 'ESC' : 'SPACE'}</kbd>
                    </button>
                </div>

                ${renderModalKeyFooter(
                    nextEvent ? tr('Nächste Etappe', 'Next Stage') : tr('Zur Wanderkarte', 'To Map'),
                    nextEvent ? tr('Zur Wanderkarte', 'To Map') : null
                )}
            </div>
        </div>
    `;

    const cleanupKeys = bindModalKeys({
        onConfirm: finishNext,
        onCancel: nextEvent ? finishMenu : undefined
    });

    container.querySelector('#btn-next-stage')?.addEventListener('click', finishNext);
    container.querySelector('#btn-back-menu')?.addEventListener('click', finishMenu);
    container.querySelector('#btn-summary-open-gallery')?.addEventListener('click', () => {
        if (closed) return;
        closed = true;
        cleanupKeys();
        callbacks.onOpenGallery?.();
    });

    return () => {
        closed = true;
        cleanupKeys();
    };
}

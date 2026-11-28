import { PIXEL_UI_FONT } from '../../config/gameConfig';
import type { StageRewardBreakdown } from '../../domain/EventGenerator';
import type { GameOverStats, HikingEventConfig } from '../../domain/types';
import { tr } from '../../i18n/i18n';
import { formatDurationHms } from '../../utils/math';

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
}

export function renderStageSummaryModal(
    container: HTMLElement,
    data: StageSummaryViewData,
    callbacks: StageSummaryCallbacks
): void {
    const { eventConfig, stats, rewards, newTrailPointsTotal, nextEvent } = data;
    const isSuccess = stats.reason === 'FINISHED';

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
        <div class="pixel-panel" style="
            background: #121a16;
            border: 2px solid rgba(124,209,255,0.28);
            padding: 12px 16px;
            margin-bottom: 14px;
        ">
            <div style="font-size: 13px; font-weight: 700; color: #7cd1ff; margin-bottom: 8px; letter-spacing: 1px;">
                📸 ${tr(`DEIN ETAPPEN-ALBUM (${stats.photoCount} SCHNAPPSCHÜSSE):`, `YOUR STAGE ALBUM (${stats.photoCount} SNAPSHOTS):`)}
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
        <div class="menu-backdrop" style="background: rgba(0,0,0,0.84);">
            <div class="pixel-panel" style="
                background: #090d0b;
                border: 4px solid ${borderColor};
                max-width: 680px;
                width: 94%;
                max-height: 92vh;
                overflow-y: auto;
                padding: 24px 30px;
                font-family: ${PIXEL_UI_FONT};
                text-align: left;
            ">
                <div style="font-size: 16px; font-weight: 700; color: #a3d977; letter-spacing: 1px;">
                    ${eventName}
                </div>
                <div style="font-size: 32px; font-weight: 700; color: ${borderColor}; margin: 4px 0 14px 0;">
                    ${titleText}
                </div>

                <div class="pixel-panel" style="
                    background: #121a16;
                    border: 2px solid rgba(255,255,255,0.18);
                    padding: 12px 16px;
                    margin-bottom: 12px;
                    display: flex;
                    flex-wrap: wrap;
                    gap: 12px;
                    justify-content: space-between;
                    font-size: 16px;
                    font-weight: 600;
                    color: #cbd9de;
                ">
                    <span>⏱️ ${formatDurationHms(stats.elapsedSeconds)} (~${avgPace} km/h)</span>
                    <span>⛰️ +${stats.elevationHm} ${tr('HM', 'M')}</span>
                    <span>💓 Max ${stats.maxHeartRate} BPM</span>
                    <span>🦌 ${stats.wildlifeCount} ${tr('Tiere', 'Wildlife')}</span>
                    <span>📱 ${stats.navSuccessCount} ${tr('Navi', 'Navi')}${stats.offTrackCount > 0 ? tr(` (${stats.offTrackCount}× verlaufen)`, ` (${stats.offTrackCount}× lost)`) : ''}</span>
                </div>

                <div class="pixel-panel" style="
                    background: #121a16;
                    border: 2px solid rgba(255,255,255,0.18);
                    padding: 14px 18px;
                    margin-bottom: 14px;
                    font-size: 18px;
                    font-weight: 600;
                    color: #ffffff;
                    line-height: 1.65;
                ">
                    <div style="font-size: 13px; font-weight: 700; color: #ffd166; margin-bottom: 6px; letter-spacing: 1px;">
                        ${tr('TRAIL-PUNKTE (WÄHRUNG FÜR BASISLAGER-UPGRADES):', 'TRAIL POINTS (CURRENCY FOR BASECAMP UPGRADES):')}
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
                        <span>🏔️ ${tr(`Entdeckungen (${stats.discoveryCount}× Gipfel/Quelle/Navi):`, `Discoveries (${stats.discoveryCount}× Spots/Navi):`)}</span>
                        <span style="color: #a3d977;">+${rewards.discoveryTp} TP</span>
                    </div>` : ''}
                    ${rewards.photoTp > 0 ? `
                    <div style="display: flex; justify-content: space-between;">
                        <span>📸 ${tr(`Foto-Ausbeute (${stats.photoCount} Fotos):`, `Photo Album (${stats.photoCount} shots):`)}</span>
                        <span style="color: #7cd1ff;">+${rewards.photoTp} TP</span>
                    </div>` : ''}
                    <div style="border-top: 2px solid rgba(255,255,255,0.18); margin-top: 8px; padding-top: 8px; display: flex; justify-content: space-between; font-size: 21px; font-weight: 700; color: #ffd166;">
                        <span>🏅 ${tr('Gesamt erhalten:', 'Total Earned:')}</span>
                        <span>+${rewards.totalEarnedTp} TP (${tr('Konto', 'Total')}: ${newTrailPointsTotal} TP)</span>
                    </div>
                </div>

                ${photosHtml}

                <div style="display: flex; flex-direction: column; gap: 10px;">
                    ${nextEvent ? `
                    <button id="btn-next-stage" class="pixel-btn" style="
                        width: 100%; padding: 15px;
                        border: 3px solid #fff3b0; background: linear-gradient(180deg, #f4b942 0%, #c47335 100%);
                        color: #090d0b; font-size: 21px; font-weight: 700; cursor: pointer;
                    ">
                        🥾 ${tr(`DIREKT ZUR ETAPPE #${nextEvent.level}:`, `NEXT STAGE #${nextEvent.level}:`)} ${nextEvent.title.toUpperCase()} (${nextEvent.distanceKm} KM)
                    </button>` : ''}

                    <button id="btn-back-menu" class="pixel-btn" style="
                        width: 100%; padding: 15px;
                        border: 3px solid ${nextEvent ? '#8cb369' : '#fff3b0'};
                        background: ${nextEvent ? '#142219' : 'linear-gradient(180deg, #f4b942 0%, #c47335 100%)'};
                        color: ${nextEvent ? '#a3d977' : '#090d0b'}; font-size: 21px; font-weight: 700; cursor: pointer;
                    ">
                        🗺️ ${tr('ZUR WANDERKARTE & AUSRÜSTUNG', 'TO TRAIL MAP & GEAR')}
                    </button>
                </div>
            </div>
        </div>
    `;

    container.querySelector('#btn-next-stage')?.addEventListener('click', () => {
        if (nextEvent) callbacks.onNextStage(nextEvent);
    });
    container.querySelector('#btn-back-menu')?.addEventListener('click', callbacks.onBackToMenu);
}

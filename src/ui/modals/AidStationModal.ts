import type { Player } from '../../entities/Player';
import { tr } from '../../i18n/i18n';
import { formatHoursMinutes } from '../../utils/math';
import { bindModalKeys, renderModalKeyFooter } from './modalKeyboard';

export type AidStationChoice = 'EXPRESS' | 'BROTH' | 'MEDICAL';

export interface AidStationModalData {
    km: number;
    vpNum: number;
    targetDistanceKm?: number;
    maxTimeSeconds?: number;
    player: Player;
}

export function renderAidStationModal(
    container: HTMLElement,
    data: AidStationModalData,
    onSelect: (choice: AidStationChoice) => void
): () => void {
    const { km, vpNum, targetDistanceKm, maxTimeSeconds, player } = data;
    const currentCap = Math.round(player.maxStaminaCap);
    const needsMedical = player.hasBlister || currentCap < 72 || player.stamina < 40;
    const needsBroth = !needsMedical && (player.stamina < 80 || player.waterCharges < player.maxWaterCharges || player.snackCharges < player.maxSnackCharges);
    const defaultChoice: AidStationChoice = needsMedical ? 'MEDICAL' : (needsBroth ? 'BROTH' : 'EXPRESS');

    let closed = false;
    const finish = (choice: AidStationChoice) => {
        if (closed) return;
        closed = true;
        cleanupKeys();
        onSelect(choice);
    };

    const remKmText = targetDistanceKm !== undefined
        ? tr(`Rest: ${Math.max(0, targetDistanceKm - km).toFixed(1)} KM`, `Left: ${Math.max(0, targetDistanceKm - km).toFixed(1)} KM`)
        : tr('Freies Training', 'Free Training');

    const elapsedStr = formatHoursMinutes(player.elapsedSeconds);
    const timeRowHtml = maxTimeSeconds
        ? (() => {
            const limitStr = formatHoursMinutes(maxTimeSeconds);
            const remSecs = Math.max(0, maxTimeSeconds - player.elapsedSeconds);
            const remStr = formatHoursMinutes(remSecs);
            const bufferCol = remSecs < 2400 ? '#ff6b5b' : (remSecs < 4500 ? '#ffd166' : '#a3d977');
            return `
                <span>📏 ${remKmText}</span>
                <span>⏱️ ${tr('Marschzeit', 'Elapsed')}: <strong style="color:#ffffff;">${elapsedStr}</strong></span>
                <span>🏁 ${tr('Zeitlimit', 'Cutoff')}: <strong style="color:#ffd166;">${limitStr}</strong></span>
                <span style="color:${bufferCol};">⏳ ${tr('Noch', 'Left')}: <strong>${remStr}</strong></span>
            `;
        })()
        : `
            <span>📏 ${remKmText}</span>
            <span>⏱️ ${tr('Marschzeit', 'Elapsed')}: <strong style="color:#ffffff;">${elapsedStr}</strong></span>
        `;

    const recBadge = (choice: AidStationChoice) => choice === defaultChoice
        ? `<kbd class="trail-keycap">SPACE</kbd>`
        : '';

    container.innerHTML = `
        <div class="menu-backdrop">
            <div class="pixel-panel trail-dialog" style="border-color: #ffd166; max-width: 720px; width: 94%;">
                <div class="trail-header">
                    <div>
                        <div class="trail-kicker" style="color: #7cd1ff;">⛺ ${tr('VERPFLEGUNGSPOSTEN ERREICHT', 'AID STATION REACHED')}</div>
                        <div class="trail-title" style="color: #ffd166;">${tr('VP', 'AID')} ${vpNum} · ${km} KM</div>
                        <div class="trail-subtitle">${tr('Wähle deine Pause – längere Rast wird zur Marschzeit addiert:', 'Choose your stop — rest minutes are added to your elapsed time:')}</div>
                    </div>
                    <div class="trail-pill" style="border-color: #8cb369; color: #a3d977;">
                        ⚡ ${Math.round(player.stamina)}% / MAX ${currentCap}%
                    </div>
                </div>

                <div class="trail-well" style="margin-bottom: 14px; display: flex; flex-direction: column; gap: 7px; font-size: 14px; font-weight: 700; color: #cbd9de;">
                    <div style="display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: center;">
                        ${timeRowHtml}
                    </div>
                    <div style="border-top: 1px solid rgba(255,255,255,0.10); padding-top: 7px; display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: center; color: #b5c7be;">
                        <span>💧 ${tr('Wasser', 'Water')}: <strong style="color:#7cd1ff;">${player.waterCharges}/${player.maxWaterCharges}</strong></span>
                        <span>🍫 ${tr('Riegel', 'Snacks')}: <strong style="color:#ffd166;">${player.snackCharges}/${player.maxSnackCharges}</strong></span>
                        <span>🩹 ${tr('Pflaster', 'Plaster')}: <strong style="color:#ffffff;">${player.plasterCharges}/${player.maxPlasterCharges}</strong>${player.hasBlister ? `<strong style="color:#ff6b5b;"> ${tr('(BLASE!)', '(BLISTER!)')}</strong>` : ''}</span>
                        <span>🔋 ${tr('Akku', 'Battery')}: <strong style="color:#a3d977;">${Math.round(player.phoneBattery)}%</strong></span>
                    </div>
                </div>

                <div style="display: flex; flex-direction: column; gap: 10px;">
                    <button id="btn-express-vp" class="pixel-btn trail-choice-card ${defaultChoice === 'EXPRESS' ? 'trail-choice-card--recommended' : ''}" style="border-color: ${defaultChoice === 'EXPRESS' ? '#ffd166' : '#4da6ff'};">
                        <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 20px; font-weight: 700;">
                            <span><kbd class="trail-keycap-dark">1</kbd> ⚡ ${tr('EXPRESS-STOPP', 'EXPRESS STOP')} ${recBadge('EXPRESS')}</span>
                            <span style="color: #7cd1ff;">⏱️ 0 MIN.</span>
                        </div>
                        <div style="font-size: 16px; font-weight: 600; color: #cbd9de;">
                            ${tr('+12% Kraft  ·  +1 Wasser  ·  +15% Handy-Akku', '+12% Stamina  ·  +1 Water  ·  +15% Battery')}
                        </div>
                    </button>

                    <button id="btn-medium-vp" class="pixel-btn trail-choice-card ${defaultChoice === 'BROTH' ? 'trail-choice-card--recommended' : ''}" style="border-color: ${defaultChoice === 'BROTH' ? '#ffd166' : '#8cb369'};">
                        <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 20px; font-weight: 700;">
                            <span><kbd class="trail-keycap-dark">2</kbd> 🍲 ${tr('WARME BRÜHE', 'HOT BROTH BREAK')} ${recBadge('BROTH')}</span>
                            <span style="color: #a3d977;">⏱️ +20 MIN.</span>
                        </div>
                        <div style="font-size: 16px; font-weight: 600; color: #a3d977;">
                            ${tr('+35% Kraft  ·  Wasser & Riegel voll  ·  +50% Akku', '+35% Stamina  ·  Water & Snacks full  ·  +50% Battery')}
                        </div>
                    </button>

                    <button id="btn-long-vp" class="pixel-btn trail-choice-card ${defaultChoice === 'MEDICAL' ? 'trail-choice-card--recommended' : ''}" style="border-color: ${defaultChoice === 'MEDICAL' ? '#ffd166' : '#e09f3e'}; background: #211912;">
                        <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 20px; font-weight: 700;">
                            <span style="color: #ffd166;"><kbd class="trail-keycap-dark">3</kbd> 🩹 ${tr('SANITÄTS-RAST & MASSAGE', 'FIRST-AID REST & MASSAGE')} ${recBadge('MEDICAL')}</span>
                            <span style="color: #ff6b5b;">⏱️ +45 MIN.</span>
                        </div>
                        <div style="font-size: 16px; font-weight: 600; color: #ffe399;">
                            ${tr('Kraft voll  ·  +8% MAX-Cap  ·  Blasen geheilt, +1 Pflaster & 100% Akku', 'Full Stamina  ·  +8% MAX Cap  ·  Blisters healed, +1 Plaster & 100% Battery')}
                        </div>
                    </button>
                </div>

                ${renderModalKeyFooter(
                    tr('Empfohlene Rast', 'Recommended Stop'),
                    tr('Express weiter (0 Min.)', 'Express Continue (0m)'),
                    '<kbd class="trail-keycap-dark">1</kbd> <kbd class="trail-keycap-dark">2</kbd> <kbd class="trail-keycap-dark">3</kbd>'
                )}
            </div>
        </div>
    `;

    const cleanupKeys = bindModalKeys({
        onConfirm: () => finish(defaultChoice),
        onCancel: () => finish('EXPRESS'),
        onExtraKey: (e) => {
            if (e.key === '1') {
                e.preventDefault();
                e.stopImmediatePropagation();
                finish('EXPRESS');
            } else if (e.key === '2') {
                e.preventDefault();
                e.stopImmediatePropagation();
                finish('BROTH');
            } else if (e.key === '3') {
                e.preventDefault();
                e.stopImmediatePropagation();
                finish('MEDICAL');
            }
        }
    });

    container.querySelector('#btn-express-vp')?.addEventListener('click', () => finish('EXPRESS'));
    container.querySelector('#btn-medium-vp')?.addEventListener('click', () => finish('BROTH'));
    container.querySelector('#btn-long-vp')?.addEventListener('click', () => finish('MEDICAL'));

    return () => {
        closed = true;
        cleanupKeys();
    };
}

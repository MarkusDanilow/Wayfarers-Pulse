import { PIXEL_UI_FONT } from '../../config/gameConfig';
import type { Player } from '../../entities/Player';
import { tr } from '../../i18n/i18n';
import { formatHoursMinutes } from '../../utils/math';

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
): void {
    const { km, vpNum, targetDistanceKm, maxTimeSeconds, player } = data;
    const currentCap = Math.round(player.maxStaminaCap);

    const remKmText = targetDistanceKm !== undefined
        ? tr(`${Math.max(0, targetDistanceKm - km).toFixed(1)} KM bis Ziel`, `${Math.max(0, targetDistanceKm - km).toFixed(1)} KM to finish`)
        : tr('Freies Training', 'Free Training');

    const timeInfo = maxTimeSeconds
        ? tr(
            `Zeit: ${formatHoursMinutes(player.elapsedSeconds)} / Limit: ${formatHoursMinutes(maxTimeSeconds)}`,
            `Time: ${formatHoursMinutes(player.elapsedSeconds)} / Limit: ${formatHoursMinutes(maxTimeSeconds)}`
        )
        : tr(`Marschzeit: ${formatHoursMinutes(player.elapsedSeconds)}`, `Elapsed: ${formatHoursMinutes(player.elapsedSeconds)}`);

    container.innerHTML = `
        <div class="menu-backdrop" style="background: rgba(0,0,0,0.82);">
            <div class="pixel-panel" style="
                background: #090d0b;
                border: 4px solid #ffd166;
                max-width: 700px;
                width: 94%;
                padding: 26px 30px;
                font-family: ${PIXEL_UI_FONT};
                text-align: left;
            ">
                <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 12px;">
                    <div style="font-size: 32px; font-weight: 700; color: #ffd166;">
                        ⛺ ${tr('VP', 'AID STATION')} ${vpNum} (${km} KM)
                    </div>
                    <div class="pixel-panel" style="background: #16221c; border: 2px solid #8cb369; padding: 6px 14px; font-size: 17px; font-weight: 700; color: #a3d977;">
                        ${tr(`MAX-AUSDAUER: ${currentCap}% • KRAFT: ${Math.round(player.stamina)}%`, `MAX STAMINA: ${currentCap}% • STAMINA: ${Math.round(player.stamina)}%`)}
                    </div>
                </div>

                <div class="pixel-panel" style="
                    background: #121a16;
                    border: 2px solid rgba(255,255,255,0.18);
                    padding: 10px 14px;
                    margin-bottom: 16px;
                    display: flex;
                    justify-content: space-between;
                    flex-wrap: wrap;
                    gap: 8px;
                    font-size: 16px;
                    font-weight: 600;
                    color: #cbd9de;
                ">
                    <span>📏 ${remKmText} • ⏱️ ${timeInfo}</span>
                    <span>💧 ${player.waterCharges}/${player.maxWaterCharges} • 🍫 ${player.snackCharges}/${player.maxSnackCharges} • 🩹 ${player.plasterCharges}/${player.maxPlasterCharges}${player.hasBlister ? tr(' (BLASE!)', ' (BLISTER!)') : ''}</span>
                </div>

                <div style="display: flex; flex-direction: column; gap: 12px;">
                    <button id="btn-express-vp" class="pixel-btn" style="
                        width: 100%; padding: 16px 20px; cursor: pointer; text-align: left;
                        background: #141c18; border: 3px solid #7cd1ff; color: #ffffff;
                    ">
                        <div style="display: flex; justify-content: space-between; font-size: 22px; font-weight: 700; margin-bottom: 4px;">
                            <span>⚡ ${tr('EXPRESS-STOPP', 'EXPRESS STOP')}</span>
                            <span style="color: #7cd1ff;">⏱️ 0 MIN.</span>
                        </div>
                        <div style="font-size: 17px; font-weight: 600; color: #cbd9de;">
                            ${tr('+12% Kraft  •  +1 Wasser  •  +15% Akku', '+12% Stamina  •  +1 Water  •  +15% Battery')}
                        </div>
                    </button>

                    <button id="btn-medium-vp" class="pixel-btn" style="
                        width: 100%; padding: 16px 20px; cursor: pointer; text-align: left;
                        background: #16241b; border: 3px solid #8cb369; color: #ffffff;
                    ">
                        <div style="display: flex; justify-content: space-between; font-size: 22px; font-weight: 700; margin-bottom: 4px;">
                            <span>🍲 ${tr('WARME BRÜHE', 'HOT BROTH BREAK')}</span>
                            <span style="color: #a3d977;">⏱️ +20 MIN.</span>
                        </div>
                        <div style="font-size: 17px; font-weight: 600; color: #a3d977;">
                            ${tr('+35% Kraft  •  Wasser & Riegel voll  •  +50% Akku', '+35% Stamina  •  Water & Snacks full  •  +50% Battery')}
                        </div>
                    </button>

                    <button id="btn-long-vp" class="pixel-btn" style="
                        width: 100%; padding: 16px 20px; cursor: pointer; text-align: left;
                        background: #241911; border: 3px solid #ffd166; color: #ffffff;
                    ">
                        <div style="display: flex; justify-content: space-between; font-size: 22px; font-weight: 700; margin-bottom: 4px;">
                            <span style="color: #ffd166;">🩹 ${tr('SANITÄTS-RAST & MASSAGE', 'FIRST-AID REST & MASSAGE')}</span>
                            <span style="color: #ff6b5b;">⏱️ +45 MIN.</span>
                        </div>
                        <div style="font-size: 17px; font-weight: 600; color: #ffd166;">
                            ${tr('Kraft voll  •  +8% MAX-Cap  •  Blasen geheilt, +1 Pflaster & 100% Akku', 'Full Stamina  •  +8% MAX Cap  •  Blisters healed, +1 Plaster & 100% Battery')}
                        </div>
                    </button>
                </div>
            </div>
        </div>
    `;

    container.querySelector('#btn-express-vp')?.addEventListener('click', () => onSelect('EXPRESS'));
    container.querySelector('#btn-medium-vp')?.addEventListener('click', () => onSelect('BROTH'));
    container.querySelector('#btn-long-vp')?.addEventListener('click', () => onSelect('MEDICAL'));
}

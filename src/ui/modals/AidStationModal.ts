import { recommendAidStationChoice, type AidStationChoice } from '../../domain/aidStationAdvisor';
import type { Player } from '../../entities/Player';
import { tr } from '../../i18n/i18n';
import { formatHoursMinutes } from '../../utils/math';
import { bindModalKeys, renderModalKeyFooter } from './modalKeyboard';

export type { AidStationChoice };

export interface AidStationModalData {
    km: number;
    vpNum: number;
    targetDistanceKm?: number;
    maxTimeSeconds?: number;
    player: Player;
}

/**
 * Diegetic Aid Station (VP) camp-tent counter:
 * red-and-cream striped canopy above a warm wooden table with 3 side-by-side visual trays
 * (zero text walls, instant 1-second scan of time cost vs. recovery gain).
 */
export function renderAidStationModal(
    container: HTMLElement,
    data: AidStationModalData,
    onSelect: (choice: AidStationChoice) => void
): () => void {
    const { km, vpNum, targetDistanceKm, maxTimeSeconds, player } = data;
    const currentCap = Math.round(player.maxStaminaCap);
    const remainingKm = targetDistanceKm !== undefined ? Math.max(0, targetDistanceKm - km) : undefined;
    const remainingTimeSeconds = maxTimeSeconds !== undefined ? Math.max(0, maxTimeSeconds - player.elapsedSeconds) : undefined;
    const recommendation = recommendAidStationChoice({
        stamina: player.stamina,
        maxStaminaCap: player.maxStaminaCap,
        waterCharges: player.waterCharges,
        maxWaterCharges: player.maxWaterCharges,
        snackCharges: player.snackCharges,
        maxSnackCharges: player.maxSnackCharges,
        plasterCharges: player.plasterCharges,
        hasBlister: player.hasBlister,
        mentalSlumpMeters: player.mentalSlumpMeters ?? 0,
        phoneBattery: player.phoneBattery,
        remainingKm,
        remainingTimeSeconds,
        estimatedPaceKmH: typeof player.getPaceKmH === 'function' ? player.getPaceKmH() : 4.3
    });
    const defaultChoice: AidStationChoice = recommendation.choice;

    let closed = false;
    const finish = (choice: AidStationChoice) => {
        if (closed) return;
        closed = true;
        cleanupKeys();
        onSelect(choice);
    };

    const bufferPillHtml = remainingTimeSeconds !== undefined
        ? (() => {
            const col = remainingTimeSeconds < 2400 ? '#ff6b5b' : (remainingTimeSeconds < 4500 ? '#ffd166' : '#a3d977');
            return `<span class="trail-pill" style="border-color: ${col}; color: ${col}; background: rgba(16, 12, 8, 0.75); font-size: 13px; padding: 5px 10px;">⏳ ${tr('Puffer', 'Left')}: ${formatHoursMinutes(remainingTimeSeconds)}</span>`;
        })()
        : '';

    const recRibbon = (choice: AidStationChoice) => choice === defaultChoice
        ? `<div style="position: absolute; top: -12px; left: 50%; transform: translateX(-50%); background: #ffd166; color: #1a120a; border: 2px solid #2b1d12; padding: 2px 8px; font-size: 10.5px; font-weight: 700; white-space: nowrap; max-width: calc(100% - 8px); overflow: hidden; text-overflow: ellipsis; box-shadow: 2px 2px 0 #1a120a;">★ ${recommendation.reason} · SPACE</div>`
        : '';

    container.innerHTML = `
        <div class="menu-backdrop">
            <div class="vp-tent-wrap">
                <div class="vp-awning"></div>
                <div class="vp-counter">
                    <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; margin-bottom: 16px;">
                        <div style="display: flex; align-items: center; gap: 10px;">
                            <span style="font-size: 28px;">⛺</span>
                            <div>
                                <div style="font-size: 23px; font-weight: 700; color: #f6efe0; line-height: 1.1;">
                                    ${tr(`VERPFLEGUNGSPOSTEN ${vpNum}`, `AID STATION ${vpNum}`)} · KM ${Number.isInteger(km) ? km : km.toFixed(1)}
                                </div>
                                <div style="font-size: 13px; color: #d6c3a5; margin-top: 2px;">
                                    💧 ${player.waterCharges}/${player.maxWaterCharges} · 🍫 ${player.snackCharges}/${player.maxSnackCharges} · 🩹 ${player.plasterCharges}/${player.maxPlasterCharges} · 🔋 ${Math.round(player.phoneBattery)}%
                                </div>
                            </div>
                        </div>

                        <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                            <span class="trail-pill" style="border-color: #a3d977; color: #a3d977; background: rgba(16, 12, 8, 0.75); font-size: 13px; padding: 5px 10px;">
                                ⚡ ${Math.round(player.stamina)}% / ${currentCap}%
                            </span>
                            ${bufferPillHtml}
                            ${player.hasBlister ? `<span class="trail-pill" style="border-color: #ff6b5b; color: #ff6b5b; background: rgba(60, 14, 10, 0.85); font-size: 13px; padding: 5px 10px;">🩹 ${tr('BLASE!', 'BLISTER!')}</span>` : ''}
                        </div>
                    </div>

                    <div class="vp-trays-grid">
                        <button id="btn-express-vp" class="vp-tray vp-tray--express ${defaultChoice === 'EXPRESS' ? 'vp-tray--rec' : ''}">
                            ${recRibbon('EXPRESS')}
                            <div style="width: 100%; display: flex; justify-content: space-between; align-items: center;">
                                <kbd class="trail-keycap-dark">1</kbd>
                                <span style="background: #1a5478; color: #ffffff; padding: 2px 8px; border-radius: 3px; font-size: 12px; font-weight: 700;">⏱️ 0 MIN</span>
                            </div>
                            <div style="font-size: 36px; line-height: 1;">🥤</div>
                            <div style="font-size: 17px; font-weight: 700;">${tr('IM VORBEILAUFEN', 'GRAB & GO')}</div>
                            <div class="vp-pill-row">
                                <div class="vp-stat-chip">⚡ +12% ${tr('Kraft', 'Stamina')}</div>
                                <div class="vp-stat-chip">💧 +1 ${tr('Wasser', 'Water')}</div>
                                <div class="vp-stat-chip">🔋 +15% ${tr('Akku', 'Battery')}</div>
                            </div>
                        </button>

                        <button id="btn-medium-vp" class="vp-tray vp-tray--broth ${defaultChoice === 'BROTH' ? 'vp-tray--rec' : ''}">
                            ${recRibbon('BROTH')}
                            <div style="width: 100%; display: flex; justify-content: space-between; align-items: center;">
                                <kbd class="trail-keycap-dark">2</kbd>
                                <span style="background: #3d6b2e; color: #ffffff; padding: 2px 8px; border-radius: 3px; font-size: 12px; font-weight: 700;">⏱️ +20 MIN</span>
                            </div>
                            <div style="font-size: 36px; line-height: 1;">🍲</div>
                            <div style="font-size: 17px; font-weight: 700;">${tr('WARME BRÜHE', 'HOT BROTH')}</div>
                            <div class="vp-pill-row">
                                <div class="vp-stat-chip">⚡ +35% ${tr('Kraft', 'Stamina')}</div>
                                <div class="vp-stat-chip">💧🍫 ${tr('Vorräte voll', 'Refill all')}</div>
                                <div class="vp-stat-chip">🔋 +50% ${tr('Akku', 'Battery')}</div>
                            </div>
                        </button>

                        <button id="btn-long-vp" class="vp-tray vp-tray--medical ${defaultChoice === 'MEDICAL' ? 'vp-tray--rec' : ''}">
                            ${recRibbon('MEDICAL')}
                            <div style="width: 100%; display: flex; justify-content: space-between; align-items: center;">
                                <kbd class="trail-keycap-dark">3</kbd>
                                <span style="background: #a83328; color: #ffffff; padding: 2px 8px; border-radius: 3px; font-size: 12px; font-weight: 700;">⏱️ +45 MIN</span>
                            </div>
                            <div style="font-size: 36px; line-height: 1;">🩹</div>
                            <div style="font-size: 17px; font-weight: 700;">${tr('SANITÄTS-RAST', 'FIRST-AID REST')}</div>
                            <div class="vp-pill-row">
                                <div class="vp-stat-chip">⚡ ${tr('Voll', 'Full')} · +8% MAX</div>
                                <div class="vp-stat-chip">🩹 ${tr('Heilt Blase', 'Heals blister')} +1</div>
                                <div class="vp-stat-chip">🔋 100% & ${tr('Vorräte', 'Refill')}</div>
                            </div>
                        </button>
                    </div>

                    ${renderModalKeyFooter(
        defaultChoice === 'EXPRESS' ? tr('Express (0m)', 'Grab & Go (0m)') : tr('Tipp wählen', 'Take Pick'),
        defaultChoice === 'EXPRESS' ? null : tr('Sofort weiter (0m)', 'Grab & Go (0m)'),
        '<kbd class="trail-keycap-dark">1</kbd> <kbd class="trail-keycap-dark">2</kbd> <kbd class="trail-keycap-dark">3</kbd>'
    )}
                </div>
            </div>
        </div>
    `;

    const cleanupKeys = bindModalKeys({
        onConfirm: () => finish(defaultChoice),
        onCancel: defaultChoice === 'EXPRESS' ? undefined : () => finish('EXPRESS'),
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

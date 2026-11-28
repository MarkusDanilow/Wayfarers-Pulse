import { PIXEL_UI_FONT } from '../../config/gameConfig';
import type { PauseSnapshot } from '../../domain/types';
import { tr } from '../../i18n/i18n';

export interface PauseModalCallbacks {
    onResume: () => void;
    onAbortToMap: () => void;
}

export function renderPauseModal(
    container: HTMLElement,
    snapshot: PauseSnapshot,
    callbacks: PauseModalCallbacks
): void {
    const vpSectionHtml = snapshot.targetDistanceKm !== undefined
        ? (() => {
            const vpRows = snapshot.vpKmList.length > 0
                ? snapshot.vpKmList.map((vpKm, idx) => {
                    const passed = snapshot.walkedKm >= vpKm;
                    const rem = Math.max(0, vpKm - snapshot.walkedKm);
                    const isNext = !passed && (idx === 0 || snapshot.walkedKm >= snapshot.vpKmList[idx - 1]);
                    const statusText = passed
                        ? tr('✓ ERREICHT', '✓ PASSED')
                        : tr(`IN ${rem.toFixed(1)} KM`, `IN ${rem.toFixed(1)} KM`);
                    const rowColor = passed ? '#8cb369' : (isNext ? '#7cd1ff' : '#cbd9de');
                    return `
                        <div style="display: flex; justify-content: space-between; align-items: center; padding: 5px 8px; background: ${isNext ? 'rgba(124, 209, 255, 0.12)' : 'rgba(255,255,255,0.03)'}; border-left: 3px solid ${rowColor};">
                            <span style="color: ${rowColor}; font-weight: 700;">🏕️ ${tr(`VP ${idx + 1}`, `AID ${idx + 1}`)} · KM ${vpKm}</span>
                            <span style="color: ${rowColor}; font-weight: 700;">${statusText}</span>
                        </div>
                    `;
                }).join('')
                : `<div style="color: #9cb0c2; font-size: 14px;">${tr('Keine Zwischen-VPs auf dieser Kurz-Etappe.', 'No intermediate aid stations on this short stage.')}</div>`;

            const remFinish = Math.max(0, snapshot.targetDistanceKm - snapshot.walkedKm);
            return `
                <div class="pixel-panel" style="
                    background: #111815;
                    border: 2px solid #4a6b53;
                    padding: 12px 14px;
                    margin-bottom: 18px;
                    text-align: left;
                ">
                    <div style="font-size: 14px; font-weight: 700; color: #ffd166; margin-bottom: 8px; display: flex; justify-content: space-between;">
                        <span>🗺️ ${tr('VERPFLEGUNGSPOSTEN (VP-PLAN)', 'AID STATION SCHEDULE')}</span>
                        <span style="color: #a3d977;">${snapshot.walkedKm.toFixed(1)} / ${snapshot.targetDistanceKm} KM</span>
                    </div>
                    <div style="display: flex; flex-direction: column; gap: 6px; font-size: 15px;">
                        ${vpRows}
                        <div style="display: flex; justify-content: space-between; align-items: center; padding: 5px 8px; background: rgba(255, 209, 102, 0.08); border-left: 3px solid #ffd166;">
                            <span style="color: #ffd166; font-weight: 700;">🏁 ${tr('ZIEL', 'FINISH')} · KM ${snapshot.targetDistanceKm}</span>
                            <span style="color: #ffd166; font-weight: 700;">${tr(`IN ${remFinish.toFixed(1)} KM`, `IN ${remFinish.toFixed(1)} KM`)}</span>
                        </div>
                    </div>
                </div>
            `;
        })()
        : '';

    container.innerHTML = `
        <div class="menu-backdrop" style="background: rgba(0,0,0,0.82);">
            <div class="pixel-panel" style="
                background: #090d0b;
                border: 4px solid #8cb369;
                max-width: 540px;
                width: 92%;
                padding: 28px;
                font-family: ${PIXEL_UI_FONT};
                text-align: center;
            ">
                <div style="font-size: 32px; font-weight: 700; color: #ffffff; margin-bottom: 18px;">
                    ⏸️ PAUSE
                </div>
                ${vpSectionHtml}
                <button id="btn-resume" class="pixel-btn" style="
                    width: 100%; padding: 16px; margin-bottom: 14px;
                    border: 3px solid #fff3b0; background: linear-gradient(180deg, #f4b942 0%, #c47335 100%);
                    color: #090d0b; font-size: 21px; font-weight: 700; cursor: pointer;
                ">▶️ ${tr('WEITERWANDERN', 'RESUME HIKE')}</button>

                <button id="btn-abort" class="pixel-btn" style="
                    width: 100%; padding: 15px;
                    border: 3px solid #8cb369; background: #142219;
                    color: #a3d977; font-size: 18px; font-weight: 700; cursor: pointer;
                ">
                    🏕️ ${tr(`ZUR KARTE (+${snapshot.earnedNowTp} TP MITNEHMEN)`, `TO MAP (KEEP +${snapshot.earnedNowTp} TP)`)}
                </button>
            </div>
        </div>
    `;

    container.querySelector('#btn-resume')?.addEventListener('click', callbacks.onResume);
    container.querySelector('#btn-abort')?.addEventListener('click', callbacks.onAbortToMap);
}

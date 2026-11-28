import type { PauseSnapshot } from '../../domain/types';
import { tr } from '../../i18n/i18n';
import { bindModalKeys, renderModalKeyFooter } from './modalKeyboard';

export interface PauseModalCallbacks {
    onResume: () => void;
    onAbortToMap: () => void;
}

export function renderPauseModal(
    container: HTMLElement,
    snapshot: PauseSnapshot,
    callbacks: PauseModalCallbacks
): () => void {
    let closed = false;
    const finish = (action: 'RESUME' | 'ABORT') => {
        if (closed) return;
        closed = true;
        cleanupKeys();
        if (action === 'RESUME') callbacks.onResume();
        else callbacks.onAbortToMap();
    };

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
                        <div style="display: flex; justify-content: space-between; align-items: center; padding: 6px 10px; background: ${isNext ? 'rgba(124, 209, 255, 0.12)' : 'rgba(255,255,255,0.03)'}; border-left: 3px solid ${rowColor};">
                            <span style="color: ${rowColor}; font-weight: 700;">🏕️ ${tr(`VP ${idx + 1}`, `AID ${idx + 1}`)} · KM ${vpKm}</span>
                            <span style="color: ${rowColor}; font-weight: 700;">${statusText}</span>
                        </div>
                    `;
                }).join('')
                : `<div style="color: #9cb0c2; font-size: 14px;">${tr('Keine Zwischen-VPs auf dieser Kurz-Etappe.', 'No intermediate aid stations on this short stage.')}</div>`;

            const remFinish = Math.max(0, snapshot.targetDistanceKm - snapshot.walkedKm);
            return `
                <div class="trail-well" style="border-color: #4a6b53; margin-bottom: 14px;">
                    <div style="font-size: 13px; font-weight: 700; color: #ffd166; margin-bottom: 8px; display: flex; justify-content: space-between;">
                        <span>🗺️ ${tr('ETAPPEN-PLAN & VERPFLEGUNG', 'STAGE PLAN & AID STATIONS')}</span>
                        <span style="color: #a3d977;">${snapshot.walkedKm.toFixed(1)} / ${snapshot.targetDistanceKm} KM</span>
                    </div>
                    <div style="display: flex; flex-direction: column; gap: 5px; font-size: 15px;">
                        ${vpRows}
                        <div style="display: flex; justify-content: space-between; align-items: center; padding: 6px 10px; background: rgba(255, 209, 102, 0.08); border-left: 3px solid #ffd166;">
                            <span style="color: #ffd166; font-weight: 700;">🏁 ${tr('ZIEL', 'FINISH')} · KM ${snapshot.targetDistanceKm}</span>
                            <span style="color: #ffd166; font-weight: 700;">${tr(`IN ${remFinish.toFixed(1)} KM`, `IN ${remFinish.toFixed(1)} KM`)}</span>
                        </div>
                    </div>
                </div>
            `;
        })()
        : '';

    container.innerHTML = `
        <div class="menu-backdrop">
            <div class="pixel-panel trail-dialog" style="max-width: 560px; width: 94%;">
                <div class="trail-header" style="align-items: center;">
                    <div>
                        <div class="trail-kicker">🥾 WAYFARER’S PULSE</div>
                        <div class="trail-title">⏸️ ${tr('PAUSE', 'PAUSED')}</div>
                    </div>
                    <span class="trail-pill" style="border-color: #ffd166; color: #ffd166;">
                        🏅 +${snapshot.earnedNowTp} TP
                    </span>
                </div>

                ${vpSectionHtml}

                <div class="trail-well" style="margin-bottom: 16px; font-size: 13px; color: #b5c7be; display: flex; flex-wrap: wrap; gap: 8px 14px; justify-content: center;">
                    <span><kbd class="trail-keycap-dark">↑/↓</kbd> ${tr('Tempo', 'Effort')}</span>
                    <span><kbd class="trail-keycap-dark">1–4</kbd> ${tr('Vorräte', 'Gear')}</span>
                    <span><kbd class="trail-keycap-dark">H</kbd> ${tr('Handy', 'Phone')}</span>
                    <span><kbd class="trail-keycap-dark">F</kbd> ${tr('Foto', 'Photo')}</span>
                    <span><kbd class="trail-keycap-dark">I</kbd> ${tr('Hilfe', 'Guide')}</span>
                </div>

                <div style="display: flex; flex-direction: column; gap: 10px;">
                    <button id="btn-resume" class="pixel-btn trail-primary-btn">
                        <span>▶️ ${tr('WEITERWANDERN', 'RESUME HIKE')}</span>
                        <kbd class="trail-keycap-dark">SPACE</kbd>
                    </button>

                    <button id="btn-abort" class="pixel-btn trail-secondary-btn">
                        🏕️ ${tr(`ZUR KARTE (+${snapshot.earnedNowTp} TP MITNEHMEN)`, `TO MAP (KEEP +${snapshot.earnedNowTp} TP)`)}
                    </button>
                </div>

                ${renderModalKeyFooter(tr('Weiterwandern', 'Resume'), tr('Schließen', 'Close'))}
            </div>
        </div>
    `;

    const cleanupKeys = bindModalKeys({
        onConfirm: () => finish('RESUME'),
        onCancel: () => finish('RESUME')
    });

    container.querySelector('#btn-resume')?.addEventListener('click', () => finish('RESUME'));
    container.querySelector('#btn-abort')?.addEventListener('click', () => finish('ABORT'));

    return () => {
        closed = true;
        cleanupKeys();
    };
}

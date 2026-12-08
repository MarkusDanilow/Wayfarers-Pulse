import type { PauseSnapshot } from '../../domain/types';
import { tr } from '../../i18n/i18n';
import { bindModalKeys } from './modalKeyboard';

export interface PauseModalCallbacks {
    onResume: () => void;
    onAbortToMap: () => void;
}

/**
 * Diegetic Folded Parchment Trail Pass ("Wanderpass & Marschpause"):
 * visual horizontal waypoint track (Start -> VP pins -> Finish) instead of cluttered text rows.
 */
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

    const routeMapHtml = snapshot.targetDistanceKm !== undefined
        ? (() => {
            const total = Math.max(1, snapshot.targetDistanceKm);
            const pct = Math.max(0, Math.min(100, (snapshot.walkedKm / total) * 100));
            const vpPins = snapshot.vpKmList.map((vpKm, idx) => {
                const pos = Math.max(8, Math.min(92, (vpKm / total) * 100));
                const passed = snapshot.walkedKm >= vpKm;
                return `
                    <div style="position: absolute; left: ${pos}%; top: 50%; transform: translate(-50%, -50%); text-align: center;">
                        <div style="width: 12px; height: 12px; background: ${passed ? '#3a7a42' : '#2b7ea3'}; border: 2px solid #241b13; margin: 0 auto;"></div>
                        <div style="position: absolute; left: 50%; top: 15px; transform: translateX(-50%); font-size: 10px; font-weight: 700; color: ${passed ? '#3a7a42' : '#1b5570'}; white-space: nowrap;">VP${idx + 1} (${vpKm}km)</div>
                    </div>
                `;
            }).join('');

            return `
                <div class="paper-sheet--inset" style="margin-bottom: 14px; padding: 12px 14px 26px 14px;">
                    <div style="display: flex; justify-content: space-between; font-size: 12px; font-weight: 700; color: #5c4934; margin-bottom: 14px;">
                        <span>🗺️ ${tr('ETAPPEN-FORTSCHRITT', 'STAGE PROGRESS')}</span>
                        <span style="color: #241b13;">${snapshot.walkedKm.toFixed(1)} / ${total} KM</span>
                    </div>
                    <div style="position: relative; height: 8px; background: #d6c59e; border: 2px solid #5c4329;">
                        <div style="width: ${pct}%; height: 100%; background: #3f7d41;"></div>
                        ${vpPins}
                        <div style="position: absolute; left: ${pct}%; top: 50%; transform: translate(-50%, -50%); width: 14px; height: 14px; background: #ffd166; border: 2px solid #241b13;"></div>
                        <div style="position: absolute; right: -4px; top: 50%; transform: translateY(-50%); font-size: 14px;">🏁</div>
                    </div>
                </div>
            `;
        })()
        : '';

    container.innerHTML = `
        <div class="menu-backdrop">
            <div class="paper-sheet" style="max-width: 520px; width: 94%; padding: 20px 22px;">
                <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 14px; padding-bottom: 10px; border-bottom: 2px dashed #c4b087;">
                    <div>
                        <div class="paper-kicker">🏔️ RUSH &amp; REST</div>
                        <div class="paper-title">⏸️ ${tr('VERSCHNAUFPAUSE', 'TRAIL BREAK')}</div>
                    </div>
                    <span class="paper-stamp" style="background: #fff1b8; border-color: #9e6b14;">
                        🏅 +${snapshot.earnedNowTp} TP
                    </span>
                </div>

                ${routeMapHtml}

                <div class="paper-sheet--inset" style="margin-bottom: 14px; display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 12px; font-size: 12px; font-weight: 700; color: #3d2e1e;">
                    <span><kbd class="trail-keycap-dark">↑/↓</kbd> ${tr('Tempo', 'Pace')}</span>
                    <span><kbd class="trail-keycap-dark">1–4</kbd> ${tr('Vorräte', 'Gear')}</span>
                    <span><kbd class="trail-keycap-dark">H</kbd> ${tr('Handy', 'Phone')}</span>
                    <span><kbd class="trail-keycap-dark">F</kbd> ${tr('Foto', 'Photo')}</span>
                    <span><kbd class="trail-keycap-dark">M</kbd> ${tr('Musik', 'Music')}</span>
                    <span><kbd class="trail-keycap-dark">N</kbd> ${tr('Song', 'Next')}</span>
                    <span><kbd class="trail-keycap-dark">I</kbd> ${tr('Tipp', 'Tip')}</span>
                </div>

                <div style="display: flex; flex-direction: column; gap: 9px;">
                    <button id="btn-resume" class="pixel-btn trail-primary-btn" style="padding: 13px 16px; font-size: 18px;">
                        <span>▶️ ${tr('WEITERWANDERN', 'RESUME HIKE')}</span>
                        <kbd class="trail-keycap-dark">SPACE</kbd>
                    </button>

                    <button id="btn-abort" class="pixel-btn" style="
                        width: 100%; padding: 11px 14px; cursor: pointer;
                        background: #3d2819; border: 3px solid #1f130a; color: #f6efe0;
                        font-size: 14px; font-weight: 700;
                    ">🗺️ ${tr(`ZUR KARTE (+${snapshot.earnedNowTp} TP MITNEHMEN)`, `TO MAP (KEEP +${snapshot.earnedNowTp} TP)`)}</button>
                </div>

                <div style="margin-top: 10px; text-align: center; font-size: 12px; font-weight: 700; color: #5c4934;">
                    <kbd class="trail-keycap">SPACE</kbd> ${tr('Weiter', 'Resume')} · <kbd class="trail-keycap">ESC</kbd> ${tr('Schließen', 'Close')}
                </div>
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

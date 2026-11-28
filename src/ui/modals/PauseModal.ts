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
    container.innerHTML = `
        <div class="menu-backdrop" style="background: rgba(0,0,0,0.82);">
            <div class="pixel-panel" style="
                background: #090d0b;
                border: 4px solid #8cb369;
                max-width: 520px;
                width: 92%;
                padding: 30px;
                font-family: ${PIXEL_UI_FONT};
                text-align: center;
            ">
                <div style="font-size: 32px; font-weight: 700; color: #ffffff; margin-bottom: 22px;">
                    ⏸️ PAUSE
                </div>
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

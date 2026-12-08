import type { CoachTip } from '../../domain/types';
import { tr } from '../../i18n/i18n';
import { bindModalKeys } from './modalKeyboard';

export interface CoachModalCallbacks {
    onClose: () => void;
    onResetTips?: () => void;
}

/**
 * Diegetic Pocket Field-Guide Note Card ("Wanderführer-Notiz"):
 * crisp cream parchment card pinned at the top — quick to read, warm, and distinct from the dark game world.
 */
export function renderCoachModal(
    container: HTMLElement,
    tip: CoachTip,
    showResetOption: boolean,
    callbacks: CoachModalCallbacks
): () => void {
    let closed = false;
    const finish = (resetFirst = false) => {
        if (closed) return;
        closed = true;
        cleanupKeys();
        if (resetFirst) callbacks.onResetTips?.();
        callbacks.onClose();
    };

    container.innerHTML = `
        <div class="menu-backdrop" style="z-index: 40;">
            <div class="paper-sheet" style="max-width: 560px; width: 94%; padding: 20px 24px;">
                <div style="display: flex; align-items: center; gap: 14px; margin-bottom: 12px; padding-bottom: 10px; border-bottom: 2px dashed #c4b087;">
                    <div style="
                        width: 54px; height: 54px; flex-shrink: 0;
                        background: #2b4d32; border: 3px solid #1b3020; border-radius: 4px;
                        display: flex; align-items: center; justify-content: center; font-size: 30px;
                    ">${tip.icon}</div>
                    <div>
                        <div class="paper-kicker">🧭 ${tr('WANDERFÜHRER-TIPP', 'TRAIL GUIDE NOTE')}</div>
                        <div class="paper-title" style="font-size: 21px;">${tip.title}</div>
                    </div>
                </div>

                <div style="display: flex; flex-direction: column; gap: 8px; margin-bottom: 14px; font-size: 16px; font-weight: 600; color: #2b2117; line-height: 1.4;">
                    <div>• ${tip.bullet1}</div>
                    <div>• ${tip.bullet2}</div>
                </div>

                <div style="
                    background: #24472c;
                    border: 3px solid #162e1b;
                    border-radius: 4px;
                    padding: 11px 14px;
                    margin-bottom: 14px;
                    font-size: 16px;
                    font-weight: 700;
                    color: #fff3b0;
                    text-align: center;
                ">
                    👉 ${tip.actionRule}
                </div>

                <button id="btn-close-coach" class="pixel-btn trail-primary-btn" style="padding: 13px 16px; font-size: 18px;">
                    <span>👍 ${tr('VERSTANDEN – WEITER', 'GOT IT – CONTINUE')}</span>
                    <kbd class="trail-keycap-dark">SPACE</kbd>
                </button>

                ${showResetOption ? `
                    <button id="btn-reset-coach" class="pixel-btn" style="
                        width: 100%; margin-top: 8px; padding: 8px 12px; cursor: pointer;
                        background: #e3d5b3; border: 2px solid #8c734f; color: #3d2e1e;
                        font-size: 13px; font-weight: 700;
                    ">🔄 ${tr('Alle Tipps zurücksetzen', 'Reset all tips')}</button>
                ` : ''}

                <div style="margin-top: 10px; text-align: center; font-size: 12px; font-weight: 700; color: #5c4934;">
                    <kbd class="trail-keycap">SPACE</kbd> ${tr('Weiter', 'Continue')} · <kbd class="trail-keycap">ESC</kbd> ${tr('Schließen', 'Close')}
                </div>
            </div>
        </div>
    `;

    const cleanupKeys = bindModalKeys({
        onConfirm: () => finish(false),
        onCancel: () => finish(false)
    });

    container.querySelector('#btn-close-coach')?.addEventListener('click', () => finish(false));
    container.querySelector('#btn-reset-coach')?.addEventListener('click', () => finish(true));

    return () => {
        closed = true;
        cleanupKeys();
    };
}

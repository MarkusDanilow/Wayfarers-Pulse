import type { CoachTip } from '../../domain/types';
import { tr } from '../../i18n/i18n';
import { bindModalKeys, renderModalKeyFooter } from './modalKeyboard';

export interface CoachModalCallbacks {
    onClose: () => void;
    onResetTips?: () => void;
}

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
            <div class="pixel-panel trail-dialog" style="border-color: ${tip.borderCol}; max-width: 660px; width: 94%;">
                <div class="trail-header" style="align-items: center;">
                    <div style="display: flex; align-items: center; gap: 16px;">
                        <div class="pixel-panel" style="
                            font-size: 38px;
                            background: #14201a;
                            border: 3px solid ${tip.borderCol};
                            width: 68px;
                            height: 68px;
                            display: flex;
                            align-items: center;
                            justify-content: center;
                            flex-shrink: 0;
                        ">${tip.icon}</div>
                        <div>
                            <div class="trail-kicker" style="color: ${tip.borderCol};">
                                🧭 ${tr('WANDER-COACH', 'TRAIL COACH')}
                            </div>
                            <div class="trail-title" style="font-size: 26px;">${tip.title}</div>
                        </div>
                    </div>
                </div>

                <div class="trail-well" style="margin-bottom: 14px; display: flex; flex-direction: column; gap: 10px;">
                    <div style="font-size: 19px; font-weight: 600; color: #ffffff; line-height: 1.38;">
                        • ${tip.bullet1}
                    </div>
                    <div style="font-size: 19px; font-weight: 600; color: #a3d977; line-height: 1.38;">
                        • ${tip.bullet2}
                    </div>
                </div>

                <div class="pixel-panel" style="
                    background: rgba(255, 209, 102, 0.12);
                    border: 3px solid #ffd166;
                    padding: 14px 18px;
                    margin-bottom: 18px;
                    font-size: 20px;
                    font-weight: 700;
                    color: #ffd166;
                    text-align: center;
                    line-height: 1.3;
                ">
                    👉 ${tip.actionRule}
                </div>

                <button id="btn-close-coach" class="pixel-btn trail-primary-btn">
                    <span>👍 ${tr('VERSTANDEN – WEITER', 'GOT IT – CONTINUE')}</span>
                    <kbd class="trail-keycap-dark">SPACE</kbd>
                </button>

                ${showResetOption ? `
                    <button id="btn-reset-coach" class="pixel-btn trail-secondary-btn" style="margin-top: 10px; font-size: 15px; padding: 10px 14px;">
                        🔄 ${tr('Alle Coach-Tipps zurücksetzen', 'Reset all coach tips')}
                    </button>
                ` : ''}

                ${renderModalKeyFooter(tr('Weiter', 'Continue'), tr('Schließen', 'Close'))}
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

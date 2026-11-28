import { PIXEL_UI_FONT } from '../../config/gameConfig';
import type { CoachTip } from '../../domain/types';
import { tr } from '../../i18n/i18n';

export interface CoachModalCallbacks {
    onClose: () => void;
    onResetTips?: () => void;
}

export function renderCoachModal(
    container: HTMLElement,
    tip: CoachTip,
    showResetOption: boolean,
    callbacks: CoachModalCallbacks
): void {
    container.innerHTML = `
        <div class="menu-backdrop" style="z-index: 40; background: rgba(0, 0, 0, 0.78);">
            <div class="pixel-panel" style="
                background: #090d0b;
                border: 4px solid ${tip.borderCol};
                max-width: 680px;
                width: 94%;
                padding: 30px 34px;
                text-align: left;
                font-family: ${PIXEL_UI_FONT};
            ">
                <div style="display: flex; align-items: center; gap: 20px; margin-bottom: 22px;">
                    <div class="pixel-panel" style="
                        font-size: 44px;
                        background: #141c18;
                        border: 3px solid ${tip.borderCol};
                        width: 76px;
                        height: 76px;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        flex-shrink: 0;
                    ">${tip.icon}</div>
                    <div>
                        <div style="font-size: 16px; font-weight: 700; color: ${tip.borderCol}; letter-spacing: 1.5px; text-transform: uppercase;">
                            🧭 ${tr('WANDER-COACH', 'TRAIL COACH')}
                        </div>
                        <div style="font-size: 30px; font-weight: 700; color: #ffffff; line-height: 1.15; margin-top: 4px;">
                            ${tip.title}
                        </div>
                    </div>
                </div>

                <div class="pixel-panel" style="
                    background: #121a16;
                    border: 2px solid rgba(255,255,255,0.2);
                    padding: 18px 22px;
                    margin-bottom: 18px;
                    display: flex;
                    flex-direction: column;
                    gap: 12px;
                ">
                    <div style="font-size: 21px; font-weight: 600; color: #ffffff; line-height: 1.35;">
                        • ${tip.bullet1}
                    </div>
                    <div style="font-size: 21px; font-weight: 600; color: #a3d977; line-height: 1.35;">
                        • ${tip.bullet2}
                    </div>
                </div>

                <div class="pixel-panel" style="
                    background: rgba(255, 209, 102, 0.14);
                    border: 3px solid #ffd166;
                    padding: 16px 20px;
                    margin-bottom: 22px;
                    font-size: 22px;
                    font-weight: 700;
                    color: #ffd166;
                    text-align: center;
                    line-height: 1.3;
                ">
                    👉 ${tip.actionRule}
                </div>

                <button id="btn-close-coach" class="pixel-btn" style="
                    width: 100%;
                    padding: 16px;
                    border: 3px solid #fff3b0;
                    background: linear-gradient(180deg, #f4b942 0%, #c47335 100%);
                    color: #090d0b;
                    font-size: 22px;
                    font-weight: 700;
                    cursor: pointer;
                ">
                    👍 ${tr('VERSTANDEN – WEITER [LEERTASTE]', 'GOT IT – CONTINUE [SPACE]')}
                </button>

                ${showResetOption ? `
                    <button id="btn-reset-coach" class="pixel-btn" style="
                        margin-top: 14px;
                        width: 100%;
                        padding: 12px;
                        border: 2px solid #4a6b53;
                        background: #121a16;
                        color: #a3d977;
                        font-size: 16px;
                        font-weight: 700;
                        cursor: pointer;
                    ">
                        🔄 ${tr('Alle Coach-Tipps noch einmal von vorn aktivieren', 'Re-enable all coach tips from the start')}
                    </button>
                ` : ''}
            </div>
        </div>
    `;

    container.querySelector('#btn-close-coach')?.addEventListener('click', callbacks.onClose);
    container.querySelector('#btn-reset-coach')?.addEventListener('click', () => {
        callbacks.onResetTips?.();
        callbacks.onClose();
    });
}

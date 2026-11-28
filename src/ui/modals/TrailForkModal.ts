import { PIXEL_UI_FONT } from '../../config/gameConfig';
import { tr } from '../../i18n/i18n';

export type TrailForkChoice = 'RIDGE' | 'VALLEY';

export function renderTrailForkModal(
    container: HTMLElement,
    km: number,
    onSelect: (choice: TrailForkChoice) => void
): void {
    container.innerHTML = `
        <div class="menu-backdrop" style="background: rgba(0,0,0,0.82);">
            <div class="pixel-panel" style="
                background: #090d0b;
                border: 4px solid #8cb369;
                max-width: 660px;
                width: 94%;
                padding: 28px 32px;
                font-family: ${PIXEL_UI_FONT};
                text-align: left;
            ">
                <div style="font-size: 30px; font-weight: 700; color: #ffffff; margin-bottom: 6px;">
                    🔀 ${tr(`WEGGABELUNG (${km} KM)`, `TRAIL FORK (${km} KM)`)}
                </div>
                <div style="font-size: 19px; font-weight: 600; color: #a3d977; margin-bottom: 20px;">
                    ${tr('Wähle deine Route für die nächsten 2,5 KM:', 'Choose your route for the next 2.5 KM:')}
                </div>

                <div style="display: flex; flex-direction: column; gap: 14px;">
                    <button id="btn-fork-ridge" class="pixel-btn" style="
                        width: 100%; padding: 18px 20px; cursor: pointer; text-align: left;
                        background: #241911; border: 3px solid #ffd166; color: #ffffff;
                    ">
                        <div style="font-size: 22px; font-weight: 700; color: #ffd166; margin-bottom: 4px;">
                            ⛰️ ${tr('FELSGRAT-ABKÜRZUNG (STEIL!)', 'ROCKY RIDGE SHORTCUT (STEEP!)')}
                        </div>
                        <div style="font-size: 17px; font-weight: 600; color: #ffffff;">
                            ${tr('+0,8 KM geschenkt & +120 HM  •  Kostet mehr Kraft am Berg', '+0.8 KM shortcut & +120 M gain  •  Costs extra uphill stamina')}
                        </div>
                    </button>

                    <button id="btn-fork-valley" class="pixel-btn" style="
                        width: 100%; padding: 18px 20px; cursor: pointer; text-align: left;
                        background: #142219; border: 3px solid #8cb369; color: #ffffff;
                    ">
                        <div style="font-size: 22px; font-weight: 700; color: #a3d977; margin-bottom: 4px;">
                            🌲 ${tr('FLACHER UFERWEG (ERHOLSAM)', 'FLAT RIVERSIDE PATH (EASY)')}
                        </div>
                        <div style="font-size: 17px; font-weight: 600; color: #ffffff;">
                            ${tr('+10% Kraft & +1 Wasser sofort  •  2,5 KM flaches Gelände', '+10% Stamina & +1 Water now  •  2.5 KM gentle terrain')}
                        </div>
                    </button>
                </div>
            </div>
        </div>
    `;

    container.querySelector('#btn-fork-ridge')?.addEventListener('click', () => onSelect('RIDGE'));
    container.querySelector('#btn-fork-valley')?.addEventListener('click', () => onSelect('VALLEY'));
}

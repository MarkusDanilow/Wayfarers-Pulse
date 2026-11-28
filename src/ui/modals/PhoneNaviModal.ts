import { PIXEL_UI_FONT } from '../../config/gameConfig';
import { tr } from '../../i18n/i18n';

export type NavDirection = 'LEFT' | 'RIGHT';

export function renderPhoneNaviModal(
    container: HTMLElement,
    batteryPercent: number,
    trueDirection: NavDirection,
    onChoose: (dir: NavDirection) => void
): () => void {
    const isLeft = trueDirection === 'LEFT';
    const abort = new AbortController();

    container.innerHTML = `
        <div class="menu-backdrop" style="background: rgba(0,0,0,0.80);">
            <div class="pixel-panel" style="
                background: #10171b;
                border: 4px solid #7cd1ff;
                max-width: 420px;
                width: 92%;
                padding: 22px 24px;
                font-family: ${PIXEL_UI_FONT};
                text-align: center;
            ">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; font-size: 14px; font-weight: 700; color: #7cd1ff;">
                    <span>📱 TRAIL-NAVI GPX</span>
                    <span>🔋 ${Math.round(batteryPercent)}%</span>
                </div>
                <div style="font-size: 24px; font-weight: 700; color: #ffffff; margin-bottom: 6px;">
                    ${tr('UNKLARE ABZWEIGUNG!', 'UNCLEAR JUNCTION!')}
                </div>
                <div style="font-size: 15px; font-weight: 600; color: #a3d977; margin-bottom: 14px;">
                    ${tr('Folge der grünen GPX-Linie (-3% Akku):', 'Follow the green GPX track (-3% battery):')}
                </div>

                <div class="pixel-panel" style="
                    background: #0a1410;
                    border: 3px solid #3d5943;
                    padding: 16px;
                    margin-bottom: 16px;
                    display: flex;
                    justify-content: space-around;
                    align-items: center;
                    font-size: 20px;
                    font-weight: 700;
                ">
                    <div style="color: ${isLeft ? '#a3d977' : '#ff6b5b'};">
                        ${isLeft ? tr('⬅️ GPX-ROUTE', '⬅️ GPX TRACK') : tr('⬅️ IRRWEG', '⬅️ WRONG WAY')}
                    </div>
                    <div style="width: 14px; height: 14px; background: #7cd1ff; border: 2px solid #ffffff;"></div>
                    <div style="color: ${!isLeft ? '#a3d977' : '#ff6b5b'};">
                        ${!isLeft ? tr('GPX-ROUTE ➡️', 'GPX TRACK ➡️') : tr('IRRWEG ➡️', 'WRONG WAY ➡️')}
                    </div>
                </div>

                <div style="display: flex; gap: 12px;">
                    <button id="btn-nav-left" class="pixel-btn" style="
                        flex: 1; padding: 14px; cursor: pointer;
                        background: ${isLeft ? '#182b1e' : '#241616'};
                        border: 3px solid ${isLeft ? '#a3d977' : '#6b4c30'};
                        color: #ffffff; font-size: 19px; font-weight: 700;
                    ">⬅️ ${tr('LINKS', 'LEFT')} [1]</button>
                    <button id="btn-nav-right" class="pixel-btn" style="
                        flex: 1; padding: 14px; cursor: pointer;
                        background: ${!isLeft ? '#182b1e' : '#241616'};
                        border: 3px solid ${!isLeft ? '#a3d977' : '#6b4c30'};
                        color: #ffffff; font-size: 19px; font-weight: 700;
                    ">${tr('RECHTS', 'RIGHT')} [2] ➡️</button>
                </div>
            </div>
        </div>
    `;

    const finish = (dir: NavDirection) => {
        abort.abort();
        onChoose(dir);
    };

    window.addEventListener('keydown', (ev) => {
        if (ev.key === '1' || ev.key === 'ArrowLeft') {
            ev.preventDefault();
            finish('LEFT');
        } else if (ev.key === '2' || ev.key === 'ArrowRight') {
            ev.preventDefault();
            finish('RIGHT');
        }
    }, { signal: abort.signal });

    container.querySelector('#btn-nav-left')?.addEventListener('click', () => finish('LEFT'), { signal: abort.signal });
    container.querySelector('#btn-nav-right')?.addEventListener('click', () => finish('RIGHT'), { signal: abort.signal });

    return () => abort.abort();
}

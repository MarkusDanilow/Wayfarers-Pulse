import { tr } from '../../i18n/i18n';
import { bindModalKeys, renderModalKeyFooter } from './modalKeyboard';

export type NavDirection = 'LEFT' | 'RIGHT';

export function renderPhoneNaviModal(
    container: HTMLElement,
    batteryPercent: number,
    trueDirection: NavDirection,
    onChoose: (dir: NavDirection) => void,
    onCancel?: () => void
): () => void {
    const isLeft = trueDirection === 'LEFT';
    let closed = false;

    const finish = (dir: NavDirection) => {
        if (closed) return;
        closed = true;
        cleanupKeys();
        onChoose(dir);
    };

    const cancel = () => {
        if (closed) return;
        closed = true;
        cleanupKeys();
        if (onCancel) onCancel();
        else onChoose(trueDirection);
    };

    container.innerHTML = `
        <div class="menu-backdrop">
            <div class="pixel-panel trail-dialog" style="border-color: #7cd1ff; max-width: 460px; width: 92%; text-align: center;">
                <div class="trail-header" style="align-items: center; text-align: left;">
                    <div>
                        <div class="trail-kicker" style="color: #7cd1ff;">📱 TRAIL-NAVI GPX</div>
                        <div class="trail-title" style="font-size: 24px;">${tr('ABZWEIGUNG PRÜFEN', 'CHECK JUNCTION')}</div>
                    </div>
                    <span class="trail-pill" style="border-color: #7cd1ff; color: #7cd1ff;">🔋 ${Math.round(batteryPercent)}%</span>
                </div>

                <div style="font-size: 16px; font-weight: 600; color: #a3d977; margin-bottom: 12px;">
                    ${tr('Folge der grünen GPX-Linie (-3% Akku, +10 TP):', 'Follow the green GPX line (-3% battery, +10 TP):')}
                </div>

                <div class="trail-well" style="
                    background: #0a1410;
                    border: 3px solid #3d5943;
                    padding: 18px 14px;
                    margin-bottom: 16px;
                    display: flex;
                    justify-content: space-around;
                    align-items: center;
                    font-size: 19px;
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
                        flex: 1; padding: 14px 10px; cursor: pointer;
                        background: ${isLeft ? '#182b1e' : '#241616'};
                        border: 3px solid ${isLeft ? '#a3d977' : '#6b4c30'};
                        color: #ffffff; font-size: 18px; font-weight: 700;
                    "><kbd class="trail-keycap-dark">1</kbd> ⬅️ ${tr('LINKS', 'LEFT')}</button>
                    <button id="btn-nav-right" class="pixel-btn" style="
                        flex: 1; padding: 14px 10px; cursor: pointer;
                        background: ${!isLeft ? '#182b1e' : '#241616'};
                        border: 3px solid ${!isLeft ? '#a3d977' : '#6b4c30'};
                        color: #ffffff; font-size: 18px; font-weight: 700;
                    ">${tr('RECHTS', 'RIGHT')} ➡️ <kbd class="trail-keycap-dark">2</kbd></button>
                </div>

                ${renderModalKeyFooter(
                    tr('GPX folgen', 'Follow GPX'),
                    tr('Wegstecken', 'Put Away'),
                    '<kbd class="trail-keycap-dark">←</kbd> / <kbd class="trail-keycap-dark">→</kbd>'
                )}
            </div>
        </div>
    `;

    const cleanupKeys = bindModalKeys({
        onConfirm: () => finish(trueDirection),
        onCancel: cancel,
        onExtraKey: (ev) => {
            if (ev.key === '1' || ev.key === 'ArrowLeft') {
                ev.preventDefault();
                ev.stopImmediatePropagation();
                finish('LEFT');
            } else if (ev.key === '2' || ev.key === 'ArrowRight') {
                ev.preventDefault();
                ev.stopImmediatePropagation();
                finish('RIGHT');
            }
        }
    });

    container.querySelector('#btn-nav-left')?.addEventListener('click', () => finish('LEFT'));
    container.querySelector('#btn-nav-right')?.addEventListener('click', () => finish('RIGHT'));

    return () => {
        closed = true;
        cleanupKeys();
    };
}

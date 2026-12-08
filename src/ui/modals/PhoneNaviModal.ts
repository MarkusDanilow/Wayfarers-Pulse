import { tr } from '../../i18n/i18n';
import { bindModalKeys, renderModalKeyFooter } from './modalKeyboard';

export type NavDirection = 'LEFT' | 'RIGHT';

/**
 * Diegetic Handheld Rugged Outdoor Smartphone with a live topographic Y-junction GPX map:
 * looks and feels like pulling your real GPS phone out of your pocket at an unmarked crossroads!
 */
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

    const leftCol = isLeft ? '#7dff9b' : '#6e4c49';
    const rightCol = !isLeft ? '#7dff9b' : '#6e4c49';

    container.innerHTML = `
        <div class="menu-backdrop">
            <div class="gpx-phone-body">
                <div style="display: flex; justify-content: center; margin-bottom: 10px;">
                    <div style="width: 54px; height: 6px; background: #0a0e0c; border-radius: 3px; border: 1px solid #3c4a43;"></div>
                </div>

                <div class="gpx-phone-screen">
                    <div style="display: flex; justify-content: space-between; align-items: center; font-size: 11px; font-weight: 700; color: #8cb39c; margin-bottom: 8px; padding-bottom: 6px; border-bottom: 1px solid rgba(125,255,155,0.18);">
                        <span>🛰️ GPX-NAVI · LIVE</span>
                        <span style="color: ${batteryPercent < 20 ? '#ff6b5b' : '#a3d977'};">🔋 ${Math.round(batteryPercent)}%</span>
                    </div>

                    <div style="position: relative; background: #0a1710; border: 2px solid #21402e; border-radius: 4px; padding: 10px; margin-bottom: 10px;">
                        <svg viewBox="0 0 280 156" style="width: 100%; height: auto; display: block;">
                            <path d="M 10 38 Q 90 18 175 44 T 270 30" fill="none" stroke="#183324" stroke-width="2" />
                            <path d="M 10 92 Q 110 72 195 98 T 270 86" fill="none" stroke="#183324" stroke-width="2" />
                            <path d="M 10 132 Q 130 116 270 136" fill="none" stroke="#183324" stroke-width="2" />

                            <path d="M 140 144 L 140 86" fill="none" stroke="#7dff9b" stroke-width="8" stroke-linecap="square" />
                            <path d="M 140 86 L 62 34" fill="none" stroke="${leftCol}" stroke-width="${isLeft ? 9 : 5}" stroke-dasharray="${isLeft ? 'none' : '8 7'}" stroke-linecap="square" />
                            <path d="M 140 86 L 218 34" fill="none" stroke="${rightCol}" stroke-width="${!isLeft ? 9 : 5}" stroke-dasharray="${!isLeft ? 'none' : '8 7'}" stroke-linecap="square" />

                            <circle cx="140" cy="112" r="10" fill="#7cd1ff" stroke="#ffffff" stroke-width="3" />
                            <polygon points="${isLeft ? '54,28 76,26 62,48' : '226,28 204,26 218,48'}" fill="#7dff9b" />
                        </svg>

                        <div style="display: flex; justify-content: space-between; font-size: 12px; font-weight: 700; margin-top: 6px;">
                            <span style="color: ${isLeft ? '#7dff9b' : '#ff8a80'};">${isLeft ? tr('⬅️ GPX-TRACK', '⬅️ GPX TRACK') : tr('✕ IRRWEG', '✕ WRONG WAY')}</span>
                            <span style="color: ${!isLeft ? '#7dff9b' : '#ff8a80'};">${!isLeft ? tr('GPX-TRACK ➡️', 'GPX TRACK ➡️') : tr('IRRWEG ✕', 'WRONG WAY ✕')}</span>
                        </div>
                    </div>

                    <div style="display: flex; gap: 10px;">
                        <button id="btn-nav-left" class="pixel-btn" style="
                            flex: 1; padding: 12px 8px; cursor: pointer;
                            background: ${isLeft ? '#235933' : '#261b1b'};
                            border: 3px solid ${isLeft ? '#7dff9b' : '#66413e'};
                            color: #ffffff; font-size: 15px; font-weight: 700;
                        "><kbd class="trail-keycap-dark">1</kbd> ⬅️ ${tr('LINKS', 'LEFT')}</button>
                        <button id="btn-nav-right" class="pixel-btn" style="
                            flex: 1; padding: 12px 8px; cursor: pointer;
                            background: ${!isLeft ? '#235933' : '#261b1b'};
                            border: 3px solid ${!isLeft ? '#7dff9b' : '#66413e'};
                            color: #ffffff; font-size: 15px; font-weight: 700;
                        ">${tr('RECHTS', 'RIGHT')} ➡️ <kbd class="trail-keycap-dark">2</kbd></button>
                    </div>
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

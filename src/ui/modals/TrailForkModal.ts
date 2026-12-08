import { tr } from '../../i18n/i18n';
import { bindModalKeys } from './modalKeyboard';

export type TrailForkChoice = 'RIDGE' | 'VALLEY';

/**
 * Diegetic Alpine Wooden Signpost (Wegweiser) right at the trail fork:
 * two pointed wooden directional blades nailed to a weathered timber post — zero rectangular dialog clutter!
 */
export function renderTrailForkModal(
    container: HTMLElement,
    km: number,
    onSelect: (choice: TrailForkChoice) => void
): () => void {
    let closed = false;
    const finish = (choice: TrailForkChoice) => {
        if (closed) return;
        closed = true;
        cleanupKeys();
        onSelect(choice);
    };

    container.innerHTML = `
        <div class="menu-backdrop">
            <div class="signpost-scene">
                <div class="signpost-cap">🧭 ${tr(`WEGWEISER · KM ${km}`, `TRAIL SIGNPOST · KM ${km}`)}</div>

                <div class="signpost-body">
                    <div class="signpost-pole"></div>

                    <button id="btn-fork-ridge" class="signpost-blade signpost-blade--ridge">
                        <span class="signpost-nail"></span>
                        <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px;">
                            <span style="font-size: 22px; font-weight: 700; display: inline-flex; align-items: center; gap: 8px;">
                                <kbd class="trail-keycap-dark">1</kbd> ⛰️ ${tr('FELSGRAT-ABKÜRZUNG', 'ROCKY RIDGE SHORTCUT')}
                            </span>
                            <span style="display: inline-flex; gap: 2px; border: 2px solid #24180c;">
                                <span style="width: 10px; height: 14px; background: #cc2929;"></span>
                                <span style="width: 10px; height: 14px; background: #ffffff;"></span>
                                <span style="width: 10px; height: 14px; background: #cc2929;"></span>
                            </span>
                        </div>
                        <div style="display: flex; flex-wrap: wrap; gap: 8px; font-size: 14px; font-weight: 700;">
                            <span style="background: #1f4d28; color: #f6efe0; padding: 3px 9px; border-radius: 3px;">✂️ ${tr('0,8 KM KÜRZER', '0.8 KM SHORTER')}</span>
                            <span style="background: #992620; color: #ffffff; padding: 3px 9px; border-radius: 3px;">⛰️ +120 HM · ${tr('STEIL', 'STEEP')}</span>
                        </div>
                    </button>

                    <button id="btn-fork-valley" class="signpost-blade signpost-blade--valley">
                        <span class="signpost-nail"></span>
                        <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px;">
                            <span style="font-size: 22px; font-weight: 700; display: inline-flex; align-items: center; gap: 8px;">
                                <kbd class="trail-keycap-dark">2</kbd> 🌲 ${tr('FLACHER UFERWEG', 'FLAT RIVERSIDE PATH')}
                            </span>
                            <kbd class="trail-keycap">SPACE</kbd>
                        </div>
                        <div style="display: flex; flex-wrap: wrap; gap: 8px; font-size: 14px; font-weight: 700;">
                            <span style="background: rgba(246, 239, 224, 0.92); color: #193821; padding: 3px 9px; border-radius: 3px;">⚡ +10% ${tr('Kraft', 'Stamina')}</span>
                            <span style="background: rgba(215, 240, 255, 0.92); color: #14364a; padding: 3px 9px; border-radius: 3px;">💧 +1 ${tr('Wasser', 'Water')}</span>
                            <span style="background: rgba(0, 0, 0, 0.34); color: #d8f2d0; padding: 3px 9px; border-radius: 3px;">🌿 ${tr('2,5 KM flach', '2.5 KM flat')}</span>
                        </div>
                    </button>
                </div>

                <div style="margin-top: 8px; background: rgba(12, 18, 14, 0.88); border: 2px solid #5c4329; border-radius: 4px; padding: 7px 16px; font-size: 13px; font-weight: 700; color: #d6c3a5; display: flex; align-items: center; gap: 10px;">
                    <span><kbd class="trail-keycap">SPACE</kbd> ${tr('Uferweg', 'Valley Path')}</span>
                    <span style="opacity: 0.35;">·</span>
                    <span><kbd class="trail-keycap-dark">1</kbd> / <kbd class="trail-keycap-dark">2</kbd></span>
                    <span style="opacity: 0.35;">·</span>
                    <span><kbd class="trail-keycap">ESC</kbd> ${tr('Uferweg', 'Valley Path')}</span>
                </div>
            </div>
        </div>
    `;

    const cleanupKeys = bindModalKeys({
        onConfirm: () => finish('VALLEY'),
        onCancel: () => finish('VALLEY'),
        onExtraKey: (e) => {
            if (e.key === '1') {
                e.preventDefault();
                e.stopImmediatePropagation();
                finish('RIDGE');
            } else if (e.key === '2') {
                e.preventDefault();
                e.stopImmediatePropagation();
                finish('VALLEY');
            }
        }
    });

    container.querySelector('#btn-fork-ridge')?.addEventListener('click', () => finish('RIDGE'));
    container.querySelector('#btn-fork-valley')?.addEventListener('click', () => finish('VALLEY'));

    return () => {
        closed = true;
        cleanupKeys();
    };
}

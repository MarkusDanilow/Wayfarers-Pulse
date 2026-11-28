import { tr } from '../../i18n/i18n';
import { bindModalKeys, renderModalKeyFooter } from './modalKeyboard';

export type TrailForkChoice = 'RIDGE' | 'VALLEY';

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
            <div class="pixel-panel trail-dialog" style="border-color: #8cb369; max-width: 660px; width: 94%;">
                <div class="trail-header">
                    <div>
                        <div class="trail-kicker">🔀 ${tr('ROUTENWAHL AM WEGWEISER', 'TRAILHEAD DECISION')}</div>
                        <div class="trail-title">${tr(`WEGGABELUNG (${km} KM)`, `TRAIL FORK (${km} KM)`)}</div>
                        <div class="trail-subtitle">${tr('Wähle deine Strecke für die nächsten 2,5 KM:', 'Pick your route for the next 2.5 KM:')}</div>
                    </div>
                </div>

                <div style="display: flex; flex-direction: column; gap: 12px;">
                    <button id="btn-fork-ridge" class="pixel-btn trail-choice-card" style="background: #211912; border-color: #ffd166;">
                        <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 20px; font-weight: 700; color: #ffd166;">
                            <span><kbd class="trail-keycap-dark">1</kbd> ⛰️ ${tr('FELSGRAT-ABKÜRZUNG', 'ROCKY RIDGE SHORTCUT')}</span>
                            <span style="font-size: 14px; color: #ff8a80;">${tr('STEIL & SCHNELL', 'STEEP & FAST')}</span>
                        </div>
                        <div style="font-size: 16px; font-weight: 600; color: #f4f7f4;">
                            ${tr('+0,8 KM Abkürzung & +120 HM  ·  Hoher Krafteinsatz am Berg', '+0.8 KM shortcut & +120 M gain  ·  Demanding steep climb')}
                        </div>
                    </button>

                    <button id="btn-fork-valley" class="pixel-btn trail-choice-card trail-choice-card--recommended" style="border-color: #a3d977;">
                        <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 20px; font-weight: 700; color: #a3d977;">
                            <span><kbd class="trail-keycap-dark">2</kbd> 🌲 ${tr('FLACHER UFERWEG', 'FLAT RIVERSIDE PATH')} <kbd class="trail-keycap">SPACE</kbd></span>
                            <span style="font-size: 14px; color: #a3d977;">${tr('SICHER & ERHOLSAM', 'SAFE & EASY')}</span>
                        </div>
                        <div style="font-size: 16px; font-weight: 600; color: #f4f7f4;">
                            ${tr('+10% Kraft & +1 Wasser sofort  ·  2,5 KM flaches Gelände', '+10% Stamina & +1 Water now  ·  2.5 KM gentle terrain')}
                        </div>
                    </button>
                </div>

                ${renderModalKeyFooter(
                    tr('Uferweg weiter', 'Take Valley Path'),
                    tr('Schließen (Uferweg)', 'Close (Valley)'),
                    '<kbd class="trail-keycap-dark">1</kbd> / <kbd class="trail-keycap-dark">2</kbd>'
                )}
            </div>
        </div>
    `;

    const cleanupKeys = bindModalKeys({
        onConfirm: () => finish('VALLEY'),
        onCancel: () => finish('VALLEY'),
        onExtraKey: (e) => {
            if (e.key === '1') { e.preventDefault(); finish('RIDGE'); }
            else if (e.key === '2') { e.preventDefault(); finish('VALLEY'); }
        }
    });

    container.querySelector('#btn-fork-ridge')?.addEventListener('click', () => finish('RIDGE'));
    container.querySelector('#btn-fork-valley')?.addEventListener('click', () => finish('VALLEY'));

    return () => {
        closed = true;
        cleanupKeys();
    };
}

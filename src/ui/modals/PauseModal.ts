import type { PauseSnapshot } from '../../domain/types';
import { tr } from '../../i18n/i18n';
import { bindModalKeys } from './modalKeyboard';

export interface PauseModalCallbacks {
    isIntroMode?: boolean;
    onResume: () => void;
    onAbortToMap: () => void;
}

/**
 * Diegetic Folded Parchment Trail Pass ("Wanderpass & Marschpause"):
 * visual horizontal waypoint track (Start -> VP pins -> Finish) instead of cluttered text rows.
 */
export function renderPauseModal(
    container: HTMLElement,
    snapshot: PauseSnapshot,
    callbacks: PauseModalCallbacks
): () => void {
    let closed = false;
    const finish = (action: 'RESUME' | 'ABORT') => {
        if (closed) return;
        closed = true;
        cleanupKeys();
        if (action === 'RESUME') callbacks.onResume();
        else callbacks.onAbortToMap();
    };

    const routeMapHtml = snapshot.targetDistanceKm !== undefined
        ? (() => {
            const total = Math.max(1, snapshot.targetDistanceKm);
            const pct = Math.max(0, Math.min(100, (snapshot.walkedKm / total) * 100));
            const vps = snapshot.vpKmList;
            const passedCount = vps.filter(vpKm => snapshot.walkedKm >= vpKm).length;
            const nextVpIdx = vps.findIndex(vpKm => snapshot.walkedKm < vpKm);
            const nextVpKm = nextVpIdx >= 0 ? vps[nextVpIdx] : undefined;

            const pinPositions = vps.map(vpKm => Math.max(6, Math.min(94, (vpKm / total) * 100)));
            let minGapPct = 100;
            for (let i = 1; i < pinPositions.length; i++) {
                minGapPct = Math.min(minGapPct, pinPositions[i] - pinPositions[i - 1]);
            }
            const showInlineLabels = vps.length > 0 && vps.length <= 4 && minGapPct >= 20;

            const vpPins = vps.map((vpKm, idx) => {
                const pos = pinPositions[idx];
                const passed = snapshot.walkedKm >= vpKm;
                const isNext = idx === nextVpIdx;
                const dotSize = vps.length > 8 ? (isNext ? 12 : 8) : (isNext ? 14 : 11);
                const dotBg = passed ? '#3a7a42' : (isNext ? '#1982b8' : '#2b7ea3');
                const dotShadow = isNext ? '0 0 0 2px #fff1b8' : 'none';
                const labelHtml = showInlineLabels
                    ? `<div style="position: absolute; left: 50%; top: 16px; transform: translateX(-50%); font-size: 10px; font-weight: 700; color: ${passed ? '#3a7a42' : '#1b5570'}; white-space: nowrap;">VP${idx + 1} (${vpKm}km)</div>`
                    : '';

                return `
                    <div title="VP${idx + 1} (${vpKm} km)" style="position: absolute; left: ${pos}%; top: 50%; transform: translate(-50%, -50%); text-align: center; z-index: ${isNext ? 3 : 2};">
                        <div style="width: ${dotSize}px; height: ${dotSize}px; background: ${dotBg}; border: 2px solid #241b13; box-shadow: ${dotShadow}; margin: 0 auto;"></div>
                        ${labelHtml}
                    </div>
                `;
            }).join('');

            const nextVpSummaryHtml = vps.length > 0 && !showInlineLabels
                ? (() => {
                    const leftText = nextVpKm !== undefined
                        ? tr(
                            `🏕️ Nächster VP: <strong>VP${nextVpIdx + 1}</strong> bei ${nextVpKm} km (noch ${Math.max(0.1, nextVpKm - snapshot.walkedKm).toFixed(1)} km)`,
                            `🏕️ Next Aid: <strong>VP${nextVpIdx + 1}</strong> at ${nextVpKm} km (${Math.max(0.1, nextVpKm - snapshot.walkedKm).toFixed(1)} km left)`
                        )
                        : tr(
                            `🏁 Alle VPs geschafft · Ziel in ${Math.max(0.1, total - snapshot.walkedKm).toFixed(1)} km`,
                            `🏁 All Aid Stations passed · Finish in ${Math.max(0.1, total - snapshot.walkedKm).toFixed(1)} km`
                        );
                    return `
                        <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-top: 12px; padding-top: 8px; border-top: 1px dashed #c4b087; font-size: 11px; color: #3d2e1e;">
                            <span>${leftText}</span>
                            <span style="font-weight: 700; color: #1b5570; white-space: nowrap;">${passedCount}/${vps.length} VPs</span>
                        </div>
                    `;
                })()
                : '';

            return `
                <div class="paper-sheet--inset" style="margin-bottom: 14px; padding: 12px 14px ${showInlineLabels ? '28px' : '12px'} 14px;">
                    <div style="display: flex; justify-content: space-between; font-size: 12px; font-weight: 700; color: #5c4934; margin-bottom: 14px;">
                        <span>🗺️ ${tr('ETAPPEN-FORTSCHRITT', 'STAGE PROGRESS')}</span>
                        <span style="color: #241b13;">${snapshot.walkedKm.toFixed(1)} / ${total} KM</span>
                    </div>
                    <div style="position: relative; height: 8px; background: #d6c59e; border: 2px solid #5c4329; margin-right: 6px;">
                        <div style="width: ${pct}%; height: 100%; background: #3f7d41;"></div>
                        ${vpPins}
                        <div style="position: absolute; left: ${pct}%; top: 50%; transform: translate(-50%, -50%); width: 14px; height: 14px; background: #ffd166; border: 2px solid #241b13; z-index: 4;"></div>
                        <div style="position: absolute; right: -8px; top: 50%; transform: translateY(-50%); font-size: 14px; z-index: 4;">🏁</div>
                    </div>
                    ${nextVpSummaryHtml}
                </div>
            `;
        })()
        : '';

    const shortcutItems: Array<[string, string]> = [
        ['↑/↓', tr('3 Gänge', '3 Gaits')],
        ['1–4', tr('Vorräte', 'Gear')],
        ['SPACE', tr('Aktion', 'Action')],
        ['H', tr('GPX-Map', 'GPX Map')],
        ['F', tr('Foto', 'Photo')],
        ['M', tr('Musik', 'Music')],
        ['N', tr('Song >>', 'Next >>')],
        ['TAB', tr('Pur-HUD', 'Pure HUD')]
    ];

    const shortcutsGridHtml = shortcutItems.map(([key, label]) => `
        <div style="display: flex; align-items: center; gap: 7px; min-width: 0;">
            <kbd class="trail-keycap-dark" style="min-width: 44px; text-align: center; padding: 2px 5px; font-size: 11px;">${key}</kbd>
            <span style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${label}</span>
        </div>
    `).join('');

    container.innerHTML = `
        <div class="menu-backdrop">
            <div class="paper-sheet" style="max-width: 560px; width: 94%; padding: 20px 22px;">
                <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 14px; padding-bottom: 10px; border-bottom: 2px dashed #c4b087;">
                    <div>
                        <div class="paper-kicker">${callbacks.isIntroMode ? tr('🎓 INTRO-TOUR · RUSH & REST', '🎓 INTRO TRAIL · RUSH & REST') : '🏔️ RUSH &amp; REST'}</div>
                        <div class="paper-title">⏸️ ${tr('VERSCHNAUFPAUSE', 'TRAIL BREAK')}</div>
                    </div>
                    <span class="paper-stamp" style="background: #fff1b8; border-color: #9e6b14;">
                        ${callbacks.isIntroMode ? tr('🎓 EINSTIEG', '🎓 INTRO') : `🏅 +${snapshot.earnedNowTp} TP`}
                    </span>
                </div>

                ${routeMapHtml}

                <div class="paper-sheet--inset" style="margin-bottom: 14px; padding: 11px 14px; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 9px 10px; font-size: 12px; font-weight: 700; color: #3d2e1e;">
                    ${shortcutsGridHtml}
                </div>

                <div style="display: flex; flex-direction: column; gap: 9px;">
                    <button id="btn-resume" class="pixel-btn trail-primary-btn" style="padding: 13px 16px; font-size: 18px;">
                        <span>▶️ ${tr('WEITERWANDERN', 'RESUME HIKE')}</span>
                        <kbd class="trail-keycap-dark">ESC</kbd>
                    </button>

                    <button id="btn-abort" class="pixel-btn" style="
                        width: 100%; padding: 11px 14px; cursor: pointer;
                        background: #3d2819; border: 3px solid #1f130a; color: #f6efe0;
                        font-size: 14px; font-weight: 700;
                    ">${callbacks.isIntroMode
                        ? `⏭️ ${tr('INTRO ÜBERSPRINGEN & ZUR KARTE', 'SKIP INTRO & GO TO MAP')}`
                        : `🗺️ ${tr(`ZUR KARTE (+${snapshot.earnedNowTp} TP MITNEHMEN)`, `TO MAP (KEEP +${snapshot.earnedNowTp} TP)`)}`}</button>
                </div>

                <div style="margin-top: 10px; text-align: center; font-size: 12px; font-weight: 700; color: #5c4934;">
                    <kbd class="trail-keycap">ESC</kbd> ${tr('Zurück ins Spiel', 'Resume Game')}
                </div>
            </div>
        </div>
    `;

    const cleanupKeys = bindModalKeys({
        onCancel: () => finish('RESUME')
    });

    container.querySelector('#btn-resume')?.addEventListener('click', () => finish('RESUME'));
    container.querySelector('#btn-abort')?.addEventListener('click', () => finish('ABORT'));

    return () => {
        closed = true;
        cleanupKeys();
    };
}

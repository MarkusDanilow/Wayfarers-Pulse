import { tr } from '../../i18n/i18n';
import { bindModalKeys, renderModalKeyFooter } from './modalKeyboard';

export interface IntroWelcomeCallbacks {
    onStart: () => void;
    onSkipToMap: () => void;
}

/**
 * Warm, non-rushed Welcome Card shown right at the Start Arch when beginning the playable Intro Trail.
 */
export function renderIntroWelcomeModal(
    container: HTMLElement,
    callbacks: IntroWelcomeCallbacks
): () => void {
    container.innerHTML = `
        <div class="trail-modal-backdrop" style="pointer-events: auto;">
            <div class="paper-sheet" style="max-width: 600px; width: 100%; padding: 22px 24px 16px; border-color: #3b210e;">
                <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 12px;">
                    <div>
                        <div style="font-size: 11px; color: #7a6248; font-weight: 700; letter-spacing: 1px;">🎓 ${tr('INTRO-TOUR · RUSH & REST', 'INTRO TRAIL · RUSH & REST')}</div>
                        <h2 style="margin: 2px 0 0 0; font-size: 23px; color: #241b13; letter-spacing: 0.5px;">🥾 ${tr('WILLKOMMEN AUF DEINER INTRO-TOUR!', 'WELCOME TO YOUR INTRO TRAIL!')}</h2>
                    </div>
                </div>

                <div class="paper-divider"></div>

                <div class="paper-sheet--inset" style="margin-bottom: 14px; padding: 14px 16px; color: #3a2a1a; font-size: 15px; line-height: 1.62;">
                    <p style="margin: 0 0 10px 0;">
                        ${tr(
                            'Schön, dass du da bist! Auf dieser entspannten Einstiegs-Runde probierst du <strong>Schritt für Schritt alle Grundlagen</strong> direkt auf dem Trail aus – ganz ohne Zeitdruck.',
                            'Great to have you on the trail! On this relaxed starter walk you will try out <strong>every core mechanic step by step</strong> — with zero time pressure.'
                        )}
                    </p>
                    <p style="margin: 0; color: #5c4630; font-size: 14px;">
                        ${tr(
                            'Zwischen jedem Tipp hast du genug Ruhe, um die Landschaft zu genießen und das Gelernte in deinem eigenen Tempo auszuprobieren.',
                            'Between each tip you will have plenty of calm trail time to soak in the scenery and practice at your own pace.'
                        )}
                    </p>
                </div>

                <div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-bottom: 18px;">
                    <div class="paper-sheet--inset" style="padding: 9px 10px; text-align: center; font-size: 12px; font-weight: 700; color: #2d4c2e;">
                        🥾 ${tr('Gangarten & Flow', 'Gaits & Flow')}
                    </div>
                    <div class="paper-sheet--inset" style="padding: 9px 10px; text-align: center; font-size: 12px; font-weight: 700; color: #1b5570;">
                        🎒 ${tr('Inventar & Navi', 'Gear & Navi')}
                    </div>
                    <div class="paper-sheet--inset" style="padding: 9px 10px; text-align: center; font-size: 12px; font-weight: 700; color: #7a4b14;">
                        🎵 ${tr('Musik & Rastbank', 'Music & Bench')}
                    </div>
                </div>

                <button id="btn-intro-begin" class="pixel-btn trail-primary-btn" style="margin-bottom: 10px;">
                    <span>▶ ${tr('LOS GEHT\'S!', 'LET\'S HIKE!')}</span>
                    <kbd class="trail-keycap-dark">SPACE</kbd>
                </button>

                <button id="btn-intro-skip" class="pixel-btn" style="width: 100%; background: #4a3523; color: #f5ebd4; border-color: #241b13; padding: 10px 14px; font-size: 13px; font-weight: 700; display: flex; justify-content: center; align-items: center; gap: 10px;">
                    <span>⏭️ ${tr('INTRO ÜBERSPRINGEN & ZUR WELTKARTE', 'SKIP INTRO & GO TO WORLD MAP')}</span>
                    <kbd class="trail-keycap-dark">ESC</kbd>
                </button>

                ${renderModalKeyFooter(tr('Intro starten', 'Start intro'), tr('Überspringen', 'Skip'))}
            </div>
        </div>
    `;

    const cleanupKeys = bindModalKeys({
        onConfirm: callbacks.onStart,
        onCancel: callbacks.onSkipToMap
    });

    document.getElementById('btn-intro-begin')?.addEventListener('click', callbacks.onStart);
    document.getElementById('btn-intro-skip')?.addEventListener('click', callbacks.onSkipToMap);

    return () => {
        cleanupKeys();
    };
}

/**
 * Celebratory Completion Screen displayed after finishing all 8 Intro Trail mechanics on the wooden bench.
 */
export function renderIntroCompleteModal(
    container: HTMLElement,
    awardedBonusTp: number,
    onContinueToMap: () => void
): () => void {
    const rewardPillHtml = awardedBonusTp > 0
        ? `<div style="background: #ffe9a8; border: 2px solid #9c6b1c; padding: 9px 14px; font-size: 15px; font-weight: 700; color: #4a2e08; text-align: center; margin-bottom: 14px;">
                🏅 ${tr(`+${awardedBonusTp} TP STARTHILFE FÜR DEIN BASISLAGER ERHALTEN!`, `+${awardedBonusTp} TP STARTER BONUS EARNED FOR BASECAMP!`)}
           </div>`
        : `<div style="background: #e4f4df; border: 2px solid #3f7d41; padding: 9px 14px; font-size: 14px; font-weight: 700; color: #204a22; text-align: center; margin-bottom: 14px;">
                ✨ ${tr('AUFFRISCHUNG ABGESCHLOSSEN – BESTENS BEREIT FÜR DEN TRAIL!', 'REFRESHER COMPLETE – READY FOR THE TRAIL!')}
           </div>`;

    container.innerHTML = `
        <div class="trail-modal-backdrop" style="pointer-events: auto;">
            <div class="paper-sheet" style="max-width: 600px; width: 100%; padding: 22px 24px 16px; border-color: #9c6b1c;">
                <div style="text-align: center; margin-bottom: 10px;">
                    <div style="font-size: 12px; color: #8c5c16; font-weight: 700; letter-spacing: 1px;">🏆 ${tr('INTRO-TOUR ABGESCHLOSSEN', 'INTRO TRAIL COMPLETE')}</div>
                    <h2 style="margin: 4px 0 0 0; font-size: 26px; color: #241b13; letter-spacing: 0.6px;">🎉 ${tr('GLÜCKWUNSCH – INTRO GESCHAFFT!', 'CONGRATULATIONS – INTRO DONE!')}</h2>
                </div>

                <div class="paper-divider"></div>

                ${rewardPillHtml}

                <div class="paper-sheet--inset" style="margin-bottom: 18px; padding: 14px 16px; color: #3a2a1a; font-size: 15px; line-height: 1.62;">
                    <p style="margin: 0 0 10px 0;">
                        ${tr(
                            'Stark gemacht! Du beherrschst jetzt alle Grundlagen von <strong>Rush &amp; Rest</strong> – von deinen 3 Gangarten und aktivem Weg-Lesen über Rucksack, Wetter, Kamera und GPX-Navigation bis zur entspannten Pause auf der Holzbank.',
                            'Well done! You now master every core mechanic of <strong>Rush &amp; Rest</strong> — from your 3 gaits and active trail reading to supplies, weather, camera, GPX navigation, and peaceful bench rests.'
                        )}
                    </p>
                    <p style="margin: 0; color: #5c4630; font-size: 14px;">
                        ${tr(
                            'Ab jetzt warten <strong>100 abwechslungsreiche Etappen</strong> durch Wälder, Dörfer, Städte und Alpenpässe auf dich. Pack deinen Rucksack und genieße die Reise!',
                            'Now <strong>100 handcrafted stages</strong> across forests, villages, cities, and alpine peaks await you. Pack your backpack and enjoy the journey!'
                        )}
                    </p>
                </div>

                <button id="btn-intro-finish" class="pixel-btn trail-primary-btn">
                    <span>🗺️ ${tr('AUF ZUR WELTKARTE', 'HEAD TO WORLD MAP')}</span>
                    <kbd class="trail-keycap-dark">SPACE</kbd>
                </button>

                ${renderModalKeyFooter(tr('Zur Weltkarte', 'To world map'), null)}
            </div>
        </div>
    `;

    const cleanupKeys = bindModalKeys({
        onConfirm: onContinueToMap
    });

    document.getElementById('btn-intro-finish')?.addEventListener('click', onContinueToMap);

    return () => {
        cleanupKeys();
    };
}

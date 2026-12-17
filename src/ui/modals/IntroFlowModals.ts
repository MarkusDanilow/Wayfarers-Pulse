import { tr } from '../../i18n/i18n';
import type { IntroHudBanner } from '../hud/HUD';
import { bindModalKeys, renderModalKeyFooter } from './modalKeyboard';

export interface IntroWelcomeCallbacks {
    onStart: () => void;
    onSkipToMap: () => void;
}

/**
 * Warm, welcoming Introduction Card shown right at the Start Arch with the exact same
 * blurred & darkened backdrop (`menu-backdrop`) as the Pause Menu.
 */
export function renderIntroWelcomeModal(
    container: HTMLElement,
    callbacks: IntroWelcomeCallbacks
): () => void {
    container.innerHTML = `
        <div class="menu-backdrop">
            <div class="paper-sheet" style="max-width: 620px; width: 100%; padding: 24px 26px 18px; border-color: #3b210e;">
                <div style="margin-bottom: 12px;">
                    <div style="font-size: 11px; color: #7a6248; font-weight: 700; letter-spacing: 1px;">🎓 ${tr('EINSTIEGS-TOUR · RUSH & REST', 'STARTER TRAIL · RUSH & REST')}</div>
                    <h2 style="margin: 3px 0 0 0; font-size: 24px; color: #241b13; letter-spacing: 0.4px;">🥾 ${tr('Willkommen auf deinem ersten Weg!', 'Welcome to your first trail!')}</h2>
                </div>

                <div class="paper-divider"></div>

                <div class="paper-sheet--inset" style="margin-bottom: 14px; padding: 15px 17px; color: #3a2a1a; font-size: 15px; line-height: 1.65;">
                    <p style="margin: 0 0 10px 0;">
                        ${tr(
                            'Schön, dass du loswanderst! Auf dieser kleinen, ruhigen Kennenlern-Runde entdecken wir gemeinsam Schritt für Schritt alles, was dich draußen erwartet – ganz ohne Zeitdruck und ohne Hektik.',
                            'So glad you are hitting the trail! On this calm starter walk we will discover everything waiting for you out here step by step — with zero rush and no time limit.'
                        )}
                    </p>
                    <p style="margin: 0; color: #5c4630; font-size: 14px;">
                        ${tr(
                            'Immer wenn etwas Neues ansteht, halten wir kurz an, damit du in Ruhe lesen kannst. Dazwischen hast du jede Menge Luft, um einfach die Landschaft zu genießen und dich einzufühlen.',
                            'Whenever something new comes up, we pause briefly so you can read comfortably. In between, you have plenty of quiet trail time to enjoy the scenery and get a feel for the rhythm.'
                        )}
                    </p>
                </div>

                <div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-bottom: 18px;">
                    <div class="paper-sheet--inset" style="padding: 9px 10px; text-align: center; font-size: 12px; font-weight: 700; color: #2d4c2e;">
                        🥾 ${tr('Tempo & Flow', 'Pace & Flow')}
                    </div>
                    <div class="paper-sheet--inset" style="padding: 9px 10px; text-align: center; font-size: 12px; font-weight: 700; color: #1b5570;">
                        🎒 ${tr('Rucksack & Navi', 'Pack & Navi')}
                    </div>
                    <div class="paper-sheet--inset" style="padding: 9px 10px; text-align: center; font-size: 12px; font-weight: 700; color: #7a4b14;">
                        🪑 ${tr('Musik & Pausen', 'Music & Rest')}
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
 * Blurred, darkened mid-intro Briefing Popup paused smoothly while the player reads each new mechanic,
 * matching the Pause Menu's backdrop blur and warm parchment trail-pass craft.
 */
export function renderIntroBriefingModal(
    container: HTMLElement,
    banner: IntroHudBanner,
    onConfirm: () => void
): () => void {
    let closed = false;
    const finish = () => {
        if (closed) return;
        closed = true;
        cleanupKeys();
        onConfirm();
    };

    const secondParaHtml = banner.subtitle2
        ? `<p style="margin: 10px 0 0 0; color: #543d26; font-size: 14.5px; line-height: 1.6;">${banner.subtitle2}</p>`
        : '';

    container.innerHTML = `
        <div class="menu-backdrop" style="background: rgba(5, 11, 8, 0.64); backdrop-filter: blur(4px);">
            <div class="paper-sheet" style="max-width: 650px; width: 94%; padding: 22px 26px 18px; border-color: #3b210e;">
                <div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 12px;">
                    <div style="display: flex; align-items: center; gap: 14px; min-width: 0;">
                        <div style="
                            min-width: 62px; height: 48px; padding: 0 12px;
                            background: linear-gradient(180deg, #ffe08a 0%, #f0b946 100%);
                            border: 3px solid #241608; border-radius: 4px;
                            box-shadow: 0 3px 0 #7a4c14;
                            display: flex; align-items: center; justify-content: center;
                            font-size: 18px; font-weight: 700; color: #1c1208; flex-shrink: 0;
                        ">${banner.keyBadge}</div>
                        <div style="min-width: 0;">
                            <div style="font-size: 11px; color: #7a6248; font-weight: 700; letter-spacing: 1px;">🎓 ${tr('INTRO-TOUR · TIPP', 'INTRO TRAIL · GUIDE')}</div>
                            <h2 style="margin: 2px 0 0 0; font-size: 22px; color: #241b13; line-height: 1.2;">${banner.title}</h2>
                        </div>
                    </div>
                    <span class="paper-stamp" style="background: #3b210e; color: #ffd166; border-color: #241608; flex-shrink: 0; font-size: 13px;">
                        ${banner.stepNum} / ${banner.totalSteps}
                    </span>
                </div>

                <div class="paper-divider"></div>

                <div class="paper-sheet--inset" style="margin-bottom: 16px; padding: 15px 18px; color: #2f2113; font-size: 15.5px; line-height: 1.65;">
                    <p style="margin: 0;">${banner.subtitle}</p>
                    ${secondParaHtml}
                </div>

                <button id="btn-intro-briefing-ok" class="pixel-btn trail-primary-btn" style="padding: 13px 18px; font-size: 17px;">
                    <span>▶ ${tr('VERSTANDEN & AUSPROBIEREN', 'GOT IT – LET\'S TRY IT')}</span>
                    <kbd class="trail-keycap-dark">SPACE</kbd>
                </button>

                ${renderModalKeyFooter(tr('Weiterwandern', 'Continue'), null)}
            </div>
        </div>
    `;

    const cleanupKeys = bindModalKeys({
        guardMs: 220,
        onConfirm: finish
    });

    document.getElementById('btn-intro-briefing-ok')?.addEventListener('click', finish);

    return () => {
        closed = true;
        cleanupKeys();
    };
}

/**
 * Celebratory Completion Screen displayed after crossing the Intro Finish Arch,
 * framed with the exact same blurred dark backdrop as Pause & Welcome.
 */
export function renderIntroCompleteModal(
    container: HTMLElement,
    awardedBonusTp: number,
    onContinueToMap: () => void
): () => void {
    const rewardPillHtml = awardedBonusTp > 0
        ? `<div style="background: #ffe9a8; border: 2px solid #9c6b1c; padding: 10px 14px; font-size: 15px; font-weight: 700; color: #4a2e08; text-align: center; margin-bottom: 14px;">
                🏅 ${tr(`+${awardedBonusTp} TP Starthilfe für dein Basislager gutgeschrieben!`, `+${awardedBonusTp} TP starter bonus added to your basecamp!`)}
           </div>`
        : `<div style="background: #e4f4df; border: 2px solid #3f7d41; padding: 10px 14px; font-size: 14px; font-weight: 700; color: #204a22; text-align: center; margin-bottom: 14px;">
                ✨ ${tr('Auffrischung gemeistert – du bist bestens bereit für den Trail!', 'Refresher complete — you are ready for the trail!')}
           </div>`;

    container.innerHTML = `
        <div class="menu-backdrop">
            <div class="paper-sheet" style="max-width: 620px; width: 100%; padding: 24px 26px 18px; border-color: #9c6b1c;">
                <div style="text-align: center; margin-bottom: 10px;">
                    <div style="font-size: 12px; color: #8c5c16; font-weight: 700; letter-spacing: 1px;">🏆 ${tr('ZIEL ERREICHT · INTRO GESCHAFFT', 'FINISH CROSSED · INTRO COMPLETE')}</div>
                    <h2 style="margin: 4px 0 0 0; font-size: 25px; color: #241b13; letter-spacing: 0.4px;">🎉 ${tr('Glückwunsch – du bist bereit für die große Tour!', 'Congratulations — you are ready for the trail!')}</h2>
                </div>

                <div class="paper-divider"></div>

                ${rewardPillHtml}

                <div class="paper-sheet--inset" style="margin-bottom: 18px; padding: 15px 17px; color: #3a2a1a; font-size: 15px; line-height: 1.65;">
                    <p style="margin: 0 0 10px 0;">
                        ${tr(
                            'Klasse gemacht! Du hast deinen Rhythmus zwischen <strong>Tempo und Ruhe</strong> gefunden, kennst deine Vorräte, dein Navigations-Handy, die Kamera und weißt genau, wann eine Pause auf der Holzbank oder am Verpflegungsposten Gold wert ist.',
                            'Nicely done! You have found your rhythm between <strong>rush and rest</strong>, mastered your supplies, navigation phone, and camera, and know exactly when a bench rest or aid station pays off.'
                        )}
                    </p>
                    <p style="margin: 0; color: #5c4630; font-size: 14px;">
                        ${tr(
                            'Ab jetzt liegen <strong>100 abwechslungsreiche Etappen</strong> mit einzigartigen Wahrzeichen bis hinauf zu Level 100 vor dir – ganz ohne störende Tutorial-Popups. Pack deinen Rucksack und genieße jeden Kilometer!',
                            'Ahead lie <strong>100 varied stages</strong> with rare landmarks all the way to Level 100 — completely free of tutorial interruptions. Pack your gear and enjoy every kilometer!'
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

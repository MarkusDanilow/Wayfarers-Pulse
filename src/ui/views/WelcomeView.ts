import { PIXEL_UI_FONT } from '../../config/gameConfig';
import type { PlayerAppearance } from '../../domain/types';
import { drawCharacterSprite } from '../../entities/PlayerSpriteRenderer';
import { getLanguage, setLanguage, tr, type Language } from '../../i18n/i18n';

export interface WelcomeViewCallbacks {
    onLanguageChange: (lang: Language) => void;
    onStartCreator: () => void;
}

/**
 * First-run welcome screen with DE/EN selector and animated campfire pixel diorama.
 * Returns a cleanup callback to cancel its animation frame on view switch.
 */
export function renderWelcomeView(
    container: HTMLElement,
    appearance: PlayerAppearance,
    callbacks: WelcomeViewCallbacks
): () => void {
    const lang = getLanguage();

    container.innerHTML = `
        <div class="menu-backdrop" style="background: rgba(5, 9, 7, 0.72); z-index: 45;">
            <div class="pixel-panel" style="
                background: #090d0b;
                border: 4px solid #ffd166;
                max-width: 680px;
                width: 94%;
                padding: 28px 36px;
                font-family: ${PIXEL_UI_FONT};
                text-align: center;
            ">
                <div style="display: flex; justify-content: center; align-items: center; gap: 10px; margin-bottom: 14px;">
                    <span style="font-size: 13px; font-weight: 700; color: #cbd9de; letter-spacing: 1px;">SPRACHE / LANGUAGE:</span>
                    <button id="btn-welcome-lang-de" class="pixel-btn" style="
                        padding: 6px 14px; font-size: 15px; font-weight: 700; cursor: pointer;
                        border: 2px solid ${lang === 'de' ? '#ffd166' : '#3d4a41'};
                        background: ${lang === 'de' ? '#f4b942' : '#141c18'};
                        color: ${lang === 'de' ? '#090d0b' : '#cbd9de'};
                    ">🇩🇪 DEUTSCH</button>
                    <button id="btn-welcome-lang-en" class="pixel-btn" style="
                        padding: 6px 14px; font-size: 15px; font-weight: 700; cursor: pointer;
                        border: 2px solid ${lang === 'en' ? '#ffd166' : '#3d4a41'};
                        background: ${lang === 'en' ? '#f4b942' : '#141c18'};
                        color: ${lang === 'en' ? '#090d0b' : '#cbd9de'};
                    ">🇬🇧 ENGLISH</button>
                </div>

                <div style="font-size: 16px; font-weight: 700; color: #a3d977; letter-spacing: 2px; margin-bottom: 6px;">
                    ${tr('WILLKOMMEN BEI', 'WELCOME TO')}
                </div>
                <div style="font-size: 40px; font-weight: 700; color: #ffd166; letter-spacing: 2.5px; margin-bottom: 6px;">
                    🥾 WAYFARER’S PULSE
                </div>
                <div style="font-size: 18px; font-weight: 600; color: #ffffff; margin-bottom: 18px;">
                    ${tr('Pixel, Puls & Blasenpflaster – Das Weitwander-Abenteuer', 'Pixels, Pulse & Blister Plasters – The Thru-Hiking Adventure')}
                </div>

                <div class="pixel-panel" style="
                    background: #121a16;
                    border: 3px solid #6b4c30;
                    padding: 10px;
                    margin-bottom: 18px;
                    display: flex;
                    justify-content: center;
                ">
                    <canvas id="welcomeDioramaCanvas" width="560" height="170" style="width: 100%; max-width: 560px; height: auto;"></canvas>
                </div>

                <div class="pixel-panel" style="
                    background: #121a16;
                    border: 2px solid rgba(255,255,255,0.16);
                    padding: 16px 20px;
                    margin-bottom: 22px;
                    text-align: left;
                    font-size: 18px;
                    font-weight: 600;
                    color: #e2e8f0;
                    line-height: 1.55;
                ">
                    <div>⛰️ ${tr('Meistere <strong>100 Etappen</strong> durch Wälder, Wiesen, Dörfer, Städte & Alpen.', 'Conquer <strong>100 stages</strong> across forests, meadows, villages, cities & Alps.')}</div>
                    <div>💓 ${tr('Steuere <strong>Puls & Kraft</strong> per Mausrad (↑/↓) – [N] Handy-Navi & [F] Foto.', 'Control <strong>Pulse & Effort</strong> via wheel (↑/↓) – [N] Phone Navi & [F] Photo.')}</div>
                    <div>🎨 ${tr('Erstelle jetzt zuerst <strong>deine eigene Wander-Figur</strong>!', 'Start by customizing <strong>your own thru-hiker character</strong>!')}</div>
                </div>

                <button id="btn-welcome-create" class="pixel-btn" style="
                    width: 100%;
                    padding: 18px;
                    border: 3px solid #fff3b0;
                    background: linear-gradient(180deg, #f4b942 0%, #c47335 100%);
                    color: #090d0b;
                    font-size: 22px;
                    font-weight: 700;
                    cursor: pointer;
                ">
                    🎨 ${tr('CHARAKTER ERSTELLEN & STARTEN ➔', 'CREATE CHARACTER & START ➔')}
                </button>
            </div>
        </div>
    `;

    let welcomeAnimId = 0;
    const stopAnim = () => cancelAnimationFrame(welcomeAnimId);

    const wCanvas = container.querySelector('#welcomeDioramaCanvas') as HTMLCanvasElement | null;
    if (wCanvas) {
        const wCtx = wCanvas.getContext('2d')!;
        let step = 0;
        const drawWelcomeAnim = () => {
            if (!document.getElementById('welcomeDioramaCanvas')) return;
            step += 0.08;
            wCtx.imageSmoothingEnabled = false;

            wCtx.fillStyle = '#101f33';
            wCtx.fillRect(0, 0, 560, 60);
            wCtx.fillStyle = '#243c52';
            wCtx.fillRect(0, 60, 560, 45);
            wCtx.fillStyle = '#8c583a';
            wCtx.fillRect(0, 105, 560, 30);

            wCtx.fillStyle = '#182b24';
            wCtx.fillRect(0, 118, 560, 20);
            wCtx.fillStyle = '#305c3b';
            wCtx.fillRect(0, 134, 560, 36);
            wCtx.fillStyle = '#b8924a';
            wCtx.fillRect(0, 142, 560, 12);

            [60, 120, 430, 495].forEach(tx => {
                wCtx.fillStyle = '#2b1d16';
                wCtx.fillRect(tx, 118, 8, 18);
                wCtx.fillStyle = '#142b1d';
                wCtx.fillRect(tx - 12, 96, 32, 24);
                wCtx.fillStyle = '#24472c';
                wCtx.fillRect(tx - 8, 78, 24, 20);
            });

            const flicker = (Math.floor(Date.now() / 140) % 2) * 4;
            wCtx.fillStyle = '#4a3222';
            wCtx.fillRect(350, 134, 24, 6);
            wCtx.fillStyle = '#e05a47';
            wCtx.fillRect(354, 118 - flicker, 16, 16 + flicker);
            wCtx.fillStyle = '#ffd166';
            wCtx.fillRect(358, 124, 8, 10);

            drawCharacterSprite(wCtx, 230, 142, 7, appearance, step, { showPlayerArrow: true });

            welcomeAnimId = requestAnimationFrame(drawWelcomeAnim);
        };
        drawWelcomeAnim();
    }

    container.querySelector('#btn-welcome-lang-de')?.addEventListener('click', () => {
        stopAnim();
        setLanguage('de');
        callbacks.onLanguageChange('de');
    });
    container.querySelector('#btn-welcome-lang-en')?.addEventListener('click', () => {
        stopAnim();
        setLanguage('en');
        callbacks.onLanguageChange('en');
    });
    container.querySelector('#btn-welcome-create')?.addEventListener('click', () => {
        stopAnim();
        callbacks.onStartCreator();
    });

    return stopAnim;
}

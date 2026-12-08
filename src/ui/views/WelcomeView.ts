import type { PlayerAppearance } from '../../domain/types';
import { drawCharacterSprite } from '../../entities/PlayerSpriteRenderer';
import { getLanguage, setLanguage, tr, type Language } from '../../i18n/i18n';
import { drawPixelGlow } from '../../rendering/PixelArtPrimitives';
import { bindModalKeys, renderModalKeyFooter } from '../modals/modalKeyboard';

export interface WelcomeViewCallbacks {
    onLanguageChange: (lang: Language) => void;
    onStartCreator: () => void;
}

/**
 * First-run welcome screen with DE/EN selector, animated campfire pixel diorama,
 * and unified [SPACE] start binding.
 */
export function renderWelcomeView(
    container: HTMLElement,
    appearance: PlayerAppearance,
    callbacks: WelcomeViewCallbacks
): () => void {
    const lang = getLanguage();

    container.innerHTML = `
        <div class="menu-backdrop" style="background: rgba(5, 9, 7, 0.74); z-index: 45;">
            <div class="pixel-panel trail-dialog" style="border-color: #ffd166; max-width: 680px; width: 94%; text-align: center;">
                <div style="display: flex; justify-content: center; align-items: center; gap: 10px; margin-bottom: 12px;">
                    <span style="font-size: 13px; font-weight: 700; color: #b5c7be; letter-spacing: 1px;">SPRACHE / LANGUAGE:</span>
                    <button id="btn-welcome-lang-de" class="pixel-btn" style="
                        padding: 6px 14px; font-size: 14px; font-weight: 700; cursor: pointer;
                        border: 2px solid ${lang === 'de' ? '#ffd166' : '#3d4a41'};
                        background: ${lang === 'de' ? '#f4b942' : '#141c18'};
                        color: ${lang === 'de' ? '#090d0b' : '#cbd9de'};
                    ">🇩🇪 DEUTSCH</button>
                    <button id="btn-welcome-lang-en" class="pixel-btn" style="
                        padding: 6px 14px; font-size: 14px; font-weight: 700; cursor: pointer;
                        border: 2px solid ${lang === 'en' ? '#ffd166' : '#3d4a41'};
                        background: ${lang === 'en' ? '#f4b942' : '#141c18'};
                        color: ${lang === 'en' ? '#090d0b' : '#cbd9de'};
                    ">🇬🇧 ENGLISH</button>
                </div>

                <div class="trail-kicker" style="font-size: 14px;">${tr('WILLKOMMEN BEI', 'WELCOME TO')}</div>
                <div style="display: flex; justify-content: center; align-items: center; gap: 12px; margin-bottom: 4px;">
                    <img src="/rush-and-rest-icon.png" alt="Rush & Rest" style="width: 46px; height: 46px; image-rendering: pixelated; display: block;">
                    <div style="font-size: 38px; font-weight: 700; color: #ffd166; letter-spacing: 2px;">
                        RUSH &amp; REST
                    </div>
                </div>
                <div style="font-size: 16px; font-weight: 600; color: #ffffff; margin-bottom: 14px;">
                    ${tr('Zwischen Gipfel-Flow & Pausenbank – Das Weitwander-Abenteuer', 'Between Trail Flow & Park Benches – The Thru-Hiking Adventure')}
                </div>

                <div class="pixel-panel" style="
                    background: #121a16;
                    border: 3px solid #6b4c30;
                    padding: 8px;
                    margin-bottom: 14px;
                    display: flex;
                    justify-content: center;
                ">
                    <canvas id="welcomeDioramaCanvas" width="560" height="170" style="width: 100%; max-width: 560px; height: auto;"></canvas>
                </div>

                <div class="trail-well" style="margin-bottom: 16px; text-align: left; font-size: 16px; font-weight: 600; color: #e2e8f0; line-height: 1.55; display: flex; flex-direction: column; gap: 6px;">
                    <div>⛰️ ${tr('Meistere <strong>100 Etappen</strong> durch Wälder, Wiesen, Dörfer, Städte & Alpen.', 'Conquer <strong>100 stages</strong> across forests, meadows, villages, cities & Alps.')}</div>
                    <div>💓 ${tr('Steuere <strong>Puls & Kraft</strong> per Mausrad (<kbd class="trail-keycap-dark">↑/↓</kbd>) – <kbd class="trail-keycap-dark">H</kbd> Handy-Navi & <kbd class="trail-keycap-dark">F</kbd> Foto.', 'Control <strong>Pulse & Effort</strong> via wheel (<kbd class="trail-keycap-dark">↑/↓</kbd>) – <kbd class="trail-keycap-dark">H</kbd> Phone Navi & <kbd class="trail-keycap-dark">F</kbd> Photo.')}</div>
                    <div>🎨 ${tr('Erstelle jetzt zuerst <strong>deine eigene Wander-Figur</strong>!', 'Start by customizing <strong>your own thru-hiker character</strong>!')}</div>
                </div>

                <button id="btn-welcome-create" class="pixel-btn trail-primary-btn">
                    <span>🎨 ${tr('CHARAKTER ERSTELLEN & STARTEN', 'CREATE CHARACTER & START')}</span>
                    <kbd class="trail-keycap-dark">SPACE</kbd>
                </button>

                ${renderModalKeyFooter(tr('Weiter zum Charakter', 'Continue to Creator'), tr('Weiter', 'Continue'))}
            </div>
        </div>
    `;

    let welcomeAnimId = 0;
    let disposed = false;
    const stopAll = () => {
        disposed = true;
        cancelAnimationFrame(welcomeAnimId);
        cleanupKeys();
    };

    const wCanvas = container.querySelector('#welcomeDioramaCanvas') as HTMLCanvasElement | null;
    if (wCanvas) {
        const wCtx = wCanvas.getContext('2d')!;
        let step = 0;
        const drawWelcomeAnim = () => {
            if (disposed || !document.getElementById('welcomeDioramaCanvas')) return;
            step += 0.08;
            wCtx.imageSmoothingEnabled = false;

            const skyCols = ['#0b1526', '#13243b', '#1f3752', '#3b4a5e', '#755952', '#b8764b'];
            for (let b = 0; b < skyCols.length; b++) {
                wCtx.fillStyle = skyCols[b];
                wCtx.fillRect(0, b * 20, 560, 21);
            }
            wCtx.fillStyle = '#edf5f0';
            [42, 96, 174, 248, 316, 405, 488, 526].forEach((sx, i) => {
                if (Math.sin(Date.now() / 500 + i * 2) > -0.3) {
                    wCtx.fillRect(sx, 12 + (i % 3) * 14, 3, 3);
                }
            });

            wCtx.fillStyle = '#1b2e3b';
            for (let x = 0; x < 560; x += 6) {
                const mh = Math.floor(Math.abs(Math.sin(x * 0.011)) * 34 + Math.cos(x * 0.023) * 10);
                wCtx.fillRect(x, 114 - mh, 6, 40 + mh);
            }
            wCtx.fillStyle = '#152920';
            wCtx.fillRect(0, 120, 560, 18);
            wCtx.fillStyle = '#2d5738';
            wCtx.fillRect(0, 134, 560, 36);
            wCtx.fillStyle = '#9c835e';
            wCtx.fillRect(0, 142, 560, 7);
            wCtx.fillStyle = '#635037';
            wCtx.fillRect(0, 149, 560, 3);

            [52, 114, 434, 498].forEach((tx, idx) => {
                const hOff = (idx % 2) * 10;
                wCtx.fillStyle = '#261a14';
                wCtx.fillRect(tx - 3, 118, 9, 20);
                for (let t = 0; t < 4; t++) {
                    const rw = 24 - t * 5;
                    wCtx.fillStyle = t % 2 === 0 ? '#11261b' : '#1b3d2a';
                    wCtx.fillRect(tx - rw, 116 - t * 14 - hOff, rw * 2 + 3, 15);
                    wCtx.fillStyle = '#2d5c3e';
                    wCtx.fillRect(tx - rw, 116 - t * 14 - hOff, rw, 9);
                }
            });

            const flicker = (Math.floor(Date.now() / 130) % 2) * 3;
            drawPixelGlow(wCtx, 366, 128, 56, '255, 178, 72', 0.42);
            wCtx.fillStyle = '#4a3222';
            wCtx.fillRect(352, 138, 28, 5);
            wCtx.fillStyle = '#54636e';
            wCtx.fillRect(348, 140, 6, 4);
            wCtx.fillRect(378, 140, 6, 4);
            wCtx.fillStyle = '#e05a47';
            wCtx.fillRect(358, 123 - flicker, 16, 16 + flicker);
            wCtx.fillStyle = '#ffd166';
            wCtx.fillRect(362, 129, 8, 10);
            wCtx.fillStyle = '#fff8cc';
            wCtx.fillRect(365, 133, 3, 5);

            drawCharacterSprite(wCtx, 232, 144, 3, appearance, step, { showPlayerArrow: true });

            welcomeAnimId = requestAnimationFrame(drawWelcomeAnim);
        };
        drawWelcomeAnim();
    }

    const cleanupKeys = bindModalKeys({
        onConfirm: () => {
            stopAll();
            callbacks.onStartCreator();
        },
        onCancel: () => {
            stopAll();
            callbacks.onStartCreator();
        }
    });

    container.querySelector('#btn-welcome-lang-de')?.addEventListener('click', () => {
        stopAll();
        setLanguage('de');
        callbacks.onLanguageChange('de');
    });
    container.querySelector('#btn-welcome-lang-en')?.addEventListener('click', () => {
        stopAll();
        setLanguage('en');
        callbacks.onLanguageChange('en');
    });
    container.querySelector('#btn-welcome-create')?.addEventListener('click', () => {
        stopAll();
        callbacks.onStartCreator();
    });

    return stopAll;
}

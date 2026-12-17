import {
    APPEARANCE_PRESETS,
    createRandomAppearance,
    getBodyTypeLabel,
    getHairStyleLabel
} from '../../domain/appearance';
import type { BodyGenderStyle, PlayerAppearance } from '../../domain/types';
import { drawCharacterSprite } from '../../entities/PlayerSpriteRenderer';
import { tr } from '../../i18n/i18n';
import { getLightSliderBg, getSatSliderBg, hexToHsl, hslToHex } from '../../utils/color';
import { bindModalKeys, renderModalKeyFooter } from '../modals/modalKeyboard';

type ColorAppearanceKey = 'skinTone' | 'hairColor' | 'jacketColor' | 'pantsColor' | 'packColor' | 'shoeColor';

export interface CharacterCreatorCallbacks {
    onChange: (appearance: PlayerAppearance) => void;
    onSave: (appearance: PlayerAppearance) => void;
    onCancel?: () => void;
}

/**
 * Hiker character creator with real-time HSL sliders, quick presets, distinct
 * female/male/diverse silhouettes, hairstyle carousel, live P=5 preview, and unified SPACE/ESC keys.
 */
export function renderCharacterCreatorModal(
    container: HTMLElement,
    appearance: PlayerAppearance,
    isFirstTimeOnboarding: boolean,
    callbacks: CharacterCreatorCallbacks
): () => void {
    let previewAnimId = 0;
    let isDisposed = false;

    const finishSave = () => {
        if (isDisposed) return;
        isDisposed = true;
        cancelAnimationFrame(previewAnimId);
        cleanupKeys();
        callbacks.onSave(appearance);
    };

    const finishCancel = () => {
        if (isDisposed) return;
        isDisposed = true;
        cancelAnimationFrame(previewAnimId);
        cleanupKeys();
        if (!isFirstTimeOnboarding && callbacks.onCancel) {
            callbacks.onCancel();
        } else {
            callbacks.onSave(appearance);
        }
    };

    const cleanupKeys = bindModalKeys({
        onConfirm: finishSave,
        onCancel: isFirstTimeOnboarding ? undefined : finishCancel
    });

    const render = () => {
        cancelAnimationFrame(previewAnimId);

        const bodyBtns = APPEARANCE_PRESETS.bodyTypes.map(b => {
            const active = appearance.bodyType === b.id;
            return `<button class="cc-body-btn pixel-btn" data-val="${b.id}" style="
                flex: 1; min-width: 0; padding: 9px 4px; cursor: pointer; font-family: inherit; font-size: 14px; font-weight: 700;
                border: 3px solid ${active ? '#ffd166' : 'rgba(255,255,255,0.22)'};
                background: ${active ? '#f4b942' : '#141c18'};
                color: ${active ? '#090d0b' : '#ffffff'};
            ">${getBodyTypeLabel(b.id)}</button>`;
        }).join('');

        const currentHairIdx = Math.max(0, APPEARANCE_PRESETS.hairStyles.findIndex(h => h.style === appearance.hairStyle));
        const currentHairObj = APPEARANCE_PRESETS.hairStyles[currentHairIdx] || APPEARANCE_PRESETS.hairStyles[0];

        const colorCategories: {
            prop: ColorAppearanceKey;
            title: string;
            presets: { color: string; label: string }[];
        }[] = [
            { prop: 'skinTone', title: tr('1. HAUTFARBE', '1. SKIN TONE'), presets: APPEARANCE_PRESETS.skinTones },
            { prop: 'hairColor', title: tr('2. HAARE / KOPF', '2. HAIR / HEAD'), presets: APPEARANCE_PRESETS.hairColors },
            { prop: 'jacketColor', title: tr('3. JACKENFARBE', '3. JACKET'), presets: APPEARANCE_PRESETS.jacketColors },
            { prop: 'pantsColor', title: tr('4. HOSENFARBE', '4. PANTS'), presets: APPEARANCE_PRESETS.pantsColors },
            { prop: 'packColor', title: tr('5. RUCKSACKFARBE', '5. BACKPACK'), presets: APPEARANCE_PRESETS.packColors },
            { prop: 'shoeColor', title: tr('6. SCHUHFARBE', '6. SHOES'), presets: APPEARANCE_PRESETS.shoeColors }
        ];

        const colorPickerBlocksHtml = colorCategories.map(cat => {
            const hexVal = appearance[cat.prop] || '#8d5524';
            const hsl = hexToHsl(hexVal);
            const satBg = getSatSliderBg(hsl.h, hsl.l);
            const lightBg = getLightSliderBg(hsl.h, hsl.s);

            const presetDots = cat.presets.map(p => `
                <button class="cc-preset-dot" data-prop="${cat.prop}" data-hex="${p.color}" title="${p.label}" style="
                    width: 20px; height: 20px; flex-shrink: 0; border-radius: 4px; cursor: pointer;
                    background: ${p.color};
                    border: 2px solid rgba(255,255,255,0.45);
                "></button>
            `).join('');

            return `
                <div class="trail-well" style="min-width: 0; overflow: hidden; padding: 10px 12px;">
                    <div style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 6px; margin-bottom: 8px;">
                        <div style="display: flex; align-items: center; gap: 8px; min-width: 0;">
                            <span id="swatch-${cat.prop}" style="
                                display: inline-block; flex-shrink: 0; width: 22px; height: 22px; border-radius: 4px;
                                background: ${hexVal}; border: 2px solid #ffffff;
                            "></span>
                            <span style="font-size: 13px; font-weight: 700; color: #ffd166; white-space: nowrap;">${cat.title}</span>
                        </div>
                        <div style="display: flex; flex-wrap: wrap; gap: 4px;">${presetDots}</div>
                    </div>

                    <div style="display: flex; flex-direction: column; gap: 5px; font-size: 12px; font-weight: 700; color: #cbd9de;">
                        <div style="display: flex; align-items: center; gap: 8px; min-width: 0;">
                            <span style="width: 18px; flex-shrink: 0; color: #ffffff;">${tr('F:', 'H:')}</span>
                            <input type="range" class="hsl-slider" data-prop="${cat.prop}" data-chan="h" min="0" max="360" value="${hsl.h}" style="
                                flex: 1; min-width: 0; height: 10px; border-radius: 4px; appearance: none; cursor: pointer;
                                background: linear-gradient(90deg, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%);
                            ">
                            <span id="val-${cat.prop}-h" style="width: 28px; flex-shrink: 0; text-align: right; color: #ffd166;">${hsl.h}</span>
                        </div>

                        <div style="display: flex; align-items: center; gap: 8px; min-width: 0;">
                            <span style="width: 18px; flex-shrink: 0; color: #ffffff;">S:</span>
                            <input type="range" class="hsl-slider" data-prop="${cat.prop}" data-chan="s" min="0" max="100" value="${hsl.s}" style="
                                flex: 1; min-width: 0; height: 10px; border-radius: 4px; appearance: none; cursor: pointer;
                                background: ${satBg};
                            ">
                            <span id="val-${cat.prop}-s" style="width: 28px; flex-shrink: 0; text-align: right; color: #ffd166;">${hsl.s}</span>
                        </div>

                        <div style="display: flex; align-items: center; gap: 8px; min-width: 0;">
                            <span style="width: 18px; flex-shrink: 0; color: #ffffff;">${tr('H:', 'L:')}</span>
                            <input type="range" class="hsl-slider" data-prop="${cat.prop}" data-chan="l" min="12" max="90" value="${hsl.l}" style="
                                flex: 1; min-width: 0; height: 10px; border-radius: 4px; appearance: none; cursor: pointer;
                                background: ${lightBg};
                            ">
                            <span id="val-${cat.prop}-l" style="width: 28px; flex-shrink: 0; text-align: right; color: #ffd166;">${hsl.l}</span>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        container.innerHTML = `
            <div class="menu-backdrop" style="z-index: 50;">
                <div class="pixel-panel trail-dialog" style="
                    border-color: #ffd166;
                    max-width: 1080px;
                    width: 96%;
                    max-height: 94vh;
                    overflow-y: auto;
                    overflow-x: hidden;
                ">
                    <div class="trail-header" style="align-items: center;">
                        <div>
                            <div class="trail-kicker" style="color: #a3d977;">🏔️ RUSH &amp; REST</div>
                            <div class="trail-title" style="color: #ffd166; font-size: 26px;">
                                ${isFirstTimeOnboarding ? tr('ERSTELLE DEINE WANDER-FIGUR', 'CREATE YOUR HIKER') : tr('CHARAKTER ANPASSEN', 'CUSTOMIZE HIKER')}
                            </div>
                            <div class="trail-subtitle">
                                ${tr('Wähle Stil, Frisur und mische jede Farbe stufenlos per Regler!', 'Choose style, hairstyle & blend every color smoothly via sliders!')}
                            </div>
                        </div>
                        <button id="btn-random-char" class="pixel-btn trail-secondary-btn" style="width: auto; padding: 10px 16px; font-size: 16px;">
                            🎲 ${tr('ZUFALLS-LOOK', 'RANDOM LOOK')}
                        </button>
                    </div>

                    <div style="display: flex; gap: 18px; align-items: stretch; flex-wrap: wrap;">
                        <div class="trail-well" style="
                            width: 274px;
                            max-width: 100%;
                            flex-shrink: 0;
                            border-color: #6b4c30;
                            padding: 14px;
                            display: flex;
                            flex-direction: column;
                            justify-content: space-between;
                        ">
                            <div style="
                                background: linear-gradient(180deg, #162a36 0%, #244734 74%, #3d2b22 74%, #1c1510 100%);
                                border: 2px solid rgba(255,255,255,0.18);
                                border-radius: 4px;
                                display: flex;
                                flex-direction: column;
                                align-items: center;
                                padding: 10px;
                            ">
                                <canvas id="charPreviewCanvas" width="190" height="200"></canvas>
                            </div>

                            <div style="margin-top: 12px;">
                                <div style="display: flex; gap: 6px;">${bodyBtns}</div>
                            </div>

                            <div style="margin-top: 12px;">
                                <div style="font-size: 13px; color: #ffd166; font-weight: 700; margin-bottom: 6px; text-align: center;">
                                    ${tr('FRISUR / KOPF', 'HAIR / HEADGEAR')} (${currentHairIdx + 1}/${APPEARANCE_PRESETS.hairStyles.length})
                                </div>
                                <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px;">
                                    <button id="btn-hair-prev" class="pixel-btn" style="
                                        width: 42px; height: 40px; border: 2px solid #ffd166;
                                        background: #18221c; color: #ffd166; font-size: 18px; font-weight: 700; cursor: pointer;
                                    ">◀</button>
                                    <div style="flex: 1; text-align: center; font-size: 17px; font-weight: 700; color: #ffffff;">
                                        ${getHairStyleLabel(currentHairObj.style)}
                                    </div>
                                    <button id="btn-hair-next" class="pixel-btn" style="
                                        width: 42px; height: 40px; border: 2px solid #ffd166;
                                        background: #18221c; color: #ffd166; font-size: 18px; font-weight: 700; cursor: pointer;
                                    ">▶</button>
                                </div>
                            </div>
                        </div>

                        <div style="
                            flex: 1;
                            min-width: 300px;
                            display: grid;
                            grid-template-columns: repeat(2, minmax(0, 1fr));
                            gap: 10px;
                        ">
                            ${colorPickerBlocksHtml}
                        </div>
                    </div>

                    <div style="margin-top: 16px; display: flex; gap: 12px; flex-wrap: wrap;">
                        ${!isFirstTimeOnboarding ? `
                            <button id="btn-cancel-creator" class="pixel-btn trail-secondary-btn" style="flex: 0.42; min-width: 160px;">
                                <span>✕ ${tr('ABBRECHEN', 'CANCEL')}</span>
                                <kbd class="trail-keycap-dark">ESC</kbd>
                            </button>
                        ` : ''}
                        <button id="btn-save-creator" class="pixel-btn trail-primary-btn" style="flex: 1; min-width: 240px;">
                            <span>${isFirstTimeOnboarding ? tr('🎓 SPEICHERN & INTRO-TOUR STARTEN', '🎓 SAVE & START INTRO TRAIL') : tr('✓ SPEICHERN & ZUR KARTE', '✓ SAVE & BACK TO MAP')}</span>
                            <kbd class="trail-keycap-dark">SPACE</kbd>
                        </button>
                    </div>

                    ${renderModalKeyFooter(
                        isFirstTimeOnboarding ? tr('Speichern & Weiter', 'Save & Continue') : tr('Speichern', 'Save'),
                        isFirstTimeOnboarding ? null : tr('Abbrechen', 'Cancel')
                    )}
                </div>
            </div>
        `;

        const prevCanvas = container.querySelector('#charPreviewCanvas') as HTMLCanvasElement | null;
        if (prevCanvas) {
            const pCtx = prevCanvas.getContext('2d')!;
            let previewStep = 0;
            const renderPreview = () => {
                if (isDisposed || !document.getElementById('charPreviewCanvas')) return;
                previewStep += 0.09;
                pCtx.clearRect(0, 0, prevCanvas.width, prevCanvas.height);
                pCtx.imageSmoothingEnabled = false;

                pCtx.fillStyle = '#9c8562';
                pCtx.fillRect(15, 160, 160, 6);
                pCtx.fillStyle = '#4f7d4d';
                pCtx.fillRect(15, 166, 160, 6);
                pCtx.fillStyle = '#3d2b22';
                pCtx.fillRect(15, 172, 160, 18);

                drawCharacterSprite(pCtx, 95, 161, 5, appearance, previewStep, {
                    showPlayerArrow: false
                });

                previewAnimId = requestAnimationFrame(renderPreview);
            };
            renderPreview();
        }

        container.querySelectorAll('.cc-body-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const val = ((btn as HTMLElement).getAttribute('data-val') || 'FEMALE') as BodyGenderStyle;
                appearance.bodyType = val;
                callbacks.onChange(appearance);
                render();
            });
        });

        container.querySelector('#btn-hair-prev')?.addEventListener('click', () => {
            const styles = APPEARANCE_PRESETS.hairStyles;
            appearance.hairStyle = styles[(currentHairIdx - 1 + styles.length) % styles.length].style;
            callbacks.onChange(appearance);
            render();
        });

        container.querySelector('#btn-hair-next')?.addEventListener('click', () => {
            const styles = APPEARANCE_PRESETS.hairStyles;
            appearance.hairStyle = styles[(currentHairIdx + 1) % styles.length].style;
            callbacks.onChange(appearance);
            render();
        });

        container.querySelectorAll('.hsl-slider').forEach(slider => {
            slider.addEventListener('input', () => {
                const prop = (slider as HTMLElement).getAttribute('data-prop') as ColorAppearanceKey | null;
                if (!prop) return;

                const hInput = container.querySelector(`.hsl-slider[data-prop="${prop}"][data-chan="h"]`) as HTMLInputElement;
                const sInput = container.querySelector(`.hsl-slider[data-prop="${prop}"][data-chan="s"]`) as HTMLInputElement;
                const lInput = container.querySelector(`.hsl-slider[data-prop="${prop}"][data-chan="l"]`) as HTMLInputElement;

                const h = parseInt(hInput.value, 10) || 0;
                const s = parseInt(sInput.value, 10) || 0;
                const l = parseInt(lInput.value, 10) || 50;

                const newHex = hslToHex(h, s, l);
                appearance[prop] = newHex;

                const hLabel = document.getElementById(`val-${prop}-h`);
                const sLabel = document.getElementById(`val-${prop}-s`);
                const lLabel = document.getElementById(`val-${prop}-l`);
                const swatch = document.getElementById(`swatch-${prop}`);

                if (hLabel) hLabel.textContent = h.toString();
                if (sLabel) sLabel.textContent = s.toString();
                if (lLabel) lLabel.textContent = l.toString();
                if (swatch) swatch.style.background = newHex;

                sInput.style.background = getSatSliderBg(h, l);
                lInput.style.background = getLightSliderBg(h, s);

                callbacks.onChange(appearance);
            });
        });

        container.querySelectorAll('.cc-preset-dot').forEach(dot => {
            dot.addEventListener('click', () => {
                const prop = (dot as HTMLElement).getAttribute('data-prop') as ColorAppearanceKey | null;
                const hex = (dot as HTMLElement).getAttribute('data-hex') || '#ffffff';
                if (prop) {
                    appearance[prop] = hex;
                    callbacks.onChange(appearance);
                    render();
                }
            });
        });

        container.querySelector('#btn-random-char')?.addEventListener('click', () => {
            Object.assign(appearance, createRandomAppearance());
            callbacks.onChange(appearance);
            render();
        });

        container.querySelector('#btn-save-creator')?.addEventListener('click', finishSave);
        container.querySelector('#btn-cancel-creator')?.addEventListener('click', finishCancel);
    };

    render();

    return () => {
        isDisposed = true;
        cancelAnimationFrame(previewAnimId);
        cleanupKeys();
    };
}

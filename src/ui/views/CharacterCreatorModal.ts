import { PIXEL_UI_FONT } from '../../config/gameConfig';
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

type ColorAppearanceKey = 'skinTone' | 'hairColor' | 'jacketColor' | 'pantsColor' | 'packColor' | 'shoeColor';

export interface CharacterCreatorCallbacks {
    onChange: (appearance: PlayerAppearance) => void;
    onSave: (appearance: PlayerAppearance) => void;
}

/**
 * Stardew-Valley-inspired hiker character creator with real-time HSL color sliders,
 * quick preset swatches, body type / hairstyle selectors, and animated live sprite preview.
 * Returns a cleanup callback to stop the preview animation frame.
 */
export function renderCharacterCreatorModal(
    container: HTMLElement,
    appearance: PlayerAppearance,
    isFirstTimeOnboarding: boolean,
    callbacks: CharacterCreatorCallbacks
): () => void {
    let previewAnimId = 0;
    let isDisposed = false;

    const render = () => {
        cancelAnimationFrame(previewAnimId);

        const bodyBtns = APPEARANCE_PRESETS.bodyTypes.map(b => {
            const active = appearance.bodyType === b.id;
            return `<button class="cc-body-btn" data-val="${b.id}" style="
                flex: 1; min-width: 0; padding: 9px 4px; border-radius: 8px; cursor: pointer; font-family: inherit; font-size: 14px; font-weight: 900;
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
                    width: 20px; height: 20px; flex-shrink: 0; border-radius: 5px; cursor: pointer;
                    background: ${p.color};
                    border: 2px solid rgba(255,255,255,0.45);
                "></button>
            `).join('');

            return `
                <div style="
                    min-width: 0;
                    overflow: hidden;
                    background: #121a16;
                    border: 2px solid rgba(255,255,255,0.16);
                    border-radius: 10px;
                    padding: 10px 12px;
                ">
                    <div style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 6px; margin-bottom: 8px;">
                        <div style="display: flex; align-items: center; gap: 8px; min-width: 0;">
                            <span id="swatch-${cat.prop}" style="
                                display: inline-block; flex-shrink: 0; width: 24px; height: 24px; border-radius: 6px;
                                background: ${hexVal}; border: 2px solid #ffffff;
                            "></span>
                            <span style="font-size: 14px; font-weight: 900; color: #ffd166; white-space: nowrap;">${cat.title}</span>
                        </div>
                        <div style="display: flex; flex-wrap: wrap; gap: 4px;">${presetDots}</div>
                    </div>

                    <div style="display: flex; flex-direction: column; gap: 5px; font-size: 13px; font-weight: 800; color: #cbd9de;">
                        <div style="display: flex; align-items: center; gap: 8px; min-width: 0;">
                            <span style="width: 20px; flex-shrink: 0; color: #ffffff;">${tr('F:', 'H:')}</span>
                            <input type="range" class="hsl-slider" data-prop="${cat.prop}" data-chan="h" min="0" max="360" value="${hsl.h}" style="
                                flex: 1; min-width: 0; height: 10px; border-radius: 5px; appearance: none; cursor: pointer;
                                background: linear-gradient(90deg, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%);
                            ">
                            <span id="val-${cat.prop}-h" style="width: 30px; flex-shrink: 0; text-align: right; color: #ffd166;">${hsl.h}</span>
                        </div>

                        <div style="display: flex; align-items: center; gap: 8px; min-width: 0;">
                            <span style="width: 20px; flex-shrink: 0; color: #ffffff;">S:</span>
                            <input type="range" class="hsl-slider" data-prop="${cat.prop}" data-chan="s" min="0" max="100" value="${hsl.s}" style="
                                flex: 1; min-width: 0; height: 10px; border-radius: 5px; appearance: none; cursor: pointer;
                                background: ${satBg};
                            ">
                            <span id="val-${cat.prop}-s" style="width: 30px; flex-shrink: 0; text-align: right; color: #ffd166;">${hsl.s}</span>
                        </div>

                        <div style="display: flex; align-items: center; gap: 8px; min-width: 0;">
                            <span style="width: 20px; flex-shrink: 0; color: #ffffff;">${tr('H:', 'L:')}</span>
                            <input type="range" class="hsl-slider" data-prop="${cat.prop}" data-chan="l" min="12" max="90" value="${hsl.l}" style="
                                flex: 1; min-width: 0; height: 10px; border-radius: 5px; appearance: none; cursor: pointer;
                                background: ${lightBg};
                            ">
                            <span id="val-${cat.prop}-l" style="width: 30px; flex-shrink: 0; text-align: right; color: #ffd166;">${hsl.l}</span>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        container.innerHTML = `
            <div class="menu-backdrop" style="padding: 16px; z-index: 50; background: rgba(0,0,0,0.84);">
                <div class="pixel-panel" style="
                    max-width: 1080px;
                    width: 96%;
                    max-height: 94vh;
                    overflow-y: auto;
                    overflow-x: hidden;
                    padding: 24px 28px;
                    border: 4px solid #ffd166;
                    background: #090d0b;
                    font-family: ${PIXEL_UI_FONT};
                    text-align: left;
                ">
                    <div style="display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; margin-bottom: 16px;">
                        <div>
                            <div style="font-size: 28px; font-weight: 900; color: #ffd166;">
                                ${isFirstTimeOnboarding ? tr('🥾 ERSTELLE DEINE WANDER-FIGUR', '🥾 CREATE YOUR HIKER') : tr('👕 CHARAKTER ANPASSEN', '👕 CUSTOMIZE HIKER')}
                            </div>
                            <div style="font-size: 15px; font-weight: 800; color: #a3d977;">
                                ${tr('Wähle Körperform, Frisur und mische jede Farbe stufenlos per Regler!', 'Choose body shape, hairstyle & blend every color smoothly via sliders!')}
                            </div>
                        </div>
                        <button id="btn-random-char" style="
                            padding: 12px 18px; border-radius: 10px; border: 3px solid #8cb369;
                            background: #142219; color: #a3d977;
                            font-family: inherit; font-size: 17px; font-weight: 900; cursor: pointer;
                        ">🎲 ${tr('ZUFALLS-LOOK', 'RANDOM LOOK')}</button>
                    </div>

                    <div style="display: flex; gap: 20px; align-items: stretch; flex-wrap: wrap;">
                        <div style="
                            width: 274px;
                            max-width: 100%;
                            flex-shrink: 0;
                            background: #121a16;
                            border: 3px solid #6b4c30;
                            border-radius: 12px;
                            padding: 16px;
                            display: flex;
                            flex-direction: column;
                            justify-content: space-between;
                        ">
                            <div style="
                                background: linear-gradient(180deg, #162a36 0%, #244734 74%, #3d2b22 74%, #1c1510 100%);
                                border: 2px solid rgba(255,255,255,0.18);
                                border-radius: 10px;
                                display: flex;
                                flex-direction: column;
                                align-items: center;
                                padding: 10px;
                            ">
                                <canvas id="charPreviewCanvas" width="190" height="200"></canvas>
                            </div>

                            <div style="margin-top: 12px;">
                                <div style="font-size: 14px; color: #ffd166; font-weight: 900; margin-bottom: 6px; text-align: center;">
                                    ${tr('KÖRPERFORM', 'BODY TYPE')}
                                </div>
                                <div style="display: flex; gap: 6px;">${bodyBtns}</div>
                            </div>

                            <div style="margin-top: 12px;">
                                <div style="font-size: 14px; color: #ffd166; font-weight: 900; margin-bottom: 6px; text-align: center;">
                                    ${tr('FRISUR / KOPF', 'HAIR / HEADGEAR')} (${currentHairIdx + 1}/${APPEARANCE_PRESETS.hairStyles.length})
                                </div>
                                <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px;">
                                    <button id="btn-hair-prev" style="
                                        width: 44px; height: 42px; border-radius: 8px; border: 2px solid #ffd166;
                                        background: #18221c; color: #ffd166; font-size: 20px; font-weight: 900; cursor: pointer;
                                    ">◀</button>
                                    <div style="flex: 1; text-align: center; font-size: 18px; font-weight: 900; color: #ffffff;">
                                        ${getHairStyleLabel(currentHairObj.style)}
                                    </div>
                                    <button id="btn-hair-next" style="
                                        width: 44px; height: 42px; border-radius: 8px; border: 2px solid #ffd166;
                                        background: #18221c; color: #ffd166; font-size: 20px; font-weight: 900; cursor: pointer;
                                    ">▶</button>
                                </div>
                            </div>
                        </div>

                        <div style="
                            flex: 1;
                            min-width: 300px;
                            display: grid;
                            grid-template-columns: repeat(2, minmax(0, 1fr));
                            gap: 12px;
                        ">
                            ${colorPickerBlocksHtml}
                        </div>
                    </div>

                    <button id="btn-save-creator" style="
                        margin-top: 18px; width: 100%; padding: 16px; border-radius: 12px;
                        border: 3px solid #fff3b0; background: linear-gradient(180deg, #f4b942 0%, #c47335 100%);
                        color: #090d0b; font-family: inherit; font-size: 21px; font-weight: 900; cursor: pointer;
                        box-shadow: 0 5px 0 #5c3412;
                    ">
                        ${isFirstTimeOnboarding ? tr('✓ CHARAKTER SPEICHERN & ABENTEUER BEGINNEN!', '✓ SAVE CHARACTER & START ADVENTURE!') : tr('✓ SPEICHERN & ZURÜCK ZUR KARTE', '✓ SAVE & BACK TO MAP')}
                    </button>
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

                pCtx.fillStyle = '#58875a';
                pCtx.fillRect(15, 158, 160, 10);
                pCtx.fillStyle = '#3d2b22';
                pCtx.fillRect(15, 168, 160, 22);

                drawCharacterSprite(pCtx, 95, 158, 10, appearance, previewStep, {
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

        container.querySelector('#btn-save-creator')?.addEventListener('click', () => {
            isDisposed = true;
            cancelAnimationFrame(previewAnimId);
            callbacks.onSave(appearance);
        });
    };

    render();

    return () => {
        isDisposed = true;
        cancelAnimationFrame(previewAnimId);
    };
}

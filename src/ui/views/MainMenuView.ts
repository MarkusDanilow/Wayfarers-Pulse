import { renderAlpineVersionPlaque } from '../../config/appVersion';
import { PIXEL_UI_FONT } from '../../config/gameConfig';
import { EventGenerator } from '../../domain/EventGenerator';
import { getBodyTypeLabel, getHairStyleLabel } from '../../domain/appearance';
import { getFieldGuideCompletion, type FieldGuideProgress } from '../../domain/fieldGuide';
import { computeLoadoutStats, type PackLoadout } from '../../domain/gearCatalog';
import { getSignatureLandmarkName } from '../../domain/signatureLandmarks';
import { buildStageForecast } from '../../domain/stageForecast';
import { getTrailFamilySummary, type TrailFamilyProgress } from '../../domain/trailFamily';
import { MAX_UPGRADE_LEVEL, computeUpgradeMetrics, getUpgradeCost } from '../../domain/upgrades';
import type { HikingEventConfig, PlayerAppearance, PlayerUpgrades } from '../../domain/types';
import { getLanguage, tr } from '../../i18n/i18n';
import { bindModalKeys } from '../modals/modalKeyboard';
import type { JournalTab } from './PhotoGalleryModal';
import type { MapNodeCoord } from './WorldMapRenderer';

export interface MainMenuViewState {
    playerLevel: number;
    selectedMapLevel: number;
    trailPoints: number;
    stageStars: Readonly<Record<number, number>>;
    appearance: PlayerAppearance;
    upgrades: PlayerUpgrades;
    defaultLoadout: PackLoadout;
    fieldGuide: FieldGuideProgress;
    trailFamily: TrailFamilyProgress;
    musicMuted: boolean;
    galleryPhotoCount: number;
    mapNodes: readonly MapNodeCoord[];
}

export interface MainMenuViewCallbacks {
    onSelectStage: (level: number) => void;
    onBuyUpgrade: (key: keyof PlayerUpgrades) => void;
    onToggleMusic: () => void;
    onToggleLanguage: () => void;
    onOpenGallery: (tab?: JournalTab) => void;
    onOpenDefaultPackEditor: () => void;
    onOpenCreator: () => void;
    onOpenTourPackEditor: (eventConfig: HikingEventConfig) => void;
    onQuickStartEvent: (eventConfig: HikingEventConfig) => void;
    onStartFreeWalk: () => void;
    onStartIntro?: () => void;
}

function renderLevelBadge(level: number): string {
    const segments = 6;
    const filled = Math.max(1, Math.min(segments, Math.round((level / MAX_UPGRADE_LEVEL) * segments)));
    let pips = '<span class="trail-pip-row" style="margin-left: 6px;">';
    for (let i = 1; i <= segments; i++) {
        pips += `<span class="trail-pip ${i <= filled ? 'trail-pip--filled' : ''}"></span>`;
    }
    pips += '</span>';
    return `<span style="font-size: 12px; color: #ffd166; margin-left: 4px;">Lv.${level}</span>${pips}`;
}

export function renderMainMenuView(
    container: HTMLElement,
    state: MainMenuViewState,
    callbacks: MainMenuViewCallbacks
): () => void {
    const activeEvent = EventGenerator.getEventForLevel(state.selectedMapLevel);
    const biomeInfo = EventGenerator.getBiomeInfoForLevel(state.selectedMapLevel);
    const cutoffStr = EventGenerator.formatCutoffHours(activeEvent.maxTimeSeconds);
    const earnedStars = state.stageStars[state.selectedMapLevel] || 0;
    const starDisplay = earnedStars > 0
        ? '★'.repeat(earnedStars) + '☆'.repeat(3 - earnedStars)
        : '☆☆☆';

    const bodyLabel = getBodyTypeLabel(state.appearance.bodyType);
    const hairLabel = getHairStyleLabel(state.appearance.hairStyle);
    const lang = getLanguage();
    const forecast = buildStageForecast(state.selectedMapLevel, activeEvent);
    const guideStats = getFieldGuideCompletion(state.fieldGuide);
    const familyStats = getTrailFamilySummary(state.trailFamily);
    const defaultStats = computeLoadoutStats(state.defaultLoadout, state.upgrades.packLevel);

    const nodesHtml = state.mapNodes.map((node) => {
        const lvl = node.level;
        const isCompleted = lvl < state.playerLevel || (state.stageStars[lvl] || 0) > 0;
        const isCurrent = lvl === state.playerLevel;
        const isSelected = lvl === state.selectedMapLevel;
        const isLocked = lvl > state.playerLevel;
        const stars = state.stageStars[lvl] || (lvl < state.playerLevel ? 2 : 0);

        const badgeAbove = isCompleted
            ? `<div style="color: #ffd166; font-size: 20px; letter-spacing: 2px; text-shadow: 0 3px 6px #000; margin-bottom: 3px;">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>`
            : (isCurrent
                ? `<div style="background: #ffd166; color: #090d0b; font-size: 13px; font-weight: 900; padding: 3px 10px; border-radius: 4px; margin-bottom: 4px; box-shadow: 0 3px 0 #000;">▼ ${tr('AKTUELL', 'CURRENT')}</div>`
                : `<div style="font-size: 18px; margin-bottom: 3px;">🔒</div>`);

        const bgCol = isSelected
            ? '#f4b942'
            : (isCompleted ? '#38663a' : (isCurrent ? '#9c5221' : '#181f24'));
        const borderCol = isSelected ? '#ffffff' : (isCompleted ? '#a3d977' : (isCurrent ? '#ffd166' : '#4a5661'));
        const textCol = isSelected ? '#090d0b' : (isLocked ? '#7a8b99' : '#ffffff');
        const scale = isSelected ? 'scale(1.18)' : 'scale(1.0)';
        const evt = EventGenerator.getEventForLevel(lvl);

        return `
            <div class="trail-node" data-lvl="${lvl}" data-locked="${isLocked}" style="
                position: absolute;
                left: ${node.nx * 100}%;
                top: ${node.ny * 100}%;
                transform: translate(-50%, -50%) ${scale};
                display: flex;
                flex-direction: column;
                align-items: center;
                cursor: ${isLocked ? 'not-allowed' : 'pointer'};
                opacity: ${isLocked ? '0.65' : '1'};
                transition: transform 0.12s ease;
                z-index: 10;
                user-select: none;
                font-family: ${PIXEL_UI_FONT};
            ">
                ${badgeAbove}
                <div style="
                    min-width: 84px;
                    padding: 7px 12px;
                    border-radius: 4px;
                    background: ${bgCol};
                    border: 3px solid ${borderCol};
                    box-shadow: ${isSelected ? '0 0 20px rgba(255, 209, 102, 0.85), 4px 4px 0 #120e0b' : '4px 4px 0 #120e0b'};
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                ">
                    <span style="font-size: 22px; font-weight: 700; color: ${textCol}; line-height: 1.05;">#${lvl}</span>
                    <span style="font-size: 13px; font-weight: 700; color: ${textCol};">${evt.distanceKm} KM</span>
                </div>
                <div style="width: 8px; height: 10px; background: #3d271d; border-left: 2px solid #5c4028;"></div>
            </div>
        `;
    }).join('');

    const m = computeUpgradeMetrics(state.upgrades);
    const cardioCurKm = m.cardioRangeBonusKm.toFixed(1).replace('.0', '');

    const upgradeRows = [
        {
            key: 'shoeLevel' as keyof PlayerUpgrades,
            icon: '🥾',
            name: tr('Trail-Schuhe', 'Trail Shoes'),
            lvl: state.upgrades.shoeLevel,
            desc: state.upgrades.shoeLevel >= MAX_UPGRADE_LEVEL
                ? tr(`MAX: -${m.shoeFrictionReductionPct}% Blasen & +Tempo`, `MAX: -${m.shoeFrictionReductionPct}% Blisters & +Pace`)
                : (state.upgrades.shoeLevel === 1
                    ? tr(`+1: -${m.shoeNextFrictionReductionPct}% Blasen & +Tempo`, `+1: -${m.shoeNextFrictionReductionPct}% Blisters & +Pace`)
                    : tr(`-${m.shoeFrictionReductionPct}% ➔ -${m.shoeNextFrictionReductionPct}% Blasen`, `-${m.shoeFrictionReductionPct}% ➔ -${m.shoeNextFrictionReductionPct}% Blisters`))
        },
        {
            key: 'cardioLevel' as keyof PlayerUpgrades,
            icon: '❤️',
            name: tr('VO2max / Puls', 'VO2max / Pulse'),
            lvl: state.upgrades.cardioLevel,
            desc: state.upgrades.cardioLevel >= MAX_UPGRADE_LEVEL
                ? tr(`MAX: -${m.cardioBpmDiscountDisplay} BPM & +${cardioCurKm} KM`, `MAX: -${m.cardioBpmDiscountDisplay} BPM & +${cardioCurKm} KM`)
                : (state.upgrades.cardioLevel === 1
                    ? tr(`+1: -${m.cardioNextBpmDiscountDisplay} BPM & +1,8 KM`, `+1: -${m.cardioNextBpmDiscountDisplay} BPM & +1.8 KM`)
                    : tr(`-${m.cardioBpmDiscountDisplay} BPM (+${cardioCurKm} KM) ➔ +1,8 KM`, `-${m.cardioBpmDiscountDisplay} BPM (+${cardioCurKm} KM) ➔ +1.8 KM`))
        },
        {
            key: 'packLevel' as keyof PlayerUpgrades,
            icon: '🎒',
            name: tr('Rucksack', 'Backpack'),
            lvl: state.upgrades.packLevel,
            desc: state.upgrades.packLevel >= MAX_UPGRADE_LEVEL
                ? tr(`MAX: -${m.packDrainDiscountPct}% Kraftverbrauch`, `MAX: -${m.packDrainDiscountPct}% Drain`)
                : (state.upgrades.packLevel === 1
                    ? tr(`+1: -${m.packNextDrainDiscountPct}% Kraftverbrauch`, `+1: -${m.packNextDrainDiscountPct}% Drain`)
                    : tr(`-${m.packDrainDiscountPct}% ➔ -${m.packNextDrainDiscountPct}% Verbrauch`, `-${m.packDrainDiscountPct}% ➔ -${m.packNextDrainDiscountPct}% Drain`))
        },
        {
            key: 'weatherLevel' as keyof PlayerUpgrades,
            icon: '🧥',
            name: tr('Wetterschutz', 'Weather Gear'),
            lvl: state.upgrades.weatherLevel,
            desc: state.upgrades.weatherLevel >= MAX_UPGRADE_LEVEL
                ? tr(`MAX: +${m.weatherResistPct}% Schutz & Bergab`, `MAX: +${m.weatherResistPct}% Guard & Downhill`)
                : (state.upgrades.weatherLevel === 1
                    ? tr(`+1: +${m.weatherNextResistPct}% Schutz & Bergab`, `+1: +${m.weatherNextResistPct}% Guard & Downhill`)
                    : tr(`+${m.weatherResistPct}% ➔ +${m.weatherNextResistPct}% Schutz`, `+${m.weatherResistPct}% ➔ +${m.weatherNextResistPct}% Guard`))
        }
    ].map(u => {
        const isMax = u.lvl >= MAX_UPGRADE_LEVEL;
        const cost = getUpgradeCost(u.lvl);
        const canAfford = !isMax && state.trailPoints >= cost;
        return `
            <div class="trail-well" style="
                display: flex;
                justify-content: space-between;
                align-items: center;
                gap: 8px;
                border-color: ${canAfford ? '#8cb369' : 'rgba(255,255,255,0.16)'};
                padding: 10px 12px;
            ">
                <div style="text-align: left; min-width: 0;">
                    <div style="font-size: 15px; font-weight: 700; color: #ffffff; margin-bottom: 3px; white-space: nowrap; display: flex; align-items: center;">
                        <span>${u.icon} ${u.name}</span>${renderLevelBadge(u.lvl)}
                    </div>
                    <div style="font-size: 12px; font-weight: 600; color: #a3d977; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${u.desc}</div>
                </div>
                <button class="btn-buy-upgrade pixel-btn" data-ukey="${u.key}" ${canAfford ? '' : 'disabled'} style="
                    white-space: nowrap;
                    padding: 7px 10px;
                    border: 2px solid ${canAfford ? '#ffd166' : '#3d4a41'};
                    background: ${canAfford ? '#f4b942' : '#18221c'};
                    color: ${canAfford ? '#090d0b' : '#7a8b99'};
                    font-size: 13px;
                    font-weight: 700;
                    cursor: ${canAfford ? 'pointer' : 'not-allowed'};
                ">
                    ${isMax ? 'MAX' : `+1 (${cost} TP)`}
                </button>
            </div>
        `;
    }).join('');

    container.innerHTML = `
        <div style="
            position: relative;
            width: 100vw;
            height: 100vh;
            overflow: hidden;
            font-family: ${PIXEL_UI_FONT};
            pointer-events: auto;
        ">
            <div style="
                position: absolute;
                top: 18px;
                left: 24px;
                right: 24px;
                display: flex;
                justify-content: space-between;
                align-items: center;
                z-index: 20;
            ">
                <div class="pixel-panel" style="
                    position: relative;
                    background: #0a100d;
                    border: 3px solid #6b4c30;
                    padding: 10px 14px;
                    display: flex;
                    align-items: center;
                    gap: 10px;
                ">
                    <div style="display: flex; align-items: center; gap: 10px; white-space: nowrap;">
                        <img src="/rush-and-rest-icon.png" alt="Rush & Rest" style="width: 40px; height: 40px; image-rendering: pixelated; flex-shrink: 0; display: block;">
                        <div>
                            <div style="font-size: 21px; font-weight: 700; color: #ffd166; letter-spacing: 1px; line-height: 1.05;">
                                RUSH &amp; REST
                            </div>
                            <div style="font-size: 13px; font-weight: 600; color: ${biomeInfo.color}; margin-top: 2px;">
                                ${biomeInfo.icon} ${biomeInfo.name} · ${tr('Etappe', 'Stage')} ${state.playerLevel}/100
                            </div>
                        </div>
                    </div>

                    <div class="trail-well" style="border-color: #ffd166; padding: 5px 11px; text-align: center; white-space: nowrap;">
                        <div style="font-size: 10px; color: #cbd9de; font-weight: 700;">${tr('TRAIL-PUNKTE', 'TRAIL POINTS')}</div>
                        <div style="font-size: 18px; font-weight: 700; color: #ffd166;">🏅 ${state.trailPoints} TP</div>
                    </div>

                    <button id="btn-open-gallery" class="pixel-btn" style="
                        background: #141c18;
                        border: 2px solid #7cd1ff;
                        padding: 9px 11px;
                        color: #7cd1ff;
                        font-size: 13px;
                        font-weight: 700;
                        cursor: pointer;
                        white-space: nowrap;
                    ">
                        📷 ${tr('ALBUM', 'ALBUM')}${state.galleryPhotoCount > 0 ? ` (${state.galleryPhotoCount})` : ''}
                    </button>

                    <button id="btn-open-guide" class="pixel-btn" style="
                        background: #141c18;
                        border: 2px solid #ffd166;
                        padding: 9px 11px;
                        color: #ffd166;
                        font-size: 13px;
                        font-weight: 700;
                        cursor: pointer;
                        white-space: nowrap;
                    ">
                        📖 ${guideStats.discovered}/${guideStats.total}
                    </button>

                    <button id="btn-open-family" class="pixel-btn" style="
                        background: #141c18;
                        border: 2px solid #ff9f43;
                        padding: 9px 11px;
                        color: #ff9f43;
                        font-size: 13px;
                        font-weight: 700;
                        cursor: pointer;
                        white-space: nowrap;
                    ">
                        🤝 ${familyStats.metCount}/${familyStats.totalCount}
                    </button>

                    <button id="btn-toggle-music" class="pixel-btn" style="
                        background: #141c18;
                        border: 2px solid ${state.musicMuted ? '#4a5661' : '#8cb369'};
                        padding: 9px 11px;
                        color: ${state.musicMuted ? '#7a8b99' : '#a3d977'};
                        font-size: 13px;
                        font-weight: 700;
                        cursor: pointer;
                    ">
                        ${state.musicMuted ? '🔇' : '🎵'}
                    </button>

                    <button id="btn-start-intro" class="pixel-btn" style="
                        background: #141c18;
                        border: 2px solid #a3d977;
                        padding: 9px 11px;
                        color: #a3d977;
                        font-size: 13px;
                        font-weight: 700;
                        cursor: pointer;
                        white-space: nowrap;
                    ">
                        🎓 ${tr('INTRO', 'INTRO')}
                    </button>

                    <button id="btn-toggle-lang" class="pixel-btn" style="
                        background: #141c18;
                        border: 2px solid #ffd166;
                        padding: 9px 11px;
                        color: #ffd166;
                        font-size: 13px;
                        font-weight: 700;
                        cursor: pointer;
                    ">
                        🌐 ${lang.toUpperCase()}
                    </button>
                    ${renderAlpineVersionPlaque()}
                </div>

                <div style="display: flex; align-items: center; gap: 10px;">
                    <button id="btn-default-pack" class="pixel-panel pixel-btn" style="
                        background: #0a100d;
                        border: 3px solid #8cb369;
                        padding: 10px 14px;
                        cursor: pointer;
                        color: #ffffff;
                        text-align: left;
                    ">
                        <div style="font-size: 12px; font-weight: 700; color: #a3d977; letter-spacing: 0.8px;">
                            🎒 ${tr('STANDARD-PACK & SHOP', 'DEFAULT PACK & SHOP')}
                        </div>
                        <div style="font-size: 15px; font-weight: 700; color: #ffffff; margin-top: 2px;">
                            ⚖️ ${defaultStats.totalWeightKg.toFixed(1)}/${defaultStats.maxWeightKg.toFixed(1)} KG
                        </div>
                    </button>

                    <button id="btn-open-creator" class="pixel-panel pixel-btn" style="
                        display: flex;
                        align-items: center;
                        gap: 12px;
                        background: #0a100d;
                        border: 3px solid #ffd166;
                        padding: 9px 16px;
                        cursor: pointer;
                        color: #ffffff;
                    ">
                        <span style="
                            display: inline-block;
                            width: 34px;
                            height: 34px;
                            border-radius: 2px;
                            background: ${state.appearance.skinTone};
                            border: 4px solid ${state.appearance.jacketColor};
                            box-shadow: inset 0 8px 0 ${state.appearance.hairColor};
                        "></span>
                        <div style="text-align: left;">
                            <div style="font-size: 12px; font-weight: 700; color: #ffd166; letter-spacing: 0.8px;">
                                👕 ${tr('CHARAKTER', 'HIKER')}
                            </div>
                            <div style="font-size: 15px; font-weight: 700; color: #ffffff; margin-top: 2px;">
                                ${bodyLabel} · ${hairLabel}
                            </div>
                        </div>
                    </button>
                </div>
            </div>

            ${nodesHtml}

            <div style="
                position: absolute;
                bottom: 16px;
                left: 20px;
                right: 20px;
                display: flex;
                gap: 16px;
                align-items: stretch;
                z-index: 20;
            ">
                <div class="pixel-panel trail-dialog" style="
                    flex: 1.35;
                    min-width: 0;
                    border-color: #8cb369;
                    padding: 13px 16px;
                    display: flex;
                    flex-direction: column;
                    justify-content: space-between;
                ">
                    <div>
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                            <span style="font-size: 17px; font-weight: 700; color: #a3d977;">
                                🏕️ ${tr('BASISLAGER & AUSRÜSTUNG', 'BASECAMP & GEAR')}
                            </span>
                            <span style="font-size: 13px; color: #a3d977; font-weight: 700;">
                                ${tr('Training: +5 TP je KM', 'Training: +5 TP per KM')}
                            </span>
                        </div>

                        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 10px;">
                            ${upgradeRows}
                        </div>
                    </div>

                    <button id="btn-free-walk" class="pixel-btn trail-secondary-btn" style="padding: 11px 14px; font-size: 15px; border-color: #a3d977; background: linear-gradient(180deg, #3c694a 0%, #24452f 100%); color: #ffffff;">
                        🌲 ${tr('FREIES TRAINING STARTEN (OHNE ZEITLIMIT)', 'START FREE TRAINING (NO CUTOFF)')}
                    </button>
                </div>

                <div class="pixel-panel trail-dialog" style="
                    flex: 1;
                    min-width: 0;
                    border-color: #ffd166;
                    padding: 13px 18px;
                    display: flex;
                    flex-direction: column;
                    justify-content: space-between;
                ">
                    <div>
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; gap: 8px;">
                            <span class="trail-kicker" style="color: #ffd166; font-size: 13px; margin: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                🏆 ${tr('ETAPPE', 'STAGE')} #${state.selectedMapLevel} · ${biomeInfo.icon} ${biomeInfo.name}
                            </span>
                            <span style="font-size: 18px; font-weight: 700; color: #ffd166; flex-shrink: 0;">
                                ${starDisplay}
                            </span>
                        </div>

                        <div style="font-size: 24px; font-weight: 700; color: #ffffff; margin-bottom: 10px; line-height: 1.15;">
                            ${activeEvent.title}
                        </div>

                        <div style="display: flex; gap: 7px; flex-wrap: wrap; align-items: center; margin-bottom: 8px;">
                            <span class="trail-pill" style="font-size: 12px; padding: 3px 8px;">📏 ${activeEvent.distanceKm} KM</span>
                            <span class="trail-pill" style="font-size: 12px; padding: 3px 8px; color: #a3d977;">⛰️ +${activeEvent.elevationHm} ${tr('HM', 'M')}</span>
                            <span class="trail-pill" style="font-size: 12px; padding: 3px 8px; border-color: #ffd166; color: #ffd166; background: rgba(255, 209, 102, 0.14);">⏱️ ${cutoffStr}</span>
                            <span class="trail-pill" style="font-size: 12px; padding: 3px 8px; border-color: #7cd1ff; color: #7cd1ff;">${forecast.weatherIcon} ${forecast.rainChancePct}% ${tr('Regen', 'Rain')}</span>
                        </div>

                        ${forecast.signatureLandmark ? `
                            <div class="trail-well" style="padding: 6px 10px; margin-bottom: 8px; border-color: #ffd166; background: rgba(255, 209, 102, 0.11); font-size: 12px; font-weight: 700; color: #ffd166; display: flex; justify-content: space-between; align-items: center; gap: 6px;">
                                <span>🌟 ${tr('SONDER-HIGHLIGHT', 'SPECIAL SIGHT')}: ${forecast.signatureLandmark.icon} ${getSignatureLandmarkName(forecast.signatureLandmark)}</span>
                                <span style="color: ${state.fieldGuide[forecast.signatureLandmark.id] ? '#a3d977' : '#7cd1ff'};">${state.fieldGuide[forecast.signatureLandmark.id] ? '✓' : `📸 +${forecast.signatureLandmark.photoBonusTp} TP`}</span>
                            </div>
                        ` : `
                            <div class="trail-well" style="padding: 6px 10px; margin-bottom: 8px; font-size: 11px; color: #b5c7be; display: flex; flex-wrap: wrap; gap: 4px 10px;">
                                <span>${forecast.surfaceIcon} ${forecast.surfaceTitle}</span>
                                <span>·</span>
                                <span><kbd class="trail-keycap-dark">↑/↓</kbd> ${tr('3 Gänge', '3 Gaits')}</span>
                                <span><kbd class="trail-keycap-dark">SPACE</kbd> ${tr('Tritt/Bank', 'Step/Bench')}</span>
                                <span><kbd class="trail-keycap-dark">H</kbd> GPX</span>
                                <span><kbd class="trail-keycap-dark">TAB</kbd> HUD</span>
                            </div>
                        `}
                    </div>

                    <div style="display: flex; gap: 8px; margin-top: 6px;">
                        <button id="btn-pack-event" class="pixel-btn trail-primary-btn" style="flex: 1.25; padding: 11px 12px; font-size: 14px;">
                            <span>🎒 ${tr('PACKEN & START', 'PACK & START')}</span>
                            <kbd class="trail-keycap-dark">SPACE</kbd>
                        </button>
                        <button id="btn-start-event" class="pixel-btn trail-secondary-btn" style="flex: 0.95; padding: 11px 10px; font-size: 13px; border-color: #a3d977; color: #a3d977;">
                            ⚡ ${tr('STANDARD', 'DEFAULT')} (${defaultStats.totalWeightKg.toFixed(1)}kg)
                        </button>
                    </div>
                </div>
            </div>
        </div>
    `;

    const cleanupKeys = bindModalKeys({
        onConfirm: () => callbacks.onOpenTourPackEditor(activeEvent)
    });

    container.querySelectorAll('.trail-node').forEach(node => {
        node.addEventListener('click', () => {
            const el = node as HTMLElement;
            if (el.getAttribute('data-locked') === 'true') return;
            const lvl = parseInt(el.getAttribute('data-lvl') || '1', 10);
            callbacks.onSelectStage(lvl);
        });
    });

    container.querySelectorAll('.btn-buy-upgrade').forEach(btn => {
        btn.addEventListener('click', () => {
            const key = (btn as HTMLElement).getAttribute('data-ukey') as keyof PlayerUpgrades | null;
            if (key) callbacks.onBuyUpgrade(key);
        });
    });

    container.querySelector('#btn-open-gallery')?.addEventListener('click', () => callbacks.onOpenGallery('GALLERY'));
    container.querySelector('#btn-open-guide')?.addEventListener('click', () => callbacks.onOpenGallery('GUIDE'));
    container.querySelector('#btn-open-family')?.addEventListener('click', () => callbacks.onOpenGallery('FAMILY'));
    container.querySelector('#btn-default-pack')?.addEventListener('click', callbacks.onOpenDefaultPackEditor);
    container.querySelector('#btn-toggle-music')?.addEventListener('click', callbacks.onToggleMusic);
    container.querySelector('#btn-start-intro')?.addEventListener('click', () => callbacks.onStartIntro?.());
    container.querySelector('#btn-toggle-lang')?.addEventListener('click', callbacks.onToggleLanguage);
    container.querySelector('#btn-open-creator')?.addEventListener('click', callbacks.onOpenCreator);
    container.querySelector('#btn-pack-event')?.addEventListener('click', () => callbacks.onOpenTourPackEditor(activeEvent));
    container.querySelector('#btn-start-event')?.addEventListener('click', () => callbacks.onQuickStartEvent(activeEvent));
    container.querySelector('#btn-free-walk')?.addEventListener('click', callbacks.onStartFreeWalk);

    return cleanupKeys;
}

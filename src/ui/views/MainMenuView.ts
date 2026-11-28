import { PIXEL_UI_FONT } from '../../config/gameConfig';
import { EventGenerator } from '../../domain/EventGenerator';
import { getBodyTypeLabel, getHairStyleLabel } from '../../domain/appearance';
import { MAX_UPGRADE_LEVEL, computeUpgradeMetrics, getUpgradeCost } from '../../domain/upgrades';
import type { HikingEventConfig, PlayerAppearance, PlayerUpgrades } from '../../domain/types';
import { getLanguage, tr } from '../../i18n/i18n';
import type { MapNodeCoord } from './WorldMapRenderer';

export interface MainMenuViewState {
    playerLevel: number;
    selectedMapLevel: number;
    trailPoints: number;
    stageStars: Readonly<Record<number, number>>;
    appearance: PlayerAppearance;
    upgrades: PlayerUpgrades;
    musicMuted: boolean;
    mapNodes: readonly MapNodeCoord[];
}

export interface MainMenuViewCallbacks {
    onSelectStage: (level: number) => void;
    onBuyUpgrade: (key: keyof PlayerUpgrades) => void;
    onToggleMusic: () => void;
    onToggleLanguage: () => void;
    onOpenCreator: () => void;
    onStartEvent: (eventConfig: HikingEventConfig) => void;
    onStartFreeWalk: () => void;
}

export function renderMainMenuView(
    container: HTMLElement,
    state: MainMenuViewState,
    callbacks: MainMenuViewCallbacks
): void {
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
                ? `<div style="background: #ffd166; color: #090d0b; font-size: 13px; font-weight: 900; padding: 3px 10px; border-radius: 6px; margin-bottom: 4px; box-shadow: 0 3px 0 #000;">▼ ${tr('AKTUELL', 'CURRENT')}</div>`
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
                    ? tr(`+1 bringt: -${m.shoeNextFrictionReductionPct}% Blasen & +Tempo`, `+1 gives: -${m.shoeNextFrictionReductionPct}% Blisters & +Pace`)
                    : tr(`Aktiv: -${m.shoeFrictionReductionPct}% ➔ +1: -${m.shoeNextFrictionReductionPct}% Blasen`, `Active: -${m.shoeFrictionReductionPct}% ➔ +1: -${m.shoeNextFrictionReductionPct}% Blisters`))
        },
        {
            key: 'cardioLevel' as keyof PlayerUpgrades,
            icon: '❤️',
            name: tr('VO2max / Puls', 'VO2max / Pulse'),
            lvl: state.upgrades.cardioLevel,
            desc: state.upgrades.cardioLevel >= MAX_UPGRADE_LEVEL
                ? tr(`MAX: -${m.cardioBpmDiscountDisplay} BPM & +${cardioCurKm} KM`, `MAX: -${m.cardioBpmDiscountDisplay} BPM & +${cardioCurKm} KM`)
                : (state.upgrades.cardioLevel === 1
                    ? tr(`+1 bringt: -${m.cardioNextBpmDiscountDisplay} BPM & +1,8 KM Ausdauer`, `+1 gives: -${m.cardioNextBpmDiscountDisplay} BPM & +1.8 KM Endurance`)
                    : tr(`Aktiv: -${m.cardioBpmDiscountDisplay} BPM (+${cardioCurKm} KM) ➔ +1,8 KM`, `Active: -${m.cardioBpmDiscountDisplay} BPM (+${cardioCurKm} KM) ➔ +1.8 KM`))
        },
        {
            key: 'packLevel' as keyof PlayerUpgrades,
            icon: '🎒',
            name: tr('Rucksack', 'Backpack'),
            lvl: state.upgrades.packLevel,
            desc: state.upgrades.packLevel >= MAX_UPGRADE_LEVEL
                ? tr(`MAX: -${m.packDrainDiscountPct}% Kraftverbrauch`, `MAX: -${m.packDrainDiscountPct}% Drain`)
                : (state.upgrades.packLevel === 1
                    ? tr(`+1 bringt: -${m.packNextDrainDiscountPct}% Kraftverbrauch`, `+1 gives: -${m.packNextDrainDiscountPct}% Stamina Drain`)
                    : tr(`Aktiv: -${m.packDrainDiscountPct}% ➔ +1: -${m.packNextDrainDiscountPct}% Kraft`, `Active: -${m.packDrainDiscountPct}% ➔ +1: -${m.packNextDrainDiscountPct}% Drain`))
        },
        {
            key: 'weatherLevel' as keyof PlayerUpgrades,
            icon: '🧥',
            name: tr('Wetterschutz', 'Weather Gear'),
            lvl: state.upgrades.weatherLevel,
            desc: state.upgrades.weatherLevel >= MAX_UPGRADE_LEVEL
                ? tr(`MAX: +${m.weatherResistPct}% Schutz & Bergab`, `MAX: +${m.weatherResistPct}% Guard & Downhill`)
                : (state.upgrades.weatherLevel === 1
                    ? tr(`+1 bringt: +${m.weatherNextResistPct}% Schutz & +1,5% Bergab`, `+1 gives: +${m.weatherNextResistPct}% Guard & +1.5% Downhill`)
                    : tr(`Aktiv: +${m.weatherResistPct}% ➔ +1: +${m.weatherNextResistPct}% Schutz`, `Active: +${m.weatherResistPct}% ➔ +1: +${m.weatherNextResistPct}% Guard`))
        }
    ].map(u => {
        const isMax = u.lvl >= MAX_UPGRADE_LEVEL;
        const cost = getUpgradeCost(u.lvl);
        const canAfford = !isMax && state.trailPoints >= cost;
        return `
            <div class="pixel-panel" style="
                display: flex;
                justify-content: space-between;
                align-items: center;
                gap: 10px;
                background: #121c16;
                border: 2px solid ${canAfford ? '#8cb369' : 'rgba(255,255,255,0.18)'};
                padding: 10px 14px;
            ">
                <div style="text-align: left;">
                    <div style="font-size: 18px; font-weight: 700; color: #ffffff; margin-bottom: 2px;">
                        ${u.icon} ${u.name} <span style="color: #ffd166;">${tr('St.', 'Lv.')}${u.lvl}</span>
                    </div>
                    <div style="font-size: 14px; font-weight: 600; color: #a3d977;">${u.desc}</div>
                </div>
                <button class="btn-buy-upgrade pixel-btn" data-ukey="${u.key}" ${canAfford ? '' : 'disabled'} style="
                    white-space: nowrap;
                    padding: 9px 14px;
                    border: 2px solid ${canAfford ? '#ffd166' : '#3d4a41'};
                    background: ${canAfford ? '#f4b942' : '#18221c'};
                    color: ${canAfford ? '#090d0b' : '#7a8b99'};
                    font-size: 16px;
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
                    background: #090d0b;
                    border: 3px solid #6b4c30;
                    padding: 12px 20px;
                    display: flex;
                    align-items: center;
                    gap: 16px;
                ">
                    <div>
                        <div style="font-size: 26px; font-weight: 700; color: #ffd166; letter-spacing: 1.5px;">
                            🥾 WAYFARER’S PULSE
                        </div>
                        <div style="font-size: 15px; font-weight: 600; color: ${biomeInfo.color};">
                            ${biomeInfo.icon} ${biomeInfo.name} • ${tr('Etappe', 'Stage')} ${state.playerLevel}/100
                        </div>
                    </div>

                    <div class="pixel-panel" style="
                        background: #18221c;
                        border: 2px solid #ffd166;
                        padding: 6px 14px;
                        text-align: center;
                    ">
                        <div style="font-size: 12px; color: #ffffff; font-weight: 700;">${tr('TRAIL-PUNKTE', 'TRAIL POINTS')}</div>
                        <div style="font-size: 22px; font-weight: 700; color: #ffd166;">🏅 ${state.trailPoints} TP</div>
                    </div>

                    <button id="btn-toggle-music" class="pixel-btn" style="
                        background: #141c18;
                        border: 2px solid ${state.musicMuted ? '#4a5661' : '#8cb369'};
                        padding: 10px 12px;
                        color: ${state.musicMuted ? '#7a8b99' : '#a3d977'};
                        font-size: 15px;
                        font-weight: 700;
                        cursor: pointer;
                    ">
                        ${state.musicMuted ? tr('🔇 MUSIK: AUS', '🔇 MUSIC: OFF') : tr('🎵 MUSIK: AN', '🎵 MUSIC: ON')}
                    </button>

                    <button id="btn-toggle-lang" class="pixel-btn" style="
                        background: #141c18;
                        border: 2px solid #ffd166;
                        padding: 10px 12px;
                        color: #ffd166;
                        font-size: 15px;
                        font-weight: 700;
                        cursor: pointer;
                    ">
                        🌐 ${lang.toUpperCase()}
                    </button>
                </div>

                <button id="btn-open-creator" class="pixel-panel pixel-btn" style="
                    display: flex;
                    align-items: center;
                    gap: 16px;
                    background: #090d0b;
                    border: 3px solid #ffd166;
                    padding: 12px 22px;
                    cursor: pointer;
                    color: #ffffff;
                ">
                    <span style="
                        display: inline-block;
                        width: 40px;
                        height: 40px;
                        border-radius: 2px;
                        background: ${state.appearance.skinTone};
                        border: 4px solid ${state.appearance.jacketColor};
                        box-shadow: inset 0 9px 0 ${state.appearance.hairColor};
                    "></span>
                    <div style="text-align: left;">
                        <div style="font-size: 15px; font-weight: 700; color: #ffd166; letter-spacing: 1px;">
                            👕 ${tr('CHARAKTER ANPASSEN', 'CUSTOMIZE HIKER')}
                        </div>
                        <div style="font-size: 19px; font-weight: 700; color: #ffffff; margin-top: 2px;">
                            ${bodyLabel} • ${hairLabel}
                        </div>
                    </div>
                </button>
            </div>

            ${nodesHtml}

            <div style="
                position: absolute;
                bottom: 18px;
                left: 24px;
                right: 24px;
                display: flex;
                gap: 22px;
                align-items: stretch;
                z-index: 20;
            ">
                <div class="pixel-panel" style="
                    flex: 1.3;
                    background: #090d0b;
                    border: 4px solid #8cb369;
                    padding: 18px 22px;
                    display: flex;
                    flex-direction: column;
                    justify-content: space-between;
                ">
                    <div>
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                            <span style="font-size: 20px; font-weight: 700; color: #a3d977;">
                                🏕️ ${tr('BASISLAGER & AUSRÜSTUNG', 'BASECAMP & GEAR')}
                            </span>
                            <span style="font-size: 16px; color: #a3d977; font-weight: 700;">
                                ${tr('Training: +5 TP je KM', 'Training: +5 TP per KM')}
                            </span>
                        </div>

                        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 14px;">
                            ${upgradeRows}
                        </div>
                    </div>

                    <button id="btn-free-walk" class="pixel-btn" style="
                        white-space: nowrap;
                        width: 100%;
                        padding: 15px 18px;
                        border: 3px solid #a3d977;
                        background: linear-gradient(180deg, #4a7c59 0%, #2b5238 100%);
                        color: #ffffff;
                        font-size: 19px;
                        font-weight: 700;
                        cursor: pointer;
                    ">
                        🌲 ${tr('FREIES TRAINING STARTEN (OHNE ZEITLIMIT)', 'START FREE TRAINING (NO CUTOFF)')}
                    </button>
                </div>

                <div class="pixel-panel" style="
                    flex: 1.25;
                    background: #090d0b;
                    border: 4px solid #ffd166;
                    padding: 18px 26px;
                    display: flex;
                    flex-direction: column;
                    justify-content: space-between;
                ">
                    <div>
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                            <span style="font-size: 18px; font-weight: 700; color: #ffd166;">
                                🏆 ${tr('ETAPPE', 'STAGE')} #${state.selectedMapLevel}
                            </span>
                            <span style="font-size: 20px; font-weight: 700; color: #ffd166;">
                                ${starDisplay}
                            </span>
                        </div>

                        <div style="font-size: 32px; font-weight: 700; color: #ffffff; margin-bottom: 14px;">
                            ${activeEvent.title}
                        </div>

                        <div style="display: flex; gap: 12px; flex-wrap: wrap; align-items: center;">
                            <div class="pixel-panel" style="background: #141c18; border: 2px solid rgba(255,255,255,0.22); padding: 9px 16px; font-size: 20px; font-weight: 700; color: #ffffff;">
                                📏 ${activeEvent.distanceKm} KM
                            </div>
                            <div class="pixel-panel" style="background: #141c18; border: 2px solid rgba(255,255,255,0.22); padding: 9px 16px; font-size: 20px; font-weight: 700; color: #a3d977;">
                                ⛰️ +${activeEvent.elevationHm} ${tr('HM', 'M')}
                            </div>
                            <div class="pixel-panel" style="background: rgba(255, 209, 102, 0.16); border: 2px solid #ffd166; padding: 9px 16px; font-size: 20px; font-weight: 700; color: #ffd166;">
                                ⏱️ LIMIT: ${cutoffStr}
                            </div>
                            <div class="pixel-panel" style="background: #142219; border: 2px solid #8cb369; padding: 9px 14px; font-size: 18px; font-weight: 700; color: #a3d977;">
                                🏅 +${activeEvent.baseRewardTp} TP ${tr('Ziel-Bonus (+5 TP/KM)', 'Finish Bonus (+5 TP/KM)')}
                            </div>
                        </div>
                    </div>

                    <button id="btn-start-event" class="pixel-btn" style="
                        margin-top: 14px;
                        width: 100%;
                        padding: 16px;
                        border: 3px solid #fff3b0;
                        background: linear-gradient(180deg, #f4b942 0%, #c47335 100%);
                        color: #090d0b;
                        font-size: 22px;
                        font-weight: 700;
                        cursor: pointer;
                    ">
                        🥾 ${tr(`ETAPPE #${state.selectedMapLevel} STARTEN`, `START STAGE #${state.selectedMapLevel}`)} (${activeEvent.distanceKm} KM)
                    </button>
                </div>
            </div>
        </div>
    `;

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

    container.querySelector('#btn-toggle-music')?.addEventListener('click', callbacks.onToggleMusic);
    container.querySelector('#btn-toggle-lang')?.addEventListener('click', callbacks.onToggleLanguage);
    container.querySelector('#btn-open-creator')?.addEventListener('click', callbacks.onOpenCreator);
    container.querySelector('#btn-start-event')?.addEventListener('click', () => callbacks.onStartEvent(activeEvent));
    container.querySelector('#btn-free-walk')?.addEventListener('click', callbacks.onStartFreeWalk);
}

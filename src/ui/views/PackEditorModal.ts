import { EventGenerator } from '../../domain/EventGenerator';
import type { FieldGuideProgress } from '../../domain/fieldGuide';
import {
    BACKPACK_CATALOG,
    GADGET_CATALOG,
    JACKET_CATALOG,
    SHOE_CATALOG,
    SUPPLY_LIMITS,
    SUPPLY_WEIGHTS_KG,
    computeLoadoutStats,
    getBackpackDef,
    getGearName,
    getGearPerk,
    getJacketDef,
    getShoeDef,
    type BackpackId,
    type GadgetId,
    type JacketId,
    type OwnedGearInventory,
    type PackLoadout,
    type ShoeId
} from '../../domain/gearCatalog';
import { getSignatureLandmarkName } from '../../domain/signatureLandmarks';
import type { StageForecast } from '../../domain/stageForecast';
import type { HikingEventConfig } from '../../domain/types';
import { tr } from '../../i18n/i18n';
import { bindModalKeys, renderModalKeyFooter } from '../modals/modalKeyboard';

export type GearPurchaseCategory = 'shoe' | 'jacket' | 'backpack' | 'gadget';
type ShopFilterTab = 'shoe' | 'jacket' | 'backpack' | 'gadget';

export interface PackEditorModalData {
    mode: 'TOUR' | 'DEFAULT_SETUP';
    eventConfig: HikingEventConfig | null;
    forecast: StageForecast;
    initialLoadout: PackLoadout;
    defaultLoadout: PackLoadout;
    ownedGear: OwnedGearInventory;
    trailPoints: number;
    fieldGuide: FieldGuideProgress;
    packUpgradeLevel?: number;
}

export interface PackEditorModalCallbacks {
    onBuyGear: (category: GearPurchaseCategory, id: string, costTp: number) => boolean;
    onSaveDefaultLoadout: (loadout: PackLoadout) => void;
    onStartHike: (loadout: PackLoadout) => void;
    onCancel: () => void;
}

/**
 * Diegetic Cabin Packing Table ("Hütten-Packtisch"):
 * Left = Warm cream-paper Tour Map & Weather Card with luggage scale.
 * Right = Olive-canvas packing mat (Supplies + 4 Gadget Tiles) or category-filtered Gear Shop.
 * Zero scrollbars, zero duplicate buttons, crystal-clear visual hierarchy!
 */
export function renderPackEditorModal(
    container: HTMLElement,
    data: PackEditorModalData,
    callbacks: PackEditorModalCallbacks
): () => void {
    const loadout: PackLoadout = {
        ...data.initialLoadout,
        gadgets: [...data.initialLoadout.gadgets]
    };
    let savedDefault: PackLoadout = {
        ...data.defaultLoadout,
        gadgets: [...data.defaultLoadout.gadgets]
    };
    const owned: OwnedGearInventory = {
        shoes: [...data.ownedGear.shoes],
        jackets: [...data.ownedGear.jackets],
        backpacks: [...data.ownedGear.backpacks],
        gadgets: [...data.ownedGear.gadgets]
    };
    let trailPoints = data.trailPoints;
    let activeTab: 'PACK' | 'WARDROBE' = 'PACK';
    let shopCategory: ShopFilterTab = 'shoe';
    let savedBanner = false;
    let closed = false;
    let cleanupKeys: () => void = () => {};

    const packUpgradeLevel = data.packUpgradeLevel ?? 1;

    const finishStart = () => {
        if (closed) return;
        const stats = computeLoadoutStats(loadout, packUpgradeLevel);
        if (stats.weightClass === 'OVERLOADED') return;
        closed = true;
        cleanupKeys();
        if (data.mode === 'DEFAULT_SETUP') {
            callbacks.onSaveDefaultLoadout({ ...loadout, gadgets: [...loadout.gadgets] });
            callbacks.onCancel();
        } else {
            callbacks.onStartHike({ ...loadout, gadgets: [...loadout.gadgets] });
        }
    };

    const finishCancel = () => {
        if (closed) return;
        closed = true;
        cleanupKeys();
        callbacks.onCancel();
    };

    const rebindKeys = () => {
        cleanupKeys();
        cleanupKeys = bindModalKeys({
            guardMs: 120,
            onConfirm: finishStart,
            onCancel: finishCancel
        });
    };

    const render = () => {
        if (closed) return;
        const stats = computeLoadoutStats(loadout, packUpgradeLevel);
        const isOverloaded = stats.weightClass === 'OVERLOADED';
        const fc = data.forecast;
        const shoe = getShoeDef(loadout.shoeId);
        const jacket = getJacketDef(loadout.jacketId);
        const pack = getBackpackDef(loadout.backpackId);

        const weightPct = Math.min(100, Math.round(stats.weightRatio * 100));
        const weightStyle = {
            ULTRALIGHT: { bar: '#2b7ea3', text: '#16526e', label: tr('🪶 ULTRALIGHT (+6% Tempo)', '🪶 ULTRALIGHT (+6% Pace)') },
            BALANCED: { bar: '#3f7d41', text: '#245226', label: tr('⚖️ AUSGEWOGEN', '⚖️ BALANCED') },
            HEAVY: { bar: '#c48321', text: '#7d4e0d', label: tr('🏋️ SCHWER (langsamer bergauf)', '🏋️ HEAVY (slower uphill)') },
            OVERLOADED: { bar: '#bd332a', text: '#991f17', label: tr('🚨 ÜBERLADEN – bitte auspacken!', '🚨 OVERLOADED — remove weight!') }
        }[stats.weightClass];

        const tourTitle = data.mode === 'DEFAULT_SETUP'
            ? tr('STANDARD-RUCKSACK', 'DEFAULT PACK SETUP')
            : (data.eventConfig
                ? `${tr('ETAPPE', 'STAGE')} #${data.eventConfig.level} · ${data.eventConfig.title}`
                : tr('FREIES TRAINING', 'FREE TRAINING'));

        const tourStatsLine = data.eventConfig
            ? `${data.eventConfig.distanceKm} KM · +${data.eventConfig.elevationHm} HM · ${EventGenerator.formatCutoffHours(data.eventConfig.maxTimeSeconds)}`
            : tr('Kein Zeitlimit', 'No cutoff');

        const rainBadgeBg = fc.rainChancePct >= 60 ? '#bd332a' : (fc.rainChancePct >= 35 ? '#b37b1d' : '#2f6e3a');

        // LEFT: Warm Cream Paper Tour Briefing Card (high-contrast daylight paper vs olive pack mat!)
        const paperCardHtml = `
            <div class="paper-sheet" style="flex: 0.86; min-width: 270px; padding: 14px 16px; display: flex; flex-direction: column; justify-content: space-between; gap: 10px;">
                <div>
                    <div class="paper-kicker">🗺️ ${tr('TOUREN-KARTE', 'STAGE BRIEFING')}</div>
                    <div class="paper-title" style="font-size: 20px; margin-top: 2px;">${tourTitle}</div>
                    <div class="paper-muted" style="font-size: 12px; font-weight: 700; margin-top: 3px;">${tourStatsLine}</div>
                </div>

                <div class="paper-sheet--inset" style="display: flex; flex-direction: column; gap: 8px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; gap: 6px;">
                        <span style="font-size: 16px; font-weight: 700;">${fc.weatherIcon} ${fc.weatherTitle}</span>
                        <span style="background: ${rainBadgeBg}; color: #ffffff; padding: 2px 7px; border-radius: 3px; font-size: 11px; font-weight: 700; flex-shrink: 0;">💧 ${fc.rainChancePct}%</span>
                    </div>
                    <div style="border-top: 1px dashed #c4b087; padding-top: 7px; display: flex; justify-content: space-between; align-items: center; gap: 6px; font-size: 13px; font-weight: 700;">
                        <span>${fc.surfaceIcon} ${fc.surfaceTitle}</span>
                        <span class="paper-muted" style="font-size: 11px;">${fc.steepnessLabel}</span>
                    </div>
                </div>

                ${fc.signatureLandmark ? `
                    <div style="background: #fff4cc; border: 2px solid #b8821c; border-radius: 4px; padding: 8px 10px;">
                        <div style="display: flex; justify-content: space-between; align-items: center; font-size: 10px; font-weight: 700; color: #8c5c0c; letter-spacing: 0.8px;">
                            <span>🌟 ${tr('SONDER-HIGHLIGHT', 'SPECIAL SIGHT')}</span>
                            <span>${data.fieldGuide[fc.signatureLandmark.id] ? '✓ IM BUCH' : `📸 +${fc.signatureLandmark.photoBonusTp} TP`}</span>
                        </div>
                        <div style="font-size: 15px; font-weight: 700; color: #24180c; margin-top: 2px;">
                            ${fc.signatureLandmark.icon} ${getSignatureLandmarkName(fc.signatureLandmark)}
                        </div>
                    </div>
                ` : ''}

                <div class="paper-sheet--inset" style="border-color: ${weightStyle.bar};">
                    <div style="display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 5px;">
                        <span class="paper-kicker" style="color: #241b13;">⚖️ ${tr('WAAGE', 'SCALE')}</span>
                        <span style="font-size: 18px; font-weight: 700; color: ${weightStyle.text};">${stats.totalWeightKg.toFixed(1)} / ${stats.maxWeightKg.toFixed(1)} KG</span>
                    </div>
                    <div style="height: 10px; background: #dfd1b0; border: 2px solid #5c4329; overflow: hidden; margin-bottom: 5px;">
                        <div style="width: ${weightPct}%; height: 100%; background: ${weightStyle.bar};"></div>
                    </div>
                    <div style="font-size: 12px; font-weight: 700; color: ${weightStyle.text};">${weightStyle.label}</div>
                </div>
            </div>
        `;

        const supplyTile = (
            key: 'waterCount' | 'snackCount' | 'plasterCount',
            icon: string,
            title: string,
            unitKg: number,
            val: number,
            min: number,
            max: number,
            accent: string
        ) => `
            <div class="pack-tile" style="display: flex; justify-content: space-between; align-items: center; gap: 8px;">
                <div style="display: flex; align-items: center; gap: 9px; min-width: 0;">
                    <span style="font-size: 24px; line-height: 1;">${icon}</span>
                    <div>
                        <div style="font-size: 14px; font-weight: 700; color: #f6efe0;">${title}</div>
                        <div style="font-size: 11px; color: #9ab3a2;">${(val * unitKg).toFixed(1)} kg</div>
                    </div>
                </div>
                <div style="display: flex; align-items: center; gap: 5px; flex-shrink: 0;">
                    <button class="pe-supply-btn pixel-btn" data-skey="${key}" data-delta="-1" ${val <= min ? 'disabled' : ''} style="
                        width: 28px; height: 28px; font-size: 16px; font-weight: 700; cursor: ${val <= min ? 'not-allowed' : 'pointer'};
                        background: #131c16; border: 2px solid ${val <= min ? '#2c3d32' : '#ffd166'}; color: ${val <= min ? '#4e6355' : '#ffd166'};
                    ">−</button>
                    <span style="min-width: 22px; text-align: center; font-size: 17px; font-weight: 700; color: ${accent};">${val}</span>
                    <button class="pe-supply-btn pixel-btn" data-skey="${key}" data-delta="1" ${val >= max ? 'disabled' : ''} style="
                        width: 28px; height: 28px; font-size: 16px; font-weight: 700; cursor: ${val >= max ? 'not-allowed' : 'pointer'};
                        background: #131c16; border: 2px solid ${val >= max ? '#2c3d32' : '#a3d977'}; color: ${val >= max ? '#4e6355' : '#a3d977'};
                    ">+</button>
                </div>
            </div>
        `;

        const compactGadgetsHtml = GADGET_CATALOG.map(g => {
            const isOwned = owned.gadgets.includes(g.id);
            const isPacked = loadout.gadgets.includes(g.id);
            const canBuy = !isOwned && trailPoints >= g.costTp;
            const shortTitle = getGearName(g).split(' ').slice(-1)[0];
            return `
                <button class="${isOwned ? 'pe-gadget-toggle' : 'pe-buy-btn'} pixel-btn"
                    ${isOwned ? `data-gid="${g.id}"` : `data-cat="gadget" data-id="${g.id}" data-cost="${g.costTp}" ${canBuy ? '' : 'disabled'}`}
                    title="${getGearName(g)} — ${getGearPerk(g)}"
                    style="
                        padding: 9px 6px;
                        cursor: ${isOwned || canBuy ? 'pointer' : 'not-allowed'};
                        border: 2px solid ${isPacked ? '#ffd166' : (isOwned ? '#6d996e' : (canBuy ? '#c49031' : '#314237'))};
                        background: ${isPacked ? 'rgba(255, 209, 102, 0.18)' : (isOwned ? '#16241b' : '#121a15')};
                        color: #f6efe0;
                        display: flex; flex-direction: column; align-items: center; gap: 4px; text-align: center;
                    ">
                    <span style="font-size: 22px; line-height: 1;">${g.icon}</span>
                    <span style="font-size: 11px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%;">${shortTitle}</span>
                    <span style="font-size: 10px; font-weight: 700; color: ${isPacked ? '#ffd166' : (isOwned ? '#a3d977' : (canBuy ? '#ffd166' : '#74877b'))};">
                        ${isPacked ? tr('✓ DABEI', '✓ PACKED') : (isOwned ? `+${g.weightKg.toFixed(1)}kg` : `🔒 ${g.costTp} TP`)}
                    </span>
                </button>
            `;
        }).join('');

        const packTabBody = `
            <div style="display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 10px;">
                <button class="pe-jump-shop pixel-btn" data-shop="shoe" style="flex: 1; min-width: 120px; padding: 6px 8px; font-size: 11px; font-weight: 700; cursor: pointer; background: #141f18; border: 2px solid #4d6b56; color: #e8e2d0; text-align: left;">
                    ${shoe.icon} ${getGearName(shoe)}
                </button>
                <button class="pe-jump-shop pixel-btn" data-shop="jacket" style="flex: 1; min-width: 120px; padding: 6px 8px; font-size: 11px; font-weight: 700; cursor: pointer; background: ${loadout.packRainJacket ? '#141f18' : '#261813'}; border: 2px solid ${loadout.packRainJacket ? '#4d6b56' : '#8c5342'}; color: ${loadout.packRainJacket ? '#e8e2d0' : '#f2c1b3'}; text-align: left;">
                    ${loadout.packRainJacket ? `${jacket.icon} ${getGearName(jacket)}` : `☀️ ${tr('Ohne Jacke (Daheim)', 'No Jacket (Home)')}`}
                </button>
                <button class="pe-jump-shop pixel-btn" data-shop="backpack" style="flex: 1; min-width: 120px; padding: 6px 8px; font-size: 11px; font-weight: 700; cursor: pointer; background: #141f18; border: 2px solid #4d6b56; color: #e8e2d0; text-align: left;">
                    ${pack.icon} ${getGearName(pack)}
                </button>
            </div>

            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 10px;">
                ${supplyTile('waterCount', '💧', tr('Wasser', 'Water'), SUPPLY_WEIGHTS_KG.water, loadout.waterCount, SUPPLY_LIMITS.water.min, SUPPLY_LIMITS.water.max, '#7cd1ff')}
                ${supplyTile('snackCount', '🍫', tr('Riegel', 'Snacks'), SUPPLY_WEIGHTS_KG.snack, loadout.snackCount, SUPPLY_LIMITS.snack.min, SUPPLY_LIMITS.snack.max, '#ffd166')}
                ${supplyTile('plasterCount', '🩹', tr('Pflaster', 'Plasters'), SUPPLY_WEIGHTS_KG.plaster, loadout.plasterCount, SUPPLY_LIMITS.plaster.min, SUPPLY_LIMITS.plaster.max, '#ff8a80')}
                <div class="pack-tile" style="border-color: ${loadout.packRainJacket ? '#8cb369' : '#c95c50'}; display: flex; justify-content: space-between; align-items: center; gap: 8px;">
                    <div style="display: flex; align-items: center; gap: 9px; min-width: 0;">
                        <span style="font-size: 24px; line-height: 1;">${loadout.packRainJacket ? jacket.icon : '☀️'}</span>
                        <div style="min-width: 0;">
                            <div style="font-size: 14px; font-weight: 700; color: #f6efe0;">${tr('Regenjacke', 'Rain Jacket')}</div>
                            <div style="font-size: 11px; color: #9ab3a2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${loadout.packRainJacket ? `${jacket.weightKg.toFixed(1)} kg · ${getGearName(jacket)}` : tr('Daheim · 0.0 kg', 'Home · 0.0 kg')}</div>
                        </div>
                    </div>
                    <button id="pe-toggle-jacket" class="pixel-btn" style="
                        padding: 6px 10px; font-size: 12px; font-weight: 700; cursor: pointer; flex-shrink: 0;
                        border: 2px solid ${loadout.packRainJacket ? '#a3d977' : '#ff8a80'};
                        background: ${loadout.packRainJacket ? '#264a30' : '#3d1c19'};
                        color: ${loadout.packRainJacket ? '#d4f5b8' : '#ffb8b0'};
                    ">${loadout.packRainJacket ? tr('✓ DABEI', '✓ IN') : tr('DAHEIM', 'HOME')}</button>
                </div>
            </div>

            <div style="font-size: 11px; font-weight: 700; color: #a8bfa8; letter-spacing: 1px; margin-bottom: 6px;">
                🧭 ${tr('EXTRAS & GADGETS (KLICK ZUM EINPACKEN / KAUFEN)', 'GADGETS (CLICK TO PACK / BUY)')}
            </div>
            <div style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px;">
                ${compactGadgetsHtml}
            </div>
        `;

        const renderShopList = () => {
            const items = shopCategory === 'shoe'
                ? SHOE_CATALOG
                : (shopCategory === 'jacket'
                    ? JACKET_CATALOG
                    : (shopCategory === 'backpack' ? BACKPACK_CATALOG : GADGET_CATALOG));

            const noJacketCardHtml = shopCategory === 'jacket' ? `
                <div class="pack-tile" style="
                    border-color: ${!loadout.packRainJacket ? '#ffd166' : 'rgba(255,255,255,0.16)'};
                    background: ${!loadout.packRainJacket ? 'rgba(255, 209, 102, 0.14)' : 'rgba(10, 16, 12, 0.6)'};
                    display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 8px 12px;
                ">
                    <div style="display: flex; align-items: center; gap: 10px; min-width: 0;">
                        <span style="font-size: 24px; line-height: 1;">☀️</span>
                        <div style="min-width: 0;">
                            <div style="font-size: 13px; font-weight: 700; color: #f6efe0;">
                                ${tr('Ohne Regenjacke', 'No Rain Jacket')} <span style="font-size: 11px; color: #9ab3a2;">(0.0 kg)</span>
                            </div>
                            <div style="font-size: 11px; color: #f2c191; margin-top: 1px;">
                                ${tr('Spart Gewicht bei gutem Wetter · ungeschützt bei Regen', 'Saves weight in dry weather · unprotected in rain')}
                            </div>
                        </div>
                    </div>
                    ${!loadout.packRainJacket ? `
                        <span style="font-size: 11px; font-weight: 700; color: #ffd166; padding: 5px 10px; border: 2px solid #ffd166; border-radius: 3px; flex-shrink: 0;">✓ ${tr('DAHEIM', 'HOME')}</span>
                    ` : `
                        <button id="pe-leave-jacket-home" class="pixel-btn" style="padding: 6px 11px; font-size: 11px; font-weight: 700; cursor: pointer; flex-shrink: 0; border: 2px solid #c97b63; background: #361d17; color: #ffd4c7;">
                            ${tr('Daheim lassen', 'Leave Home')}
                        </button>
                    `}
                </div>
            ` : '';

            const cardsHtml = items.map(item => {
                const isOwned = shopCategory === 'shoe'
                    ? owned.shoes.includes(item.id as ShoeId)
                    : (shopCategory === 'jacket'
                        ? owned.jackets.includes(item.id as JacketId)
                        : (shopCategory === 'backpack'
                            ? owned.backpacks.includes(item.id as BackpackId)
                            : owned.gadgets.includes(item.id as GadgetId)));

                const isActive = shopCategory === 'shoe'
                    ? loadout.shoeId === item.id
                    : (shopCategory === 'jacket'
                        ? (loadout.packRainJacket && loadout.jacketId === item.id)
                        : (shopCategory === 'backpack'
                            ? loadout.backpackId === item.id
                            : loadout.gadgets.includes(item.id as GadgetId)));

                const canBuy = !isOwned && trailPoints >= item.costTp;
                const rowPad = shopCategory === 'jacket' ? '8px 12px' : '10px 12px';

                return `
                    <div class="pack-tile" style="
                        border-color: ${isActive ? '#ffd166' : (isOwned ? '#5a7d60' : 'rgba(255,255,255,0.14)')};
                        background: ${isActive ? 'rgba(255, 209, 102, 0.14)' : 'rgba(10, 16, 12, 0.6)'};
                        display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: ${rowPad};
                    ">
                        <div style="display: flex; align-items: center; gap: 10px; min-width: 0;">
                            <span style="font-size: 24px; line-height: 1;">${item.icon}</span>
                            <div style="min-width: 0;">
                                <div style="font-size: 14px; font-weight: 700; color: #f6efe0;">
                                    ${getGearName(item)} <span style="font-size: 11px; color: #9ab3a2;">(${item.weightKg.toFixed(1)} kg)</span>
                                </div>
                                <div style="font-size: 12px; color: #a3d977; margin-top: 1px;">${getGearPerk(item)}</div>
                            </div>
                        </div>
                        ${isActive && shopCategory !== 'gadget' ? `
                            <span style="font-size: 11px; font-weight: 700; color: #ffd166; padding: 5px 10px; border: 2px solid #ffd166; border-radius: 3px; flex-shrink: 0;">✓ ${shopCategory === 'jacket' ? tr('EINGEPACKT', 'PACKED') : tr('AKTIV', 'ACTIVE')}</span>
                        ` : isOwned ? `
                            <button class="${shopCategory === 'gadget' ? 'pe-gadget-toggle' : 'pe-equip-btn'} pixel-btn"
                                ${shopCategory === 'gadget' ? `data-gid="${item.id}"` : `data-cat="${shopCategory}" data-id="${item.id}"`}
                                style="padding: 6px 12px; font-size: 12px; font-weight: 700; cursor: pointer; flex-shrink: 0; border: 2px solid ${isActive ? '#ffd166' : '#8cb369'}; background: ${isActive ? '#f4b942' : '#1c3323'}; color: ${isActive ? '#090d0b' : '#d4f5b8'};">
                                ${shopCategory === 'gadget'
                                    ? (isActive ? tr('✓ DABEI', '✓ PACKED') : tr('+ PACKEN', '+ PACK'))
                                    : (shopCategory === 'jacket' ? tr('Einpacken', 'Pack') : tr('Wählen', 'Equip'))}
                            </button>
                        ` : `
                            <button class="pe-buy-btn pixel-btn" data-cat="${shopCategory}" data-id="${item.id}" data-cost="${item.costTp}" ${canBuy ? '' : 'disabled'} style="
                                padding: 6px 12px; font-size: 12px; font-weight: 700; cursor: ${canBuy ? 'pointer' : 'not-allowed'}; flex-shrink: 0;
                                border: 2px solid ${canBuy ? '#ffd166' : '#34453a'};
                                background: ${canBuy ? '#f4b942' : '#141c17'};
                                color: ${canBuy ? '#090d0b' : '#6f8276'};
                            ">🔓 ${item.costTp} TP</button>
                        `}
                    </div>
                `;
            }).join('');

            return noJacketCardHtml + cardsHtml;
        };

        const shopTabBody = `
            <div class="pack-subnav" role="tablist">
                ${([
                    ['shoe', `🥾 ${tr('Schuhe', 'Shoes')}`],
                    ['jacket', `🧥 ${tr('Jacken', 'Jackets')}`],
                    ['backpack', `🎒 ${tr('Rucksäcke', 'Packs')}`],
                    ['gadget', `🧭 ${tr('Gadgets', 'Gadgets')}`]
                ] as const).map(([cat, label]) => `
                    <button role="tab" aria-selected="${shopCategory === cat}" class="pe-shop-cat pack-subtab ${shopCategory === cat ? 'pack-subtab--active' : ''}" data-shop="${cat}">
                        ${label}
                    </button>
                `).join('')}
            </div>
            <div style="display: flex; flex-direction: column; gap: 7px;">
                ${renderShopList()}
            </div>
        `;

        container.innerHTML = `
            <div class="menu-backdrop" style="z-index: 50;">
                <div class="pack-table">
                    <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px;">
                        <div style="font-size: 15px; font-weight: 700; color: #f6efe0; letter-spacing: 1px;">
                            🪵 ${tr('HÜTTEN-PACKTISCH', 'CABIN PACKING TABLE')}
                        </div>
                        <div style="display: flex; align-items: center; gap: 8px;">
                            <span class="trail-pill" style="border-color: #ffd166; color: #ffd166; background: #1a120b; font-size: 13px; padding: 5px 11px;">🏅 ${trailPoints} TP</span>
                            <button id="pe-close-top" class="pixel-btn trail-secondary-btn" style="width: auto; padding: 6px 11px; font-size: 12px; background: #1c140e; border-color: #6b4c30; color: #f6efe0;">✕ <kbd class="trail-keycap-dark">ESC</kbd></button>
                        </div>
                    </div>

                    <div style="display: flex; gap: 14px; flex-wrap: wrap; align-items: stretch;">
                        ${paperCardHtml}

                        <div style="flex: 1.38; min-width: 340px; display: flex; flex-direction: column;">
                            <div class="pack-tabbar" role="tablist">
                                <button id="pe-tab-pack" role="tab" aria-selected="${activeTab === 'PACK'}" class="pack-tab ${activeTab === 'PACK' ? 'pack-tab--active' : ''}">
                                    🎒 ${tr('MEIN RUCKSACK', 'MY BACKPACK')}
                                </button>
                                <button id="pe-tab-wardrobe" role="tab" aria-selected="${activeTab === 'WARDROBE'}" class="pack-tab ${activeTab === 'WARDROBE' ? 'pack-tab--active' : ''}">
                                    🛒 ${tr('AUSRÜSTUNG & LADEN', 'GEAR SHOP')}
                                </button>
                            </div>
                            <div class="canvas-mat canvas-mat--tabbed" style="display: flex; flex-direction: column;">
                                ${activeTab === 'PACK' ? packTabBody : shopTabBody}
                            </div>
                        </div>
                    </div>

                    <div style="display: flex; gap: 8px; flex-wrap: wrap; align-items: center;">
                        <button id="pe-save-default" class="pixel-btn" style="
                            padding: 9px 12px; font-size: 12px; font-weight: 700; cursor: pointer;
                            background: #1c150f; border: 2px solid ${savedBanner ? '#a3d977' : '#7a5c3e'}; color: ${savedBanner ? '#a3d977' : '#f2dfba'};
                        ">${savedBanner ? tr('✓ STANDARD GESPEICHERT!', '✓ SAVED AS DEFAULT!') : tr('⭐ ALS STANDARD MERKEN', '⭐ SAVE AS DEFAULT')}</button>

                        <button id="pe-load-default" class="pixel-btn" style="
                            padding: 9px 12px; font-size: 12px; font-weight: 700; cursor: pointer;
                            background: #1c150f; border: 2px solid #5c4329; color: #d6c3a5;
                        ">🔄 ${tr('Standard', 'Default')}</button>

                        <div style="flex: 1;"></div>

                        <button id="pe-start-btn" class="pixel-btn trail-primary-btn" ${isOverloaded ? 'disabled' : ''} style="
                            width: auto; min-width: 260px; padding: 11px 20px; font-size: 16px;
                            ${isOverloaded ? 'opacity: 0.45; cursor: not-allowed;' : ''}
                        ">
                            <span>${data.mode === 'DEFAULT_SETUP'
                                ? tr('✓ SPEICHERN & FERTIG', '✓ SAVE & DONE')
                                : (isOverloaded ? tr('🚨 ZU SCHWER!', '🚨 TOO HEAVY!') : tr('🥾 LOSWANDERN', '🥾 HIT THE TRAIL'))}</span>
                            ${!isOverloaded ? '<kbd class="trail-keycap-dark">SPACE</kbd>' : ''}
                        </button>
                    </div>

                    ${renderModalKeyFooter(
                        data.mode === 'DEFAULT_SETUP' ? tr('Speichern', 'Save') : tr('Loswandern', 'Start Hike'),
                        tr('Zurück', 'Back')
                    ).replace('margin-top: 14px;', 'margin-top: 2px;')}
                </div>
            </div>
        `;

        container.querySelector('#pe-close-top')?.addEventListener('click', finishCancel);
        container.querySelector('#pe-start-btn')?.addEventListener('click', finishStart);
        container.querySelector('#pe-tab-pack')?.addEventListener('click', () => { activeTab = 'PACK'; render(); });
        container.querySelector('#pe-tab-wardrobe')?.addEventListener('click', () => { activeTab = 'WARDROBE'; render(); });

        container.querySelectorAll('.pe-jump-shop').forEach(btn => {
            btn.addEventListener('click', () => {
                shopCategory = ((btn as HTMLElement).getAttribute('data-shop') || 'shoe') as ShopFilterTab;
                activeTab = 'WARDROBE';
                render();
            });
        });

        container.querySelectorAll('.pe-shop-cat').forEach(btn => {
            btn.addEventListener('click', () => {
                shopCategory = ((btn as HTMLElement).getAttribute('data-shop') || 'shoe') as ShopFilterTab;
                render();
            });
        });

        container.querySelector('#pe-toggle-jacket')?.addEventListener('click', () => {
            loadout.packRainJacket = !loadout.packRainJacket;
            savedBanner = false;
            render();
        });

        container.querySelector('#pe-leave-jacket-home')?.addEventListener('click', () => {
            loadout.packRainJacket = false;
            savedBanner = false;
            render();
        });

        container.querySelectorAll('.pe-supply-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const key = (btn as HTMLElement).getAttribute('data-skey') as 'waterCount' | 'snackCount' | 'plasterCount';
                const delta = parseInt((btn as HTMLElement).getAttribute('data-delta') || '0', 10);
                const lim = key === 'waterCount' ? SUPPLY_LIMITS.water : (key === 'snackCount' ? SUPPLY_LIMITS.snack : SUPPLY_LIMITS.plaster);
                loadout[key] = Math.max(lim.min, Math.min(lim.max, loadout[key] + delta));
                savedBanner = false;
                render();
            });
        });

        container.querySelectorAll('.pe-gadget-toggle').forEach(btn => {
            btn.addEventListener('click', () => {
                const gid = (btn as HTMLElement).getAttribute('data-gid') as GadgetId;
                const idx = loadout.gadgets.indexOf(gid);
                if (idx >= 0) loadout.gadgets.splice(idx, 1);
                else loadout.gadgets.push(gid);
                savedBanner = false;
                render();
            });
        });

        container.querySelectorAll('.pe-equip-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const cat = (btn as HTMLElement).getAttribute('data-cat') as GearPurchaseCategory;
                const id = (btn as HTMLElement).getAttribute('data-id') || '';
                if (cat === 'shoe') loadout.shoeId = id as ShoeId;
                else if (cat === 'jacket') {
                    loadout.jacketId = id as JacketId;
                    loadout.packRainJacket = true;
                } else if (cat === 'backpack') loadout.backpackId = id as BackpackId;
                savedBanner = false;
                render();
            });
        });

        container.querySelectorAll('.pe-buy-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const cat = (btn as HTMLElement).getAttribute('data-cat') as GearPurchaseCategory;
                const id = (btn as HTMLElement).getAttribute('data-id') || '';
                const cost = parseInt((btn as HTMLElement).getAttribute('data-cost') || '0', 10);
                if (callbacks.onBuyGear(cat, id, cost)) {
                    trailPoints = Math.max(0, trailPoints - cost);
                    if (cat === 'shoe') {
                        owned.shoes.push(id as ShoeId);
                        loadout.shoeId = id as ShoeId;
                    } else if (cat === 'jacket') {
                        owned.jackets.push(id as JacketId);
                        loadout.jacketId = id as JacketId;
                        loadout.packRainJacket = true;
                    } else if (cat === 'backpack') {
                        owned.backpacks.push(id as BackpackId);
                        loadout.backpackId = id as BackpackId;
                    } else if (cat === 'gadget') {
                        owned.gadgets.push(id as GadgetId);
                        if (!loadout.gadgets.includes(id as GadgetId)) {
                            loadout.gadgets.push(id as GadgetId);
                        }
                    }
                    savedBanner = false;
                    render();
                }
            });
        });

        container.querySelector('#pe-save-default')?.addEventListener('click', () => {
            savedDefault = { ...loadout, gadgets: [...loadout.gadgets] };
            callbacks.onSaveDefaultLoadout(savedDefault);
            savedBanner = true;
            render();
        });

        container.querySelector('#pe-load-default')?.addEventListener('click', () => {
            loadout.shoeId = savedDefault.shoeId;
            loadout.jacketId = savedDefault.jacketId;
            loadout.backpackId = savedDefault.backpackId;
            loadout.packRainJacket = savedDefault.packRainJacket;
            loadout.waterCount = savedDefault.waterCount;
            loadout.snackCount = savedDefault.snackCount;
            loadout.plasterCount = savedDefault.plasterCount;
            loadout.gadgets = [...savedDefault.gadgets];
            savedBanner = false;
            render();
        });

        rebindKeys();
    };

    render();

    return () => {
        closed = true;
        cleanupKeys();
    };
}

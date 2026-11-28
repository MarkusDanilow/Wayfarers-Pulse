import { BALANCE_CONFIG } from '../config/balanceConfig';
import type { PlayerUpgrades } from './types';

export const MAX_UPGRADE_LEVEL = BALANCE_CONFIG.upgrades.maxLevel;

export const DEFAULT_UPGRADES: PlayerUpgrades = {
    shoeLevel: 1,
    cardioLevel: 1,
    packLevel: 1,
    weatherLevel: 1
};

export function clampUpgradeLevel(level: unknown): number {
    const n = typeof level === 'number' && Number.isFinite(level) ? Math.floor(level) : 1;
    return Math.min(MAX_UPGRADE_LEVEL, Math.max(1, n));
}

export function normalizeUpgrades(raw: Partial<PlayerUpgrades> | null | undefined): PlayerUpgrades {
    if (!raw) return { ...DEFAULT_UPGRADES };
    return {
        shoeLevel: clampUpgradeLevel(raw.shoeLevel),
        cardioLevel: clampUpgradeLevel(raw.cardioLevel),
        packLevel: clampUpgradeLevel(raw.packLevel),
        weatherLevel: clampUpgradeLevel(raw.weatherLevel)
    };
}

export function getUpgradeCost(currentLevel: number): number {
    const { baseCostTp, costGrowthBase, costLinearStep } = BALANCE_CONFIG.upgrades;
    const lvl = Math.max(1, currentLevel);
    const raw = baseCostTp * Math.pow(costGrowthBase, lvl - 1) + (lvl - 1) * costLinearStep;
    return Math.round(raw / 10) * 10;
}

export interface UpgradeMetrics {
    shoeFrictionMult: number;
    shoeFrictionReductionPct: number;
    shoeNextFrictionReductionPct: number;
    shoeSpeedMult: number;
    cardioBpmDiscount: number;
    cardioBpmDiscountDisplay: number;
    cardioNextBpmDiscountDisplay: number;
    cardioRangeBonusKm: number;
    packDrainDiscount: number;
    packDrainDiscountPct: number;
    packNextDrainDiscountPct: number;
    weatherResistMult: number;
    weatherResistPct: number;
    weatherNextResistPct: number;
    downhillRecoveryMult: number;
    startingSnacks: number;
    startingWater: number;
    startingPlasters: number;
    plasterImmunityMeters: number;
}

/**
 * Single source of truth for all upgrade effects, shared by Player simulation and Basecamp UI.
 */
export function computeUpgradeMetrics(u: PlayerUpgrades): UpgradeMetrics {
    const cfg = BALANCE_CONFIG.upgrades;
    const phys = BALANCE_CONFIG.physiology;

    const shoeFrictionMult = Math.max(cfg.shoe.minFrictionMult, 1.0 - (u.shoeLevel - 1) * cfg.shoe.frictionDiscountPerLevel);
    const shoeSpeedMult = 1.0 + Math.min(cfg.shoe.maxSpeedBonus, (u.shoeLevel - 1) * cfg.shoe.speedBonusPerLevel);

    const cardioBpmDiscount = Math.min(cfg.cardio.maxBpmDiscount, (u.cardioLevel - 1) * cfg.cardio.bpmDiscountPerLevel);
    const cardioRangeBonusKm = (u.cardioLevel - 1) * cfg.cardio.rangeKmPerLevel;

    const packDrainDiscount = Math.min(cfg.pack.maxDrainDiscount, (u.packLevel - 1) * cfg.pack.drainDiscountPerLevel);

    const weatherResistMult = Math.max(cfg.weather.minResistMult, 1.0 - (u.weatherLevel - 1) * cfg.weather.resistPerLevel);
    const downhillRecoveryMult = 1 + (u.weatherLevel - 1) * cfg.weather.downhillRecoveryPerLevel;

    const maxShoePct = Math.round((1 - cfg.shoe.minFrictionMult) * 100);
    const maxPackPct = Math.round(cfg.pack.maxDrainDiscount * 100);
    const maxWeatherPct = Math.round((1 - cfg.weather.minResistMult) * 100);

    return {
        shoeFrictionMult,
        shoeFrictionReductionPct: Math.min(maxShoePct, Math.round((u.shoeLevel - 1) * cfg.shoe.frictionDiscountPerLevel * 100)),
        shoeNextFrictionReductionPct: Math.min(maxShoePct, Math.round(u.shoeLevel * cfg.shoe.frictionDiscountPerLevel * 100)),
        shoeSpeedMult,
        cardioBpmDiscount,
        cardioBpmDiscountDisplay: Math.min(cfg.cardio.maxBpmDiscount, Math.round((u.cardioLevel - 1) * cfg.cardio.bpmDiscountPerLevel)),
        cardioNextBpmDiscountDisplay: Math.min(cfg.cardio.maxBpmDiscount, Math.round(u.cardioLevel * cfg.cardio.bpmDiscountPerLevel)),
        cardioRangeBonusKm,
        packDrainDiscount,
        packDrainDiscountPct: Math.min(maxPackPct, Math.round((u.packLevel - 1) * cfg.pack.drainDiscountPerLevel * 100)),
        packNextDrainDiscountPct: Math.min(maxPackPct, Math.round(u.packLevel * cfg.pack.drainDiscountPerLevel * 100)),
        weatherResistMult,
        weatherResistPct: Math.min(maxWeatherPct, Math.round((u.weatherLevel - 1) * cfg.weather.resistPerLevel * 100)),
        weatherNextResistPct: Math.min(maxWeatherPct, Math.round(u.weatherLevel * cfg.weather.resistPerLevel * 100)),
        downhillRecoveryMult,
        startingSnacks: u.packLevel >= cfg.pack.snackLevel3Unlock ? 3 : (u.packLevel >= cfg.pack.snackLevel2Unlock ? 2 : 1),
        startingWater: u.packLevel >= cfg.pack.waterLevel3Unlock ? 3 : 2,
        startingPlasters: u.shoeLevel >= cfg.shoe.extraPlasterUnlockLevel ? 2 : 1,
        plasterImmunityMeters: phys.baseBlisterImmunityMeters + (u.shoeLevel - 1) * cfg.shoe.plasterImmunityBonusPerLevel
    };
}

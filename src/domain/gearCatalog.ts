import { tr } from '../i18n/i18n';

export type ShoeId = 'sneaker' | 'trailrunner' | 'leather_boots' | 'carbon_alpine';
export type JacketId = 'fleece_rain' | 'ultralight_wind' | 'gore_hardshell';
export type BackpackId = 'daypack_20' | 'ultralight_30' | 'expedition_45';
export type GadgetId = 'trekking_poles' | 'powerbank' | 'telephoto_lens' | 'thermos_flask';

export interface ShoeGearDef {
    id: ShoeId;
    icon: string;
    weightKg: number;
    costTp: number;
    speedMult: number;
    blisterMult: number;
    downhillMult: number;
    nameDe: string;
    nameEn: string;
    perkDe: string;
    perkEn: string;
}

export interface JacketGearDef {
    id: JacketId;
    icon: string;
    weightKg: number;
    costTp: number;
    rainProtectMult: number;
    heatBuildMult: number;
    nameDe: string;
    nameEn: string;
    perkDe: string;
    perkEn: string;
}

export interface BackpackGearDef {
    id: BackpackId;
    icon: string;
    weightKg: number;
    maxLoadKg: number;
    costTp: number;
    weightPenaltyReduction: number;
    nameDe: string;
    nameEn: string;
    perkDe: string;
    perkEn: string;
}

export interface GadgetGearDef {
    id: GadgetId;
    icon: string;
    weightKg: number;
    costTp: number;
    nameDe: string;
    nameEn: string;
    perkDe: string;
    perkEn: string;
}

export interface OwnedGearInventory {
    shoes: ShoeId[];
    jackets: JacketId[];
    backpacks: BackpackId[];
    gadgets: GadgetId[];
}

export interface PackLoadout {
    shoeId: ShoeId;
    jacketId: JacketId;
    backpackId: BackpackId;
    packRainJacket: boolean;
    waterCount: number;
    snackCount: number;
    plasterCount: number;
    gadgets: GadgetId[];
}

export type WeightClass = 'ULTRALIGHT' | 'BALANCED' | 'HEAVY' | 'OVERLOADED';

export interface ComputedLoadoutStats {
    totalWeightKg: number;
    maxWeightKg: number;
    weightRatio: number;
    weightClass: WeightClass;
    speedMult: number;
    uphillDrainMult: number;
    downhillDrainMult: number;
    blisterMult: number;
    rainProtectMult: number;
    heatBuildMult: number;
    startingBatteryPct: number;
    batteryDrainMult: number;
    bonusPhotoSlots: number;
    photoRangeMult: number;
    photoTpMult: number;
    hasThermos: boolean;
    hasPoles: boolean;
    hasPowerbank: boolean;
    hasTelephoto: boolean;
}

export const SUPPLY_WEIGHTS_KG = {
    water: 0.5,
    snack: 0.2,
    plaster: 0.1
} as const;

export const SUPPLY_LIMITS = {
    water: { min: 0, max: 4 },
    snack: { min: 0, max: 4 },
    plaster: { min: 0, max: 3 }
} as const;

export const SHOE_CATALOG: readonly ShoeGearDef[] = [
    {
        id: 'sneaker',
        icon: '👟',
        weightKg: 0.7,
        costTp: 0,
        speedMult: 1.0,
        blisterMult: 1.0,
        downhillMult: 1.0,
        nameDe: 'Allround-Wanderschuhe',
        nameEn: 'Allround Trail Shoes',
        perkDe: 'Ausgewogener Start-Schuh ohne Schwächen',
        perkEn: 'Balanced starter shoes with steady grip'
    },
    {
        id: 'trailrunner',
        icon: '🏃',
        weightKg: 0.4,
        costTp: 280,
        speedMult: 1.06,
        blisterMult: 1.12,
        downhillMult: 1.02,
        nameDe: 'Ultralight Trailrunner',
        nameEn: 'Ultralight Trail Runners',
        perkDe: 'Federleicht · +6% Tempo (etwas empfindlicher)',
        perkEn: 'Featherweight · +6% speed (slight blister risk)'
    },
    {
        id: 'leather_boots',
        icon: '🥾',
        weightKg: 1.1,
        costTp: 780,
        speedMult: 0.98,
        blisterMult: 0.65,
        downhillMult: 0.75,
        nameDe: 'Leder-Bergstiefel',
        nameEn: 'Alpine Leather Boots',
        perkDe: '-35% Blasenrisiko & -25% Bergab-Belastung',
        perkEn: '-35% blister risk & -25% steep downhill strain'
    },
    {
        id: 'carbon_alpine',
        icon: '⚡',
        weightKg: 0.6,
        costTp: 2600,
        speedMult: 1.09,
        blisterMult: 0.72,
        downhillMult: 0.80,
        nameDe: 'Carbon Alpin Pro',
        nameEn: 'Carbon Alpine Pro',
        perkDe: '+9% Tempo · -28% Blasen · Top-Bergab-Grip',
        perkEn: '+9% speed · -28% blisters · Elite descent grip'
    }
];

export const JACKET_CATALOG: readonly JacketGearDef[] = [
    {
        id: 'fleece_rain',
        icon: '🧥',
        weightKg: 0.5,
        costTp: 0,
        rainProtectMult: 1.0,
        heatBuildMult: 1.0,
        nameDe: 'Standard-Regenjacke',
        nameEn: 'Standard Rain Jacket',
        perkDe: 'Solider Regenschutz, wird in der Sonne warm',
        perkEn: 'Solid rain guard, warms up in bright sun'
    },
    {
        id: 'ultralight_wind',
        icon: '🌬️',
        weightKg: 0.2,
        costTp: 320,
        rainProtectMult: 1.12,
        heatBuildMult: 0.55,
        nameDe: 'Ultralight Windbreaker',
        nameEn: 'Ultralight Windbreaker',
        perkDe: 'Nur 0,2 kg · -45% Hitzestau bei Sonne',
        perkEn: 'Only 0.2 kg · -45% overheating in sunlight'
    },
    {
        id: 'gore_hardshell',
        icon: '🛡️',
        weightKg: 0.6,
        costTp: 1450,
        rainProtectMult: 0.58,
        heatBuildMult: 0.68,
        nameDe: 'Alpin-Hardshell 3L',
        nameEn: 'Alpine 3L Hardshell',
        perkDe: '-42% Nässe/Sturm-Kälte & sehr atmungsaktiv',
        perkEn: '-42% storm chill & highly breathable'
    }
];

export const BACKPACK_CATALOG: readonly BackpackGearDef[] = [
    {
        id: 'daypack_20',
        icon: '🎒',
        weightKg: 0.7,
        maxLoadKg: 6.0,
        costTp: 0,
        weightPenaltyReduction: 0.0,
        nameDe: 'Tagesrucksack 20L',
        nameEn: 'Daypack 20L',
        perkDe: 'Traglast bis 6,0 kg · Ideal für Einstiegstouren',
        perkEn: 'Up to 6.0 kg load · Reliable day-hike pack'
    },
    {
        id: 'ultralight_30',
        icon: '🪶',
        weightKg: 0.4,
        maxLoadKg: 7.5,
        costTp: 680,
        weightPenaltyReduction: 0.12,
        nameDe: 'Ultralight-Pack 30L',
        nameEn: 'Ultralight Pack 30L',
        perkDe: 'Bis 7,5 kg · Nur 0,4 kg Eigengewicht!',
        perkEn: 'Up to 7.5 kg · Only 0.4 kg base weight!'
    },
    {
        id: 'expedition_45',
        icon: '🏔️',
        weightKg: 0.9,
        maxLoadKg: 10.5,
        costTp: 1950,
        weightPenaltyReduction: 0.28,
        nameDe: 'Expeditions-Pack 45L',
        nameEn: 'Expedition Pack 45L',
        perkDe: 'Bis 10,5 kg · Hüftgurt spart 28% Gewichtslast',
        perkEn: 'Up to 10.5 kg · Hipbelt cuts weight strain 28%'
    }
];

export const GADGET_CATALOG: readonly GadgetGearDef[] = [
    {
        id: 'trekking_poles',
        icon: '🥢',
        weightKg: 0.5,
        costTp: 340,
        nameDe: 'Carbon-Trekkingstöcke',
        nameEn: 'Carbon Trekking Poles',
        perkDe: '-30% steiler Bergab-Kraftverlust & -22% Blasen',
        perkEn: '-30% steep downhill drain & -22% blisters'
    },
    {
        id: 'powerbank',
        icon: '🔋',
        weightKg: 0.3,
        costTp: 260,
        nameDe: 'Outdoor-Powerbank',
        nameEn: 'Outdoor Powerbank',
        perkDe: 'Halber Handy-Akkuverbrauch & +2 Foto-Slots',
        perkEn: 'Half phone battery drain & +2 photo slots'
    },
    {
        id: 'telephoto_lens',
        icon: '🔭',
        weightKg: 0.4,
        costTp: 560,
        nameDe: 'Tele-Aufstecklinse',
        nameEn: 'Telephoto Clip Lens',
        perkDe: '+85% Foto-Reichweite & +50% Foto-TP-Bonus',
        perkEn: '+85% photo detection range & +50% photo TP'
    },
    {
        id: 'thermos_flask',
        icon: '☕',
        weightKg: 0.6,
        costTp: 480,
        nameDe: 'Berg-Thermoskanne',
        nameEn: 'Alpine Thermos Flask',
        perkDe: 'Wasser wärmt bei Kälte & -20% Unterkühlung',
        perkEn: 'Water warms up chill & -20% cold buildup'
    }
];

export const DEFAULT_OWNED_GEAR: OwnedGearInventory = {
    shoes: ['sneaker'],
    jackets: ['fleece_rain'],
    backpacks: ['daypack_20'],
    gadgets: []
};

export const DEFAULT_LOADOUT: PackLoadout = {
    shoeId: 'sneaker',
    jacketId: 'fleece_rain',
    backpackId: 'daypack_20',
    packRainJacket: true,
    waterCount: 2,
    snackCount: 1,
    plasterCount: 1,
    gadgets: []
};

export function getShoeDef(id: ShoeId): ShoeGearDef {
    return SHOE_CATALOG.find(s => s.id === id) ?? SHOE_CATALOG[0];
}

export function getJacketDef(id: JacketId): JacketGearDef {
    return JACKET_CATALOG.find(j => j.id === id) ?? JACKET_CATALOG[0];
}

export function getBackpackDef(id: BackpackId): BackpackGearDef {
    return BACKPACK_CATALOG.find(b => b.id === id) ?? BACKPACK_CATALOG[0];
}

export function getGadgetDef(id: GadgetId): GadgetGearDef {
    return GADGET_CATALOG.find(g => g.id === id) ?? GADGET_CATALOG[0];
}

export function getGearName(def: { nameDe: string; nameEn: string }): string {
    return tr(def.nameDe, def.nameEn);
}

export function getGearPerk(def: { perkDe: string; perkEn: string }): string {
    return tr(def.perkDe, def.perkEn);
}

export function normalizeOwnedGear(raw: Partial<OwnedGearInventory> | null | undefined): OwnedGearInventory {
    const shoeSet = new Set<ShoeId>(['sneaker']);
    const jacketSet = new Set<JacketId>(['fleece_rain']);
    const packSet = new Set<BackpackId>(['daypack_20']);
    const gadgetSet = new Set<GadgetId>();

    if (Array.isArray(raw?.shoes)) {
        raw.shoes.forEach(id => {
            if (SHOE_CATALOG.some(s => s.id === id)) shoeSet.add(id);
        });
    }
    if (Array.isArray(raw?.jackets)) {
        raw.jackets.forEach(id => {
            if (JACKET_CATALOG.some(j => j.id === id)) jacketSet.add(id);
        });
    }
    if (Array.isArray(raw?.backpacks)) {
        raw.backpacks.forEach(id => {
            if (BACKPACK_CATALOG.some(b => b.id === id)) packSet.add(id);
        });
    }
    if (Array.isArray(raw?.gadgets)) {
        raw.gadgets.forEach(id => {
            if (GADGET_CATALOG.some(g => g.id === id)) gadgetSet.add(id);
        });
    }

    return {
        shoes: Array.from(shoeSet),
        jackets: Array.from(jacketSet),
        backpacks: Array.from(packSet),
        gadgets: Array.from(gadgetSet)
    };
}

export function normalizeLoadout(
    raw: Partial<PackLoadout> | null | undefined,
    owned: OwnedGearInventory = DEFAULT_OWNED_GEAR
): PackLoadout {
    const clampSupply = (val: unknown, min: number, max: number, fallback: number): number => {
        const n = typeof val === 'number' && Number.isFinite(val) ? Math.round(val) : fallback;
        return Math.max(min, Math.min(max, n));
    };

    const shoeId = raw?.shoeId && owned.shoes.includes(raw.shoeId) ? raw.shoeId : owned.shoes[0] ?? 'sneaker';
    const jacketId = raw?.jacketId && owned.jackets.includes(raw.jacketId) ? raw.jacketId : owned.jackets[0] ?? 'fleece_rain';
    const backpackId = raw?.backpackId && owned.backpacks.includes(raw.backpackId) ? raw.backpackId : owned.backpacks[0] ?? 'daypack_20';

    const gadgets: GadgetId[] = [];
    if (Array.isArray(raw?.gadgets)) {
        for (const g of raw.gadgets) {
            if (owned.gadgets.includes(g) && !gadgets.includes(g)) {
                gadgets.push(g);
            }
        }
    }

    return {
        shoeId,
        jacketId,
        backpackId,
        packRainJacket: typeof raw?.packRainJacket === 'boolean' ? raw.packRainJacket : true,
        waterCount: clampSupply(raw?.waterCount, SUPPLY_LIMITS.water.min, SUPPLY_LIMITS.water.max, DEFAULT_LOADOUT.waterCount),
        snackCount: clampSupply(raw?.snackCount, SUPPLY_LIMITS.snack.min, SUPPLY_LIMITS.snack.max, DEFAULT_LOADOUT.snackCount),
        plasterCount: clampSupply(raw?.plasterCount, SUPPLY_LIMITS.plaster.min, SUPPLY_LIMITS.plaster.max, DEFAULT_LOADOUT.plasterCount),
        gadgets
    };
}

/**
 * Pure tactile weight & equipment physics calculator shared by the Pack Editor preview
 * and the Player physiological simulation. Basecamp packLevel adds +0.1 kg max capacity per level.
 */
export function computeLoadoutStats(loadout: PackLoadout, packUpgradeLevel = 1): ComputedLoadoutStats {
    const shoe = getShoeDef(loadout.shoeId);
    const jacket = getJacketDef(loadout.jacketId);
    const pack = getBackpackDef(loadout.backpackId);

    const hasPoles = loadout.gadgets.includes('trekking_poles');
    const hasPowerbank = loadout.gadgets.includes('powerbank');
    const hasTelephoto = loadout.gadgets.includes('telephoto_lens');
    const hasThermos = loadout.gadgets.includes('thermos_flask');

    const gadgetsWeight = loadout.gadgets.reduce((sum, gid) => sum + getGadgetDef(gid).weightKg, 0);
    const suppliesWeight =
        loadout.waterCount * SUPPLY_WEIGHTS_KG.water +
        loadout.snackCount * SUPPLY_WEIGHTS_KG.snack +
        loadout.plasterCount * SUPPLY_WEIGHTS_KG.plaster;
    const jacketWeight = loadout.packRainJacket ? jacket.weightKg : 0;

    // Backpack carries pack base weight + jacket + supplies + gadgets; shoes add worn weight contribution (50%)
    const totalWeightKg = Math.round((pack.weightKg + jacketWeight + suppliesWeight + gadgetsWeight + shoe.weightKg * 0.5) * 10) / 10;
    const bonusCapacityKg = Math.max(0, packUpgradeLevel - 1) * 0.1;
    const maxWeightKg = Math.round((pack.maxLoadKg + bonusCapacityKg) * 10) / 10;
    const weightRatio = totalWeightKg / Math.max(1, maxWeightKg);

    let weightClass: WeightClass = 'BALANCED';
    let weightSpeedMult = 1.0;
    let weightDrainMult = 1.0;

    if (weightRatio > 1.001) {
        weightClass = 'OVERLOADED';
        const overFactor = Math.min(0.6, weightRatio - 1.0);
        weightSpeedMult = 0.85 - overFactor * 0.25;
        weightDrainMult = 1.24 + overFactor * 0.45;
    } else if (weightRatio <= 0.42) {
        weightClass = 'ULTRALIGHT';
        weightSpeedMult = 1.06;
        weightDrainMult = 0.92;
    } else if (weightRatio > 0.82) {
        weightClass = 'HEAVY';
        weightSpeedMult = 0.95;
        weightDrainMult = 1.11;
    }

    // Ergonomic hipbelt on better backpacks softens heavy-pack penalties
    if (weightDrainMult > 1.0) {
        weightDrainMult = 1.0 + (weightDrainMult - 1.0) * (1.0 - pack.weightPenaltyReduction);
    }
    if (weightSpeedMult < 1.0) {
        weightSpeedMult = 1.0 - (1.0 - weightSpeedMult) * (1.0 - pack.weightPenaltyReduction);
    }

    const blisterMult = shoe.blisterMult * (hasPoles ? 0.78 : 1.0);
    const downhillDrainMult = shoe.downhillMult * (hasPoles ? 0.70 : 1.0);
    const rainProtectMult = jacket.rainProtectMult * (hasThermos ? 0.80 : 1.0);

    return {
        totalWeightKg,
        maxWeightKg,
        weightRatio,
        weightClass,
        speedMult: shoe.speedMult * weightSpeedMult,
        uphillDrainMult: weightDrainMult,
        downhillDrainMult,
        blisterMult,
        rainProtectMult,
        heatBuildMult: jacket.heatBuildMult,
        startingBatteryPct: 100,
        batteryDrainMult: hasPowerbank ? 0.5 : 1.0,
        bonusPhotoSlots: hasPowerbank ? 2 : 0,
        photoRangeMult: hasTelephoto ? 1.85 : 1.0,
        photoTpMult: hasTelephoto ? 1.5 : 1.0,
        hasThermos,
        hasPoles,
        hasPowerbank,
        hasTelephoto
    };
}

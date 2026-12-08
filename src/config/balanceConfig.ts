export const BALANCE_CONFIG = {
    upgrades: {
        maxLevel: 25,
        baseCostTp: 280,
        costGrowthBase: 1.12,
        costLinearStep: 80,
        shoe: {
            frictionDiscountPerLevel: 0.017,
            minFrictionMult: 0.60,
            speedBonusPerLevel: 0.003,
            maxSpeedBonus: 0.07,
            extraPlasterUnlockLevel: 6,
            plasterImmunityBonusPerLevel: 200
        },
        cardio: {
            bpmDiscountPerLevel: 0.38,
            maxBpmDiscount: 9,
            rangeKmPerLevel: 1.8
        },
        pack: {
            drainDiscountPerLevel: 0.0067,
            maxDrainDiscount: 0.16,
            capacityBonusKgPerLevel: 0.1,
            snackLevel2Unlock: 5,
            snackLevel3Unlock: 10,
            waterLevel3Unlock: 7
        },
        weather: {
            resistPerLevel: 0.017,
            minResistMult: 0.60,
            downhillRecoveryPerLevel: 0.015
        }
    },
    stage: {
        minLevel: 1,
        maxLevel: 100,
        baseDistanceKm: 12,
        distancePerLevelKm: 1.39,
        requiredSpeedKmH: 3.95,
        baseRewardTp: 55,
        rewardTpPerLevel: 12,
        threeStarTimeRatio: 0.72,
        twoStarTimeRatio: 0.86,
        tpPerKm: 5,
        replayBonusRatio: 0.35,
        speedBonusFactor: 0.85,
        personalBestBonusTp: 15,
        starMultipliers: {
            1: 1.0,
            2: 1.15,
            3: 1.35
        } as Record<1 | 2 | 3, number>
    },
    physiology: {
        baseRangeKm: 13.0,
        rangeKmPerStage: 1.28,
        paceScaleKmH: 5.35,
        minPaceKmH: 1.4,
        stageBpmDiscountPerLevel: 0.06,
        maxStageBpmDiscount: 5,
        stageDrainDiscountPerLevel: 0.0015,
        maxStageDrainDiscount: 0.12,
        minEfficiencyMult: 0.74,
        redlineBpm: 168,
        minStaminaCap: 22,
        baseBlisterImmunityMeters: 2500
    }
} as const;

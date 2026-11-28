import test from 'node:test';
import assert from 'node:assert/strict';
import {
    DEFAULT_UPGRADES,
    MAX_UPGRADE_LEVEL,
    computeUpgradeMetrics,
    getUpgradeCost,
    normalizeUpgrades
} from '../src/domain/upgrades';

test('getUpgradeCost starts at 280 TP, rounds to 10s, and grows monotonically', () => {
    const lv1 = getUpgradeCost(1);
    const lv2 = getUpgradeCost(2);
    const lv5 = getUpgradeCost(5);
    const lv10 = getUpgradeCost(10);

    assert.equal(lv1, 280);
    assert.ok(lv2 > lv1);
    assert.ok(lv5 > lv2);
    assert.ok(lv10 > lv5);

    for (let lvl = 1; lvl <= MAX_UPGRADE_LEVEL; lvl++) {
        const cost = getUpgradeCost(lvl);
        assert.equal(cost % 10, 0, `Level ${lvl} cost (${cost}) should be rounded to 10`);
        if (lvl > 1) {
            assert.ok(cost > getUpgradeCost(lvl - 1));
        }
    }
});

test('computeUpgradeMetrics respects balance caps at max level', () => {
    const base = computeUpgradeMetrics(DEFAULT_UPGRADES);
    assert.equal(base.shoeFrictionMult, 1.0);
    assert.equal(base.shoeSpeedMult, 1.0);
    assert.equal(base.cardioBpmDiscount, 0);
    assert.equal(base.packDrainDiscount, 0);
    assert.equal(base.weatherResistMult, 1.0);
    assert.equal(base.startingWater, 2);
    assert.equal(base.startingSnacks, 1);
    assert.equal(base.startingPlasters, 1);

    const maxed = computeUpgradeMetrics({
        shoeLevel: MAX_UPGRADE_LEVEL,
        cardioLevel: MAX_UPGRADE_LEVEL,
        packLevel: MAX_UPGRADE_LEVEL,
        weatherLevel: MAX_UPGRADE_LEVEL
    });

    assert.equal(maxed.shoeFrictionMult, 0.60);
    assert.equal(maxed.shoeFrictionReductionPct, 40);
    assert.equal(maxed.shoeSpeedMult, 1.07);
    assert.equal(maxed.cardioBpmDiscount, 9);
    assert.equal(maxed.packDrainDiscount, 0.16);
    assert.equal(maxed.packDrainDiscountPct, 16);
    assert.equal(maxed.weatherResistMult, 0.60);
    assert.equal(maxed.weatherResistPct, 40);
    assert.equal(maxed.startingWater, 3);
    assert.equal(maxed.startingSnacks, 3);
    assert.equal(maxed.startingPlasters, 2);
});

test('normalizeUpgrades clamps invalid and out-of-range levels safely', () => {
    const normalized = normalizeUpgrades({
        shoeLevel: -5,
        cardioLevel: 999,
        packLevel: Number.NaN,
        weatherLevel: 3.9
    });

    assert.deepEqual(normalized, {
        shoeLevel: 1,
        cardioLevel: MAX_UPGRADE_LEVEL,
        packLevel: 1,
        weatherLevel: 3
    });
});

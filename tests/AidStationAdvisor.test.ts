import test from 'node:test';
import assert from 'node:assert/strict';
import { recommendAidStationChoice, type AidStationAdvisorInput } from '../src/domain/aidStationAdvisor';
import { DEFAULT_LOADOUT, computeLoadoutStats } from '../src/domain/gearCatalog';
import { Player } from '../src/entities/Player';
import { setLanguage } from '../src/i18n/i18n';

function baseInput(overrides: Partial<AidStationAdvisorInput> = {}): AidStationAdvisorInput {
    return {
        stamina: 79,
        maxStaminaCap: 91,
        waterCharges: 4,
        maxWaterCharges: 4,
        snackCharges: 2,
        maxSnackCharges: 3,
        plasterCharges: 3,
        hasBlister: false,
        mentalSlumpMeters: 0,
        phoneBattery: 91,
        remainingKm: 12,
        remainingTimeSeconds: 5.5 * 3600,
        estimatedPaceKmH: 4.5,
        ...overrides
    };
}

test('recommendAidStationChoice recommends EXPRESS (0m) when hiker is fresh & well-stocked', () => {
    setLanguage('de');
    const rec = recommendAidStationChoice(baseInput());
    assert.equal(rec.choice, 'EXPRESS');
    assert.match(rec.reason, /0M|TOPFIT/i);
});

test('recommendAidStationChoice recommends MEDICAL when hiker has an unhealed blister and no plasters', () => {
    setLanguage('de');
    const rec = recommendAidStationChoice(baseInput({
        stamina: 62,
        maxStaminaCap: 82,
        hasBlister: true,
        plasterCharges: 0
    }));
    assert.equal(rec.choice, 'MEDICAL');
    assert.match(rec.reason, /BLASE/i);
});

test('recommendAidStationChoice does NOT waste 45m on MEDICAL for a blister if player already carries plasters', () => {
    setLanguage('de');
    const rec = recommendAidStationChoice(baseInput({
        stamina: 80,
        maxStaminaCap: 92,
        hasBlister: true,
        plasterCharges: 2
    }));
    assert.equal(rec.choice, 'EXPRESS');
});

test('recommendAidStationChoice recommends BROTH when stamina or supplies are depleted', () => {
    setLanguage('de');
    const lowSupplies = recommendAidStationChoice(baseInput({
        stamina: 78,
        maxStaminaCap: 90,
        waterCharges: 1,
        snackCharges: 0
    }));
    assert.equal(lowSupplies.choice, 'BROTH');

    const lowStamina = recommendAidStationChoice(baseInput({
        stamina: 52,
        maxStaminaCap: 88
    }));
    assert.equal(lowStamina.choice, 'BROTH');
});

test('recommendAidStationChoice overrides BROTH with EXPRESS when cutoff slack is too tight', () => {
    setLanguage('de');
    // 10 km left at 4.5 km/h = 2.22h walk needed; only 2.35h left -> ~8m slack (< 22m needed for Broth)
    const rec = recommendAidStationChoice(baseInput({
        stamina: 55,
        maxStaminaCap: 88,
        snackCharges: 0,
        remainingKm: 10,
        remainingTimeSeconds: 2.35 * 3600,
        estimatedPaceKmH: 4.5
    }));
    assert.equal(rec.choice, 'EXPRESS');
    assert.match(rec.reason, /ZEIT|KNAPP/i);
});

test('Pack upgrade level expands backpack capacity smoothly and Player.getPaceKmH applies speedMult once', () => {
    const lv1 = computeLoadoutStats(DEFAULT_LOADOUT, 1);
    const lv11 = computeLoadoutStats(DEFAULT_LOADOUT, 11);
    assert.ok(Math.abs((lv11.maxWeightKg - lv1.maxWeightKg) - 1.0) < 0.001, '10 pack levels should add +1.0 kg capacity');

    // Default starter loadout (2.9 / 6.0 kg = 48.3%) should be BALANCED; leaving jacket at home (2.4 / 6.0 = 40%) -> ULTRALIGHT
    assert.equal(lv1.weightClass, 'BALANCED');
    const noJacket = computeLoadoutStats({ ...DEFAULT_LOADOUT, packRainJacket: false }, 1);
    assert.equal(noJacket.weightClass, 'ULTRALIGHT');

    // Verify Player.getPaceKmH does NOT double-multiply shoe/loadout speedMult
    const baseLoadout = { ...DEFAULT_LOADOUT, shoeId: 'sneaker' as const, packRainJacket: true };
    const fastLoadout = { ...DEFAULT_LOADOUT, shoeId: 'trailrunner' as const, packRainJacket: false };
    const baseStats = computeLoadoutStats(baseLoadout, 1);
    const fastStats = computeLoadoutStats(fastLoadout, 1);

    const pBase = new Player();
    pBase.applyPackLoadout(baseLoadout);
    const pFast = new Player();
    pFast.applyPackLoadout(fastLoadout);
    pBase.currentSpeed = 4.5 * baseStats.speedMult;
    pFast.currentSpeed = 4.5 * fastStats.speedMult;
    const ratio = pFast.getPaceKmH() / pBase.getPaceKmH();
    const expectedRatio = fastStats.speedMult / baseStats.speedMult;
    assert.ok(Math.abs(ratio - expectedRatio) < 0.01, `Pace ratio ${ratio.toFixed(3)} should match 1x speedMult ratio ${expectedRatio.toFixed(3)}`);
});

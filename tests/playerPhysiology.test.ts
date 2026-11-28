import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_APPEARANCE } from '../src/domain/appearance';
import { DEFAULT_UPGRADES } from '../src/domain/upgrades';
import type { TerrainSampler } from '../src/domain/types';
import { Player } from '../src/entities/Player';

function createConstantSlopeTerrain(slopePercent: number, offset = 500): TerrainSampler {
    return {
        getOffset: () => offset,
        getHeightAt: (worldX, baseHeight) => baseHeight - (worldX * (slopePercent / 100)),
        getSlopeAt: () => slopePercent
    };
}

test('gentle downhill recovers stamina while steep uphill drains stamina and raises heart rate', () => {
    const downhillPlayer = new Player(DEFAULT_APPEARANCE, DEFAULT_UPGRADES);
    downhillPlayer.stamina = 70;
    downhillPlayer.targetEffort = 0.6;
    const gentleDownhill = createConstantSlopeTerrain(-5, 600);

    for (let i = 0; i < 60; i++) {
        downhillPlayer.update(gentleDownhill, 800, 1.0, 'CLEAR');
    }
    assert.ok(downhillPlayer.stamina > 70, 'Gentle downhill should recover stamina');

    const uphillPlayer = new Player(DEFAULT_APPEARANCE, DEFAULT_UPGRADES);
    uphillPlayer.stamina = 90;
    uphillPlayer.targetEffort = 1.4;
    const steepUphill = createConstantSlopeTerrain(16, 600);

    for (let i = 0; i < 120; i++) {
        uphillPlayer.update(steepUphill, 800, 1.0, 'CLEAR');
    }
    assert.ok(uphillPlayer.stamina < 90, 'Steep uphill must drain stamina');
    assert.ok(uphillPlayer.heartRate > 140, 'Steep uphill must elevate heart rate');
    assert.ok(uphillPlayer.totalElevationGainMeters > 0, 'Uphill must accumulate elevation gain');
});

test('consumables, jacket thermal protection, navigation snap-back, and photos update state cleanly', () => {
    const p = new Player(DEFAULT_APPEARANCE, DEFAULT_UPGRADES);

    // Water refused when near max stamina cap
    assert.equal(p.useWater(), false);

    p.stamina = 60;
    p.heartRate = 130;
    assert.equal(p.useWater(), true);
    assert.equal(p.waterCharges, 1);
    assert.equal(p.stamina, 71);
    assert.equal(p.heartRate, 122);

    // Plaster refused when feet are healthy
    assert.equal(p.usePlaster(), false);
    p.blisterRisk = 65;
    assert.equal(p.usePlaster(), true);
    assert.equal(p.plasterCharges, 0);
    assert.equal(p.blisterRisk, 0);
    assert.ok(p.blisterImmunityMeters >= 2500);

    // Snack clears mental slump and grants flow
    p.mentalSlumpMeters = 600;
    assert.equal(p.useSnack(), true);
    assert.equal(p.mentalSlumpMeters, 0);
    assert.ok(p.flowMetersRemaining >= 400);

    // Lost detour + GPX snap back
    p.triggerLostDetour(420);
    assert.equal(p.offTrackMeters, 420);
    assert.equal(p.offTrackCount, 1);
    assert.equal(p.snapBackOnTrack(), true);
    assert.equal(p.offTrackMeters, 0);
    assert.equal(p.phoneBattery, 96);

    // Photo capture deducts 2% battery and adds TP
    p.recordPhoto('data:image/png;base64,test', 'OWL PORTRAIT', 20);
    assert.equal(p.capturedPhotos.length, 1);
    assert.equal(p.photoBonusTp, 20);
    assert.equal(p.phoneBattery, 94);
});

test('rain without jacket cools thermalBalance while jacket prevents chilling', () => {
    const wetUnprotected = new Player(DEFAULT_APPEARANCE, DEFAULT_UPGRADES);
    const wetProtected = new Player(DEFAULT_APPEARANCE, DEFAULT_UPGRADES);
    wetProtected.toggleRainJacket();

    const flat = createConstantSlopeTerrain(0, 500);
    for (let i = 0; i < 600; i++) {
        wetUnprotected.update(flat, 800, 1.0, 'STORM');
        wetProtected.update(flat, 800, 1.0, 'STORM');
    }

    assert.equal(wetUnprotected.isChilled, true);
    assert.equal(wetProtected.isChilled, false);
});

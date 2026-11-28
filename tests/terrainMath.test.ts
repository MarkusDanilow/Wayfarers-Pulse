import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBiomeConfig } from '../src/config/landscapeThemes';
import {
    calculateStageElevationHm,
    getSlopeSurfaceColor,
    getSpatialRouteFactorAt,
    sampleHeightAt,
    sampleSlopeAt
} from '../src/world/TerrainMath';

test('sampleHeightAt is deterministic and matches sampleSlopeAt derivative sign', () => {
    const biome = buildBiomeConfig(10);
    const y1 = sampleHeightAt(2400, 500, biome);
    const y2 = sampleHeightAt(2410, 500, biome);
    const slope = sampleSlopeAt(2400, 500, biome);

    assert.equal(sampleHeightAt(2400, 500, biome), y1);
    assert.ok(Math.abs(slope - (((y1 - y2) / 10) * 100)) < 1e-9);
});

test('getSpatialRouteFactorAt ramps smoothly for RIDGE and VALLEY overrides', () => {
    const ridge = { type: 'RIDGE' as const, startWorldX: 1000, endWorldX: 3500 };
    assert.equal(getSpatialRouteFactorAt(900, ridge), 0);
    assert.ok(getSpatialRouteFactorAt(1175, ridge) > 0 && getSpatialRouteFactorAt(1175, ridge) < 1);
    assert.equal(getSpatialRouteFactorAt(2000, ridge), 1);
    assert.ok(getSpatialRouteFactorAt(3325, ridge) > 0 && getSpatialRouteFactorAt(3325, ridge) < 1);
    assert.equal(getSpatialRouteFactorAt(3600, ridge), 0);

    const valley = { type: 'VALLEY' as const, startWorldX: 1000, endWorldX: 3500 };
    assert.equal(getSpatialRouteFactorAt(2000, valley), -1);
});

test('calculateStageElevationHm grows with stage distance and altitude difficulty', () => {
    const hm12 = calculateStageElevationHm(1, 12, 420);
    const hm25 = calculateStageElevationHm(1, 25, 420);
    const hmAlpine = calculateStageElevationHm(60, 25, 420);

    assert.ok(hm12 > 50);
    assert.ok(hm25 > hm12);
    assert.ok(hmAlpine > hm25);
});

test('getSlopeSurfaceColor maps slope bands and alpine snow patches accurately', () => {
    assert.equal(getSlopeSurfaceColor(2, 0.5, false), '#58875a');
    assert.equal(getSlopeSurfaceColor(2, 0.8, true), '#b8d8e3');
    assert.equal(getSlopeSurfaceColor(9, 0.5, false), '#c9a654');
    assert.equal(getSlopeSurfaceColor(15, 0.5, false), '#c47335');
    assert.equal(getSlopeSurfaceColor(24, 0.5, false), '#b3423b');
});

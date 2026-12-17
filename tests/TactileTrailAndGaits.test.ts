import assert from 'node:assert/strict';
import test from 'node:test';
import { GAIT_EFFORT } from '../src/domain/flowZone';
import type { TerrainSampler } from '../src/domain/types';
import { Atmosphere } from '../src/entities/Atmosphere';
import { Player } from '../src/entities/Player';
import type { ReservedZone } from '../src/world/EventClearance';
import { TrailObstacleSystem } from '../src/world/TrailObstacleSystem';
import { getSceneryAlphaAt } from '../src/world/renderers/SceneryRenderer';

function makeFlatSampler(slopeRef: { slope: number; offset: number }): TerrainSampler {
    return {
        getOffset: () => slopeRef.offset,
        getHeightAt: () => 400,
        getSlopeAt: () => slopeRef.slope
    };
}

test('Player 3-gait shifting (REST / TRAIL / RUSH) clamps cleanly and syncs effort physiology', () => {
    const player = new Player();
    assert.equal(player.gait, 'TRAIL');
    assert.equal(player.targetEffort, GAIT_EFFORT.TRAIL);

    assert.equal(player.shiftGait(1), true);
    assert.equal(player.gait, 'RUSH');
    assert.equal(player.targetEffort, GAIT_EFFORT.RUSH);
    assert.equal(player.shiftGait(1), false, 'Should clamp at RUSH');

    assert.equal(player.shiftGait(-1), true);
    assert.equal(player.gait, 'TRAIL');
    assert.equal(player.shiftGait(-1), true);
    assert.equal(player.gait, 'REST');
    assert.equal(player.targetEffort, GAIT_EFFORT.REST);
    assert.equal(player.shiftGait(-1), false, 'Should clamp at REST');

    // REST gently recovers stamina on flat terrain
    player.stamina = 65;
    const flat = makeFlatSampler({ slope: 0, offset: 1500 });
    for (let i = 0; i < 60; i++) {
        player.update(flat, 760, 1.0, 'CLEAR');
    }
    assert.ok(player.stamina > 65, `Expected REST gait on flat ground to recover stamina, got ${player.stamina}`);
});

test('5-second Tactical Flow-Freeze prevents Flow decay while toggling rain jacket or interacting', () => {
    const player = new Player();
    player.zoneCharge = 100;
    player.isInFlowZone = true;
    player.setGait('RUSH', true); // Outside flat sweet-spot -> would normally decay Flow!

    player.toggleRainJacket();
    assert.ok(player.flowFreezeSeconds >= 4.9, 'Toggling rain jacket must activate 5s Flow-Freeze');

    const steep = makeFlatSampler({ slope: 14, offset: 2000 });
    // Simulate 3 seconds (180 frames) — Flow must stay frozen and intact!
    for (let i = 0; i < 180; i++) {
        player.update(steep, 760, 1.0, 'CLEAR');
    }
    assert.equal(player.isInFlowZone, true, 'Active Flow must stay intact during 5s Flow-Freeze');
    assert.equal(player.zoneCharge, 100, 'Flow charge must not decay while Flow-Frozen');
});

test('Hilltop Crest-Kick triggers Downhill Glide with speed boost and stamina recovery', () => {
    const player = new Player();
    player.stamina = 70;
    const state = { slope: 6.5, offset: 1200 };
    const terrain = makeFlatSampler(state);

    // Walk uphill past initial crest cooldown (4s)
    for (let i = 0; i < 260; i++) {
        state.offset += 1;
        player.update(terrain, 760, 1.0, 'CLEAR');
    }
    assert.equal(player.glideSeconds, 0);

    // Transition cleanly over hilltop crest into downhill!
    let glideTriggered = false;
    state.slope = -3.0;
    player.update(terrain, 760, 1.0, 'CLEAR', undefined, undefined, undefined, () => {
        glideTriggered = true;
    });

    assert.equal(glideTriggered, true, 'Cresting from uphill to downhill should trigger Crest-Glide callback');
    assert.ok(player.glideSeconds >= 5.0, `Expected >= 5s glide, got ${player.glideSeconds}`);

    const stBefore = player.stamina;
    for (let i = 0; i < 60; i++) {
        player.update(terrain, 760, 1.0, 'CLEAR');
    }
    assert.ok(player.stamina > stBefore, 'Crest-Glide should recover stamina effortlessly');
});

test('TrailObstacleSystem avoids reserved zones, dissolves during GPX junctions, and rewards 3x clean stride streaks', () => {
    const sys = new TrailObstacleSystem();
    const reserved: ReservedZone[] = [
        { worldX: 2000, radius: 620, kind: 'SIGNATURE' },
        { worldX: 5000, radius: 640, kind: 'VP' }
    ];

    // Advance along 6km and check every spawned obstacle respects reserved clearance
    for (let ox = 0; ox <= 6000; ox += 400) {
        sys.update(ox, ox + 420, 'FOREST', 'CLEAR', 12, reserved, () => false, false);
    }

    const activeList = sys.getObstacles();
    assert.ok(activeList.length > 0, 'Open Rush stretches should spawn tactile obstacles');
    for (const obs of activeList) {
        assert.ok(Math.abs(obs.worldX - 2000) >= 400, `Obstacle at ${obs.worldX} too close to Signature Landmark`);
        assert.ok(Math.abs(obs.worldX - 5000) >= 400, `Obstacle at ${obs.worldX} too close to VP`);
    }

    // Verify clean stride [SPACE] window and 3x streak bonus
    const player = new Player();
    for (let i = 1; i <= 3; i++) {
        const res = player.triggerCleanStride('ROOTS');
        if (i < 3) assert.equal(res.streakBonusTp, 0);
        else assert.equal(res.streakBonusTp, 5, '3rd consecutive clean stride should award +5 TP');
    }
    assert.equal(player.cleanStrideStreak, 3);
    assert.ok(player.zoneCharge >= 42, 'Clean strides should build Flow charge');

    // Missing an obstacle resets streak gently
    player.triggerMinorStumble('PUDDLE');
    assert.equal(player.cleanStrideStreak, 0);
    assert.ok(player.stumbleTimer > 0);
});

test('TrailObstacleSystem preserves visible obstacles when suppressSpawning toggles and smoothly fades backdrop alpha', () => {
    const sys = new TrailObstacleSystem();
    sys.setQuietMode(true);
    sys.spawnGuaranteedObstacle(600, 'ROOTS');

    // Even when suppressSpawning is true (e.g. approaching a highlight down the trail), existing visible obstacle stays ACTIVE!
    for (let f = 0; f < 12; f++) {
        sys.update(200, 500, 'FOREST', 'CLEAR', 12, [], () => false, true, 1.0, false);
    }
    const obs = sys.getObstacles()[0];
    assert.equal(obs.state, 'ACTIVE', 'Already-visible obstacle must NOT vanish when spawning is suppressed');
    assert.ok(obs.dimStrength > 0.9, `Expected backdrop dimStrength near 1, got ${obs.dimStrength}`);

    const alphaBehind = getSceneryAlphaAt(600, [{ worldX: 600, halfWidth: 66, dimStrength: obs.dimStrength }]);
    assert.ok(alphaBehind < 0.45 && alphaBehind >= 0.34, `Expected translucent backdrop ~0.34, got ${alphaBehind}`);
    assert.equal(getSceneryAlphaAt(900, [{ worldX: 600, halfWidth: 66, dimStrength: obs.dimStrength }]), 1.0);

    // Clear the obstacle -> dimStrength glides smoothly back down to 0 -> backdrop returns cleanly to 100% opaque!
    assert.equal(sys.tryCleanStrideAt(520), 'ROOTS');
    for (let f = 0; f < 20; f++) {
        sys.update(220, 520, 'FOREST', 'CLEAR', 12, [], () => false, false, 1.0, false);
    }
    assert.equal(sys.getObstacles()[0].dimStrength, 0);
    assert.equal(getSceneryAlphaAt(600, [{ worldX: 600, halfWidth: 66, dimStrength: 0 }]), 1.0);

    // Urgent GPX junction dissolves active upcoming obstacles cleanly
    sys.spawnGuaranteedObstacle(700, 'PUDDLE');
    sys.update(220, 520, 'FOREST', 'CLEAR', 12, [], () => false, true, 1.0, true);
    assert.equal(sys.getObstacles().find(o => o.worldX === 700)?.state, 'CLEARED');
});

test('Atmosphere telegraphs approaching rain/storm front 10 seconds before wet weather starts', () => {
    const atm = new Atmosphere(1280, 760);
    atm.configureFromForecast('RAIN', 92);

    let sawWarning = false;
    let sawRainAfterWarning = false;
    for (let sec = 0; sec < 80; sec++) {
        atm.update(sec * 30, 1.0);
        const warn = atm.consumeIncomingWeatherWarning();
        if (warn) {
            sawWarning = true;
            assert.ok(
                atm.getWeather() !== 'RAIN' && atm.getWeather() !== 'STORM',
                `Weather must still be dry when 10s warning first fires, got ${atm.getWeather()}`
            );
            const incoming = atm.getIncomingWeather();
            assert.ok(incoming && incoming.secondsLeft >= 9, 'Incoming countdown should start near 10s');
        }
        if (sawWarning && (atm.getWeather() === 'RAIN' || atm.getWeather() === 'STORM')) {
            sawRainAfterWarning = true;
            break;
        }
    }

    assert.equal(sawWarning, true, 'Atmosphere should emit a 10s incoming weather warning before rain');
    assert.equal(sawRainAfterWarning, true, 'Rain/Storm should arrive after the 10s telegraph countdown');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateFlowZone, getOptimalEffortBand } from '../src/domain/flowZone';
import {
    TRAIL_FAMILY_CATALOG,
    getCompanionBondTier,
    getTrailFamilySummary,
    pickStageCompanions,
    recordCompanionInteraction,
    type TrailFamilyProgress
} from '../src/domain/trailFamily';
import type { TerrainSampler } from '../src/domain/types';
import { Player } from '../src/entities/Player';
import { SaveRepository, type StorageLike } from '../src/persistence/SaveRepository';
import { AudioContextManager } from '../src/audio/AudioContextManager';
import { buildBiomeConfig } from '../src/config/landscapeThemes';
import { NavigationSystem } from '../src/engine/NavigationSystem';
import { HighlightSpawner } from '../src/world/HighlightSpawner';
import { NpcSystem } from '../src/world/NpcSystem';
import { isInsideSceneryClearing } from '../src/world/renderers/SceneryRenderer';

class MemoryStorage implements StorageLike {
    private readonly map = new Map<string, string>();
    getItem(key: string): string | null { return this.map.get(key) ?? null; }
    setItem(key: string, value: string): void { this.map.set(key, value); }
    removeItem(key: string): void { this.map.delete(key); }
}

function flatTerrain(slope: number): TerrainSampler {
    let offset = 0;
    return {
        getOffset: () => {
            offset += 1.0;
            return offset;
        },
        getHeightAt: () => 400,
        getSlopeAt: () => slope
    };
}

test('getOptimalEffortBand and evaluateFlowZone shift sweet-spot cleanly with terrain slope', () => {
    const flatBand = getOptimalEffortBand(0);
    const steepUpBand = getOptimalEffortBand(14);
    const steepDownBand = getOptimalEffortBand(-12);

    assert.ok(steepUpBand.max < flatBand.max, 'Steep climb should require easing off effort');
    assert.ok(steepDownBand.max < flatBand.max, 'Steep descent should require braking effort');

    const perfect = evaluateFlowZone({
        slope: 0,
        effort: 0.80,
        heartRate: 118,
        hasBlister: false,
        isChilled: false,
        isOverheated: false,
        offTrackMeters: 0
    });
    assert.equal(perfect.inSweetSpot, true);
    assert.equal(perfect.guidance, 'PERFECT');

    const tooFastOnClimb = evaluateFlowZone({
        slope: 14,
        effort: 0.95,
        heartRate: 148,
        hasBlister: false,
        isChilled: false,
        isOverheated: false,
        offTrackMeters: 0
    });
    assert.equal(tooFastOnClimb.inSweetSpot, false);
    assert.equal(tooFastOnClimb.guidance, 'EASE_OFF');

    const crisis = evaluateFlowZone({
        slope: 0,
        effort: 0.80,
        heartRate: 110,
        hasBlister: true,
        isChilled: false,
        isOverheated: false,
        offTrackMeters: 0
    });
    assert.equal(crisis.inSweetSpot, false);
    assert.equal(crisis.guidance, 'CRISIS');
});

test('Player charges into IM FLOW, earns 1 km streak TP bonus, and respects grace window', () => {
    const player = new Player();
    player.targetEffort = 0.80;
    const terrain = flatTerrain(0);
    let enterChimes = 0;

    // 11 seconds of smooth flat hiking at 60fps -> locks into IM FLOW
    for (let i = 0; i < 660; i++) {
        player.update(terrain, 720, 1.0, 'CLEAR', undefined, undefined, () => { enterChimes++; });
    }
    assert.equal(player.isInFlowZone, true, 'Player should enter IM FLOW after ~10s in sweet spot');
    assert.ok(enterChimes >= 1, 'Entering IM FLOW should fire chime callback');

    // Keep hiking until > 1000m in the zone -> earns +15 TP milestone bonus
    for (let i = 0; i < 1400; i++) {
        player.update(terrain, 720, 1.0, 'CLEAR', undefined, undefined, () => { enterChimes++; });
    }
    assert.ok(player.zoneTotalMeters >= 1000, `Expected >= 1000m in Flow, got ${player.zoneTotalMeters}`);
    assert.ok(player.zoneBonusTp >= 15, `Expected >= 15 Flow TP, got ${player.zoneBonusTp}`);

    // Brief 1-second effort spike outside sweet spot must NOT break IM FLOW thanks to 2.4s grace window
    player.targetEffort = 1.35;
    for (let i = 0; i < 60; i++) {
        player.update(terrain, 720, 1.0, 'CLEAR');
    }
    assert.equal(player.isInFlowZone, true, 'Grace window should protect IM FLOW during brief adjustments');
});

test('Trail-Familie bond progression, stage selection, persistence, and walk-alongside NPC interaction', () => {
    assert.equal(TRAIL_FAMILY_CATALOG.length, 6);
    const stage1Companions = pickStageCompanions(1, 12);
    assert.equal(stage1Companions.length, 1);
    assert.equal(stage1Companions[0].id, 'hannes');
    const stage2Companions = pickStageCompanions(2, 13);
    assert.equal(stage2Companions[0].id, 'mira');
    assert.equal(pickStageCompanions(35, 59).length, 2);
    assert.equal(pickStageCompanions(80, 120).length, 3);

    let progress: TrailFamilyProgress = {};
    const r1 = recordCompanionInteraction(progress, 'hannes', 1, 1, false);
    assert.equal(r1.oldTier, 0);
    assert.equal(r1.newTier, 1);
    progress = r1.updated;

    const r2 = recordCompanionInteraction(progress, 'hannes', 4, 2, false);
    assert.equal(r2.newTier, 2);
    progress = r2.updated;

    const r3 = recordCompanionInteraction(progress, 'hannes', 9, 3, true);
    assert.equal(r3.newTier, 3);
    progress = r3.updated;
    assert.equal(getCompanionBondTier(progress.hannes!.bondXp), 3);

    const summary = getTrailFamilySummary(progress);
    assert.equal(summary.metCount, 1);
    assert.equal(summary.familyTierCount, 1);

    // SaveRepository round-trip
    const repo = new SaveRepository(new MemoryStorage());
    repo.saveTrailFamily(progress);
    const loaded = repo.loadProgress();
    assert.equal(loaded.trailFamily.hannes?.bondXp, 6);
    assert.equal(loaded.trailFamily.hannes?.lastStageSeen, 9);

    // NpcSystem spawns companion, greeting grants gift + starts walking alongside player
    const npcSystem = new NpcSystem();
    npcSystem.configureStageCompanions(1, 12, [7], progress);
    // Advance offset near Hannes (~42% of 12 km ≈ 5.0 km)
    npcSystem.update(4800, 1.0, 12, () => 0, 5000, 0.9);
    const hannesNpc = npcSystem.getNpcs().find(n => n.companionId === 'hannes');
    assert.ok(hannesNpc, 'Hannes should spawn along Stage #1');

    const player = new Player();
    player.hasBlister = true;
    const hit = npcSystem.tryInteractAt(hannesNpc!.worldX, player);
    assert.equal(hit, 'COMPANION_INTERACT');
    assert.equal(player.hasBlister, false, 'Hannes should heal active blister with his spare plaster');
    assert.equal(player.companionEncountersCount, 1);
    assert.ok((hannesNpc!.walkingWithPlayerMeters ?? 0) > 200, 'Companion should walk alongside player after greeting');
    const evt = npcSystem.consumeLastCompanionEvent();
    assert.equal(evt?.companionId, 'hannes');
});

test('Park Bench rest lowers heart rate, restores stamina, clears slump, and spawner keeps calm spacing', () => {
    const player = new Player();
    player.stamina = 50;
    player.heartRate = 152;
    player.mentalSlumpMeters = 600;
    const tBefore = player.elapsedSeconds;

    for (let i = 0; i < 5; i++) {
        player.restOnBench(1.0, 'CLEAR');
    }
    assert.equal(player.isSittingOnBench, true);
    assert.ok(player.heartRate < 85, `Expected calm resting pulse, got ${player.heartRate}`);
    assert.ok(player.stamina > 60, `Expected stamina recovery on bench, got ${player.stamina}`);
    assert.equal(player.mentalSlumpMeters, 0, 'Resting on bench should clear mental slump');
    assert.ok(player.elapsedSeconds > tBefore, 'Resting should advance stage clock gently');

    // HighlightSpawner places at least 2 benches on a 12 km stage and never puts interactive spots back-to-back
    const spawner = new HighlightSpawner();
    const biome = buildBiomeConfig(1);
    spawner.randomizeStageSpecials([7], 12);
    let benches = 0;
    let prevInteractive = false;
    const interactiveTypes = new Set(['SPRING_FOUNTAIN', 'SUMMIT_VISTA', 'MOUNTAIN_LAKE', 'BERRY_PATCH', 'TRAIL_SHRINE', 'CASTLE_RUIN', 'LOOKOUT_TOWER', 'REST_BENCH']);
    for (let s = 1; s <= 14; s++) {
        const hl = spawner.getSectorHighlight(s, biome, [7], 12);
        const isInter = Boolean(hl && interactiveTypes.has(hl.type));
        if (hl?.type === 'REST_BENCH') benches++;
        assert.equal(isInter && prevInteractive, false, `Adjacent interactive spots at sector ${s - 1} & ${s}`);
        prevInteractive = isInter;
    }
    assert.ok(benches >= 2, `Expected >= 2 trail benches on 12 km stage, got ${benches}`);
});

test('Scenery clearing keeps buildings off landmarks and headphones trigger vibration buzz on junctions', () => {
    const zones = [{ worldX: 5000, halfWidth: 265 }];
    assert.equal(isInsideSceneryClearing(5020, zones, 120), true, 'House directly behind monument must be cleared');
    assert.equal(isInsideSceneryClearing(5350, zones, 120), true, 'House edge within monument buffer must be cleared');
    assert.equal(isInsideSceneryClearing(5600, zones, 120), false, 'Distant house outside clearing should render');

    const audioMgr = new AudioContextManager();
    assert.equal(audioMgr.isHeadphonesMode(), false);
    audioMgr.setHeadphonesMode(true);
    assert.equal(audioMgr.isHeadphonesMode(), true);
    audioMgr.setHeadphonesMode(false);
    assert.equal(audioMgr.isHeadphonesMode(), false);
    audioMgr.dispose();

    const nav = new NavigationSystem(4);
    const player = new Player();
    player.isListeningToMusic = true;
    let pings = 0;
    let buzzes = 0;

    // Advance until junction triggers with headphones ON
    for (let km = 0; km <= 6.5 && !nav.isJunctionActive(); km += 0.25) {
        nav.update(250, km, 16, [9], player, () => { pings++; }, () => {}, () => { buzzes++; });
    }
    assert.equal(nav.isJunctionActive(), true, 'Junction should activate');
    assert.equal(buzzes, 1, 'Headphones mode should fire phone vibration buzz instead of quiet ping');
    assert.equal(pings, 0);
    assert.equal(nav.getStatus(player).junctionMeters, 380, 'Headphones focus gives clear 380m junction reaction window');

    // Walking closer past 170m should fire a helpful second buzz reminder!
    nav.update(220, 6.8, 16, [9], player, () => { pings++; }, () => {}, () => { buzzes++; });
    assert.equal(buzzes, 2, 'Secondary reminder buzz should trigger under 170m remaining');
});

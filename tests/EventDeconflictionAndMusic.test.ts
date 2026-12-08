import assert from 'node:assert/strict';
import test from 'node:test';
import { AudioContextManager } from '../src/audio/AudioContextManager';
import { SoundManager } from '../src/audio/SoundManager';
import { TRAIL_TRACK_DEFS, TrailMusicEngine } from '../src/audio/TrailMusicEngine';
import { GAME_CONFIG } from '../src/config/gameConfig';
import { buildBiomeConfig } from '../src/config/landscapeThemes';
import { getSignatureLandmarkForLevel, getSignatureLandmarkWorldX } from '../src/domain/signatureLandmarks';
import type { TrailFamilyProgress } from '../src/domain/trailFamily';
import { NavigationSystem } from '../src/engine/NavigationSystem';
import { Player } from '../src/entities/Player';
import { isWorldXClear, planStageForkKms } from '../src/world/EventClearance';
import { HighlightSpawner } from '../src/world/HighlightSpawner';
import { NpcSystem } from '../src/world/NpcSystem';
import { Terrain } from '../src/world/Terrain';

test('EventClearance: planned forks stay strictly clear of VPs, Finish, and Signature Landmarks across 20 stages', () => {
    for (let level = 1; level <= 20; level++) {
        const distanceKm = 12 + level * 2;
        const vpList = [7, 15, 24, 34].filter(v => v < distanceKm - 3);
        const sigDef = getSignatureLandmarkForLevel(level);
        const sigKm = sigDef
            ? (getSignatureLandmarkWorldX(sigDef, distanceKm, vpList) - GAME_CONFIG.player.startX) / 1000
            : undefined;

        const forks = planStageForkKms(distanceKm, vpList, sigKm);
        for (const fk of forks) {
            assert.ok(fk >= 4 && fk <= distanceKm - 2.4, `Fork km=${fk} out of bounds for distance=${distanceKm}`);
            for (const vp of vpList) {
                assert.ok(Math.abs(fk - vp) >= 1.6, `Fork km=${fk} too close to VP=${vp} on stage ${level}`);
            }
            if (sigKm !== undefined) {
                assert.ok(Math.abs(fk - sigKm) >= 1.15, `Fork km=${fk} too close to signature=${sigKm.toFixed(2)} on stage ${level}`);
            }
        }
    }
});

test('Terrain.configureStageEvents guarantees ZERO spatial overlaps between landmarks, VPs, forks, companions, and benches/highlights', () => {
    const testLevels = [1, 2, 3, 4, 6, 9, 12, 16];
    for (const level of testLevels) {
        const distanceKm = Math.max(14, 10 + level * 2);
        const vpList = [7, 15, 24].filter(v => v < distanceKm - 3);
        const sigDef = getSignatureLandmarkForLevel(level);
        const sigKm = sigDef
            ? (getSignatureLandmarkWorldX(sigDef, distanceKm, vpList) - GAME_CONFIG.player.startX) / 1000
            : undefined;
        const forks = planStageForkKms(distanceKm, vpList, sigKm);

        const terrain = new Terrain(level);
        terrain.targetDistanceKm = distanceKm;
        terrain.setActiveVpList(vpList);
        const emptyFamily: TrailFamilyProgress = {};
        terrain.configureStageEvents(distanceKm, emptyFamily, forks);

        const reservedZones = terrain.getReservedZones();
        assert.ok(reservedZones.length >= 3, 'Stage should register start, finish, and landmark/VP reserved zones');

        // Inspect every sector highlight via Terrain's internal spawner and verify zero intrusion into ANY reserved zone
        const internal = terrain as unknown as { spawner: HighlightSpawner };
        const biome = buildBiomeConfig(level);
        const maxSector = Math.ceil((distanceKm * 1000) / internal.spawner.sectorSize);
        let prevWasInteractive = false;

        for (let s = 1; s <= maxSector; s++) {
            const hl = internal.spawner.getSectorHighlight(s, biome, vpList, distanceKm);
            const isInteractive = hl !== null && HighlightSpawner.isInteractiveHighlight(hl.type);
            if (isInteractive && hl) {
                assert.equal(
                    isWorldXClear(hl.worldX, reservedZones),
                    true,
                    `Interactive highlight ${hl.type} at x=${hl.worldX} overlapped a reserved zone on stage ${level}!`
                );
                assert.equal(
                    prevWasInteractive,
                    false,
                    `Two interactive highlights spawned back-to-back in sectors ${s - 1} and ${s} on stage ${level}!`
                );
            }
            prevWasInteractive = isInteractive;
        }
    }
});

test('NpcSystem downgrades generic needy hikers to calm ambient hikers whenever blocked by nearby events', () => {
    const npcSystem = new NpcSystem();
    // Simulate walking 25km while blocking ALL interactive NPC spawns
    for (let offset = 0; offset <= 25000; offset += 1500) {
        npcSystem.update(offset, 1.0, 30, () => 0, offset + 420, 0.9, () => false);
    }
    const needy = npcSystem.getNpcs().filter(n => n.needType !== 'NONE');
    assert.equal(needy.length, 0, 'No needy generic hikers should spawn when canSpawnInteractiveNpc returns false');
});

test('NavigationSystem defers GPX junctions when canTriggerJunction is false and fires cleanly once trail is calm', () => {
    const nav = new NavigationSystem(4);
    const player = new Player();

    // While blocked (e.g. near a bench, landmark, or during post-modal cooldown), junction must NEVER fire
    nav.update(10, 6.0, 20, [10], player, () => { }, () => { }, () => { }, false);
    assert.equal(nav.isJunctionActive(), false, 'Junction must defer when canTriggerJunction=false');

    // Once player walks into a calm open stretch (>0.45 km later) with canTriggerJunction=true, it triggers cleanly
    nav.update(10, 7.2, 20, [10], player, () => { }, () => { }, () => { }, true);
    assert.equal(nav.isJunctionActive(), true, 'Junction should activate once clear of other events');

    nav.clearJunction();
    assert.equal(nav.isJunctionActive(), false);
});

test('TrailMusicEngine provides 6 distinct multi-genre tracks (Calm to High-Energy Rock) with clean cycling & smart context picking', () => {
    assert.equal(TRAIL_TRACK_DEFS.length, 6, 'Music catalog should contain 6 distinct songs');

    const moods = new Set(TRAIL_TRACK_DEFS.map(t => t.mood));
    assert.deepEqual(
        moods,
        new Set(['CALM', 'CHILL', 'HAPPY', 'UPBEAT', 'ROCK', 'ENERGY']),
        'Catalog must span all 6 moods from CALM to ENERGY'
    );

    // BPM should progress from relaxing calm (< 85) up to energetic rock/electro (>= 135)
    assert.ok(TRAIL_TRACK_DEFS[0].bpm <= 82, 'First track should be calm slow tempo');
    assert.ok(TRAIL_TRACK_DEFS[4].bpm >= 130, 'Rock track should be energetic rock tempo');
    assert.ok(TRAIL_TRACK_DEFS[5].bpm >= 144, 'Peak Rush track should be high-energy tempo');

    for (const track of TRAIL_TRACK_DEFS) {
        assert.equal(track.bars.length, 8, `Track ${track.id} should have 8 structured bars`);
        for (const bar of track.bars) {
            assert.equal(bar.melody.length, 16, `Track ${track.id} melody bars must have 16 sixteenth-note steps`);
        }
    }

    const audioMgr = new AudioContextManager();
    const engine = new TrailMusicEngine(audioMgr);
    const seenIds: string[] = [];
    engine.selectTrack(0, false);
    seenIds.push(engine.getCurrentTrackInfo().id);
    for (let i = 0; i < 6; i++) {
        const next = engine.nextTrack();
        seenIds.push(next.id);
    }
    // After 6 skips from index 0, we wrap smoothly back to index 0
    assert.equal(seenIds[0], seenIds[6]);
    assert.equal(new Set(seenIds.slice(0, 6)).size, 6, 'All 6 unique tracks must be reachable via nextTrack()');

    // Smart context mood picking: BENCH picks calm/lo-fi (0 or 1), FLOW picks rock/energy (4 or 5)
    for (let trial = 0; trial < 20; trial++) {
        const benchPick = engine.pickSmartTrackForContext('BENCH');
        assert.ok(benchPick === 0 || benchPick === 1, `BENCH context picked unexpected track index ${benchPick}`);
        const flowPick = engine.pickSmartTrackForContext('FLOW');
        assert.ok(flowPick === 4 || flowPick === 5, `FLOW context picked unexpected track index ${flowPick}`);
    }

    engine.stop();
    audioMgr.dispose();
});

test('SoundManager.nextTrailTrack activates music + headphone muffling and stopTrailChillMusic restores open-air ambience', () => {
    const sm = new SoundManager();
    assert.equal(sm.isTrailChillMusicPlaying(), false);
    assert.equal(sm.isHeadphonesMuffled(), false);

    const first = sm.nextTrailTrack();
    assert.equal(sm.isTrailChillMusicPlaying(), true);
    assert.equal(sm.isHeadphonesMuffled(), true);

    const second = sm.nextTrailTrack();
    assert.notEqual(second.id, first.id, 'Pressing [N] must immediately advance to a different track');

    sm.stopTrailChillMusic();
    assert.equal(sm.isTrailChillMusicPlaying(), false);
    assert.equal(sm.isHeadphonesMuffled(), false);
    sm.dispose();
});

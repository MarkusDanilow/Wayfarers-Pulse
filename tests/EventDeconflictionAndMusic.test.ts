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

test('TrailMusicEngine provides 18 longer multi-section multi-genre tracks (Calm/Sad/Chill/Melodic/Pop/Rock/Metal) with clean cycling & smart context picking', () => {
    assert.equal(TRAIL_TRACK_DEFS.length, 18, 'Music catalog should contain 18 distinct songs');

    const moods = new Set(TRAIL_TRACK_DEFS.map(t => t.mood));
    assert.deepEqual(
        moods,
        new Set(['CALM', 'SAD', 'CHILL', 'MELODIC', 'HAPPY', 'UPBEAT', 'ROCK', 'ENERGY', 'METAL']),
        'Catalog must span all 9 moods from CALM & SAD to ROCK, ENERGY, and METAL'
    );

    const styles = new Set(TRAIL_TRACK_DEFS.map(t => t.style));
    assert.equal(styles.size, 15, 'Catalog should span all 15 distinct procedural genre arrangers');
    assert.ok(styles.has('PIANO_BALLAD'), 'Must include sad/emotional piano ballad');
    assert.ok(styles.has('MELODIC_STRINGS'), 'Must include melodic orchestral strings');
    assert.ok(styles.has('COZY_JAZZ'), 'Must include jazz');
    assert.ok(styles.has('INDIE_POP'), 'Must include indie/dance pop');
    assert.ok(styles.has('SYNTHWAVE'), 'Must include 80s synthwave');
    assert.ok(styles.has('HARD_ROCK'), 'Must include hard rock');
    assert.ok(styles.has('HEAVY_METAL'), 'Must include heavy metal');
    assert.ok(styles.has('POWER_METAL'), 'Must include symphonic power metal');

    // Every song must be an extended multi-section composition (24-36 bars => ~52-85 seconds)
    for (const track of TRAIL_TRACK_DEFS) {
        assert.ok(
            track.bars.length >= 24 && track.bars.length <= 36,
            `Track ${track.id} should be 24-36 bars long (got ${track.bars.length})`
        );
        const approxSec = (track.bars.length * 4 * 60) / track.bpm;
        assert.ok(
            approxSec >= 48 && approxSec <= 100,
            `Track ${track.id} duration (${approxSec.toFixed(1)}s) should sit comfortably around 50-95s`
        );
        const sections = new Set(track.bars.map(b => b.section));
        assert.ok(sections.has('INTRO'), `Track ${track.id} must have an INTRO section`);
        assert.ok(sections.has('VERSE'), `Track ${track.id} must have a VERSE section`);
        assert.ok(sections.has('CHORUS'), `Track ${track.id} must have a CHORUS section`);
        assert.ok(sections.has('OUTRO'), `Track ${track.id} must have an OUTRO section`);

        for (const bar of track.bars) {
            assert.equal(bar.melody.length, 16, `Track ${track.id} melody bars must have 16 sixteenth-note steps`);
            assert.ok(bar.chord.length >= 3, `Track ${track.id} chord voicing must have at least 3 notes`);
            if (bar.riff) {
                assert.equal(bar.riff.length, 16, `Track ${track.id} riff bars must have 16 sixteenth-note steps`);
            }
        }
    }

    const audioMgr = new AudioContextManager();
    const engine = new TrailMusicEngine(audioMgr);
    assert.equal(engine.getTrackCount(), 18);
    const seenIds: string[] = [];
    engine.selectTrack(0, false);
    seenIds.push(engine.getCurrentTrackInfo().id);
    for (let i = 0; i < 18; i++) {
        const next = engine.nextTrack();
        seenIds.push(next.id);
    }
    // After 18 skips from index 0, we wrap smoothly back to index 0
    assert.equal(seenIds[0], seenIds[18]);
    assert.equal(new Set(seenIds.slice(0, 18)).size, 18, 'All 18 unique tracks must be reachable via nextTrack()');

    // Smart context mood picking:
    // - BENCH picks calm/sad/chill/melodic tracks <= 96 BPM
    // - FLOW picks high-intensity rock/energy/metal tracks
    for (let trial = 0; trial < 40; trial++) {
        const benchIdx = engine.pickSmartTrackForContext('BENCH');
        const benchDef = TRAIL_TRACK_DEFS[benchIdx];
        assert.ok(
            benchDef.bpm <= 96 && ['CALM', 'SAD', 'CHILL', 'MELODIC'].includes(benchDef.mood),
            `BENCH context picked unexpected track ${benchDef.id} (${benchDef.mood}, ${benchDef.bpm} BPM)`
        );

        const flowIdx = engine.pickSmartTrackForContext('FLOW');
        const flowDef = TRAIL_TRACK_DEFS[flowIdx];
        assert.ok(
            ['ROCK', 'ENERGY', 'METAL'].includes(flowDef.mood),
            `FLOW context picked unexpected track ${flowDef.id} (${flowDef.mood})`
        );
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

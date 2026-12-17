import assert from 'node:assert/strict';
import test from 'node:test';
import { IntroTutorialDirector } from '../src/engine/IntroTutorialDirector';
import { SaveRepository, STORAGE_KEYS, type StorageLike } from '../src/persistence/SaveRepository';
import { Terrain } from '../src/world/Terrain';

function makeMemoryStorage(initial: Record<string, string> = {}): StorageLike {
    const map = new Map<string, string>(Object.entries(initial));
    return {
        getItem: (key) => map.get(key) ?? null,
        setItem: (key, value) => { map.set(key, value); },
        removeItem: (key) => { map.delete(key); }
    };
}

test('IntroTutorialDirector freezes on each new step Briefing until [SPACE] and enforces calm breathing pauses', () => {
    const events: string[] = [];
    const dir = new IntroTutorialDirector({
        onSpawnRootsAhead: () => events.push('SPAWN_ROOTS'),
        onTriggerRain: () => events.push('TRIGGER_RAIN'),
        onClearRain: () => events.push('CLEAR_RAIN'),
        onPrepareSuppliesStep: () => events.push('PREPARE_SUPPLIES'),
        onTriggerBlisterStep: () => events.push('TRIGGER_BLISTER'),
        onSpawnPhotoHighlightAhead: () => events.push('SPAWN_PHOTO'),
        onTriggerGpxJunction: () => events.push('TRIGGER_GPX'),
        onSpawnBenchAhead: () => events.push('SPAWN_BENCH'),
        onSpawnVpAhead: () => events.push('SPAWN_VP'),
        onSpawnFinishAhead: () => events.push('SPAWN_FINISH'),
        onStepCompletedChime: () => events.push('CHIME'),
        onIntroFinished: () => events.push('FINISHED')
    });

    // Starts with 2.0s lively lead-in stride out of Start Arch
    assert.equal(dir.getPhase(), 'LEAD_IN');
    assert.equal(dir.isPausedForBriefing(), false);
    assert.equal(dir.getHudBanner(), undefined);

    // After 2.0s lead-in -> Step 1 enters BRIEFING pause awaiting [SPACE]
    dir.update(2.1, false, false);
    assert.equal(dir.getPhase(), 'BRIEFING');
    assert.equal(dir.isPausedForBriefing(), true);
    assert.equal(dir.getHudBanner()?.awaitingSpaceConfirm, true);

    // Gameplay inputs during BRIEFING must NOT trigger or complete step prematurely
    dir.onGaitShifted('RUSH');
    dir.onGaitShifted('REST');
    assert.equal(dir.getPhase(), 'BRIEFING');

    // Player presses [SPACE] -> briefing dismissed -> ACTIVE compact reminder pill!
    assert.equal(dir.confirmBriefing(), true);
    assert.equal(dir.getPhase(), 'ACTIVE');
    assert.equal(dir.isPausedForBriefing(), false);
    assert.equal(dir.getHudBanner()?.compactActive, true);

    // Complete Step 1 -> brief celebration (2.6s) -> stages roots off-screen in APPROACHING phase!
    dir.onGaitShifted('RUSH');
    dir.onGaitShifted('REST');
    assert.equal(dir.getPhase(), 'PAUSE');
    assert.equal(dir.isInBreathingPause(), true);
    assert.equal(dir.getHudBanner()?.celebrationOnly, true);
    assert.equal(events.includes('SPAWN_ROOTS'), false);

    // At 3.2s: Roots are staged off-screen beyond right horizon; enters APPROACHING (open sky, zero pop-in!)
    dir.update(3.2, false, false);
    assert.equal(dir.getPhase(), 'APPROACHING');
    assert.equal(dir.getTargetStep(), 'OBSTACLE');
    assert.equal(events.includes('SPAWN_ROOTS'), true);
    assert.equal(dir.getHudBanner(), undefined, 'Sky stays clean while roots scroll naturally in from horizon');

    // Still 750m off-screen -> remains APPROACHING without freezing!
    dir.update(2.0, false, false, 750);
    assert.equal(dir.getPhase(), 'APPROACHING');

    // Roots reach 230m ahead (clearly in view on the trail!) -> gently freezes on BRIEFING until [SPACE]!
    dir.update(0.1, false, false, 230);
    assert.equal(dir.getPhase(), 'BRIEFING', 'Step 2 should pause on Briefing once roots naturally scroll into view');
    assert.equal(dir.getCurrentStep(), 'OBSTACLE');
});

test('IntroTutorialDirector walks through all 11 mechanics (incl. Plaster, VP1, and Finish Arch)', () => {
    const events: string[] = [];
    const dir = new IntroTutorialDirector({
        onSpawnRootsAhead: () => events.push('SPAWN_ROOTS'),
        onTriggerRain: () => events.push('TRIGGER_RAIN'),
        onClearRain: () => events.push('CLEAR_RAIN'),
        onPrepareSuppliesStep: () => events.push('PREPARE_SUPPLIES'),
        onTriggerBlisterStep: () => events.push('TRIGGER_BLISTER'),
        onSpawnPhotoHighlightAhead: () => events.push('SPAWN_PHOTO'),
        onTriggerGpxJunction: () => events.push('TRIGGER_GPX'),
        onSpawnBenchAhead: () => events.push('SPAWN_BENCH'),
        onSpawnVpAhead: () => events.push('SPAWN_VP'),
        onSpawnFinishAhead: () => events.push('SPAWN_FINISH'),
        onStepCompletedChime: () => events.push('CHIME'),
        onIntroFinished: () => events.push('FINISHED')
    }, { initialLeadInSec: 0, interStepPauseSec: 0, pauseOnBriefing: false, waitForNaturalApproach: false });

    // 1. GAITS
    assert.equal(dir.getCurrentStep(), 'GAITS');
    dir.onGaitShifted('RUSH');
    dir.onGaitShifted('REST');
    assert.equal(dir.getCurrentStep(), 'OBSTACLE');
    assert.ok(events.includes('SPAWN_ROOTS'));

    // 2. OBSTACLE (missed roots retries cleanly)
    dir.onObstacleMissed();
    assert.equal(events.filter(e => e === 'SPAWN_ROOTS').length, 2);
    dir.onCleanStride();
    assert.equal(dir.getCurrentStep(), 'WEATHER');
    assert.ok(events.includes('TRIGGER_RAIN'));
    assert.equal(dir.getHudBanner()?.highlightKey, '3');

    // 3. WEATHER
    dir.onRainJacketToggled(true);
    assert.ok(events.includes('CLEAR_RAIN'));
    assert.equal(dir.getCurrentStep(), 'SUPPLIES');
    assert.ok(events.includes('PREPARE_SUPPLIES'));
    assert.equal(dir.getHudBanner()?.highlightKey, '1');

    // 4. SUPPLIES
    dir.onWaterUsed();
    assert.equal(dir.getHudBanner()?.highlightKey, '2');
    dir.onSnackUsed();
    assert.equal(dir.getCurrentStep(), 'PLASTER');
    assert.ok(events.includes('TRIGGER_BLISTER'));
    assert.equal(dir.getHudBanner()?.highlightKey, '4');

    // 5. PLASTER
    dir.onPlasterUsed();
    assert.equal(dir.getCurrentStep(), 'PHOTO');
    assert.ok(events.includes('SPAWN_PHOTO'));
    assert.equal(dir.getHudBanner()?.highlightKey, 'F');

    // 6. PHOTO
    dir.onPhotoTaken();
    assert.equal(dir.getCurrentStep(), 'MUSIC');
    assert.equal(dir.getHudBanner()?.highlightKey, 'M');

    // 7. MUSIC
    dir.onMusicToggled(true);
    assert.equal(dir.getHudBanner()?.highlightKey, 'N');
    dir.onTrackSkipped();
    assert.equal(dir.getCurrentStep(), 'GPX_NAVI');
    assert.ok(events.includes('TRIGGER_GPX'));
    assert.equal(dir.getHudBanner()?.highlightKey, 'H');

    // 8. GPX_NAVI
    dir.onGpxJunctionResolved();
    assert.equal(dir.getCurrentStep(), 'BENCH');
    assert.ok(events.includes('SPAWN_BENCH'));

    // 9. BENCH
    dir.onStoodUpFromBench();
    assert.equal(dir.getCurrentStep(), 'BENCH', 'Must sit before standing completes bench step');
    dir.update(0.8, true, false);
    dir.onStoodUpFromBench();
    assert.equal(dir.getCurrentStep(), 'AID_STATION');
    assert.ok(events.includes('SPAWN_VP'));

    // 10. AID_STATION (VP1)
    dir.onAidStationCompleted();
    assert.equal(dir.getCurrentStep(), 'FINISH');
    assert.ok(events.includes('SPAWN_FINISH'));

    // 11. FINISH ARCH
    dir.onFinishReached();
    assert.equal(dir.isCompleted(), true);
    assert.equal(dir.getCurrentStep(), 'DONE');
    assert.equal(dir.getHudBanner(), undefined);
    assert.ok(events.includes('FINISHED'));
});

test('Terrain introQuietMode eliminates random highlights/NPCs while exposing dynamic Intro VP1 & Finish markers', () => {
    const terrain = new Terrain(1);
    terrain.setIntroQuietMode(true);
    terrain.setOffset(0);

    // No random procedural highlights should exist anywhere across 25km in intro quiet mode!
    const emptyMarkers = terrain.getUpcomingMapMarkers(420, 25000, 240);
    assert.equal(emptyMarkers.length, 0, 'Intro quiet mode must suppress all procedural random highlights');

    // Dynamically place ONLY the choreographed intro props: Lookout Tower, Bench, fractional VP1, and fractional Finish!
    terrain.spawnIntroHighlightAhead(420, 300, 'LOOKOUT_TOWER');
    terrain.spawnIntroHighlightAhead(420, 1200, 'REST_BENCH');
    const vpKm = terrain.placeIntroVpAhead(1850);
    const finKm = terrain.placeIntroFinishAhead(2450);
    assert.ok(vpKm > 1.5 && finKm > vpKm);

    const markers = terrain.getUpcomingMapMarkers(420, 3500, 240);
    assert.ok(markers.some(m => m.kind === 'HIGHLIGHT'), 'Should include forced Lookout Tower');
    assert.ok(markers.some(m => m.kind === 'BENCH'), 'Should include forced Rest Bench');
    assert.ok(markers.some(m => m.kind === 'VP' && m.label === 'VP1'), 'Should include dynamic fractional VP1');
    assert.ok(markers.some(m => m.kind === 'FINISH'), 'Should include dynamic fractional Finish Arch');

    for (let i = 1; i < markers.length; i++) {
        assert.ok(markers[i].worldX >= markers[i - 1].worldX, 'Markers must be sorted ascending by worldX');
    }
});

test('SaveRepository.hasCompletedIntro handles fresh installs, legacy saves, and explicit completion', () => {
    const freshRepo = new SaveRepository(makeMemoryStorage());
    assert.equal(freshRepo.hasCompletedIntro(), false);

    const legacyRepo = new SaveRepository(makeMemoryStorage({
        [STORAGE_KEYS.charCreated]: 'true'
    }));
    assert.equal(legacyRepo.hasCompletedIntro(), true);

    freshRepo.markIntroCompleted();
    assert.equal(freshRepo.hasCompletedIntro(), true);
});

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

    // 3. WEATHER (full realistic cycle: put jacket ON -> walk dry in rain for ~6.5s -> sky clears -> take jacket OFF!)
    dir.onRainJacketToggled(true);
    assert.equal(events.includes('CLEAR_RAIN'), false, 'Rain must continue for several seconds after putting on jacket');
    assert.equal(dir.getCurrentStep(), 'WEATHER', 'Player should experience hiking dry in the rain first');
    dir.update(3.0, false, false);
    assert.equal(events.includes('CLEAR_RAIN'), false, 'Still raining mid-shower');
    dir.update(4.0, false, false);
    assert.ok(events.includes('CLEAR_RAIN'), 'Rain clears into sunshine after ~6.5s');
    assert.equal(dir.getCurrentStep(), 'WEATHER', 'Now player must take jacket back off in the sun');
    dir.onRainJacketToggled(false);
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

test('IntroTutorialDirector opens sunny take-off Briefing 3b after rain clears when pauseOnBriefing is enabled', () => {
    let rainCleared = false;
    const dir = new IntroTutorialDirector({
        onSpawnRootsAhead: () => {},
        onTriggerRain: () => {},
        onClearRain: () => { rainCleared = true; },
        onPrepareSuppliesStep: () => {},
        onTriggerBlisterStep: () => {},
        onSpawnPhotoHighlightAhead: () => {},
        onTriggerGpxJunction: () => {},
        onSpawnBenchAhead: () => {},
        onSpawnVpAhead: () => {},
        onSpawnFinishAhead: () => {},
        onStepCompletedChime: () => {},
        onIntroFinished: () => {}
    }, { initialLeadInSec: 0, interStepPauseSec: 0, pauseOnBriefing: true, waitForNaturalApproach: false });

    // Confirm & clear Step 1 + Step 2
    assert.equal(dir.confirmBriefing(), true);
    dir.onGaitShifted('RUSH');
    dir.onGaitShifted('REST');
    assert.equal(dir.confirmBriefing(), true);
    dir.onCleanStride();

    // Step 3 Briefing 3a (Rain starts!)
    assert.equal(dir.getCurrentStep(), 'WEATHER');
    assert.equal(dir.isPausedForBriefing(), true);
    assert.equal(dir.confirmBriefing(), true);

    // Put jacket ON -> stays raining while walking
    dir.onRainJacketToggled(true);
    assert.equal(rainCleared, false);
    assert.equal(dir.isPausedForBriefing(), false);

    // After 6.6s -> sky clears AND Briefing 3b pauses to explain taking off jacket!
    dir.update(6.6, false, false);
    assert.equal(rainCleared, true);
    assert.equal(dir.isPausedForBriefing(), true, 'Briefing 3b should pause when sun returns');
    assert.equal(dir.confirmBriefing(), true);

    // Take jacket OFF -> advances cleanly to Step 4!
    dir.onRainJacketToggled(false);
    assert.equal(dir.getCurrentStep(), 'SUPPLIES');
});

test('Terrain.inspectPhotoSubject returns exact live telephoto coordinates for wildlife & landmarks', () => {
    const terrain = new Terrain(2);
    terrain.setIntroQuietMode(true);
    terrain.setOffset(1000);
    const animalWx = terrain.spawnIntroHighlightAhead(400, 120, 'WILDLIFE');

    const subj = terrain.inspectPhotoSubject(400, false, false, 'CLEAR', 1.0);
    assert.equal(subj.motifId, 'wildlife_deer_ibex');
    assert.equal(subj.isTelephoto, true);
    assert.equal(subj.subjectWorldX, animalWx);
    assert.ok((subj.focusBoxW ?? 0) >= 50 && (subj.focusBoxH ?? 0) >= 40);
});

test('Terrain.inspectPhotoSubject prioritizes Woodpecker/Wildlife over a nearby Companion and limits Companion portraits to once per stage', () => {
    const terrain = new Terrain(1);
    terrain.configureStageEvents(14, {}, []);
    const compZone = terrain.getReservedZones().find(z => z.kind === 'COMPANION');
    assert.ok(compZone, 'Stage should spawn at least one Trail-Familie companion');

    // Place hiker right next to the companion, materialize NPC via update(), AND place a Woodpecker right in frame!
    terrain.setOffset(compZone.worldX - 460);
    terrain.update(0.1, 1.0, 400);
    terrain.spawnIntroHighlightAhead(400, 60, 'WOODPECKER_TREE');

    // Shot #1 MUST photograph the Woodpecker, NOT the companion!
    const shot1 = terrain.inspectPhotoSubject(400, false, false, 'CLEAR', 1.0);
    assert.equal(shot1.motifId, 'wildlife_woodpecker', 'Woodpecker must beat nearby companion');

    // Shot #2 (Woodpecker already captured) -> now takes 1 portrait of the Companion!
    const shot2 = terrain.inspectPhotoSubject(400, false, false, 'CLEAR', 1.0);
    assert.ok(shot2.label.includes('TRAIL-FAMILIE') || shot2.label.includes('TRAIL FAMILY'), `Expected companion portrait, got ${shot2.label}`);

    // Shot #3 -> same Companion is already photographed, so it must NOT hijack subsequent shots!
    const shot3 = terrain.inspectPhotoSubject(400, false, false, 'CLEAR', 1.0);
    assert.equal(shot3.label.includes('TRAIL-FAMILIE') || shot3.label.includes('TRAIL FAMILY'), false, 'Same companion must not be photographed repeatedly');
});

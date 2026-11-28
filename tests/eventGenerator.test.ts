import test from 'node:test';
import assert from 'node:assert/strict';
import { EventGenerator } from '../src/domain/EventGenerator';
import type { GameOverStats } from '../src/domain/types';
import { setLanguage } from '../src/i18n/i18n';

function createBaseStats(overrides: Partial<GameOverStats> = {}): GameOverStats {
    return {
        distanceKm: 15,
        elapsedSeconds: 9000,
        elevationHm: 350,
        karmaCount: 1,
        karmaTp: 15,
        discoveryCount: 2,
        discoveryTp: 20,
        wildlifeCount: 2,
        maxHeartRate: 158,
        photoCount: 1,
        photoTp: 20,
        capturedPhotos: [],
        navSuccessCount: 1,
        offTrackCount: 0,
        reason: 'FINISHED',
        ...overrides
    };
}

test('first four stages cycle through FOREST, MEADOW, VILLAGE, CITY themes with bilingual titles', () => {
    setLanguage('de', false);
    const s1De = EventGenerator.getEventForLevel(1);
    const s2De = EventGenerator.getEventForLevel(2);
    const s3De = EventGenerator.getEventForLevel(3);
    const s4De = EventGenerator.getEventForLevel(4);

    assert.equal(s1De.landscapeTheme, 'FOREST');
    assert.equal(s2De.landscapeTheme, 'MEADOW');
    assert.equal(s3De.landscapeTheme, 'VILLAGE');
    assert.equal(s4De.landscapeTheme, 'CITY');
    assert.ok(s1De.title.includes('-'));
    assert.ok(s1De.elevationHm > 0);
    assert.equal(s1De.distanceKm, 12);

    setLanguage('en', false);
    const s1En = EventGenerator.getEventForLevel(1);
    assert.equal(s1En.landscapeTheme, 'FOREST');
    assert.ok(!s1En.title.includes('-'));
    assert.equal(s1En.distanceKm, s1De.distanceKm);
    assert.equal(s1En.elevationHm, s1De.elevationHm);

    setLanguage('de', false);
});

test('calculateStars enforces 3-star, 2-star, and 1-star cutoff thresholds', () => {
    assert.equal(EventGenerator.calculateStars(7200, 10000), 3);
    assert.equal(EventGenerator.calculateStars(8600, 10000), 2);
    assert.equal(EventGenerator.calculateStars(9900, 10000), 1);
});

test('calculateStageRewards handles first clear, replay 35%, speed bonus, personal best, and failure', () => {
    const evt = EventGenerator.getEventForLevel(4);
    const fastTime = Math.round(evt.maxTimeSeconds * 0.65);

    const firstClear = EventGenerator.calculateStageRewards(
        evt,
        createBaseStats({ distanceKm: evt.distanceKm, elapsedSeconds: fastTime, reason: 'FINISHED' }),
        0,
        undefined,
        4
    );

    assert.equal(firstClear.earnedStars, 3);
    assert.equal(firstClear.isReplayFinish, false);
    assert.equal(firstClear.finishBonusTp, Math.round(evt.baseRewardTp * 1.35));
    assert.ok(firstClear.speedBonusTp > 0);
    assert.equal(firstClear.pbBonusTp, 0);
    assert.equal(firstClear.isNewBestTime, true);
    assert.equal(firstClear.shouldUnlockNextStage, true);

    const fasterReplay = EventGenerator.calculateStageRewards(
        evt,
        createBaseStats({ distanceKm: evt.distanceKm, elapsedSeconds: fastTime - 300, reason: 'FINISHED' }),
        3,
        fastTime,
        5
    );

    assert.equal(fasterReplay.isReplayFinish, true);
    assert.equal(fasterReplay.finishBonusTp, Math.round(Math.round(evt.baseRewardTp * 1.35) * 0.35));
    assert.equal(fasterReplay.pbBonusTp, 15);
    assert.equal(fasterReplay.shouldUnlockNextStage, false);

    const exhausted = EventGenerator.calculateStageRewards(
        evt,
        createBaseStats({ distanceKm: 6, reason: 'EXHAUSTED' }),
        0,
        undefined,
        4
    );
    assert.equal(exhausted.finishBonusTp, 0);
    assert.equal(exhausted.speedBonusTp, 0);
    assert.equal(exhausted.earnedStars, 0);
    assert.equal(exhausted.distanceTp, 30);
    assert.equal(exhausted.totalEarnedTp, 30 + 15 + 20 + 20);
});

test('formatCutoffHours formats whole and fractional hours cleanly', () => {
    assert.equal(EventGenerator.formatCutoffHours(3 * 3600), '3:00h');
    assert.equal(EventGenerator.formatCutoffHours(3 * 3600 + 45 * 60), '3h 45m');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_APPEARANCE } from '../src/domain/appearance';
import { SaveRepository, STORAGE_KEYS, type StorageLike } from '../src/persistence/SaveRepository';

class MemoryStorage implements StorageLike {
    public readonly map = new Map<string, string>();
    getItem(key: string): string | null { return this.map.get(key) ?? null; }
    setItem(key: string, value: string): void { this.map.set(key, value); }
    removeItem(key: string): void { this.map.delete(key); }
}

test('SaveRepository round-trips progress using exact legacy localStorage keys', () => {
    const mem = new MemoryStorage();
    const repo = new SaveRepository(mem);

    repo.saveProgress({
        playerLevel: 7,
        trailPoints: 845,
        stageStars: { 1: 3, 2: 2 },
        bestStageTimes: { 1: 7200 },
        hasCreatedCharacter: true,
        appearance: { ...DEFAULT_APPEARANCE, jacketColor: '#ff0000' },
        upgrades: { shoeLevel: 3, cardioLevel: 2, packLevel: 4, weatherLevel: 2 }
    });

    assert.equal(mem.getItem(STORAGE_KEYS.level), '7');
    assert.equal(mem.getItem(STORAGE_KEYS.trailPoints), '845');
    assert.equal(mem.getItem(STORAGE_KEYS.charCreated), 'true');

    const loaded = repo.loadProgress();
    assert.equal(loaded.playerLevel, 7);
    assert.equal(loaded.trailPoints, 845);
    assert.equal(loaded.stageStars[1], 3);
    assert.equal(loaded.bestStageTimes[1], 7200);
    assert.equal(loaded.hasCreatedCharacter, true);
    assert.equal(loaded.appearance.jacketColor, '#ff0000');
    assert.equal(loaded.upgrades.packLevel, 4);
});

test('SaveRepository migrates legacy v3 appearance and survives corrupt JSON', () => {
    const mem = new MemoryStorage();
    mem.setItem(STORAGE_KEYS.appearanceLegacyV3, JSON.stringify({
        bodyType: 'MALE',
        hairStyle: 'BRAIDS',
        jacketColor: '#123456'
    }));
    mem.setItem(STORAGE_KEYS.stageStars, '{not valid json');

    const repo = new SaveRepository(mem);
    const loaded = repo.loadProgress();

    assert.equal(loaded.appearance.bodyType, 'MALE');
    assert.equal(loaded.appearance.hairStyle, 'LONG');
    assert.equal(loaded.appearance.jacketColor, '#123456');
    assert.deepEqual(loaded.stageStars, {});
});

test('SaveRepository persists coach tips and music mute state', () => {
    const mem = new MemoryStorage();
    const repo = new SaveRepository(mem);

    repo.saveSeenCoachTips(new Set(['tip_a', 'tip_b']));
    assert.deepEqual(Array.from(repo.loadSeenCoachTips()).sort(), ['tip_a', 'tip_b']);
    repo.clearSeenCoachTips();
    assert.equal(repo.loadSeenCoachTips().size, 0);

    assert.equal(repo.loadMusicMuted(), false);
    repo.saveMusicMuted(true);
    assert.equal(repo.loadMusicMuted(), true);
});

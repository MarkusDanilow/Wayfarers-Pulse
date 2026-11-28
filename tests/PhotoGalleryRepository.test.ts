import test from 'node:test';
import assert from 'node:assert/strict';
import type { GalleryPhotoRecord } from '../src/domain/types';
import { PhotoGalleryRepository, groupPhotosByStage } from '../src/persistence/PhotoGalleryRepository';
import type { StorageLike } from '../src/persistence/SaveRepository';

class MemoryStorage implements StorageLike {
    private readonly map = new Map<string, string>();
    getItem(key: string): string | null { return this.map.get(key) ?? null; }
    setItem(key: string, value: string): void { this.map.set(key, value); }
    removeItem(key: string): void { this.map.delete(key); }
}

function makePhoto(overrides: Partial<GalleryPhotoRecord> & { id: string; stageLevel: number }): GalleryPhotoRecord {
    return {
        stageTitle: overrides.stageLevel > 0 ? `Etappe ${overrides.stageLevel}` : 'Freies Training',
        biomeIcon: '🌲',
        label: 'Waldpfad',
        bonusTp: 10,
        distanceKm: 1.5,
        capturedAt: 1000,
        dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
        ...overrides
    };
}

test('PhotoGalleryRepository saves, groups by stage (Level 1, Level 2, ..., Training), and deletes cleanly', async () => {
    const repo = new PhotoGalleryRepository(new MemoryStorage());

    await repo.savePhoto(makePhoto({ id: 'p_train', stageLevel: 0, capturedAt: 5000 }));
    await repo.savePhoto(makePhoto({ id: 'p_lvl2_a', stageLevel: 2, capturedAt: 2000 }));
    await repo.savePhoto(makePhoto({ id: 'p_lvl1_a', stageLevel: 1, capturedAt: 1000 }));
    await repo.savePhoto(makePhoto({ id: 'p_lvl1_b', stageLevel: 1, capturedAt: 3000 }));
    await repo.savePhoto(makePhoto({ id: 'p_lvl1_c', stageLevel: 1, capturedAt: 2500 }));

    assert.equal(await repo.getPhotoCount(), 5);

    const all = await repo.getAllPhotos();
    const groups = groupPhotosByStage(all);
    assert.deepEqual(groups.map(g => g.stageLevel), [1, 2, 0], 'Stages should sort ascending with Free Training (0) last');
    assert.deepEqual(groups[0].photos.map(p => p.id), ['p_lvl1_b', 'p_lvl1_c', 'p_lvl1_a'], 'Photos inside stage should sort newest-first');
    assert.equal(groups[1].photos.length, 1);
    assert.equal(groups[2].photos.length, 1);

    await repo.deletePhoto('p_lvl1_c');
    assert.equal(await repo.getPhotoCount(), 4);
    assert.equal((await repo.getPhotosForStage(1)).length, 2);

    await repo.clearStagePhotos(1);
    assert.equal(await repo.getPhotoCount(), 2);
    assert.equal((await repo.getPhotosForStage(1)).length, 0);
});

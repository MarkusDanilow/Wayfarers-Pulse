import test from 'node:test';
import assert from 'node:assert/strict';
import { EventGenerator } from '../src/domain/EventGenerator';
import { FIELD_GUIDE_CATALOG, getFieldGuideCompletion } from '../src/domain/fieldGuide';
import {
    DEFAULT_LOADOUT,
    computeLoadoutStats,
    normalizeLoadout,
    normalizeOwnedGear,
    type PackLoadout
} from '../src/domain/gearCatalog';
import {
    SIGNATURE_LANDMARKS,
    getSignatureLandmarkForLevel,
    getSignatureLandmarkWorldX
} from '../src/domain/signatureLandmarks';
import { buildStageForecast } from '../src/domain/stageForecast';
import { Player } from '../src/entities/Player';
import { SaveRepository, type StorageLike } from '../src/persistence/SaveRepository';

class MemoryStorage implements StorageLike {
    private readonly map = new Map<string, string>();
    getItem(key: string): string | null { return this.map.get(key) ?? null; }
    setItem(key: string, value: string): void { this.map.set(key, value); }
    removeItem(key: string): void { this.map.delete(key); }
}

test('computeLoadoutStats calculates ultralight bonus, overload state, and gadget perks accurately', () => {
    const ultralight: PackLoadout = {
        shoeId: 'trailrunner',
        jacketId: 'ultralight_wind',
        backpackId: 'ultralight_30',
        packRainJacket: false,
        waterCount: 1,
        snackCount: 1,
        plasterCount: 1,
        gadgets: ['telephoto_lens', 'powerbank']
    };
    const ulStats = computeLoadoutStats(ultralight);
    assert.equal(ulStats.weightClass, 'ULTRALIGHT');
    assert.ok(ulStats.speedMult > 1.1, `Expected trailrunner + ultralight speed boost, got ${ulStats.speedMult}`);
    assert.equal(ulStats.batteryDrainMult, 0.5);
    assert.equal(ulStats.bonusPhotoSlots, 2);
    assert.equal(ulStats.photoRangeMult, 1.85);
    assert.equal(ulStats.photoTpMult, 1.5);

    const overloaded: PackLoadout = {
        shoeId: 'leather_boots',
        jacketId: 'gore_hardshell',
        backpackId: 'daypack_20',
        packRainJacket: true,
        waterCount: 4,
        snackCount: 4,
        plasterCount: 3,
        gadgets: ['trekking_poles', 'powerbank', 'telephoto_lens', 'thermos_flask']
    };
    const overStats = computeLoadoutStats(overloaded);
    assert.equal(overStats.weightClass, 'OVERLOADED');
    assert.ok(overStats.totalWeightKg > overStats.maxWeightKg);
});

test('Player respects packed supplies, missing rain jacket, thermos warming, and powerbank slots', () => {
    const player = new Player();
    player.applyPackLoadout({
        ...DEFAULT_LOADOUT,
        packRainJacket: false,
        waterCount: 3,
        snackCount: 2,
        plasterCount: 0,
        gadgets: ['thermos_flask', 'powerbank']
    });

    assert.equal(player.waterCharges, 3);
    assert.equal(player.snackCharges, 2);
    assert.equal(player.plasterCharges, 0);
    assert.equal(player.maxPhotosPerStage, 10);
    assert.equal(player.toggleRainJacket(), false, 'Cannot put on jacket when left at home');
    assert.equal(player.isWearingRainJacket, false);

    player.stamina = 60;
    player.thermalBalance = -60;
    assert.equal(player.useWater(), true);
    assert.ok(player.thermalBalance > -60, 'Thermos flask should warm up chilled player when drinking');
});

test('Signature Landmarks & Stage Forecasts span irregularly through Stage #100 with clean placement', () => {
    assert.equal(SIGNATURE_LANDMARKS.length, 20);

    // Strictly ascending unique stage levels from Stage #1 all the way to Stage #100!
    const levels = SIGNATURE_LANDMARKS.map(l => l.stageLevel);
    assert.equal(levels[0], 1);
    assert.equal(levels[levels.length - 1], 100);
    for (let i = 1; i < levels.length; i++) {
        assert.ok(levels[i] > levels[i - 1], `Stage levels must be strictly ascending: ${levels[i - 1]} < ${levels[i]}`);
    }
    assert.ok(levels.filter(lvl => lvl > 30).length === 10, 'Must include 10 high-level landmarks between Stages #31 and #100');

    const tour12 = EventGenerator.getEventForLevel(12);
    const fc12 = buildStageForecast(12, tour12);
    assert.equal(fc12.signatureLandmark?.id, 'sig_iron_tower');
    assert.equal(getSignatureLandmarkForLevel(5), null);

    const tour100 = EventGenerator.getEventForLevel(100);
    const fc100 = buildStageForecast(100, tour100);
    assert.equal(fc100.signatureLandmark?.id, 'sig_legend_crown');

    const sig12 = fc12.signatureLandmark!;
    const vps = [8, 16];
    const wx = getSignatureLandmarkWorldX(sig12, tour12.distanceKm, vps);
    assert.ok(wx > 2000 && wx < tour12.distanceKm * 1000, 'Stage #12 landmark must sit inside the stage');

    const wx100 = getSignatureLandmarkWorldX(fc100.signatureLandmark!, tour100.distanceKm, [10, 20, 30, 40, 50, 60, 70, 80, 90]);
    assert.ok(wx100 > 20000 && wx100 < tour100.distanceKm * 1000, 'Stage #100 Crown landmark must sit cleanly inside the 100 km stage');

    const guideEmpty = getFieldGuideCompletion({});
    assert.equal(guideEmpty.total, FIELD_GUIDE_CATALOG.length);
    assert.equal(guideEmpty.total, 34);
    assert.equal(guideEmpty.signaturesTotal, 20);
    assert.equal(guideEmpty.discovered, 0);
});

test('SaveRepository persists ownedGear, defaultLoadout, and fieldGuide cleanly alongside legacy progress', () => {
    const storage = new MemoryStorage();
    const repo = new SaveRepository(storage);

    const owned = normalizeOwnedGear({
        shoes: ['sneaker', 'trailrunner'],
        jackets: ['fleece_rain', 'gore_hardshell'],
        backpacks: ['daypack_20', 'ultralight_30'],
        gadgets: ['trekking_poles', 'telephoto_lens']
    });
    const loadout = normalizeLoadout({
        shoeId: 'trailrunner',
        jacketId: 'gore_hardshell',
        backpackId: 'ultralight_30',
        packRainJacket: true,
        waterCount: 3,
        snackCount: 2,
        plasterCount: 2,
        gadgets: ['trekking_poles', 'telephoto_lens']
    }, owned);

    repo.saveOwnedGear(owned);
    repo.saveDefaultLoadout(loadout);
    repo.saveFieldGuide({
        sig_iron_tower: { discoveredAt: 123456, stageLevel: 12, photoId: 'ph_1' }
    });

    const loaded = repo.loadProgress();
    assert.deepEqual(loaded.ownedGear, owned);
    assert.deepEqual(loaded.defaultLoadout, loadout);
    assert.equal(loaded.fieldGuide['sig_iron_tower']?.stageLevel, 12);
    assert.equal(getFieldGuideCompletion(loaded.fieldGuide).signaturesDiscovered, 1);
});

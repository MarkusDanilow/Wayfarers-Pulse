import test from 'node:test';
import assert from 'node:assert/strict';
import { Player } from '../src/entities/Player';
import { Terrain } from '../src/world/Terrain';
import type { HikerNPC } from '../src/world/types';

function createMockBlisterNpc(worldX: number): HikerNPC {
    return {
        id: 42,
        worldX,
        baseSpeed: 0.5,
        isResting: true,
        stateTimer: 10,
        stepPhase: 0,
        skinCol: '#c68642',
        hairStyle: 'CAP',
        jacketCol: '#3b7a57',
        packCol: '#5c4028',
        hatCol: '#1a1412',
        needType: 'NEED_PLASTER',
        shortCallout: 'BLASE! PFLASTER?',
        thankYouText: '+4% MAX',
        interacted: false,
        greetedSoundPlayed: false
    };
}

test('missing-item NPC never blocks collecting an overlapping berry patch with SPACE', () => {
    const terrain = new Terrain(1);
    const player = new Player();
    player.plasterCharges = 0;

    // Seed both a blistered NPC and a berry patch at the exact same world position (sector 2, worldX = 2000)
    const targetWorldX = 2000;
    const spawner = (terrain as unknown as {
        spawner: { sectorHighlightCache: Map<number, { worldX: number; type: string } | null>; sectorSize: number };
        npcSystem: { npcs: HikerNPC[] };
    }).spawner;
    const npcSystem = (terrain as unknown as { npcSystem: { npcs: HikerNPC[] } }).npcSystem;

    const sector = Math.floor(targetWorldX / spawner.sectorSize);
    spawner.sectorHighlightCache.set(sector, { worldX: targetWorldX, type: 'BERRY_PATCH' });
    npcSystem.npcs = [createMockBlisterNpc(targetWorldX)];

    // Advance terrain so playerScreenX=300 stands exactly at worldX=2000
    terrain.addBonusOffsetMeters(targetWorldX - 300);

    // 1. Player has 0 plasters -> SPACE must skip unhelpable NPC and collect BERRY_PATCH!
    const firstResult = terrain.tryInteractAtPlayer(300, player);
    assert.equal(firstResult, 'BERRY_PATCH');

    // 2. Now berry patch is collected and player still has 0 plasters -> returns NPC_NO_ITEM
    const secondResult = terrain.tryInteractAtPlayer(300, player);
    assert.equal(secondResult, 'NPC_NO_ITEM');
});

test('helpable NPC takes priority when player has required item, then overlapping spot remains collectible', () => {
    const terrain = new Terrain(1);
    const player = new Player();
    player.plasterCharges = 1;

    const targetWorldX = 2000;
    const spawner = (terrain as unknown as {
        spawner: { sectorHighlightCache: Map<number, { worldX: number; type: string } | null>; sectorSize: number };
    }).spawner;
    const npcSystem = (terrain as unknown as { npcSystem: { npcs: HikerNPC[] } }).npcSystem;

    const sector = Math.floor(targetWorldX / spawner.sectorSize);
    spawner.sectorHighlightCache.set(sector, { worldX: targetWorldX, type: 'BERRY_PATCH' });
    npcSystem.npcs = [createMockBlisterNpc(targetWorldX)];

    terrain.addBonusOffsetMeters(targetWorldX - 300);

    // 1. First SPACE helps NPC because player HAS a plaster
    assert.equal(terrain.tryInteractAtPlayer(300, player), 'NPC_HELPED');
    assert.equal(player.plasterCharges, 0);

    // 2. Second SPACE collects the overlapping berry patch!
    assert.equal(terrain.tryInteractAtPlayer(300, player), 'BERRY_PATCH');
});

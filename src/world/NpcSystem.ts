import { GAME_CONFIG } from '../config/gameConfig';
import type { Player } from '../entities/Player';
import { tr } from '../i18n/i18n';
import { deterministicHash } from '../utils/math';
import type { HikerNPC, HikerNeedType } from './types';

/**
 * Manages fellow trail hikers (spawning, pacing, overtakers, resting/helping needs,
 * and finish-line celebration stopping).
 */
export class NpcSystem {
    private npcs: HikerNPC[] = [];
    private nextNpcSpawnWorldX = 700;
    private nextOvertakerTimer = 35;
    private nextNpcId = 1;

    public getNpcs(): readonly HikerNPC[] {
        return this.npcs;
    }

    public update(
        offset: number,
        dtScale: number,
        targetDistanceKm: number | undefined,
        getSlopeAtWorldX: (worldX: number) => number
    ): void {
        const dtSeconds = dtScale / 60;
        const finishWorldX = targetDistanceKm !== undefined
            ? GAME_CONFIG.player.startX + targetDistanceKm * 1000
            : null;

        while (this.nextNpcSpawnWorldX < offset + 2200) {
            if (finishWorldX !== null && this.nextNpcSpawnWorldX >= finishWorldX - 240) {
                break;
            }
            const startXOffset = GAME_CONFIG.player.startX;
            const distFrom5KmSign = Math.abs(((this.nextNpcSpawnWorldX - startXOffset) % 5000) - 2500);
            if (distFrom5KmSign < 2320) {
                this.spawnHikerNPC(this.nextNpcSpawnWorldX, false);
            }
            this.nextNpcSpawnWorldX += 750 + Math.floor(Math.random() * 500);
        }

        this.nextOvertakerTimer -= dtSeconds;
        if (this.nextOvertakerTimer <= 0) {
            this.nextOvertakerTimer = 42 + Math.random() * 35;
            if (finishWorldX === null || offset < finishWorldX - 350) {
                this.spawnHikerNPC(offset - 80, true);
            }
        }

        for (const npc of this.npcs) {
            if (finishWorldX !== null && npc.worldX >= finishWorldX - 15) {
                const slotOffset = 20 + (npc.id % 5) * 28;
                npc.worldX = Math.min(npc.worldX, finishWorldX + slotOffset);
                npc.celebratingFinish = true;
                npc.isResting = false;
                npc.needType = 'NONE';
                continue;
            }

            npc.stateTimer -= dtSeconds;
            if (npc.stateTimer <= 0) {
                if (npc.needType !== 'NONE' && !npc.interacted) {
                    npc.isResting = true;
                    npc.stateTimer = 10;
                } else {
                    npc.isResting = !npc.isResting;
                    npc.stateTimer = npc.isResting ? (5 + Math.random() * 7) : (18 + Math.random() * 24);
                }
            }

            if (!npc.isResting) {
                const slope = getSlopeAtWorldX(npc.worldX);
                const slopeMod = Math.max(0.68, Math.min(1.18, 1.0 - slope * 0.014));
                const actualNpcSpeed = npc.baseSpeed * slopeMod;
                npc.worldX += actualNpcSpeed * dtScale;
                if (finishWorldX !== null && npc.worldX >= finishWorldX - 15) {
                    npc.worldX = finishWorldX + 20 + (npc.id % 5) * 28;
                    npc.celebratingFinish = true;
                }
                npc.stepPhase += actualNpcSpeed * 0.14 * dtScale;
            }
        }

        this.npcs = this.npcs.filter(
            npc => npc.worldX > offset - 600 && npc.worldX < offset + 3500
        );
    }

    public tryInteractAt(playerWorldX: number, player: Player): 'NPC_HELPED' | 'NPC_NO_ITEM' | null {
        let sawUnhelpableNpc = false;

        for (const npc of this.npcs) {
            if (npc.needType !== 'NONE' && !npc.interacted && Math.abs(npc.worldX - playerWorldX) < 185) {
                if (npc.needType === 'NEED_PLASTER') {
                    if (player.plasterCharges <= 0) {
                        sawUnhelpableNpc = true;
                        continue;
                    }
                    player.plasterCharges--;
                    npc.interacted = true;
                    npc.isResting = false;
                    npc.baseSpeed = 0.88;
                    player.restoreFatigueCap(4);
                    player.recordKarmaHelp(15);
                    player.triggerFlowBoost(900, 10, tr('★ PFLASTER GEGEBEN: +4% MAX & +15 TP!', '★ PLASTER SHARED: +4% MAX & +15 TP!'));
                    return 'NPC_HELPED';
                }
                if (npc.needType === 'NEED_SNACK') {
                    if (player.snackCharges <= 0) {
                        sawUnhelpableNpc = true;
                        continue;
                    }
                    player.snackCharges--;
                    npc.interacted = true;
                    npc.isResting = false;
                    npc.baseSpeed = 0.88;
                    player.restoreFatigueCap(4);
                    player.recordKarmaHelp(15);
                    player.triggerFlowBoost(900, 12, tr('★ RIEGEL GETEILT: +4% MAX & +15 TP!', '★ SNACK SHARED: +4% MAX & +15 TP!'));
                    return 'NPC_HELPED';
                }
                if (npc.needType === 'NEED_WATER') {
                    if (player.waterCharges <= 0) {
                        sawUnhelpableNpc = true;
                        continue;
                    }
                    player.waterCharges--;
                    npc.interacted = true;
                    npc.isResting = false;
                    npc.baseSpeed = 0.88;
                    player.restoreFatigueCap(3);
                    player.recordKarmaHelp(15);
                    player.triggerFlowBoost(800, 10, tr('★ WASSER GETEILT: +3% MAX & +15 TP!', '★ WATER SHARED: +3% MAX & +15 TP!'));
                    return 'NPC_HELPED';
                }
                if (npc.needType === 'NEED_DIRECTIONS') {
                    npc.interacted = true;
                    npc.isResting = false;
                    npc.baseSpeed = 0.92;
                    player.recordKarmaHelp(15);
                    player.triggerFlowBoost(700, 5, tr('🗺️ WEG GEWIESEN: FLOW & +15 TP!', '🗺️ DIRECTIONS GIVEN: FLOW & +15 TP!'));
                    return 'NPC_HELPED';
                }
            }
        }
        return sawUnhelpableNpc ? 'NPC_NO_ITEM' : null;
    }

    private spawnHikerNPC(worldX: number, forceFastOvertaker = false): void {
        const seed = this.nextNpcId++;
        const skinTones = ['#3b2219', '#5c3828', '#8d5524', '#c68642', '#e0ac69', '#f2ccb0', '#ffe0c8'];
        const hairStyles: HikerNPC['hairStyle'][] = ['PONYTAIL', 'BUN', 'BRAIDS', 'HIJAB', 'CAP', 'BEANIE'];
        const jackets = ['#c85a32', '#3b7a57', '#3d6b8c', '#b8862d', '#7a4b6e', '#4f7cac', '#8cb369'];
        const packs = ['#2b343b', '#5c4028', '#8c4227', '#384740', '#4a3525'];
        const hats = ['#1a1412', '#2b1b12', '#e09f3e', '#d94136', '#7a4b6e', '#3d5943'];
        const mutters = [
            tr('Servus!', 'Howdy!'),
            tr('Moin!', 'Morning!'),
            tr('Starke Pace!', 'Strong pace!'),
            tr('Zieh durch!', 'Keep going!')
        ];

        let needType: HikerNeedType = 'NONE';
        let isResting = false;
        let baseSpeed = 0.56 + deterministicHash(seed * 3.7) * 0.32;
        let shortMutter: string | undefined;
        let shortCallout = '';
        let thankYouText = '';

        if (forceFastOvertaker) {
            baseSpeed = 1.24 + (seed % 3) * 0.08;
            isResting = false;
            shortMutter = tr('Links vorbei!', 'On your left!');
        } else {
            const eventRoll = deterministicHash(seed * 17.3);

            if (eventRoll < 0.065) {
                needType = 'NEED_PLASTER';
                isResting = true;
                baseSpeed = 0.48;
                shortCallout = tr('BLASE! PFLASTER?', 'BLISTER! PLASTER?');
                thankYouText = tr('+4% MAX-CAP, FLOW & +15 TP!', '+4% MAX CAP, FLOW & +15 TP!');
            } else if (eventRoll < 0.13) {
                needType = 'NEED_SNACK';
                isResting = true;
                baseSpeed = 0.50;
                shortCallout = tr('HUNGERAST! RIEGEL?', 'BONKED! SNACK?');
                thankYouText = tr('+4% MAX-CAP, FLOW & +15 TP!', '+4% MAX CAP, FLOW & +15 TP!');
            } else if (eventRoll < 0.19) {
                needType = 'NEED_WATER';
                isResting = true;
                baseSpeed = 0.52;
                shortCallout = tr('DURST! WASSER?', 'THIRSTY! WATER?');
                thankYouText = tr('+3% MAX-CAP, FLOW & +15 TP!', '+3% MAX CAP, FLOW & +15 TP!');
            } else if (eventRoll < 0.25) {
                needType = 'NEED_DIRECTIONS';
                isResting = true;
                baseSpeed = 0.62;
                shortCallout = tr('VERLAUFEN! WEG?', 'LOST! WAY?');
                thankYouText = tr('0.7 KM FLOW & +15 TP KARMA!', '0.7 KM FLOW & +15 TP KARMA!');
            } else {
                needType = 'NONE';
                isResting = eventRoll > 0.86;
                if (deterministicHash(seed * 9.1) < 0.25) {
                    shortMutter = mutters[seed % mutters.length];
                }
            }
        }

        this.npcs.push({
            id: seed,
            worldX,
            baseSpeed,
            isResting,
            stateTimer: 9 + Math.random() * 15,
            stepPhase: Math.random() * 10,
            skinCol: skinTones[seed % skinTones.length],
            hairStyle: hairStyles[seed % hairStyles.length],
            jacketCol: jackets[seed % jackets.length],
            packCol: packs[seed % packs.length],
            hatCol: hats[seed % hats.length],
            needType,
            shortMutter,
            shortCallout,
            thankYouText,
            interacted: false,
            greetedSoundPlayed: false
        });
    }
}

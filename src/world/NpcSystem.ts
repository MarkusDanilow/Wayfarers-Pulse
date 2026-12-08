import { GAME_CONFIG } from '../config/gameConfig';
import {
    getBondStarsString,
    getCompanionById,
    getCompanionGreeting,
    getCompanionPerk,
    getCompanionWalkLine,
    getCompanionBondTier,
    pickStageCompanions,
    type BondTier,
    type CompanionDef,
    type CompanionInteractionEvent,
    type TrailFamilyProgress
} from '../domain/trailFamily';
import type { Player } from '../entities/Player';
import { tr } from '../i18n/i18n';
import { deterministicHash } from '../utils/math';
import { findClearWorldXInRange, type ReservedZone } from './EventClearance';
import type { HikerNPC, HikerNeedType } from './types';

interface ScheduledCompanion {
    worldX: number;
    def: CompanionDef;
    bondTier: BondTier;
    spawned: boolean;
}

/**
 * Manages fellow trail hikers AND persistent recurring Trail-Familie companions
 * (spawning, pacing, overtakers, side-by-side walking, resting/helping needs,
 * and finish-line celebration stopping).
 */
export class NpcSystem {
    private npcs: HikerNPC[] = [];
    private nextNpcSpawnWorldX = 700;
    private nextOvertakerTimer = 35;
    private nextNpcId = 1;
    private scheduledCompanions: ScheduledCompanion[] = [];
    private lastCompanionEvent: CompanionInteractionEvent | null = null;

    public getNpcs(): readonly HikerNPC[] {
        return this.npcs;
    }

    public consumeLastCompanionEvent(): CompanionInteractionEvent | null {
        const evt = this.lastCompanionEvent;
        this.lastCompanionEvent = null;
        return evt;
    }

    public findNearbyCompanion(playerWorldX: number, maxRange: number): HikerNPC | null {
        let best: HikerNPC | null = null;
        let bestDist = maxRange;
        for (const npc of this.npcs) {
            if (!npc.companionId) continue;
            const d = Math.abs(npc.worldX - playerWorldX);
            if (d < bestDist) {
                bestDist = d;
                best = npc;
            }
        }
        return best;
    }

    /**
     * Checks whether any un-interacted companion or needy fellow hiker is within
     * `[-behindM, +aheadM]` of the player so junctions or modals never overlap them.
     */
    public hasActionableNpcNear(playerWorldX: number, aheadM: number, behindM: number): boolean {
        for (const npc of this.npcs) {
            if (npc.needType === 'NONE' || npc.interacted) continue;
            const dx = npc.worldX - playerWorldX;
            if (dx >= -behindM && dx <= aheadM) return true;
        }
        for (const sc of this.scheduledCompanions) {
            if (sc.spawned) continue;
            const dx = sc.worldX - playerWorldX;
            if (dx >= -behindM && dx <= aheadM) return true;
        }
        return false;
    }

    /**
     * Places the stage's recurring Trail-Familie companions along the route,
     * keeping strict clearance from Aid Stations (VPs), Signature Landmarks, Forks, and start/finish gates.
     * Returns the placed worldX coordinates so highlights/benches stay clear of companions too.
     */
    public configureStageCompanions(
        stageLevel: number,
        distanceKm: number | undefined,
        vpList: readonly number[],
        progress: TrailFamilyProgress,
        reservedZones: readonly ReservedZone[] = []
    ): number[] {
        this.scheduledCompanions = [];
        const totalKm = distanceKm ?? 14;
        const defs = pickStageCompanions(stageLevel, totalKm);
        const fractions = defs.length === 1
            ? [0.42]
            : (defs.length === 2 ? [0.27, 0.67] : [0.22, 0.52, 0.78]);

        const startX = GAME_CONFIG.player.startX;
        const minWorldX = startX + 1500;
        const maxWorldX = startX + Math.max(1800, totalKm * 1000 - 1400);

        const activeZones: ReservedZone[] = [...reservedZones];
        if (activeZones.length === 0) {
            for (const vpKm of vpList) {
                activeZones.push({ worldX: startX + vpKm * 1000, radius: 520, kind: 'VP' });
            }
        }

        const placedWorldXs: number[] = [];
        defs.forEach((def, idx) => {
            const preferredX = startX + Math.round(totalKm * 1000 * (fractions[idx] ?? 0.5));
            const clampedPreferred = Math.max(minWorldX, Math.min(maxWorldX, preferredX));
            const clearX = findClearWorldXInRange(clampedPreferred, minWorldX, maxWorldX, activeZones, undefined, 80);
            if (clearX === null) return;

            const rec = progress[def.id];
            const bondTier = getCompanionBondTier(rec?.bondXp ?? 0);
            this.scheduledCompanions.push({
                worldX: clearX,
                def,
                bondTier,
                spawned: false
            });
            placedWorldXs.push(clearX);
            activeZones.push({ worldX: clearX, radius: 1100, kind: 'COMPANION' });
        });
        return placedWorldXs;
    }

    public update(
        offset: number,
        dtScale: number,
        targetDistanceKm: number | undefined,
        getSlopeAtWorldX: (worldX: number) => number,
        playerWorldX?: number,
        playerSpeed?: number,
        canSpawnInteractiveNpc?: (worldX: number) => boolean
    ): void {
        const dtSeconds = dtScale / 60;
        const finishWorldX = targetDistanceKm !== undefined
            ? GAME_CONFIG.player.startX + targetDistanceKm * 1000
            : null;

        // Spawn scheduled recurring Trail-Familie companions as the player approaches
        for (const sc of this.scheduledCompanions) {
            if (!sc.spawned && sc.worldX < offset + 1900) {
                sc.spawned = true;
                this.spawnCompanionNPC(sc.worldX, sc.def, sc.bondTier);
            }
        }

        while (this.nextNpcSpawnWorldX < offset + 2200) {
            if (finishWorldX !== null && this.nextNpcSpawnWorldX >= finishWorldX - 240) {
                break;
            }
            const startXOffset = GAME_CONFIG.player.startX;
            const distFrom5KmSign = Math.abs(((this.nextNpcSpawnWorldX - startXOffset) % 5000) - 2500);
            const tooCloseToCompanion = this.scheduledCompanions.some(
                sc => Math.abs(sc.worldX - this.nextNpcSpawnWorldX) < 520
            );
            if (distFrom5KmSign < 2320 && !tooCloseToCompanion) {
                const tooCloseToOtherNeedy = this.npcs.some(
                    n => n.needType !== 'NONE' && !n.interacted && Math.abs(n.worldX - this.nextNpcSpawnWorldX) < 850
                );
                const allowNeed =
                    !tooCloseToOtherNeedy &&
                    (canSpawnInteractiveNpc ? canSpawnInteractiveNpc(this.nextNpcSpawnWorldX) : true);
                this.spawnHikerNPC(this.nextNpcSpawnWorldX, false, allowNeed);
            }
            this.nextNpcSpawnWorldX += 1350 + Math.floor(Math.random() * 850);
        }

        this.nextOvertakerTimer -= dtSeconds;
        if (this.nextOvertakerTimer <= 0) {
            this.nextOvertakerTimer = 65 + Math.random() * 45;
            if (finishWorldX === null || offset < finishWorldX - 350) {
                this.spawnHikerNPC(offset - 80, true, false);
            }
        }

        for (const npc of this.npcs) {
            if (finishWorldX !== null && npc.worldX >= finishWorldX - 15) {
                const slotOffset = 20 + (npc.id % 5) * 28;
                npc.worldX = Math.min(npc.worldX, finishWorldX + slotOffset);
                npc.celebratingFinish = true;
                npc.isResting = false;
                npc.walkingWithPlayerMeters = 0;
                npc.needType = 'NONE';
                continue;
            }

            // Active Trail-Familie companion walking alongside the player!
            if (npc.walkingWithPlayerMeters && npc.walkingWithPlayerMeters > 0 && playerWorldX !== undefined) {
                const stepMeters = Math.max(0.35, playerSpeed ?? 0.85) * dtScale;
                npc.walkingWithPlayerMeters = Math.max(0, npc.walkingWithPlayerMeters - stepMeters);
                npc.isResting = false;
                const desiredX = playerWorldX + 46;
                const delta = desiredX - npc.worldX;
                npc.worldX += Math.max(-2.6 * dtScale, Math.min(2.6 * dtScale, delta * 0.08 * dtScale + stepMeters));
                npc.stepPhase += Math.max(0.45, playerSpeed ?? 0.85) * 0.14 * dtScale;

                if (npc.walkingWithPlayerMeters <= 0) {
                    npc.shortMutter = tr('Bis zur nächsten Etappe! 👋', 'See you on the next stage! 👋');
                    npc.baseSpeed = Math.max(1.08, (playerSpeed ?? 0.9) * 1.15);
                }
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

    public tryInteractAt(playerWorldX: number, player: Player): 'COMPANION_INTERACT' | 'NPC_HELPED' | 'NPC_NO_ITEM' | null {
        let sawUnhelpableNpc = false;

        for (const npc of this.npcs) {
            if (npc.needType !== 'NONE' && !npc.interacted && Math.abs(npc.worldX - playerWorldX) < 195) {
                if (npc.needType === 'COMPANION_GREET' && npc.companionId) {
                    const def = getCompanionById(npc.companionId);
                    const tier = npc.companionBondTier ?? 0;
                    npc.interacted = true;
                    npc.isResting = false;
                    npc.walkingWithPlayerMeters = 280 + tier * 90;
                    this.applyCompanionGift(def, tier, player);
                    this.lastCompanionEvent = {
                        companionId: def.id,
                        xpGain: 1,
                        wasHelp: false
                    };
                    return 'COMPANION_INTERACT';
                }

                if (npc.needType === 'NEED_PLASTER') {
                    if (player.plasterCharges <= 0) {
                        sawUnhelpableNpc = true;
                        continue;
                    }
                    player.plasterCharges--;
                    npc.interacted = true;
                    npc.isResting = false;
                    npc.baseSpeed = 0.88;
                    player.restoreFatigueCap(2);
                    player.recordKarmaHelp(15);
                    player.triggerFlowBoost(350, 2, tr('★ PFLASTER GEGEBEN · +2% MAX · +15 TP', '★ PLASTER SHARED · +2% MAX · +15 TP'));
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
                    player.restoreFatigueCap(2);
                    player.recordKarmaHelp(15);
                    player.triggerFlowBoost(350, 2, tr('★ RIEGEL GETEILT · +2% MAX · +15 TP', '★ SNACK SHARED · +2% MAX · +15 TP'));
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
                    player.restoreFatigueCap(2);
                    player.recordKarmaHelp(15);
                    player.triggerFlowBoost(300, 2, tr('★ WASSER GETEILT · +2% MAX · +15 TP', '★ WATER SHARED · +2% MAX · +15 TP'));
                    return 'NPC_HELPED';
                }
                if (npc.needType === 'NEED_DIRECTIONS') {
                    npc.interacted = true;
                    npc.isResting = false;
                    npc.baseSpeed = 0.92;
                    player.recordKarmaHelp(12);
                    player.triggerFlowBoost(300, 0, tr('🗺️ WEG GEWIESEN · +12 TP', '🗺️ DIRECTIONS GIVEN · +12 TP'));
                    return 'NPC_HELPED';
                }
            }
        }
        return sawUnhelpableNpc ? 'NPC_NO_ITEM' : null;
    }

    private applyCompanionGift(def: CompanionDef, tier: BondTier, player: Player): void {
        const tpBonus = 12 + tier * 4;
        player.companionEncountersCount++;
        player.recordKarmaHelp(tpBonus);

        if (def.giftKind === 'PLASTER') {
            if (player.hasBlister) {
                player.hasBlister = false;
                player.blisterRisk = 0;
            } else if (player.plasterCharges < player.maxPlasterCharges) {
                player.plasterCharges++;
            }
            player.restoreFatigueCap(2 + Math.min(2, tier));
            player.triggerFlowBoost(320, 2, `${def.icon} ${def.name.toUpperCase()} · +${2 + Math.min(2, tier)}% MAX · +${tpBonus} TP`);
        } else if (def.giftKind === 'FLOW') {
            player.zoneCharge = Math.min(100, player.zoneCharge + 35);
            player.triggerFlowBoost(450 + tier * 80, 0, `${def.icon} ${def.name.toUpperCase()} · PACER-FLOW · +${tpBonus} TP`);
        } else if (def.giftKind === 'BATTERY') {
            const charge = 18 + tier * 4;
            player.phoneBattery = Math.min(100, player.phoneBattery + charge);
            player.recordDiscovery(8);
            player.triggerFlowBoost(260, 0, `${def.icon} ${def.name.toUpperCase()} · +${charge}% AKKU · +${tpBonus + 8} TP`);
        } else if (def.giftKind === 'WATER') {
            player.waterCharges = Math.min(player.maxWaterCharges, player.waterCharges + 1);
            if (player.thermalBalance < 0) player.thermalBalance = 0;
            player.mentalSlumpMeters = 0;
            player.triggerFlowBoost(280, 3, `${def.icon} ${def.name.toUpperCase()} · BERGTEE +1 💧 · +${tpBonus} TP`);
        } else if (def.giftKind === 'SNACK') {
            player.snackCharges = Math.min(player.maxSnackCharges, player.snackCharges + 1);
            player.triggerFlowBoost(280, 3, `${def.icon} ${def.name.toUpperCase()} · +1 🍫 RIEGEL · +${tpBonus} TP`);
        } else {
            player.restoreFatigueCap(3 + Math.min(2, tier));
            player.mentalSlumpMeters = 0;
            player.triggerFlowBoost(420 + tier * 80, 3, `${def.icon} ${def.name.toUpperCase()} · +${3 + Math.min(2, tier)}% MAX · +${tpBonus} TP`);
        }
    }

    private spawnCompanionNPC(worldX: number, def: CompanionDef, bondTier: BondTier): void {
        const seed = this.nextNpcId++;
        const stars = getBondStarsString(bondTier);
        this.npcs.push({
            id: seed,
            worldX,
            baseSpeed: def.baseSpeed,
            isResting: true,
            stateTimer: 14,
            stepPhase: Math.random() * 10,
            skinCol: def.visuals.skinCol,
            hairStyle: def.visuals.hairStyle,
            jacketCol: def.visuals.jacketCol,
            packCol: def.visuals.packCol,
            hatCol: def.visuals.hatCol,
            needType: 'COMPANION_GREET',
            shortCallout: `${def.icon} ${def.name} ${stars}`,
            thankYouText: getCompanionPerk(def),
            interacted: false,
            greetedSoundPlayed: false,
            companionId: def.id,
            companionName: def.name,
            companionIcon: def.icon,
            companionBadgeCol: def.visuals.badgeCol,
            companionBondTier: bondTier,
            companionGreetLine: getCompanionGreeting(def, bondTier),
            companionWalkLine: getCompanionWalkLine(def),
            walkingWithPlayerMeters: 0
        });
    }

    private spawnHikerNPC(worldX: number, forceFastOvertaker = false, allowNeed = true): void {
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

            // Only ~10% of generic fellow hikers ask for help — and NEVER near any other event/landmark/VP!
            if (allowNeed && eventRoll < 0.026) {
                needType = 'NEED_PLASTER';
                isResting = true;
                baseSpeed = 0.48;
                shortCallout = tr('BLASE! PFLASTER?', 'BLISTER! PLASTER?');
                thankYouText = tr('+2% MAX-CAP & +15 TP', '+2% MAX CAP & +15 TP');
            } else if (allowNeed && eventRoll < 0.052) {
                needType = 'NEED_SNACK';
                isResting = true;
                baseSpeed = 0.50;
                shortCallout = tr('HUNGERAST! RIEGEL?', 'BONKED! SNACK?');
                thankYouText = tr('+2% MAX-CAP & +15 TP', '+2% MAX CAP & +15 TP');
            } else if (allowNeed && eventRoll < 0.078) {
                needType = 'NEED_WATER';
                isResting = true;
                baseSpeed = 0.52;
                shortCallout = tr('DURST! WASSER?', 'THIRSTY! WATER?');
                thankYouText = tr('+2% MAX-CAP & +15 TP', '+2% MAX CAP & +15 TP');
            } else if (allowNeed && eventRoll < 0.105) {
                needType = 'NEED_DIRECTIONS';
                isResting = true;
                baseSpeed = 0.62;
                shortCallout = tr('VERLAUFEN! WEG?', 'LOST! WAY?');
                thankYouText = tr('+12 TP KARMA', '+12 TP KARMA');
            } else {
                needType = 'NONE';
                isResting = eventRoll > 0.88;
                if (deterministicHash(seed * 9.1) < 0.18) {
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

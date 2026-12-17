import { BALANCE_CONFIG } from '../config/balanceConfig';
import { GAME_CONFIG } from '../config/gameConfig';
import { DEFAULT_APPEARANCE } from '../domain/appearance';
import {
    FLOW_ZONE_CONSTANTS,
    GAIT_EFFORT,
    GAIT_ORDER,
    evaluateFlowZone,
    getGaitForEffort,
    type EffortBand,
    type FlowGuidance,
    type HikeGait
} from '../domain/flowZone';
import {
    DEFAULT_LOADOUT,
    computeLoadoutStats,
    type ComputedLoadoutStats,
    type PackLoadout
} from '../domain/gearCatalog';
import { DEFAULT_UPGRADES, computeUpgradeMetrics } from '../domain/upgrades';
import type {
    CapturedPhoto,
    PlayerActionType,
    PlayerAppearance,
    PlayerNotification,
    PlayerUpgrades,
    TerrainSampler,
    WeatherType
} from '../domain/types';
import { tr } from '../i18n/i18n';
import {
    PLAYER_SPRITE_P,
    drawPlayerEntity,
    type ActionParticle,
    type BreathPuff
} from './PlayerSpriteRenderer';

/**
 * Pure simulation entity for the player's physiology, pace, heart rate, thermal balance,
 * blister risk, mental slumps, supplies, phone battery, and photo album.
 */
export class Player {
    public static readonly SPRITE_P = PLAYER_SPRITE_P;

    public x = GAME_CONFIG.player.startX;
    public stamina = GAME_CONFIG.player.baseStamina;
    public maxStaminaCap = GAME_CONFIG.player.baseStamina;
    public currentSpeed = GAME_CONFIG.player.baseSpeed;
    public gait: HikeGait = 'TRAIL';
    public targetEffort = GAIT_EFFORT.TRAIL;
    public currentSlope = 0;
    public elapsedSeconds = 0;
    public vpBreakSeconds = 0;
    public totalElevationGainMeters = 0;

    public heartRate = 78;
    public maxHeartRate = 78;
    public heartPhase = 0;

    public karmaHelpsCount = 0;
    public karmaBonusTp = 0;
    public discoveriesCount = 0;
    public discoveryBonusTp = 0;
    public wildlifeSpottedCount = 0;

    public phoneBattery = 100;
    public offTrackMeters = 0;
    public navSuccessCount = 0;
    public offTrackCount = 0;
    public maxPhotosPerStage = GAME_CONFIG.player.maxPhotosPerStage;
    public capturedPhotos: CapturedPhoto[] = [];
    public photoBonusTp = 0;
    public photoFlashTimer = 0;

    public appearance: PlayerAppearance;
    public upgrades: PlayerUpgrades;
    public loadout: PackLoadout = { ...DEFAULT_LOADOUT, gadgets: [...DEFAULT_LOADOUT.gadgets] };
    private loadoutStats: ComputedLoadoutStats = computeLoadoutStats(DEFAULT_LOADOUT);
    public hasPackedRainJacket = true;

    public waterCharges = 2;
    public maxWaterCharges = 3;
    public snackCharges = 1;
    public maxSnackCharges = 3;
    public isWearingRainJacket = false;
    public plasterCharges = 1;
    public maxPlasterCharges = 2;

    public flowMetersRemaining = 0;
    public flowMetersTotal = 1200;

    // Live cadence rhythm ("IM FLOW" / "IN THE ZONE") state
    public zoneCharge = 0;
    public isInFlowZone = false;
    public zoneGuidance: FlowGuidance = 'PERFECT';
    public zoneEffortBand: EffortBand = { min: 0.68, max: 1.0 };
    public zoneGraceSeconds = 0;
    public flowFreezeSeconds = 0;
    public glideSeconds = 0;
    public strideHopTimer = 0;
    public stumbleTimer = 0;
    public cleanStrideStreak = 0;
    public zoneStreakMeters = 0;
    public zoneTotalMeters = 0;
    public zoneMaxStreakMeters = 0;
    public zoneBonusTp = 0;
    public companionEncountersCount = 0;
    public isSittingOnBench = false;
    public isListeningToMusic = false;
    private nextZoneMilestoneMeters: number = FLOW_ZONE_CONSTANTS.milestoneMeters;
    private prevSlope = 0;
    private crestCooldownSeconds = 4.0;

    public hasBlister = false;
    public blisterRisk = 0;
    public blisterImmunityMeters = 0;
    public mentalSlumpMeters = 0;
    public thermalBalance = 0;
    public isChilled = false;
    public isOverheated = false;

    private nextSlumpCheckMeters = 3000;
    private activeAction: PlayerActionType = 'NONE';
    private actionTimer = 0;
    private notifications: PlayerNotification[] = [];
    private nextNotificationId = 1;
    private actionParticles: ActionParticle[] = [];
    private breathPuffs: BreathPuff[] = [];
    private breathTimer = 1.2;

    private stepPhase = 0;
    private level = 1;

    constructor(
        appearance: PlayerAppearance = { ...DEFAULT_APPEARANCE },
        upgrades: PlayerUpgrades = { ...DEFAULT_UPGRADES }
    ) {
        this.appearance = { ...appearance };
        this.upgrades = { ...upgrades };
        this.applyUpgradeInventoryBonuses();
    }

    private applyUpgradeInventoryBonuses(): void {
        const metrics = computeUpgradeMetrics(this.upgrades);
        this.snackCharges = metrics.startingSnacks;
        this.waterCharges = metrics.startingWater;
        this.plasterCharges = metrics.startingPlasters;
    }

    public setAppearance(appearance: PlayerAppearance): void {
        this.appearance = { ...appearance };
    }

    public setUpgrades(upgrades: PlayerUpgrades): void {
        this.upgrades = { ...upgrades };
        this.applyUpgradeInventoryBonuses();
    }

    public setPlayerLevel(level: number): void {
        this.level = Math.max(1, level);
        this.applyUpgradeInventoryBonuses();
    }

    /**
     * Applies the player's virtually packed backpack loadout (gear, gadgets, packed supplies,
     * and weight-class physics) for the active hike!
     */
    public applyPackLoadout(loadout: PackLoadout): void {
        this.loadout = { ...loadout, gadgets: [...loadout.gadgets] };
        this.loadoutStats = computeLoadoutStats(this.loadout, this.upgrades.packLevel);

        this.waterCharges = loadout.waterCount;
        this.maxWaterCharges = Math.max(3, loadout.waterCount);
        this.snackCharges = loadout.snackCount;
        this.maxSnackCharges = Math.max(3, loadout.snackCount);
        this.plasterCharges = loadout.plasterCount;
        this.maxPlasterCharges = Math.max(2, loadout.plasterCount);
        this.hasPackedRainJacket = loadout.packRainJacket;
        this.isWearingRainJacket = false;
        this.maxPhotosPerStage = GAME_CONFIG.player.maxPhotosPerStage + this.loadoutStats.bonusPhotoSlots;
        this.phoneBattery = this.loadoutStats.startingBatteryPct;
    }

    public getLoadoutStats(): ComputedLoadoutStats {
        return this.loadoutStats;
    }

    /**
     * Switches smoothly between the 3 tactile hiking gaits: REST (Locker) / TRAIL (Wandern) / RUSH (Gas).
     */
    public setGait(gait: HikeGait, silent = false): boolean {
        if (this.gait === gait && Math.abs(this.targetEffort - GAIT_EFFORT[gait]) < 0.01) return false;
        this.gait = gait;
        this.targetEffort = GAIT_EFFORT[gait];
        if (!silent) {
            const label = gait === 'REST'
                ? tr('🌿 LOCKER (REST)', '🌿 EASY (REST)')
                : (gait === 'RUSH' ? tr('🔥 RUSH (GAS!)', '🔥 RUSH (PUSH!)') : tr('🥾 WANDERN (TRAIL)', '🥾 TRAIL PACE'));
            const col = gait === 'REST' ? '#a3d977' : (gait === 'RUSH' ? '#ffd166' : '#d4f3ff');
            this.notifySimple(label, col, 1.5);
        }
        return true;
    }

    public shiftGait(delta: -1 | 1): boolean {
        const idx = GAIT_ORDER.indexOf(this.gait);
        const nextIdx = Math.max(0, Math.min(GAIT_ORDER.length - 1, idx + delta));
        if (nextIdx === idx) return false;
        return this.setGait(GAIT_ORDER[nextIdx]);
    }

    /**
     * Freezes Flow-Zone decay for `seconds` (default 5s) so helping hikers, putting on a jacket,
     * snapping a photo, or checking the phone NEVER punishes your active Flow!
     */
    public freezeFlow(seconds = 5.0): void {
        this.flowFreezeSeconds = Math.max(this.flowFreezeSeconds, seconds);
    }

    /**
     * Tactile clean stride/hop over roots, puddles, or rocky steps on the trail ([SPACE]).
     * Builds Flow rhythm, rewards clean footwork combos, and keeps boots blister-free.
     */
    public triggerCleanStride(kind: 'ROOTS' | 'PUDDLE' | 'BOULDERS'): { streakBonusTp: number } {
        this.strideHopTimer = 0.42;
        this.cleanStrideStreak++;
        this.zoneCharge = Math.min(100, this.zoneCharge + 14);
        this.zoneGraceSeconds = Math.max(this.zoneGraceSeconds, FLOW_ZONE_CONSTANTS.graceSeconds);
        this.addStamina(this.isInFlowZone ? 2.2 : 1.2);

        const cols = kind === 'PUDDLE'
            ? ['#7cd1ff', '#ccf2ff', '#ffd166']
            : (kind === 'BOULDERS' ? ['#ffd166', '#d8cfc0', '#ffffff'] : ['#a3d977', '#ffd166', '#c29963']);
        for (let i = 0; i < 10; i++) {
            this.actionParticles.push({
                dx: (Math.random() - 0.5) * 20,
                dy: -6 - Math.random() * 10,
                vx: -1.4 - Math.random() * 1.6,
                vy: -1.2 - Math.random() * 1.8,
                color: cols[i % cols.length],
                life: 0.85
            });
        }

        let streakBonusTp = 0;
        if (this.cleanStrideStreak > 0 && this.cleanStrideStreak % 3 === 0) {
            streakBonusTp = 5;
            this.recordDiscovery(streakBonusTp);
            this.notifySimple(
                tr(`⚡ TRITT-FLOW ×${this.cleanStrideStreak} · +${streakBonusTp} TP`, `⚡ FOOTWORK ×${this.cleanStrideStreak} · +${streakBonusTp} TP`),
                '#ffd166',
                2.0
            );
        }
        return { streakBonusTp };
    }

    /**
     * Gentle physical stumble when walking straight through an obstacle without stepping cleanly.
     */
    public triggerMinorStumble(kind: 'ROOTS' | 'PUDDLE' | 'BOULDERS'): void {
        this.stumbleTimer = 0.38;
        this.cleanStrideStreak = 0;
        if (this.flowFreezeSeconds <= 0) {
            this.zoneCharge = Math.max(0, this.zoneCharge - 12);
        }
        if (kind === 'PUDDLE' && !this.isWearingRainJacket) {
            this.thermalBalance = Math.max(-100, this.thermalBalance - 4);
        }
        if (!this.hasBlister && this.blisterImmunityMeters <= 0) {
            this.blisterRisk = Math.min(95, this.blisterRisk + 5.5);
        }
        const cols = kind === 'PUDDLE' ? ['#4da6ff', '#8fa8b5'] : ['#8c6e4c', '#b59a74'];
        for (let i = 0; i < 8; i++) {
            this.actionParticles.push({
                dx: (Math.random() - 0.5) * 18,
                dy: -5 - Math.random() * 8,
                vx: (Math.random() - 0.5) * 2.2,
                vy: -1.0 - Math.random() * 1.5,
                color: cols[i % cols.length],
                life: 0.75
            });
        }
        const msg = kind === 'PUDDLE'
            ? tr('💦 NASSE FÜSSE! [SPACE] ÜBER PFÜTZEN', '💦 SPLASH! [SPACE] OVER PUDDLES')
            : (kind === 'ROOTS'
                ? tr('🌿 WURZEL! [SPACE] SAUBER TRETEN', '🌿 ROOTS! [SPACE] STEP CLEAN')
                : tr('🪨 GERÖLL! [SPACE] TRITT FINDEN', '🪨 ROCKS! [SPACE] STEP CLEAN'));
        this.notifySimple(msg, '#ffae70', 1.6);
    }

    public getTrainedRangeKm(): number {
        const phys = BALANCE_CONFIG.physiology;
        const metrics = computeUpgradeMetrics(this.upgrades);
        const stageBase = phys.baseRangeKm + (this.level - 1) * phys.rangeKmPerStage;
        return stageBase + metrics.cardioRangeBonusKm;
    }

    public getPaceKmH(): number {
        const phys = BALANCE_CONFIG.physiology;
        // currentSpeed already incorporates shoeSpeedMult & loadoutStats.speedMult — never double-multiply!
        return Math.max(phys.minPaceKmH, this.currentSpeed * phys.paceScaleKmH);
    }

    public addStamina(amount: number): void {
        this.stamina = Math.min(this.maxStaminaCap, this.stamina + amount);
    }

    public restoreFatigueCap(bonusCap: number): void {
        this.maxStaminaCap = Math.min(GAME_CONFIG.player.baseStamina, this.maxStaminaCap + bonusCap);
        this.stamina = this.maxStaminaCap;
    }

    private addNotification(text: string, color: string, duration = 2.8): void {
        this.notifications.push({
            id: this.nextNotificationId++,
            text,
            color,
            timer: duration,
            maxTimer: duration
        });
        if (this.notifications.length > 6) {
            this.notifications.shift();
        }
    }

    public getNotifications(): readonly PlayerNotification[] {
        return this.notifications;
    }

    public getDrawAnchor(terrain: TerrainSampler, canvasHeight: number): { x: number; y: number } {
        const P = Player.SPRITE_P;
        const px = Math.round(this.x);
        const camX = Math.round(terrain.getOffset());
        const groundY = Math.floor(terrain.getHeightAt(px + camX, canvasHeight * 0.64) / P) * P;
        const bob = Math.abs(Math.sin(this.stepPhase)) > 0.62 ? P : 0;
        // Sit comfortably above the lifted diegetic gait badge (~P * 36) so toasts never overlap it!
        return { x: px, y: groundY - bob - P * 43 };
    }

    public recordKarmaHelp(tpBonus = 15): void {
        this.karmaHelpsCount++;
        this.karmaBonusTp += tpBonus;
    }

    public recordDiscovery(tpBonus = 10): void {
        this.discoveriesCount++;
        this.discoveryBonusTp += tpBonus;
    }

    public recordWildlifeSpot(): void {
        this.wildlifeSpottedCount++;
    }

    public triggerLostDetour(meters: number): void {
        this.offTrackMeters = Math.max(this.offTrackMeters, meters);
        this.offTrackCount++;
        this.spawnActionFeedback(
            'CRISIS',
            tr(`🧭 VERLAUFEN (+${Math.round(meters)}M) · [H]`, `🧭 OFF TRACK (+${Math.round(meters)}M) · [H]`),
            '#ff6b5b',
            ['#ff6b5b', '#ffd166']
        );
    }

    public snapBackOnTrack(): boolean {
        const cost = 4 * this.loadoutStats.batteryDrainMult;
        if (this.phoneBattery < cost) return false;
        this.phoneBattery = Math.max(0, this.phoneBattery - cost);
        this.offTrackMeters = 0;
        this.navSuccessCount++;
        this.freezeFlow(5.0);
        this.notifySimple(tr('📱 WIEDER AUF KURS!', '📱 BACK ON TRACK!'), '#a3d977', 2.4);
        return true;
    }

    public recordPhoto(
        dataUrl: string,
        label: string,
        bonusTp: number,
        distanceKm = 0,
        motifId?: string
    ): CapturedPhoto {
        const photo: CapturedPhoto = {
            dataUrl,
            label,
            bonusTp,
            motifId,
            distanceKm,
            capturedAt: Date.now()
        };
        this.capturedPhotos.push(photo);
        this.photoBonusTp += bonusTp;
        this.photoFlashTimer = 0.28;
        this.phoneBattery = Math.max(0, this.phoneBattery - 2 * this.loadoutStats.batteryDrainMult);
        this.freezeFlow(5.0);
        this.notifySimple(`📸 ${label} · +${bonusTp} TP`, '#7cd1ff', 2.5);
        return photo;
    }

    public notifyRainbowBonus(): void {
        this.addStamina(5);
        this.mentalSlumpMeters = 0;
        this.discoveryBonusTp += 10;
        this.discoveriesCount++;
        this.spawnActionFeedback(
            'BOOST',
            tr('🌈 REGENBOGEN · +5% · +10 TP', '🌈 RAINBOW · +5% · +10 TP'),
            '#ffd166',
            ['#ff595e', '#ffca3a', '#8ac926', '#1982c4']
        );
    }

    public notifySimple(text: string, color: string, duration = 2.6): void {
        this.addNotification(text, color, duration);
    }

    public showKmSplitPopup(km: number, paceMinutes: number, paceSeconds: number): void {
        const pad = (n: number) => n.toString().padStart(2, '0');
        this.addNotification(
            `⏱️ ${km} KM · ${paceMinutes}:${pad(paceSeconds)}/KM · +25 TP`,
            '#a3d977',
            2.6
        );
    }

    private spawnActionFeedback(
        action: Exclude<PlayerActionType, 'NONE'>,
        text: string,
        color: string,
        particleColors: string[]
    ): void {
        this.activeAction = action;
        this.actionTimer = 1.25;
        this.addNotification(text, color, 2.8);

        for (let i = 0; i < 14; i++) {
            this.actionParticles.push({
                dx: (Math.random() - 0.5) * 26,
                dy: action === 'PLASTER' ? (-10 - Math.random() * 15) : (-35 - Math.random() * 25),
                vx: (Math.random() - 0.5) * 2.2,
                vy: -1.4 - Math.random() * 2.0,
                color: particleColors[i % particleColors.length],
                life: 1.0
            });
        }
    }

    public triggerFlowBoost(meters: number, instantStaminaBonus = 8, label = '+8% & GIPFEL-FLOW!'): void {
        this.addStamina(instantStaminaBonus);
        this.flowMetersTotal = Math.max(this.flowMetersRemaining, meters);
        this.flowMetersRemaining = Math.min(2000, this.flowMetersRemaining + meters);
        this.zoneCharge = Math.min(100, this.zoneCharge + 24);
        this.mentalSlumpMeters = 0;
        this.heartRate = Math.max(75, this.heartRate - 14);

        this.spawnActionFeedback('BOOST', label, '#ffd166', ['#ffd166', '#a3d977', '#ffffff']);
    }

    public useWater(): boolean {
        if (this.waterCharges <= 0 || this.stamina >= this.maxStaminaCap - 1) return false;
        this.waterCharges--;
        this.freezeFlow(5.0);
        this.addStamina(11);
        this.heartRate = Math.max(70, this.heartRate - 8);
        if (this.thermalBalance > 0) this.thermalBalance = Math.max(0, this.thermalBalance - 35);
        if (this.loadoutStats.hasThermos && this.thermalBalance < 0) {
            this.thermalBalance = Math.min(0, this.thermalBalance + 38);
            this.spawnActionFeedback('DRINK', tr('☕ THERMOS-TEE (+11%)!', '☕ HOT THERMOS (+11%)!'), '#ffd166', ['#ffd166', '#a6e1ff', '#ffffff']);
            return true;
        }
        this.spawnActionFeedback('DRINK', tr('+11% WASSER!', '+11% WATER!'), '#7cd1ff', ['#4da6ff', '#a6e1ff', '#ffffff']);
        return true;
    }

    public useSnack(): boolean {
        if (this.snackCharges <= 0) return false;
        this.snackCharges--;
        this.freezeFlow(5.0);
        this.addStamina(15);
        this.flowMetersTotal = Math.max(this.flowMetersRemaining, 400);
        this.flowMetersRemaining = Math.min(1500, this.flowMetersRemaining + 400);

        const curedSlump = this.mentalSlumpMeters > 0;
        this.mentalSlumpMeters = 0;
        if (this.thermalBalance < 0) this.thermalBalance = Math.min(0, this.thermalBalance + 30);

        this.spawnActionFeedback(
            'EAT',
            curedSlump ? tr('TIEF ÜBERWUNDEN (+15%)!', 'SLUMP CLEARED (+15%)!') : tr('+15% RIEGEL & FLOW!', '+15% SNACK & FLOW!'),
            '#ffd166',
            ['#e09f3e', '#ffd166', '#d67438']
        );
        return true;
    }

    public toggleRainJacket(): boolean {
        if (!this.hasPackedRainJacket) {
            this.addNotification(tr('🧥 KEINE JACKE EINGEPACKT!', '🧥 NO JACKET PACKED!'), '#ff8a80', 2.0);
            return false;
        }
        this.isWearingRainJacket = !this.isWearingRainJacket;
        this.freezeFlow(5.0);
        this.addNotification(
            this.isWearingRainJacket ? tr('REGENJACKE AN!', 'RAIN JACKET ON!') : tr('REGENJACKE AUS!', 'RAIN JACKET OFF!'),
            this.isWearingRainJacket ? '#ffd166' : '#a3d977',
            1.8
        );
        return this.isWearingRainJacket;
    }

    public usePlaster(): boolean {
        if (this.plasterCharges <= 0) return false;
        if (!this.hasBlister && this.blisterRisk < 35) {
            this.addNotification(tr('FÜSSE NOCH OK!', 'FEET STILL OK!'), '#a3d977', 1.6);
            return false;
        }

        const metrics = computeUpgradeMetrics(this.upgrades);
        this.plasterCharges--;
        this.freezeFlow(5.0);
        this.hasBlister = false;
        this.blisterRisk = 0;
        this.blisterImmunityMeters = metrics.plasterImmunityMeters;
        this.addStamina(6);

        this.spawnActionFeedback('PLASTER', tr('PFLASTER GEKLEBT!', 'PLASTER APPLIED!'), '#a3d977', ['#ffffff', '#a3d977', '#e65c4f']);
        return true;
    }

    /**
     * Peaceful live resting state on a wooden trail bench ("Rush & Rest"):
     * drops heart rate, clears mental slump, calms temperature, and gently restores stamina
     * while time ticks forward at a cozy rest pace.
     */
    public restOnBench(dtSeconds: number, weather: WeatherType = 'CLEAR'): void {
        const dtScale = dtSeconds * 60;
        this.currentSpeed = 0;
        this.isSittingOnBench = true;
        this.updateTimersAndParticles(dtSeconds, dtScale, weather);

        // Relax heart rate back to calm resting pulse (~64 BPM)
        const restTargetBpm = 64;
        this.heartRate += (restTargetBpm - this.heartRate) * Math.min(1, dtSeconds * 0.85);
        this.heartPhase += (this.heartRate / 60) * Math.PI * 2 * dtSeconds;

        // Clear mental slump & calm thermal balance (unless soaked in storm without jacket)
        if (this.mentalSlumpMeters > 0) {
            this.mentalSlumpMeters = Math.max(0, this.mentalSlumpMeters - dtSeconds * 260);
        }
        const isWet = weather === 'RAIN' || weather === 'STORM';
        if (!(isWet && !this.isWearingRainJacket)) {
            if (this.thermalBalance < 0) this.thermalBalance = Math.min(0, this.thermalBalance + 10 * dtSeconds);
            if (this.thermalBalance > 0) this.thermalBalance = Math.max(0, this.thermalBalance - 12 * dtSeconds);
            this.isChilled = this.thermalBalance <= -45;
            this.isOverheated = this.thermalBalance >= 45;
        }

        // Gentle stamina recovery (+2.4%/real sec) & slight Flow calm recharge
        this.addStamina(2.4 * dtSeconds);
        this.zoneCharge = Math.min(100, this.zoneCharge + 4.0 * dtSeconds);

        // Cozy in-game clock progression (~1.25 in-game minutes per real second of bench chill)
        this.elapsedSeconds += dtSeconds * 75;
        this.vpBreakSeconds += dtSeconds * 75;
    }

    public update(
        terrain: TerrainSampler,
        canvasHeight: number,
        dtScale = 1.0,
        weather: WeatherType = 'CLEAR',
        onNegativeEvent?: () => void,
        onHeartbeat?: (intensity: number) => void,
        onEnterFlowZone?: () => void,
        onCrestGlide?: () => void
    ): void {
        const dtSeconds = dtScale / 60;
        const worldX = this.x + terrain.getOffset();
        const totalDistMetersWalked = terrain.getOffset();
        const metrics = computeUpgradeMetrics(this.upgrades);
        const phys = BALANCE_CONFIG.physiology;

        this.gait = getGaitForEffort(this.targetEffort);
        this.currentSlope = terrain.getSlopeAt(worldX, canvasHeight * 0.64);
        const absSlope = Math.abs(this.currentSlope);
        const hasFlow = this.flowMetersRemaining > 0;

        this.updateTimersAndParticles(dtSeconds, dtScale, weather);

        // Hilltop Crest-Kick Glide: cresting cleanly from uphill into downhill launches an exhilarating glide!
        const noCrisisForCrest = !this.hasBlister && !this.isChilled && !this.isOverheated && this.mentalSlumpMeters <= 0;
        if (
            this.crestCooldownSeconds <= 0 &&
            this.prevSlope >= 3.2 &&
            this.currentSlope <= -1.2 &&
            noCrisisForCrest &&
            this.stamina > 20 &&
            totalDistMetersWalked > 400
        ) {
            this.glideSeconds = this.gait === 'RUSH' ? 6.8 : 5.2;
            this.crestCooldownSeconds = 12.0;
            this.zoneCharge = Math.min(100, this.zoneCharge + 18);
            this.spawnActionFeedback(
                'BOOST',
                tr('💨 KUPPEN-SCHWUNG! GLEITEN!', '💨 CREST GLIDE!'),
                '#7cd1ff',
                ['#7cd1ff', '#ffd166', '#ffffff']
            );
            onCrestGlide?.();
        }
        this.prevSlope = this.currentSlope;

        this.updateThermalBalance(dtSeconds, weather, metrics.weatherResistMult, onNegativeEvent);
        this.updateHeartRate(dtSeconds, hasFlow, metrics.cardioBpmDiscount, onHeartbeat);

        const distanceStepMeters = this.updateSpeedAndClock(dtScale, hasFlow, metrics.shoeSpeedMult);
        this.updateFlowZone(dtSeconds, distanceStepMeters, onEnterFlowZone);
        this.updateElevationAndWear(terrain, worldX, canvasHeight, distanceStepMeters);
        this.updateStatusTimers(distanceStepMeters);
        this.updateBlisterAndSlump(
            totalDistMetersWalked,
            distanceStepMeters,
            absSlope,
            weather,
            metrics.shoeFrictionMult,
            metrics.weatherResistMult,
            onNegativeEvent
        );
        this.updateStamina(dtScale, hasFlow, metrics.packDrainDiscount, metrics.downhillRecoveryMult, phys);

        this.stepPhase += this.currentSpeed * 0.14 * dtScale;
        if (this.offTrackMeters > 0) {
            this.offTrackMeters = Math.max(0, this.offTrackMeters - distanceStepMeters * 0.85);
        }
    }

    private updateFlowZone(
        dtSeconds: number,
        distanceStepMeters: number,
        onEnterFlowZone?: () => void
    ): void {
        const evalRes = evaluateFlowZone({
            slope: this.currentSlope,
            effort: this.targetEffort,
            heartRate: this.heartRate,
            hasBlister: this.hasBlister,
            isChilled: this.isChilled,
            isOverheated: this.isOverheated,
            offTrackMeters: this.offTrackMeters,
            isGliding: this.glideSeconds > 0
        });

        this.zoneEffortBand = evalRes.band;
        this.zoneGuidance = evalRes.guidance;

        if (evalRes.inSweetSpot) {
            this.zoneGraceSeconds = FLOW_ZONE_CONSTANTS.graceSeconds;
            this.zoneCharge = Math.min(100, this.zoneCharge + FLOW_ZONE_CONSTANTS.chargePerSec * dtSeconds);
            if (!this.isInFlowZone && this.zoneCharge >= 100) {
                this.isInFlowZone = true;
                this.zoneStreakMeters = 0;
                this.nextZoneMilestoneMeters = FLOW_ZONE_CONSTANTS.milestoneMeters;
                this.spawnActionFeedback(
                    'BOOST',
                    tr('✨ IM FLOW!', '✨ IN THE ZONE!'),
                    '#ffd166',
                    ['#ffd166', '#a3d977', '#7cd1ff']
                );
                onEnterFlowZone?.();
            }
        } else if (this.flowFreezeSeconds <= 0) {
            if (evalRes.guidance === 'CRISIS') {
                this.zoneGraceSeconds = 0;
                this.zoneCharge = Math.max(0, this.zoneCharge - FLOW_ZONE_CONSTANTS.decayPerSec * 1.8 * dtSeconds);
            } else if (this.zoneGraceSeconds > 0) {
                this.zoneGraceSeconds = Math.max(0, this.zoneGraceSeconds - dtSeconds);
            } else {
                this.zoneCharge = Math.max(0, this.zoneCharge - FLOW_ZONE_CONSTANTS.decayPerSec * dtSeconds);
            }

            if (this.isInFlowZone && this.zoneCharge < FLOW_ZONE_CONSTANTS.exitThreshold) {
                this.isInFlowZone = false;
                this.zoneStreakMeters = 0;
                this.nextZoneMilestoneMeters = FLOW_ZONE_CONSTANTS.milestoneMeters;
            }
        }

        if (this.isInFlowZone) {
            this.zoneStreakMeters += distanceStepMeters;
            this.zoneTotalMeters += distanceStepMeters;
            if (this.zoneStreakMeters > this.zoneMaxStreakMeters) {
                this.zoneMaxStreakMeters = this.zoneStreakMeters;
            }
            if (this.zoneStreakMeters >= this.nextZoneMilestoneMeters) {
                const kmCount = Math.round(this.nextZoneMilestoneMeters / 1000);
                this.nextZoneMilestoneMeters += FLOW_ZONE_CONSTANTS.milestoneMeters;
                this.zoneBonusTp += FLOW_ZONE_CONSTANTS.milestoneTp;
                this.addStamina(3);
                this.notifySimple(
                    tr(
                        `✨ ${kmCount} KM IM FLOW! +${FLOW_ZONE_CONSTANTS.milestoneTp} TP`,
                        `✨ ${kmCount} KM IN THE ZONE! +${FLOW_ZONE_CONSTANTS.milestoneTp} TP`
                    ),
                    '#ffd166',
                    2.6
                );
                onEnterFlowZone?.();
            }
        }
    }

    private updateTimersAndParticles(dtSeconds: number, dtScale: number, weather: WeatherType): void {
        if (this.actionTimer > 0) this.actionTimer = Math.max(0, this.actionTimer - dtSeconds);
        if (this.photoFlashTimer > 0) this.photoFlashTimer = Math.max(0, this.photoFlashTimer - dtSeconds);
        if (this.flowFreezeSeconds > 0) this.flowFreezeSeconds = Math.max(0, this.flowFreezeSeconds - dtSeconds);
        if (this.glideSeconds > 0) this.glideSeconds = Math.max(0, this.glideSeconds - dtSeconds);
        if (this.strideHopTimer > 0) this.strideHopTimer = Math.max(0, this.strideHopTimer - dtSeconds);
        if (this.stumbleTimer > 0) this.stumbleTimer = Math.max(0, this.stumbleTimer - dtSeconds);
        if (this.crestCooldownSeconds > 0) this.crestCooldownSeconds = Math.max(0, this.crestCooldownSeconds - dtSeconds);

        this.notifications.forEach(n => {
            n.timer = Math.max(0, n.timer - dtSeconds);
        });
        this.notifications = this.notifications.filter(n => n.timer > 0);

        this.actionParticles.forEach(p => {
            p.dx += p.vx * dtScale;
            p.dy += p.vy * dtScale;
            p.vy += 0.06 * dtScale;
            p.life -= 0.022 * dtScale;
        });
        this.actionParticles = this.actionParticles.filter(p => p.life > 0);

        this.breathTimer -= dtSeconds * (this.heartRate / 75);
        if (this.breathTimer <= 0) {
            this.breathTimer = 1.6;
            if (weather !== 'CLEAR' || this.heartRate > 140 || this.isChilled) {
                this.breathPuffs.push({
                    dx: 14,
                    dy: -68,
                    vx: 0.4 + Math.random() * 0.4,
                    vy: -0.35 - Math.random() * 0.25,
                    alpha: 0.65,
                    size: this.heartRate > 155 ? 9 : 7
                });
            }
        }
        this.breathPuffs.forEach(bp => {
            bp.dx += bp.vx * dtScale;
            bp.dy += bp.vy * dtScale;
            bp.alpha -= 0.014 * dtScale;
        });
        this.breathPuffs = this.breathPuffs.filter(bp => bp.alpha > 0.02);
    }

    private updateThermalBalance(
        dtSeconds: number,
        weather: WeatherType,
        weatherResist: number,
        onNegativeEvent?: () => void
    ): void {
        const isWetWeather = weather === 'RAIN' || weather === 'STORM';
        if (isWetWeather && !this.isWearingRainJacket) {
            const chillRate = (weather === 'STORM' ? 6.0 : 3.8) * weatherResist * this.loadoutStats.rainProtectMult;
            this.thermalBalance = Math.max(-100, this.thermalBalance - chillRate * dtSeconds);
        } else if (weather === 'CLEAR' && this.isWearingRainJacket) {
            const heatRate = 3.5 * (0.7 + this.targetEffort * 0.6) * weatherResist * this.loadoutStats.heatBuildMult;
            this.thermalBalance = Math.min(100, this.thermalBalance + heatRate * dtSeconds);
        } else {
            if (this.thermalBalance < 0) this.thermalBalance = Math.min(0, this.thermalBalance + 6.5 * dtSeconds);
            if (this.thermalBalance > 0) this.thermalBalance = Math.max(0, this.thermalBalance - 7.0 * dtSeconds);
        }

        const wasChilled = this.isChilled;
        const wasOverheated = this.isOverheated;
        this.isChilled = this.thermalBalance <= -45;
        this.isOverheated = this.thermalBalance >= 45;

        if ((!wasChilled && this.isChilled) || (!wasOverheated && this.isOverheated)) {
            this.spawnActionFeedback(
                'CRISIS',
                this.isChilled
                    ? tr('❄️ UNTERKÜHLT! [3] JACKE AN!', '❄️ CHILLED! [3] JACKET ON!')
                    : tr('🔥 HITZESTAU! [3] JACKE AUS!', '🔥 OVERHEATED! [3] JACKET OFF!'),
                '#ff6b5b',
                ['#ff6b5b', '#ffd166']
            );
            onNegativeEvent?.();
        }
    }

    private updateHeartRate(
        dtSeconds: number,
        hasFlow: boolean,
        cardioBpmDiscount: number,
        onHeartbeat?: (intensity: number) => void
    ): void {
        const phys = BALANCE_CONFIG.physiology;
        const fitnessBpmDiscount =
            Math.min(phys.maxStageBpmDiscount, (this.level - 1) * phys.stageBpmDiscountPerLevel) +
            cardioBpmDiscount;

        let targetBpm = 62 + Math.pow(this.targetEffort, 1.35) * 68 - fitnessBpmDiscount;

        if (this.currentSlope > 0) {
            targetBpm += this.currentSlope * 2.6 * (0.55 + this.targetEffort * 0.65);
        } else if (this.currentSlope < 0) {
            const d = -this.currentSlope;
            if (d <= 10) targetBpm -= d * 1.8;
            else targetBpm += (d - 10) * 1.2;
        }

        if (this.isOverheated) targetBpm += 16;
        if (this.hasBlister) targetBpm += 8;
        if (this.stamina < 30) targetBpm += (30 - this.stamina) * 0.45;
        if (hasFlow) targetBpm -= 12;
        if (this.isInFlowZone) targetBpm -= FLOW_ZONE_CONSTANTS.heartRateDiscountBpm;
        if (this.glideSeconds > 0) targetBpm -= 10;

        targetBpm = Math.max(56, Math.min(196, targetBpm));

        const bpmAdjustRate = targetBpm > this.heartRate ? 0.24 : 0.20;
        this.heartRate += (targetBpm - this.heartRate) * Math.min(1, dtSeconds * bpmAdjustRate * 2.2);
        this.maxHeartRate = Math.max(this.maxHeartRate, Math.round(this.heartRate));

        const prevBeatCount = Math.floor(this.heartPhase / (Math.PI * 2));
        this.heartPhase += (this.heartRate / 60) * Math.PI * 2 * dtSeconds;
        const newBeatCount = Math.floor(this.heartPhase / (Math.PI * 2));

        if (newBeatCount > prevBeatCount && onHeartbeat) {
            const bpmStress = this.heartRate > 164 ? (this.heartRate - 164) / 30 : 0;
            const exhaustionStress = this.stamina < 28 ? (28 - this.stamina) / 28 : 0;
            const beatIntensity = Math.min(1.0, Math.max(bpmStress, exhaustionStress));
            if (beatIntensity > 0.08) {
                onHeartbeat(beatIntensity);
            }
        }
    }

    private updateSpeedAndClock(dtScale: number, hasFlow: boolean, shoeSpeedMult: number): number {
        let conditionSpeedMult = hasFlow ? 1.12 : 1.0;
        if (this.isInFlowZone) conditionSpeedMult *= FLOW_ZONE_CONSTANTS.paceBonusMult;
        if (this.glideSeconds > 0) conditionSpeedMult *= 1.14;
        if (this.stumbleTimer > 0) conditionSpeedMult *= 0.72;
        if (this.hasBlister) conditionSpeedMult *= 0.84;
        if (this.mentalSlumpMeters > 0) conditionSpeedMult *= 0.89;
        if (this.isChilled) conditionSpeedMult *= 0.86;
        if (this.isOverheated) conditionSpeedMult *= 0.90;

        const effortMultiplier = (0.58 + (this.targetEffort * 0.46)) * conditionSpeedMult * shoeSpeedMult * this.loadoutStats.speedMult;
        const slopePenalty = Math.max(-0.22, this.currentSlope * GAME_CONFIG.player.slopeInfluence);
        const newSpeed = (GAME_CONFIG.player.baseSpeed * effortMultiplier) - slopePenalty;
        this.currentSpeed = Math.max(0.32, newSpeed);

        const distanceStepMeters = this.currentSpeed * dtScale;
        const speedKmH = this.getPaceKmH();
        const distanceStepKm = distanceStepMeters / 1000;
        this.elapsedSeconds += (distanceStepKm / speedKmH) * 3600;
        return distanceStepMeters;
    }

    private updateElevationAndWear(
        terrain: TerrainSampler,
        worldX: number,
        canvasHeight: number,
        distanceStepMeters: number
    ): void {
        const phys = BALANCE_CONFIG.physiology;
        const step = Math.max(0.01, distanceStepMeters);
        const yBefore = terrain.getHeightAt(worldX - step, canvasHeight * 0.64);
        const yAfter = terrain.getHeightAt(worldX, canvasHeight * 0.64);
        if (yBefore > yAfter) {
            this.totalElevationGainMeters += (yBefore - yAfter);
        }

        const trainedMeters = this.getTrainedRangeKm() * 1000;
        let wearMultiplier = 1.0;
        if (this.heartRate > phys.redlineBpm) wearMultiplier += ((this.heartRate - phys.redlineBpm) / 15) * 1.5;
        if (this.hasBlister) wearMultiplier *= 1.35;
        if (this.isChilled || this.isOverheated) wearMultiplier *= 1.3;
        if (this.isInFlowZone) wearMultiplier *= FLOW_ZONE_CONSTANTS.capWearMult;

        const capLoss = (distanceStepMeters / trainedMeters) * 52 * wearMultiplier;
        this.maxStaminaCap = Math.max(phys.minStaminaCap, this.maxStaminaCap - capLoss);
        if (this.stamina > this.maxStaminaCap) {
            this.stamina = this.maxStaminaCap;
        }
    }

    private updateStatusTimers(distanceStepMeters: number): void {
        if (this.flowMetersRemaining > 0) {
            this.flowMetersRemaining = Math.max(0, this.flowMetersRemaining - distanceStepMeters);
        }
        if (this.blisterImmunityMeters > 0) {
            this.blisterImmunityMeters = Math.max(0, this.blisterImmunityMeters - distanceStepMeters);
        }
        if (this.mentalSlumpMeters > 0) {
            const slumpDecay = this.targetEffort <= 0.55 ? distanceStepMeters * 2.5 : distanceStepMeters;
            this.mentalSlumpMeters = Math.max(0, this.mentalSlumpMeters - slumpDecay);
        }
    }

    private updateBlisterAndSlump(
        totalDistMetersWalked: number,
        distanceStepMeters: number,
        absSlope: number,
        weather: WeatherType,
        shoeFrictionMult: number,
        weatherResist: number,
        onNegativeEvent?: () => void
    ): void {
        const isWetWeather = weather === 'RAIN' || weather === 'STORM';

        if (!this.hasBlister && this.blisterImmunityMeters <= 0 && totalDistMetersWalked > 1200) {
            let frictionPerMeter = 0.0075 * shoeFrictionMult * this.loadoutStats.blisterMult;
            if (this.isInFlowZone) frictionPerMeter *= FLOW_ZONE_CONSTANTS.blisterRiskMult;
            if (isWetWeather && !this.isWearingRainJacket) frictionPerMeter *= 3.2;
            if (this.targetEffort >= 0.90) frictionPerMeter *= 1.85;
            if (this.currentSlope < -10) frictionPerMeter *= 1.9;
            else if (absSlope > 12) frictionPerMeter *= 1.4;

            this.blisterRisk = Math.min(100, this.blisterRisk + distanceStepMeters * frictionPerMeter);

            if (this.blisterRisk >= 100) {
                this.hasBlister = true;
                this.spawnActionFeedback(
                    'CRISIS',
                    tr('💥 BLASE! DRÜCKE [4] FÜR PFLASTER!', '💥 BLISTER! PRESS [4] FOR PLASTER!'),
                    '#ff6b5b',
                    ['#ff6b5b', '#e65c4f', '#ffffff']
                );
                onNegativeEvent?.();
            }
        }

        if (totalDistMetersWalked >= this.nextSlumpCheckMeters) {
            this.nextSlumpCheckMeters = totalDistMetersWalked + 2800 + Math.random() * 1500;
            if (this.mentalSlumpMeters <= 0 && this.flowMetersRemaining <= 0 && !this.isInFlowZone) {
                const slumpChance = ((this.stamina < 65 ? 0.40 : 0.14) + (isWetWeather ? 0.22 : 0)) * weatherResist;
                if (Math.random() < slumpChance) {
                    this.mentalSlumpMeters = 1000;
                    this.stamina = Math.max(5, this.stamina - 5);
                    this.spawnActionFeedback(
                        'CRISIS',
                        tr('🌧️ MENTALES TIEF! [2] RIEGEL ESSEN!', '🌧️ MENTAL SLUMP! [2] EAT SNACK!'),
                        '#cbd9de',
                        ['#525e6b', '#9cb0c2']
                    );
                    onNegativeEvent?.();
                }
            }
        }
    }

    private updateStamina(
        dtScale: number,
        hasFlow: boolean,
        packDrainDiscount: number,
        downhillRecoveryMult: number,
        phys: typeof BALANCE_CONFIG.physiology
    ): void {
        const stageStepDiscount = Math.min(phys.maxStageDrainDiscount, (this.level - 1) * phys.stageDrainDiscountPerLevel);
        const levelEfficiency = Math.max(phys.minEfficiencyMult, 1.0 - stageStepDiscount - packDrainDiscount);
        const flowSave = (hasFlow ? 0.62 : 1.0) * (this.isInFlowZone ? FLOW_ZONE_CONSTANTS.staminaDrainMult : 1.0);

        let penaltyMult = 1.0;
        if (this.hasBlister) penaltyMult *= 1.32;
        if (this.mentalSlumpMeters > 0) penaltyMult *= 1.22;
        if (this.isChilled) penaltyMult *= 1.40;
        if (this.isOverheated) penaltyMult *= 1.48;
        if (this.offTrackMeters > 0) penaltyMult *= 1.15;

        if (this.heartRate > phys.redlineBpm) {
            const redlineOverload = 1.0 + Math.pow((this.heartRate - phys.redlineBpm) / 14, 1.5);
            penaltyMult *= redlineOverload;
        }

        const noCrisis = !this.hasBlister && !this.isChilled && !this.isOverheated && this.mentalSlumpMeters <= 0;
        if (this.glideSeconds > 0 && noCrisis) {
            this.addStamina(0.028 * dtScale);
            return;
        }
        const flatDrain = GAME_CONFIG.player.baseDrain * Math.pow(this.targetEffort, 1.85);

        if (this.currentSlope < -0.5) {
            const d = -this.currentSlope;
            if (d < 10.0) {
                const recoveryBell = (d * (10.0 - d)) / 25.0;
                if (noCrisis && this.targetEffort <= 0.90 && this.heartRate < 155) {
                    const effortFactor = Math.max(0.25, 1.15 - this.targetEffort * 0.85);
                    const maxDownhillRecovery = 0.014 * downhillRecoveryMult;
                    const recovery = maxDownhillRecovery * recoveryBell * effortFactor * dtScale;
                    this.addStamina(recovery);
                } else {
                    const reducedDrain = flatDrain * (1.0 - recoveryBell * 0.85);
                    this.stamina = Math.max(0, this.stamina - (reducedDrain * levelEfficiency * flowSave * penaltyMult * dtScale));
                }
            } else {
                const downhillDrainFactor = Math.min(1.0, (d - 10.0) / 5.0);
                const steepDownhillDrain = flatDrain * downhillDrainFactor * this.loadoutStats.downhillDrainMult;
                this.stamina = Math.max(0, this.stamina - (steepDownhillDrain * levelEfficiency * flowSave * penaltyMult * dtScale));
            }
        } else {
            const canRecoverOnFlat = this.targetEffort <= 0.58 && this.currentSlope <= 1.5 && noCrisis && this.heartRate < 138;
            if (canRecoverOnFlat) {
                const flatRecovery = 0.007 * Math.max(0.05, 0.62 - this.targetEffort) * dtScale;
                this.addStamina(flatRecovery);
            } else {
                let drain = flatDrain * this.loadoutStats.uphillDrainMult;
                if (this.currentSlope > 0) {
                    const clampedSlope = Math.min(24, this.currentSlope);
                    const uphillDrain = (clampedSlope * 0.00175) * Math.pow(this.targetEffort, 2.35) * this.loadoutStats.uphillDrainMult;
                    drain += uphillDrain;
                }
                this.stamina = Math.max(0, this.stamina - (drain * levelEfficiency * flowSave * penaltyMult * dtScale));
            }
        }
    }

    public draw(ctx: CanvasRenderingContext2D, terrain: TerrainSampler, canvasHeight: number, nightFactor: number): void {
        drawPlayerEntity(
            ctx,
            {
                x: this.x,
                stepPhase: this.stepPhase,
                appearance: this.appearance,
                isWearingRainJacket: this.isWearingRainJacket,
                flowMetersRemaining: this.flowMetersRemaining,
                isInFlowZone: this.isInFlowZone,
                isSittingOnBench: this.isSittingOnBench,
                isListeningToMusic: this.isListeningToMusic,
                hasBlister: this.hasBlister,
                isChilled: this.isChilled,
                isOverheated: this.isOverheated,
                mentalSlumpMeters: this.mentalSlumpMeters,
                activeAction: this.activeAction,
                actionTimer: this.actionTimer,
                breathPuffs: this.breathPuffs,
                actionParticles: this.actionParticles,
                gait: this.gait,
                stamina: this.stamina,
                maxStaminaCap: this.maxStaminaCap,
                heartRate: this.heartRate,
                zoneCharge: this.zoneCharge,
                flowFreezeSeconds: this.flowFreezeSeconds,
                glideSeconds: this.glideSeconds,
                strideHopTimer: this.strideHopTimer,
                stumbleTimer: this.stumbleTimer
            },
            terrain,
            canvasHeight,
            nightFactor
        );
    }
}

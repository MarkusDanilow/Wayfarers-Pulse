import type { SoundManager } from '../audio/SoundManager';
import { BALANCE_CONFIG } from '../config/balanceConfig';
import { GAME_CONFIG } from '../config/gameConfig';
import type { CapturedPhoto, CoachTip, GameOverStats, NavStatus, PauseSnapshot } from '../domain/types';
import { Atmosphere } from '../entities/Atmosphere';
import { Player } from '../entities/Player';
import { tr } from '../i18n/i18n';
import type { SaveRepository } from '../persistence/SaveRepository';
import { HUD } from '../ui/hud/HUD';
import { renderAidStationModal, type AidStationChoice } from '../ui/modals/AidStationModal';
import { renderCoachModal } from '../ui/modals/CoachModal';
import { renderPhoneNaviModal, type NavDirection } from '../ui/modals/PhoneNaviModal';
import { renderTrailForkModal, type TrailForkChoice } from '../ui/modals/TrailForkModal';
import { clamp } from '../utils/math';
import { Terrain } from '../world/Terrain';
import { CoachSystem } from './CoachSystem';
import { InputController } from './InputController';
import { NavigationSystem } from './NavigationSystem';
import { captureTrailPostcard } from './PhotoCaptureService';

export interface GameDependencies {
    canvasId: string;
    uiLayer: HTMLElement;
    playerLevel: number;
    soundManager: SoundManager;
    saveRepo: SaveRepository;
}

/**
 * Clean game-loop orchestrator composing Terrain, Player, Atmosphere, HUD,
 * InputController, NavigationSystem, CoachSystem, and injected audio/persistence services.
 */
export class Game {
    private readonly canvas: HTMLCanvasElement;
    private readonly ctx: CanvasRenderingContext2D;
    private readonly uiLayer: HTMLElement;
    private readonly terrain: Terrain;
    private readonly player: Player;
    private readonly atmosphere: Atmosphere;
    private readonly hud: HUD;
    private readonly soundManager: SoundManager;
    private readonly navigation: NavigationSystem;
    private readonly coach: CoachSystem;
    private readonly input: InputController;

    private isRunning = false;
    private isPaused = false;
    private isDemoMode = false;
    private animFrameId = 0;
    private activeModalCleanup?: () => void;
    private resumeInputLockUntil = 0;

    private targetDistanceKm?: number;
    private maxTimeSeconds?: number;

    private lastFrameTime = 0;
    private currentFps = 60;
    private fpsFrames = 0;
    private fpsTimer = 0;
    private stepAccumulator = 0;

    private activeVpKmList: number[] = [];
    private hasVisitedVPAtKm = -1;
    private announcedVpFar = new Set<number>();
    private announcedVpNear = new Set<number>();
    private nextForkKm = 6;
    private hasVisitedForkAtKm = -1;

    private lastRecordedKm = 0;
    private lastKmElapsedSeconds = 0;
    private isCoachPopupOpen = false;
    private pendingPhotoCapture = false;

    public onGameOver?: (stats: GameOverStats) => void;
    public onPhotoCaptured?: (photo: CapturedPhoto) => void;

    constructor(deps: GameDependencies) {
        this.canvas = document.getElementById(deps.canvasId) as HTMLCanvasElement;
        this.ctx = this.canvas.getContext('2d')!;
        this.uiLayer = deps.uiLayer;
        this.soundManager = deps.soundManager;

        this.terrain = new Terrain(deps.playerLevel);
        this.player = new Player(deps.saveRepo.loadAppearance(), deps.saveRepo.loadUpgrades());
        this.player.setPlayerLevel(deps.playerLevel);
        this.setupCanvas();

        this.atmosphere = new Atmosphere(this.canvas.width, this.canvas.height);
        this.hud = new HUD();
        this.navigation = new NavigationSystem(deps.playerLevel);
        this.coach = new CoachSystem(deps.saveRepo);

        this.input = new InputController({
            isActive: () => !this.isDemoMode && this.isRunning,
            isBlocked: () => this.isInputBlocked(),
            onResize: () => this.setupCanvas(),
            onAdjustEffort: (delta) => {
                this.player.targetEffort = clamp(
                    this.player.targetEffort + delta,
                    GAME_CONFIG.player.minEffort,
                    GAME_CONFIG.player.maxEffort
                );
            },
            onUseWater: () => {
                if (this.player.useWater()) this.soundManager.playDrinkSound();
            },
            onUseSnack: () => {
                if (this.player.useSnack()) this.soundManager.playEatSound();
            },
            onToggleRainJacket: () => {
                const nowOn = this.player.toggleRainJacket();
                this.soundManager.playJacketZip(nowOn);
            },
            onUsePlaster: () => {
                if (this.player.usePlaster()) this.soundManager.playPlasterSound();
            },
            onPhoneNav: () => this.handlePhoneNavigationPress(),
            onTakePhoto: () => this.requestTrailPhoto(),
            onShowHelp: () => this.showCurrentSituationHelp(),
            onInteract: () => this.handleWorldInteract()
        });
    }

    public setDemoMode(isDemo: boolean): void {
        this.isDemoMode = isDemo;
    }

    public setEventGoal(distanceKm: number, maxTimeSeconds: number): void {
        this.targetDistanceKm = distanceKm;
        this.maxTimeSeconds = maxTimeSeconds;
        this.terrain.targetDistanceKm = distanceKm;

        this.activeVpKmList = [];
        this.announcedVpFar.clear();
        this.announcedVpNear.clear();
        let currentVp = 6 + Math.floor(Math.random() * 4);
        while (currentVp < distanceKm - 3) {
            this.activeVpKmList.push(currentVp);
            currentVp += 7 + Math.floor(Math.random() * 8);
        }
        this.terrain.setActiveVpList(this.activeVpKmList);
        this.terrain.randomizeStageSpecials(distanceKm);
        this.nextForkKm = 5 + Math.floor(Math.random() * 4);
        this.navigation.scheduleInitialCheck();
    }

    public getNavStatus(): NavStatus {
        return this.navigation.getStatus(this.player);
    }

    public getIsPaused(): boolean {
        return this.isPaused;
    }

    public isInputBlocked(): boolean {
        return this.isPaused || this.uiLayer.childElementCount > 0 || performance.now() < this.resumeInputLockUntil;
    }

    public getPauseSnapshot(): PauseSnapshot {
        const walkedKm = this.terrain.getOffset() / 1000;
        const bonusTp = this.player.karmaBonusTp + this.player.discoveryBonusTp + this.player.photoBonusTp;
        const earnedNowTp = Math.round(walkedKm * BALANCE_CONFIG.stage.tpPerKm) + bonusTp;
        return {
            walkedKm,
            bonusTp,
            earnedNowTp,
            targetDistanceKm: this.targetDistanceKm,
            vpKmList: [...this.activeVpKmList]
        };
    }

    public pause(): void {
        this.isPaused = true;
        this.soundManager.stopAllAmbience();
    }

    public resume(): void {
        if (this.isPaused) {
            this.isPaused = false;
            this.isCoachPopupOpen = false;
            this.resumeInputLockUntil = performance.now() + 140;
            this.soundManager.resumeAmbience();
            this.lastFrameTime = performance.now();
        }
    }

    public start(): void {
        if (!this.isRunning) {
            this.isRunning = true;
            this.isPaused = false;
            this.soundManager.initAudio();
            this.soundManager.resumeAmbience();
            this.lastFrameTime = performance.now();
            this.animFrameId = requestAnimationFrame(this.loop);
        }
    }

    public stop(): void {
        this.isRunning = false;
        this.isCoachPopupOpen = false;
        cancelAnimationFrame(this.animFrameId);
        this.activeModalCleanup?.();
        this.activeModalCleanup = undefined;
        this.soundManager.stopAllAmbience();
    }

    public dispose(): void {
        this.stop();
        this.input.dispose();
    }

    private setupCanvas(): void {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
        const targetPlayerX = Math.floor(this.canvas.width * 0.33);
        GAME_CONFIG.player.startX = targetPlayerX;
        this.player.x = targetPlayerX;
    }

    private handleWorldInteract(): void {
        const hit = this.terrain.tryInteractAtPlayer(this.player.x, this.player);
        if (hit === 'NPC_HELPED') {
            this.terrain.spawnDiscoveryParticles(this.player.x, this.canvas.height, ['#ffd166', '#a3d977', '#ffffff']);
            this.soundManager.playKarmaBoostSound();
        } else if (hit === 'NPC_NO_ITEM') {
            this.soundManager.playNegativeEventSound();
        } else if (hit === 'SPRING_FOUNTAIN') {
            this.player.waterCharges = Math.min(this.player.maxWaterCharges, this.player.waterCharges + 1);
            this.player.addStamina(5);
            this.player.recordDiscovery(10);
            this.terrain.spawnDiscoveryParticles(this.player.x, this.canvas.height, ['#7cd1ff', '#ccf2ff', '#ffffff']);
            this.player.notifySimple(tr('💧 QUELLE · +5% · +1 💧 · +10 TP', '💧 SPRING · +5% · +1 💧 · +10 TP'), '#7cd1ff', 2.5);
            this.soundManager.playDrinkSound();
        } else if (hit === 'SUMMIT_VISTA') {
            this.player.recordDiscovery(10);
            this.terrain.spawnDiscoveryParticles(this.player.x, this.canvas.height, ['#ffd166', '#fff5b8', '#a3d977']);
            this.player.triggerFlowBoost(600, 4, tr('🏔️ GIPFEL-FLOW · +4% · +10 TP', '🏔️ SUMMIT FLOW · +4% · +10 TP'));
            this.soundManager.playBoostFanfare();
        } else if (hit === 'MOUNTAIN_LAKE') {
            this.player.recordDiscovery(10);
            this.terrain.spawnDiscoveryParticles(this.player.x, this.canvas.height, ['#7cd1ff', '#a3d977', '#ffffff']);
            this.player.triggerFlowBoost(500, 4, tr('🌊 SEE-FRISCHE · +4% · +10 TP', '🌊 LAKE BREEZE · +4% · +10 TP'));
            this.soundManager.playBoostFanfare();
        } else if (hit === 'BERRY_PATCH') {
            this.player.recordDiscovery(5);
            this.player.addStamina(4);
            this.terrain.spawnDiscoveryParticles(this.player.x, this.canvas.height, ['#ff6b7a', '#ffd166', '#8cb369']);
            this.player.notifySimple(tr('🍓 BEEREN · +4% · +5 TP', '🍓 BERRIES · +4% · +5 TP'), '#ff8fa3', 2.4);
            this.soundManager.playDiscoveryChime();
        } else if (hit === 'TRAIL_SHRINE') {
            this.player.recordDiscovery(10);
            this.terrain.spawnDiscoveryParticles(this.player.x, this.canvas.height, ['#ffd166', '#e63946', '#ffffff']);
            this.player.triggerFlowBoost(400, 5, tr('📖 STEMPEL · +5% · +10 TP', '📖 TRAIL STAMP · +5% · +10 TP'));
            this.soundManager.playDiscoveryChime();
        } else if (hit === 'CASTLE_RUIN') {
            this.player.recordDiscovery(15);
            this.terrain.spawnDiscoveryParticles(this.player.x, this.canvas.height, ['#ffd166', '#9cb0c2', '#a3d977']);
            this.player.triggerFlowBoost(500, 5, tr('🏰 BURGRUINE · +5% · +15 TP', '🏰 CASTLE RUIN · +5% · +15 TP'));
            this.soundManager.playBoostFanfare();
        } else if (hit === 'LOOKOUT_TOWER') {
            this.player.recordDiscovery(15);
            this.terrain.spawnDiscoveryParticles(this.player.x, this.canvas.height, ['#7cd1ff', '#ffd166', '#ffffff']);
            this.player.triggerFlowBoost(600, 5, tr('🗼 WEITBLICK · +5% · +15 TP', '🗼 TOWER VISTA · +5% · +15 TP'));
            this.soundManager.playBoostFanfare();
        }
    }

    private showCurrentSituationHelp(): void {
        const tip = this.coach.getManualHelpTip(this.player);
        this.triggerCoachPopup(tip, true);
    }

    private triggerCoachPopup(tip: CoachTip, forceShow = false): void {
        if (!forceShow && this.coach.hasSeen(tip.id)) return;
        if (!forceShow && this.uiLayer.innerHTML.trim() !== '') return;

        this.coach.markSeen(tip.id);
        this.pause();
        this.soundManager.playChime();
        this.isCoachPopupOpen = true;

        this.activeModalCleanup?.();
        this.activeModalCleanup = renderCoachModal(this.uiLayer, tip, forceShow, {
            onClose: () => this.closeCoachPopup(),
            onResetTips: () => this.coach.resetAll()
        });
    }

    private closeCoachPopup(): void {
        if (!this.isCoachPopupOpen) return;
        this.isCoachPopupOpen = false;
        this.activeModalCleanup?.();
        this.activeModalCleanup = undefined;
        this.uiLayer.innerHTML = '';
        this.resume();
    }

    public requestTrailPhoto(): void {
        if (this.player.capturedPhotos.length >= this.player.maxPhotosPerStage) {
            this.player.notifySimple(
                tr(`📷 ALBUM VOLL (${this.player.maxPhotosPerStage}/${this.player.maxPhotosPerStage})!`, `📷 ALBUM FULL (${this.player.maxPhotosPerStage}/${this.player.maxPhotosPerStage})!`),
                '#ffd166',
                2.2
            );
            return;
        }
        if (this.player.phoneBattery < 2) {
            this.player.notifySimple(
                tr('🪫 HANDY-AKKU LEER! AM VP LADEN!', '🪫 BATTERY EMPTY! CHARGE AT AID STATION!'),
                '#ff6b5b',
                2.4
            );
            return;
        }
        this.pendingPhotoCapture = true;
    }

    public handlePhoneNavigationPress(): void {
        if (this.player.offTrackMeters > 0) {
            if (this.player.snapBackOnTrack()) {
                this.soundManager.playPhonePing();
            } else {
                this.player.notifySimple(
                    tr('🪫 HANDY-AKKU LEER! LAUF DEN UMWEG AB!', '🪫 BATTERY EMPTY! WALK OFF THE DETOUR!'),
                    '#ff6b5b',
                    2.5
                );
                this.soundManager.playNegativeEventSound();
            }
            return;
        }

        if (this.navigation.isJunctionActive()) {
            this.openPhoneNaviModal();
            return;
        }

        this.player.notifySimple(
            tr(`📱 GPX-KURS OK (${Math.round(this.player.phoneBattery)}%)`, `📱 ON GPX TRACK (${Math.round(this.player.phoneBattery)}%)`),
            '#a3d977',
            2.1
        );
        this.soundManager.playPhonePing();
    }

    private openPhoneNaviModal(): void {
        if (this.player.phoneBattery < 3) {
            this.navigation.clearJunction();
            this.player.triggerLostDetour(380);
            this.soundManager.playNegativeEventSound();
            return;
        }

        this.pause();
        this.soundManager.playPhonePing();
        const expectedDir = this.navigation.getTrueDirection();

        this.activeModalCleanup?.();
        this.activeModalCleanup = renderPhoneNaviModal(
            this.uiLayer,
            this.player.phoneBattery,
            expectedDir,
            (chosen: NavDirection) => {
                this.activeModalCleanup = undefined;
                this.navigation.clearJunction();
                this.player.phoneBattery = Math.max(0, this.player.phoneBattery - 3);
                this.uiLayer.innerHTML = '';

                if (chosen === expectedDir) {
                    this.player.navSuccessCount++;
                    this.player.recordDiscovery(10);
                    this.player.notifySimple(tr('📱 RICHTIG ABGEBOGEN! +10 TP', '📱 RIGHT TURN! +10 TP'), '#a3d977', 2.5);
                    this.soundManager.playSpotAvailableCue(0);
                } else {
                    this.player.triggerLostDetour(380);
                    this.soundManager.playNegativeEventSound();
                }
                this.resume();
            },
            () => {
                // ESC cleanly puts phone away without spending battery or losing the junction prompt
                this.activeModalCleanup = undefined;
                this.uiLayer.innerHTML = '';
                this.resume();
            }
        );
    }

    private openAidStationModal(km: number): void {
        this.pause();
        this.soundManager.playChime();
        const vpNum = this.terrain.getVpNumber(km);

        this.activeModalCleanup?.();
        this.activeModalCleanup = renderAidStationModal(
            this.uiLayer,
            {
                km,
                vpNum,
                targetDistanceKm: this.targetDistanceKm,
                maxTimeSeconds: this.maxTimeSeconds,
                player: this.player
            },
            (choice: AidStationChoice) => {
                this.activeModalCleanup = undefined;
                if (choice === 'EXPRESS') {
                    this.player.addStamina(12);
                    this.player.waterCharges = Math.min(this.player.maxWaterCharges, this.player.waterCharges + 1);
                    this.player.phoneBattery = Math.min(100, this.player.phoneBattery + 15);
                    this.soundManager.playDrinkSound();
                } else if (choice === 'BROTH') {
                    this.player.addStamina(35);
                    this.player.waterCharges = this.player.maxWaterCharges;
                    this.player.snackCharges = this.player.maxSnackCharges;
                    this.player.phoneBattery = Math.min(100, this.player.phoneBattery + 50);
                    this.player.mentalSlumpMeters = 0;
                    this.player.heartRate = 85;
                    this.player.elapsedSeconds += 1200;
                    this.player.vpBreakSeconds += 1200;
                    this.soundManager.playEatSound();
                } else {
                    this.player.restoreFatigueCap(8);
                    this.player.waterCharges = this.player.maxWaterCharges;
                    this.player.snackCharges = this.player.maxSnackCharges;
                    this.player.phoneBattery = 100;
                    this.player.plasterCharges = Math.min(this.player.maxPlasterCharges, this.player.plasterCharges + 1);
                    this.player.hasBlister = false;
                    this.player.blisterRisk = 0;
                    this.player.mentalSlumpMeters = 0;
                    this.player.heartRate = 72;
                    this.player.elapsedSeconds += 2700;
                    this.player.vpBreakSeconds += 2700;
                    this.soundManager.playBoostFanfare();
                }
                this.uiLayer.innerHTML = '';
                this.resume();
            }
        );
    }

    private openTrailForkModal(km: number): void {
        this.pause();
        this.soundManager.playChime();

        this.activeModalCleanup?.();
        this.activeModalCleanup = renderTrailForkModal(this.uiLayer, km, (choice: TrailForkChoice) => {
            this.activeModalCleanup = undefined;
            if (choice === 'RIDGE') {
                this.terrain.setRouteOverride('RIDGE', 2500);
                this.terrain.addBonusOffsetMeters(800);
                this.player.totalElevationGainMeters += 120;
                this.player.triggerFlowBoost(800, 4, tr('⛰️ ABKÜRZUNG: -0,8 KM BIS ZIEL!', '⛰️ SHORTCUT: -0.8 KM TO FINISH!'));
                this.soundManager.playBoostFanfare();
            } else {
                this.terrain.setRouteOverride('VALLEY', 2500);
                this.player.addStamina(10);
                this.player.waterCharges = Math.min(this.player.maxWaterCharges, this.player.waterCharges + 1);
                this.soundManager.playDrinkSound();
            }
            this.uiLayer.innerHTML = '';
            this.resume();
        });
    }

    private buildGameOverStats(currentDistKm: number, reason: GameOverStats['reason']): GameOverStats {
        return {
            distanceKm: currentDistKm,
            elapsedSeconds: this.player.elapsedSeconds,
            elevationHm: Math.round(this.player.totalElevationGainMeters),
            karmaCount: this.player.karmaHelpsCount,
            karmaTp: this.player.karmaBonusTp,
            discoveryCount: this.player.discoveriesCount,
            discoveryTp: this.player.discoveryBonusTp,
            wildlifeCount: this.player.wildlifeSpottedCount,
            maxHeartRate: this.player.maxHeartRate,
            photoCount: this.player.capturedPhotos.length,
            photoTp: this.player.photoBonusTp,
            capturedPhotos: [...this.player.capturedPhotos],
            navSuccessCount: this.player.navSuccessCount,
            offTrackCount: this.player.offTrackCount,
            reason
        };
    }

    private update(dt: number): void {
        const dtScale = dt * 60;
        this.atmosphere.update(this.player.elapsedSeconds, dt);

        if (!this.isDemoMode && this.atmosphere.consumeRainbowAppearance()) {
            this.player.notifyRainbowBonus();
            this.soundManager.playDiscoveryChime();
        }

        if (this.isDemoMode) {
            this.player.currentSpeed = 0.8;
            this.player.stamina = 100;
            this.player.targetEffort = 0.5;
            this.terrain.update(this.player.currentSpeed, dtScale);
            return;
        }

        const currentWeather = this.atmosphere.getWeather();
        const isNight = this.atmosphere.getNightFactor() > 0.35;

        this.player.update(
            this.terrain,
            this.canvas.height,
            dtScale,
            currentWeather,
            () => this.soundManager.playNegativeEventSound(),
            (intensity) => this.soundManager.playHeartbeat(intensity)
        );

        const forwardSpeed = this.player.offTrackMeters > 0
            ? this.player.currentSpeed * 0.15
            : this.player.currentSpeed;
        this.terrain.update(forwardSpeed, dtScale);

        const currentDist = this.terrain.getOffset() / 1000;

        this.navigation.update(
            forwardSpeed * dtScale,
            currentDist,
            this.targetDistanceKm,
            this.activeVpKmList,
            this.player,
            () => this.soundManager.playPhonePing(),
            () => this.soundManager.playNegativeEventSound()
        );

        this.soundManager.updateAmbience(
            dt,
            isNight,
            currentWeather,
            this.atmosphere.getRainIntensity(),
            this.atmosphere.getWindStrength()
        );

        const cadenceFactor = 0.65 + Math.min(0.8, this.player.currentSpeed * 0.45);
        this.stepAccumulator += dt * cadenceFactor;
        if (this.stepAccumulator >= 0.56) {
            this.stepAccumulator = 0;
            this.soundManager.playStepSound(this.player.targetEffort);
            this.terrain.spawnFootstepParticle(this.player.x, this.canvas.height, currentWeather);
        }

        // 5-km split notifications
        const currentWholeKm = Math.floor(currentDist);
        if (currentWholeKm > this.lastRecordedKm && currentWholeKm > 0 && currentWholeKm % 5 === 0) {
            const blockSecsTotal = Math.max(60, Math.round(this.player.elapsedSeconds - this.lastKmElapsedSeconds));
            const avgPaceSecs = Math.round(blockSecsTotal / 5);
            const splitMins = Math.floor(avgPaceSecs / 60);
            const splitRemSecs = avgPaceSecs % 60;

            this.lastRecordedKm = currentWholeKm;
            this.lastKmElapsedSeconds = this.player.elapsedSeconds;

            if (!this.targetDistanceKm || currentWholeKm < this.targetDistanceKm) {
                this.player.showKmSplitPopup(currentWholeKm, splitMins, splitRemSecs);
                this.soundManager.playSpotAvailableCue(0);
            }
        }

        // Proactive Aid Station (VP) approach announcements (at 1.0 km & 350 m before each VP)
        const nextVpKm = this.activeVpKmList.find(vp => vp > this.hasVisitedVPAtKm);
        if (nextVpKm !== undefined) {
            const distToVpKm = nextVpKm - currentDist;
            const vpNum = this.terrain.getVpNumber(nextVpKm);
            if (distToVpKm <= 1.0 && distToVpKm > 0.36 && !this.announcedVpFar.has(nextVpKm)) {
                this.announcedVpFar.add(nextVpKm);
                this.player.notifySimple(
                    tr(`🏕️ VP ${vpNum} IN 1,0 KM (KM ${nextVpKm})`, `🏕️ AID ${vpNum} IN 1.0 KM (KM ${nextVpKm})`),
                    '#7cd1ff',
                    3.0
                );
                this.soundManager.playSpotAvailableCue(0);
            } else if (distToVpKm <= 0.35 && distToVpKm > 0.02 && !this.announcedVpNear.has(nextVpKm)) {
                this.announcedVpNear.add(nextVpKm);
                const meters = Math.max(50, Math.round(distToVpKm * 1000));
                this.player.notifySimple(
                    tr(`🍲 VP ${vpNum} GLEICH VORAUS (${meters}M)!`, `🍲 AID ${vpNum} RIGHT AHEAD (${meters}M)!`),
                    '#ffd166',
                    3.0
                );
                this.soundManager.playChime();
            }
            if (currentDist >= nextVpKm) {
                this.hasVisitedVPAtKm = nextVpKm;
                this.openAidStationModal(nextVpKm);
                return;
            }
        }

        // Trail fork trigger
        if (currentDist >= this.nextForkKm && this.nextForkKm !== this.hasVisitedForkAtKm) {
            const forkKm = this.nextForkKm;
            this.hasVisitedForkAtKm = forkKm;
            this.nextForkKm = forkKm + 10 + Math.floor(Math.random() * 9);
            if (!this.activeVpKmList.includes(forkKm) && (!this.targetDistanceKm || forkKm < this.targetDistanceKm - 2)) {
                this.openTrailForkModal(forkKm);
                return;
            }
        }

        // Contextual coach onboarding
        if (!this.isPaused && !this.isCoachPopupOpen) {
            const tip = this.coach.evaluateContextualTip(currentDist, this.player, currentWeather);
            if (tip) {
                this.triggerCoachPopup(tip);
                if (this.isPaused) return;
            }
        }

        // End conditions
        if (this.player.stamina <= 0) {
            this.dispose();
            this.soundManager.playNegativeEventSound();
            this.onGameOver?.(this.buildGameOverStats(currentDist, 'EXHAUSTED'));
            return;
        }

        if (this.targetDistanceKm && this.maxTimeSeconds) {
            if (this.player.elapsedSeconds >= this.maxTimeSeconds) {
                this.dispose();
                this.soundManager.playNegativeEventSound();
                this.onGameOver?.(this.buildGameOverStats(currentDist, 'TIMEOUT'));
                return;
            }
            if (currentDist >= this.targetDistanceKm) {
                this.dispose();
                this.soundManager.playVictoryFanfare();
                this.onGameOver?.(this.buildGameOverStats(currentDist, 'FINISHED'));
                return;
            }
        }
    }

    private draw(dtScale: number): void {
        this.atmosphere.draw(this.ctx, this.canvas.width, this.canvas.height, this.player, dtScale);

        const timeOfDay = this.atmosphere.getTimeOfDay();
        const sunElevation = this.atmosphere.getSunElevation();
        const nightFactor = this.atmosphere.getNightFactor();
        const rainIntensity = this.atmosphere.getRainIntensity();
        const windStrength = this.atmosphere.getWindStrength();

        this.terrain.draw(
            this.ctx,
            this.canvas.width,
            this.canvas.height,
            timeOfDay,
            this.soundManager,
            this.player.x,
            dtScale,
            nightFactor,
            this.player,
            sunElevation,
            rainIntensity,
            windStrength
        );

        if (!this.isDemoMode) {
            this.player.draw(this.ctx, this.terrain, this.canvas.height, nightFactor);
        }

        this.terrain.renderLightingPass(
            this.ctx,
            this.canvas.width,
            this.canvas.height,
            sunElevation,
            nightFactor
        );

        this.atmosphere.drawWeatherOverlay(
            this.ctx,
            this.canvas.width,
            this.canvas.height,
            dtScale,
            this.isDemoMode ? undefined : this.player
        );

        if (!this.isDemoMode) {
            // Capture clean postcard BEFORE foreground toasts/prompts & HUD so photos contain pure world art!
            if (this.pendingPhotoCapture) {
                this.pendingPhotoCapture = false;
                const captured = captureTrailPostcard(this.canvas, this.player, this.terrain, this.atmosphere, this.soundManager, nightFactor > 0.35);
                if (captured) {
                    this.onPhotoCaptured?.(captured);
                }
            }
            this.terrain.drawForegroundPrompts(this.ctx, this.canvas.width, this.canvas.height, this.player);
            this.hud.draw(this.ctx, this.player, this.terrain, this.canvas.width, this.canvas.height, {
                targetDistanceKm: this.targetDistanceKm,
                maxTimeSeconds: this.maxTimeSeconds,
                fps: this.currentFps,
                atmosphere: this.atmosphere,
                navStatus: this.getNavStatus()
            });
        }
    }

    private loop = (timestamp: number): void => {
        if (!this.isRunning) return;

        const rawDt = (timestamp - this.lastFrameTime) / 1000;
        const dt = Math.min(0.1, Math.max(0.001, rawDt));
        this.lastFrameTime = timestamp;

        this.fpsFrames++;
        this.fpsTimer += rawDt;
        if (this.fpsTimer >= 0.5) {
            this.currentFps = Math.round(this.fpsFrames / this.fpsTimer);
            this.fpsFrames = 0;
            this.fpsTimer = 0;
        }

        if (!this.isPaused) {
            this.update(dt);
            if (!this.isRunning) return;
            this.draw(dt * 60);
        } else {
            this.draw(0);
        }

        this.animFrameId = requestAnimationFrame(this.loop);
    };
}

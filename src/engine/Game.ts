import type { SoundManager } from '../audio/SoundManager';
import { BALANCE_CONFIG } from '../config/balanceConfig';
import { GAME_CONFIG } from '../config/gameConfig';
import type { PackLoadout } from '../domain/gearCatalog';
import { getSignatureLandmarkName } from '../domain/signatureLandmarks';
import type { StageForecast } from '../domain/stageForecast';
import type { CompanionInteractionEvent, TrailFamilyProgress } from '../domain/trailFamily';
import type { CapturedPhoto, CoachTip, GameOverStats, NavStatus, PauseSnapshot } from '../domain/types';
import { Atmosphere } from '../entities/Atmosphere';
import { Player } from '../entities/Player';
import { tr } from '../i18n/i18n';
import type { SaveRepository } from '../persistence/SaveRepository';
import { HUD } from '../ui/hud/HUD';
import { renderAidStationModal, type AidStationChoice } from '../ui/modals/AidStationModal';
import { renderCoachModal } from '../ui/modals/CoachModal';
import { renderIntroBriefingModal } from '../ui/modals/IntroFlowModals';
import { renderPhoneNaviModal, type NavDirection } from '../ui/modals/PhoneNaviModal';
import { Terrain } from '../world/Terrain';
import { CoachSystem } from './CoachSystem';
import { EventDirector } from './EventDirector';
import { InputController } from './InputController';
import { IntroTutorialDirector } from './IntroTutorialDirector';
import { NavigationSystem } from './NavigationSystem';
import { captureTrailPostcard } from './PhotoCaptureService';

export interface GameDependencies {
    canvasId: string;
    uiLayer: HTMLElement;
    playerLevel: number;
    soundManager: SoundManager;
    saveRepo: SaveRepository;
    loadout?: PackLoadout;
    forecast?: StageForecast;
    trailFamily?: TrailFamilyProgress;
    introMode?: boolean;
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
    private readonly eventDirector = new EventDirector({ minCooldownSeconds: 10.0, postWorldCalmSeconds: 6.5 });
    private readonly input: InputController;

    private isRunning = false;
    private isPaused = false;
    private isDemoMode = false;
    private isIntroBriefingModalOpen = false;
    private pendingQueuedWeather: 'RAIN' | 'STORM' = 'RAIN';
    private animFrameId = 0;
    private activeModalCleanup?: () => void;
    private resumeInputLockUntil = 0;
    private eventCooldownUntilMs = 0;
    private lastGaitShiftMs = 0;
    private pureCinemaHud = false;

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

    private lastRecordedKm = 0;
    private lastKmElapsedSeconds = 0;
    private isCoachPopupOpen = false;
    private pendingPhotoCapture = false;
    private restingBench: { sectorIndex: number; worldX: number; restedSeconds: number; bonusClaimed: boolean } | null = null;
    private trailFamily: TrailFamilyProgress;
    private introDirector: IntroTutorialDirector | null = null;
    private introTargetWorldX: number | null = null;

    public onGameOver?: (stats: GameOverStats) => void;
    public onPhotoCaptured?: (photo: CapturedPhoto) => void;
    public onCompanionInteracted?: (event: CompanionInteractionEvent) => void;
    public onIntroCompleted?: () => void;

    constructor(deps: GameDependencies) {
        this.canvas = document.getElementById(deps.canvasId) as HTMLCanvasElement;
        this.ctx = this.canvas.getContext('2d')!;
        this.uiLayer = deps.uiLayer;
        this.soundManager = deps.soundManager;
        this.trailFamily = deps.trailFamily ?? deps.saveRepo.loadTrailFamily();

        this.terrain = new Terrain(deps.playerLevel);
        if (deps.introMode) {
            this.terrain.setIntroQuietMode(true);
        } else {
            this.terrain.configureStageCompanions(undefined, this.trailFamily);
        }
        this.player = new Player(deps.saveRepo.loadAppearance(), deps.saveRepo.loadUpgrades());
        this.player.setPlayerLevel(deps.playerLevel);
        if (deps.loadout) {
            this.player.applyPackLoadout(deps.loadout);
        }
        this.setupCanvas();

        this.atmosphere = new Atmosphere(this.canvas.width, this.canvas.height);
        if (deps.forecast) {
            this.atmosphere.configureFromForecast(deps.forecast.primaryWeather, deps.forecast.rainChancePct);
        }
        this.hud = new HUD();
        this.navigation = new NavigationSystem(deps.playerLevel);
        this.coach = new CoachSystem(deps.saveRepo);

        if (deps.introMode) {
            this.player.waterCharges = Math.max(2, this.player.waterCharges);
            this.player.snackCharges = Math.max(2, this.player.snackCharges);
            this.player.plasterCharges = Math.max(2, this.player.plasterCharges);
            this.player.hasPackedRainJacket = true;
            this.atmosphere.forceWeatherForIntro('CLEAR');

            // Real Intro route from Meter 0: VP1 & Finish Arch exist on the map right from the start
            // and scroll naturally from beyond the right horizon (zero popping in on screen!).
            this.activeVpKmList = [8];
            this.targetDistanceKm = 10;
            this.terrain.configureIntroMilestones(8, 10);

            const offscreenAheadM = () => Math.max(1020, (this.canvas.width - this.player.x) + 180);

            this.introDirector = new IntroTutorialDirector({
                onSpawnRootsAhead: () => {
                    this.introTargetWorldX = this.terrain.spawnIntroObstacleAhead(this.player.x, offscreenAheadM(), 'ROOTS');
                },
                onTriggerRain: () => {
                    this.introTargetWorldX = null;
                    this.atmosphere.forceWeatherForIntro('RAIN');
                    this.soundManager.playLeafRustle(0);
                },
                onClearRain: () => {
                    this.atmosphere.forceWeatherForIntro('CLEAR');
                },
                onPrepareSuppliesStep: () => {
                    this.introTargetWorldX = null;
                    this.player.isWearingRainJacket = false;
                    this.player.stamina = Math.min(this.player.stamina, 66);
                    this.player.waterCharges = Math.max(2, this.player.waterCharges);
                    this.player.snackCharges = Math.max(2, this.player.snackCharges);
                },
                onTriggerBlisterStep: () => {
                    this.introTargetWorldX = null;
                    this.player.hasBlister = true;
                    this.player.blisterImmunityMeters = 0;
                    this.player.plasterCharges = Math.max(2, this.player.plasterCharges);
                },
                onSpawnPhotoHighlightAhead: () => {
                    this.introTargetWorldX = this.terrain.spawnIntroHighlightAhead(this.player.x, offscreenAheadM(), 'LOOKOUT_TOWER');
                },
                onTriggerGpxJunction: () => {
                    this.introTargetWorldX = null;
                    this.navigation.triggerImmediateJunctionForIntro(
                        this.player,
                        () => this.soundManager.playPhonePing()
                    );
                },
                onSpawnBenchAhead: () => {
                    this.introTargetWorldX = this.terrain.spawnIntroHighlightAhead(this.player.x, offscreenAheadM(), 'REST_BENCH');
                },
                onSpawnVpAhead: () => {
                    const currentDistKm = this.terrain.getOffset() / 1000;
                    const horizonKm = (offscreenAheadM() + 240) / 1000;
                    let vpKm = this.activeVpKmList[0] ?? Math.round((currentDistKm + horizonKm) * 10) / 10;
                    const distToVpKm = vpKm - currentDistKm;
                    // Align strictly off-screen beyond the right horizon so VP1 & Finish scroll in naturally (never pop in!)
                    if (distToVpKm > horizonKm + 0.35 || distToVpKm < horizonKm - 0.15) {
                        vpKm = Math.round((currentDistKm + horizonKm) * 10) / 10;
                    }
                    const finKm = Math.round((vpKm + horizonKm + 0.15) * 10) / 10;
                    this.activeVpKmList = [vpKm];
                    this.targetDistanceKm = finKm;
                    this.hasVisitedVPAtKm = -1;
                    this.announcedVpFar.clear();
                    this.announcedVpNear.clear();
                    this.terrain.configureIntroMilestones(vpKm, finKm);
                    this.introTargetWorldX = this.player.x + vpKm * 1000;
                },
                onSpawnFinishAhead: () => {
                    const currentDistKm = this.terrain.getOffset() / 1000;
                    const horizonKm = (offscreenAheadM() + 220) / 1000;
                    let finKm = this.targetDistanceKm ?? Math.round((currentDistKm + horizonKm) * 10) / 10;
                    if (finKm - currentDistKm < 0.45) {
                        finKm = Math.round((currentDistKm + horizonKm) * 10) / 10;
                        this.targetDistanceKm = finKm;
                        this.terrain.targetDistanceKm = finKm;
                    }
                    this.introTargetWorldX = this.player.x + finKm * 1000;
                },
                onBriefingConfirmedChime: () => this.soundManager.playChime(),
                onStepCompletedChime: () => this.soundManager.playBoostFanfare(),
                onIntroFinished: () => {
                    this.soundManager.playVictoryFanfare();
                    this.onIntroCompleted?.();
                }
            });
        }

        const briefingPaused = () => Boolean(this.introDirector?.isPausedForBriefing());

        this.input = new InputController({
            isActive: () => !this.isDemoMode && this.isRunning,
            isBlocked: () => this.isInputBlocked(),
            onResize: () => this.setupCanvas(),
            onAdjustEffort: (delta) => {
                if (briefingPaused()) return;
                if (this.restingBench) {
                    if (delta > 0) this.standUpFromBench();
                    return;
                }
                const now = performance.now();
                if (now - this.lastGaitShiftMs < 135) return;
                if (this.player.shiftGait(delta > 0 ? 1 : -1)) {
                    this.lastGaitShiftMs = now;
                    this.soundManager.playStepSound(this.player.targetEffort);
                    this.introDirector?.onGaitShifted(this.player.gait);
                }
            },
            onUseWater: () => {
                if (briefingPaused()) return;
                if (this.player.useWater()) {
                    this.soundManager.playDrinkSound();
                    this.introDirector?.onWaterUsed();
                }
            },
            onUseSnack: () => {
                if (briefingPaused()) return;
                if (this.player.useSnack()) {
                    this.soundManager.playEatSound();
                    this.introDirector?.onSnackUsed();
                }
            },
            onToggleRainJacket: () => {
                if (briefingPaused()) return;
                const nowOn = this.player.toggleRainJacket();
                this.soundManager.playJacketZip(nowOn);
                this.introDirector?.onRainJacketToggled(nowOn);
            },
            onUsePlaster: () => {
                if (briefingPaused()) return;
                if (this.player.usePlaster()) {
                    this.soundManager.playPlasterSound();
                    this.introDirector?.onPlasterUsed();
                }
            },
            onPhoneNav: () => {
                if (briefingPaused()) return;
                this.handlePhoneNavigationPress();
            },
            onTakePhoto: () => {
                if (briefingPaused()) return;
                this.requestTrailPhoto();
            },
            onToggleTrailMusic: () => {
                if (briefingPaused()) return;
                this.toggleTrailChillMusic();
            },
            onNextTrailTrack: () => {
                if (briefingPaused()) return;
                this.nextTrailTrack();
            },
            onToggleMinimalHud: () => {
                if (briefingPaused()) return;
                this.toggleCinemaHud();
            },
            onShowHelp: () => {
                if (briefingPaused()) return;
                this.showCurrentSituationHelp();
            },
            onInteract: () => {
                if (this.introDirector?.confirmBriefing()) return;
                this.handleWorldInteract();
            }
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
        this.eventCooldownUntilMs = 0;
        this.eventDirector.reset();

        let currentVp = 6 + Math.floor(Math.random() * 4);
        while (currentVp < distanceKm - 3) {
            this.activeVpKmList.push(currentVp);
            currentVp += 7 + Math.floor(Math.random() * 8);
        }
        this.terrain.setActiveVpList(this.activeVpKmList);
        // Fixed event routes focus on authentic GPX navigation [H] instead of artificial route forks!
        this.terrain.configureStageEvents(distanceKm, this.trailFamily, []);
        this.navigation.scheduleInitialCheck();
    }

    public getNavStatus(): NavStatus {
        return this.navigation.getStatus(this.player);
    }

    public getIsPaused(): boolean {
        return this.isPaused;
    }

    public isRestingOnBench(): boolean {
        return this.restingBench !== null;
    }

    public isIntroMode(): boolean {
        return this.introDirector !== null;
    }

    public standUpFromBench(): void {
        if (!this.restingBench) return;
        this.restingBench = null;
        this.player.isSittingOnBench = false;
        this.resumeInputLockUntil = performance.now() + 160;
        this.eventCooldownUntilMs = performance.now() + 3000;
        this.eventDirector.recordWorldEvent(8.5);
        this.soundManager.playStepSound(0.7);
        this.player.notifySimple(tr('🥾 WEITER GEHT’S!', '🥾 BACK ON THE TRAIL!'), '#a3d977', 2.0);
        this.introDirector?.onStoodUpFromBench();
    }

    public toggleTrailChillMusic(): void {
        const context = this.restingBench ? 'BENCH' : (this.player.isInFlowZone ? 'FLOW' : 'TRAIL');
        const nowOn = this.soundManager.toggleTrailChillMusic(context);
        this.player.isListeningToMusic = nowOn;
        this.introDirector?.onMusicToggled(nowOn);
        if (nowOn) {
            const track = this.soundManager.getCurrentTrailTrackInfo();
            this.player.notifySimple(
                `🎧 ${track.index + 1}/${track.total} ${track.title.toUpperCase()} (${track.moodLabel}) · [N] >>`,
                '#ffd166',
                2.8
            );
        } else {
            this.player.notifySimple(
                tr('🔇 MUSIK AUS · NATUR PUR', '🔇 MUSIC OFF · PURE NATURE'),
                '#a3d977',
                2.2
            );
        }
    }

    public nextTrailTrack(): void {
        const track = this.soundManager.nextTrailTrack();
        this.player.isListeningToMusic = true;
        this.introDirector?.onTrackSkipped();
        this.player.notifySimple(
            `🎧 ${track.index + 1}/${track.total} ${track.title.toUpperCase()} (${track.moodLabel})`,
            '#ffd166',
            2.6
        );
    }

    public toggleCinemaHud(): void {
        this.pureCinemaHud = !this.pureCinemaHud;
        this.player.notifySimple(
            this.pureCinemaHud
                ? tr('🌄 PURER NATUR-MODUS ([TAB] HUD)', '🌄 PURE IMMERSION ([TAB] HUD)')
                : tr('🧭 MINIMAL-HUD AN ([TAB])', '🧭 MINIMAL HUD ON ([TAB])'),
            '#a3d977',
            1.8
        );
    }

    public isInputBlocked(): boolean {
        return this.isPaused || this.uiLayer.childElementCount > 0 || performance.now() < this.resumeInputLockUntil;
    }

    public getPauseSnapshot(): PauseSnapshot {
        const walkedKm = this.terrain.getOffset() / 1000;
        const bonusTp = this.player.karmaBonusTp + this.player.discoveryBonusTp + this.player.photoBonusTp + this.player.zoneBonusTp;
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
            const now = performance.now();
            this.resumeInputLockUntil = now + 140;
            // Guarantee calm breathing room after closing ANY modal so dialogs never pile up back-to-back!
            this.eventCooldownUntilMs = Math.max(this.eventCooldownUntilMs, now + 3500);
            this.eventDirector.recordWorldEvent(8.5);
            this.soundManager.resumeAmbience();
            this.lastFrameTime = now;
        }
    }

    public start(): void {
        if (!this.isRunning) {
            this.isRunning = true;
            this.isPaused = false;
            this.soundManager.initAudio();
            this.soundManager.setOnTrailTrackChanged((track) => {
                if (!this.isRunning || this.isDemoMode) return;
                this.player.notifySimple(
                    `🎧 ${track.index + 1}/${track.total} ${track.title.toUpperCase()} (${track.moodLabel})`,
                    '#ffd166',
                    2.6
                );
            });
            this.soundManager.resumeAmbience();
            this.lastFrameTime = performance.now();
            this.animFrameId = requestAnimationFrame(this.loop);
        }
    }

    public stop(): void {
        this.isRunning = false;
        this.isCoachPopupOpen = false;
        this.isIntroBriefingModalOpen = false;
        this.restingBench = null;
        this.player.isSittingOnBench = false;
        this.player.isListeningToMusic = false;
        cancelAnimationFrame(this.animFrameId);
        this.activeModalCleanup?.();
        this.activeModalCleanup = undefined;
        this.soundManager.setOnTrailTrackChanged(undefined);
        this.soundManager.stopTrailChillMusic();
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

    public notifyFieldGuideUnlock(motifName: string, bonusTp: number): void {
        this.player.recordDiscovery(bonusTp);
        this.terrain.spawnDiscoveryParticles(this.player.x, this.canvas.height, ['#ffd166', '#7cd1ff', '#ffffff']);
        this.player.notifySimple(
            tr(`📖 NEU IM BUCH: ${motifName} (+${bonusTp} TP!)`, `📖 NEW IN GUIDE: ${motifName} (+${bonusTp} TP!)`),
            '#ffd166',
            3.4
        );
        this.soundManager.playBoostFanfare();
    }

    public notifyCompanionBondUp(name: string, icon: string, tierLabel: string): void {
        this.terrain.spawnDiscoveryParticles(this.player.x, this.canvas.height, ['#ffd166', '#ff9f43', '#a3d977']);
        this.player.notifySimple(
            `${icon} ${name.toUpperCase()}: ${tierLabel}!`,
            '#ffd166',
            3.5
        );
        this.soundManager.playBoostFanfare();
    }

    private handleWorldInteract(): void {
        if (this.restingBench) {
            this.standUpFromBench();
            return;
        }

        const hit = this.terrain.tryInteractAtPlayer(this.player.x, this.player);
        if (hit === 'TRAIL_STRIDE_ROOTS' || hit === 'TRAIL_STRIDE_PUDDLE' || hit === 'TRAIL_STRIDE_BOULDERS') {
            const kind = hit === 'TRAIL_STRIDE_ROOTS' ? 'ROOTS' : (hit === 'TRAIL_STRIDE_PUDDLE' ? 'PUDDLE' : 'BOULDERS');
            const { streakBonusTp } = this.player.triggerCleanStride(kind);
            this.soundManager.playStepSound(0.62);
            if (streakBonusTp > 0) this.soundManager.playDiscoveryChime();
            this.introDirector?.onCleanStride();
            return;
        }

        if (hit === 'REST_BENCH') {
            const bench = this.terrain.findBenchNear(this.player.x);
            if (bench) {
                this.terrain.setOffset(bench.worldX - this.player.x);
                this.restingBench = {
                    sectorIndex: bench.sectorIndex,
                    worldX: bench.worldX,
                    restedSeconds: 0,
                    bonusClaimed: false
                };
                this.player.isSittingOnBench = true;
                this.player.isListeningToMusic = this.soundManager.isTrailChillMusicPlaying();
                this.soundManager.playChime();
                this.player.notifySimple(
                    tr('🪵 PAUSE AUF DER BANK · [M] MUSIK · [SPACE] WEITER', '🪵 BENCH BREAK · [M] MUSIC · [SPACE] WALK'),
                    '#ffd166',
                    3.2
                );
            }
            return;
        }

        if (hit && hit !== 'NPC_NO_ITEM') {
            // 5s Tactical Flow-Freeze on every trail interaction so helping/discovering NEVER breaks your Flow!
            this.player.freezeFlow(5.0);
            this.eventDirector.recordWorldEvent(9.0);
        }

        if (hit === 'SIGNATURE_LANDMARK') {
            const sig = this.terrain.getSignatureLandmark();
            const bonusTp = sig?.visitBonusTp ?? 25;
            const title = sig ? `${sig.icon} ${getSignatureLandmarkName(sig).toUpperCase()}` : tr('🌟 WAHRZEICHEN', '🌟 LANDMARK');
            this.player.recordDiscovery(bonusTp);
            this.terrain.spawnDiscoveryParticles(this.player.x, this.canvas.height, ['#ffd166', '#fff5b8', '#7cd1ff', '#a3d977']);
            this.player.triggerFlowBoost(450, 4, `${title} · +${bonusTp} TP`);
            this.soundManager.playBoostFanfare();
        } else if (hit === 'COMPANION_INTERACT') {
            this.terrain.spawnDiscoveryParticles(this.player.x, this.canvas.height, ['#ffd166', '#ff9f43', '#a3d977', '#ffffff']);
            this.soundManager.playKarmaBoostSound();
            const evt = this.terrain.consumeLastCompanionEvent();
            if (evt) {
                this.onCompanionInteracted?.(evt);
            }
        } else if (hit === 'NPC_HELPED') {
            this.terrain.spawnDiscoveryParticles(this.player.x, this.canvas.height, ['#ffd166', '#a3d977', '#ffffff']);
            this.soundManager.playKarmaBoostSound();
        } else if (hit === 'NPC_NO_ITEM') {
            this.soundManager.playNegativeEventSound();
        } else if (hit === 'SPRING_FOUNTAIN') {
            this.player.waterCharges = Math.min(this.player.maxWaterCharges, this.player.waterCharges + 1);
            this.player.addStamina(2);
            this.player.recordDiscovery(8);
            this.terrain.spawnDiscoveryParticles(this.player.x, this.canvas.height, ['#7cd1ff', '#ccf2ff', '#ffffff']);
            this.player.notifySimple(tr('💧 QUELLE · +1 💧 WASSER · +8 TP', '💧 SPRING · +1 💧 WATER · +8 TP'), '#7cd1ff', 2.4);
            this.soundManager.playDrinkSound();
        } else if (hit === 'SUMMIT_VISTA') {
            this.player.recordDiscovery(10);
            this.terrain.spawnDiscoveryParticles(this.player.x, this.canvas.height, ['#ffd166', '#fff5b8', '#a3d977']);
            this.player.triggerFlowBoost(350, 0, tr('🏔️ GIPFELBLICK · +10 TP', '🏔️ SUMMIT VIEW · +10 TP'));
            this.soundManager.playBoostFanfare();
        } else if (hit === 'MOUNTAIN_LAKE') {
            this.player.recordDiscovery(10);
            if (this.player.thermalBalance > 0) this.player.thermalBalance = Math.max(0, this.player.thermalBalance - 40);
            this.terrain.spawnDiscoveryParticles(this.player.x, this.canvas.height, ['#7cd1ff', '#a3d977', '#ffffff']);
            this.player.triggerFlowBoost(300, 0, tr('🌊 SEE-FRISCHE · +10 TP', '🌊 LAKE BREEZE · +10 TP'));
            this.soundManager.playBoostFanfare();
        } else if (hit === 'BERRY_PATCH') {
            this.player.recordDiscovery(5);
            this.player.addStamina(2);
            this.terrain.spawnDiscoveryParticles(this.player.x, this.canvas.height, ['#ff6b7a', '#ffd166', '#8cb369']);
            this.player.notifySimple(tr('🍓 BEEREN · +2% · +5 TP', '🍓 BERRIES · +2% · +5 TP'), '#ff8fa3', 2.2);
            this.soundManager.playDiscoveryChime();
        } else if (hit === 'TRAIL_SHRINE') {
            this.player.recordDiscovery(10);
            this.terrain.spawnDiscoveryParticles(this.player.x, this.canvas.height, ['#ffd166', '#e63946', '#ffffff']);
            this.player.triggerFlowBoost(250, 0, tr('📖 STEMPEL · +10 TP', '📖 TRAIL STAMP · +10 TP'));
            this.soundManager.playDiscoveryChime();
        } else if (hit === 'CASTLE_RUIN') {
            this.player.recordDiscovery(12);
            this.terrain.spawnDiscoveryParticles(this.player.x, this.canvas.height, ['#ffd166', '#9cb0c2', '#a3d977']);
            this.player.triggerFlowBoost(300, 0, tr('🏰 BURGRUINE · +12 TP', '🏰 CASTLE RUIN · +12 TP'));
            this.soundManager.playBoostFanfare();
        } else if (hit === 'LOOKOUT_TOWER') {
            this.player.recordDiscovery(12);
            this.terrain.spawnDiscoveryParticles(this.player.x, this.canvas.height, ['#7cd1ff', '#ffd166', '#ffffff']);
            this.player.triggerFlowBoost(350, 0, tr('🗼 WEITBLICK · +12 TP', '🗼 TOWER VISTA · +12 TP'));
            this.soundManager.playBoostFanfare();
        }
    }

    private showCurrentSituationHelp(): void {
        const tip = this.coach.getManualHelpTip(this.player);
        this.triggerCoachPopup(tip, true);
    }

    private triggerCoachPopup(tip: CoachTip, forceShow = false): void {
        if (!forceShow && this.coach.hasSeen(tip.id)) return;
        if (!forceShow && (this.isPaused || this.uiLayer.childElementCount > 0)) return;
        if (forceShow && this.uiLayer.childElementCount > 0) return;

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
        if (this.uiLayer.childElementCount > 0) return;
        const navCost = 3 * this.player.getLoadoutStats().batteryDrainMult;
        if (this.player.phoneBattery < navCost) {
            this.navigation.clearJunction();
            this.eventDirector.completeActiveEvent('GPX_JUNCTION', 10.0);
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
                this.eventDirector.completeActiveEvent('GPX_JUNCTION', 10.0);
                this.player.phoneBattery = Math.max(0, this.player.phoneBattery - navCost);
                this.uiLayer.innerHTML = '';

                if (chosen === expectedDir) {
                    this.player.navSuccessCount++;
                    this.player.recordDiscovery(12);
                    this.player.freezeFlow(5.0);
                    this.player.triggerFlowBoost(260, 0, tr('📱 RICHTIG ABGEBOGEN! +12 TP', '📱 RIGHT TURN! +12 TP'));
                    this.soundManager.playSpotAvailableCue(0);
                    this.introDirector?.onGpxJunctionResolved();
                } else {
                    if (this.introDirector) {
                        this.player.notifySimple(tr('📱 NOCHMAL: FOLGE DER GRÜNEN LINIE!', '📱 TRY AGAIN: FOLLOW GREEN LINE!'), '#ffd166', 2.4);
                    } else {
                        this.player.triggerLostDetour(380);
                    }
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
        if (this.uiLayer.childElementCount > 0) return;
        // Silently clear any active GPX junction so a dialog & junction can NEVER overlap
        this.navigation.clearJunction();
        this.eventDirector.completeActiveEvent('GPX_JUNCTION', 10.0);
        this.eventDirector.recordWorldEvent(10.0);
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
                this.introDirector?.onAidStationCompleted();
            }
        );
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
            flowZoneMeters: Math.round(this.player.zoneTotalMeters),
            flowZoneMaxStreakMeters: Math.round(this.player.zoneMaxStreakMeters),
            flowZoneTp: this.player.zoneBonusTp,
            companionEncountersCount: this.player.companionEncountersCount,
            reason
        };
    }

    private syncIntroBriefingModal(): void {
        if (!this.introDirector?.isPausedForBriefing()) return;
        if (this.isIntroBriefingModalOpen || this.isPaused || this.uiLayer.childElementCount > 0) return;

        const banner = this.introDirector.getHudBanner();
        if (!banner || !banner.awaitingSpaceConfirm) return;

        this.isIntroBriefingModalOpen = true;
        this.activeModalCleanup?.();
        this.activeModalCleanup = renderIntroBriefingModal(this.uiLayer, banner, () => {
            this.isIntroBriefingModalOpen = false;
            this.activeModalCleanup = undefined;
            this.uiLayer.innerHTML = '';
            this.resumeInputLockUntil = performance.now() + 140;
            this.introDirector?.confirmBriefing();
        });
    }

    private update(dt: number): void {
        if (this.introDirector?.isPausedForBriefing()) {
            this.syncIntroBriefingModal();
            return;
        }
        const dtScale = dt * 60;
        // On normal stages, Atmosphere defers wet weather fronts to EventDirector so rain NEVER overlaps buddies/landmarks/GPX!
        const allowDirectWetFront = this.isDemoMode || this.introDirector !== null;
        this.atmosphere.update(this.player.elapsedSeconds, dt, allowDirectWetFront);

        if (!this.isDemoMode && this.introDirector === null) {
            const deferredWet = this.atmosphere.consumeDeferredWetRequest();
            if (deferredWet) {
                this.pendingQueuedWeather = deferredWet;
                this.eventDirector.enqueue('WEATHER_FRONT');
            }
            if (this.atmosphere.consumeWetFrontJustArrived()) {
                this.eventDirector.completeActiveEvent('WEATHER_FRONT', 10.0);
            }
        }

        if (!this.isDemoMode && this.atmosphere.consumeRainbowAppearance()) {
            this.player.notifyRainbowBonus();
            this.soundManager.playDiscoveryChime();
        }

        // Calm weather telegraphing before rain/storm hits so player puts on [3] without stress!
        if (!this.isDemoMode) {
            const incomingWet = this.atmosphere.consumeIncomingWeatherWarning();
            if (incomingWet) {
                this.player.freezeFlow(4.0);
                if (!this.player.isWearingRainJacket && this.player.hasPackedRainJacket) {
                    this.player.notifySimple(
                        incomingWet === 'STORM'
                            ? tr('⛈️ GEWITTERFRONT NAHT · [3] JACKE!', '⛈️ STORM APPROACHING · [3] JACKET!')
                            : tr('🌧️ REGENFRONT NAHT · [3] JACKE!', '🌧️ RAIN APPROACHING · [3] JACKET!'),
                        '#7cd1ff',
                        3.4
                    );
                }
                this.soundManager.playLeafRustle(0);
            }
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

        // Live scenic resting on a wooden park bench — world keeps breathing while hiker relaxes!
        if (this.restingBench) {
            this.restingBench.restedSeconds += dt;
            this.introDirector?.update(dt, true, false);
            if (this.introDirector?.isPausedForBriefing()) {
                this.syncIntroBriefingModal();
                return;
            }
            this.player.isListeningToMusic = this.soundManager.isTrailChillMusicPlaying();
            this.player.restOnBench(dt, currentWeather);
            this.terrain.update(0, dtScale, this.player.x);
            this.soundManager.updateAmbience(
                dt,
                isNight,
                currentWeather,
                this.atmosphere.getRainIntensity(),
                this.atmosphere.getWindStrength()
            );

            if (!this.restingBench.bonusClaimed && this.restingBench.restedSeconds >= 4.0) {
                this.restingBench.bonusClaimed = true;
                if (this.terrain.claimBenchBonus(this.restingBench.sectorIndex)) {
                    this.player.maxStaminaCap = Math.min(GAME_CONFIG.player.baseStamina, this.player.maxStaminaCap + 2);
                    this.player.addStamina(4);
                    this.player.notifySimple(tr('🌿 ENTSPANNT · +2% MAX-CAP!', '🌿 REFRESHED · +2% MAX CAP!'), '#a3d977', 2.6);
                    this.soundManager.playFlowZoneEnter();
                }
            }

            if (this.targetDistanceKm && this.maxTimeSeconds && this.player.elapsedSeconds >= this.maxTimeSeconds) {
                const currentDist = this.terrain.getOffset() / 1000;
                this.dispose();
                this.soundManager.playNegativeEventSound();
                this.onGameOver?.(this.buildGameOverStats(currentDist, 'TIMEOUT'));
            }
            return;
        }

        this.player.update(
            this.terrain,
            this.canvas.height,
            dtScale,
            currentWeather,
            () => this.soundManager.playNegativeEventSound(),
            (intensity) => this.soundManager.playHeartbeat(intensity),
            () => this.soundManager.playFlowZoneEnter(),
            () => this.soundManager.playFlowZoneEnter()
        );

        const forwardSpeed = this.player.offTrackMeters > 0
            ? this.player.currentSpeed * 0.15
            : this.player.currentSpeed;
        const nearWorldEventBeforeStep = this.introDirector === null && this.terrain.hasInteractiveEventNear(this.player.x, 420, 220);
        const urgentNavActive = this.navigation.isJunctionActive() || this.player.offTrackMeters > 0;
        const suppressObstacleSpawning =
            urgentNavActive ||
            (this.introDirector === null && (this.atmosphere.getIncomingWeather() !== null || nearWorldEventBeforeStep)) ||
            (this.introDirector !== null && this.introDirector.getTargetStep() !== 'OBSTACLE');
        const missedObstacle = this.terrain.update(
            forwardSpeed,
            dtScale,
            this.player.x,
            currentWeather,
            suppressObstacleSpawning,
            urgentNavActive
        );
        if (missedObstacle) {
            this.player.triggerMinorStumble(missedObstacle);
            this.soundManager.playStepSound(1.25);
            this.introDirector?.onObstacleMissed();
        }

        const currentDist = this.terrain.getOffset() / 1000;

        if (this.introDirector) {
            // Keep player safe from stamina/heat failure while learning the controls on the Intro Trail!
            this.player.stamina = Math.max(40, this.player.stamina);
            if (this.player.thermalBalance > 18) this.player.thermalBalance = 18;

            // Keep Intro VP1 & Finish strictly beyond the 2.1km phone map while earlier steps are still running
            // so even a fast RUSH player never hits VP1 prematurely before Step 10!
            const targetStep = this.introDirector.getTargetStep();
            if (targetStep !== 'AID_STATION' && targetStep !== 'FINISH' && targetStep !== 'DONE') {
                const curVp = this.activeVpKmList[0];
                if (curVp !== undefined && curVp - currentDist < 2.45) {
                    const shiftedVp = Math.round((curVp + 2.0) * 10) / 10;
                    const shiftedFin = Math.round((shiftedVp + 2.0) * 10) / 10;
                    this.activeVpKmList = [shiftedVp];
                    this.targetDistanceKm = shiftedFin;
                    this.terrain.configureIntroMilestones(shiftedVp, shiftedFin);
                }
            }

            const distToTargetM = this.introTargetWorldX !== null
                ? this.introTargetWorldX - (this.terrain.getOffset() + this.player.x)
                : undefined;
            this.introDirector.update(dt, false, this.navigation.isJunctionActive(), distToTargetM);
            if (!this.isRunning) return;
            // Immediately mount blurred DOM Briefing modal in the SAME frame (zero 1-frame Canvas flash!)
            if (this.introDirector.isPausedForBriefing()) {
                this.syncIntroBriefingModal();
                return;
            }
        }

        const nowMs = performance.now();
        const nearWorldEvent = this.terrain.hasInteractiveEventNear(this.player.x, 620, 260);

        // Pass canTriggerJunction=false on normal stages so NavigationSystem hands due junctions to EventDirector!
        this.navigation.update(
            forwardSpeed * dtScale,
            currentDist,
            this.targetDistanceKm,
            this.activeVpKmList,
            this.player,
            () => {
                this.player.freezeFlow(5.0);
                this.soundManager.playPhonePing();
            },
            () => {
                this.eventDirector.completeActiveEvent('GPX_JUNCTION', 10.0);
                this.soundManager.playNegativeEventSound();
            },
            () => {
                this.player.freezeFlow(5.0);
                this.soundManager.playPhoneVibration();
            },
            false
        );

        if (this.introDirector === null) {
            if (this.navigation.consumeDeferredJunctionRequest()) {
                this.eventDirector.enqueue('GPX_JUNCTION');
            }

            const worldIsCalm =
                !this.isPaused &&
                this.uiLayer.childElementCount === 0 &&
                this.restingBench === null &&
                !nearWorldEvent &&
                !this.terrain.hasVisiblePromptCard() &&
                this.player.offTrackMeters <= 0 &&
                !this.navigation.isJunctionActive() &&
                this.atmosphere.getIncomingWeather() === null &&
                nowMs >= this.eventCooldownUntilMs;

            const dispatched = this.eventDirector.tick(dt, worldIsCalm);
            if (dispatched === 'WEATHER_FRONT') {
                const started = this.atmosphere.triggerQueuedWetFront(this.pendingQueuedWeather);
                if (!started) {
                    this.eventDirector.completeActiveEvent('WEATHER_FRONT', 2.0);
                }
            } else if (dispatched === 'GPX_JUNCTION') {
                const started = this.navigation.triggerQueuedJunction(
                    currentDist,
                    this.targetDistanceKm,
                    this.activeVpKmList,
                    this.player,
                    () => {
                        this.player.freezeFlow(5.0);
                        this.soundManager.playPhonePing();
                    },
                    () => {
                        this.player.freezeFlow(5.0);
                        this.soundManager.playPhoneVibration();
                    }
                );
                if (!started) {
                    this.eventDirector.completeActiveEvent('GPX_JUNCTION', 2.0);
                }
            }
        }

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

            const quietForSplitToast =
                !this.navigation.isJunctionActive() &&
                this.player.offTrackMeters <= 0 &&
                !this.activeVpKmList.some(vp => Math.abs(vp - currentWholeKm) < 0.5) &&
                !this.terrain.hasInteractiveEventNear(this.player.x, 420, 220);

            if (quietForSplitToast && (!this.targetDistanceKm || currentWholeKm < this.targetDistanceKm)) {
                this.player.showKmSplitPopup(currentWholeKm, splitMins, splitRemSecs);
                this.soundManager.playSpotAvailableCue(0);
            }
        }

        // Stage-exclusive Signature Landmark advance announcement (~450m ahead so player prepares camera [F]!)
        const upcomingSig = this.terrain.consumeSignatureApproachAlert(this.player.x);
        if (upcomingSig) {
            this.eventDirector.recordWorldEvent(10.0);
            this.player.notifySimple(
                tr(
                    `🌟 HIGHLIGHT VORAUS: ${upcomingSig.icon} ${getSignatureLandmarkName(upcomingSig)} · [F] FOTO!`,
                    `🌟 SPECIAL SIGHT AHEAD: ${upcomingSig.icon} ${getSignatureLandmarkName(upcomingSig)} · [F] SNAP!`
                ),
                '#ffd166',
                3.8
            );
            this.soundManager.playChime();
        }

        // Proactive Aid Station (VP) approach announcements (at 1.0 km & 350 m before each VP)
        const nextVpKm = this.activeVpKmList.find(vp => vp > this.hasVisitedVPAtKm);
        if (nextVpKm !== undefined) {
            const distToVpKm = nextVpKm - currentDist;
            const vpNum = this.terrain.getVpNumber(nextVpKm);
            if (!this.introDirector) {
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
            }
            if (currentDist >= nextVpKm) {
                this.hasVisitedVPAtKm = nextVpKm;
                this.openAidStationModal(nextVpKm);
                return;
            }
        }

        // Automatic onboarding popups are retired in real stages because the playable Intro Trail now teaches every mechanic!
        // Players can still press [I] / [?] anytime for on-demand situational tips from CoachSystem.

        // End conditions
        if (this.introDirector && this.targetDistanceKm && currentDist >= this.targetDistanceKm) {
            this.introDirector.onFinishReached();
            return;
        }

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
                    this.introDirector?.onPhotoTaken();
                }
            }
            // Guarantee blurred DOM Intro Briefing modal is already mounted before drawing HUD (eliminates any 1-frame flicker!)
            if (this.introDirector?.isPausedForBriefing()) {
                this.syncIntroBriefingModal();
            }
            const rawIntroBanner = this.introDirector?.getHudBanner();
            const canvasIntroBanner =
                this.uiLayer.childElementCount === 0 && rawIntroBanner && !rawIntroBanner.awaitingSpaceConfirm
                    ? rawIntroBanner
                    : undefined;

            const navStatus = this.getNavStatus();
            const suppressWorldCards =
                this.isPaused ||
                this.uiLayer.childElementCount > 0 ||
                this.restingBench !== null ||
                navStatus.activeJunction ||
                navStatus.offTrackMeters > 0;
            // Foreground obstacle cues render ABOVE trees, bushes, fellow hikers & player — never occluded, never in photos!
            if (!suppressWorldCards) {
                this.terrain.drawForegroundObstacleCues(this.ctx, this.canvas.width, this.canvas.height, this.player.x);
            }
            this.terrain.drawForegroundPrompts(this.ctx, this.canvas.width, this.canvas.height, this.player, suppressWorldCards);
            this.hud.draw(this.ctx, this.player, this.terrain, this.canvas.width, this.canvas.height, {
                targetDistanceKm: this.targetDistanceKm,
                maxTimeSeconds: this.maxTimeSeconds,
                fps: this.currentFps,
                atmosphere: this.atmosphere,
                navStatus,
                benchRestSeconds: this.restingBench?.restedSeconds,
                trailMusicOn: this.soundManager.isTrailChillMusicPlaying(),
                trailTrack: this.soundManager.getCurrentTrailTrackInfo(),
                pureCinemaHud: this.pureCinemaHud,
                isIntroMode: this.introDirector !== null,
                introBanner: canvasIntroBanner,
                hasActiveWorldCard: !suppressWorldCards && this.terrain.hasVisiblePromptCard()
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

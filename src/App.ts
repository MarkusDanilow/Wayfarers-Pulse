import { SoundManager } from './audio/SoundManager';
import { EventGenerator } from './domain/EventGenerator';
import { MAX_UPGRADE_LEVEL, getUpgradeCost } from './domain/upgrades';
import type { GameOverStats, HikingEventConfig, PlayerAppearance, PlayerUpgrades } from './domain/types';
import { Game } from './engine/Game';
import { getLanguage, setLanguage } from './i18n/i18n';
import { SaveRepository } from './persistence/SaveRepository';
import { renderPauseModal } from './ui/modals/PauseModal';
import { renderCharacterCreatorModal } from './ui/views/CharacterCreatorModal';
import { renderMainMenuView } from './ui/views/MainMenuView';
import { renderStageSummaryModal } from './ui/views/StageSummaryModal';
import { renderWelcomeView } from './ui/views/WelcomeView';
import { WorldMapRenderer } from './ui/views/WorldMapRenderer';

/**
 * Slim root application controller owning dependency injection (SaveRepository, shared SoundManager),
 * view routing (Welcome -> Character Creator -> World Map -> In-Game -> Summary), and global ESC pause.
 */
export class App {
    private readonly saveRepo: SaveRepository;
    private readonly soundManager: SoundManager;
    private readonly uiLayer: HTMLElement;
    private readonly worldMap: WorldMapRenderer;

    private game: Game | null = null;
    private activeViewCleanup?: () => void;

    private playerLevel = 1;
    private selectedMapLevel = 1;
    private trailPoints = 0;
    private stageStars: Record<number, number> = {};
    private bestStageTimes: Record<number, number> = {};
    private hasCreatedCharacter = false;
    private appearance: PlayerAppearance;
    private upgrades: PlayerUpgrades;

    constructor(saveRepo = new SaveRepository()) {
        this.saveRepo = saveRepo;
        this.soundManager = new SoundManager(this.saveRepo);
        this.uiLayer = document.getElementById('ui-layer')!;
        const mapCanvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
        this.worldMap = new WorldMapRenderer(mapCanvas);

        const loaded = this.saveRepo.loadProgress();
        this.playerLevel = loaded.playerLevel;
        this.selectedMapLevel = loaded.playerLevel;
        this.trailPoints = loaded.trailPoints;
        this.stageStars = loaded.stageStars;
        this.bestStageTimes = loaded.bestStageTimes;
        this.hasCreatedCharacter = loaded.hasCreatedCharacter;
        this.appearance = loaded.appearance;
        this.upgrades = loaded.upgrades;

        this.setupGlobalListeners();
        this.showMainMenu();
    }

    private persistProgress(): void {
        this.saveRepo.saveProgress({
            playerLevel: this.playerLevel,
            trailPoints: this.trailPoints,
            stageStars: this.stageStars,
            bestStageTimes: this.bestStageTimes,
            hasCreatedCharacter: this.hasCreatedCharacter,
            appearance: this.appearance,
            upgrades: this.upgrades
        });
    }

    private disposeActiveView(): void {
        this.activeViewCleanup?.();
        this.activeViewCleanup = undefined;
    }

    private disposeActiveGame(): void {
        if (this.game) {
            this.game.dispose();
            this.game = null;
        }
    }

    public showMainMenu(): void {
        this.disposeActiveGame();
        this.disposeActiveView();

        this.worldMap.computeNodesForPlayerLevel(this.playerLevel);
        this.worldMap.setRenderState(this.selectedMapLevel, this.appearance);
        this.worldMap.start();
        this.soundManager.startMenuMusic();

        if (!this.hasCreatedCharacter) {
            this.showWelcomeScreen();
        } else {
            this.renderMapMenu();
        }
    }

    private showWelcomeScreen(): void {
        this.disposeActiveView();
        this.activeViewCleanup = renderWelcomeView(this.uiLayer, this.appearance, {
            onLanguageChange: () => this.showWelcomeScreen(),
            onStartCreator: () => {
                this.soundManager.initAudio();
                this.soundManager.playChime();
                this.soundManager.startMenuMusic();
                this.openCharacterCreator(true);
            }
        });
    }

    private renderMapMenu(): void {
        this.disposeActiveView();
        this.worldMap.setRenderState(this.selectedMapLevel, this.appearance);

        this.activeViewCleanup = renderMainMenuView(
            this.uiLayer,
            {
                playerLevel: this.playerLevel,
                selectedMapLevel: this.selectedMapLevel,
                trailPoints: this.trailPoints,
                stageStars: this.stageStars,
                appearance: this.appearance,
                upgrades: this.upgrades,
                musicMuted: this.soundManager.getIsMusicMuted(),
                mapNodes: this.worldMap.getNodes()
            },
            {
                onSelectStage: (lvl) => {
                    this.selectedMapLevel = lvl;
                    this.renderMapMenu();
                },
                onBuyUpgrade: (key) => this.handleBuyUpgrade(key),
                onToggleMusic: () => {
                    this.soundManager.initAudio();
                    const nowMuted = this.soundManager.toggleMusicMute();
                    if (!nowMuted) this.soundManager.startMenuMusic();
                    this.renderMapMenu();
                },
                onToggleLanguage: () => {
                    setLanguage(getLanguage() === 'de' ? 'en' : 'de');
                    this.renderMapMenu();
                },
                onOpenCreator: () => this.openCharacterCreator(false),
                onStartEvent: (eventConfig) => this.startEvent(eventConfig),
                onStartFreeWalk: () => this.startFreeWalk()
            }
        );
    }

    private handleBuyUpgrade(key: keyof PlayerUpgrades): void {
        const currentLvl = this.upgrades[key];
        if (currentLvl >= MAX_UPGRADE_LEVEL) return;
        const cost = getUpgradeCost(currentLvl);
        if (this.trailPoints < cost) return;

        this.trailPoints -= cost;
        this.upgrades[key] = currentLvl + 1;
        this.soundManager.playKarmaBoostSound();
        this.persistProgress();
        this.renderMapMenu();
    }

    private openCharacterCreator(isFirstTimeOnboarding: boolean): void {
        this.disposeActiveView();
        const backupAppearance: PlayerAppearance = { ...this.appearance };
        this.activeViewCleanup = renderCharacterCreatorModal(
            this.uiLayer,
            { ...this.appearance },
            isFirstTimeOnboarding,
            {
                onChange: (updated) => {
                    this.appearance = { ...updated };
                    this.worldMap.setRenderState(this.selectedMapLevel, this.appearance);
                    this.persistProgress();
                },
                onSave: (saved) => {
                    this.appearance = { ...saved };
                    this.hasCreatedCharacter = true;
                    this.saveRepo.markCharacterCreated();
                    this.soundManager.playKarmaBoostSound();
                    this.persistProgress();
                    this.renderMapMenu();
                },
                onCancel: () => {
                    this.appearance = backupAppearance;
                    this.worldMap.setRenderState(this.selectedMapLevel, this.appearance);
                    this.persistProgress();
                    this.renderMapMenu();
                }
            }
        );
    }

    private launchGameSession(level: number, eventConfig: HikingEventConfig | null): void {
        this.disposeActiveView();
        this.worldMap.stop();
        this.soundManager.stopMenuMusic();
        this.soundManager.playStartMarchMelody();
        this.uiLayer.innerHTML = '';

        this.disposeActiveGame();

        this.game = new Game({
            canvasId: 'gameCanvas',
            uiLayer: this.uiLayer,
            playerLevel: level,
            soundManager: this.soundManager,
            saveRepo: this.saveRepo
        });
        this.game.setDemoMode(false);
        if (eventConfig) {
            this.game.setEventGoal(eventConfig.distanceKm, eventConfig.maxTimeSeconds);
        }

        this.game.onGameOver = (stats) => {
            this.handleGameOver(eventConfig, stats);
        };

        this.game.start();
    }

    private startEvent(eventConfig: HikingEventConfig): void {
        this.launchGameSession(eventConfig.level, eventConfig);
    }

    private startFreeWalk(): void {
        this.launchGameSession(this.playerLevel, null);
    }

    private handleGameOver(eventConfig: HikingEventConfig | null, stats: GameOverStats): void {
        const prevStars = eventConfig ? (this.stageStars[eventConfig.level] || 0) : 0;
        const prevBest = eventConfig ? this.bestStageTimes[eventConfig.level] : undefined;

        const rewards = EventGenerator.calculateStageRewards(
            eventConfig,
            stats,
            prevStars,
            prevBest,
            this.playerLevel
        );

        if (stats.reason === 'FINISHED' && eventConfig) {
            if (rewards.isNewBestTime) {
                this.bestStageTimes[eventConfig.level] = Math.round(stats.elapsedSeconds);
            }
            this.stageStars[eventConfig.level] = Math.max(prevStars, rewards.earnedStars);
            if (rewards.shouldUnlockNextStage) {
                this.playerLevel = Math.min(100, this.playerLevel + 1);
                this.selectedMapLevel = this.playerLevel;
            }
        }

        this.trailPoints += rewards.totalEarnedTp;
        this.persistProgress();

        const nextEvent = (stats.reason === 'FINISHED' && eventConfig && eventConfig.level < 100)
            ? EventGenerator.getEventForLevel(eventConfig.level + 1)
            : null;

        this.disposeActiveView();
        this.activeViewCleanup = renderStageSummaryModal(
            this.uiLayer,
            {
                eventConfig,
                stats,
                rewards,
                newTrailPointsTotal: this.trailPoints,
                nextEvent
            },
            {
                onNextStage: (next) => this.startEvent(next),
                onBackToMenu: () => this.showMainMenu()
            }
        );
    }

    private setupGlobalListeners(): void {
        const startMusicOnce = () => {
            if (this.worldMap.isRunning()) {
                this.soundManager.initAudio();
                this.soundManager.startMenuMusic();
            }
        };
        window.addEventListener('pointerdown', startMusicOnce, { once: true });
        window.addEventListener('click', startMusicOnce, { once: true });
        window.addEventListener('keydown', startMusicOnce, { once: true });

        window.addEventListener('resize', () => {
            this.worldMap.resizeIfActive();
        });

        window.addEventListener('keydown', (e) => {
            if (e.key !== 'Escape' || !this.game || this.game.getIsPaused()) return;
            if (this.uiLayer.innerHTML.trim() !== '') return;

            e.preventDefault();
            this.game.pause();
            const snapshot = this.game.getPauseSnapshot();

            this.disposeActiveView();
            this.activeViewCleanup = renderPauseModal(this.uiLayer, snapshot, {
                onResume: () => {
                    this.disposeActiveView();
                    this.uiLayer.innerHTML = '';
                    this.game?.resume();
                },
                onAbortToMap: () => {
                    this.disposeActiveView();
                    this.trailPoints += snapshot.earnedNowTp;
                    this.persistProgress();
                    this.showMainMenu();
                }
            });
        });
    }
}

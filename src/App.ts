import { SoundManager } from './audio/SoundManager';
import { EventGenerator } from './domain/EventGenerator';
import {
    getFieldGuideMotifById,
    getFieldGuideMotifName,
    type FieldGuideProgress
} from './domain/fieldGuide';
import type {
    BackpackId,
    GadgetId,
    JacketId,
    OwnedGearInventory,
    PackLoadout,
    ShoeId
} from './domain/gearCatalog';
import { buildStageForecast } from './domain/stageForecast';
import {
    getBondTierLabel,
    getCompanionById,
    recordCompanionInteraction,
    type TrailFamilyProgress
} from './domain/trailFamily';
import { MAX_UPGRADE_LEVEL, getUpgradeCost } from './domain/upgrades';
import type { GameOverStats, HikingEventConfig, PlayerAppearance, PlayerUpgrades } from './domain/types';
import { Game } from './engine/Game';
import { getLanguage, setLanguage, tr } from './i18n/i18n';
import { PhotoGalleryRepository, createPhotoRecordId } from './persistence/PhotoGalleryRepository';
import { SaveRepository } from './persistence/SaveRepository';
import { renderIntroCompleteModal, renderIntroWelcomeModal } from './ui/modals/IntroFlowModals';
import { renderPauseModal } from './ui/modals/PauseModal';
import { renderCharacterCreatorModal } from './ui/views/CharacterCreatorModal';
import { renderMainMenuView } from './ui/views/MainMenuView';
import { renderPackEditorModal, type GearPurchaseCategory } from './ui/views/PackEditorModal';
import { renderPhotoGalleryModal, type JournalTab } from './ui/views/PhotoGalleryModal';
import { renderStageSummaryModal } from './ui/views/StageSummaryModal';
import { renderWelcomeView } from './ui/views/WelcomeView';
import { WorldMapRenderer } from './ui/views/WorldMapRenderer';

/**
 * Slim root application controller owning dependency injection (SaveRepository, shared SoundManager),
 * view routing (Welcome -> Character Creator -> World Map -> In-Game -> Summary), and global ESC pause.
 */
export class App {
    private readonly saveRepo: SaveRepository;
    private readonly photoGallery: PhotoGalleryRepository;
    private readonly soundManager: SoundManager;
    private readonly uiLayer: HTMLElement;
    private readonly worldMap: WorldMapRenderer;

    private game: Game | null = null;
    private activeViewCleanup?: () => void;

    private playerLevel = 1;
    private selectedMapLevel = 1;
    private trailPoints = 0;
    private totalGalleryPhotos = 0;
    private stageStars: Record<number, number> = {};
    private bestStageTimes: Record<number, number> = {};
    private hasCreatedCharacter = false;
    private hasCompletedIntro = false;
    private appearance: PlayerAppearance;
    private upgrades: PlayerUpgrades;
    private ownedGear: OwnedGearInventory;
    private defaultLoadout: PackLoadout;
    private fieldGuide: FieldGuideProgress;
    private trailFamily: TrailFamilyProgress;

    constructor(saveRepo = new SaveRepository(), photoGallery = new PhotoGalleryRepository()) {
        this.saveRepo = saveRepo;
        this.photoGallery = photoGallery;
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
        this.hasCompletedIntro = this.saveRepo.hasCompletedIntro();
        this.appearance = loaded.appearance;
        this.upgrades = loaded.upgrades;
        this.ownedGear = loaded.ownedGear;
        this.defaultLoadout = loaded.defaultLoadout;
        this.fieldGuide = loaded.fieldGuide;
        this.trailFamily = loaded.trailFamily;

        this.setupGlobalListeners();
        this.showMainMenu();
        void this.refreshGalleryCount();
    }

    private async refreshGalleryCount(): Promise<void> {
        const count = await this.photoGallery.getPhotoCount();
        const changed = count !== this.totalGalleryPhotos;
        this.totalGalleryPhotos = count;
        if (changed && !this.game && this.worldMap.isRunning() && this.hasCreatedCharacter && document.getElementById('btn-open-gallery')) {
            this.renderMapMenu();
        }
    }

    private persistProgress(): void {
        this.saveRepo.saveProgress({
            playerLevel: this.playerLevel,
            trailPoints: this.trailPoints,
            stageStars: this.stageStars,
            bestStageTimes: this.bestStageTimes,
            hasCreatedCharacter: this.hasCreatedCharacter,
            appearance: this.appearance,
            upgrades: this.upgrades,
            ownedGear: this.ownedGear,
            defaultLoadout: this.defaultLoadout,
            fieldGuide: this.fieldGuide,
            trailFamily: this.trailFamily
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
                defaultLoadout: this.defaultLoadout,
                fieldGuide: this.fieldGuide,
                trailFamily: this.trailFamily,
                musicMuted: this.soundManager.getIsMusicMuted(),
                galleryPhotoCount: this.totalGalleryPhotos,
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
                onOpenGallery: (tab = 'GALLERY') => { void this.openPhotoGallery('ALL', tab); },
                onOpenDefaultPackEditor: () => this.openPackEditor('DEFAULT_SETUP', EventGenerator.getEventForLevel(this.selectedMapLevel)),
                onOpenCreator: () => this.openCharacterCreator(false),
                onOpenTourPackEditor: (eventConfig) => this.openPackEditor('TOUR', eventConfig),
                onQuickStartEvent: (eventConfig) => this.startEvent(eventConfig, this.defaultLoadout),
                onStartFreeWalk: () => this.startFreeWalk(this.defaultLoadout),
                onStartIntro: () => this.startIntroTutorial()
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
                    if (isFirstTimeOnboarding && !this.hasCompletedIntro) {
                        this.startIntroTutorial();
                    } else {
                        this.renderMapMenu();
                    }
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

    private handleBuyGear(category: GearPurchaseCategory, id: string, costTp: number): boolean {
        if (this.trailPoints < costTp) return false;
        if (category === 'shoe') {
            if (this.ownedGear.shoes.includes(id as ShoeId)) return false;
            this.ownedGear.shoes.push(id as ShoeId);
        } else if (category === 'jacket') {
            if (this.ownedGear.jackets.includes(id as JacketId)) return false;
            this.ownedGear.jackets.push(id as JacketId);
        } else if (category === 'backpack') {
            if (this.ownedGear.backpacks.includes(id as BackpackId)) return false;
            this.ownedGear.backpacks.push(id as BackpackId);
        } else if (category === 'gadget') {
            if (this.ownedGear.gadgets.includes(id as GadgetId)) return false;
            this.ownedGear.gadgets.push(id as GadgetId);
        } else {
            return false;
        }
        this.trailPoints -= costTp;
        this.soundManager.playKarmaBoostSound();
        this.persistProgress();
        return true;
    }

    private openPackEditor(mode: 'TOUR' | 'DEFAULT_SETUP', eventConfig: HikingEventConfig | null): void {
        this.disposeActiveView();
        const level = eventConfig ? eventConfig.level : this.playerLevel;
        const forecast = buildStageForecast(level, eventConfig);

        this.activeViewCleanup = renderPackEditorModal(
            this.uiLayer,
            {
                mode,
                eventConfig,
                forecast,
                initialLoadout: this.defaultLoadout,
                defaultLoadout: this.defaultLoadout,
                ownedGear: this.ownedGear,
                trailPoints: this.trailPoints,
                fieldGuide: this.fieldGuide,
                packUpgradeLevel: this.upgrades.packLevel
            },
            {
                onBuyGear: (cat, id, cost) => this.handleBuyGear(cat, id, cost),
                onSaveDefaultLoadout: (saved) => {
                    this.defaultLoadout = { ...saved, gadgets: [...saved.gadgets] };
                    this.soundManager.playKarmaBoostSound();
                    this.persistProgress();
                },
                onStartHike: (packed) => {
                    if (eventConfig) this.startEvent(eventConfig, packed);
                    else this.startFreeWalk(packed);
                },
                onCancel: () => {
                    if (!this.worldMap.isRunning()) this.showMainMenu();
                    else this.renderMapMenu();
                }
            }
        );
    }

    private async openPhotoGallery(
        initialStageFilter: number | 'ALL' = 'ALL',
        initialTab: JournalTab = 'GALLERY'
    ): Promise<void> {
        this.disposeActiveView();
        const photos = await this.photoGallery.getAllPhotos();
        this.totalGalleryPhotos = photos.length;

        this.activeViewCleanup = renderPhotoGalleryModal(
            this.uiLayer,
            photos,
            initialStageFilter,
            {
                onDeletePhoto: async (id) => {
                    await this.photoGallery.deletePhoto(id);
                    this.totalGalleryPhotos = Math.max(0, this.totalGalleryPhotos - 1);
                },
                onClose: () => {
                    if (!this.worldMap.isRunning()) {
                        this.showMainMenu();
                    } else {
                        this.renderMapMenu();
                    }
                }
            },
            this.fieldGuide,
            initialTab,
            this.trailFamily
        );
    }

    private launchGameSession(level: number, eventConfig: HikingEventConfig | null, loadout: PackLoadout): void {
        this.disposeActiveView();
        this.worldMap.stop();
        this.soundManager.stopMenuMusic();
        this.soundManager.playStartMarchMelody();
        this.uiLayer.innerHTML = '';

        this.disposeActiveGame();
        const forecast = buildStageForecast(level, eventConfig);

        this.game = new Game({
            canvasId: 'gameCanvas',
            uiLayer: this.uiLayer,
            playerLevel: level,
            soundManager: this.soundManager,
            saveRepo: this.saveRepo,
            loadout,
            forecast,
            trailFamily: this.trailFamily
        });
        this.game.setDemoMode(false);
        if (eventConfig) {
            this.game.setEventGoal(eventConfig.distanceKm, eventConfig.maxTimeSeconds);
        }

        const stageLevel = eventConfig ? eventConfig.level : 0;
        const stageTitle = eventConfig ? eventConfig.title : tr('Freies Training', 'Free Training');
        const biomeIcon = EventGenerator.getBiomeInfoForLevel(eventConfig ? eventConfig.level : level).icon;

        this.game.onPhotoCaptured = (photo) => {
            if (!photo.dataUrl) return;
            const photoId = createPhotoRecordId();
            const capturedAt = photo.capturedAt ?? Date.now();

            void this.photoGallery.savePhoto({
                id: photoId,
                stageLevel,
                stageTitle,
                biomeIcon,
                label: photo.label,
                bonusTp: photo.bonusTp,
                motifId: photo.motifId,
                distanceKm: photo.distanceKm ?? 0,
                capturedAt,
                dataUrl: photo.dataUrl
            }).then(() => {
                this.totalGalleryPhotos++;
            });

            if (photo.motifId) {
                const motif = getFieldGuideMotifById(photo.motifId);
                if (motif && !this.fieldGuide[motif.id]) {
                    this.fieldGuide[motif.id] = {
                        discoveredAt: capturedAt,
                        stageLevel,
                        photoId
                    };
                    this.persistProgress();
                    this.game?.notifyFieldGuideUnlock(getFieldGuideMotifName(motif), motif.firstDiscoveryBonusTp);
                }
            }
        };

        this.game.onCompanionInteracted = (evt) => {
            const res = recordCompanionInteraction(
                this.trailFamily,
                evt.companionId,
                stageLevel > 0 ? stageLevel : this.playerLevel,
                evt.xpGain,
                evt.wasHelp
            );
            this.trailFamily = res.updated;
            this.persistProgress();
            if (res.newTier > res.oldTier) {
                const def = getCompanionById(evt.companionId);
                this.game?.notifyCompanionBondUp(def.name, def.icon, getBondTierLabel(res.newTier));
            }
        };

        this.game.onGameOver = (stats) => {
            this.handleGameOver(eventConfig, stats);
        };

        this.game.start();
    }

    private startEvent(eventConfig: HikingEventConfig, loadout = this.defaultLoadout): void {
        this.launchGameSession(eventConfig.level, eventConfig, loadout);
    }

    private startFreeWalk(loadout = this.defaultLoadout): void {
        this.launchGameSession(this.playerLevel, null, loadout);
    }

    public startIntroTutorial(): void {
        this.disposeActiveView();
        this.worldMap.stop();
        this.soundManager.stopMenuMusic();
        this.soundManager.playStartMarchMelody();
        this.uiLayer.innerHTML = '';

        this.disposeActiveGame();
        const introLoadout: PackLoadout = {
            ...this.defaultLoadout,
            waterCount: Math.max(2, this.defaultLoadout.waterCount),
            snackCount: Math.max(2, this.defaultLoadout.snackCount),
            plasterCount: Math.max(1, this.defaultLoadout.plasterCount),
            packRainJacket: true,
            gadgets: [...this.defaultLoadout.gadgets]
        };

        this.game = new Game({
            canvasId: 'gameCanvas',
            uiLayer: this.uiLayer,
            playerLevel: 1,
            soundManager: this.soundManager,
            saveRepo: this.saveRepo,
            loadout: introLoadout,
            trailFamily: this.trailFamily,
            introMode: true
        });
        this.game.setDemoMode(false);
        this.game.onPhotoCaptured = (photo) => {
            if (!photo.dataUrl) return;
            void this.photoGallery.savePhoto({
                id: createPhotoRecordId(),
                stageLevel: 0,
                stageTitle: tr('Intro-Tour', 'Intro Trail'),
                biomeIcon: '🎓',
                label: photo.label,
                bonusTp: photo.bonusTp,
                motifId: photo.motifId,
                distanceKm: photo.distanceKm ?? 0,
                capturedAt: photo.capturedAt ?? Date.now(),
                dataUrl: photo.dataUrl
            }).then(() => {
                this.totalGalleryPhotos++;
            });
        };
        this.game.onIntroCompleted = () => {
            const bonusTp = !this.hasCompletedIntro ? 50 : 0;
            if (bonusTp > 0) {
                this.trailPoints += bonusTp;
            }
            this.hasCompletedIntro = true;
            this.saveRepo.markIntroCompleted();
            this.persistProgress();
            this.game?.pause();
            this.disposeActiveView();
            this.activeViewCleanup = renderIntroCompleteModal(this.uiLayer, bonusTp, () => {
                this.disposeActiveView();
                this.uiLayer.innerHTML = '';
                this.showMainMenu();
            });
        };
        this.game.start();
        this.game.pause();
        this.activeViewCleanup = renderIntroWelcomeModal(this.uiLayer, {
            onStart: () => {
                this.disposeActiveView();
                this.uiLayer.innerHTML = '';
                this.game?.resume();
            },
            onSkipToMap: () => {
                this.disposeActiveView();
                this.hasCompletedIntro = true;
                this.saveRepo.markIntroCompleted();
                this.persistProgress();
                this.showMainMenu();
            }
        });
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
                onNextStage: (next) => {
                    this.worldMap.computeNodesForPlayerLevel(this.playerLevel);
                    this.worldMap.setRenderState(next.level, this.appearance);
                    this.worldMap.start();
                    this.soundManager.startMenuMusic();
                    this.openPackEditor('TOUR', next);
                },
                onBackToMenu: () => this.showMainMenu(),
                onOpenGallery: () => {
                    this.worldMap.computeNodesForPlayerLevel(this.playerLevel);
                    this.worldMap.setRenderState(this.selectedMapLevel, this.appearance);
                    this.worldMap.start();
                    this.soundManager.startMenuMusic();
                    void this.openPhotoGallery(eventConfig ? eventConfig.level : 0, 'GALLERY');
                }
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
            if (e.repeat) return;
            if (e.key !== 'Escape' || !this.game || this.game.isInputBlocked()) return;
            if (this.uiLayer.innerHTML.trim() !== '') return;

            if (this.game.isRestingOnBench()) {
                e.preventDefault();
                this.game.standUpFromBench();
                return;
            }

            e.preventDefault();
            this.game.pause();
            const isIntro = this.game.isIntroMode();
            const snapshot = this.game.getPauseSnapshot();

            this.disposeActiveView();
            this.activeViewCleanup = renderPauseModal(this.uiLayer, snapshot, {
                isIntroMode: isIntro,
                onResume: () => {
                    this.disposeActiveView();
                    this.uiLayer.innerHTML = '';
                    this.game?.resume();
                },
                onAbortToMap: () => {
                    this.disposeActiveView();
                    if (isIntro) {
                        this.hasCompletedIntro = true;
                        this.saveRepo.markIntroCompleted();
                    } else {
                        this.trailPoints += snapshot.earnedNowTp;
                    }
                    this.persistProgress();
                    this.showMainMenu();
                }
            });
        });
    }
}

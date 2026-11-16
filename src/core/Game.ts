import { Terrain } from '../entities/Terrain';
import { Player, type CapturedPhoto } from '../entities/Player';
import { Atmosphere } from '../entities/Atmosphere';
import { HUD } from '../ui/HUD';
import { GAME_CONFIG, getLandscapeThemeForLevel, PIXEL_UI_FONT } from '../config';
import { SoundManager } from './SoundManager';
import { tr } from '../i18n/i18n';

export interface GameOverStats {
    distanceKm: number;
    elapsedSeconds: number;
    elevationHm: number;
    karmaCount: number;
    karmaTp: number;
    discoveryCount: number;
    discoveryTp: number;
    wildlifeCount: number;
    maxHeartRate: number;
    photoCount: number;
    photoTp: number;
    capturedPhotos: CapturedPhoto[];
    navSuccessCount: number;
    offTrackCount: number;
    reason: 'EXHAUSTED' | 'TIMEOUT' | 'FINISHED';
}

const STORAGE_KEY_SEEN_TIPS = 'wanderer_seen_coach_tips_v2';

export interface CoachTip {
    id: string;
    icon: string;
    title: string;
    bullet1: string;
    bullet2: string;
    actionRule: string;
    borderCol: string;
}

export class Game {
    private canvas: HTMLCanvasElement;
    private ctx: CanvasRenderingContext2D;
    private terrain: Terrain;
    private player: Player;
    private atmosphere: Atmosphere;
    private hud: HUD;
    private soundManager: SoundManager;

    private isRunning = false;
    private isPaused = false;
    private isDemoMode = false;
    private targetDistanceKm?: number;
    private maxTimeSeconds?: number;

    private lastFrameTime = 0;
    private currentFps = 60;
    private fpsFrames = 0;
    private fpsTimer = 0;

    private stepAccumulator = 0;

    private activeVpKmList: number[] = [];
    private hasVisitedVPAtKm = -1;
    private nextForkKm = 6;
    private hasVisitedForkAtKm = -1;

    private lastRecordedKm = 0;
    private lastKmElapsedSeconds = 0;
    private seenCoachTips = new Set<string>();
    private isCoachPopupOpen = false;
    private coachOpenedTimestamp = 0;

    // Smartphone-Navi ([N]) & Foto-Modus ([F])
    private stageLevel = 1;
    private nextNavCheckKm = 3.2;
    private navJunctionActive = false;
    private navJunctionMetersLeft = 0;
    private navTrueDirection: 'LEFT' | 'RIGHT' = 'LEFT';
    private pendingPhotoCapture = false;

    public onGameOver?: (stats: GameOverStats) => void;

    constructor(canvasId: string, playerLevel = 1) {
        this.stageLevel = playerLevel;
        this.canvas = document.getElementById(canvasId) as HTMLCanvasElement;
        this.ctx = this.canvas.getContext('2d')!;

        this.terrain = new Terrain(playerLevel);
        this.player = new Player();
        this.player.setPlayerLevel(playerLevel);
        this.setupCanvas();

        this.atmosphere = new Atmosphere(this.canvas.width, this.canvas.height);
        this.hud = new HUD();
        this.soundManager = new SoundManager();

        this.loadSeenTips();
        window.addEventListener('resize', () => this.setupCanvas());
        this.setupControls();
    }

    private loadSeenTips() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY_SEEN_TIPS);
            if (raw) {
                const arr: string[] = JSON.parse(raw);
                arr.forEach(id => this.seenCoachTips.add(id));
            }
        } catch (e) { }
    }

    private markTipAsSeen(id: string) {
        this.seenCoachTips.add(id);
        try {
            localStorage.setItem(STORAGE_KEY_SEEN_TIPS, JSON.stringify(Array.from(this.seenCoachTips)));
        } catch (e) { }
    }

    private resetAllCoachTips() {
        this.seenCoachTips.clear();
        try {
            localStorage.removeItem(STORAGE_KEY_SEEN_TIPS);
        } catch (e) { }
    }

    /**
     * ULTRA-MINIMALISTISCHES, KONTRASTSTARKES WANDER-COACH POPUP:
     * - Große 22px - 32px System-Schrift auf tiefschwarzem Grund (#090d0b)
     * - Maximal 2 kurze Stichpunkte + 1 gelbe Aktions-Regel (in 2 Sekunden lesbar!)
     */
    private triggerCoachPopup(tip: CoachTip, forceShow = false) {
        if (!forceShow && this.seenCoachTips.has(tip.id)) return;

        const uiLayer = document.getElementById('ui-layer')!;
        if (!forceShow && uiLayer.innerHTML.trim() !== '') return;

        this.markTipAsSeen(tip.id);
        this.pause();
        this.soundManager.playChime();
        this.isCoachPopupOpen = true;
        this.coachOpenedTimestamp = performance.now();

        uiLayer.innerHTML = `
            <div class="menu-backdrop" style="z-index: 40; background: rgba(0, 0, 0, 0.78);">
                <div class="pixel-panel" style="
                    background: #090d0b;
                    border: 4px solid ${tip.borderCol};
                    max-width: 680px;
                    width: 94%;
                    padding: 30px 34px;
                    text-align: left;
                    font-family: ${PIXEL_UI_FONT};
                ">
                    <!-- KOPFZEILE: Großes Icon + Pixel-Titel -->
                    <div style="display: flex; align-items: center; gap: 20px; margin-bottom: 22px;">
                        <div class="pixel-panel" style="
                            font-size: 44px;
                            background: #141c18;
                            border: 3px solid ${tip.borderCol};
                            width: 76px;
                            height: 76px;
                            display: flex;
                            align-items: center;
                            justify-content: center;
                            flex-shrink: 0;
                        ">${tip.icon}</div>
                        <div>
                            <div style="font-size: 16px; font-weight: 700; color: ${tip.borderCol}; letter-spacing: 1.5px; text-transform: uppercase;">
                                🧭 ${tr('WANDER-COACH', 'TRAIL COACH')}
                            </div>
                            <div style="font-size: 30px; font-weight: 700; color: #ffffff; line-height: 1.15; margin-top: 4px;">
                                ${tip.title}
                            </div>
                        </div>
                    </div>

                    <!-- 2 KURZE, KONTRASTSTARKE KERN-FAKTEN -->
                    <div class="pixel-panel" style="
                        background: #121a16;
                        border: 2px solid rgba(255,255,255,0.2);
                        padding: 18px 22px;
                        margin-bottom: 18px;
                        display: flex;
                        flex-direction: column;
                        gap: 12px;
                    ">
                        <div style="font-size: 21px; font-weight: 600; color: #ffffff; line-height: 1.35;">
                            • ${tip.bullet1}
                        </div>
                        <div style="font-size: 21px; font-weight: 600; color: #a3d977; line-height: 1.35;">
                            • ${tip.bullet2}
                        </div>
                    </div>

                    <!-- 1 LEUCHTENDE FAUSTREGEL -->
                    <div class="pixel-panel" style="
                        background: rgba(255, 209, 102, 0.14);
                        border: 3px solid #ffd166;
                        padding: 16px 20px;
                        margin-bottom: 22px;
                        font-size: 22px;
                        font-weight: 700;
                        color: #ffd166;
                        text-align: center;
                        line-height: 1.3;
                    ">
                        👉 ${tip.actionRule}
                    </div>

                    <!-- RIESIGER WEITER-BUTTON -->
                    <button id="btn-close-coach" class="pixel-btn" style="
                        width: 100%;
                        padding: 16px;
                        border: 3px solid #fff3b0;
                        background: linear-gradient(180deg, #f4b942 0%, #c47335 100%);
                        color: #090d0b;
                        font-size: 22px;
                        font-weight: 700;
                        cursor: pointer;
                    ">
                        👍 ${tr('VERSTANDEN – WEITER [LEERTASTE]', 'GOT IT – CONTINUE [SPACE]')}
                    </button>

                    ${forceShow ? `
                        <button id="btn-reset-coach" class="pixel-btn" style="
                            margin-top: 14px;
                            width: 100%;
                            padding: 12px;
                            border: 2px solid #4a6b53;
                            background: #121a16;
                            color: #a3d977;
                            font-size: 16px;
                            font-weight: 700;
                            cursor: pointer;
                        ">
                            🔄 ${tr('Alle Coach-Tipps noch einmal von vorn aktivieren', 'Re-enable all coach tips from the start')}
                        </button>
                    ` : ''}
                </div>
            </div>
        `;

        document.getElementById('btn-close-coach')?.addEventListener('click', () => {
            this.closeCoachPopup();
        });

        document.getElementById('btn-reset-coach')?.addEventListener('click', () => {
            this.resetAllCoachTips();
            this.closeCoachPopup();
        });
    }

    private closeCoachPopup() {
        if (!this.isCoachPopupOpen) return;
        this.isCoachPopupOpen = false;
        const uiLayer = document.getElementById('ui-layer')!;
        uiLayer.innerHTML = '';
        this.resume();
    }

    private setupCanvas() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
        const targetPlayerX = Math.floor(this.canvas.width * 0.33);
        GAME_CONFIG.player.startX = targetPlayerX;
        if (this.player) {
            this.player.x = targetPlayerX;
        }
    }

    private setupControls() {
        window.addEventListener('wheel', (e) => {
            if (this.isDemoMode || this.isPaused || !this.isRunning) return;
            const effortStep = 0.1;
            if (e.deltaY < 0) {
                this.player.targetEffort = Math.min(2.0, this.player.targetEffort + effortStep);
            } else {
                this.player.targetEffort = Math.max(0.3, this.player.targetEffort - effortStep);
            }
        });

        window.addEventListener('keydown', (e) => {
            if (this.isDemoMode || !this.isRunning) return;

            if (this.isCoachPopupOpen) {
                if (e.code === 'Space' || e.key === 'Enter') {
                    e.preventDefault();
                    if (performance.now() - this.coachOpenedTimestamp > 300) {
                        this.closeCoachPopup();
                    }
                }
                return;
            }

            if (this.isPaused) return;

            if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
                e.preventDefault();
                this.player.targetEffort = Math.min(2.0, this.player.targetEffort + 0.1);
            } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
                e.preventDefault();
                this.player.targetEffort = Math.max(0.3, this.player.targetEffort - 0.1);
            } else if (e.key === '1') {
                if (this.player.useWater()) this.soundManager.playDrinkSound();
            } else if (e.key === '2') {
                if (this.player.useSnack()) this.soundManager.playEatSound();
            } else if (e.key === '3' || e.key === 'r' || e.key === 'R') {
                const nowOn = this.player.toggleRainJacket();
                this.soundManager.playJacketZip(nowOn);
            } else if (e.key === '4') {
                if (this.player.usePlaster()) this.soundManager.playPlasterSound();
            } else if (e.key === 'n' || e.key === 'N') {
                e.preventDefault();
                this.handlePhoneNavigationPress();
            } else if (e.key === 'f' || e.key === 'F') {
                e.preventDefault();
                this.requestTrailPhoto();
            } else if (e.key === 'h' || e.key === 'H') {
                this.showCurrentSituationHelp();
            } else if (e.code === 'Space') {
                e.preventDefault();
                const hit = this.terrain.tryInteractAtPlayer(this.player.x, this.player);
                if (hit === 'NPC_HELPED') {
                    this.soundManager.playKarmaBoostSound();
                } else if (hit === 'NPC_NO_ITEM') {
                    this.soundManager.playNegativeEventSound();
                } else if (hit === 'SPRING_FOUNTAIN') {
                    this.player.waterCharges = Math.min(this.player.maxWaterCharges, this.player.waterCharges + 1);
                    this.player.addStamina(5);
                    this.player.recordDiscovery(10);
                    this.player.notifySimple(tr('💧 QUELLE: +5% KRAFT, +1 WASSER & +10 TP!', '💧 SPRING: +5% STAMINA, +1 WATER & +10 TP!'), '#7cd1ff', 2.8);
                    this.soundManager.playDrinkSound();
                } else if (hit === 'SUMMIT_VISTA') {
                    this.player.recordDiscovery(10);
                    this.player.triggerFlowBoost(600, 4, tr('+4% GIPFEL-FLOW & +10 TP!', '+4% SUMMIT FLOW & +10 TP!'));
                    this.soundManager.playBoostFanfare();
                } else if (hit === 'MOUNTAIN_LAKE') {
                    this.player.recordDiscovery(10);
                    this.player.triggerFlowBoost(500, 4, tr('+4% SEE-FRISCHE & +10 TP!', '+4% LAKE BREEZE & +10 TP!'));
                    this.soundManager.playBoostFanfare();
                } else if (hit === 'BERRY_PATCH') {
                    this.player.recordDiscovery(5);
                    this.player.addStamina(4);
                    this.player.notifySimple(tr('🍓 WALDBEEREN: +4% KRAFT & +5 TP!', '🍓 WILD BERRIES: +4% STAMINA & +5 TP!'), '#ff8fa3', 2.8);
                    this.soundManager.playDiscoveryChime();
                } else if (hit === 'TRAIL_SHRINE') {
                    this.player.recordDiscovery(10);
                    this.player.triggerFlowBoost(400, 5, tr('📖 WANDERSTEMPEL: +5% & +10 TP!', '📖 TRAIL STAMP: +5% & +10 TP!'));
                    this.soundManager.playDiscoveryChime();
                }
            }
        });
    }

    private showCurrentSituationHelp() {
        const slope = this.player.currentSlope;
        if (this.player.heartRate >= 165) {
            this.triggerCoachPopup({
                id: 'manual_hr',
                icon: '💓',
                title: tr('PULS ZU HOCH (>168 BPM)!', 'HEART RATE TOO HIGH (>168 BPM)!'),
                bullet1: tr('Deine Muskeln übersäuern gerade stark.', 'Your leg muscles are accumulating lactate rapidly.'),
                bullet2: tr('Deine Maximal-Ausdauer (MAX %) sinkt doppelt so schnell!', 'Your maximum stamina cap (MAX %) drops twice as fast!'),
                actionRule: tr('MAUSRAD runterdrehen (60%) oder [1] Wasser trinken!', 'Scroll DOWN (60%) or press [1] to drink water!'),
                borderCol: '#ff6b5b'
            }, true);
        } else if (slope >= 5) {
            this.triggerCoachPopup({
                id: 'manual_up',
                icon: '⛰️',
                title: tr('STEIGUNG VORAUS!', 'CLIMB AHEAD!'),
                bullet1: tr('Hoher Krafteinsatz am Berg frisst extrem viel Ausdauer.', 'High effort on steep inclines drains stamina exponentially.'),
                bullet2: tr('Mit 60–70% Kraft sparst du über die Hälfte deiner Energie!', 'At 60–70% effort you save over half your energy!'),
                actionRule: tr('Am Berg immer per MAUSRAD auf 60–70% runterschalten!', 'Lower your effort to 60–70% on climbs!'),
                borderCol: '#ffd166'
            }, true);
        } else {
            this.triggerCoachPopup({
                id: 'manual_general',
                icon: '🥾',
                title: tr('STEUERUNG AUF EINEN BLICK', 'CONTROLS AT A GLANCE'),
                bullet1: tr('🖱️ MAUSRAD oder ↑ / ↓ (W/S) = Tempo & Puls steuern (Ebene 80%, Berg 65%)', '🖱️ WHEEL or ↑ / ↓ (W/S) = Effort & Pulse (Flat 80%, Climb 65%)'),
                bullet2: tr('[1] Wasser • [2] Riegel • [3] Jacke • [4] Pflaster • [N] Handy-Navi • [F] Foto', '[1] Water • [2] Snack • [3] Jacket • [4] Plaster • [N] Phone Navi • [F] Photo'),
                actionRule: tr('[LEERTASTE] an Quellen, Gipfeln, Beeren & bei Hilfesuchenden!', '[SPACE] at springs, summits, berries & helping hikers!'),
                borderCol: '#a3d977'
            }, true);
        }
    }

    private evaluateContextualOnboarding(currentDistKm: number) {
        if (this.isPaused || this.isCoachPopupOpen) return;

        if (currentDistKm >= 0.12 && currentDistKm < 0.35) {
            this.triggerCoachPopup({
                id: 'tip_welcome_wheel',
                icon: '🥾',
                title: tr('DAS MAUSRAD IST DEINE SCHALTUNG', 'THE MOUSE WHEEL IS YOUR GEARBOX'),
                bullet1: tr('Mit dem MAUSRAD (oder ↑ / ↓ bzw. W / S) regelst du deinen Krafteinsatz (30% – 200%).', 'Adjust your effort (30% – 200%) anytime using the wheel or ↑ / ↓ (W / S).'),
                bullet2: tr('Achte oben links auf deinen Puls (BPM) und rechts auf die Steigung (%).', 'Watch your heart rate (BPM) top-left and the trail slope (%) top-right.'),
                actionRule: tr('Ebene: 75–85% Kraft  •  Am Berg: runter auf 65%!', 'Flat: 75–85% Effort  •  Steep climbs: downshift to 65%!'),
                borderCol: '#a3d977'
            });
            return;
        }

        if (this.player.currentSlope >= 7.5 && this.player.targetEffort > 0.75) {
            this.triggerCoachPopup({
                id: 'tip_uphill_pacing',
                icon: '⛰️',
                title: tr('BERG VORAUS: RUNTERSCHALTEN!', 'STEEP CLIMB: DOWNSHIFT!'),
                bullet1: tr('Mit >80% Kraft am Berg explodiert dein Energieverbrauch.', 'Pushing >80% effort uphill causes stamina drain to skyrocket.'),
                bullet2: tr('Schaltest du zurück, bist du kaum langsamer, sparst aber 50% Kraft!', 'Easing off keeps pace steady while saving 50% of your stamina!'),
                actionRule: tr('Drehe das MAUSRAD jetzt auf 60–70% herunter!', 'Scroll down to 60–70% effort now!'),
                borderCol: '#ffd166'
            });
            return;
        }

        if (this.player.heartRate >= 166) {
            this.triggerCoachPopup({
                id: 'tip_redline_pulse',
                icon: '💓',
                title: tr('PULS IM ROTEN BEREICH (>168 BPM)!', 'HEART RATE REDLINE (>168 BPM)!'),
                bullet1: tr('Der Bildschirmrand pocht rot – deine Beine übersäuern!', 'Your screen pulses red — lactate is building up fast!'),
                bullet2: tr('Im roten Bereich verschleißt deine MAX-Ausdauer doppelt so schnell.', 'In the redline zone your MAX stamina cap erodes twice as fast.'),
                actionRule: tr('MAUSRAD runterdrehen oder [1] Wasser trinken (-8 BPM)!', 'Lower effort or press [1] to drink water (-8 BPM)!'),
                borderCol: '#ff6b5b'
            });
            return;
        }

        if (this.player.currentSlope <= -4.0 && this.player.currentSlope >= -9.0 && currentDistKm > 0.35) {
            this.triggerCoachPopup({
                id: 'tip_downhill_recovery',
                icon: '📉',
                title: tr('LEICHT BERGAB = GRATIS-ERHOLUNG!', 'GENTLE DESCENT = FREE RECOVERY!'),
                bullet1: tr('Zwischen -3% und -9% Gefälle rollen deine Beine locker.', 'On -3% to -9% descents your legs roll smoothly and recover stamina.'),
                bullet2: tr('Ab -10% Steilabstieg („BREMSEN!“) kostet es wieder Muskelkraft.', 'Steeper drops beyond -10% ("BRAKE!") require heavy braking effort.'),
                actionRule: tr('Lass es bei leichtem Gefälle entspannt rollen!', 'Relax and cruise on gentle downhills!'),
                borderCol: '#8cb369'
            });
            return;
        }

        const weather = this.atmosphere.getWeather();
        if ((weather === 'RAIN' || weather === 'STORM') && !this.player.isWearingRainJacket) {
            this.triggerCoachPopup({
                id: 'tip_rain_jacket',
                icon: '🌧️',
                title: tr('ES REGNET: JACKE ANZIEHEN!', 'RAIN STARTING: PUT ON JACKET!'),
                bullet1: tr('Ohne Jacke kühlst du aus und nasse Socken erzeugen schnell Blasen.', 'Without a shell you get chilled and wet socks cause rapid blisters.'),
                bullet2: tr('Wichtig: Bei Sonne wieder ausziehen, sonst droht Hitzestau!', 'Remember to take it off in sunshine to avoid overheating!'),
                actionRule: tr('Drücke jetzt Taste [3] für deine Regenjacke!', 'Press [3] now to put on your rain jacket!'),
                borderCol: '#7cd1ff'
            });
            return;
        }

        if (this.player.blisterRisk >= 48) {
            this.triggerCoachPopup({
                id: 'tip_blister_prevention',
                icon: '🩹',
                title: tr('REIBUNG IM SCHUH STEIGT!', 'SHOE FRICTION RISING!'),
                bullet1: tr('Bei 100% Reibung entsteht eine schmerzhafte Blase am Fuß.', 'At 100% friction a painful foot blister slows you down.'),
                bullet2: tr('Ein Pflaster heilt sofort und schützt dich für 2,5 KM vor Reibung.', 'A blister plaster heals instantly and shields you for 2.5 KM.'),
                actionRule: tr('Drücke [4], um vorsorglich ein Pflaster zu kleben!', 'Press [4] to apply a preventive plaster!'),
                borderCol: '#ffd166'
            });
        }
    }

    public setDemoMode(isDemo: boolean) { this.isDemoMode = isDemo; }

    public setEventGoal(distanceKm: number, maxTimeSeconds: number) {
        this.targetDistanceKm = distanceKm;
        this.maxTimeSeconds = maxTimeSeconds;
        this.terrain.targetDistanceKm = distanceKm;

        this.activeVpKmList = [];
        let currentVp = 6 + Math.floor(Math.random() * 4);
        while (currentVp < distanceKm - 3) {
            this.activeVpKmList.push(currentVp);
            currentVp += 7 + Math.floor(Math.random() * 8);
        }
        this.terrain.setActiveVpList(this.activeVpKmList);
        this.terrain.randomizeStageSpecials(distanceKm);
        this.nextForkKm = 5 + Math.floor(Math.random() * 4);
        const theme = getLandscapeThemeForLevel(this.stageLevel);
        this.nextNavCheckKm = (theme === 'CITY' || theme === 'VILLAGE')
            ? 2.2 + Math.random() * 1.4
            : 3.1 + Math.random() * 1.8;
    }

    public getNavStatus() {
        return {
            activeJunction: this.navJunctionActive,
            junctionMeters: Math.max(0, Math.round(this.navJunctionMetersLeft)),
            offTrackMeters: Math.max(0, Math.round(this.player.offTrackMeters)),
            battery: Math.round(this.player.phoneBattery)
        };
    }

    public requestTrailPhoto() {
        if (this.player.capturedPhotos.length >= this.player.maxPhotosPerStage) {
            this.player.notifySimple(tr(`📷 ALBUM VOLL (${this.player.maxPhotosPerStage}/${this.player.maxPhotosPerStage})!`, `📷 ALBUM FULL (${this.player.maxPhotosPerStage}/${this.player.maxPhotosPerStage})!`), '#ffd166', 2.2);
            return;
        }
        if (this.player.phoneBattery < 2) {
            this.player.notifySimple(tr('🪫 HANDY-AKKU LEER! AM VP LADEN!', '🪫 BATTERY EMPTY! CHARGE AT AID STATION!'), '#ff6b5b', 2.4);
            return;
        }
        this.pendingPhotoCapture = true;
    }

    private executePhotoCapture(isNight: boolean) {
        try {
            const thumbCanvas = document.createElement('canvas');
            thumbCanvas.width = 220;
            thumbCanvas.height = 124;
            const tCtx = thumbCanvas.getContext('2d');
            let dataUrl = '';
            if (tCtx) {
                tCtx.imageSmoothingEnabled = false;
                const srcW = Math.min(this.canvas.width, Math.max(460, Math.round(this.canvas.width * 0.56)));
                const srcH = Math.round(srcW * (124 / 220));
                const sx = Math.max(0, Math.min(this.canvas.width - srcW, Math.round(this.player.x - srcW * 0.36)));
                const sy = Math.max(0, Math.min(this.canvas.height - srcH, Math.round(this.canvas.height * 0.64 - srcH * 0.68)));
                tCtx.drawImage(this.canvas, sx, sy, srcW, srcH, 0, 0, 220, 124);
                dataUrl = thumbCanvas.toDataURL('image/png');
            }
            const subj = this.terrain.inspectPhotoSubject(
                this.player.x,
                isNight,
                this.atmosphere.isRainbowVisible(),
                this.atmosphere.getWeather()
            );
            this.player.recordPhoto(dataUrl, subj.label, subj.bonusTp);
            this.soundManager.playCameraShutter();
        } catch { }
    }

    public handlePhoneNavigationPress() {
        if (this.player.offTrackMeters > 0) {
            if (this.player.snapBackOnTrack()) {
                this.soundManager.playPhonePing();
            } else {
                this.player.notifySimple(tr('🪫 HANDY-AKKU LEER! LAUF DEN UMWEG AB!', '🪫 BATTERY EMPTY! WALK OFF THE DETOUR!'), '#ff6b5b', 2.5);
                this.soundManager.playNegativeEventSound();
            }
            return;
        }

        if (this.navJunctionActive) {
            this.triggerPhoneNaviModal();
            return;
        }

        this.player.notifySimple(tr(`📱 HANDY-NAVI (${Math.round(this.player.phoneBattery)}%): GENAU AUF GPX-KURS!`, `📱 PHONE NAVI (${Math.round(this.player.phoneBattery)}%): ON GPX TRACK!`), '#a3d977', 2.2);
        this.soundManager.playPhonePing();
    }

    private triggerPhoneNaviModal() {
        if (this.player.phoneBattery < 3) {
            this.navJunctionActive = false;
            this.player.triggerLostDetour(380);
            this.soundManager.playNegativeEventSound();
            return;
        }
        this.pause();
        this.soundManager.playPhonePing();
        const uiLayer = document.getElementById('ui-layer')!;
        const isLeft = this.navTrueDirection === 'LEFT';

        uiLayer.innerHTML = `
            <div class="menu-backdrop" style="background: rgba(0,0,0,0.80);">
                <div class="pixel-panel" style="
                    background: #10171b;
                    border: 4px solid #7cd1ff;
                    max-width: 420px;
                    width: 92%;
                    padding: 22px 24px;
                    font-family: ${PIXEL_UI_FONT};
                    text-align: center;
                ">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; font-size: 14px; font-weight: 700; color: #7cd1ff;">
                        <span>📱 TRAIL-NAVI GPX</span>
                        <span>🔋 ${Math.round(this.player.phoneBattery)}%</span>
                    </div>
                    <div style="font-size: 24px; font-weight: 700; color: #ffffff; margin-bottom: 6px;">
                        ${tr('UNKLARE ABZWEIGUNG!', 'UNCLEAR JUNCTION!')}
                    </div>
                    <div style="font-size: 15px; font-weight: 600; color: #a3d977; margin-bottom: 14px;">
                        ${tr('Folge der grünen GPX-Linie (-3% Akku):', 'Follow the green GPX track (-3% battery):')}
                    </div>

                    <!-- Mini-GPX-Kartenanzeige -->
                    <div class="pixel-panel" style="
                        background: #0a1410;
                        border: 3px solid #3d5943;
                        padding: 16px;
                        margin-bottom: 16px;
                        display: flex;
                        justify-content: space-around;
                        align-items: center;
                        font-size: 20px;
                        font-weight: 700;
                    ">
                        <div style="color: ${isLeft ? '#a3d977' : '#ff6b5b'};">
                            ${isLeft ? tr('⬅️ GPX-ROUTE', '⬅️ GPX TRACK') : tr('⬅️ IRRWEG', '⬅️ WRONG WAY')}
                        </div>
                        <div style="width: 14px; height: 14px; background: #7cd1ff; border: 2px solid #ffffff;"></div>
                        <div style="color: ${!isLeft ? '#a3d977' : '#ff6b5b'};">
                            ${!isLeft ? tr('GPX-ROUTE ➡️', 'GPX TRACK ➡️') : tr('IRRWEG ➡️', 'WRONG WAY ➡️')}
                        </div>
                    </div>

                    <div style="display: flex; gap: 12px;">
                        <button id="btn-nav-left" class="pixel-btn" style="
                            flex: 1; padding: 14px; cursor: pointer;
                            background: ${isLeft ? '#182b1e' : '#241616'};
                            border: 3px solid ${isLeft ? '#a3d977' : '#6b4c30'};
                            color: #ffffff; font-size: 19px; font-weight: 700;
                        ">⬅️ ${tr('LINKS', 'LEFT')} [1]</button>
                        <button id="btn-nav-right" class="pixel-btn" style="
                            flex: 1; padding: 14px; cursor: pointer;
                            background: ${!isLeft ? '#182b1e' : '#241616'};
                            border: 3px solid ${!isLeft ? '#a3d977' : '#6b4c30'};
                            color: #ffffff; font-size: 19px; font-weight: 700;
                        ">${tr('RECHTS', 'RIGHT')} [2] ➡️</button>
                    </div>
                </div>
            </div>
        `;

        const choose = (dir: 'LEFT' | 'RIGHT') => {
            window.removeEventListener('keydown', keyHandler);
            this.navJunctionActive = false;
            this.player.phoneBattery = Math.max(0, this.player.phoneBattery - 3);
            uiLayer.innerHTML = '';
            if (dir === this.navTrueDirection) {
                this.player.navSuccessCount++;
                this.player.recordDiscovery(10);
                this.player.notifySimple(tr('📱 RICHTIG ABGEBOGEN! +10 TP!', '📱 RIGHT TURN! +10 TP!'), '#a3d977', 2.5);
                this.soundManager.playSpotAvailableCue(0);
            } else {
                this.player.triggerLostDetour(380);
                this.soundManager.playNegativeEventSound();
            }
            this.resume();
        };

        const keyHandler = (ev: KeyboardEvent) => {
            if (ev.key === '1' || ev.key === 'ArrowLeft') {
                ev.preventDefault();
                choose('LEFT');
            } else if (ev.key === '2' || ev.key === 'ArrowRight') {
                ev.preventDefault();
                choose('RIGHT');
            }
        };
        window.addEventListener('keydown', keyHandler);
        document.getElementById('btn-nav-left')?.addEventListener('click', () => choose('LEFT'));
        document.getElementById('btn-nav-right')?.addEventListener('click', () => choose('RIGHT'));
    }

    public getTargetDistance() { return this.targetDistanceKm; }
    public getMaxTime() { return this.maxTimeSeconds; }
    public getFps() { return this.currentFps; }
    public getAtmosphere() { return this.atmosphere; }
    public getIsPaused() { return this.isPaused; }

    public pause() {
        this.isPaused = true;
        this.soundManager.stopAllAmbience();
    }

    public resume() {
        if (this.isPaused) {
            this.isPaused = false;
            this.isCoachPopupOpen = false;
            this.soundManager.resumeAmbience();
            this.lastFrameTime = performance.now();
        }
    }

    public start() {
        if (!this.isRunning) {
            this.isRunning = true;
            this.isPaused = false;
            this.soundManager.initAudio();
            this.lastFrameTime = performance.now();
            requestAnimationFrame(this.loop);
        }
    }

    public stop() {
        this.isRunning = false;
        this.isCoachPopupOpen = false;
        this.soundManager.stopAllAmbience();
    }

    /**
     * ÜBERARBEITETES VP-MENÜ: Pixel-Stil + Taktische Übersicht (Rest-KM, Zeit, Vorräte)!
     */
    private triggerVerpflegungsposten(km: number) {
        this.pause();
        this.soundManager.playChime();
        const uiLayer = document.getElementById('ui-layer')!;
        const currentCap = Math.round(this.player.maxStaminaCap);
        const vpNum = this.terrain.getVpNumber(km);

        const remKmText = this.targetDistanceKm !== undefined
            ? tr(`${Math.max(0, this.targetDistanceKm - km).toFixed(1)} KM bis Ziel`, `${Math.max(0, this.targetDistanceKm - km).toFixed(1)} KM to finish`)
            : tr('Freies Training', 'Free Training');
        const fmt = (s: number) => {
            const h = Math.floor(s / 3600);
            const m = Math.floor((s % 3600) / 60);
            return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}h`;
        };
        const timeInfo = this.maxTimeSeconds
            ? tr(`Zeit: ${fmt(this.player.elapsedSeconds)} / Limit: ${fmt(this.maxTimeSeconds)}`, `Time: ${fmt(this.player.elapsedSeconds)} / Limit: ${fmt(this.maxTimeSeconds)}`)
            : tr(`Marschzeit: ${fmt(this.player.elapsedSeconds)}`, `Elapsed: ${fmt(this.player.elapsedSeconds)}`);

        uiLayer.innerHTML = `
            <div class="menu-backdrop" style="background: rgba(0,0,0,0.82);">
                <div class="pixel-panel" style="
                    background: #090d0b;
                    border: 4px solid #ffd166;
                    max-width: 700px;
                    width: 94%;
                    padding: 26px 30px;
                    font-family: ${PIXEL_UI_FONT};
                    text-align: left;
                ">
                    <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 12px;">
                        <div style="font-size: 32px; font-weight: 700; color: #ffd166;">
                            ⛺ ${tr('VP', 'AID STATION')} ${vpNum} (${km} KM)
                        </div>
                        <div class="pixel-panel" style="background: #16221c; border: 2px solid #8cb369; padding: 6px 14px; font-size: 17px; font-weight: 700; color: #a3d977;">
                            ${tr(`MAX-AUSDAUER: ${currentCap}% • KRAFT: ${Math.round(this.player.stamina)}%`, `MAX STAMINA: ${currentCap}% • STAMINA: ${Math.round(this.player.stamina)}%`)}
                        </div>
                    </div>

                    <div class="pixel-panel" style="
                        background: #121a16;
                        border: 2px solid rgba(255,255,255,0.18);
                        padding: 10px 14px;
                        margin-bottom: 16px;
                        display: flex;
                        justify-content: space-between;
                        flex-wrap: wrap;
                        gap: 8px;
                        font-size: 16px;
                        font-weight: 600;
                        color: #cbd9de;
                    ">
                        <span>📏 ${remKmText} • ⏱️ ${timeInfo}</span>
                        <span>💧 ${this.player.waterCharges}/${this.player.maxWaterCharges} • 🍫 ${this.player.snackCharges}/${this.player.maxSnackCharges} • 🩹 ${this.player.plasterCharges}/${this.player.maxPlasterCharges}${this.player.hasBlister ? tr(' (BLASE!)', ' (BLISTER!)') : ''}</span>
                    </div>

                    <div style="display: flex; flex-direction: column; gap: 12px;">
                        <button id="btn-express-vp" class="pixel-btn" style="
                            width: 100%; padding: 16px 20px; cursor: pointer; text-align: left;
                            background: #141c18; border: 3px solid #7cd1ff; color: #ffffff;
                        ">
                            <div style="display: flex; justify-content: space-between; font-size: 22px; font-weight: 700; margin-bottom: 4px;">
                                <span>⚡ ${tr('EXPRESS-STOPP', 'EXPRESS STOP')}</span>
                                <span style="color: #7cd1ff;">⏱️ 0 MIN.</span>
                            </div>
                            <div style="font-size: 17px; font-weight: 600; color: #cbd9de;">
                                ${tr('+12% Kraft  •  +1 Wasser  •  +15% Akku', '+12% Stamina  •  +1 Water  •  +15% Battery')}
                            </div>
                        </button>

                        <button id="btn-medium-vp" class="pixel-btn" style="
                            width: 100%; padding: 16px 20px; cursor: pointer; text-align: left;
                            background: #16241b; border: 3px solid #8cb369; color: #ffffff;
                        ">
                            <div style="display: flex; justify-content: space-between; font-size: 22px; font-weight: 700; margin-bottom: 4px;">
                                <span>🍲 ${tr('WARME BRÜHE', 'HOT BROTH BREAK')}</span>
                                <span style="color: #a3d977;">⏱️ +20 MIN.</span>
                            </div>
                            <div style="font-size: 17px; font-weight: 600; color: #a3d977;">
                                ${tr('+35% Kraft  •  Wasser & Riegel voll  •  +50% Akku', '+35% Stamina  •  Water & Snacks full  •  +50% Battery')}
                            </div>
                        </button>

                        <button id="btn-long-vp" class="pixel-btn" style="
                            width: 100%; padding: 16px 20px; cursor: pointer; text-align: left;
                            background: #241911; border: 3px solid #ffd166; color: #ffffff;
                        ">
                            <div style="display: flex; justify-content: space-between; font-size: 22px; font-weight: 700; margin-bottom: 4px;">
                                <span style="color: #ffd166;">🩹 ${tr('SANITÄTS-RAST & MASSAGE', 'FIRST-AID REST & MASSAGE')}</span>
                                <span style="color: #ff6b5b;">⏱️ +45 MIN.</span>
                            </div>
                            <div style="font-size: 17px; font-weight: 600; color: #ffd166;">
                                ${tr('Kraft voll  •  +8% MAX-Cap  •  Blasen geheilt, +1 Pflaster & 100% Akku', 'Full Stamina  •  +8% MAX Cap  •  Blisters healed, +1 Plaster & 100% Battery')}
                            </div>
                        </button>
                    </div>
                </div>
            </div>
        `;

        document.getElementById('btn-express-vp')?.addEventListener('click', () => {
            this.player.addStamina(12);
            this.player.waterCharges = Math.min(this.player.maxWaterCharges, this.player.waterCharges + 1);
            this.player.phoneBattery = Math.min(100, this.player.phoneBattery + 15);
            this.soundManager.playDrinkSound();
            uiLayer.innerHTML = '';
            this.resume();
        });

        document.getElementById('btn-medium-vp')?.addEventListener('click', () => {
            this.player.addStamina(35);
            this.player.waterCharges = this.player.maxWaterCharges;
            this.player.snackCharges = this.player.maxSnackCharges;
            this.player.phoneBattery = Math.min(100, this.player.phoneBattery + 50);
            this.player.mentalSlumpMeters = 0;
            this.player.heartRate = 85;
            this.player.elapsedSeconds += 1200;
            this.player.vpBreakSeconds += 1200;
            this.soundManager.playEatSound();
            uiLayer.innerHTML = '';
            this.resume();
        });

        document.getElementById('btn-long-vp')?.addEventListener('click', () => {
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
            uiLayer.innerHTML = '';
            this.resume();
        });
    }

    /**
     * ÜBERARBEITETE WEGGABELUNG: Kurz, groß & kontraststark!
     */
    private triggerTrailFork(km: number) {
        this.pause();
        this.soundManager.playChime();
        const uiLayer = document.getElementById('ui-layer')!;

        uiLayer.innerHTML = `
            <div class="menu-backdrop" style="background: rgba(0,0,0,0.82);">
                <div class="pixel-panel" style="
                    background: #090d0b;
                    border: 4px solid #8cb369;
                    max-width: 660px;
                    width: 94%;
                    padding: 28px 32px;
                    font-family: ${PIXEL_UI_FONT};
                    text-align: left;
                ">
                    <div style="font-size: 30px; font-weight: 700; color: #ffffff; margin-bottom: 6px;">
                        🔀 ${tr(`WEGGABELUNG (${km} KM)`, `TRAIL FORK (${km} KM)`)}
                    </div>
                    <div style="font-size: 19px; font-weight: 600; color: #a3d977; margin-bottom: 20px;">
                        ${tr('Wähle deine Route für die nächsten 2,5 KM:', 'Choose your route for the next 2.5 KM:')}
                    </div>

                    <div style="display: flex; flex-direction: column; gap: 14px;">
                        <button id="btn-fork-ridge" class="pixel-btn" style="
                            width: 100%; padding: 18px 20px; cursor: pointer; text-align: left;
                            background: #241911; border: 3px solid #ffd166; color: #ffffff;
                        ">
                            <div style="font-size: 22px; font-weight: 700; color: #ffd166; margin-bottom: 4px;">
                                ⛰️ ${tr('FELSGRAT-ABKÜRZUNG (STEIL!)', 'ROCKY RIDGE SHORTCUT (STEEP!)')}
                            </div>
                            <div style="font-size: 17px; font-weight: 600; color: #ffffff;">
                                ${tr('+0,8 KM geschenkt & +120 HM  •  Kostet mehr Kraft am Berg', '+0.8 KM shortcut & +120 M gain  •  Costs extra uphill stamina')}
                            </div>
                        </button>

                        <button id="btn-fork-valley" class="pixel-btn" style="
                            width: 100%; padding: 18px 20px; cursor: pointer; text-align: left;
                            background: #142219; border: 3px solid #8cb369; color: #ffffff;
                        ">
                            <div style="font-size: 22px; font-weight: 700; color: #a3d977; margin-bottom: 4px;">
                                🌲 ${tr('FLACHER UFERWEG (ERHOLSAM)', 'FLAT RIVERSIDE PATH (EASY)')}
                            </div>
                            <div style="font-size: 17px; font-weight: 600; color: #ffffff;">
                                ${tr('+10% Kraft & +1 Wasser sofort  •  2,5 KM flaches Gelände', '+10% Stamina & +1 Water now  •  2.5 KM gentle terrain')}
                            </div>
                        </button>
                    </div>
                </div>
            </div>
        `;

        document.getElementById('btn-fork-ridge')?.addEventListener('click', () => {
            this.terrain.setRouteOverride('RIDGE', 2500);
            this.terrain.addBonusOffsetMeters(800);
            this.player.totalElevationGainMeters += 120;
            this.player.triggerFlowBoost(800, 4, tr('GRAT-ABKÜRZUNG (+0.8 KM)!', 'RIDGE SHORTCUT (+0.8 KM)!'));
            this.soundManager.playBoostFanfare();
            uiLayer.innerHTML = '';
            this.resume();
        });

        document.getElementById('btn-fork-valley')?.addEventListener('click', () => {
            this.terrain.setRouteOverride('VALLEY', 2500);
            this.player.addStamina(10);
            this.player.waterCharges = Math.min(this.player.maxWaterCharges, this.player.waterCharges + 1);
            this.soundManager.playDrinkSound();
            uiLayer.innerHTML = '';
            this.resume();
        });
    }

    private update(dt: number) {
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
        } else {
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

            if (this.navJunctionActive) {
                this.navJunctionMetersLeft -= forwardSpeed * dtScale;
                if (this.navJunctionMetersLeft <= 0) {
                    this.navJunctionActive = false;
                    const detour = 320 + Math.floor(Math.random() * 200);
                    this.player.triggerLostDetour(detour);
                    this.soundManager.playNegativeEventSound();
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
            }

            const currentDist = this.terrain.getOffset() / 1000;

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

            const nextVpKm = this.activeVpKmList.find(vp => vp > this.hasVisitedVPAtKm);
            if (nextVpKm !== undefined && currentDist >= nextVpKm) {
                this.hasVisitedVPAtKm = nextVpKm;
                this.triggerVerpflegungsposten(nextVpKm);
                return;
            }

            if (currentDist >= this.nextNavCheckKm && !this.navJunctionActive && this.player.offTrackMeters <= 0) {
                const theme = getLandscapeThemeForLevel(this.stageLevel);
                this.nextNavCheckKm = currentDist + ((theme === 'CITY' || theme === 'VILLAGE') ? 2.5 + Math.random() * 1.8 : 3.6 + Math.random() * 2.2);
                const farFromFinish = !this.targetDistanceKm || (this.targetDistanceKm - currentDist > 1.2);
                const farFromVp = !this.activeVpKmList.some(vp => Math.abs(vp - currentDist) < 0.7);
                if (farFromFinish && farFromVp) {
                    this.navJunctionActive = true;
                    this.navJunctionMetersLeft = 230;
                    this.navTrueDirection = Math.random() < 0.5 ? 'LEFT' : 'RIGHT';
                    this.player.notifySimple(tr('📱 ABZWEIGUNG! [N] HANDY-NAVI CHECKEN!', '📱 JUNCTION! PRESS [N] FOR PHONE NAVI!'), '#7cd1ff', 3.0);
                    this.soundManager.playPhonePing();
                }
            }

            if (currentDist >= this.nextForkKm && this.nextForkKm !== this.hasVisitedForkAtKm) {
                const forkKm = this.nextForkKm;
                this.hasVisitedForkAtKm = forkKm;
                this.nextForkKm = forkKm + 10 + Math.floor(Math.random() * 9);
                if (!this.activeVpKmList.includes(forkKm) && (!this.targetDistanceKm || forkKm < this.targetDistanceKm - 2)) {
                    this.triggerTrailFork(forkKm);
                    return;
                }
            }

            this.evaluateContextualOnboarding(currentDist);
            if (this.isPaused) return;

            const buildStats = (reason: 'EXHAUSTED' | 'TIMEOUT' | 'FINISHED'): GameOverStats => ({
                distanceKm: currentDist,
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
            });

            if (this.player.stamina <= 0) {
                this.stop();
                this.soundManager.playNegativeEventSound();
                if (this.onGameOver) this.onGameOver(buildStats('EXHAUSTED'));
                return;
            }

            if (this.targetDistanceKm && this.maxTimeSeconds) {
                if (this.player.elapsedSeconds >= this.maxTimeSeconds) {
                    this.stop();
                    this.soundManager.playNegativeEventSound();
                    if (this.onGameOver) this.onGameOver(buildStats('TIMEOUT'));
                    return;
                }
                if (currentDist >= this.targetDistanceKm) {
                    this.stop();
                    this.soundManager.playVictoryFanfare();
                    if (this.onGameOver) this.onGameOver(buildStats('FINISHED'));
                    return;
                }
            }
        }
    }

    private draw(dtScale: number) {
        this.atmosphere.draw(this.ctx, this.canvas.width, this.canvas.height, this.player, this, dtScale);

        const timeOfDay = this.atmosphere.getTimeOfDay();
        const nightFactor = this.atmosphere.getNightFactor();
        this.terrain.draw(
            this.ctx,
            this.canvas.width,
            this.canvas.height,
            timeOfDay,
            this.soundManager,
            this.player.x,
            dtScale,
            nightFactor,
            this.player
        );

        this.atmosphere.drawWeatherOverlay(
            this.ctx,
            this.canvas.width,
            this.canvas.height,
            dtScale,
            this.isDemoMode ? undefined : this.player
        );

        if (!this.isDemoMode) {
            this.player.draw(this.ctx, this.terrain, this.canvas.height, nightFactor);
            this.terrain.drawForegroundPrompts(this.ctx, this.canvas.width, this.canvas.height, this.player);
            if (this.pendingPhotoCapture) {
                this.pendingPhotoCapture = false;
                this.executePhotoCapture(nightFactor > 0.35);
            }
            this.hud.draw(this.ctx, this.player, this.terrain, this.canvas.width, this.canvas.height, this);
        }
    }

    private loop = (timestamp: number) => {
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

        requestAnimationFrame(this.loop);
    }
}
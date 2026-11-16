import { Terrain } from '../entities/Terrain';
import { Player } from '../entities/Player';
import { Atmosphere } from '../entities/Atmosphere';
import { HUD } from '../ui/HUD';
import { GAME_CONFIG } from '../config';
import { SoundManager } from './SoundManager';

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

    public onGameOver?: (stats: { distanceKm: number, elapsedSeconds: number, reason: 'EXHAUSTED' | 'TIMEOUT' | 'FINISHED' }) => void;

    constructor(canvasId: string, playerLevel = 1) {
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
                <div style="
                    background: #090d0b;
                    border: 4px solid ${tip.borderCol};
                    border-radius: 16px;
                    max-width: 680px;
                    width: 94%;
                    padding: 32px 36px;
                    text-align: left;
                    font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
                    box-shadow: 0 24px 60px rgba(0,0,0,0.95);
                ">
                    <!-- KOPFZEILE: Großes Icon + 32px Titel -->
                    <div style="display: flex; align-items: center; gap: 20px; margin-bottom: 24px;">
                        <div style="
                            font-size: 46px;
                            background: #141c18;
                            border: 3px solid ${tip.borderCol};
                            border-radius: 14px;
                            width: 78px;
                            height: 78px;
                            display: flex;
                            align-items: center;
                            justify-content: center;
                            flex-shrink: 0;
                        ">${tip.icon}</div>
                        <div>
                            <div style="font-size: 16px; font-weight: 900; color: ${tip.borderCol}; letter-spacing: 1.5px; text-transform: uppercase;">
                                🧭 WANDER-COACH
                            </div>
                            <div style="font-size: 32px; font-weight: 900; color: #ffffff; line-height: 1.15; margin-top: 4px;">
                                ${tip.title}
                            </div>
                        </div>
                    </div>

                    <!-- 2 KURZE, KONTRASTSTARKE KERN-FAKTEN (22px, Reinweiß!) -->
                    <div style="
                        background: #121a16;
                        border: 2px solid rgba(255,255,255,0.15);
                        border-radius: 12px;
                        padding: 20px 24px;
                        margin-bottom: 20px;
                        display: flex;
                        flex-direction: column;
                        gap: 14px;
                    ">
                        <div style="font-size: 22px; font-weight: 800; color: #ffffff; line-height: 1.35;">
                            • ${tip.bullet1}
                        </div>
                        <div style="font-size: 22px; font-weight: 800; color: #a3d977; line-height: 1.35;">
                            • ${tip.bullet2}
                        </div>
                    </div>

                    <!-- 1 LEUCHTENDE FAUSTREGEL (23px, Gold auf Dunkel) -->
                    <div style="
                        background: rgba(255, 209, 102, 0.16);
                        border: 3px solid #ffd166;
                        border-radius: 12px;
                        padding: 18px 22px;
                        margin-bottom: 26px;
                        font-size: 23px;
                        font-weight: 900;
                        color: #ffd166;
                        text-align: center;
                        line-height: 1.3;
                    ">
                        👉 ${tip.actionRule}
                    </div>

                    <!-- RIESIGER WEITER-BUTTON -->
                    <button id="btn-close-coach" style="
                        width: 100%;
                        padding: 18px;
                        border-radius: 12px;
                        border: 3px solid #fff3b0;
                        background: linear-gradient(180deg, #f4b942 0%, #c47335 100%);
                        color: #090d0b;
                        font-family: inherit;
                        font-size: 22px;
                        font-weight: 900;
                        cursor: pointer;
                        box-shadow: 0 6px 0 #5c3412;
                    ">
                        👍 VERSTANDEN – WEITER [LEERTASTE]
                    </button>

                    ${forceShow ? `
                        <button id="btn-reset-coach" style="
                            margin-top: 14px;
                            width: 100%;
                            padding: 12px;
                            border-radius: 8px;
                            border: 2px solid #4a6b53;
                            background: transparent;
                            color: #a3d977;
                            font-family: inherit;
                            font-size: 16px;
                            font-weight: 800;
                            cursor: pointer;
                        ">
                            🔄 Alle Coach-Tipps noch einmal von vorn aktivieren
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

            if (e.key === '1') {
                if (this.player.useWater()) this.soundManager.playDrinkSound();
            } else if (e.key === '2') {
                if (this.player.useSnack()) this.soundManager.playEatSound();
            } else if (e.key === '3' || e.key === 'r' || e.key === 'R') {
                const nowOn = this.player.toggleRainJacket();
                this.soundManager.playJacketZip(nowOn);
            } else if (e.key === '4') {
                if (this.player.usePlaster()) this.soundManager.playPlasterSound();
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
                    this.player.triggerFlowBoost(450, 8, '+8% QUELLE & +1 WASSER!');
                    this.soundManager.playDrinkSound();
                } else if (hit === 'SUMMIT_VISTA') {
                    this.player.triggerFlowBoost(1000, 7, '+7% & 1.0 KM GIPFEL-FLOW!');
                    this.soundManager.playBoostFanfare();
                } else if (hit === 'MOUNTAIN_LAKE') {
                    this.player.triggerFlowBoost(900, 7, '+7% & 0.9 KM SEE-FRISCHE!');
                    this.soundManager.playBoostFanfare();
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
                title: 'PULS ZU HOCH (>168 BPM)!',
                bullet1: 'Deine Muskeln übersäuern gerade stark.',
                bullet2: 'Deine Maximal-Ausdauer (MAX %) sinkt doppelt so schnell!',
                actionRule: 'MAUSRAD runterdrehen (60%) oder [1] Wasser trinken!',
                borderCol: '#ff6b5b'
            }, true);
        } else if (slope >= 5) {
            this.triggerCoachPopup({
                id: 'manual_up',
                icon: '⛰️',
                title: 'STEIGUNG VORAUS!',
                bullet1: 'Hoher Krafteinsatz am Berg frisst extrem viel Ausdauer.',
                bullet2: 'Mit 60–70% Kraft sparst du über die Hälfte deiner Energie!',
                actionRule: 'Am Berg immer per MAUSRAD auf 60–70% runterschalten!',
                borderCol: '#ffd166'
            }, true);
        } else {
            this.triggerCoachPopup({
                id: 'manual_general',
                icon: '🥾',
                title: 'STEUERUNG AUF EINEN BLICK',
                bullet1: '🖱️ MAUSRAD = Tempo & Puls steuern (Ebene 80%, Berg 65%)',
                bullet2: '[1] Wasser • [2] Riegel • [3] Regenjacke • [4] Pflaster',
                actionRule: '[LEERTASTE] an Quellen, Gipfeln & bei Hilfesuchenden!',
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
                title: 'DAS MAUSRAD IST DEINE SCHALTUNG',
                bullet1: 'Mit dem MAUSRAD regelst du deinen Krafteinsatz (30% – 200%).',
                bullet2: 'Achte oben links auf deinen Puls (BPM) und rechts auf die Steigung (%).',
                actionRule: 'Ebene: 75–85% Kraft  •  Am Berg: runter auf 65%!',
                borderCol: '#a3d977'
            });
            return;
        }

        if (this.player.currentSlope >= 7.5 && this.player.targetEffort > 0.75) {
            this.triggerCoachPopup({
                id: 'tip_uphill_pacing',
                icon: '⛰️',
                title: 'BERG VORAUS: RUNTERSCHALTEN!',
                bullet1: 'Mit >80% Kraft am Berg explodiert dein Energieverbrauch.',
                bullet2: 'Schaltest du zurück, bist du kaum langsamer, sparst aber 50% Kraft!',
                actionRule: 'Drehe das MAUSRAD jetzt auf 60–70% herunter!',
                borderCol: '#ffd166'
            });
            return;
        }

        if (this.player.heartRate >= 166) {
            this.triggerCoachPopup({
                id: 'tip_redline_pulse',
                icon: '💓',
                title: 'PULS IM ROTEN BEREICH (>168 BPM)!',
                bullet1: 'Der Bildschirmrand pocht rot – deine Beine übersäuern!',
                bullet2: 'Im roten Bereich verschleißt deine MAX-Ausdauer doppelt so schnell.',
                actionRule: 'MAUSRAD runterdrehen oder [1] Wasser trinken (-10 BPM)!',
                borderCol: '#ff6b5b'
            });
            return;
        }

        if (this.player.currentSlope <= -4.0 && this.player.currentSlope >= -9.0 && currentDistKm > 0.35) {
            this.triggerCoachPopup({
                id: 'tip_downhill_recovery',
                icon: '📉',
                title: 'LEICHT BERGAB = GRATIS-ERHOLUNG!',
                bullet1: 'Zwischen -3% und -9% Gefälle rollen deine Beine locker.',
                bullet2: 'Ab -10% Steilabstieg („BREMSEN!“) kostet es wieder Muskelkraft.',
                actionRule: 'Lass es bei leichtem Gefälle entspannt rollen!',
                borderCol: '#8cb369'
            });
            return;
        }

        const weather = this.atmosphere.getWeather();
        if ((weather === 'RAIN' || weather === 'STORM') && !this.player.isWearingRainJacket) {
            this.triggerCoachPopup({
                id: 'tip_rain_jacket',
                icon: '🌧️',
                title: 'ES REGNET: JACKE ANZIEHEN!',
                bullet1: 'Ohne Jacke kühlst du aus und nasse Socken erzeugen schnell Blasen.',
                bullet2: 'Wichtig: Bei Sonne wieder ausziehen, sonst droht Hitzestau!',
                actionRule: 'Drücke jetzt Taste [3] für deine Regenjacke!',
                borderCol: '#7cd1ff'
            });
            return;
        }

        if (this.player.blisterRisk >= 48) {
            this.triggerCoachPopup({
                id: 'tip_blister_prevention',
                icon: '🩹',
                title: 'REIBUNG IM SCHUH STEIGT!',
                bullet1: 'Bei 100% Reibung entsteht eine schmerzhafte Blase am Fuß.',
                bullet2: 'Ein Pflaster heilt sofort und schützt dich für 2,5 KM vor Reibung.',
                actionRule: 'Drücke [4], um vorsorglich ein Pflaster zu kleben!',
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
        this.nextForkKm = 5 + Math.floor(Math.random() * 4);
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
     * ÜBERARBEITETES VP-MENÜ: Riesige Schrift, maximaler Kontrast, sofort erfassbare Zahlen!
     */
    private triggerVerpflegungsposten(km: number) {
        this.pause();
        this.soundManager.playChime();
        const uiLayer = document.getElementById('ui-layer')!;
        const currentCap = Math.round(this.player.maxStaminaCap);
        const vpNum = this.terrain.getVpNumber(km);

        uiLayer.innerHTML = `
            <div class="menu-backdrop" style="background: rgba(0,0,0,0.8);">
                <div style="
                    background: #090d0b;
                    border: 4px solid #ffd166;
                    border-radius: 16px;
                    max-width: 680px;
                    width: 94%;
                    padding: 30px 34px;
                    font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
                    text-align: left;
                    box-shadow: 0 24px 60px rgba(0,0,0,0.95);
                ">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px;">
                        <div style="font-size: 34px; font-weight: 900; color: #ffd166;">
                            ⛺ VP ${vpNum} (${km} KM)
                        </div>
                        <div style="background: #16221c; border: 2px solid #8cb369; padding: 8px 14px; border-radius: 8px; font-size: 18px; font-weight: 900; color: #a3d977;">
                            MAX-AUSDAUER: ${currentCap}%
                        </div>
                    </div>

                    <div style="display: flex; flex-direction: column; gap: 14px;">
                        <button id="btn-express-vp" style="
                            width: 100%; padding: 18px 22px; border-radius: 12px; cursor: pointer; text-align: left;
                            background: #141c18; border: 3px solid #7cd1ff; color: #ffffff; font-family: inherit;
                        ">
                            <div style="display: flex; justify-content: space-between; font-size: 22px; font-weight: 900; margin-bottom: 4px;">
                                <span>⚡ EXPRESS-STOPP</span>
                                <span style="color: #7cd1ff;">⏱️ 0 MIN.</span>
                            </div>
                            <div style="font-size: 18px; font-weight: 800; color: #cbd9de;">
                                +18% Kraft  •  +1 Wasser  •  +1 Riegel
                            </div>
                        </button>

                        <button id="btn-medium-vp" style="
                            width: 100%; padding: 18px 22px; border-radius: 12px; cursor: pointer; text-align: left;
                            background: #16241b; border: 3px solid #8cb369; color: #ffffff; font-family: inherit;
                        ">
                            <div style="display: flex; justify-content: space-between; font-size: 22px; font-weight: 900; margin-bottom: 4px;">
                                <span>🍲 WARME BRÜHE</span>
                                <span style="color: #a3d977;">⏱️ +20 MIN.</span>
                            </div>
                            <div style="font-size: 18px; font-weight: 800; color: #a3d977;">
                                +45% Kraft  •  Wasser & Riegel komplett voll
                            </div>
                        </button>

                        <button id="btn-long-vp" style="
                            width: 100%; padding: 18px 22px; border-radius: 12px; cursor: pointer; text-align: left;
                            background: #241911; border: 3px solid #ffd166; color: #ffffff; font-family: inherit;
                        ">
                            <div style="display: flex; justify-content: space-between; font-size: 22px; font-weight: 900; margin-bottom: 4px;">
                                <span style="color: #ffd166;">🩹 SANITÄTS-RAST & MASSAGE</span>
                                <span style="color: #ff6b5b;">⏱️ +45 MIN.</span>
                            </div>
                            <div style="font-size: 18px; font-weight: 800; color: #ffd166;">
                                100% Kraft  •  +10% MAX-Cap  •  Blasen geheilt & +1 Pflaster
                            </div>
                        </button>
                    </div>
                </div>
            </div>
        `;

        document.getElementById('btn-express-vp')?.addEventListener('click', () => {
            this.player.addStamina(18);
            this.player.waterCharges = Math.min(this.player.maxWaterCharges, this.player.waterCharges + 1);
            this.player.snackCharges = Math.min(this.player.maxSnackCharges, this.player.snackCharges + 1);
            this.soundManager.playDrinkSound();
            uiLayer.innerHTML = '';
            this.resume();
        });

        document.getElementById('btn-medium-vp')?.addEventListener('click', () => {
            this.player.addStamina(45);
            this.player.waterCharges = this.player.maxWaterCharges;
            this.player.snackCharges = this.player.maxSnackCharges;
            this.player.mentalSlumpMeters = 0;
            this.player.heartRate = 85;
            this.player.elapsedSeconds += 1200;
            this.player.vpBreakSeconds += 1200;
            this.soundManager.playEatSound();
            uiLayer.innerHTML = '';
            this.resume();
        });

        document.getElementById('btn-long-vp')?.addEventListener('click', () => {
            this.player.restoreFatigueCap(10);
            this.player.waterCharges = this.player.maxWaterCharges;
            this.player.snackCharges = this.player.maxSnackCharges;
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
            <div class="menu-backdrop" style="background: rgba(0,0,0,0.8);">
                <div style="
                    background: #090d0b;
                    border: 4px solid #8cb369;
                    border-radius: 16px;
                    max-width: 660px;
                    width: 94%;
                    padding: 30px 34px;
                    font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
                    text-align: left;
                    box-shadow: 0 24px 60px rgba(0,0,0,0.95);
                ">
                    <div style="font-size: 32px; font-weight: 900; color: #ffffff; margin-bottom: 6px;">
                        🪧 WEGGABELUNG (${km} KM)
                    </div>
                    <div style="font-size: 19px; font-weight: 800; color: #a3d977; margin-bottom: 20px;">
                        Wähle deine Route für die nächsten 2,5 KM:
                    </div>

                    <div style="display: flex; flex-direction: column; gap: 14px;">
                        <button id="btn-fork-ridge" style="
                            width: 100%; padding: 20px 22px; border-radius: 12px; cursor: pointer; text-align: left;
                            background: #241911; border: 3px solid #ffd166; color: #ffffff; font-family: inherit;
                        ">
                            <div style="font-size: 23px; font-weight: 900; color: #ffd166; margin-bottom: 4px;">
                                ⛰️ FELSGRAT-ABKÜRZUNG (STEIL!)
                            </div>
                            <div style="font-size: 18px; font-weight: 800; color: #ffffff;">
                                +0,8 KM geschenkt & +120 HM  •  Kostet mehr Kraft am Berg
                            </div>
                        </button>

                        <button id="btn-fork-valley" style="
                            width: 100%; padding: 20px 22px; border-radius: 12px; cursor: pointer; text-align: left;
                            background: #142219; border: 3px solid #8cb369; color: #ffffff; font-family: inherit;
                        ">
                            <div style="font-size: 23px; font-weight: 900; color: #a3d977; margin-bottom: 4px;">
                                🌲 FLACHER UFERWEG (ERHOLSAM)
                            </div>
                            <div style="font-size: 18px; font-weight: 800; color: #ffffff;">
                                +10% Kraft & +1 Wasser sofort  •  2,5 KM flaches Gelände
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
            this.player.triggerFlowBoost(800, 4, 'GRAT-ABKÜRZUNG (+0.8 KM)!');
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
            this.terrain.update(this.player.currentSpeed, dtScale);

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
            if (currentWholeKm > this.lastRecordedKm && currentWholeKm > 0) {
                const splitSecsTotal = Math.max(60, Math.round(this.player.elapsedSeconds - this.lastKmElapsedSeconds));
                const splitMins = Math.floor(splitSecsTotal / 60);
                const splitRemSecs = splitSecsTotal % 60;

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

            if (this.player.stamina <= 0) {
                this.stop();
                this.soundManager.playNegativeEventSound();
                if (this.onGameOver) this.onGameOver({ distanceKm: currentDist, elapsedSeconds: this.player.elapsedSeconds, reason: 'EXHAUSTED' });
                return;
            }

            if (this.targetDistanceKm && this.maxTimeSeconds) {
                if (this.player.elapsedSeconds >= this.maxTimeSeconds) {
                    this.stop();
                    this.soundManager.playNegativeEventSound();
                    if (this.onGameOver) this.onGameOver({ distanceKm: currentDist, elapsedSeconds: this.player.elapsedSeconds, reason: 'TIMEOUT' });
                    return;
                }
                if (currentDist >= this.targetDistanceKm) {
                    this.stop();
                    this.soundManager.playVictoryFanfare();
                    if (this.onGameOver) this.onGameOver({ distanceKm: currentDist, elapsedSeconds: this.player.elapsedSeconds, reason: 'FINISHED' });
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
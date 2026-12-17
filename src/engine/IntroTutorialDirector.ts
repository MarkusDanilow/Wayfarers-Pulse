import type { HikeGait } from '../domain/flowZone';
import { tr } from '../i18n/i18n';
import type { IntroHudBanner } from '../ui/hud/HUD';

export type IntroStepId =
    | 'GAITS'
    | 'OBSTACLE'
    | 'WEATHER'
    | 'SUPPLIES'
    | 'PLASTER'
    | 'PHOTO'
    | 'MUSIC'
    | 'GPX_NAVI'
    | 'BENCH'
    | 'AID_STATION'
    | 'FINISH'
    | 'PAUSE'
    | 'DONE';

export type IntroPhase = 'LEAD_IN' | 'APPROACHING' | 'BRIEFING' | 'ACTIVE' | 'PAUSE' | 'DONE';
type WeatherSubPhase = 'PUT_ON' | 'WALK_IN_RAIN' | 'TAKE_OFF';

export interface IntroDirectorCallbacks {
    /** Stages roots strictly off-screen beyond the right horizon so they scroll in naturally. */
    onSpawnRootsAhead: () => void;
    onTriggerRain: () => void;
    onClearRain: () => void;
    onPrepareSuppliesStep: () => void;
    onTriggerBlisterStep: () => void;
    /** Stages the Lookout Tower strictly off-screen beyond the right horizon. */
    onSpawnPhotoHighlightAhead: () => void;
    onTriggerGpxJunction: () => void;
    /** Stages the Wooden Rest Bench strictly off-screen beyond the right horizon. */
    onSpawnBenchAhead: () => void;
    /** Ensures VP1 approaches smoothly from beyond the right horizon (already on the route map!). */
    onSpawnVpAhead: () => void;
    /** Ensures the Finish Arch approaches smoothly from beyond the right horizon (already on the route map!). */
    onSpawnFinishAhead: () => void;
    onBriefingConfirmedChime?: () => void;
    onStepCompletedChime: () => void;
    onIntroFinished: () => void;
}

export interface IntroDirectorOptions {
    /** Brief lively stride out of Start Arch before Briefing 1/11 pops (default: 2.0s). */
    readonly initialLeadInSec?: number;
    /** Calm breathing walk between non-spatial steps (default: 11.5s). */
    readonly interStepPauseSec?: number;
    /** Duration of the gentle "✓ Stark gemacht!" banner at start of each pause (default: 2.6s). */
    readonly celebrationBannerSec?: number;
    /** How long rain keeps falling after putting on the rain jacket before the sun clears (default: 6.5s). */
    readonly rainSoakSec?: number;
    /** Whether each new step freezes gently on its Briefing popup until [SPACE] (default: true). */
    readonly pauseOnBriefing?: boolean;
    /** Whether spatial props wait for natural horizon approach before opening their Briefing (default: true). */
    readonly waitForNaturalApproach?: boolean;
}

const STEP_SEQUENCE: readonly IntroStepId[] = [
    'GAITS',
    'OBSTACLE',
    'WEATHER',
    'SUPPLIES',
    'PLASTER',
    'PHOTO',
    'MUSIC',
    'GPX_NAVI',
    'BENCH',
    'AID_STATION',
    'FINISH'
];

/** Distance ahead of hiker (meters) at which an approaching prop has scrolled smoothly into view for its Briefing. */
const APPROACH_TRIGGER_METERS: Partial<Record<IntroStepId, number>> = {
    OBSTACLE: 255,
    PHOTO: 325,
    BENCH: 275,
    AID_STATION: 340,
    FINISH: 350
};

interface StepCopy {
    readonly keyBadge: string;
    readonly title: string;
    readonly line1: string;
    readonly line2: string;
    readonly activeHint: string;
    readonly highlightKey?: string;
}

/**
 * Choreographs the complete, welcoming 11-step Interactive Intro Trail all the way to the Finish Arch:
 * - Teaches EVERY Rush & Rest mechanic in warm, natural language (including full rain-on & sun-off jacket cycle,
 *   pulse redline >168 BPM, downhill recovery vs. braking, shoe friction & plasters, GPX navigation, VP1, and Finish)
 * - All spatial props approach naturally from off-screen beyond the right horizon before pausing on their Briefing.
 */
export class IntroTutorialDirector {
    private stepIndex = 0;
    private phase: IntroPhase;
    private phaseElapsedSec = 0;
    private readonly cb: IntroDirectorCallbacks;
    private readonly initialLeadInSec: number;
    private readonly interStepPauseSec: number;
    private readonly celebrationBannerSec: number;
    private readonly rainSoakSec: number;
    private readonly pauseOnBriefing: boolean;
    private readonly waitForNaturalApproach: boolean;
    private lastCompletedStepNum = 0;

    // Step-specific progress flags
    private sawRush = false;
    private sawRest = false;
    private gaitShiftCount = 0;
    private weatherSubPhase: WeatherSubPhase = 'PUT_ON';
    private rainSoakElapsedSec = 0;
    private usedWater = false;
    private usedSnack = false;
    private musicTurnedOn = false;
    private skippedSong = false;
    private satOnBench = false;
    private benchRestElapsed = 0;
    private obstacleRetryTimer = 0;
    private benchRetryTimer = 0;

    constructor(callbacks: IntroDirectorCallbacks, options?: IntroDirectorOptions) {
        this.cb = callbacks;
        this.initialLeadInSec = Math.max(0, options?.initialLeadInSec ?? 2.0);
        this.interStepPauseSec = Math.max(0, options?.interStepPauseSec ?? 11.5);
        this.celebrationBannerSec = Math.max(0, options?.celebrationBannerSec ?? 2.6);
        this.rainSoakSec = Math.max(0, options?.rainSoakSec ?? 6.5);
        this.pauseOnBriefing = options?.pauseOnBriefing ?? true;
        this.waitForNaturalApproach = options?.waitForNaturalApproach ?? true;

        if (this.initialLeadInSec > 0) {
            this.phase = 'LEAD_IN';
        } else {
            this.phase = this.pauseOnBriefing ? 'BRIEFING' : 'ACTIVE';
        }
    }

    public getPhase(): IntroPhase {
        return this.phase;
    }

    public getCurrentStep(): IntroStepId {
        if (this.phase === 'DONE' || this.stepIndex >= STEP_SEQUENCE.length) return 'DONE';
        if (this.phase === 'PAUSE' || this.phase === 'LEAD_IN' || this.phase === 'APPROACHING') return 'PAUSE';
        return STEP_SEQUENCE[this.stepIndex];
    }

    /** Returns the step currently staged (even while approaching off-screen) so Game can measure distance to it. */
    public getTargetStep(): IntroStepId {
        if (this.phase === 'DONE' || this.stepIndex >= STEP_SEQUENCE.length) return 'DONE';
        return STEP_SEQUENCE[this.stepIndex];
    }

    public isCompleted(): boolean {
        return this.phase === 'DONE';
    }

    public isInBreathingPause(): boolean {
        return this.phase === 'PAUSE' || this.phase === 'APPROACHING';
    }

    /**
     * True whenever a new tutorial hint is displayed as a centered blurred Briefing Modal awaiting [SPACE]
     * so the world pauses gently while the player reads!
     */
    public isPausedForBriefing(): boolean {
        return this.phase === 'BRIEFING';
    }

    /**
     * Dismisses the Briefing Modal on [SPACE] so the hiker immediately applies the mechanic live!
     */
    public confirmBriefing(): boolean {
        if (this.phase !== 'BRIEFING') return false;
        this.phase = 'ACTIVE';
        this.phaseElapsedSec = 0;
        this.cb.onBriefingConfirmedChime?.();
        return true;
    }

    public getHudBanner(): IntroHudBanner | undefined {
        if (this.phase === 'DONE' || this.phase === 'LEAD_IN' || this.phase === 'APPROACHING') return undefined;

        if (this.phase === 'PAUSE') {
            if (this.phaseElapsedSec < this.celebrationBannerSec) {
                return {
                    stepNum: this.lastCompletedStepNum,
                    totalSteps: STEP_SEQUENCE.length,
                    keyBadge: '✓',
                    title: tr('✓ Stark gemacht!', '✓ Well done!'),
                    subtitle: tr(
                        'Genieße kurz den Weg – gleich entdecken wir den nächsten Teil.',
                        'Enjoy the trail for a moment — next discovery coming up soon.'
                    ),
                    celebrationOnly: true
                };
            }
            return undefined;
        }

        const step = STEP_SEQUENCE[this.stepIndex];
        if (!step) return undefined;
        const copy = this.getStepCopy(step);
        const stepNum = this.stepIndex + 1;
        const totalSteps = STEP_SEQUENCE.length;

        if (this.phase === 'BRIEFING') {
            return {
                stepNum,
                totalSteps,
                keyBadge: copy.keyBadge,
                title: copy.title,
                subtitle: copy.line1,
                subtitle2: copy.line2,
                highlightKey: copy.highlightKey,
                awaitingSpaceConfirm: true
            };
        }

        return {
            stepNum,
            totalSteps,
            keyBadge: copy.keyBadge,
            title: copy.activeHint,
            subtitle: '',
            highlightKey: copy.highlightKey,
            compactActive: true
        };
    }

    public update(
        dtSeconds: number,
        isSittingOnBench: boolean,
        isJunctionActive: boolean,
        distanceToTargetMeters?: number
    ): void {
        if (this.phase === 'DONE' || this.phase === 'BRIEFING') return;

        this.phaseElapsedSec += dtSeconds;

        if (this.phase === 'LEAD_IN') {
            if (this.phaseElapsedSec >= this.initialLeadInSec) {
                this.enterCurrentStep();
            }
            return;
        }

        if (this.phase === 'PAUSE') {
            const nextStep = STEP_SEQUENCE[this.stepIndex];
            const isNextSpatial = nextStep !== undefined && APPROACH_TRIGGER_METERS[nextStep] !== undefined;
            const waitDuration = isNextSpatial && this.waitForNaturalApproach
                ? Math.min(this.interStepPauseSec, Math.max(this.celebrationBannerSec + 0.4, 3.0))
                : this.interStepPauseSec;
            if (this.phaseElapsedSec >= waitDuration) {
                this.enterCurrentStep();
            }
            return;
        }

        if (this.phase === 'APPROACHING') {
            const step = STEP_SEQUENCE[this.stepIndex];
            const triggerDist = (step && APPROACH_TRIGGER_METERS[step]) ?? 300;
            if (
                (distanceToTargetMeters !== undefined && distanceToTargetMeters <= triggerDist) ||
                this.phaseElapsedSec >= 24.0
            ) {
                this.phase = this.pauseOnBriefing ? 'BRIEFING' : 'ACTIVE';
                this.phaseElapsedSec = 0;
            }
            return;
        }

        // ACTIVE step timers & safety nets
        const step = STEP_SEQUENCE[this.stepIndex];
        if (step === 'WEATHER' && this.weatherSubPhase === 'WALK_IN_RAIN') {
            this.rainSoakElapsedSec += dtSeconds;
            if (this.rainSoakElapsedSec >= this.rainSoakSec) {
                this.weatherSubPhase = 'TAKE_OFF';
                this.cb.onClearRain();
                this.cb.onStepCompletedChime();
                this.phase = this.pauseOnBriefing ? 'BRIEFING' : 'ACTIVE';
                this.phaseElapsedSec = 0;
            }
        } else if (step === 'OBSTACLE') {
            this.obstacleRetryTimer += dtSeconds;
            if (this.obstacleRetryTimer >= 16.0) {
                this.obstacleRetryTimer = 0;
                this.cb.onSpawnRootsAhead();
            }
        } else if (step === 'GPX_NAVI' && !isJunctionActive && this.phaseElapsedSec >= 3.0) {
            this.phaseElapsedSec = 0;
            this.cb.onTriggerGpxJunction();
        } else if (step === 'BENCH') {
            if (isSittingOnBench) {
                this.satOnBench = true;
                this.benchRestElapsed += dtSeconds;
            } else if (!this.satOnBench) {
                this.benchRetryTimer += dtSeconds;
                if (this.benchRetryTimer >= 18.0) {
                    this.benchRetryTimer = 0;
                    this.cb.onSpawnBenchAhead();
                }
            }
        }
    }

    public onGaitShifted(gait: HikeGait): void {
        if (this.phase !== 'ACTIVE' || STEP_SEQUENCE[this.stepIndex] !== 'GAITS') return;
        this.gaitShiftCount++;
        if (gait === 'RUSH') this.sawRush = true;
        if (gait === 'REST') this.sawRest = true;
        if ((this.sawRush && this.sawRest) || this.gaitShiftCount >= 3) {
            this.completeCurrentStep();
        }
    }

    public onCleanStride(): void {
        if (this.phase === 'ACTIVE' && STEP_SEQUENCE[this.stepIndex] === 'OBSTACLE') {
            this.completeCurrentStep();
        }
    }

    public onObstacleMissed(): void {
        if (this.phase === 'ACTIVE' && STEP_SEQUENCE[this.stepIndex] === 'OBSTACLE') {
            this.obstacleRetryTimer = 0;
            this.cb.onSpawnRootsAhead();
        }
    }

    public onRainJacketToggled(nowOn: boolean): void {
        if (this.phase !== 'ACTIVE' || STEP_SEQUENCE[this.stepIndex] !== 'WEATHER') return;
        if (this.weatherSubPhase === 'PUT_ON' && nowOn) {
            // Keep raining smoothly for several seconds so the player experiences staying dry,
            // then clear the sky and let them take the jacket back off in sunshine!
            if (this.rainSoakSec <= 0) {
                this.weatherSubPhase = 'TAKE_OFF';
                this.cb.onClearRain();
                this.cb.onStepCompletedChime();
                if (this.pauseOnBriefing) {
                    this.phase = 'BRIEFING';
                    this.phaseElapsedSec = 0;
                }
            } else {
                this.weatherSubPhase = 'WALK_IN_RAIN';
                this.rainSoakElapsedSec = 0;
                this.cb.onStepCompletedChime();
            }
        } else if (this.weatherSubPhase === 'WALK_IN_RAIN' && !nowOn) {
            // Player took jacket off while it's still raining -> gently prompt to put it back on!
            this.weatherSubPhase = 'PUT_ON';
        } else if (this.weatherSubPhase === 'TAKE_OFF' && !nowOn) {
            this.completeCurrentStep();
        }
    }

    public onWaterUsed(): void {
        if (this.phase !== 'ACTIVE' || STEP_SEQUENCE[this.stepIndex] !== 'SUPPLIES') return;
        this.usedWater = true;
        if (this.usedWater && this.usedSnack) this.completeCurrentStep();
    }

    public onSnackUsed(): void {
        if (this.phase !== 'ACTIVE' || STEP_SEQUENCE[this.stepIndex] !== 'SUPPLIES') return;
        this.usedSnack = true;
        if (this.usedWater && this.usedSnack) this.completeCurrentStep();
    }

    public onPlasterUsed(): void {
        if (this.phase === 'ACTIVE' && STEP_SEQUENCE[this.stepIndex] === 'PLASTER') {
            this.completeCurrentStep();
        }
    }

    public onPhotoTaken(): void {
        if (this.phase === 'ACTIVE' && STEP_SEQUENCE[this.stepIndex] === 'PHOTO') {
            this.completeCurrentStep();
        }
    }

    public onMusicToggled(nowOn: boolean): void {
        if (this.phase !== 'ACTIVE' || STEP_SEQUENCE[this.stepIndex] !== 'MUSIC') return;
        if (nowOn) this.musicTurnedOn = true;
        if (this.musicTurnedOn && this.skippedSong) this.completeCurrentStep();
    }

    public onTrackSkipped(): void {
        if (this.phase !== 'ACTIVE' || STEP_SEQUENCE[this.stepIndex] !== 'MUSIC') return;
        this.musicTurnedOn = true;
        this.skippedSong = true;
        this.completeCurrentStep();
    }

    public onGpxJunctionResolved(): void {
        if (this.phase === 'ACTIVE' && STEP_SEQUENCE[this.stepIndex] === 'GPX_NAVI') {
            this.completeCurrentStep();
        }
    }

    public onStoodUpFromBench(): void {
        if (this.phase === 'ACTIVE' && STEP_SEQUENCE[this.stepIndex] === 'BENCH' && (this.satOnBench || this.benchRestElapsed > 0)) {
            this.completeCurrentStep();
        }
    }

    public onAidStationCompleted(): void {
        if (
            (this.phase === 'ACTIVE' || this.phase === 'APPROACHING') &&
            STEP_SEQUENCE[this.stepIndex] === 'AID_STATION'
        ) {
            this.completeCurrentStep();
        }
    }

    public onFinishReached(): void {
        if (
            (this.phase === 'ACTIVE' || this.phase === 'APPROACHING') &&
            STEP_SEQUENCE[this.stepIndex] === 'FINISH'
        ) {
            this.phase = 'DONE';
            this.cb.onStepCompletedChime();
            this.cb.onIntroFinished();
        }
    }

    private completeCurrentStep(): void {
        this.lastCompletedStepNum = this.stepIndex + 1;
        this.stepIndex++;
        this.phaseElapsedSec = 0;
        this.cb.onStepCompletedChime();

        if (this.stepIndex >= STEP_SEQUENCE.length) {
            this.phase = 'DONE';
            this.cb.onIntroFinished();
            return;
        }

        if (this.interStepPauseSec > 0) {
            this.phase = 'PAUSE';
        } else {
            this.enterCurrentStep();
        }
    }

    private enterCurrentStep(): void {
        const next = STEP_SEQUENCE[this.stepIndex];
        if (!next) {
            this.phase = 'DONE';
            this.cb.onIntroFinished();
            return;
        }

        this.phaseElapsedSec = 0;
        const needsApproach = this.waitForNaturalApproach && APPROACH_TRIGGER_METERS[next] !== undefined;
        this.phase = needsApproach ? 'APPROACHING' : (this.pauseOnBriefing ? 'BRIEFING' : 'ACTIVE');

        if (next === 'OBSTACLE') {
            this.obstacleRetryTimer = 0;
            this.cb.onSpawnRootsAhead();
        } else if (next === 'WEATHER') {
            this.weatherSubPhase = 'PUT_ON';
            this.rainSoakElapsedSec = 0;
            this.cb.onTriggerRain();
        } else if (next === 'SUPPLIES') {
            this.cb.onPrepareSuppliesStep();
        } else if (next === 'PLASTER') {
            this.cb.onTriggerBlisterStep();
        } else if (next === 'PHOTO') {
            this.cb.onSpawnPhotoHighlightAhead();
        } else if (next === 'GPX_NAVI') {
            this.cb.onTriggerGpxJunction();
        } else if (next === 'BENCH') {
            this.benchRetryTimer = 0;
            this.cb.onSpawnBenchAhead();
        } else if (next === 'AID_STATION') {
            this.cb.onSpawnVpAhead();
        } else if (next === 'FINISH') {
            this.cb.onSpawnFinishAhead();
        }
    }

    private getStepCopy(step: IntroStepId): StepCopy {
        switch (step) {
            case 'GAITS':
                return {
                    keyBadge: '↑/↓',
                    title: tr('Dein Tempo & der Berg', 'Your Pace & the Climb'),
                    line1: tr(
                        'Mit dem Mausrad oder ↑ / ↓ wechselst du ganz entspannt zwischen Locker (>), Wandern (>>) und Rush (>>>) – deinen Modus erkennst du jederzeit direkt an den Pfeilen über deiner Figur.',
                        'Use the scroll wheel or ↑ / ↓ to shift effortlessly between Easy (>), Trail (>>), and Rush (>>>) — you can always read your gait right from the chevrons above your hiker.'
                    ),
                    line2: tr(
                        'Schau dabei immer wieder aufs Höhenprofil rechts: Bergauf solltest du locker angehen, denn über 168 BPM schmilzt deine maximale Ausdauer doppelt so schnell.',
                        'Keep an eye on the elevation profile on the right: climbing in Easy saves your legs, since pushing above 168 BPM erodes your max stamina twice as fast.'
                    ),
                    activeHint: tr('Probiere Rush (↑) & Locker (↓) per Mausrad oder Pfeiltasten aus', 'Try shifting into Rush (↑) & Easy (↓) with wheel or arrows')
                };
            case 'OBSTACLE':
                return {
                    keyBadge: 'SPACE',
                    title: tr('Den Pfad lesen – Wurzeln voraus!', 'Reading the Trail – Roots Ahead!'),
                    line1: tr(
                        'Direkt vor dir liegen knorrige Wurzeln auf dem Weg. Sobald der goldene Pfeil darüber aufleuchtet, drücke kurz [SPACE] für einen sauberen Schritt – das hält dich im Flow und schont die Füße.',
                        'Gnarled roots lie just ahead on the path. As soon as the golden arrow lights up above them, tap [SPACE] for a clean stride — keeping your Flow alive and sparing your feet.'
                    ),
                    line2: tr(
                        'Übrigens für später am Hang: Bei leichtem Gefälle (-3% bis -9%) rollst du locker und tankst gratis Kraft; erst ab -10% Steilabstieg musst du spürbar bremsen.',
                        'Good to know for hills ahead: gentle downhills (-3% to -9%) give you free recovery, while steeper drops beyond -10% require careful braking.'
                    ),
                    activeHint: tr('Drücke [SPACE], sobald der goldene Pfeil über den Wurzeln leuchtet', 'Press [SPACE] when the golden arrow shines above the roots')
                };
            case 'WEATHER': {
                if (this.weatherSubPhase === 'WALK_IN_RAIN') {
                    return {
                        keyBadge: '☔',
                        title: tr('Warm & trocken im Regen', 'Warm & Dry in the Rain'),
                        line1: '',
                        line2: '',
                        activeHint: tr('Perfekt! Wandere kurz trocken im Schauer – gleich bricht die Sonne durch', 'Nice! Hike dry through the shower — sunshine is about to return')
                    };
                }
                if (this.weatherSubPhase === 'TAKE_OFF') {
                    return {
                        keyBadge: '3',
                        title: tr('Die Sonne ist zurück – Jacke aus!', 'Sunshine Returns – Jacket Off!'),
                        line1: tr(
                            'Der Schauer ist vorüber und die Luft wird wieder warm! Wenn du die Regenjacke bei Sonnenschein anbehältst, staut sich darunter schnell die Hitze.',
                            'The rain shower has passed and the sun is back out! Keeping your rain shell on in sunny weather quickly causes overheating.'
                        ),
                        line2: tr(
                            'Drücke einfach noch einmal [3], um die Jacke wieder in den Rucksack zu packen – so bleibst du angenehm kühl.',
                            'Just press [3] once more to stow your rain jacket back in your pack and stay cool.'
                        ),
                        activeHint: tr('Drücke jetzt wieder [3], um die Regenjacke bei Sonne auszuziehen', 'Press [3] again to take off your rain jacket in the sun'),
                        highlightKey: '3'
                    };
                }
                return {
                    keyBadge: '3',
                    title: tr('Ein Regenschauer zieht auf!', 'A Rain Shower Rolls In!'),
                    line1: tr(
                        'Das Wetter schlägt um – es beginnt zu regnen! Ohne Regenjacke kühlst du rasch aus, und durch nasse Socken steigt die Reibung in den Schuhen deutlich schneller.',
                        'The weather is turning rainy! Without a shell you get chilled quickly, and wet socks make shoe friction climb much faster.'
                    ),
                    line2: tr(
                        'Drücke [3] in deiner Inventarleiste unten, um die Jacke überzuwerfen. Keine Sorge um deinen Rhythmus: Dein Flow friert dabei für fünf ruhige Sekunden ein.',
                        'Press [3] in your bottom inventory bar to slip on your rain jacket. Don\'t worry about your rhythm — your Flow stays calmly frozen for five seconds.'
                    ),
                    activeHint: tr('Drücke [3], um deine Regenjacke im Regen anzuziehen', 'Press [3] to put on your rain jacket in the rain'),
                    highlightKey: '3'
                };
            }
            case 'SUPPLIES': {
                const needKey = !this.usedWater ? '1' : '2';
                return {
                    keyBadge: needKey,
                    title: tr('Stärkung aus dem Rucksack', 'Fuel from Your Backpack'),
                    line1: tr(
                        'Auf anspruchsvollen Kilometern sinkt dein Energiebalken oben links spürbar. Mit [1] nimmst du einen frischen Schluck Wasser – das kühlt, beruhigt deinen Puls (-8 BPM) und gibt sofort Kraft.',
                        'Over tough kilometers your top-left energy bar steadily dips. Pressing [1] drinks fresh water — cooling you down, dropping your heart rate (-8 BPM), and restoring stamina.'
                    ),
                    line2: tr(
                        'Und wenn die Beine schwer werden oder die Laune kippt, hilft [2]: Ein Hafer-Riegel füllt kräftig Energie nach und vertreibt mentale Tiefs im Nu.',
                        'And whenever your legs feel heavy or spirits dip, press [2]: an oat bar restores a generous boost of energy and clears mental slumps right away.'
                    ),
                    activeHint: !this.usedWater
                        ? tr('Drücke [1] für Wasser – und danach [2] für einen Hafer-Riegel', 'Press [1] to drink water — then [2] to eat an oat bar')
                        : tr('Tut gut! Probiere jetzt noch [2] für einen Hafer-Riegel', 'Refreshing! Now press [2] to enjoy an oat bar'),
                    highlightKey: needKey
                };
            }
            case 'PLASTER':
                return {
                    keyBadge: '4',
                    title: tr('Reibung im Schuh & Blasenpflaster', 'Shoe Friction & Blister Care'),
                    line1: tr(
                        'Schau einmal nach oben links: Unter deinem Puls siehst du die Reibung im Schuh. Steigt sie auf 100%, entsteht eine lästige Blase, die dich bremst und extra Energie kostet.',
                        'Glance up to the top-left: right below your heart rate you can track shoe friction. If it reaches 100%, a painful blister slows you down and drains extra energy.'
                    ),
                    line2: tr(
                        'Gerade drückt es schon etwas am Fuß! Drücke [4], um ein Blasenpflaster aufzukleben – das heilt sofort und schützt deine Füße für die nächsten 2,5 Kilometer.',
                        'You can already feel a hot spot! Press [4] to apply a blister plaster — it heals immediately and shields your feet for the next 2.5 kilometers.'
                    ),
                    activeHint: tr('Drücke [4], um das Blasenpflaster aufzukleben', 'Press [4] to apply a blister plaster'),
                    highlightKey: '4'
                };
            case 'PHOTO':
                return {
                    keyBadge: 'F',
                    title: tr('Aussichtsturm voraus – Kamera bereit!', 'Lookout Tower Ahead – Camera Ready!'),
                    line1: tr(
                        'Vor dir ragt ein wunderbarer Aussichtsturm in den Himmel. Mit [F] machst du eine gestochen scharfe Postkarte ganz ohne HUD – perfekt für dein persönliches Wander-Album.',
                        'A scenic lookout tower rises just ahead of you. Press [F] to snap a clean HUD-free postcard for your personal hiking album.'
                    ),
                    line2: tr(
                        'Wildtiere, besondere Natur-Spots und seltene Wahrzeichen bringen dir obendrein extra Trail-Punkte und schalten Einträge in deinem Bestimmungsbuch frei.',
                        'Wildlife, scenic spots, and rare landmarks also award bonus Trail Points and unlock new entries in your Field Guide.'
                    ),
                    activeHint: tr('Drücke [F] beim Aussichtsturm für deine erste Postkarte', 'Press [F] near the lookout tower to snap your first postcard'),
                    highlightKey: 'F'
                };
            case 'MUSIC': {
                const nextKey = !this.musicTurnedOn ? 'M' : 'N';
                return {
                    keyBadge: nextKey,
                    title: tr('Kopfhörer auf & Lieblingssongs hören', 'Headphones On & Trail Playlist'),
                    line1: tr(
                        'Manchmal trägt dich die richtige Musik wie von selbst über den Trail. Mit [M] setzt du Kopfhörer auf: Die Umgebung wird realistisch gedämpft und deine Playlist läuft los.',
                        'Sometimes the right soundtrack carries you effortlessly down the trail. Press [M] to put on headphones: nature softens realistically and your music begins.'
                    ),
                    line2: tr(
                        'Über [N] wechselst du jederzeit durch sechs ganz unterschiedliche Songs – von ruhiger Akustik bis energiegeladenem Rock. Bei Abzweigen vibriert dein Handy dann besonders spürbar.',
                        'Tap [N] anytime to skip across six distinct tracks — from gentle acoustic to energetic rock. Your phone even buzzes extra clearly when a turn comes up.'
                    ),
                    activeHint: !this.musicTurnedOn
                        ? tr('Drücke [M] für Kopfhörer – und danach [N] für den nächsten Song', 'Press [M] for headphones — then [N] to try another song')
                        : tr('Klingt gut! Drücke jetzt noch [N] für den nächsten Song', 'Sounds great! Now press [N] to try the next track'),
                    highlightKey: nextKey
                };
            }
            case 'GPX_NAVI':
                return {
                    keyBadge: 'H',
                    title: tr('Weggabelung auf dem Navigations-Handy', 'Trail Junction on Your Navigation Phone'),
                    line1: tr(
                        'Wirf einen Blick oben rechts auf dein Outdoor-Navi: Gleich teilt sich der Pfad! Dort siehst du auch immer deine Distanz, die maximale Etappenzeit und deine voraussichtliche Ankunft.',
                        'Check your outdoor navigation phone in the top-right: a turn is coming up! It also always shows your distance, stage time limit, and live finish forecast.'
                    ),
                    line2: tr(
                        'Drücke [H], um kurz die große Karte zu öffnen, und folge der grünen Spur – so bleibst du sicher auf Kurs und sparst dir anstrengende Umwege.',
                        'Press [H] to pull up the full trail map and follow the green GPX line so you stay right on course without losing time to detours.'
                    ),
                    activeHint: tr('Drücke [H], öffne die Karte und folge der grünen GPX-Spur', 'Press [H] to open the map and follow the green GPX track'),
                    highlightKey: 'H'
                };
            case 'BENCH':
                return {
                    keyBadge: 'SPACE',
                    title: tr('Zeit zum Durchatmen – eine Holzbank!', 'Time to Breathe – a Wooden Bench!'),
                    line1: tr(
                        'Unser Spiel heißt nicht umsonst Rush & Rest: Direkt vor dir lädt eine sonnige Holzbank zu einer kurzen Rast ein. Drücke dort [SPACE], um dich hinzusetzen – dein Puls beruhigt sich und neue Kraft kehrt zurück.',
                        'The game is called Rush & Rest for a reason: a sunny wooden bench awaits just ahead. Press [SPACE] there to sit down — your pulse drops and fresh strength returns.'
                    ),
                    line2: tr(
                        'Noch zwei kleine Extras für unterwegs: Mit [TAB] blendest du das gesamte HUD für pure Natur aus, und mit [I] kannst du jederzeit kurz Hilfe nachschlagen.',
                        'Two handy extras for later: press [TAB] to hide the entire HUD for pure scenery, and press [I] anytime if you want a quick tip.'
                    ),
                    activeHint: this.satOnBench
                        ? tr('Genieß die Pause – mit [SPACE] stehst du wieder auf, wann du magst', 'Enjoy the break — press [SPACE] whenever you feel ready to walk on')
                        : tr('Setz dich an der Holzbank mit [SPACE] für einen Moment hin', 'Press [SPACE] at the wooden bench to sit down for a moment')
                };
            case 'AID_STATION':
                return {
                    keyBadge: 'VP1',
                    title: tr('Verpflegungsposten VP1 in Sicht!', 'Aid Station VP1 in Sight!'),
                    line1: tr(
                        'Gleich erreichst du deinen ersten Verpflegungsposten – du siehst ihn schon vor dir und als blaues Symbol auf deinem Navi. Hier kannst du Wasser, Riegel, Pflaster, Energie und Handy-Akku auffüllen.',
                        'You are just reaching your first Aid Station — already visible ahead and marked in blue on your navigation phone. Here you can refill water, snacks, plasters, stamina, and battery.'
                    ),
                    line2: tr(
                        'Das Schöne an jedem VP ist die Taktik: Ein schneller Griff kostet null Minuten, während eine warme Brühe oder Sanitäts-Rast dich richtig aufbaut, aber etwas Marschzeit kostet.',
                        'Every Aid Station is a neat tactical choice: a quick grab-and-go costs zero minutes, while warm broth or medical care restores you deeply at the cost of extra trail time.'
                    ),
                    activeHint: tr('Wandere entspannt zu VP1 vor dir und wähle deine Rast', 'Walk up to Aid Station VP1 ahead and choose your rest stop')
                };
            case 'FINISH':
                return {
                    keyBadge: 'ZIEL',
                    title: tr('Endspurt – das Zieltor wartet!', 'Final Stretch – the Finish Arch Awaits!'),
                    line1: tr(
                        'Du hast es fast geschafft! Sowohl auf dem Pfad als auch auf deinem Navigations-Handy siehst du bereits die karierte Zielflagge auf dich zukommen.',
                        'You are almost there! Both on the path ahead and on your navigation phone you can already spot the checkered finish flag coming closer.'
                    ),
                    line2: tr(
                        'Spaziere entspannt durch den Zielbogen – danach warten 100 abwechslungsreiche Etappen auf dich, in denen du ganz ungestört dein eigenes Abenteuer gehst.',
                        'Stroll right through the finish arch ahead — after that, 100 varied stages await for you to explore completely uninterrupted.'
                    ),
                    activeHint: tr('Lauf durch den Zielbogen vor dir, um deine Intro-Tour abzuschließen!', 'Cross the finish arch ahead to complete your Intro Trail!')
                };
            default:
                return {
                    keyBadge: 'SPACE',
                    title: '',
                    line1: '',
                    line2: '',
                    activeHint: ''
                };
        }
    }
}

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
    /** Whether each new step freezes gently on its Briefing card until [SPACE] (default: true). */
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
 * Choreographs the complete, distraction-free 11-step Interactive Intro Trail all the way to the Finish Arch:
 * - Teaches EVERY Rush & Rest mechanic (including pulse redline >168 BPM, downhill recovery vs. braking,
 *   rain jacket overheating in sun, blisters, GPX navigation, VP1, and Finish) so Stage 1 needs ZERO tutorial popups!
 * - All spatial props (Roots, Lookout Tower, Wooden Bench, VP1, Finish Arch) approach smoothly from off-screen
 *   beyond the right horizon (`APPROACHING`) before pausing gently on their centered Briefing (`BRIEFING`).
 */
export class IntroTutorialDirector {
    private stepIndex = 0;
    private phase: IntroPhase;
    private phaseElapsedSec = 0;
    private readonly cb: IntroDirectorCallbacks;
    private readonly initialLeadInSec: number;
    private readonly interStepPauseSec: number;
    private readonly celebrationBannerSec: number;
    private readonly pauseOnBriefing: boolean;
    private readonly waitForNaturalApproach: boolean;
    private lastCompletedStepNum = 0;

    // Step-specific progress flags
    private sawRush = false;
    private sawRest = false;
    private gaitShiftCount = 0;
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
     * True whenever a new tutorial hint is displayed as a centered Briefing Card awaiting [SPACE]
     * so the world pauses gently while the player reads!
     */
    public isPausedForBriefing(): boolean {
        return this.phase === 'BRIEFING';
    }

    /**
     * Dismisses the centered Briefing Card on [SPACE] so the hiker immediately applies the mechanic live!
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
                        'Genieße kurz den Trail – gleich folgt der nächste Schritt.',
                        'Enjoy the trail for a moment — next step coming up soon.'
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
            // Spatial steps naturally spend ~11-15s scrolling in from the right horizon,
            // so after the 2.8s celebration pill we immediately stage them off-screen!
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

        // ACTIVE step retry safety nets (player can never softlock!)
        const step = STEP_SEQUENCE[this.stepIndex];
        if (step === 'OBSTACLE') {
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
        if (this.phase === 'ACTIVE' && STEP_SEQUENCE[this.stepIndex] === 'WEATHER' && nowOn) {
            this.cb.onClearRain();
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
                    title: tr('3 Gangarten, Puls & Höhenprofil', '3 Gaits, Pulse & Elevation'),
                    line1: tr(
                        'Mausrad / ↑↓ wechselt zwischen Locker (>), Wandern (>>) & Rush (>>>).',
                        'Wheel / ↑↓ shifts between Easy (>), Trail (>>) & Rush (>>>).'
                    ),
                    line2: tr(
                        'Schau rechts aufs Höhenprofil: Bergauf auf Locker! Über 168 BPM sinkt deine MAX-Kraft 2× schneller.',
                        'Watch the right elevation profile: climb in Easy! Above 168 BPM your MAX cap drains 2× faster.'
                    ),
                    activeHint: tr('Probiere Rush (↑) & Locker (↓) per Mausrad / Pfeiltasten', 'Try Rush (↑) & Easy (↓) with wheel / arrow keys')
                };
            case 'OBSTACLE':
                return {
                    keyBadge: 'SPACE',
                    title: tr('Weg-Lesen & Bergab-Regel', 'Trail Reading & Downhills'),
                    line1: tr(
                        'Vor dir liegen Wurzeln! Drücke [SPACE] beim goldenen Pfeil für Flow & weniger Kraftverlust.',
                        'Roots ahead! Press [SPACE] at the golden arrow for Flow & less stamina drain.'
                    ),
                    line2: tr(
                        'Tipp für Steigungen: Leicht bergab (-3% bis -9%) erholst du dich gratis – ab -10% musst du bremsen!',
                        'Slope tip: Gentle downhills (-3% to -9%) recover free energy — steeper drops (-10%) need braking!'
                    ),
                    activeHint: tr('Drücke [SPACE] am goldenen Pfeil über den Wurzeln', 'Press [SPACE] at the golden arrow over the roots')
                };
            case 'WEATHER':
                return {
                    keyBadge: '3',
                    title: tr('Regen – Jacke an (bei Sonne aus!)', 'Rain – Jacket On (Off in Sun!)'),
                    line1: tr(
                        'Regen! Ohne Jacke kühlst du aus und nasse Socken machen schnell Blasen.',
                        'Rain! Without a jacket you get chilled and wet socks quickly cause blisters.'
                    ),
                    line2: tr(
                        'Drücke [3] (Flow friert 5s ein) – und zieh die Jacke bei Sonne wieder aus gegen Hitzestau!',
                        'Press [3] (Flow freezes 5s) — and take it off again in sunshine to avoid overheating!'
                    ),
                    activeHint: tr('Drücke [3], um die Regenjacke anzuziehen', 'Press [3] to put on your rain jacket'),
                    highlightKey: '3'
                };
            case 'SUPPLIES': {
                const needKey = !this.usedWater ? '1' : '2';
                return {
                    keyBadge: needKey,
                    title: tr('Vorräte halten dein Energielevel!', 'Supplies Keep Your Energy Up!'),
                    line1: tr(
                        '[1] Wasser kühlt, senkt deinen Puls (-8 BPM) und füllt direkt Ausdauer nach.',
                        '[1] Water cools, drops heart rate (-8 BPM), and restores stamina right away.'
                    ),
                    line2: tr(
                        '[2] Hafer-Riegel liefert extra viel Energie und vertreibt mentale Tiefs auf langen Touren!',
                        '[2] Oat bars deliver big energy and clear mental slumps on long stages!'
                    ),
                    activeHint: !this.usedWater
                        ? tr('Drücke [1] für Wasser – danach [2] für einen Riegel', 'Press [1] for Water — then [2] for an Oat Bar')
                        : tr('Super! Jetzt [2] für den Hafer-Riegel drücken', 'Great! Now press [2] to eat an Oat Bar'),
                    highlightKey: needKey
                };
            }
            case 'PLASTER':
                return {
                    keyBadge: '4',
                    title: tr('Reibung & Blase – Pflaster kleben!', 'Friction & Blister – Plaster!'),
                    line1: tr(
                        'Autsch – Reibung im Schuh kann auf langen Etappen eine schmerzhafte Blase auslösen!',
                        'Ouch — rising shoe friction on long stages can cause a painful foot blister!'
                    ),
                    line2: tr(
                        'Sie bremst dich & zieht Kraft. [4] heilt sofort und schützt deine Füße 2,5 km lang!',
                        'It slows you down & drains stamina. [4] heals immediately and protects for 2.5 km!'
                    ),
                    activeHint: tr('Drücke [4], um ein Blasenpflaster zu kleben', 'Press [4] to apply a blister plaster'),
                    highlightKey: '4'
                };
            case 'PHOTO':
                return {
                    keyBadge: 'F',
                    title: tr('Aussichtsturm voraus – Foto!', 'Lookout Tower Ahead – Snap!'),
                    line1: tr(
                        'Vor dir steht ein Aussichtsturm! Mit [F] knipst du eine saubere Pixel-Postkarte.',
                        'A lookout tower stands ahead! Press [F] to snap a clean pixel postcard.'
                    ),
                    line2: tr(
                        'Besondere Motive & Wahrzeichen geben Extra-TP und füllen dein Album & Bestimmungsbuch!',
                        'Special sights award bonus TP and fill your Photo Album & Field Guide!'
                    ),
                    activeHint: tr('Drücke [F] beim Aussichtsturm für deine erste Postkarte', 'Press [F] near the lookout tower to take a photo'),
                    highlightKey: 'F'
                };
            case 'MUSIC': {
                const nextKey = !this.musicTurnedOn ? 'M' : 'N';
                return {
                    keyBadge: nextKey,
                    title: tr('Kopfhörer-Musik & 6 Songs', 'Headphone Music & 6 Tracks'),
                    line1: tr(
                        'Mit [M] setzt du Kopfhörer auf: Natur wird dumpfer und deine Trail-Musik startet!',
                        'Press [M] for headphones: nature softly muffles and trail music starts!'
                    ),
                    line2: tr(
                        'Mit [N] schaltest du durch 6 Songs (ruhig bis Rock) – bei Abzweigen vibriert dein Handy!',
                        'Press [N] to switch across 6 songs (calm to rock) — phone buzzes at turns!'
                    ),
                    activeHint: !this.musicTurnedOn
                        ? tr('Drücke [M] für Kopfhörer – danach [N] für den nächsten Song', 'Press [M] for headphones — then [N] for next song')
                        : tr('Cool! Drücke jetzt [N] für den nächsten Song', 'Nice! Now press [N] to skip to the next track'),
                    highlightKey: nextKey
                };
            }
            case 'GPX_NAVI':
                return {
                    keyBadge: 'H',
                    title: tr('Navigation: GPX-Abzweig voraus!', 'Navigation: GPX Turn Ahead!'),
                    line1: tr(
                        'Schau oben rechts auf dein Navi – gleich gabelt sich der Weg!',
                        'Look at your top-right navigation phone — a fork is coming up!'
                    ),
                    line2: tr(
                        'Drücke [H] und folge der grünen GPX-Linie, sonst läufst du einen kräftezehrenden Umweg!',
                        'Press [H] and follow the green GPX line to avoid getting lost!'
                    ),
                    activeHint: tr('Drücke [H], öffne das Navi & folge der grünen Spur', 'Press [H], open navigation & follow the green track'),
                    highlightKey: 'H'
                };
            case 'BENCH':
                return {
                    keyBadge: 'SPACE',
                    title: tr('Holzbank voraus – kurz durchatmen!', 'Trail Bench Ahead – Take a Rest!'),
                    line1: tr(
                        'Rush & Rest! Setz dich mit [SPACE] kurz auf die Holzbank vor dir.',
                        'Rush & Rest! Press [SPACE] at the wooden bench ahead to sit down.'
                    ),
                    line2: tr(
                        'Puls sinkt & Kraft kehrt zurück. Tipp: [TAB] blendet das HUD aus, [I] öffnet jederzeit Hilfe!',
                        'Pulse drops & energy returns. Tip: [TAB] hides the HUD, [I] opens help anytime!'
                    ),
                    activeHint: this.satOnBench
                        ? tr('Puls sinkt! Drücke [SPACE], wenn du weiterwandern möchtest', 'Pulse dropping! Press [SPACE] whenever you want to walk on')
                        : tr('Drücke [SPACE] an der Holzbank für eine kurze Pause', 'Press [SPACE] at the wooden bench for a quick rest')
                };
            case 'AID_STATION':
                return {
                    keyBadge: 'VP1',
                    title: tr('Verpflegungsposten (VP1) voraus!', 'Aid Station (VP1) Ahead!'),
                    line1: tr(
                        'Du näherst dich VP1 – schau oben rechts auf die Karte & ins Höhenprofil!',
                        'You are approaching VP1 — check your top-right map & elevation profile!'
                    ),
                    line2: tr(
                        'Hier lädst du Kraft, MAX-Cap, Vorräte & Akku auf – längere Pausen kosten mehr Marschzeit.',
                        'Refill energy, MAX cap, supplies & battery here — longer stops add trail time.'
                    ),
                    activeHint: tr('Wandere bis zu VP1 vor dir und wähle deine Rast', 'Walk up to VP1 ahead and choose your rest stop')
                };
            case 'FINISH':
                return {
                    keyBadge: 'ZIEL',
                    title: tr('Endspurt – das Zieltor ist in Sicht!', 'Final Stretch – Finish Arch Ahead!'),
                    line1: tr(
                        'Auf deinem Navi oben rechts siehst du bereits die Zielflagge!',
                        'You can already spot the checkered finish flag on your navigation map!'
                    ),
                    line2: tr(
                        'Lauf entspannt ins Ziel – danach warten 100 Etappen ganz ohne störende Popups auf dich!',
                        'Cross the finish arch ahead — then 100 stages await with zero tutorial interruptions!'
                    ),
                    activeHint: tr('Lauf durch den Zielbogen vor dir, um das Intro abzuschließen!', 'Walk through the finish arch ahead to complete the Intro!')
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

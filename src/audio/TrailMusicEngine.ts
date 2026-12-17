import { tr } from '../i18n/i18n';
import type { AudioContextManager } from './AudioContextManager';
import {
    TRAIL_TRACK_DEFS,
    type BarChord,
    type SongSection,
    type TrailMusicMood,
    type TrailMusicStyle,
    type TrailTrackDef
} from './TrailTrackCatalog';

export { TRAIL_TRACK_DEFS };
export type { BarChord, SongSection, TrailMusicMood, TrailMusicStyle, TrailTrackDef };

export type TrailMusicContext = 'BENCH' | 'TRAIL' | 'FLOW';

export interface TrailTrackInfo {
    readonly index: number;
    readonly total: number;
    readonly id: string;
    readonly mood: TrailMusicMood;
    readonly bpm: number;
    readonly title: string;
    readonly shortTitle: string;
    readonly moodLabel: string;
}

interface BarContext {
    readonly barIdx: number;
    readonly isLastBar: boolean;
    readonly isSectionStart: boolean;
    readonly enteringChorus: boolean;
    readonly enteringBridge: boolean;
    readonly isFillBar: boolean;
}

function midiToFreq(midi: number): number {
    return 440 * Math.pow(2, (midi - 69) / 12);
}

function makeOverdriveCurve(drive = 22): Float32Array<ArrayBuffer> {
    const samples = 512;
    const curve = new Float32Array(new ArrayBuffer(samples * 4));
    for (let i = 0; i < samples; i++) {
        const x = (i * 2) / samples - 1;
        // Warm asymmetric tube-like soft clipping
        const shaped = ((3 + drive) * x * 20 * (Math.PI / 180)) / (Math.PI + drive * Math.abs(x));
        curve[i] = Math.max(-1, Math.min(1, shaped * 0.92 + (x > 0 ? 0.04 * x * x : 0)));
    }
    return curve;
}

/**
 * Multi-genre procedural Web Audio music engine using jitter-free lookahead scheduling,
 * supporting 18 full-length multi-section songs (24-36 bars each) across 15 distinct genres:
 * Acoustic Calm, Sad Piano Ballad, Lo-Fi Chill, Orchestral Strings, Cozy Jazz, Cinematic
 * Instrumental, Happy Folk, Indie-Pop, Synth-Pop, 80s Synthwave, Indie/Emo-Rock,
 * Hard Rock, Electro-Rock, Heavy Metal, and Symphonic Power Metal.
 */
export class TrailMusicEngine {
    private readonly audio: AudioContextManager;
    private isPlaying = false;
    private currentTrackIdx = 0;
    private hasUserSelectedTrack = false;
    private currentStep = 0;
    private completedLoopsOnTrack = 0;
    private nextStepTime = 0;
    private schedulerTimer?: number;

    private musicBus?: GainNode;
    private whiteNoiseBuffer?: AudioBuffer;
    private rockDriveCurve?: Float32Array<ArrayBuffer>;
    private electroDriveCurve?: Float32Array<ArrayBuffer>;
    private metalDriveCurve?: Float32Array<ArrayBuffer>;

    public onTrackChanged?: (info: TrailTrackInfo) => void;

    constructor(audio: AudioContextManager) {
        this.audio = audio;
    }

    public getIsPlaying(): boolean {
        return this.isPlaying;
    }

    public getTrackCount(): number {
        return TRAIL_TRACK_DEFS.length;
    }

    public getCurrentTrackInfo(): TrailTrackInfo {
        const def = TRAIL_TRACK_DEFS[this.currentTrackIdx] ?? TRAIL_TRACK_DEFS[0];
        return {
            index: this.currentTrackIdx,
            total: TRAIL_TRACK_DEFS.length,
            id: def.id,
            mood: def.mood,
            bpm: def.bpm,
            title: tr(def.titleDe, def.titleEn),
            shortTitle: tr(def.shortDe, def.shortEn),
            moodLabel: tr(def.moodDe, def.moodEn)
        };
    }

    /**
     * Picks an inviting initial track matching the player's current vibe if they haven't
     * manually chosen a track yet:
     * - BENCH: Calm, Sad Piano, Lo-Fi, Cello Strings, Cozy Jazz, or Cinematic Instrumental (<= 96 BPM)
     * - FLOW:  Rock, Hard Rock, Electro-Rock, Heavy Metal, or Symphonic Power Metal
     * - TRAIL: Rich variety across the full 18-song multi-genre soundtrack
     */
    public pickSmartTrackForContext(context: TrailMusicContext): number {
        const indices: number[] = [];
        for (let i = 0; i < TRAIL_TRACK_DEFS.length; i++) {
            const t = TRAIL_TRACK_DEFS[i];
            if (context === 'BENCH') {
                if (
                    t.bpm <= 96 &&
                    (t.mood === 'CALM' || t.mood === 'SAD' || t.mood === 'CHILL' || t.mood === 'MELODIC')
                ) {
                    indices.push(i);
                }
            } else if (context === 'FLOW') {
                if (t.mood === 'ROCK' || t.mood === 'ENERGY' || t.mood === 'METAL') {
                    indices.push(i);
                }
            } else {
                indices.push(i);
            }
        }
        if (indices.length === 0) return 0;
        return indices[Math.floor(Math.random() * indices.length)];
    }

    public start(context: TrailMusicContext = 'TRAIL', forcePickForContext = false): TrailTrackInfo {
        if (forcePickForContext || (!this.hasUserSelectedTrack && !this.isPlaying)) {
            this.currentTrackIdx = this.pickSmartTrackForContext(context);
        }
        this.isPlaying = true;
        this.currentStep = 0;
        this.completedLoopsOnTrack = 0;
        this.startScheduler();
        return this.getCurrentTrackInfo();
    }

    public stop(): void {
        this.isPlaying = false;
        if (this.schedulerTimer !== undefined) {
            clearInterval(this.schedulerTimer);
            this.schedulerTimer = undefined;
        }
        if (this.musicBus) {
            const nodes = this.audio.getNodes();
            if (nodes) {
                const now = nodes.ctx.currentTime;
                this.musicBus.gain.cancelScheduledValues(now);
                this.musicBus.gain.setTargetAtTime(0.0001, now, 0.08);
            }
        }
    }

    /**
     * Cycles immediately to the next track across all 18 songs and starts playback cleanly
     * if music wasn't running yet.
     */
    public nextTrack(): TrailTrackInfo {
        this.hasUserSelectedTrack = true;
        this.currentTrackIdx = (this.currentTrackIdx + 1) % TRAIL_TRACK_DEFS.length;
        this.currentStep = 0;
        this.completedLoopsOnTrack = 0;
        this.isPlaying = true;
        this.startScheduler(true);
        const info = this.getCurrentTrackInfo();
        this.onTrackChanged?.(info);
        return info;
    }

    /**
     * Selects a specific track by index (0..N-1) for testing or direct mood switching.
     */
    public selectTrack(index: number, autoStart = false): TrailTrackInfo {
        this.hasUserSelectedTrack = true;
        const count = TRAIL_TRACK_DEFS.length;
        this.currentTrackIdx = ((index % count) + count) % count;
        this.currentStep = 0;
        this.completedLoopsOnTrack = 0;
        if (autoStart) {
            this.isPlaying = true;
            this.startScheduler(true);
        }
        return this.getCurrentTrackInfo();
    }

    private ensureAudioResources(): { ctx: AudioContext; bus: GainNode } | null {
        const nodes = this.audio.getNodes();
        if (!nodes || nodes.ctx.state !== 'running') return null;

        if (!this.musicBus || this.musicBus.context !== nodes.ctx) {
            this.musicBus = nodes.ctx.createGain();
            this.musicBus.gain.value = 0.88;
            // Routes directly to masterGain — stays crisp in headphones while envBus muffles outside world!
            this.musicBus.connect(nodes.masterGain);
        }

        if (!this.whiteNoiseBuffer || this.whiteNoiseBuffer.sampleRate !== nodes.ctx.sampleRate) {
            const len = Math.floor(nodes.ctx.sampleRate * 1.5);
            const buf = nodes.ctx.createBuffer(1, len, nodes.ctx.sampleRate);
            const data = buf.getChannelData(0);
            for (let i = 0; i < len; i++) {
                data[i] = Math.random() * 2 - 1;
            }
            this.whiteNoiseBuffer = buf;
        }

        if (!this.rockDriveCurve) this.rockDriveCurve = makeOverdriveCurve(26);
        if (!this.electroDriveCurve) this.electroDriveCurve = makeOverdriveCurve(34);
        if (!this.metalDriveCurve) this.metalDriveCurve = makeOverdriveCurve(56);

        return { ctx: nodes.ctx, bus: this.musicBus };
    }

    private startScheduler(restartTiming = false): void {
        if (typeof window === 'undefined') return;
        const nodes = this.audio.getNodes();
        if (nodes && this.musicBus && this.musicBus.context === nodes.ctx) {
            const now = nodes.ctx.currentTime;
            this.musicBus.gain.cancelScheduledValues(now);
            this.musicBus.gain.setTargetAtTime(0.88, now, 0.06);
            if (restartTiming || this.nextStepTime < now) {
                this.nextStepTime = now + 0.05;
            }
        }

        if (this.schedulerTimer !== undefined) return;
        this.schedulerTimer = window.setInterval(() => this.schedulerTick(), 25);
        this.schedulerTick();
    }

    private schedulerTick(): void {
        if (!this.isPlaying || this.audio.getIsMuted()) return;
        const res = this.ensureAudioResources();
        if (!res) return;

        const { ctx, bus } = res;
        const now = ctx.currentTime;
        if (this.nextStepTime < now - 0.12 || this.nextStepTime === 0) {
            this.nextStepTime = now + 0.04;
        }

        // Smooth fade-in whenever waking up
        if (this.musicBus && this.musicBus.gain.value < 0.8) {
            this.musicBus.gain.setTargetAtTime(0.88, now, 0.08);
        }

        const lookaheadSec = 0.13;
        while (this.nextStepTime < now + lookaheadSec) {
            const track = TRAIL_TRACK_DEFS[this.currentTrackIdx] ?? TRAIL_TRACK_DEFS[0];
            const sixteenthSec = 60 / track.bpm / 4;
            const totalSteps = track.bars.length * 16;
            const barIdx = Math.floor(this.currentStep / 16) % track.bars.length;
            const stepInBar = this.currentStep % 16;

            // Apply cozy swing offset to off-beat 16ths (odd steps)
            const swingOffset = (stepInBar % 2 === 1) ? sixteenthSec * track.swing : 0;
            this.scheduleTrackStep(ctx, bus, track, barIdx, stepInBar, this.nextStepTime + swingOffset, sixteenthSec);

            this.nextStepTime += sixteenthSec;
            this.currentStep++;

            if (this.currentStep >= totalSteps) {
                this.currentStep = 0;
                this.completedLoopsOnTrack++;
                if (this.completedLoopsOnTrack >= track.loopsBeforeAutoNext) {
                    this.completedLoopsOnTrack = 0;
                    this.currentTrackIdx = (this.currentTrackIdx + 1) % TRAIL_TRACK_DEFS.length;
                    this.onTrackChanged?.(this.getCurrentTrackInfo());
                }
            }
        }
    }

    private scheduleTrackStep(
        ctx: AudioContext,
        bus: GainNode,
        track: TrailTrackDef,
        barIdx: number,
        step: number,
        time: number,
        stepSec: number
    ): void {
        const bar = track.bars[barIdx];
        const prevBar = barIdx > 0 ? track.bars[barIdx - 1] : null;
        const nextBar = barIdx + 1 < track.bars.length ? track.bars[barIdx + 1] : track.bars[0];
        const isLastBar = barIdx === track.bars.length - 1;
        const isSectionStart = prevBar === null || prevBar.section !== bar.section;
        const enteringChorus = nextBar.section === 'CHORUS' && bar.section !== 'CHORUS';
        const enteringBridge = nextBar.section === 'BRIDGE' && bar.section !== 'BRIDGE';
        const bctx: BarContext = {
            barIdx,
            isLastBar,
            isSectionStart,
            enteringChorus,
            enteringBridge,
            isFillBar: enteringChorus || enteringBridge || isLastBar
        };

        switch (track.style) {
            case 'ACOUSTIC_CALM':
                this.scheduleAcousticCalm(ctx, bus, bar, step, time, stepSec, bctx);
                break;
            case 'PIANO_BALLAD':
                this.schedulePianoBallad(ctx, bus, bar, step, time, stepSec, bctx);
                break;
            case 'LOFI_CHILL':
                this.scheduleLofiChill(ctx, bus, bar, step, time, stepSec, bctx);
                break;
            case 'MELODIC_STRINGS':
                this.scheduleMelodicStrings(ctx, bus, bar, step, time, stepSec, bctx);
                break;
            case 'COZY_JAZZ':
                this.scheduleCozyJazz(ctx, bus, bar, step, time, stepSec, bctx);
                break;
            case 'CINEMATIC_INSTR':
                this.scheduleCinematicInstr(ctx, bus, bar, step, time, stepSec, bctx);
                break;
            case 'HAPPY_FOLK':
                this.scheduleHappyFolk(ctx, bus, bar, step, time, stepSec, bctx);
                break;
            case 'INDIE_POP':
                this.scheduleIndiePop(ctx, bus, bar, step, time, stepSec, bctx);
                break;
            case 'SYNTH_POP':
                this.scheduleSynthPop(ctx, bus, bar, step, time, stepSec, bctx);
                break;
            case 'SYNTHWAVE':
                this.scheduleSynthwave(ctx, bus, bar, step, time, stepSec, bctx);
                break;
            case 'INDIE_ROCK':
                this.scheduleIndieRock(ctx, bus, bar, step, time, stepSec, bctx);
                break;
            case 'HARD_ROCK':
                this.scheduleHardRock(ctx, bus, bar, step, time, stepSec, bctx);
                break;
            case 'ELECTRO_ROCK':
                this.scheduleElectroRock(ctx, bus, bar, step, time, stepSec, bctx);
                break;
            case 'HEAVY_METAL':
                this.scheduleHeavyMetal(ctx, bus, bar, step, time, stepSec, bctx);
                break;
            case 'POWER_METAL':
                this.schedulePowerMetal(ctx, bus, bar, step, time, stepSec, bctx);
                break;
        }
    }

    // =========================================================================
    // ARRANGERS PER GENRE (SECTION-AWARE: INTRO / VERSE / CHORUS / BRIDGE / OUTRO)
    // =========================================================================

    private scheduleAcousticCalm(
        ctx: AudioContext,
        bus: GainNode,
        bar: BarChord,
        step: number,
        time: number,
        stepSec: number,
        bctx: BarContext
    ): void {
        const isChorus = bar.section === 'CHORUS';
        const isSparse = bar.section === 'INTRO' || bar.section === 'OUTRO';

        if (step === 0) {
            this.playWarmPad(ctx, bus, midiToFreq(bar.root), time, stepSec * 15.5, isChorus ? 0.062 : 0.048);
            this.playWarmPad(ctx, bus, midiToFreq(bar.chord[1 % bar.chord.length]), time, stepSec * 14.5, 0.028);
            if (isChorus || bar.section === 'BRIDGE') {
                this.playBowedString(ctx, bus, midiToFreq(bar.chord[2 % bar.chord.length]), time, stepSec * 15, 0.026, -0.25, false);
            }
        }

        // Gentle fingerpicked 8th-note acoustic pattern
        if (step % 2 === 0 && !(bctx.isLastBar && step >= 12)) {
            const arpOrder = [0, 1, 2, 3, 4, 2, 3, 1];
            const noteMidi = bar.chord[arpOrder[(step / 2) % arpOrder.length] % bar.chord.length];
            const pan = (((step / 2) % 4) - 1.5) * 0.22;
            const vol = step === 0 ? 0.072 : (step % 4 === 0 ? 0.056 : 0.042);
            this.playAcousticPluck(ctx, bus, midiToFreq(noteMidi), time, pan, vol, 0.9);
        }

        // Subtle warm bass & soft shaker lift in Chorus
        if (!isSparse && (step === 0 || (isChorus && step === 8))) {
            this.playBass(ctx, bus, midiToFreq(bar.root), time, stepSec * 6.5, 0.075, 'SUB');
        }
        if (isChorus && step % 4 === 2) {
            this.playShaker(ctx, bus, time, 0.016);
        }

        const mel = bar.melody[step];
        if (mel !== null) {
            this.playAiryFlute(ctx, bus, midiToFreq(mel), time + 0.01, stepSec * 4.6, isChorus ? 0.044 : 0.036, 0.14);
        }
    }

    private schedulePianoBallad(
        ctx: AudioContext,
        bus: GainNode,
        bar: BarChord,
        step: number,
        time: number,
        stepSec: number,
        bctx: BarContext
    ): void {
        const isChorus = bar.section === 'CHORUS';
        const isBridge = bar.section === 'BRIDGE';
        const isSparse = bar.section === 'INTRO' || bar.section === 'OUTRO';

        // Left-hand felt piano rolling broken chord (tender & emotional)
        if (step % 2 === 0 && !(bctx.isLastBar && step >= 10)) {
            const pattern = [0, 1, 2, 3, 2, 1, 2, 3];
            const idx = pattern[(step / 2) % pattern.length] % bar.chord.length;
            const noteMidi = step === 0 ? bar.root + 12 : bar.chord[idx];
            const vol = step === 0 ? 0.068 : (step % 4 === 0 ? 0.052 : 0.038);
            const pan = -0.18 + idx * 0.1;
            this.playPianoVoice(ctx, bus, midiToFreq(noteMidi), time, stepSec * (step === 0 ? 8.5 : 4.2), vol, pan);
        }

        // Deep emotional cello bass anchor
        if (step === 0 || (!isSparse && step === 8)) {
            const bassDur = isSparse ? stepSec * 14 : stepSec * 7.8;
            this.playBowedString(ctx, bus, midiToFreq(bar.root), time, bassDur, isChorus ? 0.058 : 0.044, -0.15, false);
        }

        // Swelling orchestral strings in Chorus & Bridge for heartfelt lift
        if ((isChorus || isBridge) && step === 0) {
            this.playBowedString(ctx, bus, midiToFreq(bar.chord[0]), time, stepSec * 15, 0.034, -0.32, false);
            this.playBowedString(ctx, bus, midiToFreq(bar.chord[2 % bar.chord.length]), time + 0.03, stepSec * 14.5, 0.032, 0.32, false);
        }

        // Expressive right-hand piano melody (+ tender solo string whisper in Bridge)
        const mel = bar.melody[step];
        if (mel !== null) {
            this.playPianoVoice(ctx, bus, midiToFreq(mel), time, stepSec * 5.2, isChorus ? 0.072 : 0.062, 0.12);
            if (isBridge) {
                this.playBowedString(ctx, bus, midiToFreq(mel), time + 0.02, stepSec * 4.8, 0.03, 0.24, true);
            }
        }
    }

    private scheduleLofiChill(
        ctx: AudioContext,
        bus: GainNode,
        bar: BarChord,
        step: number,
        time: number,
        stepSec: number,
        bctx: BarContext
    ): void {
        const isIntro = bar.section === 'INTRO';
        const isOutro = bar.section === 'OUTRO';
        const isChorus = bar.section === 'CHORUS';

        // Warm Rhodes chords on beat 1 and cozy syncopated push on beat 3.5 (step 10)
        if (step === 0 || (step === 10 && !bctx.isLastBar)) {
            const dur = step === 0 ? stepSec * 9.5 : stepSec * 5.8;
            const vel = step === 0 ? (isChorus ? 0.05 : 0.044) : 0.032;
            bar.chord.forEach((m, i) => {
                this.playRhodesVoice(ctx, bus, midiToFreq(m), time + i * 0.014, dur, vel, (i - 2) * 0.16);
            });
        }

        // Round cozy sub bass
        if (!isIntro && (step === 0 || step === 7 || step === 10)) {
            const bassMidi = step === 7 ? bar.root + 7 : bar.root;
            this.playBass(ctx, bus, midiToFreq(bassMidi), time, stepSec * 3.2, 0.105, 'SUB');
        }

        // Boom-bap lo-fi drums (stripped gently in Intro & final Outro bars)
        if (!isIntro && !(isOutro && bctx.isLastBar)) {
            if (step === 0 || step === 7 || step === 10) {
                this.playKick(ctx, bus, time, step === 7 ? 0.082 : 0.132, 'SOFT');
            }
            if (step === 4 || step === 12) {
                this.playRimshot(ctx, bus, time, 0.068);
            }
            if (bctx.enteringChorus && (step === 14 || step === 15)) {
                this.playRimshot(ctx, bus, time, 0.05);
            }
        }
        if (!isOutro && (step % 2 === 0 || step === 15)) {
            this.playHiHat(ctx, bus, time, step === 14 && isChorus, step % 4 === 0 ? 0.026 : 0.016);
        }

        const mel = bar.melody[step];
        if (mel !== null) {
            this.playAiryFlute(ctx, bus, midiToFreq(mel), time, stepSec * 3.8, isChorus ? 0.04 : 0.034, -0.18);
        }
    }

    private scheduleMelodicStrings(
        ctx: AudioContext,
        bus: GainNode,
        bar: BarChord,
        step: number,
        time: number,
        stepSec: number,
        bctx: BarContext
    ): void {
        const isChorus = bar.section === 'CHORUS';
        const isBridge = bar.section === 'BRIDGE';
        const isSparse = bar.section === 'INTRO' || bar.section === 'OUTRO';

        // Rich multi-voice bowed string section chords
        if (step === 0) {
            const dur = stepSec * 15.2;
            this.playBowedString(ctx, bus, midiToFreq(bar.root), time, dur, isChorus ? 0.065 : 0.052, -0.22, false);
            this.playBowedString(ctx, bus, midiToFreq(bar.chord[0]), time + 0.015, dur, 0.04, -0.35, false);
            this.playBowedString(ctx, bus, midiToFreq(bar.chord[1 % bar.chord.length]), time + 0.025, dur, 0.036, 0.35, false);
            if (isChorus || isBridge) {
                this.playBowedString(ctx, bus, midiToFreq(bar.chord[2 % bar.chord.length] + 12), time + 0.04, dur, 0.024, 0.15, false);
            }
        }

        // Delicate felt piano / harp pulse keeping emotional motion
        if (step % 4 === 0 && !(bctx.isLastBar && step >= 12)) {
            const harpNote = bar.chord[(step / 4) % bar.chord.length];
            this.playPianoVoice(ctx, bus, midiToFreq(harpNote), time, stepSec * 4.5, 0.038, ((step / 4) - 1.5) * 0.2);
        }

        // Subtle orchestral timpani-like pulse in Chorus
        if (isChorus && (step === 0 || step === 10)) {
            this.playTom(ctx, bus, time, 95, 0.085, -0.1);
        }
        if (bctx.enteringChorus && (step === 12 || step === 14)) {
            this.playTom(ctx, bus, time, step === 12 ? 120 : 95, 0.068, 0.1);
        }

        // Expressive solo cello / violin singing lead melody
        const mel = bar.melody[step];
        if (mel !== null) {
            const melVol = isChorus ? 0.058 : (isSparse ? 0.044 : 0.05);
            this.playBowedString(ctx, bus, midiToFreq(mel), time, stepSec * 4.8, melVol, 0.1, true);
        }
    }

    private scheduleCozyJazz(
        ctx: AudioContext,
        bus: GainNode,
        bar: BarChord,
        step: number,
        time: number,
        stepSec: number,
        bctx: BarContext
    ): void {
        const isIntro = bar.section === 'INTRO';
        const isOutro = bar.section === 'OUTRO';
        const isChorus = bar.section === 'CHORUS';

        // Classic jazz walking bass on quarter notes (0, 4, 8, 12)
        if (step % 4 === 0 && !(bctx.isLastBar && step >= 12)) {
            const walkIntervals = [0, 4, 7, 5];
            const bassMidi = bar.root + walkIntervals[(step / 4) % 4];
            this.playBass(ctx, bus, midiToFreq(bassMidi), time, stepSec * 3.7, 0.105, 'WARM');
        }

        // Syncopated jazz Rhodes comping (beats 1, 2-and, 3-and)
        if (step === 0 || step === 6 || (step === 10 && !isOutro)) {
            const vel = step === 0 ? 0.042 : 0.032;
            const dur = step === 0 ? stepSec * 5.2 : stepSec * 3.6;
            bar.chord.forEach((m, i) => {
                this.playRhodesVoice(ctx, bus, midiToFreq(m), time + i * 0.012, dur, vel, (i - 1.5) * 0.18);
            });
        }

        // Authentic swung jazz ride cymbal ("spang-a-lang": 0, 4, 7, 8, 12, 15) + soft brushes
        if (!isOutro) {
            if (step === 0 || step === 4 || step === 7 || step === 8 || step === 12 || step === 15) {
                const isAccent = step === 4 || step === 12;
                this.playRide(ctx, bus, time, isAccent ? 0.042 : 0.026, isAccent);
            }
            if (!isIntro && (step === 4 || step === 12)) {
                this.playHiHat(ctx, bus, time, false, 0.024); // hi-hat pedal chick on 2 & 4
                this.playRimshot(ctx, bus, time, 0.042);
            }
            if (!isIntro && (step === 0 || (isChorus && step === 10))) {
                this.playKick(ctx, bus, time, 0.075, 'SOFT');
            }
        }

        // Mellow jazz flute / Rhodes lead improvisation
        const mel = bar.melody[step];
        if (mel !== null) {
            if (bar.section === 'BRIDGE') {
                this.playRhodesVoice(ctx, bus, midiToFreq(mel), time, stepSec * 3.2, 0.062, 0.16);
            } else {
                this.playAiryFlute(ctx, bus, midiToFreq(mel), time, stepSec * 3.4, isChorus ? 0.046 : 0.038, 0.12);
            }
        }
    }

    private scheduleCinematicInstr(
        ctx: AudioContext,
        bus: GainNode,
        bar: BarChord,
        step: number,
        time: number,
        stepSec: number,
        bctx: BarContext
    ): void {
        const isChorus = bar.section === 'CHORUS';
        const isBridge = bar.section === 'BRIDGE';
        const isSparse = bar.section === 'INTRO' || bar.section === 'OUTRO';

        // Warm acoustic fingerpicking + piano backbone
        if (step % 2 === 0 && !(bctx.isLastBar && step >= 12)) {
            const idx = (step / 2) % bar.chord.length;
            this.playAcousticPluck(ctx, bus, midiToFreq(bar.chord[idx]), time, (idx - 1.5) * 0.2, 0.052, 0.65);
        }
        if (step === 0 || step === 8) {
            this.playPianoVoice(ctx, bus, midiToFreq(bar.chord[0]), time, stepSec * 7.5, 0.048, -0.2);
            this.playBass(ctx, bus, midiToFreq(bar.root), time, stepSec * 7.2, 0.095, 'WARM');
        }

        // Heroic sweeping orchestral strings in Chorus & Bridge
        if ((isChorus || isBridge) && step === 0) {
            this.playBowedString(ctx, bus, midiToFreq(bar.chord[1 % bar.chord.length]), time, stepSec * 15, 0.042, -0.32, false);
            this.playBowedString(ctx, bus, midiToFreq(bar.chord[2 % bar.chord.length]), time + 0.02, stepSec * 15, 0.038, 0.32, false);
        }

        // Adventure cinematic percussion (soft floor toms + shaker)
        if (!isSparse) {
            if (step === 0 || (isChorus && step === 6) || step === 8) {
                this.playKick(ctx, bus, time, isChorus ? 0.125 : 0.095, 'SOFT');
            }
            if (isChorus && (step === 4 || step === 12)) {
                this.playTom(ctx, bus, time, step === 4 ? 145 : 118, 0.078, step === 4 ? -0.2 : 0.2);
            }
            if (step % 2 === 0) {
                this.playShaker(ctx, bus, time, step % 4 === 2 ? 0.026 : 0.015);
            }
            if (bctx.enteringChorus && (step === 12 || step === 14 || step === 15)) {
                this.playTom(ctx, bus, time, 180 - (step - 12) * 20, 0.085, 0);
            }
        }

        // Soaring flute + cinematic string melody
        const mel = bar.melody[step];
        if (mel !== null) {
            this.playAiryFlute(ctx, bus, midiToFreq(mel), time, stepSec * 3.8, isChorus ? 0.052 : 0.044, -0.1);
            if (isChorus || isBridge) {
                this.playBowedString(ctx, bus, midiToFreq(mel), time + 0.015, stepSec * 4.2, 0.036, 0.18, true);
            }
        }
    }

    private scheduleHappyFolk(
        ctx: AudioContext,
        bus: GainNode,
        bar: BarChord,
        step: number,
        time: number,
        stepSec: number,
        bctx: BarContext
    ): void {
        const isChorus = bar.section === 'CHORUS';
        const isSparse = bar.section === 'INTRO' || bar.section === 'OUTRO';

        // Classic upbeat folk acoustic strum pattern: D - - - D - U - - - U - D - U -
        const downSteps = [0, 4, 12];
        const upSteps = [6, 10, 14];
        if (downSteps.includes(step) && !(bctx.isLastBar && step >= 12)) {
            this.playAcousticStrum(ctx, bus, bar.chord, time, false, step === 0 ? 0.058 : 0.044);
        } else if (upSteps.includes(step) && !bctx.isLastBar) {
            this.playAcousticStrum(ctx, bus, bar.chord, time, true, 0.036);
        }

        // Bouncy alternating root-fifth folk bass
        if (step === 0 || (!isSparse && step === 8)) {
            const midi = step === 0 ? bar.root : bar.root + 7;
            this.playBass(ctx, bus, midiToFreq(midi), time, stepSec * 3.6, 0.095, 'WARM');
        } else if (step === 14 && bctx.isFillBar) {
            this.playBass(ctx, bus, midiToFreq(bar.root + 5), time, stepSec * 1.8, 0.08, 'WARM');
        }

        // Joyful stomp-clap + crisp shaker groove
        if (!isSparse) {
            if (step === 0 || step === 8 || (isChorus && step === 10)) {
                this.playKick(ctx, bus, time, 0.135, 'PUNCH');
            }
            if (step === 4 || step === 12) {
                this.playClapOrRim(ctx, bus, time, isChorus ? 0.074 : 0.056);
            }
        }
        if (step % 2 === 0 && !bctx.isLastBar) {
            this.playShaker(ctx, bus, time, step % 4 === 2 ? 0.032 : 0.018);
        }

        // Catchy happy trail whistle / flute lead (+ cheerful fiddle double in Chorus!)
        const mel = bar.melody[step];
        if (mel !== null) {
            this.playAiryFlute(ctx, bus, midiToFreq(mel), time, stepSec * 2.4, isChorus ? 0.058 : 0.048, 0.12);
            if (isChorus) {
                this.playBowedString(ctx, bus, midiToFreq(mel), time, stepSec * 2.1, 0.026, -0.2, true);
            }
        }
    }

    private scheduleIndiePop(
        ctx: AudioContext,
        bus: GainNode,
        bar: BarChord,
        step: number,
        time: number,
        stepSec: number,
        bctx: BarContext
    ): void {
        const isChorus = bar.section === 'CHORUS';
        const isBridge = bar.section === 'BRIDGE';
        const isSparse = bar.section === 'INTRO' || bar.section === 'OUTRO';

        // Funky crisp clean electric guitar plucks
        if (step % 2 === 0 && !(bctx.isLastBar && step >= 12)) {
            const idx = (step / 2) % bar.chord.length;
            const pan = (idx % 2 === 0) ? -0.26 : 0.26;
            const vol = (step === 0 || step === 6 || step === 12) ? 0.056 : 0.038;
            this.playCleanElectric(ctx, bus, midiToFreq(bar.chord[idx]), time, stepSec * 2.0, vol, pan);
        }

        // Glossy pop piano chords on Chorus & Bridge downbeats
        if ((isChorus || isBridge) && (step === 0 || step === 8)) {
            bar.chord.forEach((m, i) => {
                this.playPianoVoice(ctx, bus, midiToFreq(m), time + i * 0.006, stepSec * 6.5, 0.034, (i - 1.5) * 0.15);
            });
        }

        // Bouncy syncopated pop bass
        if (!isSparse && (step === 0 || step === 3 || step === 6 || step === 8 || step === 10 || step === 14)) {
            const octave = (step === 10 || step === 14) ? 12 : 0;
            this.playBass(ctx, bus, midiToFreq(bar.root + octave), time, stepSec * 1.9, 0.105, 'WARM');
        }

        // Modern snappy pop drums
        if (!isSparse) {
            const kickSteps = isChorus ? [0, 4, 8, 12] : [0, 6, 8, 10];
            if (kickSteps.includes(step)) {
                this.playKick(ctx, bus, time, 0.155, 'PUNCH');
            }
            if (step === 4 || step === 12) {
                this.playSnare(ctx, bus, time, isChorus ? 0.105 : 0.088);
                if (isChorus) this.playClapOrRim(ctx, bus, time + 0.004, 0.055);
            }
            if (step % 2 === 0) {
                this.playHiHat(ctx, bus, time, isChorus && (step === 2 || step === 10), step % 4 === 2 ? 0.038 : 0.022);
            }
            if (bctx.isSectionStart && isChorus && step === 0) {
                this.playCrash(ctx, bus, time, 0.058);
            }
            if (bctx.enteringChorus && (step === 13 || step === 14 || step === 15)) {
                this.playSnare(ctx, bus, time, 0.075 + (step - 13) * 0.015);
            }
        }

        // Bright catchy pop lead (glittering synth + clean guitar shimmer)
        const mel = bar.melody[step];
        if (mel !== null) {
            this.playSynthLead(ctx, bus, midiToFreq(mel), time, stepSec * 2.1, isChorus ? 0.058 : 0.046, 0.08);
            if (isChorus) {
                this.playCleanElectric(ctx, bus, midiToFreq(mel), time, stepSec * 2.2, 0.036, -0.14);
            }
        }
    }

    private scheduleSynthPop(
        ctx: AudioContext,
        bus: GainNode,
        bar: BarChord,
        step: number,
        time: number,
        stepSec: number,
        bctx: BarContext
    ): void {
        const isChorus = bar.section === 'CHORUS';
        const isBridge = bar.section === 'BRIDGE';
        const isSparse = bar.section === 'INTRO' || bar.section === 'OUTRO';

        // Warm bright synth pad on bar start
        if (step === 0) {
            this.playWarmPad(ctx, bus, midiToFreq(bar.chord[0]), time, stepSec * 15, 0.038);
            this.playWarmPad(ctx, bus, midiToFreq(bar.chord[2 % bar.chord.length]), time, stepSec * 15, 0.026);
        }

        // Sparkling 16th-note 16-bit synth arpeggio
        if (!(bctx.isLastBar && step >= 12)) {
            const arpNote = bar.chord[step % bar.chord.length] + (step >= 8 ? 12 : 0);
            const arpPan = ((step % 4) - 1.5) * 0.28;
            this.playSynthPluck(ctx, bus, midiToFreq(arpNote), time, stepSec * 1.1, isChorus ? 0.034 : 0.025, arpPan);
        }

        // Bouncy octave synth bass (8th notes)
        if (!isSparse && step % 2 === 0) {
            const octaveUp = (step % 4 === 2) ? 12 : 0;
            this.playBass(ctx, bus, midiToFreq(bar.root + octaveUp), time, stepSec * 1.7, 0.095, 'SYNTH');
        }

        // Four-on-the-floor pop groove (half-time shimmer in Bridge)
        if (!isSparse) {
            if (isBridge ? (step === 0 || step === 8) : (step % 4 === 0)) {
                this.playKick(ctx, bus, time, 0.155, 'PUNCH');
            }
            if (isBridge ? (step === 8) : (step === 4 || step === 12)) {
                this.playSnare(ctx, bus, time, 0.095);
            }
            if (step % 2 === 0) {
                const isOpen = isChorus && (step === 2 || step === 10);
                this.playHiHat(ctx, bus, time, isOpen, step % 4 === 2 ? 0.038 : 0.022);
            }
            if (bctx.isSectionStart && isChorus && step === 0) {
                this.playCrash(ctx, bus, time, 0.056);
            }
            if (bctx.isFillBar && (step === 14 || step === 15)) {
                this.playSnare(ctx, bus, time, 0.075);
            }
        }

        // Soaring upbeat synth lead
        const mel = bar.melody[step];
        if (mel !== null) {
            this.playSynthLead(ctx, bus, midiToFreq(mel), time, stepSec * 2.2, isChorus ? 0.068 : 0.054, 0.05);
        }
    }

    private scheduleSynthwave(
        ctx: AudioContext,
        bus: GainNode,
        bar: BarChord,
        step: number,
        time: number,
        stepSec: number,
        bctx: BarContext
    ): void {
        const isChorus = bar.section === 'CHORUS';
        const isSparse = bar.section === 'INTRO' || bar.section === 'OUTRO';

        // Lush wide 80s analog pads
        if (step === 0) {
            this.playWarmPad(ctx, bus, midiToFreq(bar.chord[0]), time, stepSec * 15.5, isChorus ? 0.052 : 0.042);
            this.playWarmPad(ctx, bus, midiToFreq(bar.chord[1 % bar.chord.length]), time, stepSec * 15.5, 0.034);
            this.playWarmPad(ctx, bus, midiToFreq(bar.chord[2 % bar.chord.length]), time, stepSec * 15.5, 0.028);
        }

        // Relentless 8th-note Juno retro driving bassline
        if (step % 2 === 0 && !(bctx.isLastBar && step >= 12)) {
            const octave = (isChorus && step % 4 === 2) ? 12 : 0;
            this.playBass(ctx, bus, midiToFreq(bar.root + octave), time, stepSec * 1.65, isSparse ? 0.08 : 0.11, 'SYNTH');
        }

        // Shimmering retro 16th arpeggio in Chorus & Bridge
        if ((isChorus || bar.section === 'BRIDGE') && step % 2 === 1) {
            const arpMidi = bar.chord[step % bar.chord.length] + 12;
            this.playSynthPluck(ctx, bus, midiToFreq(arpMidi), time, stepSec * 1.2, 0.024, ((step % 4) - 1.5) * 0.3);
        }

        // Big 80s retro drums (punchy kick + wide gated-style snare + iconic retro tom fills!)
        if (!isSparse) {
            if (step === 0 || step === 4 || step === 8 || step === 12) {
                this.playKick(ctx, bus, time, 0.16, 'ROCK');
            }
            if (step === 4 || step === 12) {
                this.playSnare(ctx, bus, time, 0.12);
                this.playClapOrRim(ctx, bus, time + 0.01, 0.052);
            }
            if (step % 2 === 0) {
                this.playHiHat(ctx, bus, time, isChorus && step === 14, step % 4 === 2 ? 0.034 : 0.02);
            }
            if (bctx.isSectionStart && isChorus && step === 0) {
                this.playCrash(ctx, bus, time, 0.068);
            }
            // Iconic 80s Simmons descending tom fill into Chorus!
            if (bctx.enteringChorus && step >= 12) {
                const pitches = [215, 175, 140, 108];
                this.playTom(ctx, bus, time, pitches[step - 12], 0.11, ((step - 12) - 1.5) * 0.25);
            }
        }

        // Nostalgic singing 80s analog lead
        const mel = bar.melody[step];
        if (mel !== null) {
            this.playSynthLead(ctx, bus, midiToFreq(mel), time, stepSec * 3.0, isChorus ? 0.064 : 0.052, -0.08);
        }
    }

    private scheduleIndieRock(
        ctx: AudioContext,
        bus: GainNode,
        bar: BarChord,
        step: number,
        time: number,
        stepSec: number,
        bctx: BarContext
    ): void {
        const isChorus = bar.section === 'CHORUS';
        const isIntro = bar.section === 'INTRO';
        const isOutro = bar.section === 'OUTRO';
        const riffMidi = bar.riff ? bar.riff[step] : (step % 2 === 0 ? bar.root : null);

        if (isIntro || isOutro) {
            // Atmospheric clean electric guitar arpeggio in Intro / Outro
            if (step % 2 === 0 && !(bctx.isLastBar && step >= 12)) {
                const n = bar.chord[(step / 2) % bar.chord.length];
                this.playCleanElectric(ctx, bus, midiToFreq(n), time, stepSec * 2.8, 0.056, ((step / 2) % 2 === 0) ? -0.22 : 0.22);
            }
            if (step === 0) {
                this.playBass(ctx, bus, midiToFreq(bar.root), time, stepSec * 8, 0.088, 'ROCK');
            }
        } else {
            // Overdriven Electric Power-Chord Guitar: tight palm-muted chugs in verse, wide open stereo chords in chorus!
            if (riffMidi !== null) {
                const isOpenRing = isChorus && (step === 0 || step === 6 || step === 12);
                const dur = isOpenRing ? stepSec * 5.2 : stepSec * 1.55;
                const vol = isOpenRing ? 0.064 : 0.052;
                this.playRockPowerChord(ctx, bus, riffMidi, time, dur, vol, !isOpenRing, -0.22);
                if (isChorus && step % 4 === 0) {
                    this.playRockPowerChord(ctx, bus, riffMidi, time + 0.008, stepSec * 3.8, 0.044, false, 0.24);
                }
            }
            if (riffMidi !== null) {
                this.playBass(ctx, bus, midiToFreq(riffMidi), time, stepSec * 1.85, 0.115, 'ROCK');
            }
        }

        // Hard-hitting live Rock Drum Kit
        if (!isIntro && !(isOutro && bctx.isLastBar)) {
            const kickSteps = isChorus ? [0, 3, 6, 8, 10] : [0, 6, 8, 14];
            if (kickSteps.includes(step)) {
                this.playKick(ctx, bus, time, 0.17, 'ROCK');
            }
            if (step === 4 || step === 12) {
                this.playSnare(ctx, bus, time, 0.125);
            }
            if (bctx.isFillBar && (step === 13 || step === 14 || step === 15)) {
                this.playTom(ctx, bus, time, 190 - (step - 13) * 32, 0.1, (step - 14) * 0.25);
            }
            if (step % 2 === 0) {
                this.playHiHat(ctx, bus, time, isChorus && step === 14, step % 4 === 0 ? 0.042 : 0.028);
            }
            if (bctx.isSectionStart && isChorus && step === 0) {
                this.playCrash(ctx, bus, time, 0.074);
            }
        } else if (isIntro && bctx.enteringChorus && step >= 12) {
            this.playSnare(ctx, bus, time, 0.07 + (step - 12) * 0.018);
        }

        // Biting overdriven pentatonic lead guitar hook
        const mel = bar.melody[step];
        if (mel !== null) {
            if (isIntro || isOutro) {
                this.playCleanElectric(ctx, bus, midiToFreq(mel), time, stepSec * 3.2, 0.052, 0.14);
            } else {
                this.playRockLeadGuitar(ctx, bus, midiToFreq(mel), time, stepSec * 2.5, isChorus ? 0.064 : 0.052, 0.14);
            }
        }
    }

    private scheduleHardRock(
        ctx: AudioContext,
        bus: GainNode,
        bar: BarChord,
        step: number,
        time: number,
        stepSec: number,
        bctx: BarContext
    ): void {
        const isChorus = bar.section === 'CHORUS';
        const isBridge = bar.section === 'BRIDGE';
        const isIntro = bar.section === 'INTRO';
        const isOutro = bar.section === 'OUTRO';
        const riffMidi = bar.riff ? bar.riff[step] : (step % 2 === 0 ? bar.root : null);

        // Twin-guitar heavy crunch Hard-Rock riffing
        if (riffMidi !== null && !(bctx.isLastBar && step >= 10)) {
            const isOpen = (isChorus || isIntro) && (step === 0 || step === 6 || step === 12);
            const dur = isOpen ? stepSec * 4.8 : stepSec * 1.5;
            this.playRockPowerChord(ctx, bus, riffMidi, time, dur, isOpen ? 0.068 : 0.056, !isOpen, -0.3);
            // Second guitar slightly delayed on opposite channel for classic stadium crunch
            if (!isIntro || step === 0) {
                this.playRockPowerChord(ctx, bus, riffMidi, time + 0.007, dur * 0.95, isOpen ? 0.056 : 0.044, !isOpen, 0.3);
            }
            if (!isIntro) {
                this.playBass(ctx, bus, midiToFreq(riffMidi), time, stepSec * 1.9, 0.125, 'ROCK');
            }
        }

        // Stadium Hard-Rock Drums (Ride cymbal in Chorus, heavy tom fills!)
        if (!isIntro && !(isOutro && bctx.isLastBar)) {
            const kickSteps = isChorus ? [0, 3, 6, 8, 10, 14] : [0, 6, 8, 10];
            if (kickSteps.includes(step)) {
                this.playKick(ctx, bus, time, 0.18, 'ROCK');
            }
            if (step === 4 || step === 12) {
                this.playSnare(ctx, bus, time, 0.135);
            }
            if (step % 2 === 0) {
                if (isChorus || isBridge) {
                    this.playRide(ctx, bus, time, step % 4 === 0 ? 0.048 : 0.032, step % 4 === 0);
                } else {
                    this.playHiHat(ctx, bus, time, step === 14, step % 4 === 0 ? 0.044 : 0.028);
                }
            }
            if (bctx.isSectionStart && (isChorus || isBridge) && step === 0) {
                this.playCrash(ctx, bus, time, 0.08);
            }
            if (bctx.isFillBar && step >= 12) {
                const pitches = [225, 185, 148, 112];
                this.playTom(ctx, bus, time, pitches[step - 12], 0.115, ((step - 12) - 1.5) * 0.28);
            }
        }

        // Bluesy searing Hard-Rock Lead Guitar (takes center stage during Bridge solo!)
        const mel = bar.melody[step];
        if (mel !== null) {
            const vol = isBridge ? 0.076 : (isChorus ? 0.068 : 0.056);
            this.playRockLeadGuitar(ctx, bus, midiToFreq(mel), time, stepSec * 2.6, vol, isBridge ? 0.0 : 0.12);
        }
    }

    private scheduleElectroRock(
        ctx: AudioContext,
        bus: GainNode,
        bar: BarChord,
        step: number,
        time: number,
        stepSec: number,
        bctx: BarContext
    ): void {
        const isChorus = bar.section === 'CHORUS';
        const isBridge = bar.section === 'BRIDGE';
        const isSparse = bar.section === 'INTRO' || bar.section === 'OUTRO';

        // Relentless 16th-note pulsing electro-rock bassline!
        if (!(bctx.isLastBar && step >= 12)) {
            const bassMidi = (step % 4 === 2) ? bar.root + 12 : bar.root;
            const bassVol = isSparse ? 0.075 : (step % 4 === 0 ? 0.115 : 0.085);
            this.playBass(ctx, bus, midiToFreq(bassMidi), time, stepSec * 0.92, bassVol, 'SYNTH');
        }

        // Crunchy distorted guitar power stabs on strong beats & syncopations
        if (!isSparse && !isBridge && (step === 0 || step === 6 || step === 8 || (isChorus && step === 12))) {
            const isOpen = isChorus && (step === 0 || step === 8);
            this.playRockPowerChord(ctx, bus, bar.root, time, stepSec * (isOpen ? 4.2 : 1.7), isOpen ? 0.066 : 0.054, !isOpen, -0.2);
            if (isOpen) {
                this.playRockPowerChord(ctx, bus, bar.root, time + 0.007, stepSec * 4.0, 0.048, false, 0.22);
            }
        } else if (isBridge && step === 0) {
            this.playWarmPad(ctx, bus, midiToFreq(bar.chord[0]), time, stepSec * 15, 0.052);
            this.playWarmPad(ctx, bus, midiToFreq(bar.chord[2 % bar.chord.length]), time, stepSec * 15, 0.036);
        }

        // Turbocharged electro-rock drums + epic 16th snare build-up into Choruses!
        if (!isSparse) {
            if (!isBridge && (step === 0 || step === 3 || step === 8 || step === 10 || (isChorus && step === 14 && !bctx.isFillBar))) {
                this.playKick(ctx, bus, time, 0.175, 'ROCK');
            } else if (isBridge && step % 4 === 0) {
                this.playKick(ctx, bus, time, 0.135, 'PUNCH');
            }
            if (!isBridge && (step === 4 || step === 12)) {
                this.playSnare(ctx, bus, time, 0.13);
            }
            if (bctx.isFillBar && step >= 12) {
                this.playSnare(ctx, bus, time, 0.07 + (step - 12) * 0.022);
            }
            this.playHiHat(ctx, bus, time, isChorus && step === 14 && !bctx.isFillBar, step % 2 === 0 ? 0.036 : 0.018);
            if (step === 0 && (bctx.isSectionStart && isChorus)) {
                this.playCrash(ctx, bus, time, 0.076);
            }
        }

        // Electrifying unison Synth + Rock Lead heroic summit hook!
        const mel = bar.melody[step];
        if (mel !== null) {
            this.playSynthLead(ctx, bus, midiToFreq(mel), time, stepSec * 1.9, isChorus ? 0.064 : 0.054, -0.1);
            if (isChorus) {
                this.playRockLeadGuitar(ctx, bus, midiToFreq(mel), time + 0.004, stepSec * 2.0, 0.048, 0.16);
            }
        }
    }

    private scheduleHeavyMetal(
        ctx: AudioContext,
        bus: GainNode,
        bar: BarChord,
        step: number,
        time: number,
        stepSec: number,
        bctx: BarContext
    ): void {
        const isChorus = bar.section === 'CHORUS';
        const isBridge = bar.section === 'BRIDGE';
        const isIntro = bar.section === 'INTRO';
        const isOutro = bar.section === 'OUTRO';
        // Classic heavy metal gallop (8th + two 16ths) if no custom riff step
        const gallopSteps = [0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15];
        const riffMidi = bar.riff ? bar.riff[step] : (gallopSteps.includes(step) ? bar.root : null);

        // Twin stereo high-gain metal rhythm guitars (tight palm-muted gallop + wide open Chorus accents)
        if (riffMidi !== null && !(bctx.isLastBar && step >= 8)) {
            const isOpen = (isChorus || isOutro) && (step === 0 || step === 8);
            const dur = isOpen ? stepSec * 4.2 : stepSec * 1.15;
            this.playMetalPowerChord(ctx, bus, riffMidi, time, dur, isOpen ? 0.066 : 0.052, !isOpen, -0.42);
            this.playMetalPowerChord(ctx, bus, riffMidi, time + 0.006, dur * 0.95, isOpen ? 0.062 : 0.048, !isOpen, 0.42);
            if (!isIntro) {
                this.playBass(ctx, bus, midiToFreq(riffMidi), time, stepSec * 1.35, 0.125, 'ROCK');
            }
        }

        // Relentless Metal Double-Bass Drum Kit!
        if (!isIntro && !(isOutro && bctx.isLastBar)) {
            const doubleBass = isChorus || isBridge;
            if (doubleBass ? (step % 2 === 0 || step === 3 || step === 11) : (step === 0 || step === 2 || step === 6 || step === 8 || step === 10)) {
                this.playKick(ctx, bus, time, doubleBass ? 0.165 : 0.18, 'ROCK');
            }
            if (step === 4 || step === 12) {
                this.playSnare(ctx, bus, time, 0.14);
            }
            if (step % 2 === 0) {
                if (isChorus || isBridge) {
                    this.playRide(ctx, bus, time, step % 4 === 0 ? 0.052 : 0.032, step % 4 === 0);
                } else {
                    this.playHiHat(ctx, bus, time, step === 14, step % 4 === 0 ? 0.046 : 0.03);
                }
            }
            if ((bctx.isSectionStart && (isChorus || isBridge) && step === 0) || (isChorus && step === 0 && bctx.barIdx % 2 === 0)) {
                this.playCrash(ctx, bus, time, 0.082);
            }
            if (bctx.isFillBar && step >= 12) {
                const pitches = [240, 195, 152, 110];
                this.playTom(ctx, bus, time, pitches[step - 12], 0.125, ((step - 12) - 1.5) * 0.3);
            }
        } else if (isIntro && step === 0) {
            this.playCrash(ctx, bus, time, 0.07);
        }

        // Blistering harmonic-minor Metal Shred Lead Guitar!
        const mel = bar.melody[step];
        if (mel !== null) {
            const vol = isBridge ? 0.072 : (isChorus ? 0.064 : 0.054);
            this.playMetalLead(ctx, bus, midiToFreq(mel), time, stepSec * 2.1, vol, isBridge ? 0.0 : 0.14);
        }
    }

    private schedulePowerMetal(
        ctx: AudioContext,
        bus: GainNode,
        bar: BarChord,
        step: number,
        time: number,
        stepSec: number,
        bctx: BarContext
    ): void {
        const isChorus = bar.section === 'CHORUS';
        const isBridge = bar.section === 'BRIDGE';
        const isIntro = bar.section === 'INTRO';
        const isOutro = bar.section === 'OUTRO';
        const gallopSteps = [0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15];
        const riffMidi = bar.riff ? bar.riff[step] : (gallopSteps.includes(step) ? bar.root : null);

        // Epic Symphonic Orchestral String Wall underneath the Power Metal guitars!
        if (step === 0) {
            const dur = stepSec * 15.2;
            this.playBowedString(ctx, bus, midiToFreq(bar.chord[0]), time, dur, isChorus ? 0.044 : 0.032, -0.35, false);
            this.playBowedString(ctx, bus, midiToFreq(bar.chord[2 % bar.chord.length]), time + 0.01, dur, isChorus ? 0.04 : 0.028, 0.35, false);
        }

        // Blazing stereo Power-Metal gallop guitars
        if (!isIntro && riffMidi !== null && !(bctx.isLastBar && step >= 8)) {
            const isOpen = isChorus && (step === 0 || step === 8);
            const dur = isOpen ? stepSec * 4.0 : stepSec * 1.1;
            this.playMetalPowerChord(ctx, bus, riffMidi, time, dur, isOpen ? 0.06 : 0.048, !isOpen, -0.44);
            this.playMetalPowerChord(ctx, bus, riffMidi, time + 0.005, dur * 0.95, isOpen ? 0.056 : 0.044, !isOpen, 0.44);
            this.playBass(ctx, bus, midiToFreq(riffMidi), time, stepSec * 1.3, 0.12, 'ROCK');
        }

        // Full 16th-note Power-Metal Double-Kick Engine!
        if (!isIntro && !(isOutro && bctx.isLastBar)) {
            if (isChorus || isBridge || step % 2 === 0) {
                this.playKick(ctx, bus, time, (step % 4 === 0) ? 0.165 : 0.125, 'ROCK');
            }
            if (step === 4 || step === 12) {
                this.playSnare(ctx, bus, time, 0.138);
            }
            if (step % 2 === 0) {
                this.playRide(ctx, bus, time, step % 4 === 0 ? 0.048 : 0.028, step % 4 === 0);
            }
            if ((bctx.isSectionStart && step === 0) || (isChorus && step === 0 && bctx.barIdx % 2 === 0)) {
                this.playCrash(ctx, bus, time, 0.084);
            }
            if (bctx.isFillBar && step >= 12) {
                const pitches = [250, 200, 155, 112];
                this.playTom(ctx, bus, time, pitches[step - 12], 0.12, ((step - 12) - 1.5) * 0.32);
            }
        }

        // Heroic Twin-Lead Shred Guitar + Bright Symphonic Synth Harmony!
        const mel = bar.melody[step];
        if (mel !== null) {
            this.playMetalLead(ctx, bus, midiToFreq(mel), time, stepSec * 2.0, isChorus ? 0.062 : 0.052, -0.16);
            if (isChorus || isBridge || isIntro) {
                // Classic Iron Maiden / Power Metal twin-lead harmony (synth bright sheen!)
                this.playSynthLead(ctx, bus, midiToFreq(mel), time + 0.004, stepSec * 2.0, 0.042, 0.2);
            }
        }
    }

    // =========================================================================
    // PROCEDURAL SYNTHESIZER VOICES
    // =========================================================================

    private playAcousticPluck(
        ctx: AudioContext,
        bus: GainNode,
        freq: number,
        time: number,
        pan: number,
        volume: number,
        decaySec: number
    ): void {
        try {
            const osc = ctx.createOscillator();
            const harm = ctx.createOscillator();
            const harmGain = ctx.createGain();
            const filter = ctx.createBiquadFilter();
            const gain = ctx.createGain();
            const panner = ctx.createStereoPanner();

            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, time);
            harm.type = 'sine';
            harm.frequency.setValueAtTime(freq * 2, time);
            harmGain.gain.value = 0.24;

            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(2400, time);
            filter.frequency.exponentialRampToValueAtTime(460, time + decaySec * 0.85);

            gain.gain.setValueAtTime(0.0005, time);
            gain.gain.linearRampToValueAtTime(volume, time + 0.012);
            gain.gain.exponentialRampToValueAtTime(0.0005, time + decaySec);
            panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));

            osc.connect(filter);
            harm.connect(harmGain);
            harmGain.connect(filter);
            filter.connect(gain);
            gain.connect(panner);
            panner.connect(bus);

            osc.start(time);
            harm.start(time);
            osc.stop(time + decaySec + 0.03);
            harm.stop(time + decaySec + 0.03);
        } catch { }
    }

    private playAcousticStrum(
        ctx: AudioContext,
        bus: GainNode,
        chordMidis: readonly number[],
        time: number,
        upstroke: boolean,
        volume: number
    ): void {
        const order = upstroke ? [...chordMidis].reverse() : chordMidis;
        order.forEach((midi, idx) => {
            const pan = ((idx / Math.max(1, order.length - 1)) - 0.5) * 0.35;
            this.playAcousticPluck(ctx, bus, midiToFreq(midi), time + idx * 0.011, pan, volume * 0.65, 0.42);
        });
    }

    /**
     * Expressive felt concert piano with warm soft-hammer transient & gently detuned unison strings.
     */
    private playPianoVoice(
        ctx: AudioContext,
        bus: GainNode,
        freq: number,
        time: number,
        duration: number,
        volume: number,
        pan: number
    ): void {
        try {
            const osc1 = ctx.createOscillator();
            const osc2 = ctx.createOscillator();
            const overtone = ctx.createOscillator();
            const overGain = ctx.createGain();
            const filter = ctx.createBiquadFilter();
            const gain = ctx.createGain();
            const panner = ctx.createStereoPanner();

            osc1.type = 'triangle';
            osc1.frequency.setValueAtTime(freq, time);
            osc2.type = 'sine';
            osc2.frequency.setValueAtTime(freq * 1.0018, time);
            overtone.type = 'sine';
            overtone.frequency.setValueAtTime(freq * 2, time);
            overGain.gain.setValueAtTime(0.28, time);
            overGain.gain.exponentialRampToValueAtTime(0.02, time + Math.min(duration * 0.6, 0.45));

            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(Math.min(3400, freq * 5.5), time);
            filter.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.4), time + duration);

            gain.gain.setValueAtTime(0.0005, time);
            gain.gain.linearRampToValueAtTime(volume, time + 0.009);
            gain.gain.exponentialRampToValueAtTime(volume * 0.42, time + Math.min(0.28, duration * 0.35));
            gain.gain.exponentialRampToValueAtTime(0.0005, time + duration);
            panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));

            osc1.connect(filter);
            osc2.connect(filter);
            overtone.connect(overGain);
            overGain.connect(filter);
            filter.connect(gain);
            gain.connect(panner);
            panner.connect(bus);

            osc1.start(time);
            osc2.start(time);
            overtone.start(time);
            osc1.stop(time + duration + 0.04);
            osc2.stop(time + duration + 0.04);
            overtone.stop(time + duration + 0.04);
        } catch { }
    }

    /**
     * Sweeping bowed orchestral strings / expressive solo violin & cello with slow bow attack & vibrato.
     */
    private playBowedString(
        ctx: AudioContext,
        bus: GainNode,
        freq: number,
        time: number,
        duration: number,
        volume: number,
        pan: number,
        isSolo: boolean
    ): void {
        try {
            const osc1 = ctx.createOscillator();
            const osc2 = ctx.createOscillator();
            const vib = ctx.createOscillator();
            const vibGain = ctx.createGain();
            const filter = ctx.createBiquadFilter();
            const gain = ctx.createGain();
            const panner = ctx.createStereoPanner();

            osc1.type = 'sawtooth';
            osc1.frequency.setValueAtTime(freq, time);
            osc2.type = 'sawtooth';
            osc2.frequency.setValueAtTime(freq * (isSolo ? 1.0022 : 1.0045), time);

            vib.type = 'sine';
            vib.frequency.setValueAtTime(isSolo ? 5.6 : 4.8, time);
            vibGain.gain.setValueAtTime(freq * (isSolo ? 0.0075 : 0.004), time);

            filter.type = 'lowpass';
            filter.Q.value = isSolo ? 1.5 : 0.9;
            filter.frequency.setValueAtTime(isSolo ? 2250 : 1420, time);
            filter.frequency.linearRampToValueAtTime(isSolo ? 1700 : 1100, time + duration);

            const attack = isSolo ? Math.min(0.11, duration * 0.28) : Math.min(0.28, duration * 0.35);
            const releaseStart = Math.max(time + attack + 0.02, time + duration * 0.72);
            gain.gain.setValueAtTime(0.0005, time);
            gain.gain.linearRampToValueAtTime(volume, time + attack);
            gain.gain.setValueAtTime(volume * 0.9, releaseStart);
            gain.gain.exponentialRampToValueAtTime(0.0005, time + duration);
            panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));

            vib.connect(vibGain);
            vibGain.connect(osc1.frequency);
            osc1.connect(filter);
            osc2.connect(filter);
            filter.connect(gain);
            gain.connect(panner);
            panner.connect(bus);

            osc1.start(time);
            osc2.start(time);
            vib.start(time);
            osc1.stop(time + duration + 0.05);
            osc2.stop(time + duration + 0.05);
            vib.stop(time + duration + 0.05);
        } catch { }
    }

    /**
     * Bright chorus-tinged clean electric guitar for Indie-Pop riffs & atmospheric Rock intros.
     */
    private playCleanElectric(
        ctx: AudioContext,
        bus: GainNode,
        freq: number,
        time: number,
        duration: number,
        volume: number,
        pan: number
    ): void {
        try {
            const osc1 = ctx.createOscillator();
            const osc2 = ctx.createOscillator();
            const filter = ctx.createBiquadFilter();
            const gain = ctx.createGain();
            const panner = ctx.createStereoPanner();

            osc1.type = 'triangle';
            osc1.frequency.setValueAtTime(freq, time);
            osc2.type = 'sawtooth';
            osc2.frequency.setValueAtTime(freq * 1.003, time);

            filter.type = 'lowpass';
            filter.Q.value = 1.4;
            filter.frequency.setValueAtTime(3200, time);
            filter.frequency.exponentialRampToValueAtTime(880, time + duration);

            gain.gain.setValueAtTime(0.0005, time);
            gain.gain.linearRampToValueAtTime(volume, time + 0.007);
            gain.gain.exponentialRampToValueAtTime(0.0005, time + duration);
            panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));

            osc1.connect(filter);
            osc2.connect(filter);
            filter.connect(gain);
            gain.connect(panner);
            panner.connect(bus);

            osc1.start(time);
            osc2.start(time);
            osc1.stop(time + duration + 0.03);
            osc2.stop(time + duration + 0.03);
        } catch { }
    }

    private playRhodesVoice(
        ctx: AudioContext,
        bus: GainNode,
        freq: number,
        time: number,
        duration: number,
        volume: number,
        pan: number
    ): void {
        try {
            const carrier = ctx.createOscillator();
            const tineMod = ctx.createOscillator();
            const tineGain = ctx.createGain();
            const filter = ctx.createBiquadFilter();
            const gain = ctx.createGain();
            const panner = ctx.createStereoPanner();

            carrier.type = 'sine';
            carrier.frequency.setValueAtTime(freq, time);

            // Subtle FM bell tine attack characteristic of classic Rhodes electric pianos
            tineMod.type = 'sine';
            tineMod.frequency.setValueAtTime(freq * 4, time);
            tineGain.gain.setValueAtTime(freq * 0.55, time);
            tineGain.gain.exponentialRampToValueAtTime(0.01, time + 0.16);

            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(1650, time);
            filter.frequency.exponentialRampToValueAtTime(620, time + duration);

            gain.gain.setValueAtTime(0.0005, time);
            gain.gain.linearRampToValueAtTime(volume, time + 0.014);
            gain.gain.exponentialRampToValueAtTime(0.0005, time + duration);
            panner.pan.value = Math.max(-0.8, Math.min(0.8, pan));

            tineMod.connect(tineGain);
            tineGain.connect(carrier.frequency);
            carrier.connect(filter);
            filter.connect(gain);
            gain.connect(panner);
            panner.connect(bus);

            carrier.start(time);
            tineMod.start(time);
            carrier.stop(time + duration + 0.04);
            tineMod.stop(time + duration + 0.04);
        } catch { }
    }

    private playWarmPad(
        ctx: AudioContext,
        bus: GainNode,
        freq: number,
        time: number,
        duration: number,
        volume: number
    ): void {
        try {
            const osc1 = ctx.createOscillator();
            const osc2 = ctx.createOscillator();
            const filter = ctx.createBiquadFilter();
            const gain = ctx.createGain();

            osc1.type = 'triangle';
            osc1.frequency.setValueAtTime(freq, time);
            osc2.type = 'sine';
            osc2.frequency.setValueAtTime(freq * 1.004, time);

            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(540, time);

            gain.gain.setValueAtTime(0.0005, time);
            gain.gain.linearRampToValueAtTime(volume, time + 0.32);
            gain.gain.exponentialRampToValueAtTime(0.0005, time + duration);

            osc1.connect(filter);
            osc2.connect(filter);
            filter.connect(gain);
            gain.connect(bus);

            osc1.start(time);
            osc2.start(time);
            osc1.stop(time + duration + 0.05);
            osc2.stop(time + duration + 0.05);
        } catch { }
    }

    private playAiryFlute(
        ctx: AudioContext,
        bus: GainNode,
        freq: number,
        time: number,
        duration: number,
        volume: number,
        pan: number
    ): void {
        try {
            const osc = ctx.createOscillator();
            const vib = ctx.createOscillator();
            const vibGain = ctx.createGain();
            const filter = ctx.createBiquadFilter();
            const gain = ctx.createGain();
            const panner = ctx.createStereoPanner();

            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, time);

            vib.type = 'sine';
            vib.frequency.setValueAtTime(5.2, time);
            vibGain.gain.setValueAtTime(freq * 0.008, time);

            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(2200, time);

            gain.gain.setValueAtTime(0.0005, time);
            gain.gain.linearRampToValueAtTime(volume, time + 0.045);
            gain.gain.exponentialRampToValueAtTime(0.0005, time + duration);
            panner.pan.value = Math.max(-0.8, Math.min(0.8, pan));

            vib.connect(vibGain);
            vibGain.connect(osc.frequency);
            osc.connect(filter);
            filter.connect(gain);
            gain.connect(panner);
            panner.connect(bus);

            osc.start(time);
            vib.start(time);
            osc.stop(time + duration + 0.04);
            vib.stop(time + duration + 0.04);
        } catch { }
    }

    private playSynthPluck(
        ctx: AudioContext,
        bus: GainNode,
        freq: number,
        time: number,
        duration: number,
        volume: number,
        pan: number
    ): void {
        try {
            const osc = ctx.createOscillator();
            const filter = ctx.createBiquadFilter();
            const gain = ctx.createGain();
            const panner = ctx.createStereoPanner();

            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(freq, time);

            filter.type = 'lowpass';
            filter.Q.value = 2.2;
            filter.frequency.setValueAtTime(3200, time);
            filter.frequency.exponentialRampToValueAtTime(650, time + duration);

            gain.gain.setValueAtTime(0.0005, time);
            gain.gain.linearRampToValueAtTime(volume, time + 0.008);
            gain.gain.exponentialRampToValueAtTime(0.0005, time + duration);
            panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));

            osc.connect(filter);
            filter.connect(gain);
            gain.connect(panner);
            panner.connect(bus);

            osc.start(time);
            osc.stop(time + duration + 0.02);
        } catch { }
    }

    private playSynthLead(
        ctx: AudioContext,
        bus: GainNode,
        freq: number,
        time: number,
        duration: number,
        volume: number,
        pan: number
    ): void {
        try {
            const osc1 = ctx.createOscillator();
            const osc2 = ctx.createOscillator();
            const filter = ctx.createBiquadFilter();
            const gain = ctx.createGain();
            const panner = ctx.createStereoPanner();

            osc1.type = 'sawtooth';
            osc1.frequency.setValueAtTime(freq, time);
            osc2.type = 'square';
            osc2.frequency.setValueAtTime(freq * 1.005, time);

            filter.type = 'lowpass';
            filter.Q.value = 1.6;
            filter.frequency.setValueAtTime(3400, time);
            filter.frequency.exponentialRampToValueAtTime(1200, time + duration);

            gain.gain.setValueAtTime(0.0005, time);
            gain.gain.linearRampToValueAtTime(volume, time + 0.012);
            gain.gain.exponentialRampToValueAtTime(0.0005, time + duration);
            panner.pan.value = Math.max(-0.8, Math.min(0.8, pan));

            osc1.connect(filter);
            osc2.connect(filter);
            filter.connect(gain);
            gain.connect(panner);
            panner.connect(bus);

            osc1.start(time);
            osc2.start(time);
            osc1.stop(time + duration + 0.03);
            osc2.stop(time + duration + 0.03);
        } catch { }
    }

    /**
     * Authentic soft-clipped WaveShaper electric power-chord guitar (Root + 5th + Octave)
     * through a dedicated speaker-cabinet highpass/lowpass filter for fat crunch without digital harshness.
     */
    private playRockPowerChord(
        ctx: AudioContext,
        bus: GainNode,
        rootMidi: number,
        time: number,
        duration: number,
        volume: number,
        palmMuted: boolean,
        pan: number
    ): void {
        try {
            const intervals = [0, 7, 12];
            const preMix = ctx.createGain();
            preMix.gain.value = palmMuted ? 0.55 : 0.72;

            const shaper = ctx.createWaveShaper();
            shaper.curve = (palmMuted ? this.rockDriveCurve : this.electroDriveCurve) ?? makeOverdriveCurve(26);
            shaper.oversample = '2x';

            const hp = ctx.createBiquadFilter();
            hp.type = 'highpass';
            hp.frequency.setValueAtTime(130, time);

            const cab = ctx.createBiquadFilter();
            cab.type = 'lowpass';
            cab.Q.value = 1.1;
            cab.frequency.setValueAtTime(palmMuted ? 1250 : 2550, time);
            cab.frequency.exponentialRampToValueAtTime(palmMuted ? 520 : 1450, time + duration);

            const gain = ctx.createGain();
            gain.gain.setValueAtTime(0.0005, time);
            gain.gain.linearRampToValueAtTime(volume, time + 0.008);
            gain.gain.exponentialRampToValueAtTime(0.0005, time + duration);

            const panner = ctx.createStereoPanner();
            panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));

            preMix.connect(shaper);
            shaper.connect(hp);
            hp.connect(cab);
            cab.connect(gain);
            gain.connect(panner);
            panner.connect(bus);

            intervals.forEach((semi, idx) => {
                const osc = ctx.createOscillator();
                osc.type = 'sawtooth';
                const f = midiToFreq(rootMidi + semi) * (1 + (idx - 1) * 0.0028);
                osc.frequency.setValueAtTime(f, time);
                osc.connect(preMix);
                osc.start(time);
                osc.stop(time + duration + 0.03);
            });
        } catch { }
    }

    /**
     * High-gain scooped-mid Metal rhythm guitar (drive=56 + mid-scoop EQ + tight cabinet filter)
     * for razor-sharp palm-muted gallops & thunderous open metal power chords.
     */
    private playMetalPowerChord(
        ctx: AudioContext,
        bus: GainNode,
        rootMidi: number,
        time: number,
        duration: number,
        volume: number,
        palmMuted: boolean,
        pan: number
    ): void {
        try {
            const intervals = [0, 7, 12];
            const preMix = ctx.createGain();
            preMix.gain.value = palmMuted ? 0.65 : 0.85;

            const shaper = ctx.createWaveShaper();
            shaper.curve = this.metalDriveCurve ?? makeOverdriveCurve(56);
            shaper.oversample = '2x';

            const hp = ctx.createBiquadFilter();
            hp.type = 'highpass';
            hp.frequency.setValueAtTime(115, time);

            // Signature scooped-mid metal cabinet tone
            const scoop = ctx.createBiquadFilter();
            scoop.type = 'peaking';
            scoop.frequency.setValueAtTime(720, time);
            scoop.Q.value = 1.2;
            scoop.gain.setValueAtTime(-5.5, time);

            const cab = ctx.createBiquadFilter();
            cab.type = 'lowpass';
            cab.Q.value = 1.3;
            cab.frequency.setValueAtTime(palmMuted ? 1150 : 2850, time);
            cab.frequency.exponentialRampToValueAtTime(palmMuted ? 460 : 1650, time + duration);

            const gain = ctx.createGain();
            gain.gain.setValueAtTime(0.0005, time);
            gain.gain.linearRampToValueAtTime(volume, time + 0.005);
            gain.gain.exponentialRampToValueAtTime(0.0005, time + duration);

            const panner = ctx.createStereoPanner();
            panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));

            preMix.connect(shaper);
            shaper.connect(hp);
            hp.connect(scoop);
            scoop.connect(cab);
            cab.connect(gain);
            gain.connect(panner);
            panner.connect(bus);

            intervals.forEach((semi, idx) => {
                const osc = ctx.createOscillator();
                osc.type = 'sawtooth';
                const f = midiToFreq(rootMidi + semi) * (1 + (idx - 1) * 0.0032);
                osc.frequency.setValueAtTime(f, time);
                osc.connect(preMix);
                osc.start(time);
                osc.stop(time + duration + 0.03);
            });
        } catch { }
    }

    private playRockLeadGuitar(
        ctx: AudioContext,
        bus: GainNode,
        freq: number,
        time: number,
        duration: number,
        volume: number,
        pan: number
    ): void {
        try {
            const osc = ctx.createOscillator();
            const vib = ctx.createOscillator();
            const vibGain = ctx.createGain();
            const shaper = ctx.createWaveShaper();
            const cab = ctx.createBiquadFilter();
            const gain = ctx.createGain();
            const panner = ctx.createStereoPanner();

            osc.type = 'sawtooth';
            // Subtle expressive guitar hammer-on / slide-in
            osc.frequency.setValueAtTime(freq * 0.985, time);
            osc.frequency.exponentialRampToValueAtTime(freq, time + 0.025);

            vib.type = 'sine';
            vib.frequency.setValueAtTime(5.8, time);
            vibGain.gain.setValueAtTime(freq * 0.009, time);

            shaper.curve = this.rockDriveCurve ?? makeOverdriveCurve(26);
            shaper.oversample = '2x';

            cab.type = 'bandpass';
            cab.frequency.setValueAtTime(1600, time);
            cab.Q.value = 0.75;

            gain.gain.setValueAtTime(0.0005, time);
            gain.gain.linearRampToValueAtTime(volume, time + 0.012);
            gain.gain.exponentialRampToValueAtTime(0.0005, time + duration);
            panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));

            vib.connect(vibGain);
            vibGain.connect(osc.frequency);
            osc.connect(shaper);
            shaper.connect(cab);
            cab.connect(gain);
            gain.connect(panner);
            panner.connect(bus);

            osc.start(time);
            vib.start(time);
            osc.stop(time + duration + 0.04);
            vib.stop(time + duration + 0.04);
        } catch { }
    }

    /**
     * Searing high-gain Metal shred lead guitar with singing midrange focus & fast vibrato.
     */
    private playMetalLead(
        ctx: AudioContext,
        bus: GainNode,
        freq: number,
        time: number,
        duration: number,
        volume: number,
        pan: number
    ): void {
        try {
            const osc = ctx.createOscillator();
            const vib = ctx.createOscillator();
            const vibGain = ctx.createGain();
            const shaper = ctx.createWaveShaper();
            const presence = ctx.createBiquadFilter();
            const lp = ctx.createBiquadFilter();
            const gain = ctx.createGain();
            const panner = ctx.createStereoPanner();

            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(freq * 0.988, time);
            osc.frequency.exponentialRampToValueAtTime(freq, time + 0.018);

            vib.type = 'sine';
            vib.frequency.setValueAtTime(6.4, time);
            vibGain.gain.setValueAtTime(freq * 0.01, time);

            shaper.curve = this.metalDriveCurve ?? makeOverdriveCurve(56);
            shaper.oversample = '2x';

            presence.type = 'peaking';
            presence.frequency.setValueAtTime(1950, time);
            presence.Q.value = 1.4;
            presence.gain.setValueAtTime(5.0, time);

            lp.type = 'lowpass';
            lp.frequency.setValueAtTime(3200, time);

            gain.gain.setValueAtTime(0.0005, time);
            gain.gain.linearRampToValueAtTime(volume, time + 0.009);
            gain.gain.exponentialRampToValueAtTime(0.0005, time + duration);
            panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));

            vib.connect(vibGain);
            vibGain.connect(osc.frequency);
            osc.connect(shaper);
            shaper.connect(presence);
            presence.connect(lp);
            lp.connect(gain);
            gain.connect(panner);
            panner.connect(bus);

            osc.start(time);
            vib.start(time);
            osc.stop(time + duration + 0.04);
            vib.stop(time + duration + 0.04);
        } catch { }
    }

    private playBass(
        ctx: AudioContext,
        bus: GainNode,
        freq: number,
        time: number,
        duration: number,
        volume: number,
        kind: 'SUB' | 'WARM' | 'SYNTH' | 'ROCK'
    ): void {
        try {
            const osc = ctx.createOscillator();
            const filter = ctx.createBiquadFilter();
            const gain = ctx.createGain();

            osc.type = kind === 'SUB' ? 'sine' : (kind === 'WARM' ? 'triangle' : 'sawtooth');
            osc.frequency.setValueAtTime(freq, time);

            filter.type = 'lowpass';
            const cutoff = kind === 'SUB' ? 280 : (kind === 'WARM' ? 520 : (kind === 'ROCK' ? 980 : 1250));
            filter.frequency.setValueAtTime(cutoff, time);
            filter.frequency.exponentialRampToValueAtTime(Math.max(180, cutoff * 0.45), time + duration);

            gain.gain.setValueAtTime(0.0005, time);
            gain.gain.linearRampToValueAtTime(volume, time + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.0005, time + duration);

            osc.connect(filter);
            filter.connect(gain);
            gain.connect(bus);

            osc.start(time);
            osc.stop(time + duration + 0.03);
        } catch { }
    }

    // =========================================================================
    // SYNTHESIZED DRUM KIT
    // =========================================================================

    private playKick(ctx: AudioContext, bus: GainNode, time: number, volume: number, style: 'SOFT' | 'PUNCH' | 'ROCK'): void {
        try {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';

            const startHz = style === 'SOFT' ? 108 : (style === 'PUNCH' ? 142 : 162);
            const endHz = style === 'SOFT' ? 44 : 40;
            const decay = style === 'SOFT' ? 0.16 : (style === 'PUNCH' ? 0.19 : 0.21);

            osc.frequency.setValueAtTime(startHz, time);
            osc.frequency.exponentialRampToValueAtTime(endHz, time + 0.085);

            gain.gain.setValueAtTime(0.001, time);
            gain.gain.linearRampToValueAtTime(volume, time + 0.005);
            gain.gain.exponentialRampToValueAtTime(0.0005, time + decay);

            osc.connect(gain);
            gain.connect(bus);
            osc.start(time);
            osc.stop(time + decay + 0.02);
        } catch { }
    }

    private playSnare(ctx: AudioContext, bus: GainNode, time: number, volume: number): void {
        if (!this.whiteNoiseBuffer) return;
        try {
            // Snare wire snap
            const noise = ctx.createBufferSource();
            noise.buffer = this.whiteNoiseBuffer;
            const bp = ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime(1850, time);
            bp.Q.value = 0.8;
            const nGain = ctx.createGain();
            nGain.gain.setValueAtTime(volume, time);
            nGain.gain.exponentialRampToValueAtTime(0.0008, time + 0.16);
            noise.connect(bp);
            bp.connect(nGain);
            nGain.connect(bus);
            noise.start(time);
            noise.stop(time + 0.18);

            // Drum shell tone
            const body = ctx.createOscillator();
            const bGain = ctx.createGain();
            body.type = 'triangle';
            body.frequency.setValueAtTime(195, time);
            body.frequency.exponentialRampToValueAtTime(112, time + 0.09);
            bGain.gain.setValueAtTime(volume * 0.72, time);
            bGain.gain.exponentialRampToValueAtTime(0.0008, time + 0.11);
            body.connect(bGain);
            bGain.connect(bus);
            body.start(time);
            body.stop(time + 0.13);
        } catch { }
    }

    private playTom(ctx: AudioContext, bus: GainNode, time: number, startHz: number, volume: number, pan: number): void {
        try {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const panner = ctx.createStereoPanner();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(startHz, time);
            osc.frequency.exponentialRampToValueAtTime(Math.max(52, startHz * 0.52), time + 0.19);

            gain.gain.setValueAtTime(0.001, time);
            gain.gain.linearRampToValueAtTime(volume, time + 0.005);
            gain.gain.exponentialRampToValueAtTime(0.0005, time + 0.24);
            panner.pan.value = Math.max(-0.8, Math.min(0.8, pan));

            osc.connect(gain);
            gain.connect(panner);
            panner.connect(bus);
            osc.start(time);
            osc.stop(time + 0.26);
        } catch { }
    }

    private playRimshot(ctx: AudioContext, bus: GainNode, time: number, volume: number): void {
        try {
            const osc = ctx.createOscillator();
            const filter = ctx.createBiquadFilter();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(520, time);
            osc.frequency.exponentialRampToValueAtTime(240, time + 0.035);
            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(1150, time);
            gain.gain.setValueAtTime(volume, time);
            gain.gain.exponentialRampToValueAtTime(0.0008, time + 0.045);
            osc.connect(filter);
            filter.connect(gain);
            gain.connect(bus);
            osc.start(time);
            osc.stop(time + 0.06);
        } catch { }
    }

    private playClapOrRim(ctx: AudioContext, bus: GainNode, time: number, volume: number): void {
        if (!this.whiteNoiseBuffer) return;
        try {
            const noise = ctx.createBufferSource();
            noise.buffer = this.whiteNoiseBuffer;
            const bp = ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime(1450, time);
            bp.Q.value = 1.4;
            const gain = ctx.createGain();
            gain.gain.setValueAtTime(volume, time);
            gain.gain.exponentialRampToValueAtTime(0.0008, time + 0.11);
            noise.connect(bp);
            bp.connect(gain);
            gain.connect(bus);
            noise.start(time);
            noise.stop(time + 0.12);
        } catch { }
    }

    private playHiHat(ctx: AudioContext, bus: GainNode, time: number, open: boolean, volume: number): void {
        if (!this.whiteNoiseBuffer) return;
        try {
            const noise = ctx.createBufferSource();
            noise.buffer = this.whiteNoiseBuffer;
            const hp = ctx.createBiquadFilter();
            hp.type = 'highpass';
            hp.frequency.setValueAtTime(7200, time);
            const gain = ctx.createGain();
            const decay = open ? 0.24 : 0.048;
            gain.gain.setValueAtTime(volume, time);
            gain.gain.exponentialRampToValueAtTime(0.0005, time + decay);
            noise.connect(hp);
            hp.connect(gain);
            gain.connect(bus);
            noise.start(time);
            noise.stop(time + decay + 0.02);
        } catch { }
    }

    private playRide(ctx: AudioContext, bus: GainNode, time: number, volume: number, accent: boolean): void {
        if (!this.whiteNoiseBuffer) return;
        try {
            const decay = accent ? 0.48 : 0.28;
            const noise = ctx.createBufferSource();
            noise.buffer = this.whiteNoiseBuffer;
            const bp = ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime(6400, time);
            bp.Q.value = 1.6;
            const nGain = ctx.createGain();
            nGain.gain.setValueAtTime(volume, time);
            nGain.gain.exponentialRampToValueAtTime(0.0005, time + decay);
            noise.connect(bp);
            bp.connect(nGain);
            nGain.connect(bus);
            noise.start(time);
            noise.stop(time + decay + 0.02);

            // Subtle shimmering bronze bell ping
            const bell = ctx.createOscillator();
            const bGain = ctx.createGain();
            bell.type = 'triangle';
            bell.frequency.setValueAtTime(accent ? 3340 : 2960, time);
            bGain.gain.setValueAtTime(volume * 0.28, time);
            bGain.gain.exponentialRampToValueAtTime(0.0005, time + 0.14);
            bell.connect(bGain);
            bGain.connect(bus);
            bell.start(time);
            bell.stop(time + 0.16);
        } catch { }
    }

    private playShaker(ctx: AudioContext, bus: GainNode, time: number, volume: number): void {
        if (!this.whiteNoiseBuffer) return;
        try {
            const noise = ctx.createBufferSource();
            noise.buffer = this.whiteNoiseBuffer;
            const bp = ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime(5600, time);
            bp.Q.value = 1.8;
            const gain = ctx.createGain();
            gain.gain.setValueAtTime(0.0005, time);
            gain.gain.linearRampToValueAtTime(volume, time + 0.012);
            gain.gain.exponentialRampToValueAtTime(0.0005, time + 0.065);
            noise.connect(bp);
            bp.connect(gain);
            gain.connect(bus);
            noise.start(time);
            noise.stop(time + 0.08);
        } catch { }
    }

    private playCrash(ctx: AudioContext, bus: GainNode, time: number, volume: number): void {
        if (!this.whiteNoiseBuffer) return;
        try {
            const noise = ctx.createBufferSource();
            noise.buffer = this.whiteNoiseBuffer;
            const hp = ctx.createBiquadFilter();
            hp.type = 'highpass';
            hp.frequency.setValueAtTime(4400, time);
            const gain = ctx.createGain();
            gain.gain.setValueAtTime(volume, time);
            gain.gain.exponentialRampToValueAtTime(0.0005, time + 0.95);
            noise.connect(hp);
            hp.connect(gain);
            gain.connect(bus);
            noise.start(time);
            noise.stop(time + 1.0);
        } catch { }
    }
}

import { tr } from '../i18n/i18n';
import type { AudioContextManager } from './AudioContextManager';

export type TrailMusicMood = 'CALM' | 'CHILL' | 'HAPPY' | 'UPBEAT' | 'ROCK' | 'ENERGY';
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

interface BarChord {
    /** Root MIDI note for bass & power chords (e.g., 40 = E2, 45 = A2). */
    readonly root: number;
    /** Voicing MIDI notes for pads, Rhodes, acoustic strums, arps. */
    readonly chord: readonly number[];
    /** 16th-note melody step array (length 16, null = rest). */
    readonly melody: readonly (number | null)[];
    /** Optional secondary lead/arp/strum accent pattern (16 steps). */
    readonly riff?: readonly (number | null)[];
    /** True on high-energy chorus bars (opens up rock guitar filter & triggers crash). */
    readonly chorus?: boolean;
}

interface TrailTrackDef {
    readonly id: string;
    readonly titleDe: string;
    readonly titleEn: string;
    readonly shortDe: string;
    readonly shortEn: string;
    readonly mood: TrailMusicMood;
    readonly moodDe: string;
    readonly moodEn: string;
    readonly bpm: number;
    /** Subtle swing amount (0 = straight, 0.18 = cozy lo-fi pocket). */
    readonly swing: number;
    readonly style: 'ACOUSTIC_CALM' | 'LOFI_CHILL' | 'HAPPY_FOLK' | 'SYNTH_POP' | 'INDIE_ROCK' | 'ELECTRO_ROCK';
    readonly loopsBeforeAutoNext: number;
    readonly bars: readonly BarChord[];
}

function midiToFreq(midi: number): number {
    return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * 6 genuinely distinct, multi-section procedural tracks spanning the entire Rush & Rest spectrum:
 * 1. Calm Sunrise Acoustic  ->  2. Cozy Lo-Fi Chill  ->  3. Happy Folk  ->
 * 4. Upbeat Synth-Pop  ->  5. Driving Indie-Rock  ->  6. High-Energy Electro-Rock!
 */
export const TRAIL_TRACK_DEFS: readonly TrailTrackDef[] = [
    // =========================================================================
    // 1. MORGENLICHT — Calm Fingerpicked Acoustic & Airy Dawn Flute (78 BPM)
    // =========================================================================
    {
        id: 'morgenlicht',
        titleDe: 'Morgenlicht',
        titleEn: 'Morning Light',
        shortDe: 'MORGENLICHT',
        shortEn: 'MORNING',
        mood: 'CALM',
        moodDe: 'RUHIG',
        moodEn: 'CALM',
        bpm: 78,
        swing: 0.0,
        style: 'ACOUSTIC_CALM',
        loopsBeforeAutoNext: 2,
        bars: [
            // Am7 - Fmaj7 - Cmaj7 - G6
            { root: 45, chord: [57, 60, 64, 67, 72], melody: [76, null, null, null, null, null, 74, null, 72, null, null, null, null, null, null, null] },
            { root: 41, chord: [53, 57, 60, 64, 69], melody: [72, null, null, null, 74, null, null, null, 76, null, null, null, null, null, null, null] },
            { root: 48, chord: [60, 64, 67, 71, 72], melody: [79, null, null, null, 76, null, null, null, 74, null, null, null, 72, null, null, null] },
            { root: 43, chord: [55, 59, 62, 64, 67], melody: [74, null, null, null, null, null, 72, null, 71, null, null, null, null, null, null, null] },
            // Dm9 - G6 - Cmaj7 - Em7 (gentle sunrise lift)
            { root: 50, chord: [57, 60, 64, 65, 69], melody: [76, null, null, null, 77, null, null, null, 76, null, null, null, 74, null, null, null] },
            { root: 43, chord: [55, 59, 62, 67, 71], melody: [74, null, null, null, 76, null, null, null, 79, null, null, null, 76, null, null, null] },
            { root: 48, chord: [60, 64, 67, 71, 76], melody: [79, null, null, null, 81, null, null, null, 79, null, null, null, 76, null, null, null] },
            { root: 40, chord: [52, 59, 62, 64, 67], melody: [72, null, null, null, 71, null, null, null, 69, null, null, null, null, null, null, null] }
        ]
    },

    // =========================================================================
    // 2. NEBEL IM TAL — Cozy Swung Rhodes Lo-Fi Chillhop (86 BPM)
    // =========================================================================
    {
        id: 'nebel_lofi',
        titleDe: 'Nebel im Tal',
        titleEn: 'Valley Lo-Fi',
        shortDe: 'NEBEL LO-FI',
        shortEn: 'VALLEY LOFI',
        mood: 'CHILL',
        moodDe: 'LO-FI',
        moodEn: 'LO-FI',
        bpm: 86,
        swing: 0.18,
        style: 'LOFI_CHILL',
        loopsBeforeAutoNext: 2,
        bars: [
            // Dm9 - G13 - Cmaj7 - A7(b9/13)
            { root: 50, chord: [57, 60, 64, 65, 69], melody: [null, null, 76, null, null, null, 74, null, 72, null, null, null, 69, null, null, null] },
            { root: 43, chord: [55, 59, 64, 65, 69], melody: [null, null, null, null, 74, null, 76, null, 79, null, null, null, 76, null, null, null] },
            { root: 48, chord: [60, 64, 67, 71, 74], melody: [76, null, null, null, 74, null, 72, null, null, null, 71, null, 72, null, null, null] },
            { root: 45, chord: [57, 61, 67, 69, 73], melody: [null, null, 73, null, null, null, 72, null, 69, null, null, null, null, null, 67, null] },
            // Fmaj7 - Em7 - Dm9 - G13 (warm bench chill turnaround)
            { root: 41, chord: [53, 57, 60, 64, 69], melody: [72, null, null, null, 74, null, 76, null, null, null, 74, null, 72, null, null, null], chorus: true },
            { root: 40, chord: [52, 59, 62, 64, 67], melody: [71, null, null, null, null, null, 72, null, 74, null, null, null, 71, null, null, null], chorus: true },
            { root: 50, chord: [57, 60, 64, 65, 69], melody: [69, null, null, null, 72, null, null, null, 74, null, 76, null, 74, null, null, null], chorus: true },
            { root: 43, chord: [55, 59, 62, 65, 69], melody: [74, null, null, null, 72, null, null, null, 71, null, null, null, null, null, null, null], chorus: true }
        ]
    },

    // =========================================================================
    // 3. SONNENPFAD — Cheerful Upbeat Indie-Folk Strum & Whistle (116 BPM)
    // =========================================================================
    {
        id: 'sonnenpfad',
        titleDe: 'Sonnenpfad',
        titleEn: 'Sunlit Trail',
        shortDe: 'SONNENPFAD',
        shortEn: 'SUNLIT',
        mood: 'HAPPY',
        moodDe: 'FRÖHLICH',
        moodEn: 'HAPPY',
        bpm: 116,
        swing: 0.05,
        style: 'HAPPY_FOLK',
        loopsBeforeAutoNext: 2,
        bars: [
            // G - D - Em - C (happy sunlit verse)
            { root: 43, chord: [55, 59, 62, 67], melody: [71, null, 74, null, 76, null, 74, null, 71, null, 67, null, null, null, 71, null] },
            { root: 50, chord: [57, 62, 66, 69], melody: [74, null, null, null, 76, null, 74, null, 71, null, 69, null, null, null, null, null] },
            { root: 40, chord: [55, 59, 64, 67], melody: [71, null, 74, null, 76, null, 79, null, 76, null, 74, null, 71, null, null, null] },
            { root: 48, chord: [55, 60, 64, 67], melody: [72, null, 74, null, 76, null, null, null, 74, null, 72, null, 71, null, 69, null] },
            // G - D - C - D (soaring happy chorus!)
            { root: 43, chord: [55, 59, 62, 67], melody: [79, null, 79, null, 76, null, 74, null, 71, null, 74, null, 76, null, null, null], chorus: true },
            { root: 50, chord: [57, 62, 66, 69], melody: [78, null, 78, null, 76, null, 74, null, 74, null, null, null, 71, null, 74, null], chorus: true },
            { root: 48, chord: [55, 60, 64, 67], melody: [76, null, 76, null, 79, null, 76, null, 74, null, 72, null, 71, null, 72, null], chorus: true },
            { root: 50, chord: [57, 62, 66, 69], melody: [74, null, null, null, 76, null, 74, null, 74, null, null, null, null, null, null, null], chorus: true }
        ]
    },

    // =========================================================================
    // 4. GIPFELGLÜCK — Sparkling 16-Bit Upbeat Synth-Pop Adventure (124 BPM)
    // =========================================================================
    {
        id: 'gipfelglueck',
        titleDe: 'Gipfelglück',
        titleEn: 'Summit Joy',
        shortDe: 'GIPFELGLÜCK',
        shortEn: 'SUMMIT JOY',
        mood: 'UPBEAT',
        moodDe: 'UPBEAT',
        moodEn: 'UPBEAT',
        bpm: 124,
        swing: 0.0,
        style: 'SYNTH_POP',
        loopsBeforeAutoNext: 2,
        bars: [
            // F - C - Dm - Bb (bright sparkling groove)
            { root: 41, chord: [53, 57, 60, 65], melody: [77, null, 77, null, 79, null, 81, null, 77, null, 72, null, 74, null, 77, null] },
            { root: 48, chord: [55, 60, 64, 67], melody: [76, null, 76, null, 79, null, 76, null, 74, null, 72, null, null, null, 72, null] },
            { root: 50, chord: [57, 62, 65, 69], melody: [74, null, 77, null, 81, null, 79, null, 77, null, 74, null, 72, null, 74, null] },
            { root: 46, chord: [53, 58, 62, 65], melody: [74, null, null, null, 77, null, 74, null, 72, null, null, null, 74, null, 76, null] },
            // Gm - Bb - C - F (euphoric summit chorus!)
            { root: 43, chord: [55, 58, 62, 67], melody: [79, null, 79, null, 81, null, 79, null, 77, null, 74, null, 79, null, null, null], chorus: true },
            { root: 46, chord: [53, 58, 62, 65], melody: [81, null, 81, null, 82, null, 81, null, 79, null, 77, null, 74, null, 77, null], chorus: true },
            { root: 48, chord: [55, 60, 64, 67], melody: [79, null, 79, null, 81, null, 84, null, 81, null, 79, null, 76, null, 79, null], chorus: true },
            { root: 41, chord: [53, 57, 60, 65], melody: [81, null, null, null, 79, null, 77, null, 77, null, null, null, null, null, null, null], chorus: true }
        ]
    },

    // =========================================================================
    // 5. FELSGRAT-ROCK — Driving Overdriven Indie-Rock Anthem (136 BPM)
    // =========================================================================
    {
        id: 'felsgrat_rock',
        titleDe: 'Felsgrat-Rock',
        titleEn: 'Ridge Anthem',
        shortDe: 'FELSGRAT',
        shortEn: 'RIDGE ROCK',
        mood: 'ROCK',
        moodDe: 'ROCK',
        moodEn: 'ROCK',
        bpm: 136,
        swing: 0.0,
        style: 'INDIE_ROCK',
        loopsBeforeAutoNext: 2,
        bars: [
            // Verse (palm-muted power chugs): E5 - E5 - G5 - A5
            {
                root: 40,
                chord: [52, 59, 64],
                melody: [76, null, null, 76, null, null, 79, null, 76, null, 74, null, 71, null, null, null],
                riff: [40, null, 40, null, 40, null, 43, null, 40, null, 40, null, 45, null, 43, null]
            },
            {
                root: 40,
                chord: [52, 59, 64],
                melody: [76, null, null, 79, null, null, 81, null, 79, null, 76, null, 74, null, null, null],
                riff: [40, null, 40, null, 40, null, 43, null, 40, null, 40, null, 47, null, 45, null]
            },
            {
                root: 43,
                chord: [55, 62, 67],
                melody: [79, null, 79, null, 76, null, 74, null, 71, null, 74, null, 76, null, null, null],
                riff: [43, null, 43, null, 43, null, 43, null, 43, null, 45, null, 43, null, 40, null]
            },
            {
                root: 45,
                chord: [57, 64, 69],
                melody: [81, null, 79, null, 76, null, 74, null, 76, null, null, null, 79, null, 76, null],
                riff: [45, null, 45, null, 45, null, 45, null, 45, null, 47, null, 45, null, 43, null]
            },
            // Wide-open anthemic Rock Chorus: C5 - D5 - E5 - G5/D5
            {
                root: 48,
                chord: [48, 55, 60, 64],
                melody: [84, null, null, 83, null, null, 79, null, 81, null, 79, null, 76, null, null, null],
                riff: [48, null, 48, null, 48, null, 48, null, 48, null, 48, null, 48, null, 50, null],
                chorus: true
            },
            {
                root: 50,
                chord: [50, 57, 62, 66],
                melody: [86, null, null, 83, null, null, 81, null, 79, null, 81, null, 78, null, null, null],
                riff: [50, null, 50, null, 50, null, 50, null, 50, null, 50, null, 50, null, 48, null],
                chorus: true
            },
            {
                root: 40,
                chord: [52, 59, 64, 67],
                melody: [88, null, 86, null, 83, null, 79, null, 83, null, null, null, 79, null, 76, null],
                riff: [40, null, 40, null, 40, null, 43, null, 40, null, 40, null, 45, null, 43, null],
                chorus: true
            },
            {
                root: 43,
                chord: [55, 62, 67, 71],
                melody: [79, null, 81, null, 83, null, 86, null, 83, null, 81, null, 79, null, 76, null],
                riff: [43, null, 43, null, 43, null, 43, null, 50, null, 50, null, 50, null, 50, null],
                chorus: true
            }
        ]
    },

    // =========================================================================
    // 6. GIPFELSTURM! — High-Energy Summit-Rush Electro-Rock (148 BPM)
    // =========================================================================
    {
        id: 'gipfelsturm',
        titleDe: 'Gipfelsturm!',
        titleEn: 'Peak Rush!',
        shortDe: 'GIPFELSTURM',
        shortEn: 'PEAK RUSH',
        mood: 'ENERGY',
        moodDe: 'POWER',
        moodEn: 'ENERGY',
        bpm: 148,
        swing: 0.0,
        style: 'ELECTRO_ROCK',
        loopsBeforeAutoNext: 2,
        bars: [
            // Dm - Bb - F - C (adrenaline verse push)
            { root: 50, chord: [50, 57, 62, 65], melody: [74, null, 74, null, 77, null, 81, null, 79, null, 77, null, 74, null, 72, null] },
            { root: 46, chord: [46, 53, 58, 62], melody: [74, null, 74, null, 77, null, 82, null, 81, null, 79, null, 77, null, 74, null] },
            { root: 41, chord: [41, 48, 53, 57], melody: [77, null, 77, null, 81, null, 84, null, 81, null, 79, null, 77, null, 76, null] },
            { root: 48, chord: [48, 55, 60, 64], melody: [79, null, 79, null, 81, null, 79, null, 76, null, 74, null, 72, null, 76, null] },
            // Dm - Bb - Gm - A (full summit rush chorus + snare build-up!)
            { root: 50, chord: [50, 57, 62, 65], melody: [86, null, 86, null, 84, null, 81, null, 86, null, 84, null, 81, null, 77, null], chorus: true },
            { root: 46, chord: [46, 53, 58, 62], melody: [82, null, 82, null, 84, null, 86, null, 84, null, 81, null, 77, null, 79, null], chorus: true },
            { root: 43, chord: [43, 50, 55, 58], melody: [79, null, 82, null, 86, null, 84, null, 82, null, 79, null, 77, null, 79, null], chorus: true },
            { root: 45, chord: [45, 52, 57, 61], melody: [81, null, 81, null, 85, null, 88, null, 85, null, 81, null, 79, null, 81, null], chorus: true }
        ]
    }
];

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
 * soft-clipped WaveShaper electric guitars, Rhodes electric piano, acoustic guitars,
 * sparkling synths, and a full synthesized drum kit.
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
     * manually chosen a track yet: calm/lo-fi on a bench, joyful/rock on the trail, high-energy in Flow!
     */
    public pickSmartTrackForContext(context: TrailMusicContext): number {
        if (context === 'BENCH') {
            return Math.random() < 0.55 ? 0 : 1; // Morgenlicht or Nebel im Tal (Lo-Fi)
        }
        if (context === 'FLOW') {
            return Math.random() < 0.5 ? 4 : 5; // Felsgrat-Rock or Gipfelsturm!
        }
        // Standard trail start: bright variety across Happy Folk, Synth-Pop, and Indie-Rock
        const trailPool = [2, 3, 4, 1, 5];
        return trailPool[Math.floor(Math.random() * trailPool.length)];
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
     * Cycles immediately to the next track across all 6 genres (Calm -> Lo-Fi -> Happy -> Upbeat -> Rock -> Energy)
     * and starts playback cleanly if music wasn't running yet.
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
     * Selects a specific track by index (0..5) for testing or direct mood switching.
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
        const isLastBar = barIdx === track.bars.length - 1;

        switch (track.style) {
            case 'ACOUSTIC_CALM':
                this.scheduleAcousticCalm(ctx, bus, bar, step, time, stepSec);
                break;
            case 'LOFI_CHILL':
                this.scheduleLofiChill(ctx, bus, bar, step, time, stepSec);
                break;
            case 'HAPPY_FOLK':
                this.scheduleHappyFolk(ctx, bus, bar, step, time, stepSec, isLastBar);
                break;
            case 'SYNTH_POP':
                this.scheduleSynthPop(ctx, bus, bar, step, time, stepSec, isLastBar);
                break;
            case 'INDIE_ROCK':
                this.scheduleIndieRock(ctx, bus, bar, step, time, stepSec, isLastBar);
                break;
            case 'ELECTRO_ROCK':
                this.scheduleElectroRock(ctx, bus, bar, step, time, stepSec, isLastBar);
                break;
        }
    }

    // =========================================================================
    // ARRANGERS PER GENRE
    // =========================================================================

    private scheduleAcousticCalm(
        ctx: AudioContext,
        bus: GainNode,
        bar: BarChord,
        step: number,
        time: number,
        stepSec: number
    ): void {
        if (step === 0) {
            this.playWarmPad(ctx, bus, midiToFreq(bar.root), time, stepSec * 15.5, 0.058);
            this.playWarmPad(ctx, bus, midiToFreq(bar.chord[1]), time, stepSec * 14.5, 0.028);
        }

        // Gentle fingerpicked 8th-note acoustic pattern
        if (step % 2 === 0) {
            const arpOrder = [0, 1, 2, 3, 4, 2, 3, 1];
            const noteMidi = bar.chord[arpOrder[(step / 2) % arpOrder.length] % bar.chord.length];
            const pan = (((step / 2) % 4) - 1.5) * 0.22;
            const vol = step === 0 ? 0.072 : (step % 4 === 0 ? 0.058 : 0.044);
            this.playAcousticPluck(ctx, bus, midiToFreq(noteMidi), time, pan, vol, 0.85);
        }

        const mel = bar.melody[step];
        if (mel !== null) {
            this.playAiryFlute(ctx, bus, midiToFreq(mel), time + 0.01, stepSec * 4.5, 0.036, 0.14);
        }
    }

    private scheduleLofiChill(
        ctx: AudioContext,
        bus: GainNode,
        bar: BarChord,
        step: number,
        time: number,
        stepSec: number
    ): void {
        // Warm Rhodes chords on beat 1 and gentle syncopated push on beat 3.5 (step 10)
        if (step === 0 || step === 10) {
            const dur = step === 0 ? stepSec * 9.5 : stepSec * 5.8;
            const vel = step === 0 ? 0.046 : 0.034;
            bar.chord.forEach((m, i) => {
                this.playRhodesVoice(ctx, bus, midiToFreq(m), time + i * 0.014, dur, vel, (i - 2) * 0.16);
            });
        }

        // Round cozy sub bass
        if (step === 0 || step === 7 || step === 10) {
            const bassMidi = step === 7 ? bar.root + 7 : bar.root;
            this.playBass(ctx, bus, midiToFreq(bassMidi), time, stepSec * 3.2, 0.105, 'SUB');
        }

        // Cozy boom-bap lo-fi drums (soft kick, wooden rimshot on 4 & 12, mellow hat)
        if (step === 0 || step === 7 || step === 10) {
            this.playKick(ctx, bus, time, step === 7 ? 0.085 : 0.135, 'SOFT');
        }
        if (step === 4 || step === 12) {
            this.playRimshot(ctx, bus, time, 0.068);
        }
        if (step % 2 === 0 || step === 15) {
            this.playHiHat(ctx, bus, time, step === 14 ? true : false, step % 4 === 0 ? 0.028 : 0.018);
        }

        const mel = bar.melody[step];
        if (mel !== null) {
            this.playAiryFlute(ctx, bus, midiToFreq(mel), time, stepSec * 3.8, 0.034, -0.18);
        }
    }

    private scheduleHappyFolk(
        ctx: AudioContext,
        bus: GainNode,
        bar: BarChord,
        step: number,
        time: number,
        stepSec: number,
        isLastBar: boolean
    ): void {
        // Classic upbeat folk acoustic strum pattern: D - - - D - U - - - U - D - U -
        const downSteps = [0, 4, 12];
        const upSteps = [6, 10, 14];
        if (downSteps.includes(step)) {
            this.playAcousticStrum(ctx, bus, bar.chord, time, false, step === 0 ? 0.056 : 0.044);
        } else if (upSteps.includes(step)) {
            this.playAcousticStrum(ctx, bus, bar.chord, time, true, 0.036);
        }

        // Bouncy alternating root-fifth folk bass
        if (step === 0 || step === 8) {
            const midi = step === 0 ? bar.root : bar.root + 7;
            this.playBass(ctx, bus, midiToFreq(midi), time, stepSec * 3.6, 0.095, 'WARM');
        } else if (step === 14 && isLastBar) {
            this.playBass(ctx, bus, midiToFreq(bar.root + 5), time, stepSec * 1.8, 0.08, 'WARM');
        }

        // Joyful stomp-clap + crisp shaker groove
        if (step === 0 || step === 8 || (bar.chorus && step === 10)) {
            this.playKick(ctx, bus, time, 0.135, 'PUNCH');
        }
        if (step === 4 || step === 12) {
            this.playClapOrRim(ctx, bus, time, bar.chorus ? 0.072 : 0.055);
        }
        if (step % 2 === 0) {
            this.playShaker(ctx, bus, time, step % 4 === 2 ? 0.032 : 0.018);
        }

        // Catchy happy trail whistle / flute lead
        const mel = bar.melody[step];
        if (mel !== null) {
            this.playAiryFlute(ctx, bus, midiToFreq(mel), time, stepSec * 2.4, bar.chorus ? 0.058 : 0.048, 0.12);
        }
    }

    private scheduleSynthPop(
        ctx: AudioContext,
        bus: GainNode,
        bar: BarChord,
        step: number,
        time: number,
        stepSec: number,
        isLastBar: boolean
    ): void {
        // Warm bright synth pad on bar start
        if (step === 0) {
            this.playWarmPad(ctx, bus, midiToFreq(bar.chord[0]), time, stepSec * 15, 0.038);
            this.playWarmPad(ctx, bus, midiToFreq(bar.chord[2]), time, stepSec * 15, 0.026);
        }

        // Sparkling 16th-note 16-bit synth arpeggio
        const arpNote = bar.chord[step % bar.chord.length] + (step >= 8 ? 12 : 0);
        const arpPan = ((step % 4) - 1.5) * 0.28;
        this.playSynthPluck(ctx, bus, midiToFreq(arpNote), time, stepSec * 1.1, bar.chorus ? 0.034 : 0.026, arpPan);

        // Bouncy octave synth bass (8th notes)
        if (step % 2 === 0) {
            const octaveUp = (step % 4 === 2) ? 12 : 0;
            this.playBass(ctx, bus, midiToFreq(bar.root + octaveUp), time, stepSec * 1.7, 0.095, 'SYNTH');
        }

        // Four-on-the-floor pop groove
        if (step % 4 === 0) {
            this.playKick(ctx, bus, time, 0.155, 'PUNCH');
        }
        if (step === 4 || step === 12) {
            this.playSnare(ctx, bus, time, 0.095);
        }
        if (step % 2 === 0) {
            const isOpen = Boolean(bar.chorus && (step === 2 || step === 10));
            this.playHiHat(ctx, bus, time, isOpen, step % 4 === 2 ? 0.038 : 0.022);
        }
        if (bar.chorus && step === 0) {
            this.playCrash(ctx, bus, time, 0.052);
        }
        if (isLastBar && (step === 14 || step === 15)) {
            this.playSnare(ctx, bus, time, 0.075);
        }

        // Soaring upbeat synth lead
        const mel = bar.melody[step];
        if (mel !== null) {
            this.playSynthLead(ctx, bus, midiToFreq(mel), time, stepSec * 2.2, bar.chorus ? 0.068 : 0.056, 0.05);
        }
    }

    private scheduleIndieRock(
        ctx: AudioContext,
        bus: GainNode,
        bar: BarChord,
        step: number,
        time: number,
        stepSec: number,
        isLastBar: boolean
    ): void {
        const riffMidi = bar.riff ? bar.riff[step] : (step % 2 === 0 ? bar.root : null);

        // Overdriven Electric Power-Chord Guitar: tight palm-muted chugs in verse, wide open anthem chords in chorus!
        if (riffMidi !== null) {
            const isOpenRing = Boolean(bar.chorus && (step === 0 || step === 6 || step === 12));
            const dur = isOpenRing ? stepSec * 5.2 : stepSec * 1.55;
            const vol = isOpenRing ? 0.064 : 0.052;
            this.playRockPowerChord(ctx, bus, riffMidi, time, dur, vol, !isOpenRing, -0.22);
            // Subtle doubled stereo rhythm guitar in chorus for stadium width!
            if (bar.chorus && step % 4 === 0) {
                this.playRockPowerChord(ctx, bus, riffMidi, time + 0.008, stepSec * 3.8, 0.044, false, 0.24);
            }
        }

        // Growling picked rock bass doubling the riff
        if (riffMidi !== null) {
            this.playBass(ctx, bus, midiToFreq(riffMidi), time, stepSec * 1.85, 0.115, 'ROCK');
        }

        // Hard-hitting live Rock Drum Kit
        const kickSteps = bar.chorus ? [0, 3, 6, 8, 10] : [0, 6, 8, 14];
        if (kickSteps.includes(step)) {
            this.playKick(ctx, bus, time, 0.17, 'ROCK');
        }
        if (step === 4 || step === 12) {
            this.playSnare(ctx, bus, time, 0.125);
        }
        // Classic bar-8 rock snare turnaround fill!
        if (isLastBar && (step === 13 || step === 14 || step === 15)) {
            this.playSnare(ctx, bus, time, 0.085 + (step - 13) * 0.02);
        }
        if (step % 2 === 0) {
            this.playHiHat(ctx, bus, time, Boolean(bar.chorus && step === 14), step % 4 === 0 ? 0.042 : 0.028);
        }
        if (bar.chorus && step === 0) {
            this.playCrash(ctx, bus, time, 0.072);
        }

        // Biting overdriven pentatonic lead guitar hook
        const mel = bar.melody[step];
        if (mel !== null) {
            this.playRockLeadGuitar(ctx, bus, midiToFreq(mel), time, stepSec * 2.5, bar.chorus ? 0.064 : 0.052, 0.14);
        }
    }

    private scheduleElectroRock(
        ctx: AudioContext,
        bus: GainNode,
        bar: BarChord,
        step: number,
        time: number,
        stepSec: number,
        isLastBar: boolean
    ): void {
        // Relentless 16th-note pulsing electro-rock bassline!
        const bassMidi = (step % 4 === 2) ? bar.root + 12 : bar.root;
        const bassVol = step % 4 === 0 ? 0.115 : 0.085;
        this.playBass(ctx, bus, midiToFreq(bassMidi), time, stepSec * 0.92, bassVol, 'SYNTH');

        // Crunchy distorted guitar power stabs on strong beats & syncopations
        if (step === 0 || step === 6 || step === 8 || (bar.chorus && step === 12)) {
            const isOpen = Boolean(bar.chorus && (step === 0 || step === 8));
            this.playRockPowerChord(ctx, bus, bar.root, time, stepSec * (isOpen ? 4.2 : 1.7), isOpen ? 0.066 : 0.054, !isOpen, -0.2);
            if (isOpen) {
                this.playRockPowerChord(ctx, bus, bar.root, time + 0.007, stepSec * 4.0, 0.048, false, 0.22);
            }
        }

        // Turbocharged electro-rock drums + epic bar-8 16th snare build-up!
        if (step === 0 || step === 3 || step === 8 || step === 10 || (bar.chorus && step === 14 && !isLastBar)) {
            this.playKick(ctx, bus, time, 0.175, 'ROCK');
        }
        if (step === 4 || step === 12) {
            this.playSnare(ctx, bus, time, 0.13);
        }
        if (isLastBar && step >= 12) {
            this.playSnare(ctx, bus, time, 0.07 + (step - 12) * 0.022);
        }
        // Driving 16th hi-hats
        this.playHiHat(ctx, bus, time, Boolean(bar.chorus && step === 14 && !isLastBar), step % 2 === 0 ? 0.036 : 0.018);
        if (step === 0 && (bar.chorus || bar.root === 50)) {
            this.playCrash(ctx, bus, time, bar.chorus ? 0.076 : 0.048);
        }

        // Electrifying unison Synth + Rock Lead heroic summit hook!
        const mel = bar.melody[step];
        if (mel !== null) {
            this.playSynthLead(ctx, bus, midiToFreq(mel), time, stepSec * 1.9, bar.chorus ? 0.064 : 0.054, -0.1);
            if (bar.chorus) {
                this.playRockLeadGuitar(ctx, bus, midiToFreq(mel), time + 0.004, stepSec * 2.0, 0.048, 0.16);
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

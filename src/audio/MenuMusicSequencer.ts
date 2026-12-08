import type { AudioContextManager } from './AudioContextManager';

interface ChordBar {
    bass: number;
    notes: number[];
    melody: (number | null)[];
    pattern: number[];
}

const MENU_PROGRESSIONS: readonly ChordBar[] = [
    // Section A: Campfire Home (Am7 - Fmaj7 - Cmaj7 - G6)
    { bass: 110.00, notes: [220.00, 261.63, 329.63, 392.00, 440.00], melody: [659.25, null, null, null, 587.33, null, 523.25, null], pattern: [0, 1, 2, 3, 4, 2, 3, 1] },
    { bass: 87.31, notes: [174.61, 220.00, 261.63, 329.63, 349.23], melody: [523.25, null, null, 587.33, 659.25, null, null, null], pattern: [0, 1, 2, 4, 3, 2, 1, 2] },
    { bass: 130.81, notes: [261.63, 329.63, 392.00, 493.88, 523.25], melody: [783.99, null, 659.25, null, 587.33, null, 523.25, null], pattern: [0, 2, 1, 3, 4, 3, 2, -1] },
    { bass: 98.00, notes: [196.00, 246.94, 293.66, 329.63, 392.00], melody: [587.33, null, null, 523.25, 493.88, null, null, null], pattern: [0, 1, 3, 2, 4, 2, 1, -1] },

    // Section B: Ridge Light (Dm9 - G13 - Cmaj7 - Am7)
    { bass: 146.83, notes: [220.00, 261.63, 329.63, 349.23, 440.00], melody: [659.25, null, 698.46, null, 659.25, null, 587.33, null], pattern: [0, 2, 3, 1, 4, 3, 2, 1] },
    { bass: 98.00, notes: [196.00, 246.94, 293.66, 329.63, 392.00], melody: [587.33, null, null, 659.25, 783.99, null, 659.25, null], pattern: [0, 1, 3, 2, 4, 3, 1, 2] },
    { bass: 130.81, notes: [261.63, 329.63, 392.00, 493.88, 523.25], melody: [783.99, null, 880.00, null, 783.99, null, 659.25, null], pattern: [0, 1, 2, 4, 3, 2, 3, -1] },
    { bass: 110.00, notes: [220.00, 261.63, 329.63, 392.00, 440.00], melody: [523.25, null, 587.33, null, 659.25, null, null, null], pattern: [0, 2, 4, 3, 2, 1, -1, 2] },

    // Section A': Summit View (Am7 - Fmaj7 - Dm7 - Em7)
    { bass: 110.00, notes: [220.00, 261.63, 329.63, 392.00, 440.00], melody: [null, null, 659.25, null, 783.99, null, 659.25, null], pattern: [0, 1, 3, 2, 4, 3, 2, 1] },
    { bass: 87.31, notes: [174.61, 220.00, 261.63, 329.63, 392.00], melody: [698.46, null, 659.25, null, 587.33, null, 523.25, null], pattern: [0, 2, 1, 4, 3, 2, 1, -1] },
    { bass: 146.83, notes: [220.00, 261.63, 293.66, 349.23, 440.00], melody: [587.33, null, null, 523.25, 493.88, null, 440.00, null], pattern: [0, 1, 2, 3, 4, 2, 3, 1] },
    { bass: 82.41, notes: [164.81, 246.94, 293.66, 329.63, 392.00], melody: [493.88, null, 523.25, null, 587.33, null, null, null], pattern: [0, 1, 2, 3, 4, 2, 1, -1] },

    // Section C: Starry Sky Outro (Fmaj7 - G6 - Em7 - Am7)
    { bass: 87.31, notes: [174.61, 261.63, 329.63, 349.23, 440.00], melody: [659.25, null, null, 587.33, 523.25, null, null, null], pattern: [0, 1, 2, 4, 3, 1, 2, -1] },
    { bass: 98.00, notes: [196.00, 293.66, 329.63, 392.00, 440.00], melody: [587.33, null, 659.25, null, 783.99, null, 659.25, null], pattern: [0, 2, 3, 1, 4, 3, 2, 1] },
    { bass: 82.41, notes: [164.81, 246.94, 293.66, 329.63, 392.00], melody: [659.25, null, 587.33, null, 493.88, null, null, null], pattern: [0, 1, 3, 2, 4, 2, 1, -1] },
    { bass: 110.00, notes: [220.00, 261.63, 329.63, 392.00, 440.00], melody: [523.25, null, null, null, 440.00, null, null, null], pattern: [0, 1, 2, 3, 4, -1, 2, -1] }
];

/**
 * 4-section procedural acoustic guitar / kalimba / soft flute sequencer for the welcome screen & world map.
 */
export class MenuMusicSequencer {
    private menuMusicInterval?: number;
    private isPlaying = false;
    private isChillMode = false;
    private musicStep = 0;
    private readonly audio: AudioContextManager;

    constructor(audio: AudioContextManager) {
        this.audio = audio;
    }

    public getIsPlaying(): boolean {
        return this.isPlaying;
    }

    public getIsChillMode(): boolean {
        return this.isPlaying && this.isChillMode;
    }

    public start(chillMode = false): void {
        if (this.isPlaying && this.isChillMode === chillMode) return;
        if (this.isPlaying) this.stop();
        this.isPlaying = true;
        this.isChillMode = chillMode;
        this.musicStep = 0;

        const playStep = () => {
            if (!this.isPlaying || this.audio.getIsMuted() || (!this.isChillMode && this.audio.getIsMusicMuted())) return;
            const nodes = this.audio.getNodes();
            if (!nodes || nodes.ctx.state !== 'running') return;

            const barIdx = Math.floor(this.musicStep / 8) % MENU_PROGRESSIONS.length;
            const stepInBar = this.musicStep % 8;
            const currentBar = MENU_PROGRESSIONS[barIdx];
            const now = nodes.ctx.currentTime;
            const volScale = this.isChillMode ? 0.84 : 1.0;

            if (stepInBar === 0) {
                this.playWarmPadNote(currentBar.bass, now, this.isChillMode ? 3.4 : 2.65, 0.062 * volScale);
                this.playWarmPadNote(currentBar.notes[1], now, this.isChillMode ? 3.0 : 2.35, 0.028 * volScale);
            }

            const noteIdx = currentBar.pattern[stepInBar];
            if (noteIdx >= 0) {
                const noteFreq = currentBar.notes[noteIdx];
                const pan = ((stepInBar % 4) - 1.5) * 0.24;
                const accent = (stepInBar === 0 ? 0.068 : (stepInBar % 2 === 0 ? 0.056 : 0.042)) * volScale;
                this.playPluckedStringNote(noteFreq, now, pan, accent);
            }

            const melFreq = currentBar.melody[stepInBar];
            if (melFreq !== null) {
                this.playWarmPadNote(melFreq, now + 0.02, this.isChillMode ? 1.5 : 1.15, 0.018 * volScale);
            }

            this.musicStep = (this.musicStep + 1) % (MENU_PROGRESSIONS.length * 8);
        };

        const nodes = this.audio.getNodes();
        if (nodes && nodes.ctx.state === 'running') {
            playStep();
        }
        this.menuMusicInterval = window.setInterval(playStep, chillMode ? 465 : 355);
    }

    public stop(): void {
        this.isPlaying = false;
        this.isChillMode = false;
        if (this.menuMusicInterval !== undefined) {
            clearInterval(this.menuMusicInterval);
            this.menuMusicInterval = undefined;
        }
    }

    public playStartMarchMelody(): void {
        const nodes = this.audio.ensureNodes();
        if (this.audio.getIsMuted() || !nodes) return;
        try {
            if (nodes.ctx.state === 'suspended') nodes.ctx.resume().catch(() => { });
            const now = nodes.ctx.currentTime;
            const notes = [261.63, 329.63, 392.00, 523.25];
            notes.forEach((f, idx) => {
                this.playPluckedStringNote(f, now + idx * 0.14, (idx - 1.5) * 0.2, 0.11);
            });
        } catch { }
    }

    private playPluckedStringNote(freq: number, time: number, pan: number, volume: number): void {
        const nodes = this.audio.getNodes();
        if (!nodes) return;
        const { ctx, masterGain } = nodes;
        try {
            const osc = ctx.createOscillator();
            const subOsc = ctx.createOscillator();
            const filter = ctx.createBiquadFilter();
            const gain = ctx.createGain();
            const panner = ctx.createStereoPanner();

            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, time);

            subOsc.type = 'sine';
            subOsc.frequency.setValueAtTime(freq * 2, time);

            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(2100, time);
            filter.frequency.exponentialRampToValueAtTime(420, time + 0.65);

            gain.gain.setValueAtTime(0.0005, time);
            gain.gain.linearRampToValueAtTime(volume, time + 0.018);
            gain.gain.exponentialRampToValueAtTime(0.0006, time + 0.75);

            const subGain = ctx.createGain();
            subGain.gain.value = 0.25;
            panner.pan.value = Math.max(-0.8, Math.min(0.8, pan));

            osc.connect(filter);
            subOsc.connect(subGain);
            subGain.connect(filter);
            filter.connect(gain);
            gain.connect(panner);
            panner.connect(masterGain);

            osc.start(time);
            subOsc.start(time);
            osc.stop(time + 0.78);
            subOsc.stop(time + 0.78);
        } catch { }
    }

    private playWarmPadNote(freq: number, time: number, duration: number, volume: number): void {
        const nodes = this.audio.getNodes();
        if (!nodes) return;
        const { ctx, masterGain } = nodes;
        try {
            const osc = ctx.createOscillator();
            const filter = ctx.createBiquadFilter();
            const gain = ctx.createGain();

            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, time);

            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(480, time);

            gain.gain.setValueAtTime(0.0005, time);
            gain.gain.linearRampToValueAtTime(volume, time + 0.35);
            gain.gain.exponentialRampToValueAtTime(0.0005, time + duration);

            osc.connect(filter);
            filter.connect(gain);
            gain.connect(masterGain);

            osc.start(time);
            osc.stop(time + duration + 0.05);
        } catch { }
    }
}

export type WeatherType = 'CLEAR' | 'MIST' | 'RAIN' | 'STORM';

export class SoundManager {
    private ctx?: AudioContext;
    private isMuted = false;
    private isMusicMuted = false;
    private isAmbienceStopped = false;
    private masterGain?: GainNode;
    private compressor?: DynamicsCompressorNode;

    private windSource?: AudioBufferSourceNode;
    private canopySource?: AudioBufferSourceNode;
    private waterSource?: AudioBufferSourceNode;
    private rainSource?: AudioBufferSourceNode;

    private windDeepGain?: GainNode;
    private windDeepFilter?: BiquadFilterNode;
    private canopyGain?: GainNode;
    private canopyFilter?: BiquadFilterNode;

    private waterGain?: GainNode;
    private waterFilter?: BiquadFilterNode;
    private waterPanner?: StereoPannerNode;
    private waterBabbleLfo?: OscillatorNode;

    private rainGain?: GainNode;
    private rainFilter?: BiquadFilterNode;

    private pinkNoiseBuffer?: AudioBuffer;
    private isLeftFoot = true;
    private ambientTimer = 2.5;
    private woodpeckerTimer = 10 + Math.random() * 14;

    // NEU: Prozeduraler Musik-Sequencer für Welcome-Screen & Hauptmenü
    private menuMusicInterval?: number;
    private isMenuMusicPlaying = false;
    private musicStep = 0;

    constructor() {
        this.isMusicMuted = localStorage.getItem('wanderer_music_muted') === 'true';
        const unlock = () => {
            this.initAudio();
            if (this.ctx && this.ctx.state === 'running') {
                window.removeEventListener('pointerdown', unlock);
                window.removeEventListener('click', unlock);
                window.removeEventListener('keydown', unlock);
                window.removeEventListener('wheel', unlock);
            }
        };
        window.addEventListener('pointerdown', unlock, { passive: true });
        window.addEventListener('click', unlock, { passive: true });
        window.addEventListener('keydown', unlock, { passive: true });
        window.addEventListener('wheel', unlock, { passive: true });
    }

    public initAudio() {
        this.isAmbienceStopped = false;
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
            this.ctx = new AudioCtx();

            this.compressor = this.ctx.createDynamicsCompressor();
            this.compressor.threshold.value = -18;
            this.compressor.knee.value = 10;
            this.compressor.ratio.value = 3;
            this.compressor.attack.value = 0.01;
            this.compressor.release.value = 0.15;

            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.value = 1.05;

            this.masterGain.connect(this.compressor);
            this.compressor.connect(this.ctx.destination);

            this.pinkNoiseBuffer = this.createPinkNoiseBuffer(6);
            this.startForestAmbience();
            this.setupContinuousWaterEngine();
            this.setupRainEngine();
        } else if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => { });
        }
    }

    /**
     * NEU: Mehrteilige, ruhige Akustik-Musik für Welcome-Screen & Wanderkarte
     * (4 wechselnde Akkord-Sektionen A / B / A' / C, sanfte Zupfmuster, Atem-Pausen & hohe Oberstimme)
     */
    public startMenuMusic() {
        if (this.isMenuMusicPlaying) return;
        this.isMenuMusicPlaying = true;
        this.musicStep = 0;

        // 16 Takte = 4 musikalische Phrasen (A -> B -> A' -> C), je 8 Schritte = 128 Schritte (~45s Zyklus)
        const progressions = [
            // Sektion A: Lagerfeuer-Heimat (Am7 - Fmaj7 - Cmaj7 - G6)
            { bass: 110.00, notes: [220.00, 261.63, 329.63, 392.00, 440.00], melody: [659.25, null, null, null, 587.33, null, 523.25, null], pattern: [0, 1, 2, 3, 4, 2, 3, 1] },
            { bass: 87.31, notes: [174.61, 220.00, 261.63, 329.63, 349.23], melody: [523.25, null, null, 587.33, 659.25, null, null, null], pattern: [0, 1, 2, 4, 3, 2, 1, 2] },
            { bass: 130.81, notes: [261.63, 329.63, 392.00, 493.88, 523.25], melody: [783.99, null, 659.25, null, 587.33, null, 523.25, null], pattern: [0, 2, 1, 3, 4, 3, 2, -1] },
            { bass: 98.00, notes: [196.00, 246.94, 293.66, 329.63, 392.00], melody: [587.33, null, null, 523.25, 493.88, null, null, null], pattern: [0, 1, 3, 2, 4, 2, 1, -1] },

            // Sektion B: Höhenweg & Abendlicht (Dm9 - G13 - Cmaj7 - Am7)
            { bass: 146.83, notes: [220.00, 261.63, 329.63, 349.23, 440.00], melody: [659.25, null, 698.46, null, 659.25, null, 587.33, null], pattern: [0, 2, 3, 1, 4, 3, 2, 1] },
            { bass: 98.00, notes: [196.00, 246.94, 329.63, 349.23, 392.00], melody: [587.33, null, null, 659.25, 783.99, null, 659.25, null], pattern: [0, 1, 3, 2, 4, 3, 1, 2] },
            { bass: 130.81, notes: [261.63, 329.63, 392.00, 493.88, 523.25], melody: [783.99, null, 880.00, null, 783.99, null, 659.25, null], pattern: [0, 1, 2, 4, 3, 2, 3, -1] },
            { bass: 110.00, notes: [220.00, 261.63, 329.63, 392.00, 440.00], melody: [523.25, null, 587.33, null, 659.25, null, null, null], pattern: [0, 2, 4, 3, 2, 1, -1, 2] },

            // Sektion A': Gipfelblick (Am7 - Fmaj7 - Dm7 - Em7)
            { bass: 110.00, notes: [220.00, 261.63, 329.63, 392.00, 440.00], melody: [null, null, 659.25, null, 783.99, null, 659.25, null], pattern: [0, 1, 3, 2, 4, 3, 2, 1] },
            { bass: 87.31, notes: [174.61, 220.00, 261.63, 329.63, 392.00], melody: [698.46, null, 659.25, null, 587.33, null, 523.25, null], pattern: [0, 2, 1, 4, 3, 2, 1, -1] },
            { bass: 146.83, notes: [220.00, 261.63, 293.66, 349.23, 440.00], melody: [587.33, null, null, 523.25, 493.88, null, 440.00, null], pattern: [0, 1, 2, 3, 4, 2, 3, 1] },
            { bass: 82.41, notes: [164.81, 246.94, 293.66, 329.63, 392.00], melody: [493.88, null, 523.25, null, 587.33, null, null, null], pattern: [0, 1, 2, 3, 4, 2, 1, -1] },

            // Sektion C: Sternenhimmel-Ausklang (Fmaj7 - G6 - Em7 - Am7)
            { bass: 87.31, notes: [174.61, 261.63, 329.63, 349.23, 440.00], melody: [659.25, null, null, 587.33, 523.25, null, null, null], pattern: [0, 1, 2, 4, 3, 1, 2, -1] },
            { bass: 98.00, notes: [196.00, 293.66, 329.63, 392.00, 440.00], melody: [587.33, null, 659.25, null, 783.99, null, 659.25, null], pattern: [0, 2, 3, 1, 4, 3, 2, 1] },
            { bass: 82.41, notes: [164.81, 246.94, 293.66, 329.63, 392.00], melody: [659.25, null, 587.33, null, 493.88, null, null, null], pattern: [0, 1, 3, 2, 4, 2, 1, -1] },
            { bass: 110.00, notes: [220.00, 261.63, 329.63, 392.00, 440.00], melody: [523.25, null, null, null, 440.00, null, null, null], pattern: [0, 1, 2, 3, 4, -1, 2, -1] }
        ];

        const playStep = () => {
            if (!this.isMenuMusicPlaying || this.isMuted || this.isMusicMuted) return;
            // AudioContext erst nach echter Nutzerinteraktion verwenden – vermeidet Browser-Autowarnungen in der Konsole!
            if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;

            const barIdx = Math.floor(this.musicStep / 8) % progressions.length;
            const stepInBar = this.musicStep % 8;
            const currentBar = progressions[barIdx];
            const now = this.ctx.currentTime;

            // 1. Auf Schlag 0 jedes Taktes: Warmer, weicher Bass- & Quinte-Pad-Klang
            if (stepInBar === 0) {
                this.playWarmPadNote(currentBar.bass, now, 2.65, 0.062);
                this.playWarmPadNote(currentBar.notes[1], now, 2.35, 0.028);
            }

            // 2. Sanft gezupfte Akustik-Gitarre / Kalimba (mit gelegentlichen Ruhe-Pausen "-1")
            const noteIdx = currentBar.pattern[stepInBar];
            if (noteIdx >= 0) {
                const noteFreq = currentBar.notes[noteIdx];
                const pan = ((stepInBar % 4) - 1.5) * 0.24;
                const accent = stepInBar === 0 ? 0.068 : (stepInBar % 2 === 0 ? 0.056 : 0.042);
                this.playPluckedStringNote(noteFreq, now, pan, accent);
            }

            // 3. Zarte Oberstimme (gedämpfte Holzflöte / Glockenspiel-Hauch) für mehr musikalische Tiefe
            const melFreq = currentBar.melody[stepInBar];
            if (melFreq !== null) {
                this.playWarmPadNote(melFreq, now + 0.02, 1.15, 0.018);
            }

            this.musicStep = (this.musicStep + 1) % (progressions.length * 8);
        };

        if (this.ctx && this.ctx.state === 'running') {
            playStep();
        }
        this.menuMusicInterval = window.setInterval(playStep, 355);
    }

    public stopMenuMusic() {
        this.isMenuMusicPlaying = false;
        if (this.menuMusicInterval !== undefined) {
            clearInterval(this.menuMusicInterval);
            this.menuMusicInterval = undefined;
        }
    }

    public toggleMusicMute(): boolean {
        this.isMusicMuted = !this.isMusicMuted;
        localStorage.setItem('wanderer_music_muted', this.isMusicMuted.toString());
        return this.isMusicMuted;
    }

    public getIsMusicMuted(): boolean {
        return this.isMusicMuted;
    }

    private playPluckedStringNote(freq: number, time: number, pan: number, volume: number) {
        if (!this.ctx || !this.masterGain) return;
        try {
            const osc = this.ctx.createOscillator();
            const subOsc = this.ctx.createOscillator();
            const filter = this.ctx.createBiquadFilter();
            const gain = this.ctx.createGain();
            const panner = this.ctx.createStereoPanner();

            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, time);

            subOsc.type = 'sine';
            subOsc.frequency.setValueAtTime(freq * 2, time); // Sanfter Oberton für Akustik-Zupf-Charakter

            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(2100, time);
            filter.frequency.exponentialRampToValueAtTime(420, time + 0.65);

            gain.gain.setValueAtTime(0.0005, time);
            gain.gain.linearRampToValueAtTime(volume, time + 0.018);
            gain.gain.exponentialRampToValueAtTime(0.0006, time + 0.75);

            const subGain = this.ctx.createGain();
            subGain.gain.value = 0.25;

            panner.pan.value = Math.max(-0.8, Math.min(0.8, pan));

            osc.connect(filter);
            subOsc.connect(subGain);
            subGain.connect(filter);
            filter.connect(gain);
            gain.connect(panner);
            panner.connect(this.masterGain);

            osc.start(time);
            subOsc.start(time);
            osc.stop(time + 0.78);
            subOsc.stop(time + 0.78);
        } catch (e) { }
    }

    private playWarmPadNote(freq: number, time: number, duration: number, volume: number) {
        if (!this.ctx || !this.masterGain) return;
        try {
            const osc = this.ctx.createOscillator();
            const filter = this.ctx.createBiquadFilter();
            const gain = this.ctx.createGain();

            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, time);

            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(480, time);

            gain.gain.setValueAtTime(0.0005, time);
            gain.gain.linearRampToValueAtTime(volume, time + 0.35);
            gain.gain.exponentialRampToValueAtTime(0.0005, time + duration);

            osc.connect(filter);
            filter.connect(gain);
            gain.connect(this.masterGain);

            osc.start(time);
            osc.stop(time + duration + 0.05);
        } catch (e) { }
    }

    /**
     * NEU: Kurze, aufbauende Aufbruchs-Melodie beim Start einer Etappe (0.00 KM)!
     */
    public playStartMarchMelody() {
        if (!this.ctx) this.initAudio();
        if (this.isMuted || !this.ctx || !this.masterGain) return;
        try {
            if (this.ctx.state === 'suspended') this.ctx.resume();
            const now = this.ctx.currentTime;
            const notes = [261.63, 329.63, 392.00, 523.25];
            notes.forEach((f, idx) => {
                this.playPluckedStringNote(f, now + idx * 0.14, (idx - 1.5) * 0.2, 0.11);
            });
        } catch (e) { }
    }

    public stopAllAmbience() {
        this.isAmbienceStopped = true;
        if (!this.ctx) return;
        const now = this.ctx.currentTime;

        if (this.waterGain) {
            this.waterGain.gain.cancelScheduledValues(now);
            this.waterGain.gain.setValueAtTime(0.0001, now);
        }
        if (this.rainGain) {
            this.rainGain.gain.cancelScheduledValues(now);
            this.rainGain.gain.setValueAtTime(0.0001, now);
        }
        if (this.windDeepGain) {
            this.windDeepGain.gain.cancelScheduledValues(now);
            this.windDeepGain.gain.setValueAtTime(0.0001, now);
        }
        if (this.canopyGain) {
            this.canopyGain.gain.cancelScheduledValues(now);
            this.canopyGain.gain.setValueAtTime(0.0001, now);
        }
    }

    public resumeAmbience() {
        this.isAmbienceStopped = false;
    }

    private createPinkNoiseBuffer(seconds: number): AudioBuffer {
        const bufferSize = this.ctx!.sampleRate * seconds;
        const buffer = this.ctx!.createBuffer(1, bufferSize, this.ctx!.sampleRate);
        const output = buffer.getChannelData(0);

        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < bufferSize; i++) {
            const white = Math.random() * 2 - 1;
            b0 = 0.99886 * b0 + white * 0.0555179;
            b1 = 0.99332 * b1 + white * 0.0750759;
            b2 = 0.96900 * b2 + white * 0.1538520;
            b3 = 0.86650 * b3 + white * 0.3104856;
            b4 = 0.55000 * b4 + white * 0.5329522;
            b5 = -0.7616 * b5 - white * 0.0168980;
            output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
            b6 = white * 0.115926;
        }
        return buffer;
    }

    private startForestAmbience() {
        if (!this.ctx || !this.masterGain || !this.pinkNoiseBuffer) return;
        try {
            this.windSource = this.ctx.createBufferSource();
            this.windSource.buffer = this.pinkNoiseBuffer;
            this.windSource.loop = true;

            this.windDeepFilter = this.ctx.createBiquadFilter();
            this.windDeepFilter.type = 'lowpass';
            this.windDeepFilter.frequency.value = 160;

            this.windDeepGain = this.ctx.createGain();
            this.windDeepGain.gain.value = 0.0001;

            this.windSource.connect(this.windDeepFilter);
            this.windDeepFilter.connect(this.windDeepGain);
            this.windDeepGain.connect(this.masterGain);

            this.canopySource = this.ctx.createBufferSource();
            this.canopySource.buffer = this.pinkNoiseBuffer;
            this.canopySource.loop = true;

            this.canopyFilter = this.ctx.createBiquadFilter();
            this.canopyFilter.type = 'bandpass';
            this.canopyFilter.frequency.value = 950;
            this.canopyFilter.Q.value = 0.85;

            this.canopyGain = this.ctx.createGain();
            this.canopyGain.gain.value = 0.0001;

            this.canopySource.connect(this.canopyFilter);
            this.canopyFilter.connect(this.canopyGain);
            this.canopyGain.connect(this.masterGain);

            this.windSource.start(0);
            this.canopySource.start(0.5);
        } catch (e) { }
    }

    private setupContinuousWaterEngine() {
        if (!this.ctx || !this.masterGain || !this.pinkNoiseBuffer) return;
        try {
            this.waterSource = this.ctx.createBufferSource();
            this.waterSource.buffer = this.pinkNoiseBuffer;
            this.waterSource.loop = true;

            this.waterFilter = this.ctx.createBiquadFilter();
            this.waterFilter.type = 'bandpass';
            this.waterFilter.frequency.value = 550;
            this.waterFilter.Q.value = 0.75;

            this.waterBabbleLfo = this.ctx.createOscillator();
            this.waterBabbleLfo.type = 'sine';
            this.waterBabbleLfo.frequency.value = 5.0;
            const babbleDepth = this.ctx.createGain();
            babbleDepth.gain.value = 150;
            this.waterBabbleLfo.connect(babbleDepth);
            babbleDepth.connect(this.waterFilter.frequency);

            this.waterPanner = this.ctx.createStereoPanner();
            this.waterGain = this.ctx.createGain();
            this.waterGain.gain.value = 0.0001;

            this.waterSource.connect(this.waterFilter);
            this.waterFilter.connect(this.waterPanner);
            this.waterPanner.connect(this.waterGain);
            this.waterGain.connect(this.masterGain);

            this.waterBabbleLfo.start(0);
            this.waterSource.start(0);
        } catch (e) { }
    }

    private setupRainEngine() {
        if (!this.ctx || !this.masterGain || !this.pinkNoiseBuffer) return;
        try {
            this.rainSource = this.ctx.createBufferSource();
            this.rainSource.buffer = this.pinkNoiseBuffer;
            this.rainSource.loop = true;

            this.rainFilter = this.ctx.createBiquadFilter();
            this.rainFilter.type = 'bandpass';
            this.rainFilter.frequency.value = 1850;
            this.rainFilter.Q.value = 0.65;

            this.rainGain = this.ctx.createGain();
            this.rainGain.gain.value = 0.0001;

            this.rainSource.connect(this.rainFilter);
            this.rainFilter.connect(this.rainGain);
            this.rainGain.connect(this.masterGain);

            this.rainSource.start(1.0);
        } catch (e) { }
    }

    public updateAmbience(
        dt: number,
        isNight: boolean,
        weather: WeatherType,
        rainIntensity: number,
        windStrength = 0
    ) {
        if (this.isMuted || this.isAmbienceStopped || !this.ctx) return;
        const now = this.ctx.currentTime;

        if (this.windDeepGain && this.windDeepFilter && this.canopyGain && this.canopyFilter) {
            if (windStrength < 0.04) {
                this.windDeepGain.gain.setTargetAtTime(0.0001, now, 0.8);
                this.canopyGain.gain.setTargetAtTime(0.0001, now, 0.8);
                this.windDeepFilter.frequency.setTargetAtTime(140, now, 0.8);
            } else {
                const targetWindVol = Math.pow(windStrength, 1.35) * 0.24;
                const targetCanopyVol = Math.pow(windStrength, 1.2) * 0.075;
                const targetDeepFreq = 160 + windStrength * 230;
                const targetCanopyFreq = 850 + windStrength * 650;

                this.windDeepGain.gain.setTargetAtTime(targetWindVol, now, 0.45);
                this.canopyGain.gain.setTargetAtTime(targetCanopyVol, now, 0.45);
                this.windDeepFilter.frequency.setTargetAtTime(targetDeepFreq, now, 0.45);
                this.canopyFilter.frequency.setTargetAtTime(targetCanopyFreq, now, 0.45);
            }
        }

        if (this.rainGain && this.rainFilter) {
            const targetRainVol = rainIntensity * (weather === 'STORM' ? 0.28 : 0.18);
            this.rainGain.gain.setTargetAtTime(Math.max(0.0001, targetRainVol), now, 0.4);
        }

        this.ambientTimer -= dt;
        if (this.ambientTimer <= 0) {
            this.ambientTimer = 3.0 + Math.random() * 3.8;
            const pan = (Math.random() * 1.6) - 0.8;
            const roll = Math.random();

            if (weather === 'STORM' && roll < 0.42) {
                this.playThunder();
            } else if (isNight) {
                if (roll < 0.65) this.playCricketChirp(pan);
                else this.playBirdSong(pan);
            } else if (weather !== 'STORM') {
                if (roll < 0.86) {
                    this.playBirdSong(pan);
                    if (Math.random() < 0.45) {
                        setTimeout(() => {
                            if (!this.isAmbienceStopped) this.playBirdSong(-pan * 0.8);
                        }, 480 + Math.random() * 420);
                    }
                } else {
                    this.playCricketChirp(pan);
                }
            }
        }

        if (!isNight && weather !== 'STORM' && weather !== 'RAIN') {
            this.woodpeckerTimer -= dt;
            if (this.woodpeckerTimer <= 0) {
                this.woodpeckerTimer = 14 + Math.random() * 18;
                this.playWoodpeckerTap((Math.random() * 1.5) - 0.75, 0.7);
            }
        }
    }

    public updateSpatialWater(
        proximity: number,
        pan: number,
        waterType: 'STREAM' | 'WATERFALL' | 'RIVER' | 'LAKE' | boolean = 'STREAM'
    ) {
        if (this.isMuted || this.isAmbienceStopped || !this.ctx || !this.waterGain || !this.waterFilter || !this.waterPanner) return;
        const now = this.ctx.currentTime;
        const clampedProx = Math.max(0, Math.min(1, proximity));
        const type = typeof waterType === 'boolean' ? (waterType ? 'WATERFALL' : 'STREAM') : waterType;

        let maxVol = 0.22;
        let baseFreq = 580;
        let lfoSpeed = 5.5;

        if (type === 'WATERFALL') {
            maxVol = 0.38;
            baseFreq = 420;
            lfoSpeed = 3.2;
        } else if (type === 'RIVER') {
            maxVol = 0.30;
            baseFreq = 480;
            lfoSpeed = 4.2;
        } else if (type === 'LAKE') {
            maxVol = 0.18;
            baseFreq = 350;
            lfoSpeed = 0.75;
        }

        const targetGain = clampedProx * clampedProx * maxVol;
        const targetFreq = baseFreq + (clampedProx * 400);

        this.waterGain.gain.setTargetAtTime(targetGain, now, 0.08);
        this.waterFilter.frequency.setTargetAtTime(targetFreq, now, 0.1);
        this.waterPanner.pan.setTargetAtTime(Math.max(-0.9, Math.min(0.9, pan)), now, 0.08);
        if (this.waterBabbleLfo) {
            this.waterBabbleLfo.frequency.setTargetAtTime(lfoSpeed, now, 0.2);
        }
    }

    public playVictoryFanfare() {
        if (!this.ctx) this.initAudio();
        if (this.isMuted || !this.ctx || !this.masterGain) return;
        try {
            if (this.ctx.state === 'suspended') this.ctx.resume();
            const now = this.ctx.currentTime;

            const melody = [
                { freq: 261.63, start: 0.00, dur: 0.14, vol: 0.16 },
                { freq: 329.63, start: 0.15, dur: 0.14, vol: 0.16 },
                { freq: 392.00, start: 0.30, dur: 0.14, vol: 0.18 },
                { freq: 523.25, start: 0.45, dur: 0.32, vol: 0.22 },
                { freq: 392.00, start: 0.82, dur: 0.18, vol: 0.18 },
                { freq: 523.25, start: 1.02, dur: 1.35, vol: 0.24 },
                { freq: 659.25, start: 1.02, dur: 1.35, vol: 0.16 },
                { freq: 783.99, start: 1.02, dur: 1.35, vol: 0.14 }
            ];

            melody.forEach(n => {
                const t = now + n.start;
                const osc = this.ctx!.createOscillator();
                const filter = this.ctx!.createBiquadFilter();
                const gain = this.ctx!.createGain();

                osc.type = 'triangle';
                osc.frequency.setValueAtTime(n.freq, t);

                filter.type = 'lowpass';
                filter.frequency.setValueAtTime(1800, t);

                gain.gain.setValueAtTime(0.001, t);
                gain.gain.linearRampToValueAtTime(n.vol, t + 0.025);
                gain.gain.exponentialRampToValueAtTime(0.0008, t + n.dur);

                osc.connect(filter);
                filter.connect(gain);
                gain.connect(this.masterGain!);

                osc.start(t);
                osc.stop(t + n.dur + 0.03);
            });
        } catch (e) { }
    }

    public playKarmaBoostSound() {
        if (!this.ctx) this.initAudio();
        if (this.isMuted || !this.ctx || !this.masterGain) return;
        try {
            if (this.ctx.state === 'suspended') this.ctx.resume();
            const now = this.ctx.currentTime;
            const notes = [329.63, 440.00, 554.37, 659.25];
            notes.forEach((freq, idx) => {
                const t = now + idx * 0.075;
                const osc = this.ctx!.createOscillator();
                const gain = this.ctx!.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, t);

                gain.gain.setValueAtTime(0.001, t);
                gain.gain.linearRampToValueAtTime(0.12, t + 0.02);
                gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.45);

                osc.connect(gain);
                gain.connect(this.masterGain!);
                osc.start(t);
                osc.stop(t + 0.48);
            });
        } catch (e) { }
    }

    public playHeartbeat(intensity = 0.5) {
        if (!this.ctx) this.initAudio();
        if (this.isMuted || this.isAmbienceStopped || !this.ctx || !this.masterGain) return;
        try {
            if (this.ctx.state === 'suspended') this.ctx.resume();
            const now = this.ctx.currentTime;
            const vol = Math.min(0.24, Math.max(0.02, intensity * 0.22));

            const beats = [
                { delay: 0, fStart: 82, fEnd: 38, dur: 0.09, gainMult: 1.0 },
                { delay: 0.115, fStart: 68, fEnd: 32, dur: 0.08, gainMult: 0.72 }
            ];

            beats.forEach(b => {
                const t = now + b.delay;
                const osc = this.ctx!.createOscillator();
                const gain = this.ctx!.createGain();

                osc.type = 'sine';
                osc.frequency.setValueAtTime(b.fStart, t);
                osc.frequency.exponentialRampToValueAtTime(b.fEnd, t + b.dur);

                gain.gain.setValueAtTime(0.0005, t);
                gain.gain.linearRampToValueAtTime(vol * b.gainMult, t + 0.015);
                gain.gain.exponentialRampToValueAtTime(0.0005, t + b.dur);

                osc.connect(gain);
                gain.connect(this.masterGain!);
                osc.start(t);
                osc.stop(t + b.dur + 0.01);
            });
        } catch (e) { }
    }

    public playStepSound(effort = 1.0) {
        if (!this.ctx) this.initAudio();
        if (this.isMuted || this.isAmbienceStopped || !this.ctx || !this.masterGain || !this.pinkNoiseBuffer) return;

        try {
            if (this.ctx.state === 'suspended') this.ctx.resume();
            const now = this.ctx.currentTime;
            this.isLeftFoot = !this.isLeftFoot;

            const footVariation = (this.isLeftFoot ? 0.94 : 1.06) * (0.95 + Math.random() * 0.1);
            const vol = Math.min(1.2, Math.max(0.6, effort * 0.85));

            const stepSource = this.ctx.createBufferSource();
            stepSource.buffer = this.pinkNoiseBuffer;

            const stepFilter = this.ctx.createBiquadFilter();
            stepFilter.type = 'bandpass';
            stepFilter.frequency.value = 340 * footVariation;
            stepFilter.Q.value = 1.0;

            const stepGain = this.ctx.createGain();
            stepGain.gain.setValueAtTime(0.001, now);
            stepGain.gain.linearRampToValueAtTime(0.12 * vol, now + 0.025);
            stepGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);

            stepSource.connect(stepFilter);
            stepFilter.connect(stepGain);
            stepGain.connect(this.masterGain);

            const randomOffset = Math.random() * 3.0;
            stepSource.start(now, randomOffset, 0.18);

            const crunchSource = this.ctx.createBufferSource();
            crunchSource.buffer = this.pinkNoiseBuffer;

            const crunchFilter = this.ctx.createBiquadFilter();
            crunchFilter.type = 'bandpass';
            crunchFilter.frequency.value = 1650 * footVariation;
            crunchFilter.Q.value = 1.6;

            const crunchGain = this.ctx.createGain();
            crunchGain.gain.setValueAtTime(0.0001, now + 0.03);
            crunchGain.gain.linearRampToValueAtTime(0.05 * vol, now + 0.055);
            crunchGain.gain.exponentialRampToValueAtTime(0.0006, now + 0.19);

            crunchSource.connect(crunchFilter);
            crunchFilter.connect(crunchGain);
            crunchGain.connect(this.masterGain);
            crunchSource.start(now + 0.03, randomOffset + 0.2, 0.18);
        } catch (e) { }
    }

    public playSpotAvailableCue(pan = 0.2) {
        if (!this.ctx) this.initAudio();
        if (this.isMuted || !this.ctx || !this.masterGain) return;
        try {
            if (this.ctx.state === 'suspended') this.ctx.resume();
            const now = this.ctx.currentTime;
            const panner = this.ctx.createStereoPanner();
            panner.pan.value = Math.max(-0.8, Math.min(0.8, pan));
            panner.connect(this.masterGain);

            const notes = [587.33, 880.0];
            notes.forEach((freq, idx) => {
                const t = now + idx * 0.085;
                const osc = this.ctx!.createOscillator();
                const gain = this.ctx!.createGain();

                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, t);

                gain.gain.setValueAtTime(0.001, t);
                gain.gain.linearRampToValueAtTime(0.08, t + 0.012);
                gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.22);

                osc.connect(gain);
                gain.connect(panner);
                osc.start(t);
                osc.stop(t + 0.24);
            });
        } catch (e) { }
    }

    public playHikerGreeting(pan = 0.25) {
        if (!this.ctx) this.initAudio();
        if (this.isMuted || !this.ctx || !this.masterGain) return;
        try {
            if (this.ctx.state === 'suspended') this.ctx.resume();
            const now = this.ctx.currentTime;
            const panner = this.ctx.createStereoPanner();
            panner.pan.value = Math.max(-0.8, Math.min(0.8, pan));
            panner.connect(this.masterGain);

            const syllables = [
                { f1: 415, f2: 440, t: 0, d: 0.11 },
                { f1: 350, f2: 330, t: 0.13, d: 0.18 }
            ];
            syllables.forEach(s => {
                const osc = this.ctx!.createOscillator();
                const gain = this.ctx!.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(s.f1, now + s.t);
                osc.frequency.linearRampToValueAtTime(s.f2, now + s.t + s.d);

                gain.gain.setValueAtTime(0.001, now + s.t);
                gain.gain.linearRampToValueAtTime(0.075, now + s.t + 0.02);
                gain.gain.exponentialRampToValueAtTime(0.0008, now + s.t + s.d);

                osc.connect(gain);
                gain.connect(panner);
                osc.start(now + s.t);
                osc.stop(now + s.t + s.d + 0.02);
            });
        } catch (e) { }
    }

    public playPlasterSound() {
        if (!this.ctx) this.initAudio();
        if (this.isMuted || !this.ctx || !this.masterGain || !this.pinkNoiseBuffer) return;
        try {
            const now = this.ctx.currentTime;
            const src = this.ctx.createBufferSource();
            src.buffer = this.pinkNoiseBuffer;
            const filter = this.ctx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(1600, now);
            filter.frequency.exponentialRampToValueAtTime(3200, now + 0.14);
            filter.Q.value = 2.5;

            const nGain = this.ctx.createGain();
            nGain.gain.setValueAtTime(0.01, now);
            nGain.gain.linearRampToValueAtTime(0.14, now + 0.03);
            nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

            src.connect(filter);
            filter.connect(nGain);
            nGain.connect(this.masterGain);
            src.start(now, 1.0, 0.17);

            [440, 554.37].forEach((freq, i) => {
                const t = now + 0.16 + i * 0.09;
                const osc = this.ctx!.createOscillator();
                const g = this.ctx!.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, t);
                g.gain.setValueAtTime(0.001, t);
                g.gain.linearRampToValueAtTime(0.09, t + 0.02);
                g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
                osc.connect(g);
                g.connect(this.masterGain!);
                osc.start(t);
                osc.stop(t + 0.3);
            });
        } catch (e) { }
    }

    public playNegativeEventSound() {
        if (!this.ctx) this.initAudio();
        if (this.isMuted || !this.ctx || !this.masterGain) return;
        try {
            const now = this.ctx.currentTime;
            const notes = [311.13, 233.08];
            notes.forEach((freq, idx) => {
                const t = now + idx * 0.14;
                const osc = this.ctx!.createOscillator();
                const gain = this.ctx!.createGain();
                osc.type = 'sawtooth';

                const filter = this.ctx!.createBiquadFilter();
                filter.type = 'lowpass';
                filter.frequency.value = 520;

                osc.frequency.setValueAtTime(freq, t);
                gain.gain.setValueAtTime(0.001, t);
                gain.gain.linearRampToValueAtTime(0.11, t + 0.02);
                gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);

                osc.connect(filter);
                filter.connect(gain);
                gain.connect(this.masterGain!);
                osc.start(t);
                osc.stop(t + 0.28);
            });
        } catch (e) { }
    }

    public playDrinkSound() {
        if (!this.ctx) this.initAudio();
        if (this.isMuted || !this.ctx || !this.masterGain) return;
        try {
            const now = this.ctx.currentTime;
            for (let i = 0; i < 3; i++) {
                const t = now + i * 0.14;
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();

                osc.type = 'sine';
                osc.frequency.setValueAtTime(290 + i * 35, t);
                osc.frequency.exponentialRampToValueAtTime(640 + i * 40, t + 0.09);

                gain.gain.setValueAtTime(0.001, t);
                gain.gain.linearRampToValueAtTime(0.14, t + 0.02);
                gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);

                osc.connect(gain);
                gain.connect(this.masterGain);
                osc.start(t);
                osc.stop(t + 0.12);
            }
        } catch (e) { }
    }

    public playEatSound() {
        if (!this.ctx) this.initAudio();
        if (this.isMuted || !this.ctx || !this.masterGain || !this.pinkNoiseBuffer) return;
        try {
            const now = this.ctx.currentTime;
            for (let i = 0; i < 3; i++) {
                const t = now + i * 0.15;
                const src = this.ctx.createBufferSource();
                src.buffer = this.pinkNoiseBuffer;

                const filter = this.ctx.createBiquadFilter();
                filter.type = 'bandpass';
                filter.frequency.value = 1300 + i * 250;
                filter.Q.value = 1.4;

                const gain = this.ctx.createGain();
                gain.gain.setValueAtTime(0.001, t);
                gain.gain.linearRampToValueAtTime(0.18, t + 0.015);
                gain.gain.exponentialRampToValueAtTime(0.002, t + 0.1);

                src.connect(filter);
                filter.connect(gain);
                gain.connect(this.masterGain);
                src.start(t, Math.random() * 2, 0.11);
            }
        } catch (e) { }
    }

    public playBoostFanfare() {
        if (!this.ctx) this.initAudio();
        if (this.isMuted || !this.ctx || !this.masterGain) return;
        try {
            const now = this.ctx.currentTime;
            const chord = [392.00, 493.88, 587.33, 783.99];
            chord.forEach((freq, idx) => {
                const t = now + idx * 0.09;
                const osc = this.ctx!.createOscillator();
                const gain = this.ctx!.createGain();

                osc.type = 'triangle';
                osc.frequency.setValueAtTime(freq, t);

                gain.gain.setValueAtTime(0.001, t);
                gain.gain.linearRampToValueAtTime(0.11, t + 0.03);
                gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.55);

                osc.connect(gain);
                gain.connect(this.masterGain!);
                osc.start(t);
                osc.stop(t + 0.58);
            });
        } catch (e) { }
    }

    public playJacketZip(puttingOn: boolean) {
        if (!this.ctx) this.initAudio();
        if (this.isMuted || !this.ctx || !this.masterGain || !this.pinkNoiseBuffer) return;
        try {
            const now = this.ctx.currentTime;
            const src = this.ctx.createBufferSource();
            src.buffer = this.pinkNoiseBuffer;

            const filter = this.ctx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.Q.value = 3.5;
            filter.frequency.setValueAtTime(puttingOn ? 900 : 2800, now);
            filter.frequency.exponentialRampToValueAtTime(puttingOn ? 2800 : 900, now + 0.24);

            const gain = this.ctx.createGain();
            gain.gain.setValueAtTime(0.01, now);
            gain.gain.linearRampToValueAtTime(0.15, now + 0.05);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

            src.connect(filter);
            filter.connect(gain);
            gain.connect(this.masterGain);
            src.start(now, 0.5, 0.28);
        } catch (e) { }
    }

    public playCricketChirp(pan = 0.2) {
        if (this.isMuted || !this.ctx || !this.masterGain) return;
        try {
            const now = this.ctx.currentTime;
            const panner = this.ctx.createStereoPanner();
            panner.pan.value = pan;
            panner.connect(this.masterGain);

            for (let i = 0; i < 4; i++) {
                const t = now + i * 0.05;
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(4100 + (i % 2) * 120, t);

                gain.gain.setValueAtTime(0.001, t);
                gain.gain.linearRampToValueAtTime(0.016, t + 0.01);
                gain.gain.exponentialRampToValueAtTime(0.0005, t + 0.035);

                osc.connect(gain);
                gain.connect(panner);
                osc.start(t);
                osc.stop(t + 0.04);
            }
        } catch (e) { }
    }

    public playThunder() {
        if (this.isMuted || !this.ctx || !this.masterGain || !this.pinkNoiseBuffer) return;
        try {
            const now = this.ctx.currentTime;
            const src = this.ctx.createBufferSource();
            src.buffer = this.pinkNoiseBuffer;

            const filter = this.ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(160, now);
            filter.frequency.exponentialRampToValueAtTime(55, now + 2.4);

            const gain = this.ctx.createGain();
            gain.gain.setValueAtTime(0.001, now);
            gain.gain.linearRampToValueAtTime(0.34, now + 0.25);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 2.5);

            src.connect(filter);
            filter.connect(gain);
            gain.connect(this.masterGain);
            src.start(now, 0, 2.6);
        } catch (e) { }
    }

    public playLeafRustle(pan = 0) {
        if (this.isMuted || !this.ctx || !this.masterGain || !this.pinkNoiseBuffer) return;
        try {
            const now = this.ctx.currentTime;
            const panner = this.ctx.createStereoPanner();
            panner.pan.value = Math.max(-0.9, Math.min(0.9, pan));
            panner.connect(this.masterGain);

            const bursts = 3 + Math.floor(Math.random() * 3);
            for (let i = 0; i < bursts; i++) {
                const start = now + i * (0.065 + Math.random() * 0.05);
                const dur = 0.055 + Math.random() * 0.04;

                const src = this.ctx.createBufferSource();
                src.buffer = this.pinkNoiseBuffer;

                const filter = this.ctx.createBiquadFilter();
                filter.type = 'bandpass';
                filter.frequency.value = 2400 + Math.random() * 1100;
                filter.Q.value = 2.0;

                const gain = this.ctx.createGain();
                gain.gain.setValueAtTime(0.001, start);
                gain.gain.linearRampToValueAtTime(0.085, start + 0.015);
                gain.gain.exponentialRampToValueAtTime(0.001, start + dur);

                src.connect(filter);
                filter.connect(gain);
                gain.connect(panner);
                src.start(start, Math.random() * 4, dur);
            }
        } catch (e) { }
    }

    public playBirdSong(pan = (Math.random() * 1.4 - 0.7)) {
        if (this.isMuted || !this.ctx || !this.masterGain) return;
        try {
            if (this.ctx.state === 'suspended') this.ctx.resume();
            const now = this.ctx.currentTime;

            const panner = this.ctx.createStereoPanner();
            panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));
            panner.connect(this.masterGain);

            const species = Math.floor(Math.random() * 4);
            const notes = species === 0 ? 5 : (species === 1 ? 3 : 4);
            const basePitch = species === 0 ? 2600 : (species === 1 ? 1850 : (species === 2 ? 2300 : 2900));
            let timeCursor = now;

            for (let n = 0; n < notes; n++) {
                const noteDur = 0.065 + Math.random() * 0.075;
                const fStart = basePitch * (0.92 + Math.random() * 0.25);
                const fMid = fStart * (1.08 + Math.random() * 0.15);
                const fEnd = fStart * (Math.random() > 0.45 ? 1.18 : 0.85);

                const osc = this.ctx.createOscillator();
                const mod = this.ctx.createOscillator();
                const modGain = this.ctx.createGain();
                const gain = this.ctx.createGain();

                osc.type = 'sine';
                mod.type = 'sine';
                mod.frequency.setValueAtTime(22 + Math.random() * 18, timeCursor);
                modGain.gain.setValueAtTime(65, timeCursor);

                mod.connect(modGain);
                modGain.connect(osc.frequency);

                osc.frequency.setValueAtTime(fStart, timeCursor);
                osc.frequency.exponentialRampToValueAtTime(fMid, timeCursor + noteDur * 0.5);
                osc.frequency.exponentialRampToValueAtTime(fEnd, timeCursor + noteDur);

                gain.gain.setValueAtTime(0.0005, timeCursor);
                gain.gain.linearRampToValueAtTime(0.048, timeCursor + 0.018);
                gain.gain.exponentialRampToValueAtTime(0.0005, timeCursor + noteDur);

                osc.connect(gain);
                gain.connect(panner);

                mod.start(timeCursor);
                osc.start(timeCursor);
                mod.stop(timeCursor + noteDur + 0.01);
                osc.stop(timeCursor + noteDur + 0.01);

                timeCursor += noteDur + 0.025 + Math.random() * 0.045;
            }
        } catch (e) { }
    }

    public playChime() {
        if (this.isMuted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
        try {
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(523.25, now);
            osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.35);
            gain.gain.setValueAtTime(0.09, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
            osc.connect(gain);
            gain.connect(this.masterGain);
            osc.start(now);
            osc.stop(now + 0.45);
        } catch (e) { }
    }

    public playOwlHoot(pan = 0) {
        if (this.isMuted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
        try {
            const now = this.ctx.currentTime;
            const panner = this.ctx.createStereoPanner();
            panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));
            panner.connect(this.masterGain);

            const notes = [
                { t: 0, dur: 0.22, f1: 420, f2: 390 },
                { t: 0.34, dur: 0.48, f1: 370, f2: 335 }
            ];
            notes.forEach(n => {
                const osc = this.ctx!.createOscillator();
                const gain = this.ctx!.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(n.f1, now + n.t);
                osc.frequency.exponentialRampToValueAtTime(n.f2, now + n.t + n.dur);
                gain.gain.setValueAtTime(0.001, now + n.t);
                gain.gain.linearRampToValueAtTime(0.065, now + n.t + 0.05);
                gain.gain.exponentialRampToValueAtTime(0.0005, now + n.t + n.dur);
                osc.connect(gain);
                gain.connect(panner);
                osc.start(now + n.t);
                osc.stop(now + n.t + n.dur + 0.02);
            });
        } catch (e) { }
    }

    public playDiscoveryChime(pan = 0) {
        if (this.isMuted || !this.ctx || !this.masterGain) return;
        try {
            if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => { });
            const now = this.ctx.currentTime;
            const panner = this.ctx.createStereoPanner();
            panner.pan.value = Math.max(-0.8, Math.min(0.8, pan));
            panner.connect(this.masterGain);

            [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
                const t = now + idx * 0.065;
                const osc = this.ctx!.createOscillator();
                const gain = this.ctx!.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(f, t);
                gain.gain.setValueAtTime(0.001, t);
                gain.gain.linearRampToValueAtTime(0.085, t + 0.015);
                gain.gain.exponentialRampToValueAtTime(0.0005, t + 0.35);
                osc.connect(gain);
                gain.connect(panner);
                osc.start(t);
                osc.stop(t + 0.38);
            });
        } catch (e) { }
    }

    /**
     * Specht-Klopfen am Baumstamm (schneller hohler Holz-Trommelwirbel)
     */
    public playWoodpeckerTap(pan = 0, distanceScale = 1.0) {
        if (this.isMuted || this.isAmbienceStopped || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
        try {
            const now = this.ctx.currentTime;
            const panner = this.ctx.createStereoPanner();
            panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));
            panner.connect(this.masterGain);

            const taps = 5 + Math.floor(Math.random() * 4);
            const spacing = 0.044 + Math.random() * 0.012;
            const volMult = Math.max(0.35, Math.min(1.1, distanceScale));

            for (let i = 0; i < taps; i++) {
                const t = now + i * spacing;
                const pitch = (760 + Math.random() * 140) * (1 - i * 0.015);

                const osc = this.ctx.createOscillator();
                const filter = this.ctx.createBiquadFilter();
                const gain = this.ctx.createGain();

                osc.type = 'triangle';
                osc.frequency.setValueAtTime(pitch, t);
                osc.frequency.exponentialRampToValueAtTime(pitch * 0.42, t + 0.024);

                filter.type = 'bandpass';
                filter.frequency.value = 920;
                filter.Q.value = 2.4;

                gain.gain.setValueAtTime(0.001, t);
                gain.gain.linearRampToValueAtTime(0.075 * volMult, t + 0.004);
                gain.gain.exponentialRampToValueAtTime(0.0005, t + 0.032);

                osc.connect(filter);
                filter.connect(gain);
                gain.connect(panner);
                osc.start(t);
                osc.stop(t + 0.036);
            }
        } catch (e) { }
    }

    /**
     * Eichhörnchen-Keckern beim Flitzen am Baumstamm
     */
    public playSquirrelChatter(pan = 0) {
        if (this.isMuted || this.isAmbienceStopped || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
        try {
            const now = this.ctx.currentTime;
            const panner = this.ctx.createStereoPanner();
            panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));
            panner.connect(this.masterGain);

            const chirps = [
                { t: 0, dur: 0.055, f1: 1450, f2: 2050 },
                { t: 0.08, dur: 0.050, f1: 1620, f2: 2220 },
                { t: 0.16, dur: 0.065, f1: 1500, f2: 1850 }
            ];
            chirps.forEach(c => {
                const osc = this.ctx!.createOscillator();
                const gain = this.ctx!.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(c.f1, now + c.t);
                osc.frequency.exponentialRampToValueAtTime(c.f2, now + c.t + c.dur * 0.65);

                gain.gain.setValueAtTime(0.0008, now + c.t);
                gain.gain.linearRampToValueAtTime(0.036, now + c.t + 0.01);
                gain.gain.exponentialRampToValueAtTime(0.0005, now + c.t + c.dur);

                osc.connect(gain);
                gain.connect(panner);
                osc.start(now + c.t);
                osc.stop(now + c.t + c.dur + 0.01);
            });
        } catch (e) { }
    }

    /**
     * Hase hoppelt mit schnellen, weichen Sprüngen durch das Gras davon
     */
    public playRabbitHop(pan = 0) {
        if (this.isMuted || this.isAmbienceStopped || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
        try {
            const now = this.ctx.currentTime;
            const panner = this.ctx.createStereoPanner();
            panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));
            panner.connect(this.masterGain);

            for (let i = 0; i < 4; i++) {
                const t = now + i * 0.11;
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(140 - i * 8, t);
                osc.frequency.exponentialRampToValueAtTime(58, t + 0.065);

                gain.gain.setValueAtTime(0.001, t);
                gain.gain.linearRampToValueAtTime(0.055 * (1 - i * 0.16), t + 0.01);
                gain.gain.exponentialRampToValueAtTime(0.0005, t + 0.075);

                osc.connect(gain);
                gain.connect(panner);
                osc.start(t);
                osc.stop(t + 0.08);
            }
        } catch (e) { }
    }

    /**
     * Reh-Warnruf / Steinbock-Schnauben + flüchtende Huftritte
     */
    public playDeerAlert(pan = 0, isIbex = false) {
        if (this.isMuted || this.isAmbienceStopped || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
        try {
            const now = this.ctx.currentTime;
            const panner = this.ctx.createStereoPanner();
            panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));
            panner.connect(this.masterGain);

            // Kurzer charakteristischer Ruf/Schnauber vor dem Davonspringen
            const callOsc = this.ctx.createOscillator();
            const callFilter = this.ctx.createBiquadFilter();
            const callGain = this.ctx.createGain();

            callOsc.type = 'sawtooth';
            callOsc.frequency.setValueAtTime(isIbex ? 270 : 490, now);
            callOsc.frequency.exponentialRampToValueAtTime(isIbex ? 175 : 310, now + 0.16);

            callFilter.type = 'bandpass';
            callFilter.frequency.value = isIbex ? 540 : 880;
            callFilter.Q.value = 2.2;

            callGain.gain.setValueAtTime(0.001, now);
            callGain.gain.linearRampToValueAtTime(0.048, now + 0.025);
            callGain.gain.exponentialRampToValueAtTime(0.0006, now + 0.18);

            callOsc.connect(callFilter);
            callFilter.connect(callGain);
            callGain.connect(panner);
            callOsc.start(now);
            callOsc.stop(now + 0.20);

            // 4 schnell abklingende Sprünge
            for (let i = 0; i < 4; i++) {
                const t = now + 0.14 + i * 0.125;
                const thud = this.ctx.createOscillator();
                const tGain = this.ctx.createGain();
                thud.type = 'triangle';
                thud.frequency.setValueAtTime(isIbex ? 150 : 115, t);
                thud.frequency.exponentialRampToValueAtTime(48, t + 0.07);

                tGain.gain.setValueAtTime(0.001, t);
                tGain.gain.linearRampToValueAtTime(0.065 * (1 - i * 0.18), t + 0.01);
                tGain.gain.exponentialRampToValueAtTime(0.0005, t + 0.085);

                thud.connect(tGain);
                tGain.connect(panner);
                thud.start(t);
                thud.stop(t + 0.09);
            }
        } catch (e) { }
    }

    /**
     * Kamera-Auslöser (mechanischer Doppel-Klick + kurzes Auslöser-Surren)
     */
    public playCameraShutter() {
        if (!this.ctx) this.initAudio();
        if (this.isMuted || !this.ctx || !this.masterGain || !this.pinkNoiseBuffer) return;
        try {
            if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => { });
            const now = this.ctx.currentTime;

            [0, 0.065].forEach((offset, idx) => {
                const src = this.ctx!.createBufferSource();
                src.buffer = this.pinkNoiseBuffer!;
                const filter = this.ctx!.createBiquadFilter();
                filter.type = 'bandpass';
                filter.frequency.value = idx === 0 ? 3200 : 2100;
                filter.Q.value = 1.8;

                const gain = this.ctx!.createGain();
                gain.gain.setValueAtTime(0.001, now + offset);
                gain.gain.linearRampToValueAtTime(idx === 0 ? 0.22 : 0.16, now + offset + 0.005);
                gain.gain.exponentialRampToValueAtTime(0.0005, now + offset + 0.05);

                src.connect(filter);
                filter.connect(gain);
                gain.connect(this.masterGain!);
                src.start(now + offset, idx * 0.4, 0.06);
            });
        } catch (e) { }
    }

    /**
     * Sanfter Smartphone-Navi-Ping bei Abzweigungs-Warnung
     */
    public playPhonePing() {
        if (!this.ctx) this.initAudio();
        if (this.isMuted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
        try {
            const now = this.ctx.currentTime;
            [880, 1174.66].forEach((freq, idx) => {
                const t = now + idx * 0.08;
                const osc = this.ctx!.createOscillator();
                const gain = this.ctx!.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, t);
                gain.gain.setValueAtTime(0.001, t);
                gain.gain.linearRampToValueAtTime(0.065, t + 0.01);
                gain.gain.exponentialRampToValueAtTime(0.0005, t + 0.16);
                osc.connect(gain);
                gain.connect(this.masterGain!);
                osc.start(t);
                osc.stop(t + 0.18);
            });
        } catch (e) { }
    }
}
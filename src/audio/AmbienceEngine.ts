import type { WeatherType } from '../domain/types';
import type { AudioContextManager, ReadyAudioNodes } from './AudioContextManager';
import type { WildlifeSynthesizer } from './WildlifeSynthesizer';

export type SpatialWaterKind = 'STREAM' | 'WATERFALL' | 'RIVER' | 'LAKE';

/**
 * Manages continuous procedural environmental loops (wind, forest canopy, spatial water, rain)
 * and schedules periodic ambient bird songs, crickets, thunder, and distant woodpeckers.
 */
export class AmbienceEngine {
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

    private ambientTimer = 2.5;
    private woodpeckerTimer = 10 + Math.random() * 14;
    private readonly audio: AudioContextManager;
    private readonly wildlife: WildlifeSynthesizer;

    constructor(audio: AudioContextManager, wildlife: WildlifeSynthesizer) {
        this.audio = audio;
        this.wildlife = wildlife;
        this.audio.onFirstInit((nodes) => this.setupLoops(nodes));
    }

    private setupLoops(nodes: ReadyAudioNodes): void {
        this.setupForestWind(nodes);
        this.setupWaterEngine(nodes);
        this.setupRainEngine(nodes);
    }

    private setupForestWind({ ctx, masterGain, pinkNoiseBuffer }: ReadyAudioNodes): void {
        try {
            this.windSource = ctx.createBufferSource();
            this.windSource.buffer = pinkNoiseBuffer;
            this.windSource.loop = true;

            this.windDeepFilter = ctx.createBiquadFilter();
            this.windDeepFilter.type = 'lowpass';
            this.windDeepFilter.frequency.value = 160;

            this.windDeepGain = ctx.createGain();
            this.windDeepGain.gain.value = 0.0001;

            this.windSource.connect(this.windDeepFilter);
            this.windDeepFilter.connect(this.windDeepGain);
            this.windDeepGain.connect(masterGain);

            this.canopySource = ctx.createBufferSource();
            this.canopySource.buffer = pinkNoiseBuffer;
            this.canopySource.loop = true;

            this.canopyFilter = ctx.createBiquadFilter();
            this.canopyFilter.type = 'bandpass';
            this.canopyFilter.frequency.value = 950;
            this.canopyFilter.Q.value = 0.85;

            this.canopyGain = ctx.createGain();
            this.canopyGain.gain.value = 0.0001;

            this.canopySource.connect(this.canopyFilter);
            this.canopyFilter.connect(this.canopyGain);
            this.canopyGain.connect(masterGain);

            this.windSource.start(0);
            this.canopySource.start(0.5);
        } catch { }
    }

    private setupWaterEngine({ ctx, masterGain, pinkNoiseBuffer }: ReadyAudioNodes): void {
        try {
            this.waterSource = ctx.createBufferSource();
            this.waterSource.buffer = pinkNoiseBuffer;
            this.waterSource.loop = true;

            this.waterFilter = ctx.createBiquadFilter();
            this.waterFilter.type = 'bandpass';
            this.waterFilter.frequency.value = 550;
            this.waterFilter.Q.value = 0.75;

            this.waterBabbleLfo = ctx.createOscillator();
            this.waterBabbleLfo.type = 'sine';
            this.waterBabbleLfo.frequency.value = 5.0;
            const babbleDepth = ctx.createGain();
            babbleDepth.gain.value = 150;
            this.waterBabbleLfo.connect(babbleDepth);
            babbleDepth.connect(this.waterFilter.frequency);

            this.waterPanner = ctx.createStereoPanner();
            this.waterGain = ctx.createGain();
            this.waterGain.gain.value = 0.0001;

            this.waterSource.connect(this.waterFilter);
            this.waterFilter.connect(this.waterPanner);
            this.waterPanner.connect(this.waterGain);
            this.waterGain.connect(masterGain);

            this.waterBabbleLfo.start(0);
            this.waterSource.start(0);
        } catch { }
    }

    private setupRainEngine({ ctx, masterGain, pinkNoiseBuffer }: ReadyAudioNodes): void {
        try {
            this.rainSource = ctx.createBufferSource();
            this.rainSource.buffer = pinkNoiseBuffer;
            this.rainSource.loop = true;

            this.rainFilter = ctx.createBiquadFilter();
            this.rainFilter.type = 'bandpass';
            this.rainFilter.frequency.value = 1850;
            this.rainFilter.Q.value = 0.65;

            this.rainGain = ctx.createGain();
            this.rainGain.gain.value = 0.0001;

            this.rainSource.connect(this.rainFilter);
            this.rainFilter.connect(this.rainGain);
            this.rainGain.connect(masterGain);

            this.rainSource.start(1.0);
        } catch { }
    }

    public stopAll(): void {
        this.audio.setAmbienceStopped(true);
        const nodes = this.audio.getNodes();
        if (!nodes) return;
        const now = nodes.ctx.currentTime;

        [this.waterGain, this.rainGain, this.windDeepGain, this.canopyGain].forEach(gain => {
            if (!gain) return;
            gain.gain.cancelScheduledValues(now);
            gain.gain.setValueAtTime(0.0001, now);
        });
    }

    public resume(): void {
        this.audio.setAmbienceStopped(false);
    }

    public updateAmbience(
        dt: number,
        isNight: boolean,
        weather: WeatherType,
        rainIntensity: number,
        windStrength = 0
    ): void {
        const nodes = this.audio.getNodes();
        if (this.audio.getIsMuted() || this.audio.getIsAmbienceStopped() || !nodes) return;
        const now = nodes.ctx.currentTime;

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
                this.wildlife.playThunder();
            } else if (isNight) {
                if (roll < 0.65) this.wildlife.playCricketChirp(pan);
                else this.wildlife.playBirdSong(pan);
            } else if (weather !== 'STORM') {
                if (roll < 0.86) {
                    this.wildlife.playBirdSong(pan);
                    if (Math.random() < 0.45) {
                        setTimeout(() => {
                            if (!this.audio.getIsAmbienceStopped()) {
                                this.wildlife.playBirdSong(-pan * 0.8);
                            }
                        }, 480 + Math.random() * 420);
                    }
                } else {
                    this.wildlife.playCricketChirp(pan);
                }
            }
        }

        if (!isNight && weather !== 'STORM' && weather !== 'RAIN') {
            this.woodpeckerTimer -= dt;
            if (this.woodpeckerTimer <= 0) {
                this.woodpeckerTimer = 14 + Math.random() * 18;
                this.wildlife.playWoodpeckerTap((Math.random() * 1.5) - 0.75, 0.7);
            }
        }
    }

    public updateSpatialWater(
        proximity: number,
        pan: number,
        waterType: SpatialWaterKind | boolean = 'STREAM'
    ): void {
        const nodes = this.audio.getNodes();
        if (
            this.audio.getIsMuted() ||
            this.audio.getIsAmbienceStopped() ||
            !nodes ||
            !this.waterGain ||
            !this.waterFilter ||
            !this.waterPanner
        ) {
            return;
        }
        const now = nodes.ctx.currentTime;
        const clampedProx = Math.max(0, Math.min(1, proximity));
        const type: SpatialWaterKind = typeof waterType === 'boolean' ? (waterType ? 'WATERFALL' : 'STREAM') : waterType;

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
}

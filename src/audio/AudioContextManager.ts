import type { SaveRepository } from '../persistence/SaveRepository';

export interface ReadyAudioNodes {
    ctx: AudioContext;
    masterGain: GainNode;
    pinkNoiseBuffer: AudioBuffer;
}

/**
 * Owns the single shared Web Audio AudioContext, master gain/compressor chain,
 * shared pink-noise buffer, mute state, and user-gesture unlock lifecycle.
 */
export class AudioContextManager {
    private ctx?: AudioContext;
    private masterGain?: GainNode;
    private compressor?: DynamicsCompressorNode;
    private pinkNoiseBuffer?: AudioBuffer;
    private unlockAbort?: AbortController;

    private isMuted = false;
    private isMusicMuted = false;
    private isAmbienceStopped = false;
    private readonly onFirstInitCallbacks: Array<(nodes: ReadyAudioNodes) => void> = [];
    private readonly saveRepo?: SaveRepository;

    constructor(saveRepo?: SaveRepository) {
        this.saveRepo = saveRepo;
        this.isMusicMuted = saveRepo ? saveRepo.loadMusicMuted() : false;
        this.registerUserGestureUnlock();
    }

    private registerUserGestureUnlock(): void {
        if (typeof window === 'undefined') return;
        this.unlockAbort = new AbortController();
        const { signal } = this.unlockAbort;

        const unlock = () => {
            this.initAudio();
            if (this.ctx && this.ctx.state === 'running') {
                this.unlockAbort?.abort();
            }
        };

        window.addEventListener('pointerdown', unlock, { passive: true, signal });
        window.addEventListener('click', unlock, { passive: true, signal });
        window.addEventListener('keydown', unlock, { passive: true, signal });
        window.addEventListener('wheel', unlock, { passive: true, signal });
    }

    public onFirstInit(callback: (nodes: ReadyAudioNodes) => void): void {
        if (this.ctx && this.masterGain && this.pinkNoiseBuffer) {
            callback({
                ctx: this.ctx,
                masterGain: this.masterGain,
                pinkNoiseBuffer: this.pinkNoiseBuffer
            });
            return;
        }
        this.onFirstInitCallbacks.push(callback);
    }

    public initAudio(): void {
        this.isAmbienceStopped = false;
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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

            const ready: ReadyAudioNodes = {
                ctx: this.ctx,
                masterGain: this.masterGain,
                pinkNoiseBuffer: this.pinkNoiseBuffer
            };
            while (this.onFirstInitCallbacks.length > 0) {
                const cb = this.onFirstInitCallbacks.shift();
                cb?.(ready);
            }
        } else if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => { });
        }
    }

    public getNodes(): ReadyAudioNodes | null {
        if (!this.ctx || !this.masterGain || !this.pinkNoiseBuffer) return null;
        return {
            ctx: this.ctx,
            masterGain: this.masterGain,
            pinkNoiseBuffer: this.pinkNoiseBuffer
        };
    }

    public ensureNodes(): ReadyAudioNodes | null {
        if (!this.ctx) this.initAudio();
        return this.getNodes();
    }

    public getIsMuted(): boolean {
        return this.isMuted;
    }

    public getIsMusicMuted(): boolean {
        return this.isMusicMuted;
    }

    public toggleMusicMute(): boolean {
        this.isMusicMuted = !this.isMusicMuted;
        this.saveRepo?.saveMusicMuted(this.isMusicMuted);
        return this.isMusicMuted;
    }

    public getIsAmbienceStopped(): boolean {
        return this.isAmbienceStopped;
    }

    public setAmbienceStopped(stopped: boolean): void {
        this.isAmbienceStopped = stopped;
    }

    public dispose(): void {
        this.unlockAbort?.abort();
        if (this.ctx && this.ctx.state !== 'closed') {
            this.ctx.close().catch(() => { });
        }
        this.ctx = undefined;
        this.masterGain = undefined;
        this.compressor = undefined;
        this.pinkNoiseBuffer = undefined;
    }

    private createPinkNoiseBuffer(seconds: number): AudioBuffer {
        const ctx = this.ctx!;
        const bufferSize = ctx.sampleRate * seconds;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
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
}

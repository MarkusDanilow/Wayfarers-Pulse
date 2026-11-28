import type { AudioContextManager } from './AudioContextManager';

/**
 * Synthesizes procedural nature & wildlife voices (owl, woodpecker, squirrel, rabbit,
 * deer/ibex, songbirds, crickets, leaf rustle, thunder) with stereo panning.
 */
export class WildlifeSynthesizer {
    private readonly audio: AudioContextManager;

    constructor(audio: AudioContextManager) {
        this.audio = audio;
    }

    public playCricketChirp(pan = 0.2): void {
        const nodes = this.audio.getNodes();
        if (this.audio.getIsMuted() || !nodes) return;
        const { ctx, masterGain } = nodes;
        try {
            const now = ctx.currentTime;
            const panner = ctx.createStereoPanner();
            panner.pan.value = pan;
            panner.connect(masterGain);

            for (let i = 0; i < 4; i++) {
                const t = now + i * 0.05;
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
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
        } catch { }
    }

    public playThunder(): void {
        const nodes = this.audio.getNodes();
        if (this.audio.getIsMuted() || !nodes) return;
        const { ctx, masterGain, pinkNoiseBuffer } = nodes;
        try {
            const now = ctx.currentTime;
            const src = ctx.createBufferSource();
            src.buffer = pinkNoiseBuffer;

            const filter = ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(160, now);
            filter.frequency.exponentialRampToValueAtTime(55, now + 2.4);

            const gain = ctx.createGain();
            gain.gain.setValueAtTime(0.001, now);
            gain.gain.linearRampToValueAtTime(0.34, now + 0.25);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 2.5);

            src.connect(filter);
            filter.connect(gain);
            gain.connect(masterGain);
            src.start(now, 0, 2.6);
        } catch { }
    }

    public playLeafRustle(pan = 0): void {
        const nodes = this.audio.getNodes();
        if (this.audio.getIsMuted() || !nodes) return;
        const { ctx, masterGain, pinkNoiseBuffer } = nodes;
        try {
            const now = ctx.currentTime;
            const panner = ctx.createStereoPanner();
            panner.pan.value = Math.max(-0.9, Math.min(0.9, pan));
            panner.connect(masterGain);

            const bursts = 3 + Math.floor(Math.random() * 3);
            for (let i = 0; i < bursts; i++) {
                const start = now + i * (0.065 + Math.random() * 0.05);
                const dur = 0.055 + Math.random() * 0.04;

                const src = ctx.createBufferSource();
                src.buffer = pinkNoiseBuffer;

                const filter = ctx.createBiquadFilter();
                filter.type = 'bandpass';
                filter.frequency.value = 2400 + Math.random() * 1100;
                filter.Q.value = 2.0;

                const gain = ctx.createGain();
                gain.gain.setValueAtTime(0.001, start);
                gain.gain.linearRampToValueAtTime(0.085, start + 0.015);
                gain.gain.exponentialRampToValueAtTime(0.001, start + dur);

                src.connect(filter);
                filter.connect(gain);
                gain.connect(panner);
                src.start(start, Math.random() * 4, dur);
            }
        } catch { }
    }

    public playBirdSong(pan = (Math.random() * 1.4 - 0.7)): void {
        const nodes = this.audio.getNodes();
        if (this.audio.getIsMuted() || !nodes) return;
        const { ctx, masterGain } = nodes;
        try {
            if (ctx.state === 'suspended') ctx.resume().catch(() => { });
            const now = ctx.currentTime;

            const panner = ctx.createStereoPanner();
            panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));
            panner.connect(masterGain);

            const species = Math.floor(Math.random() * 4);
            const notes = species === 0 ? 5 : (species === 1 ? 3 : 4);
            const basePitch = species === 0 ? 2600 : (species === 1 ? 1850 : (species === 2 ? 2300 : 2900));
            let timeCursor = now;

            for (let n = 0; n < notes; n++) {
                const noteDur = 0.065 + Math.random() * 0.075;
                const fStart = basePitch * (0.92 + Math.random() * 0.25);
                const fMid = fStart * (1.08 + Math.random() * 0.15);
                const fEnd = fStart * (Math.random() > 0.45 ? 1.18 : 0.85);

                const osc = ctx.createOscillator();
                const mod = ctx.createOscillator();
                const modGain = ctx.createGain();
                const gain = ctx.createGain();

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
        } catch { }
    }

    public playOwlHoot(pan = 0): void {
        const nodes = this.audio.getNodes();
        if (this.audio.getIsMuted() || !nodes || nodes.ctx.state !== 'running') return;
        const { ctx, masterGain } = nodes;
        try {
            const now = ctx.currentTime;
            const panner = ctx.createStereoPanner();
            panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));
            panner.connect(masterGain);

            const notes = [
                { t: 0, dur: 0.22, f1: 420, f2: 390 },
                { t: 0.34, dur: 0.48, f1: 370, f2: 335 }
            ];
            notes.forEach(n => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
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
        } catch { }
    }

    public playWoodpeckerTap(pan = 0, distanceScale = 1.0): void {
        const nodes = this.audio.getNodes();
        if (this.audio.getIsMuted() || this.audio.getIsAmbienceStopped() || !nodes || nodes.ctx.state !== 'running') return;
        const { ctx, masterGain } = nodes;
        try {
            const now = ctx.currentTime;
            const panner = ctx.createStereoPanner();
            panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));
            panner.connect(masterGain);

            const taps = 5 + Math.floor(Math.random() * 4);
            const spacing = 0.044 + Math.random() * 0.012;
            const volMult = Math.max(0.35, Math.min(1.1, distanceScale));

            for (let i = 0; i < taps; i++) {
                const t = now + i * spacing;
                const pitch = (760 + Math.random() * 140) * (1 - i * 0.015);

                const osc = ctx.createOscillator();
                const filter = ctx.createBiquadFilter();
                const gain = ctx.createGain();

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
        } catch { }
    }

    public playSquirrelChatter(pan = 0): void {
        const nodes = this.audio.getNodes();
        if (this.audio.getIsMuted() || this.audio.getIsAmbienceStopped() || !nodes || nodes.ctx.state !== 'running') return;
        const { ctx, masterGain } = nodes;
        try {
            const now = ctx.currentTime;
            const panner = ctx.createStereoPanner();
            panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));
            panner.connect(masterGain);

            const chirps = [
                { t: 0, dur: 0.055, f1: 1450, f2: 2050 },
                { t: 0.08, dur: 0.050, f1: 1620, f2: 2220 },
                { t: 0.16, dur: 0.065, f1: 1500, f2: 1850 }
            ];
            chirps.forEach(c => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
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
        } catch { }
    }

    public playRabbitHop(pan = 0): void {
        const nodes = this.audio.getNodes();
        if (this.audio.getIsMuted() || this.audio.getIsAmbienceStopped() || !nodes || nodes.ctx.state !== 'running') return;
        const { ctx, masterGain } = nodes;
        try {
            const now = ctx.currentTime;
            const panner = ctx.createStereoPanner();
            panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));
            panner.connect(masterGain);

            for (let i = 0; i < 4; i++) {
                const t = now + i * 0.11;
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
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
        } catch { }
    }

    public playDeerAlert(pan = 0, isIbex = false): void {
        const nodes = this.audio.getNodes();
        if (this.audio.getIsMuted() || this.audio.getIsAmbienceStopped() || !nodes || nodes.ctx.state !== 'running') return;
        const { ctx, masterGain } = nodes;
        try {
            const now = ctx.currentTime;
            const panner = ctx.createStereoPanner();
            panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));
            panner.connect(masterGain);

            const callOsc = ctx.createOscillator();
            const callFilter = ctx.createBiquadFilter();
            const callGain = ctx.createGain();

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

            for (let i = 0; i < 4; i++) {
                const t = now + 0.14 + i * 0.125;
                const thud = ctx.createOscillator();
                const tGain = ctx.createGain();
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
        } catch { }
    }
}

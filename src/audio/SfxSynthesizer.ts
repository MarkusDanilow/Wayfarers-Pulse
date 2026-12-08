import type { AudioContextManager } from './AudioContextManager';

/**
 * Synthesizes all gameplay & UI sound effects (footsteps, heartbeat, consumables,
 * jacket zip, camera shutter, phone navigation ping, chimes, fanfares, greetings).
 */
export class SfxSynthesizer {
    private isLeftFoot = true;
    private readonly audio: AudioContextManager;

    constructor(audio: AudioContextManager) {
        this.audio = audio;
    }

    public playVictoryFanfare(): void {
        const nodes = this.audio.ensureNodes();
        if (this.audio.getIsMuted() || !nodes) return;
        const { ctx, masterGain } = nodes;
        try {
            if (ctx.state === 'suspended') ctx.resume().catch(() => { });
            const now = ctx.currentTime;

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
                const osc = ctx.createOscillator();
                const filter = ctx.createBiquadFilter();
                const gain = ctx.createGain();

                osc.type = 'triangle';
                osc.frequency.setValueAtTime(n.freq, t);

                filter.type = 'lowpass';
                filter.frequency.setValueAtTime(1800, t);

                gain.gain.setValueAtTime(0.001, t);
                gain.gain.linearRampToValueAtTime(n.vol, t + 0.025);
                gain.gain.exponentialRampToValueAtTime(0.0008, t + n.dur);

                osc.connect(filter);
                filter.connect(gain);
                gain.connect(masterGain);

                osc.start(t);
                osc.stop(t + n.dur + 0.03);
            });
        } catch { }
    }

    public playKarmaBoostSound(): void {
        const nodes = this.audio.ensureNodes();
        if (this.audio.getIsMuted() || !nodes) return;
        const { ctx, masterGain } = nodes;
        try {
            if (ctx.state === 'suspended') ctx.resume().catch(() => { });
            const now = ctx.currentTime;
            const notes = [329.63, 440.00, 554.37, 659.25];
            notes.forEach((freq, idx) => {
                const t = now + idx * 0.075;
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, t);

                gain.gain.setValueAtTime(0.001, t);
                gain.gain.linearRampToValueAtTime(0.12, t + 0.02);
                gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.45);

                osc.connect(gain);
                gain.connect(masterGain);
                osc.start(t);
                osc.stop(t + 0.48);
            });
        } catch { }
    }

    /** Soft luminous major-9th chime played when slipping into "IM FLOW" / "IN THE ZONE". */
    public playFlowZoneEnter(): void {
        const nodes = this.audio.ensureNodes();
        if (this.audio.getIsMuted() || !nodes) return;
        const { ctx, masterGain } = nodes;
        try {
            if (ctx.state === 'suspended') ctx.resume().catch(() => { });
            const now = ctx.currentTime;
            const notes = [523.25, 659.25, 783.99, 1174.66];
            notes.forEach((freq, idx) => {
                const t = now + idx * 0.06;
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
                osc.frequency.setValueAtTime(freq, t);

                gain.gain.setValueAtTime(0.0008, t);
                gain.gain.linearRampToValueAtTime(0.085, t + 0.025);
                gain.gain.exponentialRampToValueAtTime(0.0006, t + 0.55);

                osc.connect(gain);
                gain.connect(masterGain);
                osc.start(t);
                osc.stop(t + 0.58);
            });
        } catch { }
    }

    public playHeartbeat(intensity = 0.5): void {
        const nodes = this.audio.ensureNodes();
        if (this.audio.getIsMuted() || this.audio.getIsAmbienceStopped() || !nodes) return;
        const { ctx, masterGain } = nodes;
        try {
            if (ctx.state === 'suspended') ctx.resume().catch(() => { });
            const now = ctx.currentTime;
            const vol = Math.min(0.24, Math.max(0.02, intensity * 0.22));

            const beats = [
                { delay: 0, fStart: 82, fEnd: 38, dur: 0.09, gainMult: 1.0 },
                { delay: 0.115, fStart: 68, fEnd: 32, dur: 0.08, gainMult: 0.72 }
            ];

            beats.forEach(b => {
                const t = now + b.delay;
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();

                osc.type = 'sine';
                osc.frequency.setValueAtTime(b.fStart, t);
                osc.frequency.exponentialRampToValueAtTime(b.fEnd, t + b.dur);

                gain.gain.setValueAtTime(0.0005, t);
                gain.gain.linearRampToValueAtTime(vol * b.gainMult, t + 0.015);
                gain.gain.exponentialRampToValueAtTime(0.0005, t + b.dur);

                osc.connect(gain);
                gain.connect(masterGain);
                osc.start(t);
                osc.stop(t + b.dur + 0.01);
            });
        } catch { }
    }

    public playStepSound(effort = 1.0): void {
        const nodes = this.audio.ensureNodes();
        if (this.audio.getIsMuted() || this.audio.getIsAmbienceStopped() || !nodes) return;
        const { ctx, envBus, pinkNoiseBuffer } = nodes;

        try {
            if (ctx.state === 'suspended') ctx.resume().catch(() => { });
            const now = ctx.currentTime;
            this.isLeftFoot = !this.isLeftFoot;

            const footVariation = (this.isLeftFoot ? 0.94 : 1.06) * (0.95 + Math.random() * 0.1);
            const vol = Math.min(1.2, Math.max(0.6, effort * 0.85));

            const stepSource = ctx.createBufferSource();
            stepSource.buffer = pinkNoiseBuffer;

            const stepFilter = ctx.createBiquadFilter();
            stepFilter.type = 'bandpass';
            stepFilter.frequency.value = 340 * footVariation;
            stepFilter.Q.value = 1.0;

            const stepGain = ctx.createGain();
            stepGain.gain.setValueAtTime(0.001, now);
            stepGain.gain.linearRampToValueAtTime(0.12 * vol, now + 0.025);
            stepGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);

            stepSource.connect(stepFilter);
            stepFilter.connect(stepGain);
            stepGain.connect(envBus);

            const randomOffset = Math.random() * 3.0;
            stepSource.start(now, randomOffset, 0.18);

            const crunchSource = ctx.createBufferSource();
            crunchSource.buffer = pinkNoiseBuffer;

            const crunchFilter = ctx.createBiquadFilter();
            crunchFilter.type = 'bandpass';
            crunchFilter.frequency.value = 1650 * footVariation;
            crunchFilter.Q.value = 1.6;

            const crunchGain = ctx.createGain();
            crunchGain.gain.setValueAtTime(0.0001, now + 0.03);
            crunchGain.gain.linearRampToValueAtTime(0.05 * vol, now + 0.055);
            crunchGain.gain.exponentialRampToValueAtTime(0.0006, now + 0.19);

            crunchSource.connect(crunchFilter);
            crunchFilter.connect(crunchGain);
            crunchGain.connect(envBus);
            crunchSource.start(now + 0.03, randomOffset + 0.2, 0.18);
        } catch { }
    }

    public playSpotAvailableCue(pan = 0.2): void {
        const nodes = this.audio.ensureNodes();
        if (this.audio.getIsMuted() || !nodes) return;
        const { ctx, masterGain } = nodes;
        try {
            if (ctx.state === 'suspended') ctx.resume().catch(() => { });
            const now = ctx.currentTime;
            const panner = ctx.createStereoPanner();
            panner.pan.value = Math.max(-0.8, Math.min(0.8, pan));
            panner.connect(masterGain);

            const notes = [587.33, 880.0];
            notes.forEach((freq, idx) => {
                const t = now + idx * 0.085;
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();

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
        } catch { }
    }

    public playHikerGreeting(pan = 0.25): void {
        const nodes = this.audio.ensureNodes();
        if (this.audio.getIsMuted() || !nodes) return;
        const { ctx, envBus } = nodes;
        try {
            if (ctx.state === 'suspended') ctx.resume().catch(() => { });
            const now = ctx.currentTime;
            const panner = ctx.createStereoPanner();
            panner.pan.value = Math.max(-0.8, Math.min(0.8, pan));
            panner.connect(envBus);

            const syllables = [
                { f1: 415, f2: 440, t: 0, d: 0.11 },
                { f1: 350, f2: 330, t: 0.13, d: 0.18 }
            ];
            syllables.forEach(s => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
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
        } catch { }
    }

    public playPlasterSound(): void {
        const nodes = this.audio.ensureNodes();
        if (this.audio.getIsMuted() || !nodes) return;
        const { ctx, masterGain, pinkNoiseBuffer } = nodes;
        try {
            const now = ctx.currentTime;
            const src = ctx.createBufferSource();
            src.buffer = pinkNoiseBuffer;
            const filter = ctx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(1600, now);
            filter.frequency.exponentialRampToValueAtTime(3200, now + 0.14);
            filter.Q.value = 2.5;

            const nGain = ctx.createGain();
            nGain.gain.setValueAtTime(0.01, now);
            nGain.gain.linearRampToValueAtTime(0.14, now + 0.03);
            nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

            src.connect(filter);
            filter.connect(nGain);
            nGain.connect(masterGain);
            src.start(now, 1.0, 0.17);

            [440, 554.37].forEach((freq, i) => {
                const t = now + 0.16 + i * 0.09;
                const osc = ctx.createOscillator();
                const g = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, t);
                g.gain.setValueAtTime(0.001, t);
                g.gain.linearRampToValueAtTime(0.09, t + 0.02);
                g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
                osc.connect(g);
                g.connect(masterGain);
                osc.start(t);
                osc.stop(t + 0.3);
            });
        } catch { }
    }

    public playNegativeEventSound(): void {
        const nodes = this.audio.ensureNodes();
        if (this.audio.getIsMuted() || !nodes) return;
        const { ctx, masterGain } = nodes;
        try {
            const now = ctx.currentTime;
            const notes = [311.13, 233.08];
            notes.forEach((freq, idx) => {
                const t = now + idx * 0.14;
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'sawtooth';

                const filter = ctx.createBiquadFilter();
                filter.type = 'lowpass';
                filter.frequency.value = 520;

                osc.frequency.setValueAtTime(freq, t);
                gain.gain.setValueAtTime(0.001, t);
                gain.gain.linearRampToValueAtTime(0.11, t + 0.02);
                gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);

                osc.connect(filter);
                filter.connect(gain);
                gain.connect(masterGain);
                osc.start(t);
                osc.stop(t + 0.28);
            });
        } catch { }
    }

    public playDrinkSound(): void {
        const nodes = this.audio.ensureNodes();
        if (this.audio.getIsMuted() || !nodes) return;
        const { ctx, masterGain } = nodes;
        try {
            const now = ctx.currentTime;
            for (let i = 0; i < 3; i++) {
                const t = now + i * 0.14;
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();

                osc.type = 'sine';
                osc.frequency.setValueAtTime(290 + i * 35, t);
                osc.frequency.exponentialRampToValueAtTime(640 + i * 40, t + 0.09);

                gain.gain.setValueAtTime(0.001, t);
                gain.gain.linearRampToValueAtTime(0.14, t + 0.02);
                gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);

                osc.connect(gain);
                gain.connect(masterGain);
                osc.start(t);
                osc.stop(t + 0.12);
            }
        } catch { }
    }

    public playEatSound(): void {
        const nodes = this.audio.ensureNodes();
        if (this.audio.getIsMuted() || !nodes) return;
        const { ctx, masterGain, pinkNoiseBuffer } = nodes;
        try {
            const now = ctx.currentTime;
            for (let i = 0; i < 3; i++) {
                const t = now + i * 0.15;
                const src = ctx.createBufferSource();
                src.buffer = pinkNoiseBuffer;

                const filter = ctx.createBiquadFilter();
                filter.type = 'bandpass';
                filter.frequency.value = 1300 + i * 250;
                filter.Q.value = 1.4;

                const gain = ctx.createGain();
                gain.gain.setValueAtTime(0.001, t);
                gain.gain.linearRampToValueAtTime(0.18, t + 0.015);
                gain.gain.exponentialRampToValueAtTime(0.002, t + 0.1);

                src.connect(filter);
                filter.connect(gain);
                gain.connect(masterGain);
                src.start(t, Math.random() * 2, 0.11);
            }
        } catch { }
    }

    public playBoostFanfare(): void {
        const nodes = this.audio.ensureNodes();
        if (this.audio.getIsMuted() || !nodes) return;
        const { ctx, masterGain } = nodes;
        try {
            const now = ctx.currentTime;
            const chord = [392.00, 493.88, 587.33, 783.99];
            chord.forEach((freq, idx) => {
                const t = now + idx * 0.09;
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();

                osc.type = 'triangle';
                osc.frequency.setValueAtTime(freq, t);

                gain.gain.setValueAtTime(0.001, t);
                gain.gain.linearRampToValueAtTime(0.11, t + 0.03);
                gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.55);

                osc.connect(gain);
                gain.connect(masterGain);
                osc.start(t);
                osc.stop(t + 0.58);
            });
        } catch { }
    }

    public playJacketZip(puttingOn: boolean): void {
        const nodes = this.audio.ensureNodes();
        if (this.audio.getIsMuted() || !nodes) return;
        const { ctx, masterGain, pinkNoiseBuffer } = nodes;
        try {
            const now = ctx.currentTime;
            const src = ctx.createBufferSource();
            src.buffer = pinkNoiseBuffer;

            const filter = ctx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.Q.value = 3.5;
            filter.frequency.setValueAtTime(puttingOn ? 900 : 2800, now);
            filter.frequency.exponentialRampToValueAtTime(puttingOn ? 2800 : 900, now + 0.24);

            const gain = ctx.createGain();
            gain.gain.setValueAtTime(0.01, now);
            gain.gain.linearRampToValueAtTime(0.15, now + 0.05);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

            src.connect(filter);
            filter.connect(gain);
            gain.connect(masterGain);
            src.start(now, 0.5, 0.28);
        } catch { }
    }

    public playChime(): void {
        const nodes = this.audio.getNodes();
        if (this.audio.getIsMuted() || !nodes || nodes.ctx.state !== 'running') return;
        const { ctx, masterGain } = nodes;
        try {
            const now = ctx.currentTime;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(523.25, now);
            osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.35);
            gain.gain.setValueAtTime(0.09, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
            osc.connect(gain);
            gain.connect(masterGain);
            osc.start(now);
            osc.stop(now + 0.45);
        } catch { }
    }

    public playDiscoveryChime(pan = 0): void {
        const nodes = this.audio.getNodes();
        if (this.audio.getIsMuted() || !nodes) return;
        const { ctx, masterGain } = nodes;
        try {
            if (ctx.state === 'suspended') ctx.resume().catch(() => { });
            const now = ctx.currentTime;
            const panner = ctx.createStereoPanner();
            panner.pan.value = Math.max(-0.8, Math.min(0.8, pan));
            panner.connect(masterGain);

            [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
                const t = now + idx * 0.065;
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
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
        } catch { }
    }

    public playCameraShutter(): void {
        const nodes = this.audio.ensureNodes();
        if (this.audio.getIsMuted() || !nodes) return;
        const { ctx, masterGain, pinkNoiseBuffer } = nodes;
        try {
            if (ctx.state === 'suspended') ctx.resume().catch(() => { });
            const now = ctx.currentTime;

            [0, 0.065].forEach((offset, idx) => {
                const src = ctx.createBufferSource();
                src.buffer = pinkNoiseBuffer;
                const filter = ctx.createBiquadFilter();
                filter.type = 'bandpass';
                filter.frequency.value = idx === 0 ? 3200 : 2100;
                filter.Q.value = 1.8;

                const gain = ctx.createGain();
                gain.gain.setValueAtTime(0.001, now + offset);
                gain.gain.linearRampToValueAtTime(idx === 0 ? 0.22 : 0.16, now + offset + 0.005);
                gain.gain.exponentialRampToValueAtTime(0.0005, now + offset + 0.05);

                src.connect(filter);
                filter.connect(gain);
                gain.connect(masterGain);
                src.start(now + offset, idx * 0.4, 0.06);
            });
        } catch { }
    }

    public playPhonePing(): void {
        const nodes = this.audio.ensureNodes();
        if (this.audio.getIsMuted() || !nodes || nodes.ctx.state !== 'running') return;
        const { ctx, masterGain } = nodes;
        try {
            const now = ctx.currentTime;
            [880, 1174.66].forEach((freq, idx) => {
                const t = now + idx * 0.08;
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, t);
                gain.gain.setValueAtTime(0.001, t);
                gain.gain.linearRampToValueAtTime(0.065, t + 0.01);
                gain.gain.exponentialRampToValueAtTime(0.0005, t + 0.16);
                osc.connect(gain);
                gain.connect(masterGain);
                osc.start(t);
                osc.stop(t + 0.18);
            });
        } catch { }
    }

    /**
     * Tactile double-pulse pocket smartphone vibration buzz (bzz-bzz!) + Web Vibration API,
     * cutting crisply through headphones when a GPX trail junction approaches.
     */
    public playPhoneVibration(): void {
        try {
            if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
                navigator.vibrate([140, 75, 140]);
            }
        } catch { }

        const nodes = this.audio.ensureNodes();
        if (this.audio.getIsMuted() || !nodes) return;
        const { ctx, masterGain } = nodes;
        try {
            if (ctx.state === 'suspended') ctx.resume().catch(() => { });
            const now = ctx.currentTime;

            [0, 0.24].forEach(offset => {
                const t = now + offset;
                const dur = 0.16;

                const osc = ctx.createOscillator();
                const lfo = ctx.createOscillator();
                const lfoGain = ctx.createGain();
                const filter = ctx.createBiquadFilter();
                const gain = ctx.createGain();

                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(118, t);

                lfo.type = 'sine';
                lfo.frequency.setValueAtTime(34, t);
                lfoGain.gain.setValueAtTime(14, t);
                lfo.connect(lfoGain);
                lfoGain.connect(osc.frequency);

                filter.type = 'lowpass';
                filter.frequency.setValueAtTime(260, t);
                filter.Q.value = 1.6;

                gain.gain.setValueAtTime(0.001, t);
                gain.gain.linearRampToValueAtTime(0.24, t + 0.018);
                gain.gain.setValueAtTime(0.22, t + dur - 0.025);
                gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

                osc.connect(filter);
                filter.connect(gain);
                gain.connect(masterGain);

                lfo.start(t);
                osc.start(t);
                lfo.stop(t + dur + 0.02);
                osc.stop(t + dur + 0.02);
            });
        } catch { }
    }
}

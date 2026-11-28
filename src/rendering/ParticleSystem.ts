import type { WeatherType } from '../domain/types';

export type WorldParticleKind = 'DUST' | 'SPLASH' | 'SMOKE' | 'SPARKLE' | 'MIST' | 'WOODCHIP' | 'CONFETTI';

interface WorldParticle {
    worldX: number;
    y: number;
    vx: number;
    vy: number;
    gravity: number;
    size: number;
    color: string;
    life: number;
    maxLife: number;
    kind: WorldParticleKind;
}

/**
 * Lightweight pooled world-space particle engine driving tactile micro-feedback:
 * footstep dust/rain splashes, chimney smoke, waterfall mist spray, woodpecker woodchips,
 * discovery sparkles, and finish-line celebration confetti.
 */
export class ParticleSystem {
    private particles: WorldParticle[] = [];
    private readonly maxParticles = 240;

    public spawnFootstep(worldX: number, groundY: number, weather: WeatherType, isSnow = false): void {
        const isWet = weather === 'RAIN' || weather === 'STORM';
        const count = isWet ? 5 : 4;
        for (let i = 0; i < count; i++) {
            this.push({
                worldX: worldX + (Math.random() - 0.5) * 10,
                y: groundY - 2,
                vx: -0.7 - Math.random() * 1.1,
                vy: -(0.7 + Math.random() * 1.3),
                gravity: isWet ? 0.11 : 0.05,
                size: isWet ? 3 : (Math.random() > 0.5 ? 4 : 3),
                color: isWet ? '#9bd8ff' : (isSnow ? '#eaf4f8' : (i % 2 === 0 ? '#a88d68' : '#7a654a')),
                life: 0.42 + Math.random() * 0.25,
                maxLife: 0.65,
                kind: isWet ? 'SPLASH' : 'DUST'
            });
        }
    }

    public spawnChimneySmoke(worldX: number, y: number, windStrength: number): void {
        if (Math.random() > 0.16) return;
        this.push({
            worldX: worldX + (Math.random() - 0.5) * 6,
            y,
            vx: -0.25 - windStrength * 0.9 + (Math.random() - 0.5) * 0.2,
            vy: -0.55 - Math.random() * 0.35,
            gravity: -0.005,
            size: 5 + Math.floor(Math.random() * 4),
            color: '#d4e0e6',
            life: 1.6 + Math.random() * 0.8,
            maxLife: 2.4,
            kind: 'SMOKE'
        });
    }

    public spawnWaterfallMist(worldX: number, y: number): void {
        if (Math.random() > 0.35) return;
        this.push({
            worldX: worldX + (Math.random() - 0.5) * 32,
            y: y - Math.random() * 10,
            vx: (Math.random() - 0.5) * 0.8,
            vy: -0.4 - Math.random() * 0.6,
            gravity: 0.01,
            size: 4 + Math.floor(Math.random() * 3),
            color: '#d6f2ff',
            life: 0.65 + Math.random() * 0.45,
            maxLife: 1.1,
            kind: 'MIST'
        });
    }

    public spawnDiscoveryBurst(worldX: number, y: number, colors: readonly string[]): void {
        for (let i = 0; i < 16; i++) {
            const angle = (Math.PI * 2 * i) / 16 + Math.random() * 0.3;
            const speed = 1.2 + Math.random() * 2.2;
            this.push({
                worldX,
                y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 1.2,
                gravity: 0.05,
                size: 4,
                color: colors[i % colors.length],
                life: 0.75 + Math.random() * 0.45,
                maxLife: 1.2,
                kind: 'SPARKLE'
            });
        }
    }

    public spawnFinishConfetti(worldX: number, y: number): void {
        if (Math.random() > 0.42) return;
        const cols = ['#ffd166', '#ff6b5b', '#7cd1ff', '#a3d977', '#ff8fa3', '#ffffff'];
        this.push({
            worldX: worldX + (Math.random() - 0.5) * 180,
            y: y - 95 - Math.random() * 45,
            vx: (Math.random() - 0.5) * 1.1,
            vy: 0.45 + Math.random() * 0.7,
            gravity: 0.015,
            size: 4,
            color: cols[Math.floor(Math.random() * cols.length)],
            life: 1.8 + Math.random() * 0.9,
            maxLife: 2.7,
            kind: 'CONFETTI'
        });
    }

    public spawnWoodchip(worldX: number, y: number): void {
        if (Math.random() > 0.25) return;
        this.push({
            worldX,
            y,
            vx: -0.9 - Math.random() * 0.8,
            vy: -0.6 - Math.random() * 0.6,
            gravity: 0.09,
            size: 3,
            color: '#c49b6c',
            life: 0.55,
            maxLife: 0.55,
            kind: 'WOODCHIP'
        });
    }

    public update(dtScale: number): void {
        const dtSec = dtScale / 60;
        for (const p of this.particles) {
            p.worldX += p.vx * dtScale;
            p.y += p.vy * dtScale;
            p.vy += p.gravity * dtScale;
            p.life -= dtSec;
        }
        this.particles = this.particles.filter(p => p.life > 0);
    }

    public draw(ctx: CanvasRenderingContext2D, worldOffset: number, screenWidth: number): void {
        if (this.particles.length === 0) return;
        ctx.save();
        for (const p of this.particles) {
            const sx = Math.round(p.worldX - worldOffset);
            if (sx < -24 || sx > screenWidth + 24) continue;
            const ratio = Math.max(0, Math.min(1, p.life / p.maxLife));
            const baseAlpha = p.kind === 'SMOKE' ? 0.38 : (p.kind === 'MIST' ? 0.45 : 0.92);
            ctx.globalAlpha = ratio * baseAlpha;
            ctx.fillStyle = p.color;
            const sz = p.kind === 'SMOKE' ? Math.round(p.size * (1.5 - ratio * 0.5)) : p.size;
            ctx.fillRect(Math.floor(sx / 3) * 3, Math.floor(p.y / 3) * 3, sz, sz);
        }
        ctx.restore();
    }

    private push(p: WorldParticle): void {
        if (this.particles.length >= this.maxParticles) {
            this.particles.shift();
        }
        this.particles.push(p);
    }
}

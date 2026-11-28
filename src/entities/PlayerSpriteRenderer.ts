import type { PlayerActionType, PlayerAppearance, TerrainSampler } from '../domain/types';

export interface CharacterSpriteOptions {
    isWearingRainJacket?: boolean;
    hasFlow?: boolean;
    hasBlister?: boolean;
    isChilled?: boolean;
    isOverheated?: boolean;
    activeAction?: PlayerActionType;
    showPlayerArrow?: boolean;
}

export interface ActionParticle {
    dx: number;
    dy: number;
    vx: number;
    vy: number;
    color: string;
    life: number;
}

export interface BreathPuff {
    dx: number;
    dy: number;
    vx: number;
    vy: number;
    alpha: number;
    size: number;
}

export interface PlayerRenderState {
    x: number;
    stepPhase: number;
    appearance: PlayerAppearance;
    isWearingRainJacket: boolean;
    flowMetersRemaining: number;
    hasBlister: boolean;
    isChilled: boolean;
    isOverheated: boolean;
    mentalSlumpMeters: number;
    activeAction: PlayerActionType;
    actionTimer: number;
    breathPuffs: readonly BreathPuff[];
    actionParticles: readonly ActionParticle[];
}

export const PLAYER_SPRITE_P = 8;

export function drawCharacterSprite(
    ctx: CanvasRenderingContext2D,
    px: number,
    groundY: number,
    P: number,
    app: PlayerAppearance,
    stepPhase: number,
    opts?: CharacterSpriteOptions
): void {
    const legSwing = Math.round(Math.sin(stepPhase) * 2);
    const bob = Math.abs(Math.sin(stepPhase)) > 0.65 ? P : 0;
    const py = groundY - bob;

    const isRain = opts?.isWearingRainJacket ?? false;
    const activeAction = opts?.activeAction ?? 'NONE';
    const bootColor = app.shoeColor || '#6b4730';

    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(px - P * 2, groundY, P * 5, P);
    if (opts?.showPlayerArrow) {
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(px - P * 2, groundY + P, P * 5, Math.max(2, Math.floor(P * 0.5)));
    }

    // Back leg & boot
    ctx.fillStyle = app.pantsColor;
    ctx.fillRect(px - legSwing * P, py - P * 3, P, P * 2);
    ctx.fillStyle = bootColor;
    ctx.fillRect(px - legSwing * P, py - P, P * 2, P);

    // Backpack
    ctx.fillStyle = isRain ? '#d65a31' : app.packColor;
    ctx.fillRect(px - P * 3, py - P * 8, P * 2, P * 5);
    ctx.fillStyle = '#d4b86a';
    ctx.fillRect(px - P * 3, py - P * 9, P * 2, P);

    // Torso / jacket
    const torsoCol = isRain ? '#f4b942' : app.jacketColor;
    ctx.fillStyle = torsoCol;
    if (app.bodyType === 'MALE') {
        ctx.fillRect(px - P, py - P * 8, P * 3 + Math.floor(P * 0.4), P * 5);
    } else if (app.bodyType === 'FEMALE') {
        ctx.fillRect(px - P, py - P * 8, P * 3, P * 2);
        ctx.fillRect(px - P + Math.floor(P * 0.25), py - P * 6, P * 2 + Math.floor(P * 0.5), P * 2);
        ctx.fillRect(px - P, py - P * 4, P * 3, P);
    } else {
        ctx.fillRect(px - P, py - P * 8, P * 3, P * 5);
    }

    // Event bib
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(px, py - P * 6, P * 2, P * 2);

    // Front leg & boot
    ctx.fillStyle = app.pantsColor;
    ctx.fillRect(px + legSwing * P, py - P * 3, P, P * 2);
    const shoePainFlash = opts?.hasBlister && Math.floor(Date.now() / 220) % 2 === 0;
    ctx.fillStyle = shoePainFlash ? '#ff4d4d' : bootColor;
    ctx.fillRect(px + legSwing * P, py - P, P * 2, P);

    // Head
    const headCol = opts?.isChilled ? '#9cd3eb' : (opts?.isOverheated ? '#ff7b6b' : app.skinTone);
    ctx.fillStyle = headCol;
    ctx.fillRect(px - P, py - P * 10, P * 2, P * 2);

    ctx.fillStyle = '#12100e';
    ctx.fillRect(
        px + Math.floor(P * 0.4),
        py - P * 9 - Math.floor(P * 0.3),
        Math.max(2, Math.floor(P * 0.35)),
        Math.max(2, Math.floor(P * 0.35))
    );

    // Hair / headgear
    const hairSwing = Math.round(Math.sin(stepPhase * 1.5) * Math.max(1, Math.floor(P * 0.35)));
    if (isRain) {
        ctx.fillStyle = '#f4b942';
        ctx.fillRect(px - P * 2, py - P * 11, P * 4, P);
        ctx.fillRect(px - P * 2, py - P * 10, P, P * 2);
    } else if (app.hairStyle === 'PONYTAIL') {
        ctx.fillStyle = app.hairColor;
        ctx.fillRect(px - P, py - P * 11, P * 2, P);
        ctx.fillRect(px - P * 2, py - P * 10 + hairSwing, P, P * 2);
        ctx.fillRect(px - P * 3, py - P * 9 + hairSwing, P, P);
    } else if (app.hairStyle === 'BUN') {
        ctx.fillStyle = app.hairColor;
        ctx.fillRect(px - P, py - P * 11, P * 2, P);
        ctx.fillRect(px - P * 2, py - P * 12, P * 2, P * 2);
    } else if (app.hairStyle === 'LONG') {
        ctx.fillStyle = app.hairColor;
        ctx.fillRect(px - P, py - P * 11, P * 2, P);
        ctx.fillRect(px - P * 2, py - P * 10, P, P * 3);
        ctx.fillRect(px - P, py - P * 9, P, P * 2);
    } else if (app.hairStyle === 'CURLY') {
        ctx.fillStyle = app.hairColor;
        ctx.fillRect(px - P * 2, py - P * 12, P * 4, P * 2);
        ctx.fillRect(px - P * 2, py - P * 10, P, P * 2);
    } else if (app.hairStyle === 'SHORT') {
        ctx.fillStyle = app.hairColor;
        ctx.fillRect(px - P, py - P * 11, P * 2, P);
        ctx.fillRect(px - P, py - P * 10, Math.floor(P * 0.6), P);
    } else if (app.hairStyle === 'HEADBAND') {
        ctx.fillStyle = '#2b1b12';
        ctx.fillRect(px - P, py - P * 11, P * 2, P);
        ctx.fillStyle = app.hairColor;
        ctx.fillRect(px - P, py - P * 10, P * 2, Math.max(2, Math.floor(P * 0.55)));
        ctx.fillRect(px - P * 2, py - P * 10 + hairSwing, P, P);
    } else if (app.hairStyle === 'BEANIE') {
        ctx.fillStyle = app.hairColor;
        ctx.fillRect(px - P, py - P * 11, P * 2, P);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(px - P, py - P * 12, P, P);
    } else {
        ctx.fillStyle = app.hairColor;
        ctx.fillRect(px - P, py - P * 11, P * 3, P);
    }

    if (opts?.showPlayerArrow) {
        const arrowBob = Math.round(Math.sin(Date.now() / 180) * 4);
        const arrowY = py - P * 15 + arrowBob;
        ctx.fillStyle = '#050706';
        ctx.fillRect(px - P * 2 - 2, arrowY - 2, P * 4 + 4, P + 4);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(px - P * 2, arrowY, P * 4, P);
        ctx.fillRect(px - P, arrowY + P, P * 2, P);
    }

    if (activeAction === 'DRINK') {
        ctx.fillStyle = torsoCol;
        ctx.fillRect(px + P, py - P * 9, P * 2, P);
        ctx.fillStyle = '#4da6ff';
        ctx.fillRect(px + P * 2, py - P * 11, P * 2, P * 2);
    } else if (activeAction === 'EAT') {
        ctx.fillStyle = torsoCol;
        ctx.fillRect(px + P, py - P * 9, P * 2, P);
        ctx.fillStyle = '#d67438';
        ctx.fillRect(px + P * 2, py - P * 10, P * 2, P);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(px + P * 3, py - P * 10, P, P);
    } else if (activeAction === 'PLASTER') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(px + P * 2, py - P * 3, P * 3, P * 2);
        ctx.fillStyle = '#e65c4f';
        ctx.fillRect(px + P * 3, py - P * 3, P, P * 2);
    } else if (activeAction === 'BOOST') {
        ctx.fillStyle = '#c2cfd6';
        ctx.fillRect(px + P * 2, py - P * 15, Math.max(2, Math.floor(P * 0.5)), P * 8);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(px + P, py - P * 10, P * 2, P * 2);
    } else {
        const poleX = px + P * 2 - Math.round(legSwing * 0.5) * P;
        ctx.fillStyle = '#c2cfd6';
        ctx.fillRect(poleX, py - P * 7, Math.max(2, Math.floor(P * 0.45)), P * 7);
        ctx.fillStyle = app.skinTone;
        ctx.fillRect(px + P, py - P * 6, P * 2, P);
    }
}

export function drawPlayerEntity(
    ctx: CanvasRenderingContext2D,
    player: PlayerRenderState,
    terrain: TerrainSampler,
    canvasHeight: number,
    nightFactor: number
): void {
    const P = PLAYER_SPRITE_P;
    const worldX = player.x + terrain.getOffset();
    const groundY = Math.floor(terrain.getHeightAt(worldX, canvasHeight * 0.64) / P) * P;
    const px = Math.floor(player.x / P) * P;
    const bob = Math.abs(Math.sin(player.stepPhase)) > 0.65 ? P : 0;
    const py = groundY - bob;
    const hasFlow = player.flowMetersRemaining > 0;

    ctx.save();

    if (hasFlow) {
        const pulseAlpha = 0.22 + Math.sin(Date.now() / 160) * 0.10;
        ctx.fillStyle = `rgba(255, 209, 102, ${pulseAlpha})`;
        ctx.fillRect(px - P * 4, py - P * 12, P * 9, P * 13);
    }

    if (player.mentalSlumpMeters > 0) {
        const cloudBob = Math.floor(Math.sin(Date.now() / 250) * 3);
        ctx.fillStyle = '#2b343b';
        ctx.fillRect(px - P * 3, py - P * 15 + cloudBob, P * 6, P * 2);
        ctx.fillStyle = '#525e6b';
        ctx.fillRect(px - P * 2, py - P * 16 + cloudBob, P * 4, P);
    }

    drawCharacterSprite(ctx, px, groundY, P, player.appearance, player.stepPhase, {
        isWearingRainJacket: player.isWearingRainJacket,
        hasFlow,
        hasBlister: player.hasBlister,
        isChilled: player.isChilled,
        isOverheated: player.isOverheated,
        activeAction: player.actionTimer > 0 ? player.activeAction : 'NONE',
        showPlayerArrow: true
    });

    for (const bp of player.breathPuffs) {
        ctx.fillStyle = `rgba(225, 242, 248, ${bp.alpha})`;
        ctx.fillRect(Math.round(px + bp.dx), Math.round(py + bp.dy), bp.size, bp.size);
    }

    player.actionParticles.forEach(pt => {
        ctx.fillStyle = pt.color;
        ctx.fillRect(Math.round(px + pt.dx), Math.round(py + pt.dy), P, P);
    });

    if (nightFactor > 0.2) {
        ctx.fillStyle = '#fff3b0';
        ctx.fillRect(px + P, py - P * 10, P, P);

        const grad = ctx.createLinearGradient(px + P, py - P * 9, px + P * 28, py);
        grad.addColorStop(0, `rgba(255, 240, 170, ${0.42 * nightFactor})`);
        grad.addColorStop(1, 'rgba(255, 240, 170, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(px + P * 2, py - P * 10);
        ctx.lineTo(px + P * 28, py - P * 16);
        ctx.lineTo(px + P * 28, py + P * 3);
        ctx.closePath();
        ctx.fill();
    }

    ctx.restore();
}

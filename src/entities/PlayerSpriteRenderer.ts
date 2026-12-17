import type { HikeGait } from '../domain/flowZone';
import type { PlayerActionType, PlayerAppearance, TerrainSampler } from '../domain/types';
import { drawPixelGlow, shadeHex } from '../rendering/PixelArtPrimitives';

export interface CharacterSpriteOptions {
    isWearingRainJacket?: boolean;
    hasFlow?: boolean;
    hasBlister?: boolean;
    isChilled?: boolean;
    isOverheated?: boolean;
    isListeningToMusic?: boolean;
    activeAction?: PlayerActionType;
    showPlayerArrow?: boolean;
    gait?: HikeGait;
    hopLiftPx?: number;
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
    isInFlowZone?: boolean;
    isSittingOnBench?: boolean;
    isListeningToMusic?: boolean;
    hasBlister: boolean;
    isChilled: boolean;
    isOverheated: boolean;
    mentalSlumpMeters: number;
    activeAction: PlayerActionType;
    actionTimer: number;
    breathPuffs: readonly BreathPuff[];
    actionParticles: readonly ActionParticle[];
    gait?: HikeGait;
    stamina?: number;
    maxStaminaCap?: number;
    heartRate?: number;
    zoneCharge?: number;
    flowFreezeSeconds?: number;
    glideSeconds?: number;
    strideHopTimer?: number;
    stumbleTimer?: number;
}

/**
 * High-fidelity 16-bit logical pixel unit (3px x 3px per logical pixel).
 * Character stands ~23 logical units (~69px), creating clean proportions against 200-320px trees & buildings.
 */
export const PLAYER_SPRITE_P = 3;

export function drawCharacterSprite(
    ctx: CanvasRenderingContext2D,
    px: number,
    groundY: number,
    P: number,
    app: PlayerAppearance,
    stepPhase: number,
    opts?: CharacterSpriteOptions
): void {
    const gait = opts?.gait ?? 'TRAIL';
    const hopLift = Math.max(0, Math.round(opts?.hopLiftPx ?? 0));
    const stride = Math.sin(stepPhase);
    const swingScale = gait === 'REST' ? 0.52 : (gait === 'RUSH' ? 1.42 : 1.0);
    const legSwing = hopLift > 4 ? 3 : Math.round(stride * 3 * swingScale);
    const bob = hopLift > 0 ? 0 : (Math.abs(stride) > 0.62 ? P : 0);
    const py = groundY - bob - hopLift;
    const rushLeanX = gait === 'RUSH' ? P : (gait === 'REST' ? -1 : 0);
    const headLeanX = gait === 'RUSH' ? Math.round(P * 1.6) : rushLeanX;

    const isRain = opts?.isWearingRainJacket ?? false;
    const activeAction = opts?.activeAction ?? 'NONE';
    const outline = '#0c100e';

    const bootBase = app.shoeColor || '#6b4730';
    const bootDark = shadeHex(bootBase, -0.18);
    const bootLight = shadeHex(bootBase, 0.14);

    const pantsBase = app.pantsColor || '#2c4033';
    const pantsDark = shadeHex(pantsBase, -0.16);

    const jacketBase = isRain ? '#f4b942' : (app.jacketColor || '#2b6e5e');
    const jacketDark = shadeHex(jacketBase, -0.18);
    const jacketLight = shadeHex(jacketBase, 0.16);

    const packBase = isRain ? '#c85a32' : (app.packColor || '#8c4227');
    const packDark = shadeHex(packBase, -0.18);
    const packLight = shadeHex(packBase, 0.15);

    const skinBase = opts?.isChilled ? '#9cd3eb' : (opts?.isOverheated ? '#ff7b6b' : app.skinTone);
    const skinShadow = shadeHex(skinBase, -0.14);
    const hairBase = app.hairColor || '#3b2314';
    const hairLight = shadeHex(hairBase, 0.14);

    // Distinct body proportions & style signatures per FEMALE / MALE / NEUTRAL
    const isMale = app.bodyType === 'MALE';
    const isFemale = app.bodyType === 'FEMALE';
    const isNeutral = app.bodyType === 'NEUTRAL';
    const heightBoost = isMale ? P : 0; // Male slightly taller (+1 logical unit)
    const torsoW = isMale ? 7 : 6;
    const torsoH = isMale ? 9 : 8;
    const legH = isFemale ? 8 : 8;

    // 1. Grounded contact shadow & subtle player locator highlight
    ctx.fillStyle = 'rgba(5, 8, 7, 0.50)';
    ctx.fillRect(px - 6 * P, groundY - P, 13 * P, 2 * P);
    ctx.fillRect(px - 4 * P, groundY + P, 9 * P, P);
    if (opts?.showPlayerArrow) {
        ctx.fillStyle = 'rgba(255, 209, 102, 0.55)';
        ctx.fillRect(px - 4 * P, groundY + P, 9 * P, Math.max(2, Math.floor(P * 0.7)));
    }

    // 2. Back leg & contoured hiking boot
    const backLegX = px - legSwing * P;
    const backLift = stride > 0.35 ? P : 0;
    const legW = isMale ? 3 : 2;
    ctx.fillStyle = outline;
    ctx.fillRect(backLegX - 2 * P, py - legH * P - backLift, (legW + 2) * P, legH * P);
    ctx.fillRect(backLegX - 2 * P, py - 2 * P - backLift, (isMale ? 7 : 6) * P, 3 * P);
    ctx.fillStyle = pantsDark;
    ctx.fillRect(backLegX - P, py - (legH - 1) * P - backLift, legW * P, (legH - 3) * P);
    ctx.fillStyle = bootDark;
    ctx.fillRect(backLegX - P, py - 2 * P - backLift, (isMale ? 5 : 4) * P, 2 * P);
    ctx.fillStyle = '#181412';
    ctx.fillRect(backLegX - P, py - backLift, (isMale ? 5 : 4) * P, P);

    // 3. Detailed thru-hiking backpack (sleeping pad roll + side bottle + buckles)
    const packX = px + rushLeanX - (isMale ? 8 : 7) * P;
    const packY = py - 17 * P - heightBoost;
    const packH = isMale ? 11 : 10;
    ctx.fillStyle = outline;
    ctx.fillRect(packX - P, packY, 6 * P, packH * P);
    // Sleeping pad rolled on top of pack
    ctx.fillStyle = outline;
    ctx.fillRect(packX - P, packY - 3 * P, 5 * P, 3 * P);
    ctx.fillStyle = isNeutral ? '#7cd1ff' : '#d4b86a';
    ctx.fillRect(packX, packY - 2 * P, 3 * P, 2 * P);
    ctx.fillStyle = isNeutral ? '#ccf2ff' : '#f2dfa2';
    ctx.fillRect(packX, packY - 2 * P, 2 * P, P);
    // Pack main body
    ctx.fillStyle = packBase;
    ctx.fillRect(packX, packY + P, 4 * P, (packH - 2) * P);
    ctx.fillStyle = packLight;
    ctx.fillRect(packX, packY + P, 2 * P, (packH - 4) * P);
    ctx.fillStyle = packDark;
    ctx.fillRect(packX + 3 * P, packY + P, P, (packH - 2) * P);
    // Straps & blue side water bottle peeking out
    ctx.fillStyle = '#332b24';
    ctx.fillRect(packX, packY + 4 * P, 4 * P, P);
    ctx.fillStyle = '#4da6ff';
    ctx.fillRect(packX - P, packY + 5 * P, 2 * P, 3 * P);

    // 4. Contoured torso / hiking jacket with distinct silhouette per FEMALE / MALE / NEUTRAL
    const torsoX = px + rushLeanX - 3 * P;
    const torsoY = py - 16 * P - heightBoost;
    ctx.fillStyle = outline;
    ctx.fillRect(torsoX - P, torsoY - P, (torsoW + 2) * P, (torsoH + 2) * P);
    ctx.fillStyle = jacketBase;
    ctx.fillRect(torsoX, torsoY, torsoW * P, torsoH * P);

    if (isFemale) {
        // Tailored waist cinch + gently flared jacket hem + cozy sunlit collar scarf
        ctx.fillStyle = outline;
        ctx.fillRect(torsoX - P, torsoY + 3 * P, 2 * P, 2 * P);
        ctx.fillStyle = jacketDark;
        ctx.fillRect(torsoX + P, torsoY + 3 * P, P, 2 * P);
        // Subtle flared hip hem below waist
        ctx.fillStyle = outline;
        ctx.fillRect(torsoX - 2 * P, torsoY + 6 * P, (torsoW + 3) * P, 3 * P);
        ctx.fillStyle = jacketBase;
        ctx.fillRect(torsoX - P, torsoY + 6 * P, (torsoW + 1) * P, 2 * P);
        ctx.fillStyle = jacketDark;
        ctx.fillRect(torsoX - P, torsoY + 7 * P, (torsoW + 1) * P, P);
        // Bright sunlit shoulder/collar highlight
        ctx.fillStyle = jacketLight;
        ctx.fillRect(torsoX, torsoY, (torsoW - 1) * P, 2 * P);
    } else if (isMale) {
        // Broad squared outdoor shoulder pads + rugged expedition chest pocket & belt
        ctx.fillStyle = outline;
        ctx.fillRect(torsoX - 2 * P, torsoY - P, (torsoW + 4) * P, 4 * P);
        ctx.fillStyle = jacketBase;
        ctx.fillRect(torsoX - P, torsoY, (torsoW + 2) * P, 3 * P);
        ctx.fillStyle = jacketLight;
        ctx.fillRect(torsoX - P, torsoY, torsoW * P, 2 * P);
        ctx.fillStyle = jacketDark;
        ctx.fillRect(torsoX, torsoY + (torsoH - 2) * P, torsoW * P, 2 * P);
        // Sturdy leather hiking belt with brass buckle
        ctx.fillStyle = '#291c14';
        ctx.fillRect(torsoX, torsoY + (torsoH - 1) * P, torsoW * P, P);
        ctx.fillStyle = '#e0b341';
        ctx.fillRect(torsoX + 4 * P, torsoY + (torsoH - 1) * P, P, P);
    } else {
        // NEUTRAL (Divers): Relaxed modern outdoor anorak parka + contrasting chest stripe + neck buff
        ctx.fillStyle = jacketLight;
        ctx.fillRect(torsoX, torsoY, torsoW * P, 2 * P);
        // Contrasting angled anorak chest band + kangaroo pocket
        ctx.fillStyle = shadeHex(jacketBase, 0.24);
        ctx.fillRect(torsoX, torsoY + 3 * P, torsoW * P, 2 * P);
        ctx.fillStyle = jacketDark;
        ctx.fillRect(torsoX, torsoY + 6 * P, torsoW * P, 2 * P);
        // Bright hiking neck buff / bandana accent
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(torsoX + P, torsoY - P, 4 * P, 2 * P);
        ctx.fillStyle = '#e09f3e';
        ctx.fillRect(torsoX + P, torsoY, 4 * P, P);
    }

    // Backpack chest strap
    ctx.fillStyle = '#26211d';
    ctx.fillRect(torsoX + 2 * P, torsoY + (isNeutral ? P : 0), P, 6 * P);
    // Crisp white event bib on chest
    ctx.fillStyle = '#f5f7f5';
    ctx.fillRect(torsoX + 3 * P, torsoY + 2 * P, 3 * P, 3 * P);
    ctx.fillStyle = '#334155';
    ctx.fillRect(torsoX + 4 * P, torsoY + 3 * P, P, P);

    // 5. Front leg & hiking boot (flashes red on active blister)
    const frontLegX = px + legSwing * P;
    const frontLift = stride < -0.35 ? P : 0;
    const shoePainFlash = opts?.hasBlister && Math.floor(Date.now() / 220) % 2 === 0;
    ctx.fillStyle = outline;
    ctx.fillRect(frontLegX - 2 * P, py - legH * P - frontLift, (legW + 2) * P, legH * P);
    ctx.fillRect(frontLegX - 2 * P, py - 2 * P - frontLift, (isMale ? 7 : 6) * P, 3 * P);
    ctx.fillStyle = pantsBase;
    ctx.fillRect(frontLegX - P, py - (legH - 1) * P - frontLift, legW * P, (legH - 3) * P);
    // Athletic trail-cuff stripe for NEUTRAL
    if (isNeutral) {
        ctx.fillStyle = '#f5f7f5';
        ctx.fillRect(frontLegX - P, py - 3 * P - frontLift, legW * P, P);
    }
    ctx.fillStyle = shoePainFlash ? '#ff4d4d' : bootBase;
    ctx.fillRect(frontLegX - P, py - 2 * P - frontLift, (isMale ? 5 : 4) * P, 2 * P);
    ctx.fillStyle = shoePainFlash ? '#ffa6a6' : bootLight;
    ctx.fillRect(frontLegX, py - 2 * P - frontLift, 2 * P, P);
    ctx.fillStyle = '#181412';
    ctx.fillRect(frontLegX - P, py - frontLift, (isMale ? 5 : 4) * P, P);

    // 6. Neck & detailed head (distinct jaw/eye/expression touches per FEMALE / MALE / NEUTRAL)
    const headX = px + headLeanX - 2 * P;
    const headY = py - 22 * P - heightBoost + (gait === 'RUSH' ? 2 : 0);
    ctx.fillStyle = skinShadow;
    ctx.fillRect(px + rushLeanX - P, py - 17 * P - heightBoost, 2 * P, P);
    ctx.fillStyle = outline;
    ctx.fillRect(headX - P, headY - P, 7 * P, 7 * P);
    ctx.fillStyle = skinBase;
    ctx.fillRect(headX, headY, 5 * P, 5 * P);
    // Subtle cheek / jaw shading
    ctx.fillStyle = skinShadow;
    ctx.fillRect(headX, headY + 3 * P, 2 * P, 2 * P);
    if (isMale) {
        // Stronger squared lower jaw & subtle trail-hiker stubble / brow
        ctx.fillStyle = shadeHex(skinBase, -0.22);
        ctx.fillRect(headX + 2 * P, headY + 4 * P, 3 * P, P);
        ctx.fillStyle = hairBase;
        ctx.fillRect(headX + 3 * P, headY + P, 2 * P, Math.max(1, Math.floor(P * 0.65)));
    } else if (isFemale) {
        // Rosy alpine cheek tint + delicate dark eyelash accent
        ctx.fillStyle = 'rgba(235, 110, 110, 0.45)';
        ctx.fillRect(headX + 2 * P, headY + 3 * P, P, P);
        ctx.fillStyle = '#141210';
        ctx.fillRect(headX + 4 * P, headY + 2 * P, Math.max(1, Math.floor(P * 0.65)), Math.max(1, Math.floor(P * 0.65)));
    } else {
        // Crisp modern neutral highlight on cheekbone
        ctx.fillStyle = shadeHex(skinBase, 0.12);
        ctx.fillRect(headX + 2 * P, headY + 3 * P, P, P);
    }
    // Eye + tiny specular highlight
    ctx.fillStyle = '#141210';
    ctx.fillRect(headX + 3 * P, headY + 2 * P, P, 2 * P);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(headX + 3 * P, headY + 2 * P, Math.max(1, Math.floor(P * 0.5)), Math.max(1, Math.floor(P * 0.5)));

    // 7. Detailed hairstyle / headgear / rain hood
    const hairSwing = Math.round(Math.sin(stepPhase * 1.4) * P);
    if (isRain) {
        ctx.fillStyle = outline;
        ctx.fillRect(headX - 2 * P, headY - 2 * P, 8 * P, 3 * P);
        ctx.fillRect(headX - 2 * P, headY, 3 * P, 6 * P);
        ctx.fillStyle = '#f4b942';
        ctx.fillRect(headX - P, headY - P, 6 * P, 2 * P);
        ctx.fillRect(headX - P, headY + P, 2 * P, 4 * P);
        ctx.fillStyle = '#ffe082';
        ctx.fillRect(headX, headY - P, 4 * P, P);
    } else if (app.hairStyle === 'PONYTAIL') {
        ctx.fillStyle = outline;
        ctx.fillRect(headX - P, headY - 2 * P, 7 * P, 3 * P);
        ctx.fillRect(headX - 4 * P, headY + hairSwing, 4 * P, 5 * P);
        ctx.fillStyle = hairBase;
        ctx.fillRect(headX, headY - P, 5 * P, 2 * P);
        ctx.fillRect(headX - 2 * P, headY + P + hairSwing, 2 * P, 3 * P);
        ctx.fillRect(headX - 3 * P, headY + 2 * P + hairSwing, 2 * P, 2 * P);
        ctx.fillStyle = hairLight;
        ctx.fillRect(headX + P, headY - P, 3 * P, P);
        // Bright hair tie accent
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(headX - P, headY + P, P, P);
    } else if (app.hairStyle === 'BUN') {
        ctx.fillStyle = outline;
        ctx.fillRect(headX - P, headY - 2 * P, 7 * P, 3 * P);
        ctx.fillRect(headX - 3 * P, headY - 4 * P, 4 * P, 4 * P);
        ctx.fillStyle = hairBase;
        ctx.fillRect(headX, headY - P, 5 * P, 2 * P);
        ctx.fillRect(headX - 2 * P, headY - 3 * P, 3 * P, 3 * P);
        ctx.fillStyle = hairLight;
        ctx.fillRect(headX - P, headY - 3 * P, 2 * P, P);
    } else if (app.hairStyle === 'LONG') {
        ctx.fillStyle = outline;
        ctx.fillRect(headX - 2 * P, headY - 2 * P, 8 * P, 3 * P);
        ctx.fillRect(headX - 2 * P, headY, 3 * P, 8 * P);
        ctx.fillStyle = hairBase;
        ctx.fillRect(headX, headY - P, 5 * P, 2 * P);
        ctx.fillRect(headX - P, headY + P, 2 * P, 6 * P);
        ctx.fillStyle = hairLight;
        ctx.fillRect(headX + P, headY - P, 3 * P, P);
    } else if (app.hairStyle === 'CURLY') {
        ctx.fillStyle = outline;
        ctx.fillRect(headX - 2 * P, headY - 3 * P, 9 * P, 4 * P);
        ctx.fillRect(headX - 2 * P, headY, 3 * P, 5 * P);
        ctx.fillStyle = hairBase;
        ctx.fillRect(headX - P, headY - 2 * P, 7 * P, 3 * P);
        ctx.fillRect(headX - P, headY + P, 2 * P, 3 * P);
        ctx.fillStyle = hairLight;
        ctx.fillRect(headX, headY - 2 * P, 2 * P, P);
        ctx.fillRect(headX + 3 * P, headY - 2 * P, 2 * P, P);
    } else if (app.hairStyle === 'SHORT') {
        ctx.fillStyle = outline;
        ctx.fillRect(headX - P, headY - 2 * P, 7 * P, 3 * P);
        ctx.fillStyle = hairBase;
        ctx.fillRect(headX, headY - P, 5 * P, 2 * P);
        ctx.fillRect(headX, headY + P, P, 2 * P);
        ctx.fillStyle = hairLight;
        ctx.fillRect(headX + P, headY - P, 3 * P, P);
    } else if (app.hairStyle === 'HEADBAND') {
        ctx.fillStyle = outline;
        ctx.fillRect(headX - P, headY - 2 * P, 7 * P, 3 * P);
        ctx.fillStyle = '#2b1b12';
        ctx.fillRect(headX, headY - P, 5 * P, P);
        ctx.fillStyle = hairBase;
        ctx.fillRect(headX, headY, 5 * P, P);
        ctx.fillRect(headX - 2 * P, headY + hairSwing, 2 * P, P);
        ctx.fillRect(headX - 3 * P, headY + P + hairSwing, 2 * P, P);
    } else if (app.hairStyle === 'BEANIE') {
        ctx.fillStyle = outline;
        ctx.fillRect(headX - P, headY - 3 * P, 7 * P, 4 * P);
        ctx.fillRect(headX, headY - 5 * P, 3 * P, 2 * P);
        ctx.fillStyle = hairBase;
        ctx.fillRect(headX, headY - 2 * P, 5 * P, 3 * P);
        ctx.fillStyle = hairLight;
        ctx.fillRect(headX, headY, 5 * P, P);
        // Fluffy pom-pom on top
        ctx.fillStyle = '#f5f7f8';
        ctx.fillRect(headX + P, headY - 4 * P, 2 * P, 2 * P);
    } else {
        // Trail Cap with curved brim
        ctx.fillStyle = outline;
        ctx.fillRect(headX - P, headY - 2 * P, 7 * P, 3 * P);
        ctx.fillRect(headX + 3 * P, headY - P, 5 * P, 2 * P);
        ctx.fillStyle = hairBase;
        ctx.fillRect(headX, headY - P, 5 * P, 2 * P);
        ctx.fillStyle = hairLight;
        ctx.fillRect(headX + 4 * P, headY, 3 * P, P);
    }

    // 7b. Crisp over-ear headphones band & earcup when listening to chill music!
    if (opts?.isListeningToMusic) {
        ctx.fillStyle = outline;
        ctx.fillRect(headX, headY - 3 * P, 4 * P, P);
        ctx.fillRect(headX, headY + P, 3 * P, 3 * P);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(headX + P, headY - 2 * P, 2 * P, P);
        ctx.fillRect(headX + P, headY + P, P, 2 * P);
        ctx.fillStyle = '#334155';
        ctx.fillRect(headX + P, headY + 2 * P, P, P);
    }

    // 8. Articulated front arm + trekking pole OR active item animation
    const armSwing = Math.round(-stride * (gait === 'RUSH' ? 3 : (gait === 'REST' ? 1 : 2)));
    const armY = py - heightBoost;
    if (activeAction === 'DRINK') {
        ctx.fillStyle = jacketBase;
        ctx.fillRect(px + P, armY - 16 * P, 4 * P, 2 * P);
        ctx.fillStyle = outline;
        ctx.fillRect(px + 4 * P, armY - 21 * P, 4 * P, 6 * P);
        ctx.fillStyle = '#4da6ff';
        ctx.fillRect(px + 5 * P, armY - 20 * P, 2 * P, 4 * P);
        ctx.fillStyle = '#b3e5fc';
        ctx.fillRect(px + 5 * P, armY - 20 * P, P, 2 * P);
    } else if (activeAction === 'EAT') {
        ctx.fillStyle = jacketBase;
        ctx.fillRect(px + P, armY - 16 * P, 4 * P, 2 * P);
        ctx.fillStyle = outline;
        ctx.fillRect(px + 4 * P, armY - 19 * P, 5 * P, 3 * P);
        ctx.fillStyle = '#d67438';
        ctx.fillRect(px + 5 * P, armY - 18 * P, 3 * P, P);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(px + 7 * P, armY - 18 * P, P, P);
    } else if (activeAction === 'PLASTER') {
        ctx.fillStyle = outline;
        ctx.fillRect(px + 4 * P, py - 6 * P, 7 * P, 5 * P);
        ctx.fillStyle = '#f5f0e1';
        ctx.fillRect(px + 5 * P, py - 5 * P, 5 * P, 3 * P);
        ctx.fillStyle = '#e65c4f';
        ctx.fillRect(px + 7 * P, py - 5 * P, P, 3 * P);
        ctx.fillRect(px + 6 * P, py - 4 * P, 3 * P, P);
    } else if (activeAction === 'BOOST') {
        // Triumphant raised trekking pole
        ctx.fillStyle = '#c8d6de';
        ctx.fillRect(px + 4 * P, armY - 28 * P, P, 16 * P);
        ctx.fillStyle = jacketBase;
        ctx.fillRect(px + 2 * P, armY - 19 * P, 3 * P, 4 * P);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(px + 3 * P, armY - 29 * P, 3 * P, 2 * P);
    } else {
        // Natural swinging arm + carbon trekking pole with handle & basket
        const handX = px + (2 + armSwing) * P;
        const handY = armY - 11 * P;
        ctx.fillStyle = outline;
        ctx.fillRect(px + P, armY - 15 * P, 3 * P, 5 * P);
        ctx.fillStyle = jacketBase;
        ctx.fillRect(px + P, armY - 14 * P, 2 * P, 3 * P);
        ctx.fillStyle = skinBase;
        ctx.fillRect(handX, handY, 2 * P, 2 * P);

        // Trekking pole grip + thin metallic shaft + mud basket
        ctx.fillStyle = '#252b30';
        ctx.fillRect(handX + P, handY - P, P, 3 * P);
        ctx.fillStyle = '#d0dde3';
        ctx.fillRect(handX + P, handY + 2 * P, Math.max(2, Math.floor(P * 0.7)), Math.max(P * 6, groundY - (handY + 2 * P)));
        ctx.fillStyle = '#334155';
        ctx.fillRect(handX, groundY - 2 * P, 3 * P, P);
    }

    // 9. Compact golden player chevron indicator (clearly identifies YOU at a glance)
    if (opts?.showPlayerArrow) {
        const arrowBob = Math.round(Math.sin(Date.now() / 190) * 3);
        const arrowY = armY - 28 * P + arrowBob;
        ctx.fillStyle = outline;
        ctx.fillRect(px - 3 * P, arrowY - P, 7 * P, 2 * P);
        ctx.fillRect(px - 2 * P, arrowY + P, 5 * P, 2 * P);
        ctx.fillRect(px - P, arrowY + 2 * P, 3 * P, 2 * P);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(px - 2 * P, arrowY, 5 * P, P);
        ctx.fillRect(px - P, arrowY + P, 3 * P, P);
        ctx.fillRect(px, arrowY + 2 * P, P, P);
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
    const px = Math.round(player.x);
    const camX = Math.round(terrain.getOffset());
    const groundY = Math.floor(terrain.getHeightAt(px + camX, canvasHeight * 0.64) / P) * P;

    if (player.isSittingOnBench) {
        drawSittingOnBenchSprite(ctx, px, groundY, P, player);
        return;
    }

    const hopProgress = (player.strideHopTimer && player.strideHopTimer > 0)
        ? 1 - Math.min(1, player.strideHopTimer / 0.42)
        : 0;
    const hopLiftPx = hopProgress > 0 ? Math.round(Math.sin(hopProgress * Math.PI) * 16) : 0;
    const gait = player.gait ?? 'TRAIL';
    const isGliding = Boolean(player.glideSeconds && player.glideSeconds > 0);
    const isFlowFrozen = Boolean(player.flowFreezeSeconds && player.flowFreezeSeconds > 0);

    const bob = hopLiftPx > 0 ? 0 : (Math.abs(Math.sin(player.stepPhase)) > 0.62 ? P : 0);
    const py = groundY - bob - hopLiftPx;
    const hasFlow = player.flowMetersRemaining > 0;
    const inFlowZone = Boolean(player.isInFlowZone);

    ctx.save();

    // 1. Diegetic Ground Flow / Cadence Arc directly under the hiker's boots (eyes stay on the trail!)
    const chargePct = Math.max(0, Math.min(1, (player.zoneCharge ?? 0) / 100));
    if (chargePct > 0.03 || inFlowZone || isGliding || isFlowFrozen) {
        const ringW = 46;
        const ringX = px - Math.floor(ringW / 2);
        const ringY = groundY + P * 2;
        ctx.fillStyle = 'rgba(6, 10, 8, 0.55)';
        ctx.fillRect(ringX - 1, ringY - 1, ringW + 2, 5);

        const fillW = Math.max(4, Math.round(ringW * (isGliding ? 1 : chargePct)));
        const ringCol = isGliding
            ? '#7cd1ff'
            : (inFlowZone ? '#ffd166' : (isFlowFrozen ? '#9be4ff' : '#8cb369'));
        ctx.fillStyle = ringCol;
        ctx.fillRect(ringX, ringY, fillW, 3);
        if (inFlowZone || isGliding) {
            ctx.fillStyle = '#ffffff';
            const glintX = ringX + Math.round(((Date.now() / 16) % Math.max(6, fillW - 6)));
            ctx.fillRect(glintX, ringY, 6, 2);
        }
    }

    // 2. Diegetic low-stamina micro-bar right below boots ONLY when tiring (< 58%) — works even in [TAB] Cinema Mode!
    if (player.stamina !== undefined && player.stamina < 58) {
        const maxCap = Math.max(20, player.maxStaminaCap ?? 100);
        const stRatio = Math.max(0, Math.min(1, player.stamina / 100));
        const capRatio = Math.max(0, Math.min(1, maxCap / 100));
        const barW = 40;
        const bx = px - Math.floor(barW / 2);
        const by = groundY + P * 4 + 1;
        ctx.fillStyle = 'rgba(8, 10, 9, 0.72)';
        ctx.fillRect(bx - 1, by - 1, barW + 2, 5);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.fillRect(bx, by, Math.round(barW * capRatio), 3);
        ctx.fillStyle = player.stamina < 25 ? '#ff595e' : '#f4b942';
        ctx.fillRect(bx, by, Math.max(2, Math.round(barW * stRatio)), 3);
    }

    // 3. Visceral Gait Atmosphere: calm emerald zen aura (REST) vs. blazing wind streaks (RUSH / GLIDE)!
    if (gait === 'REST' && !isGliding) {
        drawPixelGlow(ctx, px, py - 9 * P, 34, '110, 231, 183', 0.14);
        const rt = Date.now() / 520;
        for (let i = 0; i < 3; i++) {
            const p = (rt + i * 1.15) % 3.2;
            const rx = Math.round(px - 7 * P + Math.sin(p * 2.2 + i * 1.7) * 14);
            const ry = Math.round(py - 5 * P - p * 10);
            const alpha = Math.max(0, (1 - p / 3.2) * 0.80);
            ctx.fillStyle = `rgba(110, 231, 183, ${alpha.toFixed(2)})`;
            ctx.fillRect(rx, ry, 5, 3);
            ctx.fillStyle = `rgba(209, 250, 229, ${(alpha * 0.8).toFixed(2)})`;
            ctx.fillRect(rx + 1, ry, 2, 2);
        }
    } else if (gait === 'RUSH' || isGliding) {
        drawPixelGlow(ctx, px - 4 * P, py - 10 * P, 40, isGliding ? '124, 209, 255' : '255, 165, 64', 0.18);
        const wt = Date.now() / 85;
        for (let i = 0; i < 5; i++) {
            const p = (wt + i * 1.18) % 3.0;
            const wx = Math.round(px - 10 * P - p * 18);
            const wy = Math.round(py - (3 + i * 4.5) * P);
            const alpha = Math.max(0, (1 - p / 3.0) * (isGliding ? 0.90 : 0.85));
            ctx.fillStyle = isGliding
                ? `rgba(124, 209, 255, ${alpha.toFixed(2)})`
                : (i % 2 === 0
                    ? `rgba(255, 209, 102, ${alpha.toFixed(2)})`
                    : `rgba(255, 125, 50, ${alpha.toFixed(2)})`);
            ctx.fillRect(wx, wy, isGliding ? 26 : 22, 3);
        }
    }

    // Soft golden Flow / In-The-Zone / Crest-Glide aura & cadence trail motes behind boots
    if (hasFlow || inFlowZone || isGliding) {
        const pulseAlpha = (hasFlow || isGliding ? 0.24 : 0.16) + Math.sin(Date.now() / 170) * 0.06;
        const glowRgb = isGliding ? '124, 209, 255' : (hasFlow ? '255, 209, 102' : '163, 217, 119');
        drawPixelGlow(ctx, px, py - 11 * P, hasFlow || isGliding ? 48 : 40, glowRgb, pulseAlpha);
        if (inFlowZone || isGliding) {
            const t = Date.now() / 160;
            for (let i = 0; i < 3; i++) {
                const phase = (t + i * 2.1) % 3.2;
                const mx = Math.round(px - 6 * P - phase * 10);
                const my = Math.round(groundY - 2 * P - Math.sin(phase * 2.2) * 5 - i * 3);
                const alpha = Math.max(0, (1 - phase / 3.2) * 0.72);
                ctx.fillStyle = isGliding
                    ? `rgba(124, 209, 255, ${alpha.toFixed(2)})`
                    : (i % 2 === 0
                        ? `rgba(255, 209, 102, ${alpha.toFixed(2)})`
                        : `rgba(163, 217, 119, ${alpha.toFixed(2)})`);
                ctx.fillRect(mx, my, P, P);
            }
        }
    }

    // Compact rain-cloud above head during mental slump
    if (player.mentalSlumpMeters > 0) {
        const cloudBob = Math.floor(Math.sin(Date.now() / 250) * 3);
        ctx.fillStyle = '#182026';
        ctx.fillRect(px - 7 * P, py - 32 * P + cloudBob, 14 * P, 4 * P);
        ctx.fillStyle = '#4c5c6b';
        ctx.fillRect(px - 6 * P, py - 31 * P + cloudBob, 12 * P, 3 * P);
        ctx.fillStyle = '#6c7e8f';
        ctx.fillRect(px - 4 * P, py - 33 * P + cloudBob, 8 * P, 2 * P);
    }

    drawCharacterSprite(ctx, px, groundY, P, player.appearance, player.stepPhase, {
        isWearingRainJacket: player.isWearingRainJacket,
        hasFlow,
        hasBlister: player.hasBlister,
        isChilled: player.isChilled,
        isOverheated: player.isOverheated,
        isListeningToMusic: player.isListeningToMusic,
        activeAction: player.actionTimer > 0 ? player.activeAction : 'NONE',
        showPlayerArrow: false,
        gait,
        hopLiftPx
    });

    // Diegetic brow sweat droplets at high heart rate (>= 156 BPM) or low stamina (< 30%)
    if ((player.heartRate !== undefined && player.heartRate >= 156) || (player.stamina !== undefined && player.stamina < 30)) {
        const st = (Date.now() / 260) % 2.2;
        const sx = Math.round(px + 4 * P + st * 4);
        const sy = Math.round(py - 21 * P + st * st * 4);
        const alpha = Math.max(0, 1 - st / 2.2);
        ctx.fillStyle = `rgba(166, 232, 255, ${alpha.toFixed(2)})`;
        ctx.fillRect(sx, sy, 3, 4);
    }

    // Diegetic chill frost sparkles or heat shimmer right around the character
    if (player.isChilled) {
        const ft = Date.now() / 300;
        for (let i = 0; i < 2; i++) {
            const fx = Math.round(px + Math.sin(ft + i * 3.1) * 18);
            const fy = Math.round(py - (12 + i * 7) * P);
            ctx.fillStyle = 'rgba(179, 236, 255, 0.85)';
            ctx.fillRect(fx, fy, 3, 3);
        }
    } else if (player.isOverheated) {
        const ht = (Date.now() / 220) % 3.0;
        const hy = Math.round(py - 25 * P - ht * 6);
        ctx.fillStyle = `rgba(255, 138, 92, ${Math.max(0, 0.8 - ht * 0.25).toFixed(2)})`;
        ctx.fillRect(px - 6, hy, 5, 2);
        ctx.fillRect(px + 4, hy - 3, 5, 2);
    }

    // Subtle floating golden music note while walking with headphones ON!
    if (player.isListeningToMusic) {
        const nt = Date.now() / 520;
        const phase = nt % 3.4;
        const nx = Math.round(px - 6 * P - phase * 6);
        const ny = Math.round(py - 24 * P - phase * 8);
        const alpha = Math.max(0, Math.min(0.88, (1 - phase / 3.4) * 0.9));
        ctx.fillStyle = `rgba(255, 209, 102, ${alpha.toFixed(2)})`;
        ctx.fillRect(nx, ny + 4, 4, 3);
        ctx.fillRect(nx + 3, ny - 2, 2, 7);
        ctx.fillRect(nx + 5, ny - 2, 3, 2);
    }

    for (const bp of player.breathPuffs) {
        ctx.fillStyle = `rgba(225, 242, 248, ${bp.alpha})`;
        ctx.fillRect(Math.round(px + bp.dx), Math.round(py + bp.dy), bp.size, bp.size);
    }

    player.actionParticles.forEach(pt => {
        ctx.fillStyle = pt.color;
        ctx.fillRect(Math.round(px + pt.dx), Math.round(py + pt.dy), P * 2, P * 2);
    });

    // Warm volumetric headlamp beam at dusk & night
    if (nightFactor > 0.18) {
        const lampBoost = player.appearance.bodyType === 'MALE' ? P : 0;
        const lampX = px + 3 * P;
        const lampY = py - 21 * P - lampBoost;
        ctx.fillStyle = '#fff5bd';
        ctx.fillRect(lampX, lampY, 2 * P, P);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const grad = ctx.createLinearGradient(lampX, lampY, lampX + 240, lampY + 24);
        grad.addColorStop(0, `rgba(255, 242, 178, ${(0.42 * nightFactor).toFixed(3)})`);
        grad.addColorStop(0.55, `rgba(255, 232, 150, ${(0.16 * nightFactor).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(255, 232, 150, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(lampX + P, lampY);
        ctx.lineTo(lampX + 240, lampY - 46);
        ctx.lineTo(lampX + 240, lampY + 62);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }

    // Drawn strictly LAST (above hat/pom-pom, hiking pole, and headlamp) so the 3-gait chevrons
    // are ALWAYS crisp, legible at a glance, and never occluded by headgear!
    const badgeRefY = py - (player.appearance.bodyType === 'MALE' ? P : 0);
    drawDiegeticGaitBadge(ctx, px, badgeRefY, P, gait, isGliding);

    ctx.restore();
}

/**
 * Draws an unmistakable, high-contrast diegetic 3-speed chevron emblem cleanly above the hiker's head:
 *  - REST  : 1 calm emerald chevron  ( > )
 *  - TRAIL : 2 crisp bright chevrons ( >> )
 *  - RUSH  : 3 blazing gold chevrons ( >>> ) pulsing forward
 */
function drawDiegeticGaitBadge(
    ctx: CanvasRenderingContext2D,
    px: number,
    refY: number,
    P: number,
    gait: HikeGait,
    isGliding: boolean
): void {
    const count = isGliding ? 3 : (gait === 'REST' ? 1 : (gait === 'RUSH' ? 3 : 2));
    const col = isGliding
        ? '#7cd1ff'
        : (gait === 'REST' ? '#4ade80' : (gait === 'RUSH' ? '#ffaa33' : '#e6f5ed'));
    const brightCol = isGliding
        ? '#ffffff'
        : (gait === 'REST' ? '#d1fae5' : (gait === 'RUSH' ? '#fff0a6' : '#ffffff'));
    const bgCol = isGliding
        ? 'rgba(6, 26, 42, 0.92)'
        : (gait === 'REST' ? 'rgba(6, 32, 18, 0.92)' : (gait === 'RUSH' ? 'rgba(46, 18, 4, 0.94)' : 'rgba(12, 20, 17, 0.90)'));

    const stepX = 11;
    const chevronW = 8;
    const totalW = (count - 1) * stepX + chevronW;
    const pillW = Math.max(28, totalW + 16);
    const pillH = 20;
    const pillX = px - Math.floor(pillW / 2);
    const pillY = refY - P * 36;
    const baseX = px - Math.floor(totalW / 2);
    const baseY = pillY + 5;
    const activePulseIdx = Math.floor(Date.now() / (gait === 'RUSH' ? 130 : 320)) % count;

    // Crisp outer dark shadow + vivid mode-colored border + high-contrast badge body
    ctx.fillStyle = '#060908';
    ctx.fillRect(pillX - 2, pillY - 2, pillW + 4, pillH + 4);
    ctx.fillStyle = col;
    ctx.fillRect(pillX - 1, pillY - 1, pillW + 2, pillH + 2);
    ctx.fillStyle = bgCol;
    ctx.fillRect(pillX, pillY, pillW, pillH);
    // Vivid bottom accent bar & tiny pointer pip toward the hiker
    ctx.fillStyle = col;
    ctx.fillRect(pillX, pillY + pillH - 2, pillW, 2);
    ctx.fillRect(px - 3, pillY + pillH + 1, 6, 2);
    ctx.fillRect(px - 1, pillY + pillH + 3, 2, 2);

    for (let i = 0; i < count; i++) {
        const cx = baseX + i * stepX;
        const cCol = i === activePulseIdx ? brightCol : col;
        // Bold 8x10 crisp right-pointing chevron '>' (thick 3px stroke for effortless readability!)
        ctx.fillStyle = '#060908';
        ctx.fillRect(cx - 1, baseY - 1, 4, 3);
        ctx.fillRect(cx + 2, baseY + 1, 4, 3);
        ctx.fillRect(cx + 4, baseY + 3, 4, 4);
        ctx.fillRect(cx + 2, baseY + 6, 4, 3);
        ctx.fillRect(cx - 1, baseY + 8, 4, 3);

        ctx.fillStyle = cCol;
        ctx.fillRect(cx, baseY, 3, 2);
        ctx.fillRect(cx + 2, baseY + 2, 3, 2);
        ctx.fillRect(cx + 4, baseY + 4, 3, 2);
        ctx.fillRect(cx + 2, baseY + 6, 3, 2);
        ctx.fillRect(cx, baseY + 8, 3, 2);
    }
}

/**
 * Renders the hiker sitting peacefully on a wooden trail bench, backpack set down beside them,
 * trekking pole leaning against the armrest, and floating golden music notes when chill music plays!
 */
function drawSittingOnBenchSprite(
    ctx: CanvasRenderingContext2D,
    px: number,
    groundY: number,
    P: number,
    player: PlayerRenderState
): void {
    const app = player.appearance;
    const outline = '#0c100e';
    const isRain = player.isWearingRainJacket;
    const jacketBase = isRain ? '#f4b942' : (app.jacketColor || '#2b6e5e');
    const jacketDark = shadeHex(jacketBase, -0.18);
    const jacketLight = shadeHex(jacketBase, 0.16);
    const packBase = isRain ? '#c85a32' : (app.packColor || '#8c4227');
    const packLight = shadeHex(packBase, 0.14);
    const pantsBase = app.pantsColor || '#2c4033';
    const bootBase = app.shoeColor || '#6b4730';
    const skinBase = app.skinTone;
    const hairBase = app.hairColor || '#3b2314';

    const t = Date.now() / 650;
    const musicNod = player.isListeningToMusic ? Math.round(Math.sin(t * 2.2) * 1.5) : 0;
    const seatY = groundY - 6 * P;

    ctx.save();

    // Soft warm glow behind resting hiker
    drawPixelGlow(ctx, px, seatY - 6 * P, 42, player.isListeningToMusic ? '255, 209, 102' : '163, 217, 119', 0.16);

    // Backpack set down neatly on the left side of the bench seat!
    const bx = px - 12 * P;
    ctx.fillStyle = outline;
    ctx.fillRect(bx, seatY - 9 * P, 6 * P, 9 * P);
    ctx.fillStyle = packBase;
    ctx.fillRect(bx + P, seatY - 8 * P, 4 * P, 7 * P);
    ctx.fillStyle = packLight;
    ctx.fillRect(bx + P, seatY - 8 * P, 2 * P, 5 * P);
    ctx.fillStyle = '#d4b86a';
    ctx.fillRect(bx + P, seatY - 10 * P, 4 * P, 2 * P);
    // Trekking pole leaning against right armrest
    ctx.fillStyle = '#d0dde3';
    ctx.fillRect(px + 11 * P, groundY - 14 * P, 2, 14 * P);
    ctx.fillStyle = '#252b30';
    ctx.fillRect(px + 10 * P, groundY - 15 * P, 2 * P, 2 * P);

    // Seated torso
    const tx = px - 3 * P;
    const ty = seatY - 8 * P;
    ctx.fillStyle = outline;
    ctx.fillRect(tx - P, ty - P, 8 * P, 9 * P);
    ctx.fillStyle = jacketBase;
    ctx.fillRect(tx, ty, 6 * P, 7 * P);
    ctx.fillStyle = jacketLight;
    ctx.fillRect(tx, ty, 5 * P, 2 * P);
    ctx.fillStyle = jacketDark;
    ctx.fillRect(tx, ty + 5 * P, 6 * P, 2 * P);

    // Bent seated legs & dangling resting hiking boots
    ctx.fillStyle = outline;
    ctx.fillRect(px - P, seatY - P, 7 * P, 4 * P);
    ctx.fillRect(px + 2 * P, seatY + P, 4 * P, 6 * P);
    ctx.fillStyle = pantsBase;
    ctx.fillRect(px, seatY, 5 * P, 2 * P);
    ctx.fillRect(px + 3 * P, seatY + P, 2 * P, 4 * P);
    ctx.fillStyle = bootBase;
    ctx.fillRect(px + 3 * P, groundY - 2 * P, 5 * P, 2 * P);
    ctx.fillStyle = '#181412';
    ctx.fillRect(px + 3 * P, groundY, 5 * P, P);

    // Relaxed arm resting on lap/knee
    ctx.fillStyle = outline;
    ctx.fillRect(px + P, ty + 3 * P, 5 * P, 3 * P);
    ctx.fillStyle = jacketBase;
    ctx.fillRect(px + P, ty + 4 * P, 3 * P, P);
    ctx.fillStyle = skinBase;
    ctx.fillRect(px + 4 * P, ty + 4 * P, 2 * P, P);

    // Head (gently bobbing when listening to chill music!)
    const hx = px - 2 * P;
    const hy = ty - 6 * P + musicNod;
    ctx.fillStyle = outline;
    ctx.fillRect(hx - P, hy - P, 7 * P, 7 * P);
    ctx.fillStyle = skinBase;
    ctx.fillRect(hx, hy, 5 * P, 5 * P);
    // Peaceful relaxed eye
    ctx.fillStyle = '#141210';
    ctx.fillRect(hx + 3 * P, hy + 2 * P, P, P);
    // Hair / headgear cap
    ctx.fillStyle = outline;
    ctx.fillRect(hx - P, hy - 2 * P, 7 * P, 3 * P);
    ctx.fillStyle = isRain ? '#f4b942' : hairBase;
    ctx.fillRect(hx, hy - P, 5 * P, 2 * P);

    // Floating warm golden music notes when chill music is ON!
    if (player.isListeningToMusic) {
        const noteT = Date.now() / 420;
        for (let i = 0; i < 3; i++) {
            const p = (noteT + i * 1.4) % 4.2;
            const nx = Math.round(px + 8 * P + Math.sin(p * 2.1 + i) * 10 + i * 5);
            const ny = Math.round(hy - 4 * P - p * 10);
            const alpha = Math.max(0, Math.min(1, (1 - p / 4.2) * 0.95));
            ctx.fillStyle = i % 2 === 0
                ? `rgba(255, 209, 102, ${alpha.toFixed(2)})`
                : `rgba(163, 217, 119, ${alpha.toFixed(2)})`;
            // Crisp pixel eighth-note ♪
            ctx.fillRect(nx, ny + 4, 4, 3);
            ctx.fillRect(nx + 3, ny - 3, 2, 8);
            ctx.fillRect(nx + 5, ny - 3, 3, 2);
        }
    }

    ctx.restore();
}

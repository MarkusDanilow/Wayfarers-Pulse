import type { PlayerActionType, PlayerAppearance, TerrainSampler } from '../domain/types';
import { drawPixelGlow, shadeHex } from '../rendering/PixelArtPrimitives';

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
    const stride = Math.sin(stepPhase);
    const legSwing = Math.round(stride * 3);
    const bob = Math.abs(stride) > 0.62 ? P : 0;
    const py = groundY - bob;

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
    const packX = px - (isMale ? 8 : 7) * P;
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
    const torsoX = px - 3 * P;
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
    const headX = px - 2 * P;
    const headY = py - 22 * P - heightBoost;
    ctx.fillStyle = skinShadow;
    ctx.fillRect(px - P, py - 17 * P - heightBoost, 2 * P, P);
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

    // 8. Articulated front arm + trekking pole OR active item animation
    const armSwing = Math.round(-stride * 2);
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
    const worldX = player.x + terrain.getOffset();
    const groundY = Math.floor(terrain.getHeightAt(worldX, canvasHeight * 0.64) / P) * P;
    const px = Math.floor(player.x / P) * P;
    const bob = Math.abs(Math.sin(player.stepPhase)) > 0.62 ? P : 0;
    const py = groundY - bob;
    const hasFlow = player.flowMetersRemaining > 0;

    ctx.save();

    // Soft golden Flow-Boost aura behind the hiker
    if (hasFlow) {
        const pulseAlpha = 0.24 + Math.sin(Date.now() / 150) * 0.08;
        drawPixelGlow(ctx, px, py - 11 * P, 48, '255, 209, 102', pulseAlpha);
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
        activeAction: player.actionTimer > 0 ? player.activeAction : 'NONE',
        showPlayerArrow: true
    });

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

    ctx.restore();
}

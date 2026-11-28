import type { WorldAudioPort } from '../../audio/SoundManager';
import type { Player } from '../../entities/Player';
import { tr } from '../../i18n/i18n';
import type { ParticleSystem } from '../../rendering/ParticleSystem';
import { drawShadedFoliagePuff } from '../../rendering/PixelArtPrimitives';
import type { SpriteAtlasCache } from '../../rendering/SpriteAtlasCache';
import { deterministicHash } from '../../utils/math';
import type { FloatingTextItem, WildlifeState } from '../types';
import type { GroundHeightLookup } from './LandmarkRenderer';

const P = 3;
const OUTLINE = '#111613';

/**
 * High-fidelity P=3 16-bit wildlife sprites:
 * leaping rabbits, antlered deer, curved-horn alpine ibex, blinking tawny owls,
 * bushy-tailed squirrels, woodpeckers with woodchip particles, plus rustling-bush Easter eggs
 * (field mouse, waddling hedgehog, or peeking red fox!).
 */
export function drawFleeingWildlife(
    ctx: CanvasRenderingContext2D,
    baseWorldX: number,
    offset: number,
    level: number,
    _legacyP: number,
    signedDx: number,
    sector: number,
    dtScale: number,
    wildlifeStates: Map<number, WildlifeState>,
    getPixelHeightAt: GroundHeightLookup,
    soundManager?: WorldAudioPort,
    player?: Player
): void {
    let state = wildlifeStates.get(sector);
    if (!state) {
        const sRoll = deterministicHash(sector * 13.7);
        const species = level >= 25 && sRoll > 0.5 ? 'IBEX' : (sRoll < 0.45 ? 'RABBIT' : 'DEER');
        state = { fleeOffset: 0, isFleeing: false, species, spotted: false };
        wildlifeStates.set(sector, state);
    }

    if (signedDx < 220 && signedDx > -100 && !state.spotted) {
        state.spotted = true;
        player?.recordWildlifeSpot();
    }

    if (signedDx < 165 && signedDx > -70 && !state.isFleeing) {
        state.isFleeing = true;
        if (soundManager) {
            const pan = Math.max(-0.8, Math.min(0.8, signedDx / 250));
            soundManager.playLeafRustle(pan);
            if (state.species === 'RABBIT') soundManager.playRabbitHop(pan);
            else soundManager.playDeerAlert(pan, state.species === 'IBEX');
        }
    }

    if (state.isFleeing && state.fleeOffset < 950) {
        const speed = state.species === 'RABBIT' ? 4.2 : 5.0;
        state.fleeOffset += speed * dtScale;
    }

    const currentAnimalWorldX = baseWorldX + state.fleeOffset;
    const sx = Math.round(currentAnimalWorldX - offset);
    const groundY = getPixelHeightAt(currentAnimalWorldX);

    const jumpArc = state.isFleeing ? Math.floor(Math.abs(Math.sin(state.fleeOffset * 0.055)) * 18) : 0;
    const y = groundY - jumpArc;
    const legAnim = state.isFleeing ? Math.round(Math.sin(state.fleeOffset * 0.14) * 2) * P : 0;
    const isAlert = !state.isFleeing && signedDx < 270;

    // Ground shadow
    ctx.fillStyle = 'rgba(5, 8, 7, 0.38)';
    ctx.fillRect(sx - 5 * P, groundY - P, 10 * P, 2 * P);

    if (state.species === 'RABBIT') {
        const fur = level >= 35 ? '#e4f0f5' : '#a67b54';
        const furLight = level >= 35 ? '#ffffff' : '#c79b6f';
        const earCol = level >= 35 ? '#a8bac7' : '#6b4930';

        // Outlined plump rabbit body
        ctx.fillStyle = OUTLINE;
        ctx.fillRect(sx - 4 * P, y - 5 * P, 8 * P, 5 * P);
        ctx.fillStyle = fur;
        ctx.fillRect(sx - 3 * P, y - 4 * P, 6 * P, 3 * P);
        ctx.fillStyle = furLight;
        ctx.fillRect(sx - 2 * P, y - 4 * P, 4 * P, P);
        // Fluffy cotton tail
        ctx.fillStyle = '#ffffff';
        const tailX = state.isFleeing ? sx - 5 * P : sx + 3 * P;
        ctx.fillRect(tailX, y - 4 * P, 2 * P, 2 * P);
        // Legs
        ctx.fillStyle = earCol;
        ctx.fillRect(sx - 3 * P + legAnim, y - P, 2 * P, P);
        ctx.fillRect(sx + P - legAnim, y - P, 2 * P, P);
        // Head & long ears
        const hx = state.isFleeing ? sx + 2 * P : (isAlert ? sx - 4 * P : sx - 5 * P);
        const hy = (state.isFleeing || isAlert) ? y - 7 * P : y - 5 * P;
        ctx.fillStyle = OUTLINE;
        ctx.fillRect(hx - P, hy - P, 5 * P, 5 * P);
        ctx.fillStyle = fur;
        ctx.fillRect(hx, hy, 3 * P, 3 * P);
        ctx.fillStyle = '#141210';
        ctx.fillRect(state.isFleeing ? hx + 2 * P : hx, hy + P, P, P);
        // Twin long ears
        ctx.fillStyle = OUTLINE;
        ctx.fillRect(hx, hy - 5 * P, 3 * P, 4 * P);
        ctx.fillStyle = earCol;
        ctx.fillRect(hx, hy - 4 * P, P, 3 * P);
        ctx.fillRect(hx + 2 * P, hy - 4 * P, P, 3 * P);
    } else {
        const isIbex = state.species === 'IBEX';
        const body = isIbex ? '#786e65' : '#9c623d';
        const belly = isIbex ? '#9e958b' : '#cfa074';
        const hoof = '#261b15';

        // Slender articulated legs
        ctx.fillStyle = hoof;
        ctx.fillRect(sx - 4 * P - legAnim, y - 7 * P, 2 * P, 7 * P);
        ctx.fillRect(sx - 2 * P + legAnim, y - 6 * P, P, 6 * P);
        ctx.fillRect(sx + 3 * P + legAnim, y - 7 * P, 2 * P, 7 * P);
        ctx.fillRect(sx + 5 * P - legAnim, y - 6 * P, P, 6 * P);

        // Outlined torso
        ctx.fillStyle = OUTLINE;
        ctx.fillRect(sx - 6 * P, y - 12 * P, 13 * P, 7 * P);
        ctx.fillStyle = body;
        ctx.fillRect(sx - 5 * P, y - 11 * P, 11 * P, 5 * P);
        ctx.fillStyle = belly;
        ctx.fillRect(sx - 3 * P, y - 7 * P, 7 * P, P);
        // White rump patch
        ctx.fillStyle = '#f2e8cf';
        ctx.fillRect(state.isFleeing ? sx - 6 * P : sx + 5 * P, y - 11 * P, 2 * P, 3 * P);

        // Neck, head & antlers/horns
        const facingRight = state.isFleeing;
        const neckX = facingRight ? sx + 4 * P : sx - 6 * P;
        const headLift = (state.isFleeing || isAlert) ? 0 : 5 * P;
        const headY = y - 17 * P + headLift;

        ctx.fillStyle = OUTLINE;
        ctx.fillRect(neckX - P, headY + 2 * P, 4 * P, 7 * P - Math.min(4 * P, headLift));
        ctx.fillStyle = body;
        ctx.fillRect(neckX, headY + 2 * P, 2 * P, 6 * P - Math.min(4 * P, headLift));

        const headX = facingRight ? neckX : neckX - 2 * P;
        ctx.fillStyle = OUTLINE;
        ctx.fillRect(headX - P, headY - P, 6 * P, 5 * P);
        ctx.fillStyle = body;
        ctx.fillRect(headX, headY, 4 * P, 3 * P);
        ctx.fillStyle = '#141210';
        ctx.fillRect(facingRight ? headX + 3 * P : headX, headY + P, P, P);

        if (isIbex) {
            // Sweeping ribbed alpine ibex horns
            ctx.fillStyle = '#38322e';
            ctx.fillRect(headX - P, headY - 5 * P, 4 * P, 2 * P);
            ctx.fillRect(headX - 3 * P, headY - 4 * P, 3 * P, 3 * P);
            ctx.fillStyle = '#c4bab0';
            ctx.fillRect(headX, headY - 4 * P, 2 * P, P);
            ctx.fillRect(headX - 2 * P, headY - 3 * P, P, 2 * P);
        } else {
            // Branching deer antlers
            ctx.fillStyle = '#6b4c30';
            ctx.fillRect(headX + P, headY - 4 * P, P, 3 * P);
            ctx.fillRect(headX, headY - 5 * P, 3 * P, P);
            ctx.fillRect(headX + 2 * P, headY - 6 * P, P, 2 * P);
        }
    }
}

export function drawOwlTree(
    ctx: CanvasRenderingContext2D,
    sx: number,
    y: number,
    _legacyP: number,
    signedDx: number,
    sector: number,
    nightFactor: number,
    triggeredSpots: Set<number>,
    floatingTexts: FloatingTextItem[],
    atlas?: SpriteAtlasCache,
    soundManager?: WorldAudioPort,
    player?: Player
): void {
    if (atlas) {
        const tree = atlas.getDeciduousTree(sector % 3);
        ctx.drawImage(tree.canvas, Math.round(sx - tree.anchorX), Math.round(y - tree.anchorY));
    }

    // Hollow knot + perched tawny owl on branch
    const owlX = sx + 7 * P;
    const owlY = y - 34 * P;
    ctx.fillStyle = '#291c15';
    ctx.fillRect(sx - 2 * P, owlY + 2 * P, 12 * P, 2 * P);

    ctx.fillStyle = OUTLINE;
    ctx.fillRect(owlX - P, owlY - 6 * P, 7 * P, 8 * P);
    ctx.fillStyle = '#735036';
    ctx.fillRect(owlX, owlY - 5 * P, 5 * P, 6 * P);
    ctx.fillStyle = '#b58d63';
    ctx.fillRect(owlX + P, owlY - 2 * P, 3 * P, 3 * P);
    // Ear tufts
    ctx.fillStyle = '#573b27';
    ctx.fillRect(owlX, owlY - 6 * P, P, P);
    ctx.fillRect(owlX + 4 * P, owlY - 6 * P, P, P);
    // Blinking glowing golden eyes
    const blinking = Math.floor(Date.now() / 180) % 19 === 0;
    if (!blinking) {
        ctx.fillStyle = nightFactor > 0.2 ? '#ffe066' : '#f7edd4';
        ctx.fillRect(owlX + P, owlY - 4 * P, P, P);
        ctx.fillRect(owlX + 3 * P, owlY - 4 * P, P, P);
    }
    ctx.fillStyle = '#e09f3e';
    ctx.fillRect(owlX + 2 * P, owlY - 3 * P, P, P);

    if (Math.abs(signedDx) < 220 && !triggeredSpots.has(sector)) {
        triggeredSpots.add(sector);
        player?.recordWildlifeSpot();
        soundManager?.playOwlHoot(Math.max(-0.8, Math.min(0.8, signedDx / 250)));
    }
    if (Math.abs(signedDx) < 190) {
        floatingTexts.push({
            x: owlX + 2 * P,
            y: owlY - 10 * P,
            text: tr('🦉 Huhu!', '🦉 Hoot!'),
            color: '#ffd166'
        });
    }
}

export function drawSquirrelTree(
    ctx: CanvasRenderingContext2D,
    sx: number,
    y: number,
    _legacyP: number,
    signedDx: number,
    sector: number,
    triggeredSpots: Set<number>,
    floatingTexts: FloatingTextItem[],
    atlas?: SpriteAtlasCache,
    soundManager?: WorldAudioPort,
    player?: Player
): void {
    if (atlas) {
        const tree = atlas.getDeciduousTree((sector + 2) % 4);
        ctx.drawImage(tree.canvas, Math.round(sx - tree.anchorX), Math.round(y - tree.anchorY));
    }

    const near = signedDx < 200 && signedDx > -120;
    if (near && !triggeredSpots.has(sector)) {
        triggeredSpots.add(sector);
        player?.recordWildlifeSpot();
        if (soundManager) {
            const pan = Math.max(-0.8, Math.min(0.8, signedDx / 250));
            soundManager.playLeafRustle(pan);
            soundManager.playSquirrelChatter(pan);
        }
    }

    const climb = near ? Math.min(28 * P, Math.max(0, Math.floor((200 - signedDx) * 0.4))) : 0;
    const sqX = sx + 2 * P;
    const sqY = y - 6 * P - climb;

    // Bushy curled squirrel S-tail + reddish body climbing trunk
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(sqX - P, sqY - 6 * P, 6 * P, 7 * P);
    ctx.fillStyle = '#c45b28';
    ctx.fillRect(sqX, sqY - 5 * P, 2 * P, 4 * P);
    ctx.fillStyle = '#e07a3d';
    ctx.fillRect(sqX + 2 * P, sqY - 4 * P, 2 * P, 3 * P);
    ctx.fillRect(sqX + 3 * P, sqY - 6 * P, 2 * P, 2 * P);
    ctx.fillStyle = '#f2d9b8';
    ctx.fillRect(sqX, sqY - 3 * P, P, 2 * P);

    if (near && climb > 6 * P) {
        floatingTexts.push({
            x: sqX + 2 * P,
            y: sqY - 9 * P,
            text: tr('🐿️ Husch!', '🐿️ Zip!'),
            color: '#f4a261'
        });
    }
}

export function drawWoodpeckerTree(
    ctx: CanvasRenderingContext2D,
    sx: number,
    y: number,
    _legacyP: number,
    signedDx: number,
    sector: number,
    worldX: number,
    triggeredSpots: Set<number>,
    floatingTexts: FloatingTextItem[],
    atlas?: SpriteAtlasCache,
    particles?: ParticleSystem,
    soundManager?: WorldAudioPort,
    player?: Player
): void {
    if (atlas) {
        const tree = atlas.getConifer(sector % 5, false);
        ctx.drawImage(tree.canvas, Math.round(sx - tree.anchorX), Math.round(y - tree.anchorY));
    }

    const peckPhase = Math.floor(Date.now() / 80) % 4;
    const peckTilt = peckPhase === 0 ? P : 0;
    const birdX = sx - 7 * P + peckTilt;
    const birdY = y - 24 * P;

    // Great Spotted Woodpecker (black/white plumage + crimson crown + yellow beak)
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(birdX - P, birdY - 6 * P, 6 * P, 7 * P);
    ctx.fillStyle = '#181e22';
    ctx.fillRect(birdX, birdY - 4 * P, 4 * P, 4 * P);
    ctx.fillStyle = '#f2f6f8';
    ctx.fillRect(birdX + P, birdY - 3 * P, 2 * P, 3 * P);
    ctx.fillStyle = '#d93829';
    ctx.fillRect(birdX + 2 * P, birdY - 5 * P, 2 * P, P);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(birdX + 4 * P, birdY - 4 * P, 2 * P, P);

    const near = Math.abs(signedDx) < 250;
    if (near && peckPhase === 0) {
        particles?.spawnWoodchip(worldX - 3 * P, birdY - 3 * P);
    }

    if (near && !triggeredSpots.has(sector)) {
        triggeredSpots.add(sector);
        player?.recordWildlifeSpot();
        soundManager?.playWoodpeckerTap(Math.max(-0.8, Math.min(0.8, signedDx / 250)), 1.0);
    }

    if (near && Math.abs(signedDx) < 190) {
        floatingTexts.push({
            x: sx,
            y: birdY - 10 * P,
            text: tr('🐦 Tock-tock!', '🐦 Tap-tap!'),
            color: '#f4a261'
        });
    }
}

export function drawRustlingBush(
    ctx: CanvasRenderingContext2D,
    sx: number,
    y: number,
    _legacyP: number,
    signedDx: number,
    sector: number,
    triggeredSpots: Set<number>,
    floatingTexts: FloatingTextItem[],
    soundManager?: WorldAudioPort
): void {
    const isNear = Math.abs(signedDx) < 185;
    const shake = isNear ? Math.round(Math.sin(Date.now() / 55) * 2) : 0;

    if (isNear && !triggeredSpots.has(sector)) {
        triggeredSpots.add(sector);
        soundManager?.playLeafRustle(Math.max(-0.9, Math.min(0.9, signedDx / 250)));
    }

    // Lush shaded pixel bush with tiny berries
    drawShadedFoliagePuff(ctx, sx + shake, y - 5 * P, 9, 5, P, '#16301f', '#285233', '#437846', '#0d1c12');
    drawShadedFoliagePuff(ctx, sx - 6 * P + shake, y - 3 * P, 5, 4, P, '#16301f', '#254a2e', '#3b6b3e');
    drawShadedFoliagePuff(ctx, sx + 6 * P + shake, y - 3 * P, 5, 4, P, '#16301f', '#254a2e', '#3b6b3e');
    ctx.fillStyle = '#d94848';
    ctx.fillRect(sx - 3 * P + shake, y - 6 * P, P, P);
    ctx.fillRect(sx + 4 * P + shake, y - 4 * P, P, P);

    // Charming Easter Egg critters emerging from the bush: Fox / Hedgehog / Field Mouse!
    if (isNear) {
        const critterKind = sector % 3;
        const progress = Math.max(0, Math.min(180, Math.floor((185 - signedDx) * 0.4)));
        if (progress > 8) {
            const cx = sx + 8 * P + progress;
            if (critterKind === 0) {
                // Red Fox trotting with bushy white-tipped tail!
                const trot = Math.round(Math.sin(progress * 0.25) * P);
                ctx.fillStyle = OUTLINE;
                ctx.fillRect(cx - 5 * P, y - 7 * P, 10 * P, 6 * P);
                ctx.fillStyle = '#cf5c28';
                ctx.fillRect(cx - 4 * P, y - 6 * P, 8 * P, 4 * P);
                // Bushy tail + white tip
                ctx.fillStyle = '#cf5c28';
                ctx.fillRect(cx - 8 * P, y - 6 * P, 4 * P, 2 * P);
                ctx.fillStyle = '#f5f5f5';
                ctx.fillRect(cx - 9 * P, y - 6 * P, 2 * P, 2 * P);
                // Fox ears + snout + dark paws
                ctx.fillStyle = '#cf5c28';
                ctx.fillRect(cx + 3 * P, y - 8 * P, 3 * P, 3 * P);
                ctx.fillStyle = '#181412';
                ctx.fillRect(cx + 6 * P, y - 6 * P, P, P);
                ctx.fillRect(cx - 3 * P + trot, y - 2 * P, P, 2 * P);
                ctx.fillRect(cx + 2 * P - trot, y - 2 * P, P, 2 * P);
                if (progress < 90) {
                    floatingTexts.push({ x: cx, y: y - 12 * P, text: tr('🦊 Fuchs!', '🦊 Fox!'), color: '#f4a261' });
                }
            } else if (critterKind === 1) {
                // Cute waddling pixel Hedgehog!
                ctx.fillStyle = OUTLINE;
                ctx.fillRect(cx - 3 * P, y - 5 * P, 7 * P, 5 * P);
                ctx.fillStyle = '#5c4636';
                ctx.fillRect(cx - 2 * P, y - 4 * P, 4 * P, 3 * P);
                ctx.fillStyle = '#8c725c';
                ctx.fillRect(cx - 2 * P, y - 4 * P, P, P);
                ctx.fillRect(cx, y - 4 * P, P, P);
                ctx.fillStyle = '#d9bfa3';
                ctx.fillRect(cx + 2 * P, y - 3 * P, 2 * P, 2 * P);
                ctx.fillStyle = '#141210';
                ctx.fillRect(cx + 3 * P, y - 3 * P, P, P);
                if (progress < 90) {
                    floatingTexts.push({ x: cx, y: y - 9 * P, text: tr('🦔 Igel!', '🦔 Hedgehog!'), color: '#d4b86a' });
                }
            } else {
                // Quick field mouse
                ctx.fillStyle = '#7a5a40';
                ctx.fillRect(cx, y - 2 * P, 3 * P, 2 * P);
                ctx.fillStyle = '#d9a7a7';
                ctx.fillRect(cx - 2 * P, y - P, 2 * P, P);
                ctx.fillStyle = '#141210';
                ctx.fillRect(cx + 2 * P, y - 2 * P, P, P);
            }
        }
    }
}

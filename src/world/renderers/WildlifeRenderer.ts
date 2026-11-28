import type { WorldAudioPort } from '../../audio/SoundManager';
import type { Player } from '../../entities/Player';
import { tr } from '../../i18n/i18n';
import { deterministicHash } from '../../utils/math';
import type { FloatingTextItem, WildlifeState } from '../types';
import type { GroundHeightLookup } from './LandmarkRenderer';

export function drawFleeingWildlife(
    ctx: CanvasRenderingContext2D,
    baseWorldX: number,
    offset: number,
    level: number,
    P: number,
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
            if (state.species === 'RABBIT') {
                soundManager.playRabbitHop(pan);
            } else {
                soundManager.playDeerAlert(pan, state.species === 'IBEX');
            }
        }
    }

    if (state.isFleeing && state.fleeOffset < 950) {
        const speed = state.species === 'RABBIT' ? 4.2 : 5.0;
        state.fleeOffset += speed * dtScale;
    }

    const currentAnimalWorldX = baseWorldX + state.fleeOffset;
    const sx = Math.round(currentAnimalWorldX - offset);
    const groundY = getPixelHeightAt(currentAnimalWorldX);

    const jumpArc = state.isFleeing ? Math.floor(Math.abs(Math.sin(state.fleeOffset * 0.055)) * P * 2.2) : 0;
    const y = groundY - jumpArc;
    const legAnim = state.isFleeing ? (Math.sin(state.fleeOffset * 0.12) > 0 ? P : -P) : 0;
    const isAlert = !state.isFleeing && signedDx < 270;

    if (state.species === 'RABBIT') {
        const furCol = level >= 35 ? '#dceef2' : '#9c7350';
        const earCol = level >= 35 ? '#9cb0c2' : '#5c3d28';

        ctx.fillStyle = earCol;
        ctx.fillRect(sx - P + legAnim, y - P, P, P);
        ctx.fillRect(sx + P - legAnim, y - P, P, P);

        ctx.fillStyle = furCol;
        ctx.fillRect(sx - P, y - P * 2, P * 3, P);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(state.isFleeing ? sx - P * 2 : sx + P * 2, y - P * 2, P, P);

        const headX = state.isFleeing ? sx + P * 2 : (isAlert ? sx - P : sx - P * 2);
        const headY = (state.isFleeing || isAlert) ? y - P * 3 : y - P * 2;
        ctx.fillStyle = furCol;
        ctx.fillRect(headX, headY, P, P);
        ctx.fillStyle = earCol;
        ctx.fillRect(headX, headY - P * 2, P, P * 2);
    } else {
        const bodyCol = state.species === 'IBEX' ? '#6e655f' : '#8c583a';

        ctx.fillStyle = '#3d271d';
        ctx.fillRect(sx - P * 2 - legAnim, y - P * 3, P, P * 3);
        ctx.fillRect(sx + P + legAnim, y - P * 3, P, P * 3);

        ctx.fillStyle = bodyCol;
        ctx.fillRect(sx - P * 2, y - P * 5, P * 4, P * 2);
        ctx.fillStyle = '#f2e8cf';
        ctx.fillRect(state.isFleeing ? sx - P * 3 : sx + P * 2, y - P * 5, P, P);

        if (state.isFleeing) {
            ctx.fillStyle = bodyCol;
            ctx.fillRect(sx + P * 2, y - P * 7, P, P * 3);
            ctx.fillRect(sx + P * 2, y - P * 8, P * 2, P * 2);
            if (state.species === 'IBEX') {
                ctx.fillStyle = '#cbd9de';
                ctx.fillRect(sx, y - P * 10, P * 2, P * 2);
            } else {
                ctx.fillStyle = '#5c3824';
                ctx.fillRect(sx + P * 2, y - P * 9, P, P);
            }
        } else if (isAlert) {
            ctx.fillStyle = bodyCol;
            ctx.fillRect(sx - P * 2, y - P * 8, P, P * 3);
            ctx.fillRect(sx - P * 3, y - P * 9, P * 2, P * 2);
            if (state.species === 'IBEX') {
                ctx.fillStyle = '#cbd9de';
                ctx.fillRect(sx - P, y - P * 11, P * 2, P * 2);
            } else {
                ctx.fillStyle = '#5c3824';
                ctx.fillRect(sx - P * 2, y - P * 10, P, P);
            }
        } else {
            ctx.fillStyle = bodyCol;
            ctx.fillRect(sx - P * 4, y - P * 4, P * 2, P * 2);
        }
    }
}

export function drawOwlTree(
    ctx: CanvasRenderingContext2D,
    sx: number,
    y: number,
    P: number,
    signedDx: number,
    sector: number,
    nightFactor: number,
    triggeredSpots: Set<number>,
    floatingTexts: FloatingTextItem[],
    soundManager?: WorldAudioPort,
    player?: Player
): void {
    const treeH = P * 14;
    ctx.fillStyle = '#291c15';
    ctx.fillRect(sx - P, y - treeH, P * 3, treeH);
    ctx.fillStyle = '#163020';
    ctx.fillRect(sx - P * 5, y - treeH - P * 4, P * 11, P * 6);
    ctx.fillStyle = '#24472c';
    ctx.fillRect(sx - P * 3, y - treeH - P * 8, P * 7, P * 5);

    const owlX = sx + P * 2;
    const owlY = y - treeH + P * 2;
    ctx.fillStyle = '#6b4c30';
    ctx.fillRect(owlX, owlY - P * 3, P * 2, P * 3);
    ctx.fillStyle = '#9c7350';
    ctx.fillRect(owlX, owlY - P * 2, P * 2, P);
    ctx.fillStyle = nightFactor > 0.25 ? '#ffd166' : '#f2e8cf';
    ctx.fillRect(owlX, owlY - P * 3, Math.max(2, Math.floor(P * 0.45)), Math.max(2, Math.floor(P * 0.45)));
    ctx.fillRect(owlX + P, owlY - P * 3, Math.max(2, Math.floor(P * 0.45)), Math.max(2, Math.floor(P * 0.45)));

    if (Math.abs(signedDx) < 220 && !triggeredSpots.has(sector)) {
        triggeredSpots.add(sector);
        player?.recordWildlifeSpot();
        soundManager?.playOwlHoot(Math.max(-0.8, Math.min(0.8, signedDx / 250)));
    }
    if (Math.abs(signedDx) < 200) {
        floatingTexts.push({
            x: owlX + P,
            y: owlY - P * 4,
            text: tr('🦉 Huhu!', '🦉 Hoot!'),
            color: '#ffd166'
        });
    }
}

export function drawSquirrelTree(
    ctx: CanvasRenderingContext2D,
    sx: number,
    y: number,
    P: number,
    signedDx: number,
    sector: number,
    triggeredSpots: Set<number>,
    floatingTexts: FloatingTextItem[],
    soundManager?: WorldAudioPort,
    player?: Player
): void {
    const treeH = P * 12;
    ctx.fillStyle = '#332218';
    ctx.fillRect(sx - P, y - treeH, P * 2, treeH);
    ctx.fillStyle = '#1b3b28';
    ctx.fillRect(sx - P * 4, y - treeH - P * 3, P * 8, P * 5);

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

    const climb = near ? Math.min(P * 7, Math.max(0, Math.floor((200 - signedDx) * 0.35))) : 0;
    const sqY = y - P * 2 - climb;
    ctx.fillStyle = '#c45b28';
    ctx.fillRect(sx + P, sqY - P * 2, P, P * 2);
    ctx.fillStyle = '#d97a41';
    ctx.fillRect(sx + P * 2, sqY - P * 2, P, P);

    if (near && climb > P * 2) {
        floatingTexts.push({
            x: sx + P,
            y: sqY - P * 3,
            text: tr('🐿️ Husch!', '🐿️ Zip!'),
            color: '#f4a261'
        });
    }
}

export function drawWoodpeckerTree(
    ctx: CanvasRenderingContext2D,
    sx: number,
    y: number,
    P: number,
    signedDx: number,
    sector: number,
    triggeredSpots: Set<number>,
    floatingTexts: FloatingTextItem[],
    soundManager?: WorldAudioPort,
    player?: Player
): void {
    const treeH = P * 14;
    ctx.fillStyle = '#2d1e17';
    ctx.fillRect(sx - P, y - treeH, P * 3, treeH);
    ctx.fillStyle = '#183824';
    ctx.fillRect(sx - P * 5, y - treeH - P * 4, P * 11, P * 6);
    ctx.fillStyle = '#244d30';
    ctx.fillRect(sx - P * 3, y - treeH - P * 8, P * 7, P * 5);

    const peckPhase = Math.floor(Date.now() / 85) % 4;
    const peckTilt = peckPhase === 0 ? Math.floor(P * 0.45) : 0;
    const birdX = sx - P * 3 + peckTilt;
    const birdY = y - P * 8;

    ctx.fillStyle = '#161b1e';
    ctx.fillRect(birdX, birdY - P * 2, P * 2, P * 2);
    ctx.fillStyle = '#f2f5f7';
    ctx.fillRect(birdX, birdY - P, P, P);
    ctx.fillStyle = '#d93829';
    ctx.fillRect(birdX + P, birdY - P * 3, P, P);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(birdX + P * 2, birdY - P * 2, Math.max(2, Math.floor(P * 0.6)), Math.max(2, Math.floor(P * 0.35)));

    const near = Math.abs(signedDx) < 250;
    if (near && !triggeredSpots.has(sector)) {
        triggeredSpots.add(sector);
        player?.recordWildlifeSpot();
        soundManager?.playWoodpeckerTap(Math.max(-0.8, Math.min(0.8, signedDx / 250)), 1.0);
    }

    if (near && Math.abs(signedDx) < 190) {
        floatingTexts.push({
            x: sx,
            y: birdY - P * 4,
            text: tr('🐦 Tock-tock!', '🐦 Tap-tap!'),
            color: '#f4a261'
        });
    }
}

export function drawRustlingBush(
    ctx: CanvasRenderingContext2D,
    sx: number,
    y: number,
    P: number,
    signedDx: number,
    sector: number,
    triggeredSpots: Set<number>,
    soundManager?: WorldAudioPort
): void {
    const isNear = Math.abs(signedDx) < 170;

    if (isNear && !triggeredSpots.has(sector)) {
        triggeredSpots.add(sector);
        soundManager?.playLeafRustle(Math.max(-0.9, Math.min(0.9, signedDx / 250)));
    }

    ctx.fillStyle = '#15291c';
    ctx.fillRect(sx - P * 3, y - P * 3, P * 7, P * 3);
    ctx.fillStyle = '#284731';
    ctx.fillRect(sx - P * 2, y - P * 5, P * 5, P * 3);
    ctx.fillStyle = '#b3423b';
    ctx.fillRect(sx - P, y - P * 4, P, P);
    ctx.fillRect(sx + P * 2, y - P * 2, P, P);

    if (isNear) {
        const mouseOffset = Math.floor((170 - signedDx) * 0.35);
        if (mouseOffset > 0 && mouseOffset < 180) {
            ctx.fillStyle = '#6b4c30';
            ctx.fillRect(sx + P * 3 + mouseOffset, y - P, P * 2, P);
            ctx.fillStyle = '#3d2b22';
            ctx.fillRect(sx + P * 2 + mouseOffset, y - P, P, P);
        }
    }
}

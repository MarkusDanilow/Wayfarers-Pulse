import type { WorldAudioPort } from '../../audio/SoundManager';
import type { Player } from '../../entities/Player';
import { tr } from '../../i18n/i18n';
import type { FloatingTextItem, ForegroundCardData, HikerNPC } from '../types';
import type { GroundHeightLookup } from './LandmarkRenderer';

export function drawDynamicHikers(
    ctx: CanvasRenderingContext2D,
    npcs: readonly HikerNPC[],
    offset: number,
    screenWidth: number,
    playerScreenX: number,
    nightFactor: number,
    waypointShortText: string,
    getPixelHeightAt: GroundHeightLookup,
    pendingCards: ForegroundCardData[],
    floatingTexts: FloatingTextItem[],
    soundManager?: WorldAudioPort,
    player?: Player
): void {
    const HP = 7;

    for (const npc of npcs) {
        const px = Math.round(npc.worldX - offset);
        if (px < -240 || px > screenWidth + 240) continue;

        const groundY = getPixelHeightAt(npc.worldX);
        const signedDx = px - playerScreenX;
        const absDist = Math.abs(signedDx);
        const isEventNpc = npc.needType !== 'NONE';

        if (isEventNpc && absDist < 210 && !npc.greetedSoundPlayed) {
            npc.greetedSoundPlayed = true;
            soundManager?.playHikerGreeting(Math.max(-0.8, Math.min(0.8, signedDx / 250)));
        }

        const isCelebrating = Boolean(npc.celebratingFinish);
        const jumpPhase = Math.floor(Date.now() / 190 + npc.id) % 2;
        const legOffsetPx = (npc.isResting || isCelebrating) ? 0 : Math.round(Math.sin(npc.stepPhase) * 6);
        const bob = isCelebrating
            ? (jumpPhase * 6)
            : ((!npc.isResting && Math.abs(Math.sin(npc.stepPhase)) > 0.65) ? 3 : 0);
        const py = groundY - bob;

        if (npc.isResting && !isCelebrating) {
            ctx.fillStyle = '#4a3525';
            ctx.fillRect(px - HP * 2, groundY - HP * 2, HP * 4, HP * 2);
        }

        ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
        ctx.fillRect(px - HP * 2, groundY, HP * 5, HP);

        ctx.fillStyle = '#1e2923';
        ctx.fillRect(px - legOffsetPx, py - HP * 3, HP, HP * 2);
        ctx.fillStyle = '#3d271d';
        ctx.fillRect(px - legOffsetPx, py - HP, HP * 2, HP);

        ctx.fillStyle = npc.packCol;
        ctx.fillRect(px - HP * 3, py - HP * 8, HP * 2, HP * 5);
        ctx.fillStyle = npc.jacketCol;
        ctx.fillRect(px - HP, py - HP * 8, HP * 3, HP * 5);

        ctx.fillStyle = '#293830';
        ctx.fillRect(px + legOffsetPx, py - HP * 3, HP, HP * 2);
        ctx.fillStyle = '#5c3d28';
        ctx.fillRect(px + legOffsetPx, py - HP, HP * 2, HP);

        ctx.fillStyle = npc.skinCol;
        ctx.fillRect(px - HP, py - HP * 10, HP * 2, HP * 2);

        ctx.fillStyle = npc.hatCol;
        if (npc.hairStyle === 'PONYTAIL') {
            ctx.fillRect(px - HP, py - HP * 11, HP * 2, HP);
            ctx.fillRect(px - HP * 2, py - HP * 10, HP, HP * 2);
        } else if (npc.hairStyle === 'BUN') {
            ctx.fillRect(px - HP, py - HP * 11, HP * 2, HP);
            ctx.fillRect(px - HP * 2, py - HP * 12, HP * 2, HP * 2);
        } else if (npc.hairStyle === 'BRAIDS') {
            ctx.fillRect(px - HP, py - HP * 11, HP * 2, HP);
            ctx.fillRect(px - HP * 2, py - HP * 10, HP, HP * 3);
        } else if (npc.hairStyle === 'HIJAB') {
            ctx.fillRect(px - HP * 2, py - HP * 11, HP * 3, HP);
            ctx.fillRect(px - HP * 2, py - HP * 10, HP, HP * 3);
        } else {
            ctx.fillRect(px - HP, py - HP * 11, HP * 3, HP);
        }

        if (isCelebrating || (isEventNpc && !npc.interacted && Math.floor(Date.now() / 250) % 2 === 0)) {
            ctx.fillStyle = npc.jacketCol;
            const armOffset = isCelebrating ? jumpPhase : 0;
            ctx.fillRect(px - HP * 2, py - HP * (9 + armOffset), HP, HP * 3);
            ctx.fillRect(px + HP, py - HP * (10 + armOffset), HP, HP * 3);
        } else {
            const poleX = px + HP * 2 - Math.round(legOffsetPx * 0.5);
            ctx.fillStyle = '#b0bec5';
            ctx.fillRect(poleX, py - HP * 7, 3, HP * 7);
        }

        if (nightFactor > 0.2) {
            ctx.fillStyle = '#fff3b0';
            ctx.fillRect(px + HP, py - HP * 10, HP, HP);
            const grad = ctx.createLinearGradient(px + HP, py - HP * 9, px + HP * 18, py);
            grad.addColorStop(0, `rgba(255, 240, 170, ${0.28 * nightFactor})`);
            grad.addColorStop(1, 'rgba(255, 240, 170, 0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.moveTo(px + HP * 2, py - HP * 10);
            ctx.lineTo(px + HP * 18, py - HP * 13);
            ctx.lineTo(px + HP * 18, py + HP * 2);
            ctx.closePath();
            ctx.fill();
        }

        if (!isEventNpc) {
            if (isCelebrating && absDist < 220) {
                floatingTexts.push({
                    x: px,
                    y: groundY - HP * 14,
                    text: tr('🎉 Im Ziel!', '🎉 Finished!'),
                    color: '#ffd166'
                });
            } else if (npc.shortMutter && absDist < 90) {
                floatingTexts.push({
                    x: px,
                    y: groundY - HP * 14,
                    text: npc.shortMutter,
                    color: '#ffffff'
                });
            }
            continue;
        }

        if (absDist >= 220 && !npc.interacted) {
            const bounce = Math.floor(Math.sin(Date.now() / 180) * 3);
            floatingTexts.push({
                x: px,
                y: groundY - HP * 14 + bounce,
                text: `❗ ${npc.shortCallout}`,
                color: '#ffd166'
            });
        } else if (absDist < 220) {
            queueNpcCard(npc, px, groundY - HP * 14, absDist, waypointShortText, pendingCards, player);
        }
    }
}

function queueNpcCard(
    npc: HikerNPC,
    px: number,
    anchorY: number,
    absDist: number,
    wpShort: string,
    pendingCards: ForegroundCardData[],
    player?: Player
): void {
    const iconType: ForegroundCardData['iconType'] =
        npc.needType === 'NEED_PLASTER' ? 'PLASTER' :
            npc.needType === 'NEED_SNACK' ? 'SNACK' :
                npc.needType === 'NEED_DIRECTIONS' ? 'DIRECTIONS' : 'WATER';

    if (npc.interacted) {
        pendingCards.push({
            anchorX: px,
            anchorY,
            distToPlayer: absDist,
            iconType,
            borderCol: '#8cb369',
            line1Text: tr('✓ DANKE FÜR DEINE HILFE!', '✓ THANKS FOR YOUR HELP!'),
            line1Col: '#a3d977',
            line2Text: npc.thankYouText,
            line2Col: '#ffffff'
        });
        return;
    }

    let line1Text = '';
    let line1Col = '#ffffff';
    let line2Text = '';
    let line2Col = '#a3d977';
    let borderCol = '#ffd166';

    if (player) {
        if (npc.needType === 'NEED_PLASTER') {
            const c = player.plasterCharges;
            line1Text = c > 0 ? tr('[LEERTASTE] 1X PFLASTER GEBEN', '[SPACE] GIVE 1X PLASTER') : tr('KEIN PFLASTER ÜBRIG (0/2)', 'NO PLASTER LEFT (0/2)');
            line1Col = c > 0 ? '#ffffff' : '#ff6b5b';
            borderCol = c === 1 ? '#ff6b5b' : (c > 1 ? '#ffd166' : '#6b4c30');
            line2Text = c <= 0
                ? tr(`Vorrat leer (${wpShort})`, `Out of stock (${wpShort})`)
                : (c === 1
                    ? tr(`⚠️ DEIN LETZTES! (${wpShort}) ➔ +4% MAX & FLOW`, `⚠️ YOUR LAST ONE! (${wpShort}) ➔ +4% MAX & FLOW`)
                    : tr(`Vorrat: ${c}➔${c - 1} (${wpShort}) ➔ +4% MAX & FLOW`, `Stock: ${c}➔${c - 1} (${wpShort}) ➔ +4% MAX & FLOW`));
            line2Col = c <= 1 ? '#ff6b5b' : '#a3d977';
        } else if (npc.needType === 'NEED_SNACK') {
            const c = player.snackCharges;
            line1Text = c > 0 ? tr('[LEERTASTE] 1X RIEGEL TEILEN', '[SPACE] SHARE 1X SNACK') : tr('KEIN RIEGEL ÜBRIG (0/3)', 'NO SNACK LEFT (0/3)');
            line1Col = c > 0 ? '#ffffff' : '#ff6b5b';
            borderCol = c === 1 ? '#ff6b5b' : (c > 1 ? '#ffd166' : '#6b4c30');
            line2Text = c <= 0
                ? tr(`Vorrat leer (${wpShort})`, `Out of stock (${wpShort})`)
                : (c === 1
                    ? tr(`⚠️ DEIN LETZTER! (${wpShort}) ➔ +4% MAX & FLOW`, `⚠️ YOUR LAST ONE! (${wpShort}) ➔ +4% MAX & FLOW`)
                    : tr(`Vorrat: ${c}➔${c - 1} (${wpShort}) ➔ +4% MAX & FLOW`, `Stock: ${c}➔${c - 1} (${wpShort}) ➔ +4% MAX & FLOW`));
            line2Col = c <= 1 ? '#ff6b5b' : '#a3d977';
        } else if (npc.needType === 'NEED_WATER') {
            const c = player.waterCharges;
            line1Text = c > 0 ? tr('[LEERTASTE] 1X WASSER TEILEN', '[SPACE] SHARE 1X WATER') : tr('FLASCHE SELBST LEER (0/3)', 'BOTTLE EMPTY (0/3)');
            line1Col = c > 0 ? '#ffffff' : '#ff6b5b';
            borderCol = c === 1 ? '#ff6b5b' : (c > 1 ? '#7cd1ff' : '#6b4c30');
            line2Text = c <= 0
                ? tr(`Vorrat leer (${wpShort})`, `Out of stock (${wpShort})`)
                : (c === 1
                    ? tr(`⚠️ LETZTER SCHLUCK! (${wpShort}) ➔ +3% MAX & +15 TP`, `⚠️ LAST SIP! (${wpShort}) ➔ +3% MAX & +15 TP`)
                    : tr(`Vorrat: ${c}➔${c - 1} (${wpShort}) ➔ +3% MAX & +15 TP`, `Stock: ${c}➔${c - 1} (${wpShort}) ➔ +3% MAX & +15 TP`));
            line2Col = c <= 1 ? '#ff6b5b' : '#7cd1ff';
        } else if (npc.needType === 'NEED_DIRECTIONS') {
            line1Text = tr('[LEERTASTE] WEG WEISEN (GRATIS)', '[SPACE] GIVE DIRECTIONS (FREE)');
            line1Col = '#ffffff';
            borderCol = '#a3d977';
            line2Text = tr('Kurzer Tipp auf der Karte ➔ FLOW & +15 TP KARMA', 'Quick map pointer ➔ FLOW & +15 TP KARMA');
            line2Col = '#a3d977';
        }
    }

    pendingCards.push({
        anchorX: px,
        anchorY,
        distToPlayer: absDist,
        iconType,
        borderCol,
        line1Text,
        line1Col,
        line2Text,
        line2Col
    });
}

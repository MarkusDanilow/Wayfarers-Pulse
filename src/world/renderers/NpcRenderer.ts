import type { WorldAudioPort } from '../../audio/SoundManager';
import { getBondStarsString } from '../../domain/trailFamily';
import type { Player } from '../../entities/Player';
import { tr } from '../../i18n/i18n';
import { blendHex, shadeHex } from '../../rendering/PixelArtPrimitives';
import type { FloatingTextItem, ForegroundCardData, HikerNPC } from '../types';
import type { GroundHeightLookup } from './LandmarkRenderer';

/**
 * Renders fellow trail hikers at crisp P = 3 16-bit fidelity (slightly cooler/compact
 * than the player so your own character always reads unmistakably in the foreground)
 * and queues intuitive Give -> Get quest cards & compact speech callouts.
 */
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
    const P = 3;
    const outline = '#121816';

    for (const npc of npcs) {
        const px = Math.round(npc.worldX) - offset;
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
        const stride = Math.sin(npc.stepPhase);
        const legSwing = (npc.isResting || isCelebrating) ? 0 : Math.round(stride * 2.6);
        const bob = isCelebrating
            ? (jumpPhase * 6)
            : ((!npc.isResting && Math.abs(stride) > 0.62) ? P : 0);
        const py = groundY - bob;

        // Named Trail-Familie companions keep their vibrant signature jacket colors; generic hikers stay cooler
        const isCompanion = Boolean(npc.companionId);
        const jacket = isCompanion ? npc.jacketCol : blendHex(npc.jacketCol, '#32423c', 0.16);
        const jacketDark = shadeHex(jacket, -0.18);
        const pack = isCompanion ? npc.packCol : blendHex(npc.packCol, '#25302c', 0.15);

        // Warm golden ground ring under Trail-Familie companions so you recognize familiar faces from afar!
        if (isCompanion) {
            ctx.fillStyle = npc.companionBadgeCol || '#ffd166';
            ctx.fillRect(px - 6 * P, groundY, 12 * P, P);
        }

        // Resting log behind sitting hiker
        if (npc.isResting && !isCelebrating) {
            ctx.fillStyle = '#241812';
            ctx.fillRect(px - 6 * P, groundY - 5 * P, 12 * P, 5 * P);
            ctx.fillStyle = '#5c402c';
            ctx.fillRect(px - 5 * P, groundY - 4 * P, 10 * P, 3 * P);
            ctx.fillStyle = '#75533a';
            ctx.fillRect(px - 5 * P, groundY - 4 * P, 10 * P, P);
        }

        // Contact shadow
        ctx.fillStyle = 'rgba(5, 8, 7, 0.42)';
        ctx.fillRect(px - 5 * P, groundY - P, 11 * P, 2 * P);

        // Back leg
        ctx.fillStyle = outline;
        ctx.fillRect(px - legSwing * P - P, py - 7 * P, 3 * P, 7 * P);
        ctx.fillStyle = '#222d28';
        ctx.fillRect(px - legSwing * P, py - 6 * P, 2 * P, 4 * P);
        ctx.fillStyle = '#3d281e';
        ctx.fillRect(px - legSwing * P, py - 2 * P, 3 * P, 2 * P);

        // Backpack
        ctx.fillStyle = outline;
        ctx.fillRect(px - 7 * P, py - 15 * P, 5 * P, 9 * P);
        ctx.fillStyle = pack;
        ctx.fillRect(px - 6 * P, py - 14 * P, 3 * P, 7 * P);

        // Torso
        ctx.fillStyle = outline;
        ctx.fillRect(px - 3 * P, py - 15 * P, 7 * P, 9 * P);
        ctx.fillStyle = jacket;
        ctx.fillRect(px - 2 * P, py - 14 * P, 5 * P, 7 * P);
        ctx.fillStyle = jacketDark;
        ctx.fillRect(px - 2 * P, py - 9 * P, 5 * P, 2 * P);

        // Front leg
        ctx.fillStyle = outline;
        ctx.fillRect(px + legSwing * P - P, py - 7 * P, 3 * P, 7 * P);
        ctx.fillStyle = '#2d3d35';
        ctx.fillRect(px + legSwing * P, py - 6 * P, 2 * P, 4 * P);
        ctx.fillStyle = '#573a27';
        ctx.fillRect(px + legSwing * P, py - 2 * P, 3 * P, 2 * P);

        // Head
        ctx.fillStyle = outline;
        ctx.fillRect(px - 2 * P, py - 20 * P, 6 * P, 6 * P);
        ctx.fillStyle = npc.skinCol;
        ctx.fillRect(px - P, py - 19 * P, 4 * P, 4 * P);
        ctx.fillStyle = '#141210';
        ctx.fillRect(px + 2 * P, py - 18 * P, P, P);

        // Hair / headgear
        ctx.fillStyle = outline;
        ctx.fillRect(px - 2 * P, py - 22 * P, 6 * P, 3 * P);
        ctx.fillStyle = npc.hatCol;
        ctx.fillRect(px - P, py - 21 * P, 4 * P, 2 * P);
        if (npc.hairStyle === 'PONYTAIL' || npc.hairStyle === 'BRAIDS') {
            ctx.fillRect(px - 3 * P, py - 19 * P, 2 * P, 4 * P);
        } else if (npc.hairStyle === 'BUN') {
            ctx.fillRect(px - 3 * P, py - 23 * P, 3 * P, 3 * P);
        } else if (npc.hairStyle === 'CAP') {
            ctx.fillRect(px + 2 * P, py - 20 * P, 3 * P, P);
        } else if (npc.hairStyle === 'BEANIE') {
            ctx.fillStyle = '#f2f5f7';
            ctx.fillRect(px, py - 23 * P, 2 * P, P);
        }

        // Arms (waving for help, celebrating finish, or holding trekking pole)
        if (isCelebrating || (isEventNpc && !npc.interacted && Math.floor(Date.now() / 260) % 2 === 0)) {
            const lift = isCelebrating ? jumpPhase * 2 : 0;
            ctx.fillStyle = outline;
            ctx.fillRect(px - 4 * P, py - (18 + lift) * P, 3 * P, 5 * P);
            ctx.fillRect(px + 3 * P, py - (19 + lift) * P, 3 * P, 5 * P);
            ctx.fillStyle = jacket;
            ctx.fillRect(px - 3 * P, py - (17 + lift) * P, P, 4 * P);
            ctx.fillRect(px + 4 * P, py - (18 + lift) * P, P, 4 * P);
        } else {
            const poleX = px + 3 * P - Math.round(legSwing * 0.5) * P;
            ctx.fillStyle = '#a8b8c2';
            ctx.fillRect(poleX, py - 11 * P, 2, 11 * P);
        }

        // Headlamp at night
        if (nightFactor > 0.2) {
            ctx.fillStyle = '#fff3b0';
            ctx.fillRect(px + 2 * P, py - 20 * P, P, P);
            const grad = ctx.createLinearGradient(px + 3 * P, py - 19 * P, px + 140, py - 4);
            grad.addColorStop(0, `rgba(255, 240, 170, ${(0.24 * nightFactor).toFixed(3)})`);
            grad.addColorStop(1, 'rgba(255, 240, 170, 0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.moveTo(px + 3 * P, py - 20 * P);
            ctx.lineTo(px + 140, py - 32);
            ctx.lineTo(px + 140, py + 12);
            ctx.closePath();
            ctx.fill();
        }

        // Compact world callouts & intuitive quest cards
        if (!isEventNpc) {
            if (isCelebrating && absDist < 220) {
                floatingTexts.push({
                    x: px,
                    y: groundY - 26 * P,
                    text: tr('🎉 Im Ziel!', '🎉 Finished!'),
                    color: '#ffd166'
                });
            } else if (npc.shortMutter && absDist < 90) {
                floatingTexts.push({
                    x: px,
                    y: groundY - 26 * P,
                    text: npc.shortMutter,
                    color: '#e6f0ec'
                });
            }
            continue;
        }

        if (absDist >= 210 && !npc.interacted) {
            const bounce = Math.floor(Math.sin(Date.now() / 190) * 3);
            const shortAsk = npc.needType === 'COMPANION_GREET'
                ? `${npc.companionIcon ?? '🤝'} ${npc.companionName ?? 'Buddy'} ${getBondStarsString(npc.companionBondTier ?? 0)}`
                : (npc.needType === 'NEED_PLASTER' ? tr('🩹 Pflaster?', '🩹 Plaster?') :
                    npc.needType === 'NEED_SNACK' ? tr('🍫 Riegel?', '🍫 Snack?') :
                        npc.needType === 'NEED_WATER' ? tr('💧 Wasser?', '💧 Water?') :
                            tr('🗺️ Weg?', '🗺️ Lost?'));
            floatingTexts.push({
                x: px,
                y: groundY - 27 * P + bounce,
                text: shortAsk,
                color: npc.needType === 'COMPANION_GREET' ? (npc.companionBadgeCol ?? '#ffd166') : '#ffd166'
            });
        } else if (npc.interacted && npc.walkingWithPlayerMeters && npc.walkingWithPlayerMeters > 0) {
            // Friendly floating banter while hiking side-by-side with your Trail-Familie buddy!
            const walkQuote = npc.companionWalkLine || tr('Gemeinsam im Flow!', 'Hiking together!');
            floatingTexts.push({
                x: px,
                y: groundY - 27 * P,
                text: `${npc.companionIcon ?? '🤝'} ${npc.companionName}: "${walkQuote}"`,
                color: npc.companionBadgeCol ?? '#ffd166'
            });
        } else if (absDist < 210) {
            queueNpcQuestCard(npc, px, groundY - 26 * P, absDist, waypointShortText, pendingCards, player);
        }
    }
}

function queueNpcQuestCard(
    npc: HikerNPC,
    px: number,
    anchorY: number,
    absDist: number,
    wpShort: string,
    pendingCards: ForegroundCardData[],
    player?: Player
): void {
    const iconType: ForegroundCardData['iconType'] =
        npc.needType === 'COMPANION_GREET' ? 'COMPANION' :
            npc.needType === 'NEED_PLASTER' ? 'PLASTER' :
                npc.needType === 'NEED_SNACK' ? 'SNACK' :
                    npc.needType === 'NEED_DIRECTIONS' ? 'DIRECTIONS' : 'WATER';

    if (npc.needType === 'COMPANION_GREET' && !npc.interacted) {
        const tier = npc.companionBondTier ?? 0;
        const stars = getBondStarsString(tier);
        const badgeCol = npc.companionBadgeCol ?? '#ffd166';
        pendingCards.push({
            anchorX: px,
            anchorY,
            distToPlayer: absDist,
            iconType: 'COMPANION',
            borderCol: badgeCol,
            line1Text: `[SPACE] ${npc.companionIcon ?? '🤝'} ${(npc.companionName ?? 'BUDDY').toUpperCase()} ${stars} ${tr('GRÜSSEN', 'GREET')}`,
            line1Col: '#ffffff',
            line2Text: npc.thankYouText,
            line2Col: badgeCol,
            actionable: true
        });
        return;
    }

    if (npc.interacted) {
        pendingCards.push({
            anchorX: px,
            anchorY,
            distToPlayer: absDist,
            iconType,
            borderCol: npc.companionBadgeCol ?? '#8cb369',
            line1Text: npc.companionId
                ? `${npc.companionIcon ?? '🤝'} ${npc.companionName?.toUpperCase()} · ${tr('TRAIL-FAMILIE!', 'TRAIL FAMILY!')}`
                : tr('✓ GEHOLFEN! DANKE!', '✓ HELPED! THANKS!'),
            line1Col: '#a3d977',
            line2Text: npc.thankYouText,
            line2Col: '#ffffff',
            actionable: false
        });
        return;
    }

    let line1Text = '';
    let line1Col = '#ffffff';
    let line2Text = '';
    let line2Col = '#a3d977';
    let borderCol = '#ffd166';
    let actionable = true;

    if (player) {
        if (npc.needType === 'NEED_PLASTER') {
            const c = player.plasterCharges;
            actionable = c > 0;
            line1Text = c > 0
                ? tr('[SPACE] PFLASTER TEILEN', '[SPACE] SHARE PLASTER')
                : tr('KEIN PFLASTER ÜBRIG', 'NO PLASTER LEFT');
            line1Col = c > 0 ? '#ffffff' : '#ff6b5b';
            borderCol = c === 1 ? '#ff9f43' : (c > 1 ? '#ffd166' : '#6b4c30');
            line2Text = c <= 0
                ? tr(`Leer · ${wpShort}`, `Empty · ${wpShort}`)
                : (c === 1
                    ? tr('Gib: Letztes 🩹 ➔ +4% MAX · FLOW · +15 TP', 'Give: Last 🩹 ➔ +4% MAX · FLOW · +15 TP')
                    : tr(`Gib: 1 🩹 (${c} da) ➔ +4% MAX · FLOW · +15 TP`, `Give: 1 🩹 (${c} left) ➔ +4% MAX · FLOW · +15 TP`));
            line2Col = c <= 1 ? '#ffd166' : '#a3d977';
        } else if (npc.needType === 'NEED_SNACK') {
            const c = player.snackCharges;
            actionable = c > 0;
            line1Text = c > 0
                ? tr('[SPACE] RIEGEL TEILEN', '[SPACE] SHARE SNACK')
                : tr('KEIN RIEGEL ÜBRIG', 'NO SNACK LEFT');
            line1Col = c > 0 ? '#ffffff' : '#ff6b5b';
            borderCol = c === 1 ? '#ff9f43' : (c > 1 ? '#ffd166' : '#6b4c30');
            line2Text = c <= 0
                ? tr(`Leer · ${wpShort}`, `Empty · ${wpShort}`)
                : (c === 1
                    ? tr('Gib: Letzter 🍫 ➔ +4% MAX · FLOW · +15 TP', 'Give: Last 🍫 ➔ +4% MAX · FLOW · +15 TP')
                    : tr(`Gib: 1 🍫 (${c} da) ➔ +4% MAX · FLOW · +15 TP`, `Give: 1 🍫 (${c} left) ➔ +4% MAX · FLOW · +15 TP`));
            line2Col = c <= 1 ? '#ffd166' : '#a3d977';
        } else if (npc.needType === 'NEED_WATER') {
            const c = player.waterCharges;
            actionable = c > 0;
            line1Text = c > 0
                ? tr('[SPACE] WASSER TEILEN', '[SPACE] SHARE WATER')
                : tr('FLASCHE LEER', 'BOTTLE EMPTY');
            line1Col = c > 0 ? '#ffffff' : '#ff6b5b';
            borderCol = c === 1 ? '#ff9f43' : (c > 1 ? '#7cd1ff' : '#6b4c30');
            line2Text = c <= 0
                ? tr(`Leer · ${wpShort}`, `Empty · ${wpShort}`)
                : (c === 1
                    ? tr('Gib: Letztes 💧 ➔ +3% MAX · FLOW · +15 TP', 'Give: Last 💧 ➔ +3% MAX · FLOW · +15 TP')
                    : tr(`Gib: 1 💧 (${c} da) ➔ +3% MAX · FLOW · +15 TP`, `Give: 1 💧 (${c} left) ➔ +3% MAX · FLOW · +15 TP`));
            line2Col = c <= 1 ? '#ffd166' : '#7cd1ff';
        } else if (npc.needType === 'NEED_DIRECTIONS') {
            actionable = true;
            line1Text = tr('[SPACE] WEG ZEIGEN (GRATIS)', '[SPACE] SHOW WAY (FREE)');
            line1Col = '#ffffff';
            borderCol = '#a3d977';
            line2Text = tr('Kostet nichts ➔ 700M FLOW · +15 TP', 'Free help ➔ 700M FLOW · +15 TP');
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
        line2Col,
        actionable
    });
}

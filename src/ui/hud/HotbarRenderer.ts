import type { TrailTrackInfo } from '../../audio/TrailMusicEngine';
import type { NavStatus } from '../../domain/types';
import type { Player } from '../../entities/Player';
import { tr } from '../../i18n/i18n';
import type { HudPrimitives } from './HudPrimitives';

export interface HotbarRenderState {
    readonly player: Player;
    readonly navStatus: NavStatus;
    readonly isWet: boolean;
    readonly incomingWet: boolean;
    readonly isClear: boolean;
    readonly trailMusicOn: boolean;
    readonly trailTrack?: TrailTrackInfo;
    /** Optional tutorial spotlight key (e.g. '1', '2', '3', 'H', 'F', 'M', 'N') pulsing brightly during Intro! */
    readonly tutorialHighlightKey?: string;
}

interface SlotSpec {
    readonly key: string;
    readonly kind: 'WATER' | 'SNACK' | 'JACKET' | 'PLASTER' | 'PHONE' | 'CAMERA' | 'MUSIC' | 'NEXT_SONG';
    readonly countText: string;
    readonly countColor: string;
    readonly dimmed: boolean;
    readonly active: boolean;
    readonly urgent: boolean;
}

/**
 * Handcrafted Stardew-Valley-inspired warm oak & parchment inventory hotbar along the bottom edge:
 * 8 crisp square item slots ([1]–[4] Supplies + [H] Phone, [F] Camera, [M] Headphones, [N] Next Song)
 * with custom 16-bit pixel item art, corner key numbers, stack counters, and urgent/active highlights.
 */
export function drawStardewHotbar(
    ctx: CanvasRenderingContext2D,
    ui: HudPrimitives,
    width: number,
    height: number,
    state: HotbarRenderState
): void {
    const { player, navStatus, isWet, incomingWet, isClear, trailMusicOn, trailTrack, tutorialHighlightKey } = state;

    const needJacket = player.hasPackedRainJacket && (
        ((isWet || incomingWet) && !player.isWearingRainJacket) ||
        (isClear && !incomingWet && player.isWearingRainJacket)
    );
    const phoneUrgent = navStatus.activeJunction || navStatus.offTrackMeters > 0;

    const slots: SlotSpec[] = [
        {
            key: '1',
            kind: 'WATER',
            countText: `${player.waterCharges}`,
            countColor: player.waterCharges > 0 ? '#ffffff' : '#ff8a80',
            dimmed: player.waterCharges <= 0,
            active: false,
            urgent: (player.stamina < 48 && player.waterCharges > 0) || tutorialHighlightKey === '1'
        },
        {
            key: '2',
            kind: 'SNACK',
            countText: `${player.snackCharges}`,
            countColor: player.snackCharges > 0 ? '#ffffff' : '#ff8a80',
            dimmed: player.snackCharges <= 0,
            active: false,
            urgent: ((player.mentalSlumpMeters > 0 || player.stamina < 40) && player.snackCharges > 0) || tutorialHighlightKey === '2'
        },
        {
            key: '3',
            kind: 'JACKET',
            countText: !player.hasPackedRainJacket ? '--' : (player.isWearingRainJacket ? tr('AN', 'ON') : tr('AUS', 'OFF')),
            countColor: player.isWearingRainJacket ? '#241608' : '#7a5a3a',
            dimmed: !player.hasPackedRainJacket,
            active: player.isWearingRainJacket,
            urgent: needJacket || tutorialHighlightKey === '3'
        },
        {
            key: '4',
            kind: 'PLASTER',
            countText: `${player.plasterCharges}`,
            countColor: player.plasterCharges > 0 ? '#ffffff' : '#ff8a80',
            dimmed: player.plasterCharges <= 0,
            active: player.blisterImmunityMeters > 0,
            urgent: (player.hasBlister && player.plasterCharges > 0) || tutorialHighlightKey === '4'
        },
        {
            key: 'H',
            kind: 'PHONE',
            countText: `${navStatus.battery}%`,
            countColor: navStatus.battery <= 15 ? '#ff6b5b' : '#ffffff',
            dimmed: navStatus.battery <= 2,
            active: phoneUrgent,
            urgent: phoneUrgent || tutorialHighlightKey === 'H'
        },
        {
            key: 'F',
            kind: 'CAMERA',
            countText: `${player.capturedPhotos.length}/${player.maxPhotosPerStage}`,
            countColor: '#ffffff',
            dimmed: player.capturedPhotos.length >= player.maxPhotosPerStage,
            active: player.photoFlashTimer > 0,
            urgent: tutorialHighlightKey === 'F'
        },
        {
            key: 'M',
            kind: 'MUSIC',
            countText: trailMusicOn && trailTrack ? `${trailTrack.index + 1}/${trailTrack.total}` : tr('AUS', 'OFF'),
            countColor: trailMusicOn ? '#241608' : '#7a5a3a',
            dimmed: false,
            active: trailMusicOn,
            urgent: tutorialHighlightKey === 'M'
        },
        {
            key: 'N',
            kind: 'NEXT_SONG',
            countText: '>>',
            countColor: trailMusicOn ? '#ffffff' : '#8a6b48',
            dimmed: !trailMusicOn,
            active: false,
            urgent: tutorialHighlightKey === 'N'
        }
    ];

    const slotSize = 54;
    const slotGap = 4;
    const groupGap = 12; // subtle visual wood divider between Supplies [1-4] and Gear Tools [H/F/M/N]
    const padX = 10;
    const padY = 8;

    const totalSlotsW = slots.length * slotSize + (slots.length - 1) * slotGap + groupGap;
    const frameW = totalSlotsW + padX * 2;
    const frameH = slotSize + padY * 2;
    const frameX = Math.floor((width - frameW) / 2);
    const frameY = height - frameH - 12;

    const pulse = Math.floor(Date.now() / 280) % 2 === 0;

    // Tiny subtle now-playing ribbon directly perched above the music slots when headphones are ON
    if (trailMusicOn && trailTrack) {
        const tagText = `${trailTrack.index + 1}/${trailTrack.total} ${trailTrack.shortTitle} (${trailTrack.moodLabel})`;
        const tagW = Math.max(196, tagText.length * 10 + 20);
        const tagH = 20;
        const tagX = frameX + frameW - tagW - 6;
        const tagY = frameY - tagH - 3;
        ctx.fillStyle = 'rgba(26, 17, 9, 0.88)';
        ctx.fillRect(tagX - 2, tagY - 2, tagW + 4, tagH + 4);
        ctx.fillStyle = '#5c381c';
        ctx.fillRect(tagX, tagY, tagW, tagH);
        ctx.fillStyle = '#e8b959';
        ctx.fillRect(tagX, tagY, tagW, 2);
        ui.drawPixelText(ctx, tagText, tagX + Math.floor(tagW / 2), tagY + 6, 1, '#fff3cc', 'center');
    }

    // 1. Handcrafted Stardew-style warm oak outer wooden frame with beveled edges & brass corner rivets
    ctx.fillStyle = 'rgba(10, 6, 3, 0.72)';
    ctx.fillRect(frameX - 3, frameY - 1, frameW + 6, frameH + 6); // soft grounded drop shadow
    ctx.fillStyle = '#3b210e'; // dark outer wood outline
    ctx.fillRect(frameX - 2, frameY - 2, frameW + 4, frameH + 4);
    ctx.fillStyle = '#9c5f2b'; // rich warm oak wood body
    ctx.fillRect(frameX, frameY, frameW, frameH);
    // Warm top wood bevel highlight & deep bottom shadow edge
    ctx.fillStyle = '#cf8c4a';
    ctx.fillRect(frameX, frameY, frameW, 3);
    ctx.fillRect(frameX, frameY, 3, frameH);
    ctx.fillStyle = '#6b3c18';
    ctx.fillRect(frameX, frameY + frameH - 3, frameW, 3);
    ctx.fillRect(frameX + frameW - 3, frameY, 3, frameH);

    // Subtle brass corner pegs
    const pegs: Array<[number, number]> = [
        [frameX + 3, frameY + 3],
        [frameX + frameW - 6, frameY + 3],
        [frameX + 3, frameY + frameH - 6],
        [frameX + frameW - 6, frameY + frameH - 6]
    ];
    for (const [px, py] of pegs) {
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(px, py, 3, 3);
    }

    // 2. Render all 8 tactile parchment item tiles
    let cursorX = frameX + padX;
    const slotY = frameY + padY;

    slots.forEach((slot, idx) => {
        if (idx === 4) {
            // Carved dark oak divider separating Consumables/Wearables from Outdoor Tools
            ctx.fillStyle = '#5c3314';
            ctx.fillRect(cursorX + 3, slotY + 4, 4, slotSize - 8);
            ctx.fillStyle = '#cf8c4a';
            ctx.fillRect(cursorX + 7, slotY + 4, 2, slotSize - 8);
            cursorX += groupGap;
        }

        const sx = cursorX;
        const sy = slotY;

        // Warm Stardew parchment slot background (brighter golden tint when active/equipped)
        const fillBg = slot.urgent && pulse
            ? '#ffe299'
            : (slot.active ? '#f6d887' : (slot.dimmed ? '#c2a67d' : '#ecd4a8'));
        ctx.fillStyle = '#4f2c12';
        ctx.fillRect(sx - 1, sy - 1, slotSize + 2, slotSize + 2);
        ctx.fillStyle = fillBg;
        ctx.fillRect(sx, sy, slotSize, slotSize);

        // Recessed inner slot bevel (classic Stardew Valley depth!)
        ctx.fillStyle = slot.active ? '#b87a24' : '#b89463';
        ctx.fillRect(sx, sy, slotSize, 3);
        ctx.fillRect(sx, sy, 3, slotSize);
        ctx.fillStyle = '#fff3d6';
        ctx.fillRect(sx + 3, sy + slotSize - 2, slotSize - 3, 2);
        ctx.fillRect(sx + slotSize - 2, sy + 3, 2, slotSize - 3);

        // Crisp urgent / active outer ring highlight
        if (slot.urgent) {
            ctx.strokeStyle = pulse ? '#d93829' : '#ffd166';
            ctx.lineWidth = 3;
            ctx.strokeRect(sx + 1.5, sy + 1.5, slotSize - 3, slotSize - 3);
        } else if (slot.active) {
            ctx.strokeStyle = '#c45d1a';
            ctx.lineWidth = 2;
            ctx.strokeRect(sx + 1, sy + 1, slotSize - 2, slotSize - 2);
        }

        // Custom 16-bit pixel item icon centered in the tile
        ctx.save();
        if (slot.dimmed) ctx.globalAlpha = 0.42;
        drawHotbarItemIcon(ctx, sx + 11, sy + 10, slot.kind, slot.active, player.hasBlister);
        ctx.restore();

        // Tiny crisp key shortcut badge in top-left corner (exact Stardew hotbar convention!)
        ui.drawPixelText(ctx, slot.key, sx + 5, sy + 4, 1, '#3b210e', 'left', true);

        // Crisp bottom-right stack count / status pill
        if (slot.countText) {
            const darkOnGold = slot.active && (slot.kind === 'JACKET' || slot.kind === 'MUSIC');
            if (!darkOnGold) {
                const pw = slot.countText.length * 6 + 6;
                ctx.fillStyle = 'rgba(38, 22, 10, 0.82)';
                ctx.fillRect(sx + slotSize - pw - 2, sy + slotSize - 13, pw, 11);
            }
            ui.drawPixelText(
                ctx,
                slot.countText,
                sx + slotSize - 4,
                sy + slotSize - 11,
                1,
                darkOnGold ? '#241608' : slot.countColor,
                'right',
                darkOnGold
            );
        }

        cursorX += slotSize + slotGap;
    });
}

function drawHotbarItemIcon(
    ctx: CanvasRenderingContext2D,
    ix: number,
    iy: number,
    kind: SlotSpec['kind'],
    active: boolean,
    hasBlister: boolean
): void {
    if (kind === 'WATER') {
        // Classic outdoor hiking canteen / water flask
        ctx.fillStyle = '#1b1410';
        ctx.fillRect(ix + 10, iy + 1, 12, 6);
        ctx.fillRect(ix + 6, iy + 6, 20, 24);
        ctx.fillStyle = '#a36b46';
        ctx.fillRect(ix + 12, iy + 2, 8, 4);
        ctx.fillStyle = '#2d84d6';
        ctx.fillRect(ix + 8, iy + 8, 16, 20);
        ctx.fillStyle = '#6ec6ff';
        ctx.fillRect(ix + 10, iy + 10, 10, 14);
        ctx.fillStyle = '#d4f3ff';
        ctx.fillRect(ix + 10, iy + 10, 4, 10);
    } else if (kind === 'SNACK') {
        // Wrapped trail oat energy bar
        ctx.fillStyle = '#1f130a';
        ctx.fillRect(ix + 4, iy + 7, 24, 18);
        ctx.fillStyle = '#c85a32';
        ctx.fillRect(ix + 6, iy + 9, 20, 14);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(ix + 10, iy + 9, 12, 14);
        ctx.fillStyle = '#8c4b1e';
        ctx.fillRect(ix + 13, iy + 12, 6, 8);
        ctx.fillStyle = '#fff3c4';
        ctx.fillRect(ix + 7, iy + 11, 2, 10);
    } else if (kind === 'JACKET') {
        // Outdoor yellow/slate rain shell jacket with hood & zipper
        const bodyCol = active ? '#f4b942' : '#4a6b7c';
        const lightCol = active ? '#ffe280' : '#729bb0';
        ctx.fillStyle = '#14191c';
        ctx.fillRect(ix + 8, iy + 2, 16, 7);
        ctx.fillRect(ix + 3, iy + 8, 26, 20);
        ctx.fillStyle = bodyCol;
        ctx.fillRect(ix + 10, iy + 4, 12, 5);
        ctx.fillRect(ix + 5, iy + 10, 22, 16);
        ctx.fillStyle = lightCol;
        ctx.fillRect(ix + 7, iy + 10, 6, 12);
        ctx.fillStyle = '#1e282e';
        ctx.fillRect(ix + 15, iy + 9, 2, 17); // zipper
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(ix + 15, iy + 12, 2, 2);
    } else if (kind === 'PLASTER') {
        // First-aid blister plaster bandage with crisp red cross
        ctx.fillStyle = '#1f1610';
        ctx.fillRect(ix + 3, iy + 6, 26, 20);
        ctx.fillStyle = '#f5eedc';
        ctx.fillRect(ix + 5, iy + 8, 22, 16);
        ctx.fillStyle = hasBlister ? '#ff3b30' : '#d94136';
        ctx.fillRect(ix + 14, iy + 10, 4, 12);
        ctx.fillRect(ix + 10, iy + 14, 12, 4);
    } else if (kind === 'PHONE') {
        // Rugged outdoor GPS smartphone showing green GPX route line!
        ctx.fillStyle = '#14191c';
        ctx.fillRect(ix + 7, iy + 2, 18, 28);
        ctx.fillStyle = active ? '#ffd166' : '#3a4a54';
        ctx.fillRect(ix + 8, iy + 3, 16, 26);
        ctx.fillStyle = '#1a2e22';
        ctx.fillRect(ix + 10, iy + 6, 12, 19);
        // Green winding GPX route on screen
        ctx.fillStyle = '#6ef27d';
        ctx.fillRect(ix + 12, iy + 20, 3, 4);
        ctx.fillRect(ix + 14, iy + 14, 3, 7);
        ctx.fillRect(ix + 16, iy + 8, 3, 7);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(ix + 16, iy + 8, 2, 2);
    } else if (kind === 'CAMERA') {
        // Retro pixel outdoor camera with lens glint
        ctx.fillStyle = '#14171a';
        ctx.fillRect(ix + 9, iy + 4, 10, 5);
        ctx.fillRect(ix + 3, iy + 8, 26, 19);
        ctx.fillStyle = '#475569';
        ctx.fillRect(ix + 5, iy + 10, 22, 15);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(ix + 5, iy + 10, 22, 4);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(ix + 11, iy + 12, 10, 10);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(ix + 13, iy + 14, 6, 6);
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(ix + 14, iy + 15, 2, 2);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(ix + 22, iy + 11, 3, 2); // flash
    } else if (kind === 'MUSIC') {
        // Cozy pixel over-ear headphones (golden when playing!)
        const bandCol = active ? '#e09f3e' : '#4a5568';
        const cupCol = active ? '#ffd166' : '#718096';
        ctx.fillStyle = '#14171a';
        ctx.fillRect(ix + 7, iy + 3, 18, 5);
        ctx.fillRect(ix + 5, iy + 7, 5, 10);
        ctx.fillRect(ix + 22, iy + 7, 5, 10);
        ctx.fillRect(ix + 4, iy + 14, 8, 12);
        ctx.fillRect(ix + 20, iy + 14, 8, 12);
        ctx.fillStyle = bandCol;
        ctx.fillRect(ix + 9, iy + 5, 14, 3);
        ctx.fillRect(ix + 7, iy + 8, 2, 8);
        ctx.fillRect(ix + 23, iy + 8, 2, 8);
        ctx.fillStyle = cupCol;
        ctx.fillRect(ix + 6, iy + 16, 4, 8);
        ctx.fillRect(ix + 22, iy + 16, 4, 8);
        if (active) {
            ctx.fillStyle = '#fff5cc';
            ctx.fillRect(ix + 14, iy + 13, 4, 3);
            ctx.fillRect(ix + 17, iy + 9, 2, 6);
        }
    } else {
        // Fast-forward / Next Track skip icon (>>|)
        const col = active ? '#ffd166' : '#2d4a5c';
        ctx.fillStyle = '#14191c';
        ctx.fillRect(ix + 5, iy + 9, 22, 14);
        ctx.fillStyle = col;
        // Triangle 1
        ctx.fillRect(ix + 7, iy + 11, 2, 10);
        ctx.fillRect(ix + 9, iy + 13, 2, 6);
        ctx.fillRect(ix + 11, iy + 15, 2, 2);
        // Triangle 2
        ctx.fillRect(ix + 14, iy + 11, 2, 10);
        ctx.fillRect(ix + 16, iy + 13, 2, 6);
        ctx.fillRect(ix + 18, iy + 15, 2, 2);
        // Bar
        ctx.fillRect(ix + 22, iy + 11, 3, 10);
    }
}

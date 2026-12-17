import {
    getSignatureLandmarkName,
    type SignatureLandmarkDef
} from '../../domain/signatureLandmarks';
import { tr } from '../../i18n/i18n';
import type { LightingPostFx } from '../../rendering/LightingPostFx';
import { drawPixelEllipse, fillOutlinedPixelRect } from '../../rendering/PixelArtPrimitives';
import type { FloatingTextItem, ForegroundCardData } from '../types';

const U = 3;

function drawGoldenStarSparkle(ctx: CanvasRenderingContext2D, cx: number, cy: number, phaseShift = 0): void {
    const phase = Math.floor(Date.now() / 180 + phaseShift) % 4;
    if (phase === 3) return;
    const arm = phase === 1 ? U * 2 : U;
    ctx.fillStyle = '#fff5b8';
    ctx.fillRect(cx - arm, cy, arm * 2 + U, U);
    ctx.fillRect(cx, cy - arm, U, arm * 2 + U);
}

/**
 * Renders all 20 unique hand-crafted 16-bit Signature Sightseeing Landmarks
 * irregularly distributed from Stage #1 all the way to the Stage #100 Crown of the 100th Peak!
 */
export function drawSignatureLandmark(
    ctx: CanvasRenderingContext2D,
    def: SignatureLandmarkDef,
    sx: number,
    y: number,
    absDist: number,
    visited: boolean,
    photographed: boolean,
    nightFactor: number,
    pendingCards: ForegroundCardData[],
    floatingTexts: FloatingTextItem[],
    lighting?: LightingPostFx
): void {
    const nowMs = Date.now();
    const isLit = nightFactor > 0.14;
    let cardAnchorOffsetY = 92 * U;

    // Grounded contact shadow beneath the monument
    ctx.fillStyle = 'rgba(5, 9, 7, 0.42)';
    ctx.fillRect(sx - 34 * U, y - U, 68 * U, 3 * U);

    switch (def.id) {
        case 'sig_viaduct': {
            // Monumental moss-covered 3-arch stone railway viaduct
            cardAnchorOffsetY = 60 * U;
            const totalW = 96 * U;
            const left = sx - 48 * U;
            const deckY = y - 50 * U;

            // Stone piers (4 tall columns)
            for (let p = 0; p < 4; p++) {
                const px = left + p * 29 * U;
                fillOutlinedPixelRect(ctx, px, deckY + 6 * U, 9 * U, 44 * U, '#737d85', '#1b2024', U);
                ctx.fillStyle = '#9aa4ad';
                ctx.fillRect(px + U, deckY + 6 * U, 3 * U, 44 * U);
                // Moss creepers clinging to stone piers
                ctx.fillStyle = '#3c6e41';
                ctx.fillRect(px + 2 * U, deckY + 12 * U + (p % 2) * 5 * U, 4 * U, 10 * U);
                ctx.fillRect(px + 5 * U, deckY + 26 * U, 3 * U, 12 * U);
            }
            // Three graceful stone arch vaults
            for (let a = 0; a < 3; a++) {
                const ax = left + 9 * U + a * 29 * U;
                ctx.fillStyle = '#5c666e';
                ctx.fillRect(ax, deckY + 6 * U, 20 * U, 9 * U);
                ctx.fillStyle = '#20262b';
                ctx.fillRect(ax + 2 * U, deckY + 11 * U, 16 * U, 4 * U);
                ctx.fillStyle = '#9aa4ad';
                ctx.fillRect(ax, deckY + 6 * U, 20 * U, 2 * U);
            }
            // Top stone bridge deck & battlements
            fillOutlinedPixelRect(ctx, left - 2 * U, deckY, totalW + 4 * U, 8 * U, '#8a949c', '#1b2024', U);
            ctx.fillStyle = '#bac4cc';
            ctx.fillRect(left, deckY + U, totalW, 2 * U);
            // Vintage iron railings & tiny hanging moss
            ctx.fillStyle = '#2d353b';
            for (let rx = left; rx < left + totalW; rx += 6 * U) {
                ctx.fillRect(rx, deckY - 4 * U, U, 4 * U);
            }
            ctx.fillRect(left, deckY - 4 * U, totalW, U);
            ctx.fillStyle = '#4e8a4e';
            ctx.fillRect(left + 14 * U, deckY + 6 * U, 8 * U, 3 * U);
            ctx.fillRect(left + 58 * U, deckY + 6 * U, 10 * U, 4 * U);
            break;
        }

        case 'sig_windmill': {
            // Classic timber meadow windmill with smoothly rotating 4-blade wooden sails
            cardAnchorOffsetY = 86 * U;
            // Stone base plinth
            fillOutlinedPixelRect(ctx, sx - 16 * U, y - 14 * U, 32 * U, 14 * U, '#7a828a', '#1b1d20', U);
            // Tapered wooden tower body
            fillOutlinedPixelRect(ctx, sx - 13 * U, y - 48 * U, 26 * U, 35 * U, '#9c663b', '#26170e', U);
            ctx.fillStyle = '#ba7f4e';
            ctx.fillRect(sx - 12 * U, y - 47 * U, 8 * U, 33 * U);
            // Wooden door & lit windows
            fillOutlinedPixelRect(ctx, sx - 4 * U, y - 12 * U, 8 * U, 12 * U, '#4d2f1c', '#1c1009', U);
            ctx.fillStyle = isLit ? '#ffd97d' : '#739eb0';
            ctx.fillRect(sx - 3 * U, y - 34 * U, 6 * U, 6 * U);
            // Conical roof cap
            fillOutlinedPixelRect(ctx, sx - 15 * U, y - 58 * U, 30 * U, 11 * U, '#a83c32', '#26110e', U);
            ctx.fillStyle = '#d15649';
            ctx.fillRect(sx - 11 * U, y - 64 * U, 22 * U, 7 * U);
            ctx.fillRect(sx - 6 * U, y - 69 * U, 12 * U, 5 * U);

            // Rotating 4-blade windmill sails!
            const hubX = sx;
            const hubY = y - 50 * U;
            const angle = nowMs / 1450;
            for (let b = 0; b < 4; b++) {
                const a = angle + (b * Math.PI) / 2;
                const cosA = Math.cos(a);
                const sinA = Math.sin(a);
                const perpX = -sinA;
                const perpY = cosA;
                for (let r = 2; r <= 26; r += 2) {
                    const bx = Math.round(hubX + cosA * r * U);
                    const by = Math.round(hubY + sinA * r * U);
                    ctx.fillStyle = '#291a10';
                    ctx.fillRect(bx - U, by - U, 2 * U, 2 * U);
                    if (r >= 6) {
                        const sx1 = Math.round(bx + perpX * 3 * U);
                        const sy1 = Math.round(by + perpY * 3 * U);
                        ctx.fillStyle = '#efe5cf';
                        ctx.fillRect(sx1 - U, sy1 - U, 3 * U, 3 * U);
                    }
                }
            }
            ctx.fillStyle = '#ffd166';
            ctx.fillRect(hubX - 2 * U, hubY - 2 * U, 4 * U, 4 * U);
            if (isLit && lighting) {
                lighting.queueLight(sx, y - 31 * U, 62, '255, 214, 128', nightFactor * 0.55);
            }
            break;
        }

        case 'sig_fairytale_castle': {
            // Neuschwanstein-inspired white stone fairytale palace with royal-blue spires
            cardAnchorOffsetY = 98 * U;
            // Rocky alpine terrace
            fillOutlinedPixelRect(ctx, sx - 36 * U, y - 12 * U, 72 * U, 12 * U, '#5b6670', '#181e24', U);
            // Main gleaming white palace wing
            fillOutlinedPixelRect(ctx, sx - 26 * U, y - 48 * U, 52 * U, 36 * U, '#e6ecee', '#263038', U);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(sx - 25 * U, y - 47 * U, 18 * U, 34 * U);
            // Royal blue pitched roof
            fillOutlinedPixelRect(ctx, sx - 28 * U, y - 58 * U, 56 * U, 11 * U, '#2c5b8c', '#132438', U);
            // Tall left & right slender palace spires
            const spires = [
                { dx: -28, h: 66, w: 12 },
                { dx: 18, h: 76, w: 14 },
                { dx: -4, h: 62, w: 10 }
            ];
            for (const sp of spires) {
                const tx = sx + sp.dx * U;
                fillOutlinedPixelRect(ctx, tx, y - sp.h * U, sp.w * U, (sp.h - 10) * U, '#dce4e8', '#222b33', U);
                // Conical royal blue spire cap
                for (let row = 0; row < 7; row++) {
                    const inset = Math.floor(row * 0.8);
                    const rw = Math.max(2, sp.w + 2 - inset * 2);
                    ctx.fillStyle = row % 2 === 0 ? '#2b5d94' : '#3d79ba';
                    ctx.fillRect(tx - U + inset * U, y - (sp.h + row * 3) * U, rw * U, 3 * U);
                }
                // Golden finial tip
                ctx.fillStyle = '#ffd166';
                ctx.fillRect(tx + Math.floor(sp.w / 2) * U, y - (sp.h + 23) * U, U, 4 * U);
            }
            // Arched palace windows (golden glow at dusk/night)
            ctx.fillStyle = isLit ? '#ffd97d' : '#2d4459';
            for (let wx = -18; wx <= 14; wx += 8) {
                ctx.fillRect(sx + wx * U, y - 40 * U, 4 * U, 7 * U);
                ctx.fillRect(sx + wx * U, y - 26 * U, 4 * U, 7 * U);
            }
            if (isLit && lighting) {
                lighting.queueLight(sx, y - 36 * U, 110, '255, 224, 145', nightFactor * 0.65);
            }
            break;
        }

        case 'sig_triumph_arch': {
            // Monumental sandstone Parisian Triumphal Arch with eternal flame!
            cardAnchorOffsetY = 74 * U;
            fillOutlinedPixelRect(ctx, sx - 28 * U, y - 58 * U, 56 * U, 58 * U, '#d4c3a3', '#292219', U);
            ctx.fillStyle = '#ebe0c7';
            ctx.fillRect(sx - 27 * U, y - 57 * U, 16 * U, 56 * U);
            // Ornate upper frieze & cornice
            fillOutlinedPixelRect(ctx, sx - 31 * U, y - 64 * U, 62 * U, 9 * U, '#e3d5b8', '#292219', U);
            ctx.fillStyle = '#a89674';
            ctx.fillRect(sx - 28 * U, y - 47 * U, 56 * U, 4 * U);
            // Deep central vault arch
            ctx.fillStyle = '#181c20';
            ctx.fillRect(sx - 11 * U, y - 34 * U, 22 * U, 34 * U);
            drawPixelEllipse(ctx, sx, y - 34 * U, 11, 8, U, '#181c20');
            // Carved side reliefs
            ctx.fillStyle = '#b8a582';
            ctx.fillRect(sx - 24 * U, y - 28 * U, 9 * U, 16 * U);
            ctx.fillRect(sx + 15 * U, y - 28 * U, 9 * U, 16 * U);
            // Eternal golden flame flickering inside arch base
            const flick = (Math.floor(nowMs / 140) % 2) * U;
            ctx.fillStyle = '#ff6b35';
            ctx.fillRect(sx - 2 * U, y - 6 * U - flick, 4 * U, 5 * U + flick);
            ctx.fillStyle = '#ffe066';
            ctx.fillRect(sx - U, y - 4 * U, 2 * U, 3 * U);
            if (lighting) {
                lighting.queueLight(sx, y - 6 * U, 60, '255, 195, 95', isLit ? 0.72 : 0.25);
            }
            break;
        }

        case 'sig_stone_circle': {
            // Mystical Stonehenge megalith ring with mossy capstones & glowing runes!
            cardAnchorOffsetY = 58 * U;
            const stones = [
                { dx: -32, h: 32 },
                { dx: -16, h: 42 },
                { dx: 4, h: 44 },
                { dx: 22, h: 34 }
            ];
            for (const st of stones) {
                fillOutlinedPixelRect(ctx, sx + st.dx * U, y - st.h * U, 10 * U, st.h * U, '#737b80', '#181d20', U);
                ctx.fillStyle = '#9aa3a8';
                ctx.fillRect(sx + (st.dx + 1) * U, y - (st.h - 1) * U, 3 * U, (st.h - 2) * U);
                // Moss patches
                ctx.fillStyle = '#477a42';
                ctx.fillRect(sx + (st.dx + 5) * U, y - (st.h - 6) * U, 4 * U, 7 * U);
            }
            // Iconic heavy horizontal lintel capstones
            fillOutlinedPixelRect(ctx, sx - 20 * U, y - 50 * U, 36 * U, 9 * U, '#858e94', '#181d20', U);
            fillOutlinedPixelRect(ctx, sx - 36 * U, y - 39 * U, 24 * U, 8 * U, '#788086', '#181d20', U);
            // Soft cyan/gold ancient carved rune pulsing in center pillar
            const runeGlow = 0.55 + Math.sin(nowMs / 450) * 0.4;
            ctx.save();
            ctx.globalAlpha = runeGlow;
            ctx.fillStyle = '#7cd1ff';
            ctx.fillRect(sx + 8 * U, y - 28 * U, 2 * U, 10 * U);
            ctx.fillRect(sx + 6 * U, y - 24 * U, 6 * U, 2 * U);
            ctx.restore();
            if (lighting) {
                lighting.queueLight(sx + 9 * U, y - 24 * U, 66, '124, 209, 255', isLit ? 0.65 : 0.25);
            }
            break;
        }

        case 'sig_leaning_tower': {
            // Famous Pisa-inspired tilted white marble tower with arched colonnades!
            cardAnchorOffsetY = 92 * U;
            for (let tier = 0; tier < 7; tier++) {
                const tiltX = Math.round(tier * 2.1) * U;
                const ty = y - (tier + 1) * 11 * U;
                const tw = tier === 6 ? 16 * U : 22 * U;
                const tx = sx - Math.floor(tw / 2) + tiltX;
                fillOutlinedPixelRect(ctx, tx, ty, tw, 11 * U, '#eceae2', '#2b2d30', U);
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(tx + U, ty + U, 6 * U, 9 * U);
                // Dark arched marble colonnade niches
                ctx.fillStyle = '#626970';
                for (let ax = tx + 3 * U; ax < tx + tw - 4 * U; ax += 4 * U) {
                    ctx.fillRect(ax, ty + 4 * U, 2 * U, 5 * U);
                }
                // Horizontal marble cornice ledge
                ctx.fillStyle = '#cfc9ba';
                ctx.fillRect(tx - U, ty, tw + 2 * U, 2 * U);
            }
            // Golden bell glinting in belfry top
            ctx.fillStyle = '#ffd166';
            ctx.fillRect(sx + 12 * U, y - 75 * U, 4 * U, 4 * U);
            break;
        }

        case 'sig_iron_tower': {
            // ICONIC EIFFEL-STYLE IRON LATTICE TOWER ("DER EISERNE TURM" - Exclusive to Tour #12!)
            cardAnchorOffsetY = 122 * U;
            const ironDark = '#29221d';
            const ironMid = '#5c4b3d';
            const ironLit = '#8c745c';

            // Sweeping curved outer lattice silhouette tapering smoothly upward
            for (let row = 0; row < 38; row++) {
                const t = row / 37;
                const halfW = Math.max(2, Math.round(28 * Math.pow(1 - t, 1.55)));
                const ry = y - (row + 1) * 3 * U;

                // Outer forged legs
                ctx.fillStyle = ironDark;
                ctx.fillRect(sx - halfW * U - U, ry, 5 * U, 3 * U);
                ctx.fillRect(sx + (halfW - 4) * U, ry, 5 * U, 3 * U);
                ctx.fillStyle = ironLit;
                ctx.fillRect(sx - halfW * U, ry, 2 * U, 3 * U);
                ctx.fillStyle = ironMid;
                ctx.fillRect(sx + (halfW - 3) * U, ry, 2 * U, 3 * U);

                // Intricate criss-cross X-truss ironwork inside tower
                if (row > 8) {
                    ctx.fillStyle = row % 2 === 0 ? ironMid : ironDark;
                    const innerSpan = Math.max(0, (halfW - 3) * 2);
                    if (innerSpan > 0) {
                        ctx.fillRect(sx - (halfW - 3) * U, ry + U, innerSpan * U, U);
                    }
                }
                if (row <= 8) {
                    // Iconic semi-circular grand base arch
                    const archY = y - 18 * U;
                    if (row === 5 || row === 6) {
                        ctx.fillStyle = ironMid;
                        ctx.fillRect(sx - (halfW - 4) * U, archY + (6 - row) * 2 * U, (halfW - 4) * 2 * U, 2 * U);
                    }
                }
            }

            // 1st Observation Deck (wide promenade)
            fillOutlinedPixelRect(ctx, sx - 21 * U, y - 34 * U, 42 * U, 5 * U, '#735e4c', ironDark, U);
            ctx.fillStyle = '#a88f74';
            ctx.fillRect(sx - 20 * U, y - 33 * U, 40 * U, U);

            // 2nd Observation Deck
            fillOutlinedPixelRect(ctx, sx - 13 * U, y - 68 * U, 26 * U, 5 * U, '#735e4c', ironDark, U);
            ctx.fillStyle = '#a88f74';
            ctx.fillRect(sx - 12 * U, y - 67 * U, 24 * U, U);

            // Top Summit Platform & Tall Radio Spire
            fillOutlinedPixelRect(ctx, sx - 5 * U, y - 112 * U, 10 * U, 6 * U, '#8c745c', ironDark, U);
            ctx.fillStyle = '#d4c3a3';
            ctx.fillRect(sx - U, y - 124 * U, 2 * U, 12 * U);

            // Glowing Parisian Golden Beacon & Shimmering Tower Lights at dusk/night!
            const twinkle = Math.floor(nowMs / 170) % 2 === 0;
            ctx.fillStyle = '#ffe580';
            ctx.fillRect(sx - U, y - 126 * U, 2 * U, 3 * U);
            if (isLit) {
                ctx.fillStyle = twinkle ? '#ffd166' : '#fff5cc';
                ctx.fillRect(sx - 14 * U, y - 32 * U, 2 * U, 2 * U);
                ctx.fillRect(sx + 12 * U, y - 32 * U, 2 * U, 2 * U);
                ctx.fillRect(sx - 6 * U, y - 66 * U, 2 * U, 2 * U);
                ctx.fillRect(sx + 4 * U, y - 66 * U, 2 * U, 2 * U);
                if (lighting) {
                    lighting.queueLight(sx, y - 120 * U, 120, '255, 224, 128', nightFactor * 0.85);
                    lighting.queueLight(sx, y - 50 * U, 110, '255, 198, 105', nightFactor * 0.55);
                }
            }
            break;
        }

        case 'sig_lighthouse': {
            // Iconic Red-and-White Striped Lighthouse with sweeping rotating light beam!
            cardAnchorOffsetY = 98 * U;
            // Rocky base & keeper cottage
            fillOutlinedPixelRect(ctx, sx - 26 * U, y - 18 * U, 22 * U, 18 * U, '#ebe6db', '#1d2226', U);
            fillOutlinedPixelRect(ctx, sx - 28 * U, y - 24 * U, 26 * U, 7 * U, '#c93b32', '#26100e', U);
            // Striped tapering lighthouse cylinder
            for (let band = 0; band < 8; band++) {
                const bw = Math.round(18 - band * 0.9) * U;
                const by = y - (band + 1) * 10 * U;
                const col = band % 2 === 0 ? '#f2f0e9' : '#d63e34';
                fillOutlinedPixelRect(ctx, sx - Math.floor(bw / 2), by, bw, 10 * U, col, '#1c1d20', U);
            }
            // Gallery deck & glass lantern room
            fillOutlinedPixelRect(ctx, sx - 10 * U, y - 84 * U, 20 * U, 4 * U, '#2a333b', '#101417', U);
            fillOutlinedPixelRect(ctx, sx - 6 * U, y - 94 * U, 12 * U, 10 * U, '#fff3a8', '#1c2429', U);
            fillOutlinedPixelRect(ctx, sx - 8 * U, y - 99 * U, 16 * U, 6 * U, '#c93b32', '#1c100e', U);

            // Sweeping translucent searchlight beam
            const beamDir = Math.sin(nowMs / 1200);
            const beamEnd = sx + Math.round(beamDir * 240);
            ctx.save();
            ctx.fillStyle = isLit ? 'rgba(255, 244, 168, 0.34)' : 'rgba(255, 244, 168, 0.14)';
            ctx.beginPath();
            ctx.moveTo(sx, y - 89 * U);
            ctx.lineTo(beamEnd, y - 118 * U);
            ctx.lineTo(beamEnd, y - 62 * U);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
            if (lighting) {
                lighting.queueLight(sx, y - 89 * U, 105, '255, 240, 155', isLit ? 0.8 : 0.28);
            }
            break;
        }

        case 'sig_crimson_torii': {
            // Majestic vermilion summit Torii gate flanked by warm glowing stone lanterns
            cardAnchorOffsetY = 74 * U;
            // Stone base pedestals
            fillOutlinedPixelRect(ctx, sx - 24 * U, y - 10 * U, 9 * U, 10 * U, '#2d3338', '#101214', U);
            fillOutlinedPixelRect(ctx, sx + 15 * U, y - 10 * U, 9 * U, 10 * U, '#2d3338', '#101214', U);
            // Vermilion pillars
            fillOutlinedPixelRect(ctx, sx - 22 * U, y - 56 * U, 6 * U, 46 * U, '#d93829', '#2b0d0a', U);
            fillOutlinedPixelRect(ctx, sx + 16 * U, y - 56 * U, 6 * U, 46 * U, '#d93829', '#2b0d0a', U);
            // Lower tie beam (Nuki)
            fillOutlinedPixelRect(ctx, sx - 30 * U, y - 48 * U, 60 * U, 5 * U, '#e04536', '#2b0d0a', U);
            // Upper curved lintel (Kasagi) + black cap
            fillOutlinedPixelRect(ctx, sx - 36 * U, y - 60 * U, 72 * U, 6 * U, '#d93829', '#2b0d0a', U);
            fillOutlinedPixelRect(ctx, sx - 39 * U, y - 64 * U, 78 * U, 4 * U, '#1e2429', '#0b0e10', U);
            // Center gold plaque
            fillOutlinedPixelRect(ctx, sx - 4 * U, y - 55 * U, 8 * U, 9 * U, '#1a2024', '#ffd166', U);
            // Flanking stone Toro lanterns with warm firelight
            for (const lx of [sx - 34 * U, sx + 30 * U]) {
                fillOutlinedPixelRect(ctx, lx, y - 22 * U, 6 * U, 22 * U, '#8a949c', '#1c2024', U);
                ctx.fillStyle = '#ffd166';
                ctx.fillRect(lx + U, y - 17 * U, 4 * U, 4 * U);
                if (lighting) lighting.queueLight(lx + 3 * U, y - 15 * U, 48, '255, 205, 112', isLit ? 0.68 : 0.25);
            }
            break;
        }

        case 'sig_glacier_observatory': {
            // High-alpine astronomical dome observatory on snowy pedestal
            cardAnchorOffsetY = 78 * U;
            fillOutlinedPixelRect(ctx, sx - 30 * U, y - 28 * U, 60 * U, 28 * U, '#d2dee6', '#1b2630', U);
            ctx.fillStyle = '#eef6fa';
            ctx.fillRect(sx - 28 * U, y - 26 * U, 24 * U, 24 * U);
            // Hemispherical silver observatory dome
            drawPixelEllipse(ctx, sx, y - 28 * U, 24, 22, U, '#e8f1f5');
            drawPixelEllipse(ctx, sx - 6 * U, y - 34 * U, 12, 10, U, '#ffffff');
            // Telescope shutter opening + protruding telescope tube
            ctx.fillStyle = '#182430';
            ctx.fillRect(sx + 2 * U, y - 50 * U, 8 * U, 22 * U);
            ctx.fillStyle = '#ffd166';
            ctx.fillRect(sx + 8 * U, y - 56 * U, 9 * U, 4 * U);
            // Weather antenna mast with blinking red alpine warning light
            ctx.fillStyle = '#9db2bf';
            ctx.fillRect(sx - 26 * U, y - 62 * U, 2 * U, 34 * U);
            if (Math.floor(nowMs / 500) % 2 === 0) {
                ctx.fillStyle = '#ff4d4d';
                ctx.fillRect(sx - 26 * U, y - 64 * U, 2 * U, 2 * U);
            }
            // Warm lab windows
            ctx.fillStyle = isLit ? '#ffd97d' : '#4a7a99';
            ctx.fillRect(sx - 22 * U, y - 18 * U, 10 * U, 6 * U);
            ctx.fillRect(sx + 10 * U, y - 18 * U, 10 * U, 6 * U);
            if (isLit && lighting) {
                lighting.queueLight(sx, y - 15 * U, 95, '165, 224, 255', nightFactor * 0.65);
            }
            break;
        }

        case 'sig_ancient_colonnade': {
            // Ivy-draped Greek-style marble temple colonnade with golden sun-disc pediment
            cardAnchorOffsetY = 72 * U;
            // Stepped marble stylobate
            fillOutlinedPixelRect(ctx, sx - 40 * U, y - 6 * U, 80 * U, 6 * U, '#cfc9ba', '#232629', U);
            fillOutlinedPixelRect(ctx, sx - 36 * U, y - 11 * U, 72 * U, 5 * U, '#e4dfd2', '#232629', U);
            // 5 fluted Doric columns (4th slightly weathered!)
            const colXs = [-32, -17, -2, 13, 28];
            for (let i = 0; i < colXs.length; i++) {
                const cx = sx + colXs[i] * U;
                const h = i === 3 ? 34 : 44;
                fillOutlinedPixelRect(ctx, cx, y - (11 + h) * U, 7 * U, h * U, '#ebe6da', '#25292e', U);
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(cx + U, y - (10 + h) * U, 2 * U, (h - 2) * U);
                ctx.fillStyle = '#b8b1a0';
                ctx.fillRect(cx + 4 * U, y - (10 + h) * U, U, (h - 2) * U);
                // Climbing emerald ivy on outer columns
                if (i === 0 || i === 4) {
                    ctx.fillStyle = '#3b7340';
                    ctx.fillRect(cx + U, y - 34 * U, 4 * U, 14 * U);
                    ctx.fillStyle = '#5c9c56';
                    ctx.fillRect(cx + 2 * U, y - 28 * U, 3 * U, 6 * U);
                }
            }
            // Architrave & triangular pediment roof
            fillOutlinedPixelRect(ctx, sx - 38 * U, y - 61 * U, 76 * U, 7 * U, '#e6e0d0', '#232629', U);
            for (let step = 0; step < 5; step++) {
                const inset = step * 7;
                const pw = 74 - inset * 2;
                ctx.fillStyle = step === 4 ? '#ffd166' : '#dcd5c4';
                ctx.fillRect(sx - Math.floor(pw / 2) * U, y - (64 + step * 3) * U, pw * U, 3 * U);
            }
            // Golden emblem in center of pediment
            ctx.fillStyle = '#ffd166';
            ctx.fillRect(sx - 3 * U, y - 69 * U, 6 * U, 5 * U);
            if (isLit && lighting) {
                lighting.queueLight(sx, y - 40 * U, 92, '255, 224, 150', nightFactor * 0.55);
            }
            break;
        }

        case 'sig_sky_bridge': {
            // Dramatic crimson twin-tower suspension bridge with sweeping steel cables & mountain flags
            cardAnchorOffsetY = 86 * U;
            const leftTowerX = sx - 38 * U;
            const rightTowerX = sx + 30 * U;
            const deckY = y - 26 * U;
            // Crimson steel bridge towers
            for (const tx of [leftTowerX, rightTowerX]) {
                fillOutlinedPixelRect(ctx, tx, y - 74 * U, 8 * U, 74 * U, '#c9382e', '#260d0b', U);
                ctx.fillStyle = '#e85b4f';
                ctx.fillRect(tx + U, y - 73 * U, 2 * U, 72 * U);
                // Cross-bracing
                ctx.fillStyle = '#ffd166';
                ctx.fillRect(tx - U, y - 56 * U, 10 * U, 3 * U);
                ctx.fillRect(tx - U, y - 74 * U, 10 * U, 4 * U);
                // Beacon lamp atop each tower
                ctx.fillStyle = Math.floor(nowMs / 480) % 2 === 0 ? '#ffe580' : '#ff6b5b';
                ctx.fillRect(tx + 3 * U, y - 78 * U, 2 * U, 4 * U);
            }
            // Suspended steel deck
            fillOutlinedPixelRect(ctx, sx - 52 * U, deckY, 104 * U, 6 * U, '#47525c', '#15191c', U);
            ctx.fillStyle = '#8d9ba8';
            ctx.fillRect(sx - 50 * U, deckY + U, 100 * U, 2 * U);
            // Parabolic catenary cable + vertical suspender ropes + colorful fluttering flags!
            const flagCols = ['#ffd166', '#56cfe1', '#ff6b5b', '#a3d977', '#ffffff'];
            for (let i = 0; i <= 14; i++) {
                const t = i / 14;
                const cx = Math.round((leftTowerX + 4 * U) + t * (rightTowerX - leftTowerX));
                const sag = Math.round(Math.sin(t * Math.PI) * 34) * U;
                const cableY = y - 70 * U + sag;
                ctx.fillStyle = '#d4dde6';
                ctx.fillRect(cx - U, cableY, 3 * U, 2 * U);
                if (i % 2 === 1) {
                    ctx.fillStyle = '#73828f';
                    ctx.fillRect(cx, cableY + 2 * U, U, Math.max(2 * U, deckY - cableY - 2 * U));
                    const flutter = Math.round(Math.sin(nowMs / 240 + i) * U);
                    ctx.fillStyle = flagCols[i % flagCols.length];
                    ctx.fillRect(cx + U, cableY + 4 * U + flutter, 4 * U, 3 * U);
                }
            }
            if (isLit && lighting) {
                lighting.queueLight(leftTowerX + 4 * U, y - 74 * U, 65, '255, 190, 110', nightFactor * 0.65);
                lighting.queueLight(rightTowerX + 4 * U, y - 74 * U, 65, '255, 190, 110', nightFactor * 0.65);
            }
            break;
        }

        case 'sig_golden_pagoda': {
            // Five-tier mountain pagoda with sweeping turquoise & gold roofs + glowing lanterns
            cardAnchorOffsetY = 104 * U;
            // Stone terrace
            fillOutlinedPixelRect(ctx, sx - 26 * U, y - 8 * U, 52 * U, 8 * U, '#6e767d', '#1b1f24', U);
            for (let tier = 0; tier < 5; tier++) {
                const wallW = (30 - tier * 4) * U;
                const roofW = wallW + 14 * U;
                const baseY = y - (8 + tier * 17) * U;
                // Lacquered crimson & cream walls
                fillOutlinedPixelRect(ctx, sx - Math.floor(wallW / 2), baseY - 11 * U, wallW, 11 * U, '#c9382e', '#260b09', U);
                ctx.fillStyle = '#f2e8cf';
                ctx.fillRect(sx - Math.floor(wallW / 2) + 3 * U, baseY - 9 * U, wallW - 6 * U, 7 * U);
                // Glowing warm window center
                ctx.fillStyle = isLit ? '#ffd97d' : '#42291c';
                ctx.fillRect(sx - 2 * U, baseY - 8 * U, 4 * U, 5 * U);
                // Sweeping upturned emerald-gold pagoda eaves
                fillOutlinedPixelRect(ctx, sx - Math.floor(roofW / 2), baseY - 16 * U, roofW, 5 * U, '#2a7a78', '#102e2e', U);
                ctx.fillStyle = '#ffd166';
                ctx.fillRect(sx - Math.floor(roofW / 2) - 2 * U, baseY - 18 * U, 4 * U, 3 * U);
                ctx.fillRect(sx + Math.floor(roofW / 2) - 2 * U, baseY - 18 * U, 4 * U, 3 * U);
            }
            // Golden spire finial
            ctx.fillStyle = '#ffd166';
            ctx.fillRect(sx - U, y - 106 * U, 2 * U, 14 * U);
            ctx.fillRect(sx - 3 * U, y - 100 * U, 6 * U, 2 * U);
            if (lighting) {
                lighting.queueLight(sx, y - 48 * U, 96, '255, 212, 115', isLit ? 0.72 : 0.22);
            }
            break;
        }

        case 'sig_basalt_monolith': {
            // Hexagonal black volcanic basalt monolith veined with pulsing molten amber runes
            cardAnchorOffsetY = 96 * U;
            // Craggy volcanic base rocks
            fillOutlinedPixelRect(ctx, sx - 28 * U, y - 14 * U, 56 * U, 14 * U, '#2b2a2e', '#0d0c0f', U);
            fillOutlinedPixelRect(ctx, sx - 20 * U, y - 24 * U, 40 * U, 12 * U, '#36343b', '#0d0c0f', U);
            // Tall jagged basalt spire
            fillOutlinedPixelRect(ctx, sx - 13 * U, y - 76 * U, 26 * U, 54 * U, '#1f1e24', '#08070a', U);
            ctx.fillStyle = '#383640';
            ctx.fillRect(sx - 11 * U, y - 74 * U, 7 * U, 50 * U);
            // Pointed pyramid obelisk cap
            for (let r = 0; r < 6; r++) {
                const rw = 24 - r * 4;
                ctx.fillStyle = r < 2 ? '#292730' : '#423f4d';
                ctx.fillRect(sx - Math.floor(rw / 2) * U, y - (78 + r * 3) * U, rw * U, 3 * U);
            }
            // Pulsing glowing amber lava veins & runes
            const glow = 0.62 + Math.sin(nowMs / 360) * 0.35;
            ctx.save();
            ctx.globalAlpha = glow;
            ctx.fillStyle = '#ff6b35';
            ctx.fillRect(sx - 2 * U, y - 70 * U, 4 * U, 46 * U);
            ctx.fillStyle = '#ffe066';
            ctx.fillRect(sx - U, y - 66 * U, 2 * U, 38 * U);
            ctx.fillRect(sx - 7 * U, y - 50 * U, 14 * U, 2 * U);
            ctx.fillRect(sx - 5 * U, y - 34 * U, 10 * U, 2 * U);
            ctx.restore();
            if (lighting) {
                lighting.queueLight(sx, y - 48 * U, 105, '255, 138, 65', isLit ? 0.8 : 0.34);
            }
            break;
        }

        case 'sig_vintage_ferris': {
            // Iconic gently spinning Nostalgic Fairground Ferris Wheel with colorful lit gondolas!
            cardAnchorOffsetY = 104 * U;
            const hubX = sx;
            const hubY = y - 56 * U;
            const radius = 34 * U;
            // A-frame steel legs
            ctx.fillStyle = '#2b333d';
            for (let i = 0; i < 20; i++) {
                const t = i / 19;
                const ly = Math.round(hubY + t * 56 * U);
                const spread = Math.round(t * 24) * U;
                ctx.fillRect(hubX - spread - 2 * U, ly, 4 * U, 4 * U);
                ctx.fillRect(hubX + spread - 2 * U, ly, 4 * U, 4 * U);
            }
            // Outer rim & inner rim (pixelated ring of 32 rim points)
            for (let i = 0; i < 32; i++) {
                const a = (i / 32) * Math.PI * 2;
                const rx = Math.round(hubX + Math.cos(a) * radius);
                const ry = Math.round(hubY + Math.sin(a) * radius);
                ctx.fillStyle = i % 2 === 0 ? '#ffd166' : '#e6a832';
                ctx.fillRect(rx - 2 * U, ry - 2 * U, 4 * U, 4 * U);
                if (isLit && i % 4 === Math.floor(nowMs / 320) % 4) {
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(rx - U, ry - U, 2 * U, 2 * U);
                }
            }
            // Slowly rotating 8 spokes & upright hanging vintage passenger cabins!
            const rot = nowMs / 3400;
            const cabinCols = ['#e63946', '#4cc9f0', '#ffd166', '#a3d977', '#ff9f43', '#c77dff', '#ff6b7a', '#7cd1ff'];
            for (let c = 0; c < 8; c++) {
                const a = rot + (c * Math.PI) / 4;
                const cosA = Math.cos(a);
                const sinA = Math.sin(a);
                for (let r = 4; r <= 32; r += 4) {
                    ctx.fillStyle = '#9aa8b5';
                    ctx.fillRect(Math.round(hubX + cosA * r * U), Math.round(hubY + sinA * r * U), 2 * U, 2 * U);
                }
                const gx = Math.round(hubX + cosA * radius);
                const gy = Math.round(hubY + sinA * radius);
                fillOutlinedPixelRect(ctx, gx - 4 * U, gy, 8 * U, 7 * U, cabinCols[c], '#181c20', U);
                ctx.fillStyle = isLit ? '#fff5cc' : '#d4f1ff';
                ctx.fillRect(gx - 2 * U, gy + 2 * U, 4 * U, 2 * U);
            }
            // Glowing central medallion hub
            fillOutlinedPixelRect(ctx, hubX - 5 * U, hubY - 5 * U, 10 * U, 10 * U, '#ffd166', '#261a08', U);
            if (isLit && lighting) {
                lighting.queueLight(hubX, hubY, 130, '255, 224, 130', nightFactor * 0.78);
            }
            break;
        }

        case 'sig_crystal_grotto': {
            // Shimmering towering sapphire & cyan glacier crystal cluster
            cardAnchorOffsetY = 86 * U;
            const shards = [
                { dx: -26, w: 12, h: 42, col: '#2d7fa8', lit: '#7cd1ff' },
                { dx: -14, w: 14, h: 64, col: '#3a9bc7', lit: '#a8ecff' },
                { dx: -2, w: 16, h: 78, col: '#4bb8e6', lit: '#d9f8ff' },
                { dx: 12, w: 13, h: 56, col: '#2f8ab8', lit: '#8ce0ff' },
                { dx: 22, w: 10, h: 36, col: '#256c91', lit: '#6ec4eb' }
            ];
            for (const sh of shards) {
                const cx = sx + sh.dx * U;
                fillOutlinedPixelRect(ctx, cx, y - sh.h * U, sh.w * U, sh.h * U, sh.col, '#0e2838', U);
                ctx.fillStyle = sh.lit;
                ctx.fillRect(cx + U, y - (sh.h - 2) * U, Math.max(2 * U, Math.floor(sh.w * 0.35) * U), (sh.h - 4) * U);
                // Faceted crystalline tip
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(cx + Math.floor(sh.w / 2 - 1) * U, y - (sh.h + 5) * U, 3 * U, 6 * U);
            }
            // Shimmering snow drift base
            fillOutlinedPixelRect(ctx, sx - 34 * U, y - 9 * U, 68 * U, 9 * U, '#dff4fa', '#203c4d', U);
            if (lighting) {
                lighting.queueLight(sx + 4 * U, y - 44 * U, 118, '124, 225, 255', isLit ? 0.82 : 0.35);
            }
            break;
        }

        case 'sig_steam_viaduct': {
            // Grand alpine arched railway viaduct with an animated vintage steam train chugging across!
            cardAnchorOffsetY = 76 * U;
            const left = sx - 52 * U;
            const totalW = 104 * U;
            const deckY = y - 44 * U;
            for (let p = 0; p < 4; p++) {
                const px = left + p * 31 * U;
                fillOutlinedPixelRect(ctx, px, deckY + 6 * U, 9 * U, 38 * U, '#7a828a', '#1b2024', U);
            }
            for (let a = 0; a < 3; a++) {
                const ax = left + 9 * U + a * 31 * U;
                ctx.fillStyle = '#606870';
                ctx.fillRect(ax, deckY + 6 * U, 22 * U, 9 * U);
                ctx.fillStyle = '#1b2024';
                ctx.fillRect(ax + 3 * U, deckY + 11 * U, 16 * U, 4 * U);
            }
            fillOutlinedPixelRect(ctx, left - 2 * U, deckY, totalW + 4 * U, 7 * U, '#9aa4ad', '#1b2024', U);

            // Heritage red-and-black steam locomotive + warm lit passenger coach!
            const trainX = sx - 24 * U;
            const trainY = deckY - 14 * U;
            // Coach car
            fillOutlinedPixelRect(ctx, trainX - 24 * U, trainY + 2 * U, 22 * U, 12 * U, '#b53830', '#1c0f0e', U);
            ctx.fillStyle = isLit ? '#ffe082' : '#d4edf7';
            ctx.fillRect(trainX - 21 * U, trainY + 5 * U, 4 * U, 4 * U);
            ctx.fillRect(trainX - 15 * U, trainY + 5 * U, 4 * U, 4 * U);
            ctx.fillRect(trainX - 9 * U, trainY + 5 * U, 4 * U, 4 * U);
            // Steam engine boiler + cab + tall chimney + golden headlight
            fillOutlinedPixelRect(ctx, trainX, trainY + 2 * U, 24 * U, 12 * U, '#24292e', '#0c0e10', U);
            fillOutlinedPixelRect(ctx, trainX + 2 * U, trainY - 3 * U, 9 * U, 6 * U, '#c93b32', '#1c0e0c', U);
            ctx.fillStyle = '#ffd166';
            ctx.fillRect(trainX + 23 * U, trainY + 5 * U, 3 * U, 3 * U);
            ctx.fillStyle = '#1c2024';
            ctx.fillRect(trainX + 17 * U, trainY - 5 * U, 4 * U, 7 * U);
            // Animated billowing white steam puffs drifting backward!
            const puffShift = Math.floor(nowMs / 240) % 6;
            for (let s = 0; s < 4; s++) {
                const px = trainX + (18 - s * 7 - puffShift) * U;
                const py = trainY - (8 + s * 4) * U;
                ctx.fillStyle = s < 2 ? 'rgba(245, 250, 255, 0.88)' : 'rgba(220, 232, 240, 0.55)';
                ctx.fillRect(px, py, (5 + s) * U, (4 + Math.floor(s / 2)) * U);
            }
            if (isLit && lighting) {
                lighting.queueLight(trainX + 26 * U, trainY + 6 * U, 75, '255, 225, 130', nightFactor * 0.72);
            }
            break;
        }

        case 'sig_summit_colossus': {
            // Monumental weathered bronze mountain wanderer statue holding a bright summit beacon!
            cardAnchorOffsetY = 104 * U;
            // Carved stone pedestal
            fillOutlinedPixelRect(ctx, sx - 22 * U, y - 20 * U, 44 * U, 20 * U, '#69727a', '#181c20', U);
            ctx.fillStyle = '#ffd166';
            ctx.fillRect(sx - 10 * U, y - 13 * U, 20 * U, 5 * U);
            // Verdigris bronze hiking boots & draped cloak body
            fillOutlinedPixelRect(ctx, sx - 13 * U, y - 66 * U, 26 * U, 46 * U, '#4e8a7d', '#142925', U);
            ctx.fillStyle = '#6fb5a4';
            ctx.fillRect(sx - 11 * U, y - 64 * U, 8 * U, 42 * U);
            // Bronze sculpted head & hood
            fillOutlinedPixelRect(ctx, sx - 8 * U, y - 82 * U, 16 * U, 16 * U, '#5ca191', '#142925', U);
            // Raised right arm lifting eternal golden summit lantern!
            fillOutlinedPixelRect(ctx, sx + 12 * U, y - 88 * U, 6 * U, 30 * U, '#4e8a7d', '#142925', U);
            // Giant bronze walking staff on left
            ctx.fillStyle = '#2d4742';
            ctx.fillRect(sx - 19 * U, y - 84 * U, 3 * U, 64 * U);
            // Glowing beacon lantern held high
            const pulse = Math.floor(nowMs / 260) % 2 === 0;
            fillOutlinedPixelRect(ctx, sx + 10 * U, y - 100 * U, 10 * U, 12 * U, pulse ? '#fff3a8' : '#ffd166', '#2b1e08', U);
            if (lighting) {
                lighting.queueLight(sx + 15 * U, y - 94 * U, 125, '255, 224, 130', isLit ? 0.85 : 0.35);
            }
            break;
        }

        case 'sig_aurora_dome': {
            // Ornate Victorian iron-and-glass botanical dome beneath dancing emerald-violet aurora ribbons!
            cardAnchorOffsetY = 98 * U;
            // Dancing Northern Lights ribbons shimmering high behind dome
            const wave = Math.sin(nowMs / 900);
            ctx.save();
            ctx.globalAlpha = isLit ? 0.58 : 0.28;
            for (let i = 0; i < 14; i++) {
                const rx = sx - 42 * U + i * 6 * U;
                const ry = y - 86 * U + Math.round(Math.sin(i * 0.55 + wave * 2) * 8) * U;
                ctx.fillStyle = i % 3 === 0 ? '#a855f7' : '#34d399';
                ctx.fillRect(rx, ry, 5 * U, 16 * U);
            }
            ctx.restore();

            // Stone foundation + ornate glass conservatory wings
            fillOutlinedPixelRect(ctx, sx - 36 * U, y - 24 * U, 72 * U, 24 * U, '#2c5c63', '#0e2429', U);
            // Glowing central glass dome
            drawPixelEllipse(ctx, sx, y - 24 * U, 26, 26, U, '#4ecdc4');
            drawPixelEllipse(ctx, sx - 5 * U, y - 32 * U, 14, 14, U, '#a8f9f0');
            // Victorian dark wrought-iron dome ribs
            ctx.fillStyle = '#14292e';
            ctx.fillRect(sx - U, y - 50 * U, 2 * U, 50 * U);
            ctx.fillRect(sx - 14 * U, y - 44 * U, 2 * U, 44 * U);
            ctx.fillRect(sx + 12 * U, y - 44 * U, 2 * U, 44 * U);
            ctx.fillRect(sx - 26 * U, y - 24 * U, 52 * U, 2 * U);
            // Lush glowing golden botanical ferns inside
            ctx.fillStyle = '#a3d977';
            ctx.fillRect(sx - 18 * U, y - 16 * U, 12 * U, 14 * U);
            ctx.fillRect(sx + 6 * U, y - 16 * U, 12 * U, 14 * U);
            // Finial crown spire
            ctx.fillStyle = '#ffd166';
            ctx.fillRect(sx - U, y - 59 * U, 2 * U, 9 * U);
            if (lighting) {
                lighting.queueLight(sx, y - 30 * U, 130, '95, 245, 200', isLit ? 0.82 : 0.32);
            }
            break;
        }

        case 'sig_legend_crown': {
            // GRAND STAGE #100 FINALE MONUMENT: "KRONE DER 100 GIPFEL" — Masterpiece 16-bit Sculpted Summit Sanctuary!
            cardAnchorOffsetY = 122 * U;
            // Deep subterranean alpine rock foundation so monument stays rock-solid on steep slopes!
            ctx.fillStyle = '#14181c';
            ctx.fillRect(sx - 44 * U, y - 2 * U, 88 * U, 9 * U);

            // Multi-tiered carved granite & obsidian plinth with hewn ashlar masonry lines & central marble steps!
            fillOutlinedPixelRect(ctx, sx - 44 * U, y - 13 * U, 88 * U, 13 * U, '#2a3138', '#0c0f12', U);
            fillOutlinedPixelRect(ctx, sx - 34 * U, y - 23 * U, 68 * U, 11 * U, '#38414a', '#0c0f12', U);
            // Textured stone blocks + sunlit bevels on plinth
            ctx.fillStyle = '#4c5763';
            for (let bx = -40; bx <= 32; bx += 12) {
                ctx.fillRect(sx + bx * U, y - 11 * U, 9 * U, 4 * U);
                ctx.fillRect(sx + (bx + 4) * U, y - 6 * U, 8 * U, 4 * U);
            }
            ctx.fillStyle = '#5c6875';
            for (let bx = -30; bx <= 24; bx += 11) {
                ctx.fillRect(sx + bx * U, y - 21 * U, 8 * U, 4 * U);
            }
            // Ceremonial central marble steps leading up to the Eternal Flame altar
            fillOutlinedPixelRect(ctx, sx - 12 * U, y - 4 * U, 24 * U, 4 * U, '#cfd8de', '#181e24', U);
            fillOutlinedPixelRect(ctx, sx - 10 * U, y - 8 * U, 20 * U, 4 * U, '#dde6eb', '#181e24', U);
            fillOutlinedPixelRect(ctx, sx - 8 * U, y - 12 * U, 16 * U, 4 * U, '#edf4f7', '#181e24', U);
            // Gilded bronze trim cornice along plinth top
            ctx.fillStyle = '#d9a42b';
            ctx.fillRect(sx - 35 * U, y - 24 * U, 70 * U, 2 * U);
            ctx.fillStyle = '#fff0a6';
            ctx.fillRect(sx - 33 * U, y - 24 * U, 66 * U, U);

            // Twin fluted Corinthian gilded-bronze pillars with sculpted bases & ornate capitals
            for (const colDx of [-29, 17]) {
                const cx = sx + colDx * U;
                // Column base pedestal
                fillOutlinedPixelRect(ctx, cx - 2 * U, y - 29 * U, 16 * U, 6 * U, '#b5841d', '#241704', U);
                ctx.fillStyle = '#ffe580';
                ctx.fillRect(cx - U, y - 28 * U, 14 * U, U);
                // Fluted golden shaft (3-tone bronze/gold shading + crisp dark flutes!)
                fillOutlinedPixelRect(ctx, cx, y - 76 * U, 12 * U, 47 * U, '#c99322', '#241704', U);
                ctx.fillStyle = '#ffd166';
                ctx.fillRect(cx + U, y - 75 * U, 4 * U, 45 * U);
                ctx.fillStyle = '#fff5bd';
                ctx.fillRect(cx + U, y - 75 * U, 2 * U, 45 * U);
                ctx.fillStyle = '#8c6111';
                ctx.fillRect(cx + 4 * U, y - 74 * U, U, 43 * U);
                ctx.fillRect(cx + 7 * U, y - 74 * U, U, 43 * U);
                ctx.fillRect(cx + 9 * U, y - 75 * U, 2 * U, 45 * U);
                // Sculpted capital scroll crown
                fillOutlinedPixelRect(ctx, cx - 3 * U, y - 82 * U, 18 * U, 6 * U, '#e0ac34', '#241704', U);
                ctx.fillStyle = '#fff5bd';
                ctx.fillRect(cx - 2 * U, y - 81 * U, 16 * U, 2 * U);
            }

            // Fluttering crimson-and-gold victory banners hanging beside the pillars!
            const bannerSway = Math.round(Math.sin(nowMs / 320));
            for (const bDx of [-36, 30]) {
                const bx = sx + bDx * U;
                ctx.fillStyle = '#241704';
                ctx.fillRect(bx - U, y - 74 * U, 8 * U, 34 * U);
                ctx.fillStyle = '#b52a30';
                ctx.fillRect(bx, y - 73 * U, 6 * U, 30 * U);
                ctx.fillStyle = '#e04148';
                ctx.fillRect(bx + U, y - 73 * U, 2 * U, 28 * U);
                ctx.fillStyle = '#ffd166';
                ctx.fillRect(bx + U, y - 66 * U, 4 * U, 2 * U);
                ctx.fillRect(bx + 2 * U, y - 62 * U, 2 * U, 14 * U);
                ctx.fillRect(bx + bannerSway, y - 43 * U, 6 * U, 3 * U);
            }

            // Grand recessed gilded entablature arch + sculpted 5-peak Royal Crown with faceted jewels!
            fillOutlinedPixelRect(ctx, sx - 36 * U, y - 92 * U, 72 * U, 11 * U, '#d9a42b', '#241704', U);
            ctx.fillStyle = '#ffe580';
            ctx.fillRect(sx - 35 * U, y - 91 * U, 70 * U, 3 * U);
            ctx.fillStyle = '#8c6111';
            ctx.fillRect(sx - 33 * U, y - 84 * U, 66 * U, 2 * U);
            // Recessed emerald-slate frieze medallion in center
            fillOutlinedPixelRect(ctx, sx - 12 * U, y - 90 * U, 24 * U, 7 * U, '#16282e', '#ffd166', U);
            ctx.fillStyle = '#fff5bd';
            ctx.fillRect(sx - 8 * U, y - 88 * U, 2 * U, 3 * U);
            ctx.fillRect(sx - 4 * U, y - 88 * U, 4 * U, 3 * U);
            ctx.fillRect(sx + 2 * U, y - 88 * U, 4 * U, 3 * U);
            ctx.fillStyle = '#16282e';
            ctx.fillRect(sx - 3 * U, y - 87 * U, 2 * U, U);
            ctx.fillRect(sx + 3 * U, y - 87 * U, 2 * U, U);

            // 5 tapered faceted golden crown spires with bright sparkling gemstones!
            const crownPeaks = [
                { dx: -27, ph: 12, gem: '#ff4d6d', hi: '#ffc2d1' },
                { dx: -14, ph: 18, gem: '#4ade80', hi: '#d1fae5' },
                { dx: 0, ph: 26, gem: '#56cfe1', hi: '#e0fbff' },
                { dx: 14, ph: 18, gem: '#4ade80', hi: '#d1fae5' },
                { dx: 27, ph: 12, gem: '#ff4d6d', hi: '#ffc2d1' }
            ];
            for (const pk of crownPeaks) {
                const px = sx + pk.dx * U;
                fillOutlinedPixelRect(ctx, px - 4 * U, y - (92 + pk.ph) * U, 8 * U, pk.ph * U, '#e0ac34', '#241704', U);
                ctx.fillStyle = '#fff5bd';
                ctx.fillRect(px - 3 * U, y - (91 + pk.ph) * U, 2 * U, (pk.ph - 2) * U);
                // Tapered pinnacle tip
                fillOutlinedPixelRect(ctx, px - 2 * U, y - (96 + pk.ph) * U, 4 * U, 4 * U, '#ffd166', '#241704', U);
                // Faceted royal gemstone + crisp white specular glint
                ctx.fillStyle = '#181414';
                ctx.fillRect(px - 2 * U - 1, y - (88 + Math.floor(pk.ph * 0.6)) * U - 1, 4 * U + 2, 5 * U + 2);
                ctx.fillStyle = pk.gem;
                ctx.fillRect(px - 2 * U, y - (88 + Math.floor(pk.ph * 0.6)) * U, 4 * U, 5 * U);
                ctx.fillStyle = pk.hi;
                ctx.fillRect(px - U, y - (87 + Math.floor(pk.ph * 0.6)) * U, U, 2 * U);
            }

            // Ornate bronze fire brazier bowl + animated multi-layered eternal flame & rising sparks!
            fillOutlinedPixelRect(ctx, sx - 9 * U, y - 36 * U, 18 * U, 5 * U, '#8c6111', '#1c1204', U);
            fillOutlinedPixelRect(ctx, sx - 6 * U, y - 31 * U, 12 * U, 8 * U, '#5c4212', '#1c1204', U);
            ctx.fillStyle = '#ffd166';
            ctx.fillRect(sx - 8 * U, y - 36 * U, 16 * U, U);

            const flick1 = Math.round(Math.sin(nowMs / 150) * 2) * U;
            const flick2 = Math.round(Math.cos(nowMs / 190) * 2) * U;
            ctx.fillStyle = '#e63946';
            ctx.fillRect(sx - 6 * U, y - 52 * U + flick1, 12 * U, 16 * U - flick1);
            ctx.fillStyle = '#ff7b29';
            ctx.fillRect(sx - 5 * U, y - 58 * U + flick2, 10 * U, 20 * U - flick2);
            ctx.fillStyle = '#ffd166';
            ctx.fillRect(sx - 3 * U, y - 54 * U + flick1, 6 * U, 16 * U);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(sx - 2 * U, y - 48 * U, 4 * U, 9 * U);

            // Animated golden ember sparks rising smoothly from the Eternal Flame!
            const sparkT = nowMs / 320;
            for (let s = 0; s < 3; s++) {
                const p = (sparkT + s * 1.1) % 3.0;
                const ex = Math.round(sx + Math.sin(p * 2.5 + s * 2) * 14);
                const ey = Math.round(y - 54 * U - p * 16);
                ctx.fillStyle = s % 2 === 0 ? '#fff5bd' : '#ff9f43';
                ctx.fillRect(ex, ey, U, U);
            }

            // Celebratory sparkle aura around Stage #100 sanctuary
            drawGoldenStarSparkle(ctx, sx - 36 * U, y - 104 * U, 1);
            drawGoldenStarSparkle(ctx, sx + 36 * U, y - 104 * U, 3);
            if (lighting) {
                lighting.queueLight(sx, y - 50 * U, 165, '255, 224, 120', isLit ? 0.94 : 0.48);
            }
            break;
        }
    }

    // Celebratory sparkles while unphotographed or unvisited so it feels unmistakably special!
    if (!photographed || !visited) {
        drawGoldenStarSparkle(ctx, sx - 18 * U, y - cardAnchorOffsetY + 14 * U, 0);
        drawGoldenStarSparkle(ctx, sx + 18 * U, y - cardAnchorOffsetY + 22 * U, 2);
    }

    const name = getSignatureLandmarkName(def);
    if (!photographed && absDist < 380 && absDist >= 210) {
        floatingTexts.push({
            x: sx,
            y: y - cardAnchorOffsetY - 6,
            text: tr(`📸 [F] ${def.icon} ${name} (+${def.photoBonusTp} TP)!`, `📸 [F] ${def.icon} ${name} (+${def.photoBonusTp} TP)!`),
            color: '#ffd166'
        });
    }

    if (absDist < 220) {
        const photoHint = photographed
            ? tr('✓ Foto im Buch!', '✓ In Field Guide!')
            : tr(`📸 [F] Foto +${def.photoBonusTp} TP`, `📸 [F] Photo +${def.photoBonusTp} TP`);
        pendingCards.push({
            anchorX: sx,
            anchorY: y - cardAnchorOffsetY,
            distToPlayer: absDist,
            iconType: 'SIGNATURE',
            borderCol: '#ffd166',
            line1Text: visited
                ? tr(`✓ ${name.toUpperCase()}`, `✓ ${name.toUpperCase()}`)
                : tr(`[SPACE] ${name.toUpperCase()}`, `[SPACE] ${name.toUpperCase()}`),
            line1Col: visited ? '#a3d977' : '#ffd166',
            line2Text: visited
                ? photoHint
                : tr(`+25 TP & Flow · ${photoHint}`, `+25 TP & Flow · ${photoHint}`),
            line2Col: '#ffffff',
            actionable: !visited
        });
    }
}

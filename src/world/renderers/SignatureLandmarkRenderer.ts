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
 * Renders the 10 unique hand-crafted 16-bit Signature Sightseeing Landmarks
 * (e.g. Old Forest Viaduct on #1, Windmill on #2, Fairytale Palace on #3, Grand Triumphal Arch on #4,
 * Stonehenge Circle on #6, Leaning Marble Tower on #9, Iconic Iron Lattice Tower on #12,
 * Striped Lighthouse on #16, Crimson Summit Torii on #22, and Glacier Observatory on #30!).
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

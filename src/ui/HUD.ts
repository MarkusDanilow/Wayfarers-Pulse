import { GAME_CONFIG } from '../config';
import { Player } from '../entities/Player';
import { Terrain } from '../entities/Terrain';
import { Game } from '../core/Game';
import { tr } from '../i18n/i18n';

const PIXEL_FONT_5X7: Record<string, string[]> = {
    '0': ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
    '1': ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    '2': ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
    '3': ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
    '4': ["10010", "10010", "10010", "11111", "00010", "00010", "00010"],
    '5': ["11111", "10000", "10000", "11110", "00001", "00001", "11110"],
    '6': ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
    '7': ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
    '8': ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
    '9': ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
    'A': ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    'B': ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
    'C': ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
    'D': ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
    'E': ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    'F': ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
    'G': ["01111", "10000", "10000", "10011", "10001", "10001", "01111"],
    'H': ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
    'I': ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
    'J': ["00011", "00001", "00001", "00001", "10001", "10001", "01110"],
    'K': ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
    'L': ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
    'M': ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
    'N': ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
    'O': ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    'P': ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
    'Q': ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
    'R': ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
    'S': ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
    'T': ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
    'U': ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
    'V': ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
    'W': ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
    'X': ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
    'Y': ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
    'Z': ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
    '.': ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
    ':': ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
    '-': ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
    '+': ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
    '=': ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
    '/': ["00001", "00010", "00100", "00100", "01000", "10000", "10000"],
    '%': ["11001", "11010", "00100", "00100", "01011", "10011", "00000"],
    '~': ["00000", "01101", "10110", "00000", "00000", "00000", "00000"],
    '[': ["01110", "01000", "01000", "01000", "01000", "01000", "01110"],
    ']': ["01110", "00010", "00010", "00010", "00010", "00010", "01110"],
    '(': ["00110", "01000", "01000", "01000", "01000", "01000", "00110"],
    ')': ["01100", "00010", "00010", "00010", "00010", "00010", "01100"],
    '!': ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
    'Ä': ["01010", "00000", "01110", "10001", "11111", "10001", "10001"],
    'Ö': ["01010", "00000", "01110", "10001", "10001", "10001", "01110"],
    'Ü': ["01010", "00000", "10001", "10001", "10001", "10001", "01110"],
    '↑': ["00100", "01110", "10101", "00100", "00100", "00100", "00100"],
    '↓': ["00100", "00100", "00100", "00100", "10101", "01110", "00100"],
    ' ': ["00000", "00000", "00000", "00000", "00000", "00000", "00000"]
};

export class HUD {
    private lastUpdate = 0;
    private cachedDistance = "0.00";
    private cachedPace = "0.0";
    private cachedSlope = 0;
    private cachedElevation = "0";
    private cachedTime = "00:00:00";
    private smoothedSpeedKmH = 0;
    private lastEtaUpdate = 0;
    private readonly P = 4;

    private boxCache = new Map<string, HTMLCanvasElement>();
    private textCache = new Map<string, HTMLCanvasElement>();

    private hash(n: number): number {
        return Math.abs((Math.sin(n * 12.9898) * 43758.5453) % 1);
    }

    private drawPixelText(
        ctx: CanvasRenderingContext2D,
        text: string,
        x: number,
        y: number,
        pixelSize: number,
        color: string,
        align: 'left' | 'center' | 'right' = 'left'
    ) {
        const cleanText = text.toUpperCase();
        const pSize = Math.max(1, Math.round(pixelSize));
        const cacheKey = `${cleanText}_${pSize}_${color}`;

        let cachedCanvas = this.textCache.get(cacheKey);
        if (!cachedCanvas) {
            if (this.textCache.size > 350) this.textCache.clear();

            const charWidth = 5;
            const charHeight = 7;
            const spacing = 1;
            const totalCols = cleanText.length * (charWidth + spacing) - spacing;

            cachedCanvas = document.createElement('canvas');
            cachedCanvas.width = (totalCols + 2) * pSize;
            cachedCanvas.height = (charHeight + 2) * pSize;
            const tCtx = cachedCanvas.getContext('2d')!;

            tCtx.fillStyle = '#050706';
            for (let c = 0; c < cleanText.length; c++) {
                const glyph = PIXEL_FONT_5X7[cleanText[c]] || PIXEL_FONT_5X7[' '];
                const startCol = c * (charWidth + spacing);
                for (let row = 0; row < charHeight; row++) {
                    for (let col = 0; col < charWidth; col++) {
                        if (glyph[row][col] === '1') {
                            const px = (startCol + col) * pSize;
                            const py = row * pSize;
                            tCtx.fillRect(px, py + pSize, pSize, pSize);
                            tCtx.fillRect(px + pSize, py, pSize, pSize);
                            tCtx.fillRect(px + pSize, py + pSize, pSize, pSize);
                        }
                    }
                }
            }

            tCtx.fillStyle = color;
            for (let c = 0; c < cleanText.length; c++) {
                const glyph = PIXEL_FONT_5X7[cleanText[c]] || PIXEL_FONT_5X7[' '];
                const startCol = c * (charWidth + spacing);
                for (let row = 0; row < charHeight; row++) {
                    for (let col = 0; col < charWidth; col++) {
                        if (glyph[row][col] === '1') {
                            tCtx.fillRect((startCol + col) * pSize, row * pSize, pSize, pSize);
                        }
                    }
                }
            }

            this.textCache.set(cacheKey, cachedCanvas);
        }

        let drawX = x;
        if (align === 'center') drawX = x - Math.floor(cachedCanvas.width / 2);
        if (align === 'right') drawX = x - cachedCanvas.width;

        ctx.drawImage(cachedCanvas, Math.floor(drawX), Math.floor(y));
    }

    private drawBeatingHeart(ctx: CanvasRenderingContext2D, x: number, y: number, isBeatPeak: boolean, color: string) {
        const s = isBeatPeak ? 3 : 2;
        const ox = isBeatPeak ? x - 3 : x;
        const oy = isBeatPeak ? y - 3 : y;
        const pattern = [
            "0110110",
            "1111111",
            "1111111",
            "0111110",
            "0011100",
            "0001000"
        ];
        ctx.fillStyle = '#050706';
        for (let r = 0; r < pattern.length; r++) {
            for (let c = 0; c < pattern[r].length; c++) {
                if (pattern[r][c] === '1') {
                    ctx.fillRect(ox + c * s + 2, oy + r * s + 2, s, s);
                }
            }
        }
        ctx.fillStyle = color;
        for (let r = 0; r < pattern.length; r++) {
            for (let c = 0; c < pattern[r].length; c++) {
                if (pattern[r][c] === '1') {
                    ctx.fillRect(ox + c * s, oy + r * s, s, s);
                }
            }
        }
    }

    private drawNatureBox(
        ctx: CanvasRenderingContext2D,
        x: number, y: number, w: number, h: number,
        seed: number,
        accentBorder = '#6b4c30'
    ) {
        const key = `${w}_${h}_${seed}_${accentBorder}`;
        let boxCanvas = this.boxCache.get(key);

        if (!boxCanvas) {
            const P = this.P;
            boxCanvas = document.createElement('canvas');
            boxCanvas.width = w + P * 3;
            boxCanvas.height = h + P * 4;
            const bCtx = boxCanvas.getContext('2d')!;
            const oy = P;

            bCtx.fillStyle = 'rgba(4, 7, 5, 0.9)';
            bCtx.fillRect(P * 2, oy + P * 2, w - P, h);
            bCtx.fillRect(P, oy + P * 3, w, h - P * 2);

            bCtx.fillStyle = '#0e0c0a';
            bCtx.fillRect(P, oy, w - P * 2, h);
            bCtx.fillRect(0, oy + P, w, h - P * 2);

            bCtx.fillStyle = '#16120e';
            for (let py = oy + P * 2; py < oy + h - P * 2; py += P * 3) {
                bCtx.fillRect(P * 2, py, w - P * 4, P);
            }

            bCtx.fillStyle = accentBorder;
            for (let bx = P; bx < w - P; bx += P) {
                const hTop = this.hash(bx + seed);
                if (hTop > 0.12) bCtx.fillRect(bx, oy + (hTop > 0.88 ? P : 0), P, P);
                const hBot = this.hash(bx + seed + 99);
                if (hBot > 0.1) bCtx.fillRect(bx, oy + h - P - (hBot > 0.9 ? P : 0), P, P);
            }
            for (let by = oy + P; by < oy + h - P; by += P) {
                if (this.hash(by + seed) > 0.1) bCtx.fillRect(0, by, P, P);
                if (this.hash(by + seed + 55) > 0.1) bCtx.fillRect(w - P, by, P, P);
            }

            for (let mx = P * 2; mx < w - P * 3; mx += P) {
                const mHash = this.hash(mx * 0.7 + seed);
                if (mHash > 0.58) {
                    bCtx.fillStyle = mHash > 0.8 ? '#7ca972' : '#4a6b53';
                    bCtx.fillRect(mx, oy, P, P);
                    if (mHash > 0.85) {
                        bCtx.fillStyle = '#8cb369';
                        bCtx.fillRect(mx, oy - P, P, P);
                    }
                }
            }

            this.boxCache.set(key, boxCanvas);
        }

        ctx.drawImage(boxCanvas, Math.floor(x), Math.floor(y - this.P));
    }

    public draw(ctx: CanvasRenderingContext2D, player: Player, terrain: Terrain, width: number, height: number, game: Game) {
        ctx.save();
        ctx.imageSmoothingEnabled = false;

        const MAX_UI_WIDTH = 1600;
        const uiWidth = Math.min(width, MAX_UI_WIDTH);
        const offsetX = Math.floor((width - uiWidth) / 2);

        this.drawControlCenter(ctx, player, terrain, offsetX, game);
        this.drawDashboard(ctx, terrain, width, player, game, offsetX, uiWidth);
        this.drawBottomBar(ctx, width, height, player, game, offsetX, uiWidth);

        if (player.photoFlashTimer > 0) {
            const flashAlpha = Math.min(0.65, (player.photoFlashTimer / 0.28) * 0.65);
            ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha.toFixed(2)})`;
            ctx.fillRect(0, 0, width, height);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 4;
            const pad = 28;
            const b = 34;
            ctx.beginPath();
            ctx.moveTo(pad, pad + b); ctx.lineTo(pad, pad); ctx.lineTo(pad + b, pad);
            ctx.moveTo(width - pad - b, pad); ctx.lineTo(width - pad, pad); ctx.lineTo(width - pad, pad + b);
            ctx.moveTo(pad, height - pad - b); ctx.lineTo(pad, height - pad); ctx.lineTo(pad + b, height - pad);
            ctx.moveTo(width - pad - b, height - pad); ctx.lineTo(width - pad, height - pad); ctx.lineTo(width - pad, height - pad - b);
            ctx.stroke();
        }

        ctx.restore();
    }

    private drawControlCenter(ctx: CanvasRenderingContext2D, player: Player, terrain: Terrain, offsetX: number, game: Game) {
        const { margin } = GAME_CONFIG.ui;
        const P = this.P;
        const x = offsetX + margin;
        const y = margin;

        const capPercent = Math.round(player.maxStaminaCap);
        this.drawPixelText(ctx, tr(`AUSDAUER (MAX ${capPercent}%)`, `STAMINA (MAX ${capPercent}%)`), x, y, 2, '#fff8e7', 'left');

        const barY = y + 22;
        const barWidth = 320;
        const barHeight = 40;
        const staminaPercent = Math.max(0, player.stamina / GAME_CONFIG.player.baseStamina);
        const maxCapRatio = Math.max(0, player.maxStaminaCap / GAME_CONFIG.player.baseStamina);

        let fillColor = '#8cb369';
        if (staminaPercent < 0.5) fillColor = '#f4b942';
        if (staminaPercent < 0.25) fillColor = '#e65c4f';

        this.drawNatureBox(ctx, x, barY, barWidth, barHeight, 101, player.flowMetersRemaining > 0 ? '#ffd166' : '#6b4c30');

        const totalBlocks = 10;
        const innerPadding = P * 2;
        const blockGap = P;
        const availableWidth = barWidth - innerPadding * 2 - (blockGap * (totalBlocks - 1));
        const blockWidth = Math.floor(availableWidth / totalBlocks);
        const activeBlocks = Math.ceil(staminaPercent * totalBlocks);
        const unlockedBlocks = Math.ceil(maxCapRatio * totalBlocks);

        for (let i = 0; i < totalBlocks; i++) {
            const bx = x + innerPadding + i * (blockWidth + blockGap);
            const by = barY + innerPadding;
            const bh = barHeight - innerPadding * 2;

            if (i < activeBlocks && staminaPercent > 0) {
                ctx.fillStyle = fillColor;
                ctx.fillRect(bx, by, blockWidth, bh);
                ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
                ctx.fillRect(bx, by, blockWidth, P);
            } else if (i >= unlockedBlocks) {
                ctx.fillStyle = '#361818';
                ctx.fillRect(bx, by, blockWidth, bh);
                ctx.fillStyle = '#5c2626';
                ctx.fillRect(bx, by + P * 2, blockWidth, P);
            } else {
                ctx.fillStyle = '#181411';
                ctx.fillRect(bx, by, blockWidth, bh);
            }
        }

        this.drawPixelText(ctx, `${Math.round(staminaPercent * 100)}%`, x + barWidth + 16, barY + 9, 3, '#ffffff', 'left');

        const effortY = barY + barHeight + 20;
        const effortPercent = Math.round(player.targetEffort * 100);
        const bpm = Math.round(player.heartRate);
        const isRedline = bpm >= 168;
        const isElevated = bpm >= 145 && bpm < 168;

        const effortColor = effortPercent > 105 ? '#ff6b5b' : (effortPercent <= 65 ? '#8cb369' : '#ffffff');
        const bpmColor = isRedline ? '#ff4d4d' : (isElevated ? '#ffd166' : '#a3d977');

        this.drawPixelText(ctx, tr('KRAFT (↑/↓)', 'EFFORT (↑/↓)'), x, effortY, 2, '#fff8e7', 'left');
        this.drawPixelText(ctx, isRedline ? tr('PULS (LAKTAT!)', 'PULSE (LACTATE!)') : tr('HERZFREQUENZ', 'HEART RATE'), x + 148, effortY, 2, isRedline ? '#ff6b5b' : '#fff8e7', 'left');

        this.drawNatureBox(ctx, x, effortY + 22, 136, 46, 202, '#6b4c30');
        this.drawPixelText(ctx, `${effortPercent}%`, x + 68, effortY + 34, 3, effortColor, 'center');

        const pulseBoxBorder = isRedline ? '#ff4d4d' : (isElevated ? '#e09f3e' : '#4a6b53');
        this.drawNatureBox(ctx, x + 148, effortY + 22, 172, 46, 255, pulseBoxBorder);

        const isBeatPeak = Math.sin(player.heartPhase) > 0.65;
        this.drawBeatingHeart(ctx, x + 164, effortY + 38, isBeatPeak, isRedline ? '#ff4d4d' : '#e65c4f');
        this.drawPixelText(ctx, `${bpm} BPM`, x + 306, effortY + 35, 3, bpmColor, 'right');

        const clockY = effortY + 80;
        const atm = game.getAtmosphere();
        const timeInfo = atm.getFormattedClock();
        const weatherLabel = atm.getWeatherLabel();
        const borderCol = timeInfo.isNight ? '#f4b942' : '#4a6b53';

        this.drawNatureBox(ctx, x, clockY, 320, 46, 303, borderCol);

        ctx.fillStyle = timeInfo.isNight ? '#ffd166' : '#f4b942';
        ctx.fillRect(x + 16, clockY + 15, 16, 16);
        ctx.fillStyle = '#fff8e7';
        ctx.fillRect(x + 20, clockY + 19, 8, 8);

        this.drawPixelText(ctx, `${timeInfo.clock}`, x + 42, clockY + 12, 3, '#ffffff', 'left');
        this.drawPixelText(
            ctx,
            weatherLabel !== 'KLAR' ? weatherLabel : timeInfo.phase,
            x + 304,
            clockY + 16,
            2,
            weatherLabel === 'REGEN' || weatherLabel === 'GEWITTER' ? '#7cd1ff' : '#a3d977',
            'right'
        );

        let statusY = clockY + 56;
        const statusW = 360;
        const statusCenterX = x + Math.floor(statusW / 2);

        const nav = game.getNavStatus();
        const phoneCol = nav.offTrackMeters > 0 ? '#ff6b5b' : (nav.activeJunction ? '#ffd166' : '#4a6b53');
        this.drawNatureBox(ctx, x, statusY, 356, 36, 306, phoneCol);
        this.drawPixelText(ctx, `[N] NAVI ${nav.battery}%`, x + 16, statusY + 11, 2, nav.battery <= 15 ? '#ff6b5b' : '#7cd1ff', 'left');
        this.drawPixelText(ctx, `[F] ${tr('FOTO', 'PHOTO')} ${player.capturedPhotos.length}/${player.maxPhotosPerStage}`, x + 340, statusY + 11, 2, '#ffd166', 'right');
        statusY += 44;

        if (nav.offTrackMeters > 0) {
            const blinkCol = Math.floor(Date.now() / 240) % 2 === 0 ? '#ff6b5b' : '#ffd166';
            this.drawNatureBox(ctx, x, statusY, statusW, 38, 307, '#ff6b5b');
            this.drawPixelText(ctx, tr(`! VERLAUFEN: ${nav.offTrackMeters}M UMWEG [N] !`, `! LOST: ${nav.offTrackMeters}M DETOUR [N] !`), statusCenterX, statusY + 12, 2, blinkCol, 'center');
            statusY += 46;
        } else if (nav.activeJunction) {
            const blinkCol = Math.floor(Date.now() / 240) % 2 === 0 ? '#ffd166' : '#7cd1ff';
            this.drawNatureBox(ctx, x, statusY, statusW, 38, 308, '#ffd166');
            this.drawPixelText(ctx, tr(`! ABZWEIGUNG: [N] NAVI (${nav.junctionMeters}M) !`, `! JUNCTION: [N] NAVI (${nav.junctionMeters}M) !`), statusCenterX, statusY + 12, 2, blinkCol, 'center');
            statusY += 46;
        }

        const routeInfo = terrain.getActiveRouteOverride();
        if (routeInfo.type !== 'NORMAL' && routeInfo.metersRemaining > 0) {
            const remKm = (routeInfo.metersRemaining / 1000).toFixed(2);
            const isRidge = routeInfo.type === 'RIDGE';
            this.drawNatureBox(ctx, x, statusY, statusW, 38, 309, isRidge ? '#e09f3e' : '#8cb369');
            this.drawPixelText(
                ctx,
                isRidge ? tr(`GRAT-STEIG: NOCH ${remKm} KM`, `RIDGE TRAIL: ${remKm} KM LEFT`) : tr(`UFER-TALWEG: NOCH ${remKm} KM`, `VALLEY PATH: ${remKm} KM LEFT`),
                statusCenterX,
                statusY + 12,
                2,
                isRidge ? '#ffd166' : '#a3d977',
                'center'
            );
            statusY += 46;
        }

        if (player.hasBlister) {
            this.drawNatureBox(ctx, x, statusY, statusW, 38, 311, '#ff6b5b');
            this.drawPixelText(ctx, tr('! BLASE! [4] PFLASTER !', '! BLISTER! [4] PLASTER !'), statusCenterX, statusY + 12, 2, '#ff6b5b', 'center');
            statusY += 46;
        } else if (player.blisterImmunityMeters > 0) {
            const remProt = (player.blisterImmunityMeters / 1000).toFixed(1);
            this.drawNatureBox(ctx, x, statusY, statusW, 38, 312, '#8cb369');
            this.drawPixelText(ctx, tr(`PFLASTER-SCHUTZ: ${remProt} KM`, `BLISTER SHIELD: ${remProt} KM`), statusCenterX, statusY + 12, 2, '#a3d977', 'center');
            statusY += 46;
        }

        if (player.isChilled) {
            this.drawNatureBox(ctx, x, statusY, statusW, 38, 313, '#7cd1ff');
            this.drawPixelText(ctx, tr('UNTERKÜHLT! [3] JACKE AN!', 'CHILLED! [3] JACKET ON!'), statusCenterX, statusY + 12, 2, '#7cd1ff', 'center');
            statusY += 46;
        } else if (player.isOverheated) {
            this.drawNatureBox(ctx, x, statusY, statusW, 38, 314, '#ff6b5b');
            this.drawPixelText(ctx, tr('HITZESTAU! [3] JACKE AUS!', 'OVERHEATED! [3] JACKET OFF!'), statusCenterX, statusY + 12, 2, '#ff6b5b', 'center');
            statusY += 46;
        }

        if (player.mentalSlumpMeters > 0) {
            this.drawNatureBox(ctx, x, statusY, statusW, 38, 315, '#9cb0c2');
            this.drawPixelText(ctx, tr('MENTAL-TIEF! [2] RIEGEL', 'MENTAL SLUMP! [2] SNACK'), statusCenterX, statusY + 12, 2, '#ffd166', 'center');
        }
    }

    private drawDashboard(ctx: CanvasRenderingContext2D, terrain: Terrain, _width: number, player: Player, game: Game, offsetX: number, uiWidth: number) {
        const { margin } = GAME_CONFIG.ui;
        const P = this.P;
        const now = Date.now();
        const hasEvent = game.getTargetDistance() !== undefined;
        const playerDistWalked = terrain.getOffset() / 1000;

        if (now - this.lastUpdate > 250) {
            this.lastUpdate = now;
            this.cachedDistance = playerDistWalked.toFixed(2);
            this.cachedPace = player.getPaceKmH().toFixed(1);
            this.cachedSlope = Math.round(player.currentSlope);
            this.cachedElevation = Math.round(player.totalElevationGainMeters).toString();

            const hours = Math.floor(player.elapsedSeconds / 3600);
            const minutes = Math.floor((player.elapsedSeconds % 3600) / 60);
            const seconds = Math.floor(player.elapsedSeconds % 60);
            const pad = (num: number) => num.toString().padStart(2, '0');
            this.cachedTime = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
        }

        const dashWidth = 468;
        const dashHeight = hasEvent ? 370 : 235;
        const dashX = offsetX + uiWidth - dashWidth - margin;
        const dashY = margin;

        this.drawNatureBox(ctx, dashX, dashY, dashWidth, dashHeight, 404, '#6b4c30');

        const absSlope = Math.abs(this.cachedSlope);
        let slopeColor = '#a3d977';
        let slopeZoneLabel = tr('EBENE', 'FLAT');

        if (this.cachedSlope <= -10) {
            slopeColor = '#f48c42';
            slopeZoneLabel = tr('BREMSEN!', 'BRAKE!');
        } else if (this.cachedSlope <= -3) {
            slopeColor = '#8cb369';
            slopeZoneLabel = tr('ERHOLUNG', 'RECOVER');
        } else if (this.cachedSlope >= 12) {
            slopeColor = '#ff6b5b';
            slopeZoneLabel = tr('STEIL!', 'STEEP!');
        } else if (this.cachedSlope >= 4) {
            slopeColor = '#ffd166';
            slopeZoneLabel = tr('ANSTIEG', 'CLIMB');
        }

        const slopePrefix = this.cachedSlope > 2 ? "+" : (this.cachedSlope < -2 ? "-" : "=");
        this.drawNatureBox(ctx, dashX + dashWidth - 134, dashY + 18, 112, 62, 505, slopeColor);
        this.drawPixelText(ctx, `${slopePrefix}${absSlope}%`, dashX + dashWidth - 78, dashY + 26, 3, slopeColor, 'center');
        this.drawPixelText(ctx, slopeZoneLabel, dashX + dashWidth - 78, dashY + 54, 2, slopeColor, 'center');

        let currentY = dashY + 24;
        this.drawPixelText(ctx, tr('STRECKEN-KM', 'DISTANCE'), dashX + 26, currentY, 2, '#ffd166', 'left');

        currentY += 26;
        this.drawPixelText(ctx, this.cachedDistance, dashX + 26, currentY, 6, '#ffffff', 'left');
        const distCharCount = this.cachedDistance.length;
        const kmOffsetX = dashX + 36 + distCharCount * (6 * 6);
        this.drawPixelText(ctx, 'KM', kmOffsetX, currentY + 21, 3, '#a3d977', 'left');

        currentY += 60;
        for (let dx = dashX + 24; dx < dashX + dashWidth - 24; dx += P * 2) {
            ctx.fillStyle = (dx % (P * 4) === 0) ? '#4a6b53' : '#3d2b22';
            ctx.fillRect(dx, currentY, P, P);
        }

        currentY += 16;
        this.drawPixelText(ctx, tr('MARSCHZEIT', 'ELAPSED'), dashX + 26, currentY, 2, '#ffd166', 'left');
        this.drawPixelText(ctx, this.cachedTime, dashX + 26, currentY + 22, 3, '#ffffff', 'left');

        this.drawPixelText(ctx, tr('TEMPO', 'PACE'), dashX + 196, currentY, 2, '#ffd166', 'left');
        this.drawPixelText(ctx, `~${this.cachedPace}`, dashX + 196, currentY + 22, 3, '#ffffff', 'left');

        this.drawPixelText(ctx, tr('HÖHENMETER', 'ELEVATION'), dashX + 310, currentY, 2, '#ffd166', 'left');
        this.drawPixelText(ctx, `+${this.cachedElevation}M`, dashX + 310, currentY + 22, 3, '#a3d977', 'left');

        if (hasEvent) {
            const targetDist = game.getTargetDistance()!;
            const maxTime = game.getMaxTime()!;

            currentY += 64;
            const remainingDist = Math.max(0, targetDist - playerDistWalked);
            const progressPct = Math.min(1, playerDistWalked / targetDist);

            const pbX = dashX + 26;
            const pbW = dashWidth - 52;
            ctx.fillStyle = '#181411';
            ctx.fillRect(pbX, currentY, pbW, P * 4);
            ctx.fillStyle = '#8cb369';
            ctx.fillRect(pbX, currentY, Math.floor((pbW * progressPct) / P) * P, P * 4);

            currentY += 24;
            this.drawPixelText(ctx, tr(`NOCH ${remainingDist.toFixed(2)} KM BIS ZIEL`, `${remainingDist.toFixed(2)} KM TO FINISH`), dashX + dashWidth / 2, currentY, 2, '#a3d977', 'center');

            currentY += 26;
            // Reine Marschzeit ohne VP-Pausen für die Durchschnittsgeschwindigkeit nutzen,
            // und nur das Tempo glätten, damit VP-Pausen sofort 1:1 in die Prognose einfließen!
            const movingElapsedSeconds = Math.max(0, player.elapsedSeconds - player.vpBreakSeconds);
            const avgMovingKmH = movingElapsedSeconds > 60
                ? (playerDistWalked / (movingElapsedSeconds / 3600))
                : player.getPaceKmH();
            const rawBlendedSpeedKmH = (avgMovingKmH * 0.65) + (player.getPaceKmH() * 0.35);

                if (now - this.lastEtaUpdate > 2000 || this.smoothedSpeedKmH === 0) {
                    this.lastEtaUpdate = now;
                    this.smoothedSpeedKmH = this.smoothedSpeedKmH === 0
                        ? rawBlendedSpeedKmH
                        : (this.smoothedSpeedKmH * 0.75) + (rawBlendedSpeedKmH * 0.25);
                }
                const projectedTotalSeconds = player.elapsedSeconds + ((remainingDist / Math.max(1.5, this.smoothedSpeedKmH)) * 3600);

                const formatTime = (secs: number) => {
                    const h = Math.floor(secs / 3600);
                    const m = Math.floor((secs % 3600) / 60);
                    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}H`;
                };

                const etaColor = projectedTotalSeconds > maxTime ? '#ff6b5b' : '#a3d977';
                this.drawPixelText(ctx, tr('PROGNOSE', 'ETA'), dashX + 26, currentY, 2, '#ffd166', 'left');
                this.drawPixelText(ctx, formatTime(projectedTotalSeconds), dashX + 26, currentY + 22, 3, etaColor, 'left');

                this.drawPixelText(ctx, 'LIMIT', dashX + 250, currentY, 2, '#ffd166', 'left');
                this.drawPixelText(ctx, formatTime(maxTime), dashX + 250, currentY + 22, 3, '#ffd166', 'left');
            }
        }

    private drawBottomBar(ctx: CanvasRenderingContext2D, width: number, height: number, player: Player, game: Game, offsetX: number, uiWidth: number) {
        const margin = 16;
        const P = this.P;
        const pauseW = 148;
        const pauseH = 56;
        const pauseY = height - pauseH - 16;

        this.drawNatureBox(ctx, offsetX + margin, pauseY, pauseW, pauseH, 707, '#4a6b53');
        this.drawPixelText(ctx, '[ESC] PAUSE', offsetX + margin + pauseW / 2, pauseY + 13, 2, '#ffffff', 'center');
        this.drawPixelText(ctx, tr('[H] HILFE', '[H] HELP'), offsetX + margin + pauseW / 2, pauseY + 33, 2, '#a3d977', 'center');

        const fps = game.getFps();
        const fpsColor = fps >= 45 ? '#a3d977' : (fps >= 30 ? '#ffd166' : '#ff6b5b');
        const fpsW = 128;
        const fpsX = offsetX + uiWidth - margin - fpsW;
        const fpsY = height - 62;
        this.drawNatureBox(ctx, fpsX, fpsY, fpsW, 44, 808, '#4a6b53');
        this.drawPixelText(ctx, `${fps} FPS`, fpsX + fpsW / 2, fpsY + 15, 2, fpsColor, 'center');

        const barW = 944;
        const barH = 74;
        const availLeft = offsetX + margin + pauseW + 10;
        const availRight = fpsX - 10;
        const barX = Math.max(availLeft, Math.min(availRight - barW, Math.floor((width - barW) / 2)));
        const barY = height - barH - 16;
        const hasFlow = player.flowMetersRemaining > 0;
        const weather = game.getAtmosphere().getWeather();
        const isWet = weather === 'RAIN' || weather === 'STORM';
        const hasCrisis = player.hasBlister || player.isChilled || player.isOverheated;

        this.drawNatureBox(ctx, barX, barY, barW, barH, 909, hasCrisis ? '#e65c4f' : (hasFlow ? '#ffd166' : '#6b4c30'));

        const div1X = barX + 180;
        const div2X = barX + 360;
        const div3X = barX + 545;
        const div4X = barX + 735;
        [div1X, div2X, div3X, div4X].forEach(dx => {
            ctx.fillStyle = '#3d2b22';
            ctx.fillRect(dx, barY + P * 2, P, barH - P * 4);
            ctx.fillStyle = '#6b4c30';
            ctx.fillRect(dx + P, barY + P * 3, P, barH - P * 6);
        });

        // KAMMER 1: [1] WASSER
        const hasWater = player.waterCharges > 0;
        const s1X = barX + 14;
        ctx.fillStyle = '#8c583a';
        ctx.fillRect(s1X + 4, barY + 14, 8, 4);
        ctx.fillStyle = hasWater ? '#4da6ff' : '#2b343b';
        ctx.fillRect(s1X, barY + 18, 16, 24);

        this.drawPixelText(ctx, tr('[1] WASSER', '[1] WATER'), s1X + 22, barY + 13, 2, hasWater ? '#ffffff' : '#7a7267', 'left');
        this.drawPixelText(ctx, hasWater ? `${player.waterCharges}/${player.maxWaterCharges} (+11%)` : tr('LEER', 'EMPTY'), s1X + 22, barY + 33, 2, hasWater ? '#7cd1ff' : '#e65c4f', 'left');
        for (let w = 0; w < player.maxWaterCharges; w++) {
            ctx.fillStyle = w < player.waterCharges ? '#4da6ff' : '#1c1815';
            ctx.fillRect(s1X + w * 50, barY + 55, 44, 6);
        }

        // KAMMER 2: [2] RIEGEL
        const hasSnack = player.snackCharges > 0;
        const s2X = div1X + 16;
        ctx.fillStyle = hasSnack ? '#d67438' : '#2e2620';
        ctx.fillRect(s2X, barY + 16, 16, 26);
        ctx.fillStyle = hasSnack ? '#ffd166' : '#423830';
        ctx.fillRect(s2X + 2, barY + 20, 12, 6);

        this.drawPixelText(ctx, tr('[2] RIEGEL', '[2] SNACK'), s2X + 22, barY + 13, 2, hasSnack ? '#ffffff' : '#7a7267', 'left');
        this.drawPixelText(ctx, hasSnack ? `${player.snackCharges}/${player.maxSnackCharges} (+15%)` : tr('LEER', 'EMPTY'), s2X + 22, barY + 33, 2, hasSnack ? '#ffd166' : '#e65c4f', 'left');
        for (let s = 0; s < player.maxSnackCharges; s++) {
            ctx.fillStyle = s < player.snackCharges ? '#f4b942' : '#1c1815';
            ctx.fillRect(s2X + s * 50, barY + 55, 44, 6);
        }

        // KAMMER 3: [3] REGENJACKE
        const s3X = div2X + 16;
        ctx.fillStyle = player.isWearingRainJacket ? '#f4b942' : '#3b464f';
        ctx.fillRect(s3X, barY + 16, 16, 24);
        this.drawPixelText(ctx, tr('[3] JACKE', '[3] JACKET'), s3X + 22, barY + 13, 2, '#ffffff', 'left');

        let jacketStatus = player.isWearingRainJacket ? tr('AN (SCHUTZ)', 'ON (SAFE)') : tr('RUCKSACK', 'PACKED');
        let jacketCol = player.isWearingRainJacket ? '#ffd166' : '#a3d977';
        if (isWet && !player.isWearingRainJacket) {
            jacketStatus = tr('ANZIEHEN!', 'PUT ON!');
            jacketCol = '#ff6b5b';
        } else if (weather === 'CLEAR' && player.isWearingRainJacket) {
            jacketStatus = tr('HITZESTAU!', 'TOO HOT!');
            jacketCol = '#ff6b5b';
        }
        this.drawPixelText(ctx, jacketStatus, s3X + 22, barY + 33, 2, jacketCol, 'left');
        ctx.fillStyle = jacketCol;
        ctx.fillRect(s3X, barY + 55, 150, 6);

        // KAMMER 4: [4] BLASENPFLASTER
        const hasPlaster = player.plasterCharges > 0;
        const s4X = div3X + 16;

        ctx.fillStyle = hasPlaster ? '#f2e8cf' : '#3b3530';
        ctx.fillRect(s4X, barY + 18, 16, 22);
        ctx.fillStyle = player.hasBlister ? '#ff4d4d' : (hasPlaster ? '#e65c4f' : '#594e47');
        ctx.fillRect(s4X + 6, barY + 23, 4, 12);
        ctx.fillRect(s4X + 2, barY + 27, 12, 4);

        this.drawPixelText(ctx, tr('[4] PFLASTER', '[4] PLASTER'), s4X + 22, barY + 13, 2, hasPlaster ? '#ffffff' : '#7a7267', 'left');

        let footText = `${player.plasterCharges}/${player.maxPlasterCharges} ${tr('BEREIT', 'READY')}`;
        let footCol = '#a3d977';
        if (player.hasBlister) {
            footText = tr('BLASE! [4]!', 'BLISTER [4]');
            footCol = '#ff6b5b';
        } else if (player.blisterRisk >= 45) {
            footText = `${tr('REIBUNG', 'RUB')} ${Math.round(player.blisterRisk)}%`;
            footCol = '#ffd166';
        }
        this.drawPixelText(ctx, footText, s4X + 22, barY + 33, 2, footCol, 'left');

        for (let p = 0; p < player.maxPlasterCharges; p++) {
            ctx.fillStyle = p < player.plasterCharges ? (player.hasBlister ? '#ff6b5b' : '#a3d977') : '#1c1815';
            ctx.fillRect(s4X + p * 76, barY + 55, 68, 6);
        }

        // KAMMER 5: [SPACE] FLOW-BOOST / MENTAL-STATUS
        const s5X = div4X + 16;
        const s5W = barW - (div4X - barX) - 30;

        if (hasFlow) {
            const remKm = (player.flowMetersRemaining / 1000).toFixed(2);
            const approxSecsLeft = Math.ceil(player.flowMetersRemaining / Math.max(0.3, player.currentSpeed * 60));
            const pct = Math.max(0, Math.min(1, player.flowMetersRemaining / Math.max(1, player.flowMetersTotal)));

            this.drawPixelText(ctx, 'FLOW-BOOST!', s5X, barY + 13, 2, '#ffd166', 'left');
            this.drawPixelText(ctx, `${remKm} KM (${approxSecsLeft}S)`, s5X, barY + 33, 2, '#a3d977', 'left');

            ctx.fillStyle = '#181411';
            ctx.fillRect(s5X, barY + 53, s5W, 10);
            ctx.fillStyle = '#ffd166';
            ctx.fillRect(s5X, barY + 53, Math.floor((s5W * pct) / P) * P, 10);
        } else if (player.mentalSlumpMeters > 0) {
            const remSlump = (player.mentalSlumpMeters / 1000).toFixed(2);
            this.drawPixelText(ctx, tr('MENTAL-TIEF', 'MENTAL SLUMP'), s5X, barY + 13, 2, '#ff6b5b', 'left');
            this.drawPixelText(ctx, tr(`NOCH ${remSlump} KM`, `${remSlump} KM LEFT`), s5X, barY + 33, 2, '#ffd166', 'left');
            ctx.fillStyle = '#e65c4f';
            ctx.fillRect(s5X, barY + 55, s5W, 6);
        } else {
            this.drawPixelText(ctx, '[SPACE] BOOST', s5X, barY + 15, 2, '#a3d977', 'left');
            this.drawPixelText(ctx, tr('GIPFEL / SEE', 'SUMMIT / LAKE'), s5X, barY + 36, 2, '#fff8e7', 'left');
            ctx.fillStyle = '#263829';
            ctx.fillRect(s5X, barY + 55, s5W, 6);
        }
    }
}
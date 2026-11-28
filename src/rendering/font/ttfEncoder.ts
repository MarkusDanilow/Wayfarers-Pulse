import { GLYPH_BITMAPS, getGlyphBitmap } from './glyphBitmaps';

interface GlyphData {
    cp: number;
    advWidth: number;
    lsb: number;
    xMin: number;
    yMin: number;
    xMax: number;
    yMax: number;
    contours: [number, number][][];
}

function pushU16(arr: number[], v: number): void {
    arr.push((v >> 8) & 0xff, v & 0xff);
}

function pushI16(arr: number[], v: number): void {
    const u = v < 0 ? v + 65536 : v;
    arr.push((u >> 8) & 0xff, u & 0xff);
}

export function calcSfntChecksum(data: Uint8Array): number {
    let sum = 0;
    const len = data.length;
    for (let i = 0; i < len; i += 4) {
        const b0 = data[i] ?? 0;
        const b1 = data[i + 1] ?? 0;
        const b2 = data[i + 2] ?? 0;
        const b3 = data[i + 3] ?? 0;
        sum = (sum + (((b0 << 24) | (b1 << 16) | (b2 << 8) | b3) >>> 0)) >>> 0;
    }
    return sum;
}

/**
 * Pure binary SFNT TrueType font encoder turning the TrailPixel bitmap table
 * into a spec-compliant in-memory TTF font buffer (zero external files or requests).
 */
export function buildTtfBuffer(familyName: string, bold: boolean): Uint8Array {
    const unit = bold ? 92 : 104;
    const ascender = 860;
    const descender = -220;
    const unitsPerEm = 1024;

    const entries = Object.keys(GLYPH_BITMAPS)
        .map(ch => ({ ch, cp: ch.charCodeAt(0) }))
        .sort((a, b) => a.cp - b.cp);

    const glyphs: GlyphData[] = [
        { cp: 0, advWidth: 500, lsb: 0, xMin: 0, yMin: 0, xMax: 0, yMax: 0, contours: [] }
    ];

    for (const e of entries) {
        const bmp = getGlyphBitmap(e.ch, bold);
        const cols = bmp[0].length;
        const advWidth = (cols + 1) * unit;
        const contours: [number, number][][] = [];
        let xMin = 99999;
        let yMin = 99999;
        let xMax = -99999;
        let yMax = -99999;

        for (let r = 0; r < 10; r++) {
            const rowStr = bmp[r];
            const yTop = (8 - r) * unit;
            const yBot = (7 - r) * unit;
            let c = 0;
            while (c < cols) {
                if (rowStr[c] === '1') {
                    let cEnd = c + 1;
                    while (cEnd < cols && rowStr[cEnd] === '1') cEnd++;
                    const x0 = c * unit;
                    const x1 = cEnd * unit;
                    contours.push([
                        [x0, yBot],
                        [x0, yTop],
                        [x1, yTop],
                        [x1, yBot]
                    ]);
                    if (x0 < xMin) xMin = x0;
                    if (x1 > xMax) xMax = x1;
                    if (yBot < yMin) yMin = yBot;
                    if (yTop > yMax) yMax = yTop;
                    c = cEnd;
                } else {
                    c++;
                }
            }
        }

        if (contours.length === 0) {
            xMin = 0; yMin = 0; xMax = 0; yMax = 0;
        }
        glyphs.push({ cp: e.cp, advWidth, lsb: xMin, xMin, yMin, xMax, yMax, contours });
    }

    // 1. glyf & loca
    const glyfParts: number[] = [];
    const locaOffsets: number[] = [];
    let maxPts = 0;
    let maxCont = 0;

    for (const g of glyphs) {
        locaOffsets.push(glyfParts.length);
        if (g.contours.length === 0) continue;

        const nCont = g.contours.length;
        const totalPts = nCont * 4;
        if (nCont > maxCont) maxCont = nCont;
        if (totalPts > maxPts) maxPts = totalPts;

        pushI16(glyfParts, nCont);
        pushI16(glyfParts, g.xMin);
        pushI16(glyfParts, g.yMin);
        pushI16(glyfParts, g.xMax);
        pushI16(glyfParts, g.yMax);

        for (let i = 0; i < nCont; i++) {
            pushU16(glyfParts, i * 4 + 3);
        }
        pushU16(glyfParts, 0);

        for (let i = 0; i < totalPts; i++) {
            glyfParts.push(0x01);
        }

        let curX = 0;
        for (const cont of g.contours) {
            for (const [px] of cont) {
                pushI16(glyfParts, px - curX);
                curX = px;
            }
        }
        let curY = 0;
        for (const cont of g.contours) {
            for (const [, py] of cont) {
                pushI16(glyfParts, py - curY);
                curY = py;
            }
        }

        while (glyfParts.length % 4 !== 0) glyfParts.push(0);
    }
    locaOffsets.push(glyfParts.length);
    const glyf = new Uint8Array(glyfParts);

    const loca = new Uint8Array(locaOffsets.length * 4);
    const locaDv = new DataView(loca.buffer);
    locaOffsets.forEach((off, idx) => locaDv.setUint32(idx * 4, off, false));

    // 2. hmtx
    const hmtx = new Uint8Array(glyphs.length * 4);
    const hmtxDv = new DataView(hmtx.buffer);
    glyphs.forEach((g, idx) => {
        hmtxDv.setUint16(idx * 4, g.advWidth, false);
        hmtxDv.setInt16(idx * 4 + 2, g.lsb, false);
    });

    // 3. cmap (Format 4, Unicode BMP)
    const segments: { start: number; end: number; delta: number }[] = [];
    for (let i = 1; i < glyphs.length; i++) {
        const cp = glyphs[i].cp;
        const delta = (i - cp + 65536) & 0xffff;
        const last = segments[segments.length - 1];
        if (last && cp === last.end + 1 && delta === last.delta) {
            last.end = cp;
        } else {
            segments.push({ start: cp, end: cp, delta });
        }
    }
    segments.push({ start: 0xffff, end: 0xffff, delta: 1 });

    const segCount = segments.length;
    const segCountX2 = segCount * 2;
    const searchRange = 2 * Math.pow(2, Math.floor(Math.log2(segCount)));
    const entrySelector = Math.floor(Math.log2(searchRange / 2));
    const rangeShift = segCountX2 - searchRange;
    const subtableLen = 16 + segCount * 8;
    const cmap = new Uint8Array(12 + subtableLen);
    const cmapDv = new DataView(cmap.buffer);

    cmapDv.setUint16(0, 0, false);
    cmapDv.setUint16(2, 1, false);
    cmapDv.setUint16(4, 3, false);
    cmapDv.setUint16(6, 1, false);
    cmapDv.setUint32(8, 12, false);

    cmapDv.setUint16(12, 4, false);
    cmapDv.setUint16(14, subtableLen, false);
    cmapDv.setUint16(16, 0, false);
    cmapDv.setUint16(18, segCountX2, false);
    cmapDv.setUint16(20, searchRange, false);
    cmapDv.setUint16(22, entrySelector, false);
    cmapDv.setUint16(24, rangeShift, false);

    const endOff = 26;
    const startOff = endOff + segCountX2 + 2;
    const deltaOff = startOff + segCountX2;
    const rangeOff = deltaOff + segCountX2;

    segments.forEach((s, i) => {
        cmapDv.setUint16(endOff + i * 2, s.end, false);
        cmapDv.setUint16(startOff + i * 2, s.start, false);
        cmapDv.setUint16(deltaOff + i * 2, s.delta, false);
        cmapDv.setUint16(rangeOff + i * 2, 0, false);
    });

    // 4. head (54 bytes)
    const head = new Uint8Array(54);
    const headDv = new DataView(head.buffer);
    headDv.setUint32(0, 0x00010000, false);
    headDv.setUint32(4, 0x00010000, false);
    headDv.setUint32(12, 0x5f0f3cf5, false);
    headDv.setUint16(16, 0x000b, false);
    headDv.setUint16(18, unitsPerEm, false);
    headDv.setInt16(36, 0, false);
    headDv.setInt16(38, descender, false);
    headDv.setInt16(40, 750, false);
    headDv.setInt16(42, ascender, false);
    headDv.setUint16(44, bold ? 1 : 0, false);
    headDv.setUint16(46, 8, false);
    headDv.setInt16(48, 2, false);
    headDv.setInt16(50, 1, false);

    // 5. hhea (36 bytes)
    const maxAdvWidth = glyphs.reduce((m, g) => Math.max(m, g.advWidth), 0);
    const hhea = new Uint8Array(36);
    const hheaDv = new DataView(hhea.buffer);
    hheaDv.setUint32(0, 0x00010000, false);
    hheaDv.setInt16(4, ascender, false);
    hheaDv.setInt16(6, descender, false);
    hheaDv.setInt16(8, 60, false);
    hheaDv.setUint16(10, maxAdvWidth, false);
    hheaDv.setInt16(18, 1, false);
    hheaDv.setUint16(34, glyphs.length, false);

    // 6. maxp (32 bytes)
    const maxp = new Uint8Array(32);
    const maxpDv = new DataView(maxp.buffer);
    maxpDv.setUint32(0, 0x00010000, false);
    maxpDv.setUint16(4, glyphs.length, false);
    maxpDv.setUint16(6, maxPts, false);
    maxpDv.setUint16(8, maxCont, false);

    // 7. OS/2 (78 bytes version 1)
    const os2 = new Uint8Array(78);
    const os2Dv = new DataView(os2.buffer);
    os2Dv.setUint16(0, 1, false);
    os2Dv.setInt16(2, 520, false);
    os2Dv.setUint16(4, bold ? 700 : 400, false);
    os2Dv.setUint16(6, 5, false);
    os2Dv.setUint32(42, 0x00000003, false);
    os2Dv.setUint16(62, bold ? 0x0020 : 0x0040, false);
    os2Dv.setUint16(64, 0x0020, false);
    os2Dv.setUint16(66, 0x2605, false);
    os2Dv.setInt16(68, ascender, false);
    os2Dv.setInt16(70, descender, false);
    os2Dv.setInt16(72, 60, false);
    os2Dv.setUint16(74, ascender, false);
    os2Dv.setUint16(76, -descender, false);

    // 8. name
    const subName = bold ? 'Bold' : 'Regular';
    const fullName = `${familyName} ${subName}`;
    const nameStrings: [number, string][] = [
        [1, familyName],
        [2, subName],
        [4, fullName],
        [6, `${familyName}-${subName}`]
    ];
    const strBytesList = nameStrings.map(([id, str]) => {
        const arr = new Uint8Array(str.length * 2);
        for (let i = 0; i < str.length; i++) {
            arr[i * 2] = 0;
            arr[i * 2 + 1] = str.charCodeAt(i) & 0xff;
        }
        return { id, arr };
    });
    const headerSz = 6 + strBytesList.length * 12;
    const totalStrLen = strBytesList.reduce((acc, s) => acc + s.arr.length, 0);
    const nameTbl = new Uint8Array(headerSz + totalStrLen);
    const nameDv = new DataView(nameTbl.buffer);
    nameDv.setUint16(0, 0, false);
    nameDv.setUint16(2, strBytesList.length, false);
    nameDv.setUint16(4, headerSz, false);
    let strCur = 0;
    strBytesList.forEach((s, idx) => {
        const rOff = 6 + idx * 12;
        nameDv.setUint16(rOff, 3, false);
        nameDv.setUint16(rOff + 2, 1, false);
        nameDv.setUint16(rOff + 4, 0x0409, false);
        nameDv.setUint16(rOff + 6, s.id, false);
        nameDv.setUint16(rOff + 8, s.arr.length, false);
        nameDv.setUint16(rOff + 10, strCur, false);
        nameTbl.set(s.arr, headerSz + strCur);
        strCur += s.arr.length;
    });

    // 9. post (32 bytes, version 3.0)
    const post = new Uint8Array(32);
    new DataView(post.buffer).setUint32(0, 0x00030000, false);

    const tables: { tag: string; data: Uint8Array }[] = [
        { tag: 'OS/2', data: os2 },
        { tag: 'cmap', data: cmap },
        { tag: 'glyf', data: glyf },
        { tag: 'head', data: head },
        { tag: 'hhea', data: hhea },
        { tag: 'hmtx', data: hmtx },
        { tag: 'loca', data: loca },
        { tag: 'maxp', data: maxp },
        { tag: 'name', data: nameTbl },
        { tag: 'post', data: post }
    ];

    const numTables = tables.length;
    const dirOffset = 12 + numTables * 16;
    let curOffset = dirOffset;
    const records = tables.map(t => {
        const paddedLen = (t.data.length + 3) & ~3;
        const rec = {
            tag: t.tag,
            data: t.data,
            offset: curOffset,
            length: t.data.length,
            checksum: calcSfntChecksum(t.data)
        };
        curOffset += paddedLen;
        return rec;
    });

    const out = new Uint8Array(curOffset);
    const outDv = new DataView(out.buffer);
    const searchR = 16 * Math.pow(2, Math.floor(Math.log2(numTables)));
    const entrySel = Math.floor(Math.log2(searchR / 16));
    outDv.setUint32(0, 0x00010000, false);
    outDv.setUint16(4, numTables, false);
    outDv.setUint16(6, searchR, false);
    outDv.setUint16(8, entrySel, false);
    outDv.setUint16(10, numTables * 16 - searchR, false);

    let headOffset = 0;
    records.forEach((r, idx) => {
        const recOff = 12 + idx * 16;
        for (let c = 0; c < 4; c++) out[recOff + c] = r.tag.charCodeAt(c);
        outDv.setUint32(recOff + 4, r.checksum, false);
        outDv.setUint32(recOff + 8, r.offset, false);
        outDv.setUint32(recOff + 12, r.length, false);
        out.set(r.data, r.offset);
        if (r.tag === 'head') headOffset = r.offset;
    });

    const fullChecksum = calcSfntChecksum(out);
    outDv.setUint32(headOffset + 8, (0xb1b0afba - fullChecksum) >>> 0, false);
    return out;
}

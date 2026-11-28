import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTtfBuffer, calcSfntChecksum } from '../src/rendering/font/ttfEncoder';
import { hexToHsl, hslToHex } from '../src/utils/color';

test('buildTtfBuffer outputs valid SFNT TrueType headers, sorted tables, magic number, and checksum', () => {
    for (const bold of [false, true]) {
        const buf = buildTtfBuffer('TrailPixel', bold);
        const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);

        // SFNT version 1.0 & 10 tables
        assert.equal(dv.getUint32(0, false), 0x00010000);
        const numTables = dv.getUint16(4, false);
        assert.equal(numTables, 10);

        const tags: string[] = [];
        let headOffset = -1;
        let os2Offset = -1;

        for (let i = 0; i < numTables; i++) {
            const recOff = 12 + i * 16;
            const tag = String.fromCharCode(
                buf[recOff],
                buf[recOff + 1],
                buf[recOff + 2],
                buf[recOff + 3]
            );
            tags.push(tag);
            const tableOffset = dv.getUint32(recOff + 8, false);
            if (tag === 'head') headOffset = tableOffset;
            if (tag === 'OS/2') os2Offset = tableOffset;
        }

        const sortedTags = [...tags].sort();
        assert.deepEqual(tags, sortedTags, 'SFNT table directory must be sorted alphabetically');
        assert.ok(headOffset > 0);
        assert.ok(os2Offset > 0);

        // TrueType magic number inside head table
        assert.equal(dv.getUint32(headOffset + 12, false), 0x5f0f3cf5);

        // Weight class inside OS/2 table
        assert.equal(dv.getUint16(os2Offset + 4, false), bold ? 700 : 400);

        // Spec-compliant whole-font checksum adjustment yields 0xB1B0AFBA
        assert.equal(calcSfntChecksum(buf), 0xb1b0afba);
    }
});

test('hexToHsl and hslToHex convert colors accurately', () => {
    const samples = ['#2b6e5e', '#c85a32', '#3d6b8c', '#d9a441'];
    for (const hex of samples) {
        const { h, s, l } = hexToHsl(hex);
        const roundTripped = hslToHex(h, s, l);
        const origR = parseInt(hex.slice(1, 3), 16);
        const origG = parseInt(hex.slice(3, 5), 16);
        const origB = parseInt(hex.slice(5, 7), 16);
        const rtR = parseInt(roundTripped.slice(1, 3), 16);
        const rtG = parseInt(roundTripped.slice(3, 5), 16);
        const rtB = parseInt(roundTripped.slice(5, 7), 16);

        assert.ok(Math.abs(origR - rtR) <= 4);
        assert.ok(Math.abs(origG - rtG) <= 4);
        assert.ok(Math.abs(origB - rtB) <= 4);
    }
});

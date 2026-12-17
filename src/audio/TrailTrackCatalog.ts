export type TrailMusicMood =
    | 'CALM'
    | 'SAD'
    | 'CHILL'
    | 'MELODIC'
    | 'HAPPY'
    | 'UPBEAT'
    | 'ROCK'
    | 'ENERGY'
    | 'METAL';

export type TrailMusicStyle =
    | 'ACOUSTIC_CALM'
    | 'PIANO_BALLAD'
    | 'LOFI_CHILL'
    | 'MELODIC_STRINGS'
    | 'COZY_JAZZ'
    | 'CINEMATIC_INSTR'
    | 'HAPPY_FOLK'
    | 'INDIE_POP'
    | 'SYNTH_POP'
    | 'SYNTHWAVE'
    | 'INDIE_ROCK'
    | 'HARD_ROCK'
    | 'ELECTRO_ROCK'
    | 'HEAVY_METAL'
    | 'POWER_METAL';

export type SongSection = 'INTRO' | 'VERSE' | 'CHORUS' | 'BRIDGE' | 'OUTRO';

export interface BarChord {
    /** Root MIDI note for bass & power chords (e.g. 40 = E2, 45 = A2). */
    readonly root: number;
    /** Voicing MIDI notes for pads, Rhodes, piano, strings, acoustic strums, arps. */
    readonly chord: readonly number[];
    /** 16th-note melody step array (length 16, null = rest). */
    readonly melody: readonly (number | null)[];
    /** Optional secondary lead/riff/gallop pattern (16 steps). */
    readonly riff?: readonly (number | null)[];
    /** True on high-energy chorus bars (opens up filters, stereo guitars & crash). */
    readonly chorus?: boolean;
    /** Musical song section driving arrangement dynamics (Intro/Verse/Chorus/Bridge/Outro). */
    readonly section: SongSection;
}

export interface TrailTrackDef {
    readonly id: string;
    readonly titleDe: string;
    readonly titleEn: string;
    readonly shortDe: string;
    readonly shortEn: string;
    readonly mood: TrailMusicMood;
    readonly moodDe: string;
    readonly moodEn: string;
    readonly bpm: number;
    /** Subtle swing amount (0 = straight, 0.18 = cozy lo-fi/jazz pocket). */
    readonly swing: number;
    readonly style: TrailMusicStyle;
    readonly loopsBeforeAutoNext: number;
    readonly bars: readonly BarChord[];
}

type Step16 = readonly (number | null)[];

/** Compact bar constructor: `0` in melody/riff arrays is converted cleanly to `null` (rest). */
function bar(
    root: number,
    chord: readonly number[],
    mel: readonly number[],
    section: SongSection,
    riff?: readonly number[]
): BarChord {
    const toSteps = (arr: readonly number[]): Step16 => {
        const out: (number | null)[] = [];
        for (let i = 0; i < 16; i++) {
            const v = arr[i] ?? 0;
            out.push(v > 0 ? v : null);
        }
        return out;
    };
    return {
        root,
        chord,
        melody: toSteps(mel),
        riff: riff ? toSteps(riff) : undefined,
        chorus: section === 'CHORUS',
        section
    };
}

/** Clones a section with a new SongSection label and optional octave lift for final choruses/bridges. */
function tagSection(
    bars: readonly BarChord[],
    section: SongSection,
    melShift = 0,
    stripMel = false
): BarChord[] {
    return bars.map(b => ({
        root: b.root,
        chord: b.chord,
        melody: stripMel
            ? new Array<null>(16).fill(null)
            : (melShift === 0 ? b.melody : b.melody.map(n => (n === null ? null : n + melShift))),
        riff: b.riff,
        chorus: section === 'CHORUS',
        section
    }));
}

/** Builds a clean 16th-note chug/gallop riff pattern from root & accents. */
function chug(r: number, acc1 = r, acc2 = r): readonly number[] {
    return [r, 0, r, 0, r, 0, acc1, 0, r, 0, r, 0, acc2, 0, acc1, 0];
}

function gallop(r: number, accent = r + 3, tail = r + 2): readonly number[] {
    return [r, 0, r, r, r, 0, accent, 0, r, 0, r, r, r, 0, tail, 0];
}

// =============================================================================
// 18 MULTI-SECTION SONGS ACROSS ALL GENRES & VIBES (~52–85s EACH!)
// =============================================================================

// 1. MORGENLICHT — Calm Fingerpicked Acoustic & Airy Dawn Flute (78 BPM, 24 bars ~74s)
const morgenVerse = [
    bar(45, [57, 60, 64, 67, 72], [76, 0, 0, 0, 0, 0, 74, 0, 72, 0, 0, 0, 0, 0, 0, 0], 'VERSE'),
    bar(41, [53, 57, 60, 64, 69], [72, 0, 0, 0, 74, 0, 0, 0, 76, 0, 0, 0, 0, 0, 0, 0], 'VERSE'),
    bar(48, [60, 64, 67, 71, 72], [79, 0, 0, 0, 76, 0, 0, 0, 74, 0, 0, 0, 72, 0, 0, 0], 'VERSE'),
    bar(43, [55, 59, 62, 64, 67], [74, 0, 0, 0, 0, 0, 72, 0, 71, 0, 0, 0, 0, 0, 0, 0], 'VERSE')
];
const morgenChorus = [
    bar(50, [57, 60, 64, 65, 69], [76, 0, 0, 0, 77, 0, 0, 0, 76, 0, 0, 0, 74, 0, 0, 0], 'CHORUS'),
    bar(43, [55, 59, 62, 67, 71], [74, 0, 0, 0, 76, 0, 0, 0, 79, 0, 0, 0, 76, 0, 0, 0], 'CHORUS'),
    bar(48, [60, 64, 67, 71, 76], [79, 0, 0, 0, 81, 0, 0, 0, 79, 0, 0, 0, 76, 0, 0, 0], 'CHORUS'),
    bar(40, [52, 59, 62, 64, 67], [72, 0, 0, 0, 71, 0, 0, 0, 69, 0, 0, 0, 0, 0, 0, 0], 'CHORUS')
];
const morgenBridge = [
    bar(41, [53, 57, 60, 64, 69], [81, 0, 0, 0, 79, 0, 0, 0, 76, 0, 0, 0, 74, 0, 0, 0], 'BRIDGE'),
    bar(43, [55, 59, 62, 67, 71], [76, 0, 0, 0, 74, 0, 0, 0, 71, 0, 0, 0, 74, 0, 0, 0], 'BRIDGE'),
    bar(45, [57, 60, 64, 69, 72], [72, 0, 0, 0, 76, 0, 0, 0, 79, 0, 0, 0, 76, 0, 0, 0], 'BRIDGE'),
    bar(40, [52, 56, 59, 64, 68], [74, 0, 0, 0, 72, 0, 0, 0, 71, 0, 0, 0, 0, 0, 0, 0], 'BRIDGE')
];

// 2. REGENTROPFEN — Melancholic Felt Piano & Cello Ballad in D Minor (68 BPM, 24 bars ~85s)
const rainPianoVerse = [
    bar(50, [57, 62, 65, 69], [74, 0, 0, 0, 76, 0, 0, 0, 77, 0, 0, 0, 76, 0, 74, 0], 'VERSE'),
    bar(46, [53, 58, 62, 65], [72, 0, 0, 0, 0, 0, 69, 0, 70, 0, 0, 0, 0, 0, 0, 0], 'VERSE'),
    bar(43, [55, 58, 62, 67], [70, 0, 0, 0, 72, 0, 0, 0, 74, 0, 0, 0, 72, 0, 70, 0], 'VERSE'),
    bar(45, [52, 57, 61, 64], [69, 0, 0, 0, 0, 0, 67, 0, 69, 0, 0, 0, 0, 0, 0, 0], 'VERSE')
];
const rainPianoChorus = [
    bar(46, [53, 58, 62, 69], [77, 0, 0, 0, 79, 0, 0, 0, 81, 0, 0, 0, 79, 0, 77, 0], 'CHORUS'),
    bar(48, [55, 60, 64, 67], [76, 0, 0, 0, 74, 0, 0, 0, 72, 0, 0, 0, 74, 0, 76, 0], 'CHORUS'),
    bar(50, [57, 62, 65, 69], [77, 0, 0, 0, 76, 0, 0, 0, 74, 0, 0, 0, 72, 0, 0, 0], 'CHORUS'),
    bar(45, [52, 57, 61, 64], [73, 0, 0, 0, 76, 0, 0, 0, 74, 0, 0, 0, 0, 0, 0, 0], 'CHORUS')
];
const rainPianoBridge = [
    bar(43, [55, 58, 62, 65], [82, 0, 0, 0, 81, 0, 0, 0, 79, 0, 0, 0, 77, 0, 0, 0], 'BRIDGE'),
    bar(48, [55, 60, 64, 67], [79, 0, 0, 0, 76, 0, 0, 0, 74, 0, 0, 0, 72, 0, 0, 0], 'BRIDGE'),
    bar(41, [53, 57, 60, 65], [77, 0, 0, 0, 74, 0, 0, 0, 72, 0, 0, 0, 69, 0, 0, 0], 'BRIDGE'),
    bar(45, [52, 57, 61, 67], [70, 0, 0, 0, 69, 0, 0, 0, 67, 0, 0, 0, 69, 0, 0, 0], 'BRIDGE')
];

// 3. NEBEL IM TAL — Cozy Swung Rhodes Lo-Fi Chillhop (86 BPM, 24 bars ~67s)
const lofiVerse = [
    bar(50, [57, 60, 64, 65, 69], [0, 0, 76, 0, 0, 0, 74, 0, 72, 0, 0, 0, 69, 0, 0, 0], 'VERSE'),
    bar(43, [55, 59, 64, 65, 69], [0, 0, 0, 0, 74, 0, 76, 0, 79, 0, 0, 0, 76, 0, 0, 0], 'VERSE'),
    bar(48, [60, 64, 67, 71, 74], [76, 0, 0, 0, 74, 0, 72, 0, 0, 0, 71, 0, 72, 0, 0, 0], 'VERSE'),
    bar(45, [57, 61, 67, 69, 73], [0, 0, 73, 0, 0, 0, 72, 0, 69, 0, 0, 0, 0, 0, 67, 0], 'VERSE')
];
const lofiChorus = [
    bar(41, [53, 57, 60, 64, 69], [72, 0, 0, 0, 74, 0, 76, 0, 0, 0, 74, 0, 72, 0, 0, 0], 'CHORUS'),
    bar(40, [52, 59, 62, 64, 67], [71, 0, 0, 0, 0, 0, 72, 0, 74, 0, 0, 0, 71, 0, 0, 0], 'CHORUS'),
    bar(50, [57, 60, 64, 65, 69], [69, 0, 0, 0, 72, 0, 0, 0, 74, 0, 76, 0, 74, 0, 0, 0], 'CHORUS'),
    bar(43, [55, 59, 62, 65, 69], [74, 0, 0, 0, 72, 0, 0, 0, 71, 0, 0, 0, 0, 0, 0, 0], 'CHORUS')
];
const lofiBridge = [
    bar(45, [57, 60, 64, 67, 71], [79, 0, 0, 0, 76, 0, 74, 0, 72, 0, 0, 0, 74, 0, 0, 0], 'BRIDGE'),
    bar(50, [57, 60, 64, 65, 69], [76, 0, 0, 0, 74, 0, 72, 0, 69, 0, 0, 0, 72, 0, 0, 0], 'BRIDGE'),
    bar(41, [53, 57, 60, 64, 69], [74, 0, 0, 0, 72, 0, 0, 0, 69, 0, 71, 0, 72, 0, 0, 0], 'BRIDGE'),
    bar(43, [55, 59, 62, 65, 71], [71, 0, 0, 0, 74, 0, 0, 0, 76, 0, 0, 0, 0, 0, 0, 0], 'BRIDGE')
];

// 4. ABENDROT-ELEGIE — Bittersweet Sweeping Strings & Harp/Piano in E Minor (74 BPM, 24 bars ~78s)
const duskVerse = [
    bar(40, [52, 55, 59, 64], [71, 0, 0, 0, 74, 0, 0, 0, 76, 0, 0, 0, 74, 0, 71, 0], 'VERSE'),
    bar(48, [55, 60, 64, 67], [72, 0, 0, 0, 0, 0, 71, 0, 69, 0, 0, 0, 67, 0, 0, 0], 'VERSE'),
    bar(45, [52, 57, 60, 64], [69, 0, 0, 0, 71, 0, 0, 0, 72, 0, 0, 0, 74, 0, 72, 0], 'VERSE'),
    bar(47, [54, 59, 63, 66], [71, 0, 0, 0, 0, 0, 69, 0, 66, 0, 0, 0, 0, 0, 0, 0], 'VERSE')
];
const duskChorus = [
    bar(48, [55, 60, 64, 71], [79, 0, 0, 0, 78, 0, 0, 0, 76, 0, 0, 0, 74, 0, 72, 0], 'CHORUS'),
    bar(43, [55, 59, 62, 67], [74, 0, 0, 0, 71, 0, 0, 0, 67, 0, 0, 0, 71, 0, 74, 0], 'CHORUS'),
    bar(45, [52, 57, 60, 67], [76, 0, 0, 0, 74, 0, 0, 0, 72, 0, 0, 0, 71, 0, 69, 0], 'CHORUS'),
    bar(47, [54, 59, 63, 66], [71, 0, 0, 0, 74, 0, 0, 0, 75, 0, 0, 0, 71, 0, 0, 0], 'CHORUS')
];
const duskBridge = [
    bar(40, [52, 55, 59, 67], [83, 0, 0, 0, 79, 0, 0, 0, 76, 0, 0, 0, 74, 0, 0, 0], 'BRIDGE'),
    bar(50, [54, 57, 62, 66], [78, 0, 0, 0, 76, 0, 0, 0, 74, 0, 0, 0, 71, 0, 0, 0], 'BRIDGE'),
    bar(48, [55, 60, 64, 67], [76, 0, 0, 0, 74, 0, 0, 0, 72, 0, 0, 0, 71, 0, 0, 0], 'BRIDGE'),
    bar(47, [54, 59, 63, 66], [71, 0, 0, 0, 69, 0, 0, 0, 66, 0, 0, 0, 0, 0, 0, 0], 'BRIDGE')
];

// 5. HÜTTEN-JAZZ — Cozy Swung Trail-Cabin Jazz (94 BPM, 24 bars ~61s)
const jazzVerse = [
    bar(41, [53, 57, 60, 64, 69], [0, 0, 72, 0, 74, 0, 76, 0, 0, 0, 74, 0, 72, 0, 69, 0], 'VERSE'),
    bar(43, [55, 58, 62, 65, 69], [70, 0, 0, 0, 74, 0, 77, 0, 0, 0, 74, 0, 72, 0, 0, 0], 'VERSE'),
    bar(48, [55, 58, 64, 67, 70], [76, 0, 74, 0, 72, 0, 70, 0, 72, 0, 0, 0, 69, 0, 67, 0], 'VERSE'),
    bar(45, [53, 57, 60, 64, 67], [69, 0, 0, 0, 72, 0, 74, 0, 72, 0, 0, 0, 0, 0, 0, 0], 'VERSE')
];
const jazzChorus = [
    bar(46, [53, 58, 62, 65, 69], [77, 0, 79, 0, 81, 0, 79, 0, 77, 0, 74, 0, 77, 0, 0, 0], 'CHORUS'),
    bar(48, [55, 58, 64, 69, 70], [76, 0, 0, 0, 79, 0, 76, 0, 74, 0, 72, 0, 70, 0, 0, 0], 'CHORUS'),
    bar(41, [53, 57, 60, 64, 69], [72, 0, 74, 0, 77, 0, 76, 0, 74, 0, 72, 0, 69, 0, 0, 0], 'CHORUS'),
    bar(50, [57, 60, 64, 66, 69], [74, 0, 0, 0, 72, 0, 69, 0, 72, 0, 0, 0, 0, 0, 0, 0], 'CHORUS')
];
const jazzBridge = [
    bar(43, [55, 58, 62, 65, 69], [74, 0, 77, 0, 79, 0, 77, 0, 74, 0, 70, 0, 74, 0, 0, 0], 'BRIDGE'),
    bar(48, [55, 58, 64, 67, 70], [76, 0, 79, 0, 81, 0, 79, 0, 76, 0, 74, 0, 72, 0, 0, 0], 'BRIDGE'),
    bar(41, [53, 57, 60, 64, 69], [77, 0, 76, 0, 74, 0, 72, 0, 69, 0, 72, 0, 74, 0, 0, 0], 'BRIDGE'),
    bar(45, [52, 57, 61, 67, 70], [73, 0, 0, 0, 76, 0, 74, 0, 73, 0, 0, 0, 69, 0, 0, 0], 'BRIDGE')
];

// 6. STERNENPFAD — Melodic Cinematic Instrumental (Piano + Acoustic + Strings + Flute, 92 BPM, 28 bars ~73s)
const starVerse = [
    bar(50, [57, 62, 66, 69], [74, 0, 0, 0, 76, 0, 78, 0, 81, 0, 0, 0, 78, 0, 76, 0], 'VERSE'),
    bar(47, [54, 59, 62, 66], [74, 0, 0, 0, 71, 0, 0, 0, 74, 0, 76, 0, 78, 0, 0, 0], 'VERSE'),
    bar(43, [55, 59, 62, 67], [79, 0, 0, 0, 78, 0, 76, 0, 74, 0, 0, 0, 71, 0, 74, 0], 'VERSE'),
    bar(45, [52, 57, 61, 64], [76, 0, 0, 0, 74, 0, 0, 0, 73, 0, 0, 0, 0, 0, 0, 0], 'VERSE')
];
const starChorus = [
    bar(43, [55, 59, 62, 67, 71], [83, 0, 0, 0, 81, 0, 79, 0, 78, 0, 0, 0, 79, 0, 81, 0], 'CHORUS'),
    bar(50, [57, 62, 66, 69, 74], [86, 0, 0, 0, 81, 0, 0, 0, 78, 0, 0, 0, 76, 0, 78, 0], 'CHORUS'),
    bar(47, [54, 59, 62, 66, 71], [79, 0, 0, 0, 78, 0, 76, 0, 74, 0, 0, 0, 76, 0, 78, 0], 'CHORUS'),
    bar(45, [52, 57, 61, 64, 69], [76, 0, 0, 0, 78, 0, 76, 0, 73, 0, 0, 0, 74, 0, 0, 0], 'CHORUS')
];
const starBridge = [
    bar(40, [52, 55, 59, 64], [79, 0, 0, 0, 76, 0, 0, 0, 74, 0, 0, 0, 71, 0, 0, 0], 'BRIDGE'),
    bar(42, [54, 57, 61, 66], [78, 0, 0, 0, 76, 0, 0, 0, 73, 0, 0, 0, 76, 0, 0, 0], 'BRIDGE'),
    bar(43, [55, 59, 62, 67], [79, 0, 0, 0, 81, 0, 0, 0, 83, 0, 0, 0, 81, 0, 0, 0], 'BRIDGE'),
    bar(45, [52, 57, 61, 64], [81, 0, 0, 0, 79, 0, 0, 0, 76, 0, 0, 0, 73, 0, 0, 0], 'BRIDGE')
];

// 7. SONNENPFAD — Cheerful Upbeat Indie-Folk Strum & Whistle (116 BPM, 28 bars ~58s)
const folkVerse = [
    bar(43, [55, 59, 62, 67], [71, 0, 74, 0, 76, 0, 74, 0, 71, 0, 67, 0, 0, 0, 71, 0], 'VERSE'),
    bar(50, [57, 62, 66, 69], [74, 0, 0, 0, 76, 0, 74, 0, 71, 0, 69, 0, 0, 0, 0, 0], 'VERSE'),
    bar(40, [55, 59, 64, 67], [71, 0, 74, 0, 76, 0, 79, 0, 76, 0, 74, 0, 71, 0, 0, 0], 'VERSE'),
    bar(48, [55, 60, 64, 67], [72, 0, 74, 0, 76, 0, 0, 0, 74, 0, 72, 0, 71, 0, 69, 0], 'VERSE')
];
const folkChorus = [
    bar(43, [55, 59, 62, 67], [79, 0, 79, 0, 76, 0, 74, 0, 71, 0, 74, 0, 76, 0, 0, 0], 'CHORUS'),
    bar(50, [57, 62, 66, 69], [78, 0, 78, 0, 76, 0, 74, 0, 74, 0, 0, 0, 71, 0, 74, 0], 'CHORUS'),
    bar(48, [55, 60, 64, 67], [76, 0, 76, 0, 79, 0, 76, 0, 74, 0, 72, 0, 71, 0, 72, 0], 'CHORUS'),
    bar(50, [57, 62, 66, 69], [74, 0, 0, 0, 76, 0, 74, 0, 74, 0, 0, 0, 0, 0, 0, 0], 'CHORUS')
];
const folkBridge = [
    bar(40, [55, 59, 64, 67], [76, 0, 74, 0, 71, 0, 74, 0, 76, 0, 79, 0, 76, 0, 0, 0], 'BRIDGE'),
    bar(48, [55, 60, 64, 67], [79, 0, 76, 0, 74, 0, 72, 0, 74, 0, 76, 0, 74, 0, 0, 0], 'BRIDGE'),
    bar(45, [57, 60, 64, 69], [76, 0, 72, 0, 74, 0, 76, 0, 79, 0, 76, 0, 74, 0, 72, 0], 'BRIDGE'),
    bar(50, [57, 62, 66, 69], [74, 0, 76, 0, 78, 0, 79, 0, 81, 0, 79, 0, 78, 0, 74, 0], 'BRIDGE')
];

// 8. SOMMERBRISE — Bright Feel-Good Indie-Pop (118 BPM, 32 bars ~65s)
const popVerse = [
    bar(48, [60, 64, 67, 71], [76, 0, 76, 0, 79, 0, 76, 0, 72, 0, 74, 0, 76, 0, 0, 0], 'VERSE'),
    bar(45, [57, 60, 64, 67], [72, 0, 72, 0, 74, 0, 76, 0, 72, 0, 69, 0, 72, 0, 0, 0], 'VERSE'),
    bar(41, [53, 57, 60, 64], [74, 0, 74, 0, 76, 0, 77, 0, 76, 0, 74, 0, 72, 0, 0, 0], 'VERSE'),
    bar(43, [55, 59, 62, 67], [74, 0, 0, 0, 76, 0, 74, 0, 71, 0, 74, 0, 76, 0, 74, 0], 'VERSE')
];
const popChorus = [
    bar(41, [53, 57, 60, 64], [81, 0, 81, 0, 79, 0, 76, 0, 77, 0, 76, 0, 74, 0, 76, 0], 'CHORUS'),
    bar(43, [55, 59, 62, 67], [79, 0, 79, 0, 81, 0, 79, 0, 76, 0, 74, 0, 71, 0, 74, 0], 'CHORUS'),
    bar(48, [60, 64, 67, 72], [84, 0, 84, 0, 83, 0, 79, 0, 81, 0, 79, 0, 76, 0, 0, 0], 'CHORUS'),
    bar(45, [57, 60, 64, 69], [79, 0, 76, 0, 74, 0, 76, 0, 72, 0, 0, 0, 74, 0, 76, 0], 'CHORUS')
];
const popBridge = [
    bar(50, [57, 62, 65, 69], [77, 0, 76, 0, 74, 0, 77, 0, 81, 0, 79, 0, 77, 0, 0, 0], 'BRIDGE'),
    bar(40, [55, 59, 64, 67], [76, 0, 74, 0, 71, 0, 74, 0, 76, 0, 79, 0, 76, 0, 0, 0], 'BRIDGE'),
    bar(41, [53, 57, 60, 65], [77, 0, 79, 0, 81, 0, 79, 0, 77, 0, 76, 0, 74, 0, 0, 0], 'BRIDGE'),
    bar(43, [55, 59, 62, 67], [79, 0, 79, 0, 81, 0, 83, 0, 84, 0, 83, 0, 79, 0, 74, 0], 'BRIDGE')
];

// 9. GIPFELGLÜCK — Sparkling 16-Bit Upbeat Synth-Pop Adventure (124 BPM, 32 bars ~62s)
const synthPopVerse = [
    bar(41, [53, 57, 60, 65], [77, 0, 77, 0, 79, 0, 81, 0, 77, 0, 72, 0, 74, 0, 77, 0], 'VERSE'),
    bar(48, [55, 60, 64, 67], [76, 0, 76, 0, 79, 0, 76, 0, 74, 0, 72, 0, 0, 0, 72, 0], 'VERSE'),
    bar(50, [57, 62, 65, 69], [74, 0, 77, 0, 81, 0, 79, 0, 77, 0, 74, 0, 72, 0, 74, 0], 'VERSE'),
    bar(46, [53, 58, 62, 65], [74, 0, 0, 0, 77, 0, 74, 0, 72, 0, 0, 0, 74, 0, 76, 0], 'VERSE')
];
const synthPopChorus = [
    bar(43, [55, 58, 62, 67], [79, 0, 79, 0, 81, 0, 79, 0, 77, 0, 74, 0, 79, 0, 0, 0], 'CHORUS'),
    bar(46, [53, 58, 62, 65], [81, 0, 81, 0, 82, 0, 81, 0, 79, 0, 77, 0, 74, 0, 77, 0], 'CHORUS'),
    bar(48, [55, 60, 64, 67], [79, 0, 79, 0, 81, 0, 84, 0, 81, 0, 79, 0, 76, 0, 79, 0], 'CHORUS'),
    bar(41, [53, 57, 60, 65], [81, 0, 0, 0, 79, 0, 77, 0, 77, 0, 0, 0, 0, 0, 0, 0], 'CHORUS')
];
const synthPopBridge = [
    bar(50, [57, 62, 65, 69], [81, 0, 79, 0, 77, 0, 74, 0, 77, 0, 79, 0, 81, 0, 0, 0], 'BRIDGE'),
    bar(46, [53, 58, 62, 65], [82, 0, 81, 0, 79, 0, 77, 0, 74, 0, 77, 0, 82, 0, 0, 0], 'BRIDGE'),
    bar(43, [55, 58, 62, 67], [79, 0, 77, 0, 74, 0, 77, 0, 79, 0, 81, 0, 82, 0, 0, 0], 'BRIDGE'),
    bar(48, [55, 60, 64, 67], [84, 0, 81, 0, 79, 0, 76, 0, 79, 0, 81, 0, 84, 0, 0, 0], 'BRIDGE')
];

// 10. NACHTLICHT-DRIVE — Nostalgic 80s Melodic Synthwave in A Minor (112 BPM, 32 bars ~68s)
const waveVerse = [
    bar(45, [57, 60, 64, 69], [76, 0, 0, 0, 79, 0, 0, 0, 81, 0, 79, 0, 76, 0, 74, 0], 'VERSE'),
    bar(41, [53, 57, 60, 65], [72, 0, 0, 0, 76, 0, 0, 0, 74, 0, 72, 0, 69, 0, 0, 0], 'VERSE'),
    bar(48, [55, 60, 64, 67], [79, 0, 0, 0, 76, 0, 0, 0, 74, 0, 72, 0, 74, 0, 76, 0], 'VERSE'),
    bar(43, [55, 59, 62, 67], [74, 0, 0, 0, 71, 0, 0, 0, 74, 0, 0, 0, 76, 0, 0, 0], 'VERSE')
];
const waveChorus = [
    bar(41, [53, 57, 60, 65], [81, 0, 81, 0, 79, 0, 76, 0, 79, 0, 76, 0, 72, 0, 0, 0], 'CHORUS'),
    bar(43, [55, 59, 62, 67], [83, 0, 83, 0, 81, 0, 79, 0, 76, 0, 74, 0, 79, 0, 0, 0], 'CHORUS'),
    bar(45, [57, 60, 64, 69], [84, 0, 83, 0, 81, 0, 79, 0, 76, 0, 79, 0, 81, 0, 0, 0], 'CHORUS'),
    bar(40, [52, 55, 59, 64], [79, 0, 76, 0, 74, 0, 71, 0, 74, 0, 76, 0, 79, 0, 0, 0], 'CHORUS')
];
const waveBridge = [
    bar(50, [57, 62, 65, 69], [77, 0, 76, 0, 74, 0, 72, 0, 74, 0, 77, 0, 81, 0, 0, 0], 'BRIDGE'),
    bar(45, [57, 60, 64, 69], [79, 0, 76, 0, 72, 0, 74, 0, 76, 0, 79, 0, 76, 0, 0, 0], 'BRIDGE'),
    bar(41, [53, 57, 60, 65], [77, 0, 79, 0, 81, 0, 79, 0, 77, 0, 76, 0, 72, 0, 0, 0], 'BRIDGE'),
    bar(40, [52, 56, 59, 64], [76, 0, 79, 0, 80, 0, 79, 0, 76, 0, 74, 0, 71, 0, 0, 0], 'BRIDGE')
];

// 11. TANZ DER WINDE — Joyful Celtic Highland Folk Bounce in D Major (128 BPM, 32 bars ~60s)
const celticVerse = [
    bar(50, [57, 62, 66, 69], [74, 0, 78, 0, 81, 0, 78, 0, 74, 0, 76, 0, 78, 0, 74, 0], 'VERSE'),
    bar(43, [55, 59, 62, 67], [79, 0, 78, 0, 74, 0, 71, 0, 74, 0, 76, 0, 74, 0, 0, 0], 'VERSE'),
    bar(45, [57, 61, 64, 69], [76, 0, 78, 0, 79, 0, 76, 0, 73, 0, 76, 0, 78, 0, 76, 0], 'VERSE'),
    bar(50, [57, 62, 66, 69], [74, 0, 78, 0, 81, 0, 78, 0, 74, 0, 0, 0, 73, 0, 74, 0], 'VERSE')
];
const celticChorus = [
    bar(43, [55, 59, 62, 67], [83, 0, 81, 0, 79, 0, 78, 0, 79, 0, 81, 0, 83, 0, 79, 0], 'CHORUS'),
    bar(50, [57, 62, 66, 69], [86, 0, 83, 0, 81, 0, 78, 0, 81, 0, 78, 0, 74, 0, 78, 0], 'CHORUS'),
    bar(45, [57, 61, 64, 69], [81, 0, 79, 0, 76, 0, 73, 0, 76, 0, 79, 0, 81, 0, 79, 0], 'CHORUS'),
    bar(50, [57, 62, 66, 69], [78, 0, 81, 0, 86, 0, 81, 0, 78, 0, 74, 0, 74, 0, 0, 0], 'CHORUS')
];
const celticBridge = [
    bar(47, [54, 59, 62, 66], [78, 0, 76, 0, 74, 0, 71, 0, 74, 0, 76, 0, 78, 0, 0, 0], 'BRIDGE'),
    bar(43, [55, 59, 62, 67], [79, 0, 78, 0, 76, 0, 74, 0, 71, 0, 74, 0, 79, 0, 0, 0], 'BRIDGE'),
    bar(40, [52, 55, 59, 64], [76, 0, 79, 0, 83, 0, 79, 0, 76, 0, 74, 0, 76, 0, 0, 0], 'BRIDGE'),
    bar(45, [57, 61, 64, 69], [76, 0, 79, 0, 81, 0, 83, 0, 81, 0, 79, 0, 76, 0, 73, 0], 'BRIDGE')
];

// 12. HERZSCHLAG — Euphoric Dance-Pop Anthem in Bb Major (126 BPM, 32 bars ~61s)
const dancePopVerse = [
    bar(46, [58, 62, 65, 70], [74, 0, 74, 0, 77, 0, 74, 0, 70, 0, 72, 0, 74, 0, 0, 0], 'VERSE'),
    bar(41, [53, 57, 60, 65], [77, 0, 77, 0, 79, 0, 77, 0, 74, 0, 72, 0, 74, 0, 0, 0], 'VERSE'),
    bar(43, [55, 58, 62, 67], [74, 0, 77, 0, 79, 0, 77, 0, 74, 0, 70, 0, 72, 0, 74, 0], 'VERSE'),
    bar(51, [58, 63, 67, 70], [75, 0, 74, 0, 72, 0, 74, 0, 75, 0, 77, 0, 74, 0, 0, 0], 'VERSE')
];
const dancePopChorus = [
    bar(51, [58, 63, 67, 70], [82, 0, 82, 0, 79, 0, 77, 0, 79, 0, 77, 0, 75, 0, 77, 0], 'CHORUS'),
    bar(46, [58, 62, 65, 70], [82, 0, 82, 0, 84, 0, 82, 0, 79, 0, 77, 0, 74, 0, 77, 0], 'CHORUS'),
    bar(41, [53, 57, 60, 65], [81, 0, 81, 0, 82, 0, 81, 0, 79, 0, 77, 0, 74, 0, 77, 0], 'CHORUS'),
    bar(43, [55, 58, 62, 67], [79, 0, 77, 0, 74, 0, 77, 0, 79, 0, 0, 0, 77, 0, 74, 0], 'CHORUS')
];
const dancePopBridge = [
    bar(48, [55, 60, 63, 67], [79, 0, 77, 0, 75, 0, 72, 0, 75, 0, 77, 0, 79, 0, 0, 0], 'BRIDGE'),
    bar(43, [55, 58, 62, 67], [79, 0, 77, 0, 74, 0, 70, 0, 74, 0, 77, 0, 79, 0, 0, 0], 'BRIDGE'),
    bar(51, [58, 63, 67, 70], [82, 0, 79, 0, 77, 0, 75, 0, 77, 0, 79, 0, 82, 0, 0, 0], 'BRIDGE'),
    bar(41, [53, 57, 60, 65], [81, 0, 82, 0, 84, 0, 82, 0, 81, 0, 79, 0, 77, 0, 72, 0], 'BRIDGE')
];

// 13. WOLKENBRUCH — Emotional Slow-Burn Alt/Emo-Rock Ballad in C Minor (108 BPM, 28 bars ~62s)
const emoVerse = [
    bar(48, [60, 63, 67, 72], [75, 0, 0, 0, 74, 0, 0, 0, 72, 0, 0, 0, 70, 0, 72, 0], 'VERSE', chug(48, 48, 51)),
    bar(44, [56, 60, 63, 68], [72, 0, 0, 0, 70, 0, 0, 0, 68, 0, 0, 0, 70, 0, 0, 0], 'VERSE', chug(44, 44, 46)),
    bar(51, [58, 63, 67, 70], [74, 0, 0, 0, 75, 0, 0, 0, 79, 0, 0, 0, 75, 0, 74, 0], 'VERSE', chug(51, 51, 50)),
    bar(46, [53, 58, 62, 65], [74, 0, 0, 0, 72, 0, 0, 0, 70, 0, 0, 0, 0, 0, 0, 0], 'VERSE', chug(46, 46, 48))
];
const emoChorus = [
    bar(44, [56, 60, 63, 68], [80, 0, 0, 79, 0, 0, 75, 0, 79, 0, 75, 0, 74, 0, 72, 0], 'CHORUS', chug(44, 44, 44)),
    bar(51, [58, 63, 67, 70], [82, 0, 0, 79, 0, 0, 75, 0, 74, 0, 75, 0, 79, 0, 0, 0], 'CHORUS', chug(51, 51, 51)),
    bar(48, [60, 63, 67, 72], [84, 0, 0, 82, 0, 0, 79, 0, 75, 0, 74, 0, 72, 0, 75, 0], 'CHORUS', chug(48, 48, 48)),
    bar(46, [53, 58, 62, 65], [79, 0, 77, 0, 74, 0, 70, 0, 74, 0, 75, 0, 74, 0, 0, 0], 'CHORUS', chug(46, 46, 43))
];
const emoBridge = [
    bar(41, [53, 56, 60, 65], [77, 0, 0, 0, 79, 0, 0, 0, 80, 0, 79, 0, 77, 0, 75, 0], 'BRIDGE', chug(41, 41, 44)),
    bar(48, [60, 63, 67, 72], [79, 0, 0, 0, 75, 0, 0, 0, 74, 0, 72, 0, 75, 0, 0, 0], 'BRIDGE', chug(48, 48, 46)),
    bar(44, [56, 60, 63, 68], [80, 0, 0, 0, 79, 0, 0, 0, 75, 0, 74, 0, 72, 0, 0, 0], 'BRIDGE', chug(44, 44, 46)),
    bar(43, [55, 59, 62, 67], [79, 0, 77, 0, 74, 0, 71, 0, 74, 0, 77, 0, 79, 0, 83, 0], 'BRIDGE', chug(43, 43, 47))
];

// 14. FELSGRAT-ROCK — Driving Overdriven Indie-Rock Anthem in E Minor (136 BPM, 32 bars ~56s)
const indieRockVerse = [
    bar(40, [52, 59, 64], [76, 0, 0, 76, 0, 0, 79, 0, 76, 0, 74, 0, 71, 0, 0, 0], 'VERSE', [40, 0, 40, 0, 40, 0, 43, 0, 40, 0, 40, 0, 45, 0, 43, 0]),
    bar(40, [52, 59, 64], [76, 0, 0, 79, 0, 0, 81, 0, 79, 0, 76, 0, 74, 0, 0, 0], 'VERSE', [40, 0, 40, 0, 40, 0, 43, 0, 40, 0, 40, 0, 47, 0, 45, 0]),
    bar(43, [55, 62, 67], [79, 0, 79, 0, 76, 0, 74, 0, 71, 0, 74, 0, 76, 0, 0, 0], 'VERSE', [43, 0, 43, 0, 43, 0, 43, 0, 43, 0, 45, 0, 43, 0, 40, 0]),
    bar(45, [57, 64, 69], [81, 0, 79, 0, 76, 0, 74, 0, 76, 0, 0, 0, 79, 0, 76, 0], 'VERSE', [45, 0, 45, 0, 45, 0, 45, 0, 45, 0, 47, 0, 45, 0, 43, 0])
];
const indieRockChorus = [
    bar(48, [48, 55, 60, 64], [84, 0, 0, 83, 0, 0, 79, 0, 81, 0, 79, 0, 76, 0, 0, 0], 'CHORUS', [48, 0, 48, 0, 48, 0, 48, 0, 48, 0, 48, 0, 48, 0, 50, 0]),
    bar(50, [50, 57, 62, 66], [86, 0, 0, 83, 0, 0, 81, 0, 79, 0, 81, 0, 78, 0, 0, 0], 'CHORUS', [50, 0, 50, 0, 50, 0, 50, 0, 50, 0, 50, 0, 50, 0, 48, 0]),
    bar(40, [52, 59, 64, 67], [88, 0, 86, 0, 83, 0, 79, 0, 83, 0, 0, 0, 79, 0, 76, 0], 'CHORUS', [40, 0, 40, 0, 40, 0, 43, 0, 40, 0, 40, 0, 45, 0, 43, 0]),
    bar(43, [55, 62, 67, 71], [79, 0, 81, 0, 83, 0, 86, 0, 83, 0, 81, 0, 79, 0, 76, 0], 'CHORUS', [43, 0, 43, 0, 43, 0, 43, 0, 50, 0, 50, 0, 50, 0, 50, 0])
];
const indieRockBridge = [
    bar(45, [57, 60, 64, 69], [81, 0, 83, 0, 84, 0, 83, 0, 81, 0, 79, 0, 76, 0, 79, 0], 'BRIDGE', chug(45, 48, 47)),
    bar(48, [48, 55, 60, 64], [84, 0, 83, 0, 81, 0, 79, 0, 81, 0, 83, 0, 84, 0, 0, 0], 'BRIDGE', chug(48, 50, 48)),
    bar(50, [50, 57, 62, 66], [86, 0, 83, 0, 81, 0, 78, 0, 81, 0, 83, 0, 86, 0, 0, 0], 'BRIDGE', chug(50, 52, 50)),
    bar(47, [47, 54, 59, 63], [83, 0, 86, 0, 88, 0, 86, 0, 83, 0, 81, 0, 79, 0, 78, 0], 'BRIDGE', chug(47, 47, 47))
];

// 15. DONNERPASS — Classic Twin-Guitar Hard Rock in A Minor (142 BPM, 32 bars ~54s)
const hardRockVerse = [
    bar(45, [45, 52, 57, 60], [81, 0, 0, 79, 0, 76, 0, 79, 81, 0, 0, 76, 0, 74, 72, 0], 'VERSE', [45, 0, 45, 0, 48, 0, 50, 0, 45, 0, 45, 0, 43, 0, 45, 0]),
    bar(45, [45, 52, 57, 60], [81, 0, 84, 0, 83, 0, 79, 0, 76, 0, 79, 0, 76, 0, 0, 0], 'VERSE', [45, 0, 45, 0, 48, 0, 50, 0, 45, 0, 52, 0, 50, 0, 48, 0]),
    bar(41, [41, 48, 53, 57], [77, 0, 79, 0, 81, 0, 79, 0, 77, 0, 76, 0, 72, 0, 0, 0], 'VERSE', [41, 0, 41, 0, 41, 0, 43, 0, 41, 0, 41, 0, 45, 0, 43, 0]),
    bar(43, [43, 50, 55, 59], [79, 0, 81, 0, 83, 0, 81, 0, 79, 0, 76, 0, 74, 0, 79, 0], 'VERSE', [43, 0, 43, 0, 43, 0, 45, 0, 43, 0, 47, 0, 45, 0, 43, 0])
];
const hardRockChorus = [
    bar(45, [45, 52, 57, 64], [88, 0, 86, 0, 84, 0, 81, 0, 84, 0, 81, 0, 79, 0, 76, 0], 'CHORUS', chug(45, 48, 50)),
    bar(48, [48, 55, 60, 64], [84, 0, 84, 0, 86, 0, 88, 0, 86, 0, 84, 0, 79, 0, 0, 0], 'CHORUS', chug(48, 48, 50)),
    bar(50, [50, 57, 62, 65], [86, 0, 84, 0, 81, 0, 79, 0, 81, 0, 84, 0, 86, 0, 0, 0], 'CHORUS', chug(50, 50, 48)),
    bar(43, [43, 50, 55, 59], [83, 0, 86, 0, 83, 0, 79, 0, 81, 0, 79, 0, 76, 0, 79, 0], 'CHORUS', chug(43, 45, 47))
];
const hardRockBridge = [
    bar(41, [41, 48, 53, 57], [81, 84, 81, 79, 77, 79, 81, 84, 86, 0, 84, 0, 81, 0, 79, 0], 'BRIDGE', chug(41, 41, 43)),
    bar(43, [43, 50, 55, 59], [83, 86, 83, 81, 79, 81, 83, 86, 88, 0, 86, 0, 83, 0, 79, 0], 'BRIDGE', chug(43, 43, 45)),
    bar(45, [45, 52, 57, 60], [88, 0, 86, 84, 81, 0, 84, 86, 88, 0, 91, 0, 88, 0, 86, 0], 'BRIDGE', chug(45, 48, 50)),
    bar(40, [40, 47, 52, 56], [88, 0, 86, 0, 83, 0, 80, 0, 83, 0, 86, 0, 88, 0, 0, 0], 'BRIDGE', chug(40, 40, 43))
];

// 16. GIPFELSTURM! — High-Energy Summit-Rush Electro-Rock in D Minor (148 BPM, 32 bars ~52s)
const electroVerse = [
    bar(50, [50, 57, 62, 65], [74, 0, 74, 0, 77, 0, 81, 0, 79, 0, 77, 0, 74, 0, 72, 0], 'VERSE'),
    bar(46, [46, 53, 58, 62], [74, 0, 74, 0, 77, 0, 82, 0, 81, 0, 79, 0, 77, 0, 74, 0], 'VERSE'),
    bar(41, [41, 48, 53, 57], [77, 0, 77, 0, 81, 0, 84, 0, 81, 0, 79, 0, 77, 0, 76, 0], 'VERSE'),
    bar(48, [48, 55, 60, 64], [79, 0, 79, 0, 81, 0, 79, 0, 76, 0, 74, 0, 72, 0, 76, 0], 'VERSE')
];
const electroChorus = [
    bar(50, [50, 57, 62, 65], [86, 0, 86, 0, 84, 0, 81, 0, 86, 0, 84, 0, 81, 0, 77, 0], 'CHORUS'),
    bar(46, [46, 53, 58, 62], [82, 0, 82, 0, 84, 0, 86, 0, 84, 0, 81, 0, 77, 0, 79, 0], 'CHORUS'),
    bar(43, [43, 50, 55, 58], [79, 0, 82, 0, 86, 0, 84, 0, 82, 0, 79, 0, 77, 0, 79, 0], 'CHORUS'),
    bar(45, [45, 52, 57, 61], [81, 0, 81, 0, 85, 0, 88, 0, 85, 0, 81, 0, 79, 0, 81, 0], 'CHORUS')
];
const electroBridge = [
    bar(43, [43, 50, 55, 58], [79, 0, 82, 0, 86, 0, 82, 0, 79, 0, 77, 0, 74, 0, 77, 0], 'BRIDGE'),
    bar(48, [48, 55, 60, 64], [79, 0, 84, 0, 88, 0, 84, 0, 79, 0, 76, 0, 79, 0, 84, 0], 'BRIDGE'),
    bar(46, [46, 53, 58, 62], [82, 0, 86, 0, 89, 0, 86, 0, 82, 0, 81, 0, 79, 0, 77, 0], 'BRIDGE'),
    bar(45, [45, 52, 57, 61], [81, 0, 85, 0, 88, 0, 85, 0, 81, 0, 85, 0, 88, 0, 91, 0], 'BRIDGE')
];

// 17. EISENGRAT — Heavy Metal Gallops & Phrygian Shred Solo in E Minor (156 BPM, 36 bars ~55s)
const metalVerse = [
    bar(40, [40, 47, 52], [76, 0, 0, 77, 0, 0, 76, 0, 74, 0, 71, 0, 74, 0, 76, 0], 'VERSE', gallop(40, 41, 43)),
    bar(40, [40, 47, 52], [76, 0, 0, 79, 0, 0, 77, 0, 76, 0, 74, 0, 71, 0, 0, 0], 'VERSE', gallop(40, 43, 41)),
    bar(48, [48, 55, 60], [79, 0, 77, 0, 76, 0, 72, 0, 74, 0, 76, 0, 79, 0, 0, 0], 'VERSE', gallop(48, 48, 47)),
    bar(47, [47, 54, 59], [78, 0, 76, 0, 74, 0, 71, 0, 74, 0, 76, 0, 78, 0, 79, 0], 'VERSE', gallop(47, 48, 45))
];
const metalChorus = [
    bar(40, [40, 47, 52, 55], [88, 0, 86, 0, 83, 0, 79, 0, 83, 0, 86, 0, 88, 0, 0, 0], 'CHORUS', gallop(40, 43, 45)),
    bar(48, [48, 55, 60, 64], [84, 0, 83, 0, 79, 0, 76, 0, 79, 0, 83, 0, 84, 0, 0, 0], 'CHORUS', gallop(48, 50, 48)),
    bar(43, [43, 50, 55, 59], [86, 0, 83, 0, 79, 0, 78, 0, 79, 0, 83, 0, 86, 0, 0, 0], 'CHORUS', gallop(43, 45, 43)),
    bar(50, [50, 57, 62, 66], [86, 0, 83, 0, 81, 0, 78, 0, 81, 0, 83, 0, 81, 0, 78, 0], 'CHORUS', gallop(50, 47, 45))
];
const metalSolo = [
    bar(40, [40, 47, 52], [76, 79, 83, 88, 86, 83, 79, 76, 77, 79, 83, 86, 88, 0, 86, 0], 'BRIDGE', gallop(40, 41, 40)),
    bar(45, [45, 52, 57], [81, 84, 88, 91, 88, 84, 81, 79, 81, 84, 86, 88, 84, 0, 81, 0], 'BRIDGE', gallop(45, 48, 45)),
    bar(48, [48, 55, 60], [84, 83, 79, 76, 79, 83, 84, 88, 91, 0, 88, 0, 84, 0, 83, 0], 'BRIDGE', gallop(48, 48, 47)),
    bar(47, [47, 54, 59], [83, 87, 90, 91, 90, 87, 83, 78, 83, 87, 90, 91, 95, 0, 0, 0], 'BRIDGE', gallop(47, 47, 47))
];

// 18. STURMKRONE — Epic Melodic Symphonic Power Metal in F# Minor (166 BPM, 36 bars ~52s)
const powerMetalVerse = [
    bar(42, [42, 49, 54, 57], [78, 0, 78, 0, 81, 0, 85, 0, 83, 0, 81, 0, 78, 0, 76, 0], 'VERSE', gallop(42, 45, 44)),
    bar(50, [50, 57, 62, 66], [78, 0, 78, 0, 81, 0, 86, 0, 85, 0, 81, 0, 78, 0, 74, 0], 'VERSE', gallop(50, 50, 49)),
    bar(45, [45, 52, 57, 61], [81, 0, 81, 0, 85, 0, 88, 0, 85, 0, 81, 0, 76, 0, 78, 0], 'VERSE', gallop(45, 47, 45)),
    bar(49, [49, 56, 61, 65], [80, 0, 81, 0, 85, 0, 83, 0, 80, 0, 76, 0, 73, 0, 76, 0], 'VERSE', gallop(49, 49, 47))
];
const powerMetalChorus = [
    bar(42, [42, 49, 54, 61], [90, 0, 88, 0, 85, 0, 81, 0, 85, 0, 88, 0, 90, 0, 0, 0], 'CHORUS', gallop(42, 45, 47)),
    bar(50, [50, 57, 62, 66], [86, 0, 85, 0, 81, 0, 78, 0, 81, 0, 85, 0, 86, 0, 0, 0], 'CHORUS', gallop(50, 50, 52)),
    bar(45, [45, 52, 57, 61], [88, 0, 85, 0, 81, 0, 76, 0, 81, 0, 85, 0, 88, 0, 0, 0], 'CHORUS', gallop(45, 47, 49)),
    bar(40, [40, 47, 52, 56], [83, 0, 85, 0, 88, 0, 90, 0, 88, 0, 85, 0, 83, 0, 80, 0], 'CHORUS', gallop(40, 44, 47))
];
const powerMetalBridge = [
    bar(47, [47, 54, 59, 62], [83, 85, 86, 83, 78, 83, 86, 90, 86, 0, 83, 0, 78, 0, 83, 0], 'BRIDGE', gallop(47, 50, 49)),
    bar(42, [42, 49, 54, 57], [81, 85, 88, 90, 88, 85, 81, 78, 81, 85, 88, 90, 85, 0, 81, 0], 'BRIDGE', gallop(42, 45, 44)),
    bar(50, [50, 57, 62, 66], [86, 85, 81, 78, 81, 85, 86, 90, 93, 0, 90, 0, 86, 0, 81, 0], 'BRIDGE', gallop(50, 50, 52)),
    bar(49, [49, 56, 61, 65], [85, 88, 92, 93, 92, 88, 85, 80, 85, 88, 92, 95, 92, 0, 0, 0], 'BRIDGE', gallop(49, 49, 49))
];

/**
 * Full 18-song multi-genre soundtrack spanning every hiking mood and genre:
 * Calm Acoustic, Sad Piano & Cello Ballads, Lo-Fi, Cozy Jazz, Cinematic Instrumental,
 * Happy Folk, Indie Pop, Synth-Pop, 80s Synthwave, Dance-Pop, Emo-Rock, Indie Rock,
 * Hard Rock, Electro-Rock, Heavy Metal & Symphonic Power Metal!
 * Every track runs 24–36 arranged bars (~52–85 seconds) with Intro -> Verse -> Chorus -> Bridge -> Finale!
 */
export const TRAIL_TRACK_DEFS: readonly TrailTrackDef[] = [
    {
        id: 'morgenlicht',
        titleDe: 'Morgenlicht',
        titleEn: 'Morning Light',
        shortDe: 'MORGENLICHT',
        shortEn: 'MORNING',
        mood: 'CALM',
        moodDe: 'RUHIG',
        moodEn: 'CALM',
        bpm: 78,
        swing: 0.0,
        style: 'ACOUSTIC_CALM',
        loopsBeforeAutoNext: 1,
        bars: [
            ...tagSection(morgenVerse, 'INTRO', 0, true),
            ...morgenVerse,
            ...morgenChorus,
            ...morgenBridge,
            ...morgenChorus,
            ...tagSection(morgenVerse, 'OUTRO')
        ]
    },
    {
        id: 'regentropfen_klavier',
        titleDe: 'Regentropfen',
        titleEn: 'Raindrop Piano',
        shortDe: 'REGENTROPFEN',
        shortEn: 'RAINDROPS',
        mood: 'SAD',
        moodDe: 'TRAURIG',
        moodEn: 'SAD',
        bpm: 68,
        swing: 0.0,
        style: 'PIANO_BALLAD',
        loopsBeforeAutoNext: 1,
        bars: [
            ...tagSection(rainPianoVerse, 'INTRO', 0, true),
            ...rainPianoVerse,
            ...rainPianoChorus,
            ...rainPianoBridge,
            ...rainPianoChorus,
            ...tagSection(rainPianoVerse, 'OUTRO')
        ]
    },
    {
        id: 'nebel_lofi',
        titleDe: 'Nebel im Tal',
        titleEn: 'Valley Lo-Fi',
        shortDe: 'NEBEL LO-FI',
        shortEn: 'VALLEY LOFI',
        mood: 'CHILL',
        moodDe: 'LO-FI',
        moodEn: 'LO-FI',
        bpm: 86,
        swing: 0.18,
        style: 'LOFI_CHILL',
        loopsBeforeAutoNext: 1,
        bars: [
            ...tagSection(lofiVerse, 'INTRO', 0, true),
            ...lofiVerse,
            ...lofiChorus,
            ...lofiBridge,
            ...lofiChorus,
            ...tagSection(lofiVerse, 'OUTRO')
        ]
    },
    {
        id: 'abendrot_cello',
        titleDe: 'Abendrot-Elegie',
        titleEn: 'Dusk Elegy',
        shortDe: 'ABENDROT',
        shortEn: 'DUSK ELEGY',
        mood: 'SAD',
        moodDe: 'MELANCHOLIE',
        moodEn: 'MELANCHOLY',
        bpm: 74,
        swing: 0.0,
        style: 'MELODIC_STRINGS',
        loopsBeforeAutoNext: 1,
        bars: [
            ...tagSection(duskVerse, 'INTRO', 0, true),
            ...duskVerse,
            ...duskChorus,
            ...duskBridge,
            ...duskChorus,
            ...tagSection(duskVerse, 'OUTRO')
        ]
    },
    {
        id: 'kaminfeuer_jazz',
        titleDe: 'Hütten-Jazz',
        titleEn: 'Cabin Jazz',
        shortDe: 'HÜTTEN-JAZZ',
        shortEn: 'CABIN JAZZ',
        mood: 'CHILL',
        moodDe: 'JAZZ',
        moodEn: 'JAZZ',
        bpm: 94,
        swing: 0.2,
        style: 'COZY_JAZZ',
        loopsBeforeAutoNext: 1,
        bars: [
            ...tagSection(jazzVerse, 'INTRO', 0, true),
            ...jazzVerse,
            ...jazzChorus,
            ...jazzBridge,
            ...jazzChorus,
            ...tagSection(jazzVerse, 'OUTRO')
        ]
    },
    {
        id: 'waldwanderer_instr',
        titleDe: 'Sternenpfad',
        titleEn: 'Starlight Trail',
        shortDe: 'STERNENPFAD',
        shortEn: 'STARLIGHT',
        mood: 'MELODIC',
        moodDe: 'INSTRUMENTAL',
        moodEn: 'INSTRUMENTAL',
        bpm: 92,
        swing: 0.0,
        style: 'CINEMATIC_INSTR',
        loopsBeforeAutoNext: 1,
        bars: [
            ...tagSection(starVerse, 'INTRO', 0, true),
            ...starVerse,
            ...starChorus,
            ...starVerse,
            ...starBridge,
            ...starChorus,
            ...tagSection(starVerse, 'OUTRO')
        ]
    },
    {
        id: 'sonnenpfad',
        titleDe: 'Sonnenpfad',
        titleEn: 'Sunlit Trail',
        shortDe: 'SONNENPFAD',
        shortEn: 'SUNLIT',
        mood: 'HAPPY',
        moodDe: 'FRÖHLICH',
        moodEn: 'HAPPY',
        bpm: 116,
        swing: 0.05,
        style: 'HAPPY_FOLK',
        loopsBeforeAutoNext: 1,
        bars: [
            ...tagSection(folkVerse, 'INTRO', 0, true),
            ...folkVerse,
            ...folkChorus,
            ...folkVerse,
            ...folkBridge,
            ...folkChorus,
            ...tagSection(folkVerse, 'OUTRO')
        ]
    },
    {
        id: 'sommerbrise_pop',
        titleDe: 'Sommerbrise',
        titleEn: 'Summer Breeze',
        shortDe: 'SOMMERBRISE',
        shortEn: 'SUMMER POP',
        mood: 'HAPPY',
        moodDe: 'POP',
        moodEn: 'POP',
        bpm: 118,
        swing: 0.04,
        style: 'INDIE_POP',
        loopsBeforeAutoNext: 1,
        bars: [
            ...tagSection(popVerse, 'INTRO', 0, true),
            ...popVerse,
            ...popChorus,
            ...popVerse,
            ...popChorus,
            ...popBridge,
            ...popChorus,
            ...tagSection(popVerse, 'OUTRO')
        ]
    },
    {
        id: 'gipfelglueck',
        titleDe: 'Gipfelglück',
        titleEn: 'Summit Joy',
        shortDe: 'GIPFELGLÜCK',
        shortEn: 'SUMMIT JOY',
        mood: 'UPBEAT',
        moodDe: 'SYNTH-POP',
        moodEn: 'SYNTH-POP',
        bpm: 124,
        swing: 0.0,
        style: 'SYNTH_POP',
        loopsBeforeAutoNext: 1,
        bars: [
            ...tagSection(synthPopVerse, 'INTRO', 0, true),
            ...synthPopVerse,
            ...synthPopChorus,
            ...synthPopVerse,
            ...synthPopChorus,
            ...synthPopBridge,
            ...synthPopChorus,
            ...tagSection(synthPopVerse, 'OUTRO')
        ]
    },
    {
        id: 'nachtfahrt_wave',
        titleDe: 'Nachtlicht-Drive',
        titleEn: 'Neon Horizon',
        shortDe: 'NACHTLICHT',
        shortEn: 'NEON WAVE',
        mood: 'MELODIC',
        moodDe: 'SYNTHWAVE',
        moodEn: 'SYNTHWAVE',
        bpm: 112,
        swing: 0.0,
        style: 'SYNTHWAVE',
        loopsBeforeAutoNext: 1,
        bars: [
            ...tagSection(waveVerse, 'INTRO', 0, true),
            ...waveVerse,
            ...waveChorus,
            ...waveVerse,
            ...waveChorus,
            ...waveBridge,
            ...waveChorus,
            ...tagSection(waveVerse, 'OUTRO')
        ]
    },
    {
        id: 'tanz_der_winde',
        titleDe: 'Tanz der Winde',
        titleEn: 'Dance of Winds',
        shortDe: 'WINDE FOLK',
        shortEn: 'CELTIC FOLK',
        mood: 'HAPPY',
        moodDe: 'FOLK',
        moodEn: 'FOLK',
        bpm: 128,
        swing: 0.06,
        style: 'HAPPY_FOLK',
        loopsBeforeAutoNext: 1,
        bars: [
            ...tagSection(celticVerse, 'INTRO', 0, true),
            ...celticVerse,
            ...celticChorus,
            ...celticVerse,
            ...celticChorus,
            ...celticBridge,
            ...celticChorus,
            ...tagSection(celticVerse, 'OUTRO')
        ]
    },
    {
        id: 'herzschlag_pop',
        titleDe: 'Herzschlag',
        titleEn: 'Heartbeat Pop',
        shortDe: 'HERZSCHLAG',
        shortEn: 'HEARTBEAT',
        mood: 'UPBEAT',
        moodDe: 'DANCE-POP',
        moodEn: 'DANCE-POP',
        bpm: 126,
        swing: 0.0,
        style: 'INDIE_POP',
        loopsBeforeAutoNext: 1,
        bars: [
            ...tagSection(dancePopVerse, 'INTRO', 0, true),
            ...dancePopVerse,
            ...dancePopChorus,
            ...dancePopVerse,
            ...dancePopChorus,
            ...dancePopBridge,
            ...dancePopChorus,
            ...tagSection(dancePopVerse, 'OUTRO')
        ]
    },
    {
        id: 'schatten_rock',
        titleDe: 'Wolkenbruch',
        titleEn: 'Cloudburst Rock',
        shortDe: 'WOLKENBRUCH',
        shortEn: 'CLOUDBURST',
        mood: 'SAD',
        moodDe: 'EMO-ROCK',
        moodEn: 'EMO-ROCK',
        bpm: 108,
        swing: 0.0,
        style: 'INDIE_ROCK',
        loopsBeforeAutoNext: 1,
        bars: [
            ...tagSection(emoVerse, 'INTRO', 0, true),
            ...emoVerse,
            ...emoChorus,
            ...emoVerse,
            ...emoBridge,
            ...emoChorus,
            ...tagSection(emoVerse, 'OUTRO')
        ]
    },
    {
        id: 'felsgrat_rock',
        titleDe: 'Felsgrat-Rock',
        titleEn: 'Ridge Anthem',
        shortDe: 'FELSGRAT',
        shortEn: 'RIDGE ROCK',
        mood: 'ROCK',
        moodDe: 'ROCK',
        moodEn: 'ROCK',
        bpm: 136,
        swing: 0.0,
        style: 'INDIE_ROCK',
        loopsBeforeAutoNext: 1,
        bars: [
            ...tagSection(indieRockVerse, 'INTRO', 0, true),
            ...indieRockVerse,
            ...indieRockChorus,
            ...indieRockVerse,
            ...indieRockChorus,
            ...indieRockBridge,
            ...indieRockChorus,
            ...tagSection(indieRockVerse, 'OUTRO')
        ]
    },
    {
        id: 'donnerpass_hardrock',
        titleDe: 'Donnerpass',
        titleEn: 'Thunder Pass',
        shortDe: 'DONNERPASS',
        shortEn: 'HARD ROCK',
        mood: 'ROCK',
        moodDe: 'HARD ROCK',
        moodEn: 'HARD ROCK',
        bpm: 142,
        swing: 0.0,
        style: 'HARD_ROCK',
        loopsBeforeAutoNext: 1,
        bars: [
            ...tagSection(hardRockVerse, 'INTRO', 0, true),
            ...hardRockVerse,
            ...hardRockChorus,
            ...hardRockVerse,
            ...hardRockChorus,
            ...hardRockBridge,
            ...hardRockChorus,
            ...tagSection(hardRockVerse, 'OUTRO')
        ]
    },
    {
        id: 'gipfelsturm',
        titleDe: 'Gipfelsturm!',
        titleEn: 'Peak Rush!',
        shortDe: 'GIPFELSTURM',
        shortEn: 'PEAK RUSH',
        mood: 'ENERGY',
        moodDe: 'POWER',
        moodEn: 'ENERGY',
        bpm: 148,
        swing: 0.0,
        style: 'ELECTRO_ROCK',
        loopsBeforeAutoNext: 1,
        bars: [
            ...tagSection(electroVerse, 'INTRO', 0, true),
            ...electroVerse,
            ...electroChorus,
            ...electroVerse,
            ...electroChorus,
            ...electroBridge,
            ...electroChorus,
            ...tagSection(electroVerse, 'OUTRO')
        ]
    },
    {
        id: 'eisengrat_metal',
        titleDe: 'Eisengrat',
        titleEn: 'Iron Ridge Metal',
        shortDe: 'EISENGRAT',
        shortEn: 'IRON METAL',
        mood: 'METAL',
        moodDe: 'METAL',
        moodEn: 'METAL',
        bpm: 156,
        swing: 0.0,
        style: 'HEAVY_METAL',
        loopsBeforeAutoNext: 1,
        bars: [
            ...tagSection(metalVerse, 'INTRO', 0, true),
            ...metalVerse,
            ...metalChorus,
            ...metalVerse,
            ...metalChorus,
            ...metalSolo,
            ...metalChorus,
            ...metalChorus,
            ...tagSection(metalVerse, 'OUTRO', 0, true)
        ]
    },
    {
        id: 'sturmkrone_metal',
        titleDe: 'Sturmkrone',
        titleEn: 'Storm Crown',
        shortDe: 'STURMKRONE',
        shortEn: 'POWER METAL',
        mood: 'METAL',
        moodDe: 'POWER METAL',
        moodEn: 'POWER METAL',
        bpm: 166,
        swing: 0.0,
        style: 'POWER_METAL',
        loopsBeforeAutoNext: 1,
        bars: [
            ...tagSection(powerMetalVerse, 'INTRO', 0, true),
            ...powerMetalVerse,
            ...powerMetalChorus,
            ...powerMetalVerse,
            ...powerMetalChorus,
            ...powerMetalBridge,
            ...powerMetalChorus,
            ...powerMetalChorus,
            ...tagSection(powerMetalVerse, 'OUTRO', 0, true)
        ]
    }
];
